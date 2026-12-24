require 'test_helper'

module BreakEscape
  # After a reload, an object's lock is marked open from unlockedObjects. The place match
  # (`<room>_<type>_<place>`) counts the list left after items are taken, so it must not run for an
  # object with an id: safe 2, moved up one by a taken memo, would answer to safe 1's stamped id,
  # be served open with its contents, and lose its lock screen.
  class ReloadLockPlaceTest < ActiveSupport::TestCase
    ROOM = 'vault'.freeze

    def safe(name, code, extra = {})
      { 'type' => 'safe', 'name' => name, 'locked' => true, 'lockType' => 'pin', 'requires' => code,
        'contents' => [{ 'type' => 'notes4', 'name' => "#{name} receipt", 'takeable' => true,
                         'text' => "Zqinside #{name}" }] }.merge(extra)
    end

    def scenario(first: safe('Safe A', '2468'), second: safe('Safe B', '1357'))
      memo = { 'type' => 'notes1', 'name' => 'Memo', 'takeable' => true, 'text' => 'Rota' }
      { 'startRoom' => ROOM,
        'rooms' => { ROOM => { 'type' => 'room_office', 'connections' => {}, 'objects' => [memo, first, second] } } }
    end

    def build(data = scenario)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: data, player_state: { 'unlockedRooms' => [ROOM] }
      )
    end

    def take_memo!(game, memo_id = "#{ROOM}_notes1_0")
      game.player_state['room_states'] = {
        ROOM => { 'objects_added' => [], 'objects_removed' => [memo_id], 'object_states' => {}, 'npc_states' => {} }
      }
      game.save!
    end

    # A fresh copy of the row, as a reload reads it
    def reloaded_room(game)
      Game.find(game.id).filtered_room_data(ROOM)
    end

    def object(room, name)
      room['objects'].find { |o| o['name'] == name }
    end

    def assert_shut(obj, name)
      assert_equal true, obj['locked'], "#{name} was never solved and is served open"
      refute obj.key?('contents'), "#{name} was never solved and its contents ship"
      assert_equal true, obj['hasContents']
    end

    test 'an unsolved safe stays locked, contents withheld, when a taken item moves it up' do
      game = build
      assert game.validate_unlock('object', "#{ROOM}_safe_1", '2468', 'pin')
      game.unlock_object!("#{ROOM}_safe_1")
      take_memo!(game)

      room = reloaded_room(game)
      assert_equal %W[#{ROOM}_safe_1 #{ROOM}_safe_2], (room['objects'].map { |o| o['id'] })
      assert_shut object(room, 'Safe B'), 'Safe B'
      refute_match(/Zqinside Safe B/, room.to_json)

      fresh = Game.find(game.id)
      refute fresh.validate_unlock('object', "#{ROOM}_safe_2", nil, 'unlocked')
      refute fresh.validate_unlock('object', "#{ROOM}_safe_2", '2468', 'pin')
      assert fresh.validate_unlock('object', "#{ROOM}_safe_2", '1357', 'pin')
    end

    test 'the solved safe is still served open with its contents, item taken or not' do
      game = build
      game.unlock_object!("#{ROOM}_safe_1")
      assert_equal false, object(reloaded_room(game), 'Safe A')['locked']
      take_memo!(game)
      solved = object(reloaded_room(game), 'Safe A')
      assert_equal false, solved['locked']
      assert_equal ['Safe A receipt'], (solved['contents'].map { |c| c['name'] })
    end

    test 'an unsolved lock with an authored id is not opened by its place either' do
      game = build(scenario(second: safe('Safe B', '1357', 'id' => 'own_id')))
      game.unlock_object!("#{ROOM}_safe_1")
      take_memo!(game)
      assert_shut object(reloaded_room(game), 'Safe B'), 'Safe B'
    end

    test 'an unlock stored by name still opens that object' do
      game = build
      game.unlock_object!('Safe B')
      room = reloaded_room(game)
      assert_equal false, object(room, 'Safe B')['locked']
      assert_shut object(room, 'Safe A'), 'Safe A'
    end

    # A save from before the ids were stamped: its objects have none, and its unlocks were stored
    # by place. It keeps the old match.
    test 'an old save whose objects have no ids still opens by place' do
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: scenario, player_state: { 'unlockedRooms' => [ROOM] })
      game.save!
      game.update_columns(scenario_data: scenario)
      assert(Game.find(game.id).scenario_data['rooms'][ROOM]['objects'].none? { |o| o.key?('id') })
      game = Game.find(game.id)
      game.unlock_object!("#{ROOM}_safe_1")
      room = reloaded_room(game)
      assert_equal false, object(room, 'Safe A')['locked']
      assert_equal ['Safe A receipt'], (object(room, 'Safe A')['contents'].map { |c| c['name'] })
      assert_shut object(room, 'Safe B'), 'Safe B'
    end
  end
end
