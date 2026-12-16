require 'test_helper'
require_relative '../../support/access_model_scenario'

module BreakEscape
  # pc-return D2: a locked archive on a desktop that the player opened is listed open on the
  # next visit (locked false, still no contents), so the reopened desktop does not ask for its
  # PIN or password again. Until then it is listed locked, and a sign-in PC never opens this way.
  class DesktopOpenedArchiveTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def build
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: AccessModelScenario.routes_scenario,
        player_state: { 'currentRoom' => 'finance', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[jake dana] }
      )
      post login_game_url(@game), params: { pc_id: 'jake_pc', username: 'jbrooks', password: AccessModelScenario::JAKE_PASSWORD }, as: :json
      assert_response :success, response.body
    end

    def desktop_item(id)
      get "/break_escape/games/#{@game.id}/container/jake_pc", as: :json
      assert_response :success
      response.parsed_body['contents'].find { |c| c['id'] == id }
    end

    test 'an archive is listed locked until it is opened, then listed open without its contents' do
      build
      assert_equal true, desktop_item('jake_archive')['locked']

      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'jake_archive', method: 'password', attempt: 'zip-pass' }, as: :json
      assert_response :success, response.body

      archive = desktop_item('jake_archive')
      assert_equal false, archive['locked'], 'the reopened desktop must not lock the archive again'
      assert_equal true, archive['hasContents']
      refute archive.key?('contents'), 'contents still come from GET /container for the archive'
      refute archive.key?('requires')
    end

    test 'a wrong password leaves the archive listed locked' do
      build
      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'jake_archive', method: 'password', attempt: 'not-it' }, as: :json
      assert_equal true, desktop_item('jake_archive')['locked']
    end

    # ---- access rights (pc-return fix 5) ------------------------------------------------

    # Fails if mark_opened_nested_item! read anything but this game's own unlockedObjects
    # (a shared or global record would flip the listing here).
    test 'an archive another game of the same player unlocked is still listed locked here' do
      build
      other = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: AccessModelScenario.routes_scenario,
        player_state: { 'currentRoom' => 'finance', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[jake dana] }
      )
      post login_game_url(other), params: { pc_id: 'jake_pc', username: 'jbrooks', password: AccessModelScenario::JAKE_PASSWORD }, as: :json
      assert_response :success, response.body
      post unlock_game_url(other), params: { targetType: 'object', targetId: 'jake_archive', method: 'password', attempt: 'zip-pass' }, as: :json
      assert_response :success, response.body
      assert_includes other.reload.player_state['unlockedObjects'], 'jake_archive'

      assert_equal true, desktop_item('jake_archive')['locked']
      get "/break_escape/games/#{@game.id}/container/jake_archive", as: :json
      assert_response :forbidden
    end

    # Fails if the 'login' lockType guard in mark_opened_nested_item! were removed: the nested
    # sign-in PC would be listed open from unlockedObjects alone.
    test 'a nested sign-in PC id in unlockedObjects stays listed locked' do
      data = AccessModelScenario.routes_scenario
      data['accountProfiles']['jake_files']['contents'] << {
        'id' => 'nested_login_pc', 'type' => 'pc', 'name' => 'Nested PC', 'locked' => true, 'lockType' => 'login'
      }
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: data,
        player_state: { 'currentRoom' => 'finance', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[jake dana],
                        'unlockedObjects' => %w[nested_login_pc] }
      )
      post login_game_url(@game), params: { pc_id: 'jake_pc', username: 'jbrooks', password: AccessModelScenario::JAKE_PASSWORD }, as: :json
      assert_response :success, response.body

      assert_equal true, desktop_item('nested_login_pc')['locked']
    end

    # Guards the /container check itself: the listing helper never opens anything.
    test 'GET /container for the archive is refused before it is unlocked, whatever the listing says' do
      build
      get "/break_escape/games/#{@game.id}/container/jake_archive", as: :json
      assert_response :forbidden
      assert_equal true, desktop_item('jake_archive')['locked']
      get "/break_escape/games/#{@game.id}/container/jake_archive", as: :json
      assert_response :forbidden
      refute_includes response.body, AccessModelScenario::INNER_MARKER
    end

    # Fails if the Pundit authorize call on #container were removed.
    test "a non-owner cannot read the owner's desktop or archive, even with a session and the archive open" do
      owner_game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:other_user),
        scenario: AccessModelScenario.routes_scenario,
        player_state: { 'currentRoom' => 'finance', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[jake dana],
                        'unlockedObjects' => %w[jake_archive],
                        'sessions' => { 'jake_pc' => { 'id' => 'jake', 'via' => 'password' } } }
      )
      %w[jake_pc jake_archive].each do |id|
        get "/break_escape/games/#{owner_game.id}/container/#{id}", as: :json
        refute_equal 200, response.status, id
        refute_includes response.body, AccessModelScenario::INNER_MARKER
        refute_includes response.body, 'jake_archive' if id == 'jake_pc'
      end
    end

    # A folder served through the scoped (profile) branch of #container is marked the same way:
    # locked until a server-checked unlock, then listed open without its contents.
    test 'a locked archive nested in a profile folder is listed locked, then open after its unlock' do
      data = AccessModelScenario.routes_scenario
      data['accountProfiles']['jake_files']['contents'][1]['contents'] << {
        'id' => 'jake_deep', 'type' => 'safe', 'name' => 'Deep archive', 'locked' => true,
        'lockType' => 'password', 'requires' => 'deep-pass',
        'contents' => [{ 'id' => 'deep_inner', 'type' => 'text_file', 'name' => 'Deep.txt', 'takeable' => true, 'text' => 'deep' }]
      }
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: data,
        player_state: { 'currentRoom' => 'finance', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[jake dana] }
      )
      post login_game_url(@game), params: { pc_id: 'jake_pc', username: 'jbrooks', password: AccessModelScenario::JAKE_PASSWORD }, as: :json
      assert_response :success, response.body
      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'jake_archive', method: 'password', attempt: 'zip-pass' }, as: :json
      assert_response :success, response.body

      folder_item = lambda do
        get "/break_escape/games/#{@game.id}/container/jake_archive", as: :json
        assert_response :success, response.body
        response.parsed_body['contents'].find { |c| c['id'] == 'jake_deep' }
      end
      deep = folder_item.call
      assert_equal true, deep['locked']
      refute deep.key?('contents')

      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'jake_deep', method: 'password', attempt: 'not-it' }, as: :json
      assert_equal true, folder_item.call['locked']

      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'jake_deep', method: 'password', attempt: 'deep-pass' }, as: :json
      assert_response :success, response.body
      deep = folder_item.call
      assert_equal false, deep['locked']
      refute deep.key?('contents')
    end
  end
end
