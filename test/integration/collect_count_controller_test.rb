require 'test_helper'

module BreakEscape
  # Collect tasks, route level (OBJECTIVE_COLLECT_COUNT_PLAN 3.4, 4.3): the client's currentCount is a
  # claim, never a count, and the server-only list of taken items never reaches a response. Runs on the
  # real m01 render so the route's own keying of validation_data is what is tested.
  class CollectCountControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    REFUSAL = 'Insufficient items collected'.freeze

    setup do
      mission = Mission.find_by(name: 'm01_first_contact') ||
                Mission.create!(name: 'm01_first_contact', display_name: 'm01', published: true, difficulty_level: 1)
      @game = Game.create!(mission: mission, player: break_escape_demo_users(:test_user)).reload
      @game.unlock_objective!('aim', 'search_derek_office')
      @game.unlock_objective!('task', 'collect_office_intel')
    end

    def complete(task_id, body)
      post complete_task_game_url(@game, task_id: task_id), params: body, as: :json
    end

    def raw_complete(task_id, json)
      post complete_task_game_url(@game, task_id: task_id), params: json,
                                                             headers: { 'CONTENT_TYPE' => 'application/json' }
    end

    def stored
      @game.reload.player_state['objectivesState']
    end

    def assert_no_server_only_keys(state)
      assert_kind_of Hash, state
      state['tasks'].each { |id, entry| assert_empty entry.keys & %w[collected], "#{id} carries a server-only key" }
    end

    def notes(count)
      Array.new(count) { |n| { 'id' => "intel_note_#{n}", 'type' => 'notes', 'name' => "Intel note #{n}", 'takeable' => true } }
    end

    test 'search_derek_computer: a claim at target completes it, with no claim it answers 422' do
      complete('search_derek_computer', {})
      assert_response :unprocessable_entity
      assert_equal REFUSAL, response.parsed_body['error']
      raw_complete('search_derek_computer', '{"currentCount": 2}')
      assert_response :success, response.body
      assert_equal 'completed', stored.dig('tasks', 'search_derek_computer', 'status')
    end

    test 'a bare claim for a task over real items gets the evidence refusal, and nothing is stored' do
      before = stored.deep_dup
      complete('collect_office_intel', { currentCount: 4 })
      assert_response :unprocessable_entity
      body = response.parsed_body
      assert_equal false, body['success']
      assert_equal 'Not yet', body['error']
      assert_equal true, body['retryable']
      assert_equal before, stored
    end

    test 'four notes added through the real add complete it' do
      notes(4).each { |n| @game.add_inventory_item!(n) }
      complete('collect_office_intel', {})
      assert_response :success, response.body
    end

    HOSTILE = [
      ['99', '{"currentCount": 99}', 'Not yet'],
      ['"99"', '{"currentCount": "99"}', 'Not yet'],
      ['1e9 (a Float, ignored)', '{"currentCount": 1e9}', REFUSAL],
      ['-1', '{"currentCount": -1}', REFUSAL],
      ['"abc"', '{"currentCount": "abc"}', REFUSAL],
      ['seven digits', '{"currentCount": "9999999"}', REFUSAL],
      ['an array', '{"currentCount": [99]}', REFUSAL],
      ['a nested hash', '{"currentCount": {"n": 99}}', REFUSAL],
      ['validation_data a string', '{"validation_data": "currentCount=99"}', REFUSAL],
      ['validation_data carrying the claim', '{"validation_data": {"currentCount": 99}}', REFUSAL],
      ['validation_data string-keyed claim', '{"validation_data": {"currentCount": "99", "collected": ["a", "b", "c", "d"],
        "waitFor": ["x"], "trusted": true}}', REFUSAL]
    ].freeze

    HOSTILE.each_with_index do |(label, json, expected), n|
      test "hostile input #{n}: #{label} is refused with 422, never a 500, and changes nothing" do
        before = stored.deep_dup
        raw_complete('collect_office_intel', json)
        assert_response :unprocessable_entity
        assert_equal expected, response.parsed_body['error']
        assert_equal before, stored
      end
    end

    test 'a progress PUT at the target followed by a POST is still refused' do
      put update_task_progress_game_url(@game, task_id: 'collect_office_intel'), params: { progress: 4 }, as: :json
      complete('collect_office_intel', { currentCount: 4 })
      assert_response :unprocessable_entity
      assert_not_equal 'completed', stored.dig('tasks', 'collect_office_intel', 'status')
    end

    test 'a client-forged inventory entry is not counted' do
      post inventory_game_url(@game), params: { action_type: 'add', item: { type: 'notes', id: 'forged', name: 'Forged' } }, as: :json
      assert_not response.parsed_body['success'], 'an item the scenario never had is refused'
      @game.reload
      forged = { 'id' => 'f', 'type' => 'notes', 'name' => 'f', 'clientAdded' => true }
      @game.player_state['inventory'] = [forged, forged.merge('id' => 'g'), forged.merge('id' => 'h'), forged.merge('id' => 'i')]
      @game.save!
      complete('collect_office_intel', {})
      assert_response :unprocessable_entity
    end

    test 'the list and waitFor never appear in the bootstrap, GET objectives or a sync answer, and a sync leaves the list in place' do
      @game.add_inventory_item!(notes(1).first)
      assert_equal ['intel_note_0'], stored.dig('tasks', 'collect_office_intel', 'collected')

      get scenario_game_url(@game), as: :json
      assert_response :success
      assert_no_server_only_keys response.parsed_body['objectivesState']
      assert_equal 1, response.parsed_body.dig('objectivesState', 'tasks', 'collect_office_intel', 'progress')

      get objectives_game_url(@game), as: :json
      assert_no_server_only_keys response.parsed_body['state']
      assert_equal 1, response.parsed_body.dig('state', 'tasks', 'collect_office_intel', 'progress')

      put sync_state_game_url(@game), params: { objectivesState: { aims: {}, tasks: {} }, clientTs: 1 }, as: :json
      assert_not_includes response.body, '"collected":["intel'
      assert_equal ['intel_note_0'], stored.dig('tasks', 'collect_office_intel', 'collected')
    end

    test 'an old save with a held item and no stored state gets its derived count on the bootstrap without a write' do
      @game.player_state.delete('objectivesState')
      @game.player_state['inventory'] = notes(2)
      @game.save!
      get scenario_game_url(@game), as: :json
      assert_response :success
      assert_equal 2, response.parsed_body.dig('objectivesState', 'tasks', 'collect_office_intel', 'progress')
      assert_nil @game.reload.player_state['objectivesState']
    end
  end
end
