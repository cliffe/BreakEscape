require 'test_helper'

module BreakEscape
  # Own rows (EH lodge finding m5): a sign-in row the player's own attempt wrote is marked as theirs,
  # only in a source with markOwnRows: true. The mark is set by the server where it records the attempt
  # (write_log_row!'s own: true); a source without markOwnRows stores and shows what it always did.
  class OpsLogOwnRowsTest < ActiveSupport::TestCase
    T0 = 1_763_550_000_000
    EVENTS = { 'tst_signin' => { label: 'SIGN_IN', places: %w[pc], results: %w[ok fail] } }.freeze
    SEVEN_KEYS = %i[as detail elapsedMs event id result where].freeze

    setup do
      Thread.current[:ops_log_overlay] = { events: EVENTS, kinds: {} }
      @mission = Mission.create!(name: 'test_simple_success', display_name: 'Own rows', published: true, difficulty_level: 1)
      @player = break_escape_demo_users(:test_user)
    end

    teardown do
      Thread.current[:ops_log_overlay] = nil
      Thread.current[:ops_log_clock] = nil
      Thread.current[:ops_log_guard] = nil
      BreakEscape::OpsLog::Current.reset
    end

    def sources(mark: true)
      { 'marked' => { 'title' => 'Marked', 'events' => ['tst_signin'], 'markOwnRows' => mark,
                      'seedRows' => [{ 'id' => 's1', 'at' => 'Mon 23:41', 'event' => 'tst_signin', 'as' => 'dana',
                                       'where' => { 'kind' => 'pc', 'id' => 'office_pc' }, 'result' => 'ok' }] },
        'plain' => { 'title' => 'Plain', 'events' => ['tst_signin'] } }
    end

    def make_game(srcs = sources)
      data = { 'startRoom' => 'lobby',
               'rooms' => { 'lobby' => { 'type' => 'room_office',
                                         'objects' => [{ 'id' => 'office_pc', 'type' => 'pc', 'lockType' => 'login', 'name' => 'Office PC' }] } } }
      game = create_access_game(mission: @mission, player: @player, scenario: data, player_state: {})
      game.scenario_data = game.scenario_data.merge('logSources' => srcs)
      game.player_state['opsLogClockAt'] = T0
      game.save!
      game
    end

    def signin(game, own:, result: 'fail', who: 'dreyes')
      BreakEscape::OpsLog.with_clock(T0) do
        game.write_log_row!('tst_signin', as: { typed: who }, where: { kind: 'pc', id: 'office_pc' }, result: result, own: own)
      end
    end

    def with_row_limit(bytes)
      was = OpsLog::MAX_ROW_BYTES
      set_row_limit(bytes)
      yield
    ensure
      set_row_limit(was)
    end

    def set_row_limit(bytes)
      OpsLog.send(:remove_const, :MAX_ROW_BYTES)
      OpsLog.const_set(:MAX_ROW_BYTES, bytes)
    end

    def stored(game, source)
      game.player_state.dig('opsLog', source) || []
    end

    test 'an own row is marked in a markOwnRows source only; the other source stores the row as before' do
      game = make_game
      assert signin(game, own: true).stored?
      assert_equal 1, stored(game, 'marked').first['me']
      assert_not stored(game, 'plain').first.key?('me'), 'a source without markOwnRows never stores the mark'
      assert_equal stored(game, 'marked').first.except('me'), stored(game, 'plain').first
    end

    test 'the reader answer: own: true on the marked play row only, never on a seed row, never in another source' do
      game = make_game
      signin(game, own: true)
      marked = game.log_rows_for_client('marked')[:rows]
      assert_equal [nil, true], marked.map { |r| r[:own] }, 'the seed row first, then the player row'
      assert_equal %i[as at detail event id result where], marked.first.keys.sort
      assert_equal (SEVEN_KEYS + [:own]).sort, marked.last.keys.sort
      plain = game.log_rows_for_client('plain')[:rows]
      assert(plain.all? { |r| r.keys.sort == SEVEN_KEYS }, 'a plain source answers exactly the seven keys')
    end

    test 'a row written without own is not marked, and never merges with an own row of the same shape' do
      game = make_game
      signin(game, own: false)
      signin(game, own: true)
      signin(game, own: true)
      rows = stored(game, 'marked')
      assert_equal [nil, 1], rows.map { |r| r['me'] }
      assert_equal [1, 2], rows.map { |r| r['n'] || 1 }
      assert_equal [nil, true], game.log_rows_for_client('marked')[:rows].drop(1).map { |r| r[:own] }
      assert_equal [3], stored(game, 'plain').map { |r| r['n'] }, 'the plain source merges all three, as it always did'
    end

    test 'markOwnRows must be exactly true: a string, a number or false marks nothing' do
      ['true', 1, false, nil].each do |mark|
        game = make_game(sources(mark: mark))
        signin(game, own: true)
        assert_not stored(game, 'marked').first.key?('me'), mark.inspect
        assert_nil game.log_rows_for_client('marked')[:rows].last[:own], mark.inspect
      end
    end

    test 'the server-only mark does not count towards the row size limit: at the limit both sources keep the row' do
      first = make_game
      signin(first, own: true)
      size = stored(first, 'plain').first.to_json.bytesize

      with_row_limit(size) do
        game = make_game
        assert signin(game, own: true).stored?
        assert_equal [1], stored(game, 'marked').map { |r| r['me'] }
        assert_equal 1, stored(game, 'plain').size
      end
      with_row_limit(size - 1) do
        game = make_game
        assert_raises(OpsLog::Malformed) { signin(game, own: true) }
      end
    end

    test 'hostile: a stored me in a source without markOwnRows (a tampered state) never reaches the answer' do
      game = make_game(sources(mark: false))
      signin(game, own: true)
      game.player_state['opsLog']['marked'].first['me'] = 1
      game.player_state['opsLog']['plain'].first['me'] = 1
      game.save!
      assert_nil game.log_rows_for_client('marked')[:rows].last[:own]
      assert_nil game.log_rows_for_client('plain')[:rows].last[:own]
    end

    test 'hostile: own must be a Boolean, and an authored event row can never be own' do
      game = make_game
      ['true', 1, nil, { 'x' => 1 }].each do |bad|
        assert_raises(OpsLog::Malformed, bad.inspect) { signin(game, own: bad) }
      end
      assert_nil game.player_state['opsLog']
      error = assert_raises(OpsLog::Malformed) do
        game.write_log_row!('tst_signin', as: nil, where: { kind: 'pc', id: 'office_pc' }, result: 'ok', only: 'marked', event_row: true, own: true)
      end
      assert_match(/own cannot be used with event_row/, error.message)
    end

    test 'an own row stores no secret or typed value beyond what an unmarked row stores' do
      game = make_game
      signin(game, own: true, who: '<img src=x onerror=alert(1)>')
      row = game.log_rows_for_client('marked')[:rows].last
      assert_equal true, row[:own]
      assert_equal '<img src=x onerror=alert(1)>', row[:as], 'the typed name is data: the viewer writes it through textContent'
    end
  end
end
