require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Personal quests slice 6c: POST deduction/rite on test_pq_quests. Read-only; lists the tide, the drift and the causes
# of what the player has already done. It never names a role and never counts what is unrevealed.
module BreakEscape
  class DeductionRiteTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_pq_quests/scenario.json.erb')
    HANDLER = 'ded_pq_handler'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def game_for(fixture: 'A', mutate: nil)
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
      game = Game.new(scenario_data: data)
      game.deal_deduction_case!(seed: nil, fixture: fixture)
      s = game.scenario_data
      mutate&.call(s['social']['deduction'], s)
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player,
                                   state: { 'encounteredNPCs' => [HANDLER], 'inventory' => [] }, scenario: s)
    end

    def rite(game)
      post deduction_rite_game_url(game), params: {}, as: :json
      response
    end

    test 'a fresh game answers the start level and no causes' do
      game = game_for
      rite(game)
      assert_response :ok
      body = response.parsed_body
      assert_equal true, body['ok']
      assert_equal [], body['causes']
      assert_equal 0, body['drift']
      assert_equal game.reload.doom_level, body['level']
    end

    test 'the answer carries the starting amount only when it is above 0' do
      [12, 0].each do |start|
        game = game_for(mutate: ->(_d, s) { s['doom']['start'] = start })
        rite(game)
        assert_response :ok
        if start.positive?
          assert_equal start, response.parsed_body['start']
        else
          assert_nil response.parsed_body['start']
        end
      end
    end

    test 'it lists only the sources the player has applied, with amount, reason and count' do
      game = game_for
      game.apply_doom_source!('wronged_ded_pq_ross', server: true)
      game.apply_doom_source!('revealed_ded_pq_vale', server: true)
      game.save!
      rite(game)
      assert_response :ok
      body = response.parsed_body
      assert_equal 2, body['causes'].size
      assert_equal %w[amount reason count], body['causes'].first.keys
      assert_equal game.reload.doom_level, body['level']
      reasons = body['causes'].map { |c| c['reason'] }
      assert_not_includes reasons.join(' '), 'Nkem'
    end

    test 'the case counts the lost fights that raised the tide, and only those' do
      game = game_for
      assert_not game.deduction_client_case.key?('lostFights')
      repeat = game.doom_model_config.dig('sources', 'lost_fight', 'repeat')
      game.apply_doom_source!('lost_fight', server: true)
      assert_equal 1, game.deduction_client_case['lostFights']
      (repeat + 2).times { game.apply_doom_source!('lost_fight', server: true) }
      assert_equal repeat, game.deduction_client_case['lostFights']
    end

    # Suspects by role, with `fedAt` set, and the given accusation results stored
    def fed_game(fed_at:, results:, helped: ->(_guilty, _innocent) { [] }, meter: true)
      game = game_for(mutate: lambda do |d, s|
        (d['accusation'] ||= {})['fedAt'] = fed_at if fed_at
        s.delete('doom') unless meter
      end)
      guilty, innocent = game.send(:deduction_suspects).partition { |s| game.send(:deduction_guilty?, s) }
      record = game.send(:deduction_record!)
      record['accusations'] = results.call(guilty, innocent)
      record['quests'] = helped.call(guilty, innocent)
      # As a hand-in leaves them: every quest handed is marked, and only a cultist is revealed
      record['quests'].each { |s| game.player_state['globalVariables']["pq_#{s}_handed"] = true }
      (record['quests'] & guilty).each { |s| game.player_state['globalVariables']["pq_#{s}_revealed"] = true }
      game.save!
      game
    end

    test 'it says the night is lost once the wrongs the player knows of reach fedAt, and not before' do
      wrongs = ->(n) { ->(_guilty, innocent) { innocent.first(n).index_with { { 'result' => 'wronged' } } } }
      rite(fed_game(fed_at: 2, results: wrongs.call(1)))
      assert_not response.parsed_body.key?('fed')
      rite(fed_game(fed_at: 2, results: wrongs.call(2)))
      assert_equal true, response.parsed_body['fed']
      rite(fed_game(fed_at: nil, results: wrongs.call(2)))
      assert_not response.parsed_body.key?('fed'), 'no fedAt, no line'
    end

    test 'a cultist helped counts towards the lost night, an innocent helped does not, and go below agrees' do
      one_wrong = ->(_guilty, innocent) { { innocent.first => { 'result' => 'wronged' } } }
      game = fed_game(fed_at: 2, results: one_wrong, helped: ->(guilty, _innocent) { [guilty.first] })
      rite(game)
      assert_equal true, response.parsed_body['fed']
      assert_equal true, game.reload.send(:deduction_finale_record, 'tide')['fed']

      rite(fed_game(fed_at: 2, results: one_wrong, helped: ->(_guilty, innocent) { [innocent.last] }))
      assert_not response.parsed_body.key?('fed')
    end

    test 'a lost night carries the counts that lost it, and no id or name' do
      game = fed_game(fed_at: 2, results: wrong_results(2), helped: ->(guilty, _innocent) { [guilty.first] })
      rite(game)
      body = response.parsed_body
      assert_equal true, body['fed']
      assert_equal({ 'wrong' => 2, 'helped' => 1 }, body['lostBy'])
      names = game.scenario_data['rooms'].values.flat_map { |r| Array(r['npcs']) }.filter_map { |n| n['displayName'] }
      assert_not_empty names
      (game.send(:deduction_suspects) + names).each { |x| assert_not_includes response.body, x }

      rite(fed_game(fed_at: 2, results: wrong_results(1)))
      assert_not response.parsed_body.key?('lostBy')
      rite(fed_game(fed_at: nil, results: wrong_results(2)))
      assert_not response.parsed_body.key?('lostBy')
    end

    test 'cultists still standing would lose the night, but the screen does not say so' do
      game = fed_game(fed_at: 1, results: ->(_guilty, _innocent) { {} })
      assert_operator game.send(:deduction_finale_record, 'tide')['mistakes'], :>=, 1
      rite(game)
      assert_not response.parsed_body.key?('fed')
    end

    # --- the last mistake: the count the player knows of stands one below fedAt ---

    def wrong_results(wrongs, beat: false)
      lambda do |guilty, innocent|
        out = innocent.first(wrongs).index_with { { 'result' => 'wronged' } }
        out.merge!(guilty.index_with { { 'result' => 'beaten' } }) if beat
        out
      end
    end

    test 'one below fedAt it sends the count, the same bytes with a cultist uncaught or none' do
      uncaught = fed_game(fed_at: 3, results: wrong_results(2))
      none = fed_game(fed_at: 3, results: wrong_results(2, beat: true))
      # Only going below tells them apart
      assert_equal true, uncaught.send(:deduction_finale_record, 'tide')['fed']
      assert_equal false, none.send(:deduction_finale_record, 'tide')['fed']
      bodies = [uncaught, none].map do |game|
        rite(game)
        assert_response :ok
        response.body
      end
      assert_equal bodies.first, bodies.last
      assert_equal({ 'wrong' => 2, 'helped' => 0 }, JSON.parse(bodies.first)['lastMistake'])
    end

    test 'a cultist helped is counted apart from the wrong accusations' do
      game = fed_game(fed_at: 3, results: wrong_results(1), helped: ->(guilty, _innocent) { [guilty.first] })
      rite(game)
      assert_equal({ 'wrong' => 1, 'helped' => 1 }, response.parsed_body['lastMistake'])
    end

    test 'nothing is sent earlier, once the night is lost, or without a limit' do
      [[3, 1], [2, 2], [nil, 1]].each do |fed_at, wrongs|
        rite(fed_game(fed_at: fed_at, results: wrong_results(wrongs)))
        assert_response :ok
        assert_not response.parsed_body.key?('lastMistake'), "fedAt #{fed_at.inspect}, #{wrongs} wrong"
      end
    end

    test 'a case without a tide meter is warned too' do
      game = fed_game(fed_at: 2, results: wrong_results(1), meter: false)
      rite(game)
      assert_nil response.parsed_body['level']
      assert_equal({ 'wrong' => 1, 'helped' => 0 }, response.parsed_body['lastMistake'])
    end

    test 'it stores nothing' do
      game = game_for
      before = game.reload.player_state.to_json
      rite(game)
      assert_equal before, game.reload.player_state.to_json
    end

    test 'the body is the same bytes whoever is dealt the circle, and carries no role, id or count of the hidden' do
      bodies = %w[A B].map do |fx|
        game = game_for(fixture: fx)
        # the same public act in both deals, so the body has causes to compare (a fresh game has none)
        game.apply_doom_source!('lost_fight', server: true)
        game.save!
        rite(game)
        assert_response :ok
        response.body
      end
      assert_equal bodies.first, bodies.last
      json = JSON.parse(bodies.first)
      assert_equal 1, json['causes'].size
      assert_equal %w[causes drift finale level max ok start], json.keys.sort
      refute_match(/cultist|innocent|role|ded_pq_/i, bodies.first)
    end

    test 'a case with no quests gets a plain not found' do
      game = game_for(mutate: ->(ded, _s) { ded.delete('quests') })
      rite(game)
      assert_response :not_found
    end
  end
end
