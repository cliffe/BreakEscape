# frozen_string_literal: true

require_relative '../../lib/break_escape/deduction_eval' unless defined?(BreakEscape::DeductionEval)
require_relative '../../lib/break_escape/deduction_routes' unless defined?(BreakEscape::DeductionRoutes)
require_relative '../../lib/break_escape/action_condition' unless defined?(BreakEscape::ActionCondition)

# The deduction board lints (deduction plan §8, §5.10). Called as its own hook beside Exercises.check, before
# ValidateSocial.check's `social` early return, so DL20 fires on a scenario with a deduction board and no `social`
# block. Returns [] at once unless the scenario has `social.deduction` or a deduction board by some route.
#
# Messages read "❌ ERROR: SOCIAL: deduction: DL<n>: ..." and "⚠️ SOCIAL: deduction: DL<n>: ..." (Mail.err, Mail.warn_).
#
# P10-C2a's rules: DL20, DL24 (the launch routes), DL1 to DL4 (shape, slots, cells, profiles), DL11 (KO), DL13
# (declared globals), DL17 (final call), DL21 (cell layout) and DL23 (profile words). DL5 to DL9, DL12 and DL18 are
# P10-C2b's; DL21 (like C2b's DL5, DL6 and DL8) is skipped once DL1 to DL4 report an error.
module ValidateSocial
  module Deduction
    EVAL = BreakEscape::DeductionEval
    ROUTES = BreakEscape::DeductionRoutes
    REQUIRED = %w[title verdictNoun suspects slots clues profiles solution brief verdicts stakes].freeze
    PER_SUSPECT = %w[exactlyOne oneOrMore].freeze
    CLUE_ID = /\A[a-z][a-z0-9_]*\z/.freeze
    MINIGAME_TAG = /#\s*trigger_minigame\s*:\s*(.*?)\s*(?=(?<!\\)#|\z)/.freeze

    def self.err(msg)
      Mail.err("deduction: #{msg}")
    end

    def self.warn_(msg)
      Mail.warn_("deduction: #{msg}")
    end

    def self.check(ctx)
      json = ctx.json
      social = json['social'].is_a?(Hash) ? json['social'] : nil
      ded = social && social.key?('deduction') ? social['deduction'] : nil
      boards = boards(ctx)
      return [] if ded.nil? && boards.empty?

      issues = dl20(ded, boards)
      issues.concat(dl24(boards))
      return issues unless ded

      return issues << err('DL1: social.deduction must be an object') unless ded.is_a?(Hash)

      d = Data.new(ctx, ded)
      shape = []
      shape.concat(dl1(d))
      shape.concat(dl2(d))
      shape.concat(dl3(d))
      shape.concat(dl4(d))
      issues.concat(shape)
      issues.concat(dl11(d))
      issues.concat(dl13(d))
      issues.concat(dl17(d))
      issues.concat(dl21(d)) unless shape.any? { |i| ValidateSocial.error?(i) }
      issues.concat(dl23(d))
      issues.concat(dl27(d))
      issues.concat(dl33(d))
      issues
    end

    # The scenario and the derived sets of §8 the rules share.
    class Data
      attr_reader :ctx, :json, :ded

      def initialize(ctx, ded)
        @ctx = ctx
        @json = ctx.json
        @ded = ded
      end

      def social
        json['social']
      end

      def hash_at(*keys)
        v = ded.dig(*keys)
        v.is_a?(Hash) ? v : {}
      end

      def suspects
        @suspects ||= Array(ded['suspects']).select { |s| s.is_a?(String) }
      end

      def slots
        @slots ||= Array(ded['slots']).select { |s| s.is_a?(Hash) }
      end

      def slot_ids
        slots.map { |s| s['id'] }
      end

      def clues
        @clues ||= hash_at('clues').select { |_, v| v.is_a?(Hash) }
      end

      def profiles
        @profiles ||= Array(ded['profiles']).select { |p| p.is_a?(Hash) }
      end

      def intel_facts
        f = social['intelFacts']
        f.is_a?(Hash) ? f : {}
      end

      # *Cells*: the clue facts (intel facts with `deduction`), fact id => its deduction hash
      def cells
        @cells ||= intel_facts.each_with_object({}) do |(id, f), out|
          out[id] = f['deduction'] if f.is_a?(Hash) && f['deduction'].is_a?(Hash)
        end
      end

      # *Routes of a fact*: its authored routes, plus a favour route when its suspect has a favours entry
      def routes_of(fact)
        cell = cells[fact] || {}
        list = Array(cell['routes']).select { |r| r.is_a?(Hash) }
        list += [{ 'via' => 'favour', 'id' => cell['suspect'] }] if hash_at('favours').key?(cell['suspect'])
        list
      end

      # *Fadable facts*: every fact named in any deduction_tamper action anywhere in the scenario
      def fadable
        @fadable ||= begin
          out = []
          Deduction.each_hash(json) do |h|
            out.concat(Array(h['facts']).select { |f| f.is_a?(String) }) if h['type'] == 'deduction_tamper'
          end
          out.uniq
        end
      end

      def npcs
        @npcs ||= ValidateSocial.npc_records(json)
      end

      def room_npc_ids
        @room_npc_ids ||= ValidateSocial.rooms(json).values.flat_map do |r|
          Array(r['npcs']).filter_map { |n| n['id'] if n.is_a?(Hash) }
        end.to_set
      end

      def people
        @people ||= Array(social['people']).select { |p| p.is_a?(Hash) }.to_h { |p| [p['id'], p] }
      end

      def allowed
        Array(hash_at('verdicts')['allowed'])
      end

      def declared?(name)
        ctx.own_globals.key?(name)
      end
    end

    # Every Hash in a JSON tree, depth first
    def self.each_hash(node, &block)
      case node
      when Hash
        yield node
        node.each_value { |v| each_hash(v, &block) }
      when Array then node.each { |v| each_hash(v, &block) }
      end
    end

    # ---- the launch routes (DL20, DL24) ---------------------------------------------------------------------

    # The deduction boards a scenario opens, by any route: [{ kind:, where:, data: }]. A launch tag is read in
    # every form parseMinigameTag accepts (key=value pairs split by spaces or `|`, or a JSON object, escaped in ink).
    def self.boards(ctx)
      out = []
      ValidateSocial.rooms(ctx.json).each_value do |room|
        Array(room['objects']).each do |obj|
          walk_objects(obj) do |o|
            next unless o['type'] == 'case-file'

            md = o['minigameData'].is_a?(Hash) ? o['minigameData'] : {}
            next unless [o['mode'], md['mode']].include?('deduction')

            out << { kind: :object, where: o['id'] || o['name'], data: md.merge(o.slice('mode', 'allowSubmit')) }
          end
        end
      end
      ValidateSocial.npc_records(ctx.json).each do |npc|
        Array(npc['eventMappings']).each do |m|
          raw = m.is_a?(Hash) ? m['openMinigame'] : nil
          next unless raw.is_a?(Hash) && raw['type'] == 'case-file'

          md = raw['minigameData'].is_a?(Hash) ? raw['minigameData'] : {}
          out << { kind: :mapping, where: npc['id'], data: md } if md['mode'] == 'deduction'
        end
      end
      launch_tags(ctx).each do |story, data|
        out << { kind: :tag, where: story, data: data } if data['mode'] == 'deduction'
      end
      out
    end

    def self.walk_objects(obj, &block)
      return unless obj.is_a?(Hash)

      yield obj
      Array(obj['contents']).each { |c| walk_objects(c, &block) }
    end

    # [[storyPath, minigameData]] for each #trigger_minigame:case-file tag in any NPC's ink source
    def self.launch_tags(ctx)
      out = []
      seen = Set.new
      ValidateSocial.npc_records(ctx.json).each do |npc|
        sp = npc['storyPath']
        src = ValidateSocial.ink_source_path(ctx.repo_root, sp)
        next unless src && File.exist?(src)

        ValidateSocial.ink_files(src).each do |file|
          next unless seen.add?(file)

          ValidateSocial.ink_lines(file).each do |line, _|
            line.scan(MINIGAME_TAG) do |(param)|
              parsed = parse_tag(param)
              out << [sp, parsed] if parsed
            end
          end
        end
      end
      out
    end

    # parseMinigameTag (systems/ink-minigame-launch.js) for a case-file tag: its minigameData, or nil
    def self.parse_tag(param)
      m = param.to_s.strip.match(/\A([A-Za-z0-9_-]+)[\s|]*(.*)\z/m)
      return nil unless m && m[1] == 'case-file'

      rest = m[2].strip
      return {} if rest.empty?
      return parse_json_tag(rest) if rest.start_with?('{', '\\{')

      rest.split(/[\s|]+/).each_with_object({}) do |part, data|
        eq = part.index('=')
        next if eq.nil? || eq < 1

        data[part[0...eq].strip] = tag_value(part[(eq + 1)..])
      end
    end

    def self.parse_json_tag(rest)
      data = JSON.parse(rest.gsub(/\\([{}])/, '\1'))
      data.is_a?(Hash) ? data : {}
    rescue JSON::ParserError
      {}
    end

    def self.tag_value(text)
      case text
      when 'true' then true
      when 'false' then false
      when /\A-?\d+(\.\d+)?\z/ then text.include?('.') ? text.to_f : text.to_i
      else text
      end
    end

    def self.dl20(ded, boards)
      issues = []
      if ded.nil?
        boards.each do |b|
          issues << case b[:kind]
          when :object then err("DL20: case-file '#{b[:where]}' is a deduction board but the scenario has no social.deduction")
          when :tag then err("DL20: #trigger_minigame:case-file mode=deduction in '#{b[:where]}' but the scenario has no social.deduction")
          else err("DL20: openMinigame on '#{b[:where]}' opens a deduction board but the scenario has no social.deduction")
          end
        end
      end
      allowed = ded.is_a?(Hash) && ded['verdicts'].is_a?(Hash) ? Array(ded['verdicts']['allowed']) : []
      boards.each do |b|
        next unless b[:kind] == :object && b[:data]['allowSubmit'] == true && !allowed.include?('final')

        issues << err("DL20: case-file '#{b[:where]}' sets allowSubmit but 'final' is not in verdicts.allowed")
      end
      issues
    end

    def self.dl24(boards)
      boards.filter_map do |b|
        next unless b[:data].key?('allowSubmit')

        case b[:kind]
        when :tag
          err("DL24: allowSubmit on #trigger_minigame:case-file in '#{b[:where]}' is ignored: the final call lives only on a placed case-file object")
        when :mapping
          err("DL24: openMinigame on '#{b[:where]}' sets allowSubmit: put the final call on a case-file object")
        end
      end
    end

    # ---- DL1 to DL4: shape -----------------------------------------------------------------------------------

    def self.dl1(d)
      ded = d.ded
      issues = []
      REQUIRED.each { |k| issues << err("DL1: deduction has no '#{k}'") unless ded.key?(k) }
      if !ded.key?('nudge')
        issues << err("DL1: deduction has no 'nudge': each case says true or false")
      elsif ded['nudge'] != true && ded['nudge'] != false
        issues << err("DL1: deduction 'nudge' must be true or false")
      end
      issues << err("DL1: deduction 'title' must be a non-empty string") if ded.key?('title') && !text?(ded['title'])
      if ded.key?('verdictNoun')
        vn = ded['verdictNoun'].is_a?(Hash) ? ded['verdictNoun'] : {}
        %w[guilty clear].each { |k| issues << err("DL1: verdictNoun.#{k} must be a non-empty string") unless text?(vn[k]) }
      end
      raw = ded['suspects']
      if ded.key?('suspects') && (!raw.is_a?(Array) || raw.empty? || raw.size > 6)
        issues << err('DL1: suspects must list 1 to 6 suspect ids')
      end
      Array(raw).group_by(&:itself).each { |s, l| issues << err("DL1: suspect '#{s}' is listed #{l.size} times") if l.size > 1 }
      d.suspects.uniq.each do |s|
        issues << err("DL1: suspect '#{s}' is not an NPC in any room") unless d.room_npc_ids.include?(s)
        issues << err("DL1: suspect '#{s}' has no social.people name") unless text?((d.people[s] || {})['name'])
      end
      gc = ded['guiltyCount']
      if ded.key?('guiltyCount') && !gc.nil? && !(gc.is_a?(Integer) && gc >= 0 && gc <= d.suspects.size)
        issues << err("DL1: guiltyCount must be a whole number from 0 to #{d.suspects.size} (the number of suspects)")
      end
      issues
    end

    def self.dl2(d)
      issues = []
      raw = d.ded['slots']
      issues << err('DL2: slots must list 1 to 4 slots') if d.ded.key?('slots') && (!raw.is_a?(Array) || raw.empty? || raw.size > 4)
      d.slot_ids.group_by(&:itself).each { |s, l| issues << err("DL2: slot id '#{s}' is used #{l.size} times") if l.size > 1 }
      d.slots.each do |s|
        issues << err('DL2: a slot has no id') unless text?(s['id'])
        next if PER_SUSPECT.include?(s['perSuspect'])

        issues << err("DL2: slot '#{s['id']}' perSuspect must be #{PER_SUSPECT.join(' or ')}")
      end
      d.clues.each do |id, c|
        issues << err("DL2: clue id '#{id}' must match ^[a-z][a-z0-9_]*$") unless id.match?(CLUE_ID)
        issues << err("DL2: clue '#{id}' names slot '#{c['slot']}', which is not declared") unless d.slot_ids.include?(c['slot'])
        issues << err("DL2: clue '#{id}' count must be a whole number of at least 1") unless c['count'].is_a?(Integer) && c['count'] >= 1
      end
      issues
    end

    def self.dl3(d)
      issues = []
      held = Hash.new(0)
      per = Hash.new { |h, k| h[k] = Hash.new(0) }
      clue_of = Hash.new { |h, k| h[k] = Hash.new(0) }
      d.cells.each do |fact, c|
        s = c['suspect']
        issues << err("DL3: fact '#{fact}' names suspect '#{s}', which is not a suspect") unless d.suspects.include?(s)
        issues << err("DL3: fact '#{fact}' names clue '#{c['clue']}', which is not a clue") unless d.clues.key?(c['clue'])
        subject = d.intel_facts[fact]['subject']
        issues << err("DL3: fact '#{fact}' has subject '#{subject}' but suspect '#{s}': they must match") unless subject == s
        held[c['clue']] += 1
        clue_of[s][c['clue']] += 1
        slot = (d.clues[c['clue']] || {})['slot']
        per[s][slot] += 1 if slot
      end
      d.clues.each do |id, c|
        next unless c['count'].is_a?(Integer) && held[id] != c['count']

        issues << err("DL3: clue '#{id}' has count #{c['count']} but #{held[id]} facts hold it")
      end
      d.suspects.uniq.each do |s|
        d.slots.each do |slot|
          n = per[s][slot['id']]
          case slot['perSuspect']
          when 'exactlyOne'
            issues << err("DL3: suspect '#{s}' has #{n} cells in slot '#{slot['id']}'; it is exactlyOne") unless n == 1
          when 'oneOrMore'
            issues << err("DL3: suspect '#{s}' has no cell in slot '#{slot['id']}'; it is oneOrMore") if n.zero?
          end
        end
        clue_of[s].each { |c, n| issues << err("DL3: suspect '#{s}' holds clue '#{c}' twice") if n > 1 }
      end
      issues
    end

    def self.dl4(d)
      issues = []
      raw = d.ded['profiles']
      issues << err('DL4: profiles must list 1 to 4 profiles') if d.ded.key?('profiles') && (!raw.is_a?(Array) || raw.empty? || raw.size > 4)
      d.profiles.map { |p| p['id'] }.group_by(&:itself).each do |p, l|
        issues << err("DL4: profile id '#{p}' is used #{l.size} times") if l.size > 1
      end
      d.profiles.each do |p|
        %w[text label].each { |k| issues << err("DL4: profile '#{p['id']}' #{k} must be non-empty") unless text?(p[k]) }
        errors = EVAL.validate_rule(p['rule'], d.clues.keys)
        errors.each { |e| issues << err("DL4: profile '#{p['id']}' #{e}") }
        next unless errors.empty?

        sat = EVAL.profile_satisfiable(p, d.ded, d.intel_facts)
        issues << warn_("DL4: profile '#{p['id']}' can be true for nobody: #{sat['reason']}") unless sat['ok']
      end
      issues
    end

    # ---- DL11: KO ------------------------------------------------------------------------------------------

    def self.dl11(d)
      issues = []
      attacks_off = d.json['disableAttacks'] == true
      if d.allowed.include?('ko') && attacks_off
        issues << err("DL11: verdict kind 'ko' is allowed but disableAttacks is true: nobody can be knocked out")
      elsif !attacks_off && !d.allowed.include?('ko')
        issues << err("DL11: attacks are on, so a knockout counts as a verdict: add 'ko' to verdicts.allowed")
      end
      d.npcs.each do |n|
        next unless d.suspects.include?(n['id']) && n['koImmune'] == true

        issues << warn_("DL11: suspect '#{n['id']}' is koImmune: a knockout can never decide them")
      end
      issues
    end

    # ---- DL13: declared globals ---------------------------------------------------------------------------

    # Globals read only when something reads them (a gate, ink or a credits condition)
    READ_ONLY_IF_READ = { 'deduction_wrong_calls' => 0, 'deduction_missed' => 0, 'deduction_right' => 0,
                          'deduction_solved' => false }.freeze

    def self.dl13(d)
      want = { 'deduction_closed' => false }
      d.suspects.each do |s|
        want["deduction_verdict_#{s}"] = ''
        want["deduction_outcome_#{s}"] = ''
        want["deduction_decidable_#{s}"] = false if d.ded['nudge'] == true
      end
      d.hash_at('favours').each_key { |s| want["deduction_favour_#{s}"] = false }
      d.fadable.each { |f| want["deduction_faded_#{f}"] = false }
      d.cells.each_key { |f| want["se_intel_#{f}"] = false }
      READ_ONLY_IF_READ.each { |g, v| want[g] = v if read_anywhere?(d, g) }
      fail_mission = false
      each_hash(d.json) { |h| fail_mission = true if h['type'] == 'fail_mission' }
      want['mission_failed'] = '' if fail_mission
      want.filter_map do |g, v|
        if d.ctx.import_names.include?(g)
          err("DL13: global '#{g}' is imported (importGlobals); the case writes it, so declare it in globalVariables")
        elsif !d.declared?(g)
          err("DL13: global '#{g}' is not declared")
        elsif ValidateSocial.value_type(d.ctx.own_globals[g]) != ValidateSocial.value_type(v)
          err("DL13: global '#{g}' must start as #{v.inspect}")
        end
      end
    end

    # Whether a name is read outside globalVariables: in the scenario data or in any story's ink source
    def self.read_anywhere?(d, name)
      rest = d.json.reject { |k, _| k == 'globalVariables' }
      return true if JSON.generate(rest).match?(/\b#{Regexp.escape(name)}\b/)

      ink_texts(d).any? { |t| t.match?(/\b#{Regexp.escape(name)}\b/) }
    end

    def self.ink_texts(d)
      d.npcs.filter_map { |n| ValidateSocial.ink_source_path(d.ctx.repo_root, n['storyPath']) }.uniq.flat_map do |src|
        File.exist?(src) ? ValidateSocial.ink_files(src).map { |f| File.read(f, encoding: 'UTF-8') } : []
      end
    end

    # ---- DL17: the final call ------------------------------------------------------------------------------

    def self.dl17(d)
      issues = []
      fc = d.hash_at('verdicts')['finalCall']
      return issues if fc.nil?

      issues << err("DL17: verdicts.finalCall is set but 'final' is not in verdicts.allowed") unless d.allowed.include?('final')
      rg = fc.is_a?(Hash) ? fc['requireGlobal'] : nil
      issues << err("DL17: finalCall.requireGlobal '#{rg}' is not declared") if text?(rg) && !d.ctx.all_globals.key?(rg)
      issues
    end

    # ---- DL21: the cell layout -----------------------------------------------------------------------------

    def self.dl21(d)
      solution = d.hash_at('solution')
      guilty = d.suspects.select { |s| solution[s].is_a?(String) }
      innocent = d.suspects - guilty
      return [] if guilty.empty? || innocent.empty?

      d.slots.filter_map do |slot|
        n = ->(s) { d.cells.count { |_, c| c['suspect'] == s && (d.clues[c['clue']] || {})['slot'] == slot['id'] } }
        g = guilty.map(&n)
        i = innocent.map(&n)
        word = if g.min > i.max then 'more'
        elsif g.max < i.min then 'fewer'
        end
        next unless word

        warn_("DL21: every guilty suspect has #{word} '#{slot['id']}' cells than every innocent; the board shows it before any clue")
      end
    end

    # ---- DL23: a profile names its clues ------------------------------------------------------------------

    def self.dl23(d)
      issues = []
      d.profiles.each do |p|
        next unless EVAL.validate_rule(p['rule'], d.clues.keys).empty?

        parts = p['parts'].is_a?(Hash) ? Array(p['parts']['items']).join(' ') : nil
        text = norm([p['text'], parts].compact.join(' '))
        rule_clues(p['rule']).uniq.each do |c|
          clue = d.clues[c] || {}
          words = [clue['label'], clue['clause']].select { |w| text?(w) }
          next if words.any? { |w| text.include?(norm(w)) }

          issues << warn_("DL23: profile '#{p['id']}' text does not name clue '#{c}' ('#{clue['label']}')")
        end
      end
      issues
    end

    def self.rule_clues(rule)
      return [] unless rule.is_a?(Hash)

      rule.flat_map do |k, v|
        case k
        when 'has' then [v]
        when 'not' then rule_clues(v)
        when 'all', 'any' then Array(v).flat_map { |r| rule_clues(r) }
        else []
        end
      end
    end

    # ---- DL27: command boards show no grade, and a cell's text ships only with the cell ---------------------

    def self.dl27(d)
      issues = []
      cells = d.cells.keys
      ValidateSocial.rooms(d.json).each_value do |room|
        Array(room['objects']).each do |obj|
          next unless obj.is_a?(Hash) && obj['type'] == 'command_board'

          cb = obj['commandBoard'].is_a?(Hash) ? obj['commandBoard'] : {}
          name = obj['id'] || obj['name']
          Array(cb['timeline']).each do |e|
            next unless e.is_a?(Hash)

            reads = strings(e['watch']) + BreakEscape::ActionCondition.globals_in(e['condition'])
            issues.concat(grade_reads(name, reads))
            if e.key?('text')
              reads.grep(/\Ase_intel_(.+)\z/) { Regexp.last_match(1) }.select { |f| cells.include?(f) }.uniq.each do |f|
                issues << err("DL27: command board '#{name}' timeline entry '#{e['id']}' reads 'se_intel_#{f}' in the text form: " \
                              "its text ships before the cell is earned; use { \"id\", \"fact\": \"#{f}\" } with the text in the cell's timeline")
              end
            end
            if e.key?('fact') && !d.intel_facts.key?(e['fact'])
              issues << err("DL27: command board '#{name}' timeline entry names fact '#{e['fact']}', which is not a social.intelFacts id")
            end
          end
          Array(cb['statusRows'] || obj['statusRows']).each do |row|
            Array(row.is_a?(Hash) ? row['states'] : nil).each do |st|
              reads = BreakEscape::ActionCondition.globals_in(st.is_a?(Hash) ? st['condition'] : nil)
              issues.concat(grade_reads(name, reads))
              reads.grep(/\Ase_intel_(.+)\z/) { Regexp.last_match(1) }.select { |f| cells.include?(f) }.uniq.each do |f|
                issues << err("DL27: command board '#{name}' status row reads 'se_intel_#{f}': its label ships in the room data before the cell is earned")
              end
            end
          end
        end
      end
      issues.uniq
    end

    def self.grade_reads(name, reads)
      reads.grep(/\Adeduction_(?:outcome|decidable)_/).uniq.map do |g|
        err("DL27: command board '#{name}' reads '#{g}': a case display must not show the grade")
      end
    end

    # ---- DL33: a server-written global is not written by a client route ------------------------------------

    def self.dl33(d)
      server = %w[deduction_closed deduction_wrong_calls deduction_missed deduction_right deduction_solved]
      d.suspects.each { |s| server.push("deduction_verdict_#{s}", "deduction_outcome_#{s}") }
      d.hash_at('favours').each_key { |s| server << "deduction_favour_#{s}" }
      each_hash(d.ded) { |h| server << h['key'] if h['type'] == 'set_global' && h['key'].is_a?(String) }
      server = (server.uniq - ['mission_failed']).to_set
      writers = client_writers(d).select { |g, _| server.include?(g) }
      writers.flat_map do |g, wheres|
        wheres.uniq.map { |w| err("DL33: global '#{g}' is written by the server; #{w} sets it too, and the server ignores that write") }
      end
    end

    # global => [where...] for every client route that writes a global
    def self.client_writers(d)
      out = Hash.new { |h, k| h[k] = [] }
      rest = d.json.merge('social' => d.social.reject { |k, _| k == 'deduction' })
      each_hash(rest) do |h|
        out[h['key']] << "a set_global action" if h['type'] == 'set_global' && h['key'].is_a?(String)
        out[h['globalVarOnKO']] << "NPC '#{h['id']}' globalVarOnKO" if h['globalVarOnKO'].is_a?(String)
        h['setGlobal'].each_key { |g| out[g] << "an eventMappings setGlobal" } if h['setGlobal'].is_a?(Hash) && h.key?('eventPattern')
        next unless h['stateWrites'].is_a?(Hash)

        h['stateWrites'].each_value { |v| strings(v).each { |g| out[g] << "a minigame's stateWrites" } }
      end
      d.npcs.filter_map { |n| ValidateSocial.ink_source_path(d.ctx.repo_root, n['storyPath']) }.uniq.each do |src|
        next unless File.exist?(src)

        ValidateSocial.ink_files(src).each do |f|
          rel = f.sub("#{d.ctx.repo_root}/", '')
          ValidateSocial.ink_lines(f).each do |line, _|
            line.scan(/#\s*set_global\s*:\s*(\w+)/) { |(g)| out[g] << "ink '#{rel}'" }
            out[Regexp.last_match(1)] << "ink '#{rel}'" if line =~ /^\s*~\s*(\w+)\s*(?:=(?!=)|\+=|-=)/
          end
        end
      end
      out
    end

    # ---- the gate_splits? mirrors (§5.14 "Mirrors") --------------------------------------------------------

    SERVER_FIXED = %w[deduction_closed deduction_wrong_calls deduction_missed deduction_right deduction_solved].freeze
    OUTCOME_KEYS = %w[onRightGuilty onWrongGuilty onMissedGuilty onRightClear].freeze

    # [globals, tasks] the server owns for a case, as DeductionCase.deduction_global_names_in and
    # deduction_task_ids_in build them; [[], []] unless social.deduction is a Hash. check_gated_door_credit
    # (validate_scenario.rb) and DG_SERVER_OWNED_GLOBALS (generate_dungeon_graph.rb) add them.
    def self.server_owned_names(json)
      config = json.is_a?(Hash) && json['social'].is_a?(Hash) ? json['social']['deduction'] : nil
      return [[], []] unless config.is_a?(Hash)

      actions = action_lists(config).flatten.grep(Hash)
      globals = SERVER_FIXED.dup
      Array(config['suspects']).grep(String).each do |s|
        globals.push("deduction_verdict_#{s}", "deduction_outcome_#{s}", "deduction_favour_#{s}")
      end
      actions.each { |a| globals << a['key'] if a['type'] == 'set_global' && text?(a['key']) }
      tasks = actions.filter_map { |a| a['taskId'] if a['type'] == 'complete_task' && text?(a['taskId']) }
      solved = config['stakes'].is_a?(Hash) ? config['stakes']['solvedTask'] : nil
      tasks << solved if text?(solved)
      [globals.uniq.sort, tasks.uniq.sort]
    end

    # Every deduction action list (DeductionCase.deduction_action_lists_in): the outcome lists, per-suspect
    # lists, escalation steps, onClose, onEarn and the favours' reward and onBackfire.
    def self.action_lists(config)
      stakes = config['stakes'].is_a?(Hash) ? config['stakes'] : {}
      lists = OUTCOME_KEYS.map { |k| stakes[k] }
      (stakes['suspects'].is_a?(Hash) ? stakes['suspects'] : {}).each_value do |own|
        lists.concat(OUTCOME_KEYS.map { |k| own[k] }) if own.is_a?(Hash)
      end
      Array(stakes['escalation']).each { |step| lists << step['actions'] if step.is_a?(Hash) }
      lists << stakes['onClose']
      (config['onEarn'].is_a?(Hash) ? config['onEarn'] : {}).each_value { |l| lists << l }
      (config['favours'].is_a?(Hash) ? config['favours'] : {}).each_value do |f|
        lists.push(f['reward'], f['onBackfire']) if f.is_a?(Hash)
      end
      lists.grep(Array)
    end

    # ---- helpers -------------------------------------------------------------------------------------------

    def self.strings(value)
      (value.is_a?(Array) ? value : [value]).grep(String)
    end

    def self.text?(value)
      value.is_a?(String) && !value.strip.empty?
    end

    def self.norm(text)
      text.to_s.downcase.gsub(/\s+/, ' ').strip
    end
  end
end
