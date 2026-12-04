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

    def assert_door_refused(game, room)
      assert_response :unprocessable_entity, response.body
      assert_not_includes game.reload.player_state['unlockedRooms'], room
    end

    def assert_object_refused(game, id)
      assert_response :unprocessable_entity, response.body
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
  end
end
