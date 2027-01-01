require 'test_helper'

# Innsmouth's keylogger capture (the guest PC in the lounge) is a declared grant: what it caught must not reach the browser
# with the page or any room's data, only once the player holds the capture, and it must still be there after a reload.
# Failures say where the value was found, never the value, and no response body is printed.
module BreakEscape
  class Eh02CaptureWithheldTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh02_low_season/scenario.json.erb', __dir__)

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'lounge', 'unlockedRooms' => rooms))
      capture = @game.scenario_data['rooms']['lounge']['objects'].find { |o| o['id'] == 'samira_mail_capture' }
      @capture = capture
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

    def shown_in(url)
      get url
      follow_redirect! if response.redirect?
      refute request.path.end_with?('/role'), 'landed on the role page, not the game'
      assert_equal 200, response.status, 'a page or data request failed'
      response.body.include?(@caught)
    end

    def container_shows_it?
      shown_in("/break_escape/games/#{@game.id}/container/#{@grant['id']}")
    end

    # Samira's own room has her spare luggage tag lying in the open with the same sign-in on it: the physical way in,
    # by design. It must be the only object in any room that carries the value.
    OPEN_CLUE = %w[room_15 luggage_tag].freeze

    def leaking_rooms
      @game.scenario_data['rooms'].keys.count do |id|
        next false unless shown_in(room_game_url(@game, room_id: id))

        objects = response.parsed_body.dig('room', 'objects') || []
        carriers = objects.select { |o| o.to_json.include?(@caught) }.map { |o| o['id'] }
        rest = response.parsed_body.merge('room' => response.parsed_body['room'].merge('objects' => objects.reject { |o| carriers.include?(o['id']) }))
        [id, *carriers] != OPEN_CLUE || rest.to_json.include?(@caught)
      end
    end

    test 'the object on the lead carries no value of its own' do
      refute @capture.to_json.sub(@grant.to_json, '').include?(@caught), 'the capture object itself holds the value'
      assert_nil @capture['text'], 'the capture object has text of its own'
    end

    test 'nobody\'s conversation script carries the value' do
      everyone = @game.scenario_data['rooms'].values.flat_map { |room| room['npcs'] || [] } + Array(@game.scenario_data['npcs'])
      npcs = everyone.select { |n| n['storyPath'] }
      assert npcs.size >= 5, 'too few conversations were found to check'
      told = npcs.map { |n| n['id'] }.select { |id| shown_in(ink_game_url(@game, npc: id)) }
      assert_empty told, 'these conversations carry the value'
    end

    test 'before the capture is given its value is in neither the first load nor any room data' do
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
      assert_equal({ 'v_samira_mail_log_taken' => true }, @grant.dig('onPickup', 'setVariable'), 'the latch is not on the pick-up')
    end
  end
end
