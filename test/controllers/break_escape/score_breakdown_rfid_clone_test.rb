require 'test_helper'
require_relative '../../support/access_model_scenario'

module BreakEscape
  # Review of 5406784bf0 (rfid out of BROWSER_TRUSTED_LOCK_TYPES): an rfid unlock task is server-checked,
  # so a card opened with a server-recorded clone must land in verified.done with no check_this, and a
  # conclusion with the door never opened must show it as required_missing and set check_this.
  class ScoreBreakdownRfidCloneTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    JAKE_CARD_ID = AccessModelScenario::JAKE_CARD['card_id']

    def build
      scenario = AccessModelScenario.routes_scenario
      scenario['objectives'] = [
        { 'aimId' => 'access', 'title' => 'Get in', 'status' => 'active', 'tasks' => [
          { 'taskId' => 't_records', 'title' => 'Open Records', 'type' => 'unlock_room', 'targetRoom' => 'records', 'status' => 'active' }
        ] }
      ]
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby finance], 'inventory' => [AccessModelScenario::CLONER.dup],
                        'encounteredNPCs' => %w[jake] }
      )
    end

    test 'an rfid unlock task done with a cloned card is verified, and no check_this at conclusion' do
      game = build
      post clone_card_game_url(game), params: { card_id: JAKE_CARD_ID, npc_id: 'jake' }, as: :json
      assert_equal true, response.parsed_body['recorded']
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'records', method: 'rfid', card_ids: [JAKE_CARD_ID] }, as: :json
      assert_response :success, response.body
      post complete_task_game_url(game, task_id: 't_records'), as: :json
      assert_response :success, response.body
      game.reload.update!(mission_concluded_at: Time.current)

      v = game.score_breakdown[:verified]
      assert_equal 1, v[:done], 'the rfid task counts as server-checked and done'
      assert_equal 1, v[:total]
      assert_equal 0, v[:trusted_total]
      assert_empty v[:required_missing]
      assert_equal false, game.score_breakdown[:check_this]
    end

    test 'the same task concluded with the door never opened is required_missing and sets check_this' do
      game = build
      game.update!(mission_concluded_at: Time.current)
      v = game.score_breakdown[:verified]
      assert_equal 0, v[:done]
      assert_equal ['t_records'], v[:required_missing]
      assert_equal true, game.score_breakdown[:check_this]
    end
  end
end
