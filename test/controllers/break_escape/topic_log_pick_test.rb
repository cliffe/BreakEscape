require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# The door log shows one person (RULES_V63_SPEC.md section 1): POST deduction/log_pick opens one person's row of a
# location log, once per log, shared by every terminal of that log. Before and after the pick, no unpicked row's time,
# door, words or note leaves the server on any route that carries log rows or the scenario; the assertions read the raw
# response body.
module BreakEscape
  class TopicLogPickTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SECRET_KEYS = %w[dealt guilty undealt seed lie lies solution readers logPicks].freeze
    S = TopicCluesTest::SUSPECTS
    TIMES = S.each_with_index.to_h { |s, i| [s, "21:#{i + 1}#{i + 1}"] } # 21:11 .. 21:55, one per person
    LOCS = %w[key_place loc_a loc_b loc_c loc_d loc_e].freeze

    setup do
      # The game page prints when the session was played: a real clock between 21:11 and 21:55 looks like a row's time.
      travel_to Time.utc(2026, 1, 5, 9, 0, 0)
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      s = TopicCluesTest.config.deep_dup
      tc = s['social']['deduction']['topicClues']
      LOCS.each { |c| tc['clues'][c]['x'] = "xplace #{c}" }
      tc['readers']['door_log'] = {
        'topic' => 'location', 'index' => 0, 'place' => 'The door log',
        'row' => { 'at' => 'Mon {time}', 'event' => 'badge_swipe', 'as' => '{suspect}', 'result' => 'ok', 'note' => '{words}' },
        'rowVars' => S.to_h { |x| [x, { 'time' => TIMES[x] }] },
        'words' => LOCS.to_h { |c| [c, "Zinc#{c.delete('_')} door"] },
        'notSeen' => 'No card used'
      }
      S.each do |x|
        s['social']['intelFacts']["tc_#{x}_location_0"]['deduction']['routes'] << { 'via' => 'ops', 'id' => 'door_log' }
      end
      s['logSources'] = { 'door_log' => { 'title' => 'Door log', 'events' => ['badge_swipe'], 'seedRows' => [] } }
      terminal = ->(id) { { 'id' => id, 'type' => 'ops_log_terminal', 'name' => 'Door log', 'minigameData' => { 'logSource' => 'door_log' } } }
      s['startRoom'] = 'lobby'
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'office' },
                     'objects' => [terminal.call('door_reader'), terminal.call('door_reader_2')],
                     'npcs' => S.map { |n| { 'id' => n, 'displayName' => "Person #{n.upcase}", 'npcType' => 'person' } } },
        'office' => { 'type' => 'room_office', 'connections' => { 'south' => 'lobby' }, 'locked' => true, 'lockType' => 'key',
                      'objects' => [terminal.call('far_reader')] }
      }
      s
    end

    def make_game(state = {}, data: scenario)
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => S.dup, 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }.merge(state)
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data, player_state: ps)
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] } # the opening clue aside: start from nothing held
      game.save!
      game
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    def clue_of(game, suspect)
      game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'tiles', suspect, 'location', 0)
    end

    # Every string a row of `suspect` could carry: the time, the door words and the place words.
    def secrets_of(game, suspect)
      clue = clue_of(game, suspect)
      [TIMES[suspect], "Zinc#{clue.delete('_')} door", "xplace #{clue}"]
    end

    # The raw body carries nothing of any row but `open`'s (nil: no row at all), no secret key and no unheld cell.
    def assert_sealed(game, raw, open: nil, where: '')
      shown = open ? secrets_of(game, open) : []
      (S - [open].compact).each do |x|
        # two people can share a place (and so its door words); the time is each person's own
        (secrets_of(game, x) - shown).each { |w| refute_includes raw, w, "#{where}: #{x}'s row leaked (#{w})" }
      end
      refute_match(/Zinc|xplace|21:[1-5][1-5]/, raw.gsub(Regexp.union(secrets_of(game, open)), '')) if open
      refute_match(/Zinc|xplace|21:[1-5][1-5]/, raw, where) unless open
      return unless raw.lstrip.start_with?('{')

      body = JSON.parse(raw)
      keys = []
      walk = lambda do |o|
        case o
        when Hash then o.each { |k, v| keys << k.to_s; walk.call(v) }
        when Array then o.each { |v| walk.call(v) }
        end
      end
      walk.call(body)
      assert_empty keys & SECRET_KEYS, "#{where}: #{keys & SECRET_KEYS}"
      return unless where.start_with?('log') # the scenario lists every cell id as a fact (not a leak); a log reply must not

      ids = raw.scan(/tc_s\d_[a-z]+_\d/).uniq
      assert_empty ids - earned(game), "#{where}: unheld cell #{ids - earned(game)}"
    end

    def rows(game, reader = 'door_reader')
      get log_rows_game_url(game), params: { object_id: reader }
      assert_response :success
      response.body
    end

    def pick(game, suspect, reader: 'door_reader', status: :success)
      post deduction_log_pick_game_url(game), params: { reader: reader, suspect: suspect }, as: :json
      assert_response status
      response.parsed_body
    end

    # Every route that carries log rows or the scenario, raw.
    def every_route(game)
      out = { 'log_rows' => rows(game), 'log_rows 2' => rows(game, 'door_reader_2') }
      post log_read_game_url(game), params: { object_id: 'door_reader' }, as: :json
      out['log_read'] = response.body
      get scenario_game_url(game)
      out['scenario'] = response.body
      get game_url(game)
      out['show'] = response.body
      get room_game_url(game, room_id: 'lobby'), as: :json
      out['room'] = response.body
      put sync_state_game_url(game), params: { globalVariables: {}, notes: [] }, as: :json
      out['sync_state'] = response.body
      out
    end

    test 'before a pick every row is sealed on every route, and a read earns nothing' do
      game = make_game
      every_route(game).each { |where, raw| assert_sealed(game, raw, where: where) }
      assert_empty earned(game), 'a read of a pick reader earns nothing'
      list = JSON.parse(rows(game))['rows']
      assert_equal S, list.map { |r| r['suspect'] }
      assert(list.all? { |r| r['sealed'] == true && r.keys.sort == %w[id name sealed suspect] }, list.inspect)
      assert_equal (1..5).map { |n| "sealed_#{n}" }, list.map { |r| r['id'] }
      assert_equal 'Person S1', list.first['name']
    end

    test 'a pick earns the true location, opens that row only, and stays sealed for the rest on every route' do
      game = make_game
      reply = pick(game, 's3')
      cell = 'tc_s3_location_0'
      assert reply['found']
      assert_equal [cell], reply['facts'].keys
      assert_equal [cell], earned(game)
      assert_equal({ 'how' => 'hack', 'place' => 'The door log' }, game.deduction_origin(cell))
      assert_equal({ 'door_log' => 's3' }, game.player_state.dig('deduction', 'logPicks'))
      assert_sealed(game, JSON.generate(reply), open: 's3', where: 'log_pick')
      every_route(game).each { |where, raw| assert_sealed(game, raw, open: 's3', where: where) }

      list = JSON.parse(rows(game))['rows']
      opened = list.find { |r| r['opened'] }
      assert_equal 's3', opened['suspect']
      assert_equal 'Mon 21:33', opened['at']
      assert_equal "Zinc#{clue_of(game, 's3').delete('_')} door", opened['note']
      assert_equal "xplace #{clue_of(game, 's3')}", opened['found']
      assert_equal 4, list.count { |r| r['sealed'] }
    end

    test 'a repeat or a second terminal replays the pick and costs nothing; a far terminal is not served' do
      game = make_game
      pick(game, 's2')
      stamp = game.reload.updated_at
      again = pick(game, 's4', reader: 'door_reader_2')
      assert again['found'] && again['repeat']
      assert_equal ['tc_s2_location_0'], again['facts'].keys
      assert_equal ['tc_s2_location_0'], earned(game)
      assert_equal stamp, game.reload.updated_at, 'a replay saves nothing'
      assert_sealed(game, JSON.generate(again), open: 's2', where: 'replay')
      assert_equal 's2', JSON.parse(rows(game, 'door_reader_2'))['rows'].find { |r| r['opened'] }['suspect']

      far = make_game
      reply = pick(far, 's1', reader: 'far_reader')
      assert_equal({ 'found' => false, 'reason' => 'not_served' }, reply.slice('found', 'reason'))
      assert_empty earned(far)
    end

    # F6: only a FOUND location reads as known; a told one is covered by the hearsay test below
    test 'a found location is refused, costs nothing, and its row reads as known' do
      game = make_game
      game.player_state['deduction']['earned'] = ['tc_s5_location_0']
      game.player_state['deduction']['origins'] = { 'tc_s5_location_0' => { 'how' => 'found', 'place' => 'A box' } }
      game.save!
      reply = pick(game, 's5')
      assert_equal({ 'found' => false, 'reason' => 'known' }, reply.slice('found', 'reason'))
      assert_nil game.reload.player_state.dig('deduction', 'logPicks')
      row = JSON.parse(rows(game))['rows'].find { |r| r['suspect'] == 's5' }
      assert_equal({ 'id' => 'sealed_5', 'suspect' => 's5', 'name' => 'Person S5', 'sealed' => true, 'known' => true }, row)
      assert pick(game, 's1')['found'], 'another person can still be picked'
    end

    test 'heard hearsay does not stop a pick, and the pick records the truth' do
      game = make_game
      game.player_state['deduction']['heard'] = [{ 'cell' => 'tc_s1_location_0', 'clue' => 'loc_a', 'from' => 's2' }]
      game.save!
      assert pick(game, 's1')['found']
      assert_includes earned(game), 'tc_s1_location_0'
    end

    # F6 (BE0): a location known only from talk is hearsay. Before the pick the sealed list is byte for byte the same
    # whether that talk was true (an ask answer, or a person's own route claim that holds the cell as told), false (a
    # cultist's lie) or absent; the pick then earns it as found from the log, and the heard entry stays as it was.
    test 'true, false and absent hearsay give the same sealed list, and each can be picked into a find' do
      data = scenario
      data['social']['deduction']['topicClues']['cultists'] = { 'min' => 2, 'max' => 2 }
      S.each do |x| # anyone can say anyone's location by a talk route, so the told cell needs no deal-dependent setup
        S.each { |y| data['social']['intelFacts']["tc_#{x}_location_0"]['deduction']['routes'] << { 'via' => 'npc', 'id' => y } }
      end
      openers = S.map { |x| "tc_#{x}_interests_0" }
      fresh = lambda do
        g = make_game(data: data.deep_dup)
        g.player_state['deduction']['earned'] = openers.dup
        g.save!
        g
      end
      probe = fresh.call
      guilty = probe.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'guilty')
      assert_equal 2, guilty.size
      liar, about = guilty
      honest = (S - guilty).first
      cell = "tc_#{about}_location_0"
      ask = lambda do |g, speaker|
        post deduction_ask_game_url(g), params: { speaker: speaker, about: about, topic: 'location', channel: 'person' }, as: :json
        assert_response :success
        assert response.parsed_body['asked'], response.parsed_body.inspect
      end

      games = { 'absent' => probe, 'false' => fresh.call, 'true' => fresh.call, 'told' => fresh.call }
      ask.call(games['false'], liar)
      ask.call(games['true'], honest)
      post deduction_fact_game_url(games['told']), params: { via: 'npc', id: honest, fact: cell }, as: :json
      assert_equal true, response.parsed_body['granted'], response.parsed_body.inspect
      told = games['told'].reload
      assert_includes earned(told), cell
      assert_equal 'talk', told.deduction_origin(cell)['how'], 'held as told, not found'
      heard_clue = ->(g) { g.reload.player_state.dig('deduction', 'heard', 0, 'clue') }
      refute_equal clue_of(games['false'], about), heard_clue.call(games['false']), 'the liar names a wrong place'
      assert_equal clue_of(games['true'], about), heard_clue.call(games['true']), 'the honest one names the right place'

      lists = games.transform_values { |g| rows(g) }
      lists.each { |where, raw| assert_equal lists['absent'], raw, "#{where}: the sealed list differs" }
      refute_includes lists['told'], 'known'

      heard_before = games.transform_values { |g| g.reload.player_state.dig('deduction', 'heard') }
      games.each do |where, g|
        reply = pick(g, about)
        assert reply['found'], "#{where}: #{reply.inspect}"
        assert_equal [cell], reply['facts'].keys
        assert_equal({ 'how' => 'hack', 'place' => 'The door log' }, reply['facts'][cell]['origin'], where)
        assert_equal({ 'how' => 'hack', 'place' => 'The door log' }, g.reload.deduction_origin(cell), where)
        assert_equal Array(heard_before[where]), Array(g.player_state.dig('deduction', 'heard')), "#{where}: the heard entry stays"
        row = JSON.parse(rows(g))['rows'].find { |r| r['suspect'] == about }
        assert row['opened'], where
      end
    end

    test 'malformed input is 422 or 400; a closed case is refused' do
      game = make_game
      pick(game, 'nobody', status: :unprocessable_entity)
      pick(game, 's1', reader: '', status: :bad_request)
      game.player_state['deduction']['closed'] = true
      game.save!
      assert_equal 'closed', pick(game, 's1')['reason']
      assert_empty earned(game)
    end

    test 'an ops claim on a pick reader cell is refused unless it is the picked cell' do
      game = make_game
      game.player_state['logsRead'] = ['door_log']
      game.save!
      refute game.claim_deduction_fact!('via' => 'ops', 'id' => 'door_log', 'fact' => 'tc_s1_location_0')[:body][:granted]
      pick(game, 's2')
      refute game.reload.claim_deduction_fact!('via' => 'ops', 'id' => 'door_log', 'fact' => 'tc_s1_location_0')[:body][:granted]
      assert game.claim_deduction_fact!('via' => 'ops', 'id' => 'door_log', 'fact' => 'tc_s2_location_0')[:body][:granted]
    end
  end

  # Two picks sent at once give one. Threads need real commits, so this class is not transactional.
  class TopicLogPickRaceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    self.use_transactional_tests = false

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @games = []
    end

    teardown do
      BreakEscape::Game.where(id: @games.map(&:id)).delete_all
    end

    test 'two picks at once: one is stored, one cell is earned, the other replays it' do
      helper = TopicLogPickTest.new('x')
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: helper.scenario,
                          player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [],
                                          'inventory' => [], 'encounteredNPCs' => TopicCluesTest::SUSPECTS.dup,
                                          'globalVariables' => {}, 'notes' => [], 'health' => 100,
                                          'objectivesState' => { 'tasks' => {}, 'aims' => {} } })
      @games << game
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
      game.save!

      replies = Queue.new
      threads = [%w[door_reader s1], %w[door_reader_2 s4]].map do |reader, suspect|
        Thread.new do
          ActiveRecord::Base.connection_pool.with_connection do
            s = open_session
            s.post deduction_log_pick_game_path(game), params: { reader: reader, suspect: suspect }, as: :json
            replies.push(s.response.parsed_body)
          end
        end
      end
      threads.each { |t| t.join(20) }
      got = Array.new(2) { replies.pop }
      game.reload
      picks = game.player_state.dig('deduction', 'logPicks')
      assert_equal 1, picks.size
      cell = "tc_#{picks['door_log']}_location_0"
      assert_equal [cell], Array(game.player_state.dig('deduction', 'earned'))
      assert(got.all? { |r| r['found'] && r['facts'].keys == [cell] }, got.inspect)
      assert_equal 1, got.count { |r| r['repeat'] }
    end
  end
end
