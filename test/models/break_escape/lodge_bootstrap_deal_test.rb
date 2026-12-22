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

    def without_stances(boot)
      boot['globalVariables']&.reject! { |k, _| k.start_with?('lodge_hs_mark_') }
      boot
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
      # the hearsay stance globals (lodge_hs_mark_*) are what each rumour says, not its truth: they may differ
      assert_equal without_stances(JSON.parse(first)), without_stances(JSON.parse(other))
    end

    test 'no dealt text value appears anywhere in the bootstrap' do
      rendered = authored
      texts = rendered.dig('social', 'deduction', 'roleSets', 'texts')
      values = texts.flat_map { |t| [t['mark'], *t['clean'].values] }.uniq
      (1..40).each do |seed|
        json, = bootstrap_for(rendered, seed)
        values.each { |v| assert_not json.include?(JSON.generate(v)[1..-2]), "a dealt text is in the bootstrap: #{v[0, 40]}" }
      end
    end
  end
end
