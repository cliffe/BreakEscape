# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # Signature tricks slice 7 (eh_lodge), on the real path: POST /clone_card with the start copier, then the door log
  # unlocks with the copy. A client-added copier, or Siobhan not yet met, is refused and the door log stays shut.
  class LodgeSiobhanCloneControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    CARD = 'lodge_secretary_card'
    LOG = 'lodge_door_log'

    def build(inventory: nil, met: true)
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      player_state = { 'currentRoom' => 'lodge_office', 'unlockedRooms' => %w[lodge_hall lodge_office],
                       'encounteredNPCs' => met ? ['ded_l_secretary'] : [] }
      player_state['inventory'] = inventory if inventory
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data, player_state: inventory ? player_state : {})
      return if inventory

      # The copier is in the con artist's kit. A role is picked before play.
      assert_equal :ok, @game.choose_player_role!('con_artist')[:status]
      @game.player_state.merge!(player_state)
      @game.save!
    end

    def clone_badge
      post clone_card_game_url(@game), params: { card_id: CARD, npc_id: 'ded_l_secretary' }, as: :json
    end

    def open_log
      post unlock_game_url(@game), params: { targetType: 'object', targetId: LOG, method: 'rfid', card_ids: [CARD] }, as: :json
    end

    test 'the start copier records Siobhan\'s badge and the door log opens with the copy' do
      build
      clone_badge
      assert_response :success
      assert_equal true, response.parsed_body['recorded']
      open_log
      assert_response :success
      assert_equal true, response.parsed_body['success']
    end

    test 'without the clone the badge id alone does not open the door log' do
      build
      open_log
      assert_response :unprocessable_entity
    end

    test 'a client-added copier is refused and the door log stays shut' do
      build(inventory: [{ 'type' => 'rfid_cloner', 'name' => 'Card copier', 'clientAdded' => true }])
      clone_badge
      assert_response :forbidden
      open_log
      assert_response :unprocessable_entity
    end

    # Gap B: her room is reached, so a dropped room-GET met write is repaired at the clone (the same
    # record GET /ink makes); an NPC in an unreached room is still refused (encounter_repair_test.rb)
    test 'before Siobhan has a met record, the clone in her reached room records her and the door log opens' do
      build(met: false)
      clone_badge
      assert_response :success
      assert_includes @game.reload.player_state['encounteredNPCs'], 'ded_l_secretary'
      open_log
      assert_response :success
    end
  end
end
