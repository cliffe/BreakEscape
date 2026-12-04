require 'test_helper'
require 'json'
require 'break_escape/scenario_binding'

module BreakEscape
  # SERVER_TRUST_FIX_PLAN.md S10, through the real POST /unlock: a biometric lock with
  # requiresSample opens only on a sample of a `requires` owner, at or above the threshold, whose
  # print node sits in a room the player has reached. The sample rides the unlock POST
  # (biometricSamples: [sample]) and is merged before the check, so no earlier sync is needed.
  class BiometricRequiresSampleRequestTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    # lobby (start) holds Cat's stamp and the signing case (object lock, Cat, threshold 0.5).
    # office (locked) holds Ann's mug. vault: a two-owner door (Ann, Bob), only Ann has a print.
    # old_vault: a biometric door without requiresSample (today's behaviour).
    def scenario
      {
        'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => {
            'type' => 'room_office',
            'connections' => { 'north' => 'vault', 'east' => 'office', 'west' => 'old_vault' },
            'objects' => [
              { 'type' => 'office-misc-stapler', 'id' => 'cat_stamp', 'name' => 'Stamp', 'takeable' => false,
                'hasFingerprint' => true, 'fingerprintOwner' => 'Cat' },
              { 'type' => 'briefcase', 'id' => 'signing_case', 'name' => 'Case', 'takeable' => false,
                'locked' => true, 'lockType' => 'biometric', 'requires' => 'Cat', 'requiresSample' => true,
                'biometricMatchThreshold' => 0.5,
                'contents' => [{ 'type' => 'notes', 'id' => 'record', 'name' => 'Record', 'takeable' => true }] },
              { 'type' => 'briefcase', 'id' => 'old_case', 'name' => 'Old case', 'takeable' => false,
                'locked' => true, 'lockType' => 'biometric', 'requires' => 'Cat', 'contents' => [] }
            ]
          },
          'office' => {
            'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k',
            'connections' => { 'west' => 'lobby' },
            'objects' => [{ 'type' => 'office-misc-cup', 'id' => 'ann_mug', 'name' => 'Mug', 'takeable' => false,
                            'hasFingerprint' => true, 'fingerprintOwner' => 'Ann' }]
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'biometric',
                       'requires' => %w[Ann Bob], 'requiresSample' => true,
                       'connections' => { 'south' => 'lobby' } },
          'old_vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'biometric',
                           'requires' => 'Ann', 'connections' => { 'east' => 'lobby' } }
        }
      }
    end

    def build(player: :test_user, scenario: self.scenario, rooms: nil, samples: nil)
      start = scenario['startRoom']
      state = { 'currentRoom' => start, 'unlockedRooms' => rooms || [start] }
      state['biometricSamples'] = samples if samples
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(player),
                         scenario: scenario, player_state: state)
    end

    def sample(owner, quality, room: 'lobby')
      { id: "s_#{owner}", type: 'fingerprint', owner: owner, ownerName: owner, quality: quality,
        sourceRoomId: room, sourceObjectId: 'x', collectedAt: '2026-12-04T10:00:00Z' }
    end

    def bio_unlock(game, type, id, samples = nil)
      body = { targetType: type, targetId: id, method: 'biometric' }
      body[:biometricSamples] = samples if samples
      post unlock_game_url(game), params: body, as: :json
    end

    REFUSAL_BODY = { 'success' => false, 'message' => 'Invalid attempt' }.freeze

    def assert_door_refused(game, room)
      assert_response :unprocessable_entity, response.body
      assert_equal REFUSAL_BODY, response.parsed_body, 'one refusal body for every sample failure (no oracle)'
      assert_not_includes game.reload.player_state['unlockedRooms'], room
    end

    def assert_object_refused(game, id)
      assert_response :unprocessable_entity, response.body
      assert_equal REFUSAL_BODY, response.parsed_body, 'one refusal body for every sample failure (no oracle)'
      assert_not_includes Array(game.reload.player_state['unlockedObjects']), id
    end

    # Door branch

    test 'door: a hostile biometric POST with no sample is refused' do
      game = build(rooms: %w[lobby office])
      bio_unlock(game, 'door', 'vault')
      assert_door_refused(game, 'vault')
    end

    test 'door: an honest sample in the same POST opens it with no earlier sync, and the sample is kept' do
      game = build(rooms: %w[lobby office])
      bio_unlock(game, 'door', 'vault', [sample('Ann', 0.8, room: 'office')])
      assert_response :success, response.body
      game.reload
      assert_includes game.player_state['unlockedRooms'], 'vault'
      assert_equal ['Ann'], game.player_state['biometricSamples'].map { |s| s['owner'] }
    end

    test 'door: a sample already synced passes without one in the POST' do
      game = build(rooms: %w[lobby office], samples: [sample('Ann', 0.8).stringify_keys])
      bio_unlock(game, 'door', 'vault')
      assert_response :success, response.body
    end

    test 'door: a sample whose print room was never reached is refused, and the merge still stands' do
      game = build
      bio_unlock(game, 'door', 'vault', [sample('Ann', 0.9, room: 'lobby')])
      assert_door_refused(game, 'vault')
      assert_equal ['Ann'], game.player_state['biometricSamples'].map { |s| s['owner'] },
                   'the merge stands even when the unlock is refused'
      assert_equal 'lobby', game.player_state['biometricSamples'].first['sourceRoomId'],
                   'the client sourceRoomId is stored but never trusted for the reach check'
    end

    test 'door: an invented owner is dropped by the merge and refused' do
      game = build(rooms: %w[lobby office])
      bio_unlock(game, 'door', 'vault', [sample('Mallory', 1.0)])
      assert_door_refused(game, 'vault')
      assert_empty Array(game.player_state['biometricSamples'])
    end

    test 'door: a requires owner with no print node (two-owner lock) is refused; the other owner passes' do
      game = build(rooms: %w[lobby office])
      bio_unlock(game, 'door', 'vault', [sample('Bob', 1.0)])
      assert_door_refused(game, 'vault')
      bio_unlock(game, 'door', 'vault', [sample('Ann', 0.6)])
      assert_response :success, response.body
    end

    test 'door: a low-quality sample (below the 0.4 default) is refused' do
      game = build(rooms: %w[lobby office])
      bio_unlock(game, 'door', 'vault', [sample('Ann', 0.39)])
      assert_door_refused(game, 'vault')
    end

    test 'door without requiresSample: opens on the method alone, as before' do
      game = build
      bio_unlock(game, 'door', 'old_vault')
      assert_response :success, response.body
      assert_includes game.reload.player_state['unlockedRooms'], 'old_vault'
    end

    # Object branch

    test 'object: no sample is refused; an honest sample opens it and returns its contents' do
      game = build
      bio_unlock(game, 'object', 'signing_case')
      assert_object_refused(game, 'signing_case')
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7)])
      assert_response :success, response.body
      body = JSON.parse(response.body)
      assert_equal ['record'], body['contents'].map { |c| c['id'] }
    end

    test 'object: a sample at exactly the threshold passes; just under is refused' do
      game = build
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.49)])
      assert_object_refused(game, 'signing_case')
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.5)])
      assert_response :success, response.body
    end

    test 'object: the float-noise lift just under 0.5 still passes (1e-9 tolerance)' do
      game = build
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.5 - 1e-12)])
      assert_response :success, response.body
    end

    test 'object without requiresSample: opens on the method alone, as before' do
      game = build
      bio_unlock(game, 'object', 'old_case')
      assert_response :success, response.body
    end

    test "another player's game: 403, nothing merged, nothing opened" do
      other = build(player: :other_user, rooms: %w[lobby office])
      bio_unlock(other, 'door', 'vault', [sample('Ann', 0.9)])
      assert_response :forbidden
      other.reload
      assert_not_includes other.player_state['unlockedRooms'], 'vault'
      assert_empty Array(other.player_state['biometricSamples'])
    end

    # m05's shipped two-owner lock: only torres_mug (torres_office) can be lifted

    test 'm05 data_center: a Halloran sample is refused, a reached Torres sample opens it' do
      m05 = JSON.parse(BreakEscape::ScenarioBinding.render(
        BreakEscape::Engine.root.join('scenarios', 'm05_insider_trading', 'scenario.json.erb').read, {}
      ))
      assert_equal true, m05['rooms']['data_center']['requiresSample']
      start = m05['startRoom']
      game = build(scenario: m05, rooms: [start, 'torres_office'])
      bio_unlock(game, 'door', 'data_center', [sample('Dr Ruth Halloran', 1.0)])
      assert_door_refused(game, 'data_center')
      bio_unlock(game, 'door', 'data_center', [sample('David Torres', 0.9, room: 'torres_office')])
      assert_response :success, response.body
      assert_includes game.reload.player_state['unlockedRooms'], 'data_center'
    end

    test 'm05 data_center: a Torres sample before torres_office is reached is refused' do
      m05 = JSON.parse(BreakEscape::ScenarioBinding.render(
        BreakEscape::Engine.root.join('scenarios', 'm05_insider_trading', 'scenario.json.erb').read, {}
      ))
      game = build(scenario: m05)
      bio_unlock(game, 'door', 'data_center', [sample('David Torres', 0.9, room: 'torres_office')])
      assert_door_refused(game, 'data_center')
    end

    # No growth on the POST path (review m4)

    test 'object: the same owner posted twice, and 60 samples in one POST, leave one entry per owner and at most 50' do
      game = build
      2.times { bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7)]) }
      assert_equal ['Cat'], game.reload.player_state['biometricSamples'].map { |s| s['owner'] }
      flood = Array.new(60) { |i| sample('Cat', 0.1).merge(id: "f#{i}") } + Array.new(60) { |i| sample("Invented#{i}", 0.9) }
      bio_unlock(game, 'object', 'signing_case', flood)
      samples = game.reload.player_state['biometricSamples']
      assert_equal ['Cat'], samples.map { |s| s['owner'] }
      assert_operator samples.size, :<=, Game::MAX_BIOMETRIC_SAMPLES
    end

    test 'a nested or oversized value in a posted sample is dropped or capped (review m3)' do
      game = build
      hostile = sample('Cat', 0.7).merge(pattern: { 'a' => ['x' * 5000] * 50 }, surface: 'y' * 5000, id: ['z'])
      bio_unlock(game, 'object', 'signing_case', [hostile])
      assert_response :success, response.body
      kept = game.reload.player_state['biometricSamples'].first
      assert_not kept.key?('pattern')
      assert_not kept.key?('id')
      assert_equal 200, kept['surface'].length
      assert kept.values.none? { |v| v.is_a?(Hash) || v.is_a?(Array) }
    end

    test 'a 20,000-digit integer in a posted sample is not stored (R2 MINOR 2)' do
      game = build
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7).merge(rating: Integer('9' * 20_000), id: 10**5000)])
      assert_response :success, response.body
      kept = game.reload.player_state['biometricSamples'].first
      assert_not kept.key?('rating')
      assert_not kept.key?('id')
      assert_operator game.player_state['biometricSamples'].to_json.length, :<, 1000
    end

    # R3 MINOR 1: a hand-made sample with a bad type is refused (422), never a 500

    { 'true' => true, 'an array' => [1], 'a hash' => { 'a' => 1 }, 'a non-numeric string' => 'high',
      'a string NaN' => 'NaN' }.each do |name, bad|
      test "POST /unlock: quality as #{name} is a 422, not a 500, and nothing is stored" do
        game = build
        bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7).merge(quality: bad)])
        assert_object_refused(game, 'signing_case')
        assert_empty Array(game.reload.player_state['biometricSamples'])
      end
    end

    test 'POST /unlock: a numeric-string quality is still accepted' do
      game = build
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', '0.7')])
      assert_response :success, response.body
      assert_in_delta 0.7, game.reload.player_state['biometricSamples'].first['quality']
    end

    test 'POST /unlock: collectedAt of another type is dropped, and a mixed pair does not 500' do
      game = build(samples: [{ 'owner' => 'Cat', 'quality' => 0.3, 'collectedAt' => '2026' }])
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7).merge(collectedAt: 5)])
      assert_response :success, response.body
      kept = game.reload.player_state['biometricSamples'].first
      assert_equal '2026', kept['collectedAt']
      assert_in_delta 0.7, kept['quality']
    end

    test 'POST /unlock: a stored collectedAt: true cannot make later honest posts 500' do
      game = build(samples: [{ 'owner' => 'Cat', 'quality' => 0.3, 'collectedAt' => true }])
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7)])
      assert_response :success, response.body
      assert_equal '2026-12-04T10:00:00Z', game.reload.player_state['biometricSamples'].first['collectedAt']
    end

    test 'POST /unlock: collectedAt: true on a first post is not stored' do
      game = build
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7).merge(collectedAt: true)])
      assert_response :success, response.body
      assert_not game.reload.player_state['biometricSamples'].first.key?('collectedAt')
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.8)])
      assert_response :success, response.body
    end

    test 'sync_state: bad quality and collectedAt types never 500' do
      game = build
      [true, [1], { 'a' => 1 }, 'x'].each do |bad|
        put sync_state_game_url(game), params: { biometricSamples: [sample('Cat', 0.7).merge(quality: bad)] }, as: :json
        assert_response :success, response.body
      end
      assert_empty Array(game.reload.player_state['biometricSamples'])
      put sync_state_game_url(game), params: { biometricSamples: [sample('Cat', 0.3).merge(collectedAt: '2026')] }, as: :json
      put sync_state_game_url(game), params: { biometricSamples: [sample('Cat', 0.7).merge(collectedAt: 5)] }, as: :json
      assert_response :success, response.body
      assert_equal '2026', game.reload.player_state['biometricSamples'].first['collectedAt']
    end

    test 'sync_state: a stored collectedAt: true does not 500 a later sync' do
      game = build(samples: [{ 'owner' => 'Cat', 'quality' => 0.3, 'collectedAt' => true }])
      put sync_state_game_url(game), params: { biometricSamples: [sample('Cat', 0.7)] }, as: :json
      assert_response :success, response.body
    end

    # Second step: the re-posted sample is merged and checked again

    test 'a requiresSample lock with a second step: the sample rides both posts, and nothing opens until both agree' do
      sc = scenario
      sc['rooms']['lobby']['objects'][1]['secondStep'] = { 'kind' => 'code', 'owner' => 'sam' }
      game = build(scenario: sc)
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7)])
      assert_response :success, response.body
      assert_equal true, response.parsed_body['secondStep'], response.body
      assert_not_includes Array(game.reload.player_state['unlockedObjects']), 'signing_case'
      assert_equal ['Cat'], game.player_state['biometricSamples'].map { |s| s['owner'] }
      game.lock_steps_map['object:signing_case'] = { 'id' => 'object:signing_case', 'kind' => 'code', 'n' => 0, 'tries' => 0,
                                                      'nonce' => 1, 'at' => 0, 'npcId' => 'sam', 'passed' => true }
      game.save!
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.7)])
      assert_response :success, response.body
      assert_includes game.reload.player_state['unlockedObjects'], 'signing_case'
    end

    test 'a requiresSample lock with a second step that passed still refuses a post with no print' do
      sc = scenario
      sc['rooms']['lobby']['objects'][1]['secondStep'] = { 'kind' => 'code', 'owner' => 'sam' }
      game = build(scenario: sc)
      game.lock_steps_map['object:signing_case'] = { 'id' => 'object:signing_case', 'kind' => 'code', 'n' => 0, 'tries' => 0,
                                                      'nonce' => 1, 'at' => 0, 'npcId' => 'sam', 'passed' => true }
      game.save!
      bio_unlock(game, 'object', 'signing_case')
      assert_object_refused(game, 'signing_case')
    end

    # Where a print node's room comes from (review m4)

    def node_room_scenario(holder)
      sc = scenario
      sc['rooms']['lobby']['objects'].reject! { |o| o['id'] == 'cat_stamp' }
      holder.call(sc)
      sc
    end

    test 'a print in a room NPC itemsHeld takes that room; the lock opens only once the room is reached' do
      sc = node_room_scenario(lambda { |c|
        c['rooms']['office']['npcs'] = [{ 'id' => 'clerk', 'displayName' => 'Clerk', 'npcType' => 'person',
                                           'itemsHeld' => [{ 'type' => 'notes', 'id' => 'cat_note', 'name' => 'Note', 'takeable' => true,
                                                              'hasFingerprint' => true, 'fingerprintOwner' => 'Cat' }] }]
      })
      game = build(scenario: sc)
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.9, room: 'office')])
      assert_object_refused(game, 'signing_case')
      game.player_state['unlockedRooms'] << 'office'
      game.save!
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.9, room: 'office')])
      assert_response :success, response.body
    end

    test 'a print on a top-level NPC takes the NPC roomId' do
      sc = node_room_scenario(lambda { |c|
        c['npcs'] = [{ 'id' => 'guard', 'displayName' => 'Guard', 'npcType' => 'person', 'roomId' => 'office',
                       'itemsHeld' => [{ 'type' => 'notes', 'id' => 'cat_note', 'name' => 'Note', 'takeable' => true,
                                          'hasFingerprint' => true, 'fingerprintOwner' => 'Cat' }] }]
      })
      game = build(scenario: sc)
      assert_equal ['office'], game.fingerprint_source_rooms('Cat')
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.9, room: 'lobby')])
      assert_object_refused(game, 'signing_case')
      game.player_state['unlockedRooms'] << 'office'
      game.save!
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.9, room: 'lobby')])
      assert_response :success, response.body
    end

    test 'a print in startItemsInInventory is carried: always reached' do
      sc = node_room_scenario(lambda { |c|
        c['startItemsInInventory'] = [{ 'type' => 'notes', 'id' => 'cat_note', 'name' => 'Note',
                                        'hasFingerprint' => true, 'fingerprintOwner' => 'Cat' }]
      })
      game = build(scenario: sc)
      assert_equal [:carried], game.fingerprint_source_rooms('Cat')
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.9, room: 'lobby')])
      assert_response :success, response.body
    end

    test 'a print only on a phone NPC has no room, so the lock refuses' do
      sc = node_room_scenario(lambda { |c|
        c['phoneNPCs'] = [{ 'id' => 'ph', 'displayName' => 'Phone', 'npcType' => 'phone',
                            'itemsHeld' => [{ 'type' => 'notes', 'id' => 'cat_note', 'name' => 'Note',
                                              'hasFingerprint' => true, 'fingerprintOwner' => 'Cat' }] }]
      })
      game = build(scenario: sc)
      assert_empty game.fingerprint_source_rooms('Cat')
      bio_unlock(game, 'object', 'signing_case', [sample('Cat', 0.9)])
      assert_object_refused(game, 'signing_case')
    end

    # The shipped locks, from the rendered scenarios (review m4)

    def shipped(dir)
      JSON.parse(BreakEscape::ScenarioBinding.render(
        BreakEscape::Engine.root.join('scenarios', dir, 'scenario.json.erb').read, {}
      ))
    end

    test 'm04 plant_room: no sample, a wrong owner and a print from an unreached room are refused; the honest lift opens it' do
      m04 = shipped('m04_critical_failure')
      game = build(scenario: m04, rooms: [m04['startRoom'], 'battery_hall_1'])
      bio_unlock(game, 'door', 'plant_room')
      assert_door_refused(game, 'plant_room')
      bio_unlock(game, 'door', 'plant_room', [sample('Nobody Else', 1.0)])
      assert_door_refused(game, 'plant_room')
      bio_unlock(game, 'door', 'plant_room', [sample('Robert Vance', 0.9, room: 'battery_hall_1')])
      assert_response :success, response.body
      other = build(scenario: m04)
      other_rooms = other.player_state['unlockedRooms']
      assert_not_includes other_rooms, 'battery_hall_1'
      bio_unlock(other, 'door', 'plant_room', [sample('Robert Vance', 0.9, room: 'battery_hall_1')])
      assert_door_refused(other, 'plant_room')
    end

    test 'm06 satoshi_signing_case: refused without a reached print, opens with the executive_wing lift' do
      m06 = shipped('m06_follow_the_money')
      game = build(scenario: m06, rooms: [m06['startRoom']])
      bio_unlock(game, 'object', 'satoshi_signing_case', [sample('Satoshi Nakamoto II', 1.0, room: 'executive_wing')])
      assert_object_refused(game, 'satoshi_signing_case')
      game = build(scenario: m06, rooms: [m06['startRoom'], 'executive_wing', 'satoshi_office'])
      bio_unlock(game, 'object', 'satoshi_signing_case')
      assert_object_refused(game, 'satoshi_signing_case')
      bio_unlock(game, 'object', 'satoshi_signing_case', [sample('Satoshi Nakamoto II', 0.9, room: 'executive_wing')])
      assert_response :success, response.body
    end

    test 'm09 plan_cabinet: its 0.5 threshold is enforced on the real object' do
      m09 = shipped('m09_digital_archaeology')
      game = build(scenario: m09, rooms: [m09['startRoom'], 'restricted_stacks', 'restricted_cage'])
      bio_unlock(game, 'object', 'plan_cabinet', [sample('Margaret Sorensen', 0.49, room: 'restricted_stacks')])
      assert_object_refused(game, 'plan_cabinet')
      bio_unlock(game, 'object', 'plan_cabinet', [sample('Margaret Sorensen', 0.5, room: 'restricted_stacks')])
      assert_response :success, response.body
    end
  end
end
