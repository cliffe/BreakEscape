require 'test_helper'

module BreakEscape
  # Friendface phone code review R4 (docs/achitechture/FRIENDFACE_PHONE_ITEM_CODE_REVIEW_R4.md).
  #
  # M1: a forged hostility KO in sync_state, then an `npc_defeated` add_object into any unlocked
  # room, let the client take any NPC's held items: the review's probe (game 1592) took Kevin's
  # server room keycard in m01 from reception while the IT room was still locked. The fixture
  # below has the same shape: start room `reception_area`, a locked `it_room` with Kevin, who holds
  # a lockpick and a keycard with no ids, as m01 has them.
  #
  # m2: a koImmune NPC's KO is refused by every record, not just the in-room drop.
  # m1: held items with no id get `<npcId>_held_<n>` at game creation, so drops are idempotent and
  # are listed in koDropPending after a reload.
  class ForgedKoDropTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    LOCKPICK = { 'type' => 'lockpick', 'name' => 'Lock Pick Kit', 'takeable' => true }.freeze
    KEYCARD = { 'type' => 'keycard', 'name' => 'Server Room Keycard', 'takeable' => true,
                'card_id' => 'server_keycard', 'opens_lock' => 'server_keycard' }.freeze

    def scenario
      {
        'scenario_brief' => 'Forged KO probe',
        'startRoom' => 'reception_area',
        'rooms' => {
          'reception_area' => {
            'type' => 'room_reception', 'connections' => { 'north' => 'it_room' }, 'objects' => [],
            'npcs' => [
              { 'id' => 'sarah', 'displayName' => 'Sarah', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                'itemsHeld' => [{ 'type' => 'key', 'name' => 'Office Key', 'takeable' => true }] },
              { 'id' => 'warden', 'displayName' => 'Warden', 'npcType' => 'person', 'koImmune' => true,
                'position' => { 'x' => 5, 'y' => 3 },
                'itemsHeld' => [{ 'type' => 'key', 'id' => 'warden_key', 'name' => 'Warden Key', 'takeable' => true }] },
              # A bed-bound patient is not a punch target; "true" as a string is not the Boolean flag
              { 'id' => 'patient', 'displayName' => 'Patient', 'npcType' => 'person', 'nonCombatant' => true,
                'position' => { 'x' => 6, 'y' => 3 },
                'itemsHeld' => [{ 'type' => 'key', 'id' => 'patient_key', 'name' => 'Patient Key', 'takeable' => true }] },
              { 'id' => 'stringly', 'displayName' => 'Stringly', 'npcType' => 'person', 'nonCombatant' => 'true',
                'position' => { 'x' => 7, 'y' => 3 },
                'itemsHeld' => [{ 'type' => 'key', 'id' => 'stringly_key', 'name' => 'Stringly Key', 'takeable' => true }] },
              # A phone NPC listed in a room, holding a keycard (m03's handler has this shape)
              { 'id' => 'handler', 'displayName' => 'Handler', 'npcType' => 'phone',
                'itemsHeld' => [{ 'type' => 'keycard', 'id' => 'relayed_keycard', 'name' => 'Relayed keycard', 'takeable' => true }] }
            ]
          },
          'it_room' => {
            'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'it_key',
            'connections' => { 'south' => 'reception_area' }, 'objects' => [],
            'npcs' => [
              { 'id' => 'kevin_park', 'displayName' => 'Kevin', 'npcType' => 'person',
                'position' => { 'x' => 4, 'y' => 4 }, 'itemsHeld' => [LOCKPICK.dup, KEYCARD.dup] }
            ]
          }
        }
      }
    end

    def build(player_state = {})
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'reception_area', 'unlockedRooms' => %w[reception_area] }.merge(player_state)
      )
    end

    def forge_ko(npc_id)
      put sync_state_game_url(@game), params: { npcHostility: { npc_id => { hostile: true, ko: true } } }, as: :json
      assert_response :success
    end

    def drop(npc_id, item, room: 'reception_area')
      post update_room_game_url(@game), params: {
        roomId: room, actionType: 'add_object', data: item.merge('x' => 64, 'y' => 64),
        sourceNpcId: npc_id, sourceType: 'npc_defeated'
      }, as: :json
      response
    end

    def added(room = 'reception_area')
      Array(@game.reload.player_state.dig('room_states', room, 'objects_added'))
    end

    def get_room(room_id)
      get room_game_url(@game, room_id: room_id), as: :json
      response.parsed_body['room']
    end

    test 'held items with no id get a stable id at game creation' do
      build
      kevin = @game.scenario_data['rooms']['it_room']['npcs'].first
      assert_equal %w[kevin_park_held_0 kevin_park_held_1], kevin['itemsHeld'].map { |i| i['id'] }
      sarah = @game.scenario_data['rooms']['reception_area']['npcs'].find { |n| n['id'] == 'sarah' }
      assert_equal ['sarah_held_0'], sarah['itemsHeld'].map { |i| i['id'] }
      warden = @game.scenario_data['rooms']['reception_area']['npcs'].find { |n| n['id'] == 'warden' }
      assert_equal ['warden_key'], warden['itemsHeld'].map { |i| i['id'] }, 'an authored id is kept'
    end

    test 'M1 (probe 1592): a forged hostility KO for unmet Kevin behind a locked door gives no keycard' do
      build
      # The KO claim against his own room: the room is locked
      post update_room_game_url(@game), params: {
        roomId: 'it_room', actionType: 'update_npc_state',
        data: { npcId: 'kevin_park', stateChanges: { isKO: true, currentHP: 0 } }
      }, as: :json
      assert_response :forbidden

      forge_ko('kevin_park')
      assert_equal false, @game.reload.player_state.dig('npcHostility', 'kevin_park', 'ko'),
                   'the hostility record keeps no KO for an NPC the player has not met'
      refute @game.send(:npc_defeated?, 'kevin_park')

      assert_equal 422, drop('kevin_park', KEYCARD.merge('id' => 'kevin_park_held_1')).status
      assert_equal 422, drop('kevin_park', LOCKPICK.merge('id' => 'kevin_park_held_0')).status
      assert_equal [], added

      post inventory_game_url(@game), params: {
        action_type: 'add', item: KEYCARD.merge('id' => 'kevin_park_held_1'), source_npc_id: 'kevin_park'
      }, as: :json
      refute_equal 200, response.status
      assert Array(@game.reload.player_state['inventory']).none? { |i| i['type'] == 'keycard' }
    end

    test 'M1: a hostility KO saved before the rule opens nothing for an unmet NPC' do
      build('npcHostility' => { 'kevin_park' => { 'hostile' => true, 'ko' => true } })
      refute @game.send(:npc_defeated?, 'kevin_park')
      assert_equal 422, drop('kevin_park', KEYCARD.merge('id' => 'kevin_park_held_1')).status
      assert_equal [], added
    end

    test 'M1: a met NPC KO by the hostility record still drops, and a retried drop is stored once' do
      build('unlockedRooms' => %w[reception_area it_room])
      get_room('it_room') # meets Kevin, as walking in does
      assert_response :success
      forge_ko('kevin_park')
      assert @game.reload.send(:npc_defeated?, 'kevin_park')
      # His drop lands in reception (he followed the player out), twice: one copy
      assert_equal 200, drop('kevin_park', KEYCARD.merge('id' => 'kevin_park_held_1')).status
      assert_equal 200, drop('kevin_park', KEYCARD.merge('id' => 'kevin_park_held_1')).status
      assert_equal ['kevin_park_held_1'], added.map { |o| o['id'] }
      assert_equal 'server_keycard', added.first['opens_lock']
      # The lockpick never landed: listed after a reload, and gone from the list once it lands
      assert_equal ['kevin_park_held_0'], get_room('it_room')['npcs'].first['koDropPending']
      assert_equal 200, drop('kevin_park', LOCKPICK.merge('id' => 'kevin_park_held_0')).status
      assert_nil get_room('it_room')['npcs'].first['koDropPending']
    end

    test 'm2: a koImmune NPC is never KO, by update_npc_state, the hostility record or a drop' do
      build
      get_room('reception_area')
      assert_includes @game.reload.player_state['encounteredNPCs'], 'warden'

      post update_room_game_url(@game), params: {
        roomId: 'reception_area', actionType: 'update_npc_state',
        data: { npcId: 'warden', stateChanges: { isKO: true, currentHP: 0 } }
      }, as: :json
      assert_response :unprocessable_entity
      assert_nil @game.reload.player_state.dig('room_states', 'reception_area', 'npc_states', 'warden')

      forge_ko('warden')
      assert_equal false, @game.reload.player_state.dig('npcHostility', 'warden', 'ko')
      assert_equal true, @game.player_state.dig('npcHostility', 'warden', 'hostile'), 'hostility itself is kept'

      # A record saved before the rule counts for nothing either
      state = @game.player_state.deep_dup
      state['npcHostility']['warden']['ko'] = true
      state['room_states'] ||= {}
      state['room_states']['reception_area'] ||= {}
      state['room_states']['reception_area']['npc_states'] = { 'warden' => { 'isKO' => true } }
      @game.update!(player_state: state)
      refute @game.send(:npc_defeated?, 'warden')
      assert_equal 422, drop('warden', { 'type' => 'key', 'id' => 'warden_key', 'name' => 'Warden Key' }).status
      assert_nil get_room('reception_area')['npcs'].find { |n| n['id'] == 'warden' }['koDropPending']
    end

    test 'a KO that is not true or false is refused and nothing is saved, for a KO-immune or an ordinary NPC' do
      build
      %w[warden handler sarah].each do |npc_id|
        ['true', 'false', 1, 0, ''].each do |value|
          post update_room_game_url(@game), params: {
            actionType: 'update_npc_state', roomId: 'reception_area',
            data: { npcId: npc_id, stateChanges: { isKO: value, currentHP: 0 } }
          }, as: :json
          assert_not_equal true, response.parsed_body['success'], "#{npc_id} isKO #{value.inspect}"
          states = @game.reload.player_state.dig('room_states', 'reception_area', 'npc_states') || {}
          assert_not states.key?(npc_id), "#{npc_id} isKO #{value.inspect} wrote #{states[npc_id].inspect}"
        end
      end
    end

    test 'an update with no isKO, and isKO false, are still saved' do
      build
      assert @game.update_npc_state!('reception_area', 'sarah', { 'isVisible' => false })
      assert @game.update_npc_state!('reception_area', 'sarah', { isKO: false })
    end

    test 'a nonCombatant NPC is never KO, by update_npc_state, the hostility record or a drop' do
      build
      get_room('reception_area')
      assert_includes @game.reload.player_state['encounteredNPCs'], 'patient'

      post update_room_game_url(@game), params: {
        roomId: 'reception_area', actionType: 'update_npc_state',
        data: { npcId: 'patient', stateChanges: { isKO: true, currentHP: 0 } }
      }, as: :json
      assert_response :unprocessable_entity
      assert_nil @game.reload.player_state.dig('room_states', 'reception_area', 'npc_states', 'patient')

      forge_ko('patient')
      assert_equal false, @game.reload.player_state.dig('npcHostility', 'patient', 'ko')

      # A client record saved in the room-state form and in the hostility form counts for nothing
      state = @game.player_state.deep_dup
      state['npcHostility']['patient']['ko'] = true
      state['room_states'] ||= {}
      state['room_states']['reception_area'] ||= {}
      state['room_states']['reception_area']['npc_states'] = { 'patient' => { 'isKO' => true } }
      @game.update!(player_state: state)
      refute @game.send(:npc_defeated?, 'patient')
      assert_equal 422, drop('patient', { 'type' => 'key', 'id' => 'patient_key', 'name' => 'Patient Key' }).status
      assert_nil get_room('reception_area')['npcs'].find { |n| n['id'] == 'patient' }['koDropPending']
    end

    test 'a forged hostile:true for a nonCombatant NPC is saved calm; a string "true" flag does not count' do
      build
      get_room('reception_area')
      put sync_state_game_url(@game), params: { npcHostility: {
        'patient' => { hostile: true, ko: false }, 'stringly' => { hostile: true, ko: false },
        'sarah' => { hostile: true, ko: false }
      } }, as: :json
      assert_response :success
      saved = @game.reload.player_state['npcHostility']
      assert_equal false, saved.dig('patient', 'hostile')
      assert_equal true, saved.dig('stringly', 'hostile'), 'nonCombatant "true" is not the Boolean flag'
      assert_equal true, saved.dig('sarah', 'hostile')
    end

    test 'the client payload carries a nonCombatant NPC calm even from an older hostile record' do
      build
      state = @game.player_state.deep_dup
      state['npcHostility'] = { 'patient' => { 'hostile' => true, 'ko' => false },
                                'stringly' => { 'hostile' => true, 'ko' => false },
                                'sarah' => { 'hostile' => true, 'ko' => false } }
      @game.update!(player_state: state)
      out = @game.npc_hostility_for_client
      assert_equal false, out.dig('patient', 'hostile')
      assert_equal true, out.dig('stringly', 'hostile')
      assert_equal true, out.dig('sarah', 'hostile')
      assert_equal true, @game.player_state.dig('npcHostility', 'patient', 'hostile'), 'the stored record is not rewritten'
    end

    test 'the scenario payload serves a nonCombatant NPC calm and standing from a stale hostile, KO record (delta t2, t4)' do
      build
      state = @game.player_state.deep_dup
      state['npcHostility'] = { 'patient' => { 'hostile' => true, 'ko' => true, 'koRoom' => 'reception_area',
                                               'koX' => 300, 'koY' => 400, 'facing' => 'left' },
                                'sarah' => { 'hostile' => true, 'ko' => false } }
      @game.update!(player_state: state)
      get scenario_game_url(@game)
      assert_response :success
      saved = response.parsed_body['savedNpcHostility']
      assert_equal({ 'hostile' => false, 'ko' => false }, saved['patient'])
      assert_equal true, saved.dig('sarah', 'hostile'), 'a combatant keeps its record'
      assert_equal true, @game.reload.player_state.dig('npcHostility', 'patient', 'hostile'), 'the stored record is not rewritten'
    end

    test 'a stale KO fall spot does not move a nonCombatant NPC (delta t4)' do
      build
      state = @game.player_state.deep_dup
      state['npcHostility'] = { 'patient' => { 'hostile' => false, 'ko' => true, 'koRoom' => 'reception_area', 'koX' => 300, 'koY' => 400 } }
      @game.update!(player_state: state)
      assert_empty @game.ko_positions
      patient = get_room('reception_area')['npcs'].find { |n| n['id'] == 'patient' }
      assert_equal({ 'x' => 6, 'y' => 3 }, patient['position'], 'stands at its scenario spot')
    end

    test 'a npcKo gate on a nonCombatant NPC is never met, even with a forged KO' do
      build
      get_room('reception_area')
      forge_ko('patient')
      refute BreakEscape::ServerEvidence.met?(@game.reload, { 'npcKo' => 'patient' })
    end

    test 'a non-Boolean nonCombatant is not the flag: the NPC is still KO-claimable' do
      build
      get_room('reception_area')
      assert_includes @game.reload.player_state['encounteredNPCs'], 'stringly'
      assert @game.npc_ko_claimable?('stringly')
      refute @game.npc_ko_claimable?('patient')
      forge_ko('stringly')
      assert_equal true, @game.reload.player_state.dig('npcHostility', 'stringly', 'ko')
    end

    test 'the narrow room-NPC stubs carry nonCombatant, so a narrow load also refuses the KO' do
      build
      stubs = @game.send(:narrow_room_npc_stubs)
      assert_equal true, stubs.find { |n| n['id'] == 'patient' }['nonCombatant']
      narrow = BreakEscape::Game.select(:id, :player_state).find(@game.id)
      refute narrow.has_attribute?(:scenario_data)
      refute narrow.send(:ko_claimable_room_npc_ids).include?('patient')
      assert narrow.send(:ko_claimable_room_npc_ids).include?('stringly')
    end

    test 'the honest KO: a met NPC in its own unlocked room, by update_npc_state, then its id-less item drops' do
      build
      get_room('reception_area') # meets Sarah
      post update_room_game_url(@game), params: {
        roomId: 'reception_area', actionType: 'update_npc_state',
        data: { npcId: 'sarah', stateChanges: { isKO: true, currentHP: 0 } }
      }, as: :json
      assert_response :success
      assert_equal 200, drop('sarah', { 'type' => 'key', 'id' => 'sarah_held_0', 'name' => 'Office Key' }).status
      assert_equal 200, drop('sarah', { 'type' => 'key', 'id' => 'sarah_held_0', 'name' => 'Office Key' }).status
      assert_equal ['sarah_held_0'], added.map { |o| o['id'] }
    end

    test 'M1: a phone NPC listed in a room is never KO, so a forged KO drops nothing' do
      build
      get_room('reception_area')
      assert_includes @game.reload.player_state['encounteredNPCs'], 'handler'
      forge_ko('handler')
      assert_equal false, @game.reload.player_state.dig('npcHostility', 'handler', 'ko')
      assert_equal 422, drop('handler', { 'type' => 'keycard', 'id' => 'relayed_keycard', 'name' => 'Relayed keycard' }).status
      assert_equal [], added
    end

    # Code review R5 M1 (FRIENDFACE_PHONE_ITEM_CODE_REVIEW_R5.md, probe game 1650): update_room
    # move_npc put unmet Kevin, from his locked room, into unlocked reception; GET /room then
    # served him there and recorded him met, so a forged KO stood and his keycard and lockpick
    # were taken with only reception unlocked. Nothing in the game called move_npc: it is gone.
    test 'R5 M1 (probe 1650): move_npc cannot bring unmet Kevin out of his locked room to be met and robbed' do
      build
      post update_room_game_url(@game), params: {
        roomId: 'reception_area', actionType: 'move_npc',
        data: { npcId: 'kevin_park', fromRoom: 'it_room', toRoom: 'reception_area' }
      }, as: :json
      assert_response :bad_request
      assert_nil @game.reload.player_state.dig('room_states', 'reception_area', 'npcs_added')

      refute(get_room('reception_area')['npcs'].any? { |n| n['id'] == 'kevin_park' }, 'Kevin is not served in reception')
      refute_includes Array(@game.reload.player_state['encounteredNPCs']), 'kevin_park'

      forge_ko('kevin_park')
      assert_equal false, @game.reload.player_state.dig('npcHostility', 'kevin_park', 'ko')
      assert_equal 422, drop('kevin_park', KEYCARD.merge('id' => 'kevin_park_held_1')).status
      assert_equal [], added
      [KEYCARD.merge('id' => 'kevin_park_held_1'), LOCKPICK.merge('id' => 'kevin_park_held_0')].each do |item|
        post inventory_game_url(@game), params: { action_type: 'add', item: item, source_npc_id: 'kevin_park' }, as: :json
        refute_equal 200, response.status, "#{item['name']} was handed over"
      end
      inventory = Array(@game.reload.player_state['inventory'])
      assert inventory.none? { |i| %w[keycard lockpick].include?(i['type']) }, inventory.inspect
      assert_equal %w[reception_area], @game.player_state['unlockedRooms']
    end

    test 'R5 M1: a server-side NPC move stores one copy of the NPC however often it runs' do
      build('unlockedRooms' => %w[reception_area it_room])
      3.times { assert @game.move_npc_to_room!('kevin_park', 'it_room', 'reception_area') }
      stored = @game.reload.player_state.dig('room_states', 'reception_area', 'npcs_added')
      assert_equal ['kevin_park'], stored.map { |n| n['id'] }
    end

    test 'R5 m1: an old save with a KO and no met record lists the owed drop on the first load' do
      build('unlockedRooms' => %w[reception_area it_room],
            'npcHostility' => { 'kevin_park' => { 'hostile' => true, 'ko' => true } })
      refute_includes Array(@game.player_state['encounteredNPCs']), 'kevin_park'
      kevin = get_room('it_room')['npcs'].find { |n| n['id'] == 'kevin_park' }
      assert_equal %w[kevin_park_held_0 kevin_park_held_1], kevin['koDropPending']
      assert_includes @game.reload.player_state['encounteredNPCs'], 'kevin_park'
    end
  end
end
