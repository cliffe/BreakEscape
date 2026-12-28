# frozen_string_literal: true

require 'test_helper'
require_relative 'topic_clues_test'

# Relic quests, the deal order (BE0's ruling of 27 Dec): each relic suspect's interests are ordered so that every relic
# suspect wants a different clue at relicIndex; nobody's clues change; a hidden clue is never moved into sight; a deal
# with no such order is drawn again. No database, like topic_clues_test.rb.
module BreakEscape
  class TopicCluesRelicTest < ActiveSupport::TestCase
    SUSPECTS = %w[s1 s2 s3 s4 s5].freeze
    SEEDS = 1500

    def relic_config(base = TopicCluesTest.config)
      data = Marshal.load(Marshal.dump(base))
      ded = data['social']['deduction']
      ints = ded['clues'].select { |_, d| d['slot'] == 'interests' }.keys
      ded['topicClues']['relics'] = ints.to_h { |c| [c, { 'name' => "the #{c} relic", 'items' => ["r_#{c}"] }] }
      ded['quests'] = SUSPECTS.to_h { |s| [s, { 'relic' => true }] }
      data
    end

    def test_every_seed_deals_five_different_wanted_relics_and_keeps_each_persons_clues
      plain = TopicCluesTest.config
      relic = relic_config
      redraws = 0
      SEEDS.times do |seed|
        a = TopicClues.deal(plain, seed: seed)
        b = TopicClues.deal(relic, seed: seed)
        wanted = SUSPECTS.map { |s| b['tiles'][s]['interests'][1] }
        assert_equal 5, wanted.uniq.size, "seed #{seed}: #{wanted}"
        if a['attempt'] == b['attempt']
          SUSPECTS.each do |s|
            assert_equal a['tiles'][s]['interests'].sort, b['tiles'][s]['interests'].sort, "seed #{seed} #{s}"
            assert_equal a['tiles'][s].except('interests'), b['tiles'][s].except('interests'), "seed #{seed} #{s}"
          end
          assert_equal a['guilty'], b['guilty']
          assert_equal a['undealt'], b['undealt']
        else
          redraws += 1
        end
      end
      # Measured 16 in 3000 on this fixture: repeats can leave no distinct order (Hall's condition fails)
      assert_operator redraws, :<, SEEDS / 50, "redraws #{redraws}"
    end

    def test_hidden_clue_never_moves_into_sight
      data = relic_config
      tc = data['social']['deduction']['topicClues']
      # An ordinary clue: a hidden KEY clue with two copies and only relicIndex out of sight would force both holders
      # to want it, so no order exists (a validator rule for R2)
      tc['clues']['int_a']['hidden'] = true
      tc['readers']['int_log'] = { 'topic' => 'interests', 'index' => 0, 'row' => { 'who' => '{name}' }, 'words' => {},
                                   'notSeen' => 'x' }
      400.times do |seed|
        deal = TopicClues.deal(data, seed: seed)
        SUSPECTS.each { |s| refute_equal 'int_a', deal['tiles'][s]['interests'][0], "seed #{seed} #{s}" }
        assert_equal 5, SUSPECTS.map { |s| deal['tiles'][s]['interests'][1] }.uniq.size
      end
    end

    def test_without_relics_the_deal_is_unchanged
      plain = TopicCluesTest.config
      with_quests = Marshal.load(Marshal.dump(plain))
      with_quests['social']['deduction']['quests'] = SUSPECTS.to_h { |s| [s, { 'relic' => true }] } # no relics config
      50.times { |seed| assert_equal TopicClues.deal(plain, seed: seed), TopicClues.deal(with_quests, seed: seed) }
    end

    def test_wanted_relic_and_relic_for
      data = relic_config
      data['social']['deduction']['quests']['s5'].delete('relic')
      data['social']['deduction']['topicClues']['dealt'] = TopicClues.deal(data, seed: 3)
      tiles = data['social']['deduction']['topicClues']['dealt']['tiles']
      assert_equal tiles['s1']['interests'][1], TopicClues.wanted_relic(data, 's1')
      assert_nil TopicClues.wanted_relic(data, 's5'), 'not a relic quest'
      assert_nil TopicClues.wanted_relic(data, 'nobody')
      assert_equal %w[s1 s2 s3 s4], TopicClues.relic_suspects(data)
      clue = TopicClues.wanted_relic(data, 's2')
      assert_equal({ 'name' => "the #{clue} relic", 'items' => ["r_#{clue}"] }, TopicClues.relic_for(data, clue))
      assert_nil TopicClues.relic_for(data, 'nope')
    end

    def test_relic_index_zero_and_out_of_range
      data = relic_config
      data['social']['deduction']['topicClues']['relicIndex'] = 0
      deal = TopicClues.deal(data, seed: 9)
      assert_equal 5, SUSPECTS.map { |s| deal['tiles'][s]['interests'][0] }.uniq.size
      data['social']['deduction']['topicClues']['relicIndex'] = 2
      assert_raises(TopicClues::BadConfig) { TopicClues.deal(data, seed: 9) }
    end
  end
end
