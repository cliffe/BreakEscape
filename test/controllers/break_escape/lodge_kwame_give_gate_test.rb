require 'test_helper'

module BreakEscape
  # EH signature slice 9: Kwame's card on Ravi is gated on the player holding the bar tab slip. The text is
  # withheld until then, a forged give is refused as "not found", and once the slip trigger has taken the slip
  # away the give is refused again.
  class LodgeKwameGiveGateTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    TICKET = { 'type' => 'checklist', 'id' => 'lodge_bar_tab_slip', 'name' => "Tonight's tabs" }.freeze
    TEXT = 'R. Menon. Coffee, black. Seen when he pays: a Codex leaf, folded small, in his laptop bag.'.freeze
    CARD = { 'type' => 'notes', 'id' => 'lodge_kwame_menon_card', 'name' => "Kwame's card on Ravi Menon", 'takeable' => true,
                 'readable' => true, 'text' => TEXT, 'giveRequires' => { 'holding' => 'lodge_bar_tab_slip' } }.freeze

    def scenario
      { 'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [],
                                  'npcs' => [{ 'id' => 'kwame', 'displayName' => 'Kwame', 'npcType' => 'person',
                                               'position' => { 'x' => 3, 'y' => 3 }, 'itemsHeld' => [CARD.deep_dup] }] } } }
    end

    def build(inventory: [])
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: scenario,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby],
                                                 'encounteredNPCs' => %w[kwame], 'inventory' => inventory })
    end

    def give
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: 'kwame',
                                                item: CARD.except('giveRequires', 'text') }, as: :json
      response
    end

    def kwame
      get room_game_url(@game, room_id: 'lobby'), as: :json
      response.parsed_body['room']['npcs'].find { |n| n['id'] == 'kwame' }
    end

    test 'without the slip the text is withheld and a forged give is refused' do
      build
      held = kwame['itemsHeld'].find { |i| i['id'] == 'lodge_kwame_menon_card' }
      assert held['textWithheld']
      assert_nil held['text']
      assert_response :success
      give
      assert_response :unprocessable_entity
      assert_includes response.body, "Item not found in scenario"
      assert_not_includes Array(@game.reload.player_state['inventory']).map { |i| i['id'] }, 'lodge_kwame_menon_card'
    end

    test 'holding the slip lets the give through with the dealt text' do
      build(inventory: [TICKET.deep_dup])
      give
      assert_response :success
      assert_includes response.body, TEXT
    end

    test 'after the slip is removed a forged give is refused again' do
      build(inventory: [TICKET.deep_dup])
      state = @game.reload.player_state.deep_dup
      state['inventory'] = []
      @game.update!(player_state: state)
      give
      assert_response :unprocessable_entity
      assert_includes response.body, "Item not found in scenario"
    end

    # Wiring in the real eh_lodge scenario (R1 m8): the synthetic cases above prove the mechanism, this proves the ids.
    test 'the real eh_lodge scenario gates lodge_kwame_menon_card on holding lodge_bar_tab_slip, and that item is takeable in a room' do
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
      npcs = data['rooms'].values.flat_map { |r| r['npcs'] || [] }
      held = npcs.find { |n| n['id'] == 'ded_l_barman' }['itemsHeld'].find { |i| i['id'] == 'lodge_kwame_menon_card' }
      assert_equal 'lodge_bar_tab_slip', held.dig('giveRequires', 'holding')
      objects = data['rooms'].values.flat_map { |r| r['objects'] || [] }
      need = objects.find { |o| o['id'] == 'lodge_bar_tab_slip' }
      assert need, 'the item the give needs is not placed in any room'
      assert need['takeable']
    end
  end
end
