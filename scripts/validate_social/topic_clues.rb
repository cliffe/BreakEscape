# frozen_string_literal: true

require 'set'
require_relative '../../lib/break_escape/topic_clues' unless defined?(BreakEscape::TopicClues)
require_relative '../../lib/break_escape/ops_log_events' unless defined?(BreakEscape::OpsLogEvents)
require_relative '../validate_admin_reach'

# Topic-clue cases (clue engine, ENGINE_PLAN_A.md 6.1; README_scenario_design.md "Topic clues"): rules TC1 to TC27.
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
# TC10 the dealer deals 200 seeds                     TC20 two people's errands never want one item
# TC21 a pick reader has words for every clue         TC22 nothing waits on a cell only the pick earns
# TC23 no authored row in a pick reader's log         TC24 a clue that settles alone is in one profile only
# TC25 score (five verdicts, two aims) and earlyCatch  TC26 a tag that waits for the server ends a spoken line
# TC27 (warn) no open-book casebook                 TC28 staffRecords: shape, staff desks, no suspect there
#
# A "pick reader" is a reader whose topic is location: the player opens one person's row on it, once.
module ValidateSocial
  module TopicClues
    TC = BreakEscape::TopicClues
    TOPICS = TC::TOPICS
    KNOWN_KEYS = %w[tiles clues readers opening openers storyMarks breakIns contacts places askCost askCap breakInCost
                    chat rules cultists objectTexts postTexts dealt relics relicIndex
                    questConfirm score earlyCatch staffRecords influence].freeze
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
      when 'object'
        entry = tc['objectTexts'].is_a?(Hash) ? tc['objectTexts'][route['id']] : nil
        entry.is_a?(Hash) && entry['cell'] == cell
      else false
      end
    end

    # A cell of a suspect who has a break-in: POST deduction/breakin can earn any of their cells, no route needed.
    def self.breakin_cell?(d, cell)
      breakin_cell_json?(d.json, cell)
    end

    # The same rule from the rendered JSON alone, for the areas with no Data (osint.rb)
    def self.breakin_cell_json?(json, cell)
      return false unless on?(json)

      m = CELL_RE.match(cell.to_s)
      breaks = json['social']['deduction']['topicClues']['breakIns'] # on? has checked the shapes above it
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

      %i[tc4 tc5 tc6 tc7 tc8 tc9 tc11 tc12 tc13 tc14 tc15 tc16 tc17 tc18 tc19 tc20 tc21 tc22 tc23 tc24 tc25 tc27 tc28].each { |r| issues.concat(send(r, c)) }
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
      ids = c.d.slot_ids.map(&:to_s) # a malformed id must not break the sort below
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

    # A listed plain fact ("she trusts you"): not a cell and not hearsay, so the server must see it earned.
    def self.plain_listed?(fact, cell)
      !cell && fact.is_a?(Hash) && !fact['deduction'].is_a?(Hash) && !fact['hearsay'].is_a?(Hash)
    end

    PLAIN_WORKS = "use an NPC's ink #grant_fact, a flag reward's grant_fact or an item's revealsFacts " \
                  '(a grant_fact in a server-run list, social.deduction or doom, also works)'.freeze

    def self.plain_source_issues(c, what, fid, mark_of: nil)
      return [] if server_grants?(c.d, fid) || (mark_of && case_pack_of?(c.d.json, fid, mark_of))

      if named_elsewhere?(c.d.json, fid)
        [err("TC9: #{what} is granted only by a browser trigger (eventMappings, timers, minigame results, mail or a " \
             "website page), which the server cannot check, so it is never held; #{PLAIN_WORKS}")]
      else
        [err("TC9: #{what} is granted by nothing; #{PLAIN_WORKS}")]
      end
    end

    # Whether a route the server itself runs or checks gives the plain fact: an NPC's own ink tag, a server-run action
    # list, a flag reward, an item's revealsFacts (not one given by a timer or triggerOnInteract), a post on a phone feed.
    # `listed: false` for a plain fact that is no opener or story mark: the server ignores its ink tag and grant actions.
    def self.server_grants?(d, fid, listed: true)
      tag = /#\s*grant_fact\s*:\s*#{Regexp.escape(fid)}(?![A-Za-z0-9_])/
      return true if listed && d.npcs.any? { |n| ValidateSocial::Deduction.story_source(d, n['storyPath']).match?(tag) }
      return true if listed && grant_action?([d.json.dig('social', 'deduction'), d.json['doom']], fid)

      rewards = []
      ValidateSocial::Deduction.each_hash(d.json) { |h| rewards << h['flagRewards'] if h.key?('flagRewards') }
      return true if grant_action?(rewards, fid)

      reveals = lambda do |node|
        case node
        when Hash
          Array(node['revealsFacts']).include?(fid) ||
            node.any? { |k, v| !%w[deduction intelFacts timers triggerOnInteract].include?(k) && reveals.call(v) }
        when Array then node.any? { |v| reveals.call(v) }
        else false
        end
      end
      reveals.call(d.json) || feed_post?(d.npcs, fid)
    end

    def self.grant_action?(node, fid)
      found = false
      ValidateSocial::Deduction.each_hash(node) do |h|
        found ||= (h['type'] == 'grant_fact' && h['fact'] == fid) || (h['type'] == 'grant_facts' && Array(h['facts']).include?(fid))
      end
      found
    end

    def self.osint_sites(json)
      Array(json.dig('social', 'osint', 'sites')).grep(Hash)
    end

    # A post on somebody's phone feed. A post on a website profile is not one: the server never counts it as earned.
    def self.feed_post?(npcs, fid)
      npcs.any? do |n|
        BreakEscape::AccessWork.feeds?(n) &&
          BreakEscape::AccessWork.feed_posts(n).any? { |p| p['fact'].is_a?(String) && p['fact'].delete_prefix('se_intel_') == fid }
      end
    end

    # A story mark may also be a case-pack block or post the player noted (topic_mark_noted?): only the owner's counts.
    def self.case_pack_of?(json, fid, suspect)
      osint_sites(json).any? do |site|
        blocks = Array(site['profiles']).grep(Hash).flat_map do |pr|
          (Array(pr['blocks']) + Array(pr['posts'])).grep(Hash).map { |b| [b, b['author'].to_s.empty? ? pr['person'] : b['author']] }
        end
        blocks += Array(site['pages']).grep(Hash).flat_map { |pg| Array(pg['blocks']).grep(Hash).map { |b| [b, b['author']] } }
        blocks.any? { |b, who| b['fact'].to_s.delete_prefix('se_intel_') == fid.to_s.delete_prefix('se_intel_') && who == suspect }
      end
    end

    def self.named_elsewhere?(json, fid)
      found = false
      ValidateSocial::Deduction.each_hash(json) do |h|
        found ||= h['fact'] == fid || h['grants'] == fid || (h['type'] == 'grant_facts' && Array(h['facts']).include?(fid)) ||
                  (h['grants'].is_a?(Hash) && Array(h['grants']['intel']).include?(fid))
      end
      found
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
        next if list.nil? && c.tc.key?('influence') # influence replaces openers
        next issues << err("TC9: topicClues.openers has no list for '#{s}'; the player could never ask them") unless list.is_a?(Array) && !list.empty?

        list.each do |f|
          next issues << err("TC9: topicClues.openers '#{s}' names '#{f}', which is not an intel fact") unless facts[f].is_a?(Hash)
          issues.concat(plain_source_issues(c, "opener '#{f}' for '#{s}'", f)) if plain_listed?(facts[f], c.d.cells.key?(f))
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
        issues.concat(plain_source_issues(c, "storyMarks '#{s}' fact '#{f}'", f, mark_of: s)) if plain_listed?(facts[f], c.d.cells.key?(f))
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
      issues << err('TC11: set askCost, askCap or both; questions must cost threat or be capped') unless c.tc.key?('askCost') || c.tc.key?('askCap') ||
                                                                                                      c.tc.key?('influence')
      if c.tc.key?('askCap')
        cap = c.tc['askCap']
        issues << err('TC11: topicClues.askCap must be { perSpeaker: a whole number of at least 1 }') unless cap.is_a?(Hash) && cap['perSpeaker'].is_a?(Integer) && cap['perSpeaker'] >= 1
      end
      n = c.suspects.size
      # the most charges: every speaker asked about everyone on every topic, or perSpeaker answers each when capped
      cap = c.hash('askCap')['perSpeaker']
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

    STAFF_RECORDS_MAX = 2
    STAFF_RECORDS_KEYS = %w[pc name topics doomSource lines].freeze
    STAFF_LINE_KEYS = %w[done again empty].freeze
    STAFF_LINE_MAX = 160
    # The records_pick route refuses a longer pc id (TopicRecordsPick::RECORDS_PARAM_MAX).
    STAFF_PC_ID_MAX = 64

    # TC28 (H7b R1, CONTRACT_PICK.md): topicClues.staffRecords, the staff desks where an admin session copies one guest
    # record. A list of at most two { pc, name, topics?, doomSource?, lines? }; pc a sign-in PC in a room, once; name
    # reads after "You saw it in". No suspect may own a staff desk, be cached on it, sign in to it or be granted a
    # session there (ValidateAdminReach.staff_errors).
    def self.tc28(c)
      return [] unless c.tc.key?('staffRecords')

      list = c.tc['staffRecords']
      return [err('TC28: topicClues.staffRecords must be a list of { pc, name }')] unless list.is_a?(Array) && !list.empty?

      issues = []
      issues << err("TC28: topicClues.staffRecords lists #{list.size} desks; at most #{STAFF_RECORDS_MAX}") if list.size > STAFF_RECORDS_MAX
      pcs = staff_login_pcs(c.d.json)
      seen = Set.new
      desks = []
      list.each_with_index do |e, i|
        where = "TC28: topicClues.staffRecords #{i + 1}"
        next issues << err("#{where} must be { pc, name }") unless e.is_a?(Hash)

        (e.keys - STAFF_RECORDS_KEYS).each { |k| issues << err("#{where} has an unknown key '#{k}'") }
        pc = pcs[e['pc']]
        if pc.nil?
          issues << err("#{where} pc #{e['pc'].inspect} is not a sign-in PC (lockType login) in any room")
        elsif seen.include?(e['pc'])
          issues << err("#{where} pc '#{e['pc']}' is listed twice")
        end
        seen << e['pc']
        desks << e['pc'] if pc
        if e['pc'].is_a?(String) && e['pc'].length > STAFF_PC_ID_MAX
          issues << err("#{where} pc id is longer than #{STAFF_PC_ID_MAX} characters")
        end
        issues << err("#{where} name must be non-empty plain text, at most 60 characters (it reads after \"You saw it in\")") unless text?(e['name'], TEXT_MAX) && plain?(e['name'])
        if e.key?('topics')
          t = e['topics']
          ok = t.is_a?(Array) && !t.empty? && t.all? { |x| TOPICS.include?(x) } && t.uniq.size == t.size
          issues << err("#{where} topics must be a non-empty list of #{TOPICS.join(', ')}, each once") unless ok
        end
        if e.key?('lines')
          lines = e['lines']
          if lines.is_a?(Hash)
            (lines.keys - STAFF_LINE_KEYS).each { |k| issues << err("#{where} lines has an unknown key '#{k}'") }
            (lines.keys & STAFF_LINE_KEYS).each do |k|
              ok = text?(lines[k], STAFF_LINE_MAX) && plain?(lines[k])
              issues << err("#{where} lines.#{k} must be plain text (no < > or line breaks), at most #{STAFF_LINE_MAX} characters") unless ok
            end
          else
            issues << err("#{where} lines must be { done?, again?, empty? }")
          end
        end
        issues.concat(staff_doom_issues(c, where, e['doomSource'])) if e.key?('doomSource')
      end
      issues + staff_reach_issues(c, desks.uniq)
    end

    # Admin at a staff desk must open no suspect's files: owner, cached accounts, who may sign in, session grants.
    def self.staff_reach_issues(c, pc_ids)
      ValidateAdminReach.staff_errors(c.d.json, pc_ids).map { |line| err("TC28: #{line.split('admin reach: ', 2).last}") }
    end

    # Sign-in PCs in the rooms, nested ones too: id => object.
    def self.staff_login_pcs(json)
      out = {}
      walk = lambda do |node|
        case node
        when Hash
          out[node['id']] ||= node if node['lockType'] == 'login' && node['id'].is_a?(String)
          node.each_value { |v| walk.call(v) }
        when Array then node.each { |v| walk.call(v) }
        end
      end
      walk.call(json['rooms'])
      out
    end

    def self.staff_doom_issues(c, where, src)
      return [err("#{where} doomSource must be a doom.sources id")] unless src.is_a?(String) && !src.empty?

      sources = c.d.json.dig('doom', 'sources')
      return [err("#{where} doomSource needs the mission's doom block with sources")] unless sources.is_a?(Hash)
      return [err("#{where} doomSource '#{src}' is not in doom.sources")] unless sources.key?(src)

      []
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
      issues + seed_form_issues(c, where, r, vars) + note_length_issues(c, where, r, vars)
    end

    # The dealt rows go into the log source's seedRows, and the server shows only seed rows of the stored form
    # (Game#ops_log_seed_rows): a registered event, a result that event allows and an `at` of the seed form. A row
    # outside that form is dropped without a word, so the log opens with no rows while reading it still earns cells.
    SEED_AT = /\A(?:(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) )?(?:[01][0-9]|2[0-3]):[0-5][0-9]\z/.freeze
    def self.seed_form_issues(c, where, r, vars)
      row = r['row']
      dropped = 'the server drops such a row, so the log opens with no rows'
      definition = row['event'].is_a?(String) ? BreakEscape::OpsLogEvents::EVENTS[row['event']] : nil
      return [err("TC13: #{where} row event #{row['event'].to_s[0, 40].inspect} is not a registered log event; #{dropped}")] unless definition

      issues = []
      results = Array(definition[:results])
      unless row['result'].is_a?(String) && results.include?(row['result'])
        issues << err("TC13: #{where} row needs \"result\": one of #{results.join(', ')} for #{row['event']}; #{dropped}")
      end
      bad_at = c.suspects.map do |s|
        own = vars[s].is_a?(Hash) ? vars[s] : {}
        row['at'].to_s.gsub(PLACEHOLDER) { own.merge('suspect' => s).fetch(Regexp.last_match(1), Regexp.last_match(0)).to_s }
      end.reject { |at| at.match?(SEED_AT) }
      issues << err("TC13: #{where} row \"at\" fills to '#{bad_at.first[0, 20]}', not a time like \"Mon 22:10\"; #{dropped}") if bad_at.any?
      issues
    end

    # ops_log.rb cuts a row's note at 40 characters, so the note is measured filled, as TopicClues.reader_rows fills
    # it: each suspect's rowVars and name with the longest words or notSeen
    def self.note_length_issues(c, where, r, vars)
      note = r['row']['note']
      return [] unless note.is_a?(String)

      longest = [*(r['words'].is_a?(Hash) ? r['words'].values : []), r['notSeen']].grep(String).max_by(&:length).to_s
      names = ValidateSocial.npc_records(c.d.json).to_h do |n|
        [n['id'], [n['displayName'], n['name']].find { |w| w.is_a?(String) && !w.strip.empty? }]
      end
      filled = c.suspects.map do |s|
        own = vars[s].is_a?(Hash) ? vars[s] : {}
        all = own.merge('suspect' => s, 'name' => names[s] || s, 'words' => longest)
        note.gsub(PLACEHOLDER) { all.fetch(Regexp.last_match(1), Regexp.last_match(0)).to_s }
      end.max_by(&:length).to_s
      return [] if filled.length <= WORDS_MAX

      [err("TC13: #{where} row note can fill to #{filled.length} characters ('#{filled}'); the log cuts it at #{WORDS_MAX}")]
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
      # with influence a favour confirms no clue, so it is not a second way in
      talk = c.tc.key?('influence') ? %w[npc favour] : %w[npc]
      c.cell_ids.each do |cell|
        next unless c.d.cells.key?(cell)
        next if c.d.routes_of(cell).any? { |r| !talk.include?(r['via']) } || broken.include?(CELL_RE.match(cell)[1])

        issues << err("TC16: cell '#{cell}' can only be earned by talking; give it a find, a read, OSINT, an errand or a break-in")
      end
      # a pick opens one person's row, so it covers nobody: each location cell needs another way (a break-in counts)
      unless pick_readers(c).empty?
        location_cells(c).each do |cell|
          next unless pick_only?(c, cell) && !broken.include?(CELL_RE.match(cell)[1])

          issues << err("TC16: cell '#{cell}' is earned only by the player's one pick on a location log; give it another route or a break-in")
        end
      end
      issues.concat(ink_var_issues(c))
      issues.concat(ink_waiting_tag_issues(c))
      issues.uniq
    end

    def self.ink_var_issues(c)
      return [] unless c.d.ctx.repo_root

      allowed = TC.ink_var_names(c.d.json).to_set
      found = Set.new
      each_ink_line(c) { |_, l| found << Regexp.last_match(1) if l =~ /\A\s*VAR\s+(tc_[A-Za-z0-9_]+)\s*=/ }
      (found.to_a - allowed.to_a).sort.map do |v|
        err("TC16: ink declares VAR #{v}, which the engine does not set (tc_ names are the engine's)")
      end
    end

    WAITING_TAG_ALONE = /\A\s*#\s*(quest_ask|quest|verdict|report_in)(?![\w-])/

    INFLUENCE_WAITING_TAG_ALONE = /\A\s*#\s*(quest_ask|quest|favour_ask|favour|verdict|report_in)(?![\w-])/

    # Ink reads a tag on a line of its own together with the line below it, so that line would be chosen before the
    # server had answered.
    def self.ink_waiting_tag_issues(c)
      found = Set.new
      alone = c.tc.key?('influence') ? INFLUENCE_WAITING_TAG_ALONE : WAITING_TAG_ALONE
      each_ink_line(c) { |f, l| found << [File.basename(f), Regexp.last_match(1)] if l =~ alone }
      found.sort.map do |file, tag|
        err("TC26: ink #{file} has ##{tag} on a line of its own; put it at the end of a spoken line, or the line below " \
            'is chosen before the server answers')
      end
    end

    # Yields (file, line) for every line of every NPC's ink, includes followed.
    def self.each_ink_line(c)
      return unless c.d.ctx.repo_root

      sources = c.d.npcs.filter_map { |n| ValidateSocial.ink_source_path(c.d.ctx.repo_root, n['storyPath']) }.uniq
      sources.select { |src| File.exist?(src) }.flat_map { |src| ValidateSocial.ink_files(src) }.uniq.each do |f|
        File.foreach(f, encoding: 'UTF-8') { |l| yield f, l }
      end
    end

    def self.pick_readers(c)
      c.readers.select { |_, r| r['topic'] == 'location' }
    end

    def self.location_cells(c)
      c.cell_ids.select { |id| CELL_RE.match(id)[2] == 'location' && c.d.cells.key?(id) }
    end

    # The pick reader is a route on this cell and no other route is (asking is hearsay, so npc routes do not count).
    # A break-in can earn any cell and is left to each caller: TC16 counts it, TC22 does not.
    def self.pick_only?(c, cell, not_counted: %w[npc])
      picks = pick_readers(c)
      routes = c.d.routes_of(cell).reject { |r| not_counted.include?(r['via']) }
      !routes.empty? && routes.all? { |r| r['via'] == 'ops' && picks.key?(r['id']) }
    end

    def self.tc17(c)
      (c.suspects - c.hash('breakIns').keys).map { |s| warn_("TC17: '#{s}' has no break-in (topicClues.breakIns)") }
    end

    # A hidden clue never goes in a cell a reader lists, an inSight object shows, a postTexts post's cell, nor in the opening cell.
    # Each copy goes to a different suspect.
    def self.tc18(c)
      issues = []
      opening = c.hash('opening')['cell']
      seen_cells = TC.object_sight_cells(c.tc)
      posts = BreakEscape::TopicPostTexts.cells(c.d.json).to_set # a post's cell is in sight too: a hidden clue is never dealt there
      out_of_sight = lambda do |s, t|
        shown = c.readers.values.select { |r| r['topic'] == t }.map { |r| r['index'] }.to_set
        (0...c.tiles[t].to_i).reject { |i| shown.include?(i) }.map { |i| TC.cell_id(s, t, i) }
                             .reject { |id| id == opening || seen_cells.include?(id) || posts.include?(id) }
      end
      free_cells = ->(s, t) { out_of_sight.call(s, t).size }
      by_topic = Hash.new(0)
      c.hidden.each do |id|
        cl = c.clues[id] or next
        t = cl['slot']
        copies = cl['count'].is_a?(Integer) ? cl['count'] : 1
        by_topic[t] += copies
        people = c.suspects.count { |s| free_cells.call(s, t).positive? }
        issues << err("TC18: hidden clue '#{id}' needs #{copies} suspect(s) with a #{t} cell that no reader lists, no inSight object shows, no post's cell and that is not the opening cell; there are #{people}") if people < copies
        c.readers.each do |rid, r|
          next unless r['topic'] == t && r['words'].is_a?(Hash) && r['words'][id].is_a?(String)

          issues << warn_("TC18: reader '#{rid}' has words for hidden clue '#{id}'; it can never show it, so make it null")
        end
      end
      by_topic.each do |t, copies|
        free = c.suspects.sum { |s| free_cells.call(s, t) }
        issues << err("TC18: topic '#{t}' has #{copies} hidden copies but only #{free} cells out of sight") if copies > free
      end
      by_topic.each_key { |t| issues.concat(free_look_issues(c, t, c.suspects.map { |s| out_of_sight.call(s, t) })) }
      issues
    end

    # A free look settles a hidden clue when, for every suspect who could hold it, objectTexts objects with nothing
    # locked in front show every cell it can be dealt to (the dealer picks any out-of-sight cell, so showing one of
    # several settles it only by chance: review R2, minor 7). `cells` is those cells, one list per suspect.
    def self.free_look_issues(c, topic, cells)
      open = c.hash('objectTexts').select { |id, e| e.is_a?(Hash) && open_object?(c.d.json, id) }
      shown = open.values.map { |e| e['cell'] }.to_set
      holders = cells.reject(&:empty?)
      return [] if holders.empty? || !holders.all? { |list| list.all? { |id| shown.include?(id) } }

      [warn_("TC18: objectTexts show, for every suspect, every #{topic} cell that can hold a hidden clue, with nothing " \
             'locked in front: looking at them all settles it for nothing (lock one, or leave a cell unshown)')]
    end

    # The object is in an unlocked room, is not locked and is inside nothing locked.
    def self.open_object?(json, id)
      walk = lambda do |list|
        Array(list).grep(Hash).any? do |o|
          o['locked'] != true && (o['id'] == id || walk.call(o['contents']))
        end
      end
      Hash(json['rooms']).values.any? { |room| room['locked'] != true && walk.call(room['objects']) }
    end

    # TC20 (review R3, major 1): two people's errands (social.deduction.quests) that want the same item. A show leaves the
    # item with the player, but the hand-in takes it, so the other errand can never be shown it again and its clue is
    # stranded. A relic errand (`"relic": true`) may want any id in topicClues.relics; two relic errands never clash
    # (order_relics! deals each a different clue, and RQ1 refuses one id under two clues), so only a plain `item` that is
    # also another errand's item or relic id is one.
    def self.tc20(c)
      quests = c.d.ded['quests']
      return [] unless quests.is_a?(Hash)

      relic_ids = c.hash('relics').values.select { |r| r.is_a?(Hash) }.flat_map { |r| Array(r['items']) }.grep(String).uniq
      wants = quests.select { |_, q| q.is_a?(Hash) }.to_h do |s, q|
        [s, q['relic'] == true ? relic_ids : [q['item']].grep(String).reject(&:empty?)]
      end
      plain = quests.select { |_, q| q.is_a?(Hash) && q['relic'] != true }.keys
      if c.tc.key?('influence')
        ValidateSocial::Influence.favour_entries(c.d).each do |s, f|
          wants["#{s} (favour)"] = f['relic'] == true ? relic_ids : [f['item']].grep(String).reject(&:empty?)
          plain << "#{s} (favour)" unless f['relic'] == true
        end
      end
      wants.keys.combination(2).filter_map do |a, b|
        next unless plain.include?(a) || plain.include?(b)

        shared = wants[a] & wants[b]
        next if shared.empty?

        err("TC20: the errands of '#{a}' and '#{b}' both want #{shared.map { |i| "'#{i}'" }.join(', ')}: handing it to one " \
            "takes it, so the other's clue can never be earned; give each errand its own item")
      end
    end

    def self.tc21(c)
      clues = c.clues_of('location') - c.hidden # a hidden clue is never dealt into a reader's cell (TC18)
      pick_readers(c).flat_map do |id, r|
        words = r['words'].is_a?(Hash) ? r['words'] : {}
        clues.reject { |cl| words[cl].is_a?(String) }.map do |cl|
          err("TC21: reader '#{id}' has no words for location clue '#{cl}', so a pick could show \"not seen\"; give it words")
        end
      end
    end

    # The player may pick someone else, so nothing may wait on a cell only the pick earns. A break-in does not excuse it:
    # it costs threat, and the player may spend it on another topic.
    def self.tc22(c)
      cells = location_cells(c).select { |id| pick_only?(c, id) }
      return [] if cells.empty?

      issues = []
      c.hash('openers').each do |s, list|
        next unless list.is_a?(Array) && !list.empty? && (list - cells).empty?

        issues << err("TC22: topicClues.openers '#{s}' lists only cells that the one pick on a location log earns " \
                      "(#{list.join(', ')}); add an opener the player can find another way")
      end

      # ink and event conditions: the cell's own global, or tc_held_<s>_location when every location cell of theirs is pick-only
      names = cells.map { |id| "se_intel_#{id}" }
      names += location_cells(c).group_by { |id| CELL_RE.match(id)[1] }
                                .select { |_, ids| (ids - cells).empty? }.keys.map { |s| "tc_held_#{s}_location" }
      re = /(?<![A-Za-z0-9_])(#{Regexp.union(names).source})(?![A-Za-z0-9_])/
      found = []
      each_ink_line(c) do |f, l|
        next if l =~ %r{\A\s*(VAR\s|//)}

        l.sub(%r{//.*}, '').scan(re) { |m| found << [m[0], "ink #{File.basename(f)}"] }
      end
      json_mentions(c.d.json.reject { |k, _| k == 'globalVariables' }, re) { |name| found << [name, 'the scenario'] }
      issues.concat(evidence_waits(c, cells))
      issues + found.uniq.map do |name, where|
        err("TC22: #{where} uses #{name}, which only the one pick on a location log earns; the player may pick someone else")
      end
    end

    # The places that wait on a bare cell id, which the regex above does not see: errand steps, an errand's or favour's
    # unlockFact and technique-deduction evidence (server evidence kind 'cell'). Endings have no cell kind.
    def self.evidence_waits(c, cells)
      pick_cell = ->(ev) { ev.is_a?(Hash) && ev['kind'] == 'cell' && cells.include?(ev['id']) }
      waits = []
      %w[quests favours].each do |key|
        c.d.hash_at(key).each do |s, q|
          next unless q.is_a?(Hash)

          # a favour cannot earn the fact that unlocks it, so its own route does not count
          fact = q['unlockFact']
          if cells.include?(fact) || (location_cells(c).include?(fact) && pick_only?(c, fact, not_counted: %w[npc favour]))
            waits << [fact, "#{key} '#{s}' unlockFact"]
          end
          next unless key == 'quests'

          # a step is stuck only when nothing else ticks it: each of itself and its `or` is such a cell
          Array(q['steps']).grep(Hash).each_with_index do |step, i|
            ways = [step, step['or']].grep(Hash)
            waits << [ways.first['id'], "quests '#{s}' steps[#{i}]"] if ways.all?(&pick_cell)
          end
        end
      end
      Array(c.d.json['techniqueDeductions']).grep(Hash).each do |entry|
        Array(entry['evidence']).select(&pick_cell).each { |ev| waits << [ev['id'], "techniqueDeductions '#{entry['id']}' evidence"] }
      end
      waits.map do |cell, where|
        err("TC22: #{where} waits on #{cell}, which only the one pick on a location log earns; the player may pick someone else")
      end
    end

    # Yields each match of `re` in any string of `node`, keys included; `_` comment keys are skipped.
    def self.json_mentions(node, re, &block)
      case node
      when String then node.scan(re) { |m| block.call(m[0]) }
      when Hash
        node.each do |k, v|
          next if k.to_s.start_with?('_')

          json_mentions(k.to_s, re, &block)
          json_mentions(v, re, &block)
        end
      when Array then node.each { |v| json_mentions(v, re, &block) }
      end
    end

    # The server sends only the picked dealt row; an authored row naming a suspect would go to the page whatever was picked.
    def self.tc23(c)
      logs = c.d.json['logSources'].is_a?(Hash) ? c.d.json['logSources'] : {}
      return [] if c.suspects.empty?

      # A whole display name anywhere in a string (one word: case as written, so an ordinary word passes), or a string
      # that is a suspect id, as a row's `as` is. Parts of a name are ordinary words ("Hall") and are not matched.
      names = c.names.values.flatten.uniq.map { |n| n =~ /\s/ ? "(?i:#{Regexp.escape(n)})" : Regexp.escape(n) }
      ids = "\\A(?:#{Regexp.union(c.suspects).source})\\z"
      re = /(#{[ids, *names.map { |n| "(?<![[:alnum:]_])#{n}(?![[:alnum:]_])" }].join('|')})/
      pick_readers(c).keys.flat_map do |id|
        src = logs[id].is_a?(Hash) ? logs[id] : {}
        %w[seedRows eventRows].flat_map do |key|
          Array(src[key]).each_with_index.filter_map do |row, i|
            named = false
            json_mentions(row, re) { named = true }
            next unless named

            err("TC23: logSources '#{id}' #{key}[#{i}] names a suspect in a location log; only the dealt rows may, " \
                'or it shows someone who was not picked')
          end
        end
      end
    end

    # A clue settles a person alone when a profile is just { has: it }, or there is one copy and holding it always meets
    # a profile. Such a clue is named in that profile only.
    def self.tc24(c)
      issues = []
      c.key_clues.each do |id|
        cl = c.clues[id] or next
        alone = c.d.profiles.find do |p|
          p['rule'] == { 'has' => id } || (cl['count'] == 1 && holding(p['rule'], id) == true)
        end
        next unless alone

        c.d.profiles.each do |p|
          next if p.equal?(alone) || !rule_clues(p['rule'], Set.new).include?(id)

          issues << err("TC24: clue '#{id}' settles a person on its own (profile '#{alone['id']}'), so it must not appear in profile '#{p['id']}'")
        end
      end
      issues
    end

    # The rule for someone holding `id` and nothing else known: true, false, or nil when other clues decide it.
    def self.holding(rule, id)
      return nil unless rule.is_a?(Hash)

      key, v = rule.first
      case key
      when 'has' then v == id ? true : nil
      when 'not'
        inner = holding(v, id)
        inner.nil? ? nil : !inner
      when 'all', 'any'
        parts = Array(v).map { |r| holding(r, id) }
        stop = key == 'any'
        return stop if parts.include?(stop)

        parts.all?(!stop) ? !stop : nil
      when 'atLeast'
        v.is_a?(Hash) && v['n'].is_a?(Integer) && Array(v['of']).count(id) >= v['n'] ? true : nil
      end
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

    SCORE_KEYS = %w[verdicts allCultists ending wonGrades lostIfNoneStopped].freeze
    # JSON keys that complete or skip a task, and the client action types that do
    TASK_ROUTE_KEY = /\A(?:(?:complete|completes|skip|skips)\w*Tasks?|taskOnKO|skipsOnComplete)\z/.freeze
    TASK_ACTIONS = %w[complete_task skip_task].freeze

    # topicClues.score and earlyCatch (app/models/break_escape/topic_case_score.rb). Both opt-in.
    def self.tc25(c)
      score_issues(c) + early_catch_issues(c)
    end

    # What the finale scores is read back from the casebook, so topicClues wants the open book.
    def self.tc27(c)
      return [] if c.d.ded['casebook'] == 'book'

      [warn_('TC27: set social.deduction "casebook": "book"; without it the casebook does not show what people said ' \
             'or where a clue came from')]
    end

    def self.score_issues(c)
      return [] unless c.tc.key?('score')

      cfg = c.tc['score']
      return [err('TC25: topicClues.score must be { verdicts, allCultists, ending, wonGrades? }')] unless cfg.is_a?(Hash)

      issues = (cfg.keys - SCORE_KEYS).reject { |k| k.start_with?('_') }.map { |k| err("TC25: topicClues.score has an unknown key '#{k}'") }
      issues << err('TC25: topicClues.score needs social.deduction.quests; without them nothing is ever scored') unless quests?(c)

      verdicts = cfg['verdicts'].is_a?(Hash) ? cfg['verdicts'].reject { |k, _| k.start_with?('_') } : {}
      unless verdicts.keys.sort == c.suspects.sort && verdicts.size == 5 && verdicts.values.all?(String)
        issues << err('TC25: topicClues.score.verdicts must give a task id for each of exactly five suspects')
      end
      aim_tasks = %w[allCultists ending].filter_map do |k|
        next cfg[k] if cfg[k].is_a?(String) && !cfg[k].empty?

        issues << err("TC25: topicClues.score.#{k} must be a task id")
        nil
      end
      ids = verdicts.values.grep(String) + aim_tasks
      ids.tally.select { |_, n| n > 1 }.each_key { |id| issues << err("TC25: topicClues.score names task '#{id}' twice") }

      issues + scored_objective_issues(c, verdicts.values.grep(String), aim_tasks) + won_grade_issues(c, cfg) +
        task_route_issues(c, ids.to_set) + own_route_issues(c, ids.to_set)
    end

    # Two routes the walk below does not name: the solved task is ticked (or closed) by the accusation, and a task with
    # targetFlags is ticked by a flag submission.
    def self.own_route_issues(c, ids)
      issues = []
      solved = c.d.hash_at('stakes')['solvedTask']
      if ids.include?(solved)
        issues << err("TC25: social.deduction.stakes.solvedTask names '#{solved}', which topicClues.score also names; " \
                      'only the server ticks a scored task, at the end')
      end
      Array(c.d.json['objectives']).grep(Hash).flat_map { |a| Array(a['tasks']).grep(Hash) }.each do |t|
        next unless ids.include?(t['taskId']) && t.key?('targetFlags')

        issues << err("TC25: task '#{t['taskId']}' is named by topicClues.score, so it must not have targetFlags")
      end
      issues
    end

    # The standard score must come out as 14 a verdict and 15 an aim: the five verdict tasks are the only scored tasks,
    # and the only scored aims are the two that hold allCultists and ending, each alone.
    def self.scored_objective_issues(c, verdict_ids, aim_ids)
      aims = Array(c.d.json['objectives']).grep(Hash)
      tasks = aims.flat_map { |a| Array(a['tasks']).grep(Hash) }
      by_id = tasks.to_h { |t| [t['taskId'], t] }
      issues = (verdict_ids + aim_ids).uniq.reject { |id| by_id.key?(id) }.map { |id| err("TC25: topicClues.score names task '#{id}', which is not in objectives") }

      verdict_ids.each do |id|
        issues << err("TC25: verdict task '#{id}' must be scored; remove its \"scored\": false") if by_id.dig(id, 'scored') == false
      end
      tasks.reject { |t| t['scored'] == false || verdict_ids.include?(t['taskId']) }.each do |t|
        issues << err("TC25: task '#{t['taskId']}' must be \"scored\": false; only the five verdict tasks are scored")
      end

      own = aim_ids.to_h { |id| [id, aims.find { |a| Array(a['tasks']).any? { |t| t.is_a?(Hash) && t['taskId'] == id } }] }
      own.each do |id, aim|
        next unless aim

        issues << err("TC25: aim '#{aim['aimId']}' must be scored; remove its \"scored\": false") if aim['scored'] == false
        issues << err("TC25: aim '#{aim['aimId']}' must hold only task '#{id}'") if Array(aim['tasks']).size != 1
      end
      (aims - own.values.compact).reject { |a| a['scored'] == false }.each do |a|
        issues << err("TC25: aim '#{a['aimId']}' must be \"scored\": false; only the allCultists and ending aims are scored")
      end
      issues
    end

    def self.won_grade_issues(c, cfg)
      if cfg.key?('lostIfNoneStopped') && ![true, false].include?(cfg['lostIfNoneStopped'])
        return [err('TC25: topicClues.score.lostIfNoneStopped must be true or false')]
      end
      return [] unless cfg.key?('wonGrades')

      won = cfg['wonGrades']
      return [err('TC25: topicClues.score.wonGrades must be a non-empty list of accusation.grades ids')] unless won.is_a?(Array) && !won.empty?

      grades = c.d.hash_at('accusation')['grades']
      known = Array(grades).grep(Hash).map { |g| g['id'] }
      (won - known).map { |g| err("TC25: topicClues.score.wonGrades '#{g.to_s[0, 40]}' is not an accusation.grades id") }
    end

    # Only the server's finish path ticks these, so any authored route to one is a mistake.
    def self.task_route_issues(c, ids)
      found = []
      scored_route_walk(c.d.json, ids, found)
      each_ink_line(c) do |f, l|
        next if l.match?(%r{\A\s*//})

        l.scan(/#\s*(complete_task|skip_task)\s*:\s*([A-Za-z0-9_]+)/) do |tag, id|
          found << ["ink #{File.basename(f)} ##{tag}", id] if ids.include?(id)
        end
      end
      found.uniq.map { |where, id| err("TC25: #{where} completes or skips '#{id}'; only the server ticks a scored task, at the end") }
    end

    def self.scored_route_walk(node, ids, found)
      case node
      when Hash
        if TASK_ACTIONS.include?(node['type']) && ids.include?(node['taskId'])
          found << ["a #{node['type']} action", node['taskId']]
        end
        node.each do |k, v|
          next if k.to_s.start_with?('_')

          Array(v).grep(String).each { |id| found << [k, id] if ids.include?(id) } if k.to_s.match?(TASK_ROUTE_KEY)
          scored_route_walk(v, ids, found)
        end
      when Array then node.each { |v| scored_route_walk(v, ids, found) }
      end
    end

    def self.early_catch_issues(c)
      return [] unless c.tc.key?('earlyCatch')

      cfg = c.tc['earlyCatch']
      unless cfg.is_a?(Hash) && cfg['doomSource'].is_a?(String) && (cfg.keys - ['doomSource']).all? { |k| k.start_with?('_') }
        return [err('TC25: topicClues.earlyCatch must be { doomSource }')]
      end

      issues = []
      issues << err('TC25: topicClues.earlyCatch needs social.deduction.quests; without them nothing is ever caught') unless quests?(c)
      id = cfg['doomSource']
      sources = c.d.json.dig('doom', 'sources')
      src = sources.is_a?(Hash) ? sources[id] : nil
      return issues << err("TC25: topicClues.earlyCatch.doomSource '#{id}' is not in doom.sources") if src.nil?

      amount = src.is_a?(Array) ? src[0] : (src['amount'] if src.is_a?(Hash))
      unless amount.is_a?(Numeric) && amount.negative?
        issues << err("TC25: topicClues.earlyCatch.doomSource '#{id}' must have a negative amount, so the threat falls")
      end
      repeat = (src.is_a?(Array) ? src[1] : (src['repeat'] if src.is_a?(Hash))) || 1
      most = range(c)&.last
      if most.is_a?(Integer) && repeat.is_a?(Integer) && repeat < most
        issues << warn_("TC25: doom source '#{id}' repeats #{repeat} times; up to #{most} cultists may be caught early")
      end
      issues
    end

    def self.quests?(c)
      q = c.d.ded['quests']
      q.is_a?(Hash) && !q.empty?
    end
  end
end
