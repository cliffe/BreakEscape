require 'test_helper'

# player.pinnedSprite is a tooling-only marker (Game#pinned_sprite, stamped by tools/playtest/new-game.rb).
# games#show wears it and skips the "choose a character" redirect for that game. A missing or unknown marker
# changes nothing.
module BreakEscape
  class PinnedSpriteShowTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      @pref = PlayerPreference.find_or_create_by!(player: @player) do |p|
        p.selected_sprite = 'female_hacker_hood_v2'
        p.in_game_name = 'TestAgent'
      end
      @pref.update_columns(selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent')
    end

    def make_game(player: {}, extra: {})
      sd = { 'startRoom' => 'reception',
             'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false, 'objects' => [] } } }
      sd['player'] = player if player.any?
      Game.create!(mission: @mission, player: @player, scenario_data: sd.merge(extra), player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'unlockedObjects' => [], 'inventory' => [], 'health' => 100 })
    end

    def config_sprite
      response.body[/playerSprite: '([^']*)'/, 1]
    end

    test 'no marker: the saved sprite is used, and a refused one still redirects' do
      get game_url(make_game)
      assert_response :success
      assert_equal 'female_hacker_hood_v2', config_sprite

      restricted = make_game(extra: { 'validSprites' => ['male_*'] })
      get game_url(restricted)
      assert_redirected_to configuration_url(game_id: restricted.id)
    end

    test 'no marker and no saved sprite still redirects' do
      @pref.update_column(:selected_sprite, nil)
      game = make_game
      get game_url(game)
      assert_redirected_to configuration_url(game_id: game.id)
    end

    test 'a real marker is the config sprite, with no redirect when the saved sprite is refused for the mission' do
      game = make_game(player: { 'pinnedSprite' => 'male_nerd_v2' }, extra: { 'validSprites' => ['male_*'] })
      assert game.pinned_sprite
      get game_url(game)
      assert_response :success
      assert_equal 'male_nerd_v2', config_sprite
      assert_equal 'female_hacker_hood_v2', @pref.reload.read_attribute(:selected_sprite), 'the saved sprite is not touched'
    end

    test 'a real marker also stands when the account has no saved sprite at all' do
      @pref.update_column(:selected_sprite, nil)
      get game_url(make_game(player: { 'pinnedSprite' => 'female_office_worker_v2' }))
      assert_response :success
      assert_equal 'female_office_worker_v2', config_sprite
    end

    test 'an unknown marker is ignored: saved sprite shown, refusal redirects as before' do
      ['no_such_avatar', '', nil, 5, ['male_nerd_v2'], { 'a' => 1 }, "x');alert(1);//", 'Male_Nerd_V2', 'male_nerd_v2 '].each do |bad|
        game = make_game(player: { 'pinnedSprite' => bad })
        assert_nil game.pinned_sprite, bad.inspect
        get game_url(game)
        assert_response :success
        assert_equal 'female_hacker_hood_v2', config_sprite, bad.inspect

        restricted = make_game(player: { 'pinnedSprite' => bad }, extra: { 'validSprites' => ['male_*'] })
        get game_url(restricted)
        assert_redirected_to configuration_url(game_id: restricted.id)
      end
    end
  end
end
