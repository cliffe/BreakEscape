require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

# Influence (quests CONTRACT.md): start by role, asking costs, what raises it, and what is never written.
module BreakEscape
  class DeductionInfluenceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    OPENERS = %w[tc_s1_interests_0 tc_s2_interests_0].freeze

    def influence
      { 'start' => 1, 'startByRole' => { 'con_artist' => 2 }, 'cost' => { 'other' => 1, 'self' => 2 }, 'find' => 1,
        'favour' => 2, 'falseAccusation' => -1,
        'events' => {
          's1' => [{ 'id' => 's1_warm', 'kind' => 'moment', 'by' => 1, 'when' => { 'talk' => true } },
                   { 'id' => 's1_rude', 'kind' => 'lapse', 'by' => -1, 'when' => { 'talk' => true } },
                   { 'id' => 's1_warm2', 'kind' => 'moment', 'by' => 1, 'when' => { 'talk' => true } }],
          's2' => [{ 'id' => 's2_seen', 'kind' => 'caught', 'by' => -1, 'when' => { 'global' => 'caught_by_s2' } }]
        } }
    end

    def scenario(with_influence: true)
      s = TopicCluesTest.config.deep_dup
      tc = s['social']['deduction']['topicClues']
      tc['influence'] = influence if with_influence
      tc['askCap'] = { 'perSpeaker' => 1 }
      s['startRoom'] = 'lobby'
      npcs = %w[s1 s2 s3 s4 s5].map { |id| { 'id' => id, 'displayName' => id.upcase, 'npcType' => 'person', 'gender' => 'female' } }
      s['rooms'] = { 'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [], 'npcs' => npcs } }
      s['globalVariables'] = { 'caught_by_s2' => false }
      s
    end

    def make_game(data: scenario, earned: OPENERS, **state)
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => %w[s1 s2 s3 s4 s5], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }.merge(state.transform_keys(&:to_s))
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data, player_state: ps)
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => earned.dup }
      game.save!
      game
    end

    def ask(game, speaker, about, topic)
      post deduction_ask_game_url(game), params: { speaker: speaker, about: about, topic: topic, channel: 'person' }, as: :json
      assert_response :success
      response.parsed_body
    end

    def moment(game, id, status: :success)
      post deduction_moment_game_url(game), params: { id: id }, as: :json
      assert_response status
      response.parsed_body
    end

    def have(game, suspect)
      game.reload.influence_of(suspect)
    end

    test 'start is 1, by role 2, and written to inf_ globals' do
      game = make_game
      assert_equal 1, have(game, 's1')
      assert_equal 1, game.player_state.dig('globalVariables', 'inf_s1')
      assert_equal true, game.player_state.dig('globalVariables', 'tc_open_s1')
      game.player_state['playerRole'] = 'con_artist'
      game.save!
      assert_equal 2, have(game, 's1')
      assert_equal 2, game.player_state.dig('globalVariables', 'inf_s1')
    end

    test 'an answer costs influence, survives reload, replays free and a refusal spends nothing' do
      game = make_game
      first = ask(game, 's1', 's3', 'location')
      assert_equal true, first['asked'], first.inspect
      assert_equal({ 'speaker' => 's1', 'have' => 0, 'spent' => 1 }, first['influence'])
      assert_equal 0, have(game, 's1')

      again = ask(game, 's1', 's3', 'location')
      assert_equal true, again['repeat']
      assert_equal first['line'], again['line']

      before = game.reload.player_state['deduction'].deep_dup
      refused = ask(game, 's1', 's4', 'location')
      assert_equal({ 'asked' => false, 'reason' => 'influence', 'need' => 1, 'have' => 0 }, refused)
      assert_equal before, game.reload.player_state['deduction']

      assert_equal 2, ask(game, 's2', 's2', 'location')['need'], 'about themself costs 2'
    end

    test 'no opener and no cap with influence; without it the old rules hold' do
      game = make_game(earned: [])
      assert_equal true, ask(game, 's1', 's3', 'location')['asked']

      old = make_game(data: scenario(with_influence: false), earned: [])
      assert_equal 'no_opener', ask(old, 's1', 's3', 'location')['reason']
      assert_nil old.reload.player_state.dig('globalVariables', 'inf_s1')
      refute old.client_unwritable_global_names.include?('inf_s1')
    end

    test 'a find raises once; being told or a quest does not' do
      game = make_game(earned: [])
      game.earn_cells!(['tc_s1_location_0'], origin: { 'how' => 'talk', 'from' => 's2' })
      game.earn_cells!(['tc_s3_location_0'], origin: { 'how' => 'errand', 'from' => 's3' })
      game.save!
      assert_equal 1, have(game, 's1')
      assert_equal 1, have(game, 's3')

      game.earn_cells!(['tc_s1_location_0'], origin: { 'how' => 'search' })
      game.earn_cells!(['tc_s1_belongings_0'], origin: { 'how' => 'found' })
      game.save!
      assert_equal 2, have(game, 's1'), 'a told clue later found counts, and only once per person'
    end

    test 'a moment and a lapse count once each, unknown ids are refused, never below 0' do
      game = make_game
      assert_equal true, moment(game, 's1_warm')['counted']
      assert_equal false, moment(game, 's1_warm')['counted']
      assert_equal false, moment(game, 's1_warm2')['counted'], 'one moment per person'
      assert_equal 2, have(game, 's1')
      assert_equal true, moment(game, 's1_rude')['counted']
      assert_equal 1, have(game, 's1')

      [nil, '', 'nope', 's2_seen', 'x' * 500, ['s1_warm'], { 'a' => 1 }, 7].each do |bad|
        moment(game, bad, status: :unprocessable_entity)
      end

      game.player_state['deduction']['influence'] = [{ 's' => 's1', 'id' => 'ask:a', 'd' => -5 }]
      game.player_state['deduction']['influence'] << { 's' => 's1', 'id' => 'find', 'd' => 1 }
      game.save!
      assert_equal 1, have(game, 's1'), 'floor 0 at each step'
    end

    test 'an event on a variable counts when a client sync turns it true, and a sync cannot write inf_' do
      game = make_game
      put sync_state_game_url(game), params: { globalVariables: { 'caught_by_s2' => true, 'inf_s1' => 99 } }, as: :json
      assert_response :success
      assert_equal 0, have(game, 's2')
      assert_equal 0, game.player_state.dig('globalVariables', 'inf_s2')
      assert_equal 1, game.player_state.dig('globalVariables', 'inf_s1')
    end

    test 'a sync that changes a number answers with the public block; one that changes none does not' do
      game = make_game
      put sync_state_game_url(game), params: { globalVariables: { 'caught_by_s2' => true } }, as: :json
      assert_response :success
      body = response.parsed_body
      assert_equal 0, body.dig('serverGlobals', 'inf_s2')
      assert_equal game.reload.influence_public_view, body['influenceView']
      assert_equal 'caught', body.dig('influenceView', 'people', 's2', 'last')

      put sync_state_game_url(game), params: { globalVariables: { 'caught_by_s2' => true } }, as: :json
      assert_response :success
      refute response.parsed_body.key?('influenceView')

      old = make_game(data: scenario(with_influence: false))
      put sync_state_game_url(old), params: { globalVariables: { 'caught_by_s2' => true, 'inf_s1' => 5 } }, as: :json
      assert_response :success
      assert_equal({ 'success' => true }, response.parsed_body)
    end

    def knocked_out_innocent
      game = make_game(data: favour_scenario)
      innocent = %w[s1 s2 s3 s4 s5].find { |x| !game.send(:deduction_guilty?, x) }
      game.player_state['deduction']['accusations'] = { innocent => { 'state' => 'open', 'n' => 1 } }
      game.define_singleton_method(:npc_defeated?) { |id| id == innocent }
      [game, innocent]
    end

    test 'the real settle path: a shown result lowers the others, the automatic one at go below records nothing' do
      shown, innocent = knocked_out_innocent
      assert shown.send(:apply_settle!, innocent)
      assert_equal 4, shown.reload.influence_rows.count { |r| r['id'] == "wronged:#{innocent}" }

      auto, innocent = knocked_out_innocent
      other = (SUSPECTS - [innocent]).first
      auto.scenario_data['social']['deduction']['topicClues']['influence']['events'][other] =
        [{ 'id' => 'later', 'kind' => 'moment', 'by' => 1, 'when' => { 'fact' => "tc_#{innocent}_location_0" } }]
      auto.save!
      before = [auto.influence_public_view, inf_values(auto)]
      assert_equal [innocent], auto.send(:deduction_settle_down_at_go_below!)
      auto.save!
      assert_includes auto.reload.player_state.dig('deduction', 'earned'), "tc_#{innocent}_location_0"
      auto.save!
      assert_empty auto.influence_rows
      assert_equal before, [auto.influence_public_view, inf_values(auto)]
    end

    def inf_values(game)
      game.player_state['globalVariables'].select { |k, _v| k.start_with?('inf_') }
    end

    # ------------------------------------------------------------------ CONTRACT section 11

    test 'tc_open only means at least 1 influence now' do
      game = make_game
      assert_equal true, game.player_state.dig('globalVariables', 'tc_open_s1')
      ask(game, 's1', 's3', 'location')
      assert_equal false, game.reload.player_state.dig('globalVariables', 'tc_open_s1')
    end

    test 'the view carries the favour number and the newest row id' do
      game = make_game
      view = game.influence_public_view
      assert_equal 2, view['favour']
      assert_nil view.dig('people', 's1', 'last')
      moment(game, 's1_warm')
      assert_equal 'moment', game.reload.influence_public_view.dig('people', 's1', 'last')
    end

    test 'a one-step influence quest has one step before and after it is ticked; an empty list is not complete' do
      data = favour_scenario
      game = make_game(data: data)
      assert_equal [false], game.deduction_quest_steps('s2')
      refute game.deduction_quest_steps_done?('s2', data['social']['deduction']['quests']['s2'], false)
      sync_global(game, 'bell_rung')
      assert_equal [true], game.reload.deduction_quest_steps('s2')

      data = favour_scenario
      data['social']['deduction']['quests']['s2']['steps'] = []
      game = make_game(data: data)
      assert_equal [false, false], game.deduction_quest_steps('s2')
      refute game.deduction_quest_steps_done?('s2', data['social']['deduction']['quests']['s2'], false)
    end

    test 'without influence a quest still needs two steps' do
      data = favour_scenario
      data['social']['deduction']['topicClues'].delete('influence')
      data['social']['deduction'].delete('favours')
      game = make_game(data: data, globalVariables: { 'bell_rung' => true })
      assert_equal [true, false], game.deduction_quest_steps('s2')
    end

    test 'every answer the contract names carries case.influence' do
      game = make_game(data: favour_scenario)
      s1 = { suspect: 's1' }
      replies = [ask(game, 's1', 's3', 'location'), ask(game, 's1', 's3', 'location'),
                 post_for(game, deduction_favour_ask_game_url(game), s1),
                 post_for(game, deduction_favour_ask_game_url(game), s1), moment(game, 's1_warm')]
      sync_global(game, 'lamp_lit')
      sync_global(game, 'bell_rung')
      replies << post_for(game, deduction_favour_game_url(game), s1)
      replies << post_for(game, deduction_quest_game_url(game), { suspect: 's2' })
      replies.each { |r| assert r.dig('case', 'influence', 'people', 's1'), r.inspect }

      settled, innocent = knocked_out_innocent
      body = settled.send(:apply_settle!, innocent)[:body]
      assert body.dig(:case, 'influence', 'people'), 'settle'
    end

    test 'a fact event raises once the fact is held' do
      data = scenario
      data['social']['deduction']['topicClues']['influence']['events']['s3'] =
        [{ 'id' => 's3_told', 'kind' => 'moment', 'by' => 1, 'when' => { 'fact' => 'tc_s2_location_0' } }]
      game = make_game(data: data)
      assert_equal 1, have(game, 's3')
      game.earn_cells!(['tc_s2_location_0'], origin: { 'how' => 'talk', 'from' => 's1' })
      game.save!
      game.save!
      assert_equal 2, have(game, 's3')
      assert_equal 2, game.player_state.dig('globalVariables', 'inf_s3')
    end

    test 'a client cannot change the chosen role, or pick one after spending' do
      data = scenario
      data['playerRoles'] = [{ 'id' => 'con_artist', 'name' => 'Con artist' }, { 'id' => 'other', 'name' => 'Other' }]
      game = make_game(data: data)
      game.player_state['playerRole'] = 'other'
      game.save!
      put sync_state_game_url(game), params: { playerRole: 'con_artist', globalVariables: { 'player_role' => 'con_artist' } }, as: :json
      assert_equal 'other', game.reload.player_role_id
      assert_equal 1, have(game, 's1')
      assert_equal :conflict, game.choose_player_role!('con_artist')[:status]

      unpicked = make_game(data: data)
      ask(unpicked, 's1', 's3', 'location')
      assert_equal :conflict, unpicked.reload.choose_player_role!('con_artist')[:status]
    end

    test 'every new answer has the same keys and reasons for the guilty and the innocent' do
      data = keepsake_scenario
      data['social']['deduction']['favours'].each_value { |f| f.delete('relic') }
      data['social']['deduction']['topicClues']['influence']['events'] =
        SUSPECTS.to_h { |x| [x, [{ 'id' => "#{x}_warm", 'kind' => 'moment', 'by' => 1, 'when' => { 'talk' => true } }]] }
      game = make_game(data: data)
      assert_equal [false, true], SUSPECTS.map { |x| !!game.send(:deduction_guilty?, x) }.uniq.sort_by(&:to_s)
      shapes = SUSPECTS.map do |x|
        about = (SUSPECTS - [x]).first
        body = { suspect: x }
        replies = [ask(game, x, x, 'location'), ask(game, x, about, 'location'), ask(game, x, about, 'location'),
                   ask(game, x, about, 'interests'),
                   post_for(game, deduction_favour_game_url(game), body, status: :unprocessable_entity),
                   post_for(game, deduction_favour_ask_game_url(game), body),
                   post_for(game, deduction_favour_ask_game_url(game), body),
                   moment(game, "#{x}_warm"), moment(game, "#{x}_warm"),
                   post_for(game, deduction_favour_game_url(game), body),
                   post_for(game, deduction_favour_game_url(game), body)]
        replies.map { |r| [r.keys.sort, r.values_at('asked', 'repeat', 'reason', 'need', 'have', 'counted', 'error')] }
      end
      assert_equal 1, shapes.uniq.size, shapes.uniq.inspect
    end

    test 'an old evidence-case favour (no kind) behaves as before' do
      data = DeductionCaseScenario.scenario
      game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, scenario: data,
                                          state: { 'encounteredNPCs' => %w[ded_a ded_b witness],
                                                   'inventory' => [{ 'type' => 'notes', 'id' => 'mug' }],
                                                   'deduction' => { 'v' => 1, 'earned' => ['c_b_office'] } })
      reply = post_for(game, deduction_favour_game_url(game), { suspect: 'ded_b' })
      assert_equal %w[case effects facts serverGlobals], reply.keys.sort
      assert_nil reply.dig('case', 'influence')
      globals = game.reload.player_state['globalVariables']
      assert_equal true, globals['deduction_favour_ded_b']
      assert_empty globals.keys.grep(/\A(inf|fav)_/)
      post_for(game, deduction_favour_ask_game_url(game), { suspect: 'ded_b' }, status: :not_found)
    end

    # ------------------------------------------------------------------ favours, keepsakes and quests

    def favour_scenario(guilty_data: nil)
      s = guilty_data || scenario
      s['social']['deduction']['favours'] = {
        's1' => { 'kind' => 'favour', 'title' => 'Lamp', 'want' => 'Light the lamp.', 'room' => 'lobby',
                  'steps' => [{ 'kind' => 'global', 'id' => 'lamp_lit', 'label' => 'Lamp lit' }],
                  'reward' => [{ 'type' => 'set_global', 'key' => 'lamp_thanked', 'value' => true }] }
      }
      s['social']['deduction']['quests'] = {
        's2' => { 'kind' => 'quest', 'title' => 'Bell', 'want' => 'Ring the bell.',
                  'steps' => [{ 'kind' => 'global', 'id' => 'bell_rung' }] }
      }
      s['globalVariables'] = s['globalVariables'].merge('lamp_lit' => false, 'bell_rung' => false)
      s
    end

    def post_for(game, url, body, status: :success)
      post url, params: body, as: :json
      assert_response status
      response.parsed_body
    end

    def sync_global(game, name)
      put sync_state_game_url(game), params: { globalVariables: { name => true } }, as: :json
      assert_response :success
    end

    test 'a favour: asked, one step, influence once, no clue, replay pays nothing' do
      game = make_game(data: favour_scenario)
      body = { suspect: 's1' }
      assert_equal 'not asked', post_for(game, deduction_favour_game_url(game), body, status: :unprocessable_entity)['error']
      assert_equal true, post_for(game, deduction_favour_ask_game_url(game), body)['asked']
      assert_equal true, post_for(game, deduction_favour_ask_game_url(game), body)['repeat']
      assert_equal true, game.reload.player_state.dig('globalVariables', 'fav_s1_taken')
      assert_equal 'steps', post_for(game, deduction_favour_game_url(game), body, status: :unprocessable_entity)['error']

      sync_global(game, 'lamp_lit')
      assert_equal true, game.reload.player_state.dig('globalVariables', 'fav_s1_ready')
      earned = game.player_state.dig('deduction', 'earned')
      done = post_for(game, deduction_favour_game_url(game), body)
      assert_equal({}, done['facts'])
      assert_equal 'done', done.dig('case', 'influence', 'people', 's1', 'raised', 'favour')
      post_for(game, deduction_favour_game_url(game), body)
      assert_equal 3, have(game, 's1')
      assert_equal earned, game.player_state.dig('deduction', 'earned')
      assert_equal true, game.player_state.dig('globalVariables', 'fav_s1_done')
      assert_equal true, game.player_state.dig('globalVariables', 'lamp_thanked')
    end

    test 'hostile favour requests are refused' do
      game = make_game(data: favour_scenario)
      [nil, '', 's3', 'nobody', 'x' * 500, ['s1'], { 'a' => 'b' }].each do |bad|
        post_for(game, deduction_favour_ask_game_url(game), { suspect: bad }, status: :unprocessable_entity)
      end
      put sync_state_game_url(game), params: { globalVariables: { 'fav_s1_ready' => true, 'fav_s1_done' => true } }, as: :json
      assert_nil game.reload.player_state.dig('globalVariables', 'fav_s1_done')
    end

    test 'with influence a quest needs one step and pays every clue about the suspect' do
      game = make_game(data: favour_scenario)
      sync_global(game, 'bell_rung')
      game.reload
      assert_equal [true], game.deduction_quest_steps('s2')
      assert_equal game.deduction_suspect_cells('s2'), game.deduction_quest_cells('s2')
      reply = post_for(game, deduction_quest_game_url(game), { suspect: 's2' })
      assert_empty game.deduction_suspect_cells('s2') - reply.dig('case', 'earned')
      assert_equal 1, have(game, 's2'), 'clues a quest pays are not a find'
    end

    test 'a restart leaves no influence behind' do
      game = make_game
      ask(game, 's1', 's3', 'location')
      game.reset_player_state!
      assert_empty game.reload.influence_rows
    end

    SUSPECTS = %w[s1 s2 s3 s4 s5].freeze

    def keepsake_scenario
      s = scenario
      ded = s['social']['deduction']
      ints = ded['clues'].select { |_, d| d['slot'] == 'interests' }.keys
      ded['topicClues']['relics'] = ints.to_h { |c| [c, { 'name' => "the #{c} relic", 'items' => ["r_#{c}"] }] }
      ded['favours'] = SUSPECTS.to_h { |x| [x, { 'kind' => 'favour', 'title' => 'Keepsake', 'want' => 'Find it.', 'relic' => true }] }
      s
    end

    test 'a keepsake favour names the item, takes it, and answers alike for every suspect, guilty or not' do
      game = make_game(data: keepsake_scenario)
      shapes = SUSPECTS.map do |x|
        asked = post_for(game, deduction_favour_ask_game_url(game), { suspect: x })
        assert_equal true, asked['asked'], asked.inspect
        clue = game.reload.player_state.dig('globalVariables', "fav_#{x}_wants")
        assert clue, 'wants is written once asked'
        assert_nil game.player_state.dig('globalVariables', "pq_#{x}_wants")
        refused = post_for(game, deduction_favour_game_url(game), { suspect: x }, status: :unprocessable_entity)
        assert_equal 'item not held', refused['error']

        item = TopicClues.relic_for(game.scenario_data, clue)['items'].first
        game.player_state['inventory'] << { 'id' => item, 'type' => item, 'scenarioData' => { 'id' => item, 'type' => item } }
        game.save!
        assert_equal true, game.reload.player_state.dig('globalVariables', "fav_#{x}_ready")
        done = post_for(game, deduction_favour_game_url(game), { suspect: x })
        assert_equal ['remove_item'], done['effects'].flat_map { |e| Array(e['actions']) }.map { |a| a['type'] }.uniq
        assert_includes game.reload.handed_in_item_ids, item
        assert_equal 3, have(game, x)
        [asked.keys.sort, asked['heard'].first.keys.sort - ['place'], refused.keys.sort, done.keys.sort, done['facts']]
      end
      assert_equal 1, shapes.uniq.size, shapes.uniq.inspect
    end

    # ------------------------------------------------------------------ CONTRACT section 12: con and rapport

    def con_rapport_scenario(con_roles: ['con_artist'], level: 2, post_fact: 's1_post')
      data = scenario
      cfg = data['social']['deduction']['topicClues']['influence']
      cfg['con'] = { 'roles' => con_roles, 'level' => level }
      cfg['events'] = SUSPECTS.to_h do |x|
        [x, [{ 'id' => "#{x}_warm", 'kind' => 'moment', 'by' => 1, 'when' => { 'talk' => true } },
             { 'id' => "#{x}_con", 'kind' => 'con', 'by' => 1, 'when' => { 'talk' => true } },
             { 'id' => "#{x}_rapport", 'kind' => 'rapport', 'by' => 1, 'when' => { 'talk' => true },
               'posts' => [post_fact] }]]
      end
      data['rooms']['lobby']['npcs'][0].merge!(
        'needs' => { 'social_media' => { 'decayPerMin' => 60, 'urgentAt' => 40, 'initial' => 50 } },
        'feed' => { 'posts' => [{ 'id' => 's1_post_1', 'text' => 'Rain again.', 'fact' => 's1_post' }] })
      data
    end

    def global(game, name)
      game.reload.player_state.dig('globalVariables', name)
    end

    def raised(game, suspect, kind)
      game.reload.influence_public_view.dig('people', suspect, 'raised', kind)
    end

    def serve_post(game)
      reply = post_for(game, feed_post_game_url(game), { npc_id: 's1' })
      assert reply['post'], reply.inspect
      reply
    end

    def read_post(game, name = 'se_intel_s1_post')
      sync_global(game, name)
      response.parsed_body
    end

    def pick(game, role)
      game.reload.player_state['playerRole'] = role
      game.save!
    end

    test 'con: offered to a listed role from the start, never to another until the level is reached' do
      game = make_game(data: con_rapport_scenario)
      assert_nil global(game, 'con_s1'), 'missing means false'
      assert_equal 'locked', raised(game, 's1', 'con')
      refused = moment(game, 's1_con')
      assert_equal %w[case counted], refused.keys.sort
      assert_equal false, refused['counted']
      assert_empty game.reload.influence_rows

      pick(game, 'con_artist')
      assert_equal true, global(game, 'con_s1')
      assert_equal 'open', raised(game, 's1', 'con')
      assert_equal true, moment(game, 's1_con')['counted']
      assert_equal false, moment(game, 's1_con')['counted']
      assert_equal 3, have(game, 's1')
      assert_equal false, global(game, 'con_s1')
      assert_equal 'done', raised(game, 's1', 'con')
      assert_equal 'con', game.influence_public_view.dig('people', 's1', 'last')
      assert_equal true, moment(game, 's1_warm')['counted'], 'a con leaves the good moment'
    end

    test 'con: a level once reached survives a spend and a reload' do
      game = make_game(data: con_rapport_scenario)
      reply = moment(game, 's1_warm')
      assert_equal 'open', reply.dig('case', 'influence', 'people', 's1', 'raised', 'con')
      assert_equal true, global(game, 'con_s1')
      assert_equal true, ask(game, 's1', 's3', 'location')['asked']
      assert_equal true, ask(game, 's1', 's4', 'location')['asked']
      assert_equal 0, have(game, 's1')
      assert_equal true, global(game, 'con_s1')
      assert_equal 'open', raised(game, 's1', 'con')
      assert_equal true, moment(game, 's1_con')['counted']
      assert_equal 1, have(game, 's1')
    end

    test 'con: the level is checked at each step of the ledger, the start included' do
      game = make_game(data: con_rapport_scenario)
      down_then_up = [{ 's' => 's1', 'id' => 'ask:a', 'd' => -1 }, { 's' => 's1', 'id' => 'find', 'd' => 1 }]
      game.player_state['deduction']['influence'] = down_then_up
      refute game.influence_reached?('s1', 2)
      game.player_state['deduction']['influence'] = down_then_up.reverse
      assert game.influence_reached?('s1', 2)

      from_start = make_game(data: con_rapport_scenario(con_roles: [], level: 1))
      assert_equal true, global(from_start, 'con_s1')
    end

    test 'rapport: a served and read post, in either order, and the answer that reads it carries rap_' do
      game = make_game(data: con_rapport_scenario)
      assert_equal false, moment(game, 's1_rapport')['counted']
      read_post(game)
      assert_nil global(game, 'rap_s1'), 'a read of a post never served counts for nothing'
      assert_equal 'locked', raised(game, 's1', 'rapport')

      served_first = make_game(data: con_rapport_scenario)
      serve_post(served_first)
      assert_nil global(served_first, 'rap_s1'), 'served is not read'
      assert_equal false, moment(served_first, 's1_rapport')['counted']
      body = read_post(served_first, 'se_feed_read_s1_post')
      assert_equal true, body.dig('serverGlobals', 'rap_s1'), body.inspect
      assert_equal 'open', raised(served_first, 's1', 'rapport')

      assert_equal true, serve_post(game).dig('serverGlobals', 'rap_s1'), 'read before the serve'

      ask(served_first, 's1', 's3', 'location')
      assert_equal true, global(served_first, 'rap_s1'), 'survives a spend and a reload'
      assert_equal true, moment(served_first, 's1_rapport')['counted']
      assert_equal false, moment(served_first, 's1_rapport')['counted']
      assert_equal false, global(served_first, 'rap_s1')
      assert_equal 'done', raised(served_first, 's1', 'rapport')
      assert_equal 1, have(served_first, 's1')
    end

    test 'con and rapport: a sync writes neither flag and a forged role opens nothing' do
      game = make_game(data: con_rapport_scenario)
      put sync_state_game_url(game), as: :json, params: {
        playerRole: 'con_artist', globalVariables: { 'con_s1' => true, 'rap_s1' => true, 'player_role' => 'con_artist' }
      }
      assert_response :success
      assert_nil global(game, 'con_s1')
      assert_nil global(game, 'rap_s1')
      assert_equal false, moment(game, 's1_con')['counted']
      assert_equal false, moment(game, 's1_rapport')['counted']
      assert_empty game.reload.influence_rows
      assert_equal %w[con_s1 rap_s1], %w[con_s1 rap_s1] & game.client_unwritable_global_names
    end

    test 'con and rapport: a variable counts only while on offer, and a fact never does' do
      data = con_rapport_scenario
      events = data['social']['deduction']['topicClues']['influence']['events']
      events['s1'] = [{ 'id' => 's1_con', 'kind' => 'con', 'by' => 1, 'when' => { 'global' => 'caught_by_s2' } }]
      events['s2'] = [{ 'id' => 's2_con', 'kind' => 'con', 'by' => 1, 'when' => { 'fact' => 'tc_s1_interests_0' } }]
      game = make_game(data: data)
      sync_global(game, 'caught_by_s2')
      assert_empty game.reload.influence_rows
      moment(game, 's1_con', status: :unprocessable_entity)
      pick(game, 'con_artist')
      assert_equal [%w[s1 con]], game.reload.influence_rows.map { |r| r.values_at('s', 'id') }
    end

    test 'con and rapport answer and show the same for the guilty and the innocent' do
      game = make_game(data: con_rapport_scenario)
      assert_equal [false, true], SUSPECTS.map { |x| !!game.send(:deduction_guilty?, x) }.uniq.sort_by(&:to_s)
      shapes = lambda do
        SUSPECTS.drop(1).map do |x|
          replies = [moment(game, "#{x}_con"), moment(game, "#{x}_rapport"), moment(game, "#{x}_con")]
          game.reload
          [replies.map { |r| [r.keys.sort, r['counted']] }, game.influence_public_view.dig('people', x),
           game.player_state['globalVariables'].values_at("con_#{x}", "rap_#{x}", "inf_#{x}")]
        end
      end
      before = shapes.call
      assert_equal 1, before.uniq.size, before.inspect
      pick(game, 'con_artist')
      after = shapes.call
      assert_equal 1, after.uniq.size, after.inspect
    end

    test 'after the case is closed or settled by itself nothing is on offer' do
      closers = [->(g) { g.player_state['deduction']['closed'] = true },
                 ->(g) { g.freeze_influence! }]
      closers.each do |close|
        game = make_game(data: con_rapport_scenario(con_roles: [], level: 1))
        assert_equal true, global(game, 'con_s1')
        close.call(game.reload)
        game.save!
        assert_equal SUSPECTS.map { false }, SUSPECTS.map { |x| global(game, "con_#{x}") }
        assert_equal ['locked'], SUSPECTS.map { |x| raised(game, x, 'con') }.uniq
        assert_equal false, moment(game, 's1_con')['counted']
        assert_empty game.reload.influence_rows
      end
    end

    # s1's and s2's rapport posts sit on s1's profile page: only s1_post is s1's own
    def profile_post_scenario(post_fact: 's1_post', listed: post_fact)
      data = con_rapport_scenario(post_fact: listed)
      data['rooms']['lobby']['npcs'][0].delete('feed')
      data['social']['osint'] = { 'sites' => [
        { 'id' => 'club', 'type' => 'social', 'name' => 'Club', 'profiles' => [
          { 'person' => 's1', 'name' => 'S1', 'posts' => [
            { 'id' => 's1_post_1', 'text' => 'Rain again.', 'fact' => post_fact }
          ] }
        ] }
      ] }
      data
    end

    test 'rapport: a tapped profile post opens it for its owner only, in the answer of that sync' do
      game = make_game(data: profile_post_scenario)
      assert_equal 'locked', raised(game, 's1', 'rapport')
      assert_equal false, moment(game, 's1_rapport')['counted']
      read_post(game, 'se_feed_read_s1_post')
      assert_nil global(game, 'rap_s1'), 'a profile post counts only when tapped'

      body = read_post(game)
      assert_equal true, body.dig('serverGlobals', 'rap_s1'), body.inspect
      assert_equal 'open', body.dig('influenceView', 'people', 's1', 'raised', 'rapport'), body.inspect
      refute body['serverGlobals'].key?('inf_s1'), 'the view rides on the offer alone'
      assert_nil global(game, 'rap_s2'), 'the same fact does nothing for another suspect'
      assert_equal 'locked', raised(game, 's2', 'rapport')
      assert_equal false, moment(game, 's2_rapport')['counted']
      assert_equal true, moment(game, 's1_rapport')['counted']
    end

    test 'rapport: a profile post fact matches with or without the se_intel_ prefix' do
      [['s1_post', 'se_intel_s1_post'], ['se_intel_s1_post', 's1_post'],
       ['se_intel_s1_post', 'se_intel_s1_post']].each do |on_post, listed|
        game = make_game(data: profile_post_scenario(post_fact: on_post, listed: listed))
        assert_equal true, read_post(game).dig('serverGlobals', 'rap_s1'), "post #{on_post}, listed #{listed}"
      end
    end

    test 'rapport: a withheld clue on a profile post opens it on the sync that follows the claim' do
      cell = 'tc_s1_location_0'
      data = profile_post_scenario(post_fact: cell)
      data['social']['intelFacts'][cell]['deduction']['routes'] << { 'via' => 'osint', 'id' => 's1_post_1',
                                                                    'place' => 'Their page' }
      game = make_game(data: data)
      claim = post_for(game, deduction_fact_game_url(game), { fact: cell, via: 'osint', id: 's1_post_1' })
      assert_equal true, claim['granted'], claim.inspect
      assert_nil global(game, 'rap_s1'), 'the claim alone does not open it'

      body = read_post(game, "se_intel_#{cell}")
      assert_equal true, body.dig('serverGlobals', 'rap_s1'), body.inspect
      assert_equal 'open', body.dig('influenceView', 'people', 's1', 'raised', 'rapport'), body.inspect
    end

    test 'a favour gift is a declared grant and stays in the bag after a sync' do
      data = favour_scenario
      gift = { 'type' => 'key', 'id' => 'favour_gift', 'name' => 'Small key', 'key_id' => 'favour_gift_lock' }
      data['social']['deduction']['favours']['s1']['reward'] = [{ 'type' => 'give_item', 'item' => gift }]
      game = make_game(data: data)
      post_for(game, deduction_favour_ask_game_url(game), { suspect: 's1' })
      sync_global(game, 'lamp_lit')
      done = post_for(game, deduction_favour_game_url(game), { suspect: 's1' })
      given = done['effects'].flat_map { |e| e['actions'] }.find { |a| a['type'] == 'give_item' }
      assert given, done.inspect

      added = post_for(game, inventory_game_url(game), { action_type: 'add', item: given['item'] })
      assert_equal true, added['success'], added.inspect
      sync_global(game, 'lamp_lit')
      assert(game.reload.player_state['inventory'].any? { |i| i.to_json.include?('favour_gift') })

      data['social']['deduction']['favours']['s1'].delete('kind')
      assert_empty BreakEscape::DeclaredGrants.for(data)
    end

    test 'an innocent accusation lowers everybody else once' do
      game = make_game
      game.note_influence_wronged!('s3')
      game.note_influence_wronged!('s3')
      game.save!
      assert_equal 0, have(game, 's1')
      assert_equal 1, have(game, 's3')
    end
  end
end
