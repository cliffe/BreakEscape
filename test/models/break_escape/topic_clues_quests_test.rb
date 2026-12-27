# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

# A case with both `quests` and `topicClues` (all four Eldritch Hacker missions are quests cases): Game.create! deals,
# the public view shows, and an errand hand-in settles with the errand's one favour cell, not the suspect's whole row.
#
# Rule for this file: no dealt value or guilty member is printed or put in a failure message.
module BreakEscape
  class TopicCluesQuestsTest < ActiveSupport::TestCase
    module RenderStub
      def generate_scenario_data(*args)
        sc = Thread.current[:topic_clues_quests_render]
        sc ? JSON.parse(JSON.generate(sc)) : super
      end
    end
    Mission.prepend(RenderStub) unless Mission.ancestors.include?(RenderStub)

    SECRET_KEYS = %w[dealt solution readers undealt guilty seed frames hidden said saidSelf].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      relic = TopicCluesTest.new('relic').relic_data
      ded = relic['social']['deduction']
      relic['social']['intelFacts']['tc_s1_interests_1']['deduction']['routes'] =
        [{ 'via' => 'favour', 'id' => 's1', 'place' => 'A favour for S1' }]
      opening = ded['topicClues']['opening']['cell']
      ded['quests'] = {
        's1' => { 'title' => 'Find my notebook', 'want' => 'S1 wants a notebook found.', 'unlockFact' => opening,
                  'steps' => [{ 'kind' => 'cell', 'id' => opening }, { 'kind' => 'cell', 'id' => opening }],
                  'reward' => [{ 'type' => 'unlock_object', 'objectId' => 'drawer' }],
                  'onReveal' => [{ 'type' => 'unlock_object', 'objectId' => 'drawer' }] }
      }
      Thread.current[:topic_clues_quests_render] =
        ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
    end

    teardown { Thread.current[:topic_clues_quests_render] = nil }

    def create_game(seed)
      DeductionDeal.stub(:new_seed, seed) { Game.create!(mission: @mission, player: @player) }
    end

    def keys_in(obj, out = [])
      case obj
      when Hash then obj.each { |k, v| out << k; keys_in(v, out) }
      when Array then obj.each { |v| keys_in(v, out) }
      end
      out
    end

    test 'a quests case deals topic clues at creation and shows its view' do
      game = create_game(9)
      assert game.deduction_quests_case?, 'the case has quests'
      assert game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt'), 'dealt at creation'
      assert game.earned_fact_ids.include?('tc_s4_interests_0'), 'the opening clue is held'
      view = game.topic_clues_public_view
      assert view.is_a?(Hash), 'the topic view is there'
      full = game.deduction_public_view(game.deduction_config)
      assert full.key?('topicClues'), 'the deduction view carries the topic slice'
      leaked = keys_in(full) & SECRET_KEYS
      assert leaked.empty?, "secret keys in the view: #{leaked.join(', ')}"
    end

    test 'the errand settles with its favour cell only, and a replay changes nothing' do
      game = create_game(9)
      before = game.earned_fact_ids.dup
      res = game.do_deduction_quest!('suspect' => 's1')
      assert_equal :ok, res[:status], 'the hand-in is taken'
      assert_equal ['tc_s1_interests_1'], res[:body][:facts].keys, 'the favour cell, not the whole row'
      game.reload
      gained = game.earned_fact_ids - before
      assert_equal ['tc_s1_interests_1'], gained
      assert_equal true, game.player_state.dig('globalVariables', 'pq_s1_handed')
      assert_includes Array(game.player_state['unlockedObjects']), 'drawer', 'the reward opened the tool drawer'
      again = game.do_deduction_quest!('suspect' => 's1')
      assert_equal :ok, again[:status]
      assert_equal gained, game.earned_fact_ids - before, 'a replay earns nothing new'
    end
  end
end
