require 'test_helper'

module BreakEscape
  # Collect tasks: the server counts for itself (OBJECTIVE_COLLECT_COUNT_PLAN section 4.3, slice 1a-ii).
  class CollectCountTest < ActiveSupport::TestCase
    REFUSAL = 'Insufficient items collected'.freeze

    def item(id, type: 'doc', group: nil, name: nil)
      i = { 'id' => id, 'type' => type, 'name' => name || id.tr('_', ' '), 'takeable' => true }
      i['collection_group'] = group if group
      i
    end

    def scenario
      {
        'startRoom' => 'lobby',
        'objectives' => [
          { 'aimId' => 'a1', 'title' => 'Collect', 'status' => 'active', 'tasks' => [
            { 'taskId' => 't_group', 'type' => 'collect_items', 'targetGroup' => 'grp', 'targetCount' => 2, 'status' => 'active' },
            { 'taskId' => 't_type', 'type' => 'collect_items', 'targetItems' => ['doc'], 'targetCount' => 2, 'status' => 'active' },
            { 'taskId' => 't_id', 'type' => 'collect_items', 'targetItemIds' => %w[key_a Brass\ Key], 'targetCount' => 2,
              'status' => 'active' },
            { 'taskId' => 't_locked', 'type' => 'collect_items', 'targetItems' => ['gem'], 'targetCount' => 1, 'status' => 'locked' },
            { 'taskId' => 't_reads', 'type' => 'collect_items', 'targetGroup' => 'readfiles', 'targetCount' => 3,
              'status' => 'active' },
            { 'taskId' => 't_wait', 'type' => 'collect_items', 'targetItems' => ['ring'], 'targetCount' => 1, 'status' => 'active' },
            { 'taskId' => 't_wait_vault', 'type' => 'collect_items', 'targetItems' => ['orb'], 'targetCount' => 1,
              'status' => 'active' },
            { 'taskId' => 't_wait_headless', 'type' => 'collect_items', 'targetItems' => ['cog'], 'targetCount' => 1,
              'status' => 'active' }
          ] },
          { 'aimId' => 'a_hidden', 'title' => 'Hidden', 'status' => 'locked',
            'unlockCondition' => { 'aimCompleted' => 'a_never' },
            'tasks' => [{ 'taskId' => 't_open_hidden', 'type' => 'collect_items', 'targetItems' => ['relic'], 'targetCount' => 1,
                          'status' => 'active' }] },
          { 'aimId' => 'a_hidden2', 'title' => 'Hidden 2', 'status' => 'locked',
            'unlockCondition' => { 'aimCompleted' => 'a_never' },
            'tasks' => [{ 'taskId' => 't_locked_hidden', 'type' => 'collect_items', 'targetItems' => ['shard'], 'targetCount' => 1,
                          'status' => 'locked' }] }
        ],
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'objects' => [
            { 'id' => 'cabinet', 'type' => 'filing_cabinet', 'contents' => [
              { 'id' => 'f1', 'type' => 'text_file', 'name' => 'File 1', 'takeable' => false, 'collection_group' => 'readfiles',
                'onRead' => { 'setVariable' => { 'name' => 'read_f1', 'value' => true } } },
              { 'id' => 'f2', 'type' => 'text_file', 'name' => 'File 2', 'takeable' => false, 'collection_group' => 'readfiles',
                'onRead' => { 'setVariable' => { 'name' => 'read_f2', 'value' => true } } }
            ] }
          ], 'npcs' => [
            { 'id' => 'greeter', 'npcType' => 'person', 'displayName' => 'Greeter', 'eventMappings' => [
              { 'eventPattern' => 'objective_task_completed:t_wait', 'targetKnot' => 'done' },
              { 'eventPattern' => 'objective_task_completed:t_other', 'targetKnot' => 'other' },
              { 'eventPattern' => 'objective_aim_completed:a1', 'targetKnot' => 'aim' },
              { 'eventPattern' => 'objective_task_completed:*', 'targetKnot' => 'wild' }
            ] },
            { 'id' => 'caller', 'npcType' => 'phone', 'phoneId' => 'p1', 'displayName' => 'Caller', 'eventMappings' => {
              'objective_task_completed:t_wait' => { 'knot' => 'done' }
            } }
          ] },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'objects' => [], 'npcs' => [
            { 'id' => 'guard', 'npcType' => 'person', 'displayName' => 'Guard', 'eventMappings' => [
              { 'eventPattern' => 'objective_task_completed:t_wait_vault', 'targetKnot' => 'done' }
            ] }
          ] }
        },
        'social' => { 'characters' => { 'ghost' => { 'channels' => { 'email' => 'ghost@x.test' },
                                                     'emailRecord' => { 'displayName' => 'Ghost', 'eventMappings' => [
                                                       { 'eventPattern' => 'objective_task_completed:t_wait_headless',
                                                         'targetKnot' => 'done' }
                                                     ] } } } }
      }
    end

    def build(state = {}, scn = scenario)
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: scn, player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] }.merge(state))
    end

    # A row that already holds objectivesState, as a game does once its objectives have been touched.
    # A take records into the list only on such a row; on a bare row it is recorded when it leaves.
    def build_with_state(state = {})
      build({ 'objectivesState' => { 'aims' => {}, 'tasks' => {}, 'itemCounts' => {} } }.merge(state))
    end

    def task_entry(game, id)
      game.player_state.dig('objectivesState', 'tasks', id)
    end

    def client_task(game, id)
      game.objectives_state_for_client.dig('tasks', id)
    end

    def complete(game, id, data = {})
      game.complete_task!(id, data, trusted: false)
    end

    # ---- the count ----

    test 'group, type and id tasks each count from the inventory, a name listed as an id matches' do
      game = build
      game.add_inventory_item!(item('g1', type: 'x', group: 'grp'))
      game.add_inventory_item!(item('g2', type: 'x', group: 'grp'))
      game.add_inventory_item!(item('d1'))
      game.add_inventory_item!(item('d2'))
      game.add_inventory_item!(item('key_a', type: 'key'))
      game.add_inventory_item!(item('k2', type: 'key', name: 'Brass Key'))
      %w[t_group t_type t_id].each { |id| assert complete(game, id)[:success], id }
    end

    test 'a group task does not match an item outside the group, and a type task not another type' do
      game = build
      game.add_inventory_item!(item('g1', type: 'doc', group: 'other'))
      game.add_inventory_item!(item('g2', type: 'doc'))
      assert_equal REFUSAL, complete(game, 't_group')[:error]
      assert_equal 2, game.send(:server_collect_count, game.send(:find_task_in_scenario, 't_type'))
    end

    test 'a locked task counts, and a matching start item counts' do
      game = build_with_state
      game.add_inventory_item!(item('gem1', type: 'gem'))
      assert_equal ['gem1'], task_entry(game, 't_locked')['collected']
      assert_equal 1, game.send(:server_collect_count, game.send(:find_task_in_scenario, 't_locked'))
      held = build('inventory' => [item('start_doc'), item('start_doc2')])
      assert_equal 2, client_task(held, 't_type')['progress']
    end

    test 'completion with the items held and currentCount absent, 0 or wrong succeeds' do
      [{}, { currentCount: 0 }, { currentCount: 'junk' }, { 'currentCount' => -4 }].each do |data|
        game = build
        game.add_inventory_item!(item('d1'))
        game.add_inventory_item!(item('d2'))
        assert complete(game, 't_type', data)[:success], data.inspect
      end
    end

    test 'a claim keyed by symbol or by string reads the same, and only an Integer counts' do
      game = build
      task = game.send(:find_task_in_scenario, 't_reads')
      assert_nil game.send(:collect_refusal, task, { currentCount: 3 })
      assert_nil game.send(:collect_refusal, task, { 'currentCount' => 3 })
      assert_equal REFUSAL, game.send(:collect_refusal, task, { currentCount: '3' })[:error]
      assert_equal REFUSAL, game.send(:collect_refusal, task, { currentCount: 3.0 })[:error]
      assert_equal REFUSAL, game.send(:collect_refusal, task, nil)[:error]
    end

    test 'claimed at target but short is the evidence refusal, short and not claimed is the plain one' do
      game = build
      refusal = complete(game, 't_type', { currentCount: 2 })
      assert_equal({ success: false, error: 'Not yet', reason: 'evidence', retryable: true }, refusal)
      assert_equal REFUSAL, complete(game, 't_type', { currentCount: 1 })[:error]
      assert_equal REFUSAL, complete(game, 't_type')[:error]
      assert_nil task_entry(game, 't_type')
    end

    test 'a task that counts reads trusts the claim, and no other does' do
      game = build
      assert complete(game, 't_reads', { currentCount: 3 })[:success]
      assert_equal 'Not yet', complete(game, 't_group', { currentCount: 2 })[:error]
    end

    test 'order: refused, then the add, then completion succeeds' do
      game = build
      assert_equal 'Not yet', complete(game, 't_type', { currentCount: 2 })[:error]
      game.add_inventory_item!(item('d1'))
      game.add_inventory_item!(item('d2'))
      assert complete(game, 't_type', { currentCount: 2 })[:success]
    end

    test 'an item used up still counts, and one dropped and taken again counts once' do
      game = build
      game.add_inventory_item!(item('d1'))
      game.add_inventory_item!(item('d2'))
      game.remove_inventory_item!('d1')
      game.remove_inventory_item!('d2')
      game.add_inventory_item!(item('d2'))
      assert_equal %w[d1 d2], task_entry(game, 't_type')['collected']
      assert_equal 2, game.send(:server_collect_count, game.send(:find_task_in_scenario, 't_type'))
      assert complete(game, 't_type')[:success]
    end

    test 'an item held before the list existed and dropped afterwards still counts' do
      game = build('inventory' => [item('old1'), item('old2')])
      assert_nil task_entry(game, 't_type'), 'an old save has no list'
      game.remove_inventory_item!('old1')
      game.remove_inventory_item!(nil, item('old2'))
      assert_equal %w[old1 old2], task_entry(game, 't_type')['collected']
      assert complete(game, 't_type')[:success]
    end

    test 'the notepad, a decor cup, a dispensed item and a client-forged item never match' do
      game = build
      task = game.send(:find_task_in_scenario, 't_type')
      [{ 'id' => 'n', 'type' => 'notepad' }, item('c').merge('decor' => true), item('dd').merge('dispensed' => true),
       item('ff').merge('clientAdded' => true), 'junk', nil].each do |bad|
        assert_equal false, game.send(:collect_item_match?, task, bad), bad.inspect
      end
      game.player_state['inventory'] = [item('c').merge('decor' => true), item('ff').merge('clientAdded' => true), 'junk']
      assert_equal 0, game.send(:server_collect_count, task)
    end

    # ---- the list ----

    test 'the list never exceeds targetCount, is gone after completion, skip and reset' do
      game = build_with_state
      4.times { |n| game.add_inventory_item!(item("d#{n}")) }
      assert_equal %w[d0 d1], task_entry(game, 't_type')['collected']
      assert complete(game, 't_type')[:success]
      assert_not task_entry(game, 't_type').key?('collected')

      game.add_inventory_item!(item('gem1', type: 'gem'))
      assert task_entry(game, 't_locked').key?('collected')
      game.skip_task!('t_locked', trusted: true)
      assert_not task_entry(game, 't_locked').key?('collected')

      game.add_inventory_item!(item('r1', type: 'ring'))
      game.reset_player_state!
      assert_nil game.player_state['objectivesState']
      assert_equal 0, client_task(game, 't_wait')&.dig('progress').to_i
      game.scenario_data['objectives'].flat_map { |a| a['tasks'] }.each do |t|
        assert_equal 0, client_task(game, t['taskId'])&.dig('progress').to_i, t['taskId']
      end
    end

    test 'the list survives both unlock paths, a progress write and a flag write on the same entry' do
      game = build_with_state
      game.add_inventory_item!(item('gem1', type: 'gem'))
      game.unlock_objective!('task', 't_locked')
      game.send(:unlock_objective_task!, 't_locked')
      game.update_task_progress!('t_locked', 1)
      game.player_state['objectivesState']['tasks']['t_locked']['submittedFlags'] = ['x']
      game.save!
      assert_equal ['gem1'], task_entry(game.reload, 't_locked')['collected']
    end

    test 'the list is absent from the client copy and the stored state is not changed by reading it' do
      game = build_with_state
      game.add_inventory_item!(item('d1'))
      before = game.player_state['objectivesState'].deep_dup
      copy = game.objectives_state_for_client
      assert_not copy['tasks'].values.any? { |e| e.key?('collected') }
      assert_equal before, game.player_state['objectivesState']
      assert_equal 1, copy.dig('tasks', 't_type', 'progress')
      assert_not game.player_state['objectivesState']['tasks']['t_type'].key?('progress')
    end

    test 'a take on a row with no objectivesState adds none, and the item is recorded when it is dropped' do
      game = build
      game.add_inventory_item!(item('d1'))
      assert_nil game.player_state['objectivesState']
      assert_not game.has_progress?
      assert_equal 1, game.send(:server_collect_count, game.send(:find_task_in_scenario, 't_type'))
      game.remove_inventory_item!('d1')
      assert_equal ['d1'], task_entry(game, 't_type')['collected']
      assert_equal 1, game.send(:server_collect_count, game.send(:find_task_in_scenario, 't_type'))
    end

    test 'an item held from before the list and dropped later still counts, once, and never for a done or skipped task' do
      game = build('inventory' => [item('d1'), item('gem1', type: 'gem')])
      assert_nil game.player_state['objectivesState']
      game.remove_inventory_item!('d1')
      game.remove_inventory_item!('d1')
      assert_equal ['d1'], task_entry(game, 't_type')['collected']
      game.skip_task!('t_locked', trusted: true)
      game.remove_inventory_item!('gem1')
      assert_not task_entry(game, 't_locked').key?('collected')
    end

    test 'dropping an item that matches no collect task creates no objectivesState' do
      game = build('inventory' => [item('plain', type: 'banana')])
      game.remove_inventory_item!('plain')
      assert_nil game.player_state['objectivesState']
    end

    test 'picking up an item that matches no collect task does not create objectivesState' do
      game = build
      assert_not game.has_progress?
      game.add_inventory_item!(item('plain', type: 'banana'))
      assert_nil game.player_state['objectivesState']
      assert_not game.has_progress?
    end

    test 'an old save with items held and no list or state gets derived progress and the row is not written' do
      game = build('inventory' => [item('d1')])
      assert_nil game.player_state['objectivesState']
      assert_equal 1, client_task(game, 't_type')['progress']
      assert_nil game.reload.player_state['objectivesState']
    end

    # ---- derived progress ----

    test 'stored progress too high: a task that does not count reads shows the server count, one that does keeps the max' do
      game = build('inventory' => [item('d1'), item('d2')],
                   'objectivesState' => { 'aims' => {}, 'tasks' => { 't_type' => { 'status' => 'active', 'progress' => 2 },
                                                                     't_reads' => { 'status' => 'active', 'progress' => 2 } } })
      game.player_state['objectivesState']['tasks']['t_type']['progress'] = 3
      assert_equal 2, client_task(game, 't_type')['progress']
      assert_equal 2, client_task(game, 't_reads')['progress']
      game.player_state['objectivesState']['tasks']['t_reads']['progress'] = 9
      assert_equal 3, client_task(game, 't_reads')['progress'], 'capped at the target'
    end

    test 'derived progress is capped and leaves completed and skipped tasks alone' do
      game = build('inventory' => [item('d1'), item('d2'), item('d3')])
      assert_equal 2, client_task(game, 't_type')['progress']
      assert complete(game, 't_type')[:success]
      entry = client_task(game, 't_type')
      assert_equal 'completed', entry['status']
      assert_nil entry['progress']
      game.skip_task!('t_group', trusted: true)
      assert_nil client_task(game, 't_group')['progress']
    end

    test 'aim reveal: a held item for a locked task in a locked aim reveals nothing, for an open task it does' do
      game = build('inventory' => [item('s1', type: 'shard')])
      copy = game.objectives_state_for_client
      assert_nil copy.dig('aims', 'a_hidden2'), 'a locked task must not reveal its aim'
      assert_equal 1, copy.dig('tasks', 't_locked_hidden', 'progress')

      game = build('inventory' => [item('r1', type: 'relic')])
      assert_equal 'active', game.objectives_state_for_client.dig('aims', 'a_hidden', 'status')
    end

    # ---- waitFor ----

    test 'waitFor lists NPCs in reached rooms with an exact task mapping, both mapping forms, and nothing else' do
      game = build('inventory' => [item('r1', type: 'ring')])
      assert_equal %w[greeter caller].sort, client_task(game, 't_wait')['waitFor'].sort
      assert_not game.player_state['objectivesState'].to_s.include?('waitFor')
    end

    test 'waitFor is absent below target, and when the room is not reached (the id appears nowhere)' do
      game = build
      assert_nil client_task(game, 't_wait')
      held = build('inventory' => [item('o1', type: 'orb')])
      copy = held.objectives_state_for_client
      assert_nil copy.dig('tasks', 't_wait_vault', 'waitFor')
      assert_not copy.to_json.include?('guard')
      held.unlock_room!('vault')
      assert_equal ['guard'], client_task(held, 't_wait_vault')['waitFor']
    end

    test 'waitFor leaves out a defeated NPC, a headless record, a locked, completed or skipped task' do
      game = build('inventory' => [item('r1', type: 'ring'), item('c1', type: 'cog'), item('gem1', type: 'gem')])
      game.encounter_npc!('greeter')
      assert game.update_npc_state!('lobby', 'greeter', { 'isKO' => true })
      assert_equal ['caller'], client_task(game, 't_wait')['waitFor']
      assert_nil client_task(game, 't_wait_headless')['waitFor'], 'a headless record registers before game_loaded'
      assert_nil client_task(game, 't_locked')['waitFor']
      assert complete(game, 't_wait')[:success]
      assert_nil client_task(game, 't_wait')['waitFor']
    end

    test 'waitFor leaves out an NPC removed from the scene, so a reload is not stalled for good' do
      game = build('inventory' => [item('r1', type: 'ring')])
      game.remove_npc_from_scene!('lobby', 'greeter')
      assert_equal ['caller'], client_task(game, 't_wait')['waitFor']
    end

    test 'waitFor ignores a wildcard, an aim event and another task id' do
      game = build('inventory' => [item('g1', type: 'x', group: 'grp'), item('g2', type: 'x', group: 'grp')])
      assert_nil client_task(game, 't_group')['waitFor']
    end

    test 'a room reached only as the synced currentRoom is not reached for waitFor' do
      game = build('currentRoom' => 'vault', 'inventory' => [item('o1', type: 'orb')])
      assert_nil client_task(game, 't_wait_vault')['waitFor']
    end

    test 'a locked collect task opened by a met story gate in the copy gets waitFor like an open one' do
      scn = scenario
      scn['objectives'] << { 'aimId' => 'a_story', 'title' => 'Story', 'status' => 'locked',
                             'unlockCondition' => { 'globalVariable' => 'story_open' },
                             'tasks' => [{ 'taskId' => 't_story', 'type' => 'collect_items', 'targetItems' => ['ring'],
                                           'targetCount' => 1, 'status' => 'locked' }] }
      scn['rooms']['lobby']['npcs'].first['eventMappings'] <<
        { 'eventPattern' => 'objective_task_completed:t_story', 'targetKnot' => 'story' }
      closed = build({ 'inventory' => [item('r1', type: 'ring')] }, scn)
      assert_nil client_task(closed, 't_story')&.dig('waitFor')
      game = build({ 'inventory' => [item('r1', type: 'ring')], 'globalVariables' => { 'story_open' => true } }, scn)
      copy = client_task(game, 't_story')
      assert_equal 'active', copy['status']
      assert_equal 1, copy['progress']
      assert_equal ['greeter'], copy['waitFor']
      assert_not game.player_state['objectivesState'].to_s.include?('waitFor')
    end

    test 'the collected list never appears in the score breakdown' do
      game = build_with_state
      game.add_inventory_item!(item('d1'))
      assert_equal ['d1'], task_entry(game, 't_type')['collected']
      assert_not game.score_breakdown.to_json.include?('collected')
    end

    test 'a client-written waitFor or collected key in stored state is never served' do
      game = build('objectivesState' => { 'aims' => {}, 'tasks' => { 't_type' => { 'status' => 'active', 'collected' => %w[a b c],
                                                                                   'waitFor' => ['evil'] } } })
      copy = game.objectives_state_for_client
      assert_not copy.to_json.include?('evil')
      assert_not copy['tasks']['t_type'].key?('collected')
    end
  end
end
