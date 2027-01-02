require 'test_helper'
require 'minitest/mock'
require_relative '../../support/room_preview_scenario'

module BreakEscape
  # Room preload slice S1: GET /games/:id/room/:room_id?preview=1 (ROOM_PRELOAD_PLAN 3.2, R3 M1/m4).
  class RoomPreviewTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SECRETS = %w[SAFE_TEXT_SECRET AUTHOR_NOTE_SECRET STORE_TEXT_SECRET BEYOND_TEXT_SECRET STEPPER_TEXT_SECRET KEYSTEP_TEXT_SECRET 4821].freeze

    def build(opt_in: true, unlocked: %w[office], state: {}, scenario: nil)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario || RoomPreviewScenario.chain(opt_in: opt_in, ward: state.key?('npcRouteRooms')),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => unlocked }.merge(state)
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
      %w[store beyond stepper keystep].each do |room|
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

    test 'the override is not honoured in production: the refusal is today body, with a positive control' do
      game = build(opt_in: false)
      preview(game, 'annexe', preload: 1)
      assert_response :success, 'control: the same request unstubbed outside production previews'
      assert_equal true, JSON.parse(response.body)['preview']

      before = snapshot(game)
      Rails.stub(:env, ActiveSupport::StringInquirer.new('production')) do
        preview(game, 'annexe', preload: 1)
      end
      assert_response :forbidden
      refusal = response.body
      refute_includes refusal, 'preview'
      get room_game_url(game, room_id: 'annexe'), as: :json
      assert_equal response.body, refusal, 'the same refusal body as a normal GET'
      assert_equal before, snapshot(game)
    end

    test 'production plus preload=1 on a reached room of an opted-out mission is 403 and records no encounter' do
      game = build(opt_in: false, unlocked: %w[office corridor annexe])
      before = snapshot(game)
      preview(game, 'annexe', preload: 1)
      assert_response :success, 'control: outside production the override previews the reached room'
      assert_equal true, JSON.parse(response.body)['preview']
      assert_equal before, snapshot(game)

      Rails.stub(:env, ActiveSupport::StringInquirer.new('production')) do
        preview(game, 'annexe', preload: 1)
      end
      assert_response :forbidden
      assert_equal before, snapshot(game)
      assert_equal [], Array(game.player_state['encounteredNPCs']), 'the writing GET never ran'
    end

    test 'preview=1 never falls through to the writing GET: an unlocked room with an unmet NPC on an opted-out scenario' do
      game = build(opt_in: false, unlocked: %w[office corridor annexe])
      before = snapshot(game)
      assert_equal [], Array(before[0]['encounteredNPCs'])
      %w[annexe office].each do |room|
        preview(game, room)
        assert_response :forbidden, room
        refute JSON.parse(response.body).key?('preview'), room
      end
      assert_equal before, snapshot(game)
      assert_equal [], Array(game.player_state['encounteredNPCs'])
      # the unflagged GET of the same room still serves and records, as today
      get room_game_url(game, room_id: 'annexe'), as: :json
      assert_response :success
      assert_includes game.reload.player_state['encounteredNPCs'], 'lee'
    end

    test 'a locked room with a real secondStep is 403 for preview; once reached it previews and writes nothing' do
      game = build
      before = snapshot(game)
      preview(game, 'keystep')
      assert_response :forbidden, 'unreached: a locked step room is not previewable'
      assert_equal before, snapshot(game)

      reached = build(unlocked: %w[office corridor keystep])
      before = snapshot(reached)
      preview(reached, 'keystep')
      assert_response :success, 'a reached step room is served today, so its preview is allowed'
      assert_equal true, JSON.parse(response.body)['preview']
      assert_equal before, snapshot(reached)
      assert_equal [], Array(reached.player_state['encounteredNPCs'])
    end

    test 'a reached lockless secondStep room: preview=1 answers a preview, never the writing GET' do
      game = build(unlocked: %w[office corridor stepper])
      before = snapshot(game)
      preview(game, 'stepper')
      assert_response :success
      assert_equal true, JSON.parse(response.body)['preview']
      assert_equal before, snapshot(game)
    end

    test 'a route room previews with routeRoom true and promoted false, and writes nothing' do
      game = build(unlocked: %w[office], state: { 'npcRouteRooms' => %w[ward] })
      before = snapshot(game)
      preview(game, 'ward')
      assert_response :success
      body = JSON.parse(response.body)
      assert_equal true, body['preview']
      assert_equal true, body['routeRoom']
      assert_equal false, body['promoted']
      assert_equal before, snapshot(game)
      refute_includes game.player_state['unlockedRooms'], 'ward'
    end

    test 'a previewed NPC with an account has no tile on a known picker until met' do
      scenario = RoomPreviewScenario.with_login_picker(RoomPreviewScenario.chain)
      game = build(scenario: scenario)
      preview(game, 'corridor')
      assert_response :success
      pc = JSON.parse(response.body).dig('room', 'objects').find { |o| o['id'] == 'corridor_pc' }
      assert_equal [], pc['loginAccounts'], 'an unmet NPC has no tile'
      preview(game, 'annexe')
      assert_equal [], Array(game.reload.player_state['encounteredNPCs']), 'previewing the NPC does not meet him'
      preview(game, 'corridor')
      assert_equal [], JSON.parse(response.body).dig('room', 'objects').find { |o| o['id'] == 'corridor_pc' }['loginAccounts']

      met = build(scenario: scenario, state: { 'encounteredNPCs' => %w[lee] })
      preview(met, 'corridor')
      tiles = JSON.parse(response.body).dig('room', 'objects').find { |o| o['id'] == 'corridor_pc' }['loginAccounts']
      assert_equal %w[lee_l], tiles.map { |t| t['username'] }, 'control: a met NPC does have a tile'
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

    test 'outdoor doorway: the next outdoor area answers as a preview and writes nothing' do
      game = build(unlocked: %w[quay], scenario: RoomPreviewScenario.outdoor)
      before = snapshot(game)
      preview(game, 'slip')
      assert_response :success
      body = JSON.parse(response.body)
      assert_equal true, body['preview']
      assert_equal false, body['promoted']
      assert_includes JSON.generate(body['room']), '"sam"'
      assert_equal before, snapshot(game)
      assert_equal [], Array(game.player_state['encounteredNPCs'])
      refute_includes game.player_state['unlockedRooms'], 'slip'
    end

    test 'outdoor doorway: locked, indoor and two-doorways-away rooms are forbidden' do
      game = build(unlocked: %w[quay], scenario: RoomPreviewScenario.outdoor)
      before = snapshot(game)
      %w[shed store stairs].each do |room|
        preview(game, room)
        assert_response :forbidden, room
      end
      assert_equal before, snapshot(game)
    end

    test 'outdoor doorway: forbidden without the setting' do
      game = build(unlocked: %w[quay], scenario: RoomPreviewScenario.outdoor(opt_in: false))
      preview(game, 'slip')
      assert_response :forbidden
    end

    test 'outdoor doorway: answers exactly what the roomPreload preview answers, with no locked contents' do
      game = build(unlocked: %w[quay], scenario: RoomPreviewScenario.outdoor)
      preview(game, 'slip')
      assert_response :success
      doorway = JSON.parse(response.body)
      safe = doorway.dig('room', 'objects').find { |o| o['id'] == 'slip_safe' }
      refute safe.key?('contents'), 'locked contents never ship'
      refute safe.key?('requires')
      refute_includes response.body, 'SLIP_TEXT_SECRET'

      scenario = RoomPreviewScenario.outdoor(opt_in: false).merge('roomPreload' => true)
      preloading = build(unlocked: %w[quay], scenario: scenario)
      preview(preloading, 'slip')
      assert_response :success
      assert_equal JSON.parse(response.body), doorway
    end

    test 'outdoor doorway: promoted is true for a target already unlocked' do
      game = build(unlocked: %w[quay slip], scenario: RoomPreviewScenario.outdoor)
      preview(game, 'slip')
      assert_response :success
      assert_equal true, JSON.parse(response.body)['promoted']
    end

    test 'outdoor doorway: a refusal in a run of previews writes nothing' do
      game = build(unlocked: %w[quay], scenario: RoomPreviewScenario.outdoor)
      before = snapshot(game)
      { 'slip' => :success, 'stairs' => :forbidden }.to_a.push(['slip', :success]).each do |room, status|
        preview(game, room)
        assert_response status, room
      end
      assert_equal before, snapshot(game)
    end

    test 'outdoor doorway: the setting opens no plain GET' do
      game = build(unlocked: %w[quay], scenario: RoomPreviewScenario.outdoor)
      get room_game_url(game, room_id: 'slip'), as: :json
      assert_response :forbidden
    end

    # Somebody from an unopened area walks out to the player (systems/room-wake.js meet): the give is
    # refused until the client sends the home area's first-entry handshake
    test 'outdoor walk-out: a give is refused, then accepted after the home area handshake' do
      scenario = RoomPreviewScenario.outdoor
      note = { 'type' => 'notes', 'id' => 'sam_note', 'name' => 'Sam Note', 'takeable' => true }
      scenario['rooms']['slip']['npcs'][0]['itemsHeld'] = [note]
      game = build(unlocked: %w[quay], scenario: scenario)
      give = { action_type: 'add', item: note, source_npc_id: 'sam' }

      post inventory_game_url(game), params: give, as: :json
      refute JSON.parse(response.body)['success'], response.body
      assert_equal [], Array(game.reload.player_state['encounteredNPCs'])

      post unlock_game_url(game), params: { targetType: 'door', targetId: 'slip', method: 'unlocked' }, as: :json
      assert_response :success, response.body
      assert_includes game.reload.player_state['encounteredNPCs'], 'sam'

      post inventory_game_url(game), params: give, as: :json
      assert_response :success, response.body
      assert_equal true, JSON.parse(response.body)['success']
    end
  end
end
