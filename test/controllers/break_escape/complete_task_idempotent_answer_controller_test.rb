require 'test_helper'

module BreakEscape
  # The "Already completed" answer of the completion route (objective retry plan 3.10, R8 and R10):
  # it carries skippedTasks and missionConcludedAt for the player's own game, and for nobody the game
  # policy does not already let complete tasks in it.
  class CompleteTaskIdempotentAnswerControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    NEW_KEYS = %w[skippedTasks missionConcludedAt].freeze
    SHAPES = {
      json: {},
      browser: { headers: { 'CONTENT_TYPE' => 'application/json', 'ACCEPT' => '*/*' } }
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)
      @other   = break_escape_demo_users(:other_user)
      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      {
        'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => { 'north' => 'vault' }, 'objects' => [] },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'key', 'objects' => [] }
        },
        'objectives' => [
          { 'aimId' => 'rite', 'title' => 'Finish', 'status' => 'active', 'order' => 0,
            'missionConclusion' => true, 'concludeRequires' => {}, 'tasks' => [
              { 'taskId' => 'final', 'title' => 'Final', 'type' => 'manual', 'status' => 'active',
                'skipsOnComplete' => %w[sib_a sib_b] },
              { 'taskId' => 'sib_a', 'title' => 'A', 'type' => 'manual', 'status' => 'active' },
              { 'taskId' => 'sib_b', 'title' => 'B', 'type' => 'manual', 'status' => 'active' }
            ] },
          { 'aimId' => 'extra', 'title' => 'Extra', 'status' => 'active', 'order' => 1, 'tasks' => [
            { 'taskId' => 'open_vault', 'title' => 'Open the vault', 'type' => 'unlock_room',
              'targetRoom' => 'vault', 'status' => 'active' }
          ] }
        ]
      }
    end

    # A game owned by player, with 'final' already completed (mission concluded, siblings skipped).
    def create_game(player)
      game = create_access_game(
        mission: @mission, player: player, scenario: scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] }
      )
      result = game.complete_task!('final')
      assert_equal %w[sib_a sib_b], result[:skippedTasks]
      assert game.reload.mission_concluded_at.present?
      game
    end

    def post_task(game, task_id, shape)
      post complete_task_game_url(game, task_id: task_id), **SHAPES.fetch(shape).merge(shape == :json ? { as: :json } : {})
    end

    # Run the block with the request's current player replaced (nil is no current player).
    def acting_as(player)
      GamesController.define_method(:current_player) { player }
      yield
    ensure
      GamesController.remove_method(:current_player)
    end

    def assert_no_new_keys
      NEW_KEYS.each { |key| assert_not_includes response.body, key, "#{key} leaked in the refusal" }
    end

    def assert_refused(shape)
      if shape == :json
        assert_response :forbidden
        assert_equal({ 'error' => 'Not authorized' }, JSON.parse(response.body))
      else
        assert_response :redirect
        assert_not response.media_type.to_s.include?('json'), 'the browser shape gets no JSON body'
      end
      assert_no_new_keys
    end

    def assert_answers_with_keys
      assert_response :success
      json = JSON.parse(response.body)
      assert_equal 'Already completed', json['message']
      assert_equal %w[sib_a sib_b], json['skippedTasks']
      assert json['missionConcludedAt'].present?
    end

    # R8
    test 'the second post answers with skippedTasks and the on_task_complete hook ran once' do
      game = create_access_game(mission: @mission, player: @owner, scenario: scenario,
                                player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
      calls = 0
      previous = BreakEscape.configuration.on_task_complete
      BreakEscape.configuration.on_task_complete = ->(_g) { calls += 1 }
      begin
        post complete_task_game_url(game, task_id: 'final'), as: :json
        assert_response :success
        assert_equal %w[sib_a sib_b], JSON.parse(response.body)['skippedTasks']
        post complete_task_game_url(game, task_id: 'final'), as: :json
        assert_response :success
        json = JSON.parse(response.body)
        assert_equal 'Already completed', json['message']
        assert_equal %w[sib_a sib_b], json['skippedTasks']
        assert_equal game.reload.mission_concluded_at.iso8601, json['missionConcludedAt']
        assert_equal false, json['missionConcluded']
        assert_equal 1, calls, 'the hook fired once'
      ensure
        BreakEscape.configuration.on_task_complete = previous
      end
    end

    # R10 (a), (b)
    test "another player's game is refused on both shapes with neither key" do
      game = create_game(@other)
      SHAPES.each_key do |shape|
        post_task(game, 'final', shape)
        assert_refused(shape)
      end
    end

    # R10 (c). This is a nil current player in the standalone host (which has no signed-out state), so it
    # pins that the policy refuses a nil user and the keys are absent. On Hacktivity the host's own sign-in
    # check answers first with a redirect, so a signed-out browser never sees this 403 body.
    test 'no current player is refused on both shapes with neither key' do
      game = create_game(@owner)
      acting_as(nil) do
        SHAPES.each_key do |shape|
          post_task(game, 'final', shape)
          assert_refused(shape)
        end
      end
    end

    # R10 (d)
    test 'an admin gets the answer with the keys on both shapes' do
      game = create_game(@other)
      @owner.update!(role: 'admin')
      # No stub: the standalone current_player is DemoUser.first, the test_user row updated above.
      SHAPES.each_key do |shape|
        post_task(game, 'final', shape)
        assert_answers_with_keys
      end
    end

    # R10 (e)
    test 'a managing account manager gets the keys; a non-managing one is refused (both shapes)' do
      game = create_game(@other)
      @owner.update!(role: 'account_manager')
      # This host has no organisations (DemoUser has no org_id), so every account manager manages.
      assert GamePolicy.new(@owner, game).complete_task?
      SHAPES.each_key do |shape|
        post_task(game, 'final', shape)
        assert_answers_with_keys
      end

      # A manager from an organisation, over a player who has none: not the player's manager.
      # DemoUser cannot carry organisations, so a singleton org_id stands in; the policy line that refuses
      # is `record.player.respond_to?(:org_id)`. The two-organisation cases (same org allowed, different
      # org refused) are in test/unit/break_escape/policy_test.rb.
      outsider = @owner
      outsider.define_singleton_method(:org_id) { 7 }
      assert_not GamePolicy.new(outsider, game).complete_task?
      acting_as(outsider) do
        SHAPES.each_key do |shape|
          post_task(game, 'final', shape)
          assert_refused(shape)
        end
      end
    end

    # R10 (f)
    test 'the owner posting a task that is not completed gets neither key' do
      game = create_game(@owner)
      SHAPES.each_key do |shape|
        post_task(game, 'open_vault', shape)
        json = JSON.parse(response.body)
        assert_equal false, json['success']
        assert_equal 'Room not unlocked', json['error']
        assert_not_equal 'Already completed', json['message']
        assert_not json.key?('skippedTasks'), 'skippedTasks present for a task the server refused'
        assert_not json.key?('missionConcludedAt'), 'missionConcludedAt present for a task the server refused'
        assert_response :unprocessable_entity
        assert_no_new_keys
      end
    end

    # The owner's own completed task, for contrast
    test 'the owner gets the keys on both shapes' do
      game = create_game(@owner)
      SHAPES.each_key do |shape|
        post_task(game, 'final', shape)
        assert_answers_with_keys
      end
    end
  end
end
