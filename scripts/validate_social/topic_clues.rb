# frozen_string_literal: true

require 'set'
require_relative '../../lib/break_escape/topic_clues' unless defined?(BreakEscape::TopicClues)

# Topic-clue cases (clue engine, ENGINE_PLAN_A.md 6.1; README_scenario_design.md "Topic clues"): rules TC1 to TC19.
# Called from ValidateSocial::Deduction.check after DL61. Silent without `social.deduction.topicClues`.
#
# Messages name authored ids only. They never say what a deal put where, who is guilty, or what a cell holds: TC10
# reports counts and failures only.
#
# TC1 switch, roleSets/guiltyCount, cultists range    TC11 askCost / askCap / breakInCost and their doom sources
# TC2 no authored dealt; unknown keys                  TC12 a place on every cell route, break-in and reader
# TC3 the three slots and tiles; slot icons            TC13 readers: log source, cells, words, notSeen, placeholders
# TC4 the tc_ cells                                    TC14 readers are routes on exactly the cells they list
# TC5 topicClues.clues: text, said, x, saidSelf        TC15 readers: no names, plain text, similar lengths
# TC6 key counts and pools (one kind left undealt)     TC16 solvable from evidence; ink VAR tc_ names
# TC7 atLeast clues have icons on the icon board       TC17 (warn) a suspect with no break-in
# TC8 the opening cell                                 TC18 hidden clues: a cell out of every reader's sight, not opening
# TC9 suspects are NPCs; contacts; openers; marks      TC19 chat.questions and chat.frames
# TC10 the dealer deals 200 seeds
module ValidateSocial
  module TopicClues
    TC = BreakEscape::TopicClues
    TOPICS = TC::TOPICS
    KNOWN_KEYS = %w[tiles clues readers opening openers storyMarks breakIns contacts places askCost askCap breakInCost
                    chat rules cultists objectTexts dealt].freeze
    TEXT_MAX = 60
    X_MAX = 40
    WORDS_MAX = 40
    FRAME_MAX = 100
    WORDS_SPREAD = 20
    DEFAULT_CULTISTS = [1, 3].freeze
    SEEDS = 200
    CELL_RE = /\Atc_(.+)_(location|interests|belongings)_(\d+)\z/.freeze
    PLACEHOLDER = /\{([^{}]*)\}/.freeze
    FRAME_KEYS = %w[x name she her].freeze

    def self.on?(json)
      TC.on?(json)
    end

    # Deduction rules DL18 and DL30: a cell route the topic-clue engine earns on the server. An ops route naming a
    # reader (earned when its log is read, TC14 checks the cell) or an object route naming an objectTexts object for
    # this cell (the deal writes the grant, TO rules).
    def self.engine_route?(d, cell, route)
      return false unless route.is_a?(Hash) && on?(d.json)

      tc = d.ded['topicClues']
      case route['via']
      when 'ops' then tc['readers'].is_a?(Hash) && tc['readers'].key?(route['id'])
      when 'object' then tc.dig('objectTexts', route['id']).is_a?(Hash) && tc.dig('objectTexts', route['id'], 'cell') == cell
      else false
      end
    end

    # A cell of a suspect who has a break-in: POST deduction/breakin can earn any of their cells, no route needed.
    def self.breakin_cell?(d, cell)
      return false unless on?(d.json)

      m = CELL_RE.match(cell.to_s)
      breaks = d.ded['topicClues']['breakIns']
      !m.nil? && breaks.is_a?(Hash) && breaks.key?(m[1])
    end

    def self.err(msg)
      Mail.err("deduction: #{msg}")
    end

    def self.warn_(msg)
      Mail.warn_("deduction: #{msg}")
    end

    # `d` is a ValidateSocial::Deduction::Data.
    def self.check(d)
      return [] unless d.ded.key?('topicClues')
      return [err('TC1: topicClues must be an object')] unless on?(d.json)

      c = Ctx.new(d)
      issues = tc1(c) + tc2(c) + tc3(c)
      return issues if issues.any? { |i| ValidateSocial.error?(i) && i.include?('TC3') }

      %i[tc4 tc5 tc6 tc7 tc8 tc9 tc11 tc12 tc13 tc14 tc15 tc16 tc17 tc18 tc19].each { |r| issues.concat(send(r, c)) }
      issues.concat(tc10(c)) if issues.none? { |i| ValidateSocial.error?(i) }
      issues
    end

    # The case plus the topicClues hash, with the derived lists the rules share.
    class Ctx
      attr_reader :d, :tc

      def initialize(d)
        @d = d
        @tc = d.ded['topicClues']
      end

      def hash(key)
        v = tc[key]
        v.is_a?(Hash) ? v.reject { |k, _| k.to_s.start_with?('_') } : {}
      end

      def suspects
        d.suspects
      end

      def tiles
        hash('tiles')
      end

      def clues
        d.clues
      end

      def clues_of(topic)
        clues.select { |_, c| c['slot'] == topic }.keys
      end

      def cell_ids
        suspects.flat_map { |s| TOPICS.flat_map { |t| (0...tiles[t].to_i).map { |i| TC.cell_id(s, t, i) } } }
      end

      def readers
        hash('readers').select { |_, r| r.is_a?(Hash) }
      end

      def key_clues
        @key_clues ||= d.profiles.each_with_object(Set.new) { |p, out| TopicClues.rule_clues(p['rule'], out) }
      end

      def hidden
        hash('clues').select { |_, e| e.is_a?(Hash) && e['hidden'] == true }.keys
      end

      def names
        @names ||= suspects.to_h do |s|
          person = d.people[s] || {}
          npc = d.npcs.find { |n| n['id'] == s } || {}
          [s, [person['name'], person.dig('forms', 'full'), npc['displayName']].select { |v| v.is_a?(String) && !v.empty? }]
        end
      end

      def frames_on?
        f = tc['chat'].is_a?(Hash) ? tc['chat']['frames'] : nil
        f.is_a?(Hash) && f.any? { |k, _| !k.to_s.start_with?('_') }
      end
    end

    # Clue ids a rule names (`has` and `atLeast.of`), into `out`.
    def self.rule_clues(rule, out)
      case rule
      when Hash
        out << rule['has'] if rule['has'].is_a?(String)
        Array(rule['of']).each { |x| out << x if x.is_a?(String) } if rule.key?('of')
        rule.each_value { |v| rule_clues(v, out) }
      when Array then rule.each { |v| rule_clues(v, out) }
      end
      out
    end

    def self.text?(v, max)
      v.is_a?(String) && !v.strip.empty? && v.length <= max
    end

    def self.plain?(v)
      v.is_a?(String) && !v.match?(/[<>\n\r]/) && !v.match?(/[[:cntrl:]]/)
    end

    # The cultist range: topicClues.cultists, else social.deduction.cultists, else 1 to 3.
    def self.range(c)
      raw = c.tc.key?('cultists') ? c.tc['cultists'] : c.d.ded['cultists']
      raw.nil? ? DEFAULT_CULTISTS : BreakEscape::DeductionDealer.range_of(raw)
    end

    def self.tc1(c)
      issues = []
      issues << err('TC1: topicClues and roleSets are both set; a case is dealt one way: keep one') if c.d.ded.key?('roleSets')
      issues << err('TC1: a topic-clue case draws its guilty count, so guiltyCount must be absent') if c.d.ded.key?('guiltyCount')
      issues << err('TC1: cultists is set in both topicClues and social.deduction; keep topicClues.cultists') if c.tc.key?('cultists') && c.d.ded.key?('cultists')
      r = range(c)
      n = c.suspects.size
      unless r && r.all?(Integer) && r[0] >= 1 && r[0] <= r[1] && r[1] <= n
        shown = c.tc.key?('cultists') || c.d.ded.key?('cultists') ? 'cultists' : 'the default cultists range (1 to 3)'
        issues << err("TC1: #{shown} must be { min, max } with 1 <= min <= max <= #{n} (the number of suspects)")
      end
      issues
    end

    def self.tc2(c)
      issues = []
      issues << err('TC2: topicClues.dealt is written by the server at game creation; never author it') if c.tc.key?('dealt')
      (c.tc.keys - KNOWN_KEYS).reject { |k| k.to_s.start_with?('_') }.each do |k|
        issues << err("TC2: topicClues has an unknown key '#{k}'")
      end
      issues
    end

    def self.tc3(c)
      issues = []
      ids = c.d.slot_ids
      issues << err("TC3: a topic-clue case has exactly three slots with ids #{TOPICS.join(', ')}") unless ids.size == 3 && ids.sort == TOPICS.sort
      issues << err("TC3: topicClues.tiles needs exactly the keys #{TOPICS.join(', ')}") unless c.tc['tiles'].is_a?(Hash) && c.tiles.keys.sort == TOPICS.sort
      c.tiles.each do |t, n|
        issues << err("TC3: topicClues.tiles.#{t} must be a whole number from 1 to 3") unless n.is_a?(Integer) && n.between?(1, 3)
      end
      c.d.slots.each do |s|
        issues << warn_("TC3: slot '#{s['id']}' has no icon; the casebook draws each topic with its slot's icon") unless s['icon'].is_a?(String)
      end
      issues
    end

    def self.tc4(c)
      issues = []
      facts = c.d.intel_facts
      want = c.cell_ids
      want.each do |id|
        f = facts[id]
        next issues << err("TC4: cell '#{id}' is missing; every suspect needs tc_<suspect>_<topic>_<index> for each tile") unless f.is_a?(Hash)

        ded = f['deduction']
        next issues << err("TC4: cell '#{id}' needs a deduction block") unless ded.is_a?(Hash)

        _, s, t = CELL_RE.match(id).to_a
        issues << err("TC4: cell '#{id}' has deduction.topic #{ded['topic'].inspect}; it must be '#{t}'") unless ded['topic'] == t
        issues << err("TC4: cell '#{id}' must not author deduction.clue; the dealer writes it") if ded.key?('clue')
        issues << err("TC4: cell '#{id}' has deduction.suspect #{ded['suspect'].inspect}; it must be '#{s}'") unless ded['suspect'] == s
        issues << err("TC4: cell '#{id}' has subject #{f['subject'].inspect}; it must be '#{s}'") unless f['subject'] == s
      end
      (facts.keys.select { |k| k.to_s.start_with?('tc_') } - want).each do |id|
        issues << err("TC4: intel fact '#{id}' starts with tc_ but is no cell of this case (tc_ ids are the dealer's)")
      end
      issues
    end

    def self.tc5(c)
      issues = []
      entries = c.hash('clues')
      issues << err('TC5: topicClues.clues must be an object with an entry for every clue') unless c.tc['clues'].is_a?(Hash)
      (c.clues.keys - entries.keys).each { |id| issues << err("TC5: clue '#{id}' has no topicClues.clues entry (text and said)") }
      (entries.keys - c.clues.keys).each { |id| issues << err("TC5: topicClues.clues '#{id}' is not a clue in social.deduction.clues") }
      frames = c.frames_on?
      entries.each do |id, e|
        next issues << err("TC5: topicClues.clues '#{id}' must be an object") unless e.is_a?(Hash)

        %w[text said].each { |k| issues.concat(words_issues(id, k, e[k], TEXT_MAX, required: true)) }
        issues.concat(words_issues(id, 'saidSelf', e['saidSelf'], TEXT_MAX, required: false)) if e.key?('saidSelf')
        issues.concat(words_issues(id, 'x', e['x'], X_MAX, required: frames)) if frames || e.key?('x')
        issues << err("TC5: topicClues.clues '#{id}' hidden must be true or left out") if e.key?('hidden') && e['hidden'] != true
        (e.keys - %w[text said saidSelf x hidden]).reject { |k| k.start_with?('_') }.each do |k|
          issues << err("TC5: topicClues.clues '#{id}' has an unknown key '#{k}'")
        end
      end
      issues
    end

    def self.words_issues(id, key, value, max, required:)
      where = "topicClues.clues '#{id}' #{key}"
      return required ? [err("TC5: #{where} is missing#{' (every clue needs x once any chat.frames exist)' if key == 'x'}")] : [] if value.nil?
      return [err("TC5: #{where} must be non-empty plain text, at most #{max} characters")] unless text?(value, max) && plain?(value)
      return [err("TC5: #{where} must not hold { placeholders; it reads the same about anyone")] if value.include?('{')

      []
    end

    def self.tc6(c)
      issues = []
      c.clues.each do |id, cl|
        if c.key_clues.include?(id)
          issues << err("TC6: clue '#{id}' is named in a profile, so it needs count (every copy is dealt)") unless cl['count'].is_a?(Integer) && cl['count'] >= 1
          if cl['count'].is_a?(Integer) && cl['count'] > c.suspects.size
            issues << err("TC6: clue '#{id}' has count #{cl['count']}, more than the #{c.suspects.size} suspects (nobody holds a clue twice)")
          end
        elsif cl.key?('count')
          issues << err("TC6: clue '#{id}' is in no profile, so it is an ordinary clue and must not have count")
        end
      end
      TOPICS.each do |t|
        n = c.tiles[t]
        next unless n.is_a?(Integer)

        cells = n * c.suspects.size
        key = c.clues_of(t).select { |id| c.key_clues.include?(id) }
        copies = key.sum { |id| c.clues[id]['count'].is_a?(Integer) ? c.clues[id]['count'] : 0 }
        pool = c.clues_of(t).size - key.size
        issues << err("TC6: topic '#{t}' has #{copies} key copies for #{cells} cells") if copies > cells
        if pool < n + 1
          issues << err("TC6: topic '#{t}' has #{pool} ordinary clues; it needs at least #{n + 1} (#{n} per person plus one kind always left undealt for lies)")
        end
      end
      issues
    end

    def self.tc7(c)
      return [] unless c.d.ded['boardView'] == 'icons'

      seen = Set.new
      c.d.profiles.each { |p| at_least_of(p['rule'], seen) }
      seen.reject { |id| c.clues.dig(id, 'icon').is_a?(String) }.map do |id|
        err("TC7: clue '#{id}' is in an atLeast list but has no icon; the icon board cannot draw the key line")
      end
    end

    def self.at_least_of(rule, out)
      case rule
      when Hash
        Array(rule.dig('atLeast', 'of')).each { |x| out << x if x.is_a?(String) } if rule['atLeast'].is_a?(Hash)
        rule.each_value { |v| at_least_of(v, out) }
      when Array then rule.each { |v| at_least_of(v, out) }
      end
    end

    def self.tc8(c)
      o = c.tc['opening']
      return [err('TC8: topicClues.opening { cell, place } is required: the free first clue')] unless o.is_a?(Hash)

      issues = []
      m = CELL_RE.match(o['cell'].to_s)
      unless m && m[2] == 'interests' && c.cell_ids.include?(o['cell'])
        issues << err("TC8: topicClues.opening.cell #{o['cell'].inspect} must be one of this case's interests cells")
      end
      issues << err('TC8: topicClues.opening.place must be non-empty, at most 60 characters') unless text?(o['place'], TEXT_MAX)
      issues
    end

    def self.tc9(c)
      issues = []
      npc_ids = c.d.npcs.map { |n| n['id'] }.to_set
      c.suspects.each { |s| issues << err("TC9: suspect '#{s}' is not an NPC id; asking in person talks to the NPC whose id is the suspect") unless npc_ids.include?(s) }
      c.hash('contacts').each do |s, ch|
        issues << err("TC9: topicClues.contacts names '#{s}', which is not a suspect") unless c.suspects.include?(s)
        next issues << err("TC9: topicClues.contacts '#{s}' must be { phone?, email? }") unless ch.is_a?(Hash)

        if ch.key?('phone')
          npc = c.d.npcs.find { |n| n['id'] == ch['phone'] }
          issues << err("TC9: topicClues.contacts '#{s}' phone '#{ch['phone']}' is not a phone NPC (npcType \"phone\")") unless npc && npc['npcType'] == 'phone'
        end
        issues << warn_("TC9: topicClues.contacts '#{s}' email: asking by email is not built yet") if ch.key?('email')
      end
      openers = c.hash('openers')
      facts = c.d.intel_facts
      c.suspects.each do |s|
        list = openers[s]
        next issues << err("TC9: topicClues.openers has no list for '#{s}'; the player could never ask them") unless list.is_a?(Array) && !list.empty?

        list.each do |f|
          next issues << err("TC9: topicClues.openers '#{s}' names '#{f}', which is not an intel fact") unless facts[f].is_a?(Hash)
          next unless c.d.cells.key?(f)
          next if c.d.routes_of(f).any? { |r| r['via'] != 'npc' }

          issues << err("TC9: opener '#{f}' for '#{s}' can only be earned by talking; an opener needs a route that needs no asking")
        end
      end
      (openers.keys - c.suspects).each { |s| issues << err("TC9: topicClues.openers names '#{s}', which is not a suspect") }
      c.hash('storyMarks').each do |s, f|
        issues << err("TC9: topicClues.storyMarks names '#{s}', which is not a suspect") unless c.suspects.include?(s)
        if !facts[f].is_a?(Hash)
          issues << err("TC9: topicClues.storyMarks '#{s}' names '#{f}', which is not an intel fact")
        elsif c.d.cells.key?(f)
          issues << err("TC9: topicClues.storyMarks '#{s}' names '#{f}', a deduction cell; a story mark is an ordinary fact")
        end
      end
      rooms = ValidateSocial.rooms(c.d.json)
      c.hash('places').each do |room, words|
        issues << err("TC9: topicClues.places names '#{room}', which is not a room") unless rooms.key?(room)
        issues << err("TC9: topicClues.places '#{room}' must be non-empty, at most 60 characters") unless text?(words, TEXT_MAX)
      end
      issues
    end

    # Deals SEEDS games. Reports counts only, never a deal's contents.
    def self.tc10(c)
      data = Marshal.load(Marshal.dump(c.d.json))
      r = range(c)
      data['social']['deduction']['cultists'] = { 'min' => r[0], 'max' => r[1] } # in case the dealer reads the older place
      seen = Set.new
      SEEDS.times { |seed| seen << TC.deal(data, seed: seed)['k'] }
      missing = (r[0]..r[1]).to_a - seen.to_a
      return [] if missing.empty?

      [err("TC10: in #{SEEDS} deals the dealer never drew #{missing.join(', ')} cultists; check the profiles can match that many")]
    rescue TC::DealFailed
      [err("TC10: the dealer could not deal some seed within rules.maxShuffles; the profiles cannot match some cultist count")]
    rescue TC::BadConfig => e
      [err("TC10: the dealer refuses the config: #{e.message}")]
    end

    def self.tc11(c)
      issues = []
      issues << err('TC11: set askCost, askCap or both; questions must cost threat or be capped') unless c.tc.key?('askCost') || c.tc.key?('askCap')
      if c.tc.key?('askCap')
        cap = c.tc['askCap']
        issues << err('TC11: topicClues.askCap must be { perSpeaker: a whole number of at least 1 }') unless cap.is_a?(Hash) && cap['perSpeaker'].is_a?(Integer) && cap['perSpeaker'] >= 1
      end
      n = c.suspects.size
      # the most charges: every speaker asked about everyone on every topic, or perSpeaker answers each when capped
      cap = c.tc.dig('askCap', 'perSpeaker')
      asks = cap.is_a?(Integer) && cap >= 1 ? n * [cap, n * 3].min : n * n * 3
      { 'askCost' => asks, 'breakInCost' => n }.each do |key, most|
        issues.concat(doom_source_issues(c, key, most)) if c.tc.key?(key)
      end
      issues
    end

    def self.doom_source_issues(c, key, most)
      cost = c.tc[key]
      return [err("TC11: topicClues.#{key} must be { doomSource }")] unless cost.is_a?(Hash) && cost['doomSource'].is_a?(String)

      sources = c.d.json.dig('doom', 'sources')
      return [err("TC11: topicClues.#{key} needs the mission's doom block with sources")] unless sources.is_a?(Hash)

      src = sources[cost['doomSource']]
      return [err("TC11: topicClues.#{key}.doomSource '#{cost['doomSource']}' is not in doom.sources")] if src.nil?

      repeat = src.is_a?(Array) ? src[1] : (src['repeat'] if src.is_a?(Hash))
      repeat = 1 if repeat.nil?
      return [] if repeat.is_a?(Integer) && repeat >= most

      [warn_("TC11: doom source '#{cost['doomSource']}' repeats #{repeat} times; #{key} may be charged up to #{most} times, and later uses add no threat")]
    end

    def self.tc12(c)
      issues = []
      c.cell_ids.each do |id|
        Array(c.d.cells.dig(id, 'routes')).each_with_index do |r, i|
          next if !r.is_a?(Hash) || text?(r['place'], TEXT_MAX)

          issues << err("TC12: cell '#{id}' route #{i + 1} needs a place (at most 60 characters): the casebook says where each clue came from")
        end
      end
      object_ids = all_object_ids(c.d.json)
      c.hash('breakIns').each do |s, b|
        issues << err("TC12: topicClues.breakIns names '#{s}', which is not a suspect") unless c.suspects.include?(s)
        next issues << err("TC12: topicClues.breakIns '#{s}' must be { object, name }") unless b.is_a?(Hash)

        issues << err("TC12: topicClues.breakIns '#{s}' name must be non-empty, at most 60 characters") unless text?(b['name'], TEXT_MAX)
        issues << err("TC12: topicClues.breakIns '#{s}' object #{b['object'].inspect} is not an object in any room") unless object_ids.include?(b['object'])
      end
      c.readers.each do |id, r|
        issues << err("TC12: topicClues.readers '#{id}' place must be non-empty, at most 60 characters") unless text?(r['place'], TEXT_MAX)
      end
      issues
    end

    def self.all_object_ids(json)
      ids = Set.new
      walk = lambda do |node|
        case node
        when Hash
          ids << node['id'] if node['id'].is_a?(String) && node['type'].is_a?(String)
          node.each_value { |v| walk.call(v) }
        when Array then node.each { |v| walk.call(v) }
        end
      end
      walk.call(json['rooms'])
      ids
    end

    def self.tc13(c)
      issues = []
      logs = c.d.json['logSources'].is_a?(Hash) ? c.d.json['logSources'] : {}
      c.readers.each do |id, r|
        where = "topicClues.readers '#{id}'"
        issues << err("TC13: #{where} is not a logSources id") unless logs.key?(id)
        t = r['topic']
        unless TOPICS.include?(t) && r['index'].is_a?(Integer) && r['index'] >= 0 && r['index'] < c.tiles[t].to_i
          issues << err("TC13: #{where} topic/index must name a real cell (a topic and an index below its tiles)")
          next
        end
        words = r['words'].is_a?(Hash) ? r['words'] : nil
        next issues << err("TC13: #{where} words must be an object with an entry for every #{t} clue") unless words

        (c.clues_of(t) - words.keys).each { |cl| issues << err("TC13: #{where} words has no entry for '#{cl}' (a string, or null if this source cannot see it)") }
        (words.keys - c.clues_of(t)).each { |cl| issues << err("TC13: #{where} words names '#{cl}', which is not a #{t} clue") }
        words.each do |cl, w|
          issues << err("TC13: #{where} words '#{cl}' must be null or non-empty text, at most #{WORDS_MAX} characters") unless w.nil? || text?(w, WORDS_MAX)
        end
        if !text?(r['notSeen'], WORDS_MAX)
          issues << err("TC13: #{where} notSeen must be non-empty, at most #{WORDS_MAX} characters")
        elsif words.values.include?(r['notSeen'])
          issues << err("TC13: #{where} notSeen must differ from every words value, or a seen row reads as not seen")
        end
        issues.concat(row_issues(c, where, r))
      end
      issues
    end

    def self.row_issues(c, where, r)
      return [err("TC13: #{where} row must be an object (today's seed-row shape)")] unless r['row'].is_a?(Hash)

      vars = r['rowVars'].is_a?(Hash) ? r['rowVars'] : {}
      used = Set.new
      collect = lambda do |node|
        case node
        when String then node.scan(PLACEHOLDER) { |m| used << m[0] }
        when Hash then node.each_value { |v| collect.call(v) }
        when Array then node.each { |v| collect.call(v) }
        end
      end
      collect.call(r['row'])
      issues = []
      # the words show in the log's note column (ENGINE_SPLIT.md "Reader rows carry words"): in note, and only there
      issues << err("TC13: #{where} row must put {words} in \"note\", alone or with other text") unless r['row']['note'].is_a?(String) && r['row']['note'].include?('{words}')
      elsewhere = r['row'].reject { |k, _| k == 'note' }
      found = false
      walk = lambda do |node|
        case node
        when String then found ||= node.include?('{words}')
        when Hash then node.each_value { |v| walk.call(v) }
        when Array then node.each { |v| walk.call(v) }
        end
      end
      walk.call(elsewhere)
      issues << err("TC13: #{where} row uses {words} outside \"note\"; only the note column shows it") if found
      (used.to_a - %w[suspect name words]).each do |k|
        next if c.suspects.all? { |s| vars[s].is_a?(Hash) && vars[s].key?(k) }

        issues << err("TC13: #{where} row uses {#{k}}, which is not suspect, name or words and is missing from rowVars for some suspect")
      end
      issues
    end

    def self.tc14(c)
      issues = []
      c.readers.each do |id, r|
        next unless TOPICS.include?(r['topic']) && r['index'].is_a?(Integer)

        c.suspects.each do |s|
          cell = TC.cell_id(s, r['topic'], r['index'])
          next unless c.d.cells.key?(cell)
          next if c.d.routes_of(cell).any? { |rt| rt['via'] == 'ops' && rt['id'] == id }

          issues << err("TC14: cell '#{cell}' is listed by reader '#{id}' but has no route { via: \"ops\", id: \"#{id}\" }")
        end
      end
      c.cell_ids.each do |cell|
        _, _s, t, i = CELL_RE.match(cell).to_a
        c.d.routes_of(cell).each do |rt|
          next unless rt['via'] == 'ops' && c.readers.key?(rt['id'])

          r = c.readers[rt['id']]
          next if r['topic'] == t && r['index'] == i.to_i

          issues << err("TC14: cell '#{cell}' lists reader '#{rt['id']}' as a route, but that reader lists #{r['topic']} index #{r['index']}")
        end
      end
      issues
    end

    def self.tc15(c)
      issues = []
      names = c.names.values.flatten.flat_map { |n| [n, *n.split(/\s+/).select { |w| w.length >= 3 }] }.uniq
      c.readers.each do |id, r|
        all = (r['words'].is_a?(Hash) ? r['words'].values.grep(String) : []) + [r['notSeen']].grep(String)
        all.each do |w|
          hit = (c.suspects + names).find { |n| w.match?(/\b#{Regexp.escape(n)}\b/i) }
          issues << err("TC15: reader '#{id}' words \"#{w}\" name a suspect; the words must read the same for anyone") if hit
          issues << err("TC15: reader '#{id}' words \"#{w}\" must be plain text (no markup or line breaks)") unless plain?(w)
        end
        next if all.size < 2

        lens = all.map(&:length)
        next unless lens.max - lens.min > WORDS_SPREAD

        issues << warn_("TC15: reader '#{id}' words run from #{lens.min} to #{lens.max} characters; keep them similar so no row stands out by its form")
      end
      issues
    end

    def self.tc16(c)
      issues = []
      broken = c.hash('breakIns').keys.to_set
      c.cell_ids.each do |cell|
        next unless c.d.cells.key?(cell)
        next if c.d.routes_of(cell).any? { |r| r['via'] != 'npc' } || broken.include?(CELL_RE.match(cell)[1])

        issues << err("TC16: cell '#{cell}' can only be earned by talking; give it a find, a read, OSINT, an errand or a break-in")
      end
      c.cell_ids.select { |id| id.include?('_location_') }.each do |cell|
        next unless c.d.cells.key?(cell)

        i = CELL_RE.match(cell)[3].to_i
        listing = c.readers.select { |_, r| r['topic'] == 'location' && r['index'] == i }
        next if listing.empty?
        next if c.d.routes_of(cell).any? { |r| r['via'] != 'npc' && !(r['via'] == 'ops' && listing.key?(r['id'])) }

        c.clues_of('location').each do |cl|
          next if listing.values.any? { |r| r['words'].is_a?(Hash) && r['words'][cl].is_a?(String) }

          issues << err("TC16: no reader of '#{cell}' shows location '#{cl}' in words and the cell has no other route; give it one")
        end
      end
      issues.concat(ink_var_issues(c))
      issues.uniq
    end

    def self.ink_var_issues(c)
      return [] unless c.d.ctx.repo_root

      allowed = TC.ink_var_names(c.d.json).to_set
      found = Set.new
      c.d.npcs.filter_map { |n| ValidateSocial.ink_source_path(c.d.ctx.repo_root, n['storyPath']) }.uniq.each do |src|
        next unless File.exist?(src)

        ValidateSocial.ink_files(src).each do |f|
          File.foreach(f, encoding: 'UTF-8') { |l| found << Regexp.last_match(1) if l =~ /\A\s*VAR\s+(tc_[A-Za-z0-9_]+)\s*=/ }
        end
      end
      (found.to_a - allowed.to_a).sort.map do |v|
        err("TC16: ink declares VAR #{v}, which the engine does not set (tc_ names are the engine's)")
      end
    end

    def self.tc17(c)
      (c.suspects - c.hash('breakIns').keys).map { |s| warn_("TC17: '#{s}' has no break-in (topicClues.breakIns)") }
    end

    # A hidden clue never goes in a cell a reader lists, nor in the opening cell. Each copy goes to a different suspect.
    def self.tc18(c)
      issues = []
      opening = c.tc.dig('opening', 'cell')
      free_cells = lambda do |s, t|
        shown = c.readers.values.select { |r| r['topic'] == t }.map { |r| r['index'] }.to_set
        (0...c.tiles[t].to_i).count { |i| !shown.include?(i) && TC.cell_id(s, t, i) != opening }
      end
      by_topic = Hash.new(0)
      c.hidden.each do |id|
        cl = c.clues[id] or next
        t = cl['slot']
        copies = cl['count'].is_a?(Integer) ? cl['count'] : 1
        by_topic[t] += copies
        people = c.suspects.count { |s| free_cells.call(s, t).positive? }
        issues << err("TC18: hidden clue '#{id}' needs #{copies} suspect(s) with a #{t} cell that no reader lists and that is not the opening cell; there are #{people}") if people < copies
        c.readers.each do |rid, r|
          next unless r['topic'] == t && r['words'].is_a?(Hash) && r['words'][id].is_a?(String)

          issues << warn_("TC18: reader '#{rid}' has words for hidden clue '#{id}'; it can never show it, so make it null")
        end
      end
      by_topic.each do |t, copies|
        free = c.suspects.sum { |s| free_cells.call(s, t) }
        issues << err("TC18: topic '#{t}' has #{copies} hidden copies but only #{free} cells out of sight") if copies > free
      end
      issues
    end

    def self.tc19(c)
      chat = c.tc['chat']
      return [] if chat.nil?
      return [err('TC19: topicClues.chat must be an object')] unless chat.is_a?(Hash)

      issues = []
      (chat.keys - %w[questions frames]).reject { |k| k.start_with?('_') }.each { |k| issues << err("TC19: topicClues.chat has an unknown key '#{k}'") }
      issues.concat(question_issues(chat['questions'])) if chat.key?('questions')
      issues.concat(frame_issues(c, chat['frames'])) if chat.key?('frames')
      issues
    end

    def self.question_issues(q)
      return [err('TC19: topicClues.chat.questions must be an object of topic -> { other, self }')] unless q.is_a?(Hash)

      issues = []
      q.each do |t, pair|
        next if t.start_with?('_')
        next issues << err("TC19: topicClues.chat.questions names '#{t}', which is not a topic") unless TOPICS.include?(t)
        next issues << err("TC19: topicClues.chat.questions '#{t}' must be { other, self }") unless pair.is_a?(Hash)

        %w[other self].each do |k|
          v = pair[k]
          next issues << err("TC19: topicClues.chat.questions '#{t}'.#{k} must be non-empty plain text, at most #{TEXT_MAX} characters") unless text?(v, TEXT_MAX) && plain?(v)

          bad = v.scan(PLACEHOLDER).flatten - (k == 'other' ? ['name'] : [])
          issues << err("TC19: topicClues.chat.questions '#{t}'.#{k} uses {#{bad.first}}; only other questions may use {name}") if bad.any?
        end
      end
      issues
    end

    def self.frame_issues(c, frames)
      return [err('TC19: topicClues.chat.frames must be an object of speaker -> topic -> { other, self }')] unless frames.is_a?(Hash)

      issues = []
      frames.each do |speaker, by_topic|
        next if speaker.start_with?('_')

        issues << err("TC19: topicClues.chat.frames names '#{speaker}', which is not a suspect") unless c.suspects.include?(speaker)
        next issues << err("TC19: topicClues.chat.frames '#{speaker}' must be an object of topic -> { other, self }") unless by_topic.is_a?(Hash)

        by_topic.each do |t, pair|
          next if t.start_with?('_')

          where = "topicClues.chat.frames '#{speaker}' '#{t}'"
          next issues << err("TC19: #{where}: '#{t}' is not a topic") unless TOPICS.include?(t)
          next issues << err("TC19: #{where} must be { other: [..], self: [..] }") unless pair.is_a?(Hash)

          %w[other self].each do |k|
            next unless pair.key?(k)
            next issues << err("TC19: #{where} #{k} must be a non-empty list of frames") unless pair[k].is_a?(Array) && !pair[k].empty?

            pair[k].each { |f| issues.concat(one_frame_issues(where, k, f)) }
          end
        end
      end
      issues
    end

    def self.one_frame_issues(where, kind, frame)
      return [err("TC19: #{where} #{kind} frame #{frame.inspect} must be non-empty plain text, at most #{FRAME_MAX} characters")] unless text?(frame, FRAME_MAX) && plain?(frame)

      keys = frame.scan(PLACEHOLDER).flatten
      issues = []
      issues << err("TC19: #{where} #{kind} frame \"#{frame}\" must hold {x} exactly once") unless keys.count('x') == 1
      allowed = kind == 'self' ? ['x'] : FRAME_KEYS
      (keys.uniq - allowed).each do |k|
        issues << err("TC19: #{where} #{kind} frame \"#{frame}\" uses {#{k}}; #{kind} frames may use #{allowed.map { |a| "{#{a}}" }.join(', ')}")
      end
      issues
    end
  end
end
