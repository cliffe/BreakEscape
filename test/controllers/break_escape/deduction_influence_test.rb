require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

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

    test 'an innocent accusation lowers everybody else once; people settled automatically change nothing' do
      game = make_game
      game.note_influence_wronged!('s3')
      game.note_influence_wronged!('s3')
      game.save!
      assert_equal 0, have(game, 's1')
      assert_equal 1, have(game, 's3')

      quiet = make_game
      quiet.without_influence { quiet.note_influence_wronged!('s3') }
      quiet.save!
      assert_equal 1, have(quiet, 's1')
      assert_empty quiet.influence_rows
    end
  end
end
