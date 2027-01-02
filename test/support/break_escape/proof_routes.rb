# frozen_string_literal: true

require 'set'

module BreakEscape
  # Proof routes for a topic-clue mission (AX1): can every cultist in every deal be proved from clues the player
  # FINDS, with any one way in shut? Mission-independent: everything is read from the rendered scenario.
  #
  # Found sources: the opening cell, the case-pack posts, the readers (a log viewer object names the reader's log
  # source; the location reader is one pick a game), the objectTexts objects, and each suspect's one break-in (on one
  # topic, giving the lowest cell of it not held). Hearsay, favours and errands are not sources.
  #
  # Gates: rooms from the start room through connections; a room or object lock opens with a key item that names it
  # (opens_lock, key_id or id), a pick for a pickable key lock, a code lock with a reachable codeFoundIn note, a login
  # lock either at its keyboard (its codeFoundIn note seen) or from the player's laptop (a reachable Wi-Fi box on its
  # network, or a found drop box and a wall port there that takes it, and a weakness on the machine). A login with neither never opens. Keys and tools
  # come from rooms, open containers and the itemsHeld of NPCs who are not suspects (an NPC's help). Player kits are
  # not counted: every role must manage.
  #
  # Closures, one at a time: each locked door, each key item, each object lock, each machine's weakness
  # used up (two wrong techniques shut it, the keyboard still works), each NPC's help, each suspect's
  # break-in spent on the wrong topic, each reader. Every closure also runs with the location pick spent elsewhere.
  #
  # The model plays as a careful, unlucky player (AX6, STRICT): a suspect's itemsHeld come only through their errand,
  # which may mean handing a relic to a cultist, so they never count (:suspect_gifts); print powder never opens a code lock by itself, since a guess can lock it out
  # (:no_dust); innocents are checked under every closure, not only with nothing shut (:innocents_all). Pass a smaller
  # set to measure one alone. STRICTER adds :breakin_spent (every closure also runs with the break-ins spent early for
  # no gain), so it means two losses at once: a break-in spent early AND something else shut. eh02 is NOT held to it.
  # A guest's belongings 1 has two routes, their own-space object and their break-in, so a shut door plus a wasted
  # break-in leaves none (AX6: 227 of 240 deals fail for the guilty and 240 of 240 for the innocents; reported, not in
  # the suite). A break-in spent early with nothing else shut is covered by the suite: it is one of the closures.
  #
  # Opt-in for a mission with card doors and capture devices (SHIP); STRICT alone behaves as if neither existed.
  # :cards opens an rfid lock with a required card: a found keycard (takeable, not a suspect's), or the card a
  # non-suspect NPC in a reached room carries, once a found cloner is held (a DESFire copy only opens a lock that
  # accepts a UID). Closures: each keycard ('key card'); a carried card is shut with its owner's 'help'. Access-list
  # readers without a required card are not modelled.
  # :keyloggers opens a password-locked object when a found keylogger is held (not a player kit, not a suspect's
  # gift), an object in that computer's room that asks for it (requiresItem) has been seen, and an object in that room
  # gives a note holding the password. Closure 'keylogger used up'. It does not model when the machine's owner is
  # free to sign in, so it assumes the player can always catch one sign-in.
  #
  # For the ship and R'lyeh: suspect ids must equal the suspects' NPC ids (a suspect's itemsHeld are found by NPC id).
  #
  # Failure lines name a seed, a closure number and kind, a suspect slot and a route count: never a name, clue, role,
  # code or cultist count.
  module ProofRoutes
    Closure = Struct.new(:kind, :id) do
      def label(index)
        "closure #{index} (#{kind})"
      end
    end
    NONE = Closure.new('none', nil)
    PICK_TOOLS = %w[lockpick].freeze
    DUST_TOOLS = %w[fingerprint_kit].freeze
    STRICT = %i[suspect_gifts no_dust innocents_all].freeze
    STRICTER = (STRICT + %i[breakin_spent]).freeze
    SHIP = (STRICT + %i[cards keyloggers]).freeze

    module_function

    def render(mission_id)
      path = File.expand_path("../../../scenarios/#{mission_id}/scenario.json.erb", __dir__)
      JSON.parse(ScenarioBinding.render(File.read(path)))
    end

    # ---------------------------------------------------------------- the world

    # [{ 'obj', 'room', 'parent' (object id or nil), 'npc' (holder id or nil) }] for every object, content and held item.
    def things(data)
      out = []
      walk = lambda do |obj, room, parent|
        out << { 'obj' => obj, 'room' => room, 'parent' => parent, 'npc' => nil }
        Array(obj['contents']).each { |c| walk.call(c, room, obj['id']) if c.is_a?(Hash) }
      end
      data['rooms'].each do |rid, room|
        Array(room['objects']).each { |o| walk.call(o, rid, nil) if o.is_a?(Hash) }
        Array(room['npcs']).each do |n|
          Array(n['itemsHeld']).each do |i|
            next unless i.is_a?(Hash)

            out << { 'obj' => i, 'room' => rid, 'parent' => nil, 'npc' => n['id'] }
            Array(i['contents']).each { |c| walk.call(c, rid, i['id']) if c.is_a?(Hash) }
          end
        end
      end
      out
    end

    def key_names(item)
      return [] unless item['type'] == 'key'

      [item['opens_lock'], item['key_id'], item['id']].grep(String).uniq
    end

    # The card an NPC carries, as the engine reads it (creds.card, else rfidCard); nil without a card_id.
    def npc_card(npc)
      card = npc.dig('creds', 'card') || npc['rfidCard']
      card if card.is_a?(Hash) && card['card_id']
    end

    # Password-locked objects whose room has a capture lead: { id => [requiresItem values of the objects asking] }.
    def capture_leads(all)
      all.filter_map do |t|
        o = t['obj']
        next unless o['lockType'] == 'password' && o['locked'] == true && o['id'] && !o['requires'].to_s.empty?

        here = all.select { |x| x['room'] == t['room'] && !x['npc'] }
        next unless here.any? { |x| gives_password?(x['obj'], o['requires'].to_s) }

        asking = here.select { |x| x['obj']['requiresItem'] }
        [o['id'], asking] unless asking.empty?
      end.to_h
    end

    # Whether an object's own actions (not its contents) give an item holding the password.
    def gives_password?(node, password)
      case node
      when Hash
        return true if node['type'] == 'give_item' && text_holds?(node['item'], password)

        node.any? { |k, v| k != 'contents' && gives_password?(v, password) }
      when Array then node.any? { |v| gives_password?(v, password) }
      else false
      end
    end

    def text_holds?(item, password)
      return false unless item.is_a?(Hash)

      item['text'].to_s.include?(password) || Array(item['contents']).any? { |c| text_holds?(c, password) }
    end

    def closures(data, strict = STRICT)
      tc = TopicClues.config(data)
      list = []
      data['rooms'].each do |rid, room|
        list << Closure.new('locked door', rid) if room['locked'] == true && room['lockType'] != 'story'
      end
      things(data).each do |t|
        o = t['obj']
        list << Closure.new('key', o['id']) if o['type'] == 'key' && o['id']
        list << Closure.new('box or device lock', o['id']) if o['locked'] == true || o['lockType'] == 'login'
        list << Closure.new('laptop trick used up', o['id']) if o['lockType'] == 'login' && weakness?(o)
      end
      data['rooms'].each_value do |room|
        Array(room['npcs']).each do |n|
          helps = Array(n['itemsHeld']).any? || (strict.include?(:cards) && npc_card(n))
          list << Closure.new('help', n['id']) if helps
        end
      end
      if strict.include?(:cards)
        things(data).each do |t|
          list << Closure.new('key card', t['obj']['id']) if t['obj']['type'] == 'keycard' && t['obj']['id']
        end
      end
      if strict.include?(:keyloggers)
        capture_leads(things(data)).each_key { |id| list << Closure.new('keylogger used up', id) }
      end
      (tc['breakIns'] || {}).each_key { |s| list << Closure.new('break-in on the wrong topic', s) }
      (tc['readers'] || {}).each_key { |r| list << Closure.new('reader', r) }
      list.uniq
    end

    # { rooms: Set, seen: Set of object ids that can be looked at, open: Set of object ids that open }
    def reach(data, closure, strict = STRICT)
      all = things(data)
      by_id = all.group_by { |t| t['obj']['id'] }
      suspects = strict.include?(:suspect_gifts) ? Array(data.dig('social', 'deduction', 'suspects')) : []
      leads = strict.include?(:keyloggers) ? capture_leads(all) : {}
      rooms = Set[data['startRoom']]
      seen = Set.new
      open = Set.new
      loop do
        before = [rooms.size, seen.size, open.size]
        held = all.select do |t|
          seen.include?(t['obj']['id']) && t['obj']['takeable'] != false && !closed_item?(t, closure) &&
            !suspects.include?(t['npc'])
        end
        keys = Set.new(held.flat_map { |t| key_names(t['obj']) })
        types = Set.new(held.map { |t| t['obj']['type'] })
        ctx = { keys: keys, pick: PICK_TOOLS.any? { |x| types.include?(x) },
                dust: !strict.include?(:no_dust) && DUST_TOOLS.any? { |x| types.include?(x) },
                shut_trick: (closure.id if closure.kind == 'laptop trick used up'),
                seen: seen, aps: all.select { |t| seen.include?(t['obj']['id']) && t['obj']['wifiAp'] == true }
                                    .map { |t| t['obj']['network'] } }
        ctx[:aps] += plugged_networks(all, seen) if types.include?('drop_box')
        ctx.merge!(cards_held(data, held, rooms, suspects, closure)) if strict.include?(:cards)
        ctx[:logged] = logged(leads, held, rooms, seen, by_id, closure)
        data['rooms'].each do |rid, room|
          next unless rooms.include?(rid)

          Array(room['connections']&.values).flatten.grep(String).each do |to|
            next if rooms.include?(to) || !data['rooms'][to]
            next if closure.kind == 'locked door' && closure.id == to

            rooms << to if lock_opens?(data['rooms'][to], ctx)
          end
        end
        all.each do |t|
          id = t['obj']['id']
          next unless rooms.include?(t['room'])
          next if t['parent'] && !open.include?(t['parent'])
          next if t['npc'] && closure.kind == 'help' && closure.id == t['npc']
          # A suspect's own held thing is never looked at or opened either (a note, reader or clue they hold).
          next if suspects.include?(t['npc'])

          seen << id
          next if closure.kind == 'box or device lock' && closure.id == id

          open << id if lock_opens?(t['obj'], ctx)
        end
        break if [rooms.size, seen.size, open.size] == before
      end
      { rooms: rooms, seen: seen, open: open, by_id: by_id }
    end

    # Networks a found drop box joins: those behind a wall port in a reached room that takes an unknown device.
    def plugged_networks(all, seen)
      all.map { |t| t['obj'] }
         .select { |o| o['networkJack'] == true && o['portSecurity'] != true && seen.include?(o['id']) }
         .filter_map { |o| o['network'] }
    end

    # { cards: ids that open a lock asking for them, uid_cards: DESFire copies, UID only }
    def cards_held(data, held, rooms, suspects, closure)
      cards = Set.new(held.filter_map { |t| t['obj']['card_id'] if t['obj']['type'] == 'keycard' })
      uid_cards = Set.new
      if held.any? { |t| t['obj']['type'] == 'rfid_cloner' }
        data['rooms'].each do |rid, room|
          next unless rooms.include?(rid)

          Array(room['npcs']).each do |n|
            next if suspects.include?(n['id']) || (closure.kind == 'help' && closure.id == n['id'])

            card = npc_card(n)
            (card['rfid_protocol'] == 'MIFARE_DESFire' ? uid_cards : cards) << card['card_id'] if card
          end
        end
      end
      { cards: cards, uid_cards: uid_cards }
    end

    # Ids of the computers whose password can be caught with what is held and seen.
    def logged(leads, held, rooms, seen, by_id, closure)
      names = held.map { |t| t['obj'] }.select { |o| o['type'] == 'keylogger' }
                  .flat_map { |o| o.values_at('type', 'id', 'name') }.compact
      ids = leads.filter_map do |id, asking|
        next if closure.kind == 'keylogger used up' && closure.id == id
        next unless by_id[id].any? { |t| rooms.include?(t['room']) }

        id if asking.any? { |a| seen.include?(a['obj']['id']) && !(Array(a['obj']['requiresItem']) & names).empty? }
      end
      Set.new(ids)
    end

    def closed_item?(thing, closure)
      (['key', 'key card'].include?(closure.kind) && closure.id == thing['obj']['id']) ||
        (closure.kind == 'help' && closure.id == thing['npc'])
    end

    def lock_opens?(h, ctx)
      type = h['lockType']
      return true unless h['locked'] == true || type == 'login'

      case type || 'key'
      when 'key' then ctx[:keys].include?(h['requires']) || (h['pickable'] != false && ctx[:pick])
      when 'pin', 'password'
        Array(h['codeFoundIn']).any? { |n| ctx[:seen].include?(n) } || (h['dustable'] == true && ctx[:dust]) ||
          (type == 'password' && ctx[:logged].include?(h['id']))
      when 'rfid' then card_opens?(h, ctx)
      when 'login'
        Array(h['codeFoundIn']).any? { |n| ctx[:seen].include?(n) } ||
          (ctx[:aps].include?(h['network']) && weakness?(h) && ctx[:shut_trick] != h['id'])
      else false
      end
    end

    def card_opens?(h, ctx)
      wanted = Array(h['requires'])
      wanted.any? { |id| ctx[:cards]&.include?(id) || (h['acceptsUIDOnly'] == true && ctx[:uid_cards]&.include?(id)) }
    end

    # Whether a machine has any weakness a laptop technique can use, wherever its services list it.
    def weakness?(node)
      case node
      when Hash then Array(node['weaknesses']).any? || node.any? { |k, v| k != 'contents' && weakness?(v) }
      when Array then node.any? { |v| weakness?(v) }
      else false
      end
    end

    # ---------------------------------------------------------------- cells

    # { suspect => [[cell, route label], ...] } found without the break-in, and { suspect => break-in usable? }.
    def found_routes(data, world, closure, pick_spent:, breakin_spent: false)
      tc = TopicClues.config(data)
      suspects = Array(data.dig('social', 'deduction', 'suspects'))
      routes = suspects.to_h { |s| [s, []] }
      add = lambda do |cell, label|
        parsed = TopicObjectTexts.parse_cell(cell)
        routes[parsed[0]] << [cell, label] if parsed && routes.key?(parsed[0])
      end
      add.call(tc.dig('opening', 'cell'), 'opening')
      TopicPostTexts.cells(data).each { |c| add.call(c, 'post') }
      readers = tc['readers'] || {}
      readers.each do |rid, reader|
        next if closure.kind == 'reader' && closure.id == rid
        next unless viewer_open?(world, rid)

        idx = reader['index'].to_i
        suspects.each do |s|
          next if TopicClues.pick_reader?(data, rid) && pick_spent

          add.call(TopicClues.cell_id(s, reader['topic'], idx), "reader #{rid}")
        end
      end
      TopicObjectTexts.entries(data).each do |oid, e|
        add.call(e['cell'], "object #{oid}") if world[:open].include?(oid)
      end
      breakins = suspects.to_h do |s|
        b = tc.dig('breakIns', s, 'object')
        usable = !breakin_spent && b && world[:open].include?(b) &&
                 !(closure.kind == 'break-in on the wrong topic' && closure.id == s)
        [s, usable ? true : false]
      end
      [routes, breakins]
    end

    # A reader is open when a log viewer for its log source can be opened.
    def viewer_open?(world, reader_id)
      world[:by_id].any? do |id, list|
        list.any? { |t| t['obj'].dig('minigameData', 'logSource') == reader_id } && world[:open].include?(id)
      end
    end

    # The cells a reader actually earns in this deal (a "not seen" row earns nothing).
    def earned?(data, deal, cell, label)
      return true unless label.start_with?('reader ')

      rid = label.delete_prefix('reader ')
      reader = TopicClues.config(data).dig('readers', rid)
      return true if TopicClues.pick_reader?(data, rid)

      s, t, i = TopicObjectTexts.parse_cell(cell)
      clue = Array(deal.dig('tiles', s, t))[i]
      clue && reader['words'].is_a?(Hash) && reader['words'][clue].is_a?(String)
    end

    # ---------------------------------------------------------------- proof

    def proved?(data, deal, suspect, cells)
      ded = data['social']['deduction']
      facts = TopicClues.dealt_facts(TopicClues.model(data), deal['tiles'])
      ctx = DeductionEval.build_context(cells.to_a, ded, facts)
      Array(ded['profiles']).any? { |p| DeductionEval.eval_rule(p['rule'], suspect, ctx, counting: false) == 'T' }
    end

    # The cells found without the break-in, and every way the one break-in could add a cell.
    def options(data, deal, suspect, routes, breakin)
      base = Set.new(routes[suspect].select { |c, l| earned?(data, deal, c, l) }.map(&:first))
      picks = [base]
      if breakin
        TopicClues::TOPICS.each do |t|
          cell = TopicClues.tile_for_pick(data, base, suspect, t)
          picks << (base | [cell]) if cell
        end
      end
      picks
    end

    # Failure lines for one deal: cultists that no route proves, under each closure and with the pick on or spent.
    def deal_failures(data, deal, worlds)
      suspects = Array(data.dig('social', 'deduction', 'suspects'))
      out = []
      worlds.each do |(index, closure, pick_spent, breakin_spent), (routes, breakins)|
        deal['guilty'].each do |s|
          next if options(data, deal, s, routes, breakins[s]).any? { |cells| proved?(data, deal, s, cells) }

          out << "seed #{deal['seed']}, #{closure.label(index)}#{world_note(pick_spent, breakin_spent)}: " \
                 "suspect slot #{suspects.index(s)} has #{routes[s].size} routes and no proof"
        end
      end
      out
    end

    def world_note(pick_spent, breakin_spent)
      [(', location pick spent elsewhere' if pick_spent), (', break-ins spent early' if breakin_spent)].join
    end

    # [[index, closure, pick_spent, breakin_spent] => [routes, breakins]] for the closures (NONE first), each with
    # the pick on and spent, and (strict :breakin_spent) with the break-ins free and spent early.
    def worlds(data, strict = STRICT)
      list = [NONE] + closures(data, strict)
      breakin_states = strict.include?(:breakin_spent) ? [false, true] : [false]
      list.each_with_index.flat_map do |c, i|
        world = reach(data, c, strict)
        [false, true].product(breakin_states).map do |spent, early|
          [[i, c, spent, early], found_routes(data, world, c, pick_spent: spent, breakin_spent: early)]
        end
      end.to_h
    end

    # Innocents: every cell a rule tests is found, the break-in covering at most one. Checked with nothing shut and
    # the pick spent elsewhere, or (strict :innocents_all) in every world. Returns failure lines.
    def innocent_failures(data, deal, worlds, strict = STRICT)
      suspects = Array(data.dig('social', 'deduction', 'suspects'))
      checked = strict.include?(:innocents_all) ? worlds : worlds.select { |k, _| k[0].zero? && k[2] && !k[3] }
      tested = tested_topics(data)
      checked.flat_map do |(index, closure, pick_spent, breakin_spent), (routes, breakins)|
        (suspects - deal['guilty']).filter_map do |s|
          want = tested.flat_map do |t|
            Array(deal.dig('tiles', s, t)).each_index.map { |i| TopicClues.cell_id(s, t, i) }
          end
          next if options(data, deal, s, routes, breakins[s]).any? { |cells| (want - cells.to_a).empty? }

          "seed #{deal['seed']}, #{closure.label(index)}#{world_note(pick_spent, breakin_spent)}: innocent " \
            "suspect slot #{suspects.index(s)} cannot reach every tested cell (#{routes[s].size} routes)"
        end
      end
    end

    def tested_topics(data)
      ded = data['social']['deduction']
      clues = ded['clues'] || {}
      named = Array(ded['profiles']).flat_map { |p| rule_clues(p['rule']) }
      named.filter_map { |c| clues.dig(c, 'slot') }.uniq
    end

    def rule_clues(rule)
      case rule
      when Hash then rule.flat_map { |k, v| %w[has].include?(k) ? [v] : rule_clues(v) }
      when Array then rule.flat_map { |r| rule_clues(r) }
      when String then []
      else []
      end
    end

    # objectTexts objects that, found alone, prove a rule needing more than one clue. A one-clue rule (one `has`) is
    # met by its one cell from any source, the break-in too, so it is left out. Returns failure lines.
    def single_object_failures(data, deal)
      ded = data['social']['deduction']
      facts = TopicClues.dealt_facts(TopicClues.model(data), deal['tiles'])
      suspects = Array(ded['suspects'])
      rules = Array(ded['profiles']).map { |p| p['rule'] }.reject { |r| r.is_a?(Hash) && r.keys == ['has'] }
      TopicObjectTexts.entries(data).each_with_index.filter_map do |(_oid, e), n|
        s = TopicObjectTexts.parse_cell(e['cell'])[0]
        ctx = DeductionEval.build_context([e['cell']], ded, facts)
        next unless rules.any? { |r| DeductionEval.eval_rule(r, s, ctx, counting: false) == 'T' }

        "seed #{deal['seed']}: new object #{n} alone proves suspect slot #{suspects.index(s)}"
      end
    end
  end
end
