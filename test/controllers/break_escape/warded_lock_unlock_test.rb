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
                'contents' => [{ 'type' => 'notes', 'id' => 'inside2', 'name' => 'Note', 'takeable' => true }] },
              { 'id' => 'outer_chest', 'type' => 'safe', 'name' => 'Outer chest', 'locked' => true, 'lockType' => 'pin',
                'requires' => '9999',
                'contents' => [{ 'id' => 'nested_warded', 'type' => 'safe', 'name' => 'Nested', 'locked' => true,
                                 'lockType' => 'key', 'requires' => 'loft_key', 'pickable' => false,
                                 'wardedMessage' => 'Nested secret line.' }] },
              { 'id' => 'sign_in_pc', 'type' => 'pc', 'name' => 'PC', 'locked' => true, 'lockType' => 'login',
                'contents' => [{ 'id' => 'pc_warded', 'type' => 'safe', 'name' => 'Under PC', 'locked' => true,
                                'lockType' => 'key', 'requires' => 'loft_key', 'pickable' => false,
                                'wardedMessage' => 'PC secret line.' }] }
            ]
          },
          'route_room' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '1',
                            'connections' => {},
                            'objects' => [{ 'id' => 'route_warded', 'type' => 'safe', 'name' => 'Route box', 'locked' => true,
                                            'lockType' => 'key', 'requires' => 'loft_key', 'pickable' => false,
                                            'wardedMessage' => 'Route secret line.' }] },
          'cellar' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '2',
                        'connections' => {},
                        'objects' => [{ 'id' => 'cellar_warded', 'type' => 'safe', 'name' => 'Cellar box', 'locked' => true,
                                        'lockType' => 'key', 'requires' => 'loft_key', 'pickable' => false,
                                        'wardedMessage' => 'Cellar secret line.' }] },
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

    # Review R4 m1: a reason only for an object the player has already been shown
    def assert_answers_as_invented(id, secret)
      unlock('object', 'no_such_object_at_all', 'lockpick')
      invented = [response.status, response.parsed_body]
      unlock('object', id, 'lockpick')
      assert_not_equal 'not_pickable', response.parsed_body['reason'], id
      assert_not_includes response.body, secret
      assert_equal invented, [response.status, response.parsed_body], "#{id} answers as an invented id"
    end

    test 'a warded object inside a locked container answers as an invented id' do
      assert_answers_as_invented('nested_warded', 'Nested secret line.')
    end

    test 'a warded object under a sign-in PC with no session answers as an invented id' do
      assert_answers_as_invented('pc_warded', 'PC secret line.')
    end

    test 'a warded object in an unpromoted route room answers as an invented id' do
      @game.player_state['npcRouteRooms'] = ['route_room']
      @game.save!
      assert_answers_as_invented('route_warded', 'Route secret line.')
      assert_not_includes @game.reload.player_state['unlockedObjects'], 'route_warded'
    end

    test 'a warded object in a locked room not yet opened answers as an invented id, then not_pickable once open' do
      assert_answers_as_invented('cellar_warded', 'Cellar secret line.')
      @game.player_state['unlockedRooms'] << 'cellar'
      @game.save!
      unlock('object', 'cellar_warded', 'lockpick')
      assert_response :forbidden
      assert_equal 'not_pickable', response.parsed_body['reason']
      assert_includes response.body, 'Cellar secret line.'
    end

    # S4b merge check (R2-m1): the unreached-room refusal in the controller runs before the warded
    # reason is even computed, so no wardedMessage can leak from an unreached room, whatever the
    # model-side scope guard in warded_lockpick_refusal does.
    test 'the S4b unreached-room refusal wins before the warded reason is ever asked' do
      asked = []
      original = Game.instance_method(:warded_lockpick_refusal)
      Game.send(:define_method, :warded_lockpick_refusal) { |*args| asked << args; original.bind(self).call(*args) }
      begin
        unlock('object', 'cellar_warded', 'lockpick')
      ensure
        Game.send(:define_method, :warded_lockpick_refusal, original)
      end
      assert_empty asked
      assert_not_equal 'not_pickable', response.parsed_body['reason']
      assert_not_includes response.body, 'Cellar secret line.'
    end

    test 'the nested warded object is refused with its reason once the container above is open' do
      @game.player_state['unlockedObjects'] << 'outer_chest'
      @game.save!
      unlock('object', 'nested_warded', 'lockpick')
      assert_response :forbidden
      assert_equal 'not_pickable', response.parsed_body['reason']
    end
  end
end
