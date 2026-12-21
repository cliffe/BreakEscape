require 'test_helper'

# PATCH /configuration is server input: a real name saves, a hostile one is refused with the
# controller's error response (422 and a message), never a 500.
module BreakEscape
  class PlayerPreferencesNameTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @player = break_escape_demo_users(:test_user)
      @player_double = @player
    end

    def acting_as(player)
      PlayerPreferencesController.define_method(:current_player) { player }
      yield
    ensure
      PlayerPreferencesController.remove_method(:current_player)
    end

    def patch_name(name)
      acting_as(@player) do
        patch configuration_url, params: { player_preference: { in_game_name: name } },
                                 headers: { 'Accept' => 'application/json' }
      end
    end

    test 'a hyphenated name saves' do
      patch_name('Anne-Marie')
      assert_response :success
      body = JSON.parse(response.body)
      assert body['success']
      assert_equal 'Anne-Marie', body.dig('data', 'in_game_name')
      assert_equal 'Anne-Marie', PlayerPreference.find_by!(player: @player).in_game_name
    end

    test 'an apostrophe and accents save, decomposed input stored as NFC' do
      patch_name("O'Néill")
      assert_response :success
      assert_equal "O'Néill", JSON.parse(response.body).dig('data', 'in_game_name')
    end

    test 'a right-to-left override is refused with an error, not a 500' do
      patch_name('Anne')
      patch_name("a‮b")
      assert_response :unprocessable_entity
      body = JSON.parse(response.body)
      assert_not body['success']
      assert_match(/letters \(accents included\)/, body['error'])
      assert_equal 'Anne', PlayerPreference.find_by!(player: @player).in_game_name
    end

    test 'invalid UTF-8 is refused with an error, not a 500' do
      patch_name("a\xFFb".dup.force_encoding('UTF-8'))
      assert_response :unprocessable_entity
    end

    test 'the HTML form shows the refusal escaped' do
      acting_as(@player) do
        patch configuration_url, params: { player_preference: { in_game_name: '<script>alert(1)</script>' } }
      end
      assert_response :unprocessable_entity
      assert_not_includes response.body, '<script>alert(1)</script>'
    end
  end
end
