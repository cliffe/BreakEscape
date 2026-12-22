# frozen_string_literal: true

require 'test_helper'

# PQ 7c R1 B1: a dealt value must not reach the browser before it is earned. social.osint ships whole in the bootstrap, so
# no dealt text may live there; dealt texts sit on room objects and profiles, which are served lazily. Two deals that differ
# in a member's O cell must give an identical whole bootstrap, and no text any deal can write may appear in the bootstrap.
module BreakEscape
  class LodgeBootstrapDealTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')

    def authored
      JSON.parse(ScenarioBinding.render(File.read(PATH)))
    end

    def bootstrap_for(rendered, seed)
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario_data: rendered.deep_dup)
      game.deal_deduction_case!(seed: seed)
      game.save(validate: false)
      [JSON.generate(game.filtered_scenario_for_bootstrap), game.scenario_data.dig('social', 'deduction', 'roleSets', 'dealt')]
    end

    def o_states(deal)
      %w[ded_l_quayle ded_l_wrona].map { |m| DeductionDealer.cell_state(deal, m, 'O') }
    end

    test 'two deals with different O cells give the same whole bootstrap' do
      rendered = authored
      first, deal = bootstrap_for(rendered, 1)
      other = nil
      (2..200).each do |seed|
        json, d = bootstrap_for(rendered, seed)
        next unless o_states(d) != o_states(deal)

        other = json
        break
      end
      assert other, 'a second deal with different Quayle/Wrona O cells exists'
      assert_equal JSON.parse(first), JSON.parse(other)
    end

    # Hearsay deal R1 (MAJOR): no card's stance reaches the bootstrap, met NPC or not. GET /ink sends a met NPC's own.
    test 'the bootstrap names no hearsay stance VAR, and a sync cannot store one' do
      rendered = authored
      names = rendered.dig('social', 'deduction', 'roleSets', 'hearsay').filter_map { |c| c['saysGlobal'] }
      assert_equal 10, names.uniq.size, 'every lodge card names its stance VAR'
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: rendered.deep_dup)
      game.deal_deduction_case!(seed: 3)
      game.save(validate: false)
      game.merge_global_variables!(names.to_h { |n| [n, true] }.merge('hearsay_dealt' => true))
      stored = game.player_state['globalVariables'] || {}
      (names + ['hearsay_dealt']).each { |n| refute stored.key?(n), "#{n} is never stored from a sync" }
      game.player_state['encounteredNPCs'] = NpcRecords.scenario_npc_records(game.scenario_data).map { |n| n['id'] }
      json = JSON.generate(game.filtered_scenario_for_bootstrap)
      (names + ['hearsay_dealt']).each { |n| refute_includes json, n, "#{n} is not in the bootstrap" }
    end

    test 'no dealt text value appears anywhere in the bootstrap' do
      rendered = authored
      texts = rendered.dig('social', 'deduction', 'roleSets', 'texts')
      # hearsay: what either stance of any card says (`said`) is told only by its NPC
      said = rendered.dig('social', 'deduction', 'roleSets', 'hearsay').flat_map { |c| c.fetch('said').values_at('mark', 'clean') }
      assert_equal 20, said.size
      values = (texts.flat_map { |t| [t['mark'], *t['clean'].values] } + said).uniq
      (1..40).each do |seed|
        json, = bootstrap_for(rendered, seed)
        values.each { |v| assert_not json.include?(JSON.generate(v)[1..-2]), "a dealt text is in the bootstrap: #{v[0, 40]}" }
      end
    end
  end
end
