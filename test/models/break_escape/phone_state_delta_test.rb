require 'test_helper'

module BreakEscape
  # Slice 1 of the per-contact phone delta (PHONE_STATE_DELTA_SYNC plan 3.3 and 3.4): the server
  # accepts a delta entry (`seq`, `after`, `add`, `read`, changed fields) beside today's whole form,
  # keeps a server-only cursor in player_state['phoneSeq'] and leaves the accepted cursors and the
  # refused ids in `phone_sync_result`. Every input here is player-controlled.
  class PhoneStateDeltaTest < ActiveSupport::TestCase
    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'reception', 'rooms' => {} },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'globalVariables' => {} }
      )
    end

    def row(text, stamp = nil, extra = {})
      { 'type' => 'npc', 'text' => text, 'timestamp' => stamp, 'read' => false }.compact.merge(extra)
    end

    def rows(count, from: 1)
      (from...(from + count)).map { |i| row("text #{i}", 1000 + i) }
    end

    def after_of(item)
      [item['type'], item['timestamp'] || 0, item['text'].length]
    end

    def merge(incoming)
      @game.merge_phone_state!(incoming)
    end

    def whole(id, history, extra = {})
      merge(id => { 'history' => history }.merge(extra))
    end

    def delta(id, seq, add: nil, after: :auto, **rest)
      entry = { 'seq' => seq }
      entry['add'] = add unless add.nil?
      stored = @game.player_state.dig('phoneState', id, 'history') || []
      fingerprint = after == :auto ? auto_after(id, seq) : after
      entry['after'] = fingerprint unless fingerprint.nil?
      merge(id => entry.merge(rest.transform_keys(&:to_s)))
    end

    # The fingerprint of the stored row at position seq - 1 (tail alignment), or nil outside the window.
    def auto_after(id, seq)
      entry = @game.player_state.dig('phoneState', id)
      return nil unless entry && seq.positive?

      idx = seq - 1 - (@game.phone_seq_for(id, entry) - entry['history'].length)
      idx >= 0 && idx < entry['history'].length ? after_of(entry['history'][idx]) : nil
    end

    def stored(id = 'dev')
      @game.player_state.dig('phoneState', id)
    end

    def texts(id = 'dev')
      stored(id)['history'].map { |m| m['text'] }
    end

    def cursor_map
      @game.player_state['phoneSeq']
    end

    def result
      @game.phone_sync_result
    end

    def saved!
      @game.save!
      @game.reload
    end

    # ---- return values and the reader ----

    test 'merge_phone_state! returns true for a saved whole form and a saved delta, false over the cap, nil for a non-Hash' do
      assert_equal true, whole('dev', rows(2))
      assert_equal true, delta('dev', 2, add: rows(1, from: 3))
      assert_nil merge('not a hash')
      assert_nil merge(nil)
      big = (1..9).map { |i| { 'type' => 'npc', 'text' => 'x' * 4000, 'timestamp' => i } }
      assert_equal false, merge((1..30).to_h { |n| ["npc_#{n}", { 'history' => big }] })
      assert_nil stored('npc_1')
    end

    test 'phone_sync_result is empty after the over-cap call and after a call that follows a non-empty one' do
      whole('dev', rows(2))
      assert_equal({ 'dev' => 2 }, result[:seq])
      assert_equal [], result[:resync]
      merge('dev' => { 'seq' => 9, 'add' => [] }) # a gap, refused
      assert_equal({ seq: {}, resync: ['dev'] }, result)
      big = (1..9).map { |i| { 'type' => 'npc', 'text' => 'x' * 4000, 'timestamp' => i } }
      merge((1..30).to_h { |n| ["npc_#{n}", { 'history' => big }] })
      assert_equal({ seq: {}, resync: [] }, result, 'empty on the over-cap path')
      whole('dev', rows(1))
      merge('x')
      assert_equal({ seq: {}, resync: [] }, result, 'a non-Hash resets it before returning')
      assert_equal({ seq: {}, resync: [] }, Game.new.phone_sync_result, 'never called: empty')
    end

    # ---- append, duplicates, overlap, gap ----

    test 'a delta at the cursor appends and states the new cursor' do
      whole('dev', rows(3))
      assert_equal true, delta('dev', 3, add: rows(2, from: 4))
      assert_equal (1..5).map { |i| "text #{i}" }, texts
      assert_equal({ 'dev' => 5 }, result[:seq])
      assert_equal 5, @game.phone_seq_for('dev', stored)
    end

    test 'a pure duplicate is a no-op that is still listed' do
      whole('dev', rows(3))
      delta('dev', 3, add: rows(1, from: 4))
      saved!
      before = @game.player_state.deep_dup
      assert_equal true, delta('dev', 3, add: rows(1, from: 4)) # the same rows again (lost answer)
      refute @game.changed?, 'no save needed'
      assert_equal before, @game.player_state
      assert_equal({ 'dev' => 4 }, result[:seq])
      assert_equal [], result[:resync]
    end

    test 'a pure duplicate never dirties player_state for an old save with no stored cursor' do
      @game.update!(player_state: @game.player_state.merge('phoneState' => { 'dev' => { 'history' => rows(3) } }))
      assert_nil cursor_map
      delta('dev', 3, add: [])
      refute @game.changed?
      assert_equal({ 'dev' => 3 }, result[:seq])
      assert_nil cursor_map, 'the map value is not written when it equals what phone_seq_for gives'
    end

    test 'overlap plus tail appends only the tail' do
      whole('dev', rows(4))
      assert_equal true, delta('dev', 2, add: rows(4, from: 3)) # rows 3 and 4 held, 5 and 6 new
      assert_equal (1..6).map { |i| "text #{i}" }, texts
      assert_equal({ 'dev' => 6 }, result[:seq])
    end

    test 'a gap is refused and changes nothing' do
      whole('dev', rows(3))
      saved!
      before = @game.player_state.deep_dup
      delta('dev', 5, add: rows(1, from: 6), after: ['npc', 1005, 6])
      assert_equal ['dev'], result[:resync]
      assert_equal({}, result[:seq])
      assert_equal before, @game.player_state
    end

    test 'an overlap mismatch is refused: text, type and timestamp' do
      whole('dev', rows(4))
      saved!
      before = @game.player_state.deep_dup
      [row('text 3 changed', 1003), row('text 3', 1003, 'type' => 'player'), row('text 3', 1999)].each do |bad|
        delta('dev', 2, add: [bad, row('text 4', 1004), row('new', 1010)])
        assert_equal ['dev'], result[:resync], bad.inspect
        assert_equal before, @game.player_state
      end
      delta('dev', 2, add: ['junk', row('text 4', 1004)])
      assert_equal ['dev'], result[:resync], 'a non-Hash overlap row is a mismatch'
    end

    test 'k > add.length is refused: stored 12 rows, delta at seq 10 with one row or with fields only' do
      whole('dev', rows(12))
      saved!
      before = @game.player_state.deep_dup
      delta('dev', 10, add: [row('text 11', 1011)])
      assert_equal ['dev'], result[:resync]
      delta('dev', 10, currentKnot: 'x')
      assert_equal ['dev'], result[:resync]
      assert_equal before, @game.player_state
    end

    # ---- fingerprint ----

    test 'fingerprint: another writer at the same length makes the first writer delta refuse' do
      whole('dev', rows(3))
      first_after = after_of(stored['history'].last)
      whole('dev', [row('other 1', 1), row('other 2', 2), row('other 3', 3)]) # a second tab, same length
      saved!
      before = @game.player_state.deep_dup
      merge('dev' => { 'seq' => 3, 'after' => first_after, 'add' => [row('mine', 5000)] })
      assert_equal ['dev'], result[:resync]
      assert_equal before, @game.player_state
    end

    test 'fingerprint: same type and timestamp but a different text length is refused' do
      whole('dev', [row('abc', 1), row('hello', 2)])
      merge('dev' => { 'seq' => 2, 'after' => ['npc', 2, 6], 'add' => [row('x', 3)] })
      assert_equal ['dev'], result[:resync]
      merge('dev' => { 'seq' => 2, 'after' => ['npc', 2, 5], 'add' => [row('x', 3)] })
      assert_equal({ 'dev' => 3 }, result[:seq])
    end

    test 'fingerprint: missing or malformed after at seq > 0 inside the window is refused' do
      whole('dev', rows(3))
      [nil, 'x', ['npc', 1003], ['npc', 1003, 'a'], [1, 1003, 7], ['npc', 'x', 7], ['npc', 1003, 7, 1], { 'a' => 1 }, ['npc', 1003, 7.0]].each do |bad|
        entry = { 'seq' => 3, 'add' => [row('n', 5000)] }
        entry['after'] = bad unless bad.nil?
        merge('dev' => entry)
        assert_equal ['dev'], result[:resync], bad.inspect
        assert_equal 3, stored['history'].length
      end
      merge('dev' => { 'seq' => 3, 'after' => ['npc', 1003, 6], 'add' => [row('n', 5000)] })
      assert_equal({ 'dev' => 4 }, result[:seq], 'the right triple is accepted')
    end

    test 'fingerprint: timestamp 0 matches a row with none, a null or missing one is refused, and a float equals the same integer' do
      whole('dev', [row('abc')])
      [['npc', nil, 3], ['npc', 3], ['npc', 1, 3]].each do |bad|
        merge('dev' => { 'seq' => 1, 'after' => bad, 'add' => [row('d', 2)] })
        assert_equal ['dev'], result[:resync], bad.inspect
        assert_equal 1, stored['history'].length
      end
      merge('dev' => { 'seq' => 1, 'after' => ['npc', 0, 3], 'add' => [row('d', 2)] })
      assert_equal({ 'dev' => 2 }, result[:seq])
      merge('dev' => { 'seq' => 2, 'after' => ['npc', 2.0, 1], 'add' => [row('e', 3)] })
      assert_equal({ 'dev' => 3 }, result[:seq])
      merge('dev' => { 'seq' => 3, 'after' => ['npc', 0.0, 1], 'add' => [] }) # row 3 has stamp 3, not 0
      assert_equal ['dev'], result[:resync]
    end

    test 'fingerprint: seq > 0 on a contact whose stored history is empty needs no check' do
      @game.update!(player_state: @game.player_state.merge(
        'phoneState' => { 'dev' => { 'history' => [], 'currentKnot' => 'k' } }, 'phoneSeq' => { 'dev' => 4 }
      ))
      assert_equal 4, @game.phone_seq_for('dev', stored)
      merge('dev' => { 'seq' => 4, 'add' => [row('a', 1)] })
      assert_equal({ 'dev' => 5 }, result[:seq])
      assert_equal %w[a], texts
    end

    test 'fingerprint: the 4000 cut is taken from the stored row, not the sent one' do
      whole('dev', [row('x' * 4001, 1)])
      assert_equal 4000, stored['history'][0]['text'].length
      merge('dev' => { 'seq' => 1, 'after' => ['npc', 1, 4001], 'add' => [row('y', 2)] })
      assert_equal ['dev'], result[:resync], '4001 is refused'
      merge('dev' => { 'seq' => 1, 'after' => ['npc', 1, 4000], 'add' => [row('y', 2)] })
      assert_equal({ 'dev' => 2 }, result[:seq], '4000 is accepted')
    end

    test 'fingerprint: the length is in code points, so an astral character counts once' do
      whole('dev', [row("a\u{1F600}b", 1)])
      merge('dev' => { 'seq' => 1, 'after' => ['npc', 1, 4], 'add' => [row('y', 2)] }) # UTF-16 length
      assert_equal ['dev'], result[:resync]
      merge('dev' => { 'seq' => 1, 'after' => ['npc', 1, 3], 'add' => [row('y', 2)] })
      assert_equal({ 'dev' => 2 }, result[:seq])
    end

    # ---- rule order ----

    test 'a delta with pendingCall null keeps the thread and drops only the slot; a slot-only contact goes with its cursor' do
      whole('dev', rows(2), 'pendingCall' => { 'live' => { 'knot' => 'ring', 'state' => 'ringing' } })
      assert stored['pendingCall']
      delta('dev', 2, 'pendingCall' => nil)
      assert_equal 2, stored['history'].length
      assert_nil stored['pendingCall']

      merge('slot' => { 'history' => [], 'pendingCall' => { 'live' => { 'knot' => 'ring', 'state' => 'ringing' } } })
      assert stored('slot')
      merge('slot' => { 'seq' => 0, 'pendingCall' => nil })
      assert_nil stored('slot'), 'the rebuilt entry is empty, so the contact goes'
      refute cursor_map&.key?('slot')
      assert_equal({}, result[:seq], 'and lists nothing')
      assert_equal [], result[:resync]
    end

    test 'a marker-shaped entry without history and without seq is ignored' do
      whole('dev', rows(1), 'pendingCall' => { 'live' => { 'knot' => 'ring', 'state' => 'ringing' } })
      saved!
      before = @game.player_state.deep_dup
      merge('dev' => { 'pendingCall' => nil })
      assert_equal before, @game.player_state
      assert_equal({ seq: {}, resync: [] }, result)
    end

    test 'an entry with history and seq or add is a whole form and the extra keys are ignored' do
      whole('dev', rows(5))
      merge('dev' => { 'history' => rows(2), 'seq' => 5, 'add' => rows(3, from: 10), 'read' => [0], 'after' => %w[a b c] })
      assert_equal %w[text\ 1 text\ 2], texts
      assert_equal({ 'dev' => 2 }, result[:seq])
      %w[seq add read after].each { |k| refute stored.key?(k) }
    end

    # ---- cursor store ----

    test 'a whole form sets the cursor to the cleaned length, a delta to seq + add.length, deletion removes it' do
      whole('dev', rows(3) + ['junk', { 'type' => 'npc', 'text' => '' }])
      assert_equal({ 'dev' => 3 }, result[:seq])
      assert_nil cursor_map, 'a cursor equal to the history length is not written to the map'
      delta('dev', 3, add: rows(2, from: 4))
      assert_equal({ 'dev' => 5 }, result[:seq])
      assert_equal 5, @game.phone_seq_for('dev', stored)
      @game.player_state['phoneSeq'] = { 'dev' => 40 }
      whole('dev', rows(2))
      assert_equal({ 'dev' => 2 }, cursor_map, 'a whole form restarts the count over a stale higher value')
      merge('dev' => { 'history' => [], 'pendingCall' => nil })
      assert_nil stored
      assert_nil cursor_map, 'the last contact gone leaves no empty map behind'
    end

    test 'a phoneSeq id with no stored contact is pruned on the next phone write; the entry never holds seq' do
      @game.update!(player_state: @game.player_state.merge('phoneState' => { 'a' => { 'history' => rows(1) } },
                                                           'phoneSeq' => { 'a' => 1, 'ghost' => 9, 'bad' => 'x' }))
      whole('b', rows(2))
      assert_equal({ 'a' => 1 }, cursor_map, 'ghost and bad are pruned; b needs no value (its length is its cursor)')
      refute cursor_map.key?('ghost')
      refute cursor_map.key?('bad')
      refute stored('b').key?('seq')
    end

    test 'an old stored entry with no cursor: a delta at seq = history.length appends, untouched contacts are byte-for-byte unchanged' do
      old = { 'history' => rows(3), 'currentKnot' => 'start' }
      other = { 'history' => rows(2), 'storyState' => '{"a":1}', 'storyPath' => 'p.json' }
      @game.update!(player_state: @game.player_state.merge('phoneState' => { 'dev' => old, 'other' => other }))
      delta('dev', 3, add: rows(1, from: 4))
      assert_equal 4, stored['history'].length
      assert_equal other, stored('other')
      assert_equal other.to_json, stored('other').to_json
      assert_equal 'start', stored['currentKnot']
    end

    test 'stale cursor map: stored cursor 3 with 6 stored rows reads 6; a stored cursor above the length is kept' do
      @game.update!(player_state: @game.player_state.merge('phoneState' => { 'dev' => { 'history' => rows(6) } },
                                                           'phoneSeq' => { 'dev' => 3 }))
      assert_equal 6, @game.phone_seq_for('dev', stored)
      assert_equal({ 'dev' => 6 }, @game.phone_seq_map)
      delta('dev', 6, add: [row('text 7', 1007)], after: ['npc', 1006, 6])
      assert_equal 7, stored['history'].length
      assert_equal({ 'dev' => 7 }, result[:seq])

      @game.player_state['phoneSeq'] = { 'dev' => 20 }
      assert_equal 20, @game.phone_seq_for('dev', stored)
      assert_equal({ 'dev' => 20 }, @game.phone_seq_map)
    end

    test 'stale cursor map: a read mark maps through the corrected cursor' do
      @game.update!(player_state: @game.player_state.merge('phoneState' => { 'dev' => { 'history' => rows(6) } },
                                                           'phoneSeq' => { 'dev' => 3 }))
      delta('dev', 6, add: [], read: [5], after: ['npc', 1006, 6])
      assert_equal [false] * 5 + [true], stored['history'].map { |m| m['read'] }
    end

    test 'phone_seq_for ignores a non-Integer or non-Hash stored map' do
      @game.update!(player_state: @game.player_state.merge('phoneState' => { 'dev' => { 'history' => rows(2) } }, 'phoneSeq' => { 'dev' => '9' }))
      assert_equal 2, @game.phone_seq_for('dev', stored)
      @game.player_state['phoneSeq'] = 'junk'
      assert_equal 2, @game.phone_seq_for('dev', stored)
      assert_equal 0, @game.phone_seq_for('none', nil)
    end

    # ---- unstored contact ----

    test 'an unstored contact: a delta at seq 0 creates it; at seq > 0 it is refused' do
      merge('new' => { 'seq' => 0, 'add' => rows(2) })
      assert_equal 2, stored('new')['history'].length
      assert_equal({ 'new' => 2 }, result[:seq])
      merge('other' => { 'seq' => 1, 'after' => ['npc', 1, 1], 'add' => rows(2) })
      assert_nil stored('other')
      assert_equal ['other'], result[:resync]
    end

    # ---- field patch ----

    test 'field patch: one set, one removed with null, absent fields kept' do
      whole('dev', rows(2), 'storyState' => '{"a":1}', 'storyPath' => 'p.json', 'currentKnot' => 'k1', 'preloadedKnot' => 'pre',
                            'deferredTags' => ['t'], 'deferredGlobals' => { 'g' => true }, 'deferredGlobalsBase' => { 'g' => false })
      delta('dev', 2, 'currentKnot' => 'k2', 'preloadedKnot' => nil)
      assert_equal 'k2', stored['currentKnot']
      refute stored.key?('preloadedKnot')
      assert_equal %w[t], stored['deferredTags']
      assert_equal '{"a":1}', stored['storyState']
      assert_equal({ 'g' => true }, stored['deferredGlobals'])
    end

    test 'field patch: storyPath is dropped when storyState is removed; deferredGlobalsBase only for deferred globals' do
      whole('dev', rows(1), 'storyState' => '{"a":1}', 'storyPath' => 'p.json', 'deferredGlobals' => { 'g' => true }, 'deferredGlobalsBase' => { 'g' => false })
      delta('dev', 1, 'storyState' => nil)
      refute stored.key?('storyState')
      refute stored.key?('storyPath')
      delta('dev', 1, 'deferredGlobals' => nil)
      refute stored.key?('deferredGlobalsBase')
    end

    test 'field patch: pendingCall goes through clean_phone_pending_call' do
      whole('dev', rows(1))
      delta('dev', 1, 'pendingCall' => { 'live' => { 'knot' => 'ring', 'state' => 'ringing', 'evil' => 'x' } })
      assert_equal 'ring', stored.dig('pendingCall', 'live', 'knot')
      refute stored.dig('pendingCall', 'live').key?('evil')
      delta('dev', 1, 'pendingCall' => { 'live' => { 'knot' => '', 'state' => 'ringing' } })
      refute stored.key?('pendingCall'), 'an invalid slot cleans to nothing'
      delta('dev', 1, 'unknownField' => 'x', 'seqx' => 3)
      refute stored.key?('unknownField')
    end

    # ---- read marks ----

    test 'read marks: positions mark stored rows, never false, and bad members are ignored' do
      whole('dev', rows(4))
      delta('dev', 4, add: [], read: [1, 3, -1, 99, 1.5, '2', nil, true, 10**30, [0]])
      assert_equal [false, true, false, true], stored['history'].map { |m| m['read'] }
      whole('dev', [row('a', 1, 'read' => true), row('b', 2)])
      delta('dev', 2, add: [], read: [])
      assert_equal [true, false], stored['history'].map { |m| m['read'] }, 'a mark never sets read to false'
    end

    test 'read marks: negative positions alone mark nothing (no counting from the end)' do
      whole('dev', rows(4))
      delta('dev', 4, add: [], read: [-1, -4])
      assert_equal [false] * 4, stored['history'].map { |m| m['read'] }
    end

    test 'read marks: only the first 150 members are used, and a non-Array is ignored' do
      whole('dev', rows(3))
      delta('dev', 3, add: [], read: ([nil] * 150) + [1])
      assert_equal [false] * 3, stored['history'].map { |m| m['read'] }
      delta('dev', 3, add: [], read: { 'a' => 1 })
      assert_equal [false] * 3, stored['history'].map { |m| m['read'] }
    end

    test 'read marks: an overlap row with read true marks the stored row' do
      whole('dev', rows(3))
      delta('dev', 1, add: [row('text 2', 1002, 'read' => true), row('text 3', 1003), row('text 4', 1004)])
      assert_equal [false, true, false, false], stored['history'].map { |m| m['read'] }
    end

    # ---- pruning and consumed counts ----

    test 'pruning: 150 stored + 3 added keeps the last 150 with cursor 153; a later delta at 153 appends' do
      whole('dev', rows(150))
      delta('dev', 150, add: rows(3, from: 151), after: ['npc', 1150, 8])
      assert_equal 150, stored['history'].length
      assert_equal 'text 4', stored['history'].first['text']
      assert_equal({ 'dev' => 153 }, result[:seq])
      assert_equal 153, cursor_map['dev']
      delta('dev', 153, add: [row('text 154', 1154)], after: ['npc', 1153, 8])
      assert_equal({ 'dev' => 154 }, result[:seq])
      assert_equal 'text 154', stored['history'].last['text']
      assert_equal 150, stored['history'].length
    end

    test 'pruned marker (round-2 pick 13): set when rows are cut, kept by a delta, never forged on a short thread' do
      whole('dev', rows(150))
      assert_not stored.key?('pruned'), 'exactly 150 rows lost nothing'
      delta('dev', 150, add: rows(1, from: 151), after: ['npc', 1150, 8])
      assert_equal true, stored['pruned'], 'a delta pushed the oldest row out'
      delta('dev', 151, add: [row('text 152', 1152)], after: ['npc', 1151, 8])
      assert_equal true, stored['pruned'], 'a later delta keeps it'
      whole('dev', rows(180))
      assert_equal 150, stored['history'].length
      assert_equal true, stored['pruned'], 'a whole form over the cap is marked'
      whole('dev', rows(3), 'pruned' => true)
      assert_equal true, stored['pruned'], 'the page says its thread was cut'
      whole('dev', rows(3))
      assert_not stored.key?('pruned'), 'a whole form without it replaces the entry, marker included'
      whole('dev', rows(3), 'pruned' => 'yes')
      assert_not stored.key?('pruned'), 'only true is kept'
      whole('dev', [], 'pruned' => true, 'storyState' => '{}')
      assert_not stored.key?('pruned'), 'no rows, nothing to say was dropped'
    end

    test 'consumed count: strings, nil and arrays among valid rows advance the cursor by add.length' do
      whole('dev', rows(1))
      delta('dev', 1, add: ['x', nil, [1], row('ok', 2000), { 'type' => 'npc' }, row('ok2', 2001)])
      assert_equal %w[text\ 1 ok ok2], texts
      assert_equal({ 'dev' => 7 }, result[:seq])
      assert_equal 7, @game.phone_seq_for('dev', stored)
    end

    test 'consumed count: nil members of add never arrive over HTTP (the request parser strips them), so only the model counts them' do
      # Pinned through the route in phone_delta_sync_test.rb; here only the direct call counts a nil.
      whole('dev', rows(1))
      delta('dev', 1, add: [nil, row('ok', 2000)])
      assert_equal({ 'dev' => 3 }, result[:seq])
    end

    # ---- corrupt stored state ----

    test 'corrupt stored state: a non-Hash entry is treated as not stored on the delta path' do
      [['not a hash'], 'text', 5].each do |bad|
        @game.player_state['phoneState'] = { 'dev' => bad }
        merge('dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => [row('a', 1)] })
        assert_equal ['dev'], result[:resync], bad.inspect
        assert_equal bad, @game.player_state['phoneState']['dev']
        merge('dev' => { 'seq' => 0, 'add' => [row('a', 1)] }) # seq 0 repairs it
        assert_equal({ 'dev' => 1 }, result[:seq])
        assert_equal %w[a], texts
      end
    end

    test 'corrupt stored state: non-Hash stored rows and a non-Array history do not raise' do
      @game.player_state['phoneState'] = { 'dev' => { 'history' => [row('a', 1001), 'junk', nil, row('d', 1004)] } }
      @game.player_state['phoneSeq'] = { 'dev' => 4 }
      assert_equal true, merge('dev' => { 'seq' => 4, 'after' => ['npc', 1004, 1], 'add' => [row('e', 1005)], 'read' => [0, 1, 2, 3] })
      assert_equal({ 'dev' => 5 }, result[:seq])
      assert_equal %w[a d e], texts
      # an overlap that reaches a junk row is refused, not raised
      @game.player_state['phoneState'] = { 'dev' => { 'history' => [row('a', 1001), 'junk'] } }
      @game.player_state['phoneSeq'] = { 'dev' => 2 }
      merge('dev' => { 'seq' => 0, 'add' => [row('a', 1001), row('x', 5)] })
      assert_equal ['dev'], result[:resync]
      @game.player_state['phoneState'] = { 'dev' => { 'history' => 'nope' } }
      @game.player_state.delete('phoneSeq')
      merge('dev' => { 'seq' => 0, 'add' => [row('a', 1)] })
      assert_equal %w[a], texts
    end

    # ---- the cursor and the bounds ----

    test 'a stored cursor far above the stored rows: a delta below it is refused with or without rows, and the cursor stays' do
      @game.player_state['phoneState'] = { 'dev' => { 'history' => rows(10) } }
      @game.player_state['phoneSeq'] = { 'dev' => 200 }
      [nil, [row('one', 5)]].each do |add|
        entry = { 'seq' => 180, 'after' => ['npc', 1010, 7] }
        entry['add'] = add if add
        merge('dev' => entry)
        assert_equal ['dev'], result[:resync], add.inspect
        assert_equal 200, @game.phone_seq_for('dev', stored)
        assert_equal 10, stored['history'].length
      end
    end

    test 'a stored cursor of 200 over an empty history: a delta at 180 is refused (the overlap is wholly outside the window) and the cursor stays' do
      # With stored rows the overlap loop would refuse a short add by itself; only a contact whose
      # stored history is empty leaves the `skip > add.length` guard as the sole check.
      @game.player_state['phoneState'] = { 'dev' => { 'history' => [], 'currentKnot' => 'k' } }
      @game.player_state['phoneSeq'] = { 'dev' => 200 }
      [nil, [row('one', 5)]].each do |add|
        entry = { 'seq' => 180 }
        entry['add'] = add if add
        merge('dev' => entry)
        assert_equal ['dev'], result[:resync], add.inspect
        assert_equal 200, @game.phone_seq_for('dev', stored)
        assert_empty stored['history']
      end
    end

    test 'a stored cursor of 1,000,100 and a delta at that seq is refused by the bound' do
      @game.player_state['phoneState'] = { 'dev' => { 'history' => rows(2) } }
      @game.player_state['phoneSeq'] = { 'dev' => 1_000_100 }
      merge('dev' => { 'seq' => 1_000_100, 'after' => ['npc', 1002, 6], 'add' => [row('x', 1)] })
      assert_equal ['dev'], result[:resync]
      assert_equal 2, stored['history'].length
      assert_equal 1_000_100, @game.phone_seq_for('dev', stored)
    end

    test 'a save with more than 64 stored contacts stays writable for stored ids and refuses a new one' do
      @game.player_state['phoneState'] = (1..70).to_h { |i| ["c#{i}", { 'history' => rows(1) }] }
      assert_equal true, whole('c70', rows(2))
      assert_equal 70, @game.player_state['phoneState'].size
      assert_equal 2, stored('c70')['history'].length
      merge('c1' => { 'seq' => 1, 'after' => ['npc', 1001, 6], 'add' => [row('more', 5)] })
      assert_equal({ 'c1' => 2 }, result[:seq])
      assert_equal 70, @game.player_state['phoneState'].size
      whole('fresh', rows(1))
      assert_nil stored('fresh')
      merge('fresh2' => { 'seq' => 0, 'add' => [row('a', 1)] })
      assert_equal ['fresh2'], result[:resync]
    end

    # ---- logging ----

    def captured_log
      original = Rails.logger
      io = StringIO.new
      Rails.logger = ActiveSupport::Logger.new(io)
      yield
      io.string
    ensure
      Rails.logger = original
    end

    test 'the refused 65th contact is logged once per request, with a count, a cut, dumped id' do
      merge((1..64).to_h { |i| ["c#{i}", { 'history' => rows(1) }] })
      hostile = "evil\nFORGED LINE #{'z' * 80}"
      log = captured_log do
        whole(hostile, rows(1))
      end
      assert_equal 1, log.lines.grep(/over 64 contacts/).length, log
      log = captured_log do
        merge(hostile => { 'seq' => 0, 'add' => rows(1) })
      end
      assert_equal 1, log.lines.grep(/over 64 contacts; 1 new contacts ignored/).length, log
      refute_includes log, 'FORGED LINE zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz'
      refute_match(/^FORGED/, log)
      refute_includes log, 'z' * 41
      assert_includes log, 'evil\\nFORGED'
    end

    test 'many refused contacts in one request write one line with the count and the first id' do
      merge((1..64).to_h { |i| ["c#{i}", { 'history' => rows(1) }] })
      incoming = (65..70).to_h { |i| ["x#{i}", { 'history' => rows(1) }] }
      incoming['x71'] = { 'seq' => 0, 'add' => rows(1) }
      log = captured_log { merge(incoming) }
      assert_equal 1, log.lines.grep(/over 64 contacts/).length, log
      assert_includes log, '7 new contacts ignored, first "x65"'
    end

    test 'the logged refused id is ASCII only, even for bidi and C1 characters' do
      merge((1..64).to_h { |i| ["c#{i}", { 'history' => rows(1) }] })
      hostile = "dev\u202e)derongi( tcatnoc wen\u0085x"
      log = captured_log { whole(hostile, rows(1)) }
      assert_includes log, 'over 64 contacts'
      refute_match(/[^\x20-\x7e\n]/, log)
      assert_includes log, '\\u202E'
    end

    test 'nothing is logged for an accepted contact or a refused delta of a stored one' do
      log = captured_log do
        whole('dev', rows(1))
        merge('dev' => { 'seq' => 9, 'add' => [] })
      end
      refute_includes log, 'over 64 contacts'
    end

    # ---- hostile input ----

    test 'hostile: seq as a string or a float is ignored and not listed' do
      whole('dev', rows(2))
      saved!
      before = @game.player_state.deep_dup
      ['2', 2.0, 2.5, nil, true, [2], { 'a' => 1 }].each do |bad|
        merge('dev' => { 'seq' => bad, 'add' => rows(1, from: 3) })
        assert_equal({ seq: {}, resync: [] }, result, bad.inspect)
      end
      assert_equal before, @game.player_state
    end

    test 'hostile: seq negative or 1,000,001 is refused and listed' do
      whole('dev', rows(2))
      [-1, 1_000_001, 10**30].each do |bad|
        merge('dev' => { 'seq' => bad, 'add' => [] })
        assert_equal ['dev'], result[:resync], bad.inspect
      end
      assert_equal 2, stored['history'].length
    end

    test 'hostile: add as a Hash, a String or nil, and 151 rows, are refused' do
      whole('dev', rows(2))
      [{ 'a' => 1 }, 'x', nil, rows(151)].each do |bad|
        merge('dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => bad })
        assert_equal ['dev'], result[:resync]
      end
      assert_equal 2, stored['history'].length
      merge('dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(10_000).first(150) })
      assert_equal({ 'dev' => 152 }, result[:seq])
    end

    test 'hostile: rows with extra keys, markup and control characters, and a 1 MB storyState' do
      whole('dev', [])
      delta('dev', 0, add: [row("<img src=x onerror=alert(1)>\u0000\u0007", 1, 'evil' => 'x', 'deliveryTags' => ['ok', 5]),
                            row('y', 2, 'callEvent' => 'bogus')],
                      'storyState' => 'x' * 1_000_000, 'unknown' => { 'a' => 1 })
      item = stored['history'].first
      assert_equal "<img src=x onerror=alert(1)>\u0000\u0007", item['text'], 'stored as plain text, never rendered'
      refute item.key?('evil')
      assert_equal %w[ok], item['deliveryTags']
      refute stored['history'][1].key?('callEvent')
      refute stored.key?('storyState'), 'an over-size story state is dropped by the sanitiser'
      refute stored.key?('unknown')
    end

    test 'hostile: a 65th contact is ignored as a whole form and refused as a delta' do
      incoming = (1..64).to_h { |i| ["c#{i}", { 'history' => rows(1) }] }
      assert_equal true, merge(incoming)
      assert_equal 64, @game.player_state['phoneState'].size
      whole('c65', rows(1))
      assert_nil stored('c65')
      assert_equal({ seq: {}, resync: [] }, result)
      merge('c66' => { 'seq' => 0, 'add' => rows(1) })
      assert_nil stored('c66')
      assert_equal ['c66'], result[:resync]
      whole('c3', rows(2)) # an existing contact is still written
      assert_equal 2, stored('c3')['history'].length
    end

    test 'hostile: a body of 10,000 contacts processes 64 and lists at most 64' do
      incoming = (1..10_000).to_h { |i| ["c#{i}", { 'seq' => 5, 'add' => [] }] } # all refused (gap)
      merge(incoming)
      assert_equal 64, result[:resync].length
      incoming = (1..10_000).to_h { |i| ["d#{i}", { 'history' => rows(1) }] }
      merge(incoming)
      assert_equal 64, result[:seq].length
      assert_equal 64, @game.player_state['phoneState'].size
    end

    test 'hostile: the 64 are counted before the id check, so a bad id uses one up' do
      incoming = {}
      60.times { |i| incoming[i] = { 'history' => rows(1) } } # non-String keys cannot come from JSON, but a Hash can hold them
      4.times { |i| incoming["ok#{i}"] = { 'history' => rows(1) } }
      incoming['ok_late'] = { 'history' => rows(1) }
      merge(incoming)
      assert_equal 4, result[:seq].length
      assert_nil stored('ok_late')
    end

    test 'hostile: ids of 101 characters are skipped, 100 are accepted, and a markup id is only a key' do
      merge('a' * 101 => { 'seq' => 0, 'add' => rows(1) })
      assert_equal({ seq: {}, resync: [] }, result)
      id = "<script>alert(1)</script>#{'a' * 75}"
      assert_equal 100, id.length
      merge(id => { 'seq' => 0, 'add' => rows(1) })
      assert_equal [id], result[:seq].keys
      assert_equal({ id => 1 }, @game.phone_seq_map)
    end

    test 'hostile: no unknown key is stored at the top of player_state' do
      whole('dev', rows(1))
      keys = @game.player_state.keys
      delta('dev', 1, add: rows(1, from: 2), 'evil' => 1, 'globalVariables' => { 'x' => true }, 'phoneSeq' => { 'dev' => 0 })
      assert_equal keys, @game.player_state.keys
      assert_equal({}, @game.player_state['globalVariables'])
      assert_nil cursor_map
      assert_equal 2, @game.phone_seq_for('dev', stored)
    end

    test 'no forging: a delta with deferredGlobals, deferredTags and call records leaves progress state untouched' do
      @game.update!(player_state: @game.player_state.merge(
        'inventory' => [], 'unlockedObjects' => [], 'objectives' => { 'aims' => {}, 'tasks' => {} }
      ))
      before = @game.player_state.slice('globalVariables', 'inventory', 'unlockedRooms', 'unlockedObjects', 'objectives').deep_dup
      whole('dev', rows(1))
      delta('dev', 1, add: rows(1, from: 2),
                      'deferredGlobals' => { 'boss_key' => true }, 'deferredGlobalsBase' => { 'boss_key' => false },
                      'deferredTags' => ['unlock_door:vault', 'give_item:key'],
                      'pendingCall' => { 'live' => { 'knot' => 'ring', 'state' => 'ringing', 'setGlobalOnStart' => { 'door_open' => true } } })
      assert_equal before, @game.player_state.slice(*before.keys)
    end
  end
end
