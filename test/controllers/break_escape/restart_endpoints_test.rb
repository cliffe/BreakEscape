require 'test_helper'

# Slice 2 of tmp/handover/be0/plans/RESTART_AFTER_CONCLUSION_PLAN.md: the
# restart-after-conclusion key at the HTTP boundary. Slices 1a and 1b test the
# model; this drives the real routes, filters and Pundit, and checks that no
# request can read, set, clear or flip `restartedAfterConclusion`, that the
# host's columns and hooks are untouched by a repeat conclusion, and that
# access per role is as it was.
module BreakEscape
  class RestartEndpointsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    KEY = Game::RUN_RESTARTED_KEY
    STAMP = Time.utc(2026, 3, 1, 12, 0, 0, 123_456)
    FLAG = 'flag{one}'.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user) # current_player in standalone
      @other   = break_escape_demo_users(:other_user)
      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @game_hooks = 0
      @task_hooks = 0
      @saved_game_hook = BreakEscape.configuration.on_game_complete
      @saved_task_hook = BreakEscape.configuration.on_task_complete
      BreakEscape.configuration.on_game_complete = ->(_g) { @game_hooks += 1 }
      BreakEscape.configuration.on_task_complete = ->(_g) { @task_hooks += 1 }
    end

    teardown do
      BreakEscape.configuration.on_game_complete = @saved_game_hook
      BreakEscape.configuration.on_task_complete = @saved_task_hook
    end

    # ---- fixtures -------------------------------------------------------------------------------

    # Conclusion aim 'finish' with manual t1 and t2; credits: a bond_visualiser screen; flag: a
    # submit_flags task on a flag station instead of t2.
    def scenario(credits: false, flag: false)
      tasks = [{ 'taskId' => 't1', 'title' => 'One', 'type' => 'manual', 'status' => 'active' }]
      tasks << (flag ? { 'taskId' => 'task_flags', 'title' => 'Flag', 'type' => 'submit_flags', 'status' => 'active',
                         'targetFlags' => ['target_vm-flag1'] }
                     : { 'taskId' => 't2', 'title' => 'Two', 'type' => 'manual', 'status' => 'active' })
      aim = { 'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active', 'missionConclusion' => true, 'tasks' => tasks }
      aim['conclusionScreen'] = { 'type' => 'bond_visualiser' } if credits
      data = { 'startRoom' => 'lobby',
               'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] } },
               'objectives' => [aim,
                                { 'aimId' => 'side', 'title' => 'Side', 'status' => 'active',
                                  'tasks' => [{ 'taskId' => 'c1', 'title' => 'Collect', 'type' => 'collect_items',
                                                'status' => 'active', 'targetCount' => 3 }] }] }
      if flag
        data['flags'] = { 'target_vm' => { 'flag_1' => FLAG } }
        data['rooms']['lobby']['objects'] << { 'type' => 'flag-station', 'id' => 'station_a', 'name' => 'Station A',
                                               'acceptsVms' => ['target_vm'], 'flags' => ['target_vm:flag_1'] }
      end
      data
    end

    def build(player: @owner, **opts)
      create_access_game(mission: @mission, player: player, scenario: scenario(**opts),
                         player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
    end

    # A game concluded by play, then reset: the key is true, the column is the first conclusion's.
    def restarted(**opts)
      game = build(**opts)
      conclude_by_play(game, flag: opts[:flag])
      game.reset_player_state!
      reset_counters
      game.reload
    end

    # A game concluded by play (the key is false afterwards).
    def concluded(**opts)
      game = build(**opts)
      conclude_by_play(game, flag: opts[:flag])
      reset_counters
      game.reload
    end

    def conclude_by_play(game, flag: false)
      game.complete_task!('t1')
      flag ? game.process_flag_task_completions!(['target_vm-flag1']) : game.complete_task!('t2')
      assert game.reload.mission_concluded_at.present?
    end

    # An old-shape row: column and status set by hand, no key, state as given. Nothing settled.
    def old_row(objectives_state: nil, **opts)
      game = build(**opts)
      state = game.player_state.except(KEY)
      state['objectivesState'] = objectives_state if objectives_state
      game.update_columns(player_state: state, mission_concluded_at: STAMP, status: 'completed', completed_at: STAMP)
      reset_counters
      Game.find(game.id)
    end

    def reset_counters
      @game_hooks = 0
      @task_hooks = 0
    end

    def key_of(game)
      game.reload.player_state[KEY]
    end

    def columns(game)
      game.reload.slice(:mission_concluded_at, :status, :completed_at).transform_values { |v| v.respond_to?(:iso8601) ? v.iso8601(6) : v }
    end

    def json
      JSON.parse(response.body)
    end

    def page_value(name)
      response.body[/#{name}: ([^,\n]+),/, 1]
    end

    def post_task(game, task_id, **opts)
      post complete_task_game_url(game, task_id: task_id), as: :json, **opts
    end

    # Run the block with the request's current player replaced (nil is no current player).
    def acting_as(player)
      GamesController.define_method(:current_player) { player }
      yield
    ensure
      GamesController.remove_method(:current_player)
    end

    # ---- old-shape row, real path -------------------------------------------------------------------

    test 'an old-shape row: loads stamp nothing, the first write stamps true, the run concludes again' do
      game = old_row
      get game_url(game)
      assert_response :success
      assert_equal 'null', page_value('missionConcludedAt'), 'an old reset row reads in play'
      get room_game_url(game, room_id: 'lobby')
      assert_response :success
      assert_not game.reload.player_state.key?(KEY), 'page and room loads write nothing'

      post_task(game, 't1')
      assert_response :success
      assert_equal true, json['success']
      assert_equal false, json['missionConcluded']
      assert_equal true, key_of(game), 'the first write request stamps true'

      post_task(game, 't1')
      assert_equal 'Already completed', json['message']
      assert_not json.key?('missionConcludedAt'), 'mid-run the re-post carries no conclusion stamp'
      get game_url(game)
      assert_equal 'null', page_value('missionConcludedAt'), 'a second show mid-run is still in play'

      before = columns(game)
      post_task(game, 't2')
      assert_equal true, json['missionConcluded']
      assert_equal false, key_of(game)
      assert_equal before, columns(game), 'the host record is untouched'
      assert_equal 0, @game_hooks, 'the completion hook does not fire again'
      get game_url(game)
      assert_equal STAMP.iso8601.to_json, page_value('missionConcludedAt').sub(/\.\d+/, ''),
                   'the page shows the original timestamp'
    end

    test 'reset then re-conclusion by complete_task brings the page key back with the original timestamp' do
      game = concluded
      original = game.mission_concluded_at.iso8601
      post reset_game_url(game)
      get game_url(game)
      assert_equal 'null', page_value('missionConcludedAt')
      post_task(game, 't1')
      post_task(game, 't2')
      assert_equal true, json['missionConcluded']
      get game_url(game)
      assert_equal original.to_json, page_value('missionConcludedAt')
      assert_equal 0, @game_hooks
    end

    test 'reset then re-conclusion through /conclude on a credits fixture replays the credits and the cover' do
      game = concluded(credits: true)
      get game_url(game)
      assert_equal 'true', page_value('replaysCredits')
      post reset_game_url(game)
      get game_url(game)
      assert_equal 'false', page_value('replaysCredits'), 'a restarted run replays nothing'
      post conclude_game_url(game)
      assert_equal true, json['alreadyConcluded']
      get game_url(game)
      assert_equal 'true', page_value('replaysCredits')
      assert_not_equal 'null', page_value('missionConcludedAt')
      assert_equal false, key_of(game)
    end

    test 'flag route: after /flags concludes a restarted run, complete_task answers Already completed with the stamp' do
      game = restarted(flag: true)
      assert_equal true, key_of(game)
      post_task(game, 't1')
      post flags_game_url(game), params: { flag: FLAG, stationId: 'station_a' }, as: :json
      assert_response :success
      assert_equal false, key_of(game), 'the flag route closed the restarted run'
      post_task(game, 'task_flags')
      assert_equal 'Already completed', json['message']
      assert_equal false, json['missionConcluded']
      assert json['missionConcludedAt'].present?
    end

    # ---- the key never leaves the server ----------------------------------------------------------

    test 'no response on a restarted game contains the key' do
      game = restarted
      get game_url(game)
      assert_not_includes response.body, KEY
      get room_game_url(game, room_id: 'lobby')
      assert_not_includes response.body, KEY
      get objectives_game_url(game)
      assert_not_includes response.body, KEY
      put sync_state_game_url(game), params: { currentRoom: 'lobby' }, as: :json
      assert_not_includes response.body, KEY
      post_task(game, 't1')
      assert_not_includes response.body, KEY
      post skip_task_game_url(game, task_id: 't2'), as: :json
      assert_not_includes response.body, KEY
      post conclude_game_url(game)
      assert_not_includes response.body, KEY
      post reset_game_url(game)
      assert_not_includes response.body, KEY
      post new_session_game_url(game)
      assert_not_includes response.body, KEY
    end

    # ---- hostile input ----------------------------------------------------------------------------

    test 'sync_state cannot set, clear or flip the key, whether it is true, false or absent' do
      [true, false, :absent].each do |start|
        game = start == :absent ? old_row : restarted
        game.update_columns(player_state: game.player_state.merge(KEY => false)) if start == false
        before = game.reload.player_state[KEY]
        forged = [true, false, 'banana', 1, nil, { 'x' => 1 }]
        forged.each do |value|
          put sync_state_game_url(game),
              params: { KEY => value, globalVariables: { KEY => value }, objectivesState: { KEY => value },
                        clientTs: Time.now.to_i * 1000 }, as: :json
          after = game.reload.player_state
          if start == :absent
            assert_not after.key?(KEY), "absent key written by #{value.inspect}"
          else
            assert_equal before, after[KEY], "#{start} changed by #{value.inspect}"
          end
          assert_not_includes (after['objectivesState'] || {}).keys, KEY
        end
      end
    end

    test 'the key sent as a param to reset, complete_task, conclude and show is ignored' do
      game = restarted
      [true, false, 'banana', 7].each do |value|
        get game_url(game), params: { KEY => value }
        post_task(game, 'nothing', params: { KEY => value })
        assert_equal true, key_of(game), "show or complete_task took #{value.inspect}"
      end
      post reset_game_url(game), params: { KEY => false }
      assert_equal true, key_of(game)
      done = concluded
      post reset_game_url(done), params: { KEY => false }
      assert_equal true, key_of(done), 'reset sets the key whatever the param says'
      done.update_columns(player_state: done.player_state.merge(KEY => true))
      post conclude_game_url(done), params: { KEY => 'banana' }
      assert_equal false, key_of(done), 'closed by the conclusion, never by the param'
      assert_includes [true, false], key_of(done)
    end

    test 'a forged completedAt through sync_state or update_task_progress never reaches a stored entry' do
      game = build
      forged = '2000-01-01T00:00:00Z'
      put sync_state_game_url(game),
          params: { objectivesState: { 'tasks' => { 't1' => { 'status' => 'completed', 'completedAt' => forged } } },
                    clientTs: Time.now.to_i * 1000 }, as: :json
      put update_task_progress_game_url(game, task_id: 'c1'),
          params: { progress: 1, completedAt: forged, status: 'completed' }, as: :json
      put update_task_progress_game_url(game, task_id: 't1'), params: { progress: 1, completedAt: forged }, as: :json
      tasks = game.reload.player_state.dig('objectivesState', 'tasks') || {}
      assert_not_includes tasks.to_json, forged
      assert_not_equal 'completed', tasks.dig('t1', 'status')
      assert_equal({ 'progress' => 1 }, tasks['c1'].slice('progress', 'completedAt', 'status'))
    end

    # ---- D3: a bare /conclude on a restarted run ---------------------------------------------------

    test 'D3: /conclude on a restarted run, by the owner and by an admin, changes no column and fires no hook' do
      [:owner, :admin].each do |who|
        game = restarted
        columns_before = columns(game)
        score = game.calculate_task_score.round
        if who == :admin
          other_game = restarted(player: @other)
          @owner.update!(role: 'admin')
          game = other_game
          columns_before = columns(game)
          score = game.calculate_task_score.round
        end
        post conclude_game_url(game)
        assert_response :success, "#{who}: #{response.body}"
        assert_equal true, json['alreadyConcluded'], who.to_s
        assert_equal columns_before, columns(game), "#{who} changed a host column"
        assert_equal 0, @game_hooks + @task_hooks, "#{who} fired a hook"
        assert_equal score, game.reload.score, who.to_s
        assert_equal false, key_of(game)
        if who == :owner
          get game_url(game)
          assert_not_equal 'null', page_value('missionConcludedAt'), 'the next load shows concluded'
        end
        @owner.update!(role: 'user') if who == :admin
      end
    end

    # ---- access per role -------------------------------------------------------------------------

    test 'show, reset and conclude behave as before for the owner, an admin and a managing account manager' do
      {
        owner:   ->(_g) { nil },
        admin:   ->(_g) { @owner.update!(role: 'admin') },
        manager: ->(_g) { @owner.update!(role: 'account_manager') }
      }.each do |who, setup_role|
        game = who == :owner ? concluded : concluded(player: @other)
        setup_role.call(game)
        get game_url(game)
        assert_response :success, "#{who} show"
        post conclude_game_url(game)
        assert_response :success, "#{who} conclude"
        assert_equal true, json['alreadyConcluded']
        post reset_game_url(game)
        assert_response :success, "#{who} reset"
        assert_equal true, key_of(game), who.to_s
        @owner.update!(role: 'user')
      end
    end

    test 'an old-shape row read by the owner, an admin and a managing account manager shows null and writes nothing' do
      { owner: 'user', admin: 'admin', manager: 'account_manager' }.each do |who, role|
        game = old_row(player: who == :owner ? @owner : @other)
        @owner.update!(role: role)
        snapshot = game.reload.player_state.deep_dup
        get game_url(game)
        assert_response :success, who.to_s
        assert_equal 'null', page_value('missionConcludedAt'), who.to_s
        get room_game_url(game, room_id: 'lobby')
        # show's avatar sync may add unlockedAvatars (as for any load); nothing else changes.
        assert_equal snapshot.except('unlockedAvatars'), game.reload.player_state.except('unlockedAvatars'),
                     "#{who}: a read wrote state"
        assert_not game.player_state.key?(KEY), "#{who}: a read stamped the key"
        assert_equal STAMP.iso8601(6), game.mission_concluded_at.iso8601(6)
        @owner.update!(role: 'user')
      end
    end

    test 'a non-owner is refused on a concluded game and on an old-shape row, and no key is written' do
      [concluded(player: @other), old_row(player: @other)].each do |game|
        snapshot = game.reload.player_state.deep_dup
        columns_before = columns(game)
        get game_url(game)
        assert_response :redirect
        post conclude_game_url(game)
        assert_response :redirect
        post reset_game_url(game)
        assert_response :redirect
        post_task(game, 't1')
        assert_response :forbidden
        assert_equal snapshot, game.reload.player_state
        assert_equal columns_before, columns(game)
      end
    end

    test 'a signed-out request is refused on show, reset and conclude' do
      game = concluded
      snapshot = game.reload.player_state.deep_dup
      acting_as(nil) do
        get game_url(game)
        assert_not_equal 200, response.status
        post reset_game_url(game)
        assert_not_equal 200, response.status
        post conclude_game_url(game)
        assert_not_equal 200, response.status
      end
      assert_equal snapshot, game.reload.player_state
    end

    test 'an account manager from another organisation is refused and writes nothing' do
      game = concluded
      outsider = @other
      outsider.update!(role: 'account_manager')
      outsider.define_singleton_method(:org_id) { 7 }
      snapshot = game.reload.player_state.deep_dup
      acting_as(outsider) do
        post reset_game_url(game)
        assert_response :redirect
        post conclude_game_url(game)
        assert_response :redirect
      end
      assert_equal snapshot, game.reload.player_state
    ensure
      outsider&.update!(role: 'user')
    end

    # ---- new session ------------------------------------------------------------------------------

    test 'a New Session from a restarted game starts with no key' do
      game = restarted
      post new_session_game_url(game)
      assert_response :success
      fresh = Game.where(player: @owner, mission: @mission).where.not(id: game.id).order(:created_at).last
      assert fresh
      assert_not fresh.player_state.key?(KEY)
      assert_nil fresh.mission_concluded_at
    end
  end
end
