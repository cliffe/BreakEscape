require 'test_helper'

module BreakEscape
  # EH signature slice 8: Gwen's cloakroom printout is gated on the player holding the cloakroom ticket. The text is
  # withheld until then, a forged give is refused as "not found", and once the ticket trigger has taken the ticket
  # away the give is refused again.
  class LodgeHatchGiveGateTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    TICKET = { 'type' => 'checklist', 'id' => 'lodge_cloak_ticket', 'name' => 'Cloakroom ticket' }.freeze
    TEXT = 'Printed from the forum app: a sale notice by Delphine Oduya, posted under a handle, on the Below board.'.freeze
    PRINTOUT = { 'type' => 'notes', 'id' => 'lodge_hatch_printout', 'name' => 'Forum printout', 'takeable' => true,
                 'readable' => true, 'text' => TEXT, 'giveRequires' => { 'holding' => 'lodge_cloak_ticket' } }.freeze

    def scenario
      { 'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [],
                                  'npcs' => [{ 'id' => 'gwen', 'displayName' => 'Gwen', 'npcType' => 'person',
                                               'position' => { 'x' => 3, 'y' => 3 }, 'itemsHeld' => [PRINTOUT.deep_dup] }] } } }
    end

    def build(inventory: [])
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: scenario,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby],
                                                 'encounteredNPCs' => %w[gwen], 'inventory' => inventory })
    end

    def give
      post inventory_game_url(@game), params: { action_type: 'add', source_npc_id: 'gwen',
                                                item: PRINTOUT.except('giveRequires', 'text') }, as: :json
      response
    end

    def gwen
      get room_game_url(@game, room_id: 'lobby'), as: :json
      response.parsed_body['room']['npcs'].find { |n| n['id'] == 'gwen' }
    end

    test 'without the ticket the text is withheld and a forged give is refused' do
      build
      held = gwen['itemsHeld'].find { |i| i['id'] == 'lodge_hatch_printout' }
      assert held['textWithheld']
      assert_nil held['text']
      assert_response :success
      give
      assert_response :unprocessable_entity
      assert_includes response.body, "Item not found in scenario"
      assert_not_includes Array(@game.reload.player_state['inventory']).map { |i| i['id'] }, 'lodge_hatch_printout'
    end

    test 'holding the ticket lets the give through with the dealt text' do
      build(inventory: [TICKET.deep_dup])
      give
      assert_response :success
      assert_includes response.body, TEXT
    end

    test 'after the ticket is removed a forged give is refused again' do
      build(inventory: [TICKET.deep_dup])
      state = @game.reload.player_state.deep_dup
      state['inventory'] = []
      @game.update!(player_state: state)
      give
      assert_response :unprocessable_entity
      assert_includes response.body, "Item not found in scenario"
    end

    # Wiring in the real eh_lodge scenario (R1 m8): the synthetic cases above prove the mechanism, this proves the ids.
    test 'the real eh_lodge scenario gates lodge_hatch_printout on holding lodge_cloak_ticket, and that item is takeable in a room' do
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
      npcs = data['rooms'].values.flat_map { |r| r['npcs'] || [] }
      held = npcs.find { |n| n['id'] == 'ded_l_steward' }['itemsHeld'].find { |i| i['id'] == 'lodge_hatch_printout' }
      assert_equal 'lodge_cloak_ticket', held.dig('giveRequires', 'holding')
      objects = data['rooms'].values.flat_map { |r| r['objects'] || [] }
      need = objects.find { |o| o['id'] == 'lodge_cloak_ticket' }
      assert need, 'the item the give needs is not placed in any room'
      assert need['takeable']
    end
  end
end
