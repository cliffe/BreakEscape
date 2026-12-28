# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

# Clues by topic through the real creation path (ENGINE_PLAN_A.md 2.5, 1.4, 6.3): Game.create! renders, deals and
# seeds the opening; the bootstrap payload and the deduction view hold no secret; Start over's "New mystery" deals a
# fresh game in the same row. The render is the small DeductionCaseScenario world with the relic set's social block.
#
# Rule for this file: no dealt value or guilty member is printed or put in a failure message.
module BreakEscape
  class TopicCluesBootstrapTest < ActiveSupport::TestCase
    # Mission#generate_scenario_data answers the test's scenario while one is set (creation and Start over both render).
    include ::MissionRenderStub
    render_stub :topic_clues_render

    SECRET_KEYS = %w[topicClues dealt solution readers undealt guilty seed frames hidden said saidSelf roleSets].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      relic = TopicCluesTest.new('relic').relic_data
      relic['social']['deduction']['topicClues']['contacts'] = { 's2' => { 'phone' => 'witness' } }
      Thread.current[:topic_clues_render] = ::DeductionCaseScenario.scenario.merge('social' => relic['social'],
                                                                                 'logSources' => relic['logSources'])
    end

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

    def deal_of(game)
      game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt')
    end

    # Texts of dealt cells the player does not hold: none may reach the page before it is earned.
    def unearned_texts(game)
      held = game.earned_fact_ids
      facts = game.scenario_data.dig('social', 'intelFacts')
      texts = ->(pick) { facts.select { |id, _| id.start_with?('tc_') && pick.call(id) }.values.map { |f| f['text'] }.compact }
      # A clue dealt to two people has one text: a text the player holds anywhere may show.
      texts.call(->(id) { !held.include?(id) }).uniq - texts.call(->(id) { held.include?(id) })
    end

    test 'creation deals, seeds the opening, and the bootstrap payload carries no secret' do
      game = create_game(9)
      assert deal_of(game), 'dealt at creation'
      assert game.earned_fact_ids.include?('tc_s4_interests_0'), 'the opening clue is held from the start'

      payload = { 'scenario' => game.filtered_scenario_for_bootstrap, 'player_state' => game.player_state,
                  'deduction' => game.deduction_public_view(game.deduction_config) }
      json = JSON.generate(payload)
      leaked = keys_in(payload) & (SECRET_KEYS - ['topicClues'])
      assert leaked.empty?, "secret keys in the bootstrap: #{leaked.join(', ')}"
      # The only topicClues on the page is the public slice: the author block stays on the server.
      sliced = payload['scenario'].dig('social', 'deduction', 'topicClues')
      assert_equal JSON.parse(JSON.generate(game.topic_clues_public_view)), JSON.parse(JSON.generate(sliced))
      assert_equal 2, keys_in(payload).count('topicClues'), 'the bootstrap slice and the view, nothing else'
      refute payload['scenario'].key?('logSources'), 'reader rows come only from a reached reader'
      texts = unearned_texts(game)
      assert texts.any?, 'the deal wrote cell texts'
      assert(texts.none? { |t| json.include?(t) }, 'an unearned clue text reached the bootstrap')
      refute_includes json, 'Clue pendant.', 'the hidden clue text never shows'
      refute_includes json, 'Said ', 'no spoken answer before it is asked'
      assert_equal({ 's2' => { 'phone' => 'witness' } }, payload['deduction']['topicClues']['contacts'])
    end

    test 'the bootstrap sends a picture source for a met person only, with no room loaded' do
      game = create_game(9)
      game.scenario_data['rooms'].values.first['npcs'] ||= []
      ids = %w[ash dara]
      game.scenario_data['social']['people'] = ids.map { |id| { 'id' => id, 'name' => id } }
      game.scenario_data['rooms'].values.first['npcs'].reject! { |n| ids.include?(n['id']) }
      game.scenario_data['rooms'].values.first['npcs'].push({ 'id' => ids[0], 'spriteSheet' => 'daniel_seo' },
                                                          { 'id' => ids[1], 'spriteSheet' => 'alf_rudd' })
      game.player_state['encounteredNPCs'] = [ids[0]]

      people = game.filtered_scenario_for_bootstrap.dig('social', 'people')
      assert_equal({ 'spriteSheet' => 'daniel_seo' }, people[0]['face'])
      assert people.drop(1).none? { |p| p.key?('face') }, 'nobody unmet has one'
    end

    test 'Start over with a new mystery deals a fresh game in the same row' do
      game = create_game(9)
      first = deal_of(game)
      rows_before = game.scenario_data.dig('logSources', 'door_log', 'seedRows').size
      game.player_state['deduction']['asked'] = { 's1/s2/location' => 1 }
      game.player_state['deduction']['breakIns'] = { 's1' => 'tc_s1_location_0' }
      game.save!
      assert game.new_case_offered?, 'a topic-clue case offers a new mystery'

      DeductionDeal.stub(:new_seed, 10) { game.reset_player_state!(new_case: true) }
      game.save!
      game.reload
      second = deal_of(game)
      assert second, 'dealt again'
      assert second['seed'] != first['seed'], 'a new seed'
      assert second['tiles'] != first['tiles'], 'a new deal'
      assert_equal rows_before, game.scenario_data.dig('logSources', 'door_log', 'seedRows').size, 'no doubled reader rows'
      rec = game.player_state['deduction'] || {}
      assert rec['asked'].blank? && rec['breakIns'].blank?, 'the old answers and break-ins are gone'
      assert game.earned_fact_ids.include?('tc_s4_interests_0'), 'the opening clue is held again'
    end
  end
end
