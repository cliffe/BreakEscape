require 'test_helper'

# Mission conclusion: the client decides the story has ended, the server decides
# whether the technical work the scenario declared was actually done.
#
# These tests exist because every bug in this endpoint so far survived the
# model-level checks and was only caught by driving a real browser. The endpoint
# returned HTTP 500 on every call (missing from before_action :set_game, then a
# missing GamePolicy#conclude_mission?), while Game#conclude_mission! — tested
# directly — worked perfectly. So these go over HTTP, through the router, the
# filters and Pundit, which is the part that was broken.
module BreakEscape
  class ConcludeMissionTest < ActionDispatch::IntegrationTest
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
      @owner   = break_escape_demo_users(:test_user) # == current_player in standalone
      @other   = break_escape_demo_users(:other_user)

      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # =========================================================================
    # The endpoint answers at all
    # =========================================================================

    test 'conclude returns JSON, not a 500' do
      game = create_game(gated_scenario)

      post conclude_game_url(game)

      assert_response :success
      assert_equal 'application/json', response.media_type,
                   'A 500 error page here is the original bug: the action was missing from ' \
                   'before_action :set_game, so @game was nil when authorize ran.'
    end

    # =========================================================================
    # The gate
    # =========================================================================

    test 'refuses when declared technical work is outstanding, and names it' do
      game = create_game(gated_scenario)

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal false, body['success']
      assert_equal 'in_progress', body['status']
      assert_nil body['missionConcludedAt']
      assert_equal %w[task:submit_ssh_flag task:submit_sudo_flag].sort, body['missing'].sort,
                   'The player must be told what is outstanding, not merely refused.'

      game.reload
      assert_equal 'in_progress', game.status
      assert_nil game.mission_concluded_at
    end

    test 'refuses while only part of the work is done' do
      game = create_game(gated_scenario, tasks: { 'submit_ssh_flag' => 'completed' })

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal false, body['success']
      assert_equal ['task:submit_sudo_flag'], body['missing']
    end

    test 'concludes once the declared work is done' do
      game = create_game(gated_scenario, tasks: {
        'submit_ssh_flag'  => 'completed',
        'submit_sudo_flag' => 'completed'
      })

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal true, body['success']
      assert_empty body['missing']
      assert_equal 'completed', body['status']
      assert body['missionConcludedAt'].present?

      game.reload
      assert_equal 'completed', game.status
      assert game.mission_concluded_at.present?
      assert game.completed_at.present?
    end

    test 'a scenario declaring no gate trusts the client' do
      game = create_game(ungated_scenario)

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal true, body['success'],
                   'With no concludeRequires, reaching the end of the story is the whole condition.'
      game.reload
      assert_equal 'completed', game.status
    end

    test 'globals can gate as well as tasks' do
      game = create_game(global_gated_scenario)

      post conclude_game_url(game)
      assert_equal ['global:backdoor_fully_exploited'], JSON.parse(response.body)['missing']

      game.player_state['globalVariables']['backdoor_fully_exploited'] = true
      game.save!

      post conclude_game_url(game)
      assert_equal true, JSON.parse(response.body)['success']
    end

    # =========================================================================
    # Story tasks must NOT gate
    # =========================================================================

    test 'unfinished story tasks do not withhold the ending' do
      # The m02 soft-lock: every aim complete, credits shown, and the game stuck
      # in in_progress forever because one story task had a single completion
      # route. Story tasks cost score, never the ending.
      game = create_game(gated_scenario(story_tasks: %w[talk_to_someone read_a_note]),
                         tasks: { 'submit_ssh_flag' => 'completed', 'submit_sudo_flag' => 'completed' })

      post conclude_game_url(game)

      assert_equal true, JSON.parse(response.body)['success'],
                   'Unfinished story tasks must not block conclusion.'
    end

    # =========================================================================
    # Idempotency and authorisation
    # =========================================================================

    test 'concluding twice is safe and reports alreadyConcluded' do
      game = create_game(ungated_scenario)

      post conclude_game_url(game)
      first = JSON.parse(response.body)['missionConcludedAt']

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal true, body['alreadyConcluded']
      assert_equal first, body['missionConcludedAt'], 'The timestamp must not move on a repeat call.'
    end

    # The score shown at the end: the engine's number only when no host owns scoring.
    # Hacktivity's GameScoringJob writes games.score from the listing's policy, so under
    # a game slot the response carries no score and the client shows none.
    test 'standalone: the conclude response carries the engine score, and 0 is a score' do
      game = create_game(ungated_scenario)
      game.update_columns(score: 0)

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal true, body['success']
      assert body.key?('score'), 'the score key is always present'
      assert_kind_of Integer, body['score']
      assert_equal game.reload.score, body['score']
    end

    test 'hosted (a game slot present): the conclude response carries no score, first or repeat' do
      game = create_game(ungated_scenario)
      with_game_slot do
        post conclude_game_url(game)
        first = JSON.parse(response.body)
        post conclude_game_url(game)
        again = JSON.parse(response.body)

        assert_equal true, first['success']
        assert_nil first['score'], 'Hacktivity owns the number; the engine must not show its own'
        assert_equal true, again['alreadyConcluded']
        assert_nil again['score']
      end
    end

    test 'hosted without a slot (not standalone): no score in the conclude response or the page config' do
      game = create_game(ungated_scenario)
      with_standalone_mode(false) do
        first = JSON.parse((post conclude_game_url(game); response.body))
        assert_nil first['score'], 'running under Hacktivity, the host owns the number even with no slot'
        again = JSON.parse((post conclude_game_url(game); response.body))
        assert_nil again['score']
        get game_url(game)
        assert_match(/missionScore: null,/, response.body)
      end
    end

    test 'standalone without a slot: the engine score is shown in the response and the page config' do
      game = create_game(ungated_scenario)
      post conclude_game_url(game)
      assert_kind_of Integer, JSON.parse(response.body)['score']
      get game_url(game)
      assert_match(/missionScore: \d+,/, response.body)
    end

    test 'the counts behind the score go out with it, as numbers only, and reproduce it' do
      game = create_game(ungated_scenario)
      post conclude_game_url(game)
      body = JSON.parse(response.body)
      counts = body['scoreCounts']

      assert_equal %w[aimsDone aimsTotal tasksDone tasksTotal], counts.keys.sort
      assert(counts.values.all?(Integer))
      made = BreakEscape::ScoreBreakdown.raw_score(*counts.values_at('tasksDone', 'tasksTotal', 'aimsDone', 'aimsTotal'))
      assert_equal body['score'], made.round

      get game_url(game)
      assert_match(/missionScoreCounts: \{/, response.body)

      with_game_slot do
        post conclude_game_url(game)
        assert_nil JSON.parse(response.body)['scoreCounts'], 'no score shown: no counts'
        get game_url(game)
        assert_match(/missionScoreCounts: null,/, response.body)
      end
    end

    test 'no counts when the stored ones do not produce the shown score' do
      game = create_game(ungated_scenario)
      post conclude_game_url(game)
      game.reload.update_columns(score: 100, tasks_completed: 0, objectives_completed: 0)

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal 100, body['score']
      assert_nil body['scoreCounts']
      get game_url(game)
      assert_match(/missionScoreCounts: null,/, response.body)
    end

    test 'the page config carries the score only for a concluded standalone game' do
      game = create_game(ungated_scenario)
      get game_url(game)
      assert_match(/missionScore: null,/, response.body, 'not concluded: no score')

      post conclude_game_url(game)
      get game_url(game)
      assert_match(/missionScore: \d+,/, response.body)

      with_game_slot do
        get game_url(game)
        assert_match(/missionScore: null,/, response.body, 'hosted: the host owns the number')
      end
    end

    # Carry-over (docs/agents/CARRY_OVER_PLAN.md 2.4): the credits of a Restart
    # replay refresh the story snapshot later missions import, and still roll.
    test 'a repeat conclude after a Restart refreshes the story snapshot and still answers alreadyConcluded' do
      game = create_game(gated_scenario, tasks: { 'submit_ssh_flag' => 'completed', 'submit_sudo_flag' => 'completed' })
      game.player_state['globalVariables'] = { 'choice' => 'first' }
      game.save!
      post conclude_game_url(game)
      assert_equal 'first', game.reload.player_state.dig('storySnapshot', 'globals', 'choice')

      game.reset_player_state! # wipes the flag tasks
      game.reload.player_state['globalVariables']['choice'] = 'second'
      game.save!

      post conclude_game_url(game)
      body = JSON.parse(response.body)

      assert_equal true, body['success']
      assert_equal true, body['alreadyConcluded']
      assert_equal 'second', game.reload.player_state.dig('storySnapshot', 'globals', 'choice')
      assert_equal false, game.player_state[Game::RUN_RESTARTED_KEY], 'the restarted run is closed'
    end

    test 'a forged restart key as a param never sets or flips the key through complete_task or conclude' do
      game = create_game(ungated_scenario)
      post conclude_game_url(game), params: { restartedAfterConclusion: true }
      assert_equal false, game.reload.player_state[Game::RUN_RESTARTED_KEY]
      game.reset_player_state!
      assert_equal true, game.reload.player_state[Game::RUN_RESTARTED_KEY]
      post conclude_game_url(game), params: { restartedAfterConclusion: 'banana' }
      assert_equal false, game.reload.player_state[Game::RUN_RESTARTED_KEY], 'closed by the conclusion, not by the param'
      game.reset_player_state!
      post complete_task_game_url(game, task_id: 'nothing'), params: { restartedAfterConclusion: false }, as: :json
      assert_equal true, game.reload.player_state[Game::RUN_RESTARTED_KEY]
    end

    test "cannot conclude another player's game" do
      game = Game.create!(mission: @mission, player: @other,
                          scenario_data: ungated_scenario, player_state: PLAYER_STATE.deep_dup)

      post conclude_game_url(game)

      assert_response :redirect, 'Pundit must deny this the way it denies every other game action.'
      game.reload
      assert_equal 'in_progress', game.status
    end

    private

    # Stand in for Hacktivity's GameSlot association, which does not exist in this app.
    def with_game_slot
      Game.define_method(:game_slot) { Object.new }
      yield
    ensure
      Game.send(:remove_method, :game_slot) if Game.method_defined?(:game_slot, false)
    end

    def with_standalone_mode(value)
      was = BreakEscape.configuration.standalone_mode
      BreakEscape.configuration.standalone_mode = value
      yield
    ensure
      BreakEscape.configuration.standalone_mode = was
    end

    def create_game(scenario, tasks: {})
      state = PLAYER_STATE.deep_dup
      tasks.each { |id, status| state['objectivesState']['tasks'][id] = { 'status' => status } }
      Game.create!(mission: @mission, player: @owner, scenario_data: scenario, player_state: state)
    end

    def base_scenario(conclusion_aim)
      {
        'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] } },
        'globalVariables' => { 'backdoor_fully_exploited' => false },
        'objectives' => [conclusion_aim]
      }
    end

    def gated_scenario(story_tasks: [])
      aim = {
        'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active',
        'missionConclusion' => true,
        'concludeRequires' => { 'tasksCompleted' => %w[submit_ssh_flag submit_sudo_flag] },
        'tasks' => [
          { 'taskId' => 'submit_ssh_flag',  'title' => 'SSH flag',  'type' => 'submit_flags', 'status' => 'active' },
          { 'taskId' => 'submit_sudo_flag', 'title' => 'sudo flag', 'type' => 'submit_flags', 'status' => 'active' }
        ]
      }
      story_tasks.each do |tid|
        aim['tasks'] << { 'taskId' => tid, 'title' => tid, 'type' => 'manual', 'status' => 'active' }
      end
      base_scenario(aim)
    end

    def ungated_scenario
      base_scenario({
        'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active',
        'missionConclusion' => true,
        'tasks' => [{ 'taskId' => 'talk_to_someone', 'title' => 'Talk', 'type' => 'manual', 'status' => 'active' }]
      })
    end

    def global_gated_scenario
      base_scenario({
        'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active',
        'missionConclusion' => true,
        'concludeRequires' => { 'globals' => ['backdoor_fully_exploited'] },
        'tasks' => [{ 'taskId' => 'talk_to_someone', 'title' => 'Talk', 'type' => 'manual', 'status' => 'active' }]
      })
    end
  end
end
