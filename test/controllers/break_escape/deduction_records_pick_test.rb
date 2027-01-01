require 'test_helper'
require 'minitest/mock'
require_relative '../../lib/break_escape/topic_clues_test'

# POST deduction/records_pick (H7b R1, tmp/handover/hack2/CONTRACT_PICK.md): an admin session at a staff desk copies
# one guest record, once per desk. The lowest cell of that person and topic not yet certain, earned as a find (origin
# hack, the desk's name); a replay before the admin check; refusals write nothing; 422 is malformed input. The desktop
# answer carries `records` to an admin session at the desk only. Every reply is checked for leaks.
module BreakEscape
  class DeductionRecordsPickTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SECRET_KEYS = %w[dealt guilty undealt seed lie lies solution readers staffRecords doomSource].freeze
    DESK = 'fd_desk'.freeze
    ADMIN = { 'id' => 'desk_admin', 'via' => 'technique', 'access' => 'admin' }.freeze
    USER = { 'id' => 'ines', 'via' => 'password' }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario(records: true)
      s = TopicCluesTest.config.deep_dup
      tc = s['social']['deduction']['topicClues']
      if records
        tc['staffRecords'] = [{ 'pc' => DESK, 'name' => 'the front desk records', 'topics' => %w[location belongings],
                                'doomSource' => 'export' }]
      end
      s['startRoom'] = 'lobby'
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'connections' => {},
                     'objects' => [{ 'id' => DESK, 'type' => 'pc', 'name' => 'Front desk PC', 'lockType' => 'login',
                                     'locked' => true, 'owner' => 'ines', 'contents' => [] },
                                   { 'id' => 'back_pc', 'type' => 'pc', 'name' => 'Back office PC', 'lockType' => 'login',
                                     'locked' => true, 'owner' => 'ines', 'contents' => [] }],
                     'npcs' => [{ 'id' => 'ines', 'displayName' => 'Ines Moreau', 'npcType' => 'person', 'accountOnly' => true,
                                  'staff' => true, 'creds' => { 'username' => 'imoreau', 'password' => 'x' } },
                                { 'id' => 'desk_admin', 'displayName' => 'Desk administrator', 'npcType' => 'person',
                                  'accountOnly' => true, 'staff' => true, 'creds' => { 'username' => 'admin', 'password' => 'y' } }] }
      }
      s['doom'] = { 'label' => 'Tide', 'max' => 100, 'start' => 0, 'style' => 'tide',
                    'sources' => { 'export' => { 'amount' => 7, 'reason' => 'An export was logged', 'repeat' => 2 } },
                    'thresholds' => [] }
      s['globalVariables'] = { 'doom_level' => 0 }
      s
    end

    def make_game(sessions: { DESK => ADMIN }, data: scenario)
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} }, 'sessions' => sessions.deep_dup }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data, player_state: ps)
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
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

    def pick(game, body = nil, status: :success, **fields)
      body ||= fields
      post deduction_records_pick_game_url(game), params: body, as: :json
      assert_response status
      reply = response.parsed_body
      assert_no_leak(game, reply)
      reply
    end

    # No secret key, no cell id the player does not hold, and no person other than the one asked about.
    def assert_no_leak(game, reply, asked: nil)
      assert_empty keys_in(reply) & SECRET_KEYS, reply.inspect
      held = Array(game.reload.player_state.dig('deduction', 'earned'))
      ids = JSON.generate(reply).scan(/tc_s\d_[a-z]+_\d/).uniq
      assert_empty ids - held, "unheld cell in reply: #{ids - held}"
      return unless asked

      facts = reply['facts'].is_a?(Hash) ? reply['facts'].keys : []
      assert(facts.all? { |id| id.start_with?("tc_#{asked}_") }, facts.inspect)
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    def doom_added(game)
      game.reload.player_state.dig('doom', 'added').to_i
    end

    def set_sessions(game, sessions)
      game.reload.player_state['sessions'] = sessions.deep_dup
      game.save!
    end

    test 'one firm clue: lowest cell, origin hack at the desk, cost once, case carries recordsPicks, then replays' do
      game = make_game
      body = pick(game, pc: DESK, suspect: 's2', topic: 'belongings')
      assert body['found']
      assert_nil body['repeat']
      assert_equal ['tc_s2_belongings_0'], body['facts'].keys
      assert_equal 'Export logged. Duty manager notified.', body['line']
      assert_equal({ DESK => 'tc_s2_belongings_0' }, body.dig('case', 'recordsPicks'))
      assert_equal ['tc_s2_belongings_0'], earned(game)
      assert_equal({ 'how' => 'hack', 'place' => 'the front desk records' },
                   game.deduction_origin('tc_s2_belongings_0')&.slice('how', 'place'))
      assert_equal 7, doom_added(game)

      again = pick(game, pc: DESK, suspect: 's3', topic: 'location')
      assert again['found']
      assert again['repeat']
      assert_equal ['tc_s2_belongings_0'], again['facts'].keys, 'another person replays the stored cell'
      assert_match(/copied one record already/, again['line'])
      assert_equal ['tc_s2_belongings_0'], earned(game), 'one clue only'
      assert_equal 7, doom_added(game), 'a replay costs nothing'
    end

    test 'the replay check comes before the admin check: a reload or a lost admin session still replays' do
      game = make_game
      pick(game, pc: DESK, suspect: 's1', topic: 'location')
      set_sessions(game, {})
      again = pick(game, pc: DESK, suspect: 's4', topic: 'belongings')
      assert again['repeat']
      assert_equal ['tc_s1_location_0'], again['facts'].keys
      set_sessions(game, { DESK => USER })
      assert pick(game, pc: DESK, suspect: 's4', topic: 'belongings')['repeat']
      assert_equal ['tc_s1_location_0'], earned(game)
    end

    test 'a user session (the receptionist) is not_admin and writes nothing' do
      game = make_game(sessions: { DESK => USER })
      body = pick(game, pc: DESK, suspect: 's1', topic: 'location')
      assert_equal({ 'found' => false, 'reason' => 'not_admin' }, body.slice('found', 'reason', 'line'))
      assert_empty earned(game)
      assert_nil game.player_state.dig('deduction', 'recordsPicks')
      assert_equal 0, doom_added(game)
    end

    test 'refusals: no session, unknown PC and a non-staff PC without admin all read not_admin; admin there is not_staff' do
      game = make_game(sessions: {})
      [DESK, 'back_pc', 'no_such_pc'].each do |pc|
        assert_equal 'not_admin', pick(game, pc: pc, suspect: 's1', topic: 'location')['reason'], pc
      end
      set_sessions(game, { 'back_pc' => ADMIN })
      assert_equal 'not_staff', pick(game, pc: 'back_pc', suspect: 's1', topic: 'location')['reason']
      assert_empty earned(game)
      assert_nil game.player_state.dig('deduction', 'recordsPicks')
    end

    test 'a topic the desk does not offer is not_offered' do
      game = make_game
      assert_equal 'not_offered', pick(game, pc: DESK, suspect: 's1', topic: 'interests')['reason']
      assert_empty earned(game)
    end

    test 'a closed case is refused' do
      game = make_game
      game.player_state['deduction']['closed'] = true
      game.save!
      assert_equal 'closed', pick(game, pc: DESK, suspect: 's1', topic: 'location')['reason']
      assert_empty earned(game)
    end

    test 'nothing new: no pick stored, the desk stays unspent' do
      game = make_game
      game.player_state['deduction']['earned'] = ['tc_s1_location_0']
      game.save!
      body = pick(game, pc: DESK, suspect: 's1', topic: 'location')
      assert_equal({ 'found' => false, 'reason' => 'nothing_new',
                     'line' => 'You already hold everything these records could tell you.' }, body)
      assert_nil game.reload.player_state.dig('deduction', 'recordsPicks')
      assert_equal 0, doom_added(game)
      assert pick(game, pc: DESK, suspect: 's2', topic: 'location')['found'], 'the desk can still be used'
    end

    test 'a clue only heard in a chat becomes firm' do
      game = make_game
      game.send(:earn_cells!, ['tc_s3_belongings_0'], origin: { 'how' => 'talk', 'from' => 's1' })
      game.save!
      assert_includes earned(game), 'tc_s3_belongings_0'
      body = pick(game, pc: DESK, suspect: 's3', topic: 'belongings')
      assert body['found']
      assert_equal ['tc_s3_belongings_0'], body['facts'].keys, 'the told cell, not the next one'
      assert_equal 'hack', game.reload.deduction_origin('tc_s3_belongings_0')&.dig('how')
      assert_includes game.topic_certain_cells, 'tc_s3_belongings_0'
    end

    test 'a destroyed clue is not brought back: the next cell, or nothing_new' do
      game = make_game
      game.player_state['globalVariables']["#{DeductionCase::FADE_PREFIX}tc_s2_belongings_0"] = true
      game.save!
      body = pick(game, pc: DESK, suspect: 's2', topic: 'belongings')
      assert_equal ['tc_s2_belongings_1'], body['facts'].keys
      refute_includes earned(game), 'tc_s2_belongings_0'

      game2 = make_game
      game2.player_state['globalVariables']["#{DeductionCase::FADE_PREFIX}tc_s2_location_0"] = true
      game2.save!
      assert_equal 'nothing_new', pick(game2, pc: DESK, suspect: 's2', topic: 'location')['reason']
      assert_empty earned(game2)
    end

    test 'forged pc, person, topic or shape is 422 and writes nothing' do
      game = make_game
      [{ pc: DESK, suspect: 'nobody', topic: 'location' }, { pc: DESK, suspect: 's9', topic: 'location' },
       { pc: DESK, suspect: 's1', topic: 'motive' }, { pc: [DESK], suspect: 's1', topic: 'location' },
       { pc: '', suspect: 's1', topic: 'location' }, { pc: 'x' * 100, suspect: 's1', topic: 'location' },
       { pc: DESK, suspect: %w[s1], topic: 'location' }, { suspect: 's1', topic: 'location' }, { pc: DESK, topic: 'location' },
       { pc: DESK, suspect: 's1' }, { pc: { id: DESK }, suspect: 's1', topic: 'location' }].each do |b|
        assert_equal 'bad request', pick(game, b, status: :unprocessable_entity)['error'], b.inspect
      end
      assert_empty earned(game)
      assert_nil game.player_state.dig('deduction', 'recordsPicks')
    end

    test 'a forged sync body cannot write recordsPicks' do
      game = make_game
      put sync_state_game_url(game), params: { recordsPicks: { DESK => 'tc_s1_location_0' },
                                               deduction: { recordsPicks: { DESK => 'tc_s1_location_0' }, earned: ['tc_s1_location_0'] } },
                                     as: :json
      assert_nil game.reload.player_state.dig('deduction', 'recordsPicks')
      assert_nil game.player_state['recordsPicks']
      assert_empty earned(game)
      body = pick(game, pc: DESK, suspect: 's4', topic: 'location')
      assert body['found']
      assert_nil body['repeat']
    end

    test 'a forged or odd stored record reads as nothing and the desk still works' do
      [{ DESK => 'tc_s1_location_0' }, { DESK => 5 }, 'x', []].each do |stored|
        game = make_game
        game.player_state['deduction']['recordsPicks'] = stored
        game.save!
        body = pick(game, pc: DESK, suspect: 's2', topic: 'location')
        assert body['found'], stored.inspect
        assert_nil body['repeat'], 'an unheld stored cell is not replayed'
        assert_equal ['tc_s2_location_0'], earned(game)
      end
    end

    test 'the desktop answer: records only for an admin at the desk; spent after the pick and after a reload' do
      game = make_game(sessions: { DESK => USER })
      get "/break_escape/games/#{game.id}/container/#{DESK}"
      assert_response :success
      refute response.parsed_body.key?('records'), 'never in the receptionist\'s own session'

      set_sessions(game, { DESK => ADMIN, 'back_pc' => ADMIN })
      get "/break_escape/games/#{game.id}/container/back_pc"
      refute response.parsed_body.key?('records'), 'not a staff desk'
      get "/break_escape/games/#{game.id}/container/#{DESK}"
      assert_response :success
      rec = response.parsed_body['records']
      assert_equal({ 'pc' => DESK, 'name' => 'the front desk records', 'topics' => %w[location belongings], 'spent' => false },
                   rec.except('lines'))
      assert_equal %w[done again empty], rec['lines'].keys
      assert_no_leak(game, response.parsed_body)

      pick(game, pc: DESK, suspect: 's1', topic: 'location')
      get "/break_escape/games/#{game.id}/container/#{DESK}"
      assert response.parsed_body.dig('records', 'spent')
      assert_equal({ DESK => 'tc_s1_location_0' }, Game.find(game.id).deduction_client_case['recordsPicks'])
    end

    test 'without staffRecords: no desktop key, no case key, every pick is not_admin or not_staff' do
      game = make_game(data: scenario(records: false))
      get "/break_escape/games/#{game.id}/container/#{DESK}"
      assert_response :success
      refute response.parsed_body.key?('records')
      refute game.deduction_client_case.key?('recordsPicks')
      assert_equal 'not_staff', pick(game, pc: DESK, suspect: 's1', topic: 'location')['reason']
    end

    def desktop(game, pc = DESK)
      get "/break_escape/games/#{game.id}/container/#{pc}"
      assert_response :success, response.body
      response.parsed_body
    end

    test 'only the first two staff desks count' do
      data = scenario
      list = data['social']['deduction']['topicClues']['staffRecords']
      list.unshift({ 'pc' => 'x_pc', 'name' => 'a' }, { 'pc' => 'y_pc', 'name' => 'b' })
      game = make_game(data: data)
      refute desktop(game).key?('records'), 'the third entry is no staff desk'
      assert_equal 'not_staff', pick(game, pc: DESK, suspect: 's1', topic: 'location')['reason']
      assert_empty earned(game)
      assert_equal 0, doom_added(game)
    end

    test 'a desk whose topics are all unknown is not a staff desk' do
      [%w[where], []].each do |topics|
        data = scenario
        data['social']['deduction']['topicClues']['staffRecords'][0]['topics'] = topics
        game = make_game(data: data)
        refute desktop(game).key?('records'), topics.inspect
        assert_equal 'not_staff', pick(game, pc: DESK, suspect: 's1', topic: 'location')['reason'], topics.inspect
      end
    end

    test 'a cell the case does not have is never stored or charged' do
      game = make_game
      ids = BreakEscape::DeductionRoutes.cell_ids(game.scenario_data) - ['tc_s1_location_0']
      BreakEscape::DeductionRoutes.stub(:cell_ids, ids) do
        2.times do
          assert_equal 'nothing_new', pick(game, pc: DESK, suspect: 's1', topic: 'location')['reason']
        end
      end
      assert_nil game.reload.player_state.dig('deduction', 'recordsPicks')
      assert_equal 0, doom_added(game)
    end

    test 'no records window on a closed case or in the finale, unless the desk is spent' do
      [['closed', true], ['finale', {}]].each do |key, value|
        game = make_game
        game.player_state['deduction'][key] = value
        game.save!
        refute desktop(game).key?('records'), key

        spent = make_game
        pick(spent, pc: DESK, suspect: 's1', topic: 'location')
        spent.reload.player_state['deduction'][key] = value
        spent.save!
        assert desktop(spent).dig('records', 'spent'), key
      end
    end

    test 'after the pick, Ask about drops the topic once every cell is certain' do
      game = make_game
      pick(game, pc: DESK, suspect: 's1', topic: 'location') # location has one cell per person
      assert_includes game.reload.topic_known_keys, 's1/location'
    end
  end
end
