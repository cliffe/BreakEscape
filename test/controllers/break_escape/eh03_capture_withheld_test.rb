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

    # The server lets nothing be taken out of a granted item, so the note is read inside the capture, which stays in the bag.
    test 'the note is read inside the capture, not taken from it' do
      assert_equal false, @note['takeable']
      assert_equal true, @note['readable']
      assert_equal true, @grant['takeable']
    end
  end
end
