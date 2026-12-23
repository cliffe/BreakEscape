require 'test_helper'

# State that has to survive a page reload (approval log m03 item 6, D5):
# aims opened by unlockCondition, aims/tasks opened by ink tags or
# eventMappings, the RFID cloner's saved cards, and NPC-local ink variables.
# Driven over HTTP because the client only sees what the endpoints return.
module BreakEscape
  class ReloadPersistenceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PLAYER_STATE = {
      'currentRoom' => 'lobby',
      'unlockedRooms' => ['lobby'],
      'unlockedObjects' => [],
      'inventory' => [],
      'encounteredNPCs' => [],
      'globalVariables' => {},
      'notes' => [],
      'health' => 100,
      'objectivesState' => { 'tasks' => {}, 'aims' => {} }
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)

      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # =========================================================================
    # Aim statuses on load
    # =========================================================================

    test 'an aim opened by aimCompleted comes back active, not locked' do
      game = create_game(aims: { 'first' => 'completed' })

      aims = scenario_json(game).dig('objectivesState', 'aims')

      assert_equal 'active', aims.dig('second', 'status'),
                   'The client opens this aim when first completes but never tells the server'
      assert_equal 'completed', aims.dig('first', 'status')
    end

    test 'an aim waiting on its condition stays locked' do
      game = create_game(aims: {})

      aims = scenario_json(game).dig('objectivesState', 'aims')

      assert_nil aims['second'], 'Unmet unlockCondition must not reveal the aim'
      assert_nil aims['both']
    end

    test 'aimsCompleted needs every listed aim' do
      partial = create_game(aims: { 'first' => 'completed' })
      assert_nil scenario_json(partial).dig('objectivesState', 'aims', 'both')

      full = create_game(aims: { 'first' => 'completed', 'second' => 'completed' })
      assert_equal 'active', scenario_json(full).dig('objectivesState', 'aims', 'both', 'status')
    end

    test 'a locked aim with no unlockCondition comes back active once a task is done' do
      game = create_game(tasks: { 'hidden_task' => 'completed' })

      assert_equal 'active', scenario_json(game).dig('objectivesState', 'aims', 'hidden', 'status')
    end

    test 'a task done early reveals its aim although the aimCompleted condition is unmet' do
      game = create_game(tasks: { 'second_task' => 'completed' })

      aim = scenario_json(game).dig('objectivesState', 'aims', 'second')
      assert_equal 'active', aim['status'],
                   'Matches revealAimForTask: the player sees the aim they are making progress on'
      assert_equal true, aim['revealedEarly'], 'The client still runs unlockAim once first completes'
    end

    test 'an aim revealed by a task once its condition is met is not marked early' do
      game = create_game(aims: { 'first' => 'completed' }, tasks: { 'second_task' => 'completed' })

      aim = scenario_json(game).dig('objectivesState', 'aims', 'second')
      assert_equal 'active', aim['status']
      assert_nil aim['revealedEarly']
    end

    test 'aimsCompleted gives way to a task done early too' do
      game = create_game(aims: { 'first' => 'completed' }, tasks: { 'both_task' => 'completed' })

      assert_equal 'active', scenario_json(game).dig('objectivesState', 'aims', 'both', 'status')
    end

    test 'partial progress on a task reveals its aim' do
      game = create_game
      game.player_state['objectivesState']['tasks']['second_task'] = { 'progress' => 1 }
      game.save!

      assert_equal 'active', scenario_json(game).dig('objectivesState', 'aims', 'second', 'status')
    end

    test 'a task unlocked by ink reveals its aim; an authored-active task with no record does not' do
      unlocked = create_game(tasks: { 'locked_task' => 'active' })
      assert_equal 'active', scenario_json(unlocked).dig('objectivesState', 'aims', 'hidden', 'status')

      untouched = create_game(tasks: { 'second_task' => 'active' })
      assert_nil scenario_json(untouched).dig('objectivesState', 'aims', 'second'),
                 'An active status on a task authored active is not progress'
    end

    test 'a stored aim status is never overridden by the derivation' do
      game = create_game(aims: { 'second' => 'completed' }, tasks: { 'second_task' => 'completed' })

      assert_equal 'completed', scenario_json(game).dig('objectivesState', 'aims', 'second', 'status')
    end

    test 'a story gate (globalVariable) keeps the aim hidden through early progress until the global is set' do
      unset = create_game(tasks: { 'gated_task' => 'completed' })
      assert_nil scenario_json(unset).dig('objectivesState', 'aims', 'gated')

      set = create_game(tasks: { 'gated_task' => 'completed' }, globals: { 'gate_open' => true })
      assert_equal 'active', scenario_json(set).dig('objectivesState', 'aims', 'gated', 'status')
    end

    # E-1 (2026-10-05): every mission sets a story-gate global in the same beat
    # as the #unlock_aim / unlockAim that opens the aim, so a met gate on load
    # means the aim was opened, even if the persistUnlock POST was lost.
    test 'a met story gate opens its aim on load with no task progress' do
      game = create_game(globals: { 'gate_open' => true })

      aim = scenario_json(game).dig('objectivesState', 'aims', 'gated')
      assert_equal 'active', aim['status'], 'Reload must derive the unlock from the saved globals'
      assert_nil aim['revealedEarly'], 'The gate is met, so unlockAim has no work left'
    end

    test 'an unmet story gate keeps its aim hidden on load' do
      %w[unset false].each do |variant|
        globals = variant == 'unset' ? {} : { 'gate_open' => false }
        game = create_game(globals: globals)
        assert_nil scenario_json(game).dig('objectivesState', 'aims', 'gated'), "gate_open #{variant}"
      end
    end

    test 'a story gate with equals needs that exact value' do
      wrong = create_game(globals: { 'phase' => 'day' })
      assert_nil scenario_json(wrong).dig('objectivesState', 'aims', 'phased')

      right = create_game(globals: { 'phase' => 'night' })
      assert_equal 'active', scenario_json(right).dig('objectivesState', 'aims', 'phased', 'status')
    end

    test 'a met story gate opens the first task when it is authored locked, as unlockAim does' do
      game = create_game(globals: { 'phase' => 'night' })
      tasks = scenario_json(game).dig('objectivesState', 'tasks')

      assert_equal 'active', tasks.dig('phased_task', 'status')
      assert_nil tasks['phased_task_2'], 'Only the first task opens'
      assert_nil game.reload.player_state.dig('objectivesState', 'tasks', 'phased_task'),
                 'Derived on read, never written'
    end

    test 'a met story gate leaves a recorded first task alone' do
      game = create_game(globals: { 'phase' => 'night' }, tasks: { 'phased_task' => 'completed' })

      assert_equal 'completed', scenario_json(game).dig('objectivesState', 'tasks', 'phased_task', 'status')
    end

    test 'a met story gate does not override a stored aim status' do
      game = create_game(globals: { 'gate_open' => true }, aims: { 'gated' => 'completed' })

      assert_equal 'completed', scenario_json(game).dig('objectivesState', 'aims', 'gated', 'status')
    end

    test 'globals do not open aims with aimCompleted conditions or none' do
      game = create_game(globals: { 'gate_open' => true, 'phase' => 'night' })
      aims = scenario_json(game).dig('objectivesState', 'aims')

      assert_nil aims['second']
      assert_nil aims['both']
      assert_nil aims['hidden']
    end

    test 'derivation does not change the stored state' do
      game = create_game(aims: { 'first' => 'completed' })
      scenario_json(game)

      assert_nil game.reload.player_state.dig('objectivesState', 'aims', 'second')
    end

    test 'the objectives endpoint reports the same derived state' do
      game = create_game(aims: { 'first' => 'completed' })

      get objectives_game_url(game)

      assert_response :success
      assert_equal 'active', response.parsed_body.dig('state', 'aims', 'second', 'status')
    end

    # =========================================================================
    # Unlocks from ink tags and eventMappings
    # =========================================================================

    test 'an ink-unlocked aim is recorded and survives a reload' do
      game = create_game

      post unlock_objective_game_url(game), params: { kind: 'aim', objective_id: 'hidden' }, as: :json

      assert_response :success
      assert_equal 'active', game.reload.player_state.dig('objectivesState', 'aims', 'hidden', 'status')
      assert_equal 'active', scenario_json(game).dig('objectivesState', 'aims', 'hidden', 'status')
    end

    test 'an ink-unlocked task is recorded' do
      game = create_game

      post unlock_objective_game_url(game), params: { kind: 'task', objective_id: 'locked_task' }, as: :json

      assert_response :success
      assert_equal 'active', game.reload.player_state.dig('objectivesState', 'tasks', 'locked_task', 'status')
    end

    test 'unlocking never reopens a completed aim' do
      game = create_game(aims: { 'first' => 'completed' })

      post unlock_objective_game_url(game), params: { kind: 'aim', objective_id: 'first' }, as: :json

      assert_response :success
      assert_equal 'completed', game.reload.player_state.dig('objectivesState', 'aims', 'first', 'status')
    end

    test 'unlocking an unknown objective is refused' do
      game = create_game

      post unlock_objective_game_url(game), params: { kind: 'aim', objective_id: 'nope' }, as: :json
      assert_response :unprocessable_entity

      post unlock_objective_game_url(game), params: { kind: 'room', objective_id: 'first' }, as: :json
      assert_response :unprocessable_entity
    end

    # =========================================================================
    # Skipped tasks (sis01 tidy round F2): closed off by the story, shown as
    # skipped, never counted as completed, and not blocking their aim
    # =========================================================================

    test 'a skipped task is recorded, survives a reload and is not counted as completed' do
      game = create_game

      post skip_task_game_url(game, task_id: 'hidden_task'), as: :json

      assert_response :success
      assert_equal 'skipped', response.parsed_body['status']
      game.reload
      assert_equal 'skipped', game.player_state.dig('objectivesState', 'tasks', 'hidden_task', 'status')
      assert game.player_state.dig('objectivesState', 'tasks', 'hidden_task', 'skippedAt').present?
      assert_equal 0, game.tasks_completed.to_i
      assert_equal 'skipped', scenario_json(game).dig('objectivesState', 'tasks', 'hidden_task', 'status')
    end

    test 'a skipped task lets its aim complete, with the gap costing the task share of the score' do
      game = create_game

      post skip_task_game_url(game, task_id: 'first_task'), as: :json

      assert_response :success
      game.reload
      assert_equal 'completed', game.player_state.dig('objectivesState', 'aims', 'first', 'status')
      assert_equal 1, game.objectives_completed
      assert_equal 0, game.tasks_completed.to_i
      assert_in_delta (1.0 / game.total_aims) * 30, game.calculate_task_score, 0.001,
                      'aim share only: the skipped task earns nothing'
      assert_equal 'active', scenario_json(game).dig('objectivesState', 'aims', 'second', 'status'),
                   'the aim it opens comes back active'
    end

    test 'skipping leaves a completed task alone; repeating a skip changes nothing' do
      game = create_game(tasks: { 'first_task' => 'completed' })

      post skip_task_game_url(game, task_id: 'first_task'), as: :json
      assert_response :success
      assert_equal 'completed', game.reload.player_state.dig('objectivesState', 'tasks', 'first_task', 'status')

      post skip_task_game_url(game, task_id: 'hidden_task'), as: :json
      at = game.reload.player_state.dig('objectivesState', 'tasks', 'hidden_task', 'skippedAt')
      post skip_task_game_url(game, task_id: 'hidden_task'), as: :json
      assert_response :success
      assert_equal at, game.reload.player_state.dig('objectivesState', 'tasks', 'hidden_task', 'skippedAt')
      assert_equal 0, game.objectives_completed.to_i, 'hidden still has an open task'
    end

    test 'a skipped task can still be completed, and then counts' do
      game = create_game
      post skip_task_game_url(game, task_id: 'hidden_task'), as: :json

      post complete_task_game_url(game, task_id: 'hidden_task'), as: :json

      assert_response :success
      game.reload
      assert_equal 'completed', game.player_state.dig('objectivesState', 'tasks', 'hidden_task', 'status')
      assert_equal 1, game.tasks_completed
    end

    test 'skipping an unknown task is refused' do
      game = create_game

      post skip_task_game_url(game, task_id: 'nope'), as: :json

      assert_response :unprocessable_entity
    end

    test 'a skipped task never meets concludeRequires.tasksCompleted' do
      game = create_game
      aim = { 'concludeRequires' => { 'tasksCompleted' => ['hidden_task'] } }
      game.player_state['objectivesState']['tasks']['hidden_task'] = { 'status' => 'skipped' }

      assert_equal ['task:hidden_task'], game.unmet_conclude_requirements(aim)
    end

    # =========================================================================
    # show_scenario_brief "once" (sis01 tidy round F3)
    # =========================================================================

    test 'the Mission Brief shown flag is recorded by sync_state and returned on load' do
      game = create_game
      assert_nil scenario_json(game)['scenarioBriefShown'], 'not shown yet on a new game'

      put sync_state_game_url(game), params: { scenarioBriefShown: false }, as: :json
      assert_nil game.reload.player_state['scenarioBriefShown'], 'false never sets it'

      put sync_state_game_url(game), params: { scenarioBriefShown: true }, as: :json
      assert_response :success
      assert_equal true, game.reload.player_state['scenarioBriefShown']
      assert_equal true, scenario_json(game)['scenarioBriefShown']

      put sync_state_game_url(game), params: { scenarioBriefShown: false }, as: :json
      assert_equal true, game.reload.player_state['scenarioBriefShown'], 'never cleared by a sync'
    end

    # =========================================================================
    # RFID cloner saved cards
    # =========================================================================

    CARD = {
      'name' => 'Executive Keycard', 'card_id' => 'victoria_keycard',
      'rfid_protocol' => 'EM4100', 'rfid_hex' => '0A1B2C3D4E',
      'rfid_data' => { 'uid' => '0A1B2C3D4E' }, 'timestamp' => 1_700_000_000_000
    }.freeze

    # update_saved_cards is now a filtered merge (SYNC_DELTAS_PLAN 5.4): only a card whose
    # card_id names a serverClones key (a recorded copy) is added, the rfid_data is kept, and
    # it comes back on load.
    test 'update_saved_cards adds a recorded card and it comes back on load' do
      game = create_game(inventory: [{ 'type' => 'rfid_cloner', 'name' => 'RFID Cloner', 'id' => 'cloner' }])
      game.player_state['serverClones'] = { 'victoria_keycard' => { 'source' => { 'npc' => 'v' }, 'uidOnly' => false } }
      game.save!

      post inventory_game_url(game), params: { action_type: 'update_saved_cards', saved_cards: [CARD] }, as: :json

      assert_response :success
      cloner = scenario_json(game)['playerInventory'].find { |i| i['type'] == 'rfid_cloner' }
      assert_equal ['victoria_keycard'], cloner['saved_cards'].map { |c| c['card_id'] }
      assert_equal '0A1B2C3D4E', cloner['saved_cards'].first.dig('rfid_data', 'uid')
    end

    # The merge keeps stored cards, adds a recorded incoming one and drops an unrecorded one.
    test 'update_saved_cards keeps stored cards, adds a recorded one and drops an unrecorded one' do
      game = create_game(inventory: [{ 'type' => 'rfid_cloner', 'name' => 'RFID Cloner',
                                       'saved_cards' => [CARD] }])
      game.player_state['serverClones'] = { 'guard_badge' => { 'source' => { 'npc' => 'g' }, 'uidOnly' => false } }
      game.save!
      guard = CARD.merge('card_id' => 'guard_badge', 'name' => 'Guard Badge')
      stranger = CARD.merge('card_id' => 'unrecorded_x', 'name' => 'Stranger')

      post inventory_game_url(game),
           params: { action_type: 'update_saved_cards', saved_cards: [CARD, guard, stranger] }, as: :json

      assert_response :success
      assert_equal %w[victoria_keycard guard_badge],
                   game.reload.player_state['inventory'].first['saved_cards'].map { |c| c['card_id'] }
    end

    test 'saving cards without a cloner is refused' do
      game = create_game

      post inventory_game_url(game), params: { action_type: 'update_saved_cards', saved_cards: [CARD] }, as: :json

      assert_response :unprocessable_entity
    end

    test 'more cards than the cloner holds is refused' do
      game = create_game(inventory: [{ 'type' => 'rfid_cloner', 'name' => 'RFID Cloner' }])
      cards = Array.new(Game::MAX_SAVED_CARDS + 1) { |i| CARD.merge('card_id' => "c#{i}") }

      post inventory_game_url(game), params: { action_type: 'update_saved_cards', saved_cards: cards }, as: :json

      assert_response :unprocessable_entity
      assert_nil game.reload.player_state['inventory'].first['saved_cards']
    end

    # =========================================================================
    # NPC-local ink variables
    # =========================================================================

    test 'NPC ink variables sync, merge per NPC and come back on load' do
      game = create_game

      put sync_state_game_url(game),
          params: { npcInkVariables: { 'victoria' => { 'recruitment_discussed' => true, 'trust' => 2 },
                                       'guard' => { 'player_warned' => false } } },
          as: :json
      assert_response :success

      put sync_state_game_url(game),
          params: { npcInkVariables: { 'victoria' => { 'recruitment_discussed' => true, 'trust' => 3 } } },
          as: :json
      assert_response :success

      saved = scenario_json(game)['savedNpcInkVariables']
      assert_equal({ 'recruitment_discussed' => true, 'trust' => 3 }, saved['victoria'])
      assert_equal({ 'player_warned' => false }, saved['guard'], 'An NPC not in this sync keeps its variables')
    end

    test 'only scalar ink variables are kept' do
      game = create_game

      put sync_state_game_url(game),
          params: { npcInkVariables: { 'victoria' => { 'met' => true, 'name' => 'V', 'list' => { 'a' => 1 } } } },
          as: :json

      assert_response :success
      assert_equal({ 'met' => true, 'name' => 'V' }, game.reload.player_state.dig('npcInkVariables', 'victoria'))
    end

    test 'an oversized ink-variable sync is dropped without losing what was saved' do
      game = create_game

      put sync_state_game_url(game), params: { npcInkVariables: { 'victoria' => { 'met' => true } } }, as: :json
      huge = { 'blob' => 'x' * (Game::MAX_NPC_INK_VARIABLES_BYTES + 1) }
      put sync_state_game_url(game), params: { npcInkVariables: { 'victoria' => huge } }, as: :json

      assert_response :success
      assert_equal({ 'met' => true }, game.reload.player_state.dig('npcInkVariables', 'victoria'))
    end

    test 'a sync without ink variables leaves them alone' do
      game = create_game
      put sync_state_game_url(game), params: { npcInkVariables: { 'victoria' => { 'met' => true } } }, as: :json

      put sync_state_game_url(game), params: { globalVariables: { 'briefing_played' => true } }, as: :json

      assert_response :success
      assert_equal({ 'met' => true }, game.reload.player_state.dig('npcInkVariables', 'victoria'))
      assert_equal true, game.player_state.dig('globalVariables', 'briefing_played')
    end

    # =========================================================================
    # Per-NPC person-chat ink state (npcStoryStates)
    # =========================================================================

    STORY_SAVE = '{"inkSaveVersion":10,"flows":{"DEFAULT_FLOW":{}}}'.freeze
    STORY_HASH = '0123456789abcd'.freeze

    def story_entry(extra = {})
      { 's' => STORY_SAVE, 'h' => STORY_HASH }.merge(extra)
    end

    test 'the bootstrap carries the saved NPC story states' do
      game = create_game
      assert_nil scenario_json(game)['savedNpcStoryStates'], 'nothing saved, nothing sent'

      put sync_state_game_url(game),
          params: { npcStoryStates: { 'ms_chen' => story_entry('k' => 'start', 'x' => true) } }, as: :json
      assert_response :success
      assert_nil response.parsed_body['npcStoryRefused']

      saved = scenario_json(game)['savedNpcStoryStates']
      assert_equal({ 'ms_chen' => story_entry('k' => 'start', 'x' => true) }, saved)
    end

    test 'a one-key story delta leaves the other NPCs alone' do
      game = create_game
      put sync_state_game_url(game),
          params: { npcStoryStates: { 'a' => story_entry, 'b' => story_entry } }, as: :json
      put sync_state_game_url(game),
          params: { npcStoryStates: { 'b' => story_entry('k' => 'later') } }, as: :json
      assert_response :success

      saved = scenario_json(game)['savedNpcStoryStates']
      assert_equal story_entry, saved['a']
      assert_equal story_entry('k' => 'later'), saved['b']
    end

    test 'a sync without story states leaves them alone' do
      game = create_game
      put sync_state_game_url(game), params: { npcStoryStates: { 'a' => story_entry } }, as: :json
      put sync_state_game_url(game), params: { globalVariables: { 'briefing_played' => true } }, as: :json

      assert_response :success
      assert_equal story_entry, game.reload.player_state.dig('npcStoryStates', 'a')
    end

    test 'a nil story entry deletes it and the answer reports no refusal' do
      game = create_game
      put sync_state_game_url(game), params: { npcStoryStates: { 'a' => story_entry, 'b' => story_entry } }, as: :json
      put sync_state_game_url(game), params: { npcStoryStates: { 'a' => nil } }, as: :json

      assert_response :success
      assert_nil response.parsed_body['npcStoryRefused']
      assert_equal %w[b], game.reload.player_state['npcStoryStates'].keys
    end

    test 'a refused story entry comes back in npcStoryRefused and the rest of the batch lands' do
      game = create_game
      put sync_state_game_url(game),
          params: { globalVariables: { 'briefing_played' => true },
                    npcStoryStates: { 'good' => story_entry, 'forged' => story_entry('d' => { 'not_a_global' => [0, 1] }),
                                      'bad_hash' => story_entry('h' => 'NOPE'), '../x' => story_entry } },
          as: :json

      assert_response :success
      assert_equal %w[bad_hash forged], response.parsed_body['npcStoryRefused'].sort
      state = game.reload.player_state
      assert_equal %w[good], state['npcStoryStates'].keys
      assert_equal true, state.dig('globalVariables', 'briefing_played')
    end

    test 'a refused story entry keeps the copy saved before' do
      game = create_game
      put sync_state_game_url(game), params: { npcStoryStates: { 'a' => story_entry('k' => 'old') } }, as: :json
      put sync_state_game_url(game),
          params: { npcStoryStates: { 'a' => story_entry('k' => 'new', 'd' => { 'nope' => [0, 1] }) } }, as: :json

      assert_equal %w[a], response.parsed_body['npcStoryRefused']
      assert_equal 'old', game.reload.player_state.dig('npcStoryStates', 'a', 'k')
    end

    test 'a story entry whose d names a scenario global is kept' do
      game = create_game
      scenario_data = game.scenario_data.merge('globalVariables' => { 'victoria_influence' => 0 })
      game.update!(scenario_data: scenario_data)
      put sync_state_game_url(game),
          params: { npcStoryStates: { 'a' => story_entry('d' => { 'victoria_influence' => [0, 25] }) } }, as: :json

      assert_nil response.parsed_body['npcStoryRefused']
      assert_equal({ 'victoria_influence' => [0, 25] }, game.reload.player_state.dig('npcStoryStates', 'a', 'd'))
    end

    test 'hostile npcStoryStates shapes answer 200 and store nothing (R5)' do
      game = create_game
      deep = 'x'
      60.times { deep = [deep] }
      [nil, 'x', [1, 2], 5, true, { 'a' => deep }, { 'a' => { 's' => deep, 'h' => deep, 'd' => deep } },
       { 'a' => [story_entry] }, { 'a' => story_entry('d' => { 'briefing_played' => deep }) },
       { 'a' => story_entry('d' => { 'briefing_played' => [{ 'x' => 1 }, 1] }) },
       { ('a' * 5000) => story_entry }, { 'a' => 'x' * 300_000 },
       { 'a' => story_entry('s' => %({"inkSaveVersion":10,"flows":{},"p":"#{'x' * 30_000}"})) }].each do |bad|
        put sync_state_game_url(game), params: { npcStoryStates: bad }, as: :json
        assert_response :success, "shape #{bad.inspect[0, 60]}"
        assert_nil game.reload.player_state['npcStoryStates'], "shape #{bad.inspect[0, 60]}: nothing stored"
      end
    end

    # R5 m1 (failing until fixed): Postgres jsonb cannot hold U+0000, so a d string carrying one
    # made the save raise and the whole sync answer 500. It should be refused like any bad d.
    test 'a d string with a NUL character is refused, not a 500 (R5)' do
      game = create_game
      game.update!(scenario_data: game.scenario_data.merge('globalVariables' => { 'victoria_influence' => 0 }))
      put sync_state_game_url(game),
          params: { globalVariables: { 'briefing_played' => true },
                    npcStoryStates: { 'a' => story_entry('d' => { 'victoria_influence' => ["x\u0000", 1] }),
                                      'b' => story_entry } },
          as: :json

      assert_response :success
      assert_equal %w[a], response.parsed_body['npcStoryRefused']
      assert_equal %w[b], game.reload.player_state['npcStoryStates'].keys
    end

    # =========================================================================
    # Fired onceOnly / maxTriggers eventMapping handlers
    # =========================================================================

    test 'fired one-shot handlers sync, keep the larger count and come back on load' do
      game = create_game
      key = 'security_guard_patrol:room_entered:server_room:1'

      put sync_state_game_url(game), params: { triggeredEvents: { key => 1, 'hax:a:0' => 2 } }, as: :json
      assert_response :success
      put sync_state_game_url(game), params: { triggeredEvents: { 'hax:a:0' => 1, 'hax:b:3' => 1 } }, as: :json
      assert_response :success

      saved = scenario_json(game)['savedTriggeredEvents']
      assert_equal({ key => 1, 'hax:a:0' => 2, 'hax:b:3' => 1 }, saved,
                   'A stale lower count from another tab must not lower a saved one')
    end

    test 'bad trigger entries are dropped' do
      game = create_game

      put sync_state_game_url(game),
          params: { triggeredEvents: { 'ok:x:0' => 1, 'zero:x:0' => 0, 'text:x:0' => 'yes', ('k' * 400) => 1 } },
          as: :json

      assert_response :success
      assert_equal({ 'ok:x:0' => 1 }, game.reload.player_state['triggeredEvents'])
    end

    test 'too many trigger keys is refused without losing what was saved' do
      game = create_game
      put sync_state_game_url(game), params: { triggeredEvents: { 'ok:x:0' => 1 } }, as: :json

      flood = (0..Game::MAX_TRIGGERED_EVENTS).to_h { |i| ["n:e:#{i}", 1] }
      put sync_state_game_url(game), params: { triggeredEvents: flood }, as: :json

      assert_response :success
      assert_equal({ 'ok:x:0' => 1 }, game.reload.player_state['triggeredEvents'])
    end

    # =========================================================================
    # Phone threads (E9) and pending timed texts (E12)
    # =========================================================================

    test 'phone threads sync per contact and come back on load' do
      game = create_game
      hax = { 'history' => [{ 'type' => 'npc', 'text' => 'Intro', 'timestamp' => 1, 'read' => true, 'preloaded' => true },
                            { 'type' => 'npc', 'text' => 'Guidance', 'timestamp' => 2, 'read' => false, 'timed' => true }],
              'storyState' => '{"flow":"x"}', 'storyPath' => 'hax.json', 'currentKnot' => 'start',
              'deferredTags' => ['complete_task:x'], 'deferredGlobals' => { 'met_hax' => true } }

      put sync_state_game_url(game),
          params: { phoneState: { 'hax' => hax, 'recruiter' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' }] } } },
          as: :json
      assert_response :success
      put sync_state_game_url(game),
          params: { phoneState: { 'recruiter' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' },
                                                                   { 'type' => 'player', 'text' => 'No.' }] } } },
          as: :json
      assert_response :success

      saved = scenario_json(game)['savedPhoneState']
      assert_equal hax, saved['hax'], 'A contact not in this sync keeps its thread'
      assert_equal %w[Hi No.], saved['recruiter']['history'].map { |m| m['text'] }
    end

    test 'phone thread entries are cleaned and an oversized sync is refused' do
      game = create_game
      put sync_state_game_url(game),
          params: { phoneState: { 'hax' => { 'history' => [{ 'type' => 'npc', 'text' => 'Ok', 'evil' => 'x', 'read' => 'yes' },
                                                           { 'type' => 'npc' }, 'junk'],
                                             'storyState' => { 'not' => 'a string' } } } },
          as: :json
      assert_response :success
      assert_equal({ 'history' => [{ 'type' => 'npc', 'text' => 'Ok' }] },
                   game.reload.player_state.dig('phoneState', 'hax'))

      flood = (0..40).to_h { |i| ["npc#{i}", { 'history' => [{ 'type' => 'npc', 'text' => 'x' * 3999 }] * 5 }] }
      put sync_state_game_url(game), params: { phoneState: flood }, as: :json
      assert_response :success
      assert_equal ['hax'], game.reload.player_state['phoneState'].keys
    end

    test 'a deferred global keeps its preload-time base, only for globals still deferred' do
      game = create_game
      put sync_state_game_url(game),
          params: { phoneState: { 'hax' => { 'history' => [{ 'type' => 'npc', 'text' => 'Intro', 'preloaded' => true }],
                                             'deferredGlobals' => { 'met_hax' => true, 'hax_mood' => 'calm' },
                                             'deferredGlobalsBase' => { 'met_hax' => false, 'hax_mood' => nil,
                                                                        'stray' => 1, 'bad' => { 'x' => 1 } } },
                                  'solo' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' }],
                                              'deferredGlobalsBase' => { 'orphan' => false } } } },
          as: :json
      assert_response :success

      saved = scenario_json(game)['savedPhoneState']
      assert_equal({ 'met_hax' => false, 'hax_mood' => nil }, saved['hax']['deferredGlobalsBase'])
      assert_nil saved['solo']['deferredGlobalsBase'], 'no base without deferred globals'
    end

    test 'pending timed texts replace the saved set and come back on load' do
      game = create_game
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [{ 'id' => 'map:a', 'npcId' => 'hax', 'text' => 'One', 'remainingMs' => 4000,
                                                     'skipIfGlobal' => 'done' }],
                                     'delivered' => ['npc:hax:0'] } },
          as: :json
      assert_response :success
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [{ 'npcId' => 'hax', 'text' => 'Two', 'remainingMs' => -5 },
                                                   { 'npcId' => 'hax' }],
                                     'delivered' => ['npc:hax:0', 'npc:hax:1'] } },
          as: :json
      assert_response :success

      saved = scenario_json(game)['savedTimedMessages']
      assert_equal [{ 'npcId' => 'hax', 'text' => 'Two', 'remainingMs' => 0 }], saved['pending'],
                   'The client sends its whole set; a delivered text drops out'
      assert_equal ['npc:hax:0', 'npc:hax:1'], saved['delivered']
    end

    test 'pending timed conversations keep only an id and a clamped time, and hostile rows are dropped' do
      game = create_game
      max = BreakEscape::Game::MAX_TIMED_MESSAGE_DELAY_MS
      rows = [{ 'id' => 'convw:vic:debrief:0', 'remainingMs' => 4000, 'npcId' => 'evil', 'targetKnot' => 'evil' },
              { 'id' => 'conv:hax:ring_call:0', 'remainingMs' => -5 },
              { 'id' => 'convw:big:0', 'remainingMs' => max * 10 },
              { 'id' => 'convw:vic:debrief:0', 'remainingMs' => 1 },
              { 'id' => 'convw:str:0', 'remainingMs' => '500' },
              { 'id' => 'convw:hash:0', 'remainingMs' => { 'x' => 1 } },
              { 'id' => 'x' * 301, 'remainingMs' => 0 },
              { 'id' => '', 'remainingMs' => 0 },
              { 'remainingMs' => 0 }, { 'id' => 7, 'remainingMs' => 0 }, 'junk', nil]
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [], 'conversations' => rows } },
          as: :json
      assert_response :success

      saved = scenario_json(game)['savedTimedMessages']
      assert_equal [{ 'id' => 'convw:vic:debrief:0', 'remainingMs' => 4000 },
                    { 'id' => 'conv:hax:ring_call:0', 'remainingMs' => 0 },
                    { 'id' => 'convw:big:0', 'remainingMs' => max }], saved['conversations']

      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [], 'conversations' => 'not a list' } }, as: :json
      assert_response :success
      assert_nil scenario_json(game)['savedTimedMessages']['conversations'], 'stored only when any'

      flood = (0..250).map { |i| { 'id' => "convw:n:#{i}", 'remainingMs' => 0 } }
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [], 'conversations' => flood } }, as: :json
      assert_response :success
      assert_equal BreakEscape::Game::MAX_TIMED_MESSAGES, scenario_json(game)['savedTimedMessages']['conversations'].length
    end

    test 'pending timed texts keep holdWhileGlobal only as a string, capped at 200 characters' do
      game = create_game
      base = { 'npcId' => 'hax', 'text' => 'Hi', 'remainingMs' => 1000 }
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [
            base.merge('id' => 'map:a', 'holdWhileGlobal' => 'hax_jammed'),
            base.merge('id' => 'map:b', 'holdWhileGlobal' => true),
            base.merge('id' => 'map:c', 'holdWhileGlobal' => 'x' * 300),
            base.merge('id' => 'map:d')
          ], 'delivered' => [] } },
          as: :json
      assert_response :success

      by_id = scenario_json(game)['savedTimedMessages']['pending'].index_by { |m| m['id'] }
      assert_equal 'hax_jammed', by_id['map:a']['holdWhileGlobal']
      assert_not by_id['map:b'].key?('holdWhileGlobal'), 'a non-string value is dropped'
      assert_equal 200, by_id['map:c']['holdWhileGlobal'].length
      assert_not by_id['map:d'].key?('holdWhileGlobal')
    end

    test 'pending timed texts keep waitUntilIdle, maxWaitMs and deliverWhileTalking only when well formed' do
      game = create_game
      base = { 'npcId' => 'hax', 'text' => 'Hi', 'remainingMs' => 1000 }
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [
            base.merge('id' => 'map:a', 'waitUntilIdle' => true, 'maxWaitMs' => 30_000),
            base.merge('id' => 'map:b', 'waitUntilIdle' => true),
            base.merge('id' => 'map:c', 'waitUntilIdle' => 'yes', 'maxWaitMs' => 5000),
            base.merge('id' => 'map:d', 'maxWaitMs' => 5000),
            base.merge('id' => 'map:e', 'waitUntilIdle' => true, 'maxWaitMs' => 10**12),
            base.merge('id' => 'map:f', 'waitUntilIdle' => true, 'maxWaitMs' => '5000'),
            base.merge('id' => 'map:g', 'deliverWhileTalking' => true),
            base.merge('id' => 'map:h', 'deliverWhileTalking' => 'yes')
          ], 'delivered' => [] } },
          as: :json
      assert_response :success

      by_id = scenario_json(game)['savedTimedMessages']['pending'].index_by { |m| m['id'] }
      pick = ->(id) { by_id[id].slice('waitUntilIdle', 'maxWaitMs', 'deliverWhileTalking') }
      assert_equal({ 'waitUntilIdle' => true, 'maxWaitMs' => 30_000 }, pick.call('map:a'))
      assert_equal({ 'waitUntilIdle' => true }, pick.call('map:b'))
      assert_equal({}, pick.call('map:c'), 'a non-true flag drops both keys')
      assert_equal({}, pick.call('map:d'), 'no maxWaitMs without the flag')
      assert_equal({ 'waitUntilIdle' => true, 'maxWaitMs' => 86_400_000 }, pick.call('map:e'))
      assert_equal({ 'waitUntilIdle' => true }, pick.call('map:f'), 'a string maxWaitMs is dropped')
      assert_equal({ 'deliverWhileTalking' => true }, pick.call('map:g'))
      assert_equal({}, pick.call('map:h'))
    end

    test 'held holdWhileGlobal mappings round-trip with the timed texts' do
      game = create_game
      row = { 'npcId' => 'hax', 'eventPattern' => 'global_variable_changed:gallery_open', 'handlerIndex' => 198,
              'global' => 'hax_jammed', 'heldAtElapsedMs' => 12_345, 'eventData' => { 'value' => true, 'name' => 'gallery_open' } }
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [], 'held' => [row] } }, as: :json
      assert_response :success
      assert_equal [row], scenario_json(game)['savedTimedMessages']['held']

      # The client sends `held` only when it changed: a timed-texts body without it keeps the stored rows
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => ['npc:x:1'] } }, as: :json
      assert_response :success
      saved = scenario_json(game)['savedTimedMessages']
      assert_equal [row], saved['held'], 'held kept when the body leaves it out'
      assert_equal ['npc:x:1'], saved['delivered']

      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [], 'held' => [] } }, as: :json
      assert_response :success
      assert_not scenario_json(game)['savedTimedMessages'].key?('held'), 'no held key once nothing is held'
    end

    # The fixture is a live hold as the client exports it (test/js/jam-hold-persist.test.mjs P17, which also
    # restores and releases this same data): export -> sanitiser -> bootstrap as one chain.
    test 'held mappings: the client export fixture comes back from the bootstrap unchanged' do
      game = create_game
      fixture = JSON.parse(File.read(Rails.root.join('../../test/js/fixtures/jam_hold_round_trip.json')))
      timed = fixture.fetch('timedMessages')
      put sync_state_game_url(game), params: { timedMessages: timed }, as: :json
      assert_response :success
      assert_equal timed, scenario_json(game)['savedTimedMessages']
    end

    test 'held mappings: hostile input is dropped or clamped' do
      game = create_game
      ok = { 'npcId' => 'hax', 'eventPattern' => 'e', 'handlerIndex' => 1, 'global' => 'hax_jammed', 'heldAtElapsedMs' => 5 }
      rows = [
        ok.merge('npcId' => 'n0'),
        ok.merge('npcId' => 7),
        ok.merge('npcId' => 'x' * 101),
        ok.merge('npcId' => ''),
        ok.merge('eventPattern' => 'e' * 201),
        ok.merge('eventPattern' => { 'a' => 1 }),
        ok.merge('handlerIndex' => -1),
        ok.merge('handlerIndex' => 10_001),
        ok.merge('handlerIndex' => '3'),
        ok.merge('handlerIndex' => 1.5),
        ok.merge('global' => 'a;b'),
        ok.merge('global' => '../x'),
        ok.merge('global' => ''),
        ok.merge('global' => 'g' * 101),
        ok.merge('heldAtElapsedMs' => '5'),
        ok.merge('npcId' => 'neg', 'heldAtElapsedMs' => -50),
        ok.merge('npcId' => 'huge', 'heldAtElapsedMs' => 10**15),
        ok.merge('npcId' => 'data', 'eventData' => {
          'value' => true, 'n' => 2.5, 's' => 'short', 'long' => 'y' * 201, 'nested' => { 'a' => 1 },
          'list' => [1, 2], 'nil' => nil, 'k' * 101 => 1, '_endingConfirmed' => true, '_reconcile' => 'x'
        }),
        ok.merge('npcId' => 'many', 'eventData' => (1..30).to_h { |i| ["k#{i}", i] }),
        ok.merge('npcId' => 'scalar', 'eventData' => 'nope'),
        'junk', nil, [1]
      ]
      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [], 'held' => rows } }, as: :json
      assert_response :success

      held = scenario_json(game)['savedTimedMessages']['held']
      by_npc = held.index_by { |h| h['npcId'] }
      assert_equal %w[n0 neg huge data many scalar], held.map { |h| h['npcId'] }, 'every malformed row is dropped'
      assert_equal 0, by_npc['neg']['heldAtElapsedMs']
      assert_equal 7 * 86_400_000, by_npc['huge']['heldAtElapsedMs']
      assert_equal({ 'value' => true, 'n' => 2.5, 's' => 'short' }, by_npc['data']['eventData'])
      assert_equal 20, by_npc['many']['eventData'].size
      assert_equal({}, by_npc['scalar']['eventData'])

      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [],
                                     'held' => (1..60).map { |i| ok.merge('npcId' => "n#{i}") } } }, as: :json
      assert_response :success
      assert_equal 50, scenario_json(game)['savedTimedMessages']['held'].size

      put sync_state_game_url(game),
          params: { timedMessages: { 'pending' => [], 'delivered' => [], 'held' => 'not a list' } }, as: :json
      assert_response :success
      assert_not scenario_json(game)['savedTimedMessages'].key?('held')
    end

    # =========================================================================
    # Game clock and scenario timers (D14), NPC visibility (N2)
    # =========================================================================

    test 'the game clock and timer state sync, only move forward, and come back on load' do
      game = create_game

      put sync_state_game_url(game), params: { scenarioClock: {
        elapsedMs: 1_404_000,
        timers: { elapsedMs: 1_404_000, fired: ['bed4_1'], cancelled: [], started: { 'bed2' => 60_000 } }
      } }, as: :json
      assert_response :success

      # A delayed older sync (from before the timer fired) can't wind anything back
      put sync_state_game_url(game), params: { scenarioClock: {
        elapsedMs: 1_000_000,
        timers: { fired: [], cancelled: ['ico'], started: { 'bed2' => 10_000 } }
      } }, as: :json
      assert_response :success

      clock = scenario_json(game)['savedScenarioClock']
      assert_equal 1_404_000, clock['elapsedMs']
      assert_equal 1_404_000, clock['timers']['elapsedMs']
      assert_nil clock['changeLog']
      assert_equal %w[bed4_1], clock['timers']['fired']
      assert_equal %w[ico], clock['timers']['cancelled']
      assert_equal({ 'bed2' => 60_000 }, clock['timers']['started'])
    end

    test 'a timer that has fired drops its running time; bad clock entries are dropped' do
      game = create_game
      put sync_state_game_url(game), params: { scenarioClock: {
        elapsedMs: 5000, timers: { fired: [], started: { 'bed2' => 4000 } }
      } }, as: :json
      put sync_state_game_url(game), params: { scenarioClock: {
        elapsedMs: 'lots',
        changeLog: [{ k: 'ignored', v: 1, t: 5 }],
        timers: { fired: ['bed2', 42], started: { 'x' => -5 } }
      } }, as: :json
      assert_response :success

      clock = game.reload.player_state['scenarioClock']
      assert_equal 5000, clock['elapsedMs']
      assert_nil clock['changeLog'], 'there is no general change log any more'
      assert_equal %w[bed2], clock['timers']['fired']
      assert_equal({}, clock['timers']['started'])
    end

    test 'gameClock anchors reached are saved, the first record wins, bad ones are dropped (7.5f)' do
      game = create_game
      put sync_state_game_url(game), params: { scenarioClock: {
        elapsedMs: 600_000, anchors: { '0' => { atMs: 540_000, gameSec: 72_600 } }
      } }, as: :json
      put sync_state_game_url(game), params: { scenarioClock: {
        elapsedMs: 700_000,
        anchors: { '0' => { atMs: 690_000, gameSec: 80_000 }, '1' => { atMs: 650_000, gameSec: 75_000 },
                   'x' => { atMs: 1, gameSec: 1 }, '2' => { atMs: 'soon', gameSec: 1 } }
      } }, as: :json
      assert_response :success

      clock = scenario_json(game)['savedScenarioClock']
      assert_equal 700_000, clock['elapsedMs']
      assert_equal({ '0' => { 'atMs' => 540_000, 'gameSec' => 72_600 }, '1' => { 'atMs' => 650_000, 'gameSec' => 75_000 } },
                   clock['anchors'])
    end

    test 'command board log: earliest stamp wins, settled entries kept, sent only with a board' do
      game = create_game
      put sync_state_game_url(game), params: { commandBoardLog: [{ id: 'ncsc_notified', t: 42_000 }, { id: 'pump_dose_error_caught', t: -1 }] }, as: :json
      put sync_state_game_url(game), params: { commandBoardLog: [{ id: 'ncsc_notified', t: 99_000 }, { id: 'bad', t: 'x' }, { id: 'siem', t: 50_000 }] }, as: :json
      assert_response :success

      assert_equal [{ 'id' => 'pump_dose_error_caught', 't' => -1 }, { 'id' => 'ncsc_notified', 't' => 42_000 }, { 'id' => 'siem', 't' => 50_000 }],
                   game.reload.player_state['commandBoardLog']
      json = scenario_json(game)
      assert_nil json['commandBoard'], 'no board in this scenario'
      assert_nil json['savedCommandBoardLog']

      game.scenario_data['rooms']['lobby']['objects'] = [{ 'type' => 'command_board', 'id' => 'command_board' }]
      game.save!
      json = scenario_json(game)
      assert_equal({}, json['commandBoard'])
      assert_equal 3, json['savedCommandBoardLog'].length
    end

    test 'NPC visibility syncs, the latest value wins, and it comes back on load' do
      game = create_game
      put sync_state_game_url(game), params: { npcVisibility: { 'hamza' => true, 'priya' => false } }, as: :json
      put sync_state_game_url(game), params: { npcVisibility: { 'priya' => true, 'bad' => 'yes' } }, as: :json
      assert_response :success

      assert_equal({ 'hamza' => true, 'priya' => true }, scenario_json(game)['savedNpcVisibility'])
    end

    test 'update_npc_state accepts isVisible (it used to be dropped and the update refused)' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'hamza', 'npcType' => 'person' }]
      game.save!

      post update_room_game_url(game), params: {
        roomId: 'lobby', actionType: 'update_npc_state',
        data: { npcId: 'hamza', stateChanges: { isVisible: true } }
      }, as: :json

      assert_response :success
      assert_equal true, game.reload.player_state.dig('room_states', 'lobby', 'npc_states', 'hamza', 'isVisible')
    end

    # A cross-room walk-out moves the client's npc.roomId to the room she walked to. The client now
    # names her scenario room in the hide sync (npc-behavior.js scenarioRoomOf); the server still
    # refuses any room that does not list her, and any NPC id the scenario does not have.
    test 'update_npc_state hides an NPC under her scenario room, and refuses the room she walked to' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'hamza', 'npcType' => 'person' }]
      game.scenario_data['rooms']['reception'] = { 'type' => 'room_reception', 'connections' => { 'north' => 'lobby' }, 'objects' => [] }
      game.player_state['unlockedRooms'] = %w[lobby reception]
      game.save!

      post update_room_game_url(game), params: {
        roomId: 'lobby', actionType: 'update_npc_state', data: { npcId: 'hamza', stateChanges: { isVisible: false } }
      }, as: :json
      assert_response :success
      assert_equal false, game.reload.player_state.dig('room_states', 'lobby', 'npc_states', 'hamza', 'isVisible')

      post update_room_game_url(game), params: {
        roomId: 'reception', actionType: 'update_npc_state', data: { npcId: 'hamza', stateChanges: { isVisible: false } }
      }, as: :json
      assert_response :unprocessable_entity
      assert_nil game.reload.player_state.dig('room_states', 'reception', 'npc_states', 'hamza')
    end

    test 'update_npc_state refuses an NPC id the scenario does not have, in any room' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'hamza', 'npcType' => 'person' }]
      game.save!

      post update_room_game_url(game), params: {
        roomId: 'lobby', actionType: 'update_npc_state', data: { npcId: 'ca12d_v1', stateChanges: { isVisible: false } }
      }, as: :json
      assert_response :unprocessable_entity
      assert_nil game.reload.player_state.dig('room_states', 'lobby', 'npc_states', 'ca12d_v1')
    end

    # E-B (2026-10-05): an NPC that turned hostile was calm again after a reload.
    test 'NPC hostility syncs, the latest value wins, and it comes back on load' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'guard', 'npcType' => 'person' },
                                                     { 'id' => 'clerk', 'npcType' => 'person' }]
      game.save!

      put sync_state_game_url(game), params: { npcHostility: { 'guard' => { hostile: true, ko: false },
                                                               'clerk' => { hostile: true, ko: false } } }, as: :json
      put sync_state_game_url(game), params: { npcHostility: { 'clerk' => { hostile: false, ko: false } } }, as: :json
      assert_response :success

      assert_equal({ 'guard' => { 'hostile' => true, 'ko' => false }, 'clerk' => { 'hostile' => false, 'ko' => false } },
                   scenario_json(game)['savedNpcHostility'])
    end

    test 'NPC hostility keeps a KO and ignores unknown NPCs and bad values' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'guard', 'npcType' => 'person' }]
      game.player_state['room_states'] = { 'lobby' => { 'npcs_added' => [{ 'id' => 'runner' }] } }
      # A KO counts only for a room NPC the player has met (review R4 M1)
      game.player_state['encounteredNPCs'] = %w[guard runner]
      game.save!

      put sync_state_game_url(game), params: { npcHostility: { 'guard' => { hostile: true, ko: true },
                                                               'runner' => { hostile: true, ko: false },
                                                               'ghost' => { hostile: true, ko: false },
                                                               'bad' => 'yes' } }, as: :json
      put sync_state_game_url(game), params: { npcHostility: { 'guard' => { hostile: true, ko: false },
                                                               'runner' => { hostile: 'yes', ko: false } } }, as: :json
      assert_response :success

      assert_equal({ 'guard' => { 'hostile' => true, 'ko' => true }, 'runner' => { 'hostile' => true, 'ko' => false } },
                   game.reload.player_state['npcHostility'], 'A KO is never undone; an unknown NPC is dropped')
    end

    # 7.1g (m08 E12): a hurt hostile NPC came back at full health after a reload.
    test 'NPC hostility keeps a hurt NPC HP, and drops bad or KO HP' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'guard', 'npcType' => 'person' },
                                                     { 'id' => 'clerk', 'npcType' => 'person' },
                                                     { 'id' => 'boxer', 'npcType' => 'person' }]
      game.player_state['encounteredNPCs'] = %w[guard clerk boxer]
      game.save!

      put sync_state_game_url(game), params: { npcHostility: {
        'guard' => { hostile: true, ko: false, hp: 30, maxHP: 60 },
        'clerk' => { hostile: true, ko: false, hp: 90, maxHP: 60 },
        'boxer' => { hostile: true, ko: true, hp: 10, maxHP: 100 }
      } }, as: :json
      assert_response :success

      assert_equal({ 'guard' => { 'hostile' => true, 'ko' => false, 'hp' => 30, 'maxHP' => 60 },
                     'clerk' => { 'hostile' => true, 'ko' => false },
                     'boxer' => { 'hostile' => true, 'ko' => true } },
                   scenario_json(game)['savedNpcHostility'])
    end

    # Backlog (BE0, 21 Dec): a forged sync could heal a hurt NPC. Its saved HP is a ceiling.
    test 'NPC hostility never raises a hurt NPC HP, and a missing or bad HP keeps the saved one' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'guard', 'npcType' => 'person' }]
      game.player_state['encounteredNPCs'] = %w[guard]
      game.save!
      sync = ->(entry) { put sync_state_game_url(game), params: { npcHostility: { 'guard' => entry } }, as: :json }

      sync.call({ hostile: true, ko: false, hp: 30, maxHP: 60 })
      sync.call({ hostile: true, ko: false, hp: 60, maxHP: 60 })
      assert_equal({ 'hostile' => true, 'ko' => false, 'hp' => 30, 'maxHP' => 60 },
                   game.reload.player_state.dig('npcHostility', 'guard'), 'A raise is clamped to the saved HP')

      sync.call({ hostile: true, ko: false, hp: 20, maxHP: 60 })
      assert_equal 20, game.reload.player_state.dig('npcHostility', 'guard', 'hp'), 'More damage is kept'

      sync.call({ hostile: false, ko: false })
      assert_equal({ 'hostile' => false, 'ko' => false, 'hp' => 20, 'maxHP' => 60 },
                   game.reload.player_state.dig('npcHostility', 'guard'), 'Dropping the HP does not heal it')

      sync.call({ hostile: true, ko: false, hp: 90, maxHP: 60 })
      assert_equal 20, game.reload.player_state.dig('npcHostility', 'guard', 'hp'), 'A bad HP keeps the saved one'

      sync.call({ hostile: true, ko: false, hp: 15, maxHP: 40 })
      assert_equal({ 'hostile' => true, 'ko' => false, 'hp' => 15, 'maxHP' => 40 },
                   game.reload.player_state.dig('npcHostility', 'guard'), 'A new maxHP (statsWhen) is taken')

      # R1 M1 and m3: forged shapes keep the saved HP
      [{ hp: 15, maxHP: 15 }, { hp: 10, maxHP: 1_000_000 }, { hp: '40', maxHP: 40 }, { hp: 15.5, maxHP: 40 }].each do |bad|
        sync.call({ hostile: true, ko: false }.merge(bad))
        assert_equal({ 'hostile' => true, 'ko' => false, 'hp' => 15, 'maxHP' => 40 },
                     game.reload.player_state.dig('npcHostility', 'guard'), "Forged #{bad} keeps 15/40")
      end
      sync.call({ hostile: true, ko: false, hp: 14.5, maxHP: 40 })
      assert_in_delta 14.5, game.reload.player_state.dig('npcHostility', 'guard', 'hp'), 0.001, 'A lower float is kept'

      sync.call({ hostile: true, ko: true })
      sync.call({ hostile: true, ko: false, hp: 60, maxHP: 60 })
      assert_equal({ 'hostile' => true, 'ko' => true }, game.reload.player_state.dig('npcHostility', 'guard'),
                   'A KO stays a KO, with no HP')
    end

    # Opus delta pass: a corrupt saved entry must neither fail the sync nor act as a ceiling
    test 'NPC hostility ignores a corrupt saved entry or HP pair' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'guard', 'npcType' => 'person' }]
      game.player_state['encounteredNPCs'] = %w[guard]
      game.save!

      ['str', 7, [1, 2], { 'hostile' => true, 'ko' => false, 'hp' => 0, 'maxHP' => 60 },
       { 'hostile' => true, 'ko' => false, 'hp' => -5, 'maxHP' => 60 },
       { 'hostile' => true, 'ko' => false, 'hp' => 70, 'maxHP' => 60 },
       { 'hostile' => true, 'ko' => false, 'hp' => 10, 'maxHP' => 0 }].each do |corrupt|
        game.player_state['npcHostility'] = { 'guard' => corrupt }
        game.save!
        put sync_state_game_url(game), params: { npcHostility: { 'guard' => { hostile: true, ko: false, hp: 50, maxHP: 60 } } },
                                       as: :json
        assert_response :success
        assert_equal({ 'hostile' => true, 'ko' => false, 'hp' => 50, 'maxHP' => 60 },
                     game.reload.player_state.dig('npcHostility', 'guard'), "Saved #{corrupt.inspect} is no ceiling")
      end

      game.player_state['npcHostility'] = { 'guard' => { 'hostile' => true, 'ko' => false, 'hp' => 60, 'maxHP' => 60 } }
      game.save!
      put sync_state_game_url(game), params: { npcHostility: { 'guard' => { hostile: true, ko: false } } }, as: :json
      assert_equal({ 'hostile' => true, 'ko' => false }, game.reload.player_state.dig('npcHostility', 'guard'),
                   'A saved full pair is not carried forward')
    end

    test 'NPC hostility does not hold a nonCombatant NPC HP' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'patient', 'npcType' => 'person', 'nonCombatant' => true }]
      game.player_state['encounteredNPCs'] = %w[patient]
      game.player_state['npcHostility'] = { 'patient' => { 'hostile' => false, 'ko' => false, 'hp' => 10, 'maxHP' => 60 } }
      game.save!

      put sync_state_game_url(game), params: { npcHostility: { 'patient' => { hostile: false, ko: false } } }, as: :json
      assert_equal({ 'hostile' => false, 'ko' => false }, game.reload.player_state.dig('npcHostility', 'patient'))
    end

    test 'NPC hostility lets an NPC that refills on Respawn go back up' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [
        { 'id' => 'sparrer', 'npcType' => 'person', 'behavior' => { 'hostile' => { 'keepDamageOnRespawn' => false } } },
        { 'id' => 'keeper', 'npcType' => 'person', 'behavior' => { 'hostile' => { 'keepDamageOnRespawn' => 'false' } } }
      ]
      game.player_state['encounteredNPCs'] = %w[sparrer keeper]
      game.save!
      sync = lambda do |hp|
        put sync_state_game_url(game), params: { npcHostility: {
          'sparrer' => { hostile: false, ko: false, hp: hp, maxHP: 60 },
          'keeper' => { hostile: false, ko: false, hp: hp, maxHP: 60 }
        } }, as: :json
      end

      sync.call(30)
      sync.call(55)
      saved = game.reload.player_state['npcHostility']
      assert_equal 55, saved.dig('sparrer', 'hp'), 'keepDamageOnRespawn: false refills'
      assert_equal 30, saved.dig('keeper', 'hp'), 'Only a Boolean false opts out'

      put sync_state_game_url(game), params: { npcHostility: { 'sparrer' => { hostile: false, ko: false } } }, as: :json
      assert_equal({ 'hostile' => false, 'ko' => false }, game.reload.player_state.dig('npcHostility', 'sparrer'),
                   'A refilled NPC at full health saves no HP')
    end

    # R1 m2: the loaded and the narrow read of the opt-out agree
    test 'damage_refill_room_npc_ids reads the opt-out the same with and without scenario_data' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [
        { 'id' => 'sparrer', 'behavior' => { 'hostile' => { 'keepDamageOnRespawn' => false } } },
        { 'id' => 'keeper', 'behavior' => { 'hostile' => { 'keepDamageOnRespawn' => true } } },
        { 'id' => 'odd', 'behavior' => 'patrol' },
        { 'id' => 'plain' }
      ]
      game.save!

      full = Game.find(game.id)
      narrow = Game.select(:id, :player_state).find(game.id)
      refute narrow.has_attribute?(:scenario_data)
      assert_equal Set['sparrer'], full.send(:damage_refill_room_npc_ids)
      assert_equal Set['sparrer'], narrow.send(:damage_refill_room_npc_ids)
    end

    # m08 confirmation R4: a KO'd NPC came back lying facing down whichever way it fell.
    test 'NPC hostility keeps the facing a KO fell in, the first one, and only a known direction' do
      game = create_game
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'athena', 'npcType' => 'person' },
                                                     { 'id' => 'guard', 'npcType' => 'person' },
                                                     { 'id' => 'clerk', 'npcType' => 'person' }]
      game.player_state['encounteredNPCs'] = %w[athena guard clerk]
      game.save!

      put sync_state_game_url(game), params: { npcHostility: {
        'athena' => { hostile: true, ko: true, facing: 'down-right' },
        'guard' => { hostile: true, ko: true, facing: 'sideways' },
        'clerk' => { hostile: true, ko: false, facing: 'left' }
      } }, as: :json
      put sync_state_game_url(game), params: { npcHostility: {
        'athena' => { hostile: true, ko: true, facing: 'up' }
      } }, as: :json
      assert_response :success

      assert_equal({ 'athena' => { 'hostile' => true, 'ko' => true, 'facing' => 'down-right' },
                     'guard' => { 'hostile' => true, 'ko' => true },
                     'clerk' => { 'hostile' => true, 'ko' => false } },
                   scenario_json(game)['savedNpcHostility'])
    end

    # D5 (KO position on reload): a KO now also saves the room it fell in and its
    # x,y, so a reload lays the NPC where it dropped. The position rides the same
    # npcHostility delta and is validated as untrusted client input.
    # Both rooms are unlocked by default: a KO only ever happens in a room the player
    # has entered, so the reachability bound (review R1 M1) needs break_room unlocked
    # for a legitimately-stored KO there. Tests that exercise an unreachable koRoom pass
    # unlocked: %w[lobby] so break_room stands in for a never-entered room.
    def ko_scenario_game(unlocked: %w[lobby break_room], errand_extra: {})
      game = create_game
      game.scenario_data['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [],
                     'npcs' => [{ 'id' => 'errand', 'npcType' => 'person', 'x' => 10, 'y' => 20 }.merge(errand_extra)] },
        'break_room' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [],
                          'npcs' => [{ 'id' => 'guard', 'npcType' => 'person', 'x' => 5, 'y' => 5 }] }
      }
      game.player_state['unlockedRooms'] = unlocked
      game.player_state['encounteredNPCs'] = %w[errand guard]
      game.save!
      game
    end

    def room_npcs(game, room_id)
      get room_game_url(game, room_id: room_id)
      assert_response :success
      response.parsed_body.dig('room', 'npcs') || []
    end

    test 'a same-room KO comes back at the spot it fell' do
      game = ko_scenario_game(unlocked: %w[lobby break_room])
      put sync_state_game_url(game), params: { npcHostility: {
        'guard' => { hostile: true, ko: true, koRoom: 'break_room', koX: 300, koY: 420 }
      } }, as: :json
      assert_response :success

      assert_equal({ 'hostile' => true, 'ko' => true, 'koRoom' => 'break_room', 'koX' => 300, 'koY' => 420 },
                   game.reload.player_state.dig('npcHostility', 'guard'))
      guard = room_npcs(game, 'break_room').find { |n| n['id'] == 'guard' }
      # Served in the form createNPCSprite reads: position.px/py (absolute world pixels),
      # not a top-level x,y the client ignores.
      assert_equal({ 'px' => 300, 'py' => 420 }, guard['position'],
                   'placed where it fell (position.px/py), not at its spawn (5,5)')
    end

    test 'a cross-room KO comes back in the room it fell in, not standing at home' do
      game = ko_scenario_game(unlocked: %w[lobby break_room])
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: 150, koY: 260 }
      } }, as: :json
      assert_response :success

      # Injected into the room it fell in, knocked out, at that spot
      errand = room_npcs(game, 'break_room').find { |n| n['id'] == 'errand' }
      assert errand, 'the errand NPC appears in the room it fell in'
      assert_equal({ 'px' => 150, 'py' => 260 }, errand['position'],
                   'injected at the fall spot in position.px/py form')
      assert_equal true, errand['isKO']
      assert_equal 0, errand['currentHP']

      # And it is no longer standing in its home room
      assert_nil room_npcs(game, 'lobby').find { |n| n['id'] == 'errand' },
                 'the KO NPC is not also at home'
    end

    test 'KO position is validated as untrusted input (room, range, type, extra keys)' do
      game = ko_scenario_game
      # Wrong room, out-of-range, wrong type and an extra key: the KO is kept, the position dropped
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'no_such_room', koX: 10, koY: 10 },
        'guard' => { hostile: true, ko: true, koRoom: 'break_room', koX: 10**9, koY: 10,
                     evil: 'DROP TABLE', koZ: 9 }
      } }, as: :json
      assert_response :success
      saved = game.reload.player_state['npcHostility']
      assert_equal({ 'hostile' => true, 'ko' => true }, saved['errand'], 'unknown room dropped, KO kept')
      assert_equal({ 'hostile' => true, 'ko' => true }, saved['guard'], 'huge x dropped, extra keys never stored')

      # A string coordinate is dropped too
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: 'left', koY: 10 }
      } }, as: :json
      assert_response :success
      assert_equal({ 'hostile' => true, 'ko' => true }, game.reload.player_state.dig('npcHostility', 'errand'))
    end

    # D5 fix: rooms laid out left of or above the origin have negative world
    # coordinates (e.g. test_needs_sims' kitchen), so a KO there sends a negative
    # koX/koY that must be stored, not dropped. The magnitude bound still rejects a
    # hugely negative forged number.
    test 'KO position accepts legitimate negative coordinates but rejects a huge negative one' do
      game = ko_scenario_game
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: -264, koY: -12 }
      } }, as: :json
      assert_response :success
      assert_equal({ 'hostile' => true, 'ko' => true, 'koRoom' => 'break_room', 'koX' => -264, 'koY' => -12 },
                   game.reload.player_state.dig('npcHostility', 'errand'), 'legitimate negative position kept')

      put sync_state_game_url(game), params: { npcHostility: {
        'guard' => { hostile: true, ko: true, koRoom: 'break_room', koX: -(10**9), koY: 10 }
      } }, as: :json
      assert_response :success
      assert_equal({ 'hostile' => true, 'ko' => true }, game.reload.player_state.dig('npcHostility', 'guard'),
                   'huge negative dropped, KO kept')
    end

    test 'KO position is first-fall-wins and does not grow the state per sync' do
      game = ko_scenario_game
      first = { hostile: true, ko: true, koRoom: 'break_room', koX: 100, koY: 100 }
      put sync_state_game_url(game), params: { npcHostility: { 'guard' => first } }, as: :json
      assert_response :success
      stored = game.reload.player_state['npcHostility'].deep_dup

      # A later, different position for the same KO must not move it
      put sync_state_game_url(game), params: { npcHostility: {
        'guard' => { hostile: true, ko: true, koRoom: 'lobby', koX: 999, koY: 999 }
      } }, as: :json
      assert_response :success
      assert_equal stored, game.reload.player_state['npcHostility'], 'first fall wins'

      # Re-sending the identical entry several times does not grow npcHostility
      3.times do
        put sync_state_game_url(game), params: { npcHostility: { 'guard' => first } }, as: :json
        assert_response :success
      end
      assert_equal stored, game.reload.player_state['npcHostility'], 'stable per sync, no growth'
    end

    # Review R1 M1: a forged KO claim must not relocate a met NPC into a room the
    # player has never entered. The reachability bound drops the position (keeping the
    # KO), the NPC stays in its home room, and the never-entered room is not fetchable.
    test 'a forged KO cannot relocate a met NPC into a never-entered room' do
      game = ko_scenario_game(unlocked: %w[lobby]) # break_room never entered
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: 150, koY: 260 }
      } }, as: :json
      assert_response :success
      assert_equal({ 'hostile' => true, 'ko' => true }, game.reload.player_state.dig('npcHostility', 'errand'),
                   'never-entered room dropped, KO kept')

      errand = room_npcs(game, 'lobby').find { |n| n['id'] == 'errand' }
      assert errand, 'the NPC stays in its home room, not stripped'
      assert_equal [10, 20], [errand['x'], errand['y']], 'at its spawn, not relocated'

      # The access gate GET /room uses still refuses the never-entered room
      get room_game_url(game, room_id: 'break_room')
      assert_response :forbidden
    end

    # Review R1 M1: a locked room the player was gated out of is likewise not a valid
    # koRoom. break_room stays unlocked here only after a legitimate entry.
    test 'a KO in a legitimately entered room is still stored and placed' do
      game = ko_scenario_game # both rooms unlocked (entered)
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: 150, koY: 260 }
      } }, as: :json
      assert_response :success
      assert_equal 'break_room', game.reload.player_state.dig('npcHostility', 'errand', 'koRoom'),
                   'an entered room is reachable, position kept'
      # The position is not just stored but actually served into the fall room (R2 m3:
      # the earlier test name over-claimed "placed" while only checking storage).
      errand = room_npcs(game, 'break_room').find { |n| n['id'] == 'errand' }
      assert errand, 'injected into the room it fell in'
      assert_equal({ 'px' => 150, 'py' => 260 }, errand['position'], 'served at the fall spot')
    end

    # Review R2 m1: ko_room_reachable? must match the full GET /room gate. A gated NPC
    # route room the player has slipped into (npcRouteRooms, kept out of unlockedRooms)
    # is a room the player can legitimately stand and fight in, so a KO there is stored.
    test 'a KO in a gated NPC route room the player is standing in is stored and placed' do
      game = ko_scenario_game(unlocked: %w[lobby]) # break_room is NOT unlocked
      game.player_state['npcRouteRooms'] = %w[break_room] # but reachable as a route room
      game.save!
      put sync_state_game_url(game), params: { npcHostility: {
        'guard' => { hostile: true, ko: true, koRoom: 'break_room', koX: 150, koY: 260 }
      } }, as: :json
      assert_response :success
      assert_equal 'break_room', game.reload.player_state.dig('npcHostility', 'guard', 'koRoom'),
                   'a route room is reachable, position kept'

      guard = room_npcs(game, 'break_room').find { |n| n['id'] == 'guard' }
      assert guard, 'the route room serves (GET /room gate allows it)'
      assert_equal({ 'px' => 150, 'py' => 260 }, guard['position'], 'placed where it fell')
    end

    # Review R1 m3 and m4: a cross-room injection must carry the NPC's full scenario
    # definition (itemsHeld, eventMappings, conversation, needs) through the deep_dup,
    # while an itemsHeld entry a real KO already delivered is not resurrected on the body.
    test 'a cross-room injection carries the full definition minus already-dropped items' do
      extra = {
        'itemsHeld' => [{ 'id' => 'keycard_01', 'type' => 'keycard' }, { 'id' => 'badge_02', 'type' => 'badge' }],
        'eventMappings' => [{ 'event' => 'defeat', 'setGlobal' => 'errand_down' }],
        'conversation' => { 'start' => 'errand_intro' },
        'needs' => { 'caffeine' => 50 }
      }
      game = ko_scenario_game(errand_extra: extra)
      game.player_state['inventory'] = [{ 'id' => 'keycard_01' }] # keycard already delivered to the player
      game.save!

      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: 150, koY: 260 }
      } }, as: :json
      assert_response :success

      errand = room_npcs(game, 'break_room').find { |n| n['id'] == 'errand' }
      assert errand, 'injected into the room it fell in'
      assert_equal [{ 'event' => 'defeat', 'setGlobal' => 'errand_down' }], errand['eventMappings'], 'eventMappings survive'
      assert_equal({ 'start' => 'errand_intro' }, errand['conversation'], 'conversation survives')
      assert_equal({ 'caffeine' => 50 }, errand['needs'], 'needs survive')
      held = Array(errand['itemsHeld']).map { |i| i['id'] }
      assert_includes held, 'badge_02', 'an undropped held item is kept'
      refute_includes held, 'keycard_01', 'a delivered held item is not resurrected on the summoned body'
    end

    # A native room NPC never ships creds, role or awareness (withhold_npc_secrets!,
    # WITHHELD_NPC_KEYS). The cross-room injected copy is added to room['npcs'] before
    # filter_requires_and_contents_recursive runs, so it goes through the same stripping.
    # Pin it: a forged KO cannot turn a cross-room injection into a leak of these fields.
    test 'a cross-room injected NPC has creds, role and awareness stripped like a native one' do
      extra = {
        'creds' => { 'username' => 'errand.svc', 'password' => 'hunter2', 'card' => { 'uid' => 'AA:BB' } },
        'role' => 'security',
        'awareness' => { 'phishing' => 3 }
      }
      game = ko_scenario_game(errand_extra: extra)
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: 150, koY: 260 }
      } }, as: :json
      assert_response :success

      errand = room_npcs(game, 'break_room').find { |n| n['id'] == 'errand' }
      assert errand, 'injected into the room it fell in'
      refute errand.key?('creds'), 'creds are not served on the injected copy'
      refute errand.key?('role'), 'role is not served on the injected copy'
      refute errand.key?('awareness'), 'awareness is not served on the injected copy'
    end

    # Review R1 m2: a scenario edit that drops koRoom must not strip the NPC from its
    # home room. With the room gone, the NPC is served at home, still KO'd.
    test 'a stored KO whose room no longer exists serves the NPC at home, not lost' do
      game = ko_scenario_game
      put sync_state_game_url(game), params: { npcHostility: {
        'errand' => { hostile: true, ko: true, koRoom: 'break_room', koX: 150, koY: 260 }
      } }, as: :json
      assert_response :success

      # The scenario is edited: break_room is removed
      game.reload
      game.scenario_data['rooms'].delete('break_room')
      game.player_state['unlockedRooms'] = %w[lobby]
      game.save!

      errand = room_npcs(game, 'lobby').find { |n| n['id'] == 'errand' }
      assert errand, 'the NPC is served at home, not stripped into nowhere'
      assert_equal [10, 20], [errand['x'], errand['y']], 'at its home spawn'
    end

    test 'no savedNpcHostility when nothing has turned' do
      assert_nil scenario_json(create_game)['savedNpcHostility']
    end

    # m05 E6 (user 2026-10-17): a reload mid-fight was a free full heal.
    test 'player HP syncs, the latest value wins, and it comes back on load' do
      game = create_game

      put sync_state_game_url(game), params: { playerHealth: { hp: 64, maxHP: 100 }, clientTs: 2000 }, as: :json
      put sync_state_game_url(game), params: { playerHealth: { hp: 48, maxHP: 100 }, clientTs: 3000 }, as: :json
      assert_response :success
      assert_equal({ 'hp' => 48, 'maxHP' => 100 }, scenario_json(game)['savedPlayerHealth'])

      # A stale flush from the old page doesn't put the older HP back
      put sync_state_game_url(game), params: { playerHealth: { hp: 90, maxHP: 100 }, clientTs: 2500 }, as: :json
      assert_equal({ 'hp' => 48, 'maxHP' => 100 }, game.reload.player_state['playerHealth'])
    end

    test 'player HP: bad values are ignored, and a save at 0 HP loads as full health' do
      game = create_game

      put sync_state_game_url(game), params: { playerHealth: { hp: 30, maxHP: 100 } }, as: :json
      [{ hp: 120, maxHP: 100 }, { hp: -5, maxHP: 100 }, { hp: 'lots', maxHP: 100 }, { hp: 10, maxHP: 0 }].each do |bad|
        put sync_state_game_url(game), params: { playerHealth: bad }, as: :json
      end
      assert_equal({ 'hp' => 30, 'maxHP' => 100 }, game.reload.player_state['playerHealth'])

      put sync_state_game_url(game), params: { playerHealth: { hp: 0, maxHP: 100 } }, as: :json
      assert_equal({ 'hp' => 0, 'maxHP' => 100 }, game.reload.player_state['playerHealth'])
      assert_nil scenario_json(game)['savedPlayerHealth'], 'a knocked-out player wakes at full health'
    end

    test 'no savedPlayerHealth before any sync' do
      assert_nil scenario_json(create_game)['savedPlayerHealth']
    end

    # =========================================================================
    # What a sync costs, and the order syncs apply in (plan A+B)
    # =========================================================================

    test 'a sync with changes is one UPDATE; one with nothing new is none' do
      game = create_game

      sql = capture_sql { put sync_state_game_url(game), params: { globalVariables: { 'a' => 1 } }, as: :json }
      assert_response :success
      assert_equal 1, sql.count { |s| s.start_with?('UPDATE "break_escape_games"') }, sql.join("\n")

      sql = capture_sql { put sync_state_game_url(game), params: { globalVariables: { 'a' => 1 } }, as: :json }
      assert_response :success
      assert_equal 0, sql.count { |s| s.start_with?('UPDATE') }, 'Identical data must not rewrite player_state'
    end

    test 'a full sync is still one UPDATE' do
      game = create_game
      sql = capture_sql do
        put sync_state_game_url(game), params: {
          currentRoom: 'lobby', globalVariables: { 'a' => 1 }, notes: [{ id: 'n1', text: 'x' }],
          triggeredEvents: { 'hax:a:0' => 1 }, npcInkVariables: { 'hax' => { 'met' => true } },
          npcVisibility: { 'hax' => true }, scenarioClock: { elapsedMs: 1000 },
          timedMessages: { pending: [], delivered: [] }, commandBoardLog: [{ id: 'x', t: 1 }],
          phoneState: { 'hax' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' }] } }, clientTs: 1000
        }, as: :json
      end
      assert_response :success
      assert_equal 1, sql.count { |s| s.start_with?('UPDATE') }, sql.join("\n")
    end

    test 'the save reads neither scenario_data nor the player and mission rows' do
      game = create_game
      sql = capture_sql { put sync_state_game_url(game), params: { globalVariables: { 'a' => 1 }, clientTs: 5 }, as: :json }
      assert_response :success

      game_loads = sql.select { |s| s.start_with?('SELECT') && s.include?('"break_escape_games"') }
      # The narrow FOR UPDATE load, plus (step 8a, current 1) one jsonb-scalar pluck of formatVersion
      # that the sync format check runs; never the full scenario_data blob. At current 0 (step 7) the
      # check was inert and read no scenario_data at all (the sync-deltas rule, also pinned by
      # capture_proofs_test).
      assert_equal 2, game_loads.size, sql.join("\n")
      narrow_load = game_loads.find { |s| s.include?('FOR UPDATE') }
      assert narrow_load, "a FOR UPDATE load is expected:\n#{sql.join("\n")}"
      refute_includes narrow_load, '"break_escape_games".*', 'scenario_data must not be loaded to save'
      format_pluck = game_loads.find { |s| s.include?('formatVersion') }
      assert format_pluck, "the formatVersion pluck is expected:\n#{sql.join("\n")}"
      # The quoted full column ("break_escape_games"."scenario_data") never appears: the pluck reads
      # scenario_data only through the jsonb arrow operators.
      refute game_loads.any? { |s| s.include?('"break_escape_games"."scenario_data"') },
             "the full scenario_data column must not be loaded:\n#{sql.join("\n")}"
      assert sql.none? { |s| s.include?('"break_escape_missions"') }, "mission loaded:\n#{sql.join("\n")}"
      assert sql.none? { |s| s.include?('"break_escape_demo_users"') && s.include?('WHERE "break_escape_demo_users"."id"') },
             "player loaded:\n#{sql.join("\n")}"
    end

    test 'game creation seeds the server-owned sync memos so the first sync reads no scenario_data' do
      # The credit-global and server-completed-only sets are derived at creation (scenario_data is
      # loaded then) and memoised into player_state, so sync_state reads them from the narrow row
      # and never reloads scenario_data (GATED_DOOR §3.4/§7, the sync-deltas rule). This scenario
      # declares no creditOnPass, so both memos are the empty array, but present.
      state = create_game.player_state
      assert_equal [], state['serverCreditGlobals'], 'serverCreditGlobals seeded at creation'
      assert_equal [], state['serverCompletedOnly'], 'serverCompletedOnly seeded at creation'
    end

    test 'an ordinary sync reads no scenario_data even when the credit memo is absent (a pre-change game)' do
      # A game stored before this change has no memo. The sync-path readers must still never read
      # the full scenario_data blob (the removed .pick fallback); [] is the safe result, because a
      # pre-change game's stored scenario predates creditOnPass and credits no global.
      game = create_game
      game.player_state.delete('serverCreditGlobals')
      game.player_state.delete('serverCompletedOnly')
      game.save!

      sql = capture_sql { put sync_state_game_url(game), params: { globalVariables: { 'a' => 1 }, clientTs: 5 }, as: :json }
      assert_response :success
      game_loads = sql.select { |s| s.start_with?('SELECT') && s.include?('"break_escape_games"') }
      refute game_loads.any? { |s| s.include?('"break_escape_games"."scenario_data"') },
             "no full scenario_data read on a sync even with the memo absent:\n#{sql.join("\n")}"
      refute game_loads.any? { |s| s.include?('"break_escape_games".*') },
             "no wildcard game load on a sync even with the memo absent:\n#{sql.join("\n")}"
    end

    test 'every section saves on the narrow load (no MissingAttributeError), and startRoom is fetched on its own' do
      game = create_game
      game.scenario_data['rooms']['lobby']['objects'] = [{ 'type' => 'pc', 'fingerprintOwner' => 'Robert Vance' }]
      # Review R4 M1 and m2 on the narrow load: a KO counts for a met room NPC only, and never
      # for a koImmune one or one not met
      game.scenario_data['rooms']['lobby']['npcs'] = [{ 'id' => 'guard', 'npcType' => 'person' },
                                                     { 'id' => 'warden', 'npcType' => 'person', 'koImmune' => true },
                                                     { 'id' => 'stranger', 'npcType' => 'person' },
                                                     { 'id' => 'hq', 'npcType' => 'phone' }]
      game.scenario_data['rooms']['vault'] = { 'type' => 'room_office', 'connections' => {}, 'objects' => [] }
      game.scenario_data['startRoom'] = 'vault'
      game.player_state['encounteredNPCs'] = %w[guard warden hq]
      game.save!

      put sync_state_game_url(game), params: {
        currentRoom: 'vault', globalVariables: { 'a' => 1 }, notes: [{ id: 'n1', text: 'x' }],
        triggeredEvents: { 'hax:a:0' => 1 }, npcInkVariables: { 'hax' => { 'met' => true } },
        npcVisibility: { 'hax' => true }, scenarioClock: { elapsedMs: 1000 },
        timedMessages: { pending: [], delivered: ['npc:hax:1'] }, commandBoardLog: [{ id: 'x', t: 1 }],
        biometricSamples: [{ id: 's1', owner: 'Robert Vance', quality: 0.8 }, { id: 's2', owner: 'Nobody', quality: 1 }],
        phoneState: { 'hax' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' }] } }, clientTs: 1000,
        npcHostility: { 'guard' => { hostile: true, ko: true }, 'ghost' => { hostile: true, ko: false },
                        'warden' => { hostile: true, ko: true }, 'stranger' => { hostile: true, ko: true },
                        'hq' => { hostile: true, ko: true } }
      }, as: :json
      assert_response :success

      state = game.reload.player_state
      assert_equal 'vault', state['currentRoom'], 'the start room is allowed although not in unlockedRooms'
      assert_equal({ 'guard' => { 'hostile' => true, 'ko' => true },
                     'warden' => { 'hostile' => true, 'ko' => false },
                     'stranger' => { 'hostile' => true, 'ko' => false },
                     'hq' => { 'hostile' => true, 'ko' => false } },
                   state['npcHostility'], 'NPC ids, met, koImmune and phone NPCs still checked against scenario_data')
      assert_equal ['Robert Vance'], state['biometricSamples'].map { |s| s['owner'] }, 'owners still checked against scenario_data'
      assert_equal 1000, state['lastSyncClientTs']
      assert_equal({ 'met' => true }, state.dig('npcInkVariables', 'hax'))

      # R4 MINOR 1: a refused currentRoom is skipped (reported in notSaved), not rolled back;
      # the saved room stays at the last accepted one (vault).
      put sync_state_game_url(game), params: { currentRoom: 'nowhere' }, as: :json
      assert_response :success
      assert_includes Array(response.parsed_body['notSaved']), 'currentRoom'
      assert_equal 'vault', game.reload.player_state['currentRoom']
    end

    test 'a partial sync leaves the sections it does not carry alone' do
      game = create_game(globals: { 'a' => 1, 'b' => 2 })
      put sync_state_game_url(game), params: {
        notes: [{ id: 'n1', text: 'first' }], triggeredEvents: { 'hax:a:0' => 1 },
        phoneState: { 'hax' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' }] } },
        timedMessages: { pending: [], delivered: ['npc:hax:1'] }
      }, as: :json

      put sync_state_game_url(game), params: { globalVariables: { 'b' => 3 } }, as: :json
      put sync_state_game_url(game), params: { notes: [{ id: 'n2', text: 'second' }] }, as: :json

      state = game.reload.player_state
      assert_equal({ 'a' => 1, 'b' => 3 }, state['globalVariables'])
      assert_equal %w[n1 n2], state['notes'].map { |n| n['id'] }
      assert_equal({ 'hax:a:0' => 1 }, state['triggeredEvents'])
      assert_equal ['Hi'], state.dig('phoneState', 'hax', 'history').map { |m| m['text'] }
      assert_equal ['npc:hax:1'], state.dig('timedMessages', 'delivered')
      assert_equal 'lobby', state['currentRoom']
    end

    test 'a global sent as null is deleted' do
      game = create_game(globals: { 'siem_state' => '{"x":1}', 'keep' => true })
      put sync_state_game_url(game), params: { globalVariables: { 'siem_state' => nil } }, as: :json
      assert_response :success
      assert_equal({ 'keep' => true }, game.reload.player_state['globalVariables'])
    end

    test 'a stale clientTs skips last-write-wins sections but applies the grow-only merges' do
      game = create_game(globals: { 'a' => 'new' })
      put sync_state_game_url(game), params: {
        clientTs: 2_000_000, npcVisibility: { 'hax' => true },
        phoneState: { 'hax' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' }, { 'type' => 'npc', 'text' => 'Newer' }] } }
      }, as: :json
      assert_response :success
      assert_nil response.parsed_body['stale']

      put sync_state_game_url(game), params: {
        clientTs: 1_999_000, currentRoom: 'lobby', globalVariables: { 'a' => 'old' },
        notes: [{ id: 'n1', text: 'old' }], timedMessages: { pending: [], delivered: ['npc:x:1'] },
        npcInkVariables: { 'hax' => { 'met' => false } }, npcVisibility: { 'hax' => false },
        phoneState: { 'hax' => { 'history' => [{ 'type' => 'npc', 'text' => 'Hi' }] } },
        triggeredEvents: { 'hax:a:0' => 1 }, scenarioClock: { elapsedMs: 5000, timers: { fired: ['t1'] } },
        commandBoardLog: [{ id: 'x', t: 1 }]
      }, as: :json
      assert_response :success
      assert_equal true, response.parsed_body['stale']

      state = game.reload.player_state
      assert_equal 'new', state.dig('globalVariables', 'a')
      assert_empty state['notes']
      assert_nil state['timedMessages']
      assert_nil state['npcInkVariables']
      assert_equal true, state.dig('npcVisibility', 'hax'), 'visibility is latest-wins, so skipped'
      assert_equal %w[Hi Newer], state.dig('phoneState', 'hax', 'history').map { |m| m['text'] }, 'phone threads are replaced whole, so skipped'
      assert_equal({ 'hax:a:0' => 1 }, state['triggeredEvents'])
      assert_equal 5000, state.dig('scenarioClock', 'elapsedMs')
      assert_equal ['t1'], state.dig('scenarioClock', 'timers', 'fired')
      assert_equal [{ 'id' => 'x', 't' => 1 }], state['commandBoardLog']
      assert_equal 2_000_000, state['lastSyncClientTs'], 'a stale request does not move the stored stamp'

      put sync_state_game_url(game), params: { clientTs: 2_000_000, globalVariables: { 'a' => 'same' } }, as: :json
      assert_equal true, response.parsed_body['stale'], 'an equal stamp is not newer'
    end

    test 'a clientTs more than 10 minutes older than the stored one is accepted and resets it' do
      game = create_game(globals: { 'a' => 1 })
      put sync_state_game_url(game), params: { clientTs: 10_000_000, globalVariables: { 'a' => 2 } }, as: :json
      older = 10_000_000 - 10.minutes.in_milliseconds - 1
      put sync_state_game_url(game), params: { clientTs: older, globalVariables: { 'a' => 3 } }, as: :json

      assert_nil response.parsed_body['stale']
      state = game.reload.player_state
      assert_equal 3, state.dig('globalVariables', 'a')
      assert_equal older, state['lastSyncClientTs']
    end

    test 'a request without clientTs is applied as before' do
      game = create_game(globals: { 'a' => 1 })
      put sync_state_game_url(game), params: { clientTs: 5_000, globalVariables: { 'a' => 2 } }, as: :json
      put sync_state_game_url(game), params: { globalVariables: { 'a' => 3 }, currentRoom: 'lobby' }, as: :json

      assert_nil response.parsed_body['stale']
      state = game.reload.player_state
      assert_equal 3, state.dig('globalVariables', 'a')
      assert_equal 5_000, state['lastSyncClientTs']
    end

    private

    # SQL run inside the block, without schema and transaction noise
    def capture_sql
      sql = []
      sub = ActiveSupport::Notifications.subscribe('sql.active_record') do |*, payload|
        next if %w[SCHEMA TRANSACTION].include?(payload[:name]) || payload[:sql] =~ /\A\s*(BEGIN|COMMIT|SAVEPOINT|RELEASE|ROLLBACK)/

        sql << payload[:sql]
      end
      yield
      sql
    ensure
      ActiveSupport::Notifications.unsubscribe(sub)
    end

    def scenario_json(game)
      get scenario_game_url(game)
      assert_response :success
      response.parsed_body
    end

    def create_game(aims: {}, tasks: {}, inventory: [], globals: {})
      state = PLAYER_STATE.deep_dup
      state['globalVariables'] = globals.dup
      aims.each  { |id, status| state['objectivesState']['aims'][id]  = { 'status' => status } }
      tasks.each { |id, status| state['objectivesState']['tasks'][id] = { 'status' => status } }
      state['inventory'] = inventory.map(&:deep_dup)
      Game.create!(mission: @mission, player: @owner, scenario_data: scenario, player_state: state)
    end

    def scenario
      task = ->(id, extra = {}) { { 'taskId' => id, 'title' => id, 'type' => 'custom', 'status' => 'active' }.merge(extra) }
      {
        'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {},
                                  'objects' => [], 'npcs' => [] } },
        # Phone NPCs the story-state tests store under: the merge keeps only scenario NPC ids
        'npcs' => %w[ms_chen a b good forged].map { |id| { 'id' => id, 'npcType' => 'phone' } },
        'globalVariables' => {},
        'objectives' => [
          { 'aimId' => 'first', 'title' => 'First', 'status' => 'active', 'order' => 0,
            'tasks' => [task.call('first_task')] },
          { 'aimId' => 'second', 'title' => 'Second', 'status' => 'locked', 'order' => 1,
            'unlockCondition' => { 'aimCompleted' => 'first' },
            'tasks' => [task.call('second_task')] },
          { 'aimId' => 'both', 'title' => 'Both', 'status' => 'locked', 'order' => 2,
            'unlockCondition' => { 'aimsCompleted' => %w[first second] },
            'tasks' => [task.call('both_task')] },
          { 'aimId' => 'hidden', 'title' => 'Hidden', 'status' => 'locked', 'order' => 3,
            'tasks' => [task.call('hidden_task'), task.call('locked_task', 'status' => 'locked')] },
          { 'aimId' => 'gated', 'title' => 'Gated', 'status' => 'locked', 'order' => 4,
            'unlockCondition' => { 'globalVariable' => 'gate_open' },
            'tasks' => [task.call('gated_task'), task.call('gated_task_2')] },
          { 'aimId' => 'phased', 'title' => 'Phased', 'status' => 'locked', 'order' => 5,
            'unlockCondition' => { 'globalVariable' => 'phase', 'equals' => 'night' },
            'tasks' => [task.call('phased_task', 'status' => 'locked'),
                        task.call('phased_task_2', 'status' => 'locked')] }
        ]
      }
    end
  end
end
