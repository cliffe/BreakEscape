module BreakEscape
  class Mission < ApplicationRecord
    self.table_name = 'break_escape_missions'

    has_many :games, class_name: 'BreakEscape::Game', dependent: :destroy

    # CyBOK associations - always use our table for standalone mode
    has_many :break_escape_cyboks,
             class_name: 'BreakEscape::Cybok',
             as: :cybokable,
             dependent: :destroy

    # GameSlot association (Hacktivity only) — guard prevents LoadError in standalone mode
    if defined?(::GameSlot)
      has_many :game_slots,
               class_name: '::GameSlot',
               foreign_key: :break_escape_mission_id,
               dependent: :destroy
    end

    VM_ACTIVATION_MODES = %w[eager lazy].freeze

    validates :name, presence: true, uniqueness: true
    validates :display_name, presence: true
    validates :difficulty_level, inclusion: { in: 1..5 }
    validates :vm_activation_mode, inclusion: { in: VM_ACTIVATION_MODES }

    scope :published, -> { where(published: true) }
    scope :by_collection, ->(collection) { where(collection: collection) }

    # Get all distinct collections
    def self.collections
      distinct.pluck(:collection).compact.sort
    end

    # Path to scenario directory
    def scenario_path
      BreakEscape::Engine.root.join('scenarios', name)
    end

    # Path to mission metadata file
    def mission_json_path
      scenario_path.join('mission.json')
    end

    # Check if mission.json exists
    def has_mission_json?
      File.exist?(mission_json_path)
    end

    # Load mission metadata from JSON file
    def load_mission_metadata
      return nil unless has_mission_json?

      JSON.parse(File.read(mission_json_path))
    rescue JSON::ParserError => e
      Rails.logger.error "Invalid mission.json for #{name}: #{e.message}"
      nil
    end

    # Optional lab sheet for this mission, from mission.json's "lab_sheet_url".
    # Hacktivity copies it onto a new GameSlot whose own URL is left blank.
    def lab_sheet_url
      load_mission_metadata&.dig('lab_sheet_url').presence
    end

    # Optional organiser-only note, from mission.json's "organiser_note": guidance for
    # course organisers that is not shown to learners (awareness checks and the opening brief).
    def organiser_note
      load_mission_metadata&.dig('organiser_note').presence
    end

    # HUD skins, styled in public/break_escape/css/ui-themes.css. A mission picks
    # one with "ui_theme" in mission.json; anything else falls back to the default.
    UI_THEMES = %w[general spy cyberpunk crt eldritch circuit secops].freeze
    DEFAULT_UI_THEME = 'general'.freeze

    def self.normalise_ui_theme(theme)
      UI_THEMES.include?(theme.to_s) ? theme.to_s : nil
    end

    def ui_theme
      self.class.normalise_ui_theme(load_mission_metadata&.dig('ui_theme')) || DEFAULT_UI_THEME
    end

    # How a game of this mission is scored, from mission.json "scoring".
    # tasks (default): 70 × tasks + 30 × aims. partial_then_complete: that,
    # capped at 99 until the mission concludes, then 100. completion: 0 until
    # the mission concludes, then 100.
    SCORING_MODES = %w[tasks partial_then_complete completion].freeze
    DEFAULT_SCORING_MODE = 'tasks'.freeze

    def scoring_mode
      mode = load_mission_metadata&.dig('scoring').to_s
      SCORING_MODES.include?(mode) ? mode : DEFAULT_SCORING_MODE
    end

    # The game global that holds an awareness check's result percent, from
    # mission.json "resultGlobal" (for example "triage_pre_percent"). nil for
    # every mission that does not report a result. Only a plain global name is
    # accepted. The sibling globals share its prefix: <prefix>reportRate and
    # <prefix>complete (older saved games: <prefix>done).
    RESULT_GLOBAL_PATTERN = /\A[A-Za-z][A-Za-z0-9_]*_percent\z/
    RESULT_STAGES = %w[pre post episode].freeze

    def result_global
      name = load_mission_metadata&.dig('resultGlobal').to_s
      RESULT_GLOBAL_PATTERN.match?(name) ? name : nil
    end

    # Where a result sits in the awareness course: pre (before-check), post
    # (after-check) or episode. mission.json "stage" wins; without it the stage
    # is read from the result global's name (triage_pre_percent, triage_post_percent,
    # episode_<id>_defend_percent). nil when the mission has no result.
    def result_stage
      return nil unless result_global

      declared = load_mission_metadata&.dig('stage').to_s
      return declared if RESULT_STAGES.include?(declared)

      case result_global
      when /\Atriage_pre_/ then 'pre'
      when /\Atriage_post_/ then 'post'
      when /\Aepisode_/ then 'episode'
      end
    end
    alias stage result_stage

    # Whether the game warns the player, before the ending fires, that optional
    # objectives are still open. On unless mission.json says "endingCheck": false.
    def ending_check?
      load_mission_metadata&.dig('endingCheck') != false
    end
    alias ending_check ending_check?

    # Whether the ending screen prints the SCORE figure. Display only: the game is scored
    # the same either way. On unless mission.json says "showEndScore": false.
    def show_end_score?
      load_mission_metadata&.dig('showEndScore') != false
    end

    # A mission that runs under time pressure and is not meant for a perfect
    # score (sis01, sis02): "endingCheck": false, or an explicit "timed": true.
    def timed?
      meta = load_mission_metadata
      meta&.dig('timed') == true || meta&.dig('endingCheck') == false
    end

    # What a game's score breakdown needs from this mission, read once per
    # mission (Game.score_breakdowns builds one per mission, not per game).
    def score_facts
      { result_global: result_global, result_stage: result_stage, ending_check: ending_check?,
        timed: timed?, scoring_mode: scoring_mode }
    end

    # Painted title art, from mission.json "title_art": a path under
    # public/break_escape/assets/ (e.g. "title_art/ca12_visitor_tailgater.jpg").
    # Returns nil when unset or not a plain relative image path. The in-game title
    # screen shows it as a backdrop; a host (Hacktivity) can show it on course tiles
    # at /break_escape/assets/<path>. Read at runtime, so no migration is needed.
    TITLE_ART_PATTERN = %r{\Atitle_art/[A-Za-z0-9_\-]+\.(?:jpg|jpeg|png|webp)\z}

    def title_art_path
      path = load_mission_metadata&.dig('title_art').to_s
      TITLE_ART_PATTERN.match?(path) ? path : nil
    end

    # Loading-screen style, from mission.json "title_style". Only "ca" (the Cyber Aware
    # bands-and-seam-bar screen) is known; anything else, or unset, gives nil and the
    # SAFETYNET screen. Read at runtime, so no migration is needed.
    TITLE_STYLES = %w[ca].freeze

    def title_style
      style = load_mission_metadata&.dig('title_style').to_s
      TITLE_STYLES.include?(style) ? style : nil
    end

    # Get all CyBOK entries. Always returns break_escape_cyboks — these are the
    # authoritative source for the mission regardless of host mode. In Hacktivity,
    # the GameSlot syncs these into the host's cyboks table on save so that the
    # host's profiling and content-mapping features see the same data without
    # requiring a direct read from the engine's table.
    def all_cyboks
      break_escape_cyboks
    end

    # Check if Hacktivity mode is available (VMs and flag service)
    def self.hacktivity_mode?
      defined?(::VmSet) && defined?(::FlagService)
    end

    # Check if mission requires VMs (has secgen_scenario configured)
    def requires_vms?
      secgen_scenario.present?
    end

    # Get valid VM sets for this mission (Hacktivity mode only)
    #
    # HACKTIVITY COMPATIBILITY NOTES:
    # - Hacktivity uses `sec_gen_batch` (with underscore), not `secgen_batch`
    # - The `scenario` field contains the XML path (e.g., "scenarios/ctf/foo.xml")
    # - VmSet doesn't have a `display_name` method - use sec_gen_batch.title instead
    # - Always eager-load :vms and :sec_gen_batch to avoid N+1 queries
    def valid_vm_sets_for_user(user)
      return [] unless self.class.hacktivity_mode? && requires_vms?

      # Query Hacktivity's vm_sets where:
      # - scenario matches our secgen_scenario
      # - user owns it (or is on the team)
      # - not relinquished
      # - build completed successfully
      ::VmSet.joins(:sec_gen_batch)
             .where(sec_gen_batches: { scenario: secgen_scenario })
             .where(user: user, relinquished: false)
             .where.not(build_status: ['pending', 'error'])
             .includes(:vms, :sec_gen_batch)
             .order(created_at: :desc)
    end

    # Generate scenario data via ERB with optional VM context
    def generate_scenario_data(vm_context = {})
      template_path = scenario_path.join('scenario.json.erb')
      raise "Scenario template not found: #{name}" unless File.exist?(template_path)

      output = ScenarioBinding.render(File.read(template_path), vm_context, name)

      JSON.parse(output)
    rescue JSON::ParserError => e
      raise "Invalid JSON in #{name} after ERB processing: #{e.message}"
    end

    # Voice configs by speaker id ('narrator', NPC ids, and objects with a
    # ttsVoice) from the scenario as it is now. A game keeps the scenario_data it
    # started with, so without this a game begun before a voice was restyled
    # would ask for clips under the old style and miss the regenerated cache.
    # Cached per template mtime; voice configs don't depend on vm_context.
    def current_voice_configs
      template_path = scenario_path.join('scenario.json.erb')
      mtime = File.mtime(template_path)
      cached = self.class.voice_config_cache[name]
      return cached[:configs] if cached && cached[:mtime] == mtime

      configs = self.class.voice_configs_from(generate_scenario_data({}))
      self.class.voice_config_cache[name] = { mtime: mtime, configs: configs.freeze }
      configs
    rescue => e
      Rails.logger.warn "[BreakEscape] Could not read current voice configs for #{name}: #{e.message}"
      # Cache the failure too, so a broken template logs once rather than per request
      self.class.voice_config_cache[name] = { mtime: mtime, configs: {}.freeze } if mtime
      {}
    end

    # The room ids in the order the scenario template lists them. A game's
    # scenario_data is a jsonb column, and jsonb does not keep object key order
    # (it sorts keys by length, then bytes), so the stored `rooms` come back in a
    # different order from the template's. Anything that reads "the first record
    # in scenario order" (TtsLineExtractor#speaker_id_for, where two records share
    # a display name) must put the rooms back first: TtsLineResolver.in_template_order.
    # Cached per template mtime; room order doesn't depend on vm_context.
    def template_room_order
      template_path = scenario_path.join('scenario.json.erb')
      mtime = File.mtime(template_path)
      cached = self.class.room_order_cache[name]
      return cached[:order] if cached && cached[:mtime] == mtime

      order = (generate_scenario_data({})['rooms'] || {}).keys.freeze
      self.class.room_order_cache[name] = { mtime: mtime, order: order }
      order
    rescue => e
      Rails.logger.warn "[BreakEscape] Could not read room order for #{name}: #{e.message}"
      self.class.room_order_cache[name] = { mtime: mtime, order: [].freeze } if mtime
      []
    end

    def self.room_order_cache
      @room_order_cache ||= Concurrent::Map.new
    end

    # NPCs in this mission whose sprites can be unlocked as player avatars
    # ([{ 'sprite', 'name' }], see AvatarUnlocks.candidates). Feeds the avatar
    # menu's catalogue of locked characters. Cached per template mtime like
    # current_voice_configs; NPC sprites don't depend on vm_context.
    def avatar_candidates
      template_path = scenario_path.join('scenario.json.erb')
      mtime = File.mtime(template_path)
      cached = self.class.avatar_candidate_cache[name]
      return cached[:candidates] if cached && cached[:mtime] == mtime

      candidates = AvatarUnlocks.candidates(generate_scenario_data({})).freeze
      self.class.avatar_candidate_cache[name] = { mtime: mtime, candidates: candidates }
      candidates
    rescue => e
      Rails.logger.warn "[BreakEscape] Could not read avatar candidates for #{name}: #{e.message}"
      self.class.avatar_candidate_cache[name] = { mtime: mtime, candidates: [].freeze } if mtime
      []
    end

    def self.avatar_candidate_cache
      @avatar_candidate_cache ||= Concurrent::Map.new
    end

    # Voice configs by speaker id from rendered scenario data (see current_voice_configs).
    # Shared with TtsLineExtractor, so the batch voices each line as the endpoint will.
    def self.voice_configs_from(data)
      configs = {}
      configs['narrator'] = data['narrator']['voice'] if data.dig('narrator', 'voice').is_a?(Hash)
      (data['rooms'] || {}).each_value do |room|
        Array(room['npcs']).each do |npc|
          configs[npc['id']] ||= npc['voice'] if npc['voice'].is_a?(Hash)
        end
        Array(room['objects']).each do |obj|
          configs[obj['id']] ||= obj['ttsVoice'] if obj['ttsVoice'].is_a?(Hash)
        end
      end
      configs
    end

    def self.voice_config_cache
      @voice_config_cache ||= Concurrent::Map.new
    end

    # Phone-call config (a contact's `call` entries and `callLabel`) by NPC id from
    # the scenario as it is now. A game keeps the scenario_data it started with, so a
    # game begun before a contact gained a `call` entry would serve the old snapshot;
    # but the ink is read live, so the matching `#place_call` reaches the engine with
    # no entry to dial — the call never connects and an ending that dials to close
    # soft-locks. Mirrors current_voice_configs: the current template is the truth,
    # the stored snapshot is the fallback. Narrow by design — call config only, never
    # state the player has changed. Cached per template mtime; it has no vm_context.
    def current_call_configs
      template_path = scenario_path.join('scenario.json.erb')
      mtime = File.mtime(template_path)
      cached = self.class.call_config_cache[name]
      return cached[:configs] if cached && cached[:mtime] == mtime

      configs = self.class.call_configs_from(generate_scenario_data({}))
      self.class.call_config_cache[name] = { mtime: mtime, configs: configs.freeze }
      configs
    rescue => e
      Rails.logger.warn "[BreakEscape] Could not read current call configs for #{name}: #{e.message}"
      # Cache the failure too, so a broken template logs once rather than per request
      self.class.call_config_cache[name] = { mtime: mtime, configs: {}.freeze } if mtime
      {}
    end

    # Call config by NPC id from rendered scenario data: { id => { 'call' => ...,
    # 'callLabel' => ... } }, only for NPCs that define at least one of the two.
    # Keeps the first record for a repeated id, like voice_configs_from.
    def self.call_configs_from(data)
      configs = {}
      Game.scenario_npc_records(data).each do |npc|
        next unless npc.is_a?(Hash)
        id = npc['id']
        next unless id

        entry = {}
        entry['call'] = npc['call'] if npc.key?('call')
        entry['callLabel'] = npc['callLabel'] if npc.key?('callLabel')
        configs[id] ||= entry unless entry.empty?
      end
      configs
    end

    def self.call_config_cache
      @call_config_cache ||= Concurrent::Map.new
    end

    # Parse SecGen flag_hints.xml to extract flags per VM
    # Returns: { "desktop" => ["flag{abc}", "flag{def}"], "kali" => [] }
    def self.parse_flag_hints_xml(xml_content)
      return {} if xml_content.blank?

      require 'nokogiri'
      doc = Nokogiri::XML(xml_content)

      # Remove namespaces for simpler XPath queries
      # SecGen uses xmlns="http://www.github/cliffe/SecGen/marker"
      doc.remove_namespaces!

      flags_by_vm = {}

      doc.xpath('//system').each do |system|
        system_name = system.at_xpath('system_name')&.text
        next unless system_name.present?

        flags = system.xpath('challenge/flag').map(&:text).compact
        flags_by_vm[system_name] = flags
      end

      flags_by_vm
    rescue Nokogiri::XML::SyntaxError => e
      Rails.logger.error "[BreakEscape] Invalid flag_hints.xml: #{e.message}"
      {}
    end

    # Binding context for ERB variables. Moved to lib/break_escape/scenario_binding.rb
    # (plan step 5), so one binding renders a template the same way on the server, in the
    # validator and in every render tool. Kept here as an alias constant, so existing readers
    # (TtsLineExtractor, TtsExpectedLines, the swap tool) that name Mission::ScenarioBinding
    # keep working.
    ScenarioBinding = ::BreakEscape::ScenarioBinding
  end
end
