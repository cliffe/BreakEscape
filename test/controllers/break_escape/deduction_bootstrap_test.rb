require 'test_helper'
require_relative '../../support/deduction_t5'

# P10-S1, plan §11.9 "Public view" and T5 (§4.10 invariant 6): the deduction public view, and the
# byte-identical bootstrap and player_state of scenarios without `social.deduction`.
module BreakEscape
  class DeductionBootstrapTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # ---------------------------------------------------------------- T5 goldens
    DeductionT5::SCENARIOS.each do |name|
      test "T5 #{name}: bootstrap and new player_state are byte-identical to the golden" do
        live = DeductionT5.opening(self, name, @player)
        assert_equal 200, live['status']
        assert_equal DeductionT5.golden(name, 'opening', live), JSON.pretty_generate(live)
      end
    end
  end
end
