require 'test_helper'

module BreakEscape
  # The keylogger recipe on a password PC whose owner has no account, run against the real
  # test_plain_pc_keylogger mission data (docs/ACCESS_AND_NETWORKS.md, "Keylogger on a password
  # PC"). One thing is added to the data here: a second password PC, to ask what it is told.
  class PlainPcKeyloggerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    TARGET = 'rowan_pc_password'.freeze

    setup do
      # The game page sends a player with no chosen character to the picker
      PlayerPreference.find_or_initialize_by(player: break_escape_demo_users(:test_user))
                      .update!(selected_sprite: 'female_hacker_hood_v2', in_game_name: 'Tester')
      @scenario = Mission.new(name: 'test_plain_pc_keylogger').generate_scenario_data
      @password = @scenario['rooms']['office']['objects'].find { |o| o['id'] == 'rowan_pc' }['requires']
      @scenario['rooms']['office']['objects'] <<
        { 'id' => 'other_pc', 'type' => 'pc', 'name' => 'Other PC', 'locked' => true, 'lockType' => 'password',
          'requires' => 'Test-Other-Value-9', 'position' => { 'x' => 2, 'y' => 3 } }
      @game = new_game
    end

    def new_game
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: @scenario,
                         player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'] })
    end

    def plant
      post inventory_game_url(@game), params: { action_type: 'remove', item: { id: 'kit_logger' },
                                                used_on: 'rowan_keyboard' }, as: :json
      assert_response :success, response.body
      assert_includes @game.reload.player_state['plantedItems'].to_json, 'rowan_keyboard'
    end

    def claim
      put sync_state_game_url(@game), params: { captures: [{ 'targetId' => TARGET, 'kind' => 'credential' }] },
                                      as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def secret
      get "/break_escape/games/#{@game.id}/capture_secrets", as: :json
      assert_response :success
      response.parsed_body['secrets'][TARGET]
    end

    def list(target = 'rowan_pc', game = @game)
      get captured_passwords_game_url(game), params: { screen: 'password', target: target, type: 'object', hints: '1' }
      assert_response :success
      response.parsed_body
    end

    def listed(target = 'rowan_pc', game = @game)
      list(target, game)['rows'].map { |r| r['value'] }
    end

    # Everything the page is given without opening anything: the game page, the bootstrap, the
    # room's objects and the two password reads.
    def assert_password_not_served(label)
      [game_url(@game), scenario_game_url(@game), room_game_url(@game, room_id: 'office'),
       "/break_escape/games/#{@game.id}/capture_secrets",
       captured_passwords_game_url(@game, screen: 'password', target: 'rowan_pc', type: 'object', hints: '1')].each do |url|
        get url
        assert_response :success, "#{label}: #{url}"
        i = response.body.index(@password)
        assert_nil i, "#{label}: #{url} ...#{response.body[[i.to_i - 300, 0].max, 340]}"
      end
    end

    def try_to_open(object_id, attempt)
      post unlock_game_url(@game), params: { targetType: 'object', targetId: object_id, method: 'password',
                                             attempt: attempt }, as: :json
      response
    end

    def opened?(object_id)
      @game.reload.player_state['unlockedObjects'].to_a.include?(object_id)
    end

    test 'the password is in none of the page data before the catch' do
      assert_password_not_served('fresh game')
    end

    test 'the plant alone gives nothing: the catch has to be claimed' do
      plant
      assert_nil secret
      assert_password_not_served('planted, owner not back')
    end

    test 'a claim without the plant gives no password' do
      claim
      assert_nil secret
      assert_empty listed
      assert_equal false, list['available']
      assert_password_not_served('claimed, never planted')
    end

    test 'planted then caught: served, listed for the PC, still there after a reload, and it opens the PC' do
      plant
      body = claim
      assert_equal 'rowan.ashby', body.dig('captures', TARGET, 'address')
      refute_includes response.body, @password, 'the sync answer records the catch without the value'

      assert_equal @password, secret
      rows = list['rows']
      assert_equal [[@password, 'captured']], rows.map { |r| [r['value'], r['source']] }
      assert_equal true, list['available']

      # A reload: a new session, the bootstrap again, then the same reads
      reset!
      get scenario_game_url(@game), as: :json
      assert_response :success
      assert_equal 'rowan.ashby', response.parsed_body.dig('captures', TARGET, 'address')
      assert_equal @password, secret
      assert_equal [@password], listed

      try_to_open('rowan_pc', listed.first)
      assert_response :success, response.body
      assert opened?('rowan_pc')
    end

    # The list's rows are what the player holds, for the whole game: the same rows show at every
    # password screen. What is per PC is `available`, and the lock itself.
    test 'another PC is not told the password fits, and does not open with it' do
      plant
      claim
      other = list('other_pc')
      assert_equal false, other['available']
      try_to_open('other_pc', @password)
      refute opened?('other_pc')
    end

    test 'another game never lists it' do
      plant
      claim
      assert_equal [@password], listed
      other = new_game
      assert_empty listed('rowan_pc', other)
    end
  end
end
