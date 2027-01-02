# frozen_string_literal: true

require_relative '../../lib/break_escape/deduction_eval' unless defined?(BreakEscape::DeductionEval)
require_relative '../../lib/break_escape/deduction_routes' unless defined?(BreakEscape::DeductionRoutes)
require_relative '../../lib/break_escape/deduction_dealer' unless defined?(BreakEscape::DeductionDealer)
require_relative '../../lib/break_escape/action_condition' unless defined?(BreakEscape::ActionCondition)
require_relative '../../lib/break_escape/network_model' unless defined?(BreakEscape::NetworkModel)
require_relative '../../lib/break_escape/credential_model' unless defined?(BreakEscape::CredentialModel)
require_relative '../../lib/break_escape/declared_grants' unless defined?(BreakEscape::DeclaredGrants)
require_relative '../../lib/break_escape/topic_clues' unless defined?(BreakEscape::TopicClues) # ink_var_names
require_relative '../validate_player_roles' unless defined?(PlayerRoleReach)
require_relative 'topic_clues'

# The deduction board lints (deduction plan §8, §5.10). Called as its own hook beside Exercises.check, before
# ValidateSocial.check's `social` early return, so DL20 fires on a scenario with a deduction board and no `social`
# block. Returns [] at once unless the scenario has `social.deduction` or a deduction board by some route.
#
# Messages read "❌ ERROR: SOCIAL: deduction: DL<n>: ..." and "⚠️ SOCIAL: deduction: DL<n>: ..." (Mail.err, Mail.warn_).
#
# P10-C2a's rules: DL20, DL24 (the launch routes), DL1 to DL4 (shape, slots, cells, profiles), DL10 (the brief), DL11
# (KO), DL13 (declared globals), DL14 (references, action keys), DL15 (banned terms), DL17 (final call), DL21 (cell
# layout), DL22 (a lost case reaches its ending), DL23 (profile words), DL27 (command boards), DL30 (the server can earn
# or check every cell), DL31 (truth only), DL32 (nothing shipped names the answer) and DL33 (server-written globals).
# DL63: a server-written global an ink reads is listed in globalVariables, or it never reaches the ink.
# DL5 to DL9, DL12 and DL18 are P10-C2b's; DL21 (like C2b's DL5, DL6 and DL8) is skipped once DL1 to DL4 report an
# error. DL32(e) and (f) leave out C2b's *opening facts*.
module ValidateSocial
  module Deduction
    EVAL = BreakEscape::DeductionEval
    ROUTES = BreakEscape::DeductionRoutes
    # Function words and common verbs that never tie a suspect to a clue (DL32(f))
    TIE_STOPWORDS = %w[
      the and for but not nor yet you your yours she her hers him his they them their theirs its our ours
      this that these those there then than what when where which while who whom whose with from into onto
      over under about after before again also only just very more most some any each every own same such
      have has had having was were been being are is did does doing done get got gets make made makes
      went goes going gone come came comes left take took takes taken said says tell told give gave given
      work works worked keep kept know knew known like seen saw look looked back down once still
    ].freeze
    # Name prefixes only: stripped from a suspect's name words (DL32), never from clue words ("her sister's car")
    HONORIFICS = %w[dr mr mrs ms miss mx sir lady lord dame prof professor rev reverend father sister brother doctor
                  inspector insp detective det sergeant sgt captain capt constable agent].freeze
    REQUIRED = %w[title verdictNoun suspects slots clues profiles solution brief verdicts stakes].freeze
    PER_SUSPECT = %w[exactlyOne oneOrMore].freeze
    EMPTY_HINT_MAX = 90
    NUDGES = [true, false, 'summary', 'afterTip', 'afterFull'].freeze
    BOARD_VIEWS = %w[icons text].freeze
    # Icon board (plan 2.1): an icon id is a file name in assets/icons/deduction/; /none (clues only) adds the slash
    ICON_ID = %r{\A[a-z0-9-]+(/none)?\z}.freeze
    ICON_DIR = 'public/break_escape/assets/icons/deduction'
    SHORT_MAX = 16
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
      return task_keys_without_case(ctx) if ded.nil? && boards.empty?

      issues = dl20(ded, boards)
      issues.concat(dl24(boards))
      issues.concat(dl_carried_mode(boards))
      issues.concat(dl_x10(ctx)) if ded
      return issues.concat(task_keys_without_case(ctx)) unless ded

      return issues << err('DL1: social.deduction must be an object') unless ded.is_a?(Hash)

      d = Data.new(ctx, ded)
      shape = []
      shape.concat(dl1(d))
      shape.concat(dl2(d))
      shape.concat(dl3(d))
      shape.concat(dl4(d))
      issues.concat(shape)
      shape_ok = shape.none? { |i| ValidateSocial.error?(i) }
      issues.concat(dl5(d)) if shape_ok
      issues.concat(dl6(d)) if shape_ok
      issues.concat(dl7(d))
      # DL8 reads the evaluator, which needs clue counts; a dealt case authors none, and R4 (DL50) is its dealt version
      # A topic-clue case is dealt too (TC10 deals it): no authored clue counts for the evaluator
      issues.concat(dl8(d)) if shape_ok && !BreakEscape::DeductionDealer.role_sets?(d.json) && !ValidateSocial::TopicClues.on?(d.json)
      issues.concat(dl46(d)) if shape_ok
      issues.concat(ValidateSocial::Influence.check(d))
      issues.concat(dl9(d))
      issues.concat(dl10(d))
      issues.concat(dl11(d))
      issues.concat(dl12(d))
      issues.concat(dl13(d))
      issues.concat(dl63(d))
      issues.concat(dl14(d))
      issues.concat(dl14_favour_rooms(d))
      issues.concat(dl15(d))
      issues.concat(dl17(d))
      issues.concat(dl18(d))
      issues.concat(dl21(d)) if shape_ok
      issues.concat(dl45(d)) if shape_ok
      issues.concat(dl22(d))
      issues.concat(dl23(d))
      issues.concat(dl27(d))
      issues.concat(dl28(d))
      issues.concat(dl29(d))
      issues.concat(dl30(d))
      issues.concat(dl31(d))
      issues.concat(dl32(d))
      issues.concat(dl33(d))
      issues.concat(dl34(d))
      issues.concat(dl35(d))
      issues.concat(dl36(d))
      issues.concat(dl37(d))
      issues.concat(dl38(d))
      issues.concat(dl39(d))
      issues.concat(dl40(d))
      issues.concat(dl41(d))
      issues.concat(dl42(d))
      issues.concat(dl43(d))
      issues.concat(dl44(d))
      issues.concat(dl47(d))
      issues.concat(dl49(d))
      issues.concat(dl50(d))
      issues.concat(tc_quest_taken(d))
      issues.concat(dl51(d))
      issues.concat(dl52(d))
      issues.concat(dl53(d))
      issues.concat(dl54(d))
      issues.concat(dl55(d))
      issues.concat(dl56(d))
      issues.concat(dl57(d))
      issues.concat(dl58(d))
      issues.concat(dl62(d))
      issues.concat(dl59(d))
      issues.concat(dl60(d))
      issues.concat(dl61(d))
      issues.concat(ValidateSocial::TopicClues.check(d)) # TC1 to TC19; silent without topicClues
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

      # The Hash at the key path, or {} as soon as a step is not a Hash (a malformed block never raises).
      def hash_at(*keys)
        keys.reduce(ded) { |v, k| v.is_a?(Hash) ? v[k] : nil }.then { |v| v.is_a?(Hash) ? v : {} }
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

      # `social.deduction.favourGrants`: "cells" (absent: a favour earns its suspect's cells) or "reward" (only its
      # own reward and backfire, so a favour is no route to a cell)
      def favour_cells?
        ded['favourGrants'] != 'reward'
      end

      # The evidence-case errands: favours entries without "kind" (a "kind" entry is an influence favour)
      def errand_favours
        hash_at('favours').reject { |_, f| f.is_a?(Hash) && f.key?('kind') }
      end

      # *Routes of a fact*: its authored routes, plus a favour route when its suspect has a favours entry and
      # favours grant cells
      def routes_of(fact)
        cell = cells[fact] || {}
        list = Array(cell['routes']).select { |r| r.is_a?(Hash) }
        list += [{ 'via' => 'favour', 'id' => cell['suspect'] }] if favour_cells? && errand_favours.key?(cell['suspect'])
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

      def memo
        @memo ||= {}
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

    # Every Hash with the id of the nearest enclosing hash that has a string id (an object, NPC or trigger)
    def self.each_hash_owned(node, owner = nil, &block)
      case node
      when Hash
        yield node, owner
        own = node['id'].is_a?(String) ? node['id'] : owner
        node.each_value { |v| each_hash_owned(v, own, &block) }
      when Array then node.each { |v| each_hash_owned(v, owner, &block) }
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
            # A takeable placed board ends up in the tray, where a carried casebook never submits: it gets the
            # carried checks as well (DL24). `placed` keeps DL20 and the top-level `mode` warning (DL20b) to one report.
            out << { kind: :item, placed: true, where: o['id'] || o['name'], data: md.merge(o.slice('mode', 'allowSubmit')) } if o['takeable'] == true
          end
        end
      end
      # A held board (start items, an NPC's itemsHeld, a declared give_item grant) is a carried casebook. A board
      # inside a placed container's `contents` stays :object above (it is a placed object until taken).
      carried_items(ctx).each do |label, item|
        md = item['minigameData'].is_a?(Hash) ? item['minigameData'] : {}
        next unless item['type'] == 'case-file' && [item['mode'], md['mode']].include?('deduction')

        out << { kind: :item, where: label, top_mode: item['mode'], md_mode: md['mode'], data: md.merge(item.slice('mode', 'allowSubmit')) }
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

    # [[label, item]] for every item the player can carry: startItemsInInventory, each NPC's itemsHeld and the
    # scenario's declared give_item grants. One entry per item id (an item an NPC holds and also grants is one item).
    def self.carried_items(ctx)
      out = []
      Array(ctx.json['startItemsInInventory']).each { |i| out << [i['id'] || i['name'], i] if i.is_a?(Hash) }
      ValidateSocial.npc_records(ctx.json).each do |npc|
        Array(npc['itemsHeld']).each { |i| out << [i['id'] || i['name'], i] if i.is_a?(Hash) }
      end
      BreakEscape::DeclaredGrants.for(ctx.json).each do |g|
        i = g['item']
        out << [i['id'] || i['name'], i] if i.is_a?(Hash)
      end
      out.uniq(&:first)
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
        boards.reject { |b| b[:placed] }.each do |b|
          issues << case b[:kind]
          when :object then err("DL20: case-file '#{b[:where]}' is a deduction board but the scenario has no social.deduction")
          when :item then err("DL20: case-file item '#{b[:where]}' is a deduction board but the scenario has no social.deduction")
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

    # X10: a case-board object with `mode` at its top level opens in recon mode; the engine reads only
    # minigameData.mode (minigame-starters.js startIntelBoardMinigame). Runs only with social.deduction.
    def self.dl_x10(ctx)
      issues = []
      ValidateSocial.rooms(ctx.json).each do |rid, room|
        Array(room['objects']).each do |obj|
          walk_objects(obj) do |o|
            next unless %w[case-file intel-board].include?(o['type']) && o.key?('mode')

            md = o['minigameData']
            next if md.is_a?(Hash) && md['mode'] == o['mode']

            issues << err("DL20b: #{o['type']} '#{o['id'] || o['name']}' in room '#{rid}' has `mode` at the object's top level: " \
                          "the engine reads only minigameData.mode, so it opens in recon mode; move it into minigameData")
          end
        end
      end
      issues
    end

    # A carried casebook opens from the tray with the item's own minigameData (startIntelBoardMinigame reads
    # sprite.scenarioData.minigameData.mode and nothing at the item's top level), so a top-level `mode` alone opens
    # it in recon mode. Placed objects with this slip are DL20b's errors.
    def self.dl_carried_mode(boards)
      boards.filter_map do |b|
        next unless b[:kind] == :item && !b[:placed] && b[:top_mode] == 'deduction' && b[:md_mode] != 'deduction'

        warn_("DL20b: carried case-file '#{b[:where]}' has `mode` at the item's top level: the engine reads only " \
              "minigameData.mode, so it opens in recon mode; move it into minigameData (\"minigameData\": { \"mode\": \"deduction\" })")
      end
    end

    def self.dl24(boards)
      boards.filter_map do |b|
        next unless b[:data].key?('allowSubmit')

        case b[:kind]
        when :tag
          err("DL24: allowSubmit on #trigger_minigame:case-file in '#{b[:where]}' is ignored: the final call lives only on a placed case-file object")
        when :mapping
          err("DL24: openMinigame on '#{b[:where]}' sets allowSubmit: put the final call on a case-file object")
        when :item
          next unless b[:data]['allowSubmit'] == true

          err("DL24: allowSubmit on a carried case-file '#{b[:where]}' is ignored: the final call lives only on a placed case-file object")
        end
      end
    end

    # ---- DL1 to DL4: shape -----------------------------------------------------------------------------------

    def self.dl1(d)
      ded = d.ded
      issues = []
      REQUIRED.each { |k| issues << err("DL1: deduction has no '#{k}'") unless ded.key?(k) }
      # nudge is optional: absent means "summary" (the engine and schema default, 9391c4d52); afterTip and afterFull
      # are the icon board's ready-chip triggers (icon board plan 1.9)
      if ded.key?('nudge') && !NUDGES.include?(ded['nudge'])
        issues << err("DL1: deduction 'nudge' must be true, false, \"summary\", \"afterTip\" or \"afterFull\"")
      end
      if ded.key?('boardView') && !BOARD_VIEWS.include?(ded['boardView'])
        issues << err("DL1: deduction 'boardView' must be \"icons\" or \"text\"")
      end
      issues << err("DL1: deduction 'countTip' must be true or false") if ded.key?('countTip') && ![true, false].include?(ded['countTip'])
      issues << err("DL1: deduction 'casebook' must be \"book\"") if ded.key?('casebook') && ded['casebook'] != 'book'
      issues << err("DL1: deduction 'cluePopup' must be true or false") if ded.key?('cluePopup') && ![true, false].include?(ded['cluePopup'])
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
      if ded['verdicts'].is_a?(Hash) && !ded['verdicts'].key?('when')
        issues << err('DL1: verdicts has no \'when\': say "anytime" or "final" (the browser and the server must agree)')
      end
      gc = ded['guiltyCount']
      if ded.key?('guiltyCount') && !gc.nil? && !(gc.is_a?(Integer) && gc >= 0 && gc <= d.suspects.size)
        issues << err("DL1: guiltyCount must be a whole number from 0 to #{d.suspects.size} (the number of suspects)")
      end
      issues
    end

    # DL56: the Quests row heading is the person's name, so every key in social.deduction.quests must be in
    # social.people and carry a name there. A missing entry (or a blank name) would otherwise show the raw id.
    def self.dl56(d)
      quests = d.ded['quests']
      return [] unless quests.is_a?(Hash)

      quests.each_key.with_object([]) do |id, out|
        person = d.people[id]
        if person.nil?
          out << err("DL56: quest '#{id}' is not in social.people")
        elsif !text?(person['name'])
          out << err("DL56: quest '#{id}' has no social.people name")
        end
      end
    end

    # DL57: the browser reports a log read only when social.trackLogReads is true (ops-log-minigame.js), so a quest
    # step (or its `or`) of kind log_read could never tick by play without it.
    def self.dl57(d)
      quests = d.ded['quests']
      return [] unless quests.is_a?(Hash)
      return [] if d.json.dig('social', 'trackLogReads') == true

      quests.each_with_object([]) do |(id, quest), out|
        steps = quest.is_a?(Hash) ? Array(quest['steps']) : []
        kinds = steps.grep(Hash).flat_map { |s| [s, s['or']] }.grep(Hash).map { |ev| ev['kind'] }
        next unless kinds.include?('log_read')

        out << err("DL57: quest '#{id}' has a log_read step, but social.trackLogReads is not true; the browser never reports the read, so the step can never be done")
      end
    end

    # DL62: the server reads two steps per quest and counts an empty step slot as not done, so a quest with fewer than
    # two is always refused at the hand-in. A relic quest with no steps is the exception: the server asks for none.
    def self.dl62(d)
      quests = d.ded['quests']
      return [] unless quests.is_a?(Hash)

      influence = ValidateSocial::Influence.on?(d.json)
      quests.each_with_object([]) do |(id, quest), out|
        next if id.to_s.start_with?('_') || !quest.is_a?(Hash)

        steps = Array(quest['steps']).grep(Hash).flat_map { |st| [st] + Array(st['or']).grep(Hash) }
        if !influence && steps.any? { |st| st['kind'] == 'global' }
          out << err("DL62: quest '#{id}' has a \"global\" step, which needs topicClues.influence")
        end
        n = Array(quest['steps']).size
        next if influence # INF4 holds the one-or-two rule
        next if n >= 2 || (n.zero? && quest['relic'] == true)

        out << err("DL62: quest '#{id}' has #{n.zero? ? 'no steps' : 'one step'}; the server needs two, so it could never " \
                   'be handed in (give it two, or repeat the first)')
      end
    end

    # DL58: the game keeps an authored value of the revolver's rounds global (initialize_player_state seeds only a
    # missing one), so a declared value other than shot.rounds starts the player with the wrong count.
    def self.dl58(d)
      shot = d.ded['shot']
      name = shot.is_a?(Hash) ? shot['roundsGlobal'] : nil
      return [] unless name.is_a?(String) && d.declared?(name)

      rounds = shot['rounds'].is_a?(Integer) && shot['rounds'].between?(1, 20) ? shot['rounds'] : 6
      value = d.ctx.own_globals[name]
      return [] if value.is_a?(Integer) && value == rounds

      [err("DL58: globalVariables.#{name} must be #{rounds}, the same as social.deduction.shot.rounds (or left undeclared)")]
    end

    # ---- DL59, DL60: a dealt case's clues without the suspect, and for every role -----------------------------

    # The routes of a cell that are not talking to its own suspect: authored and favour routes (an npc or favour route
    # naming the suspect is talking), and the items whose revealsFacts names it (one the suspect hands over in talk is
    # talking too; a knock-out drop is not). Each is { 'via', 'id' } or { 'item' }.
    def self.no_talk_routes(d, fact)
      suspect = d.cells[fact]['suspect']
      routes = d.routes_of(fact).reject { |r| suspect && %w[npc favour].include?(r['via']) && r['id'] == suspect }
      items = ROUTES.revealing_items(d.json, fact, story_texts: story_texts(d)).reject do |e|
        suspect && e['holder'] == suspect && e['room'] != ROUTES::NONE
      end
      routes + items.map { |e| { 'item' => e['item'] } }
    end

    # One knocked out or unwilling suspect must never take a clue out of the game. Ids only in the message.
    def self.dl59(d)
      return [] unless BreakEscape::DeductionDealer.role_sets?(d.json)

      d.cells.keys.filter_map do |f|
        next if d.routes_of(f).empty? && server_earned(d).include?(f)
        next unless no_talk_routes(d, f).empty?

        err("DL59: clue cell '#{f}' has no route other than talking to its own suspect")
      end
    end

    # Only one role's kit is in a game: every role must reach one of those routes (PlayerRoleReach's walk, once per
    # role). A cell the walk cannot reach even with every kit is left alone, as the walk does not model its route.
    def self.dl60(d)
      roles = d.json['playerRoles']
      return [] unless BreakEscape::DeductionDealer.role_sets?(d.json) && roles.is_a?(Array) && roles.grep(Hash).any?

      roles = roles.grep(Hash)
      theirs = roles.flat_map { |r| Array(r['items']).grep(Hash) }
      # The validator has already folded every role's items into the start items
      shared = Array(d.json['startItemsInInventory']).reject { |i| theirs.any? { |t| t.equal?(i) } }
      scripted, unknown = PlayerRoleReach.scripted_ids(d.json, d.ctx.repo_root)
      walk = ->(kit) { PlayerRoleReach.walk(d.json, shared + kit, scripted) }
      all = walk.call(theirs)
      mine = roles.to_h { |r| [r['id'], walk.call(Array(r['items']))] }
      d.cells.keys.flat_map do |f|
        routes = no_talk_routes(d, f)
        next [] if routes.none? { |r| route_walked?(all, r) }

        mine.filter_map do |role, state|
          next if routes.any? { |r| route_walked?(state, r) }

          msg = "DL60: role '#{role}' cannot get clue cell '#{f}' except by talking to its suspect: every other route " \
                'needs something only another role starts with'
          unknown.empty? ? err(msg) : warn_("#{msg} (check by hand: #{unknown.join(' or ')})")
        end
      end
    end

    # Whether a walk reaches the route's source; a trigger, timer or other route with no place counts as reached
    def self.route_walked?(state, route)
      return state[:items].key?(route['item'].object_id) if route.key?('item')

      case route['via']
      when 'object' then state[:objects].include?(route['id'])
      when 'npc', 'favour' then state[:npcs].include?(route['id'])
      else true
      end
    end

    # ---- DL61: shot.calmTargets names authored fighters ---------------------------------------------------------

    # The server's rule for a shot target who is not a case member (Game#authored_fighter?)
    def self.dl61(d)
      shot = d.ded['shot']
      ids = shot.is_a?(Hash) ? shot['calmTargets'] : nil
      return [] unless ids.is_a?(Array)

      fighters = d.npcs.select do |n|
        hostile = n['behavior'].is_a?(Hash) ? n['behavior']['hostile'] : nil
        hostile.is_a?(Hash) && hostile['bystander'] != true && n['nonCombatant'] != true &&
          n['npcType'] != 'phone' && n['accountOnly'] != true
      end.map { |n| n['id'] }
      ids.reject { |id| fighters.include?(id) }.map do |id|
        err("DL61: social.deduction.shot.calmTargets names '#{id}', which is not an authored fighter")
      end
    end

    def self.dl2(d)
      issues = []
      raw = d.ded['slots']
      issues << err('DL2: slots must list 1 to 4 slots') if d.ded.key?('slots') && (!raw.is_a?(Array) || raw.empty? || raw.size > 4)
      d.slot_ids.group_by(&:itself).each { |s, l| issues << err("DL2: slot id '#{s}' is used #{l.size} times") if l.size > 1 }
      d.slots.each do |s|
        issues << err('DL2: a slot has no id') unless text?(s['id'])
        if s.key?('emptyHint') && !(s['emptyHint'].is_a?(String) && s['emptyHint'].length <= EMPTY_HINT_MAX)
          issues << err("DL2: slot '#{s['id']}' emptyHint must be a string of #{EMPTY_HINT_MAX} characters or fewer")
        end
        next if PER_SUSPECT.include?(s['perSuspect'])

        issues << err("DL2: slot '#{s['id']}' perSuspect must be #{PER_SUSPECT.join(' or ')}")
      end
      d.clues.each do |id, c|
        issues << err("DL2: clue id '#{id}' must match ^[a-z][a-z0-9_]*$") unless id.match?(CLUE_ID)
        issues << err("DL2: clue '#{id}' names slot '#{c['slot']}', which is not declared") unless d.slot_ids.include?(c['slot'])
        # A dealt case (roleSets) authors no count: a clue's count would show how many cultists were dealt (DL50, plan 4.6).
        # A topic-clue case gives counts to key clues only; TC6 checks them.
        next if BreakEscape::DeductionDealer.role_sets?(d.json) || ValidateSocial::TopicClues.on?(d.json)

        issues << err("DL2: clue '#{id}' count must be a whole number of at least 1") unless c['count'].is_a?(Integer) && c['count'] >= 1
      end
      issues
    end

    def self.dl3(d)
      return dl3_topic(d) if ValidateSocial::TopicClues.on?(d.json)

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

    # DL3 in a topic-clue case: the dealer writes each cell's clue, so a cell names its suspect and its topic (TC4 checks
    # the topic against the id) and never a clue. Counts and slots per suspect are the tiles (TC3, TC6).
    def self.dl3_topic(d)
      d.cells.flat_map do |fact, c|
        s = c['suspect']
        out = []
        out << err("DL3: fact '#{fact}' names suspect '#{s}', which is not a suspect") unless d.suspects.include?(s)
        out << err("DL3: fact '#{fact}' needs deduction.topic in a topic-clue case") unless c.key?('topic')
        out << err("DL3: fact '#{fact}' must not author deduction.clue in a topic-clue case; the dealer writes it") if c.key?('clue')
        subject = d.intel_facts[fact]['subject']
        out << err("DL3: fact '#{fact}' has subject '#{subject}' but suspect '#{s}': they must match") unless subject == s
        out
      end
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
        # satisfiability reads clue counts; a dealt case has none (TC10 deals a topic-clue case instead)
        next if BreakEscape::DeductionDealer.role_sets?(d.json) || ValidateSocial::TopicClues.on?(d.json)

        sat = EVAL.profile_satisfiable(p, d.ded, d.intel_facts)
        issues << warn_("DL4: profile '#{p['id']}' can be true for nobody: #{sat['reason']}") unless sat['ok']
      end
      issues
    end

    # ---- DL11: KO ------------------------------------------------------------------------------------------

    # verdicts.knockouts (m08 case-board slice 1): "verdict" (the default) or "fight". The runtime and the server
    # read anything but "fight" as "verdict" (deduction-runtime.js `knockouts`, deduction_case.rb `deduction_knockouts`).
    KNOCKOUTS = %w[verdict fight].freeze
    CLOSE_BEATS = %w[player story].freeze

    def self.knockouts_fight?(d)
      d.hash_at('verdicts')['knockouts'] == 'fight'
    end

    def self.dl11(d)
      issues = []
      attacks_off = d.json['disableAttacks'] == true
      ko_mode = d.hash_at('verdicts')['knockouts']
      quests = d.ded['quests'].is_a?(Hash) && d.ded['quests'].any?
      if d.hash_at('verdicts').key?('knockouts') && !KNOCKOUTS.include?(ko_mode)
        issues << err("DL11: verdicts.knockouts is #{ko_mode.inspect}: use \"verdict\" (the default) or \"fight\"")
      end
      issues << warn_('DL11: note: verdicts.knockouts has no effect on a quests case (a knockout there only ends a fight)') if quests && KNOCKOUTS.include?(ko_mode)
      search_body = d.hash_at('accusation')['searchBody']
      if search_body == true && !quests
        issues << err('DL11: accusation.searchBody needs a quests case: only an accusation fight leaves a body to search')
      elsif search_body == true && attacks_off
        issues << err('DL11: accusation.searchBody is on but disableAttacks is true: nobody can be knocked out to search')
      end
      if d.allowed.include?('ko') && attacks_off
        issues << err("DL11: verdict kind 'ko' is allowed but disableAttacks is true: nobody can be knocked out")
      elsif d.allowed.include?('ko') && knockouts_fight?(d)
        issues << err("DL11: verdicts.knockouts is \"fight\", so a knockout is never a verdict: remove 'ko' from verdicts.allowed")
      elsif !attacks_off && !knockouts_fight?(d) && !d.allowed.include?('ko') && !quests
        # (a quests case ends a fight with settle, never a ko verdict: the server answers a ko verdict not_available)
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
      d.errand_favours.each_key { |s| want["deduction_favour_#{s}"] = false }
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

    # One NPC's ink text: its story file and what it INCLUDEs.
    def self.npc_ink_texts(d, npc)
      src = ValidateSocial.ink_source_path(d.ctx.repo_root, npc['storyPath'])
      src && File.exist?(src) ? ValidateSocial.ink_files(src).map { |f| File.read(f, encoding: 'UTF-8') } : []
    end

    def self.ink_texts(d)
      d.npcs.filter_map { |n| ValidateSocial.ink_source_path(d.ctx.repo_root, n['storyPath']) }.uniq.flat_map do |src|
        File.exist?(src) ? ValidateSocial.ink_files(src).map { |f| File.read(f, encoding: 'UTF-8') } : []
      end
    end

    # ---- DL63: a server-written global the ink reads is listed in globalVariables -----------------------------

    # The page copies a global into a story only when the name starts global_ or the scenario's globalVariables lists
    # it (npc-conversation-state.js isGlobalVariable; imports are merged into globalVariables). A server-written name
    # left out stays at the ink's own default, with no message. An error in a topic-clue case, a warning otherwise.
    def self.dl63(d)
      return [] unless d.ctx.repo_root

      listed = d.json['globalVariables'].is_a?(Hash) ? d.json['globalVariables'] : {}
      names = server_owned_names(d.json)[0].reject { |n| n.start_with?('global_') || listed.key?(n) }
      return [] if names.empty?

      topic = ValidateSocial::TopicClues.on?(d.json)
      found = {}
      d.npcs.filter_map { |n| ValidateSocial.ink_source_path(d.ctx.repo_root, n['storyPath']) }.uniq.each do |src|
        ValidateSocial.ink_files(src).each do |f|
          text = File.read(f, encoding: 'UTF-8').gsub(%r{/\*.*?\*/}m, '').gsub(%r{//.*$}, '')
          names.each do |n|
            next if found.key?(n)

            var = text[/^\s*VAR\s+#{Regexp.escape(n)}\s*=\s*(.+?)\s*$/, 1]
            next unless var || text.match?(/(?<![A-Za-z0-9_])#{Regexp.escape(n)}(?![A-Za-z0-9_])/)

            found[n] = [f, var]
          end
        end
      end
      # Only the file's name, the global's name and a typed empty start value: some inks are closed to readers, so no
      # line or value of the ink is ever printed.
      found.sort.map do |n, (f, var)|
        msg = "DL63: ink #{File.basename(f)} reads '#{n}', which the server writes, but globalVariables does not list " \
              "it, so the page never passes it into the ink: #{dl63_harm(n)}. Add \"#{n}\": #{dl63_start(var)} to globalVariables"
        topic ? err(msg) : warn_(msg)
      end
    end

    # The empty value of the ink default's type: "" for a string, 0 for a number, false otherwise.
    def self.dl63_start(var)
      case var.to_s
      when /\A"/ then '""'
      when /\A-?\d/ then '0'
      else 'false'
      end
    end

    def self.dl63_harm(name)
      case name
      when /\Apq_.+_wants\z/ then 'the errand ask always answers "Nothing comes to mind" and the errand can never be handed in'
      when /\Atc_mark_/ then 'choices that wait on the story mark never unlock'
      else 'the ink keeps its own default, so whatever waits on it never changes'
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

        # Under the icon board every suspect's tile count shows from the start, so the layout gives the answer away
        msg = "DL21: every guilty suspect has #{word} '#{slot['id']}' cells than every innocent; the board shows it before any clue"
        icons?(d) ? err(msg) : warn_(msg)
      end
    end

    def self.icons?(d)
      d.ded['boardView'] == 'icons'
    end

    # ---- DL45: the icon board (icon board plan 2.3) --------------------------------------------------------
    # (a) icon ids and `short` are well formed and name a file, wherever authored; under boardView "icons": (b) one icon
    # on two clues, or two slots, is an error (a /none variant is its own icon); (c) every rule is drawable (2.2);
    # (d) a markedAtLeast profile with showMarked false has an unreadable key; (e) a clue or slot with no icon cannot be
    # drawn. DL21 is raised to an error under icons (above). Warning: `not has X` where X's slot is exactlyOne with
    # exactly one other clue reads better written positively (Q4).

    def self.dl45(d)
      issues = dl45_fields(d)
      issues.concat(dl45_key_view(d))
      return issues unless icons?(d)

      issues.concat(dl45_duplicates(d))
      issues.concat(dl45_missing(d))
      issues.concat(dl45_rules(d))
      issues.concat(dl45_marked(d))
      issues.concat(dl45_positive(d))
      issues.concat(dl45_chip(d))
      issues
    end

    def self.dl45_fields(d)
      issues = []
      dir = d.ctx.repo_root && File.join(d.ctx.repo_root.to_s, ICON_DIR)
      have_dir = dir && File.directory?(dir) # until the art lands there is nothing to check a name against
      each_icon_owner(d) do |kind, id, owner|
        where = "#{kind} '#{id}'"
        if owner.key?('icon')
          icon = owner['icon']
          if !icon.is_a?(String) || !icon.match?(ICON_ID)
            issues << err("DL45: #{where} icon #{icon.inspect} must be a file name like 'keypad' (lowercase letters, digits and -; clues may add /none)")
          elsif icon.end_with?('/none') && kind != 'clue'
            issues << err("DL45: #{where} icon '#{icon}': /none is for authored negative clues only")
          elsif have_dir && !File.file?(File.join(dir, "#{icon.sub(%r{/none\z}, '')}.png"))
            issues << err("DL45: #{where} icon '#{icon}' is not a file in #{ICON_DIR}/")
          end
        end
        next unless owner.key?('short')

        short = owner['short']
        if !short.is_a?(String) || short.strip.empty?
          issues << err("DL45: #{where} short must be a non-empty plain-text string")
        elsif short.length > SHORT_MAX
          issues << err("DL45: #{where} short '#{short}' is #{short.length} characters; the most is #{SHORT_MAX}")
        elsif short.match?(/[<>&]/) || short.match?(/[[:cntrl:]]/)
          issues << err("DL45: #{where} short '#{short}' must be plain text: no markup, ampersands or control characters")
        end
      end
      issues
    end

    # clue, slot and profile hashes in order, as [kind, id, hash]
    def self.each_icon_owner(d)
      d.clues.each { |id, c| yield 'clue', id, c }
      d.slots.each { |s| yield 'slot', s['id'], s }
      d.profiles.each { |p| yield 'profile', p['id'], p }
    end

    def self.dl45_duplicates(d)
      issues = []
      { 'clue' => d.clues.map { |id, c| [id, c['icon']] }, 'slot' => d.slots.map { |s| [s['id'], s['icon']] } }.each do |kind, pairs|
        pairs.select { |_, icon| icon.is_a?(String) }.group_by(&:last).each do |icon, list|
          next if list.size < 2

          issues << err("DL45: #{kind}s #{list.map { |id, _| "'#{id}'" }.join(' and ')} share the icon '#{icon}'; each needs its own so the board can be read at a glance")
        end
      end
      issues
    end

    def self.dl45_missing(d)
      issues = []
      # a clue with no icon cannot be drawn, so the board falls back to the text view for the whole case (an error, not a
      # silent downgrade); a slot with no icon only loses its header picture
      d.clues.each { |id, c| issues << err("DL45: clue '#{id}' has no icon; the icon board cannot draw its tile, so the whole case would fall back to the text view") unless c['icon'].is_a?(String) }
      d.slots.each { |s| issues << warn_("DL45: slot '#{s['id']}' has no icon; the icon board cannot draw its column header") unless s['icon'].is_a?(String) }
      issues
    end

    def self.dl45_rules(d)
      d.profiles.filter_map do |p|
        next unless EVAL.validate_rule(p['rule'], d.clues.keys).empty? # DL4 already said so
        next if drawable_rule?(p['rule'])

        err("DL45: profile '#{p['id']}' rule is outside what the icon board can draw (a term, an all of terms and any-brackets, or an any of terms and alls of terms; not only over a has; no deeper nesting), so the board would fall back to the text view")
      end
    end

    # Term := has | not has | atLeast | not atLeast | markedAtLeast.
    # Rule := Term | {all: [Term | {any: [Term | AllOfTerms]}]} | {any: [Term | AllOfTerms]}   (plan 2.2)
    def self.drawable_rule?(rule)
      return false unless rule.is_a?(Hash) && rule.size == 1

      case rule.keys.first
      when 'all' then list?(rule['all']) { |r| term?(r) || (any_of?(r) { |t| term?(t) || all_of_terms?(t) }) }
      when 'any' then list?(rule['any']) { |r| term?(r) || all_of_terms?(r) }
      else term?(rule)
      end
    end

    def self.list?(v, &ok)
      v.is_a?(Array) && !v.empty? && v.all?(&ok)
    end

    def self.any_of?(r, &ok)
      r.is_a?(Hash) && r.size == 1 && list?(r['any'], &ok)
    end

    def self.all_of_terms?(r)
      r.is_a?(Hash) && r.size == 1 && list?(r['all']) { |t| term?(t) }
    end

    def self.term?(r)
      return false unless r.is_a?(Hash) && r.size == 1

      case r.keys.first
      when 'has' then r['has'].is_a?(String)
      when 'not' then negatable?(r['not'])
      when 'markedAtLeast' then r['markedAtLeast'].is_a?(Integer)
      when 'atLeast' then at_least?(r['atLeast'])
      else false
      end
    end

    def self.negatable?(r)
      return false unless r.is_a?(Hash) && r.size == 1

      r.key?('atLeast') ? at_least?(r['atLeast']) : r['has'].is_a?(String)
    end

    def self.at_least?(v)
      v.is_a?(Hash) && v['n'].is_a?(Integer) && v['n'] >= 1 && list?(v['of']) { |c| c.is_a?(String) }
    end

    def self.rule_terms(rule, &block)
      return unless rule.is_a?(Hash)

      rule.each do |k, v|
        case k
        when 'all', 'any' then Array(v).each { |r| rule_terms(r, &block) }
        when 'not' then rule_terms(v, &block)
        else yield k, v
        end
      end
    end

    def self.dl45_marked(d)
      return [] unless d.ded['showMarked'] == false

      d.profiles.filter_map do |p|
        used = false
        rule_terms(p['rule']) { |k, _| used ||= k == 'markedAtLeast' }
        next unless used

        err("DL45: profile '#{p['id']}' rule uses markedAtLeast but showMarked is false: the key would show a star the player can never see on the board")
      end
    end

    # showMarked "key" stars the legend and the column-head supply icons, which only the icon view draws: the text view
    # would show the star nowhere until the case closes
    def self.dl45_key_view(d)
      return [] unless d.ded['showMarked'] == 'key' && !icons?(d)

      [err("DL45: deduction 'showMarked' is \"key\" but boardView is not \"icons\": only the icon view draws the key's star")]
    end

    # not has X, where X's slot is exactlyOne and holds exactly one other clue: "has the other" says the same thing
    def self.dl45_positive(d)
      issues = []
      d.profiles.each do |p|
        negs = []
        collect_nots(p['rule'], negs)
        negs.uniq.each do |c|
          slot = d.slots.find { |s| s['id'] == (d.clues[c] || {})['slot'] }
          next unless slot && slot['perSuspect'] == 'exactlyOne'

          others = d.clues.select { |id, cl| cl['slot'] == slot['id'] && id != c }.keys
          next unless others.size == 1

          issues << warn_("DL45: profile '#{p['id']}' says not '#{c}', but slot '#{slot['id']}' is exactlyOne with one other clue ('#{others.first}'): " \
                          'write it as has that clue, so the key shows a tile the player can find (and name it in the profile text, DL23)')
        end
      end
      issues
    end

    # nudge "afterTip" shows the ready chip only after the count tip, so countTip false would never show it
    def self.dl45_chip(d)
      return [] unless d.ded['nudge'] == 'afterTip' && d.ded['countTip'] == false

      [warn_("DL45: nudge is \"afterTip\" but countTip is false: the count tip never shows, so the ready chip never appears; use \"afterFull\", \"summary\" or false")]
    end

    def self.collect_nots(rule, out)
      return unless rule.is_a?(Hash)

      rule.each do |k, v|
        case k
        when 'all', 'any' then Array(v).each { |r| collect_nots(r, out) }
        when 'not' then out << v['has'] if v.is_a?(Hash) && v['has'].is_a?(String)
        end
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
      server = server_written_globals(d)
      writers = client_writers(d).select { |g, _| server.include?(g) }
      issues = writers.flat_map do |g, wheres|
        wheres.uniq.map { |w| err("DL33: global '#{g}' is written by the server; #{w} sets it too, and the server ignores that write") }
      end
      issues + dl33_task_keys(d, server | tide_server_globals(d.json))
    end

    # The globals a server list writes (the case's own, and every set_global in its stakes lists and onClose).
    def self.server_written_globals(d)
      server = %w[deduction_closed deduction_wrong_calls deduction_missed deduction_right deduction_solved]
      d.suspects.each { |s| server.push("deduction_verdict_#{s}", "deduction_outcome_#{s}") }
      d.errand_favours.each_key { |s| server << "deduction_favour_#{s}" }
      server.concat(ValidateSocial::Influence.server_globals(d.json))
      each_hash(d.ded) { |h| server << h['key'] if h['type'] == 'set_global' && h['key'].is_a?(String) }
      fg = d.hash_at('accusation')['finaleGlobals']
      fg.each_key { |k| server << k.to_s } if fg.is_a?(Hash)
      (server.uniq - ['mission_failed']).to_set
    end

    # The task keys requireServerGlobal and refuseWhenServerGlobal (cult penalty plan E-A1) name a global the
    # server writes, or the server never sets it (and a client write is ignored); every skipsOnComplete id is a
    # task in the scenario.
    TASK_SERVER_GLOBAL_KEYS = %w[requireServerGlobal refuseWhenServerGlobal].freeze

    def self.dl33_task_keys(d, server, no_case: false)
      tasks = Array(d.json['objectives']).flat_map { |aim| aim.is_a?(Hash) ? Array(aim['tasks']) : [] }.grep(Hash)
      ids = tasks.map { |t| t['taskId'] }.to_set
      credited = Set.new
      credit_blocks(d.json) { |block| credited << block['completeTask'].to_s if block['completeTask'].is_a?(String) }
      what = no_case ? "the engine marks server-owned (a door's creditOnPass setGlobal, a doom global, a serverJudge lure's landed global)" : "a server list writes (the case's own globals and the set_global actions in its stakes and onClose)"
      tasks.flat_map do |t|
        out = TASK_SERVER_GLOBAL_KEYS.filter_map do |k|
          next unless t.key?(k)
          next if t[k].is_a?(String) && server.include?(t[k])

          err("DL33: task '#{t['taskId']}' #{k} '#{t[k]}' is not a global #{what}")
        end
        if t.key?('skipsOnComplete')
          list = t['skipsOnComplete']
          if list.is_a?(Array) && list.all?(String)
            list.reject { |id| ids.include?(id) }.each { |id| out << err("DL33: task '#{t['taskId']}' skipsOnComplete names '#{id}', which is not a task in the scenario") }
            out << err("DL33: task '#{t['taskId']}' skipsOnComplete names itself") if list.include?(t['taskId'])
            list.select { |id| credited.include?(id) }.each { |id| out << err("DL33: task '#{t['taskId']}' skipsOnComplete names '#{id}', a task a door's creditOnPass completes; a credited task is never skipped") }
            # A client can post a manual or custom task's completion, so its trusted skips need a server gate.
            if %w[manual custom].include?(t['type'] || 'manual') && !(t['requireServerGlobal'].is_a?(String) && server.include?(t['requireServerGlobal']))
              out << err("DL33: task '#{t['taskId']}' has skipsOnComplete but no requireServerGlobal naming a server-written global; a client could trigger the trusted skips")
            end
          else
            out << err("DL33: task '#{t['taskId']}' skipsOnComplete must be a list of task ids")
          end
        end
        out
      end
    end

    # The task keys apply to any scenario with objectives, not only a deduction case. Without social.deduction
    # the server-owned set is gathered the way Game#server_owned_global_name? does (less the worn and imported
    # globals, which no task key names): the engine constant, every door gate's creditOnPass.<route>.setGlobal
    # (Game.credit_global_names_in), the doom globals (Doom.doom_global_names_in: doom_level, doom_threshold_<id>
    # and each threshold's set_global key) and a serverJudge lure's outcome.setGlobal (LureSends).
    def self.task_keys_without_case(ctx)
      json = ctx.json
      return [] unless json['objectives'].is_a?(Array)

      d = Struct.new(:json).new(json)
      dl33_task_keys(d, no_case_server_globals(json), no_case: true)
    end

    def self.no_case_server_globals(json)
      server = %w[se_captures]
      credit_blocks(json) { |block| server.concat(block['setGlobal'].keys.map(&:to_s)) if block['setGlobal'].is_a?(Hash) }
      doom = json['doom'].is_a?(Hash) ? json['doom'] : nil
      if doom
        server << 'doom_level'
        Array(doom['thresholds']).grep(Hash).each do |t|
          server << "doom_threshold_#{t['id']}"
          Array(t['actions']).grep(Hash).each { |a| server << a['key'].to_s if a['type'] == 'set_global' && a['key'].is_a?(String) && !a['key'].empty? }
        end
      end
      social = json['social'].is_a?(Hash) ? json['social'] : {}
      Array(social['phishTargets']).grep(Hash).each do |t|
        sets = t.dig('outcome', 'setGlobal') if t['serverJudge'] == true && t['outcome'].is_a?(Hash)
        server.concat(sets.keys.grep(String)) if sets.is_a?(Hash)
      end
      server.to_set | tide_server_globals(json)
    end

    # T5: the tide events' due and cost globals, server-written with the doom bar (TideEvents#server_tide_global_names).
    # A task key may name one; DL33's client-writer check stays on the case's own list.
    def self.tide_server_globals(json)
      return Set.new unless json['doom'].is_a?(Hash)

      BreakEscape::TideEventModel.server_only_names(BreakEscape::TideEventModel.config_in(json)).to_set
    end

    # Yields each creditOnPass route block ({setGlobal, completeTask}) of every door gate.
    def self.credit_blocks(json)
      rooms = json['rooms']
      return unless rooms.is_a?(Hash)

      rooms.each_value do |room|
        next unless room.is_a?(Hash) && room['doors'].is_a?(Array)

        room['doors'].each do |door|
          credit = door.is_a?(Hash) && door['gate'].is_a?(Hash) ? door['gate']['creditOnPass'] : nil
          next unless credit.is_a?(Hash)

          credit.each_value { |block| yield block if block.is_a?(Hash) }
        end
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

    # ---- the ink text and the ending (§8 derived sets) --------------------------------------------------------

    INK_META = /\A(?:=|~|#|->|<-|(?:VAR|CONST|LIST|EXTERNAL|INCLUDE)\b)/.freeze

    # The *ink text* of one .ink file: the words the player can see, one entry per line that has any (§8).
    def self.ink_text_lines(file, speakers)
      out = []
      depth = 0
      in_comment = false
      File.readlines(file, encoding: 'UTF-8').each do |raw|
        line = raw.chomp
        if in_comment
          close = line.index('*/')
          next unless close

          line = line[(close + 2)..]
          in_comment = false
        end
        line = line.gsub(%r{/\*.*?\*/}, '')
        if (open = line.index('/*'))
          line = line[0...open]
          in_comment = true
        end
        s = Pretext.strip_comment(line).strip
        block = depth.positive?
        depth = [depth + s.count('{') - s.count('}'), 0].max
        next if s.empty? || s.start_with?('//', 'TODO:') || s.match?(INK_META) || s == '}'
        next if s.match?(/\A\{[^{}]*:\s*\z/) || s.match?(/\A-\s*[^:]*:\s*\z/) && block

        out << ink_text_of(s, block, speakers)
      end
      out.reject(&:empty?)
    end

    def self.ink_text_of(line, block, speakers)
      s = line.dup
      if s.match?(/\A[*+]/)
        s = s.sub(/\A[*+\s]+/, '').sub(/\A\(\w+\)\s*/, '')
        s = s.sub(/\A\{[^{}]*\}\s*/, '') while s.match?(/\A\{[^{}]*\}/)
        s = s.delete('[]')
      elsif s.start_with?('-')
        s = s.sub(/\A[-\s]+/, '').sub(/\A\(\w+\)\s*/, '')
        s = s.sub(/\A[^:]*:/, '') if block
      end
      s = s.sub(/(?<!\\)#.*\z/, '').gsub(/(?:->|<-)\s*[\w.]*/, '').gsub('<>', '')
      s = s.gsub(/\{\s*[\w.]+\s*\}/, '')
      while (m = s.match(/\{([^{}]*)\}/))
        inner = m[1].sub(/\A[&~!]/, '')
        inner = inner.sub(/\A[^:|]*:/, '') if inner.match?(/\A[^|]*:/)
        s = m.pre_match + inner.split('|').join(' ') + m.post_match
      end
      s = s.sub(/\A([^:]{1,60}):\s*/) { |pre| speakers.include?(Regexp.last_match(1).strip.sub(/\[.*\]\z/, '').downcase) ? '' : pre }
      s.gsub(/\s+/, ' ').strip
    end

    # The speakers a line may start with: Narrator, every NPC's id and displayName, the player's
    def self.speakers(d)
      names = ['narrator']
      d.npcs.each { |n| names.push(n['id'], n['displayName']) }
      player = d.json['player'].is_a?(Hash) ? d.json['player'] : {}
      names.push(player['id'], player['displayName'], 'player', 'you')
      names.grep(String).map(&:downcase).to_set
    end

    # storyPath => [ink text lines] (nil when the story has no source)
    def self.story_text(d, story_path)
      d.memo[:ink_text] ||= {}
      return d.memo[:ink_text][story_path] if d.memo[:ink_text].key?(story_path)

      src = ValidateSocial.ink_source_path(d.ctx.repo_root, story_path)
      d.memo[:ink_text][story_path] =
        (ValidateSocial.ink_files(src).flat_map { |f| ink_text_lines(f, speakers(d)) } if src && File.exist?(src))
    end

    # storyPath => raw source text (tags included), for tag scans; '' when there is no source
    def self.story_source(d, story_path)
      d.memo[:ink_source] ||= {}
      d.memo[:ink_source][story_path] ||= begin
        src = ValidateSocial.ink_source_path(d.ctx.repo_root, story_path)
        if src && File.exist?(src)
          ValidateSocial.ink_files(src).flat_map { |f| ValidateSocial.ink_lines(f).map(&:first) }.join
        else
          ''
        end
      end
    end

    # The one missing-source warning per story, whichever rule asks first
    def self.missing_ink(d, rule, story_path)
      d.memo[:missing] ||= Set.new
      return [] unless d.memo[:missing].add?(story_path)

      [warn_("#{rule}: no ink source for '#{story_path}'; its text was not checked")]
    end

    # Globals a credits ending keys on: music.events entries on global_variable_changed:<g> with credits or a
    # closingCard (hasEnding in music/scenario-music-events.js)
    def self.credits_globals(json)
      music = json['music'].is_a?(Hash) ? json['music'] : {}
      Array(music['events']).filter_map do |e|
        next unless e.is_a?(Hash) && (Array(e['credits']).any? || e['closingCard'])

        Regexp.last_match(1) if e['trigger'].to_s =~ /\Aglobal_variable_changed:(\w+)\z/
      end.uniq
    end

    def self.conclusion_aims(json)
      Array(json['objectives']).select { |a| a.is_a?(Hash) && a['missionConclusion'] == true }
    end

    # *The ending*: { globals: } for a credits ending, else { tasks: } (the conclusion aims' tasks bar solvedTask)
    def self.ending(d)
      credits = credits_globals(d.json)
      return { kind: :credits, globals: credits, tasks: [] } if credits.any?

      solved = d.hash_at('stakes')['solvedTask']
      tasks = conclusion_aims(d.json).flat_map { |a| Array(a['tasks']).filter_map { |t| t['taskId'] if t.is_a?(Hash) } }
      { kind: :success, globals: [], tasks: tasks - [solved] }
    end

    # ---- DL22: a lost case can still reach its ending --------------------------------------------------------

    def self.dl22(d)
      stakes = d.hash_at('stakes')
      solved = stakes['solvedTask']
      on_close = Array(stakes['onClose']).grep(Hash)
      close_tasks = on_close.filter_map { |a| a['taskId'] if a['type'] == 'complete_task' }
      close_sets = on_close.filter_map { |a| a['key'] if a['type'] == 'set_global' }
      outcome_only = outcome_set_globals(d) - other_set_globals(d)
      indirect = indirect_close_globals(d, on_close) - close_sets
      credits = credits_globals(d.json)
      issues = []
      conclusion_aims(d.json).each do |aim|
        a = aim['aimId']
        req = aim['concludeRequires'].is_a?(Hash) ? aim['concludeRequires'] : {}
        uc = aim['unlockCondition'].is_a?(Hash) ? aim['unlockCondition'] : {}
        tasks = strings(req['tasksCompleted'])
        globals = (strings(req['globals']) + strings(uc['globalVariable'])).uniq
        tasks.each do |t|
          if t == solved
            issues << err("DL22: aim '#{a}' waits on solved task '#{t}', which a lost case skips: the mission could never conclude")
          elsif close_tasks.include?(t)
            issues << warn_("DL22: aim '#{a}' waits on '#{t}', which the case completes at Finish")
          end
        end
        globals.each do |g|
          if outcome_only.include?(g)
            issues << err("DL22: aim '#{a}' waits on '#{g}', which only an outcome list sets: a lost case never sets it, so the mission could never conclude")
          elsif indirect.include?(g) && credits.empty?
            issues << err("DL22: aim '#{a}' waits on '#{g}', which onClose sets only after the conclusion call; a success-screen ending never asks the server again")
          elsif close_sets.include?(g) || indirect.include?(g)
            issues << warn_("DL22: aim '#{a}' waits on '#{g}', which the case sets at Finish")
          end
        end
        next unless credits.any? && aim['conclusionScreen'].is_a?(Hash) && aim['conclusionScreen']['type'] == 'success'

        (globals & credits).each { |g| issues << err("DL22: gate global '#{g}' also rolls the credits: pick one ending") }
      end
      issues
    end

    # set_global targets in the outcome-conditional lists (outcome lists, per-suspect, escalation, onBackfire)
    def self.outcome_set_globals(d)
      stakes = d.hash_at('stakes')
      lists = OUTCOME_KEYS.map { |k| stakes[k] }
      d.hash_at('stakes', 'suspects').each_value { |own| lists.concat(OUTCOME_KEYS.map { |k| own[k] }) if own.is_a?(Hash) }
      Array(stakes['escalation']).each { |s| lists << s['actions'] if s.is_a?(Hash) }
      d.hash_at('favours').each_value { |f| lists << f['onBackfire'] if f.is_a?(Hash) }
      lists.grep(Array).flatten.grep(Hash).filter_map { |a| a['key'] if a['type'] == 'set_global' }.to_set
    end

    # Globals anything else sets: onClose, onEarn, favour rewards and every client route
    def self.other_set_globals(d)
      stakes = d.hash_at('stakes')
      lists = [stakes['onClose']] + d.hash_at('onEarn').values + d.hash_at('favours').values.grep(Hash).map { |f| f['reward'] }
      own = lists.grep(Array).flatten.grep(Hash).filter_map { |a| a['key'] if a['type'] == 'set_global' }
      (own + client_writers(d).keys).to_set
    end

    # Globals a trigger sets on an onClose emit_event, or on a global onClose sets
    def self.indirect_close_globals(d, on_close)
      events = on_close.filter_map { |a| a['event_name'] if a['type'] == 'emit_event' }
      events += on_close.filter_map { |a| "global_variable_changed:#{a['key']}" if a['type'] == 'set_global' }
      Array(d.json['triggers']).grep(Hash).select { |t| events.include?(t['on']) }.flat_map do |t|
        Array(t['actions']).grep(Hash).filter_map { |a| a['key'] if a['type'] == 'set_global' }
      end.to_set
    end

    # ---- DL30, DL31: every cell can be earned or checked; truth only -----------------------------------------

    CLAIM_FREE_LISTS = %w[eventMappings onInteract onProceed onDecline completionActions onWear onRemove].freeze

    # The cells an action list (or any node) grants
    def self.granted_cells(node, cells)
      out = []
      each_hash(node) do |h|
        out << h['fact'] if h['type'] == 'grant_fact'
        out.concat(strings(h['facts'])) if h['type'] == 'grant_facts'
      end
      out.select { |f| cells.include?(f) }.uniq
    end

    # [[via, id, fact]] for every client grant: ink tags, triggerOnInteract, triggers, timers
    def self.client_grants(d)
      cells = d.cells.keys
      out = []
      d.npcs.each do |n|
        story_source(d, n['storyPath']).scan(/#\s*grant_fact\s*:\s*(\w+)/) { |(f)| out << ['npc', n['id'], f] if cells.include?(f) }
      end
      room_objects(d).each do |o|
        granted_cells(o['triggerOnInteract'], cells).each { |f| out << ['object', o['id'], f] }
      end
      Array(d.json['triggers']).grep(Hash).each { |t| granted_cells(t['actions'], cells).each { |f| out << ['trigger', t['id'], f] } }
      Array(d.json['timers']).grep(Hash).each { |t| granted_cells(t, cells).each { |f| out << ['timer', t['id'], f] } }
      out.uniq
    end

    def self.room_objects(d)
      d.memo[:objects] ||= ValidateSocial.rooms(d.json).values.flat_map do |r|
        list = []
        Array(r['objects']).each { |o| walk_objects(o) { |x| list << x } }
        list
      end
    end

    # Cells the server earns itself: an item's revealsFacts (not a timer's or triggerOnInteract's give_item, nor a
    # startItemsInInventory item's), a flagRewards grant, an OSINT feed post's fact
    def self.server_earned(d)
      d.memo[:earned] ||= begin
        out = Set.new
        walk = lambda do |node, skip|
          case node
          when Hash
            out.merge(strings(node['revealsFacts'])) unless skip
            node.each do |k, v|
              # a start item never earns a cell (earned_facts.rb drops cell ids from start items in a case)
              next if %w[deduction intelFacts startItemsInInventory].include?(k)

              walk.call(v, skip || %w[timers triggerOnInteract].include?(k))
            end
          when Array then node.each { |v| walk.call(v, skip) }
          end
        end
        walk.call(d.json, false)
        each_hash(d.json) { |h| out.merge(granted_cells(h['flagRewards'], d.cells.keys)) if h.key?('flagRewards') }
        each_hash(d.social.reject { |k, _| %w[deduction intelFacts].include?(k) }) { |h| out << h['fact'] if h['fact'].is_a?(String) && !h.key?('type') }
        out
      end
    end

    # The full finding ids (host.service.weakness) an `ops` route may name: the weaknesses whose grant the server can
    # give, by the rules of Game#ops_grant_of (a decoy or a weakness with no usable grant never writes opsUsed, so
    # the claim could never be earned). A session grant needs a pc-object host (a bare `hosts` entry refuses with
    # no_grant), an account the scenario holds, access user or admin, and a pc whose access list admits the account;
    # a credential grant needs a registry entry.
    def self.ops_finding_ids(d)
      d.memo[:ops_findings] ||= begin
        accounts = BreakEscape::CredentialModel.room_npcs(d.json).select { |n| BreakEscape::AccessIdentities.account?(n) }
        registry = BreakEscape::CredentialModel.registry(d.json)
        BreakEscape::NetworkModel.weaknesses(d.json).select { |w| ops_grant?(w, accounts, registry) }
                                 .map { |w| w[:finding_id] }.to_set
      end
    end

    def self.ops_grant?(finding, accounts, registry)
      grants = finding[:entry]['grants']
      return false unless grants.is_a?(Hash)

      if grants['session'].is_a?(Hash)
        session = grants['session']
        host = finding[:host]
        npc = accounts.find { |n| n['id'].to_s == session['account'].to_s }
        return host[:kind] == 'pc' && !npc.nil? && %w[user admin].include?(session['access']) &&
               BreakEscape::CredentialModel.pc_admits_account?(host[:object], npc)
      end
      grants['credential'].is_a?(String) && registry[grants['credential']].is_a?(Hash)
    end

    def self.route_resolves?(d, fact, route, grants)
      case route['via']
      when 'npc', 'object', 'trigger', 'timer' then grants.include?([route['via'], route['id'], fact])
      when 'osint', 'mail' then text?(route['room'])
      when 'ops' then ops_finding_ids(d).include?(route['id'])
      else false
      end
    end

    def self.dl30(d)
      issues = []
      grants = client_grants(d)
      favours = d.errand_favours
      d.cells.each do |f, cell|
        routes = Array(cell['routes']).grep(Hash)
        ok = server_earned(d).include?(f) || (d.favour_cells? && favours.key?(cell['suspect'])) ||
             routes.any? { |r| route_resolves?(d, f, r, grants) || ValidateSocial::TopicClues.engine_route?(d, f, r) } ||
             ValidateSocial::TopicClues.breakin_cell?(d, f)
        issues << err("DL30: cell '#{f}' has no route the server can earn or check: declare its route in deduction.routes, or award it by revealsFacts") unless ok
        grants.select { |_, _, g| g == f }.each do |via, id, _|
          next if routes.any? { |r| r['via'] == via && r['id'] == id }

          issues << err("DL30: cell '#{f}' is granted by #{via} '#{id}', which its routes do not declare: the server would refuse the claim")
        end
        routes.each { |r| issues.concat(remote_pc_issues(d, f, r)) }
        routes.select { |r| r['via'] == 'favour' }.each do |r|
          next if d.favour_cells?

          issues << err("DL30: cell '#{f}' has a favour route for '#{r['id']}', but favourGrants is \"reward\": a favour then earns no cells")
        end
        routes.select { |r| r['via'] == 'trigger' }.each do |r|
          next unless route_room(d, r) == ROUTES::NONE

          issues << err("DL30: cell '#{f}': trigger route '#{r['id']}' has no room (a KO drop); award it by the dropped item's revealsFacts")
        end
      end
      issues.concat(claim_free_grants(d))
    end

    # A route's `remotePc` (a session on that PC stands in for reaching the room) belongs on a trigger or object route
    # and names a sign-in PC in the route's own room.
    def self.remote_pc_issues(d, fact, route)
      return [] unless route.key?('remotePc')

      at = "DL30: cell '#{fact}': #{route['via']} route '#{route['id']}'"
      pc_id = route['remotePc']
      return [err("#{at} has a remotePc, which only trigger and object routes read")] unless %w[trigger object].include?(route['via'])

      entry = BreakEscape::AccessIdentities.room_objects(d.json).find do |e|
        e[:object]['id'] == pc_id && BreakEscape::AccessIdentities.login_pc?(e[:object])
      end
      return [err("#{at} has remotePc '#{pc_id}', which is not a sign-in PC")] unless entry
      return [] if entry[:room] == route_room(d, route)

      [err("#{at} has remotePc '#{pc_id}', which is not in the route's room")]
    end

    # A cell grant in a list whose route form carries no claimable route
    def self.claim_free_grants(d)
      issues = []
      cells = d.cells.keys
      each_hash(d.json.reject { |k, _| k == 'social' }) do |h|
        CLAIM_FREE_LISTS.each do |k|
          next unless h.key?(k)

          granted_cells(h[k], cells).each do |f|
            issues << err("DL30: cell '#{f}' is granted by #{k} of '#{h['id'] || h['name']}', which cannot claim a cell: " \
                          'set a global there and grant from a trigger on it')
          end
        end
      end
      issues.uniq
    end

    def self.dl31(d)
      issues = []
      d.cells.each do |f, cell|
        s = cell['suspect']
        routes = Array(cell['routes']).grep(Hash)
        next if routes.any? { |r| r['via'] == 'npc' && r['id'] == s && r.key?('_why') }

        own_route = routes.any? { |r| r['via'] == 'npc' && r['id'] == s }
        own_story = d.npcs.find { |n| n['id'] == s }
        own_tag = own_story && story_source(d, own_story['storyPath']).match?(/#\s*grant_fact\s*:\s*#{Regexp.escape(f)}\b/)
        next unless own_route || own_tag

        issues << warn_("DL31: cell '#{f}' is granted by its own suspect '#{s}': a suspect's own word is not a clue; " \
                        'grant it from what the player sees, or add a _why')
      end
      issues
    end

    # ---- DL14: references and action keys ------------------------------------------------------------------

    KNOWN_KINDS = %w[accuse report ko act trust final].freeze
    ALWAYS_KEYS = %w[type condition at cost].freeze

    def self.action_table
      @action_table ||= begin
        path = File.expand_path('../action_key_table.json', __dir__)
        JSON.parse(File.read(path))['actions']
      end
    end

    # [[name, list]] for every deduction action list, named for messages
    def self.named_lists(d)
      stakes = d.hash_at('stakes')
      out = OUTCOME_KEYS.map { |k| [k, stakes[k]] }
      d.hash_at('stakes', 'suspects').each do |s, own|
        OUTCOME_KEYS.each { |k| out << ["suspects.#{s}.#{k}", own[k]] } if own.is_a?(Hash)
      end
      Array(stakes['escalation']).each_with_index { |st, i| out << ["escalation[#{i}]", st['actions']] if st.is_a?(Hash) }
      out << ['onClose', stakes['onClose']]
      d.hash_at('onEarn').each { |f, l| out << ["onEarn.#{f}", l] }
      d.hash_at('favours').each do |s, f|
        out.push(["favours.#{s}.reward", f['reward']], ["favours.#{s}.onBackfire", f['onBackfire']]) if f.is_a?(Hash)
      end
      out.select { |_, l| l.is_a?(Array) }
    end

    # Every action in a list, with any confirm_action.onConfirm actions inside it
    def self.flat_actions(list)
      list.grep(Hash).flat_map { |a| [a] + (a['type'] == 'confirm_action' ? flat_actions(Array(a['onConfirm'])) : []) }
    end

    # item id => type, for every room object (nested), NPC-held item and start item
    def self.items(d)
      d.memo[:items] ||= begin
        out = {}
        add = ->(o) { out[o['id']] = o['type'] if o.is_a?(Hash) && o['id'].is_a?(String) }
        room_objects(d).each(&add)
        d.npcs.each { |n| Array(n['itemsHeld']).each(&add) }
        Array(d.json['startItemsInInventory']).each(&add)
        out
      end
    end

    def self.task_ids(json)
      Array(json['objectives']).grep(Hash).flat_map { |a| Array(a['tasks']).grep(Hash).map { |t| t['taskId'] } }
    end

    def self.dl14(d)
      issues = []
      named_lists(d).each { |name, list| issues.concat(dl14_list(d, name, list)) }
      Array(d.json['triggers']).grep(Hash).each do |t|
        next unless flat_actions(Array(t['actions'])).any? { |a| a['type'] == 'give_item' }

        issues << err("DL14: trigger '#{t['id']}' holds give_item; give the item from ink or a triggerOnInteract")
      end
      each_hash(d.json) { |h| issues.concat(dl14_verdict(d, h)) if h['type'] == 'verdict' }
      issues.concat(dl14_refs(d))
      issues.concat(dl14_solved(d))
      issues.concat(dl14_notes(d))
      issues.concat(dl14_show_marked(d))
      issues.concat(dl14_unlockable(d))
      issues.uniq
    end

    def self.favour_reward?(d, name)
      ValidateSocial::Influence.on?(d.json) &&
        ValidateSocial::Influence.favour_entries(d).keys.any? { |s| name == "favours.#{s}.reward" }
    end

    def self.dl14_list(d, name, list)
      issues = []
      flat_actions(list).each do |a|
        type = a['type']
        spec = action_table[type]
        if type == 'skip_task'
          issues << err("DL14: stakes list '#{name}' holds skip_task, which is not an action: stakes.solvedTask covers it")
          next
        elsif spec.nil?
          issues << err("DL14: stakes list '#{name}' action type '#{type}' is unknown")
          next
        end
        issues << err("DL14: stakes list '#{name}' holds give_item; give the item from ink or a triggerOnInteract") if type == 'give_item' && !favour_reward?(d, name)
        keys = ALWAYS_KEYS + Array(spec['required']) + Array(spec['optional'])
        a.each_key do |k|
          issues << err("DL14: stakes list '#{name}' action '#{type}' has unknown key '#{k}'") unless keys.include?(k) || k.start_with?('_')
        end
        Array(spec['required']).each { |k| issues << err("DL14: stakes list '#{name}' action '#{type}' is missing '#{k}'") unless a.key?(k) }
        if name.start_with?('onEarn.') && type != 'set_global'
          issues << err("DL14: #{name} holds '#{type}': onEarn runs with no client effects, so it may hold only set_global")
        end
      end
      if name.start_with?('onEarn.')
        f = name.delete_prefix('onEarn.')
        issues << err("DL14: onEarn key '#{f}' is not a cell") unless d.cells.key?(f)
        list.grep(Hash).each do |a|
          next unless a['type'] == 'set_global' && a['key'].is_a?(String) && !d.declared?(a['key'])

          issues << err("DL14: #{name} sets '#{a['key']}', which is not declared")
        end
      end
      issues
    end

    def self.dl14_verdict(d, a)
      issues = []
      s = a['suspect']
      issues << err("DL14: verdict action names '#{s}', which is not a suspect") unless d.suspects.include?(s)
      # The runtime's defaults (apply-actions.js): value guilty; kind trust for clear, act otherwise
      if a.key?('value') && !%w[guilty clear].include?(a['value'])
        issues << err("DL14: verdict action on '#{s}' has value #{a['value'].inspect}: it must be guilty or clear")
      end
      value = a['value'] || 'guilty'
      kind = a['kind'] || (value == 'clear' ? 'trust' : 'act')
      if kind == 'trust' && value == 'guilty'
        issues << err("DL14: verdict action on '#{s}' is guilty but kind 'trust'")
      elsif value == 'clear' && kind != 'trust'
        issues << err("DL14: verdict action on '#{s}' is clear but kind '#{kind}'")
      end
      if !KNOWN_KINDS.include?(kind)
        issues << err("DL14: verdict action on '#{s}' has kind #{kind.inspect}, which is not a verdict kind")
      elsif !d.allowed.include?(kind)
        issues << err("DL14: verdict action on '#{s}' has kind '#{kind}', which verdicts.allowed does not list")
      end
      issues
    end

    def self.dl14_refs(d)
      issues = []
      rooms = ValidateSocial.rooms(d.json)
      room_npcs = rooms.values.flat_map { |r| Array(r['npcs']).grep(Hash) }.to_h { |n| [n['id'], n] }
      tasks = task_ids(d.json)
      each_hash(d.json) do |h|
        case h['type']
        when 'deduction_tamper'
          # a string or object `facts` ships as written and the client reads arrays only: it would fade nothing (X27)
          if h.key?('facts') && !h['facts'].is_a?(Array)
            issues << err("DL14: deduction_tamper 'facts' must be an array of cell ids, not #{h['facts'].class.name.downcase}: the client fades nothing")
          end
          strings(h['facts']).each { |f| issues << err("DL14: deduction_tamper names '#{f}', which is not a cell") unless d.cells.key?(f) }
        when 'remove_item'
          strings(h['item']).each { |i| issues.concat(removable(d, "remove_item names '#{i}'", i)) }
        when 'reveal_hostiles'
          strings(h['npcs']).each do |n|
            b = (room_npcs[n] || {})['behavior']
            b = {} unless b.is_a?(Hash)
            # A hidden NPC with no hostile block is shown and stays calm (setNPCVisible; the cult penalty's fed stage, CULT_PENALTY §3).
            calm = room_npcs.key?(n) && !b.key?('hostile')
            next if b['initiallyHidden'] == true && (calm || (b['hostile'].is_a?(Hash) && b['hostile']['startHostile'] == true))

            issues << err("DL14: reveal_hostiles names '#{n}', which needs to be a room NPC with behavior.initiallyHidden and hostile.startHostile (or no hostile block)")
          end
        when 'lose_ally'
          issues << err("DL14: lose_ally names '#{h['npc']}', which is not an NPC") unless h['npc'] == '{s}' || d.npcs.any? { |n| n['id'] == h['npc'] }
          issues << err("DL14: lose_ally global '#{h['global']}' is not declared") if h['global'].is_a?(String) && !d.declared?(h['global'])
        end
      end
      named_lists(d).each do |_, list|
        flat_actions(list).each do |a|
          next unless a['type'] == 'complete_task' && !tasks.include?(a['taskId'])

          issues << err("DL14: complete_task names '#{a['taskId']}', which is not a task")
        end
      end
      solved = d.hash_at('stakes')['solvedTask']
      issues << err("DL14: stakes.solvedTask '#{solved}' is not a task") if solved && !tasks.include?(solved)
      if d.hash_at('stakes')['solvedTaskLost'] == 'verdict'
        issues << err('DL14: stakes.solvedTaskLost needs stakes.solvedTask') unless text?(solved)
        issues << warn_('DL14: stakes.solvedTaskLost needs verdicts.reveal "now"; it does nothing otherwise') unless d.hash_at('verdicts')['reveal'] == 'now'
      end
      closes = d.hash_at('stakes')['wrongNameClosesTalk']
      unless closes.nil?
        if ![true, false].include?(closes)
          issues << err('DL14: stakes.wrongNameClosesTalk must be true or false')
        elsif closes && d.cells.values.flat_map { |c| Array(c['routes']).grep(Hash) }.none? { |r| r['via'] == 'npc' && d.suspects.include?(r['id']) }
          issues << warn_('DL14: stakes.wrongNameClosesTalk is set but no cell has a via npc route naming a suspect; it does nothing')
        end
      end
      d.hash_at('favours').each do |s, f|
        next unless f.is_a?(Hash)

        issues << err("DL14: favours key '#{s}' is not a suspect") unless d.suspects.include?(s)
        uf = f['unlockFact']
        # favourGrants "reward" may leave unlockFact out (the favour is then offered once the suspect is met)
        unless uf.nil? && (!d.favour_cells? || f.key?('kind'))
          issues << err("DL14: favour of '#{s}' unlocks '#{uf}', which is not a cell of that suspect") unless (d.cells[uf] || {})['suspect'] == s
        end
        room = rooms[f['room']]
        issues << err("DL14: favour of '#{s}' names room '#{f['room']}', which is not a room") unless room
        issues.concat(removable(d, "favour of '#{s}' names item '#{f['item']}'", f['item'])) if f.key?('item')
        next unless room && f['item']

        here = []
        Array(room['objects']).each { |o| walk_objects(o) { |x| here << x['id'] } }
        issues << err("DL14: favour of '#{s}' names item '#{f['item']}', which is not in room '#{f['room']}'") unless here.include?(f['item'])
      end
      issues
    end

    def self.removable(d, what, id)
      type = items(d)[id]
      if !items(d).key?(id) then [err("DL14: #{what}, which is no item in the scenario")]
      elsif type == 'key' then [err("DL14: #{what}, a key: keys cannot be removed")]
      elsif type.to_s.match?(/\Anotes\d*\z/) then [err("DL14: #{what}, a notes item: notes go to the notepad and cannot be removed")]
      else []
      end
    end

    # stakes.solvedTask is completed only by the runtime
    def self.dl14_solved(d)
      solved = d.hash_at('stakes')['solvedTask']
      return [] unless text?(solved)

      issues = []
      each_hash(d.json) do |h|
        if h['completeTask'] == solved || h['taskOnKO'] == solved || (h['type'] == 'complete_task' && h['taskId'] == solved)
          issues << err("DL14: something completes solved task '#{solved}'; only the runtime may (a skipped task completed later undoes the stake)")
        end
      end
      d.npcs.each do |n|
        next unless story_source(d, n['storyPath']).match?(/#\s*complete_task\s*:\s*#{Regexp.escape(solved)}\b/)

        issues << err("DL14: the ink of '#{n['id']}' completes solved task '#{solved}'; only the runtime may")
      end
      issues
    end

    # showMarked: a boolean, "key" (the star on the key only, never a found tile until the case closes), or a condition
    # string over declared globals (the board's evaluateActionCondition grammar)
    def self.dl14_show_marked(d)
      return [] unless d.ded.key?('showMarked')

      sm = d.ded['showMarked']
      return [] if sm == true || sm == false
      return dl14_show_marked_key(d) if sm == 'key'

      unless sm.is_a?(String) && BreakEscape::ActionCondition.well_formed?(sm) && !BreakEscape::ActionCondition.globals_in(sm).empty?
        return [err("DL14: deduction 'showMarked' must be true, false, \"key\" or a condition the engine can read (globalVars.x ...): #{sm.inspect}")]
      end
      BreakEscape::ActionCondition.globals_in(sm).reject { |g| d.ctx.all_globals.key?(g) }
        .map { |g| err("DL14: deduction 'showMarked' reads '#{g}', which is not declared") }
    end

    # "key" with no marked clue draws no star anywhere, yet the key's words promise one (the B1 timing-04 failure)
    def self.dl14_show_marked_key(d)
      return [] if d.clues.values.any? { |c| c.is_a?(Hash) && c['marked'] == true }

      [err("DL14: deduction 'showMarked' is \"key\" but no clue is marked: true, so no star is drawn anywhere")]
    end

    def self.dl14_notes(d)
      issues = []
      Array(d.hash_at('debrief')['notes']).grep(Hash).each do |note|
        s = note['suspect']
        issues << err("DL14: debrief note names '#{s}', which is not a suspect") unless d.suspects.include?(s)
        cond = note['condition']
        next if cond.nil?

        unless BreakEscape::ActionCondition.well_formed?(cond)
          issues << err("DL14: debrief note for '#{s}' has a condition the engine cannot read: #{cond.inspect}")
          next
        end
        BreakEscape::ActionCondition.globals_in(cond).each do |g|
          issues << err("DL14: debrief note for '#{s}' reads '#{g}', which is not declared") unless d.ctx.all_globals.key?(g)
        end
      end
      issues
    end

    def self.dl14_unlockable(d)
      d.npcs.flat_map do |n|
        list = strings(n['unlockable'])
        story_source(d, n['storyPath']).scan(/#\s*unlock_door\s*:\s*(\w+)/).flatten.uniq.filter_map do |r|
          err("DL14: NPC '#{n['id']}' unlocks '#{r}' in its ink but its unlockable does not list it") unless list.include?(r)
        end
      end
    end

    # ---- DL15: banned terms -------------------------------------------------------------------------------

    BANNED = /\b(fez council|quest cards?|elder sign|fade to black|tokens?|mystic|fez)\b/i.freeze
    WARNED = /\b(quest|arkham)\b(?!\s+cards?\b)/i.freeze
    LABEL_WARNED = /\b(herald|zealot|chosen)\b/i.freeze

    # [[where, text]] of the player-facing strings in the data
    def self.facing_strings(d)
      ded = d.ded
      out = [['title', ded['title']], ['briefText', d.hash_at('stakes')['briefText']], ['tamperText', ded['tamperText']],
             ['closeHint', ded['closeHint']], ['closeRoute', ded['closeRoute']], ['markedLabel', ded['markedLabel']],
             ['scenario_brief', d.json['scenario_brief']]]
      d.hash_at('verdictNoun').each { |k, v| out << ["verdictNoun.#{k}", v] }
      out.concat(d.slots.map { |s| ["slot '#{s['id']}' label", s['label']] })
      out.concat(d.slots.map { |s| ["slot '#{s['id']}' emptyHint", s['emptyHint']] })
      d.clues.each do |id, c|
        %w[label clause notClause countLine].each { |k| out << ["clue '#{id}' #{k}", c[k]] }
      end
      d.profiles.each do |p|
        %w[label text].each { |k| out << ["profile '#{p['id']}' #{k}", p[k]] }
        Array(p['parts'].is_a?(Hash) ? p['parts']['items'] : nil).each { |t| out << ["profile '#{p['id']}' parts", t] }
      end
      each_strings(d.hash_at('strings'), 'strings') { |w, t| out << [w, t] }
      each_strings(d.hash_at('debrief'), 'debrief') { |w, t| out << [w, t] }
      d.hash_at('favours').each do |s, f|
        %w[debriefLine title want].each { |k| out << ["favour '#{s}' #{k}", f[k]] if f.is_a?(Hash) && f.key?(k) }
      end
      each_hash(ded) { |h| out << ["#{h['type']} action text", h['text']] if h['type'] && h.key?('text') }
      d.cells.each do |f, c|
        out << ["fact '#{f}' text", d.intel_facts[f]['text']] << ["fact '#{f}' label", d.intel_facts[f]['label']]
        Array(c['routes']).grep(Hash).each { |r| out << ["fact '#{f}' route place", r['place']] }
      end
      out.select { |_, t| text?(t) }
    end

    def self.each_strings(node, where, &block)
      case node
      when String then yield where, node
      when Hash then node.each { |k, v| each_strings(v, "#{where}.#{k}", &block) unless k.start_with?('_') }
      when Array then node.each_with_index { |v, i| each_strings(v, "#{where}[#{i}]", &block) }
      end
    end

    # The stories DL15 reads: suspects, npc-route witnesses, and any story with a verdict, grant or favour tag
    def self.dl15_stories(d)
      witnesses = d.cells.values.flat_map { |c| Array(c['routes']).grep(Hash).filter_map { |r| r['id'] if r['via'] == 'npc' } }
      d.npcs.select do |n|
        d.suspects.include?(n['id']) || witnesses.include?(n['id']) ||
          story_source(d, n['storyPath']).match?(/#\s*(verdict|grant_fact|deduction_favour)/) ||
          (ValidateSocial::Influence.on?(d.json) && story_source(d, n['storyPath']).match?(ValidateSocial::Influence::TAG_RE))
      end
    end

    def self.dl15(d)
      allow = strings(d.ded['_allowTerms']).map(&:downcase)
      issues = []
      found = lambda do |text, re|
        text.scan(re).flatten.map(&:downcase).uniq.reject { |w| allow.include?(w) }
      end
      facing_strings(d).each do |where, text|
        found.call(text, BANNED).each { |w| issues << err("DL15: player-facing text uses '#{w}' (#{where})") }
        found.call(text, WARNED).each { |w| issues << warn_("DL15: player-facing text uses '#{w}' (#{where})") }
      end
      d.profiles.each do |p|
        found.call(p['label'].to_s, LABEL_WARNED).each { |w| issues << warn_("DL15: profile label uses '#{w}' (profile '#{p['id']}')") }
      end
      dl15_stories(d).uniq { |n| n['storyPath'] }.each do |n|
        lines = story_text(d, n['storyPath'])
        next issues.concat(missing_ink(d, 'DL15', n['storyPath'])) if lines.nil?

        lines.each do |line|
          found.call(line, BANNED).each do |w|
            msg = "DL15: player-facing text uses '#{w}' (ink of '#{n['id']}')"
            issues << (w.start_with?('token') ? warn_(msg) : err(msg))
          end
          found.call(line, WARNED).each { |w| issues << warn_("DL15: player-facing text uses '#{w}' (ink of '#{n['id']}')") }
        end
      end
      issues.uniq
    end

    # ---- DL10: the brief ----------------------------------------------------------------------------------

    NUMBER_WORDS = { 'one' => 1, 'two' => 2, 'three' => 3, 'four' => 4, 'five' => 5, 'six' => 6 }.freeze

    def self.mission_json(d)
      dir = d.ctx.scenario_dir
      path = dir && File.join(dir, 'mission.json')
      path && File.exist?(path) ? JSON.parse(File.read(path)) : {}
    rescue JSON::ParserError
      {}
    end

    # The brief's text, or nil when it cannot be read
    def self.brief_text(d)
      brief = d.hash_at('brief')
      case brief['source']
      when 'scenario_brief' then d.json['scenario_brief'].to_s
      when 'ink'
        return nil unless d.ctx.scenario_dir && text?(brief['file'])

        path = File.join(d.ctx.scenario_dir, brief['file'])
        File.exist?(path) ? ValidateSocial.ink_files(path).flat_map { |f| ink_text_lines(f, speakers(d)) }.join(' ') : nil
      end
    end

    def self.number(word)
      NUMBER_WORDS[word.downcase] || Integer(word, exception: false)
    end

    # [[match, n]] for each phrase implying a number of guilty
    def self.implied_counts(text, noun)
      n = Regexp.escape(noun.to_s)
      pats = [
        [/\b(?:exactly|only)\s+(one|two|three|\d)\s+(?:of (?:them|you|these|the suspects)|people|persons?|suspects?#{"|#{n}s?" unless n.empty?})\b/i, nil],
        [/\bone of (?:them|you|these)\s+(?:is|was)\b/i, 1], [/\b(two|three|\d) of (?:them|you|these)\b/i, nil], [/\bthe one who\b/i, 1]
      ]
      pats << [/\b(?:the (?:real |actual )?|not the )#{n}\b/i, 1] unless n.empty?
      pats.flat_map do |re, fixed|
        out = []
        text.scan(re) { out << [Regexp.last_match(0), fixed || number(Regexp.last_match(1))] }
        out
      end
    end

    def self.dl10(d)
      issues = []
      issues << warn_('DL10: scenario folder unknown: mission.json and an ink brief were not read') unless d.ctx.scenario_dir
      brief = brief_text(d)
      if brief
        hay = brief.gsub(/\s+/, ' ')
        d.profiles.each do |p|
          texts = [['text', p['text']]]
          texts += Array(p['parts'].is_a?(Hash) ? p['parts']['items'] : nil).each_with_index.map { |t, i| ["parts.items[#{i}]", t] }
          texts.select { |_, t| t.is_a?(String) }.each do |key, t|
            needle = t.gsub(/\s+/, ' ').strip
            # verbatim, but the first letter may change case ("Keyholder: carries the brass key")
            next if needle.empty? || hay.include?(needle) || hay.include?(needle[0].swapcase + needle[1..])

            short = needle.length > 40 ? "#{needle[0, 40]}..." : needle
            issues << err("DL10: profile '#{p['id']}' #{key} \"#{short}\" is not in the brief (#{brief_where(d)}): copy it there verbatim")
            break
          end
        end
        marked = d.profiles.any? { |p| p['rule'].to_s.include?('markedAtLeast') }
        rest = d.profiles.reduce(hay.downcase) { |h, p| h.gsub(p['text'].to_s.downcase.gsub(/\s+/, ' '), ' ') }
        words = ['marked', d.ded['markedLabel']].grep(String).map(&:downcase)
        issues << warn_('DL10: the brief never says what makes a clue marked') if marked && words.none? { |w| rest.include?(w) }
      end
      issues.concat(dl10_counts(d, brief))
    end

    def self.brief_where(d)
      b = d.hash_at('brief')
      b['source'] == 'ink' ? "ink '#{b['file']}'" : 'scenario_brief'
    end

    def self.dl10_counts(d, brief)
      gc = d.ded['guiltyCount']
      noun = d.hash_at('verdictNoun')['guilty']
      stakes = d.hash_at('stakes')
      m = mission_json(d)
      missing = []
      texts = [['the brief', brief], ['briefText', stakes['briefText']], ['title', d.ded['title']],
               ['closeHint', d.ded['closeHint']], ['closeRoute', d.ded['closeRoute']],
               ['debrief.closingLine', d.hash_at('debrief')['closingLine']], ['mission.json display_name', m['display_name']],
               ['mission.json description', m['description']]]
      d.hash_at('verdictNoun').each { |k, v| texts << ["verdictNoun.#{k}", v] }
      Array(d.hash_at('debrief')['notes']).grep(Hash).each { |n| texts << ['debrief note', n['text']] }
      Array(d.json['objectives']).grep(Hash).each do |a|
        texts << ["aim '#{a['aimId']}' title", a['title']]
        Array(a['tasks']).grep(Hash).each { |t| texts << ["task '#{t['taskId']}' title", t['title']] }
      end
      d.npcs.each do |n|
        next unless story_source(d, n['storyPath']).match?(/#\s*(verdict|deduction_favour)/) ||
                    (ValidateSocial::Influence.on?(d.json) && story_source(d, n['storyPath']).match?(ValidateSocial::Influence::TAG_RE))

        lines = story_text(d, n['storyPath'])
        missing.concat(missing_ink(d, 'DL10', n['storyPath'])) if lines.nil?
        Array(lines).each { |l| texts << ["ink of '#{n['id']}'", l] }
      end
      issues = missing
      texts.each do |where, t|
        next unless text?(t)

        implied_counts(t, noun).each do |phrase, k|
          next if gc == k

          plural = k == 1 ? "there is one #{noun}" : "there are #{k} #{noun}s"
          issues << warn_("DL10: '#{phrase}' implies #{plural} (#{where})")
        end
      end
      if gc.is_a?(Integer)
        said = [brief, stakes['briefText']].grep(String).join(' ')
        word = NUMBER_WORDS.key(gc)
        unless said.match?(/\b#{gc}\b/) || (word && said.match?(/\b#{word}\b/i))
          issues << warn_("DL10: guiltyCount is #{gc} but neither the brief nor briefText says so")
        end
      end
      issues.uniq
    end

    # ---- DL32: nothing the browser receives names the answer -------------------------------------------------

    NEUTRAL_PAIRS = [%w[right_guilty right_clear], %w[wrong_guilty missed_guilty]].freeze
    PAIRED_LISTS = { 'onRightGuilty' => 'onWrongGuilty', 'onWrongGuilty' => 'onRightGuilty',
                     'onRightClear' => 'onMissedGuilty', 'onMissedGuilty' => 'onRightClear' }.freeze
    OUTCOME_TEST = /deduction_outcome_(\w+?)\W{0,3}\s*(?:===|!==|==|!=)\s*\\?["']([a-z_]+)\\?["']/.freeze

    # A warning, or an error in the four fixtures (scenarios/test_social_deduction_*)
    def self.dl32_issue(d, msg)
      File.basename(d.ctx.scenario_dir.to_s).start_with?('test_social_deduction') ? err(msg) : warn_(msg)
    end

    # The words of an id that can name a clue (split on _, less slot ids, suspect-id parts, numbers and short words)
    def self.clue_words(d, id)
      drop = d.slot_ids.grep(String) + d.suspects.flat_map { |s| s.split('_') }
      id.to_s.split('_').reject { |w| w.length < 3 || w.match?(/\A\d+\z/) || drop.include?(w) }
    end

    def self.dl32(d)
      issues = []
      d.cells.each_key do |f|
        words = f.split('_')
        d.clues.each_key do |c|
          next unless clue_words(d, c).any? { |w| words.include?(w) }

          issues << dl32_issue(d, "DL32: cell id '#{f}' names clue '#{c}': the id reaches the browser; name the cell by suspect and slot")
        end
      end
      issues.concat(dl32_hidden(d))
      issues.concat(dl32_parity(d))
      issues.concat(dl32_pairs(d))
      issues.concat(dl32_tamper(d))
      issues.concat(dl32_hooks(d))
      issues.concat(dl32_items(d))
      issues.uniq
    end

    # (b) a pre-placed hidden NPC named after a suspect
    def self.dl32_hidden(d)
      d.npcs.flat_map do |n|
        b = n['behavior'].is_a?(Hash) ? n['behavior'] : {}
        next [] unless b['initiallyHidden'] == true

        hay = "#{n['id']} #{n['displayName']}".downcase
        d.suspects.filter_map do |s|
          name = (d.people[s] || {})['name'].to_s
          next if s == n['id'] || !(hay.include?(s.downcase) || (text?(name) && hay.include?(name.downcase)))

          dl32_issue(d, "DL32: hidden foe '#{n['id']}' names suspect #{text?(name) ? name : s}: name it by role")
        end
      end
    end

    # [[where, text]] for every string the scenario ships (social.deduction is server-held) and every ink line
    def self.shipped_units(d)
      d.memo[:units] ||= begin
        out = []
        rest = d.json.reject { |k, _| k == 'globalVariables' }
        rest = rest.merge('social' => d.social.reject { |k, _| k == 'deduction' }) if d.social.is_a?(Hash)
        each_strings(rest, '') { |w, t| out << [w, t] }
        d.npcs.map { |n| n['storyPath'] }.uniq.each do |sp|
          story_source(d, sp).each_line { |l| out << ["ink '#{sp}'", l] }
        end
        out
      end
    end

    # (c) outcome parity: the values tested for each suspect's outcome global are the same for every suspect
    def self.dl32_parity(d)
      tested = Hash.new { |h, k| h[k] = {} }
      shipped_units(d).each do |where, text|
        pairs = text.scan(OUTCOME_TEST).select { |s, _| d.suspects.include?(s) }
        pairs.group_by(&:first).each do |s, list|
          values = list.map(&:last).uniq
          values -= NEUTRAL_PAIRS.select { |pair| (pair - values).empty? }.flatten
          values.each { |v| tested[s][v] ||= where }
        end
      end
      all = tested.values.flat_map(&:keys).uniq
      d.suspects.flat_map do |other|
        (all - tested[other].keys).flat_map do |v|
          tested.select { |_, vals| vals.key?(v) }.map do |s, vals|
            dl32_issue(d, "DL32: '#{vals[v]}' tests deduction_outcome_#{s} === '#{v}' but nothing tests that value for '#{other}': " \
                          'the bootstrap shows who can have it; write the line for every suspect, or read a count')
          end
        end
      end
    end

    # (d) a per-suspect list writes a read global its paired list does not
    def self.dl32_pairs(d)
      issues = []
      d.hash_at('stakes', 'suspects').each do |s, own|
        next unless own.is_a?(Hash)

        PAIRED_LISTS.each do |list, pair|
          sets = ->(l) { Array(own[l]).grep(Hash).filter_map { |a| a['key'] if a['type'] == 'set_global' } }
          (sets.call(list) - sets.call(pair)).each do |g|
            next unless shipped_units(d).any? { |_, t| t.match?(/\b#{Regexp.escape(g)}\b/) }

            issues << dl32_issue(d, "DL32: global '#{g}' is written by #{s}'s #{list} and read, but not by their #{pair}: " \
                                    'write it on both, so it records the act, not the truth')
          end
        end
      end
      issues
    end

    # (e) the tampering that can run before disclosure fades only guilty suspects' cells
    # (Opening facts are C2b's derived set; until it lands every tampered cell counts.)
    def self.dl32_tamper(d)
      reveal_now = d.hash_at('verdicts')['reveal'] == 'now'
      facts = []
      early = ->(node, all) { each_hash(node) { |h| facts.concat(strings(h['facts'])) if h['type'] == 'deduction_tamper' && (all || h['at'] == 'verdict') } }
      early.call(d.json['timers'], true)
      early.call(d.json['triggers'], true)
      named_lists(d).each { |_, l| early.call(l, reveal_now) }
      # an opening fact never fades (a tamper fades the first unheld fact), so it names nobody
      facts = facts.uniq.select { |f| d.cells.key?(f) } - opening_facts(d).to_a
      solution = d.hash_at('solution')
      return [] if facts.empty? || !facts.all? { |f| solution[d.cells[f]['suspect']].is_a?(String) }

      [dl32_issue(d, "DL32: the tampering before disclosure fades only guilty suspects' cells (#{facts.join(', ')}): its toasts would name them")]
    end

    # (f) a hook reads a cell's earn global; a shipped text ties a suspect (id, name, given or family name) to their clue
    def self.dl32_hooks(d)
      issues = []
      cells = d.cells.keys
      hooks = Array(d.json['triggers']).grep(Hash).map { |t| ["trigger '#{t['id']}'", [t['on'], t['condition']]] }
      hooks += Array(d.json['timers']).grep(Hash).map { |t| ["timer '#{t['id']}'", [t['condition']]] }
      d.npcs.each do |n|
        Array(n['eventMappings']).grep(Hash).each { |m| hooks << ["eventMappings of '#{n['id']}'", [m['eventPattern'], m['condition']]] }
      end
      hooks.each do |where, texts|
        texts.grep(String).join(' ').scan(/se_intel_(\w+)/).flatten.uniq.select { |f| cells.include?(f) }.each do |f|
          issues << err("DL32: #{where} reads 'se_intel_#{f}', which names who holds the cell: author it as onEarn.#{f}")
        end
      end
      tie_texts(d).each do |where, text|
        low = text.downcase
        d.cells.each do |f, c|
          next if opening_facts(d).include?(f)

          s = c['suspect']
          name = (d.people[s] || {})['name'].to_s
          # a leading honorific ("Dr", "Mrs", "Sir") is no name word (lints_extra X23)
          parts = name_words(name)
          names = [s, name, parts.first, parts.last].grep(String).reject(&:empty?).map(&:downcase).uniq
          said = names.find { |nm| low.match?(/\b#{Regexp.escape(nm)}\b/) }
          next unless said

          words = (clue_words(d, c['clue']) + label_words(d.clues[c['clue']])).uniq - TIE_STOPWORDS
          hit = words.find { |w| low.match?(/\b#{Regexp.escape(w)}\b/) }
          next unless hit

          shown = [name, parts.first, parts.last, s].find { |nm| nm.to_s.downcase == said } || said
          issues << dl32_issue(d, "DL32: #{where} names #{shown} with '#{hit}', a word of their clue '#{c['clue']}'")
        end
      end
      issues
    end

    # A name's words less its leading honorifics ("Dr", "Det Sgt"): not one from the middle or the end, and no stop word
    # (a surname "Still" or "Back" is a name word; lints_extra X26)
    def self.name_words(name)
      words = name.split
      words.shift while words.size > 1 && HONORIFICS.include?(words.first.downcase.delete('.'))
      words
    end

    # The content words of a clue label (four letters or more, less the stop list): what can tie a suspect to it
    def self.label_words(clue)
      label = clue.is_a?(Hash) ? clue['label'].to_s : ''
      label.downcase.split(/[^a-z0-9']+/).reject { |w| w.length < 4 || TIE_STOPWORDS.include?(w) }
    end

    # The shipped strings (f) reads: credits and closing cards, trigger and timer messages and where values,
    # mapping barks, object names, observations and textVariants, item names
    def self.tie_texts(d)
      out = []
      music = d.json['music'].is_a?(Hash) ? d.json['music'] : {}
      Array(music['events']).grep(Hash).each_with_index do |e, i|
        each_strings(e.slice('credits', 'closingCard'), "music.events[#{i}]") { |w, t| out << [w, t] }
      end
      (Array(d.json['triggers']) + Array(d.json['timers'])).grep(Hash).each do |t|
        each_strings(t.slice('hint', 'message', 'where'), "trigger or timer '#{t['id']}'") { |w, x| out << [w, x] }
        each_hash(t['actions']) { |a| out << ["'#{t['id']}' #{a['type']} message", a['message']] if a['message'].is_a?(String) }
      end
      d.npcs.each do |n|
        Array(n['eventMappings']).grep(Hash).each { |m| out << ["eventMappings bark of '#{n['id']}'", m['bark']] if m['bark'].is_a?(String) }
        Array(n['itemsHeld']).grep(Hash).each { |it| out << ["item '#{it['id']}' name", it['name']] }
      end
      room_objects(d).each do |o|
        each_strings(o.slice('name', 'observations', 'textVariants'), "object '#{o['id']}'") { |w, t| out << [w, t] }
      end
      out.select { |_, t| text?(t) }
    end

    # (f) comparable items: an NPC-held item revealing a cell needs one of the same type on every suspect with a
    # cell in that slot; its name may not differ from theirs by a clue word
    def self.dl32_items(d)
      issues = []
      held = d.npcs.to_h { |n| [n['id'], Array(n['itemsHeld']).grep(Hash)] }
      held.each do |owner, list|
        list.each do |it|
          strings(it['revealsFacts']).select { |f| d.cells.key?(f) && !opening_facts(d).include?(f) }.each do |f|
            slot = (d.clues[d.cells[f]['clue']] || {})['slot']
            others = d.cells.values.filter_map { |c| c['suspect'] if (d.clues[c['clue']] || {})['slot'] == slot }.uniq - [owner]
            bare = others.reject { |s| Array(held[s]).any? { |x| x['type'] == it['type'] } }
            if bare.any?
              issues << err("DL32: item '#{it['id']}' (#{it['type']}) reveals '#{f}' but #{bare.join(', ')} hold no #{it['type']}: " \
                            "the only #{it['type']} names its holder")
              next
            end
            comps = others.flat_map { |s| held[s].select { |x| x['type'] == it['type'] } }
            label = d.clues[d.cells[f]['clue']].to_h['label'].to_s.downcase.split(/\W+/)
            word = it['name'].to_s.downcase.split(/\W+/).find do |w|
              label.include?(w) && comps.any? { |x| !x['name'].to_s.downcase.split(/\W+/).include?(w) }
            end
            issues << dl32_issue(d, "DL32: item '#{it['id']}' is named '#{it['name']}', which differs from its comparables by '#{word}'") if word
          end
        end
      end
      issues
    end

    # ---- the gate_splits? mirrors (§5.14 "Mirrors") --------------------------------------------------------

    SERVER_FIXED = %w[deduction_closed deduction_wrong_calls deduction_missed deduction_right deduction_solved].freeze
    # twin of DeductionCase::FINALE_SERVER_GLOBALS (PQ S7a)
    FINALE_SERVER_GLOBALS = %w[pq_all_revealed pq_finale_tier pq_altar_waves pq_wrong_kos].freeze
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
      # Personal quests (DeductionCase.deduction_global_names_in): per-quest handed/revealed, then the gate pair.
      quests = config['quests'].is_a?(Hash) ? config['quests'] : {}
      if quests.any?
        quests.each_key { |s| globals.push("pq_#{s}_handed", "pq_#{s}_revealed") }
        globals.push('pq_gate_count', 'pq_seal', 'pq_finale', 'pq_wrong_ko_finale', *FINALE_SERVER_GLOBALS)
        fg = config.dig('accusation', 'finaleGlobals')
        fg.each_key { |k| globals << k.to_s } if fg.is_a?(Hash)
        quests.each_key { |s| globals.push("pq_#{s}_beaten", "pq_#{s}_wronged") }
        # B2: a cultist's hand-in and a lost fight
        quests.each_key { |s| globals.push("pq_#{s}_helped", "pq_#{s}_lost") }
        # Relic quests (RelicQuests.wants_global_names_in): the wanted relic's clue id, written by deduction/quest_ask
        if config.dig('topicClues', 'relics').is_a?(Hash)
          Array(config['suspects']).grep(String).uniq.each do |s|
            globals.push("pq_#{s}_wants", "pq_#{s}_taken", "pq_#{s}_ready") if quests[s].is_a?(Hash) && quests[s]['relic'] == true
          end
        end
      end
      actions.each { |a| globals << a['key'] if a['type'] == 'set_global' && text?(a['key']) }
      # EH1 revolver (DeductionAccusation.shot_rounds_global): the rounds count, written only by the shot route
      rounds = config['shot'].is_a?(Hash) ? config['shot']['roundsGlobal'] : nil
      globals << rounds if rounds.is_a?(String) && rounds.match?(/\A[A-Za-z][A-Za-z0-9_]{0,63}\z/)
      # Clues by topic (plan B 5.7): the engine-set ink values (DeductionCase.deduction_global_names_in's twin)
      globals.concat(BreakEscape::TopicClues.ink_var_names(json))
      globals.concat(ValidateSocial::Influence.server_globals(json))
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
      (config['quests'].is_a?(Hash) ? config['quests'] : {}).each_value do |q|
        lists.push(q['reward'], q['onReveal'], q['onBeaten'], q['onWronged']) if q.is_a?(Hash)
      end
      if config['accusation'].is_a?(Hash)
        acc = config['accusation']
        og = acc['onGoBelow'].is_a?(Hash) ? acc['onGoBelow'] : {}
        lists.push(acc['onLost'], og['always'], og['perStanding'], og['perAltar'])
        (og['byTier'].is_a?(Hash) ? og['byTier'] : {}).each_value { |l| lists << l }
      end
      lists.grep(Array)
    end

    # ==== P10-C2b: the lints that derive sets or parse ink ======================================================

    PLACED_VIAS = %w[object trigger timer].freeze

    # ---- DL7: a fadable fact keeps a route the fade cannot close (§4.2, §5.14) -------------------------------

    def self.dl7(d)
      issues = []
      d.cells.each do |f, cell|
        routes = Array(cell['routes']).grep(Hash)
        issues.concat(dl7_fade(d, f, routes)) if d.fadable.include?(f)
        routes.each { |r| closed_by_list(r).each { |g| issues.concat(dl7_gate(d, f, r, g)) } }
        routes.each { |r| issues.concat(dl7_closed_text(d, f, r)) }
      end
      issues
    end

    # A route's closedText shows only once the route has closed: on a route that can never close it is dead text.
    def self.dl7_closed_text(d, fact, route)
      return [] unless route.key?('closedText')
      return [err("DL7: route #{route['via']} '#{route['id']}' of fact '#{fact}' has a closedText that is not a non-empty string")] unless text?(route['closedText'])

      talk = route['via'] == 'npc' && d.hash_at('stakes')['wrongNameClosesTalk'] == true && d.suspects.include?(route['id'])
      return [] if closed_by_list(route).any? || talk

      [warn_("DL7: route #{route['via']} '#{route['id']}' of fact '#{fact}' has a closedText but can never close " \
             '(no closedBy, and not an npc route under stakes.wrongNameClosesTalk): the text is never shown')]
    end

    def self.dl7_fade(d, fact, routes)
      faded = "deduction_faded_#{fact}"
      issues = []
      issues << err("DL7: fact '#{fact}' can be destroyed but '#{faded}' is not declared as false") unless d.ctx.own_globals[faded] == false
      closed = routes.select { |r| closed_by_list(r).include?(faded) }
      open = routes.select { |r| closed_by_list(r).empty? }
      issues << err("DL7: fact '#{fact}' can be destroyed but no route is closedBy '#{faded}'") if closed.empty?
      issues << err("DL7: fact '#{fact}' can be destroyed but has no other route") if open.empty?
      open.each do |r|
        next unless closed.any? { |c| c['via'] == r['via'] && c['id'] == r['id'] }

        issues << err("DL7: route #{r['via']} '#{r['id']}' of fact '#{fact}' is both closedBy '#{faded}' and open: " \
                      'the route that survives the fade must be another source')
      end
      issues
    end

    # A route's `closedBy` as a list of global names: a string, or a list of up to four (any one true closes it)
    def self.closed_by_list(route)
      cb = route['closedBy']
      return [cb] if text?(cb)

      cb.is_a?(Array) ? cb.select { |g| text?(g) } : []
    end

    # A closedBy route is gated on each of its globals: a trigger's or timer's condition names it, an NPC's ink tests it
    def self.dl7_gate(d, fact, route, g = closed_by_list(route).first)
      via = route['via']
      id = route['id']
      issues = []
      unless g == "deduction_faded_#{fact}" || [true, false].include?(d.ctx.own_globals[g])
        issues << err("DL7: route #{via} '#{id}' of fact '#{fact}' is closedBy '#{g}', which is not declared as a bool")
      end
      e = Regexp.escape(g.to_s)
      # the gate must close when g is set: a `!g` / `g === false` / `g !== true` term, or `{not g` / `{!g` in ink
      closes_js = /(?:!\s*(?:globalVars\.)?#{e}\b|\b#{e}\s*(?:===?\s*false|!==?\s*true)\b)/
      closes_ink = /\{[^}]*(?:\bnot\s+#{e}\b|!\s*#{e}\b|\b#{e}\s*(?:==\s*false|!=\s*true)\b)/
      case via
      when 'trigger', 'timer'
        source = route_source(d, via, id)
        if source && !source['condition'].to_s.match?(closes_js)
          issues << err("DL7: route #{via} '#{id}' of fact '#{fact}' is closedBy '#{g}' but its condition does not name it " \
                        "as a closing term (!globalVars.#{g})")
        end
      when 'npc'
        npc = route_source(d, via, id)
        if npc && !story_source(d, npc['storyPath']).match?(closes_ink)
          issues << err("DL7: route npc '#{id}' of fact '#{fact}' is closedBy '#{g}' but its ink tests it in no condition " \
                        "that closes ({not #{g}})")
        end
      when 'object'
        issues << warn_("DL7: route object '#{id}' of fact '#{fact}' is closedBy '#{g}', which cannot be traced: gate it with a trigger")
      end
      issues
    end

    # ---- *room of a route*, read through the ink sources --------------------------------------------------

    # The port judges a gift from the ink source (a bare `#give_item` hands nothing over, as chat-helpers.js
    # refuses it; `#give_npc_inventory_items` is a hand-over)
    def self.story_texts(d)
      d.memo[:story_texts] ||= ->(npc) { [story_source(d, npc['storyPath'])] }
    end

    # The room of a route (a room id, ROUTES::NONE for a KO drop, or nil when unknown)
    def self.route_room(d, route)
      ROUTES.room_of(d.json, route, story_texts: story_texts(d))
    end

    # ---- DL14 (C2b's part): ⚠️ a favour whose room also holds another route to that suspect's cells ---------

    def self.dl14_favour_rooms(d)
      return [] unless d.favour_cells?

      d.errand_favours.filter_map do |s, f|
        next unless f.is_a?(Hash) && text?(f['room'])

        shared = d.cells.select { |_, c| c['suspect'] == s }.keys.select do |fact|
          d.routes_of(fact).any? { |r| r['via'] != 'favour' && route_room(d, r) == f['room'] }
        end
        next if shared.empty?

        warn_("DL14: favour of '#{s}' sends the player to '#{f['room']}', which already holds a route to their cells " \
              "(#{shared.join(', ')}): the errand is no detour")
      end
    end

    # ---- the ink structure DL12's *close knot* reads ---------------------------------------------------------

    VERDICT_TAG = /#\s*verdict\s*:\s*(\w+)(?:\s*:\s*([\w-]+))?/.freeze
    CLOSE_TAG = /#\s*verdict_close\b/.freeze

    # One story's source lines with their knot and the choices open around them:
    # { lines: [{ text, knot, open }], choices: [{ knot, depth, text, parent, lines }] }. Knots and stitches are
    # both "knots" here (a divert names a stitch by its last segment); `{ … }` blocks never close a choice.
    def self.ink_structure(d, story_path)
      d.memo[:ink_structure] ||= {}
      d.memo[:ink_structure][story_path] ||= begin
        src = ValidateSocial.ink_source_path(d.ctx.repo_root, story_path)
        raw = src && File.exist?(src) ? ValidateSocial.ink_files(src).flat_map { |f| ValidateSocial.ink_lines(f).map(&:first) } : []
        parse_ink(raw)
      end
    end

    def self.parse_ink(raw)
      out = { lines: [], choices: [] }
      knot = nil
      open = []
      block = 0
      heads = []
      raw.each do |l|
        line = Pretext.strip_comment(l).strip
        if block.zero? && (m = line.match(/\A=+\s*(?:function\s+)?(\w+)/))
          knot = m[1]
          open = []
          next
        end
        if block.zero? && (m = line.match(/\A((?:[*+]\s*)+)(.*)\z/))
          depth = m[1].count('*+')
          open = open.reject { |c| c[:depth] >= depth }
          c = { knot: knot, depth: depth, text: choice_text(m[2]), parent: open.last, lines: [], cond: choice_cond(m[2]),
                star: m[1].lstrip.start_with?('*') }
          out[:choices] << c
          open += [c]
        elsif block.zero? && (m = line.match(/\A((?:-(?!>)\s*)+)/))
          open = open.reject { |c| c[:depth] >= m[1].count('-') }
        end
        open.each { |c| c[:lines] << line }
        # every `{ <cond>: ...` head on the line, closed or not: a one-line gate ({ x: -> leave }, {x: A|B})
        inline = line.scan(/\{\s*([^{}:|]+?)\s*:/).flatten.map(&:strip).reject { |c| c.start_with?('-') }
        out[:lines] << { text: line, knot: knot, open: open, blocks: heads.dup, inline: inline }
        after = [block + line.count('{') - line.count('}'), 0].max
        (after - block).times { heads << line[/\{([^{}:]*):?/, 1].to_s.strip } if after > block
        heads.pop(block - after) if after < block
        block = after
      end
      out
    end

    # A choice's leading `{condition}`s, joined ('' when it has none)
    def self.choice_cond(rest)
      t = rest.sub(/\A\(\w+\)\s*/, '')
      conds = []
      while (m = t.match(/\A\{([^}]*)\}\s*/))
        conds << m[1]
        t = m.post_match
      end
      conds.join(' and ')
    end

    # The words of a choice line after its markers: label, leading conditions and brackets removed
    def self.choice_text(rest)
      t = rest.sub(/\A\(\w+\)\s*/, '')
      t = t.sub(/\A\{[^}]*\}\s*/, '') while t.start_with?('{')
      t.sub(/->.*\z/, '').sub(/#.*\z/, '').delete('[]').strip
    end

    def self.siblings(structure, choice)
      structure[:choices].select { |c| c[:knot] == choice[:knot] && c[:depth] == choice[:depth] && c[:parent].equal?(choice[:parent]) }
    end

    def self.not_yet?(structure, choice)
      siblings(structure, choice).any? { |c| c[:text].start_with?('Not yet') }
    end

    # *A close knot* (§8): the close line sits in a choice body with a "Not yet" sibling, or in a knot reached only
    # through choices that divert to it directly, each with a "Not yet" sibling
    def self.close_warned?(structure, entry)
      return not_yet?(structure, entry[:open].last) if entry[:open].any?

      to_knot = /->\s*(?:\w+\.)?#{Regexp.escape(entry[:knot].to_s)}\b(?!\.)/
      by_choice = structure[:choices].select { |c| c[:lines].any? { |l| l.match?(to_knot) } }
      bare = structure[:lines].any? { |l| l[:open].empty? && l[:text].match?(to_knot) }
      by_choice.any? && !bare && by_choice.all? { |c| not_yet?(structure, c) }
    end

    # Every story the scenario loads, once: [storyPath, npc]
    def self.stories(d)
      d.npcs.select { |n| text?(n['storyPath']) }.uniq { |n| n['storyPath'] }.map { |n| [n['storyPath'], n] }
    end

    # The NPC ids whose story is this storyPath
    def self.story_owners(d, path)
      d.npcs.select { |n| n['storyPath'] == path }.map { |n| n['id'] }
    end

    # ---- *free* ink lines (§8 "Freely"): reachable with no choice condition and no conditional block around them -

    DIVERT = /->\s*([\w.]+)/.freeze
    THREAD_OR_DIVERT = /(?:->|<-)\s*([\w.]+)/.freeze

    # The knots the engine opens on an NPC with no gate: its currentKnot, and a mapping's knot (or startKnot) when
    # the mapping has no condition and fires at load
    def self.entry_knots(npc)
      return Set[] unless npc.is_a?(Hash)

      out = Set[]
      out << npc['currentKnot'] if npc['currentKnot'].is_a?(String)
      Array(npc['eventMappings']).grep(Hash).each do |m|
        next unless m['eventPattern'] == 'game_loaded' && !text?(m['condition'])

        [m['knot'], m['startKnot']].grep(String).each { |k| out << k }
      end
      out
    end
    SAID_META = /\A(?:~|VAR\b|CONST\b|LIST\b|EXTERNAL\b|INCLUDE\b|#|->|<-|=|TODO:)/.freeze

    # The line entries of a story that are free under ok (a callable on a condition's text: true when it does not
    # gate). A knot is free when nothing diverts to it (an entry point) or a free line diverts to it; a line is free
    # in a free knot when every choice it sits under and every block around it has a condition ok accepts.
    #
    # The story's entry points are its root, a `start` knot, the NPC's currentKnot and a knot an eventMapping with no
    # condition opens on game_loaded. Any other knot nothing diverts to (one a gated mapping opens, a debrief knot) is
    # reached through a gate, so it is not free. A thread (`<- knot`) counts as a divert.
    def self.free_lines(structure, ok, npc = nil)
      line_ok = ->(e) { e[:open].all? { |c| c[:cond].to_s.empty? || ok.call(c[:cond]) } && e[:blocks].all? { |h| ok.call(h) } }
      targets = ->(e) { e[:text].scan(THREAD_OR_DIVERT).flatten.map { |t| t.split('.').last } - %w[DONE END] }
      free = Set[nil, 'start'] | entry_knots(npc)
      loop do
        more = structure[:lines].select { |e| free.include?(e[:knot]) && line_ok.call(e) }.flat_map { |e| targets.call(e) }
        break if (more.to_set - free).empty?

        free.merge(more)
      end
      structure[:lines].select { |e| free.include?(e[:knot]) && line_ok.call(e) }
    end

    # The words a source line shows (tags, diverts, glue, prints and inline conditionals dropped); nil for a meta line
    def self.said_text(line)
      return nil if line.match?(SAID_META)

      t = line.sub(/\A(?:[*+\-]\s*)+(?:\(\w+\)\s*)?/, '')
      t = t.gsub(/\{[^{}]*\}/, ' ') while t.match?(/\{[^{}]*\}/)
      t.sub(/(?<!\\)#.*\z/, '').gsub(/->\s*[\w.]+/, ' ').gsub('<>', ' ').delete('[]')
    end

    def self.npc_structure(d, npc)
      text?(npc['storyPath']) ? ink_structure(d, npc['storyPath']) : { lines: [], choices: [] }
    end

    STRICT = ->(_cond) { false }

    # ---- *opening rooms*, *a code given freely* and *opening facts* (§8 derived sets, DL8) -------------------------

    def self.code_in?(text, code)
      text.to_s.match?(/(?<![[:alnum:]])#{Regexp.escape(code)}(?![[:alnum:]])/)
    end

    def self.lock_of(h)
      h['locked'] == true ? [h['lockType'].to_s, h['requires'], h['pickable'] != false] : nil
    end

    # The parent container of each object or item id (contents nested under a room object)
    def self.container_parents(d)
      d.memo[:parents] ||= begin
        out = {}
        walk = lambda do |o|
          Array(o['contents']).grep(Hash).each do |c|
            out[c['id']] = o if c['id']
            walk.call(c)
          end
        end
        ValidateSocial.rooms(d.json).each_value { |r| Array(r['objects']).grep(Hash).each { |o| walk.call(o) } }
        out
      end
    end

    # The outermost container around an id that is not open from the start (nil when none)
    def self.closed_container(d, id, open_ids)
      found = nil
      c = container_parents(d)[id]
      while c
        found = c if lock_of(c) && !open_ids.include?(c['id'])
        c = container_parents(d)[c['id']]
      end
      found
    end

    def self.room_npc_list(room)
      Array(room['npcs']).grep(Hash)
    end

    # Opening rooms by breadth-first over doors open from the start, with the containers open from the start;
    # { rooms:, open_ids: (containers open from the start), warnings: }
    # pick: true is DL46's walk, where a lockpick in the start inventory opens every key lock
    def self.opening(d, pick: false)
      d.memo[pick ? :pick_opening : :opening] ||= begin
        rooms = ValidateSocial.rooms(d.json)
        start = d.json['startRoom'].to_s
        state = { rooms: Set[start], open_ids: Set.new, warnings: [], pick: pick }
        loop do
          before = [state[:rooms].size, state[:open_ids].size]
          opening_pass(d, rooms, state)
          break if before == [state[:rooms].size, state[:open_ids].size]
        end
        state
      end
    end

    def self.opening_pass(d, rooms, state)
      have = opening_items(d, rooms, state)
      npcs = state[:rooms].flat_map { |r| room_npc_list(rooms[r] || {}) }
      state[:rooms].to_a.each do |rid|
        each_container(rooms[rid] || {}, state[:open_ids]) do |c|
          state[:open_ids] << c['id'] if lock_of(c).nil? || lock_open?(d, lock_of(c), have, npcs, state)
        end
        conns = (rooms[rid] || {})['connections']
        (conns.is_a?(Hash) ? conns.values.flatten : []).map(&:to_s).each do |dest|
          next if state[:rooms].include?(dest) || !rooms.key?(dest)

          lock = lock_of(rooms[dest])
          state[:rooms] << dest if lock.nil? || lock_open?(d, lock, have, npcs, state) || npc_unlocks?(d, dest, npcs, state)
        end
      end
    end

    # Containers in a room whose parents are all open (room objects and nested containers)
    # A container inside an open container counts once its parent is in open_ids (the next pass reaches it).
    def self.each_container(room, open_ids = Set.new, &block)
      walk = lambda do |o|
        return unless o.is_a?(Hash)

        block.call(o) if o.key?('contents') || lock_of(o)
        return if lock_of(o) && !open_ids.include?(o['id'])

        Array(o['contents']).each { |c| walk.call(c) }
      end
      Array(room['objects']).each { |o| walk.call(o) }
    end

    # Items the player can hold at once: start items, loose items in opening rooms (room objects and the contents of
    # open containers), and items an opening-room NPC gives on a free line
    def self.opening_items(d, rooms, state)
      have = Array(d.json['startItemsInInventory']).grep(Hash)
      state[:rooms].each do |r|
        Array((rooms[r] || {})['objects']).grep(Hash).each { |o| have.concat(loose(o, state[:open_ids])) }
      end
      state[:rooms].flat_map { |r| room_npc_list(rooms[r] || {}) }.each { |n| have.concat(freely_given(d, n)) }
      have
    end

    def self.loose(obj, open_ids)
      out = [obj]
      return out if lock_of(obj) && !open_ids.include?(obj['id'])

      Array(obj['contents']).grep(Hash).each { |c| out.concat(loose(c, open_ids)) }
      out
    end

    # The itemsHeld entries an NPC's free `#give_item` / `#give_npc_inventory_items` lines hand over
    def self.freely_given(d, npc)
      held = Array(npc['itemsHeld']).grep(Hash)
      free_lines(npc_structure(d, npc), STRICT, npc).flat_map do |e|
        given = e[:text].scan(ROUTES::GIVE_ITEM_RE).filter_map { |(p)| ROUTES.given_entry(held, p) }
        e[:text].scan(ROUTES::GIVE_INVENTORY_RE).each do |(p)|
          types = p.to_s.split(',').map(&:strip).reject(&:empty?)
          given.concat(held.select { |i| types.empty? || types.include?(i['type']) })
        end
        given
      end
    end

    def self.lock_open?(d, lock, have, npcs, state)
      type, req, pickable = lock
      return true if state[:pick] && key_lock?(type) && pickable != false
      if %w[pin password].include?(type)
        return false if req.nil? || req.to_s.empty?

        return code_given?(d, req.to_s, have, npcs)
      end
      keys = (req.is_a?(Array) ? req : [req]).map(&:to_s).reject(&:empty?)
      return false if keys.empty?

      have.any? { |i| (%w[id key_id card_id].map { |k| i[k]&.to_s } & keys).any? }
    end

    # *A code given freely*: in a loose object's text or observations, or on a free line an opening-room NPC says
    def self.code_given?(d, code, have, npcs)
      return true if have.any? { |o| [o['text'], o['observations']].grep(String).any? { |t| code_in?(t, code) } }

      npcs.any? do |n|
        free_lines(npc_structure(d, n), STRICT, n).any? { |e| code_in?(said_text(e[:text]), code) }
      end
    end

    # A free `#unlock_door:<room>` of an opening-room NPC opens the door when its unlockable lists the room
    def self.npc_unlocks?(d, dest, npcs, state)
      npcs.any? do |n|
        next false unless free_lines(npc_structure(d, n), STRICT, n).any? { |e| e[:text].match?(/#\s*unlock_door\s*:\s*#{Regexp.escape(dest)}\b/) }
        next true if strings(n['unlockable']).include?(dest)

        msg = "DL8: NPC '#{n['id']}' unlocks '#{dest}' but its unlockable does not list it"
        state[:warnings] << warn_(msg) unless state[:warnings].include?(warn_(msg))
        false
      end
    end

    # Object types whose own lock (a PIN, password or login) guards what the player reads on them (X11)
    DEVICE_TYPES = %w[phone pc laptop tablet workstation].freeze

    # A locked phone or PC that an object route names is itself closed unless it is open from the start (its code
    # given freely); a container around it still wins as the outermost closed place
    def self.closed_device(d, id, open_ids)
      obj = room_objects(d).find { |o| o['id'] == id }
      return nil unless obj && DEVICE_TYPES.include?(obj['type'].to_s) && lock_of(obj)

      open_ids.include?(obj['id']) ? nil : obj
    end

    # The place a route's source sits: [room or ROUTES::NONE or nil, closed container or nil]. A trigger whose
    # `where` names an item, card or object (scenario-triggers.js matchesWhere against the event payload) sits
    # where that thing is reachable: the more closed of the route's room and the thing's own place.
    def self.route_place(d, route, open_ids, rooms = opening(d)[:rooms])
      room = route_room(d, route)
      id = route['id'] if route['via'] == 'object'
      if route['via'] == 'trigger'
        src = route_source(d, 'trigger', route['id'])
        where = src.is_a?(Hash) && src['where'].is_a?(Hash) ? src['where'] : {}
        need = needed_place(d, where, open_ids, rooms)
        return need if need && !open_place?(need, rooms)

        id = where['itemId'] || where['objectId'] unless need
      end
      box = id && closed_container(d, id, open_ids)
      box ||= closed_device(d, id, open_ids) if route['via'] == 'object'
      [room, box]
    end

    def self.open_place?(place, rooms)
      place[0].is_a?(String) && place[1].nil? && rooms.include?(place[0])
    end

    # `where` keys the trigger engine matches against the thing an event names (item_picked_up's itemId and
    # itemType, card_emulated's cardId, an object's objectId) and the field of the item each one reads
    ITEM_KEYS = { 'itemId' => 'id', 'objectId' => 'id', 'itemType' => 'type', 'cardId' => 'card_id' }.freeze

    # The most open place of the thing a trigger's `where` needs: [room, closed container or nil] (a start item is
    # [startRoom, nil]). nil when `where` names no item, card or object, or nothing in the scenario matches it
    def self.needed_place(d, where, open_ids, rooms)
      keys = ITEM_KEYS.keys & where.keys
      return nil if keys.empty?

      places = item_sources(d).select { |item, _, _| keys.all? { |k| item[ITEM_KEYS[k]] == where[k] } }.map do |_, rid, chain|
        [rid, chain.find { |c| lock_of(c) && !open_ids.include?(c['id']) }]
      end
      places.concat(clone_sources(d, where['cardId'])) if keys == ['cardId']
      return nil if places.empty?

      places.min_by do |p|
        next 3 unless p[0].is_a?(String)

        rooms.include?(p[0]) ? (p[1] ? 1 : 0) : 2
      end
    end

    # Every item the player might hold: [item, its room (startRoom for a start item; ROUTES::NONE for an NPC-held
    # item the NPC's story never hands over), the containers around it, outermost first]
    def self.item_sources(d)
      d.memo[:item_sources] ||= begin
        out = Array(d.json['startItemsInInventory']).grep(Hash).map { |i| [i, d.json['startRoom'].to_s, []] }
        walk = lambda do |o, rid, chain|
          return unless o.is_a?(Hash)

          out << [o, rid, chain]
          Array(o['contents']).each { |c| walk.call(c, rid, chain + [o]) }
        end
        ValidateSocial.rooms(d.json).each { |rid, r| Array(r['objects']).each { |o| walk.call(o, rid, []) } }
        ROUTES.each_held_item(d.json) do |rid, npc, top, item|
          out << [item, ROUTES.hands_over?(npc, top, story_texts: story_texts(d)) ? rid : ROUTES::NONE, []]
        end
        out
      end
    end

    # A card cloned from an NPC (chat-helpers.js clone_keycard: the NPC's rfidCard, an RFID cloner held, a
    # `#clone_keycard:<card_id>` line): [the NPC's room, nil] for a free line with a cloner held from the opening,
    # else [ROUTES::NONE, nil]
    def self.clone_sources(d, card_id)
      ValidateSocial.rooms(d.json).flat_map do |rid, r|
        room_npc_list(r).select { |n| n['rfidCard'].is_a?(Hash) && n['rfidCard']['card_id'] == card_id }.map do |n|
          free = free_lines(npc_structure(d, n), STRICT, n).any? { |e| e[:text].match?(/#\s*clone_keycard\s*:\s*#{Regexp.escape(card_id.to_s)}\b/) }
          [free && opening_cloner?(d, pick: d.memo[:walking_pick] == true) ? rid : ROUTES::NONE, nil]
        end
      end
    end

    def self.opening_cloner?(d, pick: false)
      d.memo.fetch(pick ? :pick_opening_cloner : :opening_cloner) do
        d.memo[pick ? :pick_opening_cloner : :opening_cloner] =
          opening_items(d, ValidateSocial.rooms(d.json), opening(d, pick: pick)).any? { |i| i['type'] == 'rfid_cloner' }
      end
    end

    # Whether an npc route's #grant_fact of f is reached through conditions on f's own se_intel global and the
    # witness's own influence, questions or wary variables only
    def self.npc_grant_open?(d, fact, npc_id)
      npc = d.npcs.find { |n| n['id'] == npc_id }
      return false unless npc

      ch = (d.social['characters'].is_a?(Hash) && d.social['characters'][npc_id]) || {}
      own = ["se_intel_#{fact}", "#{npc_id}_questions", "#{npc_id}_wary", ch.dig('influence', 'global')].grep(String)
      ok = ->(cond) { (cond.scan(/[A-Za-z_]\w*/) - %w[not and or true false] - own).empty? }
      free_lines(npc_structure(d, npc), ok, npc).any? { |e| e[:text].match?(/#\s*grant_fact\s*:\s*#{Regexp.escape(fact)}\b/) }
    end

    # Facts that a set of places opens: a route counts when its room is one of rooms and its source is in no closed
    # container, or its source is in one of the containers named; favour routes only once their unlockFact is held
    def self.facts_at(d, rooms, containers = [], pick: false)
      open_ids = opening(d, pick: pick)[:open_ids]
      # clone_sources reads this: in the pick walk a cloner inside a pick-opened container counts (M2)
      was = d.memo[:walking_pick]
      d.memo[:walking_pick] = pick
      held = Set.new
      # m7: a mailbox a held cell opens can hold a favour's unlockFact or grant a cell that opens a route, so the route
      # walk and the mailbox walk repeat until neither adds a cell (a fixed point)
      loop do
        before = held.size
        [false, true].each do |favours|
          d.cells.each_key do |f|
            next if held.include?(f)

            held << f if d.routes_of(f).any? { |r| route_opens?(d, f, r, rooms, containers, open_ids, favours ? held : nil) }
          end
        end
        onearn_mail_facts(d, held)
        lure_mail_facts(d, held, rooms, containers, open_ids)
        break if held.size == before
      end
      held
    ensure
      d.memo[:walking_pick] = was
    end

    # DL8 walk (F-002): a held cell whose onEarn sets a global that is an account's `unlockedBy` opens that account's
    # mailbox, so the cells its messages' highlights grant count as reached. Repeats until nothing new. A fact is
    # reached only once held, so a fact granted by the mailbox it opens is never a route to itself.
    def self.onearn_mail_facts(d, held)
      mc = d.social['mailClient'].is_a?(Hash) ? d.social['mailClient'] : {}
      accounts = Array(mc['accounts']).grep(Hash)
      messages = Array(mc['seededMessages']).grep(Hash)
      loop do
        opened = held.flat_map do |f|
          Array(d.hash_at('onEarn')[f]).grep(Hash).select { |a| a['type'] == 'set_global' && a['value'] != false }.map { |a| a['key'] }
        end
        boxes = accounts.select { |a| opened.include?(a['unlockedBy']) }.map { |a| a['mailbox'] }
        grants = messages.select { |m| boxes.include?(m['mailbox']) }.flat_map { |m| Array(m['highlights']).grep(Hash).map { |h| h['grants'] } }
        fresh = grants.select { |g| g.is_a?(String) && d.cells.key?(g) && !held.include?(g) }
        break held if fresh.empty?

        held.merge(fresh)
      end
    end

    # DL8 walk (lure judge port, LJ-03): the non-cell intel the lures need, held cautiously. A `serverJudge` target is
    # landable once its requiresIntelToAttempt facts and at least minDistinct of its distinctive providers are held (the
    # walk assumes the player picks the right pretext); a landable lure writes its outcome.serverGrant globals, which open
    # the accounts they gate, so the cells those mailboxes' highlights grant join `held`. Intel counts as held when:
    #   - a highlight in a mailbox of a `given` account whose terminal sits in one of `rooms` grants it (so does a
    #     mailbox a held cell's onEarn, or a landed lure, opens); or
    #   - an item_picked_up trigger grants it for an item that is loose in `rooms` or in one of `containers`.
    # Held cells count as held intel too. Does nothing when no target is serverJudge. Records the landed lures in
    # d.memo[:lures_landable] (by rooms) so DL8's message can name them.
    def self.lure_mail_facts(d, held, rooms, containers, open_ids)
      lures = Array(d.social['phishTargets']).grep(Hash).select { |t| t['serverJudge'] == true }
      return held if lures.empty?

      mc = d.social['mailClient'].is_a?(Hash) ? d.social['mailClient'] : {}
      accounts = Array(mc['accounts']).grep(Hash)
      messages = Array(mc['seededMessages']).grep(Hash)
      boxes = given_boxes_at(d, accounts, rooms, open_ids)
      globals = Set.new
      landed = Set.new
      loop do
        globals.merge(Array(held.to_a).flat_map { |f| Array(d.hash_at('onEarn')[f]).grep(Hash).select { |a| a['type'] == 'set_global' && a['value'] != false }.map { |a| a['key'] } })
        boxes.merge(accounts.select { |a| globals.include?(a['unlockedBy']) }.map { |a| a['mailbox'] || a['id'] })
        intel = held.dup.merge(mail_grants(messages, boxes)).merge(pickup_grants(d, rooms, containers, open_ids))
        before = [boxes.size, landed.size, held.size]
        lures.each do |t|
          next unless lure_landable?(d, t, intel)

          landed << t['id']
          Array(t.dig('outcome', 'serverGrant')).grep(Hash).each { |r| globals << r['key'] if r['type'] == 'set_global' && r['value'] != false }
        end
        boxes.merge(accounts.select { |a| globals.include?(a['unlockedBy']) }.map { |a| a['mailbox'] || a['id'] })
        held.merge(mail_grants(messages, boxes).select { |g| d.cells.key?(g) })
        break if before == [boxes.size, landed.size, held.size]
      end
      # DL8's note reads this by rooms; the pick walk (DL46) must not write into it (m-2)
      ((d.memo[:lures_landable] ||= {})[rooms.to_a.sort] ||= Set.new).merge(landed) unless d.memo[:walking_pick]
      held
    end

    # Mailboxes of `given` accounts that a mail_terminal in one of `rooms` (not in a closed container) offers
    def self.given_boxes_at(d, accounts, rooms, open_ids)
      ids = item_sources(d).flat_map do |item, rid, chain|
        next [] unless item['type'] == 'mail_terminal' && rooms.include?(rid)
        next [] if chain.any? { |c| lock_of(c) && !open_ids.include?(c['id']) }

        Array(item.dig('minigameData', 'accountIds'))
      end
      Set.new(accounts.select { |a| a['kind'] == 'given' && ids.include?(a['id']) }.map { |a| a['mailbox'] || a['id'] })
    end

    # Fact ids (cells or not) the highlights of the messages in `boxes` grant
    def self.mail_grants(messages, boxes)
      messages.select { |m| boxes.include?(m['mailbox']) }.flat_map { |m| Array(m['highlights']).grep(Hash).map { |h| h['grants'] } }.grep(String)
    end

    # Fact ids an item_picked_up trigger grants for an item that is loose in `rooms` or inside one of `containers`
    def self.pickup_grants(d, rooms, containers, open_ids)
      Array(d.json['triggers']).grep(Hash).flat_map do |tr|
        next [] unless tr['on'].to_s.start_with?('item_picked_up') && tr['where'].is_a?(Hash)

        place = needed_place(d, tr['where'], open_ids, rooms)
        next [] unless place && place[0].is_a?(String) && rooms.include?(place[0])
        next [] if place[1] && !containers.include?(place[1]['id'])

        Array(tr['actions']).grep(Hash).select { |a| a['type'] == 'grant_fact' }.map { |a| a['fact'] }.grep(String)
      end
    end

    def self.lure_landable?(d, target, intel)
      return false unless Array(target['requiresIntelToAttempt']).all? { |f| intel.include?(f) }

      p = target['primedFor'].is_a?(Hash) ? target['primedFor'] : {}
      implied = Array(target.dig('templateSets', 'pretext')).flat_map { |id| Array(d.social.dig('templates', id)&.[]('implies')).grep(Hash).map { |i| i['value'] } }
      held_values = intel.flat_map { |f| Array(d.intel_facts.dig(f, 'provides')).grep(Hash).map { |pv| pv['value'] } }
      need = p['minDistinct'].is_a?(Integer) && p['minDistinct'].positive? ? p['minDistinct'] : 1
      Array(p['distinctiveValues']).count { |v| implied.include?(v) || held_values.include?(v) } >= need
    end

    # An `ops` route is never counted open here: route_place and route_room give it no room, so the opening walk
    # (DL8) leaves its fact out. That is the safe direction: it can only under-count what a player holds at the start,
    # never decide a suspect early, and an ops cell is earned by playing scan, check and use in order, not by walking.
    def self.route_opens?(d, fact, route, rooms, containers, open_ids, held)
      if route['via'] == 'favour'
        return false unless d.favour_cells?

        fav = d.hash_at('favours')[route['id']] || {}
        return held && held.include?(fav['unlockFact']) && rooms.include?(route_room(d, route))
      end
      # A mail route opens by the mailbox walks (onearn_mail_facts, lure_mail_facts) when its mailbox is gated (an
      # account `unlockedBy`, an owner's onEarn, a lure), so its `room` alone never opens it. An ungated `given`
      # mailbox whose terminal is in an opening room is open from the start: the route counts when a highlight in
      # such a mailbox grants the fact.
      if route['via'] == 'mail'
        mc = d.social['mailClient'].is_a?(Hash) ? d.social['mailClient'] : {}
        boxes = given_boxes_at(d, Array(mc['accounts']).grep(Hash).reject { |a| a['unlockedBy'] }, rooms, open_ids)
        return mail_grants(Array(mc['seededMessages']).grep(Hash), boxes).include?(fact)
      end

      room, box = route_place(d, route, open_ids, rooms)
      return false unless room.is_a?(String)
      return containers.include?(box['id']) if box
      return false unless rooms.include?(room)
      return npc_grant_open?(d, fact, route['id']) if route['via'] == 'npc'

      true
    end

    def self.opening_facts(d, pick: false)
      d.memo[pick ? :pick_opening_facts : :opening_facts] ||= facts_at(d, opening(d, pick: pick)[:rooms], [], pick: pick)
    end

    # ---- DL46: a lockpick opens no more of the case than the recorded baseline ------------------------------------

    # A key lock: lockType "key", or locked with no lockType (the server treats it as key, game.rb:5158-5164). Every
    # other lockType (pin, password, rfid, flag, combination, cryptex, biometric, bluetooth, ble) refuses a lockpick
    # (UNLOCK_METHODS_BY_LOCK_TYPE), so a clue cell behind one stays closed to the pick. So does a key lock marked
    # `pickable: false` (the Personal Quests flag, engine packet E-NP).
    # Known over-approximation: the server keeps a secondStep-gated object closed after a lockpick unlocks it (game.rb
    # step_gated_closed), but this walk ignores secondStep, so the pick walk over-opens and DL46 can false-fire, never
    # miss. Kept as conservative behaviour.
    def self.key_lock?(type)
      type.to_s.empty? || type.to_s == 'key'
    end

    # A lockpick is any start item whose type, or scenarioData.type, is lockpick (game.rb:936-937)
    def self.start_lockpick?(d)
      Array(d.json['startItemsInInventory']).grep(Hash).any? do |i|
        i['type'] == 'lockpick' || (i['scenarioData'].is_a?(Hash) && i['scenarioData']['type'] == 'lockpick')
      end
    end

    # The verdicts a fact set decides (guilty or clear; allowEarly suspects are not counted), as { suspect => verdict }.
    # No deciding-fact count: EVAL's trace names clues, not facts, and a count of facts held about the suspect measures
    # exposure, not what decided them, so it would false-fire when a spare cell is moved.
    def self.decided_verdicts(d, held)
      ev = EVAL.evaluate_all(held.to_a, d.ded, d.intel_facts)
      return {} unless ev

      (d.suspects - strings(d.ded['allowEarly'])).sort.each_with_object({}) do |s, out|
        out[s] = ev[s]['status'] unless ev[s]['status'] == EVAL::OPEN
      end
    end

    # The facts held about one suspect
    def self.facts_about(d, held, suspect)
      held.select { |f| d.intel_facts.dig(f, 'subject') == suspect }.sort
    end

    def self.pick_verdicts(d)
      decided_verdicts(d, opening_facts(d, pick: true))
    end

    # Pick-mode baselines: what a lockpick-carrying player decides from the opening rooms today, as
    # { suspect => verdict }, recorded from DL46's own walk. Keyed by the scenario's suspect set (its own
    # data, sorted; two scenarios must not share a suspect set), not the folder name, so a rename or a copied fixture folder cannot lose or gain a row. A scenario
    # with no row has the plain opening walk (no pick) as its baseline.
    #
    # EACH ROW IS A KNOWN GAP, NOT A GOOD STATE: a row may only shrink. Remove an entry (or the row) once that scenario's
    # clue cells move behind `pickable: false` locks; never append suspects or change a verdict to silence DL46.
    #   - eh_lodge: remove the row when the Personal Quests rev 3 data moves its cells (today a lockpick alone decides all five).
    #   - test_social_deduction_a and _c are fixtures; they may stay as known fixtures.
    # DL46 warns on every run while a row still holds decided suspects, and errors for anything beyond the row.
    PICK_BASELINE = {
      # eh_lodge (REMOVE once the Personal Quests rev 3 data moves its cells behind pickable: false)
      %w[ded_l_hargreaves ded_l_menon ded_l_oduya ded_l_quayle ded_l_wrona] => {
        'ded_l_hargreaves' => 'clear', 'ded_l_menon' => 'clear', 'ded_l_oduya' => 'guilty',
        'ded_l_quayle' => 'guilty', 'ded_l_wrona' => 'clear'
      },
      # test_social_deduction_a (known fixture)
      %w[ded_a_delacroix ded_a_ishikawa ded_a_marsh ded_a_okafor ded_a_venn] => {
        'ded_a_delacroix' => 'clear', 'ded_a_ishikawa' => 'clear', 'ded_a_marsh' => 'guilty',
        'ded_a_okafor' => 'guilty', 'ded_a_venn' => 'clear'
      },
      # showcase_deduction_kit, _tamper and _verdicts (showcase scenarios whose openings a start lockpick decides;
      # known until their cells move behind pickable: false, or the demo keeps the pick as its tool)
      %w[sc5_contractor sc5_facilities sc5_finance sc5_tech] => {
        'sc5_finance' => 'guilty', 'sc5_tech' => 'clear'
      },
      %w[sc4_choir sc4_scholar sc4_treasurer sc4_verger] => {
        'sc4_choir' => 'guilty', 'sc4_scholar' => 'clear', 'sc4_treasurer' => 'guilty', 'sc4_verger' => 'clear'
      },
      %w[sc2_archivist sc2_caretaker sc2_collector sc2_lecturer] => {
        'sc2_archivist' => 'clear', 'sc2_caretaker' => 'guilty', 'sc2_collector' => 'guilty', 'sc2_lecturer' => 'clear'
      },
      # test_social_deduction_c (known fixture)
      %w[ded_c_ahmed ded_c_baptiste ded_c_novak] => {
        'ded_c_ahmed' => 'clear', 'ded_c_baptiste' => 'clear', 'ded_c_novak' => 'guilty'
      }
    }.freeze

    def self.baseline_of(d, table)
      key = d.suspects.sort
      return [table[key], true] if table.key?(key)

      [decided_verdicts(d, opening_facts(d)), false]
    end

    def self.dl46(d, table = PICK_BASELINE)
      return [] unless start_lockpick?(d)
      # A dealt case authors no clue counts, so the evaluator cannot grade it from the base clues; R4 (DL50) is its version,
      # and its cells stay behind quest steps rather than key locks (PQ 7b). A topic-clue case is dealt the same way.
      return [] if BreakEscape::DeductionDealer.role_sets?(d.json) || ValidateSocial::TopicClues.on?(d.json)

      base, listed = baseline_of(d, table)
      got = pick_verdicts(d)
      held = opening_facts(d, pick: true)
      issues = []
      beyond = got.reject { |s, v| base[s] == v }
      unless beyond.empty?
        list = beyond.map { |s, v| "#{s} (#{v}; baseline #{base[s] || 'undecided'})" }.join('; ')
        issues << err("DL46: with the start lockpick opening every key lock, the opening rooms decide beyond the pick-mode baseline: #{list}; put the deciding clue behind a non-key lock or `pickable: false`, or earn the key by a real step")
      end
      if listed && !got.empty?
        named = got.keys.map { |s| "#{s} (#{got[s]}; facts held about them: #{facts_about(d, held, s).join(', ')})" }.join('; ')
        issues << warn_("DL46: known gap: a start lockpick alone decides #{got.size} suspect#{got.size == 1 ? '' : 's'} from the opening rooms: #{named}. This scenario is in PICK_BASELINE; move those cells behind `pickable: false` and drop its row")
      end
      issues
    end

    # ---- DL8: no early collapse ----------------------------------------------------------------------------------

    def self.dl8(d)
      issues = opening(d)[:warnings].dup
      early = strings(d.ded['allowEarly'])
      issues << err('DL8: allowEarly needs a _why note saying why those suspects may be decided early') if early.any? && !text?(d.ded['_why'])
      counted = d.suspects - early
      ev = EVAL.evaluate_all(opening_facts(d).to_a, d.ded, d.intel_facts)
      return issues unless ev && counted.any?

      ec = d.ded['earlyCollapse'].is_a?(Hash) ? d.ded['earlyCollapse'] : {}
      max_guilty = EVAL.js_int?(ec['maxGuilty']) ? ec['maxGuilty'] : 0
      min_open = ec['minOpen'].is_a?(Numeric) ? ec['minOpen'] : 0.5
      guilty = counted.count { |s| ev[s]['status'] == EVAL::GUILTY }
      open = counted.count { |s| ev[s]['status'] == EVAL::OPEN }
      if guilty > max_guilty
        via = ((d.memo[:lures_landable] || {})[opening(d)[:rooms].to_a.sort] || []).to_a.sort
        via_note = via.empty? ? '' : " (counting the landable lure route#{via.size == 1 ? '' : 's'}: #{via.join(', ')})"
        issues << err("DL8: the opening rooms make #{guilty} of #{counted.size} suspects guilty (earlyCollapse.maxGuilty is #{max_guilty})#{via_note}; the case collapses early")
      end
      if open < (min_open * counted.size).ceil
        issues << err("DL8: the opening rooms decide #{counted.size - open} of #{counted.size} suspects; the case collapses early")
      end
      issues.concat(dl8_one_room(d))
    end

    # ⚠️ with two or more closed places, the opening facts and any one of them decide every suspect
    def self.dl8_one_room(d)
      rooms = opening(d)[:rooms]
      open_ids = opening(d)[:open_ids]
      places = Set.new
      d.cells.each_key do |f|
        d.routes_of(f).each do |r|
          next if r['via'] == 'favour'

          room, box = route_place(d, r, open_ids)
          next unless room.is_a?(String)

          if box then places << [:box, box['id']] if rooms.include?(room)
          elsif !rooms.include?(room) then places << [:room, room]
          end
        end
      end
      return [] if places.size < 2

      places.sort.filter_map do |kind, id|
        held = kind == :room ? facts_at(d, rooms + [id]) : facts_at(d, rooms, [id])
        ev = EVAL.evaluate_all(held.to_a, d.ded, d.intel_facts)
        next unless ev && d.suspects.all? { |s| ev[s]['status'] != EVAL::OPEN }

        warn_("DL8: the opening rooms and '#{id}' decide every suspect: the rest of the map would not matter")
      end
    end

    # ---- *reachable facts* and *after a wrong call* (§8 derived sets, DL6) -------------------------------------

    UNLOCK_TAG = /#\s*unlock_door\s*:\s*(\w+)/.freeze

    # Rooms *beyond the close*: every unlock of the room sits beside a close (an ink line with both tags, an action
    # list with both actions, or stakes.onClose, which runs at the close: plan G15), and the room has no lock a held
    # item or a code could open
    def self.beyond_close(d)
      d.memo[:beyond_close] ||= begin
        on_close = d.hash_at('stakes')['onClose']
        by_close = Set.new
        other = Set.new
        ValidateSocial.rooms(d.json).each_key { |r| other << r if lock_opened_by_item?(d, r) }
        stories(d).each do |path, _|
          story_source(d, path).each_line do |l|
            l.scan(UNLOCK_TAG).flatten.each { |r| (l.match?(CLOSE_TAG) ? by_close : other) << r }
          end
        end
        each_hash(d.json) do |h|
          h.each_value do |list|
            next unless list.is_a?(Array) && list.any? { |a| a.is_a?(Hash) && a['type'] == 'unlock_door' }

            close = list.equal?(on_close) || list.any? { |a| a.is_a?(Hash) && a['type'] == 'verdict_close' }
            list.grep(Hash).each { |a| (close ? by_close : other) << a['room_id'].to_s if a['type'] == 'unlock_door' }
          end
        end
        by_close - other
      end
    end

    # A room whose lock a code or an item in the scenario (not removed) opens
    def self.lock_opened_by_item?(d, rid, removed = [])
      lock = lock_of(ValidateSocial.rooms(d.json)[rid] || {})
      return false unless lock
      return true if %w[pin password].include?(lock[0]) && !lock[1].to_s.empty?

      keys = (lock[1].is_a?(Array) ? lock[1] : [lock[1]]).map(&:to_s).reject(&:empty?)
      all_items(d).any? { |i| !removed.include?(i['id']) && (%w[id key_id card_id].map { |k| i[k]&.to_s } & keys).any? }
    end

    # Every item hash: room objects (nested), NPC-held items and start items
    def self.all_items(d)
      d.memo[:all_items] ||= room_objects(d) + d.npcs.flat_map { |n| Array(n['itemsHeld']).grep(Hash) } +
                             Array(d.json['startItemsInInventory']).grep(Hash)
    end

    # The facts reachable in the worst case: [reachable, ko] (ko: the facts only a KO drop adds). w is nil, or the
    # state after a wrong call: { set: globals set true, removed: item ids, gone: NPC ids whose routes drop,
    # accused: the NPC wrongly accused }
    def self.reach(d, w = nil)
      return d.memo[:reach] ||= reach_sets(d, nil) unless w

      reach_sets(d, w)
    end

    def self.reach_sets(d, w)
      held = Set.new
      ko = Set.new
      [false, true].each do |favours|
        d.cells.each_key do |f|
          next if held.include?(f)

          rooms = d.routes_of(f).filter_map { |r| reach_room(d, f, r, w, favours ? held : nil) }
          rooms.concat(reveal_rooms(d, f, w))
          if rooms.any? { |r| r != ROUTES::NONE } then held << f
          elsif rooms.include?(ROUTES::NONE) then ko << f
          end
        end
      end
      [held, ko - held]
    end

    # The room a route opens in the worst case (ROUTES::NONE for a KO drop, :unknown when it has no room), or nil
    # when it is closed
    def self.reach_room(d, fact, route, w, held)
      if route['via'] == 'favour'
        fav = d.hash_at('favours')[route['id']] || {}
        return nil unless held&.include?(fav['unlockFact'])
      end
      return nil if closed_by_list(route).any? { |cb| d.fadable.any? { |f| cb == "deduction_faded_#{f}" } || w&.dig(:set)&.include?(cb) }

      room = route_room(d, route)
      return nil if room.is_a?(String) && beyond_close(d).include?(room)
      return nil if w && !after_wrong_open?(d, fact, route, room, w)

      room || :unknown
    end

    # The rooms an item's revealsFacts opens the fact in (a room item: its room; a held item: NONE unless handed over)
    def self.reveal_rooms(d, fact, w)
      ROUTES.revealing_items(d.json, fact, story_texts: story_texts(d)).filter_map do |e|
        next if w && (w[:removed].include?(e['item']['id']) || w[:gone].include?(e['holder']))
        next if e['room'].is_a?(String) && (beyond_close(d).include?(e['room']) || (w && room_shut?(d, e['room'], w)))

        e['room']
      end
    end

    # After a wrong call: a route stays open unless its NPC left, its item was removed, its door needs a removed
    # item, or its gate fails with the wrong-call globals set
    def self.after_wrong_open?(d, fact, route, room, w)
      return false if room.is_a?(String) && room_shut?(d, room, w)

      case route['via']
      when 'npc'
        return false if w[:gone].include?(route['id'])

        npc = route_source(d, 'npc', route['id'])
        grant = /#\s*grant_fact\s*:\s*#{Regexp.escape(fact)}\b/
        st = npc ? npc_structure(d, npc) : { lines: [] }
        return true unless st[:lines].any? { |e| e[:text].match?(grant) }

        free_lines(st, ->(c) { !gate_fails?(c, w[:set]) }, npc).any? { |e| e[:text].match?(grant) }
      when 'object' then !w[:removed].include?(route['id'])
      when 'trigger', 'timer'
        src = route_source(d, route['via'], route['id'])
        return true unless src.is_a?(Hash)

        where = src['where'].is_a?(Hash) ? src['where'] : {}
        !w[:removed].include?(where['itemId']) && !gate_fails?(src['condition'].to_s, w[:set])
      else true
      end
    end

    # A locked room whose only opener (an item) was removed after the wrong call, with no NPC unlock left
    def self.room_shut?(d, rid, w)
      lock = lock_of(ValidateSocial.rooms(d.json)[rid] || {})
      return false unless lock && w[:removed].any?
      return false if lock_opened_by_item?(d, rid, w[:removed])

      keys = (lock[1].is_a?(Array) ? lock[1] : [lock[1]]).map(&:to_s)
      return false unless all_items(d).any? { |i| w[:removed].include?(i['id']) && (%w[id key_id card_id].map { |k| i[k]&.to_s } & keys).any? }

      d.npcs.none? do |n|
        n['id'] != w[:accused] && !w[:gone].include?(n['id']) && strings(n['unlockable']).include?(rid) &&
          story_source(d, n['storyPath'].to_s).match?(/#\s*unlock_door\s*:\s*#{Regexp.escape(rid)}\b/)
      end
    end

    # Whether a condition (ink or action grammar) fails once every global in set is true: some conjunct naming
    # only those globals is false
    def self.gate_fails?(cond, set)
      return false if set.empty? || cond.to_s.strip.empty?

      cond.split(/&&|\band\b/).any? do |part|
        t = part.gsub('globalVars.', '').delete('()').strip
        names = t.scan(/[A-Za-z_]\w*/) - %w[not and or true false]
        next false if names.empty? || !(names - set.to_a).empty?

        conjunct_false?(t)
      end
    end

    def self.conjunct_false?(text)
      case text
      when /\A(?:!|not\s)\s*\w+\z/ then true
      when /\A\w+\s*(?:==|===)\s*false\z/, /\A\w+\s*(?:!=|!==)\s*true\z/ then true
      else false
      end
    end

    # The wrong-guilty lists: the global ones, the per-suspect ones and the escalation steps
    def self.wrong_lists(d)
      stakes = d.hash_at('stakes')
      lists = [stakes['onWrongGuilty']]
      d.hash_at('stakes', 'suspects').each_value { |own| lists << own['onWrongGuilty'] if own.is_a?(Hash) }
      Array(stakes['escalation']).each { |st| lists << st['actions'] if st.is_a?(Hash) }
      lists.select { |l| l.is_a?(Array) }.flat_map { |l| flat_actions(l) }
    end

    # The state after a wrong call on the accused
    def self.after_wrong(d, accused)
      acts = wrong_lists(d)
      set = Set.new
      removed = []
      gone = []
      acts.each do |a|
        case a['type']
        # only a truthy write sets the flag; a reset (false, null, 0, '') leaves a {not x} gate open
        when 'set_global' then set << a['key'].to_s if a['value'] && a['value'] != 0 && a['value'] != ''
        when 'remove_item' then removed.concat(strings(a['item']))
        when 'lose_ally'
          set << a['global'].to_s if text?(a['global'])
          gone << a['npc'].to_s if a['leave'] == true
        end
      end
      { set: set, removed: removed, gone: gone, accused: accused }
    end

    # ---- *progress topic*, *clue topic*, *recovery choice* and *gate readers* (§8 derived sets, DL6, DL9) -------

    # Every global some gate reads: trigger and timer conditions, eventMappings conditions, aim unlockConditions,
    # ink choice conditions and conditional block heads
    def self.gate_readers(d)
      d.memo[:gate_readers] ||= begin
        texts = []
        (Array(d.json['triggers']) + Array(d.json['timers'])).grep(Hash).each { |t| texts << t['condition'] }
        each_hash(d.json) do |h|
          Array(h['eventMappings']).grep(Hash).each { |m| texts << m['condition'] }
          uc = h['unlockCondition']
          texts << (uc.is_a?(Hash) ? uc['globalVariable'] : uc)
        end
        stories(d).each do |path, _|
          st = ink_structure(d, path)
          texts.concat(st[:choices].map { |c| c[:cond] })
          texts.concat(st[:lines].flat_map { |e| e[:blocks] + e[:inline] })
        end
        texts.grep(String).flat_map { |t| t.gsub('globalVars.', ' ').scan(/[A-Za-z_]\w*/) }.to_set
      end
    end

    # The lines of a choice's *topic flow*: its body, then every knot reached by divert (in order, transitively,
    # never through a choice), stopping at the hub knot that holds the choice
    def self.topic_flow(structure, choice)
      seen = Set[choice[:knot]]
      out = []
      walk = lambda do |lines|
        lines.each do |text|
          out << text
          text.scan(DIVERT).flatten.map { |t| t.split('.').last }.each do |k|
            next if seen.include?(k) || %w[DONE END].include?(k)

            seen << k
            walk.call(structure[:lines].select { |e| e[:knot] == k && e[:open].empty? }.map { |e| e[:text] })
          end
        end
      end
      walk.call(choice[:lines])
      out
    end

    def self.charges?(flow, npc_id)
      flow.any? { |l| l.match?(/se_influence\(\s*-|#\s*influence_lost\b|\b#{Regexp.escape(npc_id)}_questions\s*\+=/) }
    end

    def self.global_writes(flow)
      flow.flat_map { |l| l.scan(/\A~\s*(\w+)\s*=(?!=)|#\s*set_global\s*:\s*(\w+)/).flatten.compact }
    end

    def self.clue_topic?(d, flow)
      flow.any? { |l| l.scan(/#\s*grant_fact\s*:\s*(\w+)/).flatten.any? { |f| d.cells.key?(f) } }
    end

    # [clue topics, progress topics] of a witness's story
    def self.charged_topics(d, structure, npc_id)
      clue = []
      progress = []
      structure[:choices].each do |c|
        flow = topic_flow(structure, c)
        next unless charges?(flow, npc_id)

        if clue_topic?(d, flow) then clue << c
        elsif global_writes(flow).any? { |g| gate_readers(d).include?(g) } then progress << [c, flow]
        end
      end
      [clue, progress]
    end

    # The influence a *recovery choice* lifts to from v (nil when none raises it)
    def self.recovery_lift(structure, v)
      structure[:choices].filter_map do |c|
        flow = topic_flow(structure, c)
        ups = flow.flat_map { |l| l.scan(/se_influence\(\s*\+?(\d+)/).flatten.map { |n| v + n.to_i } }
        ups.concat(flow.flat_map { |l| l.scan(/#\s*influence_gained\s*:\s*(\d+)/).flatten.map { |n| v + n.to_i } })
        ups.concat(flow.flat_map { |l| l.scan(/#\s*influence\s*:\s*(-?\d+)/).flatten.map(&:to_i).select { |n| n > v } })
        ups.max
      end.max
    end

    # ---- DL6: every suspect can be decided, in the worst case --------------------------------------------------

    def self.dl6(d)
      t = truth(d)
      return [] unless t

      issues = dl6_decided(d, t)
      issues.concat(dl6_witnesses(d))
      issues.concat(dl6_after_wrong(d, t))
      issues.concat(dl6_ko_witness(d, t))
      issues.concat(dl6_removals(d))
      issues
    end

    def self.decided_as?(ev, t, s)
      ev && ev[s] && ev[s]['status'] == t[s]['status'] && ev[s]['status'] != EVAL::OPEN
    end

    def self.needs(d, s, held)
      facts = EVAL.deciders(s, held.to_a, d.ded, d.intel_facts)
      facts = EVAL.settling_facts(s, held.to_a, d.ded, d.intel_facts) if facts.empty?
      facts.join(', ')
    end

    def self.dl6_decided(d, t)
      held, ko = reach(d)
      ev = EVAL.evaluate_all(held.to_a, d.ded, d.intel_facts)
      attacks = d.json['disableAttacks'] != true
      with_ko = attacks && ko.any? ? EVAL.evaluate_all((held + ko).to_a, d.ded, d.intel_facts) : nil
      d.suspects.filter_map do |s|
        next if decided_as?(ev, t, s) || t[s]['status'] == EVAL::OPEN
        next warn_("DL6: '#{s}' can only be decided by knocking someone out") if decided_as?(with_ko, t, s)

        err("DL6: '#{s}' cannot be decided once every tampering has happened: needs one of #{needs(d, s, held)}")
      end
    end

    def self.dl6_witnesses(d)
      chars = d.social['characters'].is_a?(Hash) ? d.social['characters'] : {}
      witnesses = d.cells.keys.flat_map { |f| d.routes_of(f).select { |r| r['via'] == 'npc' }.map { |r| r['id'] } }.uniq
      witnesses.flat_map do |n|
        ch = chars[n]
        npc = route_source(d, 'npc', n)
        next [] if d.suspects.include?(n) || !ch.is_a?(Hash) || !npc

        st = npc_structure(d, npc)
        clue, progress = charged_topics(d, st, n)
        wary = Array(ch['thresholds']).grep(Hash).find { |th| th['id'] == 'wary' }
        dl6_budget(d, n, ch, wary, st, clue.size + progress.size) + dl6_progress(n, ch, wary, progress)
      end
    end

    # ⚠️ more charged topics than answers before wary, with no recovery choice that re-arms
    def self.dl6_budget(_d, n, ch, wary, st, charged)
      return [] unless wary && wary['at'].is_a?(Numeric)

      inf = ch['influence'].is_a?(Hash) ? ch['influence'] : {}
      start = inf['start'].is_a?(Numeric) ? inf['start'] : 0
      margin = inf['rearmMargin'].is_a?(Numeric) ? inf['rearmMargin'] : 10
      answers = 0
      answers += 1 while answers < 50 && start - (15 * [answers - 1, 0].max) > wary['at']
      return [] if charged <= answers

      low = start - (15 * [answers - 1, 0].max)
      lift = recovery_lift(st, low)
      rearm = Array(wary['effects']).grep(Hash).any? { |e| e['clearOnRearm'] == true }
      return [] if lift && lift >= wary['at'] + margin && rearm

      [warn_("DL6: witness '#{n}' holds #{charged} clue topics but answers #{answers} before turning wary, with no way to win them back")]
    end

    # ⚠️ a progress topic that is once-only, or whose wary test comes before its global write
    def self.dl6_progress(n, _ch, wary, progress)
      wg = Array(wary && wary['effects']).grep(Hash).map { |e| e['global'] }.grep(String).first || "#{n}_wary"
      progress.filter_map do |c, flow|
        g = global_writes(flow).first
        at = flow.index { |l| global_writes([l]).include?(g) } || flow.size
        tested = flow[0...at].any? { |l| l.match?(/\{\s*(?:not\s+|!)?#{Regexp.escape(wg)}\b/) }
        next unless c[:star] || tested

        warn_("DL6: progress topic '#{c[:text]}' in '#{n}' is a once-only choice or has a wary branch; wariness can close '#{g}' for good")
      end
    end

    # ⚠️ an innocent who can no longer be decided after a wrong call on another innocent
    def self.dl6_after_wrong(d, t)
      return [] if wrong_lists(d).empty?

      base = EVAL.evaluate_all(reach(d)[0].to_a, d.ded, d.intel_facts)
      innocents = d.suspects.select { |s| t[s]['status'] == EVAL::CLEAR }
      out = []
      innocents.each do |accused|
        held = reach(d, after_wrong(d, accused))[0]
        ev = EVAL.evaluate_all(held.to_a, d.ded, d.intel_facts)
        (innocents - [accused]).each do |s|
          next if !decided_as?(base, t, s) || decided_as?(ev, t, s)

          msg = warn_("DL6: after one wrong call, '#{s}' can only be decided by #{needs(d, s, held)}")
          out << msg unless out.include?(msg)
        end
      end
      out
    end

    # ⚠️ a non-suspect witness whose npc route is the only one still open to a fact some suspect needs
    def self.dl6_ko_witness(d, t)
      return [] if d.json['disableAttacks'] == true

      held = reach(d)[0]
      base = EVAL.evaluate_all(held.to_a, d.ded, d.intel_facts)
      witnesses = d.cells.keys.flat_map { |f| d.routes_of(f).select { |r| r['via'] == 'npc' }.map { |r| r['id'] } }.uniq
      witnesses.flat_map do |n|
        npc = route_source(d, 'npc', n)
        next [] if d.suspects.include?(n) || npc.nil? || npc['koImmune'] == true

        w = { set: Set.new, removed: [], gone: [n], accused: nil }
        ev = EVAL.evaluate_all(reach(d, w)[0].to_a, d.ded, d.intel_facts)
        d.suspects.select { |s| decided_as?(base, t, s) && !decided_as?(ev, t, s) }.map do |s|
          warn_("DL6: knocking out '#{n}' would leave '#{s}' undecidable")
        end
      end
    end

    # ⚠️ an NPC removed (#remove_npc or lose_ally) while it holds the only key, card or code to a room with routes
    def self.dl6_removals(d)
      removed = []
      stories(d).each { |path, _| removed.concat(story_source(d, path).scan(/#\s*remove_npc\s*:\s*(\w+)/).flatten) }
      each_hash(d.json) { |h| removed << h['npc'].to_s if h['type'] == 'lose_ally' }
      route_rooms = d.cells.keys.flat_map { |f| d.routes_of(f).map { |r| route_room(d, r) } }.grep(String).to_set
      removed.uniq.flat_map do |n|
        npc = d.npcs.find { |x| x['id'] == n }
        next [] unless npc

        src = story_source(d, npc['storyPath'].to_s)
        held = Array(npc['itemsHeld']).grep(Hash) + [npc['rfidCard']].grep(Hash)
        route_rooms.select { |rid| only_opener?(d, rid, held, src) }.map do |rid|
          warn_("DL6: '#{n}' can be removed while holding the only way into '#{rid}', which holds routes; give it first")
        end
      end
    end

    def self.only_opener?(d, rid, held, src)
      lock = lock_of(ValidateSocial.rooms(d.json)[rid] || {})
      return false unless lock

      keys = (lock[1].is_a?(Array) ? lock[1] : [lock[1]]).map(&:to_s).reject(&:empty?)
      mine = held.select { |i| (%w[id key_id card_id].map { |k| i[k]&.to_s } & keys).any? || code_in?(i['text'], lock[1].to_s) }
      return false if mine.empty?
      return false if mine.any? { |i| src.scan(ROUTES::GIVE_ITEM_RE).any? { |(p)| ROUTES.given_entry(held, p).equal?(i) } }

      others = all_items(d) - mine
      others.none? { |i| (%w[id key_id card_id].map { |k| i[k]&.to_s } & keys).any? } &&
        !(%w[pin password].include?(lock[0]) && others.any? { |i| code_in?(i['text'], lock[1].to_s) })
    end

    # ---- DL9: rigidity, wrong-call costs, retry and endings (§3.9, §5.4, §6.3, §7.10) ---------------------------

    STAKES_TEXT = {
      'stakesStrict' => 'Stakes: one wrong or missed call loses the mission.',
      'stakesCostly' => 'Stakes: a wrong call will change what you can do next.',
      'stakesHidden' => 'The stakes are not known.'
    }.freeze
    PLAY_CHANGING = %w[fail_mission remove_item lose_ally reveal_hostiles deduction_tamper].freeze
    VICTORY_WORDS = /\b(?:COMPLETE|SUCCESS)/i.freeze

    # *Play-changing*: the listed types, a cost global that some gate reads, and a doom_add that raises the level in
    # a scenario whose doom block has a threshold with effects (DOOM_BAR_DESIGN §2.3 and §3.4, S5: a deduction list's
    # doom_add moves the level, and a crossed threshold runs its effects: doors, hostiles, the close)
    def self.play_changing?(d, action)
      return true if PLAY_CHANGING.include?(action['type'])
      return true if action['type'] == 'doom_add' && doom_rise?(d, action) && doom_threshold_effects?(d)

      action['type'] == 'set_global' && action['cost'] == true && gate_readers(d).include?(action['key'].to_s)
    end

    def self.doom_threshold_effects?(d)
      doom = d.json['doom']
      doom.is_a?(Hash) && Array(doom['thresholds']).any? { |t| t.is_a?(Hash) && Array(t['actions']).any? }
    end

    # a positive amount, on the action or on the doom source it names
    def self.doom_rise?(d, action)
      amount = action['amount']
      if !amount.is_a?(Numeric) && action['source'].is_a?(String)
        src = d.json['doom'].is_a?(Hash) ? d.json['doom']['sources'] : nil
        amount = src[action['source']]['amount'] if src.is_a?(Hash) && src[action['source']].is_a?(Hash)
      end
      amount.is_a?(Numeric) && amount.positive?
    end

    # [[name, actions]] of the lists DL9(a) derives the rigidity from
    def self.rigidity_lists(d)
      stakes = d.hash_at('stakes')
      out = %w[onWrongGuilty onMissedGuilty].map { |k| [k, stakes[k]] }
      Array(stakes['escalation']).each_with_index { |st, i| out << ["escalation[#{i}]", st['actions']] if st.is_a?(Hash) }
      d.hash_at('stakes', 'suspects').each do |s, own|
        OUTCOME_KEYS.each { |k| out << ["suspects.#{s}.#{k}", own[k]] } if own.is_a?(Hash)
      end
      out.select { |_, l| l.is_a?(Array) }.map { |n, l| [n, flat_actions(l)] }
    end

    def self.dl9(d)
      stakes = d.hash_at('stakes')
      issues = dl9_strings(d)
      issues.concat(dl9_rigidity(d, stakes))
      cost_actions(d).each do |a|
        issues << err("DL9: cost global '#{a['key']}' is read by no gate") unless gate_readers(d).include?(a['key'].to_s)
      end
      issues.uniq!
      issues.concat(dl9_early(d, stakes))
      issues.concat(dl9_disclosure(d, stakes))
      issues.concat(dl9_strict(d, stakes)) if stakes['rigidity'] == 'strict'
      issues.concat(dl9_retry_reveal(d, stakes))
      issues.concat(dl9_score(d, stakes))
      issues.concat(dl9_headers(d)) if %w[strict costly].include?(stakes['rigidity'])
      issues
    end

    def self.cost_actions(d)
      named_lists(d).flat_map { |_, l| flat_actions(l) }.select { |a| a['type'] == 'set_global' && a['cost'] == true }
    end

    def self.dl9_strings(d)
      strings = d.hash_at('strings')
      STAKES_TEXT.filter_map do |k, text|
        next unless strings[k].is_a?(String) && !strings[k].start_with?(text)

        err("DL9: strings.#{k} must begin with \"#{text}\"")
      end
    end

    # (a) the derived rigidity equals stakes.rigidity
    def self.dl9_rigidity(d, stakes)
      lists = rigidity_lists(d)
      fail_in = lists.find { |_, l| l.any? { |a| a['type'] == 'fail_mission' } }
      costly_in = lists.filter_map { |n, l| (a = l.find { |x| play_changing?(d, x) }) && [n, a['type']] }.first
      gate = %w[deduction_wrong_calls deduction_missed].find { |g| gate_readers(d).include?(g) }
      derived, why =
        if fail_in then ['strict', "#{fail_in[0]} holds fail_mission"]
        elsif costly_in then ['costly', "#{costly_in[0]} holds #{costly_in[1]}"]
        elsif gate then ['costly', "a gate reads #{gate}"]
        else ['light', 'no list holds a play-changing effect']
        end
      declared = stakes['rigidity']
      return [] if declared == derived || !declared.is_a?(String)

      [err("DL9: stakes.rigidity is '#{declared}' but #{why}, which is '#{derived}'")]
    end

    # (c) ⚠️ verdicts before the close, and a wrong call on some innocent changes nothing in play
    def self.dl9_early(d, stakes)
      verdicts = d.hash_at('verdicts')
      early = verdicts['when'] == 'anytime' && (d.allowed & %w[accuse act ko]).any?
      issues = []
      if early
        t = truth(d) || {}
        d.suspects.select { |s| t.dig(s, 'status') == EVAL::CLEAR }.each do |s|
          own = d.hash_at('stakes', 'suspects', s)['onWrongGuilty']
          steps = Array(stakes['escalation']).grep(Hash).map { |st| st['actions'] }
          acts = [stakes['onWrongGuilty'], own, *steps].select { |l| l.is_a?(Array) }.flat_map { |l| flat_actions(l) }
          next if acts.any? { |a| play_changing?(d, a) }

          issues << warn_("DL9: a wrong call on '#{s}' changes nothing in play, though verdicts can be given before the close")
        end
      end
      if d.ded['guiltyCount'] && verdicts['reveal'] == 'now' && verdicts['when'] == 'anytime'
        issues << warn_("DL9: guiltyCount with reveal 'now' and when 'anytime' tells the player when they are done")
      end
      issues
    end

    # (d) the disclosure
    def self.dl9_disclosure(d, stakes)
      case stakes['disclosure']
      when 'brief'
        brief = brief_text(d)
        ok = text?(stakes['briefText']) && (brief.nil? || norm(brief).include?(norm(stakes['briefText'])))
        ok ? [] : [err("DL9: disclosure 'brief' needs a briefText that appears verbatim in the brief")]
      when 'hidden'
        ok = text?(stakes['twistNote']) && !stakes.key?('briefText')
        ok ? [] : [err("DL9: disclosure 'hidden' needs a twistNote and no briefText")]
      else []
      end
    end

    # (e) a strict case: when final, a solved task, credits, and a win and a loss music entry on the ending trigger
    def self.dl9_strict(d, stakes)
      issues = []
      issues << err("DL9: strict case needs verdicts.when \"final\"") unless d.hash_at('verdicts')['when'] == 'final'
      issues << err('DL9: strict case needs stakes.solvedTask') unless text?(stakes['solvedTask'])
      if conclusion_aims(d.json).any? { |a| a.dig('conclusionScreen', 'type') == 'success' }
        issues << err('DL9: strict case ends on a success conclusion screen; end it in credits')
      end
      entries = music_events(d).select { |e| e['credits'] || e['closingCard'] }
      return issues << err('DL9: strict case: no credits music entry for its ending') if entries.empty?

      win = entries.find { |e| e['condition'].to_s.match?(/!\s*globalVars\.mission_failed\b/) }
      loss = entries.find { |e| e['condition'].to_s.match?(/(?<!!)\bglobalVars\.mission_failed\b/) && !e['condition'].to_s.match?(/!\s*globalVars\.mission_failed/) }
      issues << err('DL9: strict case: no music entry for a win (condition on !mission_failed)') unless win
      return issues << err('DL9: strict case: no music entry for a loss (condition on mission_failed)') unless loss

      titled = text?(loss['headerText']) || (loss['credits'].is_a?(Hash) && text?(loss['credits']['title']))
      own = loss['playlist'] && (win.nil? || loss['playlist'] != win['playlist'])
      issues << err('DL9: strict case: the loss music entry needs its own playlist and a headerText or credits title') unless titled && own
      issues
    end

    def self.music_events(d)
      music = d.json['music'].is_a?(Hash) ? d.json['music'] : {}
      Array(music['events']).grep(Hash)
    end

    # (f) retry, (j) reveal now under when final, (i) ⚠️ costs that run only at Finish, (k) ⚠️ verdict-time effects
    def self.dl9_retry_reveal(d, stakes)
      verdicts = d.hash_at('verdicts')
      issues = []
      if stakes['retry'] == 1 && !(verdicts['when'] == 'final' && d.allowed.include?('final'))
        issues << err("DL9: stakes.retry 1 needs verdicts.when \"final\" and 'final' in verdicts.allowed")
      end
      if verdicts['reveal'] == 'now' && verdicts['when'] == 'final'
        issues << err("DL9: reveal 'now' with when 'final': nothing is graded before the close")
      end
      return issues unless verdicts['reveal'] == 'end'

      cost_actions(d).reject { |a| a['at'] == 'verdict' }.each do |a|
        issues << warn_("DL9: cost global '#{a['key']}' has no \"at\": \"verdict\" under reveal 'end': it runs only at Finish and gates nothing")
      end
      Array(stakes['escalation']).each_with_index do |st, i|
        acts = st.is_a?(Hash) ? flat_actions(Array(st['actions'])) : []
        next unless acts.any? { |a| play_changing?(d, a) && a['at'] != 'verdict' }

        issues << warn_("DL9: escalation[#{i}] changes play but has no \"at\": \"verdict\" under reveal 'end': it runs only at Finish")
      end
      named_lists(d).each do |name, list|
        flat_actions(list).each do |a|
          next unless a['at'] == 'verdict' && !text?(a['_why'])

          issues << warn_("DL9: #{name} action '#{a['type']}' runs at the verdict under reveal 'end': it shows the outcome before the close (add a _why if meant)")
        end
      end
      issues.uniq
    end

    # (g) scoring
    def self.dl9_score(d, stakes)
      mode = mission_json(d)['scoring'] || 'tasks'
      issues = []
      if stakes['scoreLine'] == true && !(text?(stakes['solvedTask']) && mode == 'tasks')
        issues << err("DL9: stakes.scoreLine needs stakes.solvedTask and mission.json scoring 'tasks' (it is '#{mode}')")
      end
      if mode != 'tasks' && stakes['briefText'].to_s.match?(/\bscore\b/i)
        issues << warn_("DL9: briefText mentions the score but mission.json scoring is '#{mode}'")
      end
      issues
    end

    # Credits themes that show no footer ticker, so the ticker rule does not apply to them
    TICKERLESS_THEMES = %w[cyber eldritch].freeze

    # (h) a strict or costly case shows no victory words on its ending
    def self.dl9_headers(d)
      issues = []
      conclusion_aims(d.json).each do |a|
        cs = a['conclusionScreen']
        next unless cs.is_a?(Hash) && cs['type'] == 'bond_visualiser'

        h = cs.dig('bondVisualiserOpts', 'headerText')
        issues << err('DL9: the bond_visualiser conclusion needs a headerText without COMPLETE or SUCCESS') if !text?(h) || h.match?(VICTORY_WORDS)
      end
      credits = music_events(d).select { |e| e['credits'] || e['closingCard'] }
      credits.each do |e|
        h = e['headerText']
        next if text?(h) && !h.match?(VICTORY_WORDS)

        issues << err("DL9: music entry on '#{e['trigger']}' needs a headerText without COMPLETE or SUCCESS")
      end
      return issues if credits.empty? || TICKERLESS_THEMES.include?(d.json['creditsTheme'])

      ticker = d.json.dig('creditsOverlay', 'ticker')
      lines = strings(ticker.is_a?(Array) ? ticker : [ticker])
      if lines.empty? || lines.any? { |l| l.match?(/\b(?:COMPLETE|SUCCESS|WELL PLAYED)/i) }
        issues << err("DL9: the credits need a creditsOverlay.ticker without COMPLETE, SUCCESS or WELL PLAYED (or creditsTheme 'cyber' or 'eldritch')")
      end
      issues
    end

    # ---- DL12: verdict and close wiring ----------------------------------------------------------------------

    def self.dl12(d)
      issues = []
      tags = verdict_tags(d)
      issues.concat(dl12_tags(d, tags))
      issues.concat(dl12_delivery(d, tags))
      issues.concat(dl12_when(d, tags))
      issues.concat(dl12_close(d))
      issues.concat(dl12_beats(d))
      issues.concat(dl12_witnesses(d))
      issues.concat(dl12_devices(d))
      issues
    end

    # [{ kind, suspect, story, own (a suspect's own story) }] for every #verdict:<kind>[:<s>] tag
    def self.verdict_tags(d)
      stories(d).flat_map do |path, _|
        own = (story_owners(d, path) & d.suspects).any?
        ink_structure(d, path)[:lines].flat_map do |l|
          l[:text].scan(VERDICT_TAG).map { |k, s| { kind: k, suspect: s, story: path, own: own } }
        end
      end
    end

    # social.deduction.verdictBeat "ink" silences the outcome toast for a verdict made in ink, so the ink must say it:
    # a warning for a #verdict line with no branch on deduction_outcome_<s> in the same knot.
    def self.dl12_beats(d)
      return [] unless d.ded['verdictBeat'] == 'ink'

      issues = []
      stories(d).each do |path, _|
        owners = story_owners(d, path) & d.suspects
        ink_structure(d, path)[:lines].each do |l|
          l[:text].scan(VERDICT_TAG).each do |kind, sus|
            sus ||= owners.first
            next if sus.nil? || kind == 'close'

            same = ink_structure(d, path)[:lines].select { |x| x[:knot] == l[:knot] }
            next if same.any? { |x| x[:text].include?("deduction_outcome_#{sus}") }

            issues << warn_("DL12: verdictBeat \"ink\" silences the outcome toast, but #verdict:#{kind}:#{sus} in knot '#{l[:knot]}' of '#{path}' has no branch on deduction_outcome_#{sus} to say the outcome")
          end
        end
      end
      issues
    end

    def self.verdict_actions(d)
      out = []
      each_hash(d.json) { |h| out << h if h['type'] == 'verdict' }
      out
    end

    def self.dl12_tags(d, tags)
      tags.filter_map do |t|
        if t[:suspect].nil?
          next if t[:own]

          err("DL12: #verdict:#{t[:kind]} in '#{t[:story]}' names no suspect and is not in a suspect's own story")
        elsif !d.suspects.include?(t[:suspect])
          err("DL12: #verdict:#{t[:kind]}:#{t[:suspect]} in '#{t[:story]}' names '#{t[:suspect]}', which is not a suspect")
        elsif !d.allowed.include?(t[:kind])
          err("DL12: #verdict:#{t[:kind]}:#{t[:suspect]} in '#{t[:story]}': kind '#{t[:kind]}' is not in verdicts.allowed")
        end
      end
    end

    def self.dl12_delivery(d, tags)
      actions = verdict_actions(d)
      tagged = ->(kind, own_ok) { tags.any? { |t| t[:kind] == kind && (t[:suspect] || (own_ok && t[:own])) } }
      routes = {
        'accuse' => tagged.call('accuse', true),
        'report' => tagged.call('report', false),
        'act' => tagged.call('act', false) || actions.any? { |a| a['value'].nil? || a['value'] == 'guilty' },
        'trust' => tagged.call('trust', true) || actions.any? { |a| a['value'] == 'clear' },
        'final' => boards(d.ctx).any? { |b| b[:kind] == :object && b[:data]['allowSubmit'] == true },
        'ko' => d.json['disableAttacks'] != true
      }
      d.allowed.grep(String).filter_map do |k|
        err("DL12: verdict kind '#{k}' is allowed but nothing delivers it") if routes.key?(k) && !routes[k]
      end
    end

    def self.dl12_when(d, tags)
      v = d.hash_at('verdicts')
      issues = []
      if v['when'] == 'final'
        tags.select { |t| %w[accuse act trust].include?(t[:kind]) }.each do |t|
          issues << err("DL12: #verdict:#{t[:kind]} in '#{t[:story]}' under when: \"final\": only the final call decides")
        end
        (d.allowed & %w[accuse act trust]).each { |k| issues << err("DL12: verdict kind '#{k}' is allowed under when: \"final\"") }
        issues << err('DL12: a verdict action under when: "final": only the final call decides') if verdict_actions(d).any?
      elsif d.allowed.include?('final')
        issues << err("DL12: 'final' is in verdicts.allowed but when is not \"final\"")
      end
      if v['when'] == 'anytime'
        # closeHint and closeRoute sit on social.deduction itself (schema, server PUBLIC_KEYS, deduction-runtime.js)
        issues << err('DL12: when: "anytime" needs a closeHint on social.deduction') unless text?(d.ded['closeHint'])
        unless d.allowed.include?('trust') || text?(d.ded['closeRoute'])
          issues << warn_('DL12: nothing tells the player how this case closes or that anyone left unnamed is cleared: set closeRoute')
        end
      end
      issues
    end

    # The close routes: [{ where, unlocks }] with the rooms each unlocks beside the close
    def self.close_routes(d)
      out = []
      stories(d).each do |path, _|
        s = ink_structure(d, path)
        s[:lines].select { |l| l[:text].match?(CLOSE_TAG) }.each do |l|
          rooms = l[:text].scan(/#\s*unlock_door\s*:\s*(\w+)/).flatten
          out << { where: "knot '#{l[:knot]}'", unlocks: rooms, story: s, line: l }
        end
      end
      each_hash_owned(d.json) do |h, owner|
        next unless h['onConfirm'].is_a?(Array) || h['actions'].is_a?(Array) || h['triggerOnInteract'].is_a?(Array)

        [h['onConfirm'], h['actions'], h['triggerOnInteract']].grep(Array).each do |list|
          next unless list.grep(Hash).any? { |a| a['type'] == 'verdict_close' }

          # unlock_door's only key is room_id (apply-actions.js)
          rooms = list.grep(Hash).filter_map { |a| a['room_id'] if a['type'] == 'unlock_door' }
          out << { where: "'#{h['id'] || owner || h['type']}'", unlocks: rooms }
        end
      end
      out << { where: 'the final call', unlocks: [] } if d.allowed.include?('final')
      # A quests case with a finale ends at the rite (Go below stamps the finale on the server): no verdict_close is needed
      if d.ded['quests'].is_a?(Hash) && d.ded['quests'].any? && d.ded['accusation'].is_a?(Hash) && text?(d.ded['accusation']['finaleRoom'])
        out << { where: 'the rite (Go below)', unlocks: [] }
      end
      out
    end

    def self.dl12_close(d)
      issues = []
      routes = close_routes(d)
      issues << err('DL12: the case has no close route: add #verdict_close, a verdict_close action or the final call') if routes.empty?
      routes.select { |r| r[:line] }.each do |r|
        l = r[:line]
        unless close_warned?(r[:story], l) || story_close_line?(d, l)
          issues << err("DL12: #verdict_close in knot '#{l[:knot]}' has no 'Not yet' choice beside it")
        end
        after = l[:text].split(CLOSE_TAG, 2)[1].to_s.scan(/#\s*([\w-]+(?::[^#]*)?)/).flatten.map(&:strip)
        after.reject { |t| t == 'exit_conversation' }.first(1).each do |t|
          issues << warn_("DL12: tag '##{t}' follows #verdict_close in knot '#{l[:knot]}': put it first")
        end
        if l[:text].match?(/#\s*ending_check\b/)
          issues << warn_("DL12: #ending_check on the close line in knot '#{l[:knot]}': put it inside the brackets of the confirm choice")
        end
      end
      issues.concat(dl12_confirms(d))
      issues.concat(dl12_close_beat(d))
      issues.concat(dl12_ending(d, routes))
      issues.concat(dl12_close_calls(d))
      issues.concat(dl12_nudge_reads(d))
    end

    # verdicts.closeBeat "story" (m08 case-board slice 1): the story closes the case, not a player's verdict, so
    # two shapes are exempt from the "warned close" checks of DL12 and nothing else is. (1) A verdict_close action in
    # a top-level trigger whose `on` is global_variable_changed:<key>. (2) A #verdict_close ink line wrapped, on the
    # same line, in a block guarded on deduction_closed being false: { not deduction_closed: ... #verdict_close }, on a
    # plain line (outside any choice, no '|' else branch before the tag, no #verdict: tag).
    # Put the guard on its own line after the spoken line ({ not deduction_closed: #verdict_close } alone), so the
    # voiced line keeps its text and tags. Known limit: the check reads the shape, not who reaches it. A confirm
    # choice that diverts to a knot whose first line is the guarded close passes as a story close; authors must not
    # do that (the story close must not hang off a player's confirm).
    STORY_CLOSE_EVENT = /\Aglobal_variable_changed:\w+\z/.freeze
    STORY_CLOSE_INK = /\{\s*(?:not\s+deduction_closed|!\s*deduction_closed|deduction_closed\s*==\s*false)\s*:[^{}|]*#\s*verdict_close\b[^{}]*\}/.freeze

    def self.close_beat_story?(d)
      d.hash_at('verdicts')['closeBeat'] == 'story'
    end

    # object_ids of the verdict_close actions the story-close exemption covers (empty unless closeBeat is "story")
    def self.story_close_actions(d)
      out = Set.new
      return out unless close_beat_story?(d)

      Array(d.json['triggers']).grep(Hash).each do |t|
        next unless t['on'].to_s.match?(STORY_CLOSE_EVENT)

        each_hash(t['actions']) { |h| out.add(h.object_id) if h['type'] == 'verdict_close' }
      end
      out
    end

    def self.story_close_line?(d, line)
      return false unless close_beat_story?(d) && line[:text].match?(STORY_CLOSE_INK)

      # A story close is a plain line: not inside a choice, not a choice line, and no player verdict tag on it.
      line[:open].empty? && !line[:text].match?(/\A\s*[*+]/) && !line[:text].match?(/#\s*verdict\s*:/)
    end

    def self.dl12_close_beat(d)
      v = d.hash_at('verdicts')
      return [] unless v.key?('closeBeat')
      return [err("DL12: verdicts.closeBeat is #{v['closeBeat'].inspect}: use \"player\" (the default) or \"story\"")] unless CLOSE_BEATS.include?(v['closeBeat'])
      return [] unless close_beat_story?(d)

      used = story_close_actions(d).any? || close_routes(d).any? { |r| r[:line] && story_close_line?(d, r[:line]) }
      used ? [] : [warn_('DL12: verdicts.closeBeat is "story" but no close is a story close (a verdict_close in a global_variable_changed trigger, or a #verdict_close line inside { not deduction_closed: ... }): the opt-in does nothing')]
    end

    # A verdict_close action sits in a confirm_action's onConfirm; a confirm that also runs a verdict names the suspect
    def self.dl12_confirms(d)
      issues = []
      inside = Set.new
      each_hash(d.json) do |h|
        next unless h['type'] == 'confirm_action'

        list = Array(h['onConfirm']).grep(Hash)
        list.each { |a| inside.add(a.object_id) }
        list.select { |a| a['type'] == 'verdict' }.each do |a|
          name = d.people.dig(a['suspect'], 'name')
          next if !text?(name) || strings_in(h).any? { |s| s.include?(name) }

          issues << warn_("DL12: confirm_action closing on a verdict for '#{a['suspect']}' does not name #{name} in its text")
        end
      end
      story = story_close_actions(d)
      each_hash(d.json) do |h|
        next unless h['type'] == 'verdict_close' && !inside.include?(h.object_id) && !story.include?(h.object_id)

        issues << err('DL12: a verdict_close action must sit in a confirm_action\'s onConfirm')
      end
      issues
    end

    def self.strings_in(node)
      case node
      when String then [node]
      when Hash then node.reject { |k, _| k == 'onConfirm' }.values.flat_map { |v| strings_in(v) }
      when Array then node.flat_map { |v| strings_in(v) }
      else []
      end
    end

    # What the close reaches: [globals set, tasks completed] by onClose and the triggers on what it sets or emits
    def self.close_effects(d)
      on_close = Array(d.hash_at('stakes')['onClose']).grep(Hash)
      globals = on_close.filter_map { |a| a['key'] if a['type'] == 'set_global' }.to_set | indirect_close_globals(d, on_close)
      events = on_close.filter_map { |a| a['event_name'] if a['type'] == 'emit_event' } + globals.map { |g| "global_variable_changed:#{g}" }
      tasks = on_close.filter_map { |a| a['taskId'] if a['type'] == 'complete_task' }
      Array(d.json['triggers']).grep(Hash).select { |t| events.include?(t['on']) }.each do |t|
        each_hash(t['actions']) { |a| tasks << a['taskId'] if a['type'] == 'complete_task' }
      end
      [globals, tasks.to_set]
    end

    def self.writes_ending?(node, ending)
      hit = false
      each_hash(node) do |a|
        hit ||= a['type'] == 'set_global' && ending[:globals].include?(a['key'])
        hit ||= a['type'] == 'complete_task' && ending[:tasks].include?(a['taskId'])
      end
      hit
    end

    def self.dl12_ending(d, routes)
      e = ending(d)
      return [] if e[:globals].empty? && e[:tasks].empty?

      globals, tasks = close_effects(d)
      return [] if e[:kind] == :credits ? (e[:globals] & globals.to_a).any? : (e[:tasks] - tasks.to_a).empty?

      rooms = ValidateSocial.rooms(d.json)
      # unlock_door's only key is room_id (apply-actions.js)
      on_close = Array(d.hash_at('stakes')['onClose']).grep(Hash).filter_map { |a| a['room_id'] if a['type'] == 'unlock_door' }
      routes.filter_map do |r|
        next if (r[:unlocks] + on_close).any? { |id| writes_ending?(rooms[id], e) || room_call_ends?(d, rooms[id], id, e) }

        warn_("DL12: close route in #{r[:where]} leaves no way to the ending")
      end
    end

    # A room the close opens reaches the ending through a call: an NPC's object_interacted mapping whose condition
    # names one of the room's objects (data.objectName) or the room (data.roomId), in a story whose tags write it
    def self.room_call_ends?(d, room, room_id, e)
      return false unless room.is_a?(Hash)

      names = Array(room['objects']).grep(Hash).filter_map { |o| o['name'] if text?(o['name']) } + [room_id]
      d.npcs.any? do |n|
        src = text?(n['storyPath']) ? story_source(d, n['storyPath']) : ''
        next false unless e[:globals].any? { |g| src.match?(/#\s*set_global\s*:\s*#{Regexp.escape(g)}\b/) } ||
                          e[:tasks].any? { |t| src.match?(/#\s*complete_task\s*:\s*#{Regexp.escape(t)}\b/) }

        Array(n['eventMappings']).grep(Hash).any? do |m|
          m['eventPattern'] == 'object_interacted' && names.any? { |w| m['condition'].to_s.match?(/(['"])#{Regexp.escape(w)}\1/) }
        end
      end
    end

    # ⚠️ a conversation keyed on deduction_closed or an outcome can end the debrief the close opens (§5.5)
    def self.dl12_close_calls(d)
      keys = ['deduction_closed'] + d.suspects.map { |s| "deduction_outcome_#{s}" }
      d.npcs.flat_map do |n|
        Array(n['eventMappings']).grep(Hash).filter_map do |m|
          g = m['eventPattern'].to_s[/\Aglobal_variable_changed:(\w+)\z/, 1]
          next unless keys.include?(g) && %w[person-chat video-call phone-chat].include?(m['conversationMode'])

          warn_("DL12: conversation on '#{g}' for '#{n['id']}' can end the debrief: key it on a global onClose sets at Finish")
        end
      end
    end

    def self.dl12_nudge_reads(d)
      return [] if d.ded['nudge'] == true

      stories(d).filter_map do |path, _|
        name = story_source(d, path)[/\bdeduction_decidable_\w+/]
        warn_("DL12: '#{path}' reads '#{name}', which the runtime never writes unless nudge is true") if name
      end
    end

    # ⚠️ an npc-route witness that cannot report (no social.characters entry with a reports threshold)
    def self.dl12_witnesses(d)
      chars = d.social['characters'].is_a?(Hash) ? d.social['characters'] : {}
      d.cells.values.flat_map { |c| Array(c['routes']).grep(Hash) }.select { |r| r['via'] == 'npc' }.map { |r| r['id'] }.uniq.filter_map do |n|
        next if d.suspects.include?(n)
        next if Array(chars.dig(n, 'thresholds')).grep(Hash).any? { |t| t['id'] == 'reports' }

        warn_("DL12: witness '#{n}' has no social.characters entry with a reports threshold")
      end
    end

    # ⚠️ a device verdict straight in a plain object's triggerOnInteract, with no warned confirm (§7.4)
    def self.dl12_devices(d)
      room_objects(d).filter_map do |o|
        next unless Array(o['triggerOnInteract']).grep(Hash).any? { |a| a['type'] == 'verdict' }

        warn_("DL12: device verdict on '#{o['id']}' has no warned confirm: wrap it in confirm_action")
      end
    end

    # ---- DL18: every cell has a route, and each route exists, grants the fact and has a place ---------------

    def self.route_source(d, via, id)
      case via
      when 'trigger' then Array(d.json['triggers']).grep(Hash).find { |t| t['id'] == id }
      when 'timer' then Array(d.json['timers']).grep(Hash).find { |t| t['id'] == id }
      when 'object' then room_objects(d).find { |o| o['id'] == id }
      when 'npc' then d.npcs.find { |n| n['id'] == id }
      end
    end

    # Whether the route's source grants the fact (an object grants from its triggerOnInteract)
    def self.route_grants?(d, fact, via, source)
      case via
      when 'npc' then story_source(d, source['storyPath']).match?(/grant_fact\s*:\s*#{Regexp.escape(fact)}\b/)
      when 'object' then granted_cells(source['triggerOnInteract'], [fact]).any?
      when 'trigger' then granted_cells(source['actions'], [fact]).any?
      else granted_cells(source, [fact]).any?
      end
    end

    def self.dl18(d)
      issues = []
      d.cells.each do |f, cell|
        # an award the server earns itself (an item's revealsFacts, a flagRewards grant, a feed post) is a route too
        no_route = d.routes_of(f).empty? && !server_earned(d).include?(f) && !ValidateSocial::TopicClues.breakin_cell?(d, f)
        issues << err("DL18: fact '#{f}' has no route") if no_route
        Array(cell['routes']).grep(Hash).each do |r|
          next if ValidateSocial::TopicClues.engine_route?(d, f, r) # a reader or an objectTexts object (TC14, TO rules)

          issues.concat(dl18_route(d, f, r))
        end
      end
      client_grants(d).each do |via, id, f|
        next if Array(d.cells[f]['routes']).grep(Hash).any? { |r| r['via'] == via && r['id'] == id }

        issues << warn_("DL18: fact '#{f}' is granted by #{via} '#{id}', which its routes do not list")
      end
      issues.concat(dl18_prints(d))
    end

    def self.dl18_route(d, fact, route)
      via = route['via']
      id = route['id']
      return [] unless PLACED_VIAS.include?(via) || via == 'npc'

      source = route_source(d, via, id)
      return [err("DL18: fact '#{fact}' lists route #{via} '#{id}', which does not exist")] unless source
      unless route_grants?(d, fact, via, source)
        if via == 'object' && ValidateSocial::TopicClues.breakin_cell?(d, fact) &&
           d.ded['topicClues']['breakIns'].any? { |s, b| fact.start_with?("tc_#{s}_") && b.is_a?(Hash) && b['object'] == id }
          return [err("DL18: fact '#{fact}' lists route object '#{id}': a break-in cell needs no route to its break-in object: " \
                      'POST deduction/breakin earns it, and the casebook uses breakIns.name')]
        end
        return [err("DL18: fact '#{fact}' lists route #{via} '#{id}', which grants nothing of the kind")]
      end
      return [err("DL18: route #{via} '#{id}' of fact '#{fact}' has no place")] if PLACED_VIAS.include?(via) && !text?(route['place'])
      return [] if via != 'npc' || text?(route['place']) || text?(d.people.dig(id, 'name'))

      [err("DL18: route npc '#{id}' of fact '#{fact}' has no place, and '#{id}' has no social.people name to show")]
    end

    # ⚠️ a fingerprint_identified:<owner> trigger when that owner's prints are on more than one object (§7.7)
    def self.dl18_prints(d)
      Array(d.json['triggers']).grep(Hash).filter_map do |t|
        owner = t['on'].to_s[/\Afingerprint_identified:(.+)\z/, 1]
        next unless owner

        surfaces = room_objects(d).count { |o| o['hasFingerprint'] && o['fingerprintOwner'] == owner }
        next if surfaces <= 1

        warn_("DL18: trigger '#{t['id']}' fires on fingerprint_identified:#{owner}, whose prints are on #{surfaces} objects: " \
              'any of them sets it off')
      end
    end

    # ---- DL5: the solution equals the truth ------------------------------------------------------------------

    # The truth (every cell held), memoised; nil on a bad rule
    def self.truth(d)
      d.memo.fetch(:truth) { d.memo[:truth] = EVAL.truth(d.ded, d.intel_facts) }
    end

    # A suspect's truth as the solution writes it: the matched profile's id, 'clear' or 'undetermined'
    def self.truth_word(entry)
      return entry['matched'] if entry['status'] == EVAL::GUILTY

      entry['status']
    end

    def self.dl5(d)
      # a topic-clue case's solution is the dealer's, authored {} (TC2); TC10 checks the deal matches the profiles
      return [] if ValidateSocial::TopicClues.on?(d.json)

      t = truth(d)
      return [] unless t

      solution = d.hash_at('solution')
      issues = (solution.keys - d.suspects).map { |s| err("DL5: solution names '#{s}', which is not a suspect") }
      d.suspects.each do |s|
        next issues << err("DL5: solution has no entry for '#{s}'") unless solution.key?(s)

        said = solution[s]
        ok = said.nil? ? t[s]['status'] == EVAL::CLEAR : t[s]['status'] == EVAL::GUILTY && t[s]['profiles'][said] == 'T'
        issues << err("DL5: solution says '#{s}' is '#{said || 'clear'}' but the clues make them '#{truth_word(t[s])}'") unless ok
      end
      issues.concat(dl5_count(d, t))
    end

    def self.dl5_count(d, t)
      guilty = d.suspects.count { |s| t[s]['status'] == EVAL::GUILTY }
      k = d.ded['guiltyCount']
      return [err("DL5: guiltyCount is #{k} but the clues make #{guilty} guilty")] if EVAL.js_int?(k) && k != guilty
      return [warn_('DL5: the clues make nobody guilty')] if guilty.zero? && k != 0

      []
    end

    # ---- DL28: a cell that comes only from dusting (§7.7, §7.11) ---------------------------------------------

    PRINT_EVENT = /\Afingerprint_(?:identified|collected):/.freeze

    def self.dl28(d)
      d.cells.filter_map do |f, cell|
        routes = Array(cell['routes']).grep(Hash)
        next if routes.empty?
        next unless routes.all? { |r| r['via'] == 'trigger' && route_source(d, 'trigger', r['id'])&.dig('on').to_s.match?(PRINT_EVENT) }

        warn_("DL28: fact '#{f}' comes only from dusting: add a fallback route that a lost lift (identified: false) opens, " \
              'or a second surface')
      end
    end

    # ---- DL29: a verdict armed by the nudge (§7.11) ----------------------------------------------------------

    DECIDABLE = /\bdeduction_decidable_\w+/.freeze

    def self.dl29(d)
      issues = []
      Array(d.json['triggers']).grep(Hash).each do |t|
        has_verdict = false
        each_hash(t['actions']) { |h| has_verdict ||= h['type'] == 'verdict' }
        global = [t['on'], t['condition']].grep(String).join(' ')[DECIDABLE]
        next unless has_verdict && global

        issues << err("DL29: trigger '#{t['id']}' runs a verdict on '#{global}': arm a verdict from a call or an earned global, never the nudge")
      end
      room_objects(d).each do |o|
        data = o['minigameData'].is_a?(Hash) ? o['minigameData'] : {}
        auth = [o['authVar'], data['authVar']].grep(String).find { |v| v.match?(/\Adeduction_decidable_/) }
        issues << err("DL29: object '#{o['id']}' arms on '#{auth}': arm a verdict from a call or an earned global, never the nudge") if auth
      end
      issues
    end

    # ---- DL34 (lints_extra X14): a server-run action's condition is in the server's grammar ----------------------

    # The server runs these lists itself (deduction_case.rb run_deduction_actions!) and reads each action's
    # `condition` with BreakEscape::ActionCondition: anything outside that grammar is false, so the action silently
    # never runs. The escalation steps' `actions` lists are left to the engine-wide action-condition check.
    def self.dl34(d)
      named_lists(d).reject { |name, _| name.start_with?('escalation[') }.flat_map do |name, list|
        list.grep(Hash).each_with_index.filter_map do |a, i|
          next unless a.key?('condition')

          cond = a['condition']
          next if BreakEscape::ActionCondition.well_formed?(cond)

          err("DL34: stakes list '#{name}'[#{i}] (#{a['type']}) has condition #{cond.inspect}, which the server cannot " \
              "read, so the action never runs: #{condition_fix(cond)}")
        end
      end
    end

    # One term of a condition rewritten into the grammar where the slip is a common one (a bare name, ==, !=, not)
    def self.fix_term(part)
      return part if %w[&& ||].include?(part)

      t = part.strip.sub(/\Anot\s+/, '!')
      if (m = t.match(/\A(!*)\s*(?:globalVars\.)?(\w+)\z/))
        "#{part[/\A\s*/]}#{m[1]}globalVars.#{m[2]}#{part[/\s*\z/]}"
      elsif (m = t.match(/\A(?:globalVars\.)?(\w+)\s*(===|!==|==|!=|>=|<=|>|<)\s*(.+)\z/))
        op = { '==' => '===', '!=' => '!==' }.fetch(m[2], m[2])
        "#{part[/\A\s*/]}globalVars.#{m[1]} #{op} #{m[3]}#{part[/\s*\z/]}"
      else
        part
      end
    end

    # What to write instead of a condition outside the grammar
    def self.condition_fix(cond)
      grammar = 'join terms with && and || (no parentheses); a term is globalVars.x, !globalVars.x, or globalVars.x ' \
                "followed by ===, !==, >, <, >= or <= and true, false, null, a number or a quoted string"
      return "write it as a string; #{grammar}" unless cond.is_a?(String)

      t = cond.strip
      return "remove the empty condition, or #{grammar}" if t.empty?
      return "drop the parentheses (split the action in two if you need both branches); #{grammar}" if t.match?(/[()]/)

      fixed = t.gsub(/\s+and\s+/, ' && ').gsub(/\s+or\s+/, ' || ').split(/(&&|\|\|)/).map { |part| fix_term(part) }.join
      if fixed != t && BreakEscape::ActionCondition.well_formed?(fixed)
        "write #{fixed.inspect} (a global is globalVars.<name>; equality is === and !==)"
      else
        grammar
      end
    end

    # ---- DL35 (lints_extra X12): an end-game room opens only from stakes.onClose ------------------------------

    # *End-game rooms*: the rooms stakes.onClose unlocks. An NPC that can open one (its unlockable lists it, or its
    # ink has #unlock_door for it) lets the player in before the case is closed.
    def self.dl35(d)
      end_game = Array(d.hash_at('stakes')['onClose']).grep(Hash).select { |a| a['type'] == 'unlock_door' }
                                                       .map { |a| a['room_id'] }.grep(String).uniq
      return [] if end_game.empty?

      d.npcs.flat_map do |n|
        listed = strings(n['unlockable']) & end_game
        tagged = story_source(d, n['storyPath']).scan(UNLOCK_TAG).flatten & end_game
        listed.map { |r| dl35_msg(n, r, 'unlockable lists') } + (tagged - listed).map { |r| dl35_msg(n, r, 'ink has #unlock_door for') }
      end.uniq
    end

    def self.dl35_msg(npc, room, how)
      err("DL35: NPC '#{npc['id']}' #{how} '#{room}', an end-game room stakes.onClose unlocks: it would open before " \
          "the case is closed. End-game rooms open only from onClose; drop it from the NPC")
    end

    # ---- DL36 (lints_extra X16): an onEarn global is read with a deduction_closed guard ------------------------

    # The server skips onEarn once the case is disclosed (milestone R1 EQ1); a client reader of an onEarn global
    # (ink, a trigger, an event mapping) should still check deduction_closed, so a late earn changes nothing. Warning.
    def self.dl36(d)
      keys = {}
      d.hash_at('onEarn').each do |cell, list|
        Array(list).grep(Hash).each { |a| (keys[a['key']] ||= cell) if a['type'] == 'set_global' && a['key'].is_a?(String) }
      end
      return [] if keys.empty?

      dl36_readers(d).flat_map do |where, texts, guards|
        read = texts.join(' ')
        next [] if (texts + guards).join(' ').match?(/\bdeduction_closed\b/)

        keys.select { |g, _| read.match?(/(?<![\w])#{Regexp.escape(g)}(?!\w)/) }.map do |g, cell|
          warn_("DL36: onEarn.#{cell} sets '#{g}', which #{where} reads without a deduction_closed guard: add " \
                '!globalVars.deduction_closed to its condition (not deduction_closed in ink) so an earn after the close changes nothing')
        end
      end.uniq
    end

    # [where, [texts that read], [texts that may guard]] for every reader: a trigger (its `on` and condition), an
    # event mapping (its pattern and condition), an ink choice (its conditions; guarded also by the choices it sits
    # under) and an ink line inside a conditional (its block and inline heads; guarded also by its choices)
    def self.dl36_readers(d)
      out = Array(d.json['triggers']).grep(Hash).map { |t| ["trigger '#{t['id']}'", [t['on'], t['condition']].grep(String), []] }
      each_hash_owned(d.json) do |h, owner|
        Array(h['eventMappings']).grep(Hash).each do |m|
          out << ["an eventMappings entry of '#{h['id'] || owner}'", [m['eventPattern'], m['condition']].grep(String), []]
        end
      end
      stories(d).each do |path, n|
        st = ink_structure(d, path)
        above = ->(c) { c ? [c[:cond]] + above.call(c[:parent]) : [] }
        st[:choices].each { |c| out << ["NPC '#{n['id']}' ink (a choice in '#{c[:knot]}')", [c[:cond]], above.call(c)] unless c[:cond].empty? }
        st[:lines].each do |e|
          heads = e[:blocks] + e[:inline]
          out << ["NPC '#{n['id']}' ink (a line in '#{e[:knot]}')", heads, e[:open].flat_map { |c| above.call(c) }] if heads.any?
        end
      end
      out
    end

    # ---- lints_extra X17: DL37, a server-written deduction global compared to '' ---------------------------------

    # The server writes deduction_* globals only when it has a value: before that the global is absent (the server's
    # globals, and the client's when undeclared), so `=== ''` is never true and `!== ''` always is. Ink reads its VAR
    # default and is not checked here. An error, not a warning: a client holding '' and a server holding no key
    # made the same condition true on one side and false on the other (eh_lodge, fixed 817083f47), and the
    # truthiness test it asks for is the same on both sides.
    EMPTY_CMP = /globalVars\.(deduction_\w+)\s*([!=]==?)\s*(?:''|"")|(?:''|"")\s*([!=]==?)\s*globalVars\.(deduction_\w+)/.freeze

    def self.dl37(d)
      out = []
      each_hash_owned(d.json) do |h, owner|
        h.each do |k, v|
          next unless k.match?(/condition\z/i) || k == 'on'

          strings(v).each do |cond|
            cond.scan(EMPTY_CMP) do |g1, op1, op2, g2|
              g = g1 || g2
              fix = (op1 || op2).start_with?('=') ? "!globalVars.#{g}" : "globalVars.#{g}"
              where = h['id'] || owner || h['type'] || 'the scenario'
              out << err("DL37: '#{where}' #{k} compares '#{g}' to '': the server writes it only with a value, so before " \
                           "that it is absent, not ''; write #{fix}")
            end
          end
        end
      end
      out.uniq
    end

    # ---- lints_extra X18: DL38, a trigger route whose room cannot be traced -----------------------------------------

    # The server grants a trigger route's claim only once the player has reached its room (deduction_claim_ok?), so a
    # trigger whose room the routes cannot infer (it listens on a global nothing in a room writes, a timer, a wildcard)
    # can never be claimed. An explicit `room` on the route fixes it. A KO drop (no room by design) is DL30's.
    def self.dl38(d)
      d.cells.keys.flat_map do |fact|
        d.routes_of(fact).filter_map do |r|
          next unless r['via'] == 'trigger' && !text?(r['room'])
          next unless Array(d.json['triggers']).grep(Hash).any? { |t| t['id'] == r['id'] }

          # a KO drop (ROUTES::NONE) is DL30's
          next unless route_room(d, r).nil?

          err("DL38: '#{fact}' trigger route '#{r['id']}' has no room the routes can infer, so the server never grants its claim: " \
              "add \"room\" to the route (the room where the player earns it)")
        end
      end
    end

    # ---- lints_extra X19: DL39, a plain fact both a flag reward and a client grant award -----------------------------

    # In a case the server withholds every fact a flagRewards grant_fact or grant_facts awards from the bootstrap
    # (earned_facts.rb award_source_fact_ids), so the client cannot grant it: a client grant_fact of the same plain
    # (non-cell) fact fails. A cell is claimed by its route instead (DL30).
    def self.dl39(d)
      rewards = Set.new
      walk_flag_rewards(d.json) { |f| rewards << f }
      rewards -= d.cells.keys
      return [] if rewards.empty?

      plain_client_grants(d).select { |f, _| rewards.include?(f) }.map do |f, where|
        warn_("DL39: fact '#{f}' is a flag reward (flagRewards) and #{where} grants it too: the server withholds a " \
              'flag-reward fact from the client, so that grant fails; award it by one route only')
      end.uniq
    end

    def self.walk_flag_rewards(node, &block)
      each_hash(node) do |h|
        next unless h.key?('flagRewards')

        list = h['flagRewards'].is_a?(Hash) ? h['flagRewards'].values : Array(h['flagRewards'])
        list.grep(Hash).each do |r|
          yield r['fact'] if r['type'] == 'grant_fact' && r['fact'].is_a?(String)
          strings(r['facts']).each(&block) if r['type'] == 'grant_facts'
        end
      end
    end

    # [[fact, where]] for every grant_fact / grant_facts the client runs (outside flagRewards and the server-run
    # social.deduction lists), and every ink #grant_fact tag
    def self.plain_client_grants(d)
      out = []
      walk = lambda do |node, owner|
        case node
        when Hash
          where = "'#{node['id'] || owner}'"
          out << [node['fact'], where] if node['type'] == 'grant_fact' && node['fact'].is_a?(String)
          strings(node['facts']).each { |f| out << [f, where] } if node['type'] == 'grant_facts'
          own = node['id'].is_a?(String) ? node['id'] : owner
          node.each { |k, v| walk.call(v, own) unless k == 'flagRewards' }
        when Array then node.each { |v| walk.call(v, owner) }
        end
      end
      walk.call(d.json.merge('social' => d.social.reject { |k, _| k == 'deduction' }), 'the scenario')
      d.npcs.each do |n|
        story_source(d, n['storyPath']).scan(/#\s*grant_fact\s*:\s*(\w+)/) { |(f)| out << [f, "NPC '#{n['id']}' ink"] }
      end
      out
    end

    # ---- lints_extra X24: DL41, an ink clue list out of step with the case's clue facts ------------------------------

    # An ink file that calls clue_count() keeps a hand-written list: one `VAR se_intel_<fact>` per clue fact. When the
    # list and the scenario's clue facts (the social.intelFacts with a `deduction.clue`) differ, the count is wrong
    # (a fact added to the scenario and not the ink never counts; a stale VAR never moves).
    def self.dl41(d)
      want = d.cells.select { |_, c| c['clue'].is_a?(String) }.keys.to_set
      stories(d).filter_map do |path, n|
        src = story_source(d, path)
        next unless src.match?(/\bclue_count\s*\(/)

        have = src.scan(/^\s*VAR\s+se_intel_(\w+)/).flatten.to_set
        next if have == want

        miss = (want - have).to_a.sort
        stale = (have - want).to_a.sort
        bits = []
        bits << "no VAR for clue fact#{'s' if miss.size > 1} #{miss.join(', ')}" unless miss.empty?
        bits << "VAR#{'s' if stale.size > 1} #{stale.map { |f| "se_intel_#{f}" }.join(', ')} for no clue fact" unless stale.empty?
        warn_("DL41: NPC '#{n['id']}' ink calls clue_count() but its se_intel_* VARs differ from the scenario's clue facts: #{bits.join('; ')}")
      end
    end

    # ---- Showcase fixes BF-L: DL42 to DL44 ---------------------------------------------------------------------------

    # DL42: a non-takeable object whose triggerOnInteract grants case facts runs the trigger and returns before any
    # readable text shows (interactions.js), so its text reaches the player only through the trigger's own hint. That
    # hint must be the BF-E1 readable panel (`display: "panel"`), or the text is a toast that fades and cannot be
    # re-read. Readable `text` does not exempt the object. A list with no hint shows only the "Noted" toast.
    def self.dl42(d)
      room_objects(d).filter_map do |o|
        next if o['takeable'] == true

        list = o['triggerOnInteract']
        list = [list] if list.is_a?(Hash)
        list = Array(list).select { |a| a.is_a?(Hash) }
        next unless list.any? { |a| %w[grant_fact grant_facts].include?(a['type']) }

        hints = list.select { |a| a['type'] == 'hint' }
        next if hints.any? { |a| a['display'] == 'panel' }

        id = o['id'] || o['name']
        if hints.empty?
          warn_("DL42: '#{id}' grants case facts with no text to read; add a hint with display: \"panel\".")
        else
          warn_("DL42: '#{id}' grants case facts but shows its text only as a toast; give its hint display: \"panel\".")
        end
      end
    end

    # DL43: a final call that waits on a global says nothing about what it waits for unless strings.notesHow does.
    def self.dl43(d)
      rg = d.hash_at('verdicts', 'finalCall')['requireGlobal']
      return [] unless text?(rg)
      return [] if text?(d.hash_at('strings')['notesHow'])

      [warn_("DL43: verdicts.finalCall waits for '#{rg}' and the board can't say what the call waits for; set strings.notesHow.")]
    end

    # DL44: an ink menu offers a name per suspect, each hidden by `deduction_verdict_<s> == ""`, while a JSON trigger
    # writes verdicts of the other kind for two or more of those suspects: the names left in the menu read as the
    # game's answer. Per-suspect ink #verdict lines are not a bulk channel (each sits behind its own confirm, DL40).
    CALL_KINDS = %w[report accuse act].freeze
    VERDICT_COND = /deduction_verdict_(\w+)\s*(?:==|!=)\s*""/.freeze

    def self.dl44(d)
      json_calls = json_verdict_writes(d)
      return [] if json_calls.empty?

      stories(d).flat_map do |path, n|
        st = ink_structure(d, path)
        groups = st[:choices].group_by { |c| siblings(st, c).first.object_id }.values
        groups.filter_map do |group|
          menu = group.filter_map do |c|
            s = c[:cond][VERDICT_COND, 1]
            kind = s && menu_verdict_kind(st, c, s)
            [s, kind] if kind
          end
          next if menu.map(&:first).uniq.size < 2

          menu_call = menu.map(&:last).any? { |k| CALL_KINDS.include?(k) }
          names = menu.map(&:first).uniq
          hits = json_calls.select { |w| names.include?(w[:suspect]) && w[:call] != menu_call }
          next if hits.map { |w| w[:suspect] }.uniq.size < 2

          warn_("DL44: NPC '#{n['id']}' ink (knot '#{group.first[:knot]}') menu hides #{hits.map { |w| w[:suspect] }.uniq.join(', ')} " \
                "once a call lands from #{hits.map { |w| w[:where] }.uniq.join(', ')}, so the last name left reads as the answer. " \
                'Keep every name and divert an already-called one to a line that says so, or gate the other channel after this menu.')
        end
      end
    end

    # ---- DL47: hearsay (mistakes-cost plan 6.1) --------------------------------------------------------------------

    # An intel fact with a `hearsay` block is what one person says about a suspect: client-held and never graded. The
    # block names a suspect of the case and a clue (and, when given, that clue's slot); the fact has no `deduction`
    # block (the evaluator must never count it); the source is a social.people id; and the text is reported speech, so a
    # false item never reads as plain fact: it opens with the source's name (full, or its first word) and a reporting verb.
    HEARSAY_VERBS = %w[says said tells told claims claimed reckons reckoned thinks thought heard hears mentions mentioned
                       swears swore reports reported insists insisted whispers whispered remembers remembered recalls
                       recalled believes believed suspects suspected maintains maintained adds added].freeze

    def self.dl47(d)
      out = []
      d.intel_facts.each do |id, f|
        next unless f.is_a?(Hash)

        if f.key?('hearsay')
          out.concat(dl47_fact(d, id, f))
        elsif f.key?('debriefText')
          # The server only reads debriefText from a hearsay fact (deduction_routes.rb), so here it is silently dropped
          # (MCI B R3 m3). A fact whose `hearsay` key is mistyped lands in this branch too.
          out << warn_("DL47: intel fact '#{id}' has `debriefText` but no valid `hearsay` block; the debrief ignores it and shows the default line")
        end
      end
      out
    end

    # DL53: a quest `item` is what the hand-in checks the inventory for (DeductionCase#deduction_holds_item?, by id or type),
    # so the player must be able to obtain it: a takeable world item or container content (id or type match), a start
    # item, an NPC itemsHeld entry, a declared give_item grant, or an ink #give_item tag. Without one the quest can never finish.
    def self.dl53(d)
      quests = d.ded['quests']
      return [] unless quests.is_a?(Hash)

      sources = []
      rooms = d.json['rooms']
      # a `dispenses` container hands its contents straight to the inventory, takeable or not (PQ S8 m5)
      if rooms
        each_hash(rooms) do |h|
          sources << h if h['takeable'] == true
          Array(h['contents']).each { |c| sources << c if c.is_a?(Hash) } if h['dispenses'] == true
        end
      end
      Array(d.json['startItemsInInventory']).each { |i| sources << i if i.is_a?(Hash) }
      ValidateSocial.npc_records(d.json).each { |n| Array(n['itemsHeld']).each { |i| sources << i if i.is_a?(Hash) } }
      carried_items(d).each { |_l, i| sources << i }
      names = sources.flat_map { |h| [h['id'], h['type']] }.compact.map(&:to_s)
      # comments are authors' notes: a `// #give_item:x` line grants nothing (PQ S8 m5)
      ink = ink_texts(d).map { |t| ValidateSocial::Doom.strip_ink_comments(t) }.join("\n")
      quests.each_with_object([]) do |(q, def_), issues|
        item = def_.is_a?(Hash) ? def_['item'] : nil
        next unless item.is_a?(String) && !item.empty?
        next if names.include?(item) || ink.match?(/#give_item:[^\n]*\b#{Regexp.escape(item)}\b/)

        issues << err("DL53: quest '#{q}' needs the item '#{item}' for its hand-in, but no world item, container content, start item, itemsHeld entry or give_item grant makes it; the player can never hold it (leave `item` out for a talk quest)")
      end
    end

    QUEST_CLOSED_TEXT_MAX = 200

    # DL55: a quest's `closedBy` (the story closes the quest: the server refuses its hand-in and the casebook row says
    # closedText) needs closedText and a declared boolean global with initial value false; closedText needs closedBy and
    # is plain panel text (no markup, braces or control characters, 200 characters at most). It is never spoken, so no
    # TTS pass reads it.
    def self.dl55(d)
      quests = d.ded['quests']
      return [] unless quests.is_a?(Hash)

      globals = d.json['globalVariables'].is_a?(Hash) ? d.json['globalVariables'] : {}
      quests.each_with_object([]) do |(id, q), issues|
        next unless q.is_a?(Hash) && (q.key?('closedBy') || q.key?('closedText'))

        at = "DL55: quest '#{id}'"
        by = q['closedBy']
        text = q['closedText']
        if q.key?('closedBy')
          if !text?(by)
            issues << err("#{at}: closedBy must be the name of a declared global")
          elsif !globals.key?(by)
            issues << err("#{at}: closedBy '#{by}' is not declared in globalVariables")
          elsif globals[by] != false
            issues << err("#{at}: closedBy '#{by}' must be a boolean global with initial value false")
          end
          issues << err("#{at}: closedBy needs a closedText (the line the Quests row shows once it is closed)") unless q.key?('closedText')
        elsif q.key?('closedText')
          issues << err("#{at}: closedText needs a closedBy global; without one the quest never closes this way")
        end
        next unless q.key?('closedText')

        if !text?(text)
          issues << err("#{at}: closedText must be a non-empty string")
        elsif text.length > QUEST_CLOSED_TEXT_MAX
          issues << err("#{at}: closedText is #{text.length} characters; keep it to #{QUEST_CLOSED_TEXT_MAX}")
        elsif text.match?(/[[:cntrl:]<>{}]/)
          issues << err("#{at}: closedText must be plain text: no markup, braces or control characters")
        end
      end + dl55_gate(d, quests)
    end

    # DL55 (vish R1 m3), a warning: closedBy on a countsToGate quest can take the seal out of reach. The server sets
    # pq_seal once `gate` innocent countsToGate members have handed in, and a closed quest can never be handed in. When
    # fewer than `gate` countsToGate quests have no closedBy, closing the others can leave the seal unreachable.
    def self.dl55_gate(d, quests)
      gate = d.ded['gate']
      return [] unless gate.is_a?(Integer) && gate.positive?

      counting = quests.select { |_id, q| q.is_a?(Hash) && q['countsToGate'] == true }
      closable = counting.select { |_id, q| q.key?('closedBy') }.keys
      return [] if closable.empty?

      sure = counting.size - closable.size
      return [] if sure >= gate

      [warn_("DL55: quests #{closable.map { |id| "'#{id}'" }.join(', ')} count to the gate and can be closed by closedBy, " \
             "leaving #{sure} countsToGate quest(s) that cannot close, fewer than gate #{gate}. The seal (pq_seal) needs " \
             "#{gate} innocent countsToGate hand-ins, and a closed quest is never handed in, so one burned route could " \
             'put the seal out of reach. Add countsToGate quests without closedBy (a cultist hand-in never counts, so ' \
             'leave room for them too), lower gate, or make sure nothing needs the seal.')]
    end

    # DL54: `holdDebriefUntil` names the globals that must all be true before the debrief launches by itself. The engine
    # reads them from gameState, and ink only syncs a declared global (or a global_* name) there, so an undeclared name
    # is never true and the debrief would never pop up on its own (m08 review R1, B1). A name nothing ever sets is a warning.
    def self.dl54(d)
      return [] unless d.ded.key?('holdDebriefUntil')

      raw = d.ded['holdDebriefUntil']
      names = raw.is_a?(Array) ? raw : [raw]
      if names.empty? || !names.all? { |n| text?(n) }
        return [err('DL54: holdDebriefUntil must be a global name or a non-empty list of global names')]
      end

      rest = d.json.reject { |k, _| k == 'globalVariables' }
      rest = rest.merge('social' => social_without_hold(rest['social']))
      data = JSON.generate(rest)
      ink = ink_texts(d)
      names.uniq.each_with_object([]) do |g, issues|
        unless d.ctx.all_globals.key?(g) || g.start_with?('global_')
          issues << err("DL54: holdDebriefUntil '#{g}' is not declared in globalVariables; ink only syncs declared (or global_*) globals, so the debrief would never launch by itself")
          next
        end
        pat = /\b#{Regexp.escape(g)}\b/
        next if data.match?(pat) || ink.any? { |t| t.match?(pat) }

        issues << warn_("DL54: holdDebriefUntil '#{g}' is never set by ink or a mapping; the debrief would never launch by itself")
      end
    end

    def self.social_without_hold(social)
      return social unless social.is_a?(Hash) && social['deduction'].is_a?(Hash)

      social.merge('deduction' => social['deduction'].reject { |k, _| k == 'holdDebriefUntil' })
    end

    # ---- DL50: dealt cases (personal-quests plan 3.3, 4.6, 4.7) -------------------------------------------------------
    # Silent without `social.deduction.roleSets`. With one: the dealer enumerates every deal the rules can draw for the
    # scenario's `cultists` range and for `maxRangeProven`, and each of R1 to R12 must hold for each; the fixtures must
    # pass too. A dealt case authors neither `guiltyCount` nor a clue `count`, which would show the drawn count (plan 4.6).
    # Prints one INFO line with the deal count and the failure count.
    def self.dl50(d)
      dealer = BreakEscape::DeductionDealer
      return [] unless d.ded.key?('roleSets')

      return [err('DL50: roleSets must be an object')] unless dealer.role_sets?(d.json)

      issues = []
      issues << err('DL50: a dealt case must not author guiltyCount (the drawn count would show)') if d.ded.key?('guiltyCount')
      d.clues.each_key do |id|
        issues << err("DL50: clue '#{id}' authors a count, which would show how many cultists were dealt") if d.clues[id].key?('count')
      end
      %w[cultists gate].each { |k| issues << err("DL50: a dealt case needs '#{k}'") unless d.ded.key?(k) }
      rs = d.ded['roleSets']
      issues << err("DL50: a dealt case needs roleSets.tide (the Q2a numbers are data, never a code default)") unless rs['tide'].is_a?(Hash)
      %w[marksPerCultist herrings hearsayTrue].each do |k|
        issues << err("DL50: a dealt case needs roleSets.rules.#{k} written out (never a code default)") unless rs['rules'].is_a?(Hash) && rs['rules'].key?(k)
      end
      issues.concat(dl50_quest_page(d))
      opening = begin
        opening_facts(d).to_a
      rescue StandardError
        nil
      end
      # The derived list wins when the lock graph yields one, or when nothing is written by hand; an empty derivation
      # leaves a hand-written requiredLocks (the fixture scenarios) in force as the fallback.
      derived = derived_required_locks(d)
      hand = d.json.dig('social', 'deduction', 'roleSets', 'requiredLocks')
      locks = derived.empty? && hand.is_a?(Hash) && !hand.empty? ? nil : derived
      if derived.empty? && !(hand.is_a?(Hash) && !hand.empty?) && d.ded['quests'].is_a?(Hash) && !d.ded['quests'].empty?
        issues << err("R12: a case with quests has no lock a quest tool opens; gate a real lock with a quest reward that sets pq_<member>_tool and unlocks the object, so R12 has something to check")
      elsif !derived.empty?
        issues << "ℹ️ INFO: SOCIAL: deduction: R12: required locks #{derived.keys.sort.join(', ')}"
      end
      issues.concat(dl51_route_text(d))
      result = dealer.run(d.json, opening: opening, locks: locks)
      result[:failures].each { |f| issues << err("DL50: #{f.rule}: #{f.message}") }
      counts = result[:counts].map { |r, n| "#{n} for #{r}" }.join(', ')
      issues << "ℹ️ INFO: SOCIAL: deduction: DL50: #{result[:deals]} deals counted (#{counts}; per-member checks cover every deal), " \
                "#{result[:failures].size} failure(s), #{dealer.fixtures(d.json).size} fixture(s) checked"
      issues
    rescue BreakEscape::DeductionDealer::RangeRefused, BreakEscape::DeductionDealer::BadRoleSets => e
      [err("DL50: #{e.message}")]
    end

    # R12's required locks, derived from the scenario's own locks (PQ 7b). R12 says no member's tool may be the only way
    # into a lock the case needs, so a required lock is one whose requirement (`requires`, `requiresGlobal`,
    # `requireGlobal`, `targetFlags`) names a quest tool global (`pq_<member>_tool`, set by a quest `reward`). Its routes
    # are every way in: each item that carries a key or card id the lock asks for, a lockpick for a pickable key lock,
    # each NPC whose `unlockable` lists the room, and one route per tool global it names. Returns {} when no lock is gated
    # by a tool yet (the dealer then has nothing to check, and says so in roleSets._why).
    def self.derived_required_locks(d)
      tool = /\Apq_\w+_tool\z/
      items = []
      each_hash(d.json) { |h| items << h if h['type'].is_a?(String) }
      out = {}
      add = lambda do |id, owner, rid|
        asked = %w[requires requireGlobal targetFlags].flat_map { |k| strings(owner[k]) }
        # `requiresGlobal` (top level, or under minigameData where the engine reads it) is an AND gate: the lock stays shut
        # until that global is true, so a tool named there is not a way in, it is a second thing every route must also have.
        and_gate = (strings(owner['requiresGlobal']) + strings(owner.dig('minigameData', 'requiresGlobal'))).grep(tool)
        tools = asked.grep(tool)
        next if owner['locked'] != true || (tools.empty? && and_gate.empty?)

        keys = asked - tools
        routes = tools.map { |t| "tool:#{t}" }
        routes += items.reject { |i| i.equal?(owner) }.select { |i| (%w[id key_id card_id].map { |k| i[k]&.to_s } & keys).any? }
                       .map { |i| (i['id'] || i['name'] || i['key_id'] || i['card_id']).to_s }
        routes << 'lockpick' if key_lock?(owner['lockType']) && owner['pickable'] != false
        routes += d.npcs.select { |n| rid && strings(n['unlockable']).include?(rid) }.map { |n| "npc:#{n['id']}" }
        routes = [] unless and_gate.empty? # every route is behind the tool: no way in without it
        out[id.to_s] = routes.uniq
      end
      ValidateSocial.rooms(d.json).each do |rid, room|
        add.call(rid, room, rid)
        each_hash(room) { |h| add.call(h['id'], h, nil) if h['id'].is_a?(String) && h.key?('locked') }
      end
      # A quest whose reward sets its tool global and unlocks an object is a server-applied way in: the reward's
      # `unlock_object` opens that lock for real (DeductionCase applies it), so the object is a required lock with the
      # tool as one route, beside whatever other ways the lock has (a key item, a lockpick, a helpful NPC).
      quests = d.ded['quests']
      if quests.is_a?(Hash)
        quests.each_value do |q|
          reward = q.is_a?(Hash) && q['reward'].is_a?(Array) ? q['reward'] : []
          globals = reward.select { |r| r.is_a?(Hash) && r['type'] == 'set_global' && r['value'] == true && r['key'].to_s.match?(tool) }.map { |r| r['key'] }
          reward.each do |r|
            next unless r.is_a?(Hash) && r['type'] == 'unlock_object' && !globals.empty?

            id = r['objectId'].to_s
            owner = nil
            each_hash(d.json) { |h| owner = h if h['id'] == id && h.key?('locked') }
            next unless owner && owner['locked'] == true
            next if out[id] == [] # an AND-gated lock has no way in; leave it empty so R12 errors

            routes = (out[id] || []) + globals.map { |g| "tool:#{g}" }
            routes += items.reject { |i| i.equal?(owner) }.select { |i| ([i['id'], i['key_id'], i['card_id']].compact.map(&:to_s) & strings(owner['requires'])).any? }
                           .map { |i| (i['id'] || i['name']).to_s }
            routes << 'lockpick' if key_lock?(owner['lockType']) && owner['pickable'] != false
            out[id] = routes.uniq
          end
        end
      end
      out
    end

    # Words a role-neutral text must not carry. A readable object, an OSINT block or a mail in a dealt case holds in every
    # deal, so its text may not state a mark or a clean value (the deal's templates and the cell text say those). DL51.
    # The list is derived from the template mark and clean lines (every segment of a line that is not a header, a
    # placeholder or a bare common word), then topped up with these words that the templates only imply.
    ROUTE_TEXT_EXTRA = [
      'codex', 'leaf', 'leaves', 'flask', 'tattoo', 'proxy', 'reading glasses', 'glasses case', 'below board',
      'hidden board', 'deepone', 'rite moved', '21:40', 'administrator login', 'seen 21:20', 'at the vestry reader',
      'no account', 'second login', 'hidden from the directory', 'a handle', 'not on the forum', 'own name', 'real name', 'hall door', 'never opened', 'deleted',
      'unopened'
    ].freeze
    # A mail that is itself the lure (it reaches every member the same way) may carry its own subject words; the lectern is
    # the Codex prop itself, the same in every deal.
    ROUTE_TEXT_ALLOWED_IN = { 'lodge_g_rite_time' => ['rite moved', '21:40'], 'lodge_gw_rite_time' => ['rite moved', '21:40'], 'lodge_codex_lectern' => ['codex'] }.freeze
    ROUTE_TEXT_SKIP_KEYS = %w[id url type handle person logo kind via mailbox address time folder fact grants].freeze

    def self.dl51_banned(d)
      rs = d.ded['roleSets']
      phrases = ROUTE_TEXT_EXTRA.dup
      (rs['templates'].is_a?(Hash) ? rs['templates'] : {}).each_value do |t|
        next unless t.is_a?(Hash)

        nodes = [t['mark']] + (t['clean'].is_a?(Hash) ? t['clean'].values : [])
        nodes.flatten.each do |n|
          next unless n.is_a?(Hash)

          Array(n['lines']).each_with_index do |line, i|
            next unless line.is_a?(String)
            next if i.zero? && line == line.upcase

            line.split(/\s{2,}|[,;]\s*|:\s+/).each do |seg|
              next if seg.include?('{') || seg == seg.upcase && seg =~ /[A-Z]{2}/

              seg = seg.downcase.gsub(/['"]/, '').sub(/\A(a|an|the)\s+/, '').strip
              phrases << seg if seg.split.size > 1 || seg =~ /\d/
            end
          end
        end
      end
      phrases.uniq.reject(&:empty?).map { |w| [w, Regexp.new("(?<![[:alnum:]])#{Regexp.escape(w)}(?![[:alnum:]])", Regexp::IGNORECASE)] }
    end

    def self.dl51_route_text(d)
      return [] unless d.ded['roleSets'].is_a?(Hash)

      banned = dl51_banned(d)
      issues = []
      check = lambda do |where, id, key, str|
        next unless str.is_a?(String)

        allowed = ROUTE_TEXT_ALLOWED_IN[id.to_s] || []
        hit = banned.find { |w, re| !allowed.include?(w) && re.match?(str) }
        next unless hit

        issues << err("DL51: #{where} '#{id}' says '#{hit[0]}' in its #{key}: a text that holds in every deal may not state or imply a mark or a clean value")
      end
      ValidateSocial.rooms(d.json).each do |rid, room|
        each_hash(room) do |h|
          next unless h['type'].is_a?(String)

          %w[name text observations].each { |k| check.call("object in room '#{rid}'", h['id'] || h['name'], k, h[k]) }
        end
      end
      scan = lambda do |node, owner|
        case node
        when Hash
          owner = node['id'] if node['id'].is_a?(String)
          node.each { |k, v| v.is_a?(String) && !ROUTE_TEXT_SKIP_KEYS.include?(k) ? check.call('social text', owner, k, v) : scan.call(v, owner) }
        when Array then node.each { |v| scan.call(v, owner) }
        end
      end
      scan.call(d.json.dig('social', 'osint'), nil)
      # Account profiles and an NPC's feed posts are static text too: they hold in every deal.
      scan.call(d.json['accountProfiles'], nil)
      d.npcs.each do |n|
        posts = n.dig('feed', 'posts')
        Array(posts).each { |post| check.call('feed post of NPC ' + n['id'].to_s, post['id'] || n['id'], 'text', post['text']) if post.is_a?(Hash) }
      end
      # The mail lives in seededMessages. The allowance is keyed on the root message id, so a nested highlight id
      # does not hide the message's own words.
      Array(d.json.dig('social', 'mailClient', 'seededMessages')).each do |m|
        next unless m.is_a?(Hash)

        %w[subject body].each { |k| check.call('mail', m['id'], k, m[k]) }
        Array(m['highlights']).each { |h| check.call('mail', m['id'], 'highlight text', h['text']) if h.is_a?(Hash) }
      end
      issues + dl51_mail_state(d)
    end

    # A message that grants a dealt cell may not sit in the inbox of the suspect who owns the mailbox: its read-state
    # (unread, or read) would state that member's mark or clean value before the dealt note does. A sent copy has no
    # read-state, and a shared box (the guest address) reads the same in every deal.
    def self.dl51_mail_state(d)
      cells = d.ded.dig('roleSets', 'cells')
      return [] unless cells.is_a?(Hash)

      cell_owner = {}
      cells.each { |sid, slots| slots.each_value { |f| cell_owner[f] = sid } if slots.is_a?(Hash) }
      owners = Array(d.json.dig('social', 'mailClient', 'mailboxes')).filter_map { |b| [b['id'], b['owner']] if b.is_a?(Hash) && b['owner'] }.to_h
      Array(d.json.dig('social', 'mailClient', 'seededMessages')).flat_map do |m|
        next [] unless m.is_a?(Hash) && m['folder'] != 'sent'

        owner = owners[m['mailbox']]
        Array(m['highlights']).filter_map do |h|
          next unless h.is_a?(Hash) && cell_owner.key?(h['grants']) && owner

          err("DL51: mail '#{m['id']}' grants the dealt cell '#{h['grants']}' from the inbox of #{owner}: its unread/read state would give that member's value away; put it in a shared box or a sent folder")
        end
      end
    end

    # A topic-clue case's Quests page (DL50 above runs only for dealt roles). A relic quest is skipped: the server writes
    # its pq_<id>_taken.
    def self.tc_quest_taken(d)
      quests = d.ded['quests']
      return [] unless d.ded['topicClues'].is_a?(Hash) && !d.ded.key?('roleSets') && quests.is_a?(Hash)

      quest_taken(d, quests.reject { |_, v| v.is_a?(Hash) && v['relic'] == true })
    end

    # With influence the server sets pq_<q>_taken on #quest_ask, for a keepsake (relic) quest only; the bare tag names
    # the speaker, so only the giver's own ink may use it
    def self.quest_asked?(texts, quest, giver)
      bare = giver ? '|(?!\\s*:)' : ''
      texts.match?(/#\s*quest_ask(?![\w-])(?:\s*:\s*#{Regexp.escape(quest)}(?![\w-])#{bare})/)
    end

    def self.quest_taken(d, quests)
      issues = []
      all_texts = ink_texts(d).join("\n")
      globals = d.json['globalVariables'].is_a?(Hash) ? d.json['globalVariables'] : {}
      influence = ValidateSocial::Influence.on?(d.json)
      quests.each do |q, quest|
        g = "pq_#{q}_taken"
        issues << err("DL50: quest '#{q}' needs a global #{g} (the casebook row shows only once it is set)") unless globals.key?(g)
        # The giver is the NPC the quest id names: its own story must set the global, not another giver's
        # (a tag copied between stories would otherwise satisfy two quests). A quest id that is no NPC id falls
        # back to every story.
        giver = d.npcs.find { |n| n['id'] == q }
        texts = giver ? npc_ink_texts(d, giver).join("\n") : all_texts
        where = giver ? "#{q}'s own ink" : 'ink'
        issues << err("DL50: #{where} does not set #{g}; the Quests page row for '#{q}' would never show") unless texts.match?(/#set_global:#{Regexp.escape(g)}:true/) ||
                                                                                            (influence && quest.is_a?(Hash) && quest['relic'] == true && quest_asked?(texts, q, giver))
      end
      issues
    end

    # The casebook Quests page (PQ S6b): every quest needs a `pq_<id>_taken` global that some story's ink sets (otherwise
    # its row never shows), and the case needs explicit `tiers` (ascending, first at 0) for the Below now line.
    def self.dl50_quest_page(d)
      quests = d.ded['quests']
      return [] unless quests.is_a?(Hash) && !quests.empty?

      issues = quest_taken(d, quests)
      tiers = d.ded['tiers']
      if !tiers.is_a?(Array) || tiers.empty?
        issues << err('DL50: a quests case needs social.deduction.tiers ([{at, label}], ascending, first at 0) for the Below now line')
      else
        ats = tiers.map { |t| t.is_a?(Hash) ? t['at'] : nil }
        labels_ok = tiers.all? { |t| t.is_a?(Hash) && t['label'].is_a?(String) && !t['label'].strip.empty? }
        issues << err('DL50: tiers need an integer `at` and a text `label` each') unless ats.all? { |a| a.is_a?(Integer) } && labels_ok
        issues << err('DL50: tiers must ascend and the first must be at 0') unless ats.all?(Integer) && ats.first == 0 && ats.each_cons(2).all? { |a, b| a < b }
      end
      issues
    end

    # ---- DL49: the casebook (mistakes-cost plan 8) -------------------------------------------------------------------
    # A lead's `leadFor` must name a cell (an intel fact with a `deduction` block), and the lead itself must not be a cell
    # or hearsay; `deduction.witnesses` must name social.people ids, and none may be a suspect (a suspect has a card).
    # DL52 (PQ S7a): the finale config under `accusation`. `finaleGlobals` values are known kinds; every `onGoBelow` list
    # holds only the allowed action types, a `set_global` carries no condition (its value comes from `finaleGlobals`), a
    # `lose_ally` carries no `text` (a replay would speak it twice), and `byTier` names real tiers.
    FINALE_KINDS = %w[tier_index tier_index_ge_1 standing wronged altar none_standing fed grade lost_ids rite_stopped
                      none_stopped].freeze
    GO_BELOW_TYPES = %w[unlock_door set_global lose_ally reveal_hostiles hint lighting_dip complete_task].freeze
    FINALE_ROLE_KEYS = %w[riteMembers altarObjects].freeze
    CREDIT_MEMBER_KEYS = %w[beaten wronged handed_cultist helped_innocent standing standing_downed untouched errand_open].freeze
    CREDIT_STAFF_KEYS = %w[errand_done errand_open].freeze

    def self.dl52(d)
      acc = d.ded['accusation']
      return [] unless acc.is_a?(Hash)

      issues = []
      fg = acc['finaleGlobals']
      if fg
        if fg.is_a?(Hash)
          fg.each do |k, kind|
            issues << err("DL52: finaleGlobals '#{k}' has kind #{kind.inspect}; use one of #{FINALE_KINDS.join(', ')}") unless FINALE_KINDS.include?(kind)
          end
        else
          issues << err('DL52: accusation.finaleGlobals must be an object { global: kind }')
        end
      end
      issues.concat(dl52_grades(acc, Array(d.ded['suspects']).length, d.ded['topicClues']))
      issues.concat(dl52_credits(acc['credits'], d.ded))
      og = acc['onGoBelow']
      if og
        return issues << err('DL52: accusation.onGoBelow must be an object') unless og.is_a?(Hash)

        labels = Array(d.ded['tiers']).filter_map { |t| t['label'].to_s.downcase if t.is_a?(Hash) }
        lists = { 'always' => og['always'], 'perStanding' => og['perStanding'], 'perAltar' => og['perAltar'] }
        (og['byTier'].is_a?(Hash) ? og['byTier'] : {}).each do |tier, list|
          lists["byTier.#{tier}"] = list
          unless labels.include?(tier.to_s.downcase) || tier.to_s.match?(/\A\d\z/)
            issues << err("DL52: onGoBelow.byTier '#{tier}' is not one of the tiers (#{labels.join(', ')})")
          end
        end
        lists.each do |name, list|
          next if list.nil?
          next issues << err("DL52: onGoBelow.#{name} must be a list of actions") unless list.is_a?(Array)

          list.each do |a|
            next issues << err("DL52: onGoBelow.#{name} holds a non-object entry") unless a.is_a?(Hash)

            issues << err("DL52: onGoBelow.#{name} may not run '#{a['type']}' (allowed: #{GO_BELOW_TYPES.join(', ')})") unless GO_BELOW_TYPES.include?(a['type'])
            issues << err("DL52: onGoBelow.#{name} has a set_global ('#{a['key']}') with a condition; use accusation.finaleGlobals for a value that depends on the record") if a['type'] == 'set_global' && a.key?('condition')
            issues << err("DL52: onGoBelow.#{name} has a lose_ally with `text`; a replay would repeat it") if a['type'] == 'lose_ally' && a.key?('text')
            issues << err("DL52: onGoBelow.#{name} uses {s} but only perStanding and perAltar expand it") if !%w[perStanding perAltar].include?(name) && a.to_s.include?('{s}')
          end
        end
      end
      FINALE_ROLE_KEYS.each do |k|
        next unless acc[k]

        issues << err("DL52: accusation.#{k} must be an object { member: id }") unless acc[k].is_a?(Hash) && acc[k].values.all? { |v| v.is_a?(String) }
      end
      %w[finaleBoss waveNpcs].each do |k|
        issues << err("DL52: accusation.#{k} must be a list of NPC ids") if acc[k] && !(acc[k].is_a?(Array) && acc[k].all?(String))
      end
      issues
    end

    # DL52, the ending's line per person: `credits` is keyed by suspect, or by a quest giver who is not one, and each
    # outcome is one the server can choose for them (a misspelt one would silently print nothing).
    def self.dl52_credits(credits, ded)
      return [] if credits.nil?
      return [err('DL52: accusation.credits must be an object { id: { outcome: line } }')] unless credits.is_a?(Hash)

      suspects = Array(ded['suspects'])
      givers = ded['quests'].is_a?(Hash) ? ded['quests'].keys - suspects : []
      credits.reject { |id, _| id.start_with?('_') }.flat_map do |id, lines|
        keys = suspects.include?(id) ? CREDIT_MEMBER_KEYS : givers.include?(id) ? CREDIT_STAFF_KEYS : nil
        next [err("DL52: accusation.credits names '#{id}', who is neither a suspect nor a quest giver")] unless keys
        next [err("DL52: accusation.credits.#{id} must be an object { outcome: line }")] unless lines.is_a?(Hash)

        lines.filter_map do |k, line|
          next err("DL52: accusation.credits.#{id} has outcome '#{k}'; use one of #{keys.join(', ')}") unless keys.include?(k)

          err("DL52: accusation.credits.#{id}.#{k} must be text") unless line.is_a?(String) && !line.strip.empty?
        end
      end
    end

    # DL52, graded endings: `fedAt` and `grades`, and both behind a `grade` finaleGlobals kind. The last grade must
    # reach fedAt - 1, or a count short of fed would have no grade of its own. `noneStoppedGrade` (NG1) names one of
    # the grades: a night not fed with no cultist beaten takes it.
    def self.dl52_grades(acc, members = 0, topic = nil)
      issues = []
      fed_at = acc['fedAt']
      fed_ok = fed_at.is_a?(Integer) && fed_at.positive?
      issues << err('DL52: accusation.fedAt must be a positive integer') if acc.key?('fedAt') && !fed_ok
      grades = acc['grades']
      grades_ok = grades.is_a?(Array) && grades.any? &&
                  grades.all? { |g| g.is_a?(Hash) && g['max'].is_a?(Integer) && g['id'].is_a?(String) && !g['id'].empty? } &&
                  grades.each_cons(2).all? { |a, b| a['max'] < b['max'] }
      issues << err('DL52: accusation.grades must be a list of { max, id } in rising max') if acc.key?('grades') && !grades_ok
      rows = Array(grades).grep(Hash)
      ids = rows.filter_map { |g| g['id'] }
      issues << err("DL52: a grade id may not be 'fed'; that is the grade of a fed night") if ids.include?('fed')
      issues << err('DL52: accusation.grades repeats an id') if ids.uniq.length != ids.length
      issues << err('DL52: a grade max may not be negative') if rows.any? { |g| g['max'].is_a?(Integer) && g['max'].negative? }
      if acc.key?('noneStoppedGrade') && !(acc['noneStoppedGrade'].is_a?(String) && grades_ok && ids.include?(acc['noneStoppedGrade']))
        issues << err("DL52: accusation.noneStoppedGrade must name one of accusation.grades (#{ids.join(', ')})")
      elsif acc.key?('noneStoppedGrade')
        issues.concat(dl52_none_stopped(acc, topic))
      end
      if fed_ok && members.positive? && fed_at > members
        issues << warn_("DL52: accusation.fedAt (#{fed_at}) is above the number of suspects (#{members}); no night can be fed")
      end
      return issues unless acc['finaleGlobals'].is_a?(Hash) && acc['finaleGlobals'].value?('grade')

      issues << err("DL52: the finaleGlobals kind 'grade' needs accusation.grades and accusation.fedAt") unless acc.key?('grades') && acc.key?('fedAt')
      if fed_ok && grades_ok && grades.last['max'] < fed_at - 1
        issues << err("DL52: the last grade's max (#{grades.last['max']}) must be at least fedAt - 1 (#{fed_at - 1})")
      end
      issues
    end

    # DL52: `noneStoppedGrade` changes only the ending's words, so warn where the score could still say won under them,
    # or where no `grade` global shows them.
    def self.dl52_none_stopped(acc, topic)
      id = acc['noneStoppedGrade']
      score = topic.is_a?(Hash) && topic['score'].is_a?(Hash) ? topic['score'] : {}
      issues = []
      unless score['lostIfNoneStopped'] == true
        issues << warn_("DL52: accusation.noneStoppedGrade: a night that stopped nobody shows the '#{id}' ending but can " \
                        'still be scored as won; set topicClues.score.lostIfNoneStopped to true')
      end
      if Array(score['wonGrades']).include?(id)
        issues << warn_("DL52: accusation.noneStoppedGrade: the '#{id}' ending a stopped-nobody night shows is also a " \
                        "won one; remove '#{id}' from topicClues.score.wonGrades or name a grade not listed there")
      end
      unless acc['finaleGlobals'].is_a?(Hash) && acc['finaleGlobals'].value?('grade')
        issues << warn_("DL52: accusation.noneStoppedGrade does nothing, so the player never sees '#{id}'; add a " \
                        "global of kind 'grade' to accusation.finaleGlobals")
      end
      issues
    end

    # DL51 (personal quests plan 4.6, "Fight behaviour"): nothing a member does in a fight may read a role. A member's
    # NPC record (hostile block, barks, chatter, event mappings, anything but the ink path and start knot) names no
    # role global (`pq_*_revealed|beaten|wronged|helped|lost`, `pq_finale`) and no role word; the dealer writes none of these, and a
    # fight cue that read one would show the role before the KO. The ink itself may read `_revealed`: it is true only
    # after the member's own reveal, which is public.
    FIGHT_ROLE_READ = /pq_[a-z0-9_]*(?:revealed|beaten|wronged|helped|lost)|pq_finale|pq_wrong_ko_finale|roleSets|\b(?:cultist|guilty|innocent|dealt)\b/i.freeze

    def self.dl51(d)
      return [] unless d.ded['quests'].is_a?(Hash)

      d.suspects.filter_map do |s|
        npc = d.npcs.find { |n| n['id'] == s }
        next unless npc

        text = JSON.generate(npc.reject { |k, _| %w[storyPath currentKnot].include?(k) })
        hit = text[FIGHT_ROLE_READ]
        err("DL51: member '#{s}' has a fight-side field that reads a role ('#{hit}'); nothing in a fight may differ by role") if hit
      end
    end

    def self.dl49(d)
      out = []
      cells = d.intel_facts.select { |_id, f| f.is_a?(Hash) && f['deduction'].is_a?(Hash) }.keys
      d.intel_facts.each do |id, f|
        next unless f.is_a?(Hash) && f.key?('leadFor')

        out << err("DL49: lead '#{id}' has `leadFor` '#{f['leadFor']}', which is not a deduction cell") unless cells.include?(f['leadFor'])
        out << err("DL49: lead '#{id}' has `leadFor` but is itself a cell or hearsay; only a plain lead points at a cell") if f['deduction'].is_a?(Hash) || f['hearsay'].is_a?(Hash)
      end
      w = d.ded['witnesses']
      Array(w).each do |pid|
        out << err("DL49: deduction.witnesses '#{pid}' is not a social.people id") unless d.people.key?(pid)
        out << err("DL49: deduction.witnesses '#{pid}' is a suspect; a suspect has a card with its own mood pip") if d.suspects.include?(pid)
      end
      out
    end

    def self.dl47_fact(d, id, fact)
      h = fact['hearsay']
      return [err("DL47: hearsay fact '#{id}' must have a `hearsay` object")] unless h.is_a?(Hash)

      out = []
      out << err("DL47: hearsay fact '#{id}' also has a `deduction` block; hearsay is never a cell (the evaluator would count it)") if fact.key?('deduction')
      out << err("DL47: hearsay fact '#{id}' names suspect '#{h['suspect']}', which is not in social.deduction.suspects") unless d.suspects.include?(h['suspect'])
      clue = d.clues[h['clue']]
      if clue.nil?
        out << err("DL47: hearsay fact '#{id}' names clue '#{h['clue']}', which is not in social.deduction.clues")
      elsif h.key?('slot') && h['slot'] != clue['slot']
        out << err("DL47: hearsay fact '#{id}' says slot '#{h['slot']}' but clue '#{h['clue']}' sits in slot '#{clue['slot']}'")
      end
      out << err("DL47: hearsay fact '#{id}' slot '#{h['slot']}' is not in social.deduction.slots") if h.key?('slot') && !d.slot_ids.include?(h['slot'])
      source = d.people[h['source']]
      if source.nil?
        out << err("DL47: hearsay fact '#{id}' source '#{h['source']}' is not a social.people id")
      end
      out << err("DL47: hearsay fact '#{id}' subject '#{fact['subject']}' differs from hearsay.suspect '#{h['suspect']}'") if fact['subject'].is_a?(String) && fact['subject'] != h['suspect']
      out << err("DL47: hearsay fact '#{id}' source '#{fact['source']}' differs from hearsay.source '#{h['source']}'") if fact['source'].is_a?(String) && fact['source'] != h['source']
      out << err("DL47: hearsay fact '#{id}' has no se_intel_#{id} in globalVariables") unless d.declared?("se_intel_#{id}")
      forms = source ? dl47_forms(source, d.npcs.find { |n| n['id'] == h['source'] }) : []
      { 'text' => fact['text'], 'label' => fact['label'] }.each do |field, val|
        if field == 'text' && (!val.is_a?(String) || val.strip.empty?)
          out << err("DL47: hearsay fact '#{id}' needs a `text` in reported speech")
        elsif val.is_a?(String) && !val.strip.empty? && source && !dl47_reported?(val, forms)
          out << err("DL47: hearsay fact '#{id}' #{field} #{val.inspect} is a bare statement or has one in a later sentence (the label shows in the Noted toast). Write reported speech in one sentence: open with #{source['name'].to_s.inspect} (or its first name, surname or title and surname) and a reporting verb (#{HEARSAY_VERBS.first(6).join(', ')}, ...)")
        end
      end
      if d.suspects.include?(h['suspect']) && clue && dl47_empty_state(d, h) != 'U'
        out << warn_("DL47: hearsay fact '#{id}' is already #{dl47_empty_state(d, h) == 'T' ? 'inked' : 'struck'} with no cell held (#{h['suspect']} has #{dl47_empty_state(d, h) == 'T' ? 'a clue count that pigeonhole settles' : "no cell in slot '#{clue['slot']}'"}); the player gets a free answer when it is heard")
      end
      if d.ded['boardView'] != 'icons'
        # TODO(slice C): raise this to an error when no grid hearsay view is planned (MCI B R2 m6). EH and the lodge are
        # icon boards; the warning names the cause and fires once per hearsay fact.
        out << warn_("DL47: hearsay fact '#{id}' is granted but boardView is not \"icons\" and only the icon board draws hearsay; the pencils never show")
      end
      out
    end

    TITLES = %w[Prof Professor Dr Doctor Mr Mrs Ms Miss Mx Revd Rev Sir Dame Lord Lady Capt Captain Col Major Sgt].freeze
    TITLE_RE = /\A(?:#{TITLES.join('|')})\.?\s+/i.freeze

    # The ways a line may name its source: the person's name (and displayName, aliases and `forms` values) with the title
    # dropped, then the first word, the last word, the first two words, the full name, and "Professor <last>".
    def self.dl47_forms(person, npc = nil)
      raws = [person['name'], person['displayName'], npc && npc['displayName']] + Array(person['aliases'])
      forms = person['forms'].is_a?(Hash) ? person['forms'].values : []
      out = forms.grep(String)
      raws.grep(String).each do |raw|
        full = raw.strip.sub(TITLE_RE, '')
        toks = full.split(/\s+/)
        next if toks.empty?

        out.concat([raw.strip, full, toks.first, toks.last, toks.first(2).join(' ')])
        out << "Professor #{toks.last}" if toks.size > 1
      end
      out.map(&:strip).reject(&:empty?).uniq
    end

    # Known gap (MCI B R2 m4): a surname that is also a reporting verb or common word ("Ada Mark" with "Mark added the
    # totals.", "Ben Will" with "Will told nobody.") passes as a source. The lint only stops bare labels; if a cast gets
    # such a name, add `hearsay.sourceForms` or require a claim of three or more words after the verb.
    # Reported speech: the source's name in one of its forms (an optional title before it), then a reporting verb as the
    # next word, then the claim in the same sentence: no bare statement after a sentence break, outside quoted speech.
    def self.dl47_reported?(text, forms)
      forms = Array(forms)
      t = text.strip.sub(TITLE_RE, '')
      verb_end = nil
      forms.sort_by { |f| -f.size }.each do |f|
        m = t.match(/\A#{Regexp.escape(f.sub(TITLE_RE, ''))}\s+(\w+)/i)
        next unless m && HEARSAY_VERBS.include?(m[1].downcase)

        verb_end = m.end(0)
        break
      end
      return false unless verb_end

      rest = dl47_unbreak(t[verb_end..])
      !rest.match?(/[.!?]\s+[A-Z]/)
    end

    ABBREVIATIONS = %w[St Mt Jr Sr vs etc approx Ltd Inc Co Ave Rd].freeze
    # A full stop after an abbreviation, title, initial or "p.m." is not a break, unless a sentence-starting word follows
    # ("at 9 p.m. He hid it", "Ward B. He hid it", "a laptop etc. He hid them"), which is (MCI B R3 m1). Titles count
    # only when capitalised ("the doctor. He hid it" is a break). A lint, not a proof: "9 p.m. Okoro hid it" passes.
    SENTENCE_STARTERS = '(?:He|She|It|They|We|I|You|The|This|That|There|These|Those|His|Her|Their|Then|Now|A|An)'
    NOT_BEFORE_STARTER = "(?!\\s+#{SENTENCE_STARTERS}\\b)".freeze

    # The claim with everything that is not a sentence break taken out of the break test (MCI B R2 m2): quoted speech in
    # double or single (UK) quotes, an ellipsis, a title or common abbreviation, "9 p.m." and a single-letter initial.
    # Apostrophes inside a word ("Ben's") never open a single-quoted span.
    def self.dl47_unbreak(rest)
      ns = NOT_BEFORE_STARTER
      rest.gsub(/["\u201c][^"\u201d]*["\u201d]/, ' ')
          .gsub(/(?<![[:alnum:]])['\u2018][^'\u2018\u2019]*['\u2019](?![[:alnum:]])/, ' ')
          .gsub(/\.{2,}|\u2026/, ',')
          .gsub(/\b([ap])\.m\.#{ns}/i, '\\1m')
          .gsub(/\b(?:#{TITLES.join('|')})\.(?=\s+[A-Z])#{ns}/) { |x| x.chomp('.') }
          .gsub(/\b(?:#{ABBREVIATIONS.join('|')})\.#{ns}/) { |x| x.chomp('.') }
          .gsub(/\b([A-Z])\.#{ns}/, '\\1')
    end

    # What the hearsay state would be with no cell held (the D.hearsayState rules on an empty held set): 'F' when the
    # suspect has no cell in the clue's slot, 'T' when pigeonhole inks it at once, else 'U'.
    def self.dl47_empty_state(d, hs)
      clue = d.clues[hs['clue']]
      return 'U' unless clue

      slot = clue['slot']
      total = Hash.new(0)
      d.cells.each_value do |c|
        cl = d.clues[c['clue']]
        total[c['suspect']] += 1 if cl && cl['slot'] == slot
      end
      others = d.suspects.sum { |s| s == hs['suspect'] ? 0 : total[s] }
      return 'T' if clue['count'].is_a?(Integer) && clue['count'] > others && total[hs['suspect']].positive?
      return 'F' if total[hs['suspect']].zero?

      'U'
    end

    # [{ suspect:, call:, where: }] for each JSON `verdict` action in a trigger or event mapping
    def self.json_verdict_writes(d)
      out = []
      each_hash_owned(d.json) do |h, owner|
        next unless h['actions'].is_a?(Array)

        where = h['id'].is_a?(String) ? h['id'] : owner
        h['actions'].each do |a|
          next unless a.is_a?(Hash) && a['type'] == 'verdict' && text?(a['suspect'])

          out << { suspect: a['suspect'], call: CALL_KINDS.include?(a['kind']), where: where || 'a trigger' }
        end
      end
      out
    end

    # The kind of the first #verdict tag for suspect s the choice reaches (its own lines, then diverts followed)
    def self.menu_verdict_kind(st, choice, suspect)
      seen = Set.new
      lines = choice[:lines].dup
      until lines.empty?
        l = lines.shift
        l.scan(VERDICT_TAG) { |kind, who| return kind if who == suspect }
        l.scan(/->\s*(?:\w+\.)?(\w+)/).flatten.each do |k|
          lines.concat(st[:lines].select { |e| e[:knot] == k }.map { |e| e[:text] }) if seen.add?(k)
        end
      end
      nil
    end

    # ---- lints_extra X21: DL40, an ink call with no confirm --------------------------------------------------------

    # A choice that makes a call (a #verdict tag, or a write of a global a verdict trigger or mapping reads) should sit
    # in a confirm: a choice menu whose first option is a safe "Not yet". Without it, choice numbers shift as options
    # vanish and a player can make a call by accident (fixture C newcomer playtest). The call line passes when it, or a
    # choice it sits under, is a confirmed option, or when its knot is reached only through confirmed options (bare
    # diverts followed through other knots).
    def self.dl40(d)
      globals = verdict_globals(d)
      stories(d).flat_map do |path, n|
        st = ink_structure(d, path)
        st[:lines].filter_map do |e|
          call = e[:text][VERDICT_TAG] && "##{e[:text][VERDICT_TAG].sub(/\A#\s*/, '')}"
          call ||= call_write(e[:text], globals)&.then { |g| "sets '#{g}', which a verdict reads," }
          next unless call
          next if confirmed_line?(st, e, Set.new)

          warn_("DL40: NPC '#{n['id']}' ink (knot '#{e[:knot]}') #{call.end_with?(',') ? call.chomp(',') : "has #{call}"} with no " \
                'confirm: put the call behind a choice menu whose first option is a safe "Not yet"')
        end.uniq
      end
    end

    # The globals whose true value makes a verdict: the event global and the positive condition terms of every trigger
    # or event mapping that runs a verdict action (deduction_* globals are the server's)
    def self.verdict_globals(d)
      out = Set.new
      each_hash(d.json) do |h|
        event = [h['on'], h['eventPattern']].grep(String).first
        next unless event
        next unless (h['actions'].is_a?(Array) || h.any? { |_, v| v.is_a?(Array) }) && verdict_in?(h)

        if event =~ /\Aglobal_variable_changed:(\w+)\z/
          # only a change to the event global fires it; its condition terms merely guard
          out << Regexp.last_match(1)
        elsif event =~ /\Aglobal_variable_changed:(\w+)\*\z/
          # a prefix wildcard (lints_extra X25): a change to any global that starts with it fires the trigger. Kept
          # as 'prefix*' in the set; call_write matches a written global by its prefix
          out << "#{Regexp.last_match(1)}*"
        else
          h['condition'].to_s.scan(/(?<![!\w.])globalVars\.(\w+)/) { |(g)| out << g }
        end
      end
      out.reject { |g| g.start_with?('deduction_') }.to_set
    end

    # Whether the written global g is one the verdict reads: named outright, or under a 'prefix*' entry
    def self.verdict_global?(globals, g)
      globals.include?(g) || globals.any? { |x| x.end_with?('*') && g.start_with?(x.chomp('*')) }
    end

    def self.verdict_in?(node)
      found = false
      each_hash(node) { |x| found ||= x['type'] == 'verdict' }
      found
    end

    # The global a line sets to a true value (#set_global:g[:v] or ~ g = v), when a verdict reads it
    def self.call_write(text, globals)
      return nil if globals.empty?

      text.scan(/#\s*set_global\s*:\s*(\w+)(?:\s*:\s*([^#\s]+))?/).each do |g, v|
        return g if verdict_global?(globals, g) && !%w[false 0 "" ''].include?(v.to_s.strip)
      end
      m = text.match(/\A~\s*(\w+)\s*=(?!=)\s*(.+)\z/)
      m && verdict_global?(globals, m[1]) && !%w[false 0 "" ''].include?(m[2].strip) ? m[1] : nil
    end

    # A choice is confirmed when its menu's first option is "Not yet" and it is not that option
    def self.confirmed_choice?(st, choice)
      first = siblings(st, choice).first
      first && !first.equal?(choice) && first[:text].start_with?('Not yet')
    end

    def self.confirmed_line?(st, entry, seen)
      return true if entry[:open].any? { |c| confirmed_choice?(st, c) }
      return false if entry[:knot].nil? || seen.include?(entry[:knot])

      seen << entry[:knot]
      to_knot = /->\s*(?:\w+\.)?#{Regexp.escape(entry[:knot])}\b(?!\.)/
      into = st[:lines].select { |l| l[:knot] != entry[:knot] && l[:text].match?(to_knot) }
      into.any? && into.all? { |l| confirmed_line?(st, l, seen.dup) }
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

# Influence rules: required here, after Deduction exists, so every caller of server_owned_names has them
require_relative 'influence'
