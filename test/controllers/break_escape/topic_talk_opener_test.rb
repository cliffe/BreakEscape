require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# Clues by topic: a plain fact the case lists as an opener ("she trusts you"), granted by an NPC's own ink or by a
# server-run grant_fact/grant_facts. Real requests, nothing stubbed about openers or reach. The story that grants it is
# the test scenario's own compiled tc_dara.json.
#
# Rule for this file: no dealt value or guilty name in any failure message, so no reply body is ever printed.
module BreakEscape
  class TopicTalkOpenerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FACT = 'dara_trusts_you'.freeze
    OTHER = 'unlisted_note'.freeze
    INK = 'scenarios/test_topic_clues/ink'.freeze
    REFUSED = { 'granted' => false, 'facts' => {} }.freeze
    OPENERS = %w[tc_s1_interests_0 tc_s3_interests_0 tc_s4_interests_0 tc_s5_interests_0].freeze # none of s2's

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario
      s = TopicCluesTest.config.deep_dup
      s['social']['intelFacts'][FACT] = { 'subject' => 's2', 'label' => 'They trust you', 'text' => 'Trusted.' }
      s['social']['intelFacts'][OTHER] = { 'subject' => 's2', 'label' => 'A note', 'text' => 'A note.' }
      s['social']['deduction']['topicClues']['openers']['s2'] += [FACT]
      s['startRoom'] = 'lobby'
      npc = lambda do |id, story|
        { 'id' => id, 'displayName' => id.upcase, 'npcType' => 'person', 'gender' => 'female',
          'storyPath' => "#{INK}/#{story}.json" }
      end
      s['rooms'] = { 'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [],
                                  'npcs' => [npc.call('s1', 'tc_eve'), npc.call('s2', 'tc_dara'), npc.call('s3', 'tc_eve')] } }
      s['globalVariables'] = {}
      s
    end

    def make_game(data: scenario, encountered: %w[s1 s2 s3], deduction: {})
      ps = { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [], 'inventory' => [],
             'encounteredNPCs' => encountered, 'globalVariables' => {}, 'notes' => [], 'health' => 100,
             'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player, scenario_data: data, player_state: ps)
      if TopicClues.on?(data)
        game.deal_topic_clues!(seed: 7)
      end
      game.player_state['deduction'] = { 'v' => 1, 'earned' => OPENERS.dup }.merge(deduction)
      game.save!
      game
    end

    def claim(game, fact: FACT, via: 'npc', id: 's2')
      post deduction_fact_game_url(game), params: { fact: fact, via: via, id: id }, as: :json
      assert_equal 200, response.status
      response.parsed_body
    end

    def ask(game)
      post deduction_ask_game_url(game), params: { speaker: 's2', about: 's1', topic: 'location', channel: 'person' },
                                         as: :json
      assert_equal 200, response.status
      response.parsed_body
    end

    def bootstrap(game)
      get scenario_game_url(game), as: :json
      assert_equal 200, response.status
      response.parsed_body
    end

    def held?(game, fact = FACT)
      Array(Game.find(game.id).player_state['earnedFacts']).include?(fact)
    end

    def assert_refused(game, **claim_args)
      body = claim(game, **claim_args)
      assert body == REFUSED, 'expected the plain refusal'
      refute held?(game), 'a refused claim stores nothing'
    end

    def assert_granted(game, **claim_args)
      body = claim(game, **claim_args)
      assert body['granted'] == true, 'expected the fact to be granted'
      assert body['facts'].keys == [FACT], 'the answer names only the claimed fact'
      assert held?(game), 'stored'
      body
    end

    test 'refused before; the claim opens the ask, and the answer carries the entry and tc_open_s2' do
      game = make_game
      assert_equal 'no_opener', ask(game)['reason']
      body = assert_granted(game)
      assert_equal 'Trusted.', body['facts'][FACT]['text']
      assert_equal true, body.dig('serverGlobals', 'tc_open_s2')
      assert_equal 'talk', Game.find(game.id).player_state.dig('deduction', 'origins', FACT, 'how')
      assert ask(game)['asked'], 'the ask is accepted'
      again = claim(game)
      assert again['granted'] && again['facts'].keys == [FACT], 'a repeat replays'
      assert_equal 1, Game.find(game.id).player_state['earnedFacts'].count(FACT)
    end

    test 'still held after a reload: the bootstrap withholds it before, ships it after, and the ask still opens' do
      game = make_game
      before = bootstrap(game)
      refute before.dig('social', 'intelFacts').key?(FACT), 'withheld until earned'
      assert before.dig('social', 'intelFacts').key?(OTHER), 'an unlisted plain fact ships as before'
      assert_equal true, game.deduction_public_view(game.deduction_config)['hearsayClaims']
      assert_granted(game)
      assert bootstrap(Game.find(game.id)).dig('social', 'intelFacts').key?(FACT), 'the entry survives a reload'
      assert ask(Game.find(game.id))['asked']
    end

    test 'an unlisted plain fact is refused even from an NPC whose story grants it' do
      data = scenario
      data['social']['deduction']['topicClues']['openers']['s2'] -= [FACT]
      game = make_game(data: data)
      assert_refused(game)
      assert_refused(game, fact: OTHER)
      game.scenario_data['social']['deduction']['topicClues']['openers']['s2'] += [FACT]
      game.save!
      assert_granted(game)
      assert claim(game, fact: OTHER) == REFUSED, 'listing one fact opens no other'
    end

    test 'an unmet NPC is refused until met' do
      game = make_game(encountered: %w[s1 s3])
      assert_refused(game)
      game.player_state['encounteredNPCs'] += ['s2']
      game.save!
      assert_granted(game)
    end

    test 'an NPC whose story does not grant it, an unknown NPC, and another via are refused' do
      game = make_game
      assert_refused(game, id: 's3')
      assert_refused(game, id: 'nobody')
      assert_refused(game, via: 'object')
      assert_refused(game, via: 'trigger')
      assert_granted(game)
    end

    test 'a closed NPC is refused' do
      data = scenario
      data['social']['deduction']['stakes'] = { 'wrongNameClosesTalk' => true }
      data['social']['deduction']['verdicts'] = { 'reveal' => 'now' }
      wrong = { 'verdicts' => { 's2' => { 'value' => 'guilty', 'outcome' => 'wrong_guilty' } } }
      game = make_game(data: data, deduction: wrong)
      assert_refused(game)
      game.player_state['deduction'].delete('verdicts')
      game.save!
      assert_granted(game)
    end

    test 'hostile input and a smuggled cell id are refused and leave the real claim working' do
      game = make_game
      assert_refused(game, fact: 'tc_s2_interests_0')
      assert_refused(game, fact: { 'id' => FACT })
      assert_refused(game, fact: [FACT])
      assert_refused(game, fact: FACT + ('x' * 20_000))
      assert_refused(game, id: { 'x' => 's2' })
      assert_refused(game, id: ['s2'])
      assert_refused(game, id: 's2' * 10_000)
      refute Array(Game.find(game.id).player_state.dig('deduction', 'earned')).include?('tc_s2_interests_0'), 'no cell earned'
      assert_granted(game)
    end

    test 'a server-run grant_fact stamps a listed fact, with its entry, and nothing for an unlisted one' do
      game = make_game
      issued = game.run_deduction_actions!([{ 'type' => 'grant_fact', 'fact' => OTHER },
                                            { 'type' => 'grant_fact', 'fact' => FACT }], 'tok')
      game.save!
      entries = issued.first['actions'].map { |a| a['entry'] }
      assert entries[0].nil?, 'no entry for an unlisted fact'
      assert_equal 'Trusted.', entries[1]['text']
      assert held?(game)
      refute held?(game, OTHER)
      assert_equal 'story', Game.find(game.id).player_state.dig('deduction', 'origins', FACT, 'how')
      assert ask(Game.find(game.id))['asked']
    end

    test 'a server-run grant_facts stamps the listed facts only' do
      game = make_game
      issued = game.run_deduction_actions!([{ 'type' => 'grant_facts', 'facts' => [OTHER, FACT] }], 'tok')
      game.save!
      assert_equal [FACT], issued.first['actions'].first['entries'].keys
      assert held?(game)
      refute held?(game, OTHER)
      assert ask(Game.find(game.id))['asked']
    end

    test 'only a case with topicClues changes: without it the claim is refused and the entry ships' do
      with = make_game
      refute bootstrap(with).dig('social', 'intelFacts').key?(FACT), 'withheld with topicClues'

      data = scenario
      data['social']['deduction'].delete('topicClues')
      game = make_game(data: data)
      assert_refused(game)
      assert bootstrap(game).dig('social', 'intelFacts').key?(FACT), 'ships as before'
      refute game.deduction_public_view(game.deduction_config).key?('hearsayClaims')
      issued = game.run_deduction_actions!([{ 'type' => 'grant_fact', 'fact' => FACT }], 'tok')
      assert issued.first['actions'].first['entry'].nil?, 'no entry added to the effect'
      refute held?(game)
    end
  end
end
