require 'test_helper'

module BreakEscape
  # S4b over POST /unlock: an object in a locked room the player has not opened gets the same
  # status and body as an invented id (no pips, no caseMismatch); opening the room restores the
  # normal answer; a door into the room still gets its pips.
  class UnlockUnreachedRoomControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: @player,
        scenario_data: {
          'startRoom' => 'reception',
          'rooms' => {
            'reception' => { 'type' => 'room_reception', 'locked' => false,
                             'connections' => { 'north' => 'office' }, 'objects' => [] },
            'office' => {
              'type' => 'office', 'locked' => true, 'lockType' => 'pin', 'requires' => '1234',
              'connections' => { 'south' => 'reception' },
              'objects' => [
                { 'id' => 'office_safe', 'type' => 'safe', 'name' => 'Office safe',
                  'locked' => true, 'lockType' => 'pin', 'requires' => '0417' },
                { 'id' => 'office_laptop', 'type' => 'laptop', 'name' => 'Laptop',
                  'locked' => true, 'lockType' => 'password', 'requires' => 'CascadeWindow19' }
              ]
            }
          }
        },
        player_state: {
          'currentRoom' => 'reception', 'unlockedRooms' => %w[reception], 'unlockedObjects' => [],
          'inventory' => [{ 'type' => 'pin-cracker', 'id' => 'pin_cracker', 'name' => 'PIN Cracker' }],
          'encounteredNPCs' => [], 'globalVariables' => {}
        }
      )
    end

    def answer(target_type, target_id, attempt, method)
      post unlock_game_url(@game), params: { targetType: target_type, targetId: target_id, attempt: attempt, method: method }
      [@response.status, JSON.parse(@response.body)]
    end

    test 'a PIN on an object in an unopened room answers exactly as an invented id' do
      invented = answer('object', 'no_such_safe', '1234', 'pin')
      hidden = answer('object', 'office_safe', '1234', 'pin')

      assert_equal 422, invented.first
      assert_equal invented, hidden
      assert_nil hidden.last['feedback']
      assert_equal invented, answer('object', 'office_safe', '0417', 'pin'), 'the right PIN is refused too'
    end

    test 'a near-miss password on an object in an unopened room gets no case hint' do
      invented = answer('object', 'no_such_laptop', 'cascadewindow19', 'password')
      hidden = answer('object', 'office_laptop', 'cascadewindow19', 'password')

      assert_equal invented, hidden
      assert_nil hidden.last['caseMismatch']
    end

    test 'once the room is opened the object gets pips and the case hint' do
      @game.player_state['unlockedRooms'] = %w[reception office]
      @game.save!

      status, body = answer('object', 'office_safe', '1234', 'pin')
      assert_equal 422, status
      assert_equal({ 'rightPlace' => 0, 'rightNumber' => 2 }, body['feedback'])

      _status, body = answer('object', 'office_laptop', 'cascadewindow19', 'password')
      assert_equal true, body['caseMismatch']
    end

    test 'the door into the unopened room still answers with pips, and opens' do
      status, body = answer('door', 'office', '1243', 'pin')
      assert_equal 422, status
      assert_equal({ 'rightPlace' => 2, 'rightNumber' => 2 }, body['feedback'])

      status, body = answer('door', 'office', '1234', 'pin')
      assert_equal 200, status
      assert_equal true, body['success']
    end
  end
end
