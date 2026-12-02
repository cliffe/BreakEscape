require 'test_helper'
require_relative '../../support/deduction_t5'

# P10-S1, plan §11.9 "Room data" and T10's room scan, server half: `withhold_case_ties!` over every room
# and container answer in a case, and byte-identical answers for scenarios without `social.deduction`.
module BreakEscape
  class DeductionRoomDataTest < ActionDispatch::IntegrationTest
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
      test "T5 #{name}: every room and container answer is byte-identical to the golden" do
        live = DeductionT5.room_answers(self, name, @player)
        assert_equal DeductionT5.golden(name, 'rooms', live), JSON.pretty_generate(live)
      end
    end
  end
end
