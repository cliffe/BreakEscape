require 'test_helper'
require 'minitest/mock'
require_relative '../../support/room_preview_scenario'

module BreakEscape
  # Room preload slice S1: GET /games/:id/room/:room_id?preview=1 (ROOM_PRELOAD_PLAN 3.2, R3 M1/m4).
  class RoomPreviewTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SECRETS = %w[SAFE_TEXT_SECRET AUTHOR_NOTE_SECRET STORE_TEXT_SECRET BEYOND_TEXT_SECRET STEPPER_TEXT_SECRET 4821].freeze

    def build(opt_in: true, unlocked: %w[office])
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: RoomPreviewScenario.chain(opt_in: opt_in),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => unlocked }
      )
    end

    def preview(game, room, extra = {})
      get room_game_url(game, room_id: room), params: { preview: 1 }.merge(extra), as: :json
    end

    def snapshot(game)
      game.reload
      [game.player_state.deep_dup, game.updated_at, game.has_progress?]
    end

    test 'a previewable room answers 200 with preview true, promoted false and the room' do
      game = build
      preview(game, 'corridor')
      assert_response :success
      body = JSON.parse(response.body)
      assert_equal true, body['preview']
      assert_equal false, body['promoted']
      assert_equal 'corridor', body['room_id']
      assert_includes JSON.generate(body['room']), 'CORRIDOR_TEXT_OK'
    end

    test 'promoted is derived per call: true for the start room and for a room already unlocked' do
      game = build(unlocked: %w[office corridor])
      preview(game, 'office')
      assert_equal true, JSON.parse(response.body)['promoted']
      preview(game, 'corridor')
      assert_equal true, JSON.parse(response.body)['promoted']
      preview(game, 'annexe')
      assert_equal false, JSON.parse(response.body)['promoted']
    end

    test 'the preview GET writes nothing: unlockedRooms, encounteredNPCs, has_progress? and updated_at stay' do
      game = build
      before = snapshot(game)
      assert_equal [], Array(before[0]['encounteredNPCs'])
      %w[corridor annexe far].each do |room|
        preview(game, room)
        assert_response :success, room
      end
      assert_equal before, snapshot(game)
      refute_includes game.player_state['unlockedRooms'], 'annexe'
      assert_equal [], Array(game.player_state['encounteredNPCs'])
      refute game.has_progress?
    end

    test 'exact exposure: ids and text present, nothing locked, secret or authored-as-note ships' do
      game = build
      preview(game, 'corridor')
      preview(game, 'annexe')
      assert_response :success
      json = response.body
      assert_includes json, 'ANNEXE_TEXT_OK'
      assert_includes json, 'annexe_log'
      assert_includes json, '"lee"'
      SECRETS.each { |s| refute_includes json, s, "#{s} must not ship" }
      refute_includes json, 'acct_only', 'an account-only NPC never ships'
      corridor = JSON.parse((preview(game, 'corridor'); response.body))
      safe = corridor.dig('room', 'objects').find { |o| o['id'] == 'corridor_safe' }
      refute safe.key?('requires'), 'a lock requirement never ships'
      refute_includes JSON.generate(safe), 'SAFE_TEXT_SECRET', 'locked contents never ship'
    end

    test 'multi-hop exposure (accepted risk): the third lockless room answers before the second was touched' do
      game = build
      preview(game, 'far')
      assert_response :success
      json = response.body
      assert_includes json, 'FAR_TEXT_OK'
      assert_includes json, 'far_poster'
      assert_includes json, '"fay"'
      SECRETS.each { |s| refute_includes json, s }
      assert_equal [], Array(game.reload.player_state['encounteredNPCs'])
    end

    test 'locked, secondStep and the room behind a lock are 403, with the same body as today' do
      game = build
      %w[store beyond stepper].each do |room|
        preview(game, room)
        assert_response :forbidden, room
        preview_body = response.body
        get room_game_url(game, room_id: room), as: :json
        assert_response :forbidden, room
        assert_equal response.body, preview_body, "#{room}: the refusal body is today's"
      end
    end

    test 'the preview payload equals the normal answer for the same room' do
      game = build
      preview(game, 'annexe')
      previewed = JSON.parse(response.body)['room']
      twin = build
      %w[corridor annexe].each do |room| # the handshake chain a walk would send
        post unlock_game_url(twin), params: { targetType: 'door', targetId: room, method: 'unlocked' }, as: :json
        assert_response :success
      end
      get room_game_url(twin, room_id: 'annexe'), as: :json
      assert_response :success
      assert_equal JSON.parse(response.body)['room'], previewed
    end

    test 'default off: a scenario without roomPreload gets today 403 and no preview, whatever the param' do
      game = build(opt_in: false)
      before = snapshot(game)
      %w[corridor annexe far].each do |room|
        preview(game, room)
        assert_response :forbidden, room
        get room_game_url(game, room_id: room), as: :json
        assert_response :forbidden, room
      end
      assert_equal before, snapshot(game)
    end

    test 'the non-production ?preload=1 override previews an opted-out scenario, and writes nothing' do
      game = build(opt_in: false)
      before = snapshot(game)
      preview(game, 'annexe', preload: 1)
      assert_response :success
      assert_equal true, JSON.parse(response.body)['preview']
      assert_equal before, snapshot(game)
      preview(game, 'store', preload: 1)
      assert_response :forbidden, 'the override never opens a locked room'
    end

    test 'the override is not honoured in production' do
      game = build(opt_in: false)
      Rails.stub(:env, ActiveSupport::StringInquirer.new('production')) do
        preview(game, 'annexe', preload: 1)
      end
      assert_response :forbidden
    end

    test 'a normal GET is unchanged: no preview key, and an unreached room is still 403' do
      game = build
      get room_game_url(game, room_id: 'office'), as: :json
      assert_response :success
      refute JSON.parse(response.body).key?('preview')
      get room_game_url(game, room_id: 'corridor'), as: :json
      assert_response :forbidden
    end

    test 'preview of a reached room is allowed and records no encounter' do
      game = build(unlocked: %w[office corridor annexe])
      preview(game, 'annexe')
      assert_response :success
      assert_equal [], Array(game.reload.player_state['encounteredNPCs'])
    end
  end
end
