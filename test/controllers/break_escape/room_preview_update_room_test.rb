require 'test_helper'
require_relative '../../support/room_preview_scenario'

module BreakEscape
  # Room preload slice S1: update_room admission for a previewed room (ROOM_PRELOAD_PLAN 3.5). Only
  # carry_object and put_down_object are admitted, and the model's NPC and reach bounds still bind.
  class RoomPreviewUpdateRoomTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def scenario(opt_in: true)
      s = RoomPreviewScenario.chain(opt_in: opt_in)
      s['rooms']['corridor']['objects'] << RoomPreviewScenario::MUG.merge('id' => 'corridor_mugs', 'name' => 'Corridor Mugs')
      s['rooms']['annexe']['objects'] << RoomPreviewScenario::MUG.merge('id' => 'annexe_mugs', 'name' => 'Annexe Mugs')
      s
    end

    def build(opt_in: true)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario(opt_in: opt_in),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => %w[office] }
      )
    end

    def act(type, room, data, extra = {})
      post update_room_game_url(@game), params: { roomId: room, actionType: type, data: data }.merge(extra), as: :json
    end

    def snapshot
      @game.reload
      [@game.player_state.deep_dup, @game.updated_at]
    end

    test 'carry_object from an adjacent previewed room is admitted for the needs NPC' do
      build
      act('carry_object', 'corridor', { npcId: 'pat', itemId: 'corridor_mugs' })
      assert_response :success
      assert_equal 'corridor_mugs', @game.reload.player_state.dig('npcCarry', 'pat', 'itemId')
      refute_includes @game.player_state['unlockedRooms'], 'corridor', 'admission does not promote'
    end

    test 'carry_object stays bound to the NPC and to reach: a stranger, a far room and a non-carriable are refused' do
      build
      act('carry_object', 'corridor', { npcId: 'lee', itemId: 'corridor_mugs' })
      assert_response :unprocessable_entity, 'lee has no needs block'
      act('carry_object', 'annexe', { npcId: 'pat', itemId: 'annexe_mugs' })
      assert_response :unprocessable_entity, 'annexe is two rooms from pat'
      act('carry_object', 'corridor', { npcId: 'pat', itemId: 'corridor_safe' })
      assert_response :unprocessable_entity, 'a locked container is not carriable'
      assert_nil @game.reload.player_state['npcCarry']&.dig('pat')
    end

    test 'put_down_object into an adjacent previewed room is admitted; two rooms from the pick-up is refused' do
      build
      act('carry_object', 'office', { npcId: 'pat', itemId: 'office_mugs' })
      assert_response :success
      act('put_down_object', 'annexe', { npcId: 'pat', itemId: 'office_mugs', position: { px: 100, py: 200 } })
      assert_response :unprocessable_entity, 'annexe is not adjacent to the pick-up room'
      assert_equal 'office_mugs', @game.reload.player_state.dig('npcCarry', 'pat', 'itemId')

      act('put_down_object', 'corridor', { npcId: 'pat', itemId: 'office_mugs', position: { px: 100, py: 200 } })
      assert_response :success
      assert_nil @game.reload.player_state.dig('npcCarry', 'pat')
      assert_includes JSON.generate(@game.player_state.dig('room_states', 'corridor', 'objects_added')), 'office_mugs'
      refute_includes @game.player_state['unlockedRooms'], 'corridor'
    end

    test 'put_down_object by an NPC that carries nothing is refused in a previewed room' do
      build
      act('put_down_object', 'corridor', { npcId: 'pat', itemId: 'office_mugs' })
      assert_response :unprocessable_entity
    end

    test 'the other actions keep room_unlocked?: add_object with sourceNpcId and the five others are 403' do
      build
      before = snapshot
      act('add_object', 'corridor', { type: 'notes', id: 'forged', name: 'Forged' }, sourceNpcId: 'pat', sourceType: 'npc_drop')
      assert_response :forbidden
      act('remove_object', 'corridor', { id: 'corridor_board' })
      assert_response :forbidden
      act('update_object_state', 'corridor', { objectId: 'corridor_board', stateChanges: { opened: true } })
      assert_response :forbidden
      act('update_npc_state', 'annexe', { npcId: 'lee', stateChanges: { isKO: true } })
      assert_response :forbidden
      act('ko_drop_carried', 'corridor', { npcId: 'pat', itemId: 'office_mugs', position: { px: 1, py: 1 } })
      assert_response :forbidden
      act('remove_npc_from_scene', 'annexe', { npcId: 'lee' })
      assert_response :forbidden
      assert_equal before, snapshot
    end

    test 'a room that is not previewable is 403 for carry and put down, as today' do
      build
      %w[store beyond stepper].each do |room|
        act('carry_object', room, { npcId: 'pat', itemId: 'office_mugs' })
        assert_response :forbidden, room
        act('put_down_object', room, { npcId: 'pat', itemId: 'office_mugs' })
        assert_response :forbidden, room
      end
    end

    test 'default off: carry and put down in an unpromoted room are 403 on a scenario without roomPreload' do
      build(opt_in: false)
      act('carry_object', 'corridor', { npcId: 'pat', itemId: 'corridor_mugs' })
      assert_response :forbidden
      act('put_down_object', 'corridor', { npcId: 'pat', itemId: 'office_mugs' })
      assert_response :forbidden
    end
  end
end
