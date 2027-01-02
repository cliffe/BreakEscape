# frozen_string_literal: true

# Relic quests (tmp/handover/be0-clue-build/RELIC_PLAN.md and BE0's rulings at its end): a quest with `"relic": true`
# in a topicClues case wants the relic that matches the person's errand-cell interest, so which relic a person wants is
# decided per deal. These rules read the scenario directly; the dungeon graph has no node for quests or their rewards.
#
#   RQ1  shape: relic only with topicClues, on a suspect's quest, without `item`; topicClues.relics keys are exactly the
#        interests clues; name 1 to 60 characters; items one id each (BE0: no copies); ids unique; relicIndex in range
#   RQ2  placement: each relic id is placed once, inside a room container or on a display, never loose, held, given,
#        a key, a quest step, another quest's item, removed by an action, or inside a break-in object; at least two
#        relics open by a laptop route (a PIN or password lock)
#   RQ3  the giver's ink: #quest_ask, VAR pq_<s>_wants, every interests clue id named (warn per missing); the cell
#        tc_<s>_interests_<relicIndex> carries the favour route
#   RQ4  no quest needs what it gives (the repo owner's rule): without quest q's gifts, every relic (q could want any),
#        q's item and q's step evidence must still be reached. Also warns when a PIN or password guarding a relic is
#        written only in that quest's own gift
#   RQ5  at least N - P + 1 of N relics are reached with no quest's gift (P relic quests), so one quest is always
#        doable at once whatever the deal
#
# Silent unless the scenario has a quest with a `relic` key, topicClues.relics or topicClues.relicIndex. Messages name
# quests, items and locks only: never a role, a dealt cell or which relic anyone wants.
module ValidateSocial
  module Relics
    D = ValidateSocial::Deduction
    ROUTES = BreakEscape::DeductionRoutes
    NAME_MAX = 60
    ID_MAX = 64
    UNLOCK_DOOR_TAG = /#\s*unlock_door\s*:\s*([\w-]+)/.freeze
    CODE_LOCKS = %w[pin password].freeze
    # Types the page files in the notepad or heals with and uses up (consumables.js DEFAULT_HEAL_BY_TYPE)
    NOTE_OR_FOOD = /\A(notes\d*\z|coffee|tea|energy|soda|cola|drink_can|water_(bottle|glass)|sandwich|lunch|pizza_box|cake1|snack|chocolate|biscuit|crisps|apple|banana|donut|doughnut|muffin|cereal_bar|first_aid|medkit|bandage)/.freeze

    # One thing a quest hands out: kind :item (ref is the item hash), :global (a global set true) or :unlock (an object
    # or room id the quest unlocks). label is how an error names it.
    Gift = Struct.new(:quest, :kind, :ref, :label)

    def self.err(msg)
      D.err(msg)
    end

    def self.warn_(msg)
      D.warn_(msg)
    end

    def self.check(ctx)
      social = ctx.json['social']
      ded = social.is_a?(Hash) ? social['deduction'] : nil
      return [] unless ded.is_a?(Hash)

      tc = ded['topicClues']
      quests = ded['quests'].is_a?(Hash) ? ded['quests'] : {}
      marked = quests.select { |_, q| q.is_a?(Hash) && q.key?('relic') }
      marked = marked.merge(favour_keepsakes(ctx.json, ded))
      tc_keys = tc.is_a?(Hash) && (tc.key?('relics') || tc.key?('relicIndex'))
      return [] if marked.empty? && !tc_keys

      d = D::Data.new(ctx, ded)
      issues = rq1(d, marked)
      return issues if issues.any? { |i| ValidateSocial.error?(i) }

      issues.concat(rq2(d))
      issues.concat(rq3(d))
      issues.concat(rq4(d))
      issues.concat(rq5(d))
      issues
    end

    # ---- the shared reads -------------------------------------------------------------------------------------------

    def self.tc(d)
      d.ded['topicClues'].is_a?(Hash) ? d.ded['topicClues'] : {}
    end

    # With influence the keepsake is asked for by a favour, not a quest. A favour entry is listed beside the quests as
    # "<suspect> (favour)", since one suspect has both; owner and handed_global turn that name back.
    FAVOUR_MARK = ' (favour)'

    def self.favour_keepsakes(json, ded)
      return {} unless ValidateSocial::Influence.on?(json) && ded['favours'].is_a?(Hash)

      ded['favours'].select { |_, f| f.is_a?(Hash) && f['kind'] == 'favour' && f.key?('relic') }
                    .transform_keys { |s| "#{s}#{FAVOUR_MARK}" }
    end

    def self.favour?(q)
      q.end_with?(FAVOUR_MARK)
    end

    def self.owner(q)
      q.delete_suffix(FAVOUR_MARK)
    end

    # The global the hand-in sets: pq_<s>_handed for a quest, fav_<s>_done for a favour
    def self.handed_global(q)
      favour?(q) ? "fav_#{owner(q)}_done" : "pq_#{q}_handed"
    end

    def self.quests(d)
      list = d.ded['quests'].is_a?(Hash) ? d.ded['quests'].select { |_, q| q.is_a?(Hash) } : {}
      list.merge(favour_keepsakes(d.json, d.ded))
    end

    def self.relic_quests(d)
      quests(d).select { |_, q| q['relic'] == true }
    end

    def self.relics(d)
      r = tc(d)['relics']
      r.is_a?(Hash) ? r : {}
    end

    # relic item id => the interests clue it stands for
    def self.relic_ids(d)
      d.memo[:relic_ids] ||= relics(d).each_with_object({}) do |(clue, r), out|
        D.strings(r.is_a?(Hash) ? r['items'] : nil).each { |id| out[id] = clue }
      end
    end

    def self.interests_clues(d)
      d.clues.select { |_, c| c['slot'] == 'interests' }.keys
    end

    def self.relic_index(d)
      i = tc(d)['relicIndex']
      i.is_a?(Integer) ? i : 1
    end

    def self.npc(d, id)
      d.npcs.find { |n| n['id'] == id }
    end

    # The quest giver's ink, comments stripped ([] when the giver has no story file)
    def self.ink_of(d, id)
      d.memo[[:ink, id]] ||= begin
        n = npc(d, id)
        n && d.ctx.repo_root ? D.npc_ink_texts(d, n).map { |t| ValidateSocial::Doom.strip_ink_comments(t) } : []
      end
    end

    # ---- RQ1: shape -------------------------------------------------------------------------------------------------

    def self.rq1(d, marked)
      issues = []
      on = d.ded['topicClues'].is_a?(Hash)
      marked.each do |s, q|
        at = "RQ1: quest '#{s}'"
        issues << err("#{at}: relic must be true (or left out)") unless q['relic'] == true
        next unless q['relic'] == true

        issues << err("#{at}: a relic quest needs social.deduction.topicClues (the relic matches a dealt interest)") unless on
        issues << err("#{at}: a relic quest belongs to a suspect; '#{owner(s)}' is not in social.deduction.suspects") unless d.suspects.include?(owner(s))
        issues << err("#{at}: a relic quest has no `item`; the server picks the wanted relic from topicClues.relics") if q.key?('item')
      end
      return issues unless on

      issues.concat(rq1_relics(d))
      issues.concat(rq1_index(d))
      issues.concat(rq1_hidden(d))
      if relic_quests(d).empty? && tc(d).key?('relics')
        issues << warn_('RQ1: topicClues.relics is set but no quest has "relic": true; nobody will ask for a relic')
      end
      issues
    end

    def self.rq1_relics(d)
      raw = tc(d)['relics']
      return [] if raw.nil? && relic_quests(d).empty?
      return [err('RQ1: relic quests need topicClues.relics: {interests clue id: {name, items}}')] if raw.nil?
      return [err('RQ1: topicClues.relics must be an object')] unless raw.is_a?(Hash)

      issues = []
      want = interests_clues(d)
      (want - raw.keys).each { |c| issues << err("RQ1: topicClues.relics has no entry for the interests clue '#{c}'; every interests clue needs its relic, since a deal can make anyone want any of them") }
      (raw.keys - want).each { |c| issues << err("RQ1: topicClues.relics '#{c}' is not an interests clue in social.deduction.clues") }
      seen = {}
      raw.each do |clue, r|
        at = "RQ1: topicClues.relics '#{clue}'"
        next issues << err("#{at} must be an object {name, items}") unless r.is_a?(Hash)

        name = r['name']
        if !D.text?(name) then issues << err("#{at}: name must be a non-empty string (how the request and the casebook say the relic)")
        elsif name.length > NAME_MAX then issues << err("#{at}: name is #{name.length} characters; keep it to #{NAME_MAX}")
        elsif name.match?(/[[:cntrl:]<>{}]/) then issues << err("#{at}: name must be plain words: no markup, braces or control characters")
        end
        items = r['items']
        unless items.is_a?(Array) && !items.empty? && items.all? { |i| i.is_a?(String) && i.match?(/\A[\w-]{1,#{ID_MAX}}\z/) }
          issues << err("#{at}: items must be a list of item ids (letters, digits, _ or -, at most #{ID_MAX} characters)")
          next
        end
        if items.size > 1
          issues << warn_("#{at}: #{items.size} items; one relic per interest is enough (the deal orders interests so that no two people want the same relic)")
        end
        items.uniq.each do |id|
          issues << err("#{at}: item '#{id}' is listed twice") if items.count(id) > 1
          issues << err("#{at}: item '#{id}' is also the relic of '#{seen[id]}'; relic ids must be unique") if seen.key?(id)
          seen[id] ||= clue
        end
      end
      issues
    end

    def self.rq1_index(d)
      return [] unless tc(d).key?('relicIndex')

      i = tc(d)['relicIndex']
      tiles = tc(d)['tiles'].is_a?(Hash) ? tc(d)['tiles']['interests'] : nil
      return [err('RQ1: topicClues.relicIndex must be a whole number 0 or more')] unless i.is_a?(Integer) && i >= 0
      return [err("RQ1: topicClues.relicIndex #{i} is past the last interests cell (tiles.interests is #{tiles})")] if tiles.is_a?(Integer) && i >= tiles
      return [warn_('RQ1: topicClues.relicIndex 0 is the case-pack (OSINT) cell; a hand-in there adds nothing OSINT does not')] if i.zero?

      []
    end

    # A hidden clue never sits in a reader's cell. When the relic cell is the only interests cell no reader lists, a
    # hidden interests clue with two or more copies must sit there for two people, who would want the same relic: no
    # interest order can exist and every deal fails.
    def self.rq1_hidden(d)
      tiles = tc(d)['tiles'].is_a?(Hash) ? tc(d)['tiles']['interests'] : nil
      return [] unless tiles.is_a?(Integer) && relic_quests(d).any?

      read = (tc(d)['readers'].is_a?(Hash) ? tc(d)['readers'].values : []).grep(Hash)
                                                                     .select { |r| r['topic'] == 'interests' }.map { |r| r['index'] }
      return [] unless (0...tiles).to_a - read == [relic_index(d)]

      clues = tc(d)['clues'].is_a?(Hash) ? tc(d)['clues'] : {}
      interests_clues(d).filter_map do |c|
        next unless clues[c].is_a?(Hash) && clues[c]['hidden'] == true && d.clues[c]['count'].is_a?(Integer) && d.clues[c]['count'] >= 2

        err("RQ1: the hidden interests clue '#{c}' has #{d.clues[c]['count']} copies, but the relic cell (index #{relic_index(d)}) is the only interests cell no reader lists, so two people would want the same relic and every deal fails; give it one copy or free another interests cell")
      end
    end

    # ---- RQ2: placement ---------------------------------------------------------------------------------------------

    # id => [{room:, parents: [container hashes, outermost first], obj:}] over every room's object tree
    def self.placements(d)
      d.memo[:relic_places] ||= begin
        out = Hash.new { |h, k| h[k] = [] }
        ValidateSocial.rooms(d.json).each do |rid, room|
          walk = lambda do |o, parents|
            return unless o.is_a?(Hash)

            out[o['id']] << { room: rid, parents: parents, obj: o } if o['id'].is_a?(String)
            Array(o['contents']).each { |c| walk.call(c, parents + [o]) }
          end
          Array(room['objects']).each { |o| walk.call(o, []) }
        end
        out
      end
    end

    def self.ids_in(node)
      out = []
      D.each_hash(node) { |h| out << h['id'] if h['id'].is_a?(String) }
      out
    end

    def self.rq2(d)
      ids = relic_ids(d)
      return [] if ids.empty?

      issues = []
      held = d.npcs.flat_map { |n| ids_in(n['itemsHeld']).map { |i| [i, n['id']] } }
      start = ids_in(d.json['startItemsInInventory'])
      given = []
      removed = []
      lock_keys = []
      D.each_hash(d.json) do |h|
        given << h['item']['id'] if h['type'] == 'give_item' && h['item'].is_a?(Hash)
        removed.concat(D.strings(h['item'])) if %w[remove_item remove_world_item].include?(h['type'])
        lock_keys.concat(D.strings(h['requires'])) if h['locked'] == true
      end
      ink_given = d.npcs.flat_map { |n| ink_of(d, n['id']).flat_map { |t| t.scan(ROUTES::GIVE_ITEM_RE).flatten.compact.map(&:strip) } }
      steps = quests(d).flat_map do |_, q|
        Array(q['steps']).grep(Hash).flat_map { |st| [st['id'], st['or'].is_a?(Hash) ? st['or']['id'] : nil] }.compact
      end
      items = quests(d).filter_map { |_, q| q['item'] }
      break_ins = (tc(d)['breakIns'].is_a?(Hash) ? tc(d)['breakIns'] : {}).values.grep(Hash).map { |b| b['object'] }.compact
      laptop = 0

      ids.each_key do |id|
        at = "RQ2: relic '#{id}'"
        places = placements(d)[id]
        if places.empty?
          issues << err("#{at} is not placed in any room; put it inside a container or on a display (every relic is placed every game)")
        elsif places.size > 1
          issues << err("#{at} is placed #{places.size} times; place it once")
        end
        place = places.first
        if place
          obj = place[:obj]
          issues << warn_("#{at} sits loose in room '#{place[:room]}'; put it inside a container or on a display so the room stays tidy") if place[:parents].empty?
          inside = place[:parents].map { |p| p['id'] } & break_ins
          issues << err("#{at} sits inside the break-in object '#{inside.first}'; a break-in is for a topic pick, never a relic") unless inside.empty?
          issues << warn_("#{at} is filed away or used up once picked up; give it a type that stays in the bag (not notes, not a consumable)") if filed_or_used?(obj)
          issues << err("#{at} carries key_id or card_id; a relic is never a key") if obj['key_id'] || obj['card_id']
          laptop += 1 if laptop_route?(d, place)
        end
        held.select { |i, _| i == id }.each { |_, n| issues << err("#{at} is in NPC '#{n}' itemsHeld; relics sit only in rooms") }
        issues << err("#{at} is a start item; relics sit only in rooms") if start.include?(id)
        issues << err("#{at} is handed out by a give_item action; nothing but the room may hold it") if given.include?(id)
        issues << err("#{at} is handed out by an ink #give_item tag; nothing but the room may hold it") if ink_given.include?(id)
        issues << err("#{at} opens a lock; a relic is never a key") if lock_keys.include?(id)
        issues << err("#{at} is a quest step's evidence; a relic is never a quest step") if steps.include?(id)
        issues << err("#{at} is a quest's `item`; relics are only for relic quests") if items.include?(id)
        issues << err("#{at} is removed by a remove_item action; only the hand-in removes a relic") if removed.include?(id)
      end
      if laptop < 2
        issues << warn_("RQ2: #{laptop} relic#{laptop == 1 ? '' : 's'} sit#{laptop == 1 ? 's' : ''} behind a PIN or password lock; put at least two where a laptop route (a code on a hacked PC, a combination in a cracked mail) opens them")
      end
      issues
    end

    def self.filed_or_used?(obj)
      return true if obj['type'].to_s.match?(/\Anotes\d*\z/) || obj['consumable'] == true || obj['healAmount'].to_i.positive?

      obj['consumable'] != false && obj['type'].to_s.match?(NOTE_OR_FOOD)
    end

    # Whether a code lock (PIN or password) sits between the player and the relic: on a container around it or its room
    def self.laptop_route?(d, place)
      locks = place[:parents].map { |p| D.lock_of(p) }
      locks << D.lock_of(ValidateSocial.rooms(d.json)[place[:room]] || {})
      locks.compact.any? { |l| CODE_LOCKS.include?(l[0]) }
    end

    # ---- RQ3: the giver's ink and the favour cell ------------------------------------------------------------------

    def self.rq3(d)
      issues = []
      clues = interests_clues(d)
      idx = relic_index(d)
      relic_quests(d).each_key do |q|
        s = owner(q)
        favour = favour?(q)
        tag = favour ? 'favour_ask' : 'quest_ask'
        wants = favour ? "fav_#{s}_wants" : "pq_#{s}_wants"
        at = "RQ3: relic quest '#{q}'"
        n = npc(d, s)
        if n.nil?
          issues << err("#{at}: no NPC has the id '#{s}', so nobody can ask for the relic")
        else
          texts = ink_of(d, s)
          if texts.empty?
            issues << err("#{at}: NPC '#{s}' has no ink story the validator can read (storyPath)")
          else
            ink = texts.join("\n")
            issues << err("#{at}: the ink has no ##{tag} tag; the request is made by ##{tag} (or ##{tag}:#{s})") unless ink.match?(/#\s*#{tag}(?![\w-])(?:\s*:\s*#{Regexp.escape(s)}\b|(?!\s*:))/)
            issues << err("#{at}: the ink does not declare VAR #{wants} = \"\" (the server sets it to the wanted clue id)") unless ink.match?(/^\s*VAR\s+#{Regexp.escape(wants)}\s*=/)
            clues.each do |c|
              next if ink.match?(/(?<![\w-])#{Regexp.escape(c)}(?![\w-])/)

              issues << warn_("#{at}: the ink has no branch naming '#{c}'; a deal can make #{s} want it, and the request would have no spoken line")
            end
          end
        end
        next if favour # a favour confirms no clue, so its keepsake needs no route

        cell = "tc_#{s}_interests_#{idx}"
        routes = Array((d.cells[cell] || {})['routes']).grep(Hash)
        unless routes.any? { |r| r['via'] == 'favour' && r['id'] == s }
          issues << err("#{at}: the cell '#{cell}' needs the route {\"via\": \"favour\", \"id\": \"#{s}\"}: the hand-in earns that cell")
        end
      end
      issues
    end

    # ---- the reach walk (RQ4, RQ5) ----------------------------------------------------------------------------------

    def self.tool_like?(key)
      key.to_s.match?(/\Apq_\w+_tool\z/)
    end

    # Every quest's gifts, the things only its hand-in brings: its reward's and its onReveal's give_item, set_global
    # true, unlock_object and unlock_door (a cultist hand-in runs onReveal), a giver's itemsHeld entry the ink hands over
    # whose giveRequires names pq_<q>_handed or a reward global, and an ink #unlock_door inside a {pq_<q>_handed: ...}
    # block. What the giver hands over freely on first meeting is not a gift: see met_unlocks and held_back.
    def self.gifts(d)
      d.memo[:relic_gifts] ||= quests(d).to_h do |q, def_|
        list = []
        %w[reward onReveal].each do |key|
          Array(def_[key]).grep(Hash).each do |a|
            case a['type']
            when 'give_item'
              item = a['item'].is_a?(Hash) ? a['item'] : {}
              list << Gift.new(q, :item, item, "#{key} give_item '#{item['id'] || item['type']}'")
            when 'set_global'
              list << Gift.new(q, :global, a['key'], "#{key} set_global '#{a['key']}'") if a['value'] == true && a['key'].is_a?(String)
            when 'unlock_object'
              list << Gift.new(q, :unlock, a['objectId'].to_s, "#{key} unlock_object '#{a['objectId']}'")
            when 'unlock_door'
              room = a['room_id'] || a['roomId']
              list << Gift.new(q, :unlock, room.to_s, "#{key} unlock_door '#{room}'")
            end
          end
        end
        n = npc(d, owner(q))
        texts = ink_of(d, owner(q))
        if n && texts.any?
          Array(n['itemsHeld']).grep(Hash).each do |item|
            next unless gated_on_hand_in?(def_, q, item) && ROUTES.hands_over?(n, item, story_texts: ->(_) { texts })

            list << Gift.new(q, :item, item, "ink #give_item '#{item['id'] || item['type']}' in #{owner(q)}'s story")
          end
          ink_unlocks(texts, q).select(&:last).map(&:first).uniq.each do |room|
            list << Gift.new(q, :unlock, room, "ink #unlock_door:#{room} in #{owner(q)}'s story")
          end
        end
        [q, list]
      end
    end

    # The globals a quest's hand-in sets: pq_<q>_handed (every hand-in, both roles) and its reward/onReveal set_global keys
    def self.hand_in_globals(def_, q)
      keys = %w[reward onReveal].flat_map { |k| Array(def_[k]).grep(Hash) }
                                .select { |a| a['type'] == 'set_global' && a['value'] == true }.map { |a| a['key'].to_s }
      [handed_global(q), *keys]
    end

    # An itemsHeld entry the server gives only after the hand-in: its giveRequires names one of the hand-in's globals
    def self.gated_on_hand_in?(def_, q, item)
      req = item['giveRequires']
      req.is_a?(Hash) && (server_global_names(req['serverGlobal']) & hand_in_globals(def_, q)).any?
    end

    # The names a serverGlobal spec waits on being set (server_evidence.rb): a name, {name, equals}, or a list of those
    def self.server_global_names(value)
      (value.is_a?(Array) ? value : [value]).filter_map do |g|
        next g if g.is_a?(String)

        g['name'] if g.is_a?(Hash) && g.fetch('equals', true) == true
      end
    end

    # [room, gated] for each #unlock_door in the giver's ink; gated when a block still open at the tag is
    # {pq_<q>_handed: ...} and the tag is not in that block's else branch
    def self.ink_unlocks(texts, q)
      handed = /\A\{\s*#{Regexp.escape(handed_global(q))}(\s*==\s*true)?\s*:/
      texts.flat_map do |t|
        t.to_enum(:scan, UNLOCK_DOOR_TAG).map do
          m = Regexp.last_match
          [m[1], open_blocks(t[0...m.begin(0)]).any? { |block| block.match?(handed) && !block.match?(/^\s*-\s*else\s*:/) }]
        end
      end
    end

    # The text from each brace still open at the end of `before`, outermost first
    def self.open_blocks(before)
      stack = []
      before.each_char.with_index do |c, i|
        if c == '{' then stack << i
        elsif c == '}' then stack.pop
        end
      end
      stack.map { |i| before[i..] }
    end

    # Rooms each giver's ink opens freely (an ungated #unlock_door): open once the giver is reached
    def self.met_unlocks(d)
      d.memo[:relic_met_unlocks] ||= quests(d).keys.to_h { |q| [q, ink_unlocks(ink_of(d, owner(q)), q).reject(&:last).map(&:first)] }
    end

    # object_ids of givers' itemsHeld entries that only the hand-in brings: gated on it, or the same tool as a reward or
    # onReveal give_item (the server lets that give through the giver's itemsHeld)
    def self.held_back(d)
      d.memo[:relic_held_back] ||= quests(d).each_with_object(Set.new) do |(q, def_), out|
        n = npc(d, owner(q))
        next unless n

        given = %w[reward onReveal].flat_map { |k| Array(def_[k]).grep(Hash) }
                                   .select { |a| a['type'] == 'give_item' && a['item'].is_a?(Hash) }.map { |a| a['item']['id'] }.compact
        Array(n['itemsHeld']).grep(Hash).each do |item|
          out << item.object_id if gated_on_hand_in?(def_, q, item) || given.include?(item['id'])
        end
      end
    end

    def self.all_gift_globals(d)
      d.memo[:relic_gift_globals] ||= gifts(d).values.flatten.select { |g| g.kind == :global }.map(&:ref).to_set
    end

    def self.match?(have, name)
      have.any? { |i| i['id'] == name || i['type'] == name }
    end

    def self.lockpick?(have)
      have.any? { |i| i['type'] == 'lockpick' || (i['scenarioData'].is_a?(Hash) && i['scenarioData']['type'] == 'lockpick') }
    end

    # The fixed point from the start room. off: quest ids that never finish (their gifts never come); extra: gifts
    # given anyway. Returns { rooms:, open:, have: (item hashes), done: (quest ids) }.
    def self.walk(d, off: [], extra: [])
      rooms = ValidateSocial.rooms(d.json)
      st = { rooms: Set[d.json['startRoom'].to_s], open: Set.new, done: Set.new, have: [] }
      gifted = held_back(d)
      phone = d.npcs.reject { |n| d.room_npc_ids.include?(n['id']) }
      loop do
        before = [st[:rooms].size, st[:open].size, st[:done].size, st[:have].size]
        given = st[:done].flat_map { |q| gifts(d)[q] || [] } + extra
        globals = given.select { |g| g.kind == :global }.map(&:ref).to_set
        npcs = st[:rooms].flat_map { |r| D.room_npc_list(rooms[r] || {}) } + phone
        unlocks = given.select { |g| g.kind == :unlock }.map(&:ref).to_set
        npcs.each { |n| unlocks.merge(met_unlocks(d)[n['id']] || []) }
        have = Array(d.json['startItemsInInventory']).grep(Hash) + given.select { |g| g.kind == :item }.map(&:ref)
        npcs.each do |n|
          Array(n['itemsHeld']).grep(Hash).each { |i| have << i unless gifted.include?(i.object_id) }
        end
        st[:rooms].each do |rid|
          Array((rooms[rid] || {})['objects']).each { |o| collect(o, st[:open], have) }
        end
        ctx = { have: have, globals: globals, unlocks: unlocks, npcs: npcs }
        st[:rooms].to_a.each do |rid|
          D.each_container(rooms[rid] || {}, st[:open]) do |c|
            st[:open] << c['id'] if c['id'] && lock_open?(d, c, c['id'], ctx)
          end
          conns = (rooms[rid] || {})['connections']
          (conns.is_a?(Hash) ? conns.values.flatten : []).map(&:to_s).each do |dest|
            next if st[:rooms].include?(dest) || !rooms.key?(dest)

            st[:rooms] << dest if lock_open?(d, rooms[dest], dest, ctx)
          end
        end
        st[:have] = have
        quests(d).each do |q, def_|
          st[:done] << q if !off.include?(q) && !st[:done].include?(q) && quest_ready?(d, def_, st)
        end
        break if before == [st[:rooms].size, st[:open].size, st[:done].size, st[:have].size]
      end
      st
    end

    # Room objects the player can take or touch: the object, and the contents of open containers
    def self.collect(obj, open, have)
      return unless obj.is_a?(Hash)

      have << obj
      return if D.lock_of(obj) && !open.include?(obj['id'])

      Array(obj['contents']).each { |c| collect(c, open, have) }
    end

    # A lock opens by: a gift's unlock, a reached NPC whose unlockable lists it, a held gift global it names, a code
    # (PIN or password with a code, as lock_opened_by_item?), a held key or card, a held lockpick on a pickable key
    # lock. requiresGlobal is an AND gate on a quest's global. Lock types the walk does not model open, unless a quest
    # global is their only named way in.
    def self.lock_open?(d, owner, id, ctx)
      return true unless owner.is_a?(Hash) && owner['locked'] == true
      return true if ctx[:unlocks].include?(id)
      return true if ctx[:npcs].any? { |n| D.strings(n['unlockable']).include?(id) }

      gate = D.strings(owner['requiresGlobal']) + D.strings(owner.dig('minigameData', 'requiresGlobal'))
      return false if gate.any? { |g| all_gift_globals(d).include?(g) && !ctx[:globals].include?(g) }

      req = D.strings(owner['requires'])
      named = req + D.strings(owner['requireGlobal']) + D.strings(owner['targetFlags'])
      return true if named.any? { |k| ctx[:globals].include?(k) }

      type = owner['lockType'].to_s
      quest_only = named.any? && named.all? { |k| all_gift_globals(d).include?(k) || tool_like?(k) }
      return false if quest_only

      if CODE_LOCKS.include?(type) then !req.empty?
      elsif D.key_lock?(type) || type == 'rfid'
        ctx[:have].any? { |i| (%w[id key_id card_id].map { |k| i[k]&.to_s } & req).any? } ||
          (D.key_lock?(type) && owner['pickable'] != false && lockpick?(ctx[:have]))
      else true
      end
    end

    # A step's evidence: held (an item id or type held) and unlocked (an object open or a room reached); other kinds
    # (signed_in, capture, talked...) are taken as reachable. `or` ticks the step too.
    def self.step_reached?(step, st)
      [step, step['or']].grep(Hash).any? do |s|
        case s['kind']
        when 'held' then match?(st[:have], s['id'])
        when 'unlocked' then st[:open].include?(s['id']) || st[:rooms].include?(s['id'])
        else true
        end
      end
    end

    def self.quest_ready?(d, def_, st)
      # a relic quest can finish in some deal once any relic is reached: its gifts then count for the other quests
      return false if def_['relic'] == true && relic_ids(d).keys.none? { |id| match?(st[:have], id) }
      return false if def_['item'].is_a?(String) && !match?(st[:have], def_['item'])

      Array(def_['steps']).grep(Hash).all? { |s| step_reached?(s, st) }
    end

    # What quest q must reach to finish: [label, test] pairs. Every relic for a relic quest (a deal can make it want any),
    # q's item, q's steps and the room the giver stands in (a phone giver has none). Another quest's gift opening a relic is a chain, not a quest needing its own gift.
    def self.needs(d, q, def_)
      list = def_['relic'] == true ? relic_ids(d).keys.map { |id| ["the relic '#{id}'", ->(st) { match?(st[:have], id) }] } : []
      list << ["its item '#{def_['item']}'", ->(st) { match?(st[:have], def_['item']) }] if def_['item'].is_a?(String) && def_['relic'] != true
      Array(def_['steps']).grep(Hash).each_with_index do |s, i|
        list << ["step #{i + 1} (#{s['kind']} '#{s['id']}')", ->(st) { step_reached?(s, st) }]
      end
      home = ValidateSocial.rooms(d.json).find { |_, r| D.room_npc_list(r).any? { |n| n['id'] == owner(q) } }&.first
      list << ["the giver's room '#{home}'", ->(st) { st[:rooms].include?(home) }] if home
      list
    end

    # ---- RQ4: no quest needs what it gives --------------------------------------------------------------------------

    def self.rq4(d)
      return [] if relic_quests(d).empty?

      issues = []
      full = walk(d)
      relic_ids(d).each_key do |id|
        next if match?(full[:have], id)

        issues << err("RQ4: the relic '#{id}' is never reached, even with every quest done; check the locks between it and the start room")
      end
      quests(d).each do |q, def_|
        without = walk(d, off: [q])
        mine = gifts(d)[q] || []
        needs(d, q, def_).each do |label, test|
          next unless test.call(full) && !test.call(without)

          fixes = mine.select { |g| test.call(walk(d, off: [q], extra: [g])) }.map(&:label)
          via = fixes.empty? ? "its gifts together (#{mine.map(&:label).join(', ')})" : fixes.join(' or ')
          issues << err("RQ4: quest '#{q}' needs what it gives: #{label} is reached only through #{via}; put another way in (a key found elsewhere, a code, an open container)")
        end
        issues.concat(rq4_codes(d, q))
        issues.concat(rq4_gives(d, q, def_))
      end
      issues
    end

    # The browser runs a reward or onReveal give_item with no giver attached, and the server takes such an add only for a
    # start item or an entry in a met NPC's itemsHeld. So the tool goes in the giver's itemsHeld behind
    # giveRequires pq_<q>_handed and the ink gives it after #quest. Ungated there, it can be taken before the hand-in.
    # An influence favour ("kind": "favour") needs no itemsHeld entry: the server takes its reward's give_item.
    def self.rq4_gives(d, q, def_)
      giver = owner(q)
      n = npc(d, giver)
      held = n ? Array(n['itemsHeld']).grep(Hash) : []
      start = Array(d.json['startItemsInInventory']).grep(Hash)
      fix = "put it in #{giver}'s itemsHeld with \"giveRequires\": { \"serverGlobal\": \"#{handed_global(q)}\" } and give it in the ink after ##{favour?(q) ? 'favour' : 'quest'}"
      %w[reward onReveal].flat_map do |key|
        Array(def_[key]).grep(Hash).select { |a| a['type'] == 'give_item' && a['item'].is_a?(Hash) }.filter_map do |a|
          id = a['item']['id']
          next if id && start.any? { |i| i['id'] == id }

          entry = id && held.find { |i| i['id'] == id }
          next if entry.nil? && favour?(q)

          if entry.nil?
            err("RQ4: quest '#{q}': #{key} give_item '#{id || a['item']['type']}' is in no itemsHeld of #{giver}, so the server refuses it; #{fix}")
          elsif !gated_on_hand_in?(def_, q, entry)
            err("RQ4: quest '#{q}': '#{id}' can be taken before the hand-in (#{giver}'s itemsHeld has no giveRequires on #{handed_global(q)}); #{fix}")
          end
        end
      end
    end

    # BE0: warn when the only source of a PIN or password guarding a relic is that quest's own gift
    def self.rq4_codes(d, q)
      giver_ink = ink_of(d, owner(q)).join("\n")
      reward = JSON.generate(quests(d)[q]['reward'] || [])
      other_ink = d.npcs.reject { |n| n['id'] == owner(q) }.flat_map { |n| ink_of(d, n['id']) }.join("\n")
      scenario = JSON.generate(d.json)
      issues = []
      relic_ids(d).each_key do |id|
        place = placements(d)[id].first
        next unless place

        owners = place[:parents] + [ValidateSocial.rooms(d.json)[place[:room]] || {}]
        owners.each do |o|
          lock = D.lock_of(o)
          next unless lock && CODE_LOCKS.include?(lock[0])

          D.strings(lock[1]).each do |code|
            in_gift = D.code_in?(giver_ink, code) || D.code_in?(reward, code)
            next unless in_gift

            elsewhere = count(scenario, code) - count(JSON.generate(o['requires']), code) - count(reward, code)
            next if elsewhere.positive? || D.code_in?(other_ink, code)

            where = o['id'] || place[:room]
            issues << warn_("RQ4: the code for '#{where}' (guarding the relic '#{id}') is written only in quest '#{q}''s gift; that quest could want this relic, so give the code another source")
          end
        end
      end
      issues.uniq
    end

    def self.count(text, code)
      text.to_s.scan(/(?<![[:alnum:]])#{Regexp.escape(code)}(?![[:alnum:]])/).size
    end

    # ---- RQ5: one quest is always doable at once ----------------------------------------------------------------------

    # With N relics and P relic quests each wanting a different one, at least N - P + 1 relics must be reached with no
    # quest's gift: then whatever the deal, someone wants a relic the player can fetch at once (pigeonhole).
    def self.rq5(d)
      people = relic_quests(d).size
      total = relic_ids(d).size
      return [] if people.zero? || total.zero?

      bare = walk(d, off: quests(d).keys)
      open = relic_ids(d).keys.count { |id| match?(bare[:have], id) }
      need = [total - people + 1, 1].max
      return [] if open >= need

      [err("RQ5: #{open} of #{total} relics are reached with no quest's gift; with #{people} relic quests at least #{need} " \
           '(relics - quests + 1) must be, so one quest is doable at once whatever the deal')]
    end
  end
end
