require 'digest'
require 'fileutils'
require 'open3'
require 'net/http'
require 'json'
require 'base64'
require 'uri'
require 'time'
require 'pathname'

module BreakEscape
  class TtsService
    # Raised when the Gemini API returns 429 RESOURCE_EXHAUSTED.
    # Carries the retry_after seconds from the API's retryDelay field (if present).
    # - retry_after < 120s → per-minute rate limit
    # - retry_after >= 120s → per-day rate limit (or other long-term limit)
    class QuotaExhaustedError < StandardError
      attr_reader :retry_after, :is_daily_limit

      def initialize(retry_after = nil)
        @retry_after = retry_after
        @is_daily_limit = retry_after && retry_after >= 120

        if retry_after
          hours = (retry_after / 3600.0).round(1)
          minutes = (retry_after / 60.0).round(1)
          duration_str = hours >= 1 ? "~#{hours}h" : "~#{minutes}m"
          msg = "Quota exhausted. Retry in #{retry_after}s (#{duration_str})"
        else
          msg = "Quota exhausted"
        end
        super(msg)
      end
    end

    # Stores detected rate limit information from Gemini API responses
    RateLimitInfo = Struct.new(:requests_per_minute, :requests_per_day, :detected_at)
    # The model is part of the cache key, so changing it regenerates every line
    # rather than mixing models within a conversation.
    GEMINI_TTS_MODEL = "gemini-3.8-flash-tts"
    GEMINI_INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
    # Clips made with gemini-2.5-flash-preview-tts were keyed without a model;
    # legacy_cached_path finds them for missions not yet regenerated. A sidecar
    # names this model only when its file is on such a legacy key.
    LEGACY_TTS_MODEL = "gemini-2.5-flash-preview-tts"
    # Engine-root cache so pre-generated MP3s can be committed to git and are
    # found in both standalone and mounted (Hacktivity) mode without relying on
    # the host app's Rails.root.
    CACHE_DIR = BreakEscape::Engine.root.join("tts_cache")

    # The scenario folder a game's clips live under. A test game made by
    # tools/playtest/swap-scenario-game.rb keeps its host mission's name but
    # records the swapped scenario's folder in scenario_data["ttsScenario"]. That
    # value is untrusted (it sits in the game's data): only a plain folder name
    # (letters, digits, _ and -, not starting with a dot) that exists under
    # scenarios/ is taken, and only for a game that has a host mission; anything
    # else falls back to the mission name. tts_cache/<folder> need not exist yet:
    # a swapped scenario with no clips still counts as swapped (it never borrows
    # the host's voices), and generate creates the folder on first write.
    SWAP_FOLDER_FORMAT = /\A[A-Za-z0-9][A-Za-z0-9_-]*\z/
    def self.scenario_folder(mission_name, scenario_data, scenarios_dir: BreakEscape::Engine.root.join("scenarios"))
      return mission_name if mission_name.blank?

      swap = scenario_data.is_a?(Hash) ? scenario_data["ttsScenario"] : nil
      if swap.is_a?(String) && swap.match?(SWAP_FOLDER_FORMAT) && File.directory?(File.join(scenarios_dir.to_s, swap))
        swap
      else
        mission_name
      end
    end

    # The text normalisation behind every cache key: lowercase, punctuation
    # stripped, whitespace collapsed. Shared by the batch processor and the cache
    # pruner so all three compute identical keys.
    def self.normalize_text(text)
      text.to_s.downcase.gsub(/[^\w\s]/, "").strip.gsub(/\s+/, " ")
    end

    # What the client's player_name() ink function can print (person-chat and
    # phone-chat bind it to gameState.playerName, else "Agent"). The cache
    # pruner keeps clips for any of these.
    PLAYER_NAME_VALUES = ["Agent", "Agent Zero", "Agent 0x00"].freeze
    # The player name the server holds for a game, and so the only one the
    # endpoint voices in a player_name() line (InkTextValidator fills the slot
    # with it; the request's spelling is never voiced). Nothing in the client
    # sets gameState.playerName today, so the client prints this fallback. If
    # a real name is ever wired into playerName, it must come from a value the
    # server holds for the game (never the request) and GamesController#
    # tts_player_name must return it, or every such line plays unvoiced.
    PLAYER_NAME_DEFAULT = "Agent".freeze

    # How the endpoint compares a requested `text` with the scenario's own lines
    # (InkTextValidator, ScenarioBarkValidator, TtsLineExtractor#spoken_line).
    # Unicode NFC, ASCII letters lowercased (no other case folding: Unicode
    # folds the Kelvin sign to "k" and long s to "s"), every run of whitespace
    # (any script's spaces) one space, then only letters, combining marks,
    # digits and "_" of any script kept, so a non-ASCII letter must match
    # exactly. Punctuation, symbols and invisible characters (zero-width, bidi
    # controls, BOM) drop out; lookalike letters from another script (Cyrillic,
    # Greek, fullwidth, small capitals) and stray combining marks stay, so a
    # request carrying them matches no line. normalize_text, the key's rule,
    # drops every non-ASCII character and would let them through.
    # A match only chooses a line: the endpoint voices and keys the line's own
    # text, never the request. nil for a string that is not valid Unicode.
    def self.match_form(text)
      return nil unless text.is_a?(String)

      utf8 = text.encoding == Encoding::UTF_8 ? text : text.dup.force_encoding(Encoding::UTF_8)
      return nil unless utf8.valid_encoding?

      utf8.unicode_normalize(:nfc).downcase(:ascii)
          .gsub(/[\p{Z}\s]+/, " ")
          .gsub(/[^\p{L}\p{M}\p{N}_ ]/, "")
          .gsub(/ +/, " ").strip
    rescue ArgumentError, Encoding::CompatibilityError
      nil
    end

    # The text sent to the voice. 3.8 reads a hyphen between letters aloud
    # ("payroll hyphen notices", lab_social_engineering's Dev), so it becomes a
    # space; the key is still made from the line as written, which normalising
    # already strips the hyphen from. Digits keep theirs (dates, ranges).
    # "802.1X" is respelt because the voice says "eight oh two point one X".
    # m03's survey job id "ZD-S-214" is read letter by letter, then digit by digit.
    def self.spoken_text(text)
      text.to_s.gsub(/\bZD-S-214\b/, "Z D S two one four")
          .gsub(/(?<=\p{L})-(?=\p{L})/, " ")
          .gsub(/\b802\.1X\b/i, "eight oh two dot one X")
    end

    # A per-line performance note in ink: `#delivery: quietly, almost to herself`.
    # It goes to the voice as a note for that line only and is never shown.
    DELIVERY_TAG = /\A\s*delivery\s*:\s*(.*)\z/im
    MAX_DELIVERY_LENGTH = 200

    # The delivery note in a line's tags (the last one wins), or nil.
    def self.delivery_from_tags(tags)
      Array(tags).reverse_each do |tag|
        m = tag.to_s.match(DELIVERY_TAG)
        next unless m

        note = clean_delivery(m[1])
        return note if note
      end
      nil
    end

    def self.delivery_tag?(tag)
      tag.to_s.match?(DELIVERY_TAG)
    end

    # Whitespace the note cleaner collapses: ASCII whitespace plus the Unicode
    # spaces (a no-break space is easy to type on a Mac). tts-delivery.js uses
    # the same set, so both sides send and read the same note.
    DELIVERY_SPACE = /[\s\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+/

    # Whitespace collapsed and trimmed. nil (no note) when it is empty, when it
    # has no letter or digit left after normalising (`...`, `…`, a note in
    # non-ASCII script: it would key as untagged), or when it is longer than
    # MAX_DELIVERY_LENGTH. The client (deliveryFromTags) applies the same rules.
    def self.clean_delivery(note)
      note = note.to_s.gsub(DELIVERY_SPACE, " ").strip
      return nil if note.length > MAX_DELIVERY_LENGTH || normalize_text(note).empty?

      note
    end

    # Cache key for already-normalised text (see normalize_text). The model is
    # part of the key, so a model change regenerates every line. A delivery note
    # is added only when there is one, so an untagged line keeps the key it has
    # always had; it is normalised like the text ("Quietly." and "quietly" share).
    def self.cache_key_for_normalized(normalized, voice_name, style_prompt = nil, language_code = nil, delivery = nil)
      base = "#{normalized}|#{voice_name}|#{style_prompt}|#{language_code}|#{GEMINI_TTS_MODEL}"
      note = normalize_text(clean_delivery(delivery))
      base += "|delivery:#{note}" unless note.empty?
      Digest::MD5.hexdigest(base)
    end

    def self.cache_key(text, voice_name, style_prompt = nil, language_code = nil, delivery = nil)
      cache_key_for_normalized(normalize_text(text), voice_name, style_prompt, language_code, delivery)
    end

    # The style annotation sent with a line: the voice's style, then the line's
    # delivery note when it has one.
    def self.speech_style(style_prompt, delivery = nil)
      note = clean_delivery(delivery)
      return style_prompt.presence unless note

      ["#{style_prompt}".strip.presence, "For this line only: #{note.sub(/[.!?]*\z/, '')}."].compact.join(" ")
    end

    # Key of a clip made with gemini-2.5-flash-preview-tts, which was keyed
    # without a model. Still served as a fallback (legacy_cached_path), so the
    # cache pruner counts these as matched too.
    def self.legacy_cache_key_for_normalized(normalized, voice_name, style_prompt = nil, language_code = nil)
      Digest::MD5.hexdigest("#{normalized}|#{voice_name}|#{style_prompt}|#{language_code}")
    end

    def self.legacy_cache_key(text, voice_name, style_prompt = nil, language_code = nil)
      legacy_cache_key_for_normalized(normalize_text(text), voice_name, style_prompt, language_code)
    end

    def initialize
      @api_key = ENV["GEMINI_API_KEY"].presence ||
                 Rails.application.credentials.dig(Rails.env.to_sym, :gemini_api_key).presence
      @enabled = @api_key.present?
      @rate_limit_info = nil
    end

    def enabled?
      @enabled
    end

    # Return detected rate limit info, or nil if not yet available
    def rate_limit_info
      @rate_limit_info
    end


    # Generate or retrieve cached MP3 for text + voice.
    # Audio is stored under CACHE_DIR/{scenario_name}/{hash}.mp3 when a scenario
    # name is provided, falling back to CACHE_DIR/{hash}.mp3 for legacy callers.
    # If a flat (legacy) file exists for the same key it is migrated automatically.
    #
    # @param text [String] Dialog text to synthesize
    # @param voice_name [String] Gemini voice name (e.g., "Kore")
    # @param style_prompt [String, nil] Optional style instructions
    # @param language_code [String, nil] BCP-47 language code (e.g., "en-GB")
    # @param scenario_name [String, nil] Scenario directory name (e.g., "m01_first_contact")
    # @param npc_id [String, nil] Speaker, recorded in the sidecar only (not part of the key)
    # @return [Pathname, nil] Path to cached MP3 file, or nil on failure
    def generate(text, voice_name, style_prompt = nil, language_code = nil, scenario_name: nil, npc_id: nil, delivery: nil)
      return nil if text.blank?

      delivery = self.class.clean_delivery(delivery)
      cache_key = compute_cache_key(text, voice_name, style_prompt, language_code, delivery)
      mp3_path  = cache_path(cache_key, scenario_name)

      # Migrate a flat (legacy) file into the scenario subdir if needed
      migrate_flat_cache!(cache_key, mp3_path) if scenario_name.present?

      # Cache hit. Older files have no sidecar; record what this request asked
      # for so the cache pruner knows exactly which line the file holds.
      if File.exist?(mp3_path)
        Rails.logger.debug "[TTS] Cache hit: #{scenario_name}/#{cache_key}"
        unless File.exist?(sidecar_path(mp3_path))
          write_sidecar(mp3_path, text, voice_name, style_prompt, language_code, scenario_name,
                        source: "cache_hit", npc_id: npc_id, delivery: delivery)
        end
        return mp3_path
      end

      # Cache miss — generate via API (requires API key)
      return nil unless enabled?
      Rails.logger.info "[TTS] Cache miss, generating: #{text.truncate(60)} (voice: #{voice_name})"
      pcm_data = call_gemini_tts(self.class.spoken_text(text), voice_name,
                                 self.class.speech_style(style_prompt, delivery), language_code)
      return nil unless pcm_data

      FileUtils.mkdir_p(mp3_path.dirname)

      # Convert via uniquely named temp files and rename into place, so two
      # requests for the same line can't clobber each other and a crash can't
      # leave a half-written MP3 that later counts as a cache hit.
      tmp_base = mp3_path.dirname.join(".#{cache_key}.#{SecureRandom.hex(4)}")
      pcm_path = Pathname.new("#{tmp_base}.pcm")
      tmp_mp3  = Pathname.new("#{tmp_base}.mp3")
      File.binwrite(pcm_path, pcm_data)

      success = convert_pcm_to_mp3(pcm_path, tmp_mp3)
      File.rename(tmp_mp3, mp3_path) if success

      [pcm_path, tmp_mp3].each do |path|
        File.delete(path) if File.exist?(path)
      rescue => e
        Rails.logger.warn "[TTS] Failed to delete temp file #{path}: #{e.message}"
      end

      if success
        Rails.logger.info "[TTS] Generated: #{scenario_name}/#{cache_key}.mp3 (#{(File.size(mp3_path) / 1024.0).round(1)} KB)"
        write_sidecar(mp3_path, text, voice_name, style_prompt, language_code, scenario_name,
                      source: "generate", npc_id: npc_id, generated: Date.today.iso8601, delivery: delivery)
        mp3_path
      else
        nil
      end
    rescue QuotaExhaustedError
      # Callers (the TTS endpoint, the batch processor) handle this specifically
      raise
    rescue => e
      Rails.logger.error "[TTS] Error generating audio: #{e.class} - #{e.message}"
      Rails.logger.error e.backtrace.first(5).join("\n")
      nil
    end

    # Return the expected cache path for a given key and optional scenario name.
    # Public so TtsBatchProcessor can use it for cache-hit checks without calling generate.
    def cache_path(cache_key, scenario_name = nil)
      if scenario_name.present?
        CACHE_DIR.join(scenario_name, "#{cache_key}.mp3")
      else
        CACHE_DIR.join("#{cache_key}.mp3")
      end
    end

    # Compute the cache key for a set of TTS parameters.
    # Public so callers can check cache state without a generate call.
    def cache_key_for(text, voice_name, style_prompt = nil, language_code = nil, delivery = nil)
      compute_cache_key(text, voice_name, style_prompt, language_code, delivery)
    end

    # A clip from the previous model for this line, if one is still on disk.
    # Missions are moved to the new model one at a time, so for a mission not
    # yet regenerated this is its audio; elsewhere an older voice beats silence.
    def legacy_cached_path(text, voice_name, style_prompt = nil, language_code = nil, scenario_name: nil)
      return nil if text.blank?

      key = self.class.legacy_cache_key(text, voice_name, style_prompt, language_code)
      [cache_path(key, scenario_name), cache_path(key)].uniq.find { |path| File.exist?(path) }
    end

    # Path of the provenance sidecar for a cached MP3: <key>.json beside <key>.mp3.
    def sidecar_path(mp3_path)
      Pathname.new(mp3_path.to_s).sub_ext(".json")
    end

    # Write the provenance sidecar <key>.json beside <key>.mp3: exactly what the
    # clip says, in which voice, who says it and on which model. It is the only
    # record of a clip's provenance (one file per clip, so two branches that
    # generate audio for the same mission never conflict). The cache pruner and
    # `rake break_escape:tts:wasted` read it. Best effort: a failure never affects
    # the audio. Written to a temp file and renamed, so a crash can't leave a
    # truncated sidecar.
    #
    # source: "generate" (new audio), "cache_hit" (backfilled on a request for an
    # existing file), "batch" (backfilled by the batch processor) or "manifest"
    # (converted from the retired per-scenario manifest.json).
    # model: GEMINI_TTS_MODEL when the file's key is the current-model key for
    # these fields, LEGACY_TTS_MODEL when it is the pre-model key, else omitted.
    # generated: the date the audio was made; known only for "generate" (and
    # converted manifest entries), so backfills omit it.
    def write_sidecar(mp3_path, text, voice_name, style_prompt, language_code, scenario_name,
                      source: "generate", npc_id: nil, generated: nil, delivery: nil)
      key = File.basename(mp3_path.to_s, ".mp3")
      delivery = self.class.clean_delivery(delivery)
      data = {
        "key"          => key,
        "npc"          => npc_id,
        "text"         => text.to_s,
        "delivery"     => delivery,
        "voice"        => voice_name,
        "style"        => style_prompt,
        "language"     => language_code,
        "model"        => self.class.model_for_key(key, text, voice_name, style_prompt, language_code, delivery),
        "scenario"     => scenario_name,
        "source"       => source,
        "generated"    => generated,
        "recorded_at"  => Time.now.utc.iso8601
      }
      # npc, model, generated and delivery are left out when unknown or absent
      # (an untagged line's sidecar is as it always was); style and language
      # stay (null is a real value there, and part of the key).
      data.delete_if { |k, v| v.nil? && %w[npc model generated delivery].include?(k) }
      self.class.write_sidecar_file(sidecar_path(mp3_path), data)
    rescue => e
      Rails.logger.warn "[TTS] Could not write sidecar for #{mp3_path}: #{e.message}"
      nil
    end

    # The model a clip on this key was made with, judged from the key alone.
    # Previous-model clips never had a delivery note.
    def self.model_for_key(key, text, voice_name, style_prompt, language_code, delivery = nil)
      if key == cache_key(text, voice_name, style_prompt, language_code, delivery)
        GEMINI_TTS_MODEL
      elsif clean_delivery(delivery).nil? && key == legacy_cache_key(text, voice_name, style_prompt, language_code)
        LEGACY_TTS_MODEL
      end
    end

    # Atomic JSON write: unique dot-prefixed temp file (matched by .gitignore's
    # *.tmp pattern) renamed over the target.
    def self.write_sidecar_file(path, data)
      path = Pathname.new(path.to_s)
      tmp = path.dirname.join(".#{path.basename('.json')}.#{SecureRandom.hex(4)}.json.tmp")
      File.write(tmp, JSON.pretty_generate(data) + "\n")
      File.rename(tmp, path)
      path
    ensure
      File.delete(tmp) if tmp && File.exist?(tmp)
    end

    # The voice FX preset baked into a cached clip (tools/voice_fx/bake.py), or nil.
    # Only when the clip's sidecar marker records this exact file: a clip
    # regenerated since (a new sidecar, no marker) or swapped by hand is clean.
    def self.baked_voice_fx(mp3_path)
      return nil if mp3_path.blank?

      sidecar = Pathname.new(mp3_path.to_s).sub_ext(".json")
      return nil unless sidecar.file?

      mark = (JSON.parse(sidecar.read) rescue nil)&.dig("voice_fx")
      return nil unless mark.is_a?(Hash) && mark["preset"].is_a?(String) && mark["preset"].match?(/\A[a-z0-9-]{1,40}\z/)
      return nil unless mark["baked_md5"] == Digest::MD5.file(mp3_path.to_s).hexdigest

      mark["preset"]
    end

    # The current-model key a sidecar's fields make (its delivery note included).
    def self.sidecar_cache_key(data)
      cache_key(*data.values_at("text", "voice", "style", "language", "delivery"))
    end

    # Parsed sidecars in one cache directory, as { key => data }. Unreadable
    # sidecars and temp files are skipped.
    def self.read_sidecars(dir)
      Dir.glob(Pathname.new(dir.to_s).join("*.json").to_s).sort.each_with_object({}) do |path, out|
        data = JSON.parse(File.read(path)) rescue nil
        next unless data.is_a?(Hash) && data["text"].is_a?(String)
        out[File.basename(path, ".json")] = data
      end
    end

    private

    # Parse rate limit info from Gemini API response headers or error details
    # The API may include X-Goog-* headers or rate limit details in error responses
    def extract_rate_limit_info(response)
      # Try to extract from response headers first
      rpm = extract_header_value(response, ['x-goog-ratelimit-requests-per-minute', 'X-Goog-Ratelimit-Requests-Per-Minute'])
      rpd = extract_header_value(response, ['x-goog-ratelimit-requests-per-day', 'X-Goog-Ratelimit-Requests-Per-Day'])

      # If not in headers, try to parse from error body (for 429 responses)
      if response.code == "429" && response.body.present?
        parsed = JSON.parse(response.body.to_s) rescue {}
        details = parsed.dig("error", "details") || []
        details.each do |detail|
          if detail["@type"]&.include?("QuotaExceeded") || detail["@type"]&.include?("ResourceExhausted")
            # Some fields may be in metadata
            metadata = detail.dig("metadata") || {}
            rpm ||= metadata["requests_per_minute"]&.to_i
            rpd ||= metadata["requests_per_day"]&.to_i
          end
        end
      end

      if rpm.present? || rpd.present?
        @rate_limit_info = RateLimitInfo.new(rpm&.to_i, rpd&.to_i, Time.now)
      end

      @rate_limit_info
    end

    # Extract header value, checking multiple possible case variations
    def extract_header_value(response, header_names)
      return nil unless response.respond_to?(:each_header)

      header_names.each do |name|
        response.each_header do |key, value|
          return value.to_i if key.downcase == name.downcase
        end
      end
      nil
    end
    # The API returns either a "retryDelay":"8031s" field in details, or a
    # human-readable "2h13m51s" string in the message.
    def parse_retry_delay(body)
      parsed = JSON.parse(body.to_s) rescue {}

      # Prefer the structured retryDelay from RetryInfo details
      details = parsed.dig("error", "details") || []
      details.each do |detail|
        if detail["@type"]&.include?("RetryInfo") && detail["retryDelay"]
          delay_str = detail["retryDelay"].to_s
          return delay_str.to_i if delay_str =~ /\A\d+s?\z/
        end
      end

      # Fall back to parsing "2h13m51s" from the error message
      msg = parsed.dig("error", "message").to_s
      if msg =~ /retry in\s+((?:\d+h)?(?:\d+m)?(?:\d+(?:\.\d+)?s)?)/i
        parse_duration($1)
      end
    rescue
      nil
    end

    def parse_duration(str)
      total = 0
      total += $1.to_i * 3600 if str =~ /(\d+)h/
      total += $1.to_i * 60   if str =~ /(\d+)m/
      total += $1.to_f         if str =~ /(\d+(?:\.\d+)?)s/
      total > 0 ? total.ceil : nil
    end

    def migrate_flat_cache!(cache_key, new_path)
      flat_path = CACHE_DIR.join("#{cache_key}.mp3")
      return unless File.exist?(flat_path)
      return if File.exist?(new_path)

      FileUtils.mkdir_p(new_path.dirname)
      FileUtils.mv(flat_path, new_path)
      flat_sidecar = sidecar_path(flat_path)
      FileUtils.mv(flat_sidecar, sidecar_path(new_path)) if File.exist?(flat_sidecar)
      Rails.logger.info "[TTS] Migrated #{cache_key}.mp3 → #{new_path.relative_path_from(CACHE_DIR)}"
    rescue => e
      Rails.logger.warn "[TTS] Migration failed for #{cache_key}: #{e.message}"
    end

    def compute_cache_key(text, voice_name, style_prompt = nil, language_code = nil, delivery = nil)
      self.class.cache_key(text, voice_name, style_prompt, language_code, delivery)
    end

    def call_gemini_tts(text, voice_name, style_prompt, language_code = nil)
      uri = URI("#{GEMINI_INTERACTIONS_URL}?key=#{@api_key}")

      # 3.8 speaks the input text verbatim, so the style prompt goes in a
      # speech_metadata annotation rather than in front of the line.
      content = { type: "text", text: text }
      content[:annotations] = [{ type: "speech_metadata", style: style_prompt }] if style_prompt.present?

      speaker = { voice: voice_name }
      speaker[:language] = language_code if language_code.present?

      body = {
        model: GEMINI_TTS_MODEL,
        input: [{ type: "user_input", content: [content] }],
        # Raw PCM rather than the default WAV, to suit convert_pcm_to_mp3
        response_format: { type: "audio", mime_type: "audio/l16", sample_rate: 24_000 },
        generation_config: { speech_config: [speaker] }
      }

      http = Net::HTTP.new(uri.host, uri.port)
      http.use_ssl = true
      http.open_timeout = 15
      http.read_timeout = 60

      request = Net::HTTP::Post.new(uri)
      request["Content-Type"] = "application/json"
      request.body = body.to_json

      response = http.request(request)

      unless response.is_a?(Net::HTTPSuccess)
        body_preview = response.body.to_s.truncate(400)
        Rails.logger.error "[TTS] Gemini API error: #{response.code} #{body_preview}"

        # Extract rate limit info from error response if available
        extract_rate_limit_info(response)

        # Surface quota exhaustion clearly so callers (e.g. batch processor) can
        # detect it and abort early rather than retrying hundreds of times.
        if response.code == "429"
          # The Interactions API's error body may carry no RetryInfo, so fall
          # back to the HTTP header before giving up on a delay.
          retry_seconds = parse_retry_delay(response.body) || response['Retry-After'].to_s[/\A\d+\z/]&.to_i
          raise QuotaExhaustedError.new(retry_seconds)
        end

        return nil
      end

      # Try to extract rate limit info from successful response headers too
      extract_rate_limit_info(response)

      parsed = JSON.parse(response.body)
      audio_part = Array(parsed["steps"]).flat_map { |step| Array(step["content"]) }
                                         .find { |part| part["type"] == "audio" }
      audio_data = audio_part&.dig("data")

      unless audio_data
        Rails.logger.error "[TTS] No audio data in Gemini response (status: #{parsed['status'].inspect})"
        Rails.logger.debug "[TTS] Full response: #{response.body.to_s.truncate(500)}"
        return nil
      end

      Base64.decode64(audio_data)
    end

    def convert_pcm_to_mp3(pcm_path, mp3_path)
      # Gemini returns 16-bit signed little-endian PCM at 24kHz, mono
      stdout, stderr, status = Open3.capture3(
        "ffmpeg", "-y",
        "-f", "s16le",
        "-ar", "24000",
        "-ac", "1",
        "-i", pcm_path.to_s,
        "-codec:a", "libmp3lame",
        "-qscale:a", "4",
        mp3_path.to_s
      )

      unless status.success?
        Rails.logger.error "[TTS] ffmpeg conversion failed: #{stderr.truncate(200)}"
        return false
      end

      true
    end
  end
end
