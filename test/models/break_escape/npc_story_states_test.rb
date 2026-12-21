require 'test_helper'

module BreakEscape
  # MI2: per-NPC person-chat ink state (player_state['npcStoryStates']). The server
  # checks every entry the client sends: id, hash, knots, the ink save in `s`, the
  # click delta `d`, and the size caps (UTF-8 bytes of `s` plus `d`). A bad entry is
  # refused on its own (its id is returned) and nothing of it is written; the rest of
  # the batch still lands. Plan: tmp/handover/mi2/npcstate/PLAN.md sections 5, 7, 8.
  class NpcStoryStatesTest < ActiveSupport::TestCase
    SAVE = '{"inkSaveVersion":10,"flows":{"DEFAULT_FLOW":{}}}'.freeze
    HASH = 'abcdef0123456789'[0, 14].freeze
    PER_ENTRY = 24 * 1024 # the plan's cap, pinned here so a drifting constant fails the test
    TOTAL = 256 * 1024

    def new_game(state = {}, globals: { 'victoria_influence' => 0, 'handler_trust' => 0, 'met_flag' => false })
      Game.new(scenario_data: { 'globalVariables' => globals }, player_state: state)
    end

    def entry(extra = {})
      { 's' => SAVE, 'h' => HASH }.merge(extra)
    end

    # A save padded to `bytes` bytes by one string value, still valid JSON.
    def save_of(bytes)
      base = '{"inkSaveVersion":10,"flows":{},"pad":""}'
      pad = bytes - base.bytesize
      %({"inkSaveVersion":10,"flows":{},"pad":"#{'x' * pad}"})
    end

    def merge(game, incoming)
      game.merge_npc_story_states!(incoming)
    end

    def stored(game)
      game.player_state['npcStoryStates']
    end

    def refuses(incoming, msg, game: new_game, id: 'ms_chen')
      refused = merge(game, incoming)
      assert_equal [id], refused, msg
      assert_nil stored(game)&.dig(id), "#{msg}: nothing written"
      game
    end

    # ---- valid entries ----------------------------------------------------

    test 'a valid entry is stored byte for byte' do
      game = new_game
      full = entry('k' => 'start', 'c' => 'hub.part_2', 'x' => true,
                   'd' => { 'victoria_influence' => [0, 25], 'met_flag' => [false, true], 'handler_trust' => ['a', 1.5] })
      assert_equal [], merge(game, 'ms_chen' => full)
      assert_equal full, stored(game)['ms_chen']
    end

    test 'an empty d is stored as no d' do
      game = new_game
      assert_equal [], merge(game, 'ms_chen' => entry('d' => {}))
      assert_equal entry, stored(game)['ms_chen']
    end

    test 'a non-Hash incoming section changes nothing and refuses nothing' do
      game = new_game('npcStoryStates' => { 'a' => entry })
      [nil, [], 'x', 4].each do |bad|
        assert_equal [], merge(game, bad)
      end
      assert_equal({ 'a' => entry }, stored(game))
    end

    test 'a delta leaves the entries it does not name alone' do
      game = new_game
      merge(game, 'a' => entry, 'b' => entry)
      newer = entry('k' => 'second')
      assert_equal [], merge(game, 'b' => newer)
      assert_equal entry, stored(game)['a']
      assert_equal newer, stored(game)['b']
    end

    test 'a new value for an id replaces the whole entry' do
      game = new_game
      merge(game, 'a' => entry('k' => 'start', 'x' => true, 'd' => { 'met_flag' => [false, true] }))
      merge(game, 'a' => entry)
      assert_equal entry, stored(game)['a']
    end

    test 'extra keys are dropped, x only when true, a knot only when it matches' do
      game = new_game
      merge(game, 'a' => entry('x' => 'true', 'evil' => 1, 'k' => "bad\u0000knot", 'c' => 'a b'))
      assert_equal entry, stored(game)['a']
      merge(game, 'b' => entry('x' => false, 'k' => 4, 'c' => 'x' * 201))
      assert_equal entry, stored(game)['b']
    end

    # ---- deletes ----------------------------------------------------------

    test 'nil deletes an entry and leaves the others' do
      game = new_game
      merge(game, 'a' => entry, 'b' => entry)
      assert_equal [], merge(game, 'a' => nil)
      assert_equal({ 'b' => entry }, stored(game))
    end

    test 'deleting every entry removes the section' do
      game = new_game
      merge(game, 'a' => entry)
      merge(game, 'a' => nil)
      assert_nil stored(game)
    end

    test 'deletes apply before the caps are checked' do
      game = new_game
      merge(game, 'z' => entry('s' => save_of(PER_ENTRY)))
      merge(game, 'y' => entry('s' => save_of(PER_ENTRY)))
      # Fill to just under the total with entries of the per-entry size.
      ids = (1..9).map { |i| "f#{i}" }
      ids.each { |id| merge(game, id => entry('s' => save_of(PER_ENTRY))) }
      total = stored(game).values.sum { |e| e['s'].bytesize }
      assert_operator total, :<=, TOTAL
      # Adding another would pass the total; the same batch frees z and y first.
      refused = merge(game, 'a' => entry('s' => save_of(PER_ENTRY)), 'z' => nil, 'y' => nil)
      assert_equal [], refused
      assert_not_nil stored(game)['a']
      assert_nil stored(game)['z']
    end

    test 'npcInkVariables still ignores a nil entry (the two sections differ on purpose)' do
      game = new_game('npcInkVariables' => { 'a' => { 'met' => true } })
      game.merge_npc_ink_variables!('a' => nil)
      assert_equal({ 'met' => true }, game.player_state['npcInkVariables']['a'])
    end

    # ---- id ---------------------------------------------------------------

    test 'a bad id is skipped and not reported' do
      game = new_game
      bad = { '../' => entry, '<script>' => entry, ('a' * 101) => entry, '' => entry, 'a b' => entry }
      assert_equal [], merge(game, bad.merge('ok' => entry))
      assert_equal %w[ok], stored(game).keys
    end

    test 'an id with invalid UTF-8 is skipped without raising' do
      game = new_game
      assert_equal [], merge(game, "bad\xff".dup.force_encoding('UTF-8') => entry)
      assert_nil stored(game)
    end

    test 'a non-String id is skipped' do
      game = new_game
      assert_equal [], merge(game, 4 => entry, nil => entry, :sym => entry)
      assert_nil stored(game)
    end

    # ---- entry value ------------------------------------------------------

    test 'a non-Hash entry is refused' do
      ['x', 4, [], true].each do |bad|
        refuses({ 'ms_chen' => bad }, "entry #{bad.inspect}")
      end
    end

    # ---- s ----------------------------------------------------------------

    test 's must be a String' do
      [nil, 4, [], {}].each { |bad| refuses({ 'ms_chen' => entry('s' => bad) }, "s #{bad.inspect}") }
    end

    test 's under the cap in characters but over it in bytes is refused' do
      chars = PER_ENTRY / 2 # two bytes each, so over the cap in bytes, under it in characters
      s = %({"inkSaveVersion":10,"flows":{},"pad":"#{'é' * chars}"})
      assert_operator s.length, :<, PER_ENTRY
      assert_operator s.bytesize, :>, PER_ENTRY
      refuses({ 'ms_chen' => entry('s' => s) }, 'multi-byte oversize')
    end

    test 's exactly at the cap is kept' do
      game = new_game
      assert_equal [], merge(game, 'ms_chen' => entry('s' => save_of(PER_ENTRY)))
      assert_equal PER_ENTRY, stored(game)['ms_chen']['s'].bytesize
    end

    test 's that is not a usable ink save is refused' do
      ['not json', '', '[]', '4', 'null', '{"flows":{}}', '{"inkSaveVersion":"10","flows":{}}',
       '{"inkSaveVersion":10}', '{"inkSaveVersion":10,"flows":[]}',
       '{"inkSaveVersion":10,"flows":4}', '{"inkSaveVersion":10.5,"flows":{}}'].each do |bad|
        refuses({ 'ms_chen' => entry('s' => bad) }, "s #{bad.inspect}")
      end
    end

    test 'only an Array callstackThreads stands in for flows' do
      game = new_game
      s = '{"inkSaveVersion":8,"callstackThreads":{}}'
      assert_equal ['ms_chen'], merge(game, 'ms_chen' => entry('s' => s)), 'a Hash callstackThreads is not the Array form'
      s = '{"inkSaveVersion":8,"callstackThreads":[]}'
      assert_equal [], merge(game, 'ms_chen' => entry('s' => s))
    end

    test 's with invalid UTF-8 is refused without raising' do
      refuses({ 'ms_chen' => entry('s' => "{\"inkSaveVersion\":10,\"flows\":{},\"p\":\"\xff\"}".dup.force_encoding('UTF-8')) },
              'invalid encoding')
    end

    test 's nested past the JSON limit is refused' do
      deep = ('[' * 200) + (']' * 200)
      refuses({ 'ms_chen' => entry('s' => %({"inkSaveVersion":10,"flows":{},"n":#{deep}})) }, 'deep nesting')
    end

    # ---- h, k, c ----------------------------------------------------------

    test 'h must be exactly 14 lowercase hex characters' do
      ['ABCDEF0123456789'[0, 14], 'abcdef012345', 'abcdef01234567890', 'abcdef01234567g', '', nil, 4, ['abcdef01234567'],
       "abcdef0123456\n"].each do |bad|
        refuses({ 'ms_chen' => entry('h' => bad) }, "h #{bad.inspect}")
      end
    end

    test 'a missing h is refused' do
      refuses({ 'ms_chen' => { 's' => SAVE } }, 'no h')
    end

    # ---- d: forged values -------------------------------------------------

    test 'a d name that is not a scenario global is refused' do
      refuses({ 'ms_chen' => entry('d' => { 'not_a_global' => [0, 1] }) }, 'unknown name')
    end

    test 'a d name the client may not write is refused' do
      game = new_game(Game::IMPORTED_NAMES_KEY => ['handler_trust'])
      assert_includes game.client_unwritable_global_names, 'handler_trust'
      refuses({ 'ms_chen' => entry('d' => { 'handler_trust' => [0, 1] }) }, 'imported name', game: game)
    end

    test 'a d name that is a server-owned global is refused' do
      name = Game::SERVER_OWNED_GLOBAL_NAMES.first
      game = new_game(globals: { name => 0, 'victoria_influence' => 0 })
      refuses({ 'ms_chen' => entry('d' => { name => [0, 1] }) }, 'server-owned name', game: game)
    end

    test 'a prototype-style d name is refused even when the scenario declares it' do
      %w[__proto__ constructor prototype].each do |name|
        game = new_game(globals: { name => 0 })
        refuses({ 'ms_chen' => entry('d' => { name => [0, 1] }) }, name, game: game)
      end
    end

    test 'a d that is not a Hash is refused' do
      ['x', 4, [], [['victoria_influence', [0, 1]]], true].each do |bad|
        refuses({ 'ms_chen' => entry('d' => bad) }, "d #{bad.inspect}")
      end
    end

    test 'a d value must be exactly two scalars' do
      [{ 'a' => 1 }, [1], [], [1, 2, 3], [[1], 2], [1, [2]], [1, { 'a' => 1 }], [nil, 1], [1, nil], 'x', 4, nil,
       [Float::INFINITY, 1], [1, Float::NAN]].each do |bad|
        refuses({ 'ms_chen' => entry('d' => { 'victoria_influence' => bad }) }, "value #{bad.inspect}")
      end
    end

    test 'a d string value over 200 bytes is refused, at 200 it is kept' do
      refuses({ 'ms_chen' => entry('d' => { 'victoria_influence' => ['x' * 201, 'y'] }) }, '201 bytes')
      refuses({ 'ms_chen' => entry('d' => { 'victoria_influence' => ['é' * 101, 'y'] }) }, '202 bytes in 101 characters')
      game = new_game
      ok = { 'victoria_influence' => ['x' * 200, 'é' * 100] }
      assert_equal [], merge(game, 'ms_chen' => entry('d' => ok))
      assert_equal ok, stored(game)['ms_chen']['d']
    end

    test 'a d string value with invalid UTF-8 is refused without raising' do
      bad = "ab\xff".dup.force_encoding('UTF-8')
      refuses({ 'ms_chen' => entry('d' => { 'victoria_influence' => [bad, 'y'] }) }, 'invalid d string')
    end

    test 'more than 50 d names are refused, 50 are kept' do
      names = (1..51).map { |i| "g#{i}" }
      game = new_game(globals: names.index_with { 0 })
      refuses({ 'ms_chen' => entry('d' => names.index_with { [0, 1] }) }, '51 names', game: game)
      game = new_game(globals: names.index_with { 0 })
      assert_equal [], merge(game, 'ms_chen' => entry('d' => names.first(50).index_with { [0, 1] }))
      assert_equal 50, stored(game)['ms_chen']['d'].size
    end

    test 'a d name of 101 characters is refused, 100 are kept' do
      long = "g#{'a' * 100}"
      refuses({ 'ms_chen' => entry('d' => { long => [0, 1] }) }, '101-character name',
              game: new_game(globals: { long => 0 }))
      ok = "g#{'a' * 99}"
      game = new_game(globals: { ok => 0 })
      assert_equal [], merge(game, 'ms_chen' => entry('d' => { ok => [0, 1] }))
    end

    test 'a d name that fails the name pattern is refused' do
      ['1abc', 'a-b', 'a b', '', 'a.b', "a\n"].each do |name|
        game = new_game(globals: { name => 0 })
        refuses({ 'ms_chen' => entry('d' => { name => [0, 1] }) }, "name #{name.inspect}", game: game)
      end
    end

    test 'a forged d does not stop the other entries in the batch' do
      game = new_game
      refused = merge(game, 'a' => entry, 'b' => entry('d' => { 'nope' => [0, 1] }), 'c' => entry)
      assert_equal ['b'], refused
      assert_equal %w[a c], stored(game).keys.sort
    end

    test 'a refused entry leaves the stored copy of that id alone' do
      game = new_game
      merge(game, 'a' => entry('k' => 'old'))
      assert_equal ['a'], merge(game, 'a' => entry('k' => 'new', 'd' => { 'nope' => [0, 1] }))
      assert_equal 'old', stored(game)['a']['k']
    end

    # ---- caps -------------------------------------------------------------

    test 'a d that takes the entry over the per-entry cap is refused' do
      s = save_of(PER_ENTRY - 20)
      game = new_game
      assert_equal [], merge(game, 'ok' => entry('s' => s))
      refuses({ 'ms_chen' => entry('s' => s, 'd' => { 'victoria_influence' => ['x' * 200, 'y' * 200] }) },
              's under the cap, s plus d over it')
    end

    test 'the per-entry cap counts d in bytes, not characters' do
      pair = ['é' * 100, 'é' * 100]
      d = { 'victoria_influence' => pair }
      weight = d.to_json.bytesize
      s = save_of(PER_ENTRY - weight + 1)
      refuses({ 'ms_chen' => entry('s' => s, 'd' => d) }, 'one byte over')
      game = new_game
      assert_equal [], merge(game, 'ms_chen' => entry('s' => save_of(PER_ENTRY - weight), 'd' => d))
    end

    test 'the 101st new id is refused, the section is kept' do
      game = new_game
      ids = (1..100).map { |i| format('n%03d', i) }
      assert_equal [], merge(game, ids.index_with { entry })
      assert_equal ['n101'], merge(game, 'n101' => entry)
      assert_equal 100, stored(game).size
      assert_equal [], merge(game, 'n001' => entry('k' => 'again')), 'an existing id may still change'
    end

    test 'at 101 ids in one batch the first 100 in id order land and the 101st is refused' do
      game = new_game
      ids = (1..101).map { |i| format('n%03d', i) }
      assert_equal ['n101'], merge(game, ids.reverse.index_with { entry })
      assert_equal 100, stored(game).size
    end

    test 'the total cap refuses the entries after it is reached and keeps the earlier ones' do
      game = new_game
      per = save_of(PER_ENTRY)
      ids = (1..12).map { |i| format('t%02d', i) }
      refused = merge(game, ids.index_with { entry('s' => per) })
      fit = TOTAL / PER_ENTRY
      assert_equal ids.first(fit), stored(game).keys.sort
      assert_equal ids.drop(fit), refused.sort
      total = stored(game).values.sum { |e| e['s'].bytesize }
      assert_operator total, :<=, TOTAL
    end

    test 'the total cap counts d' do
      game = new_game
      d = { 'victoria_influence' => ['x' * 200, 'y' * 200] }
      weight = d.to_json.bytesize
      count = TOTAL / (PER_ENTRY)
      ids = (1..count).map { |i| format('t%02d', i) }
      merge(game, ids.index_with { entry('s' => save_of(PER_ENTRY - weight), 'd' => d) })
      assert_equal count, stored(game).size
      assert_equal [], merge(game, 'zz' => entry('s' => save_of(10)))
      slack = TOTAL - stored(game).values.sum { |e| e['s'].bytesize + (e['d'] ? e['d'].to_json.bytesize : 0) }
      refuses({ 'yy' => entry('s' => save_of(slack + 1)) }, 'one byte over the total', id: 'yy', game: game)
    end

    test 'replacing an entry weighs the new one, not both' do
      game = new_game
      ids = (1..(TOTAL / PER_ENTRY)).map { |i| format('t%02d', i) }
      merge(game, ids.index_with { entry('s' => save_of(PER_ENTRY)) })
      assert_equal [], merge(game, ids.first => entry('s' => save_of(PER_ENTRY - 10)))
    end

    # ---- no hidden writes -------------------------------------------------

    test 'merge does not save the game' do
      game = new_game
      assert_no_difference -> { Game.count } do
        merge(game, 'a' => entry)
      end
    end

    test 'player_state outside npcStoryStates is untouched' do
      game = new_game('globalVariables' => { 'met_flag' => false }, 'npcInkVariables' => { 'a' => { 'm' => 1 } })
      merge(game, 'a' => entry('d' => { 'met_flag' => [false, true] }))
      assert_equal({ 'met_flag' => false }, game.player_state['globalVariables'])
      assert_equal({ 'a' => { 'm' => 1 } }, game.player_state['npcInkVariables'])
    end
  end
end
