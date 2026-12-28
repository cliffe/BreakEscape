require 'test_helper'

# The ship's keylogger capture is a declared grant: what it caught must not reach the browser with the page or the mess's
# room data, only once the player holds the capture, and it must still be there after a reload.
# Failures say where the value was found, never the value, and no response body is printed.
module BreakEscape
  class Eh03CaptureWithheldTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh03_dead_reckoning/scenario.json.erb', __dir__)

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'mess', 'unlockedRooms' => rooms))
      capture = @game.scenario_data['rooms']['mess']['objects'].find { |o| o['id'] == 'mess_pc_capture' }
      @grant = capture['triggerOnInteract'].find { |a| a['type'] == 'give_item' }['item']
      @note = @grant['contents'].sole
      @caught = @note['text'].lines.last.split(':', 2).last.strip
      assert @caught.length >= 6, 'the capture has no usable value to look for'
    end

    def add(item)
      post inventory_game_url(@game), params: { action_type: 'add', item: item }, as: :json
      assert_equal 200, response.status, "claiming #{item[:id]} was refused"
    end

    # As the page does when the player taps the held capture.
    def open_held_capture
      post unlock_game_url(@game), params: { targetType: 'object', targetId: @grant['id'], method: 'unlocked' }, as: :json
      assert_equal 200, response.status, 'the held capture would not open'
    end

    def shown_in(url, value = @caught)
      get url
      follow_redirect! if response.redirect?
      refute request.path.end_with?('/role'), 'landed on the role page, not the game'
      assert_equal 200, response.status, 'a page or data request failed'
      response.body.include?(value)
    end

    def container_shows_it?
      shown_in("/break_escape/games/#{@game.id}/container/#{@grant['id']}")
    end

    def leaking_rooms(value = @caught)
      @game.scenario_data['rooms'].keys.count { |id| shown_in(room_game_url(@game, room_id: id), value) }
    end

    test 'nobody\'s conversation script carries the value' do
      everyone = @game.scenario_data['rooms'].values.flat_map { |room| room['npcs'] || [] } + Array(@game.scenario_data['npcs'])
      npcs = everyone.select { |n| n['storyPath'] }
      assert npcs.size >= 7, 'too few conversations were found to check'
      told = npcs.map { |n| n['id'] }.select { |id| shown_in(ink_game_url(@game, npc: id)) }
      assert_empty told, 'these conversations carry the value'
    end

    # Clue slice 2: the captain's note and card sleeve carry the ship login, which is no longer the mess PC's sign-in.
    test 'the captain\'s note and card show their words only once they are given' do
      held = @game.scenario_data['rooms']['captain_cabin']['npcs'].find { |n| n['id'] == 'captain' }['itemsHeld']
      ship = held.find { |i| i['id'] == 'captain_login' }['text'].split(':', 2).last.strip
      assert ship.length >= 6, 'the captain\'s note has no usable value to look for'
      refute shown_in(scenario_game_url(@game), ship), 'the ship login is in the first scenario data'
      %w[captain_login master_card].each do |id|
        item = held.find { |i| i['id'] == id }
        # Posted as the page posts it, and twice: a player whose first answer was lost asks again.
        2.times do |again|
          post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: 'captain',
                                                    item: { type: item['type'], id: id, name: item['name'] } }, as: :json
          assert_equal 200, response.status, "the captain's #{id} was refused (try #{again + 1})"
          assert response.body.include?(ship), "the give of #{id} brought no words (try #{again + 1})"
        end
      end
      assert_equal 0, leaking_rooms(ship), 'the value is in the room data of this many rooms after the give'
      shown_in(scenario_game_url(@game), ship)
      worded = response.parsed_body['playerInventory'].select { |i| i.to_json.include?(ship) }.map { |i| i['id'] }
      assert_equal %w[captain_login master_card], worded.sort, 'a given item has no words after a reload'
    end

    test 'before the capture is given its value is in neither the first load nor the mess room data' do
      refute shown_in(game_url(@game)), 'the value is in the game page'
      refute shown_in(scenario_game_url(@game)), 'the value is in the first scenario data'
      assert_equal 0, leaking_rooms, 'the value is in the room data of this many rooms'

      post unlock_game_url(@game), params: { targetType: 'object', targetId: @grant['id'], method: 'unlocked' }, as: :json
      refute_equal 200, response.status, 'the capture unlocked before it was given'
      refute response.body.include?(@caught), 'the unlock refusal carries the value'
      get "/break_escape/games/#{@game.id}/container/#{@grant['id']}"
      refute_equal 200, response.status, 'the capture opened before it was given'
      refute response.body.include?(@caught), 'the refusal carries the value'
    end

    test 'the capture shows its value once held, and again after a reload' do
      add({ type: @grant['type'], id: @grant['id'], name: @grant['name'] })
      open_held_capture
      assert container_shows_it?, 'the held capture does not show what it caught'

      assert_equal 0, leaking_rooms, 'the value is in the room data of this many rooms once held'
      refute shown_in(game_url(@game)), 'the value is in the game page once held'
      refute shown_in(scenario_game_url(@game)), 'the value is in the scenario data once held'
      held = response.parsed_body['playerInventory'].any? { |i| i['id'] == @grant['id'] }
      assert held, 'the capture is not in the bag after a reload'
      assert container_shows_it?, 'the held capture is empty after a reload'
    end

    GUESTS = %w[dev joan conor luis beatrix].freeze

    def npc_entry(id)
      @game.scenario_data['rooms'].each do |room_id, room|
        found = Array(room['npcs']).find { |n| n['id'] == id }
        return [room_id, found] if found
      end
      flunk("no npc #{id}")
    end

    def stand_by(id)
      state = @game.reload.player_state
      @game.update!(player_state: state.merge('currentRoom' => npc_entry(id).first,
                                              'encounteredNPCs' => state['encounteredNPCs'].to_a | [id]))
    end

    # Posted as the page posts it; the answer is the status only.
    def claim(id, item)
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: id,
                                                item: item.slice('type', 'id', 'name') }, as: :json
      response.status
    end

    # Every hash in a response body that carries this id.
    def served(node, id)
      case node
      when Hash then (node['id'] == id ? [node] : []) + node.values.flat_map { |v| served(v, id) }
      when Array then node.flat_map { |v| served(v, id) }
      else []
      end
    end

    test 'no thank-you tool can be taken before its hand-in, and the page is never told the rule' do
      GUESTS.each do |id|
        stand_by(id)
        room_id, npc = npc_entry(id)
        gifts = npc['itemsHeld'].to_a
        assert_not_empty gifts, id
        get room_game_url(@game, room_id: room_id)
        assert_equal 200, response.status
        gifts.each do |item|
          copies = served(response.parsed_body, item['id'])
          assert_not_empty copies, "#{item['id']} is not in the room data"
          assert copies.all? { |c| c['giveRequires'] == true }, "#{item['id']}: the room data carries the rule itself"
        end

        # A client sync cannot set the hand-in.
        put sync_state_game_url(@game), params: { globalVariables: { "pq_#{id}_handed" => true } }, as: :json
        stand_by(id)
        gifts.each { |item| refute_equal 200, claim(id, item), "#{item['id']} was given before the hand-in" }
        held = @game.reload.player_state['inventory'].to_a.map { |i| i['id'] }
        assert_empty held & gifts.map { |i| i['id'] }, id

        # As the engine records a hand-in.
        state = @game.player_state.deep_dup
        (state['globalVariables'] ||= {})["pq_#{id}_handed"] = true
        @game.update!(player_state: state)
        gifts.each { |item| assert_equal 200, claim(id, item), "#{item['id']} was refused after the hand-in" }
      end
    end

    test "the bow copies hold the same gated gifts, and a gift taken indoors can't be taken again out there" do
      GUESTS.each do |id|
        gifts = npc_entry(id).last['itemsHeld'].to_a
        copies = ["#{id}_bow", "#{id}_bow_helped"]
        copies << 'beatrix_bow_twist' if id == 'beatrix'
        copies.each do |copy|
          held = npc_entry(copy).last['itemsHeld'].to_a
          assert_equal gifts.map { |i| [i['id'], i['giveRequires']] }, held.map { |i| [i['id'], i['giveRequires']] }, copy
          stand_by(copy)
          gifts.each { |item| refute_equal 200, claim(copy, item), "#{item['id']} from #{copy} before the hand-in" }
        end

        state = @game.reload.player_state.deep_dup
        (state['globalVariables'] ||= {})["pq_#{id}_handed"] = true
        @game.update!(player_state: state)
        stand_by(id)
        gifts.each { |item| assert_equal 200, claim(id, item), "#{item['id']} was refused after the hand-in" }
        copies.each do |copy|
          stand_by(copy)
          gifts.each { |item| claim(copy, item) }
        end
        bag = @game.reload.player_state['inventory'].to_a.map { |i| i['id'] }
        gifts.each { |item| assert_equal 1, bag.count(item['id']), "#{item['id']} is in the bag more than once" }
      end
    end

    test 'the key cabinet opens with the key Kit holds, with no quest done' do
      _, kit = npc_entry('kit')
      key = kit['itemsHeld'].find { |i| i['type'] == 'key' }
      refute key.key?('giveRequires'), "Kit's key waits on something"
      cabinet = @game.scenario_data['rooms'].find { |_, r| Array(r['objects']).any? { |o| o['id'] == 'key_cabinet' } }&.first
      assert cabinet, 'no key cabinet'
      refute @game.reload.validate_unlock('object', 'key_cabinet', nil, 'key'), 'the cabinet opened with no key'

      stand_by('kit')
      assert_equal 200, claim('kit', key), "Kit's key was refused"
      @game.update!(player_state: @game.reload.player_state.merge('currentRoom' => cabinet))
      assert @game.validate_unlock('object', 'key_cabinet', nil, 'key'), "Kit's key does not open the cabinet"
      done = @game.player_state['globalVariables'].to_h.select { |k, v| k.end_with?('_handed') && v == true }
      assert_empty done
    end

    # The server lets nothing be taken out of a granted item, so the note is read inside the capture, which stays in the bag.
    test 'the note is read inside the capture, not taken from it' do
      assert_equal false, @note['takeable']
      assert_equal true, @note['readable']
      assert_equal true, @grant['takeable']
    end
  end
end
