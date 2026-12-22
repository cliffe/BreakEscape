require 'test_helper'
require_relative '../../support/access_model_scenario'
require_relative '../../support/ops_log_assertions'

module BreakEscape
  # Authored ops-log event rows, the route (PLAN_V section 2.2, tests 5.2): POST /games/:id/log_row.
  # Every request posts `as: :json`, so Rails wraps the body under `game` as a browser request is.
  # Test-only scenario data on the shared access scenario; no game rows.
  class LogRowTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include OpsLogAssertions

    T0 = 1_763_550_000_000
    EVENT = { 'id' => 'e1', 'event' => 'badge_swipe', 'as' => 'gary', 'where' => { 'kind' => 'door', 'id' => 'records' }, 'result' => 'ok' }.freeze
    NOT_FOUND = { 'success' => false, 'reason' => 'not_found' }.freeze
    INVALID = { 'success' => false, 'reason' => 'invalid' }.freeze

    def sources
      { 'closet_door' => { 'title' => 'Closet door log', 'events' => ['badge_swipe'],
                           'seedRows' => [{ 'id' => 's1', 'at' => '09:00', 'event' => 'badge_swipe', 'result' => 'ok' }],
                           'eventRows' => [EVENT, EVENT.merge('id' => 'e2', 'as' => 'len')] } }
    end

    def reader
      { 'id' => 'closet_reader', 'type' => 'ops_log_terminal', 'name' => 'Door log', 'minigameData' => { 'logSource' => 'closet_door' } }
    end

    def build(logs = sources, player: break_escape_demo_users(:test_user))
      data = AccessModelScenario.routes_scenario
      data['logSources'] = logs if logs
      data['rooms']['lobby']['objects'] = Array(data['rooms']['lobby']['objects']) + [reader]
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: player, scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'opsLogClockAt' => T0 })
    end

    def fire(body, **opts)
      post "/break_escape/games/#{@game.id}/log_row", params: body, as: :json, **opts
      response.parsed_body
    end

    def row_of(source = 'closet_door', row = 'e1')
      { log_source: source, row: row }
    end

    def state
      Game.find(@game.id).player_state
    end

    test 'a declared row is stored once; a repeat answers stored false with no save' do
      build
      assert_equal({ 'success' => true, 'stored' => true }, fire(row_of))
      assert_response :success
      assert_equal 'no-store', response.headers['Cache-Control']
      assert_equal %w[closet_door:e1], state['opsLogFired']
      stamp = Game.find(@game.id).updated_at
      assert_equal({ 'success' => true, 'stored' => false }, fire(row_of))
      assert_response :success
      assert_equal stamp, Game.find(@game.id).updated_at
      assert_equal 1, state['opsLog']['closet_door'].size
      assert_ops_log_holds_no_secret(Game.find(@game.id))
    end

    test 'the reader shows the row with the NPC name, and nothing stored' do
      build
      fire(row_of)
      get "/break_escape/games/#{@game.id}/log_rows", params: { object_id: 'closet_reader' }, as: :json
      assert_response :success, response.body
      rows = response.parsed_body['rows']
      assert_equal 2, rows.size, 'the seed row and the event row'
      played = rows.last
      assert_equal 'Gary Whitlock', played['as']
      assert_equal %w[as detail elapsedMs event id result where], played.keys.sort
      assert_kind_of Integer, played['elapsedMs']
      %w[seq serverMs ev opsLogFired eventRows e1].each { |key| assert_not_includes response.body, "\"#{key}\"", key }
      assert_not_includes response.body, 'closet_door:e1'
    end

    test 'an extra body key and the wrapped game hash are ignored' do
      build
      fire(row_of.merge(extra: 'x', game: { log_source: 'nope', row: 'e9' }))
      assert_response :success
      assert_equal({ 'success' => true, 'stored' => true }, response.parsed_body)
      assert_equal %w[closet_door:e1], state['opsLogFired']
    end

    test 'a malformed request is 400 invalid and takes no save' do
      build
      stamp = Game.find(@game.id).updated_at
      bad = [
        {}, { log_source: 'closet_door' }, { row: 'e1' },
        { log_source: %w[closet_door], row: 'e1' }, { log_source: { a: 1 }, row: 'e1' }, { log_source: 5, row: 'e1' }, { log_source: nil, row: 'e1' },
        { log_source: 'closet_door', row: %w[e1] }, { log_source: 'closet_door', row: { a: 1 } }, { log_source: 'closet_door', row: 1 }, { log_source: 'closet_door', row: nil },
        { log_source: 'x' * 41, row: 'e1' }, { log_source: 'closet_door', row: 'e' + '1' * 4000 },
        { log_source: 'closet_door', row: 's1' }, { log_source: 'closet_door', row: 's1x' }, { log_source: 'closet_door', row: 'e1; drop' },
        { log_source: 'closet_door', row: '<script>' }, { log_source: 'closet_door', row: "e1\u0000\n" }, { log_source: "closet_door\n", row: 'e1' },
        { log_source: 'Closet_Door', row: 'e1' }, { log_source: '../closet', row: 'e1' }, { log_source: 'closet_door', row: 'e1234' }
      ]
      bad.each do |body|
        assert_equal INVALID, fire(body), body.inspect
        assert_response :bad_request, body.inspect
        assert_equal 'no-store', response.headers['Cache-Control']
      end
      assert_equal stamp, Game.find(@game.id).updated_at
      assert_nil state['opsLogFired']
    end

    test 'values in the query string only are not read' do
      build
      post "/break_escape/games/#{@game.id}/log_row?log_source=closet_door&row=e1", as: :json
      assert_response :bad_request
      assert_nil state['opsLogFired']
    end

    test 'one 404 for no logSources, an undeclared source and a missing event row' do
      build(nil)
      assert_equal NOT_FOUND, fire(row_of)
      assert_response :not_found
      build
      [row_of('nope'), row_of('closet_door', 'e9'), row_of('closet_door', 'e21')].each do |body|
        assert_equal NOT_FOUND, fire(body), body.inspect
        assert_response :not_found
      end
      assert_nil state['opsLogFired']
    end

    test 'a declared row that cannot be written is 422 not_written, with nothing recorded' do
      build(sources.tap { |s| s['closet_door']['eventRows'][0] = EVENT.merge('as' => 'nobody') })
      OpsLog.with_guard(false) do
        assert_equal({ 'success' => false, 'reason' => 'not_written' }, fire(row_of))
        assert_response :unprocessable_entity
      end
      assert_nil state['opsLogFired']
      assert_nil state['opsLog']
    end

    test 'with the guard on, a declared row that cannot be written is 422 not 500 and writes nothing' do
      build(sources.tap { |s| s['closet_door']['eventRows'][0] = EVENT.merge('as' => 'nobody') })
      OpsLog.with_guard(true) do
        assert_equal({ 'success' => false, 'reason' => 'not_written' }, fire(row_of))
        assert_response :unprocessable_entity
      end
      assert_nil state['opsLogFired']
      assert_nil state['opsLog']
    end

    test "another player's game is refused and writes nothing" do
      build(sources, player: break_escape_demo_users(:other_user))
      fire(row_of)
      assert_not response.successful?
      assert_nil state['opsLogFired']
      assert_nil state['opsLog']
    end

    test 'the changed player_state keys are a subset of the server-only opsLog keys' do
      build
      before = state
      fire(row_of)
      after = state
      changed = (before.keys | after.keys).reject { |k| before[k] == after[k] }
      assert_equal %w[opsLog opsLogFired opsLogSeq], (changed - %w[opsLogClockAt]).sort
    end

    test 'the bootstrap and a sync never carry the fired list, the marker or the event rows' do
      build
      fire(row_of)
      get "/break_escape/games/#{@game.id}/scenario", as: :json
      assert_response :success
      %w[opsLogFired eventRows opsLog closet_door:e1 "ev"].each { |text| assert_not_includes response.body, text, text }
      put "/break_escape/games/#{@game.id}/sync_state", params: { playerState: { opsLogFired: %w[closet_door:e2], opsLog: {} } }, as: :json
      assert_not_includes response.body, 'opsLogFired'
      assert_equal %w[closet_door:e1], state['opsLogFired'], 'a client cannot write the fired list'
    end

    test 'two posts of the same row store one row' do
      build
      first = fire(row_of)
      second = fire(row_of)
      assert_equal [true, false], [first['stored'], second['stored']]
      assert_equal 1, state['opsLog']['closet_door'].size
    end
  end
end
