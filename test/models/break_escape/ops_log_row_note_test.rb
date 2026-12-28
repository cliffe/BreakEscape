require 'test_helper'

module BreakEscape
  # Reader rows carry words (ENGINE_SPLIT.md): an authored seed row may carry `note`, plain text cut to 40
  # characters. The answer adds `noteLabel` (the source's, default "Seen") only when some row has a note, so a log
  # without notes answers exactly as before. Play rows never carry a note.
  class OpsLogRowNoteTest < ActiveSupport::TestCase
    T0 = 1_763_550_000_000
    EVENTS = { 'tst_signin' => { label: 'SIGN_IN', places: %w[pc], results: %w[ok fail] } }.freeze

    setup do
      Thread.current[:ops_log_overlay] = { events: EVENTS, kinds: {} }
      @mission = Mission.create!(name: 'test_simple_success', display_name: 'Row notes', published: true, difficulty_level: 1)
      @player = break_escape_demo_users(:test_user)
    end

    teardown do
      Thread.current[:ops_log_overlay] = nil
      Thread.current[:ops_log_clock] = nil
      Thread.current[:ops_log_guard] = nil
      BreakEscape::OpsLog::Current.reset
    end

    def seed(id, extra = {})
      { 'id' => id, 'at' => 'Mon 23:41', 'event' => 'tst_signin', 'as' => 'dana',
        'where' => { 'kind' => 'pc', 'id' => 'office_pc' }, 'result' => 'ok' }.merge(extra)
    end

    def make_game(source)
      data = { 'startRoom' => 'lobby',
               'rooms' => { 'lobby' => { 'type' => 'room_office',
                                         'objects' => [{ 'id' => 'office_pc', 'type' => 'pc', 'lockType' => 'login', 'name' => 'Office PC' }] } } }
      game = create_access_game(mission: @mission, player: @player, scenario: data, player_state: {})
      game.scenario_data = game.scenario_data.merge('logSources' => { 'door' => { 'title' => 'Door', 'events' => ['tst_signin'] }.merge(source) })
      game.player_state['opsLogClockAt'] = T0
      game.save!
      game
    end

    def signin(game)
      BreakEscape::OpsLog.with_clock(T0) do
        game.write_log_row!('tst_signin', as: { typed: 'dreyes' }, where: { kind: 'pc', id: 'office_pc' }, result: 'fail')
      end
    end

    test 'a seed row note reaches the answer cut to 40, with noteLabel; a play row never has one' do
      long = 'a green cloak with a silver clasp on the left shoulder'
      game = make_game('noteLabel' => 'Wore', 'seedRows' => [seed('s1', 'note' => long), seed('s2')])
      signin(game)
      answer = game.log_rows_for_client('door')
      assert_equal 'Wore', answer[:noteLabel]
      assert_equal long[0, 40], answer[:rows][0][:note]
      assert_not answer[:rows][1].key?(:note)
      assert_not answer[:rows][2].key?(:note), 'a play row never carries a note'
      assert_equal %i[as at detail event id note result where], answer[:rows][0].keys.sort
    end

    test 'the default label is Seen; a long label is cut to 20' do
      assert_equal 'Seen', make_game('seedRows' => [seed('s1', 'note' => 'x')]).log_rows_for_client('door')[:noteLabel]
      game = make_game('noteLabel' => 'L' * 30, 'seedRows' => [seed('s1', 'note' => 'x')])
      assert_equal 'L' * 20, game.log_rows_for_client('door')[:noteLabel]
    end

    test 'no row with a note: no noteLabel and the same answer as a source without one' do
      blank = make_game('noteLabel' => 'Wore', 'seedRows' => [seed('s1', 'note' => '  '), seed('s2', 'note' => 7)])
      plain = make_game('seedRows' => [seed('s1'), seed('s2')])
      answer = blank.log_rows_for_client('door')
      assert_not answer.key?(:noteLabel)
      assert_equal plain.log_rows_for_client('door'), answer
      assert_equal %i[rev rows title], answer.keys.sort
    end
  end
end
