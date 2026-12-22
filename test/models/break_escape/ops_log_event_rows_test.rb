require 'test_helper'
require_relative '../../support/access_model_scenario'
require_relative '../../support/ops_log_assertions'

module BreakEscape
  # Authored ops-log event rows (PLAN_V section 2.1, tests 5.1): fire_event_row!, the only: and
  # event_row: keywords, the merge skip both ways, eviction and the server-only `ev` marker.
  # Test-only scenario data on the shared access scenario; no game rows.
  class OpsLogEventRowsTest < ActiveSupport::TestCase
    include OpsLogAssertions

    T0 = 1_763_550_000_000
    DOOR = { kind: 'door', id: 'records' }.freeze
    EVENT = { 'id' => 'e1', 'event' => 'badge_swipe', 'as' => 'gary', 'where' => { 'kind' => 'door', 'id' => 'records' }, 'result' => 'ok' }.freeze

    def sources(rows = [EVENT], extra: {})
      {
        'closet_door' => { 'title' => 'Closet door log', 'events' => ['badge_swipe'], 'eventRows' => rows }.merge(extra),
        'other_log' => { 'title' => 'Other log', 'events' => ['badge_swipe'] }
      }
    end

    def build(logs = sources)
      game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                scenario: AccessModelScenario.routes_scenario.merge('logSources' => logs),
                                player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'opsLogClockAt' => T0 })
      game
    end

    def swipe(game, as: 'gary')
      game.write_log_row!('badge_swipe', as: { npc: as }, where: DOOR, result: 'ok')
    end

    def rows(game, source = 'closet_door')
      game.player_state.dig('opsLog', source) || []
    end

    test 'an event row is stored once, noted in opsLogFired, and a repeat is :known with no write' do
      game = build
      OpsLog.with_clock(T0 + 4_000) { assert_equal :stored, game.fire_event_row!('closet_door', 'e1') }
      assert_equal %w[closet_door:e1], game.player_state['opsLogFired']
      assert_equal 1, rows(game).size
      assert_equal 1, rows(game).first['ev']
      before = game.player_state.deep_dup
      assert_equal :known, game.fire_event_row!('closet_door', 'e1')
      assert_equal before, game.player_state
    end

    test 'the row lands only in the source that declares it, and the stamp is the game time' do
      game = build
      game.player_state['scenarioClock'] = { 'elapsedMs' => 60_000 }
      OpsLog.with_clock(T0 + 4_000) { game.fire_event_row!('closet_door', 'e1') }
      assert_nil game.player_state['opsLog']['other_log']
      assert_equal 64_000, rows(game).first['elapsedMs']
    end

    test 'an unknown source, an unknown row and a seed id answer nil and write nothing' do
      game = build(sources.tap { |s| s['closet_door']['seedRows'] = [{ 'id' => 's1', 'at' => '09:00', 'event' => 'badge_swipe', 'result' => 'ok' }] })
      before = game.player_state.deep_dup
      assert_nil game.fire_event_row!('nope', 'e1')
      assert_nil game.fire_event_row!('closet_door', 'e2')
      assert_nil game.fire_event_row!('closet_door', 's1')
      assert_nil game.fire_event_row!('other_log', 'e1')
      assert_equal before, game.player_state
    end

    test 'only: keeps a row out of a second source that takes the same event; an empty or non-String only: is refused' do
      game = build
      assert game.write_log_row!('badge_swipe', as: { npc: 'gary' }, where: DOOR, result: 'ok', only: 'other_log').stored?
      assert_equal %w[other_log], game.player_state['opsLog'].keys
      ['', :other_log, 7].each do |bad|
        assert_raises(OpsLog::Malformed, bad.inspect) { game.write_log_row!('badge_swipe', as: { npc: 'gary' }, where: DOOR, result: 'ok', only: bad) }
      end
    end

    test 'event_row: needs only: and refuses once, save_limit and a non-Boolean' do
      game = build
      args = { as: { npc: 'gary' }, where: DOOR, result: 'ok' }
      assert_raises(OpsLog::Malformed) { game.write_log_row!('badge_swipe', **args, event_row: true) }
      assert_raises(OpsLog::Malformed) { game.write_log_row!('badge_swipe', **args, event_row: true, only: 'closet_door', once: true) }
      assert_raises(OpsLog::Malformed) { game.write_log_row!('badge_swipe', **args, event_row: true, only: 'closet_door', save_limit: true) }
      assert_raises(OpsLog::Malformed) { game.write_log_row!('badge_swipe', **args, event_row: 1, only: 'closet_door') }
      assert_nil game.player_state['opsLog']
    end

    test 'an event row never merges with an identical play row, in either direction' do
      game = build
      assert swipe(game).stored?
      assert_equal :stored, game.fire_event_row!('closet_door', 'e1')
      assert_equal [nil, nil], rows(game).map { |r| r['n'] }
      assert_equal [nil, 1], rows(game).map { |r| r['ev'] }

      game = build
      assert_equal :stored, game.fire_event_row!('closet_door', 'e1')
      assert swipe(game).appended?
      assert_equal [nil, nil], rows(game).map { |r| r['n'] }
      assert_equal [1, nil], rows(game).map { |r| r['ev'] }
    end

    test 'two content-identical event rows are two rows' do
      game = build(sources([EVENT, EVENT.merge('id' => 'e2')]))
      assert_equal :stored, game.fire_event_row!('closet_door', 'e1')
      assert_equal :stored, game.fire_event_row!('closet_door', 'e2')
      assert_equal 2, rows(game).size
      assert_equal %w[closet_door:e1 closet_door:e2], game.player_state['opsLogFired']
    end

    test 'at the cap a marked row is kept and a play row goes' do
      game = build(sources(extra: { 'maxRows' => 10 }))
      # A play swipe first holds the first-of-event protection, so only the marker can save the event row.
      game.write_log_row!('badge_swipe', as: { typed: 'first' }, where: DOOR, result: 'ok')
      assert_equal :stored, game.fire_event_row!('closet_door', 'e1')
      15.times { |i| game.write_log_row!('badge_swipe', as: { typed: "u#{i}" }, where: DOOR, result: 'ok') }
      list = rows(game)
      assert_equal 10, list.size
      assert_equal 1, list.count { |r| r['ev'] }, 'the event row survives 15 later play rows'
      assert_equal 'first', list.first.dig('as', 'typed'), 'the first play swipe is still protected as first of its event'
    end

    test 'a stale copy of the game fires a row already written: the lock reloads, so it answers :known and writes no second row' do
      game = build
      game.save!
      copy_a = Game.find(game.id)
      copy_b = Game.find(game.id)
      copy_a.with_lock { assert_equal :stored, copy_a.fire_event_row!('closet_door', 'e1'); copy_a.save! }
      copy_b.with_lock { assert_equal :known, copy_b.fire_event_row!('closet_door', 'e1'); copy_b.save! }
      assert_equal 1, rows(Game.find(game.id)).size
      assert_equal %w[closet_door:e1], Game.find(game.id).player_state['opsLogFired']
    end

    # Four 40-character ids put a built row over the 400-byte ceiling (step 7).
    BIG = { 'tst_big' => { label: 'BIG', places: %w[test_any], results: %w[ok],
                           detail: %w[k1 k2 k3 k4].to_h { |k| [k, { id: 'test_any' }] } } }.freeze
    LONG_NPC = "npc#{'n' * 37}".freeze
    BIG_KINDS = { 'test_any' => { name: ->(_game, id) { id }, room: ->(_game, _id) { nil } } }.freeze

    test 'a refused write answers nil, appends nothing to opsLogFired and can be retried' do
      ids = %w[k1 k2 k3 k4].to_h { |k| [k, "#{k}#{'x' * 38}"] }
      big = { 'id' => 'e1', 'event' => 'tst_big', 'as' => LONG_NPC, 'where' => { 'kind' => 'test_any', 'id' => "pc#{'p' * 37}" },
              'result' => 'ok', 'detail' => ids }
      game = build('big_log' => { 'title' => 'Big', 'events' => ['tst_big'], 'eventRows' => [big] })
      game.scenario_data['rooms']['lobby']['npcs'] << { 'id' => LONG_NPC, 'displayName' => 'Long', 'npcType' => 'person' }
      OpsLog.with_events(BIG, kinds: BIG_KINDS) do
        OpsLog.with_guard(false) { assert_nil game.fire_event_row!('big_log', 'e1') }
        assert_raises(OpsLog::Malformed) { game.fire_event_row!('big_log', 'e1') }
        assert_nil game.player_state['opsLogFired']
        assert_nil game.player_state['opsLog']
        game.scenario_data['logSources']['big_log']['eventRows'] = [big.merge('detail' => { 'k1' => 'short' })]
        assert_equal :stored, game.fire_event_row!('big_log', 'e1')
        assert_equal %w[big_log:e1], game.player_state['opsLogFired']
      end
    end

    test 'the compare: view holds no stored-only key' do
      game = build
      game.fire_event_row!('closet_door', 'e1')
      assert_equal [['badge_swipe', { 'npc' => 'gary' }, { 'kind' => 'door', 'id' => 'records' }, 'ok', nil, 1]], game.log_rows_for('closet_door', compare: true)
    end

    test 'the client row and the reader answer never carry ev or the fired list' do
      game = build
      game.fire_event_row!('closet_door', 'e1')
      answer = game.log_rows_for_client('closet_door')
      assert_equal 1, answer[:rows].size
      assert_equal %i[as detail elapsedMs event id result where], answer[:rows].first.keys.sort
      assert_equal 'Gary Whitlock', answer[:rows].first[:as]
      assert_not_includes answer.to_json, '"ev"'
      assert_not_includes answer.to_json, 'opsLogFired'
      assert_ops_log_holds_no_secret(game)
    end

    test 'reset_player_state! clears the fired list with the rows' do
      game = build
      game.fire_event_row!('closet_door', 'e1')
      game.save!
      game.reset_player_state!
      assert_nil game.player_state['opsLogFired']
      assert_nil game.player_state['opsLog']
    end
  end
end
