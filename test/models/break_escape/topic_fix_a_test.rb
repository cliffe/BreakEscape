# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

# Clue engine review A fixes (server). Rule for this file: no dealt value or guilty member is printed or put in a
# failure message.
module BreakEscape
  class TopicFixATest < ActiveSupport::TestCase
    module RenderStub
      def generate_scenario_data(*args)
        sc = Thread.current[:topic_fix_a_render]
        sc ? JSON.parse(JSON.generate(sc)) : super
      end
    end
    Mission.prepend(RenderStub) unless Mission.ancestors.include?(RenderStub)

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
    end

    teardown { Thread.current[:topic_fix_a_render] = nil }

    # The relic case with an errand for s1 and s2 that both want the same notebook.
    def two_errands_on_one_item
      relic = TopicCluesTest.new('relic').relic_data
      ded = relic['social']['deduction']
      opening = ded['topicClues']['opening']['cell']
      facts = relic['social']['intelFacts']
      %w[s1 s2].each do |s|
        facts["tc_#{s}_interests_1"]['deduction']['routes'] = [{ 'via' => 'favour', 'id' => s, 'place' => "A favour for #{s}" }]
      end
      quest = lambda do
        { 'title' => 'Find my notebook', 'want' => 'Wants a notebook.', 'unlockFact' => opening, 'item' => 'notebook',
          'steps' => [{ 'kind' => 'cell', 'id' => opening }, { 'kind' => 'cell', 'id' => opening }], 'reward' => [] }
      end
      ded['quests'] = { 's1' => quest.call, 's2' => quest.call }
      Thread.current[:topic_fix_a_render] =
        ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
    end

    def create_game(seed)
      game = DeductionDeal.stub(:new_seed, seed) { Game.create!(mission: @mission, player: @player) }
      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      game
    end

    test 'major 1: one item shown to one suspect pays no second errand until that errand is handed in' do
      two_errands_on_one_item
      game = create_game(9)
      first = game.do_deduction_quest!('suspect' => 's1', 'show' => true)
      assert_equal :ok, first[:status], 'the first show is taken'
      assert_equal true, first[:body][:shown]
      assert_includes game.earned_fact_ids, 'tc_s1_interests_1'

      again = game.do_deduction_quest!('suspect' => 's1', 'show' => true)
      assert_equal :ok, again[:status], 'showing it again to the same suspect still answers'

      %w[show hand-in].each do |kind|
        params = { 'suspect' => 's2' }
        params['show'] = true if kind == 'show'
        res = game.do_deduction_quest!(params)
        assert_equal :unprocessable_entity, res[:status], "a #{kind} to s2 is refused"
        assert_equal 'item shown', res[:body][:error]
      end
      refute_includes game.reload.earned_fact_ids, 'tc_s2_interests_1', 'the second errand earned nothing'

      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      assert_equal :ok, game.do_deduction_quest!('suspect' => 's1')[:status], 'the hand-in to s1 still runs'
      assert_equal :ok, game.do_deduction_quest!('suspect' => 's2', 'show' => true)[:status],
                   'once s1 has it, a second notebook may pay s2'
    end

    # A room plan for the in-person reach check: s1 placed in the office, the hall next door, the yard further on.
    def reach_game(npc_extra = {}, room_states = {})
      rooms = {
        'office' => { 'connections' => { 'north' => 'hall' }, 'npcs' => [{ 'id' => 's1' }.merge(npc_extra)] },
        'hall' => { 'connections' => { 'south' => 'office', 'north' => 'yard' }, 'npcs' => [] },
        'yard' => { 'connections' => { 'south' => 'hall' }, 'npcs' => [] }
      }
      Game.new(scenario_data: { 'rooms' => rooms, 'social' => { 'deduction' => { 'topicClues' => {} } } },
               player_state: { 'encounteredNPCs' => ['s1'], 'room_states' => room_states })
    end

    def reach?(game, room)
      game.player_state['currentRoom'] = room
      game.send(:topic_ask_reachable?, 's1', 'person')
    end

    test 'major 2: asking in person checks where the speaker is now, not only the authored room' do
      plain = reach_game
      assert reach?(plain, 'office')
      refute reach?(plain, 'hall'), 'a placed NPC is asked in its own room only'

      moved = reach_game({}, { 'office' => { 'npcs_removed' => ['s1'] }, 'yard' => { 'npcs_added' => [{ 'id' => 's1' }] } })
      assert reach?(moved, 'yard'), 'an NPC moved by npcs_added answers where it stands'
      refute reach?(moved, 'office'), 'and no longer in the room it left'

      walker = reach_game({ 'needs' => { 'coffee' => { 'decayPerMin' => 1, 'urgentAt' => 50 } } })
      assert reach?(walker, 'hall'), 'a needs walker may be next door'
      refute reach?(walker, 'yard'), 'but not two rooms away'

      unmet = reach_game
      unmet.player_state['encounteredNPCs'] = []
      refute reach?(unmet, 'office'), 'someone never met is not asked'
    end
  end
end
