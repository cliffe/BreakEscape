require 'test_helper'

module BreakEscape
  # The closing scene record __scene_open (npc-manager.js resumeForcedScene) is checked in merge_global_variables!
  class SceneRecordTest < ActiveSupport::TestCase
    DEBRIEF = {
      'eventPattern' => 'global_variable_changed:mission_done',
      'conversationMode' => 'person-chat', 'onceOnly' => true,
      'disableClose' => true, 'endingCheck' => true, 'targetKnot' => 'start'
    }.freeze

    setup do
      npcs = [
        { 'id' => 'debrief', 'npcType' => 'person',
          'eventMappings' => [{ 'eventPattern' => 'room_entered:office', 'onceOnly' => true, 'completeTask' => 'hear' }, DEBRIEF] },
        { 'id' => 'reopener', 'npcType' => 'person',
          'eventMappings' => [DEBRIEF, { 'eventPattern' => 'room_entered:office', 'conversationMode' => 'person-chat' }] },
        { 'id' => 'hashform', 'npcType' => 'person',
          'eventMappings' => { 'room_entered:office' => 'hello', 'global_variable_changed:mission_done' => DEBRIEF.except('eventPattern') } }
      ]
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'office', 'rooms' => { 'office' => { 'connections' => {}, 'npcs' => npcs } } },
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'], 'globalVariables' => {} }
      )
    end

    def record(npc_id = 'debrief', index = 1, pattern = DEBRIEF['eventPattern'])
      { 'npcId' => npc_id, 'eventPattern' => pattern, 'handlerIndex' => index, 'at' => 1_766_500_000_000 }
    end

    def stored
      @game.player_state['globalVariables']
    end

    test 'a record naming a qualifying mapping is kept, array or hash form' do
      @game.merge_global_variables!('__scene_open' => record.symbolize_keys)
      assert_equal record, stored['__scene_open']
      @game.merge_global_variables!('__scene_open' => record('hashform', 1))
      assert_equal record('hashform', 1), stored['__scene_open']
    end

    test 'a refused record is skipped and the rest of the sync is stored' do
      [
        'not a hash',
        record.merge('extra' => 1),
        record.except('at'),
        record.merge('npcId' => 'x' * 65),
        record.merge('handlerIndex' => 10_000),
        record.merge('handlerIndex' => '1'),
        record('debrief', 0, 'room_entered:office'),  # not a closing scene
        record('debrief', 1, 'other_pattern'),        # pattern does not match the index
        record('nobody'),
        record('reopener', 0)                         # the NPC reopens its own scene
      ].each_with_index do |bad, i|
        @game.merge_global_variables!('__scene_open' => bad, 'other' => i)
        refute stored.key?('__scene_open'), "refused #{bad.inspect}"
        assert_equal i, stored['other']
      end
    end

    test 'a clear (null) is always taken, also once the mission is concluded' do
      @game.merge_global_variables!('__scene_open' => record)
      @game.mission_concluded_at = Time.current
      @game.merge_global_variables!('__scene_open' => nil)
      refute stored.key?('__scene_open')
    end

    test 'once concluded a new or changed record is refused and a resend of the stored one is kept' do
      @game.merge_global_variables!('__scene_open' => record)
      @game.mission_concluded_at = Time.current
      @game.merge_global_variables!('__scene_open' => record.merge('at' => 1))
      assert_equal record, stored['__scene_open']
      @game.merge_global_variables!('__scene_open' => record, 'other' => 2)
      assert_equal record, stored['__scene_open']
      assert_equal 2, stored['other']

      @game.merge_global_variables!('__scene_open' => nil)
      @game.merge_global_variables!('__scene_open' => record)
      refute stored.key?('__scene_open')
    end

    test 'a restarted run of a concluded mission takes a record again, until it concludes too' do
      @game.mission_concluded_at = Time.current
      @game.player_state[Game::RUN_RESTARTED_KEY] = true
      @game.merge_global_variables!('__scene_open' => record)
      assert_equal record, stored['__scene_open']

      @game.merge_global_variables!('__scene_open' => nil)
      @game.player_state[Game::RUN_RESTARTED_KEY] = false
      @game.merge_global_variables!('__scene_open' => record)
      refute stored.key?('__scene_open')
    end
  end
end
