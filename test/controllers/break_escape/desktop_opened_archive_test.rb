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
  end
end
