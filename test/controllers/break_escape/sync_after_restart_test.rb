require 'test_helper'

module BreakEscape
  # Restart (POST /reset) and the page that asked for it. The page keeps the old run in memory
  # until reload() replaces it, and its pagehide flush always goes up during that reload (the
  # clock is forced on a pagehide). reset_player_state! drops lastSyncClientTs, so before this
  # fix that flush, or any sync still in flight, was taken as fresh and merged the old run's
  # globals and clock into the new one. Each run now has a runId (player_state, written by the
  # reset, shipped on the bootstrap); a sync naming another run writes nothing and answers 410.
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

    def old_flush(extra = {})
      { clientTs: 2000, globalVariables: { 'old_run_flag' => true },
        scenarioClock: { 'elapsedMs' => 900_000, 'timers' => { 'fired' => ['t_old'] } } }.merge(extra)
    end

    def bootstrap_run_id
      get scenario_game_url(@game), as: :json
      assert_response :success
      body = JSON.parse(response.body)
      assert body.key?('runId'), 'the bootstrap always names the run (null before any reset)'
      body['runId']
    end

    test 'the old page flush after a Restart writes nothing into the new run' do
      old_run = bootstrap_run_id
      assert_nil old_run, 'a game never reset has no runId'
      sync(clientTs: 1000, runId: old_run, globalVariables: { 'seen' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'seen')

      post reset_game_url(@game), as: :json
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
      post reset_game_url(@game), as: :json
      middle = bootstrap_run_id
      refute_nil middle
      post reset_game_url(@game), as: :json
      newest = bootstrap_run_id
      refute_equal middle, newest

      sync(old_flush(runId: middle))
      assert_response :gone
      refute ps['globalVariables'].key?('old_run_flag')
    end

    test 'the new page, naming the new run, saves as before' do
      post reset_game_url(@game), as: :json
      run = bootstrap_run_id
      sync(clientTs: 5000, runId: run, globalVariables: { 'new_run_flag' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'new_run_flag')
    end

    test 'a request with no runId key (a page from before this change) is applied as before' do
      post reset_game_url(@game), as: :json
      sync(clientTs: 5000, globalVariables: { 'legacy_flag' => true })
      assert_response :success
      assert_equal true, ps.dig('globalVariables', 'legacy_flag')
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
      post reset_game_url(@game), as: :json
      assert_response :success
      state = ps
      kept.each { |k, v| assert_equal v, state[k], "#{k} survives the reset" }
      assert_nil state['lastSyncClientTs']
      assert_match(/\A[0-9a-f]{16}\z/, state['runId'])
    end
  end
end
