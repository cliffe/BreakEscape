require 'test_helper'

# PATCH /configuration is server input: a real name saves, a hostile one is refused with the
# controller's error response (422 and a message), never a 500.
module BreakEscape
  class PlayerPreferencesNameTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    RLO = [0x202E].pack('U')
    COMBINING_ACUTE = [0x301].pack('U')

    setup do
      @player = break_escape_demo_users(:test_user)
    end

    def acting_as(player)
      PlayerPreferencesController.define_method(:current_player) { player }
      yield
    ensure
      PlayerPreferencesController.remove_method(:current_player)
    end

    def patch_name(name, accept: 'application/json')
      acting_as(@player) do
        patch configuration_url, params: { player_preference: { in_game_name: name } },
                                 headers: { 'Accept' => accept }
      end
    end

    def stored_name
      PlayerPreference.find_by!(player: @player).in_game_name
    end

    test 'a hyphenated name saves' do
      patch_name('Anne-Marie')
      assert_response :success
      body = JSON.parse(response.body)
      assert body['success']
      assert_equal 'Anne-Marie', body.dig('data', 'in_game_name')
      assert_equal 'Anne-Marie', stored_name
    end

    test 'an apostrophe and accents save, decomposed input stored as NFC' do
      patch_name("O'Ne#{COMBINING_ACUTE}ill")
      assert_response :success
      assert_equal "O'Néill", JSON.parse(response.body).dig('data', 'in_game_name')
    end

    test 'a right-to-left override is refused with an error, not a 500' do
      patch_name('Anne')
      patch_name("a#{RLO}b")
      assert_response :unprocessable_entity
      body = JSON.parse(response.body)
      assert_not body['success']
      assert_match(/letters \(accents included\)/, body['error'])
      assert_equal 'Anne', stored_name
    end

    # Rack usually answers 400 for a bad byte sequence before the model sees it, so the
    # model's scrub is covered by the model test; here we only need "not a 500".
    test 'invalid UTF-8 never reaches the name and is not a 500' do
      patch_name('Anne')
      patch_name("a\xFFb".dup.force_encoding('UTF-8'))
      assert_includes [400, 422], response.status
      assert_equal 'Anne', stored_name
    end

    # A JSON body, so null, arrays and hashes arrive as such (a form post would flatten them)
    def patch_json(body)
      acting_as(@player) do
        patch configuration_url, params: body, as: :json, headers: { 'Accept' => 'application/json' }
      end
    end

    test 'a null name is refused with 422 and the name is unchanged' do
      patch_name('Anne')
      patch_json(player_preference: { in_game_name: nil })
      assert_response :unprocessable_entity
      assert_equal 'Anne', stored_name
    end

    test 'an array name is dropped by strong parameters: 200, name unchanged, no 500' do
      patch_name('Anne')
      patch_json(player_preference: { in_game_name: ['a'] })
      assert_response :success
      assert_equal 'Anne', stored_name
    end

    test 'a hash name is dropped by strong parameters: 200, name unchanged, no 500' do
      patch_name('Anne')
      patch_json(player_preference: { in_game_name: { a: 'b' } })
      assert_response :success
      assert_equal 'Anne', stored_name
    end

    test 'a player_preference that is a plain string is a 400, not a 500' do
      patch_name('Anne')
      patch_json(player_preference: 'x')
      assert_response :bad_request
      assert_equal 'Anne', stored_name
    end

    test 'the HTML form shows the refusal escaped' do
      patch_name('<script>alert(1)</script>', accept: 'text/html')
      assert_response :unprocessable_entity
      assert_not_includes response.body, '<script>alert(1)</script>'
    end
  end
end
