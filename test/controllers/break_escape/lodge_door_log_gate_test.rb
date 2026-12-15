require 'test_helper'

module BreakEscape
  # PQ S8c: the lodge door log is an rfid reader that needs Siobhan's staff card. The server refuses an unlock
  # without the card, and Siobhan's quest hand-in is the other way in (it writes unlock_object server-side).
  class LodgeDoorLogGateTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    CARD = { 'id' => 'lodge_secretary_badge', 'name' => 'Staff card', 'type' => 'keycard',
             'card_id' => 'lodge_secretary_card', 'takeable' => true, 'observations' => 'A staff card.' }.freeze

    def build_game(state = {})
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      game = Game.new(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: data,
        player_state: { 'currentRoom' => 'lodge_office', 'unlockedRooms' => %w[lodge_foyer lodge_office],
                        'inventory' => [] }.merge(state)
      )
      game.deal_deduction_case!(seed: 1, fixture: 'A')
      game.prepare_scenario_data!
      game.save!
      game
    end

    def unlock(game)
      post "/break_escape/games/#{game.id}/unlock",
           params: { targetType: 'item', targetId: 'lodge_door_log', attempt: nil, method: 'rfid' }, as: :json
    end

    def unlocked_objects(game)
      Game.find(game.id).player_state['unlockedObjects'] || []
    end

    test 'the door log refuses an unlock without the secretary card' do
      game = build_game
      unlock(game)
      assert_response :unprocessable_entity
      refute_includes unlocked_objects(game), 'lodge_door_log'
    end

    test 'the spare office card is not the secretary card' do
      spare = { 'id' => 'lodge_spare_card', 'name' => 'Spare staff card', 'type' => 'keycard',
                'card_id' => 'lodge_office_card', 'takeable' => true }
      game = build_game('inventory' => [spare])
      unlock(game)
      assert_response :unprocessable_entity
      refute_includes unlocked_objects(game), 'lodge_door_log'
    end

    test 'holding the secretary card opens the door log' do
      game = build_game('inventory' => [CARD])
      unlock(game)
      assert_response :success, response.body
      assert_includes unlocked_objects(game), 'lodge_door_log'
    end

    test "Siobhan's hand-in writes lodge_door_log into unlockedObjects" do
      game = build_game('encounteredNPCs' => %w[ded_l_secretary],
                        'logsRead' => %w[forum_signins], 'signedInPcs' => %w[lodge_forum_pc],
                        'globalVariables' => { 'lodge_forum_log_done' => true })
      refute_includes unlocked_objects(game), 'lodge_door_log'
      post deduction_quest_game_url(game), params: { suspect: 'ded_l_secretary' }, as: :json
      assert_response :success, response.body
      assert_includes unlocked_objects(game), 'lodge_door_log'
      assert Game.find(game.id).player_state['globalVariables']['pq_ded_l_secretary_tool']
    end
  end
end
