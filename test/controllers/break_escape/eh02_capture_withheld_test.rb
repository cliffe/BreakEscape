require 'test_helper'

# Innsmouth's keylogger catch (the guest PC in the lounge) is read in the capture log: what it caught must not reach the
# browser with the page or any room's data, only once a keylogger is on the lead, and it must still be there after a reload.
# Failures say where the value was found, never the value, and no response body is printed.
module BreakEscape
  class Eh02CaptureWithheldTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh02_low_season/scenario.json.erb', __dir__)
    PLAYER_KEYLOGGERS = %w[v_role_logger_a v_role_logger_b v_hk_logger].freeze

    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      )
      rooms = @game.scenario_data['rooms'].keys
      @game.update!(player_state: @game.player_state.merge('currentRoom' => 'lounge', 'unlockedRooms' => rooms))
      @caught = npc_entry('v_samira').dig('creds', 'password').to_s
      assert @caught.length >= 6, 'the capture has no usable value to look for'
    end

    def npc_entry(id)
      @game.scenario_data['rooms'].each_value do |room|
        found = Array(room['npcs']).find { |n| n['id'] == id }
        return found if found
      end
      flunk("no npc #{id}")
    end

    def shown_in(url)
      get url
      follow_redirect! if response.redirect?
      refute request.path.end_with?('/role'), 'landed on the role page, not the game'
      assert_equal 200, response.status, 'a page or data request failed'
      response.body.include?(@caught)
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

    # The Hacker brings a keylogger. A role is chosen on an unstarted game, so this one is made afresh.
    def keylogger_game!
      state = @game.player_state.slice('currentRoom', 'unlockedRooms')
      @game = Game.create!(mission: @game.mission, player: @game.player, scenario_data: @game.scenario_data)
      assert_equal :ok, @game.choose_player_role!('technician')[:status]
      @game.update!(player_state: @game.player_state.merge(state))
    end

    # Posted as the page posts a keylogger fitted to the guest PC's lead.
    def fit_keylogger!
      bag = @game.reload.player_state['inventory'].to_a.map { |i| i['scenarioData'] || i }
      logger = bag.find { |i| PLAYER_KEYLOGGERS.include?(i['id']) }
      assert logger, 'the role brought no keylogger'
      post inventory_game_url(@game), params: { action_type: 'remove', used_on: 'samira_mail_bug',
                                                item: logger.slice('type', 'id', 'name') }, as: :json
      assert_equal 200, response.status, 'the keylogger would not fit'
      fitted = @game.reload.player_state['plantedItems'].to_a.any? { |e| e['item'] == logger['id'] && e['on'] == 'samira_mail_bug' }
      assert fitted, 'the server did not record the keylogger on the lead'
    end

    # Posted as the page posts a catch: Samira's addCapture sends it with the next sync.
    def claim_catch!
      put sync_state_game_url(@game), params: { globalVariables: { 'v_samira_mail_captured' => true },
                                                captures: [{ targetId: 'samira_mail', kind: 'credential',
                                                             address: 'samira', host: 'Guest PC, Guest Lounge' }] }, as: :json
      assert_equal 200, response.status, 'the sync was refused'
    end

    test 'nobody\'s conversation script carries the value' do
      everyone = @game.scenario_data['rooms'].values.flat_map { |room| room['npcs'] || [] } + Array(@game.scenario_data['npcs'])
      npcs = everyone.select { |n| n['storyPath'] }
      assert npcs.size >= 5, 'too few conversations were found to check'
      told = npcs.map { |n| n['id'] }.select { |id| shown_in(ink_game_url(@game, npc: id)) }
      assert_empty told, 'these conversations carry the value'
    end

    test 'before a keylogger is on the lead the value is in no page or room, and the capture is refused' do
      refute shown_in(game_url(@game)), 'the value is in the game page'
      refute shown_in(scenario_game_url(@game)), 'the value is in the first scenario data'
      assert_equal 0, leaking_rooms, 'the value is in the room data of this many rooms'
      refute shown_in(capture_secrets_game_url(@game)), 'the capture was served with nothing on the lead'

      # The page claiming a catch is not enough.
      claim_catch!
      refute shown_in(capture_secrets_game_url(@game)), 'a claimed catch was served with nothing on the lead'
    end

    test 'the capture is readable after a real catch, and again after a reload' do
      keylogger_game!
      refute shown_in(capture_secrets_game_url(@game)), 'the capture was served with the keylogger still in the bag'
      fit_keylogger!
      claim_catch!
      assert shown_in(capture_secrets_game_url(@game)), 'a real catch cannot be read'

      assert_equal 0, leaking_rooms, 'the value is in the room data of this many rooms after the catch'
      refute shown_in(game_url(@game)), 'the value is in the game page after the catch'
      refute shown_in(scenario_game_url(@game)), 'the value is in the scenario data after the catch'
      @game = Game.find(@game.id)
      assert shown_in(capture_secrets_game_url(@game)), 'the capture is gone after a reload'
    end

    test 'every keylogger a player can hold makes a catch' do
      proofs = [npc_entry('v_samira')['captureProof']].flatten.compact
      on_lead = proofs.select { |p| p['on'] == 'samira_mail_bug' }.map { |p| p['planted'] }
      assert_empty PLAYER_KEYLOGGERS - on_lead, 'these keyloggers can catch nothing'
    end
  end
end
