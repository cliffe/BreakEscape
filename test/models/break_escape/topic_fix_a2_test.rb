# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'
require_relative 'topic_fix_a_test'

# Clue engine review A fixes, second part: tests for the minors commit (52cbd4cdd5) and the errand claim that lapses.
# Rule for this file: no dealt value or guilty member is printed or put in a failure message.
module BreakEscape
  class TopicFixA2Test < ActiveSupport::TestCase
    include ::MissionRenderStub
    render_stub :topic_fix_a_render

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
    end

    def relic_render
      relic = TopicCluesTest.new('relic').relic_data
      Thread.current[:topic_fix_a_render] =
        ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
    end

    def create_game(seed = 9)
      DeductionDeal.stub(:new_seed, seed) { Game.create!(mission: @mission, player: @player) }
    end

    def ask(game, channel, speaker: 's2')
      game.do_topic_ask!('speaker' => speaker, 'about' => 's1', 'topic' => 'belongings', 'channel' => channel)
    end

    test 'minor 1: asking by email is refused as not_open, before any opener or reach check, and spends nothing' do
      relic_render
      game = create_game
      res = ask(game, 'email')
      assert_equal :ok, res[:status]
      assert_equal({ asked: false, reason: 'not_open' }, res[:body])
      assert_empty game.topic_heard, 'nothing was heard'
      assert_empty game.topic_asked, 'nothing was counted'
    end

    # Review R2, minor 2: review A major 2 again, on a created game (the server's real start) and through do_topic_ask!.
    # Only the opener is stubbed held; the reach check reads the room_states shape the server writes.
    test 'major 2 on a created game: an in-person ask reaches s2 where npcs_added put them, and nowhere else' do
      relic_render
      placed = lambda do |added|
        game = create_game
        game.define_singleton_method(:topic_opener_held?) { |*_a| true }
        game.player_state['encounteredNPCs'] = ['s2']
        game.player_state['currentRoom'] = 'office'
        game.player_state['room_states'] = { 'office' => { 'npcs_added' => [{ 'id' => 's2' }] } } if added
        game
      end
      away = ask(placed.call(false), 'person')
      assert_equal({ asked: false, reason: 'out_of_reach' }, away[:body].slice(:asked, :reason), 'nobody placed s2 here')
      here = placed.call(true)
      res = ask(here, 'person')
      assert_equal :ok, res[:status]
      assert_equal true, res[:body][:asked], 'npcs_added brought s2 to the office'
      assert_equal 1, here.topic_heard.size
    end

    # A game whose every other refusal is stubbed open, so only the cap decides.
    def cap_game(heard, cap: 1)
      data = { 'social' => { 'deduction' => { 'topicClues' => { 'askCap' => { 'perSpeaker' => cap } } } } }
      asked = heard.to_h { |e| ["#{e['from']}/#{e['about']}/#{e['topic']}", 1] }
      game = Game.new(scenario_data: data, player_state: { 'deduction' => { 'heard' => heard, 'asked' => asked } })
      %i[topic_opener_held? topic_ask_reachable?].each { |m| game.define_singleton_method(m) { |*_a| true } }
      %i[topic_speaker_gone? npc_talk_closed? topic_talk_closed_by_scene? deduction_finale?].each do |m|
        game.define_singleton_method(m) { |*_a| false }
      end
      game
    end

    test 'minor 8: the ask cap counts answers by speaker id, so an id that starts another (a, a/b) is not mixed up' do
      other = [{ 'from' => 'a/b', 'about' => 's1', 'topic' => 'belongings', 'how' => 'heard' }]
      assert_nil cap_game(other).send(:topic_ask_refusal, 'a', 'person'), "a/b's answer is not a's"
      own = [{ 'from' => 'a', 'about' => 's1', 'topic' => 'belongings', 'how' => 'heard' }]
      assert_equal 'cap_reached', cap_game(own).send(:topic_ask_refusal, 'a', 'person')
    end

    test 'minor 7: a deal that cannot answer (BadConfig) answers 409 not_dealt and writes nothing' do
      relic_render
      game = create_game
      game.define_singleton_method(:topic_ask_reachable?) { |_s, _c| true }
      game.define_singleton_method(:topic_opener_held?) { |*_a| true }
      res = TopicClues.stub(:answer, ->(*_a, **_k) { raise TopicClues::BadConfig, 'no lie' }) { ask(game, 'person') }
      assert_equal :conflict, res[:status]
      assert_equal({ error: 'not_dealt' }, res[:body])
      assert_empty game.topic_heard
    end

    test 'minor 2 (review R2, minor 1): New mystery is offered on a topic case, dealt or not' do
      relic_render
      game = create_game
      assert TopicClues.dealt(game.scenario_data).present?, 'the relic case deals'
      assert game.new_case_offered?, 'a dealt case offers a new one'

      failing = ->(*_a, **_k) { raise TopicClues::DealFailed, 'no deal' }
      undealt = TopicClues.stub(:deal, failing) { create_game }
      assert_nil TopicClues.dealt(undealt.scenario_data), 'the deal failed at creation'
      assert undealt.new_case_offered?, 'a case whose deal failed is offered a new one, its only way out'
      undealt.reset_player_state!(new_case: true)
      assert TopicClues.dealt(undealt.reload.scenario_data).present?, 'and the new deal is made'
    end

    test 'minor 2: a new case whose deal fails keeps the old case' do
      relic_render
      game = create_game
      before = TopicClues.dealt(game.scenario_data).deep_dup
      failing = ->(*_a, **_k) { raise TopicClues::DealFailed, 'no deal' }
      assert_raises(Game::NewCaseRenderFailed) { TopicClues.stub(:deal, failing) { game.reset_player_state!(new_case: true) } }
      game.reload
      assert TopicClues.dealt(game.scenario_data).present?, 'the old deal is still there'
      assert before == TopicClues.dealt(game.scenario_data), "and unchanged (compared as hashes: jsonb drops key order)"
    end

    # A quests topic case (two errands on one notebook) whose deal failed at creation.
    def undealt_quest_game
      TopicFixATest.new('x').two_errands_on_one_item
      failing = ->(*_a, **_k) { raise TopicClues::DealFailed, 'no deal' }
      game = TopicClues.stub(:deal, failing) { create_game }
      assert_nil TopicClues.dealt(game.scenario_data), 'the deal failed'
      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      game
    end

    test 'step 5: after a failed deal no accusation opens, nothing settles and no errand is vouched for' do
      game = undealt_quest_game
      res = game.do_deduction_accuse!('suspect' => 's3')
      assert_equal({ ok: false, reason: 'not_dealt' }, res[:body], 'accuse is refused')
      refute game.deduction_accusations.key?('s3'), 'and opens nothing'

      game.send(:deduction_record!)['accusations'] = { 's3' => { 'at' => 0, 'state' => 'open' } }
      game.define_singleton_method(:npc_defeated?) { |id| id == 's3' }
      game.define_singleton_method(:accusation_fight_long_enough?) { |_a| true }
      res = game.do_deduction_settle!('suspect' => 's3', 'search' => true)
      assert_equal({ ok: false, reason: 'not_dealt' }, res[:body], 'an accusation already open does not settle')
      assert_empty game.deduction_earned_cells, 'and the search grants nothing'

      %w[s1 s2].each do |s|
        res = game.do_deduction_quest!('suspect' => s)
        assert_equal 'not_dealt', res[:body][:error], "a hand-in to #{s} is refused"
      end
      refute_includes game.deduction_quests_handed, 's1'
    end

    # Two errands that want the one notebook, the notebook shown to s1.
    def shown_to_s1
      TopicFixATest.new('x').two_errands_on_one_item
      game = create_game
      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      assert_equal :ok, game.do_deduction_quest!('suspect' => 's1', 'show' => true)[:status]
      game
    end

    def s2_show(game)
      game.do_deduction_quest!('suspect' => 's2', 'show' => true)
    end

    def holding_notebook(game)
      game.reload
      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      game
    end

    # Review R2, major 5: a show claims nothing, so no order of show, reload, refuse and hand-in strands an errand.
    test 'major 5: show, reload, refuse at the popup and hand in, in any order, leave both errands able to finish' do
      orders = {
        'show s1, reload, show s2, hand in to s2' => ->(g) { s2_show(holding_notebook(g)) },
        'show s1, show s2, hand in to s1' => ->(g) { s2_show(g) },
        'show s1, refuse at the popup (keep), show s2' => lambda { |g|
          g.do_deduction_quest!('suspect' => 's1', 'keep' => true)
          s2_show(holding_notebook(g))
        }
      }
      orders.each do |name, steps|
        game = shown_to_s1
        res = steps.call(game)
        assert_equal :ok, res[:status], "#{name}: s2's show is taken"
        game = holding_notebook(game)
        # LIVEFIX8 G: a show earns nothing; only the hand-in pays, and only its own suspect's clue
        assert_empty game.earned_fact_ids.grep(/\Atc_s[12]_interests_1\z/), "#{name}: no clue before a hand-in"
        target = name.end_with?('to s1') ? 's1' : 's2'
        assert_equal :ok, game.do_deduction_quest!('suspect' => target)[:status], "#{name}: the hand-in runs"
        assert_includes game.reload.deduction_quests_handed, target
        assert_equal ["tc_#{target}_interests_1"], game.earned_fact_ids.grep(/\Atc_s[12]_interests_1\z/),
                     "#{name}: the hand-in pays its own clue only"
      end
    end

    # Review R3, minor 4a, and LIVEFIX8 G: the show earns nothing; the hand-in to the same suspect pays the clue once.
    test 'R3 minor 4: a show then the hand-in to the same suspect pays the clue once, its onEarn once, origin errand' do
      TopicFixATest.new('x').two_errands_on_one_item
      Thread.current[:topic_fix_a_render]['social']['deduction']['onEarn'] =
        { 'tc_s1_interests_1' => [{ 'type' => 'set_global', 'key' => 'r3_m4_earned', 'value' => true }] }
      game = create_game
      runs = []
      game.define_singleton_method(:run_on_earn!) do |cell|
        runs << cell
        super(cell)
      end
      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      assert_equal :ok, game.do_deduction_quest!('suspect' => 's1', 'show' => true)[:status], 'the show'
      assert_empty runs, 'the show runs no onEarn'
      refute_includes game.reload.earned_fact_ids, 'tc_s1_interests_1', 'the show earns nothing'
      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      assert_equal :ok, game.do_deduction_quest!('suspect' => 's1')[:status], 'the hand-in'
      assert_includes game.deduction_quests_handed, 's1'
      game.reload
      assert_equal 1, game.earned_fact_ids.count('tc_s1_interests_1'), 'the clue is earned once'
      assert_equal ['tc_s1_interests_1'], runs.select { |c| c == 'tc_s1_interests_1' }, 'its onEarn runs once'
      assert_equal 1, Array(game.send(:deduction_record)['ran']).count('g:tc_s1_interests_1'), 'one onEarn token'
      origin = game.deduction_origin('tc_s1_interests_1')
      assert_equal %w[errand s1], [origin['how'], origin['from']], 'the origin stays the errand'
    end

    test 'major 5: a keep is harmless: it answers ok, hands nothing in and writes nothing' do
      game = shown_to_s1
      before = game.reload.player_state.deep_dup
      game = holding_notebook(game)
      kept = game.do_deduction_quest!('suspect' => 's2', 'keep' => true)
      assert_equal :ok, kept[:status]
      assert_equal true, kept[:body][:kept]
      assert_equal before, game.reload.player_state, 'nothing is written'
      refute_includes game.deduction_quests_handed, 's2', 'a keep is never read as a hand-in'
    end
  end
end
