require 'test_helper'

module BreakEscape
  # E-NP over the wire: a hand-made lockpick POST at a warded lock is a 403 not_pickable;
  # the same POST with the right key opens it.
  class WardedLockUnlockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      scenario = {
        'startRoom' => 'hall',
        'rooms' => {
          'hall' => {
            'type' => 'room_office', 'locked' => false, 'connections' => { 'north' => 'loft' },
            'objects' => [
              { 'id' => 'warded_box', 'type' => 'safe', 'name' => 'Warded box', 'locked' => true, 'lockType' => 'key',
                'requires' => 'loft_key', 'pickable' => false, 'wardedMessage' => 'Only the key.',
                'contents' => [{ 'type' => 'notes', 'id' => 'inside', 'name' => 'Note', 'takeable' => true }] },
              { 'id' => 'plain_box', 'type' => 'safe', 'name' => 'Plain box', 'locked' => true, 'lockType' => 'key',
                'requires' => 'loft_key',
                'contents' => [{ 'type' => 'notes', 'id' => 'inside2', 'name' => 'Note', 'takeable' => true }] }
            ]
          },
          'loft' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'loft_key',
                      'pickable' => false, 'connections' => { 'south' => 'hall' }, 'objects' => [] }
        }
      }
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario_data: scenario,
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'], 'unlockedObjects' => [],
                        'inventory' => [{ 'type' => 'lockpick', 'name' => 'Lock Pick Kit' },
                                        { 'type' => 'key', 'opens_lock' => 'loft_key', 'name' => 'Loft key' }],
                        'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
                        'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      )
    end

    def unlock(type, id, method)
      post unlock_game_url(@game), params: { targetType: type, targetId: id, method: method }, as: :json
    end

    test 'a forged lockpick POST at a warded door is 403 not_pickable' do
      unlock('door', 'loft', 'lockpick')
      assert_response :forbidden
      assert_equal false, response.parsed_body['success']
      assert_equal 'not_pickable', response.parsed_body['reason']
      assert_equal 'This lock is too fine to pick.', response.parsed_body['message']
      assert_not_includes @game.reload.player_state['unlockedRooms'], 'loft'
    end

    test 'a forged lockpick POST at a warded container is 403 not_pickable with its own line' do
      unlock('object', 'warded_box', 'lockpick')
      assert_response :forbidden
      assert_equal 'not_pickable', response.parsed_body['reason']
      assert_equal 'Only the key.', response.parsed_body['message']
      assert_nil response.parsed_body['contents']
      assert_not_includes @game.reload.player_state['unlockedObjects'], 'warded_box'
    end

    test 'the same POST with the right key opens the warded door and container' do
      unlock('door', 'loft', 'key')
      assert_response :success, response.body
      assert_includes @game.reload.player_state['unlockedRooms'], 'loft'

      unlock('object', 'warded_box', 'key')
      assert_response :success, response.body
      assert_includes @game.reload.player_state['unlockedObjects'], 'warded_box'
    end

    test 'a lockpick POST at an ordinary key lock still opens it' do
      unlock('object', 'plain_box', 'lockpick')
      assert_response :success, response.body
      assert_includes @game.reload.player_state['unlockedObjects'], 'plain_box'
    end
  end
end
