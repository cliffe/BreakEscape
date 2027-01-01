# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/mythos_clue_scenario'

# Mythos clues and the score (tmp/handover/hack1/HEARSAY_CONTRACT.md, "Scoring"): a Mythos pick is hearsay, so an
# unconfirmed one never proves a member at the early catch, the real cell does once earned, and a player who never
# uses Mythos scores the same as one in a mission without it. Also the draw: the first pick is right, later ones are
# wrong about one time in five, and a stale second request under the lock is never a second "first".
# The case and its helpers are topic_case_score_test.rb's.
module BreakEscape
  class MythosClueScoreTest < ActiveSupport::TestCase
    include MissionRenderStub
    render_stub :mythos_clue_score_render

    SUSPECTS = %w[s1 s2 s3 s4 s5].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
    end

    teardown { MythosClues.rng = nil }

    def scenario(people:)
      relic = TopicCluesTest.new('relic').relic_data
      ded = relic['social']['deduction']
      tc = ded['topicClues']
      tc['cultists'] = { 'min' => 2, 'max' => 2 }
      opening = tc['opening']['cell']
      ded['quests'] = SUSPECTS.to_h do |s|
        [s, { 'title' => "Errand for #{s}", 'want' => "#{s} wants a thing.", 'unlockFact' => opening,
              'steps' => [{ 'kind' => 'cell', 'id' => opening }] * 2, 'reward' => [], 'onReveal' => [] }]
      end
      ded['accusation'] = { 'minFightMs' => 0, 'grades' => [{ 'id' => 'clean', 'max' => 0 }, { 'id' => 'rough', 'max' => 9 }] }
      tc['earlyCatch'] = { 'doomSource' => 'caught' }
      sc = ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
      sc['doom'] = { 'label' => 'The Tide', 'max' => 100, 'start' => 50, 'style' => 'tide',
                     'sources' => { 'caught' => { 'amount' => -10, 'reason' => 'Stopped early', 'repeat' => 3 } },
                     'thresholds' => [] }
      sc['globalVariables'] = { 'doom_level' => 50 }
      sc['networkView'] = { 'assistant' => { 'people' => true } } if people
      sc
    end

    def create_game(people: true, seed: 9)
      Thread.current[:mythos_clue_score_render] = scenario(people: people)
      game = DeductionDeal.stub(:new_seed, seed) { Game.create!(mission: @mission, player: @player) }
      down = []
      game.define_singleton_method(:npc_defeated?) { |id| down.include?(id) }
      game.define_singleton_method(:test_down) { down }
      game
    end

    def pendant(game)
      dealt = TopicClues.dealt(game.scenario_data)
      s = SUSPECTS.find { |x| dealt['tiles'][x]['belongings'].include?('pendant') }
      [s, TopicClues.cell_id(s, 'belongings', dealt['tiles'][s]['belongings'].index('pendant'))]
    end

    def earn(game, cell, how, from)
      game.send(:earn_cells!, [cell], fade_check: false, origin: { 'how' => how, 'from' => from })
      game.save!
    end

    def beat(game, suspect)
      assert_equal({ ok: true }, game.do_deduction_accuse!('suspect' => suspect)[:body])
      game.test_down << suspect
      game.do_deduction_settle!('suspect' => suspect)
    end

    # A Mythos read lands on `cell`: the post lookup and reach are stubbed (the relic case has no people feed); the
    # pick, the entry and the save are the real ones.
    def mythos_read(game, cell, person)
      game.define_singleton_method(:mythos_clue_post) { |_p, _post| { cell: cell } }
      game.define_singleton_method(:mythos_clue_open?) { |_found, _launcher| true }
      game.with_lock { game.mythos_clue!('person' => person, 'post' => 'p') }
    end

    test 'early catch: an unconfirmed Mythos clue does not prove the member; the earned cell does' do
      game = create_game
      s, cell = pendant(game)
      res = mythos_read(game, cell, s)
      assert_equal true, res[:body][:granted], 'the pick lands on the pendant cell'
      assert_not_includes game.deduction_earned_cells, cell
      before = game.doom_level
      settled = beat(game, s)
      assert_nil settled[:body][:earlyCatch]
      assert_equal true, settled[:body][:noProof]
      assert_equal before, game.doom_level

      game = create_game
      s, cell = pendant(game)
      mythos_read(game, cell, s)
      earn(game, cell, 'object', 'desk') # the player checks the post themselves
      before = game.doom_level
      assert_equal 'Proved and stopped: the tide falls back.', beat(game, s)[:body][:earlyCatch]
      assert_equal before - 10, game.doom_level
    end

    test 'a player who never uses Mythos scores the same with people on and off' do
      runs = [true, false].map do |people|
        game = create_game(people: people)
        s, cell = pendant(game)
        earn(game, cell, 'breakin', s)
        settled = beat(game, s)
        other = (SUSPECTS - [s]).find { |x| !game.send(:deduction_guilty?, x) }
        [settled[:body], beat(game, other)[:body], game.doom_level, game.raw_task_score,
         game.deduction_client_case.except('quiet'), game.player_state.key?('mythosClues')]
      end
      assert_equal runs[0], runs[1]
      assert_equal false, runs[0].last
    end

    # --------------------------------------------------------------- the draw
    def fixture_game
      MythosClueScenario.create(break_escape_missions(:ceo_exfil), @player)
    end

    def pick_right(game, cell)
      game.send(:mythos_pick!, cell, MythosClueScenario::PERSON)['right']
    end

    test 'the first Mythos clue of a game is always right, even when the draw says wrong' do
      MythosClues.rng = MythosClueScenario::WRONG
      game = fixture_game
      assert_equal true, pick_right(game, 'c_b_feed1')
      assert_equal false, pick_right(game, 'c_b_feed2'), 'the second follows the draw'
    end

    test 'across many seeds about one later clue in five is wrong' do
      game = fixture_game
      wrong = (1..2000).count do |seed|
        MythosClues.rng = Random.new(seed)
        game.player_state['mythosClues'] = { 'count' => 1, 'picks' => {} }
        pick_right(game, 'c_b_feed1') == false
      end
      assert_in_delta 0.2, wrong / 2000.0, 0.03
    end

    test 'two requests on stale copies cannot both be first: the lock reloads the count' do
      MythosClues.rng = MythosClueScenario::WRONG
      game = fixture_game
      first = Game.find(game.id)
      second = Game.find(game.id)
      [first, second].each do |g|
        g.define_singleton_method(:mythos_clue_open?) { |_found, _launcher| true }
      end
      first.with_lock { first.mythos_clue!('person' => MythosClueScenario::PERSON, 'post' => 'bea_post_1') }
      second.with_lock { second.mythos_clue!('person' => MythosClueScenario::PERSON, 'post' => 'bea_post_2') }
      picks = game.reload.player_state.dig('mythosClues', 'picks')
      assert_equal true, picks.dig('c_b_feed1', 'right')
      assert_equal false, picks.dig('c_b_feed2', 'right'), 'the second saw the first pick after the lock'
      assert_equal 2, game.player_state.dig('mythosClues', 'count')
    end

    test 'a wrong pick never names a clue the suspect holds, and falls back to right when none is left' do
      MythosClues.rng = MythosClueScenario::WRONG
      game = fixture_game
      game.player_state['mythosClues'] = { 'count' => 1, 'picks' => {} }
      clues = 20.times.map do |i|
        MythosClues.rng = MythosClueScenario::FixedRng.new(0.99, i)
        game.player_state['mythosClues'] = { 'count' => 1, 'picks' => {} }
        game.send(:mythos_pick!, 'c_b_feed1', MythosClueScenario::PERSON)['clue']
      end
      assert_equal %w[clue_motive clue_motive_x clue_motive_y], clues.uniq.sort
      # Every other motive clue is one the player already holds all copies of: the pick is right.
      game.player_state['deduction'] = { 'v' => 1, 'earned' => ['c_a_motive'] }
      data = game.scenario_data
      %w[clue_motive_x clue_motive_y].each { |c| data['social']['deduction']['clues'][c]['count'] = 0 }
      game.player_state['mythosClues'] = { 'count' => 1, 'picks' => {} }
      assert_equal true, pick_right(game, 'c_b_feed1')
    end
  end
end
