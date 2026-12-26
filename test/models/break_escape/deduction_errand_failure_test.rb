# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # The lodge, over every enumerated deal: fail any one errand (with every one-try burn spent as well)
  # and each guest can still be circled or cleared. The routes, closing globals, rewards and locks are
  # read from the scenario, so a change that leaves a cell with a single closable route fails here.
  #
  # A closed errand takes away: its member's talk routes, every route or clue source closedBy one of
  # its closedBy globals, anything its member holds, and the reward's unlock_object or unlock_door
  # (that object or room must then open by its own lock). Every one-try attempt is spent too: every
  # route's and clue source's closedBy, and every log with burnOnWrongFlag.
  #
  # Rooms are walked from startRoom through their connections. A key lock, on a room or a container,
  # opens with the lockpick unless pickable is false. A login lock opens with the password of someone it
  # admits (CREDENTIALS). Every other lock opens only through its declared clue sources (LOCK_SOURCES),
  # or a reward of an errand that did not fail. A lock with no declaration fails the test.
  #
  # Messages name ids only: never a code, a password or who is guilty.
  class DeductionErrandFailureTest < ActiveSupport::TestCase
    D = DeductionDealer
    R = DeductionRoutes
    DATE_FACT = 'lodge_hargreaves_date'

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
      'lodge_sea_steps' => [],
      'lodge_undercroft' => [],
      'lodge_key_safe' => [from('lodge_phone')], # the desk line
      'lodge_av_laptop' => [from('lodge_booking_sheet'), from('lodge_item_19')],
      'lodge_till' => [from('lodge_cashup_slip')],
      'wrona_tablet' => [from('lodge_item_58')],
      'lodge_oduya_phone' => [from('lodge_catalogue_pc')], # her date post
      'lodge_hargreaves_phone' => [from('lodge_catalogue_pc')], # her date post
      'lodge_siobhan_pc' => [from('lodge_siobhan_postit'), from('lodge_siobhan_note')],
      'lodge_door_log' => [from('lodge_secretary_badge', 'type:rfid_cloner')]
    }.freeze

    # How each account holder's password can be had.
    CREDENTIALS = {
      'ded_l_quayle' => [raffle('quayle'), from('lodge_phone', closed_by: ['lodge_reset_burned'])],
      'ded_l_menon' => [raffle('menon')],
      'ded_l_oduya' => [raffle('oduya')],
      'ded_l_wrona' => [raffle('wrona')],
      'ded_l_hargreaves' => [raffle('hargreaves')],
      'ded_l_secretary' => [from('lodge_siobhan_postit'), from('lodge_siobhan_note')]
    }.freeze

    def self.key_lock?(item)
      item['lockType'].to_s.empty? || item['lockType'] == 'key'
    end

    # What can be reached, for one state of the night. `seen` stops a lock that hides its own clue.
    class Walk
      attr_reader :all, :failed, :closed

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
          Array(node.dig('access', 'people')).any? { |person| password?(person, inner) }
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
        model = D.model(scenario)
        [model.range, model.proven].uniq.flat_map do |range|
          D.each_deal(scenario, range: range, model: model).to_a
        end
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

        people = Array(node.dig('access', 'people'))
        next [node['id']] if people.empty?

        (people - CREDENTIALS.keys).map { |person| "#{node['id']} (#{person})" }
      end.uniq
    end

    # ---------------------------------------------------------------- routes

    # The placed things a trigger route depends on: the item it names, or whatever sets its global.
    # Each comes with the account holders one of whose passwords it also needs (nil: none).
    def trigger_sources(scenario, all, route, burned)
      trigger = R.list(scenario['triggers']).find { |t| t['id'] == route['id'] }
      return [] unless trigger

      item = trigger.dig('where', 'itemId') || trigger.dig('where', 'objectId')
      return all.select { |p| p[:chain].last['id'] == item }.map { |p| [p, nil] } if item

      global = trigger['on'].to_s[/\Aglobal_variable_changed:(.+)\z/, 1]
      return [] unless global

      all.filter_map do |p|
        thing = p[:chain].last
        next if burned && burnable?(thing)
        next [p, nil] if R.writes_global?(thing, global) || flag_sets?(thing, global)

        holders = account_holders(scenario, thing, global)
        [p, holders] if holders.any?
      end
    end

    # A log terminal's flag: its flagActions set the global.
    def flag_sets?(object, global)
      found = false
      R.each_own_hash(object) { |h| found ||= R.actions_set_global?(h['flagActions'], global) }
      found
    end

    def burnable?(object)
      found = false
      R.each_own_hash(object) { |h| found ||= h['burnOnWrongFlag'] == true }
      found
    end

    # The people a login PC admits whose account profile holds a file that sets the global when read.
    def account_holders(scenario, object, global)
      admitted = Array(object.dig('access', 'people'))
      (scenario['accountProfiles'] || {}).values.flat_map do |profile|
        next [] unless R.list(profile['contents']).any? { |file| file.dig('onRead', 'setVariable', global) == true }

        Array(profile.dig('for', 'people')) & admitted
      end
    end

    def route_open?(scenario, walk, route, burned: false)
      return false unless (Array(route['closedBy']) & walk.closed).empty?

      case route['via']
      when 'npc'
        room = R.npc_room(scenario, route['id'])
        route['id'] != walk.failed && !room.nil? && walk.room?(room)
      when 'trigger'
        trigger_sources(scenario, walk.all, route, burned).any? do |placement, holders|
          walk.reach?(placement) && (holders.nil? || holders.any? { |person| walk.password?(person) })
        end
      else false # a new kind of route has to be taught here before it counts
      end
    end

    # The one-try attempts: every global that closes a route or a clue source.
    def burn_globals(scenario)
      routes = R.cell_ids(scenario).flat_map do |id|
        R.list(scenario.dig('social', 'intelFacts', id, 'deduction', 'routes'))
         .flat_map { |route| Array(route['closedBy']) }
      end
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

    def revealed_after(scenario, failed)
      walk = walk_after(scenario, failed)
      D.model(scenario).cells.to_h do |member, by_slot|
        open = by_slot.select do |_slot, cell|
          R.list(scenario.dig('social', 'intelFacts', cell, 'deduction', 'routes'))
           .any? { |route| route_open?(scenario, walk, route, burned: true) }
        end
        [member, open.keys]
      end
    end

    # One line per failed errand and guest left unsettled in any deal.
    def dead_ends(scenario, errands = quests(scenario).keys)
      model = D.model(scenario)
      errands.flat_map do |errand|
        revealed = revealed_after(scenario, errand)
        stuck = {}
        self.class.deals.each do |deal|
          D.rows(model, deal, revealed).each do |member, row|
            stuck[member] = true unless row[:circle] || row[:cleared]
          end
        end
        stuck.keys.map do |member|
          missing = model.cells[member].keys - revealed[member]
          "errand #{errand} failed: #{member} cannot be circled or cleared in some deal " \
            "(cells without a route: #{missing.map { |slot| model.cells[member][slot] }.join(', ')})"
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

    test 'every enumerated deal is covered' do
      assert_operator self.class.deals.size, :>, 1000
    end

    test 'with nothing failed or burned away every cell has a source in the scenario' do
      scenario = lodge
      walk = Walk.new(scenario, placements(scenario), granted: granted(scenario, nil))
      unsourced = D.model(scenario).cells.values.flat_map(&:values).flat_map do |cell|
        R.list(scenario.dig('social', 'intelFacts', cell, 'deduction', 'routes')).reject do |route|
          route_open?(scenario, walk, route)
        end.map { |route| "#{cell}: route #{route['id']}" }
      end
      assert unsourced.empty?, "routes with no reachable source: #{unsourced.join('; ')}"
    end

    test 'failing any one errand still lets every guest be circled or cleared in every deal' do
      scenario = lodge
      assert quests(scenario).values.any? { |q| q['cells'].present? }, 'the lodge has errands that give cells'
      found = dead_ends(scenario)
      assert found.empty?, found.join("\n")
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

    ROLE_IDS = [nil, 'examiner', 'technician', 'con_artist', 'investigator'].freeze
    KEYLOGGERS = %w[lodge_keylogger_a lodge_keylogger_b lodge_kwame_keylogger].freeze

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
      revealed = revealed_after(scenario, nil)
      model = D.model(scenario)
      self.class.deals.each do |deal|
        stuck = D.rows(model, deal, revealed).reject { |_member, row| row[:circle] || row[:cleared] }.keys
        found << "no errand failed: #{stuck.join(', ')} cannot be settled" if stuck.any?
        break if stuck.any?
      end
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

      test "#{label}: every guest can be settled without ever opening the laptop" do
        scenario = remove_items(as_role(role), ['lodge_attack_laptop'])
        assert placements(scenario).none? { |p| p[:chain].last['id'] == 'lodge_attack_laptop' }
        found = role_faults(label, scenario)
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
    end

    # The three each role starts with (two for machines, one for talk).
    STARTING = {
      'examiner' => %w[leftover_accounts read_in_clear borrowed_authority],
      'technician' => %w[default_logins missing_updates urgency],
      'con_artist' => %w[guessable_passwords shared_accounts cover_story],
      'investigator' => %w[default_logins missing_updates borrowed_authority]
    }.freeze

    test 'each role starts with its three techniques, one of them good on the printer' do
      families = self.class.printer_families(lodge)
      assert_equal %w[default leftover shared], families.sort
      STARTING.each do |role, techniques|
        kit = lodge.fetch('playerRoles').find { |r| r['id'] == role }['items']
        cards = kit.select { |i| i['type'] == 'technique_card' }.map { |i| i['technique_card'] }
        assert_equal techniques.sort, cards.sort, role
        fitting = cards.count { |t| (Array(lodge.dig('techniques', t, 'worksOn', 'families')) & families).any? }
        assert_equal 1, fitting, "#{role}: techniques that fit the printer"
      end
    end

    test 'the raffle card check fails with no blank and no technique that fits the printer' do
      scenario = lodge
      scenario['techniques'].each_value { |t| t['worksOn']['families'] = [] if t.dig('worksOn', 'families') }
      refute walk_after(scenario, nil).raffle_card?
      assert walk_after(as_role('con_artist', scenario), nil).raffle_card?
    end

    test 'a new lock with no declared source is reported' do
      scenario = lodge
      R.find_object(scenario, 'lodge_coat_rail').merge!('locked' => true, 'lockType' => 'pin')
      assert_includes undeclared_locks(scenario), 'lodge_coat_rail'
    end

    test 'a sealed flight case strands its cell only when the errand that opens it fails' do
      scenario = lodge
      R.find_object(scenario, 'lodge_menon_flightcase')['pickable'] = false
      found = dead_ends(scenario, ['ded_l_menon'])
      assert found.any? { |line| line.include?('lodge_menon_m') }, 'a sealed flight case should strand its cell'
      other = dead_ends(scenario, ['ded_l_oduya'])
      assert other.none? { |line| line.include?('lodge_menon_m') }, "another errand's failure keeps the reward"
    end

    test 'a lock that is not a key lock can be opened by a reward, and is lost with that errand' do
      scenario = lodge
      scenario.dig('rooms', 'lodge_hall', 'objects').reject! { |o| o['id'] == 'lodge_menon_bag' }
      scenario['rooms'].each_value { |room| room['objects']&.reject! { |o| o['id'] == 'lodge_booking_sheet' } }
      quest = quests(scenario).fetch('ded_l_hargreaves')
      quest['reward'] = R.list(quest['reward']) + [{ 'type' => 'unlock_object', 'objectId' => 'lodge_av_laptop' }]

      other = dead_ends(scenario, ['ded_l_oduya'])
      assert other.none? { |line| line.include?('lodge_menon_o') }, 'the reward should open the laptop'
      found = dead_ends(scenario, ['ded_l_hargreaves'])
      assert found.any? { |line| line.include?('lodge_menon_o') }, 'without the reward the laptop stays shut'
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
      route = { 'via' => 'npc', 'id' => 'ded_l_hargreaves' }
      assert route_open?(scenario, Walk.new(scenario, placements(scenario)), route)

      scenario.dig('rooms', room).merge!('locked' => true, 'lockType' => 'key', 'pickable' => false)
      refute route_open?(scenario, Walk.new(scenario, placements(scenario)), route)
    end

    test 'the errand check fails when a burnable cell loses its second route' do
      scenario = lodge
      scenario.dig('social', 'intelFacts', 'lodge_wrona_m', 'deduction', 'routes')
              .reject! { |route| route['id'] == 't_lodge_pq_wrona_m_thermos' }
      found = dead_ends(scenario, ['ded_l_wrona'])
      assert found.any? { |line| line.include?('lodge_wrona_m') }, 'the proxy log alone should not be enough'
    end
  end
end
