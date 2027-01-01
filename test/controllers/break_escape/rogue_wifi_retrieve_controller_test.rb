require 'test_helper'
require_relative '../../support/hiding_scenario'

module BreakEscape
  # POST /inventory action_type 'retrieve' (rogue WiFi): take a hidden device back.
  class RogueWifiRetrieveControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include HidingScenario

    def scenario(retrievable: true)
      k = KIT.deep_dup
      k['hideable']['retrievable'] = true if retrievable
      hiding_scenario(kit: k)
    end

    def setup_game(retrievable: true)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario(retrievable: retrievable),
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'] }
      )
    end

    def act(type, extra = {})
      post "/break_escape/games/#{@game.id}/inventory", params: { action_type: type, item: { id: 'kit_rogue_ap' } }.merge(extra), as: :json
      response.parsed_body
    end

    def held_count
      Array(@game.reload.player_state['inventory']).count { |i| i['id'] == 'kit_rogue_ap' }
    end

    test 'take back returns the kit once, a second take-back is refused, and a new hide works' do
      setup_game
      assert_equal 1, held_count
      act('hide', hidden_in: 'pot_a')
      assert_response :success
      assert_equal 0, held_count

      body = act('retrieve')
      assert_response :success
      assert_equal({ 'item' => 'kit_rogue_ap', 'room' => 'reception' }, body['retrieved'])
      assert_equal 'kit_rogue_ap', body.dig('item', 'id'), 'the kept entry goes back to the tray'
      assert_equal 1, held_count

      body = act('retrieve')
      assert_response :unprocessable_entity
      assert_equal 'not_hidden', body['reason']
      assert_equal 'kit_rogue_ap', body.dig('item', 'id'), 'a retry after a lost answer still gets the kit'
      assert_equal 1, held_count, 'no second item'

      act('hide', hidden_in: 'swap_pot')
      assert_response :success
      assert_equal [{ 'item' => 'kit_rogue_ap', 'on' => 'swap_pot' }],
                   @game.reload.player_state['plantedItems'].map { |e| e.slice('item', 'on') }
    end

    test 'the retrieve answers go through the inventory filter' do
      setup_game
      act('hide', hidden_in: 'pot_a')
      state = @game.reload.player_state
      state['plantedItems'][0]['kept']['saved_cards'] = ['Test-Secret-9']
      @game.update!(player_state: state)
      assert_not_includes act('retrieve')['item'].to_json, 'Test-Secret-9'
      assert_not_includes act('retrieve')['item'].to_json, 'Test-Secret-9'
    end

    test 'a device whose hideable is not retrievable is refused' do
      setup_game(retrievable: false)
      act('hide', hidden_in: 'pot_a')
      body = act('retrieve')
      assert_response :unprocessable_entity
      assert_equal 'not_retrievable', body['reason']
      assert_equal 0, held_count
    end

    test 'the bootstrap lists the hidden device after a reload and drops it after a take-back' do
      setup_game
      act('hide', hidden_in: 'pot_a')
      get "/break_escape/games/#{@game.id}/scenario", as: :json
      assert_equal ['kit_rogue_ap'], Array(response.parsed_body['hiddenDevices']).map { |e| e['item'] }
      act('retrieve')
      get "/break_escape/games/#{@game.id}/scenario", as: :json
      assert_empty Array(response.parsed_body['hiddenDevices'])
    end
  end
end
