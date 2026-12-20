require 'test_helper'
require_relative '../../support/access_model_scenario'

module BreakEscape
  # Access model step 3 (ACCESS_MODEL_PLAN.md sections 4 and 6): POST /clone_card and
  # the rfid access-list branch of POST /unlock, for doors and objects.
  class AccessModelRfidTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    CLONER = AccessModelScenario::CLONER
    JAKE_CARD_ID = AccessModelScenario::JAKE_CARD['card_id']
    EXEC_CARD_ID = AccessModelScenario::EXEC_CARD['card_id']
    POWER_CARD_ID = AccessModelScenario::POWER_CARD['card_id']

    def build(player_state = {})
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(:test_user),
        scenario: AccessModelScenario.routes_scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[len jake dana exec imran gary] }.merge(player_state)
      )
    end

    def keycard(id)
      @game.scenario_data['rooms']['lobby']['objects'].find { |o| o['id'] == id }
    end

    def clone_card(card_id, npc_id: nil, object_id: nil, held_card: nil)
      post clone_card_game_url(@game), params: { card_id: card_id, npc_id: npc_id, object_id: object_id,
                                                 held_card: held_card }.compact, as: :json
      response.parsed_body
    end

    def door(room_id, card_ids: nil)
      params = { targetType: 'door', targetId: room_id, method: 'rfid' }
      params[:card_ids] = card_ids unless card_ids.nil?
      post unlock_game_url(@game), params: params, as: :json
      response.parsed_body
    end

    def object(object_id, card_ids: nil)
      params = { targetType: 'object', targetId: object_id, method: 'rfid' }
      params[:card_ids] = card_ids unless card_ids.nil?
      post unlock_game_url(@game), params: params, as: :json
      response.parsed_body
    end

    def assert_refused(body, reason: nil)
      assert_response :unprocessable_entity
      assert_equal false, body['success']
      if reason
        assert_equal reason, body['reason']
      else
        refute body.key?('reason'), "unexpected reason #{body['reason']}"
      end
    end

    # ---- POST /clone_card ------------------------------------------------------------

    test 'an NPC source records its own card' do
      build('inventory' => [CLONER.dup])
      assert_equal({ 'success' => true, 'recorded' => true }, clone_card(JAKE_CARD_ID, npc_id: 'jake'))
      assert_equal({ 'source' => { 'npc' => 'jake' }, 'uidOnly' => false }, @game.reload.player_state['serverClones'][JAKE_CARD_ID])
    end

    test 'a DESFire card is recorded UID-only' do
      build('inventory' => [CLONER.dup])
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      assert_equal true, @game.reload.player_state['serverClones'][EXEC_CARD_ID]['uidOnly']
    end

    test 'an NPC with no met record in a reached room is recorded at the clone (Gap B); one not cloneable is refused' do
      build('inventory' => [CLONER.dup], 'encounteredNPCs' => [])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      assert_response :success
      assert_includes @game.reload.player_state['encounteredNPCs'], 'jake'

      data = AccessModelScenario.routes_scenario
      data['rooms']['finance']['npcs'].find { |n| n['id'] == 'jake' }['cloneable'] = false
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data, player_state: { 'inventory' => [CLONER.dup], 'encounteredNPCs' => ['jake'] })
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      assert_response :forbidden
      assert_empty @game.reload.player_state['serverClones']
    end

    test 'a keycard held in the inventory is a source' do
      build('inventory' => [CLONER.dup, keycard_item('visitor_badge')])
      assert_equal true, clone_card('VISITOR-07', object_id: 'visitor_badge')['recorded']
      assert_equal({ 'object' => 'visitor_badge' }, @game.reload.player_state['serverClones']['VISITOR-07']['source'])
    end

    test 'a keycard in a reachable room is a source' do
      build('inventory' => [CLONER.dup])
      assert_equal true, clone_card('VISITOR-07', object_id: 'visitor_badge')['recorded']
    end

    test 'a keycard inside a locked container is refused until it is unlocked' do
      build('inventory' => [CLONER.dup])
      clone_card('SAFE-01', object_id: 'safe_badge')
      assert_response :forbidden
      @game.unlock_object!('lobby_safe')
      assert_equal true, clone_card('SAFE-01', object_id: 'safe_badge')['recorded']
    end

    test 'a card_id that is not the source card records nothing' do
      build('inventory' => [CLONER.dup])
      assert_equal({ 'success' => true, 'recorded' => false }, clone_card('MASTER-99', npc_id: 'jake'))
      assert_equal({ 'success' => true, 'recorded' => false }, clone_card(JAKE_CARD_ID, object_id: 'visitor_badge'))
      assert_empty @game.reload.player_state['serverClones']
    end

    test 'no card copier is refused' do
      build
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      assert_response :forbidden
      clone_card('VISITOR-07', object_id: 'visitor_badge')
      assert_response :forbidden
      assert_empty @game.reload.player_state['serverClones']
    end

    # ---- POST /unlock, rfid doors with an access list --------------------------------

    test 'a role-list door opens for a held keycard of an admitted identity' do
      build('inventory' => [keycard_item('jake_spare')])
      body = door('records', card_ids: [JAKE_CARD_ID])
      assert_response :success, body.inspect
      assert_includes @game.reload.player_state['unlockedRooms'], 'records'
    end

    test 'a role-list door opens for a server-recorded copy while the copier is held' do
      build('inventory' => [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      door('records', card_ids: [JAKE_CARD_ID])
      assert_response :success
    end

    test 'the same copy is refused once the copier is no longer held' do
      build('inventory' => [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      @game.reload.remove_inventory_item!('card_copier')
      assert_refused door('records', card_ids: [JAKE_CARD_ID])
    end

    test 'a copy only in the copier saved_cards list is refused' do
      cloner = CLONER.merge('saved_cards' => [{ 'card_id' => JAKE_CARD_ID, 'rfid_protocol' => 'EM4100' }])
      build('inventory' => [cloner])
      assert_refused door('records', card_ids: [JAKE_CARD_ID])
    end

    # Branch review R1 case F (SYNC_DELTAS_BUILD_LOG, game 1972): a copy made on pre-branch code
    # (update_saved_cards, no serverClones record) is listed but, since the branch validates access
    # against serverClones, would be refused after a reload. Cheat policy q78: access honest play
    # reached must not be refused. When the server can still confirm the player could have cloned the
    # card (the holder NPC encountered, a cloner held), the bootstrap backfills a serverClones record.
    test 'case F: a legacy copy the server can confirm is backfilled and opens its door after a reload' do
      cloner = CLONER.merge('saved_cards' => [{ 'card_id' => POWER_CARD_ID, 'name' => 'Power room card',
                                                'rfid_protocol' => 'EM4100' }])
      build('inventory' => [cloner]) # gary encountered, cloner held, no serverClones record
      assert_refused door('power_room', card_ids: [POWER_CARD_ID]) # the regression before the bootstrap

      get scenario_game_url(@game) # the branch bootstrap runs
      assert_response :success
      record = @game.reload.player_state['serverClones'][POWER_CARD_ID]
      assert record, 'a serverClones record was backfilled'
      assert_equal true, record['backfilled']
      assert record['source'].key?('npc'), 'the source is the confirmed holder the player met'
      assert_equal [POWER_CARD_ID], stored_cards.map { |c| c['card_id'] }, 'the copy stays listed'

      door('power_room', card_ids: [POWER_CARD_ID])
      assert_response :success, 'honest access the player reached is restored'
      assert_includes @game.reload.player_state['unlockedRooms'], 'power_room'
    end

    # q78, the other direction: a legacy copy the server cannot confirm (the holder was never met and
    # no keycard object carries the id) is access honest play could never reach, so the bootstrap
    # drops it from the list rather than mint a record, and it stays refused.
    test 'case F: a legacy copy of a card the player never met is dropped and stays refused' do
      cloner = CLONER.merge('saved_cards' => [{ 'card_id' => POWER_CARD_ID, 'name' => 'Power room card',
                                                'rfid_protocol' => 'EM4100' }])
      build('inventory' => [cloner], 'encounteredNPCs' => %w[len jake dana]) # gary and imran not met

      get scenario_game_url(@game)
      assert_response :success
      @game.reload
      refute @game.player_state['serverClones'].key?(POWER_CARD_ID), 'no record minted for an unconfirmable copy'
      refute_includes stored_cards.map { |c| c['card_id'] }, POWER_CARD_ID, 'the unconfirmable copy is dropped'
      assert_refused door('power_room', card_ids: [POWER_CARD_ID]) # access never honestly reached stays refused
    end

    # Branch review R2 n1: uidOnly must come from the definition confirmable_clone_source actually
    # confirmed, not a fresh card_id lookup that prefers a keycard object. The exec card id is carried
    # by the exec NPC (DESFire, so the honest clone is UID-only) and, with a weaker protocol, by a
    # same-id keycard object locked out of reach. The player met exec, so the NPC is the confirmed
    # source and the backfill must record uidOnly true, as the honest NPC clone would; the old card_id
    # lookup took the EM4100 object and minted a full clone, granting more than honest play reaches.
    test 'case F: a legacy copy backfilled from an NPC takes the NPC card protocol, not a same-id keycard object' do
      data = AccessModelScenario.routes_scenario
      data['rooms']['lobby']['objects'].find { |o| o['id'] == 'lobby_safe' }['contents'] <<
        { 'id' => 'exec_decoy_badge', 'type' => 'keycard', 'name' => 'Decoy badge',
          'card_id' => EXEC_CARD_ID, 'rfid_protocol' => 'EM4100', 'takeable' => true }
      cloner = CLONER.merge('saved_cards' => [{ 'card_id' => EXEC_CARD_ID, 'name' => 'Executive card',
                                                'rfid_protocol' => 'MIFARE_DESFire' }])
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[exec], 'inventory' => [cloner] }
      )

      get scenario_game_url(@game)
      assert_response :success
      record = @game.reload.player_state['serverClones'][EXEC_CARD_ID]
      assert record, 'a serverClones record was backfilled'
      assert record['source'].key?('npc'), 'the confirmed source is the met NPC, not the out-of-reach keycard object'
      assert_equal true, record['uidOnly'],
                   'the DESFire NPC card is UID-only; the EM4100 same-id object must not grant a full clone'
    end

    test 'an access-only door without card_ids is refused' do
      build('inventory' => [keycard_item('jake_spare')])
      assert_refused door('records')
    end

    test 'a card of an identity the list does not admit is refused' do
      build('inventory' => [keycard_item('visitor_badge')])
      assert_refused door('records', card_ids: ['VISITOR-07'])
    end

    test 'a UID-only copy is refused without acceptsUIDOnly with reason uid_only, and accepted with it' do
      build('inventory' => [CLONER.dup])
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      assert_refused door('exec_suite', card_ids: [EXEC_CARD_ID]), reason: 'uid_only'
      door('exec_lounge', card_ids: [EXEC_CARD_ID])
      assert_response :success
    end

    # The client opens a held requires card directly, with no card_ids (unlock-system.js step
    # 1a): a mixed door opens for the held VISITOR-07 that way.
    test 'a mixed door opens for a held requires card with no card_ids' do
      build('inventory' => [keycard_item('visitor_badge')])
      door('mixed')
      assert_response :success
      assert_includes @game.reload.player_state['unlockedRooms'], 'mixed'
    end

    # The trust gap: a mixed (or requires-only) rfid door must refuse a player who holds no
    # card and no clone, whether or not card_ids are sent.
    test 'a mixed door with no card held is refused' do
      build
      assert_refused door('mixed')
      refute_includes Array(@game.reload.player_state['unlockedRooms']), 'mixed'
    end

    test 'a mixed door opens for a held card in requires and for an admitted identity' do
      build('inventory' => [keycard_item('visitor_badge')])
      door('mixed', card_ids: ['VISITOR-07'])
      assert_response :success

      build('inventory' => [CLONER.dup])
      clone_card('4F00A1C2', npc_id: 'jake')
      assert_refused door('mixed', card_ids: [JAKE_CARD_ID]) # Jake is finance, not it
    end

    test 'a shared card passes for either holder role' do
      build('inventory' => [CLONER.dup])
      clone_card(POWER_CARD_ID, npc_id: 'imran')
      door('power_room', card_ids: [POWER_CARD_ID]) # Gary: security
      assert_response :success
      door('plant_room', card_ids: [POWER_CARD_ID]) # Imran: facilities
      assert_response :success
    end

    test 'an access-list unlock names the player\'s own keycard that passed' do
      build('inventory' => [keycard_item('visitor_badge'), keycard_item('jake_spare')])
      body = door('records', card_ids: ['VISITOR-07', JAKE_CARD_ID])
      assert_response :success
      assert_equal JAKE_CARD_ID, body['cardId']
      refute body.key?('viaCopy')
    end

    # Naming a copy would tell the player whose identity the list admits (UX devices R1 m1).
    test 'an access-list unlock by a copy says only viaCopy, with no card id' do
      build('inventory' => [CLONER.dup, keycard_item('visitor_badge')])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      body = door('records', card_ids: ['VISITOR-07', EXEC_CARD_ID, JAKE_CARD_ID])
      assert_response :success
      assert_equal true, body['viaCopy']
      refute body.key?('cardId')
    end

    test 'an object unlock names the card too, and a refusal names none' do
      build('inventory' => [keycard_item('jake_spare')])
      refused = object('finance_cabinet', card_ids: ['VISITOR-07'])
      refute refused.key?('cardId')
      refute refused.key?('viaCopy')
      body = object('finance_cabinet', card_ids: [JAKE_CARD_ID])
      assert_equal JAKE_CARD_ID, body['cardId']
    end

    test 'a requires-only rfid door answers without cardId or viaCopy' do
      data = AccessModelScenario.routes_scenario
      data['rooms']['badge_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true,
                                      'lockType' => 'rfid', 'requires' => ['VISITOR-07'] }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
                                                 'inventory' => [keycard_item('visitor_badge')] })
      body = door('badge_door', card_ids: ['VISITOR-07'])
      assert_response :success, body.inspect
      refute body.key?('cardId')
      refute body.key?('viaCopy')
    end

    # ---- requires-only rfid locks: server-held proof (trust gap fix) -------------------

    # Builds a game with a requires-only rfid door 'badge_door' (requires BADGE-OPEN) and the
    # given inventory, and a lobby-room keycard that opens it by opens_lock and no card_id (the
    # m01/m02/m05 shape). The player starts in the lobby so held_* read the inventory as given.
    def requires_only_build(inventory)
      data = AccessModelScenario.routes_scenario
      data['rooms']['badge_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true,
                                      'lockType' => 'rfid', 'requires' => ['BADGE-OPEN'] }
      data['rooms']['lobby']['objects'] << { 'id' => 'opens_lock_badge', 'type' => 'keycard',
                                             'name' => 'Facility badge', 'opens_lock' => 'BADGE-OPEN',
                                             'rfid_protocol' => 'EM4100', 'takeable' => true }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
                                                 'encounteredNPCs' => %w[len jake dana exec imran gary],
                                                 'inventory' => inventory })
    end

    test 'a requires-only rfid door with no card held is refused' do
      requires_only_build([])
      assert_refused door('badge_door')
      refute_includes Array(@game.reload.player_state['unlockedRooms']), 'badge_door'
    end

    # A keycard that carries only opens_lock (no card_id) must open its requires-only door, the
    # same id the client resolves with lockRef (the m01/m02/m05/sis02 shape).
    test 'a requires-only rfid door opens for a held opens_lock keycard' do
      badge = { 'id' => 'opens_lock_badge', 'type' => 'keycard', 'name' => 'Facility badge',
                'opens_lock' => 'BADGE-OPEN', 'rfid_protocol' => 'EM4100', 'takeable' => true }
      requires_only_build([badge])
      assert door('badge_door')['success'], 'the opens_lock keycard opens the requires-only door'
    end

    # A recorded clone of the required card (while the cloner is held) opens a requires-only door.
    test 'a requires-only rfid door opens for a recorded clone' do
      data = AccessModelScenario.routes_scenario
      data['rooms']['badge_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true,
                                      'lockType' => 'rfid', 'requires' => [JAKE_CARD_ID] }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
                                                 'encounteredNPCs' => %w[jake], 'inventory' => [CLONER.dup] })
      assert_equal true, clone_card(JAKE_CARD_ID, npc_id: 'jake')['recorded']
      assert door('badge_door')['success'], 'a recorded clone opens the requires-only door'
    end

    # A DESFire UID-only clone opens a requires-only door only when it accepts UID-only.
    test 'a requires-only rfid door refuses a UID-only clone unless acceptsUIDOnly' do
      data = AccessModelScenario.routes_scenario
      data['rooms']['uid_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true,
                                    'lockType' => 'rfid', 'requires' => [EXEC_CARD_ID] }
      data['rooms']['uid_ok_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true,
                                       'lockType' => 'rfid', 'requires' => [EXEC_CARD_ID], 'acceptsUIDOnly' => true }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
                                                 'encounteredNPCs' => %w[exec], 'inventory' => [CLONER.dup] })
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      assert_refused door('uid_door')
      assert door('uid_ok_door')['success'], 'the UID-only clone opens a door that accepts UID-only'
    end

    test 'a UID-only copy at a lock without acceptsUIDOnly is refused with no card named' do
      build('inventory' => [CLONER.dup])
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      body = door('exec_suite', card_ids: [EXEC_CARD_ID])
      assert_refused body, reason: 'uid_only'
      refute body.key?('cardId')
      refute body.key?('viaCopy')
    end

    test 'the first passing card of several opens the door' do
      build('inventory' => [keycard_item('visitor_badge'), keycard_item('jake_spare')])
      door('records', card_ids: ['VISITOR-07', JAKE_CARD_ID])
      assert_response :success
    end

    test 'other refusals carry no reason' do
      build('inventory' => [CLONER.dup])
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      assert_refused door('records', card_ids: [EXEC_CARD_ID])
      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'vault', method: 'pin', attempt: '0000' }, as: :json
      assert_refused response.parsed_body
    end

    test 'a door unlock answer carries account tiles for the sign-in PCs' do
      build('unlockedRooms' => ['lobby'])
      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'finance', method: 'pin', attempt: '4321' }, as: :json
      assert_response :success
      pc = response.parsed_body['roomData']['objects'].find { |o| o['id'] == 'jake_pc' }
      assert_equal %w[jbrooks DWhite], pc['loginAccounts'].map { |t| t['username'] }
    end

    # ---- POST /unlock, an rfid object with role-only access ----------------------------

    test 'an rfid object with a role list follows the same rules' do
      build('inventory' => [CLONER.dup, keycard_item('jake_spare')])
      assert_refused object('finance_cabinet')
      assert_refused object('finance_cabinet', card_ids: ['VISITOR-07'])
      body = object('finance_cabinet', card_ids: [JAKE_CARD_ID])
      assert_response :success
      assert_equal 'Ledger', body['contents'].first['name']
    end

    test 'an rfid object accepts a UID-only copy where acceptsUIDOnly is set' do
      data_build_with_exec_cabinet
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      object('finance_cabinet', card_ids: [EXEC_CARD_ID])
      assert_response :success
    end

    test 'an rfid object refuses a server copy after the copier is gone' do
      build('inventory' => [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      @game.reload.remove_inventory_item!('card_copier')
      assert_refused object('finance_cabinet', card_ids: [JAKE_CARD_ID])
    end

    # ---- Code review R1: "held" is decided by card_id, never by name ------------------

    STAFF_BADGE = { 'type' => 'keycard', 'name' => 'Staff badge', 'rfid_protocol' => 'EM4100' }.freeze

    # Len and Morgan each hold an NPC badge named "Staff badge" (itemsHeld keycards carry
    # no stamped id); Jake holds his own badge as an item too.
    def build_with_npc_badges(inventory)
      data = AccessModelScenario.routes_scenario
      npcs = data['rooms'].values.flat_map { |room| Array(room['npcs']) }
      npcs.find { |n| n['id'] == 'len' }['itemsHeld'] = [STAFF_BADGE.merge('card_id' => 'LOW-01')]
      npcs.find { |n| n['id'] == 'exec' }['itemsHeld'] = [STAFF_BADGE.merge('card_id' => EXEC_CARD_ID)]
      npcs.find { |n| n['id'] == 'jake' }['itemsHeld'] = [STAFF_BADGE.merge('name' => "Jake's badge", 'card_id' => JAKE_CARD_ID)]
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby finance],
                                                 'encounteredNPCs' => %w[len jake dana exec], 'inventory' => inventory })
    end

    test "a held NPC badge does not count as another NPC's badge with the same name" do
      build_with_npc_badges([STAFF_BADGE.merge('card_id' => 'LOW-01')])
      held = @game.held_rfid_cards
      assert_equal false, held['LOW-01']
      refute held.key?(EXEC_CARD_ID), "held_rfid_cards counts Morgan's badge: #{held.inspect}"
      assert_refused door('exec_suite', card_ids: [EXEC_CARD_ID])
      refute_includes Array(@game.reload.player_state['unlockedRooms']), 'exec_suite'
    end

    test 'a held badge sharing a name with a distant keycard is not that keycard as a copy source' do
      build_with_npc_badges([CLONER.dup, STAFF_BADGE.merge('name' => 'Safe badge', 'card_id' => 'LOW-01')])
      clone_card('SAFE-01', object_id: 'safe_badge')
      assert_response :forbidden
      assert_empty @game.reload.player_state['serverClones'].to_h
    end

    test 'a held keycard with no id is a copy source by its card_id, and the copy outlives the card' do
      badge = STAFF_BADGE.merge('name' => "Jake's badge", 'card_id' => JAKE_CARD_ID)
      build_with_npc_badges([CLONER.dup, badge])
      assert_equal true, clone_card(JAKE_CARD_ID, held_card: true)['recorded']
      assert_equal({ 'held' => JAKE_CARD_ID }, @game.reload.player_state['serverClones'][JAKE_CARD_ID]['source'])
      # Handed back: the copy alone opens the finance-only door while the copier is held
      @game.player_state['inventory'] = [CLONER.dup]
      @game.save!
      assert_equal true, door('records', card_ids: [JAKE_CARD_ID])['success']
    end

    test 'a held-card copy of a card the player does not hold is refused' do
      build_with_npc_badges([CLONER.dup, STAFF_BADGE.merge('card_id' => 'LOW-01')])
      clone_card(EXEC_CARD_ID, held_card: true)
      assert_response :forbidden
      clone_card(JAKE_CARD_ID, held_card: true)
      assert_response :forbidden
      assert_empty @game.reload.player_state['serverClones'].to_h
    end

    # Code review R2, m5: the client sends held_card for any keycard sprite with no id
    # (interactions.js), so a world keycard with no id, lying in a reachable room and not
    # picked up, arrives as a held-card source. It is not held, so it is refused.
    test 'an id-less keycard lying in a reachable room is not a held-card copy source' do
      data = AccessModelScenario.routes_scenario
      data['rooms']['lobby']['objects'] << { 'type' => 'keycard', 'name' => 'Dropped badge',
                                              'card_id' => 'DROPPED-01', 'rfid_protocol' => 'EM4100' }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby finance],
                                                 'inventory' => [CLONER.dup] })
      assert(@game.scenario_data['rooms']['lobby']['objects'].any? { |o| o['card_id'] == 'DROPPED-01' })
      body = clone_card('DROPPED-01', held_card: true)
      assert_response :forbidden
      refute_equal true, body['recorded']
      assert_empty @game.reload.player_state['serverClones'].to_h
      assert_refused door('records', card_ids: ['DROPPED-01'])
    end

    # Code review R2, n1: a legitimately authored keycard dropped (player_drop) and picked up
    # again is rebuilt from the server copy, so it is never marked clientAdded and still opens
    # its rfid door. Guards against a regression that wrongly tagged a real card forged.
    test 'a keycard dropped and picked up again is not marked forged and still opens an rfid door' do
      data = AccessModelScenario.routes_scenario
      data['rooms']['lobby']['objects'].find { |o| o['id'] == 'visitor_badge' }['droppable'] = true
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby],
                                                 'encounteredNPCs' => [] })

      take = lambda do
        post inventory_game_url(@game), params: { action_type: 'add',
                                                  item: { type: 'keycard', id: 'visitor_badge', name: 'Visitor badge' } }, as: :json
        assert_response :success, response.body
      end
      take.call
      # Drop it (player_drop rebuilds from the server copy), remove it, then take it back.
      post update_room_game_url(@game), params: { roomId: 'lobby', actionType: 'add_object', sourceType: 'player_drop',
                                                  data: { id: 'visitor_badge', type: 'keycard', name: 'Visitor badge', x: 6, y: 6 } }, as: :json
      assert_response :success, response.body
      post inventory_game_url(@game), params: { action_type: 'remove', item: { id: 'visitor_badge' } }, as: :json
      assert_response :success, response.body
      take.call

      stored = @game.reload.player_state['inventory'].find { |i| i['id'] == 'visitor_badge' }
      assert stored, 'the keycard is back in the inventory'
      refute BreakEscape::ItemIdentity.client_forged?(stored), 'a real dropped keycard is not marked forged'
      assert_equal 'VISITOR-07', stored['card_id'], 'the server card_id survived the round trip'
      # mixed is locked rfid, requires VISITOR-07: the re-picked badge still opens it.
      assert door('mixed', card_ids: ['VISITOR-07'])['success'], 'the re-picked keycard still opens the rfid door'
    end

    # ---- POST /unlock, a revoked card (the left-card consequence, §3.3b) --------------

    # A cancelled keycard no longer opens an access-list door, though the identity it carries
    # still admits. The cancellation lives in the revoked_card_ids global, which the client syncs.
    test 'a revoked keycard no longer opens an access-list door' do
      build('inventory' => [keycard_item('jake_spare')],
            'globalVariables' => { 'revoked_card_ids' => [JAKE_CARD_ID] })
      assert_refused door('records', card_ids: [JAKE_CARD_ID])
      refute_includes @game.reload.player_state['unlockedRooms'], 'records'
    end

    # A saved clone of a cancelled card is dead too, even while the copier is held.
    test 'a revoked card\'s saved clone no longer opens an access-list door' do
      build('inventory' => [CLONER.dup], 'globalVariables' => { 'revoked_card_ids' => [JAKE_CARD_ID] })
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      assert_refused door('records', card_ids: [JAKE_CARD_ID])
    end

    # Cheat policy q78: access honest play reached must not be refused. A revoked id in the list
    # must not block a live card that also admits the door.
    test 'a revoked card in the list does not block a live card that also admits' do
      build('inventory' => [keycard_item('jake_spare'), keycard_item('visitor_badge')],
            'globalVariables' => { 'revoked_card_ids' => ['VISITOR-07'] })
      body = door('records', card_ids: ['VISITOR-07', JAKE_CARD_ID])
      assert_response :success, body.inspect
      assert_equal JAKE_CARD_ID, body['cardId']
    end

    # A requires-only rfid door (the trusted path, no access list): the server still refuses a
    # held-but-revoked required card, whether or not the client sends card_ids.
    test 'a revoked card is refused at a requires-only rfid door' do
      data = AccessModelScenario.routes_scenario
      data['rooms']['badge_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true,
                                      'lockType' => 'rfid', 'requires' => ['VISITOR-07'] }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'],
                                                 'inventory' => [keycard_item('visitor_badge')],
                                                 'globalVariables' => { 'revoked_card_ids' => ['VISITOR-07'] } })
      assert_refused door('badge_door')
      assert_refused door('badge_door', card_ids: ['VISITOR-07'])
      refute_includes @game.reload.player_state['unlockedRooms'], 'badge_door'
    end

    # A mixed door (requires VISITOR-07 or the it role): the revoked requires card is refused.
    test 'a revoked requires card is refused at a mixed door' do
      build('inventory' => [keycard_item('visitor_badge')],
            'globalVariables' => { 'revoked_card_ids' => ['VISITOR-07'] })
      assert_refused door('mixed', card_ids: ['VISITOR-07'])
    end

    # ---- POST /unlock, one copy per Emulate (UX slice 3b, q97) -------------------------
    # Regression pins: the server is unchanged by the slice. The copier's Emulate now sends
    # the one copy the player picked; the server still decides from its own records.

    test 'Emulate: a single-id request for a recorded copy opens the door and says only viaCopy' do
      build('inventory' => [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      body = door('records', card_ids: [JAKE_CARD_ID])
      assert_response :success, body.inspect
      assert_equal true, body['viaCopy']
      refute body.key?('cardId')
      assert_includes @game.reload.player_state['unlockedRooms'], 'records'
    end

    # Review R1 m1: once a door is open, any request is granted, so the answer names no card.
    # Otherwise a request per remaining copy would tell the player which ones the list admits.
    test 'Emulate: after a copy opened the door, further requests say nothing about the cards sent' do
      build('inventory' => [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      assert_equal true, door('records', card_ids: [JAKE_CARD_ID])['viaCopy']
      [[JAKE_CARD_ID], [EXEC_CARD_ID], [JAKE_CARD_ID, EXEC_CARD_ID]].each do |ids|
        body = door('records', card_ids: ids)
        assert_response :success, body.inspect
        assert_equal true, body['success']
        refute body.key?('viaCopy'), "no viaCopy for #{ids.inspect}"
        refute body.key?('cardId'), "no cardId for #{ids.inspect}"
        # It says the door was open already, so the toast credits no card (R2 m2)
        assert_equal true, body['alreadyOpen'], "alreadyOpen for #{ids.inspect}"
      end
    end

    test 'Emulate: a single-id request for a copy the server never saw made is refused' do
      build('inventory' => [CLONER.dup])
      assert_refused door('records', card_ids: [JAKE_CARD_ID])
      refute_includes @game.reload.player_state['unlockedRooms'], 'records'
    end

    test 'Emulate: a single-id request for a recorded copy of a cancelled card is refused' do
      build('inventory' => [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      @game.reload
      @game.player_state['globalVariables'] = { 'revoked_card_ids' => [JAKE_CARD_ID] }
      @game.save!
      assert_refused door('records', card_ids: [JAKE_CARD_ID])
    end

    test 'Emulate: a single-id request for a UID-only copy is refused with reason uid_only' do
      build('inventory' => [CLONER.dup])
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      assert_refused door('exec_suite', card_ids: [EXEC_CARD_ID]), reason: 'uid_only'
    end

    private

    def stored_cards
      @game.reload.player_state['inventory'].find { |i| i['type'] == 'rfid_cloner' }['saved_cards'] || []
    end

    def keycard_item(id)
      card = AccessModelScenario.routes_scenario['rooms']['lobby']['objects'].find { |o| o['id'] == id }
      card.slice('id', 'type', 'name', 'card_id', 'rfid_protocol', 'takeable')
    end

    # finance_cabinet admits the exec role and accepts UID-only copies.
    def data_build_with_exec_cabinet
      data = AccessModelScenario.routes_scenario
      cabinet = data['rooms']['finance']['objects'].find { |o| o['id'] == 'finance_cabinet' }
      cabinet['access'] = { 'roles' => ['exec'] }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'unlockedRooms' => %w[lobby finance], 'encounteredNPCs' => ['exec'],
                                                 'inventory' => [CLONER.dup] })
    end

    # ---- Ops log L1b: badge_swipe rows (OPS_LOG_ROWS_PLAN.md 5.1, 13.8) ----------------
    #
    # Every assertion reads a re-read game, so a missing save fails.

    BADGE_SOURCE = { 'doors' => { 'title' => 'Doors', 'events' => ['badge_swipe'] } }.freeze

    # A game with a badge source. Lobby is the start room; its east wall has the rfid doors,
    # pin_door (another lock type) and none leads to far_door (an rfid door nobody can reach).
    def logged_build(inventory: [], state: {}, source: BADGE_SOURCE, edit: nil)
      data = AccessModelScenario.routes_scenario
      data['logSources'] = source.deep_dup
      rooms = data['rooms']
      rooms['lobby']['connections'] = { 'north' => 'finance',
                                        'east' => %w[records mixed exec_suite exec_lounge power_room plant_room badge_door pin_door] }
      rooms['badge_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true, 'lockType' => 'rfid',
                              'requires' => ['VISITOR-07'] }
      rooms['pin_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true, 'lockType' => 'pin',
                            'requires' => '1234' }
      rooms['far_door'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true, 'lockType' => 'rfid',
                            'access' => { 'roles' => ['finance'] } }
      rooms['jake_only'] = { 'type' => 'room_office', 'connections' => {}, 'locked' => true, 'lockType' => 'rfid',
                             'requires' => [JAKE_CARD_ID] }
      rooms['lobby']['connections']['east'] << 'jake_only'
      edit&.call(data)
      len = rooms['lobby']['npcs'].find { |n| n['id'] == 'len' }
      len['eventMappings'] = [{ 'eventPattern' => 'x', 'unlockDoor' => %w[records] }]
      len['unlockable'] = ['finance_cabinet']
      rooms['lobby']['objects'] << { 'id' => 'reward_station', 'type' => 'flag_station', 'name' => 'Reward station',
                                     'flagRewards' => { 'FLAG{OPEN_CABINET}' => { 'type' => 'unlock_object',
                                                                                   'objectId' => 'finance_cabinet' } } }
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                                 scenario: data,
                                 player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby finance],
                                                 'encounteredNPCs' => %w[len jake dana exec imran gary],
                                                 'inventory' => inventory }.merge(state))
    end

    def badge_rows
      Game.find(@game.id).log_rows_for('doors')
    end

    def post_door(room_id, method:, attempt: nil, card_ids: nil)
      params = { targetType: 'door', targetId: room_id, method: method, attempt: attempt }.compact
      params[:card_ids] = card_ids unless card_ids.nil?
      post unlock_game_url(@game), params: params, as: :json
      response.parsed_body
    end

    test 'badge: a card swipe that opens a door writes one ok row naming the holder, and the re-read game has it' do
      logged_build(inventory: [keycard_item('jake_spare')])
      body = door('records', card_ids: [JAKE_CARD_ID])
      assert_response :success, body.inspect
      assert_equal 1, badge_rows.size
      row = badge_rows.first
      assert_equal 'badge_swipe', row['event']
      assert_equal 'ok', row['result']
      assert_equal({ 'npc' => 'jake' }, row['as'])
      assert_equal({ 'kind' => 'door', 'id' => 'records' }, row['where'])
    end

    test 'badge: the same open door posted again writes nothing more and answers alreadyOpen, card list or not' do
      logged_build(inventory: [keycard_item('jake_spare')])
      door('records', card_ids: [JAKE_CARD_ID])
      body = door('records', card_ids: [JAKE_CARD_ID])
      assert_equal true, body['alreadyOpen']
      body = door('records')
      assert_response :success
      assert_equal true, body['alreadyOpen'], 'already_open now answers for every rfid request'
      assert_equal 1, badge_rows.size
    end

    test 'badge: an NPC unlockDoor opens an rfid door and writes no badge_swipe; the same door by card writes one' do
      logged_build
      body = post_door('records', method: 'npc', attempt: 'len')
      assert_response :success, body.inspect
      assert Game.find(@game.id).room_unlocked?('records')
      assert_empty badge_rows
      assert_nil Game.find(@game.id).player_state['opsLog']

      logged_build(inventory: [keycard_item('jake_spare')])
      door('records', card_ids: [JAKE_CARD_ID])
      assert_equal 1, badge_rows.size
    end

    test 'badge: an NPC unlockable opens an rfid object and a flag_reward open writes no row' do
      logged_build(state: { 'unlockedObjects' => [] })
      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'finance_cabinet', method: 'npc', attempt: 'len' },
                                   as: :json
      assert_response :success, response.body
      assert_empty badge_rows

      logged_build(state: { 'flag_rewards_claimed' => ['FLAG{OPEN_CABINET}'] })
      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'finance_cabinet', method: 'flag_reward' },
                                   as: :json
      assert_response :success, response.body
      assert Game.find(@game.id).object_unlocked?('finance_cabinet')
      assert_empty badge_rows
    end

    test 'badge: an object opened by card writes one row at the object' do
      logged_build(inventory: [keycard_item('jake_spare')])
      object('finance_cabinet', card_ids: [JAKE_CARD_ID])
      assert_response :success
      assert_equal [{ 'kind' => 'object', 'id' => 'finance_cabinet' }], badge_rows.map { |r| r['where'] }
      assert_equal 'ok', badge_rows.first['result']
    end

    test 'badge: a refused rfid post with a card held writes one denied row with no identity' do
      logged_build(inventory: [keycard_item('jake_spare')])
      body = door('power_room', card_ids: [JAKE_CARD_ID])
      assert_refused(body)
      assert_equal 1, badge_rows.size
      row = badge_rows.first
      assert_equal 'denied', row['result']
      assert_nil row['as']
      assert_equal({ 'kind' => 'door', 'id' => 'power_room' }, row['where'])
    end

    test 'badge: a refused npc post and a lockpick post at an rfid door write no denied row, a card held' do
      logged_build(inventory: [keycard_item('jake_spare'), { 'type' => 'lockpick', 'name' => 'Lockpick' }])
      post_door('power_room', method: 'npc', attempt: 'len')
      assert_response :unprocessable_entity
      post_door('power_room', method: 'lockpick')
      assert_response :unprocessable_entity
      assert_empty badge_rows
      assert_nil Game.find(@game.id).player_state['opsLog']
    end

    test 'badge: forged rfid posts write nothing' do
      logged_build(inventory: [keycard_item('jake_spare')])
      door('lobby', card_ids: [JAKE_CARD_ID])        # already open
      door('finance', card_ids: [JAKE_CARD_ID])      # not an rfid lock, and open
      door('pin_door', card_ids: [JAKE_CARD_ID])     # another lock type
      door('far_door', card_ids: [JAKE_CARD_ID])    # unreached
      door('no_such_door', card_ids: [JAKE_CARD_ID]) # a missing id
      object('no_such_object', card_ids: [JAKE_CARD_ID])
      assert_empty badge_rows

      logged_build # no card held at all
      assert_refused(door('records', card_ids: [JAKE_CARD_ID]))
      assert_empty badge_rows
      assert_nil Game.find(@game.id).player_state['opsLog']
    end

    test 'badge: a refused swipe at an unreached door writes no denied row (m4 a)' do
      logged_build(inventory: [keycard_item('visitor_badge')])
      assert_refused(door('far_door', card_ids: ['VISITOR-07']))
      assert_empty badge_rows
      assert_nil Game.find(@game.id).player_state['opsLog']
    end

    test 'badge: an rfid lock not in force (locked false) writes no row, door or object (m4 b)' do
      edit = lambda do |data|
        data['rooms']['badge_door']['locked'] = false
        data['rooms']['finance']['objects'].find { |o| o['id'] == 'finance_cabinet' }['locked'] = false
      end
      logged_build(inventory: [keycard_item('visitor_badge'), keycard_item('jake_spare')], edit: edit)
      door('badge_door', card_ids: ['VISITOR-07'])
      object('finance_cabinet', card_ids: [JAKE_CARD_ID])
      assert_empty badge_rows
      # a swipe at a lock that is in force still logs its refusal
      door('power_room', card_ids: ['VISITOR-07'])
      assert_equal %w[denied], badge_rows.map { |r| r['result'] }
    end

    test 'badge: a requires-only lock opened by an NPC keycard names its holder, a copy of it too (m4 c)' do
      logged_build(inventory: [keycard_item('jake_spare')])
      door('jake_only', card_ids: [JAKE_CARD_ID])
      assert_response :success
      assert_equal({ 'npc' => 'jake' }, badge_rows.last['as'])

      logged_build(inventory: [CLONER.dup])
      assert_equal true, clone_card(JAKE_CARD_ID, npc_id: 'jake')['recorded']
      door('jake_only', card_ids: [JAKE_CARD_ID])
      assert_response :success
      assert_equal({ 'npc' => 'jake' }, badge_rows.last['as'])
    end

    test 'badge: a malformed badge row call rolls the unlock back (m4 g)' do
      logged_build(inventory: [keycard_item('jake_spare')])
      Game.class_eval do
        alias_method :ops_badge_as_original, :ops_badge_as
        define_method(:ops_badge_as) { |*_args| { npc: 'nobody_here' } }
      end
      begin
        door('records', card_ids: [JAKE_CARD_ID])
        assert_response :internal_server_error
      ensure
        Game.class_eval do
          alias_method :ops_badge_as, :ops_badge_as_original
          remove_method :ops_badge_as_original
        end
      end
      assert_not Game.find(@game.id).room_unlocked?('records'), 'no grant without its row'
      assert_empty badge_rows
    end

    test 'badge: a card-less rfid post at an open object answers alreadyOpen, logged or not (m4 h, m6)' do
      logged_build(inventory: [keycard_item('jake_spare')])
      object('finance_cabinet', card_ids: [JAKE_CARD_ID])
      body = object('finance_cabinet')
      assert_equal true, body['alreadyOpen']
      assert_equal 1, badge_rows.size

      build('unlockedRooms' => %w[lobby finance records])
      body = door('records')
      assert_response :success
      assert_equal true, body['alreadyOpen'], 'a scenario with no logSources answers it too'
    end

    test 'badge: rfid_requires_card answers the matched card id or nil (m4 i)' do
      logged_build(inventory: [keycard_item('visitor_badge')])
      lock = { 'requires' => ['VISITOR-07'] }
      assert_equal 'VISITOR-07', @game.send(:rfid_requires_card, lock)
      assert_nil @game.send(:rfid_requires_card, { 'requires' => ['OTHER-99'] })
      assert_nil @game.send(:rfid_requires_card, { 'requires' => [] })
      assert_nil @game.send(:rfid_requires_card, {})

      logged_build
      assert_nil @game.send(:rfid_requires_card, lock), 'no card held'
    end

    test 'badge: a forged rfid post naming an NPC of a split gate writes no ok row (m5)' do
      edit = lambda do |data|
        (data['rooms']['lobby']['doors'] ||= []) << { 'connectedRoom' => 'badge_door', 'direction' => 'east',
                                                       'gate' => { 'openFor' => ['len'] } }
        data['rooms']['lobby']['objects'] << CLONER.merge('id' => 'floor_cloner') # a cloner makes the gate split
      end
      logged_build(inventory: [keycard_item('visitor_badge')], edit: edit)
      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'badge_door', method: 'rfid',
                                             attempt: 'len', card_ids: ['VISITOR-07'] }, as: :json
      state = Game.find(@game.id)
      assert_includes state.player_state['npcRouteRooms'].to_a, 'badge_door', 'the route-room branch was taken'
      assert_not state.room_unlocked?('badge_door')
      assert_empty badge_rows
    end

    test 'badge: a requires-only lock logs ok with the matched card, and a refusal logs denied' do
      logged_build(inventory: [keycard_item('visitor_badge')])
      door('badge_door', card_ids: ['VISITOR-07'])
      assert_response :success
      assert_equal 'ok', badge_rows.last['result']
      assert_equal({ 'card' => 'VISITOR-07' }, badge_rows.last['as'])

      logged_build(inventory: [keycard_item('jake_spare')])
      assert_refused(door('badge_door'))
      assert_equal %w[denied], badge_rows.map { |r| r['result'] }
    end

    test 'badge: a granted swipe the route-room check refuses leaves no row' do
      logged_build(inventory: [keycard_item('jake_spare')],
                   state: { 'unlockedRooms' => %w[lobby], 'npcRouteRooms' => %w[finance] })
      object('finance_cabinet', card_ids: [JAKE_CARD_ID])
      assert_response :forbidden
      assert_empty badge_rows
    end

    test 'badge: twenty refused swipes in one window leave one row shown x10 and cost ten saves' do
      logged_build(inventory: [keycard_item('jake_spare')])
      9.times { door('power_room', card_ids: [JAKE_CARD_ID]) }
      stamps = []
      11.times do
        door('power_room', card_ids: [JAKE_CARD_ID])
        stamps << Game.find(@game.id).updated_at
      end
      assert_equal 1, badge_rows.size
      assert_equal 10, badge_rows.first['n']
      assert badge_rows.first['p']
      assert_equal [stamps.last], stamps.last(10).uniq, 'later refusals cause no save'
    end

    test 'badge: a copy sent alone shows its holder, several cards at once show none, showCardHolder always shows it' do
      logged_build(inventory: [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      door('records', card_ids: [JAKE_CARD_ID])
      assert_equal({ 'npc' => 'jake' }, badge_rows.last['as'])

      logged_build(inventory: [CLONER.dup])
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      door('records', card_ids: [JAKE_CARD_ID, EXEC_CARD_ID])
      assert_response :success
      assert_nil badge_rows.last['as']

      logged_build(inventory: [CLONER.dup], source: { 'doors' => BADGE_SOURCE['doors'].merge('showCardHolder' => true) })
      clone_card(JAKE_CARD_ID, npc_id: 'jake')
      clone_card(EXEC_CARD_ID, npc_id: 'exec')
      door('records', card_ids: [JAKE_CARD_ID, EXEC_CARD_ID])
      assert_equal({ 'npc' => 'jake' }, badge_rows.last['as'])
    end

    test 'badge: a game without logSources answers and stores as before' do
      build('inventory' => [keycard_item('jake_spare')])
      body = door('records', card_ids: [JAKE_CARD_ID])
      assert_response :success
      assert_equal true, body.key?('success')
      assert_nil Game.find(@game.id).player_state['opsLog']
      assert_nil Game.find(@game.id).player_state['opsLogSeq']
    end

    # Ops log L3 (OPS_LOG_ROWS_PLAN.md 5.1): a card copy writes no row of any kind.
    test 'badge: recording a card copy writes no row' do
      every = { 'all' => { 'title' => 'All', 'events' => %w[badge_* signin_* session_* net_* share_*] } }
      logged_build(inventory: [CLONER.dup], source: every)
      assert_equal true, clone_card(JAKE_CARD_ID, npc_id: 'jake')['recorded']
      assert_nil Game.find(@game.id).player_state['opsLog']
      assert_nil Game.find(@game.id).player_state['opsLogSeq']
    end
  end
end
