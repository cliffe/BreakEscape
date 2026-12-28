require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# Clues by topic, builder 2D (ENGINE_PLAN_B.md 3.1, plan A 1.3, BE0's rulings of 27 Dec): the errand earns only its own
# cell, and earns it before the vouching popup (deduction/quest with show); a knocked-out suspect's search earns all
# five; npc routes with closedBy still work on tc_ cells; a reader log earns its shown cells when read, and an ops claim
# needs the read; the opening page for the osint browser. Every reply is checked for leaks.
module BreakEscape
  class TopicErrandReaderTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SECRET_KEYS = %w[dealt guilty undealt seed lie lies solution readers].freeze
    ITEM = ->(id) { { 'id' => id, 'type' => id, 'name' => id, 'scenarioData' => { 'id' => id, 'type' => id } } }
    S1_CELLS = %w[tc_s1_location_0 tc_s1_interests_0 tc_s1_interests_1 tc_s1_belongings_0 tc_s1_belongings_1].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      s = TopicCluesTest.config.deep_dup
      ded = s['social']['deduction']
      facts = s['social']['intelFacts']
      # the errand's cell: s1's second interest, earned by the relic hand-in
      facts['tc_s1_interests_1']['deduction']['routes'] << { 'via' => 'favour', 'id' => 's1' }
      # an npc route someone says, closed once s2 leaves
      facts['tc_s2_location_0']['deduction']['routes'] << { 'via' => 'npc', 'id' => 's2', 'closedBy' => 's2_gone' }
      # the door log as an ops route on every location cell (a forged claim must still need the read)
      TopicCluesTest::SUSPECTS.each do |x|
        facts["tc_#{x}_location_0"]['deduction']['routes'] << { 'via' => 'ops', 'id' => 'door_log' }
      end
      ded['quests'] = { 's1' => { 'item' => 'relic_s1', 'steps' => [{ 'kind' => 'held', 'id' => 'relic_s1' },
                                                                      { 'kind' => 'held', 'id' => 'relic_s1' }] } }
      ded['accusation'] = { 'searchBody' => true }
      s['startRoom'] = 'lobby'
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'connections' => {},
                     'objects' => [{ 'id' => 'door_reader', 'type' => 'ops_log_terminal', 'name' => 'Door log',
                                     'minigameData' => { 'logSource' => 'door_log' } }],
                     'npcs' => %w[s1 s2].map { |n| { 'id' => n, 'displayName' => n.upcase, 'npcType' => 'person' } } }
      }
      s['logSources']['door_log']['title'] = 'Door log'
      s['social']['osint'] = { 'sites' => [
        { 'id' => 'forum', 'type' => 'site', 'name' => 'Forum',
          'pages' => [{ 'id' => 'home', 'blocks' => [{ 'kind' => 'p', 'text' => 'Welcome' }] },
                      { 'id' => 'post7', 'blocks' => [{ 'id' => 'b7', 'kind' => 'post', 'text' => 'Loading the post',
                                                        'fact' => 'tc_s4_interests_0', 'claimOnOpen' => true }] }] }
      ] }
      s
    end

    def make_game(state = {}, data: scenario)
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => %w[s1 s2], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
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

    def assert_no_leak(game, reply)
      assert_empty keys_in(reply) & SECRET_KEYS, reply.inspect
      held = earned(game)
      ids = JSON.generate(reply).scan(/tc_s\d_[a-z]+_\d/).uniq
      assert_empty ids - held, "unheld cell in reply: #{ids - held}"
    end

    def earned(game)
      Array(game.reload.player_state.dig('deduction', 'earned'))
    end

    def quest(game, status: :success, **body)
      post deduction_quest_game_url(game), params: { suspect: 's1' }.merge(body), as: :json
      assert_response status
      reply = response.parsed_body
      assert_no_leak(game, reply)
      reply
    end

    def read_log(game)
      post log_read_game_url(game), params: { object_id: 'door_reader' }, as: :json
      assert_response :success
      reply = response.parsed_body
      assert_no_leak(game, reply)
      reply
    end

    # ------------------------------------------------------------------ errand

    # LIVEFIX8 G: showing the thing is a check only. "Keep it for now" gives and costs nothing, so the clue comes with
    # the hand-in, and a show from the browser cannot claim it while the item stays in the bag.
    test 'shown before the vouching popup: a check only, nothing earned, nothing written, nothing handed over' do
      game = make_game({ 'inventory' => [ITEM.call('relic_s1')] })
      before = game.reload.player_state.deep_dup
      reply = quest(game, show: true)
      assert reply['shown']
      assert_empty reply['facts'].to_h, 'the show sends no clue'
      assert_empty earned(game), 'and stores none'
      assert_equal before, game.reload.player_state, 'no clue, trust, threat or global is written'
      assert game.send(:quest_item_held?, 'relic_s1'), 'the relic stays in the bag'
      assert_nil reply['effects']

      # Keep it, then a reload: still nothing earned, still offered
      quest(game, keep: true)
      game.reload
      assert_empty earned(game)
      assert_nil game.player_state.dig('globalVariables', 'pq_s1_handed')
      assert quest(game, show: true)['shown'], 'the errand is still open after a keep and a reload'

      # Hand it over: the clue comes now, origin the errand, and the item goes
      handed = quest(game)
      assert_equal ['tc_s1_interests_1'], handed['facts'].keys
      assert_equal ['tc_s1_interests_1'], earned(game)
      assert_equal({ 'how' => 'errand', 'from' => 's1' }, game.reload.deduction_origin('tc_s1_interests_1'))
      assert_equal true, game.player_state.dig('globalVariables', 'pq_s1_handed')
    end

    test 'show is refused, and earns nothing, when the hand-in would be refused' do
      game = make_game # no relic held: the steps are not met
      reply = quest(game, status: :unprocessable_entity, show: true)
      assert_equal 'steps', reply['error']
      assert_empty earned(game)
    end

    test 'a hand-in in topic mode earns only the errand cell, not the suspect row' do
      game = make_game({ 'inventory' => [ITEM.call('relic_s1')] })
      reply = quest(game)
      assert_equal ['tc_s1_interests_1'], reply['facts'].keys
      assert_equal ['tc_s1_interests_1'], earned(game)
      assert_equal ['tc_s1_interests_1'], game.deduction_favour_cells('s1')
    end

    # ------------------------------------------------------------------ knock-out search

    test 'searching a beaten suspect earns all five cells, certain, origin search' do
      game = make_game
      s = Array(game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'guilty')).first
      assert s, 'the deal has a cultist'
      game.player_state['deduction']['accusations'] = { s => { 'at' => 0, 'state' => 'open' } }
      game.save!
      game.send(:apply_settle!, s)
      cells = (0...1).map { |i| "tc_#{s}_location_#{i}" } + (0...2).map { |i| "tc_#{s}_interests_#{i}" } +
              (0...2).map { |i| "tc_#{s}_belongings_#{i}" }
      assert_equal cells.sort, earned(game).sort
      cells.each { |c| assert_equal({ 'how' => 'search', 'from' => s }, game.deduction_origin(c)) }
    end

    test 'the settle list keeps the beaten-only guard' do
      game = make_game
      assert_empty game.deduction_settle_cells('s1'), 'no search before the KO is settled as beaten'
      game.player_state['deduction']['accusations'] = { 's1' => { 'state' => 'settled', 'result' => 'beaten' } }
      assert_equal S1_CELLS.sort, game.deduction_settle_cells('s1').sort
    end

    # ------------------------------------------------------------------ npc routes on tc_ cells

    test 'an npc route on a tc_ cell still earns, and is refused once its closedBy global is true' do
      game = make_game
      assert game.claim_deduction_fact!('via' => 'npc', 'id' => 's2', 'fact' => 'tc_s2_location_0')[:body][:granted]
      closed = make_game({ 'globalVariables' => { 's2_gone' => true } })
      refute closed.claim_deduction_fact!('via' => 'npc', 'id' => 's2', 'fact' => 'tc_s2_location_0')[:body][:granted]
      assert_empty earned(closed)
    end

    # ------------------------------------------------------------------ readers

    # The door log reads location, so it is a pick reader (RULES_V63_SPEC.md section 1); topic_log_pick_test.rb has the
    # pick itself. Here: what a read and an ops claim do around it.
    test 'reading the door log earns nothing; after a pick it answers the picked cell only' do
      game = make_game
      reply = read_log(game)
      assert reply['success']
      assert_equal 'The door log', reply['place']
      assert_empty reply['facts']
      assert_empty earned(game)
      assert_includes game.logs_read, 'door_log'

      post deduction_log_pick_game_url(game), params: { reader: 'door_reader', suspect: 's2' }, as: :json
      assert_response :success
      assert_no_leak(game, response.parsed_body)
      stamp = game.reload.updated_at
      again = read_log(game)
      assert_equal ['tc_s2_location_0'], again['facts'].keys
      assert_equal ['tc_s2_location_0'], earned(game)
      assert_equal stamp, game.reload.updated_at, 'a repeat read saves nothing'
    end

    test 'an ops claim on a reader cell is refused before the pick and for any cell but the picked one' do
      game = make_game
      game.player_state['logsRead'] = ['door_log']
      game.save!
      refute game.claim_deduction_fact!('via' => 'ops', 'id' => 'door_log', 'fact' => 'tc_s1_location_0')[:body][:granted]
      game.player_state['deduction']['logPicks'] = { 'door_log' => 's1' }
      game.save!
      refute game.claim_deduction_fact!('via' => 'ops', 'id' => 'door_log', 'fact' => 'tc_s3_location_0')[:body][:granted]
      assert game.claim_deduction_fact!('via' => 'ops', 'id' => 'door_log', 'fact' => 'tc_s1_location_0')[:body][:granted]
    end

    # ------------------------------------------------------------------ OSINT opening

    test 'the case view names the osint page holding the opening clue' do
      game = make_game
      assert_equal 'forum.post7', game.deduction_client_case['openingPage']
      data = scenario
      data['social'].delete('osint')
      assert_nil make_game(data: data).deduction_client_case['openingPage']
    end

    test 'the opening page is a social profile when a post on it holds the opening clue' do
      data = scenario
      data['social']['osint']['sites'][0]['pages'][1]['blocks'][0].delete('fact')
      data['social']['osint']['sites'] << {
        'id' => 'friendface', 'type' => 'social', 'name' => 'Friendface',
        'profiles' => [{ 'person' => 's1', 'name' => 'S1', 'posts' => [{ 'id' => 'p1', 'text' => 'Hi' }] },
                       { 'person' => 's4', 'name' => 'S4',
                         'posts' => [{ 'id' => 'p2', 'text' => 'Loading', 'fact' => 'tc_s4_interests_0',
                                       'claimOnOpen' => true }] }]
      }
      assert_equal 'friendface.s4', make_game(data: data).deduction_client_case['openingPage']
    end
  end
end
