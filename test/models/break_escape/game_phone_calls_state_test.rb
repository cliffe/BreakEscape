require 'test_helper'

module BreakEscape
  # Phone state for calls (plan 4.1, slice A4): `callEvent` on a thread row, and the saved
  # `pendingCall` slot ({ forced: [record], live: record }). All of it is player-controlled input:
  # types and sizes are checked, strings are plain text without control characters, and anything
  # else is dropped. No schema change: it all lives in player_state['phoneState'].
  class GamePhoneCallsStateTest < ActiveSupport::TestCase
    setup do
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario_data: { 'startRoom' => 'reception', 'rooms' => {} },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'globalVariables' => {} }
      )
    end

    def record(extra = {})
      { 'knot' => 'ring_call', 'state' => 'ringing', 'disableClose' => false, 'resume' => false,
        'onMissed' => 'callback', 'untilAnswered' => false, 'opening' => false }.merge(extra)
    end

    def save(entry)
      result = @game.send(:merge_phone_state!, { 'dev' => entry })
      [result, @game.player_state.dig('phoneState', 'dev')]
    end

    def saved_slot(pending)
      _, entry = save({ 'history' => [], 'pendingCall' => pending })
      entry && entry['pendingCall']
    end

    def saved_live(extra)
      saved_slot({ 'live' => record(extra) })&.dig('live')
    end

    def saved_row(extra)
      msg = { 'type' => 'call', 'text' => 'Missed call', 'callEvent' => 'missed', 'timestamp' => 1, 'read' => false }.merge(extra)
      _, entry = save({ 'history' => [msg] })
      entry['history']
    end

    # ---- accepted shapes ----

    test 'a call row keeps its callEvent' do
      row = saved_row({})[0]
      assert_equal 'call', row['type']
      assert_equal 'missed', row['callEvent']
      assert_equal false, row['read']
    end

    test 'every callEvent and its fixed text is accepted' do
      { 'missed' => 'Missed call', 'incoming' => 'Incoming call, 1:24', 'outgoing' => 'Outgoing call, 0:48',
        'no_answer' => 'No answer', 'voicemail' => 'Voicemail', 'missed ' => nil }.each do |event, text|
        next unless text

        row = saved_row('callEvent' => event, 'text' => text)[0]
        assert_equal event, row['callEvent']
        assert_equal text, row['text']
      end
      assert_equal 'Missed call: No caller ID', saved_row('text' => 'Missed call: No caller ID')[0]['text']
    end

    test 'an entry that has only a pendingCall is kept' do
      result, entry = save({ 'history' => [], 'pendingCall' => { 'live' => record } })
      assert_equal true, result
      assert_equal [], entry['history']
      assert_equal 'ring_call', entry.dig('pendingCall', 'live', 'knot')
    end

    test 'the slot shape: forced list and live record, every field kept' do
      forced = record('state' => 'connected', 'disableClose' => true, 'resume' => true, 'answerSeconds' => 12, 'callLabel' => 'Front desk',
                      'voicemailKnot' => 'vm.knot_1', 'withheld' => true, 'untilAnswered' => true, 'opening' => true,
                      'setGlobalOnStart' => { 'timed_ringing' => true })
      slot = saved_slot({ 'forced' => [forced, record('knot' => 'second')], 'live' => record('state' => 'held') })
      assert_equal 2, slot['forced'].length
      assert_equal forced, slot['forced'][0]
      assert_equal 'held', slot['live']['state']
    end

    test 'the old single record is kept as it is' do
      slot = saved_slot(record('disableClose' => true))
      assert_equal 'ring_call', slot['knot']
      assert_equal true, slot['disableClose']
    end

    test 'a callback waiting (state missed) is kept' do
      assert_equal 'missed', saved_live('state' => 'missed', 'onMissed' => 'voicemail', 'voicemailKnot' => 'vm')['state']
    end

    test 'a voicemail still waiting to run (A6 R1 M1) is kept whole, so a reload can deliver it' do
      held = { 'knot' => 'ring_vm', 'state' => 'missed', 'onMissed' => 'voicemail', 'voicemailKnot' => 'ring_vm', 'withheld' => true }
      assert_equal held, saved_slot({ 'forced' => [], 'live' => held })['live']
    end

    # ---- hostile input ----

    test 'an unknown callEvent is dropped from the row' do
      ['bogus', 5, nil, ['missed'], { 'a' => 1 }, 'MISSED'].each do |bad|
        refute saved_row('callEvent' => bad)[0].key?('callEvent'), "kept #{bad.inspect}"
      end
    end

    test 'a call row with free text is dropped; the rest of the thread stays' do
      ['<script>alert(1)</script>', "Missed call\u0007", "Missed call\nforged", 'x' * 200, 'Missed call <b>'].each do |bad|
        _, entry = save({ 'history' => [{ 'type' => 'call', 'text' => bad, 'callEvent' => 'missed' },
                                        { 'type' => 'npc', 'text' => 'hello', 'timestamp' => 1 }] })
        assert_equal ['hello'], entry['history'].map { |m| m['text'] }, "kept #{bad.inspect}"
      end
    end

    test 'a message type over 20 characters is still dropped' do
      _, entry = save({ 'history' => [{ 'type' => 'c' * 21, 'text' => 'Missed call', 'callEvent' => 'missed' }] })
      assert_nil entry
    end

    test 'a record without a valid knot is dropped, and with it the slot' do
      [nil, '', 5, ['a'], { 'a' => 1 }, 'has space', '<b>', 'a' * 201, "knot\u0000", 'x;y'].each do |bad|
        assert_nil saved_slot({ 'live' => record('knot' => bad) }), "kept knot #{bad.inspect}"
        assert_nil saved_slot({ 'forced' => [record('knot' => bad)] }), "kept forced knot #{bad.inspect}"
      end
    end

    test 'a 10 kB knot and a nested object in pendingCall are dropped' do
      assert_nil saved_slot({ 'live' => record('knot' => 'k' * 10_000) })
      assert_nil saved_slot({ 'live' => { 'knot' => { 'a' => { 'b' => 1 } } } })
      assert_nil saved_slot('nested')
      assert_nil saved_slot(['live'])
      assert_nil saved_slot(5)
    end

    test 'an unknown state or onMissed is dropped from the record, which survives' do
      live = saved_live('state' => 'exploding', 'onMissed' => 'rm -rf')
      assert_equal 'ring_call', live['knot']
      refute live.key?('state')
      refute live.key?('onMissed')
    end

    test 'voicemailKnot must be a valid knot too' do
      refute saved_live('voicemailKnot' => '<img src=x>').key?('voicemailKnot')
      refute saved_live('voicemailKnot' => 'a' * 500).key?('voicemailKnot')
    end

    test 'booleans must be booleans' do
      live = saved_live('disableClose' => 'true', 'resume' => 1, 'withheld' => 'yes', 'untilAnswered' => nil, 'opening' => {})
      %w[disableClose resume withheld untilAnswered opening].each { |k| refute live.key?(k), "kept #{k}" }
    end

    test 'answerSeconds: a string is dropped; negative and huge are clamped' do
      refute saved_live('answerSeconds' => '12').key?('answerSeconds')
      refute saved_live('answerSeconds' => [12]).key?('answerSeconds')
      assert_equal 0, saved_live('answerSeconds' => -50)['answerSeconds']
      assert_equal 3600, saved_live('answerSeconds' => 10**9)['answerSeconds']
      assert_equal 7, saved_live('answerSeconds' => 7.9)['answerSeconds']
    end

    test 'callLabel is plain text: HTML, control characters and long labels are dropped' do
      assert_equal 'Front desk', saved_live('callLabel' => 'Front desk')['callLabel']
      ['<img src=x onerror=alert(1)>', "Desk\u0007", "Desk\nline", 'a' * 101, 5, ['a']].each do |bad|
        refute saved_live('callLabel' => bad).key?('callLabel'), "kept #{bad.inspect}"
      end
    end

    test 'setGlobalOnStart keeps only a small map of scalars with plain names' do
      live = saved_live('setGlobalOnStart' => { 'ok_name' => true, 'bad name' => true, '<x>' => true, 'nested' => { 'a' => 1 }, 'str' => 'fine', 'long' => 'x' * 300 })
      assert_equal({ 'ok_name' => true, 'str' => 'fine' }, live['setGlobalOnStart'])
      refute saved_live('setGlobalOnStart' => 'x').key?('setGlobalOnStart')
      refute saved_live('setGlobalOnStart' => { 'a b' => true }).key?('setGlobalOnStart')
    end

    test 'unknown keys on a record are dropped' do
      live = saved_live('evil' => '<script>', 'html' => 1)
      refute live.key?('evil')
      refute live.key?('html')
    end

    test 'forced entries are capped, and bad ones are skipped without losing the good' do
      slot = saved_slot({ 'forced' => [record('knot' => 'a'), record('knot' => '<bad>'), 7, record('knot' => 'b')] })
      assert_equal %w[a b], slot['forced'].map { |r| r['knot'] }
      many = saved_slot({ 'forced' => (1..50).map { |i| record('knot' => "k#{i}") } })
      assert_equal Game::MAX_PHONE_FORCED_CALLS, many['forced'].length
    end

    test 'A6 R2: held voicemails are kept in order beside live and callback' do
      slot = saved_slot({ 'live' => record, 'voicemails' => [{ 'knot' => 'a_vm', 'withheld' => true }, { 'knot' => 'b_vm' }],
                          'callback' => record('state' => 'missed', 'callLabel' => 'Front desk') })
      assert_equal [{ 'knot' => 'a_vm', 'withheld' => true }, { 'knot' => 'b_vm' }], slot['voicemails']
      assert_equal 'ring_call', slot['live']['knot']
      assert_equal 'Front desk', slot['callback']['callLabel']
    end

    test 'A6 R2: a slot with only voicemails is kept' do
      slot = saved_slot({ 'voicemails' => [{ 'knot' => 'a_vm' }] })
      assert_equal [{ 'knot' => 'a_vm' }], slot['voicemails']
    end

    test 'A6 R2: the voicemail list is capped and bad entries are skipped' do
      slot = saved_slot({ 'voicemails' => [{ 'knot' => 'a' }, { 'knot' => '<script>' }, 7, 'x', { 'knot' => 'b' }] })
      assert_equal %w[a b], slot['voicemails'].map { |r| r['knot'] }
      many = saved_slot({ 'voicemails' => (1..50).map { |i| { 'knot' => "k#{i}" } } })
      assert_equal Game::MAX_PHONE_VOICEMAILS, many['voicemails'].length
      assert_equal 'k1', many['voicemails'][0]['knot']
    end

    test 'A6 R2: hostile voicemail entries and a hostile callback are dropped or stripped' do
      hostile = ['a b', "a\nb", 'x' * 5000, '', nil, 5, ['a'], { 'k' => 1 }, "a\u0000"]
      assert_nil saved_slot({ 'voicemails' => hostile.map { |k| { 'knot' => k } } })
      assert_nil saved_slot({ 'voicemails' => 'a_vm' })
      assert_nil saved_slot({ 'voicemails' => { 'knot' => 'a_vm' } })
      assert_nil saved_slot({ 'callback' => 'x' })
      assert_nil saved_slot({ 'callback' => record('knot' => '<bad>') })
      slot = saved_slot({ 'voicemails' => [{ 'knot' => 'a', 'withheld' => '<b>', 'html' => '<script>', 'evil' => { 'x' => 1 } }] })
      assert_equal [{ 'knot' => 'a' }], slot['voicemails']
      cb = saved_slot({ 'callback' => record('callLabel' => '<b>x</b>', 'evil' => 1) })['callback']
      refute cb.key?('callLabel')
      refute cb.key?('evil')
    end

    test 'A6 R2: an old slot without the list still loads' do
      slot = saved_slot({ 'live' => record('state' => 'missed', 'onMissed' => 'voicemail', 'voicemailKnot' => 'a_vm') })
      refute slot.key?('voicemails')
      assert_equal 'a_vm', slot['live']['voicemailKnot']
    end

    test 'forced that is not a list is ignored; live survives' do
      slot = saved_slot({ 'forced' => 'x', 'live' => record })
      refute slot.key?('forced')
      assert_equal 'ring_call', slot['live']['knot']
    end

    test 'a pendingCall with nothing valid saves no key, and an entry with no history, story or call is dropped' do
      result, entry = save({ 'history' => [], 'pendingCall' => { 'live' => record('knot' => '') } })
      assert_nil entry
      assert_equal true, result
    end

    test 'the 512 kB cap still refuses' do
      big = (1..9).map { |i| { 'type' => 'npc', 'text' => 'x' * 4000, 'timestamp' => i } }
      incoming = (1..30).to_h { |n| ["npc_#{n}", { 'history' => big, 'pendingCall' => { 'live' => record } }] }
      assert_equal false, @game.send(:merge_phone_state!, incoming)
      assert_nil @game.player_state.dig('phoneState', 'npc_1')
    end

    # ---- A4 review round 1: m2, m6 ----

    test 'm2: an entry that is only { history: [], pendingCall: null } deletes the saved entry' do
      save({ 'history' => [], 'pendingCall' => { 'live' => record } })
      assert @game.player_state.dig('phoneState', 'dev')['pendingCall']
      result, entry = save({ 'history' => [], 'pendingCall' => nil })
      assert_equal true, result
      assert_nil entry
      refute @game.player_state['phoneState'].key?('dev')
    end

    test 'm2: a null pendingCall on an entry that still has a thread keeps the thread and drops the slot' do
      save({ 'history' => [], 'pendingCall' => { 'live' => record } })
      _, entry = save({ 'history' => [{ 'type' => 'npc', 'text' => 'Hello', 'timestamp' => 1 }], 'pendingCall' => nil })
      assert_equal 1, entry['history'].length
      refute entry.key?('pendingCall')
    end

    test 'm2: an empty entry without the pendingCall key does not delete anything' do
      save({ 'history' => [], 'pendingCall' => { 'live' => record } })
      save({ 'history' => [] })
      assert @game.player_state.dig('phoneState', 'dev')['pendingCall']
    end

    test 'm6: a knot with a newline after a valid line is refused (anchors are \\A and \\z)' do
      ["ring_call\n<x>", "ring_call\n", "a\nb_c"].each do |bad|
        assert_nil saved_slot({ 'live' => record('knot' => bad) }), "kept #{bad.inspect}"
      end
      refute saved_live('voicemailKnot' => "vm_knot\n<x>").key?('voicemailKnot')
    end

    test 'm6: a call row text with a newline after a valid line is refused' do
      _, entry = save({ 'history' => [{ 'type' => 'call', 'text' => "Missed call\nforged", 'callEvent' => 'missed' }] })
      assert_nil entry
    end

    test 'm6: answerSeconds Infinity and NaN (JSON 1e400) drop the key and raise nothing' do
      assert_nothing_raised do
        refute saved_live('answerSeconds' => Float::INFINITY).key?('answerSeconds')
        refute saved_live('answerSeconds' => -Float::INFINITY).key?('answerSeconds')
        refute saved_live('answerSeconds' => Float::NAN).key?('answerSeconds')
      end
      parsed = JSON.parse('{"knot":"ring_call","answerSeconds":1e400}')
      assert_nothing_raised { refute saved_live(parsed).key?('answerSeconds') }
    end

    test 'm6: setGlobalOnStart drops a string value with angle brackets, and keeps at most ten entries' do
      live = saved_live('setGlobalOnStart' => { 'a' => '<b>', 'b' => 'x>y', 'c' => 'fine' })
      assert_equal({ 'c' => 'fine' }, live['setGlobalOnStart'])
      many = saved_live('setGlobalOnStart' => (1..25).to_h { |i| ["g#{i}", i] })
      assert_equal Game::MAX_PHONE_CALL_GLOBALS, many['setGlobalOnStart'].length
    end

    test 'ringCondition is kept as short plain text and ringSetGlobalRestore as a small map of wrote/prev scalars' do
      cond = 'globalVars.esd_authorized !== true && !globalVars.mission_complete'
      live = saved_live('state' => 'queued', 'ringCondition' => cond,
                        'ringSetGlobalRestore' => { 'latch' => { 'wrote' => true, 'prev' => false }, 'bad name' => { 'wrote' => 1, 'prev' => 0 },
                                                    'nested' => { 'wrote' => { 'a' => 1 }, 'prev' => 0 }, 'nullprev' => { 'wrote' => 'x', 'prev' => nil } })
      assert_equal cond, live['ringCondition']
      assert_equal({ 'latch' => { 'wrote' => true, 'prev' => false }, 'nullprev' => { 'wrote' => 'x', 'prev' => nil } }, live['ringSetGlobalRestore'])
      refute saved_live('ringCondition' => '<b>x</b>').key?('ringCondition')
      refute saved_live('ringCondition' => "a\nb").key?('ringCondition')
      refute saved_live('ringCondition' => 'x' * 401).key?('ringCondition')
      refute saved_live('ringCondition' => { 'a' => 1 }).key?('ringCondition')
      refute saved_live('ringSetGlobalRestore' => 'x').key?('ringSetGlobalRestore')
      many = saved_live('ringSetGlobalRestore' => (1..25).to_h { |i| ["g#{i}", { 'wrote' => i, 'prev' => 0 }] })
      assert_equal Game::MAX_PHONE_CALL_GLOBALS, many['ringSetGlobalRestore'].length
    end

    test 'ringCondition hostile values: only a 1 to 400 character string of the allowed characters survives' do
      cond_of = ->(v) { saved_live('ringCondition' => v)['ringCondition'] }
      [ '', [], ['a'], 5, true, false, nil, { 'a' => 1 }, "a\u0000b", "\u0000", "\u007F", "a\nb", "a\n", "ａ", "K", 'a\\b', '\\', '<b>x</b>',
        'a;b', 'a`b`', 'a{b}', 'a[0]', 'x' * 401 ].each do |bad|
        assert_nil cond_of.call(bad), "dropped: #{bad.inspect[0, 30]}"
      end
      assert_equal 'x' * 400, cond_of.call('x' * 400)
      assert_equal 'a', cond_of.call('a')
      assert_equal 'globalVars.n <= 3 && globalVars.m >= 1', cond_of.call('globalVars.n <= 3 && globalVars.m >= 1')
      assert_equal 'globalVars.a !== "x_y" && !globalVars.b || globalVars.c < 2', cond_of.call('globalVars.a !== "x_y" && !globalVars.b || globalVars.c < 2')
    end

    test 'ringSetGlobalRestore hostile values: exactly the well-formed entries survive' do
      restore_of = ->(map) { saved_live('ringSetGlobalRestore' => map)['ringSetGlobalRestore'] }
      assert_equal({ 'ok' => { 'wrote' => true, 'prev' => false } }, restore_of.call({
        'ok' => { 'wrote' => true, 'prev' => false },
        'g' => 5,                                                        # entry is not a Hash
        'arr' => [1, 2],
        'long_wrote' => { 'wrote' => 'x' * 201, 'prev' => 0 },
        'long_prev' => { 'wrote' => 1, 'prev' => 'x' * 201 },
        'angle_wrote' => { 'wrote' => 'a<b', 'prev' => 0 },
        'angle_prev' => { 'wrote' => 1, 'prev' => 'a>b' },
        'ctrl_wrote' => { 'wrote' => "a\u0000b", 'prev' => 0 },
        'ctrl_prev' => { 'wrote' => 1, 'prev' => "a\u007Fb" },
        'nested_prev' => { 'wrote' => 1, 'prev' => { 'a' => 1 } },
        'array_prev' => { 'wrote' => 1, 'prev' => [1] },
        'nested_wrote' => { 'wrote' => { 'a' => 1 }, 'prev' => 0 },
        'null_wrote' => { 'wrote' => nil, 'prev' => 0 },
        'missing_wrote' => { 'prev' => 0 },
        ('k' * 101) => { 'wrote' => 1, 'prev' => 0 },
        'bad key' => { 'wrote' => 1, 'prev' => 0 }
      }))
      # Edges that are kept: a 200 character string, a missing or null prev (read back as null)
      kept = restore_of.call({ 'edge' => { 'wrote' => 'x' * 200, 'prev' => 'y' * 200 }, 'noprev' => { 'wrote' => 7 }, ('k' * 100) => { 'wrote' => 1, 'prev' => 0 } })
      assert_equal({ 'wrote' => 'x' * 200, 'prev' => 'y' * 200 }, kept['edge'])
      assert_equal({ 'wrote' => 7, 'prev' => nil }, kept['noprev'])
      assert_equal({ 'wrote' => 1, 'prev' => 0 }, kept['k' * 100])
      %w[x].each { |s| assert_nil restore_of.call(s) }
      assert_nil restore_of.call([])
      assert_nil restore_of.call({})
      assert_nil restore_of.call(5)
    end

    # ---- R4 M1: once, fresh, queuedOnce and callbackMore reach the server and come back ----

    test 'R4 M1: once, fresh, queuedOnce and callbackMore round trip' do
      slot = saved_slot({
        'forced' => [], 'live' => record('state' => 'queued', 'once' => true),
        'queuedOnce' => [record('knot' => 'q1', 'state' => 'queued', 'once' => true),
                         record('knot' => 'q2', 'state' => 'queued', 'fresh' => true)],
        'callback' => record('state' => 'missed', 'once' => true),
        'callbackMore' => [{ 'knot' => 'cb2', 'callLabel' => 'Boss', 'once' => true }, { 'knot' => 'cb3', 'once' => true }]
      })
      assert_equal true, slot['live']['once']
      assert_equal true, slot['callback']['once']
      assert_equal %w[q1 q2], slot['queuedOnce'].map { |r| r['knot'] }
      assert_equal true, slot['queuedOnce'][0]['once']
      assert_equal true, slot['queuedOnce'][1]['fresh']
      assert_equal %w[cb2 cb3], slot['callbackMore'].map { |r| r['knot'] }
      assert_equal 'Boss', slot['callbackMore'][0]['callLabel']
      assert_equal true, slot['callbackMore'][0]['once']
    end

    test 'R4 M1: a slot of only queuedOnce still counts as the slot shape' do
      slot = saved_slot({ 'queuedOnce' => [record('knot' => 'q1', 'state' => 'queued', 'once' => true)] })
      assert_equal 'q1', slot['queuedOnce'][0]['knot']
      refute slot.key?('knot')
    end

    test 'R4 M1: once and fresh must be booleans' do
      live = saved_live('once' => 'yes', 'fresh' => 1)
      refute live.key?('once')
      refute live.key?('fresh')
      live = saved_live('once' => false, 'fresh' => false)
      assert_equal false, live['once']
      assert_equal false, live['fresh']
    end

    test 'R4 M1: queuedOnce is capped at 8 and callbackMore at 7, in order' do
      many = (1..40).map { |i| record('knot' => "q#{i}", 'state' => 'queued', 'once' => true) }
      slot = saved_slot({ 'live' => record, 'queuedOnce' => many, 'callbackMore' => many })
      assert_equal (1..8).map { |i| "q#{i}" }, slot['queuedOnce'].map { |r| r['knot'] }
      assert_equal (1..7).map { |i| "q#{i}" }, slot['callbackMore'].map { |r| r['knot'] }
    end

    test 'R4 M1: junk in queuedOnce and callbackMore is dropped, good entries kept' do
      junk = ['a b', "a\nb", 'x' * 5000, nil, 5, ['a'], { 'knot' => '<bad>' }, { 'knot' => { 'x' => 1 } }]
      slot = saved_slot({ 'live' => record, 'queuedOnce' => junk + [record('knot' => 'good')], 'callbackMore' => junk + [{ 'knot' => 'ok' }] })
      assert_equal ['good'], slot['queuedOnce'].map { |r| r['knot'] }
      assert_equal ['ok'], slot['callbackMore'].map { |r| r['knot'] }
      slot = saved_slot({ 'live' => record, 'queuedOnce' => 'x', 'callbackMore' => 7 })
      refute slot.key?('queuedOnce')
      refute slot.key?('callbackMore')
    end

    test 'R4 M1: a slot of only a non-list queuedOnce saves nothing' do
      assert_nil saved_slot({ 'queuedOnce' => 'q1' })
    end

    test 'R4 M1: an old-shape slot without the new keys is unchanged' do
      slot = saved_slot({ 'forced' => [record('disableClose' => true)], 'live' => record, 'callback' => record('state' => 'missed') })
      assert_equal %w[forced live callback].sort, slot.keys.sort
      refute slot['live'].key?('once')
      refute slot['live'].key?('fresh')
    end

    test 'R4 M1: hostile arrays and nested junk are bounded and stripped' do
      nested = { 'knot' => 'n', 'state' => { 'a' => [1] }, 'once' => { 'x' => 1 }, 'setGlobalOnStart' => { 'g' => { 'deep' => [1] } }, 'evil' => 'x' * 100_000 }
      slot = saved_slot({ 'live' => record, 'queuedOnce' => Array.new(5000) { nested }, 'callbackMore' => Array.new(5000) { nested } })
      assert_equal 8, slot['queuedOnce'].length
      assert_equal 7, slot['callbackMore'].length
      slot['queuedOnce'].each { |r| assert_equal({ 'knot' => 'n' }, r) }
      assert_operator slot.to_json.bytesize, :<, 20_000
    end

    test 'R4 M1: the new fields survive a delta merge that changes the slot' do
      save({ 'history' => [], 'pendingCall' => { 'live' => record } })
      seq = @game.phone_sync_result[:seq]['dev']
      pending = { 'forced' => [], 'live' => record('state' => 'queued', 'once' => true),
                  'queuedOnce' => [record('knot' => 'q1', 'state' => 'queued', 'fresh' => true)],
                  'callback' => record('state' => 'missed', 'once' => true),
                  'callbackMore' => [{ 'knot' => 'cb2', 'once' => true }] }
      @game.send(:merge_phone_state!, { 'dev' => { 'seq' => seq, 'pendingCall' => pending } })
      got = @game.player_state.dig('phoneState', 'dev', 'pendingCall')
      assert_equal true, got['live']['once']
      assert_equal true, got['queuedOnce'][0]['fresh']
      assert_equal 'cb2', got['callbackMore'][0]['knot']
    end
  end
end
