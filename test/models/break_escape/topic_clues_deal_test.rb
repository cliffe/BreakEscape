# frozen_string_literal: true

require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'

# Clues by topic at game creation (ENGINE_PLAN_A.md 2.5, 2.7 last bullet, 1.4): deal_topic_clues! on an unsaved game
# holding the relic set, and the public view's leak check. No database.
module BreakEscape
  class TopicCluesDealTest < ActiveSupport::TestCase
    SECRET_KEYS = %w[dealt solution readers undealt guilty seed frames hidden said saidSelf].freeze

    def relic
      TopicCluesTest.new('relic').relic_data
    end

    def game(data = relic, seed: 9)
      g = Game.new(scenario_data: data, player_state: {})
      g.deal_topic_clues!(seed: seed)
      g
    end

    def keys_in(obj, out = [])
      case obj
      when Hash then obj.each { |k, v| out << k; keys_in(v, out) }
      when Array then obj.each { |v| keys_in(v, out) }
      end
      out
    end

    test 'the deal writes cells, reader rows, solution and dealt' do
      g = game
      data = g.scenario_data
      deal = data.dig('social', 'deduction', 'topicClues', 'dealt')
      assert_equal 9, deal['seed']
      assert data.dig('social', 'deduction', 'solution').is_a?(Hash)
      cell = data.dig('social', 'intelFacts', 'tc_s1_belongings_1')
      assert_equal deal['tiles']['s1']['belongings'][1], cell['deduction']['clue']
      assert_equal "Clue #{cell['deduction']['clue']}.", cell['text']
      rows = data.dig('logSources', 'door_log', 'seedRows')
      assert_equal %w[s1 s2 s3 s4 s5 s6], rows.map { |r| r['id'] }, 'authored row kept, five dealt rows after it'
      assert_equal %w[s2 s3 s4 s5 s6], deal['rows']['door_log']
      assert_equal 5, data.dig('logSources', 'stills', 'seedRows').size
      refute(data.dig('logSources', 'stills', 'seedRows').any? { |r| r['note'].include?('pendant') })
    end

    test 'the opening clue is noted as from the briefing, not from a page nobody has opened' do
      g = game
      g.seed_topic_opening!
      assert_equal({ 'how' => 'brief' }, g.deduction_origins[relic.dig('social', 'deduction', 'topicClues', 'opening', 'cell')])
    end

    test 'the public view: only the browser slice, no secrets, answers not shown' do
      data = relic
      tc = data['social']['deduction']['topicClues']
      tc['breakIns'] = { 's1' => { 'object' => 's1_locker', 'name' => 'Her locker' } }
      tc['storyMarks'] = { 's2' => 's2_mark' }
      tc['askCost'] = { 'doomSource' => 'tc_ask' }
      tc['chat'] = { 'questions' => { 'location' => { 'other' => 'Where was {name}?', 'self' => 'Where were you?' } },
                     'frames' => { 's1' => { 'location' => { 'other' => ['{x}.'], 'self' => ['{x}.'] } } } }
      g = game(data)
      g.player_state['deduction'] = { 'v' => 1, 'earned' => ['tc_s4_interests_0'],
                                       'asked' => { 's1/s2/location' => 1 }, 'heard' => [{ 'n' => 1, 'from' => 's1', 'about' => 's2',
                                                                                                    'topic' => 'location', 'how' => 'heard' }],
                                       'breakIns' => { 's1' => 'tc_s1_location_0' } }
      view = g.topic_clues_public_view
      assert_equal({ 's1' => { 'object' => 's1_locker', 'name' => 'Her locker', 'used' => true } }, view['breakIns'])
      assert_equal ['s1/s2/location'], view['asked']
      assert_equal({ 's1' => 1 }, view['askCount'])
      assert_equal 3, view['askCap']
      assert view['askCost']
      assert view['openers']['s4'], 'the opening cell opens its suspect'
      assert view['openers']['s1'], 'a finished break-in opens its suspect'
      refute view['openers']['s2']
      refute view['chat'].key?('frames')
      json = JSON.generate(view)
      assert_empty keys_in(view) & SECRET_KEYS
      refute_includes json, 'tc_s1_location_0', 'a break-in answer never shows'
      refute_includes json, 'pendant'
      full = g.deduction_public_view(g.deduction_config)
      assert_empty keys_in(full) & SECRET_KEYS
    end

    test 'a deal that cannot be made leaves no dealt and no view' do
      data = relic
      tc = data['social']['deduction']['topicClues']
      tc['readers']['stills2'] = tc['readers']['stills'].merge('index' => 1)
      data['logSources']['stills2'] = { 'seedRows' => [] }
      tc['rules']['maxShuffles'] = 20
      g = game(data)
      assert_nil g.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt')
      assert_nil g.topic_clues_public_view
      refute g.deduction_public_view(g.deduction_config).key?('topicClues')
    end

    test 'without topicClues nothing changes' do
      data = relic
      data['social']['deduction'].delete('topicClues')
      before = data.deep_dup
      g = Game.new(scenario_data: data, player_state: {})
      assert_nil g.deal_topic_clues!(seed: 1)
      assert_equal before, g.scenario_data
    end
  end
end
