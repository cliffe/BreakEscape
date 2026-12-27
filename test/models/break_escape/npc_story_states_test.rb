require 'test_helper'

module BreakEscape
  # MI2: per-NPC person-chat ink state (player_state['npcStoryStates']). The server
  # checks every entry the client sends: id, hash, knots, the ink save in `s`, the
  # click delta `d`, and the size caps (the whole entry as encoded JSON). A bad entry is
  # refused on its own (its id is returned) and nothing of it is written; the rest of
  # the batch still lands. Plan: tmp/handover/mi2/npcstate/PLAN.md sections 5, 7, 8.
  class NpcStoryStatesTest < ActiveSupport::TestCase
    SAVE = '{"inkSaveVersion":10,"flows":{"DEFAULT_FLOW":{}}}'.freeze
    HASH = 'abcdef0123456789'[0, 14].freeze
    PER_ENTRY = 24 * 1024 # the plan's cap, pinned here so a drifting constant fails the test
    TOTAL = 256 * 1024

    # Every id the tests below store, listed as room NPCs: the merge keeps only ids the scenario
    # lists as NPCs (top-level npcs or rooms[*].npcs).
    NPC_IDS = (%w[a b c ok ms_chen z y zz yy] + (1..9).map { |i| "f#{i}" } +
               (0..101).map { |i| format('n%03d', i) } + (1..12).map { |i| format('t%02d', i) }).freeze
    MAX_SAFE = (2**53) - 1

    def new_game(state = {}, globals: { 'victoria_influence' => 0, 'handler_trust' => 0, 'met_flag' => false },
                 npcs: NPC_IDS, top_npcs: nil)
      scenario = { 'globalVariables' => globals,
                   'rooms' => { 'office' => { 'npcs' => npcs.map { |id| { 'id' => id, 'npcType' => 'person' } } } } }
      scenario['npcs'] = top_npcs.map { |id| { 'id' => id, 'npcType' => 'phone' } } if top_npcs
      Game.new(scenario_data: scenario, player_state: state)
    end

    def entry(extra = {})
      { 's' => SAVE, 'h' => HASH }.merge(extra)
    end

    # A save padded so the whole entry (s and h, plus any `extra` keys, as the server stores it)
    # encodes to `bytes` bytes.
    def save_of(bytes, extra = {})
      base = '{"inkSaveVersion":10,"flows":{},"pad":""}'
      pad = bytes - ActiveSupport::JSON.encode(entry('s' => base).merge(extra)).bytesize
      %({"inkSaveVersion":10,"flows":{},"pad":"#{'x' * pad}"})
    end

    def encoded_weight(stored_entry)
      ActiveSupport::JSON.encode(stored_entry).bytesize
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

    test 'w is kept only when true and beside x' do
      game = new_game
      merge(game, 'a' => entry('x' => true, 'w' => true), 'b' => entry('w' => true), 'c' => entry('x' => true, 'w' => 'true'))
      assert_equal entry('x' => true, 'w' => true), stored(game)['a']
      assert_equal entry, stored(game)['b']
      assert_equal entry('x' => true), stored(game)['c']
    end

    test 'at is kept when it is a finite number within the safe-integer range, dropped otherwise' do
      game = new_game
      merge(game, 'a' => entry('at' => 1_766_300_000_000), 'b' => entry('at' => 12.5), 'c' => entry('at' => -MAX_SAFE))
      assert_equal 1_766_300_000_000, stored(game)['a']['at']
      assert_equal 12.5, stored(game)['b']['at']
      assert_equal(-MAX_SAFE, stored(game)['c']['at'])
      ['1', nil, true, [1], MAX_SAFE + 1, -(MAX_SAFE + 1), 10**400, Float::INFINITY, Float::NAN, 1e300].each do |bad|
        game = new_game
        assert_equal [], merge(game, 'a' => entry('at' => bad)), "at #{bad.inspect} drops the key, not the entry"
        assert_equal entry, stored(game)['a'], "at #{bad.inspect}"
      end
    end

    test 'at counts against the caps' do
      refuses({ 'ms_chen' => entry('s' => save_of(PER_ENTRY + 1, 'at' => 1), 'at' => 1) },
              'one byte over the cap once at is counted')
      game = new_game
      assert_equal [], merge(game, 'ms_chen' => entry('s' => save_of(PER_ENTRY, 'at' => 1), 'at' => 1))
    end

    test 'ordinary text just under the per-entry cap, with no < > or &, is accepted as sent' do
      game = new_game
      s = save_of(PER_ENTRY - 1, 'k' => 'start', 'at' => 1_700_000_000_000).sub('x' * 13, 'Hello there. ')
      assert_operator s.bytesize, :<, PER_ENTRY
      assert_equal [], merge(game, 'ms_chen' => entry('s' => s, 'k' => 'start', 'at' => 1_700_000_000_000))
      assert_equal s, stored(game)['ms_chen']['s']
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
      total = stored(game).values.sum { |e| encoded_weight(e) }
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

    test 'an id that is not an NPC in the scenario is refused and nothing is written' do
      game = new_game(npcs: %w[ms_chen])
      refused = merge(game, 'ms_chen' => entry, 'not_an_npc' => entry)
      assert_equal %w[not_an_npc], refused
      assert_equal %w[ms_chen], stored(game).keys
    end

    test 'top-level npcs and room npcs both count as NPCs (a phone NPC can open person-chat)' do
      game = new_game(npcs: %w[ms_chen], top_npcs: %w[handler])
      assert_equal [], merge(game, 'ms_chen' => entry, 'handler' => entry)
      assert_equal %w[handler ms_chen], stored(game).keys.sort
    end

    test 'an account-only NPC is dropped like an invented id: refused, and a stored entry goes' do
      scenario = { 'globalVariables' => {},
                   'rooms' => { 'office' => { 'npcs' => [{ 'id' => 'ms_chen', 'npcType' => 'person' },
                                                         { 'id' => 'deskadmin', 'npcType' => 'person', 'accountOnly' => true }] } } }
      game = Game.new(scenario_data: scenario, player_state: { 'npcStoryStates' => { 'deskadmin' => entry } })
      assert_equal %w[deskadmin], merge(game, 'ms_chen' => entry, 'deskadmin' => entry)
      assert_equal %w[ms_chen], stored(game).keys
    end

    test 'a top-level account-only NPC is dropped too' do
      scenario = { 'globalVariables' => {},
                   'npcs' => [{ 'id' => 'handler', 'npcType' => 'phone' },
                              { 'id' => 'deskadmin', 'npcType' => 'phone', 'accountOnly' => true }],
                   'rooms' => { 'office' => { 'npcs' => [] } } }
      game = Game.new(scenario_data: scenario, player_state: { 'npcStoryStates' => { 'deskadmin' => entry } })
      assert_equal %w[deskadmin], merge(game, 'handler' => entry, 'deskadmin' => entry)
      assert_equal %w[handler], stored(game).keys
    end

    test 'a scenario with no NPCs refuses every id' do
      game = Game.new(scenario_data: { 'globalVariables' => {} }, player_state: {})
      assert_equal %w[a], merge(game, 'a' => entry)
      assert_nil stored(game)
    end

    test 'malformed NPC lists in the scenario do not raise' do
      game = Game.new(scenario_data: { 'npcs' => 'x', 'rooms' => { 'r' => { 'npcs' => [4, nil, { 'id' => 7 }, { 'id' => 'a' }] },
                                                                  'q' => 'x', 'p' => { 'npcs' => {} } } },
                      player_state: {})
      assert_equal %w[b], merge(game, 'a' => entry, 'b' => entry)
      assert_equal %w[a], stored(game).keys
    end

    test 'an id named elsewhere in the scenario but not as an NPC is refused (R5)' do
      scenario = { 'globalVariables' => { 'gv_name' => 0 },
                   'items' => [{ 'id' => 'item_id' }],
                   'rooms' => { 'room_id' => { 'npcs' => [{ 'id' => 'a', 'npcType' => 'person' }],
                                               'objects' => [{ 'id' => 'obj_id', 'npcs' => [{ 'id' => 'nested_npc' }] }],
                                               'items' => [{ 'id' => 'room_item' }],
                                               'connections' => { 'north' => 'conn_room' } } } }
      game = Game.new(scenario_data: scenario, player_state: {})
      sent = %w[gv_name item_id room_id obj_id nested_npc room_item conn_room north].index_with { entry }
      assert_equal sent.keys.sort, merge(game, sent.merge('a' => entry))
      assert_equal %w[a], stored(game).keys
    end

    test 'repeated deltas never take the section past the count or byte caps (R5)' do
      game = new_game
      ids = (0..101).map { |i| format('n%03d', i) }
      30.times do |round|
        batch = ids.rotate(round * 7).first(40).each_with_index.to_h do |id, i|
          [id, entry('s' => save_of(PER_ENTRY - 64), 'd' => { 'handler_trust' => [round, i] }, 'at' => (round * 100) + i)]
        end
        merge(game, batch)
        all = stored(game)
        assert_operator all.size, :<=, 100, "round #{round}: count"
        bytes = all.values.sum { |e| e['s'].bytesize + (e['d'] ? JSON.generate(e['d']).bytesize : 0) }
        assert_operator bytes, :<=, TOTAL, "round #{round}: bytes"
      end
    end

    # R5 M1 (failing until fixed): the caps count raw bytes of s, but player_state is written (and
    # sent at bootstrap) through ActiveSupport::JSON, which writes each < > & as \u003c (6 bytes)
    # and each " or \ as 2. An s full of < therefore stored about 6x the 256 KB cap. R5 fix: entries
    # are weighed encoded, so the section stays within the total plus its id keys and braces.
    test 'JSON escaping cannot take the stored section far past the byte cap (R5)' do
      game = new_game
      lt = %({"inkSaveVersion":10,"flows":{},"p":"#{'<' * (PER_ENTRY - 40)}"})
      assert_operator lt.bytesize, :<=, PER_ENTRY
      merge(game, (1..(TOTAL / PER_ENTRY)).to_h { |i| [format('t%02d', i), entry('s' => lt, 'at' => i)] })
      encoded = ActiveSupport::JSON.encode(stored(game) || {}).bytesize
      assert_operator encoded, :<=, TOTAL + 1.kilobyte, 'encoded npcStoryStates bytes'
    end

    # R6: a real ink save (lab_scanning instructor.json after 400 random choices, inklecate output
    # run in the vendored inkjs; the largest of 32 compiled stories measured) is accepted as sent,
    # and its stored form is well inside the per-entry cap. Real saves measured 1.13-1.23x raw once
    # encoded (quote escaping) and none held < > &, so the encoded caps leave them headroom.
    REAL_SAVE = File.read(File.expand_path('../../fixtures/files/npc_story_states/lab_scanning_instructor_400_turns.json',
                                           __dir__)).freeze

    test 'a real ink save is accepted byte for byte, with room under the cap (R6)' do
      game = new_game
      sent = entry('s' => REAL_SAVE, 'k' => 'start', 'c' => 'scanning_hub', 'at' => 1_766_300_000_000)
      assert_equal [], merge(game, 'ms_chen' => sent)
      assert_equal sent, stored(game)['ms_chen']
      assert_operator encoded_weight(sent), :<, PER_ENTRY / 3
      assert_operator encoded_weight(sent), :<=, (REAL_SAVE.bytesize * 1.25).ceil
    end

    test 'thirty-six of the largest real saves fit the total cap together (R6)' do
      game = new_game(npcs: NPC_IDS + (1..36).map { |i| format('r%02d', i) })
      batch = (1..36).to_h { |i| [format('r%02d', i), entry('s' => REAL_SAVE, 'at' => 1_766_300_000_000 + i)] }
      assert_equal [], merge(game, batch)
      assert_equal 36, stored(game).size
    end

    test 'a stored entry whose id is no longer an NPC in the scenario is dropped on merge' do
      game = new_game({ 'npcStoryStates' => { 'renamed_npc' => entry, 'a' => entry } }, npcs: %w[a b])
      assert_equal [], merge(game, 'b' => entry)
      assert_equal %w[a b], stored(game).keys.sort
    end

    test 'an orphan is dropped before the caps, so it cannot push out the newest settle' do
      per = save_of(PER_ENTRY - 20)
      fit = TOTAL / PER_ENTRY
      live = (1..(fit - 1)).map { |i| format('t%02d', i) }
      stored_before = live.each_with_index.to_h { |id, i| [id, entry('s' => per, 'at' => 100 + i)] }
      stored_before['aaa_orphan'] = entry('s' => per) # sorts first and has no at, but is no NPC
      game = new_game({ 'npcStoryStates' => stored_before })
      assert_equal [], merge(game, 't12' => entry('s' => per, 'at' => 999))
      assert_equal (live + %w[t12]).sort, stored(game).keys.sort
    end

    test 'an empty section changes nothing and does not read the scenario' do
      game = new_game('npcStoryStates' => { 'gone_npc' => entry })
      game.define_singleton_method(:stored_scenario_data) { raise 'read the scenario' }
      assert_equal [], merge(game, {})
      assert_equal({ 'gone_npc' => entry }, stored(game))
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
      assert_equal PER_ENTRY, encoded_weight(stored(game)['ms_chen'])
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
       [Float::INFINITY, 1], [1, Float::NAN], [MAX_SAFE + 1, 1], [1, -(MAX_SAFE + 1)], [(10**400), 1],
       [1e300, 1], [1, -1e16]].each do |bad|
        refuses({ 'ms_chen' => entry('d' => { 'victoria_influence' => bad }) }, "value #{bad.inspect}")
      end
    end

    test 'a d number at the safe-integer bound is kept' do
      game = new_game
      d = { 'victoria_influence' => [MAX_SAFE, -MAX_SAFE], 'handler_trust' => [9.007199254740991e15, -0.5] }
      assert_equal [], merge(game, 'ms_chen' => entry('d' => d))
      assert_equal d, stored(game)['ms_chen']['d']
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
      s = save_of(PER_ENTRY + 1, 'd' => d)
      refuses({ 'ms_chen' => entry('s' => s, 'd' => d) }, 'one byte over')
      game = new_game
      assert_equal [], merge(game, 'ms_chen' => entry('s' => save_of(PER_ENTRY, 'd' => d), 'd' => d))
    end

    test 'over 100 ids the oldest by at is dropped, so the newest settle lands' do
      ids = (1..100).map { |i| format('n%03d', i) }
      game = new_game
      assert_equal [], merge(game, ids.each_with_index.to_h { |id, i| [id, entry('at' => 1000 + i)] })
      assert_equal [], merge(game, 'n101' => entry('at' => 5000))
      assert_equal 100, stored(game).size
      assert_nil stored(game)['n001'], 'the oldest stored entry goes'
      assert_not_nil stored(game)['n101']
      assert_equal ['n000'], merge(game, 'n000' => entry('at' => 1)), 'a new entry older than all of them is itself dropped'
      assert_nil stored(game)['n000']
      assert_equal [], merge(game, 'n002' => entry('k' => 'again', 'at' => 6000)), 'an existing id may still change'
      assert_equal 100, stored(game).size
    end

    test 'entries without at are dropped first, then ties go by id' do
      ids = (1..100).map { |i| format('n%03d', i) }
      game = new_game
      batch = ids.to_h { |id| [id, entry('at' => 7)] }
      batch['n050'] = entry # no at
      assert_equal [], merge(game, batch)
      assert_equal [], merge(game, 'n101' => entry('at' => 7)), 'a stored entry is dropped quietly'
      assert_nil stored(game)['n050'], 'no at goes before any at'
      assert_equal [], merge(game, 'n000' => entry('at' => 8))
      assert_nil stored(game)['n001'], 'at a tie the lowest id goes'
      assert_equal 100, stored(game).size
    end

    test 'at 101 ids in one batch without at the lowest id is dropped and reported' do
      game = new_game
      ids = (1..101).map { |i| format('n%03d', i) }
      assert_equal ['n001'], merge(game, ids.reverse.index_with { entry })
      assert_equal 100, stored(game).size
    end

    test 'the total cap drops the oldest entries by at and keeps the newest' do
      game = new_game
      per = save_of(PER_ENTRY - 20)
      ids = (1..12).map { |i| format('t%02d', i) }
      # t01 is the oldest, so id order (the old rule) and at order pick different entries
      refused = merge(game, ids.each_with_index.to_h { |id, i| [id, entry('s' => per, 'at' => 100 + i)] })
      fit = TOTAL / PER_ENTRY
      assert_equal ids.last(fit), stored(game).keys.sort
      assert_equal ids.first(ids.size - fit), refused.sort
      total = stored(game).values.sum { |e| encoded_weight(e) }
      assert_operator total, :<=, TOTAL
    end

    test 'the total cap drops stored entries too, not only the ones in the batch' do
      per = save_of(PER_ENTRY - 20)
      fit = TOTAL / PER_ENTRY
      ids = (1..fit).map { |i| format('t%02d', i) }
      game = new_game
      merge(game, ids.each_with_index.to_h { |id, i| [id, entry('s' => per, 'at' => 10 + i)] })
      assert_equal [], merge(game, 't12' => entry('s' => per, 'at' => 99)), 'a stored entry is dropped, not reported'
      assert_nil stored(game)['t01']
      assert_equal fit, stored(game).size
    end

    test 'the total cap counts d' do
      game = new_game
      d = { 'victoria_influence' => ['x' * 200, 'y' * 200] }
      count = TOTAL / PER_ENTRY
      ids = (1..count).map { |i| format('t%02d', i) }
      merge(game, ids.each_with_index.to_h { |id, i| [id, entry('s' => save_of(PER_ENTRY, 'd' => d, 'at' => 10), 'd' => d, 'at' => 10 + i)] })
      assert_equal count, stored(game).size
      assert_equal [], merge(game, 'zz' => entry('s' => save_of(200, 'at' => 50), 'at' => 50))
      slack = TOTAL - stored(game).values.sum { |e| encoded_weight(e) }
      refuses({ 'yy' => entry('s' => save_of(slack + 1, 'at' => 1), 'at' => 1) }, 'one byte over the total (yy is the oldest)',
              id: 'yy', game: game)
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
