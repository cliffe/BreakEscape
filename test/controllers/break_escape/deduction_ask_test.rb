require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# POST deduction/ask (ENGINE_PLAN_B.md 3.2, BE0's rulings of 27 Dec): one answer per speaker/about/topic, stored in
# `heard` and replayed for ever at no cost; refusals are 200 with a reason and write nothing; 422 is malformed input.
# Truth and lie answers carry the same keys, and every reply is checked for leaks.
module BreakEscape
  class DeductionAskTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SECRET_KEYS = %w[dealt guilty undealt seed lie lies solution readers frames].freeze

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
      tc['contacts'] = { 's4' => { 'phone' => 'phone_s4' }, 's5' => { 'phone' => 'phone_s5' } }
      tc['askCost'] = { 'doomSource' => 'ask' }
      tc['askCap'] = { 'perSpeaker' => 3 }
      s['startRoom'] = 'lobby'
      npc = ->(id, gender) { { 'id' => id, 'displayName' => id.upcase, 'npcType' => 'person', 'gender' => gender } }
      s['rooms'] = {
        'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'office' }, 'objects' => [],
                     'npcs' => [npc.call('s1', 'female'), npc.call('s2', 'male'), npc.call('s4', 'female'), npc.call('s5', 'male')] },
        'office' => { 'type' => 'room_office', 'connections' => { 'south' => 'lobby' }, 'objects' => [],
                      'npcs' => [npc.call('s3', 'female')] }
      }
      s['doom'] = { 'label' => 'Tide', 'max' => 100, 'start' => 0, 'style' => 'tide',
                    'sources' => { 'ask' => { 'amount' => 5, 'reason' => 'You asked around', 'repeat' => 20 } }, 'thresholds' => [] }
      s['globalVariables'] = { 'doom_level' => 0 }
      s
    end

    OPENERS = %w[tc_s1_interests_0 tc_s2_interests_0 tc_s3_interests_0 tc_s4_interests_0 tc_s5_interests_0].freeze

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

    def keys_in(obj, out = [])
      case obj
      when Hash then obj.each { |k, v| out << k.to_s; keys_in(v, out) }
      when Array then obj.each { |v| keys_in(v, out) }
      end
      out
    end

    def ask(game, body = nil, status: :success, **fields)
      body ||= fields
      post deduction_ask_game_url(game), params: body, as: :json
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

    def rec(game)
      game.reload.player_state['deduction']
    end

    def doom_added(game)
      game.reload.player_state.dig('doom', 'added').to_i
    end

    def deal(game)
      game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt')
    end

    test 'every answer: same keys for truth and lie; a lie is a clue nobody holds; stored and charged once' do
      game = make_game
      shapes = []
      %w[s1 s2 s4 s5].each do |speaker|
        %w[s1 s2 s3].each do |about|
          body = ask(game, speaker: speaker, about: about, topic: 'location', channel: speaker == 's4' ? 'phone' : 'person')
          assert body['asked'], body.inspect
          entry = body['heard'].first
          shapes << [body.keys.sort, entry.keys.sort]
          clue = entry['clue']
          dealt_tiles = deal(game)['tiles']
          truthful = Array(dealt_tiles.dig(about, 'location')).include?(clue)
          anywhere = dealt_tiles.values.any? { |t| Array(t['location']).include?(clue) }
          assert truthful || !anywhere, "#{speaker} on #{about}: a lie named a dealt clue"
          assert_equal body['line'], entry['line']
          assert_equal 'heard', entry['how']
          assert_equal speaker, entry['from']
        end
      end
      assert_equal 1, shapes.uniq.size, 'truth and lie answers carry the same keys'
      assert_equal 12, rec(game)['heard'].size
      assert_equal (1..12).to_a, rec(game)['heard'].map { |e| e['n'] }
      assert_equal 12, rec(game)['asked'].size
      assert_equal 60, doom_added(game), 'askCost once per new answer'
    end

    test 'a replay: same n and line, nothing spent, also after Game.find and after the speaker is gone' do
      game = make_game
      first = ask(game, speaker: 's1', about: 's2', topic: 'interests', channel: 'person')
      assert_equal 5, doom_added(game)
      again = ask(game, speaker: 's1', about: 's2', topic: 'interests', channel: 'person')
      assert again['repeat']
      assert_equal first['heard'], again['heard']
      assert_equal first['line'], again['line']
      g = Game.find(game.id)
      g.player_state['npcHostility'] = { 's1' => { 'ko' => true } }
      g.save!
      third = Game.find(game.id).do_topic_ask!('speaker' => 's1', 'about' => 's2', 'topic' => 'interests', 'channel' => 'person')
      assert third[:body][:repeat]
      assert_equal first['line'], third[:body][:line]
      assert_equal 5, doom_added(game), 'a replay costs nothing'
      assert_equal 1, rec(game)['heard'].size
    end

    test 'order: no opener before out of reach; a repeat replays past a spent cap' do
      game = make_game(earned: [], currentRoom: 'office')
      assert_equal 'no_opener', ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')['reason']
      game = make_game
      ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')
      ask(game, speaker: 's1', about: 's3', topic: 'location', channel: 'person')
      ask(game, speaker: 's1', about: 's1', topic: 'location', channel: 'person')
      body = ask(game, speaker: 's1', about: 's4', topic: 'location', channel: 'person')
      assert_equal({ 'asked' => false, 'reason' => 'cap_reached' }, body.slice('asked', 'reason'))
      assert ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')['repeat']
      assert_equal 15, doom_added(game)
    end

    test 'refusals write nothing: closed case, not in the room, unmet, no phone contact' do
      game = make_game
      game.player_state['deduction']['closed'] = true
      game.save!
      assert_equal 'closed', ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')['reason']
      game = make_game
      assert_equal 'out_of_reach', ask(game, speaker: 's3', about: 's2', topic: 'location', channel: 'person')['reason']
      assert_equal 'out_of_reach', ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'phone')['reason']
      game = make_game(encounteredNPCs: [])
      assert_equal 'out_of_reach', ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')['reason']
      assert_equal 'out_of_reach', ask(game, speaker: 's4', about: 's2', topic: 'location', channel: 'phone')['reason']
      assert_nil rec(game)['heard']
      assert_equal 0, doom_added(game)
    end

    test 'knocked out, departed or accused: out_of_reach on every channel' do
      game = make_game(npcHostility: { 's1' => { 'ko' => true } })
      assert_equal 'out_of_reach', ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')['reason']
      game = make_game(npcHostility: { 's4' => { 'ko' => true } })
      assert_equal 'out_of_reach', ask(game, speaker: 's4', about: 's2', topic: 'location', channel: 'phone')['reason']
      game = make_game
      game.player_state['deduction']['accusations'] = { 's2' => { 'at' => 1 } }
      game.save!
      assert_equal 'out_of_reach', ask(game, speaker: 's2', about: 's1', topic: 'location', channel: 'person')['reason']
      assert_nil rec(game)['heard']
    end

    test "the scenario's talkClosed scene: talk_closed in person; by phone only its phoneMembers" do
      data = scenario
      data['talkClosed'] = { 'whenGlobal' => 'tide_in', 'untilGlobal' => 'tide_clear', 'phoneMembers' => ['phone_s4'],
                             'line' => 'Not now.' }
      game = make_game(data: data, globalVariables: { 'tide_in' => true })
      assert_equal 'talk_closed', ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')['reason']
      assert_equal 'talk_closed', ask(game, speaker: 's4', about: 's2', topic: 'location', channel: 'phone')['reason']
      assert ask(game, speaker: 's5', about: 's2', topic: 'location', channel: 'phone')['asked'], 'a contact not listed answers'
      game.player_state['globalVariables']['tide_clear'] = true
      game.save!
      assert ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')['asked'], 'open again once cleared'
    end

    test 'malformed input is 422 and writes nothing; extra keys are ignored' do
      game = make_game
      base = { speaker: 's1', about: 's2', topic: 'location', channel: 'person' }
      [base.merge(speaker: ['s1']), base.merge(about: { 'x' => 's2' }), base.merge(speaker: 's' * 65),
       base.merge(about: '__proto__'), base.merge(about: 'nobody'), base.merge(topic: 'dealt'), base.merge(channel: 'admin'),
       base.except(:channel), base.merge(topic: '')].each do |bad|
        assert_equal 'bad request', ask(game, bad, status: :unprocessable_entity)['error'], bad.inspect
      end
      assert_nil rec(game)['heard']
      body = ask(game, **base, lie: true, n: 99, clue: 'key_ring')
      assert body['asked']
      assert_equal 1, body['heard'].first['n']
      assert_equal 5, doom_added(game)
    end

    test 'a race of two asks: n 1 and 2, one charge each; the same key twice is one answer' do
      game = make_game
      a = game.do_topic_ask!('speaker' => 's1', 'about' => 's2', 'topic' => 'location', 'channel' => 'person')
      # with_game_lock serialises two requests, so the second reads the row the first saved
      b = Game.find(game.id).do_topic_ask!('speaker' => 's2', 'about' => 's1', 'topic' => 'location', 'channel' => 'person')
      c = Game.find(game.id).do_topic_ask!('speaker' => 's2', 'about' => 's1', 'topic' => 'location', 'channel' => 'person')
      assert_equal [1, 2], [a, b].map { |r| r[:body][:heard].first['n'] }
      assert c[:body][:repeat]
      assert_equal 10, doom_added(game)
    end

    test 'not dealt is 409; without topicClues 404' do
      data = scenario
      game = make_game(data: data)
      game.scenario_data['social']['deduction']['topicClues'].delete('dealt')
      game.save!
      ask(game, { speaker: 's1', about: 's2', topic: 'location', channel: 'person' }, status: :conflict)
      data = scenario
      data['social']['deduction'].delete('topicClues')
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data,
                          player_state: { 'currentRoom' => 'lobby' })
      post deduction_ask_game_url(game), params: { speaker: 's1', about: 's2', topic: 'location', channel: 'person' }, as: :json
      assert_response :not_found
    end

    test 'a hand-made request for a topic that is all certain is refused, costs nothing and says nothing more' do
      # s2's two interests cells are certain (no origin record: found)
      game = make_game(earned: OPENERS + %w[tc_s2_interests_1])
      %w[s1 s2 s4].each do |speaker|
        body = ask(game, speaker: speaker, about: 's2', topic: 'interests', channel: speaker == 's4' ? 'phone' : 'person')
        assert_equal({ 'asked' => false, 'reason' => 'known' }, body.except('case'), speaker)
      end
      assert_nil rec(game)['heard']
      assert_nil rec(game)['asked']
      assert_equal 0, doom_added(game)
      assert_equal ['s2/interests'], game.deduction_client_case['known']
    end

    test 'a cell held only on word of mouth is not certain: the topic is still asked' do
      game = make_game(earned: OPENERS + %w[tc_s2_interests_1])
      game.player_state['deduction']['origins'] = { 'tc_s2_interests_1' => { 'how' => 'talk' } }
      game.save!
      assert_nil game.deduction_client_case['known']
      body = ask(game, speaker: 's1', about: 's2', topic: 'interests', channel: 'person')
      assert body['asked'], body.inspect
    end

    test 'a sync cannot write a tc_ ink value; the client case carries heard and no secret' do
      game = make_game
      ask(game, speaker: 's1', about: 's2', topic: 'location', channel: 'person')
      name = TopicClues.ink_var_names(game.scenario_data).first
      before = game.reload.player_state.dig('globalVariables', name)
      put sync_state_game_url(game), params: { globalVariables: { name => 'forged' }, notes: [] }, as: :json
      assert_response :success
      assert_equal before, game.reload.player_state.dig('globalVariables', name)
      payload = { 'case' => game.deduction_client_case, 'view' => game.deduction_public_view(game.deduction_config) }
      assert_equal 1, payload['case']['heard'].size
      assert_empty keys_in(payload) & SECRET_KEYS
    end
  end
end
