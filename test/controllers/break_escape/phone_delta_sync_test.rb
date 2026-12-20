require 'test_helper'

# The phone delta over HTTP (PHONE_STATE_DELTA_SYNC plan 3.2, 3.4, 3.6): sync_state answers
# `phoneSeq` (cursors the request wrote or matched) and `phoneResync` (refused deltas), each omitted
# when empty; the bootstrap states `savedPhoneSeq`; `PHONE_DELTA_ANSWERS` is the off switch.
module BreakEscape
  class PhoneDeltaSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner   = break_escape_demo_users(:test_user)

      PlayerPreference.find_or_create_by!(player: @owner) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end

      @game = Game.create!(
        mission: @mission, player: @owner,
        scenario_data: {
          'startRoom' => 'lobby',
          'rooms' => { 'lobby' => { 'type' => 'room_office', 'locked' => false, 'connections' => {}, 'objects' => [], 'npcs' => [] } },
          'globalVariables' => {}
        },
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => [],
                        'inventory' => [], 'globalVariables' => {}, 'notes' => [] }
      )
    end

    def row(text, stamp)
      { 'type' => 'npc', 'text' => text, 'timestamp' => stamp, 'read' => false }
    end

    def rows(count, from: 1)
      (from...(from + count)).map { |i| row("text #{i}", 1000 + i) }
    end

    def sync(params)
      put sync_state_game_url(@game), params: params, as: :json
      assert_response :success
      response.parsed_body
    end

    def ps
      @game.reload.player_state
    end

    def scenario_json
      get scenario_game_url(@game)
      assert_response :success
      response.parsed_body
    end

    def with_answers(value)
      original = GamesController::PHONE_DELTA_ANSWERS
      GamesController.send(:remove_const, :PHONE_DELTA_ANSWERS)
      GamesController.const_set(:PHONE_DELTA_ANSWERS, value)
      yield
    ensure
      GamesController.send(:remove_const, :PHONE_DELTA_ANSWERS)
      GamesController.const_set(:PHONE_DELTA_ANSWERS, original)
    end

    test 'a whole form is listed in phoneSeq; a delta is listed with its new cursor' do
      body = sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(3) } })
      assert_equal({ 'dev' => 3 }, body['phoneSeq'])
      refute body.key?('phoneResync')

      body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 3, 'after' => ['npc', 1003, 6], 'add' => rows(1, from: 4) } })
      assert_equal({ 'dev' => 4 }, body['phoneSeq'])
      assert_equal 4, ps.dig('phoneState', 'dev', 'history').length
    end

    test 'a pure duplicate delta is listed and saves nothing new' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(3) } })
      delta = { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3) }
      body = sync(clientTs: 1001, phoneState: { 'dev' => delta })
      assert_equal({ 'dev' => 3 }, body['phoneSeq'])
      assert_equal 3, ps.dig('phoneState', 'dev', 'history').length
    end

    test 'a refused delta is listed in phoneResync and changes nothing' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(3) } })
      before = ps['phoneState']
      body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 7, 'add' => [] }, 'new' => { 'seq' => 2, 'add' => [] } })
      assert_equal %w[dev new], body['phoneResync']
      refute body.key?('phoneSeq')
      assert_equal before, ps['phoneState']
    end

    test 'keys are omitted when empty: a sync with no phone change answers exactly success' do
      assert_equal({ 'success' => true }, sync(clientTs: 1000, phoneState: {}))
      assert_equal({ 'success' => true }, sync(clientTs: 1001, globalVariables: { 'a' => 1 }))
    end

    test 'mixed body: one contact accepted, one refused' do
      sync(clientTs: 1000, phoneState: { 'a' => { 'history' => rows(2) }, 'b' => { 'history' => rows(2) } })
      body = sync(clientTs: 1001, phoneState: {
                    'a' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3) },
                    'b' => { 'seq' => 5, 'add' => [] }
                  })
      assert_equal({ 'a' => 3 }, body['phoneSeq'])
      assert_equal %w[b], body['phoneResync']
    end

    test 'over the 512 kB cap: notSaved, neither phoneState nor phoneSeq written, no answer lists' do
      big = (1..9).map { |i| { 'type' => 'npc', 'text' => 'x' * 4000, 'timestamp' => i } }
      body = sync(clientTs: 1000, phoneState: (1..30).to_h { |n| ["npc_#{n}", { 'history' => big }] })
      assert_equal ['phoneState'], body['notSaved']
      refute body.key?('phoneSeq')
      refute body.key?('phoneResync')
      refute ps.key?('phoneState')
      refute ps.key?('phoneSeq')
    end

    test 'stale: a stale clientTs delta merges nothing and lists nothing' do
      sync(clientTs: 5000, phoneState: { 'dev' => { 'history' => rows(2) } })
      body = sync(clientTs: 1, phoneState: { 'dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3) } })
      assert_equal true, body['stale']
      refute body.key?('phoneSeq')
      refute body.key?('phoneResync')
      assert_equal 2, ps.dig('phoneState', 'dev', 'history').length
    end

    test 'stale-but-recent: a contact claimed in the ring merges nothing; an unclaimed one merges and the stale answer carries phoneSeq' do
      sync(clientTs: 2998, phoneState: { 'bob' => { 'history' => rows(2) } })
      sync(clientTs: 2999, globalVariables: { 'base' => 1 })
      sync(clientTs: 3001, phoneState: { 'alice' => { 'history' => rows(2) } })
      sync(clientTs: 3002, phoneState: { 'alice' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3) } })
      body = sync(clientTs: 3000, phoneState: {
                    'alice' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(2, from: 3) },
                    'bob' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3) }
                  })
      assert_equal true, body['stale']
      assert_equal 3, ps.dig('phoneState', 'alice', 'history').length, 'alice is claimed by the newer request'
      assert_equal 3, ps.dig('phoneState', 'bob', 'history').length, 'bob is unclaimed and merges'
      assert_equal({ 'bob' => 3 }, body['phoneSeq'])
      refute body.key?('phoneResync')
    end

    test 'stale-but-recent: a refused delta puts phoneResync on the stale answer' do
      sync(clientTs: 2999, globalVariables: { 'base' => 1 })
      sync(clientTs: 3001, phoneState: { 'alice' => { 'history' => rows(2) } })
      body = sync(clientTs: 3000, phoneState: { 'bob' => { 'seq' => 4, 'after' => ['npc', 1, 1], 'add' => [] } })
      assert_equal true, body['stale']
      assert_equal %w[bob], body['phoneResync']
    end

    test 'the bootstrap states savedPhoneSeq: one integer per stored contact, the history length for an old save' do
      @game.update!(player_state: @game.player_state.merge('phoneState' => {
                                                             'old' => { 'history' => rows(4) }, 'new' => { 'history' => rows(2) }
                                                           }, 'phoneSeq' => { 'new' => 9, 'gone' => 3 }))
      boot = scenario_json
      assert_equal({ 'old' => 4, 'new' => 9 }, boot['savedPhoneSeq'])
      assert_equal @game.reload.player_state['phoneState'], boot['savedPhoneState'], 'entries are exactly the stored entries'
      refute boot['savedPhoneState']['old'].key?('seq')
    end

    test 'the bootstrap has no savedPhoneSeq for a game with no phone state' do
      refute scenario_json.key?('savedPhoneSeq')
    end

    test 'with PHONE_DELTA_ANSWERS false neither the answer nor the bootstrap carries a cursor, and the server still merges deltas' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(2) } })
      with_answers(false) do
        body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3) } })
        refute body.key?('phoneSeq')
        assert_equal 3, ps.dig('phoneState', 'dev', 'history').length
        assert body['success']
        refute scenario_json.key?('savedPhoneSeq')
        assert scenario_json.key?('savedPhoneState')
      end
      assert scenario_json.key?('savedPhoneSeq')
    end

    test 'an undated stored row: after [type, 0, length] is accepted over the real route; a null in the array is refused' do
      undated = { 'type' => 'npc', 'text' => 'abcdef', 'read' => false }
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => [undated] } })
      assert_nil ps.dig('phoneState', 'dev', 'history', 0, 'timestamp')

      body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 1, 'after' => ['npc', nil, 6], 'add' => rows(1, from: 2) } })
      assert_equal ['dev'], body['phoneResync'], 'the null is stripped by the parser, so the array has two members'
      assert_equal 1, ps.dig('phoneState', 'dev', 'history').length

      body = sync(clientTs: 1002, phoneState: { 'dev' => { 'seq' => 1, 'after' => ['npc', 0, 6], 'add' => rows(1, from: 2) } })
      assert_equal({ 'dev' => 2 }, body['phoneSeq'])
      refute body.key?('phoneResync')
      assert_equal 2, ps.dig('phoneState', 'dev', 'history').length
    end

    test 'nil members of add are dropped by the request parser, so the cursor counts one fewer than the page sent' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(1) } })
      body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 1, 'after' => ['npc', 1001, 6],
                                                           'add' => [nil, 'x', row('text 2', 1002)] } })
      assert_equal({ 'dev' => 3 }, body['phoneSeq'], 'the nil is gone before the model sees the array: 1 + 2, not 1 + 3')
      assert_equal ['text 1', 'text 2'], ps.dig('phoneState', 'dev', 'history').map { |m| m['text'] }
    end

    test 'a pure duplicate over HTTP does not move updated_at' do
      # No clientTs: a numeric one is recorded in the sync ring, which would move updated_at by itself.
      sync(phoneState: { 'dev' => { 'history' => rows(3) } })
      stamp = @game.reload.updated_at
      body = sync(phoneState: { 'dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3) } })
      assert_equal({ 'dev' => 3 }, body['phoneSeq'])
      assert_equal stamp, @game.reload.updated_at
    end

    test 'a fields-only delta with add [] is accepted and states the cursor' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(2) } })
      body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => [], 'currentKnot' => 'k1' } })
      assert_equal({ 'dev' => 2 }, body['phoneSeq'])
      refute body.key?('phoneResync')
      assert_equal 'k1', ps.dig('phoneState', 'dev', 'currentKnot')
      assert_equal 2, ps.dig('phoneState', 'dev', 'history').length
    end

    test 'with PHONE_DELTA_ANSWERS false a refused delta is still listed in phoneResync' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(2) } })
      with_answers(false) do
        body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 9, 'add' => [] } })
        assert_equal ['dev'], body['phoneResync']
        refute body.key?('phoneSeq')
      end
    end

    test 'a phone delta that appends a row and patches a field issues no scenario_data load' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(2) } })
      count = 0
      sub = ActiveSupport::Notifications.subscribe('sql.active_record') do |*, payload|
        sql = payload[:sql].to_s
        count += 1 if sql.start_with?('SELECT') && sql.include?('"scenario_data"') && !sql.include?('*')
      end
      body = sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'add' => rows(1, from: 3),
                                                           'currentKnot' => 'next' } })
      ActiveSupport::Notifications.unsubscribe(sub)
      assert_equal({ 'dev' => 3 }, body['phoneSeq'])
      assert_equal 'next', ps.dig('phoneState', 'dev', 'currentKnot')
      assert_equal 0, count
    end

    test 'no forging: a delta with deferredGlobals, deferredTags and call records leaves progress state untouched' do
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(1) } })
      keys = %w[globalVariables inventory unlockedRooms unlockedObjects objectives submitted_flags room_states]
      before = ps.slice(*keys)
      sync(clientTs: 1001, phoneState: { 'dev' => {
             'seq' => 1, 'after' => ['npc', 1001, 6], 'add' => rows(1, from: 2),
             'deferredGlobals' => { 'boss_key' => true }, 'deferredGlobalsBase' => { 'boss_key' => false },
             'deferredTags' => ['unlock_door:vault', 'give_item:key'],
             'pendingCall' => { 'live' => { 'knot' => 'ring', 'state' => 'ringing', 'setGlobalOnStart' => { 'door_open' => true } } }
           } })
      assert_equal before, ps.slice(*keys)
    end

    test 'hostile ids and seq values over HTTP: nothing raises, ids are echoed only inside JSON' do
      markup = "<img src=x onerror=alert(1)>#{'a' * 70}"
      body = sync(clientTs: 1000, phoneState: { markup => { 'seq' => 5, 'add' => [] }, 'bad' => { 'seq' => 1_000_001 },
                                               'str' => { 'seq' => '2' }, 'flt' => { 'seq' => 2.5 } })
      assert_equal [markup, 'bad'], body['phoneResync']
      assert_equal 'application/json', response.media_type
    end

    test 'R4 M1: a reload mid-queue gets queuedOnce, callbackMore, once and fresh back, bounded, via save then delta' do
      rec = lambda do |knot, extra = {}|
        { 'knot' => knot, 'state' => 'queued', 'onMissed' => 'callback', 'disableClose' => false }.merge(extra)
      end
      slot = { 'forced' => [], 'live' => rec.call('x1', 'once' => true),
               'queuedOnce' => [rec.call('q1', 'once' => true), rec.call('q2', 'fresh' => true)],
               'callback' => rec.call('a1', 'state' => 'missed', 'once' => true),
               'callbackMore' => [{ 'knot' => 'b1', 'once' => true }] }
      sync(clientTs: 1000, phoneState: { 'dev' => { 'history' => rows(2), 'pendingCall' => slot } })
      # a later save changes the slot as a delta (the page sends the changed field only)
      slot2 = slot.merge('queuedOnce' => slot['queuedOnce'] + [rec.call('q3', 'fresh' => true)],
                         'callbackMore' => slot['callbackMore'] + Array.new(30) { |i| { 'knot' => "m#{i}", 'once' => true } })
      sync(clientTs: 1001, phoneState: { 'dev' => { 'seq' => 2, 'after' => ['npc', 1002, 6], 'pendingCall' => slot2 } })

      saved = scenario_json['savedPhoneState']['dev']['pendingCall']
      assert_equal true, saved['live']['once']
      assert_equal %w[q1 q2 q3], saved['queuedOnce'].map { |r| r['knot'] }
      assert_equal true, saved['queuedOnce'][1]['fresh']
      assert_equal true, saved['callback']['once']
      assert_equal 'b1', saved['callbackMore'][0]['knot']
      assert_equal 7, saved['callbackMore'].length, 'callbackMore stays capped at 7'
    end
  end
end
