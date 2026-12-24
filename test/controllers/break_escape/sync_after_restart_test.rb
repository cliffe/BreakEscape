require 'test_helper'

module BreakEscape
  # Restart (POST /reset) and the page that asked for it. The page keeps the old run in memory
  # until reload() replaces it, and its pagehide flush always goes up during that reload (the
  # clock is forced on a pagehide). reset_player_state! drops lastSyncClientTs, so before this
  # fix that flush, or any sync still in flight, was taken as fresh and merged the old run's
  # globals and clock into the new one. Each run now has a runId (player_state, written by the
  # reset, shipped on the bootstrap); a sync naming another run writes nothing and answers 410.
  # A request with no runId key at all is taken (code from before run ids); an explicit null is
  # refused once the game has an id (the old page of a never-reset game sends null).
  class SyncAfterRestartTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)

      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end

      @game = Game.create!(
        mission: @mission, player: @owner,
        scenario_data: {
          'startRoom' => 'lobby',
          'rooms' => {
            'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] }
          },
          'globalVariables' => {}
        },
        player_state: {
          'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'unlockedObjects' => [],
          'inventory' => [], 'globalVariables' => {}, 'notes' => []
        }
      )
    end

    def sync(params)
      put sync_state_game_url(@game), params: params, as: :json
    end

    def ps
      @game.reload.player_state
    end

    # A Restart from a page that sends run ids (session-restart-confirm.js).
    def restart
      post reset_game_url(@game), params: { runIds: true }, as: :json
      assert_response :success
    end

    # A Restart from a page on older code: no runIds key.
    def legacy_restart
      post reset_game_url(@game), as: :json
      assert_response :success
    end

    def complete(task_id, params = {})
      post complete_task_game_url(@game, task_id: task_id), params: params, as: :json
    end

    def assert_other_run
      assert_response :gone
      body = JSON.parse(response.body)
      assert_equal 'restarted', body['error']
      refute_includes response.body, ps['runId'].to_s if ps['runId']
    end

    def old_flush(extra = {})
      { clientTs: 2000, globalVariables: { 'old_run_flag' => true },
        scenarioClock: { 'elapsedMs' => 900_000, 'timers' => { 'fired' => ['t_old'] } } }.merge(extra)
    end

    def bootstrap_run_id
      get scenario_game_url(@game), as: :json
      assert_response :success
      body = JSON.parse(response.body)
      refute body.key?('runId') && body['runId'].nil?, 'the bootstrap leaves the key out when there is no run id'
      body['runId']
    end

    test 'the old page flush after a Restart writes nothing into the new run' do
      old_run = bootstrap_run_id
      assert_nil old_run, 'a game never reset has no runId'
      sync(clientTs: 1000, runId: old_run, globalVariables: { 'seen' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'seen')

      restart
      assert_response :success
      refute_nil ps['runId'], 'the reset starts a new run id'

      sync(old_flush(runId: old_run))
      assert_response :gone
      assert_equal 'restarted', JSON.parse(response.body)['error']
      state = ps
      refute state['globalVariables'].key?('old_run_flag'), 'no old global'
      refute state['globalVariables'].key?('seen'), 'the reset wiped it and nothing put it back'
      assert_nil state['scenarioClock'], 'no old clock or fired timers (a grow-only merge would have kept them)'
    end

    test 'a second Restart moves the run on again; a page of the middle run is refused too' do
      restart
      middle = bootstrap_run_id
      refute_nil middle
      restart
      newest = bootstrap_run_id
      refute_equal middle, newest

      sync(old_flush(runId: middle))
      assert_response :gone
      refute ps['globalVariables'].key?('old_run_flag')
    end

    test 'the new page, naming the new run, saves as before' do
      restart
      run = bootstrap_run_id
      sync(clientTs: 5000, runId: run, globalVariables: { 'new_run_flag' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'new_run_flag')
    end

    test 'a Restart from older code gives no run id, and its saves with no runId are applied as before' do
      legacy_restart
      assert_nil ps['runId']
      get scenario_game_url(@game), as: :json
      refute JSON.parse(response.body).key?('runId')
      sync(clientTs: 5000, globalVariables: { 'legacy_flag' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'legacy_flag')
    end

    test 'a Restart from older code clears a run id a newer page set, and refuses nothing after' do
      restart
      refute_nil ps['runId']
      legacy_restart
      assert_nil ps['runId']
      sync(clientTs: 6000, globalVariables: { 'after_legacy' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'after_legacy')
    end

    # A game under way when this goes live: never restarted, so it has no run id until its next
    # Restart. Its saves are taken from a page opened before the update (no key) and from one
    # opened after it (null), and neither gives it an id.
    test 'a game already under way with no run id keeps saving, from an old page and a new one' do
      state = @game.player_state
      state['globalVariables'] = { 'earlier' => true }
      @game.update!(player_state: state)

      sync(clientTs: 1000, globalVariables: { 'old_page' => true })
      assert_response :success
      sync(clientTs: 2000, runId: bootstrap_run_id, globalVariables: { 'new_page' => true })
      assert_response :success

      globals = ps['globalVariables']
      %w[earlier old_page new_page].each { |key| assert_equal true, globals[key], key }
      refute ps.key?('runId'), 'a save never gives a game a run id'
    end

    test 'once the game has a run id, a save with no runId key is still taken' do
      restart
      sync(clientTs: 5000, globalVariables: { 'no_key' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'no_key')
    end

    test 'once the game has a run id, a save with an explicit null runId is refused' do
      restart
      sync(clientTs: 5001, runId: nil, globalVariables: { 'null_key' => true })
      assert_other_run
      refute ps['globalVariables'].key?('null_key')
    end

    test 'a task completion with no runId key on a game with a run id reaches the usual checks' do
      restart
      complete('no_such_task')
      refute_equal 410, response.status
    end

    test 'a task completion with an explicit null runId is refused once the game has a run id' do
      restart
      before = @game.reload.tasks_completed
      complete('any_task', runId: nil)
      assert_other_run
      assert_equal before, @game.reload.tasks_completed
    end

    test 'a task completion with a null runId on a game with no run id reaches the usual checks' do
      complete('no_such_task', runId: nil)
      refute_equal 410, response.status
    end

    test 'a task completion naming a run on a game with no run id is refused' do
      complete('any_task', runId: 'aaaaaaaaaaaaaaaa')
      assert_other_run
      assert_equal 0, @game.reload.tasks_completed
    end

    test 'after an older-code Restart clears the id, a tab still naming the cleared run is refused' do
      restart
      cleared = ps['runId']
      legacy_restart
      assert_nil ps['runId']
      sync(clientTs: 8000, runId: cleared, globalVariables: { 'stale_tab' => true })
      assert_other_run
      refute ps['globalVariables'].key?('stale_tab')
      complete('any_task', runId: cleared)
      assert_other_run
      # The page loaded after that Restart names no run (null) and saves as before.
      sync(clientTs: 8001, runId: nil, globalVariables: { 'fresh_tab' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'fresh_tab')
    end

    test 'a save sent before the Restart and landing after it (in flight) writes nothing, grow-only parts included' do
      old_run = bootstrap_run_id
      # The page built this save against the old run; the Restart commits first.
      in_flight = old_flush(runId: old_run, triggeredEvents: ['old_event'], clientTs: 999_999)
      restart
      sync(in_flight)
      assert_other_run
      state = ps
      assert_nil state['scenarioClock']
      assert_nil state['triggeredEvents'].presence
      refute state['globalVariables'].key?('old_run_flag')
    end

    test 'malformed run ids are refused and never stored or echoed' do
      restart
      current = ps['runId']
      ['', 'ABCDEF0123456789', 'abc', '0123456789abcdef0', "#{current}\n", '<script>x</script>', 12_345, [current], { 'id' => current }].each do |bad|
        sync(clientTs: 7000, runId: bad, globalVariables: { 'odd' => true })
        assert_response :gone, "refused: #{bad.inspect}"
        refute_includes response.body, '<script>'
        refute ps['globalVariables'].key?('odd')
        assert_equal current, ps['runId']
      end
    end

    test 'a client cannot set the run id through sync_state' do
      # A game with no run id: naming one is refused, and none is stored.
      sync(clientTs: 1000, runId: 'aaaaaaaaaaaaaaaa', globalVariables: { 'x' => true })
      assert_response :gone
      assert_nil ps['runId']
      # The current run: a save that also tries to plant a new id anywhere leaves it as it was.
      restart
      current = ps['runId']
      sync(clientTs: 2000, runId: current, playerState: { 'runId' => 'bbbbbbbbbbbbbbbb' },
           globalVariables: { 'runId' => 'bbbbbbbbbbbbbbbb' }, 'runIds' => true)
      assert_response :success
      assert_equal current, ps['runId']
      get scenario_game_url(@game), as: :json
      assert_equal current, JSON.parse(response.body)['runId']
    end

    test 'a task completion from another run writes nothing' do
      old_run = bootstrap_run_id
      restart
      before = @game.reload.tasks_completed
      [{ runId: old_run }, { runId: nil }, { runId: 'cccccccccccccccc' }, { runId: { 'x' => 1 } }].each do |params|
        complete('any_task', params)
        assert_response :gone, "refused: #{params.inspect}"
        assert_equal before, @game.reload.tasks_completed
      end
    end

    test 'a task completion naming the current run reaches the usual checks' do
      restart
      complete('no_such_task', runId: ps['runId'])
      refute_equal 410, response.status, 'the run check passes; the task checks answer'
    end

    test 'a task completion with no runId on a game with no run id reaches the usual checks' do
      complete('no_such_task')
      refute_equal 410, response.status
    end

    test 'two Restarts in a row: only the newest run saves' do
      restart
      first = ps['runId']
      restart
      second = ps['runId']
      refute_equal first, second
      sync(clientTs: 1, runId: first, globalVariables: { 'first' => true })
      assert_other_run
      sync(clientTs: 2, runId: second, globalVariables: { 'second' => true })
      assert_response :success
      refute ps['globalVariables'].key?('first')
      assert_equal true, ps.dig('globalVariables', 'second')
    end

    test 'a runId that is not a string is refused' do
      sync(clientTs: 1000, runId: { 'x' => 1 }, globalVariables: { 'odd' => true })
      assert_response :gone
      refute ps['globalVariables'].key?('odd')
    end

    test 'Restart still keeps VM keys, avatars and the story snapshot' do
      kept = {
        'vm_set_id' => 7, 'vm_ips' => { 'a' => '10.0.0.1' }, 'flags_by_vm' => { 'a' => ['f'] },
        'standalone_flags' => ['s'],
        AvatarUnlocks::STATE_KEY => ['x'],
        CarryOver::SNAPSHOT_KEY => { 'at' => '2026-01-01T00:00:00Z', 'globals' => { 'g' => true } }
      }
      @game.update!(player_state: @game.player_state.merge(kept).merge('lastSyncClientTs' => 1))
      restart
      assert_response :success
      state = ps
      kept.each { |k, v| assert_equal v, state[k], "#{k} survives the reset" }
      assert_nil state['lastSyncClientTs']
      assert_match(/\A[0-9a-f]{16}\z/, state['runId'])
    end
  end
end
