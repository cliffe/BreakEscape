require 'test_helper'

module BreakEscape
  # The console's practice line: the play page sets window.breakEscapeConfig.practiceNote in
  # development and test only.
  class PracticeNoteConfigTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @game = Game.create!(
        mission: @mission, player: @player,
        scenario_data: { 'startRoom' => 'reception',
                         'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false, 'objects' => [] } } },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'unlockedObjects' => [],
                        'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {}, 'health' => 100 }
      )
    end

    def flag_in(env)
      was = Rails.env.to_s
      begin
        Rails.env = env
        get game_url(@game)
      ensure
        Rails.env = was
      end
      assert_response :success
      response.body[/practiceNote: (\w+)/, 1]
    end

    test 'development and test turn the practice line on' do
      assert_equal 'true', flag_in('test')
      assert_equal 'true', flag_in('development')
    end

    test 'production and any other environment turn it off' do
      assert_equal 'false', flag_in('production')
      assert_equal 'false', flag_in('staging')
    end
  end
end
