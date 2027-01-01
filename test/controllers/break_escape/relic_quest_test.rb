require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# Relic quests (RELIC_PLAN.md, BE0's rulings of 27 Dec): POST deduction/quest_ask names the wanted relic (requests,
# pq_<s>_wants, a heard entry, replayed for ever); POST deduction/quest hands it in only after the request, with the
# server picking the held id. Hostile input, reload and leaks. A tiny fixture (TopicCluesTest's case), not
# scenarios/test_topic_clues.
module BreakEscape
  class RelicQuestTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SUSPECTS = %w[s1 s2 s3 s4 s5].freeze
    SECRET_KEYS = %w[dealt guilty undealt seed lie lies solution readers relics relicIndex].freeze
    ITEM = ->(id) { { 'id' => id, 'type' => id, 'name' => id, 'scenarioData' => { 'id' => id, 'type' => id } } }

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
      tc = ded['topicClues']
      ints = ded['clues'].select { |_, d| d['slot'] == 'interests' }.keys
      # Two ids per relic here, to prove any id of the group is accepted and exactly one is removed
      tc['relics'] = ints.to_h { |c| [c, { 'name' => "the #{c} relic", 'items' => ["r_#{c}_a", "r_#{c}_b"] }] }
      # The relic cell (relicIndex, default 1) carries the favour route the errand earns by (topic-clue errands, 2D)
      SUSPECTS.each do |x|
        s['social']['intelFacts']["tc_#{x}_interests_1"]['deduction']['routes'] << { 'via' => 'favour', 'id' => x }
      end
      ded['quests'] = SUSPECTS.to_h do |x|
        [x, { 'relic' => true, 'steps' => [{ 'kind' => 'talked', 'id' => "#{x}_met" }, { 'kind' => 'talked', 'id' => "#{x}_met" }],
              'reward' => [{ 'type' => 'set_global', 'key' => "#{x}_rewarded", 'value' => true }],
              'onReveal' => [{ 'type' => 'set_global', 'key' => "#{x}_threat", 'value' => true }] }]
      end
      s['startRoom'] = 'lobby'
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'door_sign' => 'The lounge', 'connections' => { 'north' => 'office' }, 'objects' => [],
                     'npcs' => SUSPECTS.map { |x| { 'id' => x, 'displayName' => x.upcase, 'npcType' => 'person' } } },
        'office' => { 'type' => 'room_office', 'connections' => { 'south' => 'lobby' }, 'objects' => [] }
      }
      s
    end

    def make_game(**state)
      globals = SUSPECTS.to_h { |x| ["#{x}_met", true] }
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => SUSPECTS.dup, 'globalVariables' => globals, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }.merge(state.transform_keys(&:to_s))
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: scenario, player_state: ps)
      game.deal_topic_clues!(seed: 7)
      game.player_state['deduction'] = { 'v' => 1, 'earned' => [] }
      game.save!
      game
    end

    def wanted(game, s)
      TopicClues.wanted_relic(game.scenario_data, s)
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
      held = Array(game.reload.player_state.dig('deduction', 'earned'))
      ids = JSON.generate(reply).scan(/tc_s\d_[a-z]+_\d/).uniq
      assert_empty ids - held, "unheld cell in reply: #{ids - held}"
    end

    def ask(game, body, status: :success)
      post deduction_quest_ask_game_url(game), params: body, as: :json
      assert_response status
      reply = response.parsed_body
      assert_no_leak(game, reply)
      reply
    end

    test 'a relic request is no question: all three per speaker are still answered after it' do
      game = make_game
      game.player_state['deduction']['earned'] = ['tc_s1_interests_0'] # s1's opener
      game.save!
      assert ask(game, { suspect: 's1' })['asked']
      %w[s2 s3 s4].each do |about|
        post deduction_ask_game_url(game), params: { speaker: 's1', about: about, topic: 'location', channel: 'person' }, as: :json
        assert_response :success
        assert_equal true, response.parsed_body['asked'], "#{about}: #{response.parsed_body['reason']}"
      end
      post deduction_ask_game_url(game), params: { speaker: 's1', about: 's5', topic: 'location', channel: 'person' }, as: :json
      assert_equal 'cap_reached', response.parsed_body['reason']
    end

    def hand_in(game, body, status: :success)
      post deduction_quest_game_url(game), params: body, as: :json
      assert_response status
      reply = response.parsed_body
      assert_no_leak(game, reply)
      reply
    end

    def inventory_ids(game)
      Array(game.reload.player_state['inventory']).map { |i| i['id'] }
    end

    # The remove_item effects of an answer (the browser removes the item, as for every quest hand-in today).
    def removed(body)
      effects = body.is_a?(Hash) ? (body['effects'] || body[:effects]) : nil
      Array(effects).flat_map { |e| Array(e['actions'] || e[:actions] || [e]) }
                    .select { |a| a.is_a?(Hash) && (a['type'] || a[:type]) == 'remove_item' }
                    .map { |a| a['item'] || a[:item] }
    end

    # A game whose case can go below, with an open-errand and a plain line per suspect.
    def finale_game
      game = make_game
      data = game.scenario_data
      data['social']['deduction']['accusation'] = {
        'credits' => SUSPECTS.to_h { |x| [x, { 'errand_open' => "#{x} still waits", 'helped_innocent' => "#{x} thanks you",
                                               'helped' => "#{x} helped", 'untouched' => "#{x} untouched" }] }
      }
      game.scenario_data = data
      game.player_state['globalVariables']['pq_seal'] = true
      game.save!
      game
    end

    def credit_line(game, who)
      post deduction_go_below_game_url(game), params: {}, as: :json
      assert_response :success
      game.reload.player_state.dig('deduction', 'finale', 'credits').find { |c| c['npc'] == who }&.fetch('line')
    end

    test 'asking sets pq_<s>_taken once, and a client sync cannot clear it' do
      game = make_game
      body = ask(game, { suspect: 's1' })
      assert_equal true, body.dig('serverGlobals', 'pq_s1_taken'), body.inspect
      before = game.reload.player_state.deep_dup
      ask(game, { suspect: 's1' })
      assert_equal before, game.reload.player_state

      put sync_state_game_url(game), params: { globalVariables: { 'pq_s1_taken' => false } }, as: :json
      assert_response :success
      assert_equal true, game.reload.player_state.dig('globalVariables', 'pq_s1_taken')
    end

    test 'an errand asked about and left open ends on the open-errand line' do
      game = finale_game
      ask(game, { suspect: 's1' })
      assert_equal 's1 still waits', credit_line(game, 's1')
    end

    test 'an errand never asked about has no open-errand line' do
      assert_equal 's1 untouched', credit_line(finale_game, 's1')
    end

    test 'an errand handed in has no open-errand line' do
      game = finale_game
      data = game.scenario_data
      data['social']['deduction']['quests']['s1'].delete('steps')
      game.scenario_data = data
      game.player_state['inventory'] = [ITEM.call("r_#{wanted(game, 's1')}_a")]
      game.save!
      ask(game, { suspect: 's1' })
      hand_in(game, { suspect: 's1' })
      line = credit_line(game, 's1')
      assert_includes ['s1 thanks you', 's1 helped'], line
    end

    test 'the deal gives the five suspects five different wanted relics' do
      game = make_game
      w = SUSPECTS.map { |x| wanted(game, x) }
      assert w.all?, w.inspect
      assert_equal 5, w.uniq.size
    end

    test 'ask: requests, pq_<s>_wants and a heard entry in one save; a repeat replays the same n' do
      game = make_game
      clue = wanted(game, 's1')
      body = ask(game, { suspect: 's1' })
      assert body['asked']
      entry = body['heard'].first
      assert_equal({ 'n' => 1, 'about' => 's1', 'topic' => 'interests', 'clue' => clue, 'how' => 'request', 'from' => 's1',
                     'channel' => 'person', 'place' => 'The lounge', 'item' => "the #{clue} relic", 'text' => "Clue #{clue}." }, entry)
      assert_equal clue, body.dig('globalVariables', 'pq_s1_wants') || game.reload.player_state.dig('globalVariables', 'pq_s1_wants')
      assert_equal ['s1'], game.reload.player_state.dig('deduction', 'requests')
      assert_empty Array(game.player_state.dig('deduction', 'earned')), 'a request is hearsay, never a held cell'

      again = ask(game, { suspect: 's1' })
      assert again['repeat']
      assert_equal 1, again['heard'].first['n']
      assert_equal ['s1'], game.reload.player_state.dig('deduction', 'requests')
      assert_equal 1, game.player_state.dig('deduction', 'heard').size
    end

    test 'malformed suspect is 422 and writes nothing; extra keys are ignored' do
      game = make_game
      [{ suspect: %w[s1] }, { suspect: { 'a' => 1 } }, { suspect: 's' * 65 }, { suspect: '__proto__' }, { suspect: 'nobody' },
       { suspect: '' }, {}].each do |b|
        assert_equal 'bad request', ask(game, b, status: :unprocessable_entity)['error'], b.inspect
      end
      assert_nil game.reload.player_state.dig('deduction', 'requests')
      assert_nil game.player_state.dig('globalVariables', 'pq_s1_wants')
      body = ask(game, { suspect: 's2', clue: 'int_a', topic: 'location', item: 'r_int_a_a' })
      assert_equal wanted(game, 's2'), body['heard'].first['clue']
    end

    test 'a suspect without a relic quest is 422' do
      data = scenario
      data['social']['deduction']['quests']['s3'].delete('relic')
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: { 'currentRoom' => 'lobby', 'encounteredNPCs' => SUSPECTS.dup })
      game.deal_topic_clues!(seed: 7)
      game.save!
      assert_equal 'bad request', ask(game, { suspect: 's3' }, status: :unprocessable_entity)['error']
    end

    test 'refusals in order: closed, out of reach (another room, not met, accused), nothing written' do
      game = make_game
      game.player_state['deduction']['closed'] = true
      game.save!
      assert_equal 'closed', ask(game, { suspect: 's1' })['reason']

      game = make_game(currentRoom: 'office')
      assert_equal({ 'asked' => false, 'reason' => 'out_of_reach' }, ask(game, { suspect: 's1' }).slice('asked', 'reason'))

      game = make_game(encounteredNPCs: [])
      assert_equal 'out_of_reach', ask(game, { suspect: 's1' })['reason']

      game = make_game
      game.player_state['deduction']['accusations'] = { 's1' => { 'n' => 1 } }
      game.save!
      assert_equal 'out_of_reach', ask(game, { suspect: 's1' })['reason']
      assert_nil game.reload.player_state.dig('deduction', 'requests')
      assert_nil game.player_state.dig('globalVariables', 'pq_s1_wants')
    end

    test 'hand-in without asking is refused as not asked, even holding the relic' do
      game = make_game
      clue = wanted(game, 's1')
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a")]
      game.save!
      assert_equal 'not asked', hand_in(game, { suspect: 's1' }, status: :unprocessable_entity)['error']
      assert_equal ["r_#{clue}_a"], inventory_ids(game)
      assert_empty Array(game.player_state.dig('deduction', 'quests'))
    end

    test 'a relic quest with no steps completes once asked; authored steps unticked still refuse steps' do
      game = make_game
      data = game.scenario_data
      data['social']['deduction']['quests']['s1'].delete('steps')
      game.scenario_data = data
      clue = wanted(game, 's1')
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a")]
      game.save!
      assert_equal 'not asked', hand_in(game, { suspect: 's1' }, status: :unprocessable_entity)['error']
      ask(game, { suspect: 's1' })
      body = hand_in(game, { suspect: 's1' })
      assert body['facts'].is_a?(Hash), body.inspect
      assert_equal ["r_#{clue}_a"], removed(body)
      assert_equal ['s1'], game.reload.player_state.dig('deduction', 'quests')

      clue2 = wanted(game, 's2')
      game.player_state['globalVariables'].delete('s2_met')
      game.player_state['inventory'] = [ITEM.call("r_#{clue2}_a")]
      game.save!
      ask(game, { suspect: 's2' })
      assert_equal 'steps', hand_in(game, { suspect: 's2' }, status: :unprocessable_entity)['error']
    end

    test 'show needs the request and the relic and earns nothing (LIVEFIX8 G); the hand-in earns the cell with the relic named' do
      game = make_game
      clue = wanted(game, 's1')
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a")]
      game.save!
      assert_equal 'not asked', hand_in(game, { suspect: 's1', show: true }, status: :unprocessable_entity)['error']
      assert_empty Array(game.reload.player_state.dig('deduction', 'earned')).grep(/\Atc_s1_/)

      ask(game, { suspect: 's1' })
      game.player_state['inventory'] = []
      game.save!
      assert_equal 'item not held', hand_in(game, { suspect: 's1', show: true }, status: :unprocessable_entity)['error']

      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a")]
      game.save!
      shown = hand_in(game, { suspect: 's1', show: true })
      assert shown['shown']
      assert_empty shown['facts'].to_h, 'the show pays nothing: keeping the relic must cost and give nothing'
      assert_empty Array(game.reload.player_state.dig('deduction', 'earned')).grep(/\Atc_s1_/)
      assert_equal ["r_#{clue}_a"], inventory_ids(game), 'show hands nothing over'
      assert_empty Array(game.player_state.dig('deduction', 'quests'))

      body = hand_in(game, { suspect: 's1' })
      assert_equal ["r_#{clue}_a"], removed(body)
      assert_equal ['s1'], game.reload.player_state.dig('deduction', 'quests')
      cell = body['facts'].keys.first
      assert cell, body.inspect
      assert_equal({ 'how' => 'errand', 'from' => 's1', 'item' => "the #{clue} relic" },
                   game.deduction_origin(cell)&.slice('how', 'from', 'item'))
    end

    test 'an item not held, someone else\'s relic, or a client-added copy: item not held' do
      game = make_game
      ask(game, { suspect: 's1' })
      assert_equal 'item not held', hand_in(game, { suspect: 's1' }, status: :unprocessable_entity)['error']

      other = wanted(game, 's2')
      game.player_state['inventory'] = [ITEM.call("r_#{other}_a")]
      game.save!
      assert_equal 'item not held', hand_in(game, { suspect: 's1' }, status: :unprocessable_entity)['error']

      clue = wanted(game, 's1')
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a").merge('clientAdded' => true)]
      game.save!
      assert_equal 'item not held', hand_in(game, { suspect: 's1', item: "r_#{clue}_a" }, status: :unprocessable_entity)['error']
    end

    test 'any id of the group is accepted, exactly one is removed, the origin carries the relic name' do
      game = make_game
      clue = wanted(game, 's1')
      ask(game, { suspect: 's1' })
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_b"), ITEM.call("r_#{clue}_a"), ITEM.call('other')]
      game.save!
      body = hand_in(game, { suspect: 's1', item: 'other' })
      assert body['facts'].is_a?(Hash), body.inspect
      assert_equal ["r_#{clue}_a"], removed(body), "the first held id in the group's order, whatever the client names"
      assert_equal ['s1'], game.player_state.dig('deduction', 'quests')
      cell = body['facts'].keys.first
      assert_equal({ 'how' => 'errand', 'from' => 's1', 'item' => "the #{clue} relic" },
                   game.deduction_origin(cell)&.slice('how', 'from', 'item'))

      again = hand_in(game, { suspect: 's1' })
      assert again['facts'].is_a?(Hash)
      assert_equal ['s1'], game.reload.player_state.dig('deduction', 'quests'), 'a repeat hands in nothing more'
    end

    test 'a cultist hand-in runs onReveal, an innocent reward; the answer keys are the same' do
      game = make_game
      guilty = Array(game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'guilty'))
      bad = guilty.first
      good = (SUSPECTS - guilty).first
      game.player_state['inventory'] = [bad, good].map { |x| ITEM.call("r_#{wanted(game, x)}_a") }
      game.save!
      replies = [bad, good].map do |x|
        a = ask(game, { suspect: x })
        [a, hand_in(game, { suspect: x })]
      end
      assert_equal replies[0][0].keys.sort, replies[1][0].keys.sort
      assert_equal replies[0][0]['heard'].first.keys.sort, replies[1][0]['heard'].first.keys.sort
      assert_equal replies[0][1].keys.sort, replies[1][1].keys.sort
      globals = game.reload.player_state['globalVariables']
      assert_equal true, globals["#{bad}_threat"]
      assert_equal true, globals["pq_#{bad}_revealed"]
      assert_equal true, globals["#{good}_rewarded"]
      assert_nil globals["#{good}_threat"]
    end

    # README "Relic quests": the reward tool sits in the giver's itemsHeld behind giveRequires pq_<s>_handed, and the
    # ink gives it after #quest. Both roles: an innocent's reward and a cultist's onReveal (who then walks out).
    test 'the giver gives a gated tool and key only after the hand-in, innocent or cultist; a cultist walking out keeps the gift' do
      data = scenario
      game = make_game
      guilty = Array(game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'guilty'))
      bad = guilty.first
      good = (SUSPECTS - guilty).first
      data = game.scenario_data
      gate = ->(x) { { 'serverGlobal' => "pq_#{x}_handed" } }
      data['rooms']['lobby']['npcs'].each do |n|
        x = n['id']
        n['itemsHeld'] = [{ 'id' => "#{x}_pick", 'type' => 'lockpick', 'name' => 'Lockpick', 'takeable' => true, 'giveRequires' => gate.call(x) },
                          { 'id' => "#{x}_key", 'type' => 'key', 'name' => 'Brass key', 'key_id' => "#{x}_door", 'takeable' => true,
                            'giveRequires' => gate.call(x) }]
      end
      data['social']['deduction']['quests'][bad]['onReveal'] << { 'type' => 'lose_ally', 'npc' => bad, 'leave' => true }
      game.scenario_data = data
      game.player_state['inventory'] = [bad, good].map { |x| ITEM.call("r_#{wanted(game, x)}_a") }
      game.save!
      give = lambda do |x, item|
        post inventory_game_url(game), params: { action_type: 'add', source_npc_id: x, item: item }, as: :json
        response.status
      end
      pick = ->(x) { { 'type' => 'lockpick', 'id' => "#{x}_pick", 'name' => 'Lockpick' } }
      key = ->(x) { { 'type' => 'key', 'id' => "#{x}_key", 'key_id' => "#{x}_door", 'name' => 'Brass key' } }
      [good, bad].each do |x|
        refute_equal 200, give.call(x, pick.call(x)), "#{x}: the tool before the hand-in"
        refute_equal 200, give.call(x, key.call(x)), "#{x}: the key before the hand-in"
        refute_includes inventory_ids(game), "#{x}_pick"
        ask(game, { suspect: x })
        hand_in(game, { suspect: x })
      end
      # The cultist's reveal chat ends (pq_<s>_seen) and the walk-out is on record before the give lands
      game.reload.player_state['globalVariables']["pq_#{bad}_seen"] = true
      game.save!
      assert_equal false, game.deduction_quest_departed_npcs[bad], 'the cultist has walked out'
      [good, bad].each do |x|
        assert_equal 200, give.call(x, pick.call(x)), "#{x}: the tool after the hand-in"
        assert_equal 200, give.call(x, key.call(x)), "#{x}: the key after the hand-in"
        assert_includes inventory_ids(game), "#{x}_pick"
        assert_includes inventory_ids(game), "#{x}_key"
      end

      # Start over (same case): the gate shuts again until the relic is handed in again
      post reset_game_url(game), as: :json
      assert_response :success
      game.reload
      assert_nil game.player_state.dig('globalVariables', "pq_#{good}_handed")
      game.player_state.merge!('currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'encounteredNPCs' => SUSPECTS.dup,
                               'inventory' => [ITEM.call("r_#{wanted(game, good)}_a")])
      game.player_state['globalVariables']["#{good}_met"] = true
      game.save!
      refute_equal 200, give.call(good, pick.call(good)), 'the tool after Start over, before the hand-in'
      refute_equal 200, give.call(good, key.call(good)), 'the key after Start over, before the hand-in'
      ask(game, { suspect: good })
      hand_in(game, { suspect: good })
      assert_equal 200, give.call(good, pick.call(good)), 'the tool after the second hand-in'
    end

    # Either role asks for a relic the same way, and the listing afterwards reads the same
    test 'a handed-in relic is not listed again and cannot be taken, whichever the role' do
      SUSPECTS.each do |x|
        game = make_game
        ids = ["r_#{wanted(game, x)}_a", "r_#{wanted(game, x)}_b"]
        data = game.scenario_data
        data['rooms']['lobby']['objects'] = [{ 'id' => 'case', 'type' => 'safe', 'name' => 'Case', 'locked' => false,
                                              'contents' => ids.map { |id| { 'id' => id, 'type' => 'relic', 'name' => id, 'takeable' => true } } }]
        game.scenario_data = data
        game.player_state['unlockedObjects'] = ['case']
        game.save!
        take = { action_type: 'add', item: { type: 'relic', id: ids.first, name: ids.first } }
        post inventory_game_url(game), params: take, as: :json
        assert_response :success, response.body
        ask(game, { suspect: x })
        hand_in(game, { suspect: x })
        post inventory_game_url(game), params: take.merge(action_type: 'remove'), as: :json

        get "#{game_url(game)}/container/case"
        assert_response :success, response.body
        assert_empty response.parsed_body['contents'], "#{x}: the errand's relic, both copies"
        post inventory_game_url(game), params: take, as: :json
        assert_response :unprocessable_entity
      end
    end

    test 'replay: a second ask stores no second request; a second hand-in removes no second relic' do
      game = make_game
      clue = wanted(game, 's1')
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a"), ITEM.call("r_#{clue}_b")]
      game.save!
      first = game.do_relic_quest_ask!('suspect' => 's1')
      second = Game.find(game.id).do_relic_quest_ask!('suspect' => 's1')
      assert first[:body][:asked]
      assert second[:body][:repeat]
      assert_equal ['s1'], game.reload.player_state.dig('deduction', 'requests')

      a = Game.find(game.id).do_deduction_quest!('suspect' => 's1')
      b = Game.find(game.id).do_deduction_quest!('suspect' => 's1')
      assert_equal :ok, a[:status]
      assert_equal :ok, b[:status]
      assert_equal ["r_#{clue}_a"], removed(a[:body])
      assert_equal ['s1'], game.reload.player_state.dig('deduction', 'quests'), 'one hand-in recorded'
      run = Array(game.player_state.dig('deduction', 'effects')).count { |e| e.is_a?(Hash) && e['token'] == 'q:s1' }
      assert_operator run, :<=, 1, 'one effect list for the hand-in'
    end

    test 'a suspect who has stopped talking refuses the ask with talk_closed, storing nothing' do
      game = make_game
      data = game.scenario_data
      (data['social']['deduction']['stakes'] ||= {})['wrongNameClosesTalk'] = true
      game.scenario_data = data
      game.player_state['deduction'].merge!('disclosed' => true, 'verdicts' => { 's1' => { 'outcome' => 'wrong_guilty' } })
      game.save!
      reply = ask(game, { suspect: 's1' })
      assert_equal false, reply['asked']
      assert_equal 'talk_closed', reply['reason']
      assert_empty game.reload.relic_requests
      assert_nil game.player_state.dig('globalVariables', 'pq_s1_wants')
    end

    test 'reload: the request, the global and the hand-in survive Game.find' do
      game = make_game
      clue = wanted(game, 's1')
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a")]
      game.save!
      ask(game, { suspect: 's1' })
      hand_in(game, { suspect: 's1' })
      fresh = Game.find(game.id)
      assert_equal ['s1'], fresh.relic_requests
      assert_equal clue, fresh.player_state.dig('globalVariables', 'pq_s1_wants')
      assert_equal ['s1'], fresh.player_state.dig('deduction', 'quests')
      assert(fresh.topic_heard.any? { |e| e['how'] == 'request' && e['from'] == 's1' })
    end

    test 'a synced pq_<s>_wants or requests changes nothing' do
      game = make_game
      assert_includes Game.deduction_global_names_in(game.scenario_data), 'pq_s1_wants'
      put sync_state_game_url(game), params: { globalVariables: { 'pq_s1_wants' => 'int_a' },
                                               deduction: { 'requests' => ['s1'] } }, as: :json
      game.reload
      assert_nil game.player_state.dig('globalVariables', 'pq_s1_wants')
      assert_empty game.relic_requests
      clue = wanted(game, 's1')
      game.player_state['inventory'] = [ITEM.call("r_#{clue}_a")]
      game.save!
      assert_equal 'not asked', hand_in(game, { suspect: 's1' }, status: :unprocessable_entity)['error']
    end

    test 'the bootstrap and the client case never carry relics, relicIndex or pq_<s>_wants before asking' do
      game = make_game
      data = game.scenario_data
      data['rooms']['office']['objects'] = [{ 'id' => 'crate', 'type' => 'safe', 'name' => 'Diver crate', 'locked' => true,
                                              'lockType' => 'pin', 'requires' => '4921',
                                              'contents' => [{ 'id' => "r_#{wanted(game, 's1')}_a", 'type' => 'relic' }] }]
      game.scenario_data = data
      game.save!
      get scenario_game_url(game), as: :json
      assert_response :success
      text = response.body
      %w[relics relicIndex pq_s1_wants r_int_ r_key_].each { |w| refute_includes text, w }
      refute_includes JSON.generate(game.deduction_client_case), 'relic'
    end

    test 'the page knows a quest is a relic quest (relic: true), so the hand-over popup can name the requested relic' do
      game = make_game
      assert_equal true, game.deduction_public_view(game.scenario_data['social']['deduction']).dig('quests', 's1', 'relic')
    end

    test 'a relic quest with no steps reads as no open steps' do
      game = make_game
      data = game.scenario_data
      data['social']['deduction']['quests']['s1'].delete('steps')
      game.scenario_data = data
      game.save!
      post deduction_quest_steps_game_url(game), as: :json
      assert_equal [], response.parsed_body.dig('steps', 's1')
      assert_equal [true, true], response.parsed_body.dig('steps', 's2')
    end

    test 'the Quests page names where the wanted relic sits only after the request' do
      data = scenario
      game = make_game
      clue = wanted(game, 's1')
      data = game.scenario_data
      data['rooms']['office']['objects'] = [{ 'id' => 'crate', 'type' => 'safe', 'name' => 'Diver crate', 'locked' => true,
                                              'lockType' => 'pin', 'contents' => [{ 'id' => "r_#{clue}_a", 'type' => 'relic' }] }]
      game.scenario_data = data
      game.player_state['unlockedObjects'] = ['crate']
      game.save!
      post deduction_quest_steps_game_url(game), as: :json
      assert_nil response.parsed_body.dig('itemIn', 's1')
      ask(game, { suspect: 's1' })
      post deduction_quest_steps_game_url(game), as: :json
      assert_equal 'Diver crate', response.parsed_body.dig('itemIn', 's1')
    end

    # pq_<s>_ready: set by the server from its own inventory, so the ink can hide the hand-in choice until the relic
    # asked for is in the bag. Never written before the request; a client sync cannot set it.
    test 'pq_<s>_ready: nothing before the request, true while the asked-for relic is held, false when dropped or handed in' do
      game = make_game
      data = game.scenario_data
      clue = wanted(game, 's1')
      relic = "r_#{clue}_a"
      other = "r_#{wanted(game, 's2')}_a"
      data['rooms']['lobby']['objects'] = [relic, other].map { |id| { 'id' => id, 'type' => id, 'name' => id, 'takeable' => true } }
      game.scenario_data = data
      game.save!
      ready = ->(x) { game.reload.player_state.dig('globalVariables', "pq_#{x}_ready") }
      assert_includes Game.deduction_global_names_in(game.scenario_data), 'pq_s1_ready'

      post inventory_game_url(game), params: { action_type: 'add', item: { 'id' => relic, 'type' => relic, 'name' => relic } }, as: :json
      assert_response :success, response.body
      assert_includes inventory_ids(game), relic
      assert_nil ready.call('s1'), 'holding it before the request says nothing'
      refute_includes response.body, 'pq_s1_ready'

      reply = ask(game, { suspect: 's1' })
      assert_equal true, reply.dig('serverGlobals', 'pq_s1_ready'), reply.inspect
      assert_equal true, ready.call('s1')

      # another suspect's relic, not asked for: nothing
      post inventory_game_url(game), params: { action_type: 'add', item: { 'id' => other, 'type' => other, 'name' => other } }, as: :json
      assert_response :success, response.body
      assert_nil ready.call('s2')

      post inventory_game_url(game), params: { action_type: 'remove', item: { id: relic } }, as: :json
      assert_response :success, response.body
      assert_equal false, response.parsed_body.dig('serverGlobals', 'pq_s1_ready'), response.body
      assert_equal false, ready.call('s1')

      put sync_state_game_url(game), params: { globalVariables: { 'pq_s1_ready' => true } }, as: :json
      assert_equal false, ready.call('s1'), 'a client sync never writes it'

      game.player_state['inventory'] << ITEM.call(relic)
      game.sync_held_item_globals!
      game.save!
      assert_equal true, ready.call('s1')
      hand_in(game, { suspect: 's1' })
      assert_equal false, ready.call('s1'), 'handed in: the choice goes'
    end

    # Live play B (F6): the player held the wanted bell and a decoy relic (the diving mask). The server must answer
    # true with the right relic alone or beside a decoy, and not true for a decoy alone. (The page then keeps this
    # value when the chat opens: relic-quest-ready-server-owned.test.mjs.)
    test 'pq_<s>_ready: a decoy alone is not ready; the right relic alone or beside a decoy is' do
      game = make_game
      data = game.scenario_data
      relic = "r_#{wanted(game, 's1')}_a"
      decoy = "r_#{wanted(game, 's2')}_a"
      data['rooms']['lobby']['objects'] = [relic, decoy].map { |id| { 'id' => id, 'type' => id, 'name' => id, 'takeable' => true } }
      game.scenario_data = data
      game.save!
      ready = -> { game.reload.player_state.dig('globalVariables', 'pq_s1_ready') }
      add = lambda do |id|
        post inventory_game_url(game), params: { action_type: 'add', item: { 'id' => id, 'type' => id, 'name' => id } }, as: :json
        assert_response :success, response.body
      end

      add.call(decoy)
      ask(game, { suspect: 's1' })
      refute_equal true, ready.call, 'a decoy alone'
      add.call(relic)
      assert_equal true, response.parsed_body.dig('serverGlobals', 'pq_s1_ready'), response.body
      assert_equal true, ready.call, 'the right relic beside a decoy'
      post inventory_game_url(game), params: { action_type: 'remove', item: { id: decoy } }, as: :json
      assert_response :success, response.body
      assert_equal true, ready.call, 'the right relic alone'
    end
  end
end
