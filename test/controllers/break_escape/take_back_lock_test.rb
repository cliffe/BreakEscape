require 'test_helper'
require 'timeout'
require_relative '../../support/hiding_scenario'

# Two take-backs of one device sent together give one item: a hidden access point and a fitted
# keylogger. The lock is the controller's with_game_lock: the second request loads the game before
# the first writes, waits at the lock, then re-reads and is refused. Threads need real commits, so
# this class is not transactional and removes the games it makes (as DeductionBodySearchLockTest).
module BreakEscape
  class TakeBackLockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include HidingScenario
    self.use_transactional_tests = false

    # Holds the first take-back inside its lock until released, after the row has been re-read.
    module Pause
      def retrieve_device!(item_id, on: nil)
        gate = Thread.current[:take_back_pause]
        if gate
          Thread.current[:take_back_pause] = nil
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

    def make_game(scenario, state)
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player,
                                scenario: scenario, player_state: state)
      @games << game
      game
    end

    # The first request stops inside the lock; the second must wait there. Returns both [status, body].
    def race(game, params)
      gate = { inside: Queue.new, release: Queue.new }
      answers = []
      second_done = Queue.new
      send_one = lambda do |i|
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post "/break_escape/games/#{game.id}/inventory", params: params, as: :json
          answers[i] = [s.response.status, s.response.parsed_body]
        end
      end
      first = Thread.new do
        Thread.current[:take_back_pause] = gate
        send_one.call(0)
      end
      assert Timeout.timeout(10) { gate[:inside].pop }, 'the first take-back never reached its lock'
      second = Thread.new do
        send_one.call(1)
        second_done.push(true)
      end
      sleep 0.7
      assert second_done.empty?, 'the second take-back ran while the first held the game lock'
      gate[:release].push(true)
      first.join(15)
      second.join(15)
      answers
    end

    def held_count(game)
      Array(game.reload.player_state['inventory']).count { |i| i['id'] == params_item }
    end

    attr_reader :params_item

    test 'a hidden access point is given back once' do
      @params_item = 'kit_rogue_ap'
      kit = KIT.deep_dup
      kit['hideable']['retrievable'] = true
      game = make_game(hiding_scenario(kit: kit), { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'] })
      post "/break_escape/games/#{game.id}/inventory",
           params: { action_type: 'hide', item: { id: 'kit_rogue_ap' }, hidden_in: 'pot_a' }, as: :json
      assert_response :success

      first, second = race(game, { action_type: 'retrieve', item: { id: 'kit_rogue_ap' } })
      assert_equal [200, 422], [first[0], second[0]]
      assert_equal 'not_hidden', second[1]['reason']
      assert_equal 1, held_count(game)
      assert_empty game.player_state['plantedItems']
    end

    test 'a fitted keylogger is given back once' do
      @params_item = 'kit_logger'
      lead = { 'id' => 'rowan_keyboard', 'type' => 'keyboard1', 'name' => 'Keyboard lead', 'interactable' => true,
               'requiresItem' => 'kit_logger', 'consumesItem' => true, 'takeBack' => true,
               'triggerOnInteract' => [] }
      game = make_game({ 'startRoom' => 'office', 'globalVariables' => {},
                         'rooms' => { 'office' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [lead] } } },
                       { 'currentRoom' => 'office', 'unlockedRooms' => ['office'],
                         'inventory' => [{ 'type' => 'usb', 'id' => 'kit_logger', 'name' => 'Hardware keylogger' }] })
      post "/break_escape/games/#{game.id}/inventory",
           params: { action_type: 'remove', item: { id: 'kit_logger' }, used_on: 'rowan_keyboard' }, as: :json
      assert_response :success

      first, second = race(game, { action_type: 'retrieve', item: { id: 'kit_logger' }, used_on: 'rowan_keyboard' })
      assert_equal [200, 422], [first[0], second[0]]
      assert_equal 'not_fitted', second[1]['reason']
      assert_equal 1, held_count(game)
      assert_empty game.player_state['plantedItems']
    end
  end
end
