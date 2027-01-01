# frozen_string_literal: true

# Lints for the doom bar (DOOM_BAR_DESIGN.md section 6, DB1 to DB23).
#
# Runs for every scenario but returns [] at once unless it has a top-level `doom` block, a `doom_add` action, a
# `#doom_add` ink tag or a `statsWhen` key. Errors print as "❌ ERROR: DOOM: DB<n>: ..." and warnings as
# "⚠️ DOOM: DB<n>: ...". `Doom.threshold_rooms(json)` is the one helper the rest of the validator calls (check_pin_locks
# skips its "locked PIN lock with no PIN" warning for a room a threshold's unlock_door opens, DB20).
module ValidateSocial
  module Doom
    TOP_KEYS = %w[label description style icon max start showWhen hideWhen hideLabelsUntilNear display drift driftBelowMarks
                  expectMinutes sources thresholds strings riteStrings witness].freeze
    # Twin of RITE_OWN_MAX in ui/rite-screen.js and of the schema's doom.riteStrings.
    RITE_STRING_MAX = { 'title' => 40, 'tide' => 60, 'why' => 60, 'noCauses' => 160, 'go' => 24, 'below' => 200, 'start' => 80,
                        'early' => 120 }.freeze
    RITE_TIDE_PLACEHOLDERS = %w[<level> <max> <readout> <reading>].freeze
    STYLES = %w[plain tide doom exposure].freeze
    FORMATS = %w[percent value unit band].freeze
    PAUSES = %w[vm conversation minigame].freeze
    ID_PATTERN = /\A[a-z][a-z0-9_]{0,31}\z/.freeze
    # Action types a threshold may hold (design 2.1); an onConfirm adds the two closing types.
    THRESHOLD_TYPES = %w[set_global complete_task unlock_door unlock_object fail_mission hint emit_event lighting_dip
                         tint_objects reveal_hostiles start_patrol resume_patrol confirm_action show_end_screen open_rite].freeze
    RITE_TRIGGERS = %w[tide all_revealed seal last_bell wrong_ko auto].freeze # twin of the runtime's allow-list (PQ S7a)
    RITE_ACTION = 'open_rite' # twin of DoomModel::RITE_ACTION (the validator loads no app code)
    RITE_THRESHOLD = 'rite'
    CONFIRM_EXTRA = %w[verdict_close show_end_screen].freeze
    CLOSING = %w[verdict_close fail_mission show_end_screen].freeze
    ENDING = %w[verdict_close fail_mission show_end_screen].freeze
    # Readouts longer than this are cut with an ellipsis on the rail (design 1.1, DB11, rev 5.1).
    READOUT_MAX = 8
    DEFAULT_EXPECT_MINUTES = 45
    OUTCOME_KEYS = %w[onRightGuilty onWrongGuilty onMissedGuilty onRightClear].freeze
    TWINS = [%w[onRightGuilty onWrongGuilty], %w[onRightClear onMissedGuilty]].freeze
    ANSWERLESS_LOCKS = %w[biometric bluetooth ble].freeze
    DOOM_NAME = /\bdoom_(?:level|threshold_[a-z][a-z0-9_]*)\b/.freeze

    def self.err(msg)
      "❌ ERROR: DOOM: #{msg}"
    end

    def self.warn_(msg)
      "⚠️ DOOM: #{msg}"
    end

    def self.int?(v)
      v.is_a?(Integer)
    end

    def self.text?(v)
      v.is_a?(String) && !v.strip.empty?
    end

    def self.table
      @table ||= JSON.parse(File.read(File.expand_path('../action_key_table.json', __dir__)))['actions']
    end

    # ---- shared walking -----------------------------------------------------------------------------------

    def self.each_hash(node, &block)
      case node
      when Hash
        yield node
        node.each_value { |v| each_hash(v, &block) }
      when Array then node.each { |v| each_hash(v, &block) }
      end
    end

    # Every string value, skipping the subtrees whose keys are in `skip`.
    def self.each_string(node, skip = [], &block)
      case node
      when Hash then node.each { |k, v| each_string(v, skip, &block) unless skip.include?(k) || k.to_s.start_with?('_') }
      when Array then node.each { |v| each_string(v, skip, &block) }
      when String then yield node
      end
    end

    def self.flat(list)
      Array(list).grep(Hash).flat_map { |a| [a] + (a['type'] == 'confirm_action' ? flat(a['onConfirm']) : []) }
    end

    def self.doom_of(json)
      json['doom'].is_a?(Hash) ? json['doom'] : nil
    end

    def self.thresholds(json)
      d = doom_of(json)
      d && d['thresholds'].is_a?(Array) ? d['thresholds'].grep(Hash) : []
    end

    # Rooms a threshold's top-level unlock_door opens.
    def self.threshold_rooms(json)
      return [] unless json.is_a?(Hash)

      thresholds(json).flat_map { |t| Array(t['actions']).grep(Hash).filter_map { |a| a['room_id'] if a['type'] == 'unlock_door' && text?(a['room_id']) } }.uniq
    end

    # The scenario without its doom block: where "elsewhere" lookups run.
    def self.outside(json)
      json.reject { |k, _| k == 'doom' }
    end

    # Ink comments (`// ...` lines, trailing `// ...` on a content line, `TODO:` lines and `/* ... */` blocks) are authors' notes, not tags or logic.
    # A `//` inside dialogue (a URL) is cut too: that can only make a check stricter, never hide a missing tag.
    def self.strip_ink_comments(text)
      text.gsub(%r{/\*.*?\*/}m, '').lines.reject { |l| l.lstrip.start_with?('//') || l.match?(/\A\s*TODO:/) }.map { |l| l.sub(%r{//.*\z}m, l.end_with?("\n") ? "\n" : '') }.join
    end

    # ink sources the scenario's NPCs name: [[file, text]]
    def self.ink_texts(ctx)
      return [] unless ctx.repo_root

      ValidateSocial.npc_records(ctx.json).filter_map { |n| ValidateSocial.ink_source_path(ctx.repo_root, n['storyPath']) }.uniq.flat_map do |src|
        File.exist?(src) ? ValidateSocial.ink_files(src).map { |f| [f, strip_ink_comments(File.read(f, encoding: 'UTF-8'))] } : []
      end
    end

    # Per-run memo: source ids named by ink tags, ink unlock_door rooms, and so on.
    Facts = Struct.new(:json, :ctx, :doom, :ink, :ded_ids, :adds, keyword_init: true)

    def self.facts(ctx)
      json = ctx.json
      config = json['social'].is_a?(Hash) && json['social']['deduction'].is_a?(Hash) ? json['social']['deduction'] : nil
      ded_ids = {}.compare_by_identity
      if config
        # Top-level actions only: a confirm_action's onConfirm runs in the browser (design section 3.4), so a doom_add in it is client-run (H-m4).
        ValidateSocial::Deduction.action_lists(config).flatten.grep(Hash).each { |a| ded_ids[a] = true }
      end
      Facts.new(json: json, ctx: ctx, doom: doom_of(json), ink: ink_texts(ctx), ded_ids: ded_ids)
    end

    def self.active?(ctx, ink)
      json = ctx.json
      return true if json.key?('doom')

      found = false
      each_hash(json) { |h| found ||= %w[doom_add open_rite].include?(h['type']) || h.key?('statsWhen') }
      found || ink.any? { |_, t| t.match?(/#\s*doom_add\b/) }
    end

    # ---- the entry point ----------------------------------------------------------------------------------

    def self.check(ctx)
      json = ctx.json
      return [] unless json.is_a?(Hash)

      ink = ink_texts(ctx)
      return [] unless active?(ctx, ink)

      f = facts(ctx)
      f.ink = ink
      issues = []
      issues.concat(db1(f))
      issues.concat(db2(f))
      issues.concat(db3(f))
      issues.concat(db4_sources(f))
      issues.concat(db5_6(f))
      issues.concat(db7(f))
      issues.concat(db8(f))
      issues.concat(db9(f))
      issues.concat(db10_15(f))
      issues.concat(db11(f))
      issues.concat(db12_13(f))
      issues.concat(db14(f))
      issues.concat(db16(f))
      issues.concat(db17(f))
      issues.concat(db18(f))
      issues.concat(db19(f))
      issues.concat(db20(f))
      issues.concat(db21(f))
      issues.concat(db22(f))
      issues.concat(db23(f))
      issues
    end

    def self.max_of(d)
      int?(d['max']) && d['max'].positive? ? d['max'] : nil
    end

    def self.start_of(d)
      int?(d['start']) ? d['start'] : 0
    end

    # ---- DB1 ---------------------------------------------------------------------------------------------

    def self.db1(f)
      return [] unless f.json.key?('doom')

      d = f.doom
      return [err('DB1: `doom` must be an object')] unless d

      issues = []
      d.each_key do |k|
        next if k.start_with?('_') || TOP_KEYS.include?(k)

        issues << err("DB1: doom has an unknown key '#{k}' (atMaxEnds was cut in rev 3; the keys are #{TOP_KEYS.join(', ')})")
      end
      max = d['max']
      issues << err('DB1: doom.max must be a positive integer, at most 1000') unless int?(max) && max.between?(1, 1000)
      if d.key?('start')
        ok = int?(d['start']) && d['start'] >= 0 && (!int?(max) || d['start'] < max)
        issues << err("DB1: doom.start must be an integer in 0..max-1, got #{d['start'].inspect}") unless ok
      end
      l = d['label']
      issues << err('DB1: doom.label must be 1 to 24 characters') unless l.is_a?(String) && l.length.between?(1, 24)
      issues << err("DB1: doom.style '#{d['style']}' is not one of #{STYLES.join(', ')}") if d.key?('style') && !STYLES.include?(d['style'])
      if d.key?('display')
        disp = d['display']
        if !disp.is_a?(Hash)
          issues << err('DB1: doom.display must be an object')
        elsif disp.key?('format') && !FORMATS.include?(disp['format'])
          issues << err("DB1: doom.display.format '#{disp['format']}' is not one of #{FORMATS.join(', ')}")
        end
      end
      %w[showWhen hideWhen].each do |key|
        next unless d.key?(key) && !(text?(d[key]) && f.ctx.all_globals.key?(d[key]))

        issues << err("DB1: doom.#{key} '#{d[key]}' is not a declared global")
      end
      if text?(d['hideWhen']) && d['hideWhen'] == d['showWhen']
        issues << err("DB1: doom.hideWhen and doom.showWhen both name '#{d['hideWhen']}', so the bar could never show")
      end
      if d.key?('hideLabelsUntilNear') && ![true, false].include?(d['hideLabelsUntilNear'])
        issues << err('DB1: doom.hideLabelsUntilNear must be a boolean')
      end
      issues.concat(rite_strings(d['riteStrings'])) if d.key?('riteStrings')
      issues
    end

    def self.rite_strings(strings)
      return [err('DB1: doom.riteStrings must be an object')] unless strings.is_a?(Hash)

      strings.filter_map do |key, value|
        next if key.start_with?('_')

        max = RITE_STRING_MAX[key]
        next err("DB1: doom.riteStrings has an unknown key '#{key}' (the keys are #{RITE_STRING_MAX.keys.join(', ')})") unless max
        next err("DB1: doom.riteStrings.#{key} must be a string of 1 to #{max} characters") unless text?(value) && value.length <= max
        # [[:space:]] takes in the no-break space, which the screen trims too
        next err("DB1: doom.riteStrings.#{key} must not start or end with spaces") if value.match?(/\A[[:space:]]|[[:space:]]\z/)
        next unless key == 'tide'

        unknown = value.scan(/<\w+>/) - RITE_TIDE_PLACEHOLDERS
        next if unknown.empty?

        err("DB1: doom.riteStrings.tide has #{unknown.join(', ')}, which would show as written (use #{RITE_TIDE_PLACEHOLDERS.join(', ')})")
      end
    end

    # ---- DB2 ---------------------------------------------------------------------------------------------

    def self.db2(f)
      d = f.doom
      return [] unless d && d.key?('thresholds')

      return [err('DB2: doom.thresholds must be an array')] unless d['thresholds'].is_a?(Array)

      issues = []
      start = start_of(d)
      max = max_of(d)
      seen = {}
      prev = nil
      d['thresholds'].each_with_index do |t, i|
        unless t.is_a?(Hash)
          issues << err("DB2: thresholds[#{i}] must be an object")
          next
        end
        id = t['id']
        w = "threshold #{id.is_a?(String) ? "'#{id}'" : "[#{i}]"}"
        issues << err("DB2: #{w} id must match #{ID_PATTERN.source}") unless id.is_a?(String) && id.match?(ID_PATTERN)
        issues << err("DB2: #{w} id is used twice") if id.is_a?(String) && seen[id]
        seen[id] = true if id.is_a?(String)
        at = t['at']
        if !int?(at)
          issues << err("DB2: #{w} `at` must be an integer")
          next
        end
        issues << err("DB2: #{w} at #{at} is outside #{start + 1}..#{max || 'max'}") if at <= start || (max && at > max)
        if prev && at == prev
          issues << err("DB2: #{w} shares level #{at} with the one before it")
        elsif prev && at < prev
          issues << err("DB2: #{w} at #{at} is below the threshold before it (ascending order)")
        end
        prev = at
      end
      issues
    end

    # ---- DB3 / DB18: where doom_add appears --------------------------------------------------------------

    # [{ source:, ded: bool, where: }] for every doom_add action outside the doom block and every ink tag.
    def self.adds(f)
      f.adds ||= begin
        out = []
        each_hash(outside(f.json)) do |h|
          next unless h['type'] == 'doom_add'

          out << { source: h['source'], ded: f.ded_ids.key?(h), action: h, where: h['id'] || 'an action' }
        end
        # EH1 revolver: the shot's noise source, applied only by the shot route (Doom.doom_server_only_sources_in)
        social = f.json.is_a?(Hash) ? f.json['social'] : nil
        deduction = social.is_a?(Hash) ? social['deduction'] : nil
        shot = deduction.is_a?(Hash) ? deduction['shot'] : nil
        noise = shot.is_a?(Hash) ? shot['noiseSource'] : nil
        out << { source: noise, ded: true, where: 'social.deduction.shot.noiseSource' } if noise.is_a?(String)
        # Topic clues: the cost and early-catch sources are server-only too (the same list as the noise source)
        topic = deduction.is_a?(Hash) && deduction['topicClues'].is_a?(Hash) ? deduction['topicClues'] : {}
        %w[askCost breakInCost earlyCatch].each do |key|
          id = topic[key].is_a?(Hash) ? topic[key]['doomSource'] : nil
          out << { source: id, ded: true, where: "social.deduction.topicClues.#{key}.doomSource" } if id.is_a?(String)
        end
        # H7b R1: a staff desk's records pick cost, server-only like the break-in cost
        Array(topic['staffRecords']).each_with_index do |e, i|
          next unless e.is_a?(Hash) && e['doomSource'].is_a?(String)

          out << { source: e['doomSource'], ded: true, where: "social.deduction.topicClues.staffRecords[#{i}].doomSource" }
        end
        f.ink.each do |file, text|
          text.scan(/#\s*doom_add\s*:\s*([\w-]*)/).flatten.each do |s|
            out << { source: s, ded: false, ink: true, where: "ink tag in #{File.basename(file)}" }
          end
        end
        out
      end
    end

    def self.db3(f)
      issues = []
      src = f.doom && f.doom['sources'].is_a?(Hash) ? f.doom['sources'] : {}
      adds(f).each do |a|
        if f.doom.nil?
          issues << err("DB3: #{a[:where]} adds to doom (source '#{a[:source]}') but the scenario has no `doom` block")
        elsif !a[:source].is_a?(String) || !src.key?(a[:source])
          issues << err("DB3: #{a[:where]} names doom source '#{a[:source]}', which doom.sources does not declare")
        end
      end
      # a threshold may not hold doom_add; DB9 says so, DB3 only counts the action lists
      issues.uniq
    end

    def self.db18(f)
      return [] unless f.doom

      ded = adds(f).select { |a| a[:ded] }.map { |a| a[:source] }.uniq
      cli = adds(f).reject { |a| a[:ded] }.map { |a| a[:source] }.uniq
      (ded & cli).map do |s|
        err("DB18: source '#{s}' is named in a deduction list and in a client-run list or ink tag; the server refuses it from the browser (serverOnly). Use two sources")
      end
    end

    # ---- DB4 ---------------------------------------------------------------------------------------------

    def self.sources(f)
      f.doom && f.doom['sources'].is_a?(Hash) ? f.doom['sources'].reject { |k, _| k.start_with?('_') } : {}
    end

    def self.db4_sources(f)
      d = f.doom
      return [] unless d

      issues = []
      max = max_of(d)
      sources(f).each do |id, s|
        issues << err("DB4: source id '#{id}' must match #{ID_PATTERN.source}") unless id.match?(ID_PATTERN)
        unless s.is_a?(Hash)
          issues << err("DB4: source '#{id}' must be an object")
          next
        end
        a = s['amount']
        issues << err("DB4: source '#{id}' amount must be a non-zero integer with |amount| <= max, got #{a.inspect}") unless int?(a) && a != 0 && (!max || a.abs <= max)
        issues << err("DB4: source '#{id}' needs a reason") unless text?(s['reason'])
        r = s['repeat']
        issues << err("DB4: source '#{id}' repeat must be an integer from 1 to 20, got #{r.inspect}") if s.key?('repeat') && !(int?(r) && r.between?(1, 20))
        issues << err("DB4: source '#{id}' toast must be a boolean") if s.key?('toast') && ![true, false].include?(s['toast'])
      end
      adds(f).reject { |a| a[:ded] }.each do |a|
        s = sources(f)[a[:source]]
        next unless s.is_a?(Hash) && int?(s['amount']) && s['amount'].negative?

        issues << warn_("DB4: #{a[:where]} runs a fall ('#{a[:source]}') from a client-run list; no server can time it, so the player may take it early")
      end
      issues.uniq
    end

    # ---- DB5 / DB6 ---------------------------------------------------------------------------------------

    def self.drift_per_minute(d)
      dr = d['drift']
      dr.is_a?(Hash) && dr['perMinute'].is_a?(Numeric) && dr['perMinute'].positive? ? dr['perMinute'] : nil
    end

    def self.drift_until(d)
      dr = d['drift'].is_a?(Hash) ? d['drift'] : {}
      int?(dr['until']) ? dr['until'] : max_of(d)
    end

    def self.db5_6(f)
      d = f.doom
      return [] unless d && (pm = drift_per_minute(d)) && max_of(d)

      issues = []
      issues << warn_("DB6: drift #{pm}/minute is more than max/30 (#{(max_of(d) / 30.0).round(2)}): it is not very slow") if pm > max_of(d) / 30.0
      until_ = drift_until(d)
      expect = d['expectMinutes'].is_a?(Numeric) ? d['expectMinutes'] : DEFAULT_EXPECT_MINUTES
      start = start_of(d)
      thresholds(f.json).each do |t|
        next unless int?(t['at']) && until_ && t['at'] <= until_
        next unless flat(t['actions']).any? { |a| ENDING.include?(a['type']) }

        mins = (t['at'] - start) / pm.to_f
        issues << warn_("DB5: drift alone reaches '#{t['id']}' (which ends or offers the end) in #{mins.round(1)} minutes, under the expected #{expect}") if mins < expect
      end
      issues
    end

    # ---- DB7 / DB8: the doom globals ---------------------------------------------------------------------

    def self.threshold_ids(f)
      thresholds(f.json).filter_map { |t| t['id'] if t['id'].is_a?(String) }
    end

    # Names read anywhere outside globalVariables and the doom block: scenario strings and ink text.
    def self.read_names(f)
      names = Set.new
      each_string(f.json, %w[doom globalVariables]) { |s| s.scan(DOOM_NAME).each { |n| names << n } }
      f.ink.each { |_, t| t.scan(DOOM_NAME).each { |n| names << n } }
      names
    end

    def self.db7(f)
      issues = []
      globals = f.ctx.all_globals
      d = f.doom
      ids = threshold_ids(f)
      if d
        start = start_of(d)
        if !globals.key?('doom_level')
          issues << err("DB7: `doom_level` is not declared in globalVariables (declare it at #{start})")
        elsif globals['doom_level'] != start
          issues << err("DB7: `doom_level` is declared #{globals['doom_level'].inspect}, not doom.start (#{start})")
        end
        ids.each do |id|
          g = "doom_threshold_#{id}"
          issues << err("DB7: `#{g}` must be declared false in globalVariables") unless globals[g] == false
        end
      end
      read_names(f).each do |n|
        if n == 'doom_level'
          issues << err('DB7: `doom_level` is read but not declared') unless globals.key?('doom_level')
        else
          id = n.sub('doom_threshold_', '')
          issues << err("DB7: `#{n}` names no threshold (doom.thresholds has #{ids.empty? ? 'none' : ids.join(', ')})") unless ids.include?(id)
        end
      end
      globals.each_key do |g|
        next unless g.start_with?('doom_threshold_') && !ids.include?(g.sub('doom_threshold_', ''))

        issues << err("DB7: global `#{g}` names no threshold")
      end
      issues.uniq
    end

    def self.server_set_keys(f)
      keys = Set.new(%w[doom_level])
      thresholds(f.json).each do |t|
        Array(t['actions']).grep(Hash).each { |a| keys << a['key'] if a['type'] == 'set_global' && text?(a['key']) }
        keys << "doom_threshold_#{t['id']}" if t['id'].is_a?(String)
      end
      keys
    end

    def self.db8(f)
      issues = []
      server_keys = server_set_keys(f)
      own = {}.compare_by_identity
      thresholds(f.json).each { |t| Array(t['actions']).grep(Hash).each { |a| own[a] = true } }
      each_hash(f.json) do |h|
        next unless h['type'] == 'set_global' && text?(h['key'])

        k = h['key']
        next if own.key?(h)

        issues << err("DB8: only the server writes `#{k}`, but a set_global here sets it") if server_keys.include?(k) || k.start_with?('doom_threshold_')
      end
      f.ink.each do |file, text|
        text.scan(/~\s*(doom_level|doom_threshold_\w+)\s*[-+*\/]?=/).flatten.each do |n|
          issues << err("DB8: ink in #{File.basename(file)} assigns `#{n}`, which only the server writes")
        end
        issues.concat(server_keys.reject { |k| k == 'doom_level' || k.start_with?('doom_threshold_') }.filter_map do |k|
          err("DB8: ink in #{File.basename(file)} assigns `#{k}`, which a threshold's server-run set_global owns") if text.match?(/~\s*#{Regexp.escape(k)}\s*=/)
        end)
      end
      Array(f.json['importGlobals']).each do |e|
        n = ValidateSocial.import_name(e)
        issues << err("DB8: importGlobals brings in `#{n}`, a server doom global") if n && (n == 'doom_level' || n.start_with?('doom_threshold_'))
      end
      each_string(f.json) do |s|
        issues << err("DB8: `#{s[/doom_(?:ran|sent):\S*/]}` is the server's bookkeeping; authored scenarios must not use it") if s.match?(/doom_(?:ran|sent):/)
      end
      issues.concat(db8_client_confirm(f))
      issues.uniq
    end

    # ⚠️ a set_global inside a threshold's confirm onConfirm (client-written) that a server-run condition reads
    def self.db8_client_confirm(f)
      issues = []
      thresholds(f.json).each do |t|
        Array(t['actions']).grep(Hash).each do |c|
          next unless c['type'] == 'confirm_action'

          flat(c['onConfirm']).each do |a|
            next unless a['type'] == 'set_global' && text?(a['key'])

            read = false
            each_hash(outside(f.json)) do |h|
              %w[condition concludeRequires playerMayPassIf activeIf].each do |ck|
                read ||= h[ck].is_a?(String) && h[ck].match?(/\b#{Regexp.escape(a['key'])}\b/)
              end
              cr = h['concludeRequires']
              read ||= cr.is_a?(Hash) && Array(cr['globals']).any? { |g| g.to_s.match?(/\b#{Regexp.escape(a['key'])}\b/) }
            end
            issues << warn_("DB8: threshold '#{t['id']}' sets `#{a['key']}` inside a confirm (client-written), and a condition reads it") if read
          end
        end
      end
      issues
    end

    # ---- DB9 ---------------------------------------------------------------------------------------------

    def self.db9(f)
      issues = []
      thresholds(f.json).each do |t|
        w = "threshold '#{t['id']}'"
        Array(t['actions']).each_with_index do |a, i|
          next issues << err("DB9: #{w} actions[#{i}] must be an object") unless a.is_a?(Hash)

          issues.concat(db9_action(w, a, THRESHOLD_TYPES))
        end
      end
      issues
    end

    def self.db9_action(w, a, allowed)
      type = a['type']
      issues = []
      unless allowed.include?(type)
        issues << err("DB9: #{w} holds a '#{type}' action, which a threshold may not run (allowed: #{allowed.join(', ')})")
        return issues
      end
      spec = table[type]
      if spec
        known = %w[type condition] + spec['required'].to_a + spec['optional'].to_a
        (a.keys - known).reject { |k| k.start_with?('_') }.each { |k| issues << err("DB9: #{w} '#{type}' has an unknown key '#{k}' (action_key_table.json)") }
        (spec['required'].to_a - a.keys).each { |k| issues << err("DB9: #{w} '#{type}' is missing '#{k}'") }
      end
      if type == 'confirm_action'
        Array(a['onConfirm']).each do |c|
          next issues << err("DB9: #{w} onConfirm holds a non-object") unless c.is_a?(Hash)

          issues.concat(db9_action("#{w} confirm", c, THRESHOLD_TYPES + CONFIRM_EXTRA))
        end
      end
      issues
    end

    # ---- DB10 / DB15: outcome lists ----------------------------------------------------------------------

    # { scope => { key => list } }; a suspect's list is the shared list plus its own, as the server runs both.
    def self.outcome_sets(f)
      config = f.json['social'].is_a?(Hash) ? f.json['social']['deduction'] : nil
      return {} unless config.is_a?(Hash) && config['stakes'].is_a?(Hash)

      stakes = config['stakes']
      scopes = { 'shared' => {} }
      (stakes['suspects'].is_a?(Hash) ? stakes['suspects'] : {}).each { |s, own| scopes[s] = own if own.is_a?(Hash) }
      scopes.to_h do |scope, own|
        # The server runs the shared list and then the suspect's own (DeductionCase: both are concatenated).
        [scope, OUTCOME_KEYS.to_h { |k| [k, [stakes[k], own[k]].select { |l| l.is_a?(Array) }.flatten(1)] }]
      end
    end

    def self.doom_sum(f, list, only_verdict: false)
      # A verdict-time rise is server-run, so an onConfirm's nested add (client-run) is not one (H-m4).
      (only_verdict ? Array(list).grep(Hash) : flat(list)).sum do |a|
        next 0 unless a['type'] == 'doom_add' && (!only_verdict || a['at'] == 'verdict')

        s = sources(f)[a['source']]
        s.is_a?(Hash) && int?(s['amount']) ? s['amount'] : 0
      end
    end

    def self.scope_name(scope)
      scope == 'shared' ? 'the shared outcome list' : scope
    end

    def self.outcome_sig(f, lists, right, wrong)
      [doom_sum(f, lists[right], only_verdict: true), doom_sum(f, lists[wrong], only_verdict: true),
       doom_sum(f, lists[right]), doom_sum(f, lists[wrong]),
       (flat(lists[right]) + flat(lists[wrong])).any? { |x| x['type'] == 'doom_add' }]
    end

    # social.deduction.verdicts as a Hash, whatever the scenario holds (a malformed case must not crash the lint).
    def self.verdicts_cfg(f)
      soc = f.json['social']
      ded = soc.is_a?(Hash) ? soc['deduction'] : nil
      v = ded.is_a?(Hash) ? ded['verdicts'] : nil
      v.is_a?(Hash) ? v : {}
    end

    def self.db10_15(f)
      issues = []
      sets = outcome_sets(f)
      reveal_end = verdicts_cfg(f)['reveal'] == 'end'
      sets.each do |scope, lists|
        TWINS.each do |right, wrong|
          # A suspect whose own lists add no doom repeats the shared list's result: report that once, as shared.
          if scope != 'shared' && sets['shared'] && outcome_sig(f, lists, right, wrong) == outcome_sig(f, sets['shared'], right, wrong)
            next
          end
          if reveal_end
            a = doom_sum(f, lists[right], only_verdict: true)
            b = doom_sum(f, lists[wrong], only_verdict: true)
            if a != b
              reveals = (Array(lists[right]) + Array(lists[wrong])).grep(Hash).any? { |x| x['type'] == 'doom_add' && x['at'] == 'verdict' && x['revealsOutcome'] == true }
              msg = "DB10: under reveal \"end\", the verdict-time doom rise differs between #{right} (#{a}) and #{wrong} (#{b}) for #{scope_name(scope)}; the bar would give the outcome away"
              issues << (reveals ? warn_(msg) : err("#{msg}. Set revealsOutcome: true on the action if that is intended, which makes this a warning"))
            end
          end
          r = doom_sum(f, lists[right])
          w = doom_sum(f, lists[wrong])
          has = flat(lists[right]).concat(flat(lists[wrong])).any? { |x| x['type'] == 'doom_add' }
          issues << warn_("DB15: #{wrong} raises doom by #{w}, not more than #{right} (#{r}) for #{scope_name(scope)}; a wrong outcome should cost more") if has && w <= r
        end
      end
      issues.uniq
    end

    # ---- DB11 ---------------------------------------------------------------------------------------------

    def self.format_number(v, decimals)
      decimals.positive? ? format("%.#{decimals}f", v) : v.round.to_s
    end

    def self.db11(f)
      d = f.doom
      return [] unless d

      issues = []
      thresholds(f.json).each do |t|
        issues << err("DB11: threshold '#{t['id']}' has no label (every marker needs text, not just a shape)") unless text?(t['label'])
      end
      disp = d['display'].is_a?(Hash) ? d['display'] : {}
      case disp['format']
      when 'band'
        bands = disp['bands'].is_a?(Array) ? disp['bands'].grep(Hash) : []
        if bands.empty?
          issues << err('DB11: display.format "band" needs display.bands')
        else
          issues << err('DB11: the first band must start at 0') unless bands.first['from'] == 0
          bands.each do |b|
            next unless b['label'].is_a?(String) && b['label'].length > READOUT_MAX

            issues << warn_("DB11: band label '#{b['label']}' is #{b['label'].length} characters; the rail shows #{READOUT_MAX} and cuts the rest with an ellipsis (whole in the tooltip)")
          end
        end
      when 'unit'
        if max_of(d)
          dec = int?(disp['decimals']) ? disp['decimals'] : 0
          scale = disp['scale'].is_a?(Numeric) ? disp['scale'] : 1
          # the game draws value, a space, then the unit (doom-model.js readout, doom_model.rb readout; CONTRACT 2)
          text = "#{format_number(max_of(d) * scale, dec)}#{disp['unit'].to_s.empty? ? '' : " #{disp['unit']}"}"
          issues << warn_("DB11: the readout at max ('#{text}') is #{text.length} characters; the rail shows #{READOUT_MAX} and cuts the rest with an ellipsis") if text.length > READOUT_MAX
        end
      end
      issues
    end

    # ---- DB12 / DB13 -------------------------------------------------------------------------------------

    def self.reach(d, f)
      gain = sources(f).values.sum do |s|
        s.is_a?(Hash) && int?(s['amount']) && s['amount'].positive? ? s['amount'] * (int?(s['repeat']) ? s['repeat'] : 1) : 0
      end
      drift = drift_per_minute(d) && drift_until(d) ? [drift_until(d) - start_of(d), 0].max : 0
      start_of(d) + gain + drift
    end

    def self.unreachable(f)
      d = f.doom
      return [] unless d && max_of(d)

      top = reach(d, f)
      thresholds(f.json).select { |t| int?(t['at']) && t['at'] > top }
    end

    def self.db12_13(f)
      d = f.doom
      return [] unless d

      issues = []
      used = adds(f).map { |a| a[:source] }.uniq
      used << d.dig('witness', 'source') if d['witness'].is_a?(Hash) # DB23: the browser fires it for a seen fight
      sources(f).each_key do |id|
        issues << warn_("DB12: source '#{id}' is declared but nothing uses it") unless used.include?(id)
      end
      unreachable(f).each do |t|
        issues << warn_("DB12: threshold '#{t['id']}' (at #{t['at']}) cannot be reached: the start, every rise and drift add to #{reach(d, f)}")
      end
      ts = thresholds(f.json)
      issues << warn_("DB13: #{ts.length} thresholds; more than six crowd the bar") if ts.length > 6
      if max_of(d)
        ats = ts.filter_map { |t| t['at'] if int?(t['at']) }.sort
        ats.each_cons(2) do |a, b|
          issues << warn_("DB13: thresholds at #{a} and #{b} are closer than 4% of max (#{(max_of(d) * 0.04).round(1)})") if b - a < max_of(d) * 0.04
        end
      end
      issues.uniq
    end

    # ---- DB14 --------------------------------------------------------------------------------------------

    def self.db14(f)
      d = f.doom
      return [] unless d && d.key?('drift')

      dr = d['drift']
      return [err('DB14: doom.drift must be an object')] unless dr.is_a?(Hash)

      issues = []
      issues << err('DB14: drift.perMinute must be a positive number') unless dr['perMinute'].is_a?(Numeric) && dr['perMinute'].positive?
      if dr.key?('until')
        ok = int?(dr['until']) && dr['until'] >= start_of(d) && (!max_of(d) || dr['until'] <= max_of(d))
        issues << err("DB14: drift.until must be an integer in #{start_of(d)}..#{max_of(d) || 'max'}, got #{dr['until'].inspect}") unless ok
      end
      issues << err("DB14: drift.from '#{dr['from']}' is not a declared global") if dr.key?('from') && !(text?(dr['from']) && f.ctx.all_globals.key?(dr['from']))
      if dr.key?('pauseIn')
        bad = Array(dr['pauseIn']).reject { |p| PAUSES.include?(p) }
        issues << err("DB14: drift.pauseIn must hold only #{PAUSES.join(', ')} (got #{(dr['pauseIn'].is_a?(Array) ? bad : [dr['pauseIn']]).map(&:inspect).join(', ')})") if !dr['pauseIn'].is_a?(Array) || bad.any?
      end
      issues
    end

    # ---- DB16 --------------------------------------------------------------------------------------------

    def self.other_close?(f, type)
      found = false
      each_hash(outside(f.json)) { |h| found ||= h['type'] == type }
      final = type == 'verdict_close' && Array(verdicts_cfg(f)['allowed']).include?('final')
      found || final || (type == 'verdict_close' && f.ink.any? { |_, t| t.match?(/#\s*verdict_close\b/) })
    end

    def self.db16(f)
      issues = []
      thresholds(f.json).each do |t|
        w = "threshold '#{t['id']}'"
        Array(t['actions']).grep(Hash).each do |a|
          if CLOSING.include?(a['type'])
            issues << err("DB16: #{w} runs '#{a['type']}' without a confirm_action that has a cancel label; a threshold must never close the case or end the mission unwarned")
          end
          next unless a['type'] == 'confirm_action'

          closers = Array(a['onConfirm']).grep(Hash).select { |c| CLOSING.include?(c['type']) }
          next if closers.empty?

          issues << err("DB16: #{w} offers #{closers.map { |c| c['type'] }.uniq.join(', ')} in a confirm with no cancelLabel (the player must be able to decline)") unless text?(a['cancelLabel'])
          if closers.any? { |c| c['type'] == 'verdict_close' } && !other_close?(f, 'verdict_close')
            issues << err("DB16: #{w} offers verdict_close but the case has no other close route; a declined offer latches and never returns")
          end
          if closers.any? { |c| c['type'] == 'show_end_screen' } && !other_close?(f, 'show_end_screen') &&
             Array(f.json['objectives']).none? { |o| o.is_a?(Hash) && o['missionConclusion'] }
            issues << err("DB16: #{w} offers show_end_screen but the scenario has no other end screen and no missionConclusion aim; a declined offer latches and never returns")
          end
        end
      end
      issues
    end

    # ---- DB17 / DB19 -------------------------------------------------------------------------------------

    def self.db17(f)
      d = f.doom
      return [] unless d && d['driftBelowMarks'] == true && drift_per_minute(d)

      first = thresholds(f.json).filter_map { |t| t['at'] if int?(t['at']) }.min
      return [] unless first && drift_until(d) && drift_until(d) >= first

      [warn_("DB17: driftBelowMarks is true but drift.until (#{drift_until(d)}) reaches the first mark (#{first}): patience alone would cross it")]
    end

    STATS_WHEN_KEYS = %w[attackDamage maxHP attackCooldown attackRange].freeze
    STATS_WHEN_ROW_KEYS = (['condition'] + STATS_WHEN_KEYS).freeze

    # Walk the scenario, yielding [hash, in_hostile] for every hash; in_hostile is true when the hash is the value
    # of a `hostile` key directly inside a `behavior` key (the only place the engine reads statsWhen).
    def self.each_hash_placed(node, key = nil, parent_key = nil, &block)
      case node
      when Hash
        yield node, (key == 'hostile' && parent_key == 'behavior')
        node.each { |k, v| each_hash_placed(v, k, key, &block) }
      when Array then node.each { |v| each_hash_placed(v, key, parent_key, &block) }
      end
    end

    # Mirror of evaluateGlobalCondition / evaluateSingle (utils/global-condition.js), which npc-hostile.js uses for
    # statsWhen: nil when every term is a form the client reads, else the first term it would treat as false.
    def self.stats_when_condition_problem(cond)
      cond.split('||', -1).each do |alt|
        alt.split('&&', -1).each do |term|
          t = term.strip
          t = t[1..].strip while t.start_with?('!') && !t.start_with?('!=')
          next if t.include?('===') || t.include?('!==')
          next if t.match?(/globalVars\.\w+\s*(>=|<=|>|<)\s*\S/) || t.match?(/\AglobalVars\.\w+\z/)

          return t.empty? ? 'an empty term' : "the term \"#{t}\""
        end
      end
      nil
    end

    # DB19 (DB-J landed): behavior.hostile.statsWhen is read by the engine; check its rows are usable.
    def self.db19(f)
      issues = []
      each_hash_placed(f.json) do |h, in_hostile|
        next unless h.key?('statsWhen')

        issues << warn_('DB19: statsWhen sits outside npc.behavior.hostile; the engine reads it only there, so this one is ignored') unless in_hostile
        rows = h['statsWhen']
        unless rows.is_a?(Array)
          issues << warn_('DB19: statsWhen must be a list of { condition, attackDamage/maxHP/attackCooldown/attackRange } rows; the engine ignores anything else')
          next
        end
        rows.each_with_index do |r, i|
          if !r.is_a?(Hash) || !r['condition'].is_a?(String) || r['condition'].strip.empty?
            issues << warn_("DB19: statsWhen[#{i}] has no condition string; the row never matches")
            next
          end
          if (problem = stats_when_condition_problem(r['condition']))
            issues << warn_("DB19: statsWhen[#{i}] condition has #{problem}, which the client's global-condition syntax does not read (use globalVars.name, a comparison such as globalVars.doom_level >= 60, === or !==, joined by && or ||); the row never matches")
          end
          unknown = r.keys - STATS_WHEN_ROW_KEYS
          issues << warn_("DB19: statsWhen[#{i}] has unknown key(s) #{unknown.join(', ')}; the engine ignores them (known: #{STATS_WHEN_ROW_KEYS.join(', ')})") unless unknown.empty?
          issues << warn_("DB19: statsWhen[#{i}] sets no positive attackDamage, maxHP, attackCooldown or attackRange; it changes nothing") if STATS_WHEN_KEYS.none? { |k| r[k].is_a?(Numeric) && r[k].positive? }
        end
      end
      issues
    end

    # ---- DB20: a threshold's door ------------------------------------------------------------------------

    def self.rooms(json)
      json['rooms'].is_a?(Hash) ? json['rooms'].select { |_, v| v.is_a?(Hash) } : {}
    end

    # Mirror of Game#server_owned_global_name?: worn-costume, imported and creditOnPass credit globals, the fixed
    # runtime names, the case's server-written globals and the doom globals (doom_level, doom_threshold_<id> and
    # the thresholds' set_global keys).
    def self.server_owned(f)
      names = f.ctx.import_names.to_a + %w[se_captures]
      names += BreakEscape::WearableModel.worn_globals(f.json).to_a if defined?(BreakEscape::WearableModel)
      rooms(f.json).each_value do |r|
        Array(r['doors']).grep(Hash).each do |door|
          credit = door['gate'].is_a?(Hash) ? door['gate']['creditOnPass'] : nil
          next unless credit.is_a?(Hash)

          credit.each_value { |b| names.concat(b['setGlobal'].keys.map(&:to_s)) if b.is_a?(Hash) && b['setGlobal'].is_a?(Hash) }
        end
      end
      names + server_set_keys(f).to_a
    end

    # Mirror of Game#gate_splits? for the gates on doors into `room_id`.
    def self.split_gated?(f, room_id)
      server = server_owned(f)
      cloner = false
      each_hash(f.json) { |h| cloner ||= h['type'] == 'rfid_cloner' }
      config = f.json['social'].is_a?(Hash) ? f.json['social']['deduction'] : nil
      server += ValidateSocial::Deduction.server_owned_names(f.json).first if config
      rooms(f.json).each_value do |r|
        Array(r['doors']).grep(Hash).each do |door|
          next unless door['connectedRoom'] == room_id && door['gate'].is_a?(Hash) && Array(door['gate']['openFor']).any?

          pass = door['gate']['playerMayPassIf']
          return true if cloner || (text?(pass) && server.include?(pass))
        end
      end
      false
    end

    # Other openers of `room_id`, outside doom.thresholds: [description].
    def self.openers(f, room_id)
      room = rooms(f.json)[room_id] || {}
      out = []
      answer = Array(room['requires']).any? { |r| text?(r.to_s) }
      out << 'the lock answer' if answer && room['lockType'] != 'rfid'
      out << 'the rfid cards' if room['lockType'] == 'rfid' && (answer || !Array(room['access']).empty? || (room['access'].is_a?(Hash) && !room['access'].empty?))
      th_actions = {}.compare_by_identity
      thresholds(f.json).each { |t| Array(t['actions']).grep(Hash).each { |a| th_actions[a] = true } }
      each_hash(outside(f.json)) do |h|
        # a flag reward opens target_room first, then room_id (process_door_unlock_reward)
        out << 'an unlock_door action' if h['type'] == 'unlock_door' && (h['target_room'] || h['room_id']) == room_id
        out << 'an NPC unlockDoor mapping' if h.key?('unlockDoor') && Array(h['unlockDoor']).include?(room_id)
        out << 'an NPC unlockable list' if h['unlockable'].is_a?(Array) && h['unlockable'].include?(room_id)
      end
      f.ink.each { |_, t| out << 'an ink unlock_door tag' if t.match?(/#\s*unlock_door\s*:\s*#{Regexp.escape(room_id)}\b/) }
      # other thresholds' unlock_door count only when that threshold's level can be reached (DB12)
      lost = unreachable(f).map { |t| t['id'] }
      thresholds(f.json).each do |t|
        next if lost.include?(t['id'])

        Array(t['actions']).grep(Hash).each { |a| out << "threshold '#{t['id']}'" if a['type'] == 'unlock_door' && a['room_id'] == room_id }
      end
      out
    end

    def self.type_of_rfid_with_access?(room)
      room['lockType'] == 'rfid' && ((room['access'].is_a?(Array) && !room['access'].empty?) || (room['access'].is_a?(Hash) && !room['access'].empty?))
    end

    def self.lockpick?(f)
      found = false
      each_hash(f.json) { |h| found ||= h['type'] == 'lockpick' }
      found
    end

    # ---- DB21 --------------------------------------------------------------------------------------------

    # Level the browser's own sources (and drift) can reach alone: the start, every positive source no deduction
    # list names (those are serverOnly, the server refuses them from the browser) times its repeat cap, and drift
    # up to its `until` cap, clamped at max. POST doom/add checks the id and counts, never that the player reached
    # the ink or event behind a client-run source, so this is what a console can drive the bar to.
    def self.client_reach(d, f)
      server_only = adds(f).select { |a| a[:ded] }.map { |a| a[:source] }.uniq
      gain = sources(f).sum do |id, s|
        next 0 if server_only.include?(id)

        s.is_a?(Hash) && int?(s['amount']) && s['amount'].positive? ? s['amount'] * (int?(s['repeat']) ? s['repeat'] : 1) : 0
      end
      drift = drift_per_minute(d) && drift_until(d) ? [drift_until(d) - start_of(d), 0].max : 0
      total = start_of(d) + gain + drift
      max_of(d) ? [total, max_of(d)].min : total
    end

    CROSSABLE_SCENARIO = /\A(?:showcase|test)_/.freeze

    # `_clientCrossable` is honoured only in showcase_* and test_* scenarios (by the scenario folder's name).
    def self.crossable_allowed?(f)
      dir = f.ctx.respond_to?(:scenario_dir) ? f.ctx.scenario_dir : nil
      text?(dir) && File.basename(dir.to_s).match?(CROSSABLE_SCENARIO)
    end

    # Task ids a complete_task must never be accepted for: every task of every aim, optional or not. An optional
    # task still scores (total_tasks counts it, complete_task! adds to tasks_completed, and an aim of only optional
    # tasks completes once all are settled), and a concludeRequires task gates the ending.
    def self.scoring_task_ids(json)
      ids = Set.new
      Array(json['objectives']).grep(Hash).each do |aim|
        Array(aim['tasks']).grep(Hash).each { |t| ids << t['taskId'] if text?(t['taskId']) }
        Array(aim.dig('concludeRequires', 'tasksCompleted')).each { |t| ids << t.to_s } if aim['concludeRequires'].is_a?(Hash)
      end
      ids
    end

    # Every `condition` string under `node`, skipping an onConfirm (it runs in the browser).
    def self.condition_strings(node, out = [])
      case node
      when Hash
        node.each do |k, v|
          next if k == 'onConfirm'

          v.is_a?(String) && k == 'condition' ? out << v : condition_strings(v, out)
        end
      when Array then node.each { |v| condition_strings(v, out) }
      end
      out
    end

    # Every condition string a SERVER evaluates (see server_read_globals).
    def self.server_conditions(json)
      conds = []
      # A door gate's own `condition` string is not scanned: nothing evaluates it (gates use activeIf in
      # door-gates.js; the server reads only playerMayPassIf, which server_read_globals adds by name).
      conds.concat(condition_strings(json['social']['deduction'])) if json['social'].is_a?(Hash)
      thresholds(json).each { |t| conds.concat(condition_strings(Array(t['actions']))) }
      conds
    end

    # Globals a SERVER-evaluated condition reads: a conclusion aim's concludeRequires.globals, a gate's
    # playerMayPassIf, a found-mail account's unlockedBy (withholds its seeded messages), every condition in social.deduction (list actions, debrief notes, stakes,
    # onClose, favours) and in a threshold's own actions (all run by the server, never the browser), and an
    # objective's unlockCondition.globalVariable (the server reads it on reload, in unlock_condition_met?).
    def self.server_read_globals(json)
      names = Set.new
      Array(json['objectives']).grep(Hash).each do |aim|
        Array(aim.dig('concludeRequires', 'globals')).each { |g| names << g.to_s } if aim['concludeRequires'].is_a?(Hash)
        uc = aim['unlockCondition']
        names << uc['globalVariable'] if uc.is_a?(Hash) && text?(uc['globalVariable'])
      end
      rooms(json).each_value do |r|
        Array(r['doors']).grep(Hash).each do |door|
          gate = door['gate']
          names << gate['playerMayPassIf'] if gate.is_a?(Hash) && text?(gate['playerMayPassIf'])
        end
      end
      mail = json['social'].is_a?(Hash) ? json['social']['mailClient'] : nil
      accounts = mail.is_a?(Hash) ? mail['accounts'] : nil
      Array(accounts).grep(Hash).each { |acct| names << acct['unlockedBy'] if text?(acct['unlockedBy']) }
      server_conditions(json).each { |c| names.merge(c.scan(/globalVars\.(\w+)/).flatten) }
      names
    end

    # Lowest level client-run sources alone can drive the bar to: the start plus every client-run fall times its
    # repeat cap, floored at 0.
    def self.client_floor(d, f)
      server_only = adds(f).select { |a| a[:ded] }.map { |a| a[:source] }.uniq
      fall = sources(f).sum do |id, s|
        next 0 if server_only.include?(id)

        s.is_a?(Hash) && int?(s['amount']) && s['amount'].negative? ? s['amount'] * (int?(s['repeat']) ? s['repeat'] : 1) : 0
      end
      [start_of(d) + fall, 0].max
    end

    # `globalVars.doom_level <op> N`, or a bare `globalVars.doom_level` (truthy: != 0) or `!globalVars.doom_level` (== 0).
    DOOM_LEVEL_CMP = /(!\s*)?globalVars\.doom_level\b(?:\s*(<=|>=|===|!==|==|!=|<|>)\s*(-?\d+(?:\.\d+)?)|(?!\s*(?:[<>=]|!=)))/.freeze

    # A server-evaluated condition on doom_level itself passes when the level is moved. If client-run rises (or
    # falls) can move it the way the comparison needs, a console passes it with no ink or event reached.
    def self.db21_level_conditions(f)
      d = f.doom
      return [] unless d

      lo = client_floor(d, f)
      hi = client_reach(d, f)
      st = start_of(d)
      drift_only = start_of(d) + (drift_per_minute(d) && drift_until(d) ? [drift_until(d) - start_of(d), 0].max : 0)
      drift_only = [drift_only, max_of(d)].min if max_of(d)
      server_conditions(f.json).uniq.flat_map do |c|
        c.scan(DOOM_LEVEL_CMP).filter_map do |bang, op, num|
          if op.nil?
            op = bang ? '==' : '!='
            num = '0'
          elsif bang
            next
          end
          n = num.to_f
          passes = ->(v) { { '<' => v < n, '<=' => v <= n, '>' => v > n, '>=' => v >= n, '==' => v == n, '===' => v == n, '!=' => v != n, '!==' => v != n }[op] }
          next if passes.call(st)
          # Drift only rises and is server time: a rising-side comparison drift alone passes is a time gate.
          next if !%w[< <=].include?(op) && drift_only > st && passes.call(drift_only)

          reachable = case op
          when '<', '<=' then lo < st && passes.call(lo)
          when '>', '>=' then hi > st && passes.call(hi)
          when '==', '===' then n.between?(lo, hi) && (lo < st || hi > st)
          else lo < st || hi > st
          end
          next unless reachable

          dir = %w[< <=].include?(op) ? "falls (low #{lo})" : %w[> >=].include?(op) ? "rises (high #{hi})" : "falls or rises (#{lo} to #{hi})"
          err("DB21: server-evaluated condition `#{c.strip}` reads doom_level, and client-run #{dir} can pass it (start #{st}): POST doom/add can satisfy it with no ink or event reached. Name the source in a deduction list (serverOnly), lower its amount or repeat, or condition on a threshold's set_global instead.")
        end
      end
    end

    # The server hard-enforces unlocks. A threshold whose actions unlock a door or object, or complete a task,
    # must not be crossable by client-run rises (POST doom/add checks counts, never that the ink or event was
    # reached). The same holds for a threshold whose set_global targets (or doom_threshold_<id>) a server-evaluated
    # condition reads: that is a reward one step removed. Drift is server time, so a mark that drift alone reaches
    # is a time unlock and is left alone. A deliberate in-world consequence can say so with `_clientCrossable:
    # "<why>"` on the threshold (a warning instead), but only in showcase_* and test_* scenarios, and never for a
    # complete_task on any aim task (optional tasks score too). A set_global on a client-crossable mark that no
    # server condition reads is a warning.
    def self.db21(f)
      d = f.doom
      return [] unless d

      reach = client_reach(d, f)
      drift_only = start_of(d) + (drift_per_minute(d) && drift_until(d) ? [drift_until(d) - start_of(d), 0].max : 0)
      read = server_read_globals(f.json)
      scoring = scoring_task_ids(f.json)
      level_errs = db21_level_conditions(f)
      level_errs + thresholds(f.json).flat_map do |t|
        next [] unless int?(t['at']) && t['at'] <= reach && t['at'] > drift_only

        actions = Array(t['actions']).grep(Hash)
        types = actions.map { |a| a['type'] }.select { |ty| %w[unlock_door unlock_object complete_task].include?(ty) }.uniq
        written = actions.filter_map { |a| a['key'] if a['type'] == 'set_global' && text?(a['key']) }.uniq
        read_back = (written + (t['id'].is_a?(String) ? ["doom_threshold_#{t['id']}"] : [])).select { |g| read.include?(g) }
        unread = written - read_back
        locked_tasks = actions.filter_map { |a| a['taskId'] if a['type'] == 'complete_task' && scoring.include?(a['taskId'].to_s) }
        out = []
        crossable = text?(t['_clientCrossable'])
        out << err("DB21: threshold '#{t['id']}' has `_clientCrossable`, which is only allowed in showcase and test scenarios (scenarios/showcase_* and scenarios/test_*). Remove it and name a source in a deduction list (serverOnly), lower its amount or repeat, or raise the threshold") if crossable && !crossable_allowed?(f)
        honoured = crossable && crossable_allowed?(f)
        what = types.dup
        what << "set_global #{read_back.join(', ')} (read by a server-evaluated condition)" unless read_back.empty?
        unless what.empty?
          msg = "threshold '#{t['id']}' (at #{t['at']}) runs #{what.join(', ')}, but client-run sources alone can lift the bar to #{reach}: POST doom/add can cross it with no ink or event reached."
          if honoured && locked_tasks.empty?
            out << warn_("DB21: #{msg} Accepted by the author (_clientCrossable).")
          elsif honoured
            out << err("DB21: #{msg} `_clientCrossable` never covers complete_task on a task that belongs to an aim, optional or not, since every task scores or concludes (#{locked_tasks.join(', ')}). A completion that must not score belongs on a set_global that nothing reads.")
          elsif !crossable
            out << err("DB21: #{msg} Name a source in a deduction list (serverOnly), lower its amount or repeat, raise the threshold, or (showcase and test scenarios only) accept it with `_clientCrossable`")
          end
        end
        unless unread.empty?
          out << warn_("DB21: threshold '#{t['id']}' (at #{t['at']}) sets #{unread.join(', ')} and client-run sources alone can cross it (bar reaches #{reach}); no server condition reads it, so this is cosmetic only if nothing client-side trusts it.")
        end
        out
      end
    end

    # DB22 (personal quests S6c): `open_rite` opens the rite screen, which lists the tide's causes and the members the
    # player unmasked, so it means something only in a case with `social.deduction.quests`, and only as a top-level
    # action of the `rite` threshold (the one that opens when the tide stands). Anywhere else it is an error: a stray
    # `open_rite` in an event mapping or a trigger would show the screen with nothing to go below for.
    def self.db22(f)
      soc = f.json['social']
      ded = soc.is_a?(Hash) ? soc['deduction'] : nil
      quests = ded.is_a?(Hash) ? ded['quests'] : nil
      has_quests = (quests.is_a?(Array) || quests.is_a?(Hash)) && !quests.empty?
      allowed = []
      issues_soft = []
      thresholds(f.json).each do |t|
        next unless t['id'] == RITE_THRESHOLD && has_quests

        opens = Array(t['actions']).grep(Hash).select { |a| a['type'] == RITE_ACTION }
        allowed.concat(opens)
        max = f.json.dig('doom', 'max')
        next if opens.empty? || (t['at'].is_a?(Numeric) && max.is_a?(Numeric) && t['at'] == max)

        # The server's tide trigger is `level >= max`: below it the screen opens with no X and Go below is refused.
        soft = "DB22: the `#{RITE_THRESHOLD}` threshold has `#{RITE_ACTION}` but sits at #{t['at'].inspect}, not at the doom max (#{max.inspect}); " \
               'the no-X rite screen would open where Go below is refused, a soft-lock with only Restart'
        issues_soft << err(soft)
      end
      # PQ S7a: a trigger of a quests case may open the rite with a named trigger (`rite_call` counter, seal, bell): never
      # `once`, and only a trigger the runtime knows. The rite threshold still holds only the tide kind.
      Array(f.json['triggers']).grep(Hash).each do |t|
        next unless has_quests && t['once'] != true

        allowed.concat(Array(t['actions']).grep(Hash).select { |a| a['type'] == RITE_ACTION && RITE_TRIGGERS.include?(a['trigger']) })
      end
      out = []
      Array(thresholds(f.json)).each do |t|
        next unless t['id'] == RITE_THRESHOLD

        Array(t['actions']).grep(Hash).each do |a|
          next unless a['type'] == RITE_ACTION && a['trigger'] && a['trigger'] != 'tide'

          out << err("DB22: the `#{RITE_THRESHOLD}` threshold may only open the rite as the tide, not '#{a['trigger']}'")
        end
      end
      each_hash(f.json) do |h|
        next unless h['type'] == RITE_ACTION
        next if allowed.any? { |a| a.equal?(h) }

        why = has_quests ? "it may only be a top-level action of the `#{RITE_THRESHOLD}` threshold" : 'the case has no `social.deduction.quests`'
        out << err("DB22: `#{RITE_ACTION}` is not allowed here: #{why}")
      end
      out + issues_soft
    end

    # ---- DB23 --------------------------------------------------------------------------------------------

    # Longest first-time line for `doom.witness` (one short toast).
    WITNESS_LINE_MAX = 80

    # DB23 (seen fight): `doom.witness` = { source, line }. The browser reports a fight or shot a bystander saw as
    # this source, so it must be a declared source with an integer `repeat` (the server's cap), carry a short line,
    # and be fired by nothing else (its count decides when the first-time line shows).
    def self.db23(f)
      w = f.doom.is_a?(Hash) ? f.doom['witness'] : nil
      return [] if w.nil?
      return [err('DB23: `doom.witness` must be an object { "source": ..., "line": ... }')] unless w.is_a?(Hash)

      out = []
      extra = w.keys - %w[source line]
      out << err("DB23: `doom.witness` has unknown key(s) #{extra.join(', ')}; only source and line") unless extra.empty?
      src = w['source']
      sources = f.doom['sources'].is_a?(Hash) ? f.doom['sources'] : {}
      if !src.is_a?(String) || !sources.key?(src)
        out << err("DB23: `doom.witness.source` #{src.inspect} is not a source in `doom.sources`")
      else
        out << err("DB23: witness source '#{src}' needs an integer `repeat` (the server's cap on how often a seen fight counts)") unless int?(sources[src]['repeat'])
        adds(f).select { |a| a[:source] == src }.each do |a|
          out << err("DB23: witness source '#{src}' is also fired by #{a[:where]}; give the seen fight a source of its own")
        end
      end
      line = w['line']
      if !text?(line)
        out << err('DB23: `doom.witness.line` must be a non-empty string (shown the first time a seen fight counts)')
      elsif line.length > WITNESS_LINE_MAX
        out << err("DB23: `doom.witness.line` is #{line.length} characters; keep it to #{WITNESS_LINE_MAX} or fewer")
      end
      out
    end

    def self.db20(f)
      issues = []
      lost = unreachable(f).map { |t| t['id'] }
      thresholds(f.json).each do |t|
        w = "threshold '#{t['id']}'"
        Array(t['actions']).grep(Hash).each do |a|
          if a['type'] == 'confirm_action'
            flat(a['onConfirm']).each do |c|
              next unless %w[unlock_door unlock_object].include?(c['type'])

              issues << err("DB20: #{w} runs #{c['type']} inside a confirm_action's onConfirm; that runs in the browser only, so the server never unlocks and refuses the room. Put it in the threshold's own actions")
            end
          end
          next unless a['type'] == 'unlock_door'

          room_id = a['room_id']
          room = rooms(f.json)[room_id]
          unless text?(room_id) && room
            issues << err("DB20: #{w} unlock_door names room '#{room_id}', which does not exist")
            next
          end
          issues << err("DB20: #{w} opens '#{room_id}', a server-split gated room; the server refuses a threshold's unlock there. Use a room with no split gate") if split_gated?(f, room_id)
          issues << warn_("DB20: #{w} unlocks '#{room_id}', which is not locked, so the action does nothing") unless room['locked']
          issues << warn_("DB20: #{w} unlock_door carries a condition; the runner evaluates it once at the crossing and the crossing latches, so a false condition means '#{room_id}' never opens from here") if text?(a['condition'])
          if type_of_rfid_with_access?(room)
            issues << warn_("DB20: #{w} unlocks '#{room_id}', an rfid room with an access list: it opens to an admitted card before the threshold. Use pin or password with no requires, or rfid with no requires and no access")
          end
          others = openers(f, room_id).reject { |o| o == "threshold '#{t['id']}'" }
          next unless others.empty?

          issues << err("DB12: #{w} is the only opener of '#{room_id}' and doom.thresholds cannot reach it; the room can never open") if lost.include?(t['id'])
          type = room['lockType']
          if type == 'key' && lockpick?(f)
            issues << warn_("DB20: #{w} is the only opener of '#{room_id}', a key lock a lockpick opens without the answer; use pin or password with no requires")
          elsif ANSWERLESS_LOCKS.include?(type)
            issues << warn_("DB20: #{w} is the only opener of '#{room_id}', a #{type} lock the client opens without the answer; use pin or password with no requires")
          end
        end
      end
      issues.uniq
    end
  end
end
