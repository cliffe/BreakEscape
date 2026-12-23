# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # The lodge, over every enumerated deal: fail any one errand (with every one-try burn spent as well)
  # and each guest can still be circled or cleared. The routes, closing globals, rewards and locks are
  # read from the scenario, so a change that leaves a cell with a single closable route fails here.
  #
  # A closed errand takes away: its member's talk routes, every route closedBy one of its closedBy
  # globals, anything its member holds, and the reward's unlock_object or unlock_door (that object or
  # room must then open by its own lock). A burned case also loses every log with burnOnWrongFlag.
  # A key lock, on a room or a container, opens with the lockpick unless pickable is false. PIN, password
  # and other locks stay openable (their lockouts reset) unless they were the reward's to open.
  #
  # Messages name ids only: never a code, a password or who is guilty.
  class DeductionErrandFailureTest < ActiveSupport::TestCase
    D = DeductionDealer
    R = DeductionRoutes
    DATE_FACT = 'lodge_hargreaves_date'

    def self.lodge
      @lodge ||= JSON.generate(JSON.parse(BreakEscape::ScenarioBinding.render(
        File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))
      )))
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
        door = [room.merge('id' => rid)] # the room's own lock is the outermost one
        R.list(room['objects']).each { |obj| walk.call(obj, door, nil) }
        R.room_npcs(room).each { |npc| R.list(npc['itemsHeld']).each { |item| walk.call(item, door, npc['id']) } }
      end
      out
    end

    def key_lock?(item)
      item['lockType'].to_s.empty? || item['lockType'] == 'key'
    end

    def lockpick?(all, failed)
      all.any? do |p|
        p[:chain].last['type'] == 'lockpick' && (p[:npc].nil? || p[:npc] != failed) &&
          p[:chain].none? { |n| n['locked'] && key_lock?(n) }
      end
    end

    def reachable?(placement, all, failed, reward_unlocks)
      return false if failed && placement[:npc] == failed

      placement[:chain].all? do |node|
        next true unless node['locked']
        next node['pickable'] != false && lockpick?(all, failed) if key_lock?(node)

        !reward_unlocks.include?(node['id'])
      end
    end

    # ---------------------------------------------------------------- routes

    # The placed things a trigger route depends on: the item it names, or whatever sets its global.
    def trigger_sources(scenario, all, route, burned)
      trigger = R.list(scenario['triggers']).find { |t| t['id'] == route['id'] }
      return [] unless trigger

      item = trigger.dig('where', 'itemId') || trigger.dig('where', 'objectId')
      return all.select { |p| p[:chain].last['id'] == item } if item

      global = trigger['on'].to_s[/\Aglobal_variable_changed:(.+)\z/, 1]
      return [] unless global

      all.select do |p|
        thing = p[:chain].last
        next false if burned && burnable?(thing)

        R.writes_global?(thing, global) || flag_sets?(thing, global) || account_sets?(scenario, thing, global)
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

    # A login PC that admits a person whose account profile holds a file that sets the global when read.
    def account_sets?(scenario, object, global)
      admitted = Array(object.dig('access', 'people'))
      (scenario['accountProfiles'] || {}).values.any? do |profile|
        !(Array(profile.dig('for', 'people')) & admitted).empty? &&
          R.list(profile['contents']).any? { |file| file.dig('onRead', 'setVariable', global) == true }
      end
    end

    def route_open?(scenario, all, route, failed, closed_globals, reward_unlocks, burned: false)
      return false unless (Array(route['closedBy']) & closed_globals).empty?

      case route['via']
      when 'npc' then route['id'] != failed && !R.npc_room(scenario, route['id']).nil?
      when 'trigger'
        trigger_sources(scenario, all, route, burned).any? { |p| reachable?(p, all, failed, reward_unlocks) }
      else false # a new kind of route has to be taught here before it counts
      end
    end

    # The one-try burns: globals that close a route through the world rather than through talk.
    def burn_globals(scenario)
      R.cell_ids(scenario).flat_map do |id|
        R.list(scenario.dig('social', 'intelFacts', id, 'deduction', 'routes'))
         .select { |route| route['via'] == 'trigger' }
         .flat_map { |route| Array(route['closedBy']) }
      end.uniq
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

    def revealed_after(scenario, failed)
      all = placements(scenario)
      quest = failed ? quests(scenario).fetch(failed) : {}
      closed = Array(quest['closedBy']) + burn_globals(scenario)
      unlocks = reward_unlocks(quest)
      D.model(scenario).cells.to_h do |member, by_slot|
        open = by_slot.select do |_slot, cell|
          R.list(scenario.dig('social', 'intelFacts', cell, 'deduction', 'routes'))
           .any? { |route| route_open?(scenario, all, route, failed, closed, unlocks, burned: true) }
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

    # ---------------------------------------------------------------- tests

    test 'every enumerated deal is covered' do
      assert_operator self.class.deals.size, :>, 1000
    end

    test 'with nothing failed or burned away every cell has a source in the scenario' do
      scenario = lodge
      all = placements(scenario)
      unsourced = D.model(scenario).cells.values.flat_map(&:values).flat_map do |cell|
        R.list(scenario.dig('social', 'intelFacts', cell, 'deduction', 'routes')).reject do |route|
          route_open?(scenario, all, route, nil, [], [])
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

    test 'the errand check fails when the reward was the only way into a second route' do
      scenario = lodge
      R.find_object(scenario, 'lodge_menon_flightcase')['pickable'] = false
      found = dead_ends(scenario, ['ded_l_menon'])
      assert found.any? { |line| line.include?('lodge_menon_m') }, 'a sealed flight case should strand its cell'
    end

    test 'a room the reward unlocks stays open only if its own lock can be picked' do
      scenario = lodge
      coat = -> { placements(scenario).find { |p| p[:chain].last['id'] == 'lodge_coat_quayle' } }
      unlocks = reward_unlocks(quests(scenario).fetch('ded_l_steward'))
      assert_includes unlocks, 'lodge_cloakroom'
      assert reachable?(coat.call, placements(scenario), 'ded_l_steward', unlocks), 'the cloakroom lock can be picked'

      scenario.dig('rooms', 'lodge_cloakroom')['pickable'] = false
      refute reachable?(coat.call, placements(scenario), 'ded_l_steward', unlocks), 'a sealed cloakroom stays shut'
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
