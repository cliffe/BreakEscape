# frozen_string_literal: true

require 'test_helper'

# verdictNoun.outcome: a case's own words for the end-of-case list ("How you did"). Without the setting every line is
# today's, letter for letter. A made-up case on an unsaved Game, its deduction internals stubbed.
module BreakEscape
  class TopicCaseOutcomeWordsTest < ActiveSupport::TestCase
    MEMBER_KEYS = %i[member_errand member_proved member_stopped member_away].freeze
    CLEAR_KEYS = %i[clear_knocked clear_errand clear_left].freeze

    # verdict_noun: the deduction config's verdictNoun (nil leaves it out).
    def game_with(verdict_noun)
      game = Game.new
      ded = { 'suspects' => %w[s1 s2] }
      ded['verdictNoun'] = verdict_noun unless verdict_noun.nil?
      game.define_singleton_method(:deduction_config) { ded }
      game
    end

    # A concluded, scored run: s1 a member nobody stopped, s2 an innocent left alone (a right call the finish did
    # not pay, so its row adds the nobody line).
    def concluded(game, concluded: true, scored: true)
      game.define_singleton_method(:topic_score_config) { { 'verdicts' => {} } }
      game.define_singleton_method(:deduction_quests_case?) { true }
      game.define_singleton_method(:run_concluded?) { concluded }
      game.define_singleton_method(:deduction_record) { { 'scored' => scored } }
      game.define_singleton_method(:deduction_suspects) { %w[s1 s2] }
      game.define_singleton_method(:deduction_guilty?) { |s| s == 's1' }
      game.define_singleton_method(:deduction_accusations) { {} }
      game.define_singleton_method(:deduction_quests_handed) { [] }
      game.define_singleton_method(:player_state) { {} }
      game
    end

    def reason(game, key)
      game.send(:topic_outcome_reason, key, MEMBER_KEYS.include?(key), game.send(:topic_outcome_noun))
    end

    test 'without the setting every line is the old format string, letter for letter' do
      [nil, { 'guilty' => 'Cultist', 'clear' => 'Innocent' }].each do |vn|
        game = game_with(vn)
        noun = game.send(:topic_outcome_noun)
        TopicCaseScore::OUTCOME_REASONS.each do |key, line|
          assert_equal format(line, noun: noun), reason(game, key), "reason #{key}"
        end
        assert_equal format(TopicCaseScore::OUTCOME_UNPAID[:nobody_stopped], noun: noun),
                     game.send(:topic_outcome_nobody_line, noun)
        TopicCaseScore::OUTCOME_ALL_REASONS.each do |key, line|
          assert_equal format(line, noun: noun), game.send(:topic_outcome_all_reason, key), "all reason #{key}"
        end
      end
    end

    test 'every reason opens with its side opening, so the split loses nothing' do
      MEMBER_KEYS.each { |k| assert TopicCaseScore::OUTCOME_REASONS[k].start_with?("#{TopicCaseScore::OUTCOME_OPENINGS[:member]} ") }
      CLEAR_KEYS.each { |k| assert TopicCaseScore::OUTCOME_REASONS[k].start_with?("#{TopicCaseScore::OUTCOME_OPENINGS[:clear]} ") }
      assert_equal TopicCaseScore::OUTCOME_REASONS.keys.sort, (MEMBER_KEYS + CLEAR_KEYS).sort
    end

    ALL_WORDS = {
      'member' => 'A Cultist.', 'clear' => 'Not a Cultist.', 'nobody' => 'No Cultist was stopped.',
      'gotAway' => 'Not every Cultist was stopped.', 'outsider' => "You knocked out someone who isn't a Cultist.",
      'errand' => 'You ran an errand for a Cultist.'
    }.freeze

    test 'authored words replace the openings and the whole lines' do
      game = game_with('guilty' => 'Cultist', 'clear' => 'Innocent', 'outcome' => ALL_WORDS.transform_values { |v| "  #{v} " })
      assert_equal 'A Cultist. Stopped.', reason(game, :member_stopped)
      assert_equal 'A Cultist. Got away.', reason(game, :member_away)
      assert_equal "A Cultist. You ran their errand, so this one doesn't count.", reason(game, :member_errand)
      assert_equal 'Not a Cultist. Left alone.', reason(game, :clear_left)
      assert_equal 'Not a Cultist. You knocked them out.', reason(game, :clear_knocked)
      assert_equal 'No Cultist was stopped.', game.send(:topic_outcome_nobody_line, 'Cultist')
      assert_equal 'Not every Cultist was stopped.', game.send(:topic_outcome_all_reason, :got_away)
      assert_equal "You knocked out someone who isn't a Cultist.", game.send(:topic_outcome_all_reason, :knocked_out)
      assert_equal 'You ran an errand for a Cultist.', game.send(:topic_outcome_all_reason, :errand)
    end

    test 'only some words set: the rest keep the default' do
      game = game_with('guilty' => 'Cultist', 'clear' => 'Innocent', 'outcome' => { 'clear' => 'Not a Cultist.', 'gotAway' => 'Not every Cultist was stopped.' })
      assert_equal 'In the Cultists. Stopped.', reason(game, :member_stopped)
      assert_equal 'Not a Cultist. Left alone.', reason(game, :clear_left)
      assert_equal 'Nobody in the Cultists was stopped.', game.send(:topic_outcome_nobody_line, 'Cultists')
      assert_equal 'Not every Cultist was stopped.', game.send(:topic_outcome_all_reason, :got_away)
      assert_equal 'You knocked out someone outside the Cultists.', game.send(:topic_outcome_all_reason, :knocked_out)
      assert_equal 'You ran an errand for the Cultists.', game.send(:topic_outcome_all_reason, :errand)
    end

    test 'blank or wrong-type words fall back to the default' do
      [{ 'member' => '   ', 'nobody' => '' }, { 'member' => 7, 'nobody' => ['x'] }, 'A Cultist.', ['A Cultist.'], 5].each do |outcome|
        game = game_with('guilty' => 'Order', 'clear' => 'Innocent', 'outcome' => outcome)
        assert_equal 'In the Order. Stopped.', reason(game, :member_stopped), outcome.inspect
        assert_equal 'Nobody in the Order was stopped.', game.send(:topic_outcome_nobody_line, 'Order'), outcome.inspect
        assert_equal 'Not everyone in the Order was stopped.', game.send(:topic_outcome_all_reason, :got_away), outcome.inspect
      end
      game = Game.new
      game.define_singleton_method(:deduction_config) { { 'verdictNoun' => 'Order' } }
      assert_equal 'Nobody in the Order was stopped.', game.send(:topic_outcome_nobody_line, 'Order')
    end

    test 'a percent sign in the words is shown as written, never formatted' do
      words = { 'member' => '100% a %<noun>s member.', 'nobody' => '50%s stopped.', 'gotAway' => '%d got away.' }
      game = game_with('guilty' => 'Order', 'clear' => 'Innocent', 'outcome' => words)
      assert_equal '100% a %<noun>s member. Stopped.', reason(game, :member_stopped)
      assert_equal '50%s stopped.', game.send(:topic_outcome_nobody_line, 'Order')
      assert_equal '%d got away.', game.send(:topic_outcome_all_reason, :got_away)
    end

    test 'the end-of-case list uses the words, and still waits for a concluded, scored run' do
      vn = { 'guilty' => 'Cultist', 'clear' => 'Innocent', 'outcome' => ALL_WORDS }
      rows = concluded(game_with(vn)).topic_case_outcome_for_client
      assert_equal ['A Cultist. Got away.', 'Not a Cultist. Left alone. No Cultist was stopped.'], rows.map { |r| r['reason'] }

      plain = concluded(game_with('guilty' => 'Cultist', 'clear' => 'Innocent')).topic_case_outcome_for_client
      assert_equal ['In the Cultists. Got away.', 'Not in the Cultists. Left alone. Nobody in the Cultists was stopped.'],
                   plain.map { |r| r['reason'] }

      assert_nil concluded(game_with(vn), concluded: false).topic_case_outcome_for_client
      assert_nil concluded(game_with(vn), scored: false).topic_case_outcome_for_client
    end
  end
end
