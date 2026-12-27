require 'test_helper'

module BreakEscape
  # F-084 (LODGE_FIX_PLAN P0): the spare staff card in the lodge key safe must open the office RFID door.
  # Drives the real eh_lodge scenario through the routes the client uses: open the key safe by its PIN,
  # read the container, take the card with the same /inventory add the client posts, then unlock the office.
  class LodgeOfficeCardTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    CARD = { 'id' => 'lodge_spare_card', 'name' => 'Spare staff card', 'type' => 'keycard',
             'card_id' => 'lodge_office_card', 'takeable' => true, 'observations' => 'A spare staff card.' }.freeze

    setup do
      data = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'lodge_foyer', 'unlockedRooms' => %w[lodge_foyer], 'inventory' => [] }
      )
    end

    def game_path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def unlock(type, id, attempt, method)
      post game_path('unlock'), params: { targetType: type, targetId: id, attempt: attempt, method: method }, as: :json
    end

    def take_card
      post game_path('inventory'), params: { action_type: 'add', item: CARD }, as: :json
    end

    def state
      Game.find(@game.id).player_state
    end

    # The PIN this game was dealt, read from its own render
    def key_safe_pin
      objects = @game.scenario_data['rooms'].values.flat_map { |room| room['objects'] || [] }
      objects.find { |o| o['id'] == 'lodge_key_safe' }.fetch('requires').to_s
    end

    test 'the office door refuses a player with no card' do
      unlock('door', 'lodge_office', nil, 'rfid')
      assert_response :unprocessable_entity
      refute_includes state['unlockedRooms'], 'lodge_office'
    end

    test 'the safe PIN, the take and the rfid unlock open the office' do
      unlock('item', 'lodge_key_safe', key_safe_pin, 'pin')
      assert_response :success, response.body
      assert_includes state['unlockedObjects'], 'lodge_key_safe'

      get game_path('container/lodge_key_safe')
      assert_response :success, response.body
      assert_equal %w[lodge_spare_card card_copier lodge_revolver_case_key], response.parsed_body['contents'].map { |c| c['id'] }

      take_card
      assert_response :success, response.body
      held = state['inventory'].find { |i| i['id'] == 'lodge_spare_card' }
      assert_equal 'lodge_office_card', held['card_id']
      refute held[BreakEscape::ItemIdentity::CLIENT_ADDED_MARKER], 'the card must not be stored as client-added'
      assert_includes @game.reload.held_keycard_ref_ids, 'lodge_office_card'

      unlock('door', 'lodge_office', nil, 'rfid')
      assert_response :success, response.body
      assert_includes state['unlockedRooms'], 'lodge_office'
    end

    test 'taking the card from a safe never opened is refused, so the door stays shut' do
      take_card
      assert_response :unprocessable_entity
      assert_empty(state['inventory'].select { |i| i['id'] == 'lodge_spare_card' })
      unlock('door', 'lodge_office', nil, 'rfid')
      assert_response :unprocessable_entity
    end
  end
end
