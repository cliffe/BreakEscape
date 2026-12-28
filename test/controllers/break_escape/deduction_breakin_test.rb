require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# POST deduction/breakin (ENGINE_PLAN_B.md 3.3, BE0's rulings of 27 Dec): one search per suspect, the lowest unheld
# cell of the topic, earned as certain with origin breakin; refusals are 200 with a reason and write nothing; 422 is
# malformed input; the cost is charged once. Every reply is checked for leaks.
module BreakEscape
  class DeductionBreakinTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SECRET_KEYS = %w[dealt guilty undealt seed lie lies solution readers].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      s = TopicCluesTest.config.deep_dup
      tc = s['social']['deduction']['topicClues']
      tc['breakIns'] = { 's1' => { 'object' => 's1_bag', 'name' => 'Her bag' },
                         's2' => { 'object' => 's2_locker', 'name' => 'His locker' },
                         's3' => { 'object' => 's3_locker', 'name' => 'Her locker' },
                         's4' => { 'object' => 's4_pc', 'name' => 'Their PC' } }
      tc['breakInCost'] = { 'doomSource' => 'breakin' }
      s['startRoom'] = 'lobby'
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'office' },
                     'objects' => [{ 'id' => 's1_bag', 'type' => 'bag', 'name' => 'Bag', 'locked' => false, 'contents' => [] },
                                   { 'id' => 's2_locker', 'type' => 'safe', 'name' => 'Locker', 'locked' => true,
                                     'lockType' => 'pin', 'contents' => [] }],
                     'npcs' => [{ 'id' => 's4', 'displayName' => 'Four', 'npcType' => 'person' }] },
        'office' => { 'type' => 'room_office', 'connections' => { 'south' => 'lobby' }, 'locked' => true, 'lockType' => 'key',
                      'objects' => [{ 'id' => 's3_locker', 'type' => 'safe', 'name' => 'Locker', 'locked' => false, 'contents' => [] },
                                    { 'id' => 's4_pc', 'type' => 'pc', 'name' => 'PC', 'lockType' => 'login', 'locked' => true }] }
      }
      s['doom'] = { 'label' => 'Tide', 'max' => 100, 'start' => 0, 'style' => 'tide',
                    'sources' => { 'breakin' => { 'amount' => 10, 'reason' => 'You searched a bag', 'repeat' => 5 } }, 'thresholds' => [] }
      s['globalVariables'] = { 'doom_level' => 0 }
      s
    end

    def make_game(state = nil, data: scenario, **fields)
      state ||= fields.transform_keys(&:to_s)
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }.merge(state)
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data, player_state: ps)
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] } # the opening clue aside: start from nothing held
      game.save!
      game
    end

    def keys_in(obj, out = [])
      case obj
      when Hash then obj.each { |k, v| out << k.to_s; keys_in(v, out) }
      when Array then obj.each { |v| keys_in(v, out) }
      end
      out
    end

    def breakin(game, body = nil, status: :success, **fields)
      body ||= fields
      post deduction_breakin_game_url(game), params: body, as: :json
      assert_response status
      reply = response.parsed_body
      assert_no_leak(game, reply)
      reply
    end

    # No secret key, and no cell id the player does not hold.
    def assert_no_leak(game, reply)
      assert_empty keys_in(reply) & SECRET_KEYS, reply.inspect
      held = Array(game.reload.player_state.dig('deduction', 'earned'))
      ids = JSON.generate(reply).scan(/tc_s\d_[a-z]+_\d/).uniq
      assert_empty ids - held, "unheld cell in reply: #{ids - held}"
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    def doom_added(game)
      game.reload.player_state.dig('doom', 'added').to_i
    end

    test 'a bag in a reached room: the lowest unheld cell, certain, origin breakin, cost once, then a free replay' do
      game = make_game
      body = breakin(game, suspect: 's1', topic: 'interests')
      assert body['found']
      assert_equal ['tc_s1_interests_0'], body['facts'].keys
      assert_equal ['tc_s1_interests_0'], earned(game)
      assert_equal({ 's1' => 'tc_s1_interests_0' }, game.player_state.dig('deduction', 'breakIns'))
      assert_equal 'breakin', game.deduction_origin('tc_s1_interests_0')&.dig('how')
      assert_equal 'Her bag', game.deduction_origin('tc_s1_interests_0')&.dig('place')
      assert_equal 1, game.player_state.dig('globalVariables', 'tc_breakins'), 'ink value counts the stored break-in'
      assert_equal 10, doom_added(game)

      again = breakin(game, suspect: 's1', topic: 'belongings')
      assert again['found']
      assert again['repeat']
      assert_equal ['tc_s1_interests_0'], again['facts'].keys, 'any topic replays the stored cell'
      assert_equal ['tc_s1_interests_0'], earned(game)
      assert_equal 10, doom_added(game), 'a replay costs nothing'
    end

    test 'the pick skips a held cell' do
      game = make_game
      game.player_state['deduction']['earned'] = ['tc_s1_interests_0']
      game.save!
      assert_equal ['tc_s1_interests_1'], breakin(game, suspect: 's1', topic: 'interests')['facts'].keys
    end

    test 'malformed input is 422 and writes nothing' do
      game = make_game
      [{ suspect: 'nobody', topic: 'interests' }, { suspect: 's1', topic: 'motive' }, { suspect: 's5', topic: 'interests' },
       { suspect: %w[s1], topic: 'interests' }, { suspect: 's1' }, { topic: 'interests' }, { suspect: 's1' * 100, topic: 'interests' }].each do |b|
        body = breakin(game, b, status: :unprocessable_entity)
        assert_equal 'bad request', body['error'], b.inspect
      end
      assert_empty earned(game)
      assert_equal 0, doom_added(game)
    end

    test 'not open: a locked locker, an unreached room, a sign-in PC without a session; nothing written' do
      game = make_game
      %w[s2 s3 s4].each do |s|
        body = breakin(game, suspect: s, topic: 'interests')
        assert_equal({ 'found' => false, 'reason' => 'not_open' }, body.slice('found', 'reason'), s)
      end
      assert_empty earned(game)
      assert_nil game.player_state.dig('deduction', 'breakIns')
      assert_equal 0, doom_added(game)
    end

    test 'a sign-in PC with no lock in an unreached room needs a session' do
      data = scenario
      data['rooms']['office']['objects'].find { |o| o['id'] == 's4_pc' }['locked'] = false
      game = make_game(data: data)
      assert_equal 'not_open', breakin(game, suspect: 's4', topic: 'location')['reason']
      game = make_game(data: data, 'sessions' => { 's4_pc' => { 'id' => 's4', 'via' => 'claim' } })
      assert breakin(game, suspect: 's4', topic: 'location')['found']
    end

    test 'open once unlocked or reached' do
      game = make_game('unlockedObjects' => ['s2_locker'], 'unlockedRooms' => %w[lobby office])
      assert breakin(game, suspect: 's2', topic: 'location')['found']
      assert breakin(game, suspect: 's3', topic: 'belongings')['found']
      assert_equal 20, doom_added(game)
    end

    test 'a sign-in PC with a live session works from another room' do
      game = make_game('sessions' => { 's4_pc' => { 'id' => 's4', 'via' => 'claim' } })
      body = breakin(game, suspect: 's4', topic: 'location')
      assert body['found'], body.inspect
      assert_equal ['tc_s4_location_0'], earned(game)
    end

    test 'a full topic is nothing_new and costs nothing' do
      game = make_game
      game.player_state['deduction']['earned'] = ['tc_s1_location_0']
      game.save!
      body = breakin(game, suspect: 's1', topic: 'location')
      assert_equal({ 'found' => false, 'reason' => 'nothing_new' }, body.slice('found', 'reason'))
      assert_nil game.reload.player_state.dig('deduction', 'breakIns')
      assert_equal 0, doom_added(game)
    end

    test 'after the case is closed: refused, nothing written' do
      game = make_game
      game.player_state['deduction']['closed'] = true
      game.save!
      assert_equal 'closed', breakin(game, suspect: 's1', topic: 'interests')['reason']
      assert_empty earned(game)
      assert_equal 0, doom_added(game)
    end

    test 'not dealt is 409' do
      data = scenario
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
      post deduction_breakin_game_url(game), params: { suspect: 's1', topic: 'interests' }, as: :json
      assert_response :conflict
    end

    test 'without topicClues: 404' do
      data = scenario
      data['social']['deduction'].delete('topicClues')
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: { 'currentRoom' => 'lobby' })
      post deduction_breakin_game_url(game), params: { suspect: 's1', topic: 'interests' }, as: :json
      assert_response :not_found
    end

    test 'a race of two calls for one suspect: one earn, one cost' do
      game = make_game
      first = game.do_topic_breakin!('suspect' => 's1', 'topic' => 'interests')
      # with_game_lock serialises the two requests, so the second reads the row the first saved
      second = Game.find(game.id).do_topic_breakin!('suspect' => 's1', 'topic' => 'belongings')
      assert first[:body][:found]
      assert second[:body][:repeat]
      assert_equal ['tc_s1_interests_0'], earned(game)
      assert_equal 10, doom_added(game)
    end

    test 'two posts in a row: the second replays' do
      game = make_game
      breakin(game, suspect: 's1', topic: 'interests')
      body = breakin(game, suspect: 's1', topic: 'interests')
      assert body['repeat']
      assert_equal 10, doom_added(game)
    end

    def container_path(game, id)
      "#{game_url(game)}/container/#{id}"
    end

    test 'an empty break-in container answers an empty list, never a 404 (live 5)' do
      game = make_game
      get container_path(game, 's1_bag')
      assert_response :success
      assert_equal({ 'container_id' => 's1_bag', 'contents' => [] }, response.parsed_body)
    end

    test 'an empty break-in container still locked stays refused, and an invented id stays not found' do
      game = make_game('unlockedRooms' => %w[lobby office])
      get container_path(game, 's2_locker')
      assert_response :forbidden
      get container_path(game, 'no_such_bag')
      assert_response :not_found
    end

    test 'an opened break-in locker answers an empty list; one in an unreached room is not found' do
      game = make_game('unlockedObjects' => ['s2_locker'])
      get container_path(game, 's2_locker')
      assert_response :success
      assert_equal [], response.parsed_body['contents']
      get container_path(game, 's3_locker')
      assert_response :not_found
    end

    test 'without topic clues an empty container answers not found, as before' do
      data = scenario
      data['social']['deduction']['topicClues'].delete('breakIns')
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [],
                                          'inventory' => [], 'globalVariables' => {} })
      get container_path(game, 's1_bag')
      assert_response :not_found
    end

    test 'without topic clues a container authored with an empty list answers not found, as before' do
      data = scenario
      data['social']['deduction']['topicClues'].delete('breakIns')
      bag = data['rooms'].values.flat_map { |r| r['objects'] || [] }.find { |o| o['id'] == 's1_bag' }
      bag['contents'] = []
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [],
                                          'inventory' => [], 'globalVariables' => {} })
      get container_path(game, 's1_bag')
      assert_response :not_found
    end

    # A finished break-in opens "Ask about..." for that person, whichever clue it gave (lodge evening two).
    def every_object_open(data = scenario)
      { data: data, 'unlockedObjects' => ['s2_locker'], 'unlockedRooms' => %w[lobby office],
        'sessions' => { 's4_pc' => { 'id' => 's4', 'via' => 'claim' } } }
    end

    # The people open to questions, read the three ways the game does: server check, page view and ink value.
    def open_to_questions(game)
      game = Game.find(game.id)
      people = game.send(:deduction_suspects)
      server = people.select { |s| game.topic_opener_held?(s) }
      assert_equal server, people.select { |s| game.topic_clues_public_view['openers'][s] }, 'the page and the server agree'
      assert_equal server, people.select { |s| game.topic_clue_ink_values["tc_open_#{s}"] }, 'the ink and the server agree'
      server
    end

    test 'a finished break-in opens that person and nobody else, whichever clue it gave' do
      data = scenario
      data['social']['deduction']['topicClues']['openers'] = data['social']['deduction']['suspects'].to_h { |s| [s, []] }
      %w[s1 s2 s3 s4].product(TopicClues::TOPICS).each do |suspect, topic|
        game = make_game(**every_object_open(data))
        assert_empty open_to_questions(game)
        assert breakin(game, suspect: suspect, topic: topic)['found'], "#{suspect} #{topic}"
        assert_equal [suspect], open_to_questions(game), "#{suspect} #{topic}"
        assert_equal true, game.reload.player_state.dig('globalVariables', "tc_open_#{suspect}"), 'sent with the answer'
      end
    end

    test 'a refused break-in opens nobody' do
      game = make_game
      %w[s2 s3 s4].each { |s| refute breakin(game, suspect: s, topic: 'interests')['found'] }
      breakin(game, { suspect: 's1', topic: 'motive' }, status: :unprocessable_entity)
      assert_empty open_to_questions(game)
      game.player_state['deduction']['earned'] = ['tc_s1_location_0']
      game.save!
      assert_equal 'nothing_new', breakin(game, suspect: 's1', topic: 'location')['reason']
      assert_empty open_to_questions(game)
    end

    test 'a game saved before the rule, with a break-in stored, opens that person on load' do
      game = make_game
      game.player_state['deduction']['breakIns'] = { 's1' => 'tc_s1_location_0' }
      game.player_state['globalVariables'] = (game.player_state['globalVariables'] || {}).merge('tc_open_s1' => false)
      game.save!
      assert_equal ['s1'], open_to_questions(game)
      assert_equal 'no_opener', Game.find(game.id).send(:topic_ask_refusal, 's2', 'person')
      refute_equal 'no_opener', Game.find(game.id).send(:topic_ask_refusal, 's1', 'person')
    end

    test 'an odd or missing break-in record opens nobody and still loads' do
      [nil, [], 'x', {}, { 's1' => nil }, { 's1' => true }].each do |stored|
        game = make_game
        game.player_state['deduction']['breakIns'] = stored
        game.save!
        assert_empty open_to_questions(game), stored.inspect
      end
    end
  end
end
