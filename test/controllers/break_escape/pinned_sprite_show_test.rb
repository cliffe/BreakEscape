require 'test_helper'
require 'minitest/mock'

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

    test 'an avatar no NPC wears can be pinned where the mission lists it by its exact key, and nowhere else' do
      key = 'marcus_hale'
      real = BreakEscape::AvatarUnlocks.catalogue.except(key)
      BreakEscape::AvatarUnlocks.stub(:catalogue, real) do
        game = make_game(player: { 'pinnedSprite' => key }, extra: { 'validSprites' => [key] })
        assert_equal key, game.pinned_sprite
        get game_url(game)
        assert_response :success
        assert_equal key, config_sprite
        [{}, { 'validSprites' => ['male_*'] }, { 'validSprites' => ['marcus_*'] }, { 'validSprites' => nil },
         { 'validSprites' => { key => true } }, { 'validSprites' => [nil, 5, [key], { key => key }] },
         { 'validSprites' => 'marcus_*' }, { 'validSprites' => ["#{key} ", key.upcase] }].each do |extra|
          assert_nil make_game(player: { 'pinnedSprite' => key }, extra: extra).pinned_sprite, extra.inspect
        end
        assert_nil make_game(player: { 'pinnedSprite' => 'no_such_avatar' }, extra: { 'validSprites' => ['no_such_avatar'] }).pinned_sprite
      end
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

    test 'sprite_choice_problem is the one guard: nil when pinned, else not_selected or invalid' do
      assert_nil make_game.sprite_choice_problem(@pref)
      refute make_game.sprite_choice_needed?(@pref)
      restricted = make_game(extra: { 'validSprites' => ['male_*'] })
      assert_equal :invalid, restricted.sprite_choice_problem(@pref)
      assert restricted.sprite_choice_needed?(@pref)
      @pref.update_column(:selected_sprite, nil)
      assert_equal :not_selected, make_game.sprite_choice_problem(@pref)
      assert_nil make_game(player: { 'pinnedSprite' => 'male_nerd_v2' }).sprite_choice_problem(@pref)
    end

    test 'a hyphenated catalogue key can be pinned' do
      key = BreakEscape::AvatarUnlocks.catalogue.keys.find { |k| k.include?('-') }
      skip 'no hyphenated key in the catalogue' unless key
      assert_equal key, make_game(player: { 'pinnedSprite' => key }).pinned_sprite
    end

    test 'inject_player_preferences stamps the name on a pinned game when the account has no saved sprite' do
      @pref.update_column(:selected_sprite, nil)
      sd = { 'player' => { 'pinnedSprite' => 'male_nerd_v2' } }
      make_game.send(:inject_player_preferences, sd)
      assert_equal 'male_nerd_v2', sd['player']['spriteSheet']
      assert_equal 'TestAgent', sd['player']['displayName']
      plain = {}
      make_game.send(:inject_player_preferences, plain)
      assert_empty plain, 'no marker and no saved sprite injects nothing, as before'
    end
  end
end
