require 'test_helper'

module BreakEscape
  # window.breakEscapeConfig.missionAttackHalf: sent for Cyber Aware games only, and false when the
  # learner never plays the attacker, so the loading screen leaves out its ATTACKER / DEFENDER tabs.
  class LoadingScreenConfigTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # A mission named after a real folder takes its title_style from that folder's mission.json.
    def config_for(episode, name: 'ca19_malware_and_updates')
      mission = Mission.find_or_create_by!(name: name) { |m| m.display_name = name }
      game = Game.create!(
        mission: mission, player: @player,
        scenario_data: { 'startRoom' => 'reception', 'objectives' => [], 'social' => { 'awarenessEpisode' => episode }.compact,
                         'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false, 'objects' => [] } } },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'unlockedObjects' => [],
                        'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {}, 'health' => 100 }
      )
      get game_url(game)
      assert_response :success
      response.body
    end

    def attack_half_in(body)
      body[/missionAttackHalf: (true|false),/, 1]
    end

    test 'an episode of everyday choices sends false' do
      body = config_for({ 'variant' => 'full', 'stages' => %w[brief mistake flip defend debrief] })
      assert_includes body, "missionTitleStyle: 'ca',"
      assert_equal 'false', attack_half_in(body)
    end

    test 'an episode with an attack sends true' do
      assert_equal 'true', attack_half_in(config_for({ 'variant' => 'full', 'stages' => %w[brief osint write flip defend debrief] }))
    end

    test 'a Cyber Aware game with no episode data, and any other mission, send nothing' do
      refute_includes config_for(nil), 'missionAttackHalf'
      refute_includes config_for({ 'stages' => %w[brief defend] }, name: 'm01_first_contact'), 'missionAttackHalf'
    end
  end
end
