require 'test_helper'
require_relative '../../support/access_model_scenario'

module BreakEscape
  # S4b review R1 m4: an rfid object in a locked room the player has not opened, in a scenario that
  # logs badge swipes. A card post at it answers as an invented id: no badge_swipe row, no uid_only
  # reason, player_state unchanged. Once the room is opened the same post gets the uid_only reason,
  # which shows the guard is what hides it.
  class UnlockUnreachedRoomRfidTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    CLONER = AccessModelScenario::CLONER
    EXEC_CARD_ID = AccessModelScenario::EXEC_CARD['card_id']
    BADGE_SOURCE = { 'doors' => { 'title' => 'Doors', 'events' => ['badge_swipe'] } }.freeze

    setup do
      data = AccessModelScenario.routes_scenario
      data['logSources'] = BADGE_SOURCE.deep_dup
      cabinet = data['rooms']['finance']['objects'].find { |o| o['id'] == 'finance_cabinet' }
      cabinet['access'] = { 'roles' => ['exec'] }
      cabinet.delete('acceptsUIDOnly')
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby],
                                                 'encounteredNPCs' => %w[exec], 'inventory' => [CLONER.dup] })
      post clone_card_game_url(@game), params: { card_id: EXEC_CARD_ID, npc_id: 'exec' }, as: :json
      assert_response :success
    end

    def rfid(object_id)
      post unlock_game_url(@game), params: { targetType: 'object', targetId: object_id, method: 'rfid',
                                             card_ids: [EXEC_CARD_ID] }, as: :json
      [@response.status, @response.body]
    end

    def badge_rows
      Game.find(@game.id).log_rows_for('doors')
    end

    test 'an rfid object in an unopened room answers as an invented id, with no badge row and no uid_only' do
      before = Game.find(@game.id).player_state.to_json
      invented = rfid('no_such_cabinet')
      hidden = rfid('finance_cabinet')

      assert_equal 422, invented.first
      assert_equal invented, hidden
      refute_includes hidden.last, 'uid_only'
      assert_empty badge_rows
      assert_equal before, Game.find(@game.id).player_state.to_json
    end

    test 'once the room is opened the same post gets the uid_only reason and a badge row' do
      @game.reload
      @game.player_state['unlockedRooms'] = %w[lobby finance]
      @game.save!

      status, body = rfid('finance_cabinet')
      assert_equal 422, status
      assert_equal 'uid_only', JSON.parse(body)['reason']
      assert_equal 1, badge_rows.size
    end
  end
end
