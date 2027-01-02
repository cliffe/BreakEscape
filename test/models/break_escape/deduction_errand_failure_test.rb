# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # The lodge, over many dealt nights: fail any one errand (with every one-try burn spent as well) and each
  # guest can still be circled or cleared. A guest's clues come from the topic-clue cells; the routes,
  # coats and bag notes, relics and locks are read from the scenario.
  #
  # A failed errand takes away its member: the favour that gives their second interests clue, and anything
  # they hold. Every one-try attempt is spent too (CREDENTIALS closedBy). What is left of each guest is the
  # cells with a reachable source that cannot lie, plus one break-in. The door log (one pick a game) and
  # what other people say are not counted.
  #
  # Rooms are walked from startRoom through their connections. A key lock, on a room or a container,
  # opens with the lockpick unless pickable is false. A login lock opens with the password of someone it
  # admits (CREDENTIALS). Every other lock opens only through its declared clue sources (LOCK_SOURCES),
  # or a reward of an errand that did not fail. A lock with no declaration fails the test.
  #
  # Messages name ids only: never a code, a password or who is guilty.
  class DeductionErrandFailureTest < ActiveSupport::TestCase
    R = DeductionRoutes
    T = TopicClues
    DATE_FACT = 'lodge_hargreaves_date'
    PORTAL_PC = 'lodge_portal_pc'
    LOG = 'lodge_door_log'
    SEEDS = (1..200).to_a.freeze

    # One way to learn a secret: everything in `needs` reachable, `npc` (if any) not failed, and none of
    # `closedBy` spent.
    Source = Struct.new(:needs, :npc, :closed_by)
    def self.from(*needs, npc: nil, closed_by: [])
      Source.new(needs, npc, closed_by)
    end

    # The member scans a raffle card at the drum. Printing and writing cards, and reading what they
    # catch, are laptop apps. The card is written on a blank, or printed once a technique has worked on
    # the printer ('raffle_card', Walk#raffle_card?). Keyloggers belong to one role or one errand, so no
    # source here counts on one.
    def self.raffle(name)
      from('lodge_attack_laptop', 'raffle_card', 'lodge_raffle_printer', 'lodge_raffle_drum', npc: "ded_l_#{name}")
    end

    # A need is a placed thing's id, 'type:<item type>' (any reachable item of that type) or 'raffle_card'.

    # Object and room locks that are neither key nor login, by id. An empty list: nothing before the
    # finale opens it.
    LOCK_SOURCES = {
      'lodge_office' => [from('lodge_spare_card')],
      'lodge_vestry' => [from('lodge_sherry_glass', 'type:fingerprint_kit'), from('lodge_tea_mug', 'type:fingerprint_kit')],
      'lodge_av_cupboard' => [from('lodge_note_store_code'), from('lodge_attack_laptop', 'lodge_raffle_printer')],
      'lodge_robing_chest' => [from('lodge_note_chest_code'), from('lodge_robing_chest_memo')],
      'lodge_sea_steps' => [],
      'lodge_undercroft' => [],
      'lodge_key_safe' => [from('lodge_phone')], # the desk line
      'lodge_av_laptop' => [from('lodge_booking_sheet'), from('lodge_item_19')],
      'lodge_till' => [from('lodge_cashup_slip')],
      'lodge_till_screen' => [from('lodge_till_slip', 'lodge_attack_laptop')], # Kwame's password, as the bar PC
      'wrona_tablet' => [from('lodge_item_58')],
      'lodge_oduya_phone' => [from('lodge_catalogue_pc')], # her date post
      'lodge_hargreaves_phone' => [from('lodge_catalogue_pc')], # her date post
      'lodge_siobhan_pc' => [from('lodge_siobhan_postit'), from('lodge_siobhan_note')],
      # Siobhan's badge stays on her lanyard: it is copied while she talks, with a card copier. The same log is
      # read at other readers (the 'ops' routes), and certain_cells never counts on the log.
      'lodge_door_log' => [from('type:rfid_cloner', npc: 'ded_l_secretary')]
    }.freeze

    # How each account holder's password can be had.
    CREDENTIALS = {
      'ded_l_quayle' => [raffle('quayle'), from('lodge_phone', closed_by: ['lodge_reset_burned'])],
      'ded_l_menon' => [raffle('menon')],
      'ded_l_oduya' => [raffle('oduya')],
      'ded_l_wrona' => [raffle('wrona')],
      'ded_l_hargreaves' => [raffle('hargreaves')],
      'ded_l_secretary' => [from('lodge_siobhan_postit'), from('lodge_siobhan_note')],
      # The bar PC: the till printout's stored hash, cracked on the laptop.
      'ded_l_barman' => [from('lodge_till_slip', 'lodge_attack_laptop')],
      # The door engineer's login, written on the visit sheet saved on the bar PC.
      'lodge_saltgate_maint' => [from('lodge_saltgate_visit_sheet')],
      # The front-desk PC's shared desk login, on the card in Gwen's unlocked drawer beside it.
      'lodge_frontdesk' => [from('lodge_desk_signin_card')]
    }.freeze

    # Accounts with no password to learn anywhere: a session comes only from a finding (the door
    # controller's editable job). Never a lock's only way in, and never counted as opening it.
    SESSION_ONLY = %w[lodge_doorctl_admin].freeze

    # Accounts whose password is learnt only by a finding read from a session on their own PC (the desk
    # administrator's, in the desk PC's settings file). Whoever reads it is already in, so it is never a
    # lock's only way in, and never counted as opening one.
    FINDING_ONLY = %w[lodge_desk_admin].freeze

    # The accounts a sign-in PC's access list admits, by the engine's own rule (people, roles, then the
    # account's kind), or nil when the PC has no access list.
    def self.admitted(scenario, pc)
      return nil unless pc['access'].is_a?(Hash)

      R.rooms(scenario).values.flat_map { |room| R.room_npcs(room) }
       .select { |npc| npc['creds'].is_a?(Hash) && CredentialModel.pc_admits_account?(pc, npc) }
       .map { |npc| npc['id'] }.uniq
    end

    def self.key_lock?(item)
      item['lockType'].to_s.empty? || item['lockType'] == 'key'
    end

    # What can be reached, for one state of the night. `seen` stops a lock that hides its own clue.
    class Walk
      attr_reader :all, :failed, :closed, :scenario

      def initialize(scenario, all, failed: nil, closed: [], granted: [])
        @scenario = scenario
        @all = all
        @failed = failed
        @closed = closed
        @granted = granted
      end

      def open?(node, seen = [])
        id = node['id']
        return true if !node['locked'] || @granted.include?(id)
        return false if seen.include?(id)

        inner = seen + [id]
        if DeductionErrandFailureTest.key_lock?(node)
          node['pickable'] != false && lockpick?
        elsif node['lockType'] == 'login'
          Array(DeductionErrandFailureTest.admitted(@scenario, node)).any? { |person| password?(person, inner) }
        else
          LOCK_SOURCES.fetch(id, []).any? { |source| source?(source, inner) }
        end
      end

      def password?(person, seen = [])
        CREDENTIALS.fetch(person, []).any? { |source| source?(source, seen) }
      end

      def source?(source, seen = [])
        return false if failed && source.npc == failed
        return false unless (source.closed_by & closed).empty?

        source.needs.all? { |need| need?(need, seen) }
      end

      def need?(need, seen = [])
        return raffle_card?(seen) if need == 'raffle_card'

        type = need[/\Atype:(.+)\z/, 1]
        all.any? { |p| p[:chain].last[type ? 'type' : 'id'] == (type || need) && reach?(p, seen) }
      end

      # A blank to write on, or a reachable technique that works on something the printer shows.
      def raffle_card?(seen = [])
        return true if need?('type:blank_card', seen)

        families = DeductionErrandFailureTest.printer_families(@scenario)
        fits = lambda do |card|
          !(Array(@scenario.dig('techniques', card['technique_card'], 'worksOn', 'families')) & families).empty?
        end
        return true if all.any? { |p| p[:chain].last['type'] == 'technique_card' && fits.call(p[:chain].last) && reach?(p, seen) }

        # Found by reading. Cards from Notebook deductions and talk are not counted.
        DeductionErrandFailureTest.read_cards(@scenario).any? do |global, card|
          fits.call(card) && all.any? { |p| p[:chain].last.dig('onRead', 'setVariable', global) == true && reach?(p, seen) }
        end
      end

      def reach?(placement, seen = [])
        return false if failed && placement[:npc] == failed

        placement[:chain].all? { |node| node['room'] ? room?(node['id'], seen) : open?(node, seen) && fitted?(node, seen) }
      end

      # A dock does nothing until one of the items it takes is in it.
      def fitted?(node, seen = [])
        wanted = Array(node['requiresItem'])
        wanted.empty? || wanted.any? { |id| !seen.include?(id) && need?(id, seen + [id]) }
      end

      # A way from startRoom through rooms whose own locks open.
      def room?(target, seen = [])
        rooms = DeductionRoutes.rooms(@scenario)
        queue = [@scenario.fetch('startRoom')]
        visited = queue.dup
        until queue.empty?
          here = queue.shift
          return true if here == target

          Array(rooms.fetch(here)['connections']&.values).flatten.each do |there|
            next if visited.include?(there) || !open?(rooms.fetch(there).merge('id' => there), seen)

            visited << there
            queue << there
          end
        end
        false
      end

      private

      def lockpick?
        all.any? do |p|
          p[:chain].last['type'] == 'lockpick' && (p[:npc].nil? || p[:npc] != failed) &&
            p[:chain].none? { |n| n['locked'] && DeductionErrandFailureTest.key_lock?(n) }
        end
      end
    end

    # The families of the raffle printer's real findings. 'fixed' is its red herring: a check shows
    # the fix is installed.
    def self.printer_families(scenario)
      services = Array(scenario.dig('hosts', 'raffle01', 'services'))
      found = services.flat_map { |s| Array(s['weaknesses']).filter_map { |w| w['family'] } }.uniq
      found - ['fixed']
    end

    # [global, card] for every technique card a timer gives: reading something sets the global.
    def self.read_cards(node, out = [])
      case node
      when Hash
        if node['startOnGlobal']
          Array(node['actions']).each do |action|
            item = action['item']
            out << [node['startOnGlobal'], item] if item.is_a?(Hash) && item['type'] == 'technique_card'
          end
        end
        node.each_value { |v| read_cards(v, out) }
      when Array then node.each { |v| read_cards(v, out) }
      end
      out
    end

    def self.lodge
      @lodge ||= JSON.generate(render(1)) # seeded: a failure reproduces
    end

    # Dealt once: the deals do not depend on the routes or locks the failing cases change.
    def self.deals
      @deals ||= begin
        scenario = JSON.parse(lodge)
        SEEDS.map { |seed| TopicClues.deal(scenario, seed: seed) }
      end
    end

    def lodge
      JSON.parse(self.class.lodge)
    end

    def quests(scenario)
      scenario.dig('social', 'deduction', 'quests')
    end

    # ---------------------------------------------------------------- where things are

    # Every item with the chain of things that hold it, outermost first, and the NPC who has it.
    def placements(scenario)
      out = Array(scenario['startItemsInInventory']).map { |item| { chain: [item], npc: nil } }
      walk = lambda do |item, above, npc|
        chain = above + [item]
        out << { chain: chain, npc: npc }
        (R.list(item['contents']) + R.list(item['itemsHeld'])).each { |inner| walk.call(inner, chain, npc) }
      end
      R.rooms(scenario).each do |rid, room|
        door = [room.merge('id' => rid, 'room' => true)] # the room itself is the outermost holder
        R.list(room['objects']).each { |obj| walk.call(obj, door, nil) }
        R.room_npcs(room).each { |npc| R.list(npc['itemsHeld']).each { |item| walk.call(item, door, npc['id']) } }
      end
      out
    end

    # Every lock with no clue source declared for it: a new one has to be added to the tables above.
    def undeclared_locks(scenario)
      nodes = R.rooms(scenario).map { |rid, room| room.merge('id' => rid) } +
              placements(scenario).map { |p| p[:chain].last }
      nodes.select { |node| node['locked'] && !self.class.key_lock?(node) }.flat_map do |node|
        next LOCK_SOURCES.key?(node['id']) ? [] : [node['id']] unless node['lockType'] == 'login'

        people = Array(self.class.admitted(scenario, node))
        next [node['id']] if (people - SESSION_ONLY - FINDING_ONLY).empty?

        (people - CREDENTIALS.keys - SESSION_ONLY - FINDING_ONLY).map { |person| "#{node['id']} (#{person})" }
      end.uniq
    end

    # ---------------------------------------------------------------- routes

    def topic_clues(scenario)
      scenario.dig('social', 'deduction', 'topicClues')
    end

    def suspects(scenario)
      scenario.dig('social', 'deduction', 'suspects')
    end

    # cell => its routes: the authored ones, and the coat or note the deal writes it on (objectTexts).
    def cell_routes(scenario)
      routes = scenario.dig('social', 'intelFacts').select { |id, _| id.start_with?('tc_') }
                       .to_h { |id, fact| [id, R.list(fact.dig('deduction', 'routes'))] }
      topic_clues(scenario)['objectTexts'].each do |object, entry|
        routes[entry['cell']] += [{ 'via' => 'object', 'id' => object }] unless routes[entry['cell']].any? { |r| r['id'] == object }
      end
      routes
    end

    def reach_id?(walk, id)
      walk.all.any? { |p| p[:chain].last['id'] == id && walk.reach?(p) }
    end

    # Every relic the dealer may ask for can be got, so the errand can be finished whichever is dealt.
    def unreachable_relics(scenario, walk)
      topic_clues(scenario)['relics'].values.flat_map { |relic| relic['items'] }.reject { |id| reach_id?(walk, id) }
    end

    def member_there?(scenario, walk, member)
      room = R.npc_room(scenario, member)
      member != walk.failed && !room.nil? && walk.room?(room)
    end

    def route_open?(scenario, walk, cell, route)
      return false unless (Array(route['closedBy']) & walk.closed).empty?

      case route['via']
      when 'object' then reach_id?(walk, route['id'])
      when 'ops'
        walk.all.any? { |p| p[:chain].last.dig('minigameData', 'logSource') == route['id'] && walk.reach?(p) }
      when 'osint' # a member's profile opens with their own name and password, at any sign-in PC that admits them
        subject = scenario.dig('social', 'intelFacts', cell, 'subject')
        sign_in_pc_reached?(walk, subject) && walk.password?(subject)
      when 'favour' then member_there?(scenario, walk, route['id']) && unreachable_relics(scenario, walk).empty?
      else false # a new kind of route has to be taught here before it counts
      end
    end

    # A sign-in PC (lockType login) that admits the person (by its access list, people or roles, or no list)
    # can be stood at: everything around it opens. Its own lock is the person's password, which the caller
    # checks. An account's profile follows it to every such PC, so the first one reached is enough.
    def sign_in_pc_reached?(walk, person)
      walk.all.any? do |p|
        pc = p[:chain].last
        next false unless pc['lockType'] == 'login'

        people = self.class.admitted(walk.scenario, pc)
        (people.nil? || people.include?(person)) && walk.reach?(p.merge(chain: p[:chain][0...-1]))
      end
    end

    # The one-try attempts: every global that closes a route or a clue source.
    def burn_globals(scenario)
      routes = cell_routes(scenario).values.flatten(1).flat_map { |route| Array(route['closedBy']) }
      sources = (LOCK_SOURCES.values + CREDENTIALS.values).flatten.flat_map(&:closed_by)
      (routes + sources).uniq
    end

    # What a failed errand's reward would have opened: object ids and room ids.
    def reward_unlocks(quest)
      R.list(quest['reward']).filter_map do |action|
        case action['type']
        when 'unlock_object' then action['objectId']
        when 'unlock_door' then action['room_id']
        end
      end
    end

    # The rewards of every errand but the failed one.
    def granted(scenario, failed)
      quests(scenario).except(failed).values.flat_map { |quest| reward_unlocks(quest) }
    end

    def walk_after(scenario, failed)
      quest = failed ? quests(scenario).fetch(failed) : {}
      Walk.new(scenario, placements(scenario), failed: failed,
                                               closed: Array(quest['closedBy']) + burn_globals(scenario),
                                               granted: granted(scenario, failed))
    end

    # The cells a player is sure to be able to get: not the one-pick door log, not hearsay.
    def certain_cells(scenario, walk)
      opening = topic_clues(scenario).dig('opening', 'cell')
      cell_routes(scenario).filter_map do |cell, routes|
        sure = routes.reject { |r| r['via'] == 'ops' && r['id'] == LOG }
        cell if cell == opening || sure.any? { |route| route_open?(scenario, walk, cell, route) }
      end
    end

    # The case as the evaluator needs it for a part-held board: the skeleton names every cell, so one not
    # held reads as unknown, never as absent (which would count as "no").
    def board(model)
      skeleton = model.suspects.product(model.topics).flat_map do |member, topic|
        (0...model.tiles[topic]).map { |i| [T.cell_id(member, topic, i), { 'suspect' => member, 'slot' => topic }] }
      end
      model.ded.merge('skeleton' => skeleton.to_h)
    end

    def settled?(model, deal, held, member)
      facts = T.dealt_facts(model, deal['tiles']).select { |id, _| held.include?(id) }
      status = DeductionEval.evaluate_all(facts.keys, board(model), facts)[member]['status']
      [DeductionEval::GUILTY, DeductionEval::CLEAR].include?(status)
    end

    # The members some deal leaves neither circled nor cleared. Each has one break-in, spent on whichever
    # topic serves best.
    def stuck_members(scenario, walk)
      model = T.model(scenario)
      held = certain_cells(scenario, walk).to_set
      suspects(scenario).reject do |member|
        object = topic_clues(scenario).dig('breakIns', member, 'object')
        picks = object && reach_id?(walk, object) ? T::TOPICS.filter_map { |t| T.tile_for_pick(scenario, held, member, t) } : []
        picks = [nil] if picks.empty?
        picks.any? do |pick|
          with = pick ? held + [pick] : held
          self.class.deals.all? { |deal| settled?(model, deal, with, member) }
        end
      end
    end

    # One line per failed errand and guest left unsettled in any deal.
    def dead_ends(scenario, errands = quests(scenario).keys)
      errands.flat_map do |errand|
        walk = walk_after(scenario, errand)
        stuck = stuck_members(scenario, walk)
        next [] if stuck.empty?

        held = certain_cells(scenario, walk)
        stuck.map do |member|
          missing = cell_routes(scenario).keys.select { |c| c.start_with?("tc_#{member}_") } - held
          "errand #{errand} failed: #{member} cannot be circled or cleared in some deal " \
            "(cells without a sure route: #{missing.join(', ')})"
        end
      end
    end

    # ---------------------------------------------------------------- the Hargreaves date

    # The catalogue PC that serves the date post: an osint-workstation declaring the date fact.
    def date_post_pcs(scenario)
      R.rooms(scenario).values.flat_map do |room|
        found = []
        R.each_room_object(room) do |obj|
          found << [room, obj] if obj['type'] == 'osint-workstation' && Array(obj['routeFacts']).include?(DATE_FACT)
        end
        found
      end
    end

    def date_post_open?(scenario)
      placed = placements(scenario)
      date_post_pcs(scenario).any? do |room, pc|
        placed.any? { |p| p[:chain].last['id'] == pc['id'] && p[:chain].none? { |n| n['locked'] } } && !room['locked']
      end
    end

    # ---------------------------------------------------------------- the dealt codes

    # The codes are dealt per render, so the tables above are checked on several renders.
    DEALT_SEEDS = (1..10).to_a.freeze
    DEALT_WALK_SEEDS = [2, 3].freeze
    MONTHS = %w[January February March April May June July August September October November December].freeze

    # Lock or account => the placed things that state its code, and the field that does. The till's own plate
    # states its year (the cashup slip in LOCK_SOURCES only points there); the key-safe note is what the desk
    # line gives. The other passwords come from creds (raffle, keylogger) or a crack, with nothing written.
    CODE_STATED = {
      'lodge_key_safe' => [%w[lodge_key_safe_code text]],
      'lodge_till' => [%w[lodge_till lockedHint], %w[lodge_till observations]],
      'wrona_tablet' => [%w[lodge_item_58 text]],
      'lodge_av_cupboard' => [%w[lodge_note_store_code text]],
      'lodge_robing_chest' => [%w[lodge_note_chest_code text]],
      'lodge_av_laptop' => [%w[lodge_booking_sheet text], %w[lodge_item_19 text]],
      'lodge_siobhan_pc' => [%w[lodge_siobhan_postit text], %w[lodge_siobhan_note text]],
      'ded_l_secretary' => [%w[lodge_siobhan_postit text], %w[lodge_siobhan_note text]],
      'ded_l_menon' => [%w[lodge_item_19 text], %w[lodge_booking_sheet text]]
    }.freeze
    # Phone => [the date post on the catalogue PC's site, its date fact]
    PHONE_DATES = {
      'lodge_oduya_phone' => %w[lodge_tid_a lodge_oduya_date],
      'lodge_hargreaves_phone' => %w[lodge_tid_b lodge_hargreaves_date]
    }.freeze

    def self.render(seed)
      previous = srand(seed)
      JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
    ensure
      srand(previous) if previous
    end

    def self.renders
      @renders ||= DEALT_SEEDS.to_h { |seed| [seed, JSON.generate(render(seed))] }
    end

    def dealt(seed)
      JSON.parse(self.class.renders.fetch(seed))
    end

    # The answer of a lock (its requires) or of an account (its password). Never put it in a message.
    def answer(scenario, id)
      npc = R.rooms(scenario).values.flat_map { |room| R.room_npcs(room) }.find { |n| n['id'] == id }
      return npc.dig('creds', 'password').to_s if npc

      placements(scenario).map { |p| p[:chain].last }.find { |thing| thing['id'] == id }.to_h['requires'].to_s
    end

    # The answer as a whole token, its characters possibly spaced or hyphenated as the key-safe note writes them.
    def states?(text, code)
      return false if code.empty?

      body = code.chars.map { |c| Regexp.escape(c) }.join('[\s\-]*')
      text.to_s.match?(/(?<![[:alnum:]])#{body}(?![[:alnum:]])/i)
    end

    def states_date?(text, pin)
      month = MONTHS[pin[2, 2].to_i - 1]
      day = "0?#{pin[0, 2].to_i}(?:st|nd|rd|th)?"
      name = "(?:#{month}|#{month[0, 3]}\\.?)"
      text.to_s.match?(/\b(?:#{day}(?:\s+of)?[\s\-]+#{name}|#{name}[\s\-]+(?:the\s+)?#{day})\b/i)
    end

    def date_post(scenario, id)
      sites = R.list(scenario.dig('social', 'osint', 'sites'))
      sites.flat_map { |site| R.list(site['profiles']).flat_map { |profile| R.list(profile['posts']) } }
           .find { |post| post['id'] == id }.to_h
    end

    # ["lock: holder.field"] for every declared clue that no longer states its code
    def unstated(scenario)
      things = placements(scenario).map { |p| p[:chain].last }
      found = CODE_STATED.flat_map do |lock, holders|
        code = answer(scenario, lock)
        holders.reject { |id, field| things.any? { |t| t['id'] == id && states?(t[field], code) } }
               .map { |id, field| "#{lock}: #{id}.#{field}" }
      end
      PHONE_DATES.each do |lock, (post, fact)|
        pin = answer(scenario, lock)
        dated = pin.match?(/\A\d{4}\z/) && pin[2, 2].to_i.between?(1, 12)
        found << "#{lock}: #{post}.date" unless dated && states_date?(date_post(scenario, post)['date'], pin)
        found << "#{lock}: #{fact}.text" unless dated && states_date?(scenario.dig('social', 'intelFacts', fact, 'text'), pin)
      end
      found
    end

    # ---------------------------------------------------------------- tests

    test 'every dealt code is still stated by its clue source, over several renders' do
      found = DEALT_SEEDS.flat_map { |seed| unstated(dealt(seed)).map { |line| "seed #{seed} #{line}" } }
      assert found.empty?, "clue sources that do not state their code: #{found.first(20).join('; ')}"
    end

    test 'the dealt code check fails when a clue keeps another game\'s code' do
      scenario = dealt(1)
      other = DEALT_SEEDS.drop(1).map { |seed| dealt(seed) }
                         .find { |data| answer(data, 'lodge_av_laptop') != answer(scenario, 'lodge_av_laptop') }
      assert other, 'no render deals a different laptop code'
      R.find_object(scenario, 'lodge_booking_sheet')['text'] = R.find_object(other, 'lodge_booking_sheet')['text']
      assert_includes unstated(scenario), 'lodge_av_laptop: lodge_booking_sheet.text'
    end

    test 'the dealt code check fails when a date post or fact keeps another game\'s date' do
      PHONE_DATES.each do |lock, (post, fact)|
        scenario = dealt(1)
        other = DEALT_SEEDS.drop(1).map { |seed| dealt(seed) }.find { |data| answer(data, lock) != answer(scenario, lock) }
        assert other, "no render deals a different date for #{lock}"
        R.list(scenario.dig('social', 'osint', 'sites')).each do |site|
          R.list(site['profiles']).each do |profile|
            R.list(profile['posts']).each { |p| p['date'] = date_post(other, post)['date'] if p['id'] == post }
          end
        end
        scenario['social']['intelFacts'][fact]['text'] = other.dig('social', 'intelFacts', fact, 'text')
        found = unstated(scenario)
        assert_includes found, "#{lock}: #{post}.date"
        assert_includes found, "#{lock}: #{fact}.text"
      end
    end

    test 'the key safe clue is the note the desk line gives, its text held until then' do
      scenario = dealt(1)
      held = placements(scenario).find { |p| p[:chain].last['id'] == 'lodge_key_safe_code' }
      assert held, 'lodge_key_safe_code is placed'
      assert held[:npc] == 'ded_l_secretary_line', 'the note is held by the desk line'
      assert held[:chain].last['withholdTextUntilGiven'] == true, 'the note text arrives with the give'
    end

    test 'failing any one errand still leaves every guest settleable on other dealt renders' do
      DEALT_WALK_SEEDS.each do |seed|
        scenario = dealt(seed)
        assert undeclared_locks(scenario).empty?, "seed #{seed}: a lock has no declared clue source"
        found = dead_ends(scenario)
        assert found.empty?, "seed #{seed}: #{found.join('; ')}"
      end
    end

    test 'the deals checked roll every guilty set the range allows' do
      range = lodge.dig('social', 'deduction', 'topicClues', 'cultists').values_at('min', 'max')
      want = (range[0]..range[1]).sum { |k| suspects(lodge).combination(k).size }
      assert_equal want, self.class.deals.map { |d| d['guilty'].sort }.uniq.size
    end

    test 'a board with a clue still unread can be unsettled, and one with nothing read is' do
      model = T.model(lodge)
      assert self.class.deals.none? { |deal| settled?(model, deal, Set.new, 'ded_l_menon') }, 'nothing read settles nobody'
    end

    test 'with nothing failed or burned away every cell has a source in the scenario' do
      scenario = lodge
      walk = Walk.new(scenario, placements(scenario), granted: granted(scenario, nil))
      routes = cell_routes(scenario)
      assert_equal suspects(scenario).size * topic_clues(scenario)['tiles'].values.sum, routes.size
      unsourced = routes.flat_map do |cell, list|
        next ["#{cell}: no route"] if list.empty?

        list.reject { |route| route_open?(scenario, walk, cell, route) }.map { |route| "#{cell}: route #{route['id']}" }
      end
      assert unsourced.empty?, "routes with no reachable source: #{unsourced.join('; ')}"
    end

    test 'failing any one errand still lets every guest be circled or cleared in every deal' do
      scenario = lodge
      assert_equal suspects(scenario), quests(scenario).select { |_, q| q['relic'] }.keys, 'every guest has a keepsake errand'
      found = dead_ends(scenario)
      assert found.empty?, found.join("\n")
    end

    test 'every keepsake can be reached, whichever errand fails' do
      scenario = lodge
      ([nil] + quests(scenario).keys).each do |errand|
        missing = unreachable_relics(scenario, walk_after(scenario, errand))
        assert missing.empty?, "errand #{errand || 'none'} failed: no way to #{missing.join(', ')}"
      end
    end

    test 'errand rewards are only the kinds this test models' do
      scenario = lodge
      quests(scenario).each do |errand, quest|
        # hint and set_global give text and a tool flag; doom_add moves the clock. None opens a route.
        R.list(quest['reward']).each do |action|
          assert %w[set_global unlock_object unlock_door doom_add hint].include?(action['type']),
                 "#{errand}: unmodelled reward #{action['type']}"
        end
        reward_unlocks(quest).each do |target|
          assert R.find_object(scenario, target) || R.rooms(scenario).key?(target),
                 "#{errand}: the reward unlocks #{target}, which is neither a room object nor a room"
        end
      end
    end

    test 'the PC holding the Tidings date post for the Hargreaves phone stays unlocked' do
      scenario = lodge
      assert date_post_pcs(scenario).any?, "no osint-workstation declares #{DATE_FACT}"
      assert date_post_open?(scenario), "the osint-workstation declaring #{DATE_FACT} is behind a lock"
    end

    test 'the date post check fails when that PC is locked' do
      scenario = lodge
      date_post_pcs(scenario).each { |_room, pc| pc['locked'] = true }
      refute date_post_open?(scenario)
    end

    test 'every lock that is not opened by a key has a declared clue source' do
      found = undeclared_locks(lodge)
      assert found.empty?, "locks with no declared clue source: #{found.join(', ')}"
    end

    test 'every declared clue source names things that are in the scenario' do
      placed = placements(lodge).map { |p| p[:chain].last['id'] }
      needs = (LOCK_SOURCES.values + CREDENTIALS.values).flatten.flat_map(&:needs).uniq
      missing = needs.reject { |need| need == 'raffle_card' || need.start_with?('type:') } - placed
      assert missing.empty?, "declared clue sources that are not placed: #{missing.join(', ')}"
    end

    # ---------------------------------------------------------------- roles (EH1 lodge slice 4)

    ROLE_IDS = [nil, 'examiner', 'technician', 'con_artist', 'private_eye'].freeze
    KEYLOGGERS = %w[lodge_keylogger_a lodge_keylogger_b lodge_kwame_keylogger].freeze
    SHARED_PC_LEADS = %w[lodge_portal_pc_lead lodge_bar_pc_lead lodge_catalogue_pc_lead].freeze

    # The lodge as a game of that role starts it (nil: no role picked).
    def as_role(role, scenario = lodge)
      return scenario unless role

      kit = scenario.fetch('playerRoles').find { |r| r['id'] == role }
      assert kit, "no such role: #{role}"
      scenario['startItemsInInventory'] += R.list(kit['items'])
      scenario
    end

    def remove_items(scenario, ids)
      strip = lambda do |node|
        case node
        when Hash then node.each_value { |v| strip.call(v) }
        when Array
          node.reject! { |v| v.is_a?(Hash) && ids.include?(v['id']) }
          node.each { |v| strip.call(v) }
        end
      end
      strip.call(scenario)
      scenario
    end

    # Guests settled in every deal, with each errand failed and with none, plus the vestry.
    def role_faults(label, scenario)
      found = dead_ends(scenario)
      stuck = stuck_members(scenario, walk_after(scenario, nil))
      found << "no errand failed: #{stuck.join(', ')} cannot be settled" if stuck.any?
      ([nil] + quests(scenario).keys).each do |errand|
        found << "errand #{errand || 'none'} failed: the vestry stays shut" unless walk_after(scenario, errand).room?('lodge_vestry')
      end
      found.map { |line| "#{label}: #{line}" }
    end

    ROLE_IDS.each do |role|
      label = role || 'no role'

      test "#{label}: every guest can be settled, whichever errand fails" do
        found = role_faults(label, as_role(role))
        assert found.empty?, found.join("\n")
      end

      test "#{label}: every guest can be settled with no keylogger anywhere" do
        scenario = remove_items(as_role(role), KEYLOGGERS)
        assert placements(scenario).none? { |p| KEYLOGGERS.include?(p[:chain].last['id']) }
        found = role_faults(label, scenario)
        assert found.empty?, found.join("\n")
      end

      # Slice 3A: a keylogger fitted to a shared-PC lead stays there. Whichever lead each one goes on (the
      # least useful included), it is gone from the kit and the lead opens nothing, so the case still settles.
      test "#{label}: every guest can be settled with every keylogger left on a shared-PC lead" do
        scenario = as_role(role)
        placed = placements(scenario)
        SHARED_PC_LEADS.each do |lead|
          assert placed.any? { |p| p[:chain].last['id'] == lead }, "#{label}: #{lead} is not placed"
          behind = placed.select { |p| p[:chain][0...-1].any? { |node| node['id'] == lead } }
          assert behind.empty?, "#{label}: things sit behind #{lead}"
        end
        found = role_faults(label, remove_items(scenario, KEYLOGGERS))
        assert found.empty?, found.join("\n")
      end

      test "#{label}: a raffle card can be had, so the members' logins stay open" do
        walk = walk_after(as_role(role), nil)
        shut = CREDENTIALS.keys.reject { |person| walk.password?(person) }
        assert shut.empty?, "#{label}: no way to the login of #{shut.join(', ')}"
      end
    end

    test 'no lock or login counts on a keylogger' do
      needs = (LOCK_SOURCES.values + CREDENTIALS.values).flatten.flat_map(&:needs)
      assert_empty needs & KEYLOGGERS
      assert_empty needs & SHARED_PC_LEADS
    end

    test 'a profile opens at any sign-in PC that admits its owner, not only the portal' do
      scenario = remove_items(lodge, [PORTAL_PC])
      walk = walk_after(scenario, nil)
      cell = ->(id) { scenario.dig('social', 'intelFacts').find { |_, f| f['subject'] == id && R.list(f.dig('deduction', 'routes')).any? { |r| r['via'] == 'osint' } } }
      menon = cell.call('ded_l_menon')
      quayle = cell.call('ded_l_quayle')
      assert menon && quayle, 'no osint cells for the two members'
      osint = ->(c) { R.list(c[1].dig('deduction', 'routes')).find { |r| r['via'] == 'osint' } }
      # Menon can also sign in at the office forum PC; Quayle only at the portal.
      assert route_open?(scenario, walk, menon[0], osint.call(menon)), 'the forum PC should serve the profile'
      refute route_open?(scenario, walk, quayle[0], osint.call(quayle)), 'with the portal gone there is no PC for Quayle'
    end

    # What each role starts with: the two shared cards plus the kit's own.
    SHARED_TECHNIQUES = %w[default_logins borrowed_authority].freeze
    STARTING = {
      'examiner' => [],
      'technician' => %w[missing_updates leftover_accounts],
      'con_artist' => %w[urgency cover_story],
      'private_eye' => []
    }.freeze
    # How many of a role's starting techniques fit the printer (the families are default, leftover and shared).
    PRINTER_FITS = { 'examiner' => 1, 'technician' => 2, 'con_artist' => 1, 'private_eye' => 1 }.freeze

    test 'each role starts with its techniques, at least one of them good on the printer' do
      families = self.class.printer_families(lodge)
      assert_equal %w[default leftover shared], families.sort
      cards_in = ->(items) { R.list(items).select { |i| i['type'] == 'technique_card' }.map { |i| i['technique_card'] } }
      shared = cards_in.call(lodge['startItemsInInventory']) - ['forum_module']
      assert_equal SHARED_TECHNIQUES.sort, shared.sort
      STARTING.each do |role, techniques|
        cards = cards_in.call(lodge.fetch('playerRoles').find { |r| r['id'] == role }['items'])
        assert_equal techniques.sort, cards.sort, role
        fitting = (shared + cards).count { |t| (Array(lodge.dig('techniques', t, 'worksOn', 'families')) & families).any? }
        assert_equal PRINTER_FITS.fetch(role), fitting, "#{role}: techniques that fit the printer"
      end
    end

    test 'the raffle card check fails with no blank and no technique that fits the printer' do
      # The favour blanks go too: any role can earn those, so they would hide what this checks.
      favour_blanks = %w[quayle_a quayle_b quayle_c quayle_d menon_a menon_b].map { |id| "lodge_blank_#{id}" }
      scenario = remove_items(lodge, favour_blanks)
      scenario['techniques'].each_value { |t| t['worksOn']['families'] = [] if t.dig('worksOn', 'families') }
      refute walk_after(scenario, nil).raffle_card?
      assert walk_after(as_role('con_artist', scenario), nil).raffle_card?
    end

    test 'a new lock with no declared source is reported' do
      scenario = lodge
      R.find_object(scenario, 'lodge_coat_rail').merge!('locked' => true, 'lockType' => 'pin')
      assert_includes undeclared_locks(scenario), 'lodge_coat_rail'
    end

    test 'a guest two interests clues short is stranded, and only when their own errand fails' do
      scenario = remove_items(lodge, ['lodge_attack_laptop']) # no raffle, so no portal password for this guest
      found = dead_ends(scenario, ['ded_l_quayle'])
      assert found.any? { |line| line.include?('tc_ded_l_quayle_interests_1') }, 'one break-in cannot cover both'
      other = dead_ends(scenario, ['ded_l_menon'])
      assert other.none? { |line| line.include?('tc_ded_l_quayle') }, 'with the favour kept, the break-in is enough'
    end

    test 'a lock that is not a key lock can be opened by a reward, and is lost with that errand' do
      scenario = lodge
      R.find_object(scenario, 'lodge_menon_flightcase')['lockType'] = 'pin'
      quest = quests(scenario).fetch('ded_l_barman')
      quest['reward'] = R.list(quest['reward']) + [{ 'type' => 'unlock_object', 'objectId' => 'lodge_menon_flightcase' }]

      assert reach_id?(walk_after(scenario, 'ded_l_oduya'), 'lodge_menon_lid_pocket'), 'the reward should open the case'
      refute reach_id?(walk_after(scenario, 'ded_l_barman'), 'lodge_menon_lid_pocket'), 'without the reward it stays shut'
    end

    test 'a room the reward unlocks stays open only if its own lock can be picked' do
      scenario = lodge
      coat = -> { placements(scenario).find { |p| p[:chain].last['id'] == 'lodge_coat_quayle' } }
      assert_includes reward_unlocks(quests(scenario).fetch('ded_l_steward')), 'lodge_cloakroom'
      assert walk_after(scenario, 'ded_l_steward').reach?(coat.call), 'the cloakroom lock can be picked'

      scenario.dig('rooms', 'lodge_cloakroom')['pickable'] = false
      refute walk_after(scenario, 'ded_l_steward').reach?(coat.call), 'a sealed cloakroom stays shut'
    end

    test 'a guest in a room with no way in cannot be talked to' do
      scenario = lodge
      room = R.npc_room(scenario, 'ded_l_hargreaves')
      cell = 'tc_ded_l_hargreaves_interests_1'
      route = { 'via' => 'favour', 'id' => 'ded_l_hargreaves' }
      assert route_open?(scenario, Walk.new(scenario, placements(scenario)), cell, route)

      scenario.dig('rooms', room).merge!('locked' => true, 'lockType' => 'key', 'pickable' => false)
      refute route_open?(scenario, Walk.new(scenario, placements(scenario)), cell, route)
    end
  end
end
