require 'base64'
require 'digest'
require 'json'
require 'open3'
require 'securerandom'
require 'time'

module BreakEscape
  # Play companion, slice 1 (tmp/handover/companion/PLAN.md, review R1 lines 115-140).
  # A development-only feedback panel for the repo owner. Everything here fails closed:
  # a missing or malformed setting, an unknown owner or any error means "not allowed",
  # and the controller answers 404 with nothing on the page.
  #
  # Autoloaded from lib/ (Zeitwerk), never required from lib/break_escape.rb, so a dev code
  # reload drops module state. Nothing that matters lives in memory: sequence numbers are
  # read from the files under a lock. Only the rate bucket is in memory, and a reset on
  # reload is harmless.
  module Companion
    OWNER_FORMAT = /\A(User|DemoUser):(\d{1,18})\z/
    COOKIE = :be_companion_owner
    TOKEN_FORMAT = /\A[A-Za-z0-9_-]{32,128}\z/
    # The owner token, and so the cookie made from it, lasts 7 days from the file's mtime.
    TOKEN_MAX_AGE = 7 * 24 * 60 * 60
    ROOT_PARTS = %w[tmp handover companion].freeze

    KINDS = %w[bug confusing boring looks_wrong great idea].freeze
    TEXT_MAX = 2_000
    CONTEXT_MAX = 64 * 1024
    PICTURE_MAX = 1_500_000
    BODY_MAX = 2 * 1024 * 1024
    INBOX_LINE_MAX = 1024
    RATE_PER_MINUTE = 20
    # The guide's heartbeat file (tools/companion/watch.sh touches it every 10 s) counts as
    # "listening" while it is at most this many seconds old.
    HEARTBEAT_MAX_AGE = 35
    # Questions to the guide (POST say) have their own bucket.
    SAY_PER_MINUTE = 30
    FOLDER_MAX = 200 * 1024 * 1024
    ALL_SESSIONS_MAX = 1024 * 1024 * 1024

    # The guide's outbox (tools/companion/send.rb writes it). Lines over OUTBOX_LINE_MAX bytes,
    # counted without the newline, are skipped; at most OUTBOX_BATCH lines go out per request;
    # only the last OUTBOX_READ_MAX bytes of the file are read. "cmd" is served only to the
    # hand-over it names, while the guide holds control (slice 4).
    OUTBOX_KINDS = %w[say ask sections handback cmd].freeze
    OUTBOX_LINE_MAX = 4096
    OUTBOX_BATCH = 50
    OUTBOX_READ_MAX = 1024 * 1024
    # send.rb writes "seq" first, so a line already shown is known without parsing it.
    OUTBOX_SEQ_PREFIX = /\A\{"seq":(\d+)/.freeze
    SECTION_ID = /\A(aim|task|room|section):[A-Za-z0-9_-]{1,80}\z/

    # Slice 3: story beats the page reports (POST beat), each with the id fields it may carry,
    # required first. Ids only: no text, no title, no value ever rides on a beat.
    BEATS = {
      'room_entered' => [%w[room], []],
      'conversation_start' => [%w[npc], %w[room]],
      'conversation_end' => [%w[npc], %w[room]],
      'aim_complete' => [%w[aim], %w[room]],
      'task_complete' => [%w[task], %w[aim room]],
      'minigame_open' => [%w[minigame], %w[room]],
      'minigame_close' => [%w[minigame], %w[room]],
      'mission_end' => [[], %w[aim room]]
    }.freeze
    BEAT_ID = /\A[A-Za-z0-9_][A-Za-z0-9_.:-]{0,63}\z/
    BEAT_BODY_MAX = 1024
    BEAT_PER_MINUTE = 60
    # The owner's choice for the guide's own questions: on, quiet (held until asked), off (none,
    # and no beats are written). Kept in settings.json; status reports it.
    PROACTIVE = %w[on quiet off].freeze
    SETTING_PER_MINUTE = 20

    # Slice 4: who drives (control.json in the session folder). See S1_CONTRACT.md, "Slice 4".
    CONTROL_FILE = 'control.json'.freeze
    CONTROL_KEYS = %w[holder epoch handover tab seen goal pace since reason].freeze
    CONTROL_READ_MAX = 4096
    CONTROL_BODY_MAX = 4096
    HOLDERS = %w[owner guide].freeze
    TAB_FORMAT = /\A[0-9a-f-]{36}\z/
    HANDOVER_FORMAT = /\A[0-9a-f]{16}\z/
    EPOCH_DIGITS = 18
    # A guide holder whose tab has not been seen for this long has lapsed back to the owner;
    # a reload take-back changes nothing while the holding tab was seen this recently.
    LAPSE_SECONDS = 5
    HAND_OVER_PER_MINUTE = 30
    STEP_REASON_MAX = 200
    ACTIONS = %w[hand_over take_back hand_back].freeze
    RULES_PATH = %w[public break_escape js companion rules.json].freeze
    CMD_KEYS = %w[seq t kind epoch handover note goal steps].freeze

    PNG_HEAD = "\x89PNG\r\n\x1A\n".b.freeze
    PNG_TAIL = "IEND\xAEB`\x82".b.freeze
    JPEG_HEAD = "\xFF\xD8\xFF".b.freeze
    JPEG_TAIL = "\xFF\xD9".b.freeze

    # A path, folder or file that failed a safety check (a symlink, a non-integer id).
    class Refused < StandardError; end
    # The session folder or all sessions together are over their cap.
    class Full < StandardError; end

    RATE_LOCK = Mutex.new
    RATE_BUCKETS = {} # rubocop:disable Style/MutableConstant -- per-process, reset on reload by design
    RULES_LOCK = Mutex.new
    RULES_CACHE = {} # rubocop:disable Style/MutableConstant -- per-process, keyed by the file's mtime and size
    CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F]/.freeze

    class << self
      # Gate 1. The one predicate tests stub.
      def dev_env?
        Rails.env.development?
      end

      # Gates 1 and 2: whether the routes are drawn at all (evaluated when routes load).
      def routes_enabled?
        dev_env? && ENV['BREAK_ESCAPE_COMPANION'] == '1'
      rescue StandardError
        false
      end

      # { kind: 'User'|'DemoUser', id: Integer } from BREAK_ESCAPE_COMPANION_OWNER, or nil.
      def owner(value = ENV['BREAK_ESCAPE_COMPANION_OWNER'])
        m = OWNER_FORMAT.match(value.to_s)
        m && { kind: m[1], id: m[2].to_i }
      end

      # Gate 3 for this player and request. A DemoUser (every standalone visitor is the
      # same one) also needs a loopback request and the owner cookie, whatever the
      # standalone flag says (review G1, G2). claim: true skips the cookie, for the claim
      # route that sets it.
      def allowed?(player, request, cookies, claim: false)
        return false unless routes_enabled?

        own = owner
        return false unless own && player
        return false unless player.class.name.to_s.demodulize == own[:kind] && player.id == own[:id]

        if player.is_a?(BreakEscape::DemoUser)
          return false unless request&.local?
          return false unless claim || cookie_valid?(cookies)
        end
        true
      rescue StandardError
        false
      end

      # --- owner token and cookie (standalone) ---

      def root_base
        BreakEscape::Engine.root
      end

      def root_dir
        Pathname.new(root_base.to_s).join(*ROOT_PARTS)
      end

      # The owner token, or nil: a regular file (not a symlink), readable by its owner only,
      # holding one token of the right shape, written within the last TOKEN_MAX_AGE.
      def owner_token
        path = root_dir.join('owner.token').to_s
        st = File.lstat(path)
        return nil unless st.file? && (st.mode & 0o077).zero? && st.size <= 512
        return nil if Time.now - st.mtime > TOKEN_MAX_AGE

        token = File.open(path, File::RDONLY | File::NOFOLLOW, &:read).to_s.strip
        token.match?(TOKEN_FORMAT) ? token : nil
      rescue StandardError
        nil
      end

      def token_digest(token)
        Digest::SHA256.hexdigest("be-companion:#{token}")
      end

      # Whether a claimed token matches the file, compared in constant time.
      def claim_valid?(given)
        token = owner_token
        return false unless token && given.is_a?(String) && given.match?(TOKEN_FORMAT)

        ActiveSupport::SecurityUtils.secure_compare(token_digest(given), token_digest(token))
      end

      def cookie_valid?(cookies)
        token = owner_token
        return false unless token && cookies

        value = cookies.signed[COOKIE]
        value.is_a?(String) && ActiveSupport::SecurityUtils.secure_compare(value, token_digest(token))
      rescue StandardError
        false
      end

      # --- rate ---

      # One bucket per game and kind of request: 20 feedback items, 30 questions a minute.
      def rate_ok?(game_id, now: Time.now.to_f, bucket: :feedback, limit: RATE_PER_MINUTE)
        RATE_LOCK.synchronize do
          stamps = (RATE_BUCKETS[bucket == :feedback ? game_id : [bucket, game_id]] ||= [])
          stamps.reject! { |t| t < now - 60 }
          return false if stamps.size >= limit

          stamps << now
          true
        end
      end

      def reset_rate!
        RATE_LOCK.synchronize { RATE_BUCKETS.clear }
      end

      # --- paths ---

      def game_id_for(game)
        id = game.respond_to?(:id) ? game.id : nil
        raise Refused, 'game id' unless id.is_a?(Integer) && id.positive?

        id
      end

      # The game's session folder, created one component at a time below Engine.root.
      # Every component must be a real directory, never a symlink.
      def session_dir(game)
        id = game_id_for(game)
        ensure_dirs(root_base, *ROOT_PARTS, 'sessions', id.to_s)
      end

      # The session folder if it exists and every component is a real directory, else nil.
      # Creates nothing.
      def existing_session_dir(game)
        id = game_id_for(game)
        path = Pathname.new(root_base.to_s)
        [*ROOT_PARTS, 'sessions', id.to_s].each do |part|
          path = path.join(part)
          st = File.lstat(path.to_s)
          return nil if st.symlink? || !st.directory? || st.uid != Process.euid
        end
        (File.lstat(path.to_s).mode & 0o022).zero? && (File.lstat(path.parent.to_s).mode & 0o022).zero? ? path : nil
      rescue Errno::ENOENT, Errno::ENOTDIR
        nil
      end

      # Creates each folder below base that is missing (mode 700). A folder that already exists is
      # accepted (watch.sh may make sessions/<id> first) when it is a real directory, never a
      # symlink, owned by this process's user. Folders from "sessions" down must also not be
      # writable by group or others.
      def ensure_dirs(base, *parts)
        path = Pathname.new(base.to_s)
        check_dir!(File.lstat(path.to_s), private: false)
        private_from = parts.index('sessions') || (base.to_s.include?('/sessions/') ? 0 : parts.size)

        parts.each_with_index do |part, i|
          raise Refused, 'part' unless part.is_a?(String) && part.match?(/\A[a-z0-9_]+\z/)

          path = path.join(part)
          begin
            Dir.mkdir(path.to_s, 0o700)
          rescue Errno::EEXIST
            nil
          end
          check_dir!(File.lstat(path.to_s), private: i >= private_from)
        end
        path
      end

      def check_dir!(stat, private:)
        raise Refused, 'not a directory' if stat.symlink? || !stat.directory?
        raise Refused, 'owner' unless stat.uid == Process.euid
        raise Refused, 'mode' if private && (stat.mode & 0o022).nonzero?
      end

      # Whether a guide session touched guide.alive within the last 35 seconds. Creates nothing.
      def listening?(game, now: Time.now)
        age = guide_age(game, now: now)
        !age.nil? && age <= HEARTBEAT_MAX_AGE
      end

      # Whole seconds since the guide last touched guide.alive, or nil when there is no
      # heartbeat file (or it is not a plain file). A clock skew into the future counts as 0.
      def guide_age(game, now: Time.now)
        dir = existing_session_dir(game)
        return nil unless dir

        st = File.lstat(dir.join('guide.alive').to_s)
        st.file? ? [(now - st.mtime).floor, 0].max : nil
      rescue SystemCallError, Refused
        nil
      end

      # --- the guide's outbox (slice 2b) ---

      # [lines, last_seq]: the outbox lines with a seq above `after`, oldest first, at most
      # OUTBOX_BATCH, each checked and cut down to the fields its kind allows (masked by the
      # caller); lines that fail the check do not count towards the batch. last_seq is the
      # highest seq of a line that parses in what was read. Creates nothing and follows no
      # symlink. An unfinished last line (no newline yet) waits for the next request.
      # control: the state from control_state; a "cmd" line is served only when it names that
      # state's epoch and hand-over while the guide holds control.
      def outbox_lines(game, after:, control: nil)
        text = read_outbox(game)
        return [[], 0] unless text

        lines = {}
        seen = []
        last = 0
        # Split as bytes: String#split raises on the whole text if one line is not UTF-8
        text.b.split("\n").each do |raw|
          next if raw.bytesize > OUTBOX_LINE_MAX || !raw.force_encoding(Encoding::UTF_8).valid_encoding?

          seq = raw[OUTBOX_SEQ_PREFIX, 1]&.to_i
          next seen << [seq, raw] if seq && seq <= after

          line = parse_outbox_line(raw)
          next unless line

          last = [last, line['seq']].max
          next unless line['seq'] > after && OUTBOX_KINDS.include?(line['kind'])

          clean = clean_outbox_line(line, control)
          lines[line['seq']] ||= clean if clean
        end
        [lines.keys.sort.first(OUTBOX_BATCH).map { |seq| lines[seq] }, highest_seq(seen, last)]
      end

      # The higher of `last` and the seq of the highest line in `seen` ([prefix seq, raw]) that
      # parses: tried from the top, so usually one parse.
      def highest_seq(seen, last)
        seen.sort_by { |seq, _| -seq }.each do |seq, raw|
          break if seq <= last

          line = parse_outbox_line(raw)
          return [last, line['seq']].max if line
        end
        last
      end

      # The highest seq in the outbox (0 when there is none): where a freshly loaded page starts.
      def outbox_seq(game)
        outbox_lines(game, after: Float::INFINITY)[1]
      end

      # The outbox's complete lines (the last OUTBOX_READ_MAX bytes of them) as UTF-8, or nil.
      def read_outbox(game)
        dir = existing_session_dir(game)
        return nil unless dir

        File.open(dir.join('outbox.jsonl').to_s, File::RDONLY | File::NOFOLLOW | File::NONBLOCK) do |f|
          return nil unless f.stat.file?

          size = f.stat.size
          start = [size - OUTBOX_READ_MAX, 0].max
          f.seek(start)
          bytes = f.read(OUTBOX_READ_MAX).to_s.b
          # A cut first line and an unfinished last one are dropped
          bytes = bytes.sub(/\A[^\n]*\n/n, '') if start.positive?
          bytes = bytes[0..bytes.rindex("\n")] if bytes.include?("\n")
          bytes = String.new unless bytes.end_with?("\n")
          bytes.force_encoding(Encoding::UTF_8)
        end
      rescue Errno::ENOENT, Errno::ELOOP, Errno::ENOTDIR, Errno::EACCES, Errno::ENXIO
        nil
      end

      def parse_outbox_line(raw)
        return nil unless raw.valid_encoding?

        parsed = JSON.parse(raw, max_nesting: 4)
        return nil unless parsed.is_a?(Hash) && parsed['seq'].is_a?(Integer) && parsed['seq'].positive?

        parsed
      rescue JSON::ParserError, JSON::NestingError, EncodingError
        nil
      end

      # Only the fields the kind allows, each of the right shape; nil when a required one is wrong.
      def clean_outbox_line(line, control = nil)
        return clean_cmd(line, control) if line['kind'] == 'cmd'

        out = { 'seq' => line['seq'], 'kind' => line['kind'] }
        out['t'] = line['t'] if line['t'].is_a?(String) && line['t'].length <= 40
        case line['kind']
        when 'say', 'ask'
          return nil unless outbox_text?(line['text'], TEXT_MAX)

          out['text'] = line['text']
          out['beat'] = line['beat'] if line['kind'] == 'ask' && line['beat'].is_a?(String) && line['beat'].match?(/\A[a-z0-9_:-]{1,80}\z/i)
        when 'handback'
          return nil unless outbox_text?(line['why'], TEXT_MAX)

          out['why'] = line['why']
          out['epoch'] = line['epoch'] if line['epoch'].is_a?(Integer) && !line['epoch'].negative?
        when 'sections'
          items = line['items']
          return nil unless items.is_a?(Array) && items.size.between?(1, 30)

          out['items'] = items.filter_map do |i|
            next unless i.is_a?(Hash) && i['id'].is_a?(String) && i['id'].match?(SECTION_ID) && outbox_text?(i['label'], 120)

            { 'id' => i['id'], 'label' => i['label'] }
          end
          return nil if out['items'].empty?
        end
        out
      end

      def outbox_text?(value, max)
        value.is_a?(String) && !value.strip.empty? && value.length <= max
      end

      # --- slice 4: the rules table and cmd lines ---

      def rules_path
        Pathname.new(BreakEscape::Engine.root.to_s).join(*RULES_PATH)
      end

      # The rules table (public/break_escape/js/companion/rules.json) as a frozen Hash, or nil
      # when it is missing or not of the expected shape: then no cmd is served and no hand-over
      # or hand-back is accepted. take_back needs none of it.
      def rules
        path = rules_path.to_s
        st = File.lstat(path)
        return nil unless st.file?

        key = [st.mtime.to_f, st.size]
        RULES_LOCK.synchronize do
          unless RULES_CACHE[:key] == key
            parsed = JSON.parse(File.open(path, File::RDONLY | File::NOFOLLOW) { |f| f.read(64 * 1024) })
            ok = rules_shape_ok?(parsed)
            RULES_CACHE.replace(key: key, rules: ok ? parsed.freeze : nil)
          end
          RULES_CACHE[:rules]
        end
      rescue SystemCallError, JSON::ParserError, EncodingError
        nil
      end

      def rules_shape_ok?(rules)
        rules.is_a?(Hash) && rules['ops'].is_a?(Hash) && rules['ops'].values.all?(Hash) &&
          rules['id_pattern'].is_a?(String) && rules['max_steps'].is_a?(Integer) && rules['note_max'].is_a?(Integer) &&
          %w[goal_types take_back_why hand_back_why].all? { |k| rules[k].is_a?(Array) } && rules['paces'].is_a?(Hash)
      end

      # id_pattern anchored to the whole string, compiled once per pattern; nil when it does not compile.
      def id_regexp(rules, key = 'id_pattern')
        pattern = rules[key]
        return nil unless pattern.is_a?(String)

        RULES_LOCK.synchronize do
          ids = (RULES_CACHE[:ids] ||= {})
          ids[pattern] = (Regexp.new("\\A(?:#{pattern})\\z") rescue false) unless ids.key?(pattern) # rubocop:disable Style/RescueModifier
          ids[pattern] || nil
        end
      end

      def epoch_ok?(value)
        value.is_a?(Integer) && !value.negative? && value.to_s.length <= EPOCH_DIGITS
      end

      def tab_ok?(value)
        value.is_a?(String) && value.match?(TAB_FORMAT)
      end

      def handover_ok?(value)
        value.is_a?(String) && value.match?(HANDOVER_FORMAT)
      end

      # A value of a rules.json type: "id", "target" (an id or a door's id), "dir", "key", or the name of a [min, max] range of
      # whole numbers or a list of strings in the file.
      def rule_value_ok?(rules, type, value)
        case type
        when 'id' then value.is_a?(String) && id_regexp(rules)&.match?(value) || false
        when 'target'
          rule_value_ok?(rules, 'id', value) ||
            (value.is_a?(String) && id_regexp(rules, 'door_id_pattern')&.match?(value) || false)
        when 'dir' then value.is_a?(String) && Array(rules['dirs']).include?(value)
        when 'key' then value.is_a?(String) && Array(rules['keys']).include?(value)
        else
          spec = rules[type]
          if spec.is_a?(Array) && spec.size == 2 && spec.all?(Integer)
            value.is_a?(Integer) && value.between?(*spec)
          else
            spec.is_a?(Array) && value.is_a?(String) && spec.include?(value)
          end
        end
      end

      # One step: a known op with only its own fields, each of its type (a "name?" field may be left out).
      def step_ok?(rules, step)
        return false unless step.is_a?(Hash) && step['op'].is_a?(String)

        fields = rules['ops'][step['op']]
        return false unless fields.is_a?(Hash)
        return false unless (step.keys - ['op'] - fields.keys.map { |k| k.delete_suffix('?') }).empty?

        fields.all? do |name, type|
          key = name.delete_suffix('?')
          step.key?(key) ? rule_value_ok?(rules, type, step[key]) : name.end_with?('?')
        end
      end

      # A goal {type, id?}: type in goal_types; id, when given, a full section id under that type.
      def goal_ok?(goal, rules)
        return false unless goal.is_a?(Hash) && goal['type'].is_a?(String) && (goal.keys - %w[type id]).empty?
        return false unless rules['goal_types'].include?(goal['type'])

        !goal.key?('id') || (goal['id'].is_a?(String) && goal['id'].match?(SECTION_ID) && goal['id'].start_with?("#{goal['type']}:"))
      end

      def note_ok?(note, rules)
        note.is_a?(String) && note.valid_encoding? && note.length <= rules['note_max'] && !note.match?(CONTROL_CHARS)
      end

      # Whether a cmd line has the shape every reader accepts (send.rb, commands.js and this):
      # known keys only, epoch, hand-over, 1 to max_steps good steps, optional note and goal.
      # Who holds control is not checked here.
      def cmd_shape_ok?(line, rules = self.rules)
        return false unless rules && line.is_a?(Hash) && line['kind'] == 'cmd' && (line.keys - CMD_KEYS).empty?
        return false unless epoch_ok?(line['epoch']) && handover_ok?(line['handover'])

        steps = line['steps']
        return false unless steps.is_a?(Array) && steps.size.between?(1, rules['max_steps']) && steps.all? { |s| step_ok?(rules, s) }
        return false if line.key?('note') && !note_ok?(line['note'], rules)

        !line.key?('goal') || goal_ok?(line['goal'], rules)
      end

      # A cmd line cut to its fields, or nil unless the guide holds control at the line's epoch
      # and hand-over and the whole line is good.
      def clean_cmd(line, control)
        return nil unless control && control['holder'] == 'guide' && line['epoch'] == control['epoch']
        return nil unless line['handover'].is_a?(String) && line['handover'] == control['handover'] && cmd_shape_ok?(line)

        out = line.slice('seq', 'kind', 'epoch', 'handover', 'note', 'goal', 'steps')
        out['t'] = line['t'] if line['t'].is_a?(String) && line['t'].length <= 40
        out
      end

      # --- slice 4: control.json ---

      def owner_state(epoch, reason, now)
        { 'holder' => 'owner', 'epoch' => epoch, 'handover' => nil, 'tab' => nil, 'seen' => nil,
          'goal' => nil, 'pace' => nil, 'since' => now, 'reason' => reason }
      end

      # control.json, or the owner holding at epoch 0 when there is none. A symlink, a non-file or
      # content not of the shape raises Refused. Call under the folder lock.
      def read_control(dir)
        raw = read_control_raw(dir)
        return owner_state(0, nil, nil) if raw.nil?

        parse_control(raw) || raise(Refused, 'control')
      end

      def read_control_raw(dir)
        File.open(dir.join(CONTROL_FILE).to_s, File::RDONLY | File::NOFOLLOW | File::NONBLOCK) do |f|
          raise Refused, 'control not a file' unless f.stat.file?

          f.read(CONTROL_READ_MAX + 1).to_s
        end
      rescue Errno::ENOENT
        nil
      rescue SystemCallError
        raise Refused, 'control'
      end

      def parse_control(raw)
        return nil if raw.bytesize > CONTROL_READ_MAX

        h = JSON.parse(raw.dup.force_encoding(Encoding::UTF_8), max_nesting: 3)
        return nil unless h.is_a?(Hash) && (h.keys - CONTROL_KEYS).empty? && HOLDERS.include?(h['holder']) && epoch_ok?(h['epoch'])
        return nil unless (h['since'].nil? || h['since'].is_a?(Numeric)) && (h['reason'].nil? || (h['reason'].is_a?(String) && h['reason'].length <= 40))

        guide = h['holder'] == 'guide'
        return nil unless guide ? guide_fields_ok?(h) : %w[handover tab seen goal pace].all? { |k| h[k].nil? }

        CONTROL_KEYS.to_h { |k| [k, h[k]] }
      rescue JSON::ParserError, JSON::NestingError, EncodingError
        nil
      end

      def guide_fields_ok?(h)
        goal = h['goal']
        handover_ok?(h['handover']) && tab_ok?(h['tab']) && h['seen'].is_a?(Numeric) && h['pace'].is_a?(String) &&
          h['pace'].length <= 40 && goal.is_a?(Hash) && (goal.keys - %w[type id]).empty? &&
          goal['type'].is_a?(String) && goal['type'].length <= 80 && (goal['id'].nil? || (goal['id'].is_a?(String) && goal['id'].match?(SECTION_ID)))
      end

      def write_control(dir, state)
        replace_file(dir, CONTROL_FILE, "#{json_line(state)}\n")
      end

      # Applies a lapse that is due: a guide holder not seen for LAPSE_SECONDS goes back to the
      # owner. Returns the state. Call under the lock.
      def lapse!(dir, state, now)
        return state unless state['holder'] == 'guide' && now - state['seen'].to_f > LAPSE_SECONDS

        to_owner!(dir, state['epoch'], 'lapse', now)
      end

      # Writes the owner holding at epoch+1 and the inbox line saying so. Call under the lock.
      def to_owner!(dir, epoch, why, now)
        state = owner_state(epoch + 1, why, now)
        write_control(dir, state)
        append_jsonl(dir.join('inbox.jsonl'), { 'kind' => 'control', 'holder' => 'owner', 'epoch' => state['epoch'], 'why' => why })
        state
      end

      # The control state after any lapse that is due. tab: the caller's tab id; when it is the
      # holding tab's, the holder's seen time is refreshed (after the lapse check, so no other
      # tab keeps a dead holder alive). Creates nothing when there is no session folder.
      def control_state(game, tab: nil, now: Time.now.to_f)
        dir = existing_session_dir(game)
        return owner_state(0, nil, nil) unless dir

        with_lock(dir) do
          state = lapse!(dir, read_control(dir), now)
          if state['holder'] == 'guide' && tab_ok?(tab) && tab == state['tab']
            state = state.merge('seen' => now)
            write_control(dir, state)
          end
          state
        end
      end

      # A control body checked against the contract, or nil (422 bad_control). take_back checks
      # only its action: a missing or unlisted why becomes "unknown", a bad epoch is dropped.
      def clean_control(body, rules = self.rules)
        action = body['action'] if body.is_a?(Hash)
        return nil unless ACTIONS.include?(action)
        return clean_take_back(body, rules) if action == 'take_back'
        return nil unless rules && epoch_ok?(body['epoch']) && tab_ok?(body['tab'])

        req = { 'action' => action, 'epoch' => body['epoch'], 'tab' => body['tab'] }
        if action == 'hand_over'
          return nil unless goal_ok?(body['goal'], rules) && body['pace'].is_a?(String) && rules['paces'].key?(body['pace'])

          return req.merge('goal' => body['goal'].slice('type', 'id'), 'pace' => body['pace'])
        end
        return nil unless handover_ok?(body['handover']) && body['why'].is_a?(String) && rules['hand_back_why'].include?(body['why'])
        return nil unless body['step'].nil? || step_report_ok?(body['step'], rules)

        req.merge('handover' => body['handover'], 'why' => body['why'], 'step' => body['step'])
      end

      def clean_take_back(body, rules)
        why = body['why']
        why = 'unknown' unless rules && why.is_a?(String) && rules['take_back_why'].include?(why)
        { 'action' => 'take_back', 'why' => why, 'epoch' => epoch_ok?(body['epoch']) ? body['epoch'] : nil }
      end

      def step_report_ok?(step, rules)
        step.is_a?(Hash) && step.keys.sort == %w[ok op reason] && step['op'].is_a?(String) && rules['ops'].key?(step['op']) &&
          [true, false].include?(step['ok']) && step['reason'].is_a?(String) && step['reason'].length <= STEP_REASON_MAX
      end

      # Applies a checked control request (clean_control; the caller masks a hand-back step's
      # reason). Returns [:ok, state] or [:stale, state]. Only hand_over, and a take_back at
      # epoch 0 (it may have overtaken the first hand_over), create the session folder. Two
      # requests at once queue on the folder lock, so exactly one holder results.
      def control!(game, req, now: Time.now.to_f)
        action = req['action']
        creates = action == 'hand_over' || (action == 'take_back' && req['epoch'] == 0)
        dir = creates ? session_dir(game) : existing_session_dir(game)
        return [action == 'hand_back' ? :stale : :ok, owner_state(0, nil, nil)] unless dir

        with_lock(dir) do
          next take_back!(dir, req, now) if action == 'take_back'

          state = lapse!(dir, read_control(dir), now)
          action == 'hand_over' ? hand_over!(dir, state, req, now) : hand_back!(dir, state, req, now)
        end
      end

      # Never refused for the body: a garbled control.json (a regular file of ours) is replaced
      # with the owner holding; only a symlink or a non-file is refused.
      def take_back!(dir, req, now)
        begin
          state = read_control(dir)
        rescue Refused
          raise unless control_plain_file?(dir)

          # No readable epoch: starting again at 0 could send it backwards, so refuse
          epoch = salvaged_epoch(dir) or raise Refused, 'control epoch'

          return [:ok, to_owner!(dir, epoch, req['why'], now)]
        end
        state = lapse!(dir, state, now)
        return [:ok, overtake!(dir, state, req, now)] if state['holder'] == 'owner'
        return [:ok, state] if req['why'] == 'reload' && now - state['seen'].to_f <= LAPSE_SECONDS

        [:ok, to_owner!(dir, state['epoch'], req['why'], now)]
      end

      # A take_back while the owner holds. At the epoch they hold, a hand_over sent with it may
      # still be on its way, so the epoch moves on and it arrives stale. No inbox line: the guide
      # has no run to stop, and take_back has no rate limit, so a line each time could grow the
      # inbox without end.
      def overtake!(dir, state, req, now)
        return state unless req['epoch'] == state['epoch']

        bumped = owner_state(state['epoch'] + 1, req['why'], now)
        write_control(dir, bumped)
        bumped
      end

      def control_plain_file?(dir)
        st = File.lstat(dir.join(CONTROL_FILE).to_s)
        st.file? && st.uid == Process.euid
      rescue SystemCallError
        false
      end

      # The epoch a garbled control.json still shows, so the new one stays above it; nil when no
      # whole number of 1 to 18 digits can be read (a number cut off by truncation does not count).
      def salvaged_epoch(dir)
        raw = File.open(dir.join(CONTROL_FILE).to_s, File::RDONLY | File::NOFOLLOW | File::NONBLOCK) { |f| f.read(CONTROL_READ_MAX).to_s.b }
        digits = raw[/"epoch"\s*:\s*(\d{1,18})(?=\s*[,}])/n, 1]
        digits && [digits.to_i, (10**EPOCH_DIGITS) - 2].min
      rescue SystemCallError
        nil
      end

      def hand_over!(dir, state, req, now)
        return [:stale, state] unless state['holder'] == 'owner' && req['epoch'] == state['epoch']

        state = { 'holder' => 'guide', 'epoch' => state['epoch'] + 1, 'handover' => SecureRandom.hex(8), 'tab' => req['tab'],
                  'seen' => now, 'goal' => req['goal'], 'pace' => req['pace'], 'since' => now, 'reason' => nil }
        write_control(dir, state)
        append_jsonl(dir.join('inbox.jsonl'), { 'kind' => 'control', 'holder' => 'guide', 'epoch' => state['epoch'],
                                                'handover' => state['handover'], 'goal' => state['goal'], 'pace' => state['pace'] })
        [:ok, state]
      end

      def hand_back!(dir, state, req, now)
        fits = state['holder'] == 'guide' && req['epoch'] == state['epoch'] && req['tab'] == state['tab'] &&
               ActiveSupport::SecurityUtils.secure_compare(req['handover'], state['handover'].to_s)
        return [:stale, state] unless fits

        new_state = owner_state(state['epoch'] + 1, req['why'], now)
        write_control(dir, new_state)
        append_jsonl(dir.join('inbox.jsonl'), hand_back_line(req, new_state['epoch']))
        [:ok, new_state]
      end

      # {"kind":"goal"} or, with a step, {"kind":"step"}; the reason cut until the line fits 1 KB.
      def hand_back_line(req, epoch)
        step = req['step']
        return { 'kind' => 'goal', 'why' => req['why'], 'epoch' => epoch } unless step

        line = { 'kind' => 'step', 'ok' => step['ok'], 'op' => step['op'], 'reason' => step['reason'], 'why' => req['why'], 'epoch' => epoch }
        line['reason'] = line['reason'][0..-21] while inbox_line_over?(line) && !line['reason'].empty?
        line
      end

      # --- files ---

      def open_append(path, &block)
        File.open(path.to_s, File::WRONLY | File::CREAT | File::APPEND | File::NOFOLLOW, 0o600, &block)
      rescue Errno::ELOOP
        raise Refused, 'symlink'
      end

      def write_new(path, bytes)
        File.open(path.to_s, File::WRONLY | File::CREAT | File::EXCL | File::NOFOLLOW, 0o600) do |f|
          f.binmode
          f.write(bytes)
        end
      rescue Errno::ELOOP, Errno::EEXIST
        raise Refused, 'exists or symlink'
      end

      # Runs the block holding an exclusive lock on the folder's .lock file.
      def with_lock(dir)
        File.open(dir.join('.lock').to_s, File::RDWR | File::CREAT | File::NOFOLLOW, 0o600) do |f|
          f.flock(File::LOCK_EX)
          yield
        end
      rescue Errno::ELOOP
        raise Refused, 'symlink'
      end

      # JSON for one line: U+2028 and U+2029 escaped too, so no reader splits a line on them.
      def json_line(hash)
        JSON.generate(hash).gsub("\u2028", '\\u2028').gsub("\u2029", '\\u2029')
      end

      # The seq of the last line of a JSONL file that parses and carries one (0 when none does),
      # read from the file, so a torn or foreign line does not restart the count. Call under the
      # folder lock.
      def last_seq_in(path)
        st = File.lstat(path.to_s)
        raise Refused, 'symlink' if st.symlink?
        return 0 if st.size.zero?

        jsonl_tail(path, st.size).split("\n").reverse_each do |line|
          seq = seq_of(line)
          return seq if seq
        end
        0
      rescue Errno::ENOENT
        0
      end

      def jsonl_tail(path, size)
        File.open(path.to_s, File::RDONLY | File::NOFOLLOW) do |f|
          f.binmode
          f.seek([size - 8192, 0].max)
          f.read.to_s
        end
      end

      def seq_of(line)
        parsed = JSON.parse(line.dup.force_encoding(Encoding::UTF_8))
        seq = parsed.is_a?(Hash) ? parsed['seq'] : nil
        seq.is_a?(Integer) && seq >= 0 ? seq : nil
      rescue JSON::ParserError, EncodingError, ArgumentError
        nil
      end

      # Appends one line with the next seq and a time. Call under the folder lock.
      def append_jsonl(path, hash)
        seq = last_seq_in(path) + 1
        line = json_line({ 'seq' => seq, 't' => Time.now.utc.iso8601 }.merge(hash))
        size = File.size?(path.to_s)
        # A torn last line is ended first, so this one stays a line of its own
        line = "\n#{line}" if size && !jsonl_tail(path, size).end_with?("\n")
        open_append(path) { |f| f.write("#{line}\n") }
        seq
      end

      # The last seq in the game's inbox, without creating anything.
      def last_seq(game)
        dir = existing_session_dir(game)
        return 0 unless dir

        with_lock(dir) { last_seq_in(dir.join('inbox.jsonl')) }
      end

      # Bytes in a folder tree (files only, symlinks not followed).
      def tree_size(dir)
        return 0 unless dir && File.directory?(dir.to_s)

        Dir.glob(File.join(dir.to_s, '**', '*'), File::FNM_DOTMATCH).sum do |p|
          st = File.lstat(p)
          st.file? ? st.size : 0
        rescue Errno::ENOENT
          0
        end
      end

      # --- pictures ---

      # [bytes, 'png'|'jpg'] from a data URL or bare base64, or nil when it is not a whole PNG
      # or JPEG. The declared type, when given, must agree with the bytes.
      def decode_picture(value)
        return nil unless value.is_a?(String) && !value.empty?

        declared = nil
        if (m = value.match(%r{\Adata:image/(png|jpeg);base64,}))
          declared = m[1] == 'png' ? 'png' : 'jpg'
          value = value[m[0].length..]
        elsif value.start_with?('data:')
          return nil
        end
        bytes = Base64.strict_decode64(value).b
        ext = picture_type(bytes)
        return nil unless ext && (declared.nil? || declared == ext)

        [bytes, ext]
      rescue ArgumentError
        nil
      end

      def picture_type(bytes)
        return nil if bytes.bytesize < 12

        return 'png' if bytes.start_with?(PNG_HEAD) && bytes.end_with?(PNG_TAIL)
        return 'jpg' if bytes.start_with?(JPEG_HEAD) && bytes.end_with?(JPEG_TAIL)

        nil
      end

      # --- items ---

      def next_item_number(items_dir)
        # Pictures count too: one left without its JSON must not have its number used again
        nums = Dir.children(items_dir.to_s).filter_map { |n| n[/\A(\d+)\.(?:json|png|jpg)\z/, 1]&.to_i }
        (nums.max || 0) + 1
      end

      # Saves one feedback item (already masked) and its inbox line. Returns { n:, seq: }.
      # via: 'say' marks a question to the guide: its inbox line has kind "say", and the
      # item keeps the full context for the guide to open.
      # driver: 'guide' when the guide was driving (slice 4); step: the op name it was running.
      def save_item(game, kind:, text:, ctx:, picture:, driver: 'owner', via: 'feedback', step: nil)
        dir = session_dir(game)
        with_lock(dir) do
          incoming = text.to_s.bytesize + JSON.generate(ctx || {}).bytesize + (picture ? picture[0].bytesize : 0)
          raise Full, 'folder' if tree_size(dir) + incoming > FOLDER_MAX
          raise Full, 'all' if tree_size(dir.parent) + incoming > ALL_SESSIONS_MAX

          write_meta(dir, game) unless File.exist?(dir.join('meta.json').to_s)
          items = ensure_dirs(dir, 'items')
          n = next_item_number(items)
          pic_name = nil
          if picture
            pic_name = "items/#{n}.#{picture[1]}"
            write_new(items.join("#{n}.#{picture[1]}"), picture[0])
          end
          item = { n: n, kind: kind, text: text, driver: driver, ctx: ctx, picture: pic_name,
                   created_at: Time.now.utc.iso8601, stream: nil, status: 'new' }
          item[:via] = 'say' if via == 'say'
          item[:step] = step if step
          write_new(items.join("#{n}.json"), "#{json_line(item)}\n")
          line = inbox_line(n, kind, text, ctx, driver)
          line['kind'] = 'say' if via == 'say'
          seq = append_jsonl(dir.join('inbox.jsonl'), line)
          { n: n, seq: seq }
        end
      end

      # --- beats and the proactive setting (slice 3) ---

      # The inbox fields for a beat body, or nil when it is not exactly one known event with its
      # id fields: unknown keys, a missing required id, a non-string or odd-shaped id all fail.
      def clean_beat(body)
        return nil unless body.is_a?(Hash) && body['event'].is_a?(String)

        required, optional = BEATS[body['event']]
        return nil unless required

        keys = body.keys - ['event']
        return nil unless (required - keys).empty? && (keys - required - optional).empty?
        return nil unless keys.all? { |k| body[k].is_a?(String) && body[k].match?(BEAT_ID) }

        line = { 'event' => body['event'] }
        keys.each { |k| line[k] = body[k] }
        line['first'] = true if body['event'] == 'room_entered'
        line
      end

      # Appends a beat (already masked) to the inbox. Returns its seq, or nil when the owner has
      # turned the guide's questions off (nothing is written then).
      def save_beat(game, line)
        dir = session_dir(game)
        with_lock(dir) do
          return nil if proactive_in(dir) == 'off'
          raise Full, 'folder' if tree_size(dir) + 1024 > FOLDER_MAX

          write_meta(dir, game) unless File.exist?(dir.join('meta.json').to_s)
          append_jsonl(dir.join('inbox.jsonl'), { 'kind' => 'event', 'driver' => 'owner' }.merge(line))
        end
      end

      # The owner's setting for the guide's questions: "on" unless settings.json says otherwise.
      # Creates nothing.
      def proactive(game)
        dir = existing_session_dir(game)
        dir ? proactive_in(dir) : 'on'
      rescue Refused
        'on'
      end

      def proactive_in(dir)
        raw = File.open(dir.join('settings.json').to_s, File::RDONLY | File::NOFOLLOW | File::NONBLOCK) do |f|
          f.stat.file? ? f.read(1024) : nil
        end
        value = JSON.parse(raw.to_s)['proactive'] if raw
        PROACTIVE.include?(value) ? value : 'on'
      rescue SystemCallError, JSON::ParserError, TypeError, NoMethodError
        'on'
      end

      # Saves the setting (one of PROACTIVE) and tells the guide with an inbox line. Returns the seq.
      def save_proactive(game, value)
        raise ArgumentError, 'value' unless PROACTIVE.include?(value)

        dir = session_dir(game)
        with_lock(dir) do
          write_meta(dir, game) unless File.exist?(dir.join('meta.json').to_s)
          replace_file(dir, 'settings.json', "#{json_line({ 'proactive' => value })}\n")
          append_jsonl(dir.join('inbox.jsonl'), { 'kind' => 'setting', 'driver' => 'owner', 'proactive' => value })
        end
      end

      # Writes name in dir through a temporary file and a rename, so a reader sees the old or the
      # new file whole. A symlink or other non-file at either name is refused. Call under the
      # folder lock.
      def replace_file(dir, name, bytes)
        target = dir.join(name).to_s
        raise Refused, 'not a plain file' if (File.symlink?(target) || File.exist?(target)) && !File.lstat(target).file?

        tmp = dir.join(".#{name}.new")
        File.open(tmp.to_s, File::WRONLY | File::CREAT | File::TRUNC | File::NOFOLLOW, 0o600) { |f| f.write(bytes) }
        File.rename(tmp.to_s, target)
      rescue Errno::ELOOP, Errno::EISDIR
        raise Refused, 'symlink'
      end

      # The inbox line for an item: 1 KB at most (review S6). The full context stays in the item.
      def inbox_line(n, kind, text, ctx, driver)
        ctx = ctx.is_a?(Hash) ? ctx : {}
        mg = ctx['minigame'].is_a?(Hash) ? ctx['minigame'].slice('id', 'title') : nil
        line = { 'kind' => 'feedback', 'driver' => driver, 'item' => n, 'label' => kind,
                 'room' => ctx['room'].is_a?(String) ? ctx['room'][0, 64] : nil,
                 'minigame' => mg&.transform_values { |v| v.is_a?(String) ? v[0, 64] : nil },
                 'text' => text.to_s }
        budget = 600
        while inbox_line_over?(line) && budget.positive?
          line['text'] = "#{text.to_s[0, budget]}..."
          budget -= 100
        end
        # Control characters cost 6 bytes each in JSON: the item file keeps what is dropped here
        line.merge!('room' => nil, 'minigame' => nil) if inbox_line_over?(line)
        line
      end

      def inbox_line_over?(line)
        json_line(line.merge('seq' => 0, 't' => Time.now.utc.iso8601)).bytesize > INBOX_LINE_MAX - 20
      end

      def write_meta(dir, game)
        commit, dirty = git_commit
        meta = {
          scenario: game.respond_to?(:mission) ? game.mission&.name : nil,
          game_id: game_id_for(game),
          commit: commit,
          dirty: dirty,
          started_at: Time.now.utc.iso8601,
          server: game.player.is_a?(BreakEscape::DemoUser) ? 'standalone' : 'hacktivity'
        }
        write_new(dir.join('meta.json'), "#{JSON.pretty_generate(meta)}\n")
      rescue Refused
        nil
      end

      # [commit, dirty] of the engine's checkout, or [nil, nil].
      def git_commit
        root = BreakEscape::Engine.root.to_s
        out, st = Open3.capture2('git', '-C', root, 'rev-parse', 'HEAD', err: File::NULL)
        return [nil, nil] unless st.success?

        status, st2 = Open3.capture2('git', '-C', root, 'status', '--porcelain', '--untracked-files=no', err: File::NULL)
        [out.strip[0, 40], st2.success? ? !status.strip.empty? : nil]
      rescue StandardError
        [nil, nil]
      end
    end
  end
end
