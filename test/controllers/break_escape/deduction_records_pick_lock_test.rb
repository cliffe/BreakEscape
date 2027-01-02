require 'test_helper'
require 'timeout'
require_relative '../../lib/break_escape/topic_clues_test'

# POST deduction/records_pick sent twice at once (H7b R1): one pick per desk. The lock is the controller's
# with_game_lock (@game.with_lock reloads the row FOR UPDATE): the second request loads the game before the first
# writes, waits at the lock, then re-reads and replays the stored cell. Threads need real commits, so this class is
# not transactional and removes the games it makes.
module BreakEscape
  class DeductionRecordsPickLockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    self.use_transactional_tests = false

    DESK = 'fd_desk'.freeze

    # Holds the first pick inside its lock until released, after the game row has been re-read.
    module Pause
      def do_topic_records_pick!(params)
        gate = Thread.current[:records_pause]
        if gate
          Thread.current[:records_pause] = nil
          gate[:inside].push(true)
          gate[:release].pop
        end
        super
      end
    end

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @games = []
      BreakEscape::Game.prepend(Pause) unless BreakEscape::Game < Pause
    end

    teardown do
      BreakEscape::Game.where(id: @games.map(&:id)).delete_all
    end

    def make_game
      s = TopicCluesTest.config.deep_dup
      s['social']['deduction']['topicClues']['staffRecords'] =
        [{ 'pc' => DESK, 'name' => 'the front desk records', 'doomSource' => 'export' }]
      s['startRoom'] = 'lobby'
      s['rooms'] = { 'lobby' => { 'type' => 'room_office', 'connections' => {},
                                  'objects' => [{ 'id' => DESK, 'type' => 'pc', 'name' => 'Front desk PC', 'lockType' => 'login',
                                                  'locked' => true, 'contents' => [] }],
                                  'npcs' => [{ 'id' => 'desk_admin', 'displayName' => 'Desk administrator',
                                               'npcType' => 'person', 'accountOnly' => true,
                                               'creds' => { 'username' => 'admin', 'password' => 'y' } }] } }
      s['doom'] = { 'label' => 'Tide', 'max' => 100, 'start' => 0, 'style' => 'tide', 'thresholds' => [],
                    'sources' => { 'export' => { 'amount' => 7, 'reason' => 'An export was logged', 'repeat' => 2 } } }
      s['globalVariables'] = { 'doom_level' => 0 }
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} },
             'sessions' => { DESK => { 'id' => 'desk_admin', 'via' => 'technique', 'access' => 'admin' } } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: s, player_state: ps)
      @games << game
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
      game.save!
      game
    end

    # The first post stops inside the lock; the second then loads the game (the copy before the first writes) and must
    # wait at the lock. Returns both [status, body].
    def post_twice(game, one, two)
      gate = { inside: Queue.new, release: Queue.new }
      first = second = nil
      second_done = Queue.new
      path = deduction_records_pick_game_path(game)
      a = Thread.new do
        Thread.current[:records_pause] = gate
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post path, params: one, as: :json
          first = [s.response.status, s.response.parsed_body]
        end
      end
      assert Timeout.timeout(30) { gate[:inside].pop }, 'the first pick never reached its lock'
      b = Thread.new do
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post path, params: two, as: :json
          second = [s.response.status, s.response.parsed_body]
          second_done.push(true)
        end
      end
      sleep 0.7
      assert second_done.empty?, 'the second pick ran while the first held the game lock'
      gate[:release].push(true)
      a.join(15)
      b.join(15)
      [first, second]
    end

    test 'two picks at once for different people: one clue earned, one cost, the second replays it' do
      game = make_game
      first, second = post_twice(game, { pc: DESK, suspect: 's1', topic: 'location' },
                                 { pc: DESK, suspect: 's2', topic: 'belongings' })
      assert_equal [200, 200], [first[0], second[0]]
      assert_nil first[1]['repeat']
      assert second[1]['repeat'], second[1].inspect
      assert_equal ['tc_s1_location_0'], first[1]['facts'].keys
      assert_equal first[1]['facts'].keys, second[1]['facts'].keys
      state = game.reload.player_state
      assert_equal ['tc_s1_location_0'], Array(state.dig('deduction', 'earned')), 'exactly one clue'
      assert_equal({ DESK => 'tc_s1_location_0' }, state.dig('deduction', 'recordsPicks'))
      assert_equal 7, state.dig('doom', 'added').to_i, 'charged once'
    end
  end
end
