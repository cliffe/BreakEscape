# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

# Clue engine review A fixes (server). Rule for this file: no dealt value or guilty member is printed or put in a
# failure message.
module BreakEscape
  class TopicFixATest < ActiveSupport::TestCase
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

    # LIVEFIX8 G: a show is a check only and earns nothing; the hand-in pays its own suspect's clue.
    test 'major 1 (as ruled in review R2, major 5, and LIVEFIX8 G): one item shown to two suspects earns nothing' do
      two_errands_on_one_item
      game = create_game(9)
      first = game.do_deduction_quest!('suspect' => 's1', 'show' => true)
      assert_equal :ok, first[:status], 'the first show is taken'
      assert_equal true, first[:body][:shown]
      refute_includes game.earned_fact_ids, 'tc_s1_interests_1', 'the show earns nothing'

      again = game.do_deduction_quest!('suspect' => 's1', 'show' => true)
      assert_equal :ok, again[:status], 'showing it again to the same suspect still answers'

      second = game.do_deduction_quest!('suspect' => 's2', 'show' => true)
      assert_equal :ok, second[:status], 'the same notebook shown to s2 is taken too'
      refute_includes game.reload.earned_fact_ids, 'tc_s2_interests_1', 'nor does a show to s2'
      assert_nil game.send(:deduction_record)['shown'], 'a show records no claim on the item'

      game.define_singleton_method(:deduction_holds_item?) { |id| id == 'notebook' }
      assert_equal :ok, game.do_deduction_quest!('suspect' => 's1')[:status], 'the hand-in to s1 runs'
      assert_includes game.deduction_quests_handed, 's1'
      refute_includes game.deduction_quests_handed, 's2', 'a show hands nothing in'
      assert_includes game.reload.earned_fact_ids, 'tc_s1_interests_1', 'the hand-in pays s1\'s clue'
      refute_includes game.earned_fact_ids, 'tc_s2_interests_1', 'and only s1\'s'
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
    # The relic set with three belongings cells (the stills read index 0) and, when asked, an objectTexts entry on every
    # suspect's belongings_1.
    def relic_three_belongings(object_mark = nil)
      d = TopicCluesTest.new('relic').relic_data
      tc = d['social']['deduction']['topicClues']
      tc['tiles']['belongings'] = 3
      unless object_mark.nil?
        tc['objectTexts'] = TopicCluesTest::SUSPECTS.to_h do |s|
          entry = { 'cell' => "tc_#{s}_belongings_1", 'texts' => {} }
          entry['inSight'] = true if object_mark == :in_sight
          ["rail_#{s}", entry]
        end
      end
      d
    end

    def pendant_indices(data, seeds)
      seeds.each_with_object(Set.new) do |seed, out|
        tiles = TopicClues.deal(JSON.parse(JSON.generate(data)), seed: seed)['tiles']
        TopicCluesTest::SUSPECTS.each do |s|
          i = tiles[s]['belongings'].index('pendant')
          out << i if i
        end
      end
    end

    test 'extras 4: the hidden clue goes to any out-of-sight cell, chosen by the seed; inSight objects count as sight' do
      seeds = (1..120)
      assert_equal Set[1, 2], pendant_indices(relic_three_belongings, seeds), 'either free cell, never the read one'
      assert_equal Set[1, 2], pendant_indices(relic_three_belongings(:unmarked), seeds),
                   'an object without inSight stays out of sight'
      assert_equal Set[2], pendant_indices(relic_three_belongings(:in_sight), seeds),
                   'never on an inSight object, nor where the stills read'
    end

    test 'extras 1: objectTexts takes inSight (true or false), and an inSight object needs no hidden-clue text' do
      d = TopicCluesTest.new('relic').relic_data
      ded = d['social']['deduction']
      belongings = ded['clues'].select { |_, c| c['slot'] == 'belongings' }.keys
      texts = (belongings - ['pendant']).to_h { |c| [c, 'A thing on the rail.'] }
      seen = TopicObjectTexts.text_issues(d, ded, 'at', 'belongings', texts, in_sight: true)
      assert_empty seen.grep(/TO4.*no text/), 'an inSight object may leave the pendant out'
      unseen = TopicObjectTexts.text_issues(d, ded, 'at', 'belongings', texts)
      assert_equal 1, unseen.grep(/TO4.*no text for pendant/).size, 'an object out of sight still needs it'

      d['rooms'] = { 'r' => { 'objects' => [{ 'id' => 'rail', 'name' => 'Coat rail', 'text' => '' }] } }
      issues = lambda do |mark|
        entry = { 'cell' => 'tc_s1_belongings_1', 'texts' => texts, 'inSight' => mark }
        TopicObjectTexts.entry_issues(d, ded, 'rail', entry).grep(/TO1/)
      end
      assert_empty issues.call(true)
      assert_empty issues.call(false)
      assert_equal 1, issues.call('yes').grep(/inSight must be true or false/).size
    end
    test 'extras 5: a clue first heard, then found, is held as certain with the found source' do
      Thread.current[:topic_fix_a_render] = nil
      relic = TopicCluesTest.new('relic').relic_data
      Thread.current[:topic_fix_a_render] =
        ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
      game = create_game(9)
      game.define_singleton_method(:topic_ask_reachable?) { |_s, _c| true }
      game.define_singleton_method(:topic_opener_held?) { |*_a| true }
      res = game.do_topic_ask!('speaker' => 's2', 'about' => 's1', 'topic' => 'belongings', 'channel' => 'person')
      assert_equal true, res[:body][:asked], 'the question is answered'
      cell = 'tc_s1_belongings_0'
      refute_includes game.earned_fact_ids, cell, 'hearsay is never a held cell'
      refute game.deduction_origin(cell), 'and writes no origin for the cell'

      game.earn_cells!([cell], fade_check: false, origin: { 'how' => 'found', 'place' => 'The coat rail' })
      game.save!
      game.reload
      assert_includes game.earned_fact_ids, cell, 'found, the cell is held'
      assert_equal({ 'how' => 'found', 'place' => 'The coat rail' }, game.deduction_origin(cell))
      assert_equal 1, game.topic_heard.size, 'the heard answer stays in the heard list'
    end
  end
end
