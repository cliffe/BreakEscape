require 'test_helper'
require 'minitest/mock'

module BreakEscape
  # SERVER_TRUST_FIX_PLAN.md S8 (Personal Quests E-GH): an NPC itemsHeld entry with `giveRequires`
  # is handed over (a give, a pickpocket, a KO drop) only once its ServerEvidence is on record.
  # `koDrop: true` lets a KO release the entry anyway. Refusals read as an item that is not there.
  #
  # Fixture: a lobby with Relay (holds a card gated on the vault being unlocked), Brute (holds a
  # badge gated the same way but with koDrop), Colin (holds a pass gated on his own KO record) and
  # Plain (holds a note with no gate at all, as every shipped mission still does).
  class NpcGiveRequiresTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    GATE = { 'unlocked' => 'vault' }.freeze
    CARD = { 'type' => 'keycard', 'id' => 'relay_card', 'name' => 'Relay card', 'takeable' => true,
             'giveRequires' => GATE }.freeze
    BADGE = { 'type' => 'keycard', 'id' => 'brute_badge', 'name' => 'Brute badge', 'takeable' => true,
              'giveRequires' => GATE, 'koDrop' => true }.freeze
    PASS = { 'type' => 'keycard', 'id' => 'colin_pass', 'name' => 'Colin pass', 'takeable' => true,
             'giveRequires' => { 'npcKo' => 'colin' } }.freeze
    NOTE = { 'type' => 'notes', 'id' => 'plain_note', 'name' => 'Plain note', 'takeable' => true }.freeze
    CASE_CONTENT = { 'type' => 'notes', 'id' => 'case_memo', 'name' => 'Case memo', 'takeable' => true }.freeze
    CASE = { 'type' => 'briefcase', 'id' => 'carrier_case', 'name' => 'Carrier case', 'takeable' => true,
             'giveRequires' => GATE, 'contents' => [CASE_CONTENT] }.freeze
    OPEN_CASE = CASE.merge('id' => 'open_case', 'koDrop' => true,
                           'contents' => [CASE_CONTENT.merge('id' => 'open_memo', 'name' => 'Open memo')]).freeze
    SECRET_TEXT = 'The vault code is hidden in this text'.freeze
    SCRIBE_NOTE = { 'type' => 'notes', 'id' => 'scribe_note', 'name' => 'Scribe note', 'takeable' => true,
                    'text' => SECRET_TEXT, 'giveRequires' => GATE }.freeze
    FILE_TEXT = 'wordlist: alpha bravo charlie'.freeze
    FILE = { 'type' => 'text_file', 'id' => 'relay_wordlist', 'name' => 'Wordlist', 'takeable' => true,
             'fileName' => 'words.txt', 'fileContent' => FILE_TEXT,
             'textVariants' => [{ 'condition' => 'true', 'value' => 'variant text' }], 'giveRequires' => GATE }.freeze
    DROP_NOTE = { 'type' => 'notes', 'id' => 'drop_note', 'name' => 'Drop note', 'takeable' => true,
                  'text' => 'dropped text', 'giveRequires' => GATE, 'koDrop' => true }.freeze
    UNKNOWN_BODY = 'Item not found in scenario: keycard'.freeze

    def scenario
      {
        'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => {
            'type' => 'room_office', 'connections' => { 'north' => 'vault' }, 'objects' => [],
            'npcs' => [
              { 'id' => 'relay', 'displayName' => 'Relay', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                'itemsHeld' => [CARD.deep_dup] },
              { 'id' => 'brute', 'displayName' => 'Brute', 'npcType' => 'person', 'position' => { 'x' => 4, 'y' => 3 },
                'itemsHeld' => [BADGE.deep_dup] },
              { 'id' => 'colin', 'displayName' => 'Colin', 'npcType' => 'person', 'position' => { 'x' => 5, 'y' => 3 },
                'itemsHeld' => [PASS.deep_dup] },
              { 'id' => 'plain', 'displayName' => 'Plain', 'npcType' => 'person', 'position' => { 'x' => 6, 'y' => 3 },
                'itemsHeld' => [NOTE.deep_dup] },
              { 'id' => 'carrier', 'displayName' => 'Carrier', 'npcType' => 'person', 'position' => { 'x' => 7, 'y' => 3 },
                'itemsHeld' => [CASE.deep_dup, OPEN_CASE.deep_dup] },
              { 'id' => 'scribe', 'displayName' => 'Scribe', 'npcType' => 'person', 'position' => { 'x' => 8, 'y' => 3 },
                'itemsHeld' => [SCRIBE_NOTE.deep_dup] },
              { 'id' => 'filer', 'displayName' => 'Filer', 'npcType' => 'person', 'position' => { 'x' => 9, 'y' => 3 },
                'itemsHeld' => [FILE.deep_dup] },
              { 'id' => 'dropper', 'displayName' => 'Dropper', 'npcType' => 'person', 'position' => { 'x' => 10, 'y' => 3 },
                'itemsHeld' => [DROP_NOTE.deep_dup] }
            ]
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'vault_key',
                       'connections' => { 'south' => 'lobby' }, 'objects' => [] }
        }
      }
    end

    def build(player: :test_user, **state)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(player),
        scenario: scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby],
                        'encounteredNPCs' => %w[relay brute colin plain carrier scribe filer dropper] }.merge(state)
      )
    end

    # Server-side evidence, as the real unlock would leave it
    def open_vault
      state = @game.reload.player_state.deep_dup
      state['unlockedRooms'] = (state['unlockedRooms'] + ['vault']).uniq
      @game.update!(player_state: state)
    end

    def add(item, source: nil, game: @game)
      params = { action_type: 'add', item: item.except('giveRequires', 'koDrop') }
      params[:source_npc_id] = source if source
      post inventory_game_url(game), params: params, as: :json
      response
    end

    def inventory_ids
      Array(@game.reload.player_state['inventory']).map { |i| i['id'] }
    end

    def forge_ko(npc_id)
      put sync_state_game_url(@game), params: { npcHostility: { npc_id => { hostile: true, ko: true } } }, as: :json
      assert_response :success
    end

    def drop(npc_id, item)
      post update_room_game_url(@game), params: {
        roomId: 'lobby', actionType: 'add_object', data: item.except('giveRequires', 'koDrop').merge('x' => 64, 'y' => 64),
        sourceNpcId: npc_id, sourceType: 'npc_defeated'
      }, as: :json
      response
    end

    def added
      Array(@game.reload.player_state.dig('room_states', 'lobby', 'objects_added')).map { |o| o['id'] }
    end

    def room_npc(npc_id)
      get room_game_url(@game, room_id: 'lobby'), as: :json
      response.parsed_body['room']['npcs'].find { |n| n['id'] == npc_id }
    end

    def container(id)
      get "/break_escape/games/#{@game.id}/container/#{id}", as: :json
      response
    end

    # Opens a carried container the way the client does (the lock check, then the contents)
    def open_container(id)
      post unlock_game_url(@game), params: { targetType: 'object', targetId: id, attempt: nil, method: 'unlocked' }, as: :json
      response
    end

    # The body an item that does not exist in the scenario gets
    def unknown_body
      post inventory_game_url(@game), params: { action_type: 'add', item: { 'type' => 'keycard', 'id' => 'no_such_card', 'name' => 'Nothing' },
                                                source_npc_id: 'relay' }, as: :json
      assert_response :unprocessable_entity
      response.parsed_body
    end

    test 'a hostile add before the evidence is refused with exactly the unknown-item body' do
      build
      body = add(CARD, source: 'relay').parsed_body
      assert_response :unprocessable_entity
      assert_equal UNKNOWN_BODY, body['message']
      assert_equal unknown_body.except('message'), body.except('message'), 'same shape as an item that is not there'
      assert_equal [], inventory_ids
      assert_nil @game.player_state['npc_given_items']&.dig('relay'), 'no gift recorded'
    end

    test 'the pickpocket path (no source_npc_id) is refused the same way' do
      build
      body = add(CARD).parsed_body
      assert_response :unprocessable_entity
      assert_equal UNKNOWN_BODY, body['message']
      assert_equal [], inventory_ids
    end

    test 'after the evidence is on record the give is accepted and the gift recorded' do
      build
      assert_equal 422, add(CARD, source: 'relay').status
      open_vault
      assert_equal 200, add(CARD, source: 'relay').status, response.body
      assert_equal ['relay_card'], inventory_ids
      given = @game.player_state.dig('npc_given_items', 'relay')
      assert_equal ['relay_card'], Array(given).map { |g| g['id'] }
    end

    test 'the pickpocket path also passes once the evidence is on record' do
      build('unlockedRooms' => %w[lobby vault])
      assert_equal 200, add(CARD).status, response.body
      assert_equal ['relay_card'], inventory_ids
    end

    test 'a repeated add is idempotent' do
      build('unlockedRooms' => %w[lobby vault])
      2.times { assert_equal 200, add(CARD, source: 'relay').status, response.body }
      assert_equal ['relay_card'], inventory_ids
      assert_equal 1, Array(@game.player_state.dig('npc_given_items', 'relay')).size
    end

    test 'an entry without the key is unchanged (m01 regression)' do
      build
      assert_equal 200, add(NOTE, source: 'plain').status, response.body
      assert_equal ['plain_note'], inventory_ids
      assert_equal 200, add(NOTE).status, 'and by the pickpocket path'
    end

    test 'a forged KO of a gated holder drops nothing, even by a drop that records the KO itself' do
      build
      assert_equal 422, drop('relay', CARD).status
      assert_equal [], added
      forge_ko('relay')
      assert @game.reload.send(:npc_defeated?, 'relay'), 'the KO record stands for a met NPC'
      assert_equal 422, drop('relay', CARD).status
      assert_equal [], added
      assert_equal 422, add(CARD, source: 'relay').status, 'a KO does not release a gated entry either'
      assert_equal [], inventory_ids
      assert_nil room_npc('relay')['koDropPending'], 'the gated id is not owed'
    end

    test 'koDrop: true lets the KO release a gated entry, in the drop, the list and the give' do
      build
      # A drop sent as npc_defeated records the KO itself (the same trust as update_npc_state), so the
      # forged KO is the only thing standing between a koDrop entry and the player; the gate does not add to it.
      assert_equal 422, add(BADGE, source: 'brute').status, 'a give is refused before any KO record'
      forge_ko('brute')
      assert_equal ['brute_badge'], room_npc('brute')['koDropPending']
      assert_equal 200, drop('brute', BADGE).status, response.body
      assert_equal ['brute_badge'], added
      assert_nil room_npc('brute')['koDropPending'], 'delivered'
    end

    test 'koDrop: true also lets the KO\'d NPC hand the entry over by a give' do
      build
      assert_equal 422, add(BADGE, source: 'brute').status
      forge_ko('brute')
      assert_equal 200, add(BADGE, source: 'brute').status, response.body
      assert_equal ['brute_badge'], inventory_ids
    end

    test 'a give gated on the KO is refused before the KO record, then passes after it' do
      build
      assert_equal 422, add(PASS, source: 'colin').status
      assert_equal [], inventory_ids
      forge_ko('colin')
      assert_equal 200, add(PASS, source: 'colin').status, response.body
      assert_equal ['colin_pass'], inventory_ids
    end

    test 'koDropPending omits a gated id whose evidence is unmet and lists it once met' do
      build('npcHostility' => { 'relay' => { 'hostile' => true, 'ko' => true } })
      assert_nil room_npc('relay')['koDropPending']
      open_vault
      assert_equal ['relay_card'], room_npc('relay')['koDropPending']
    end

    # S8 tail: a KO drop writes objects_added, not the give record, so the KO'd body used to keep listing the
    # dropped item in itemsHeld after a reload. The room load strips delivered ids from a KO'd native NPC.
    test 'a KO\'d native NPC no longer lists an item its KO drop put on the floor, and nothing else changes' do
      build
      forge_ko('brute')
      assert_includes room_npc('brute')['itemsHeld'].map { |i| i['id'] }, 'brute_badge', 'owed, not yet dropped'
      before = @game.reload.player_state.deep_dup
      assert_equal 200, drop('brute', BADGE).status, response.body
      after_drop = @game.reload.player_state.deep_dup
      npc = room_npc('brute')
      assert_equal [], npc['itemsHeld'].map { |i| i['id'] }, 'the delivered id is stripped'
      assert_nil npc['koDropPending']
      assert_equal after_drop, @game.reload.player_state, 'a room load writes nothing to player_state'
      assert_not_equal before, after_drop
    end

    test 'the strip leaves an undelivered gated entry, live NPCs and other NPCs alone, and leaks no spec or text' do
      build
      forge_ko('relay')
      relay = room_npc('relay')
      assert_equal ['relay_card'], relay['itemsHeld'].map { |i| i['id'] }, 'a KO\'d NPC keeps what it still owes'
      assert_equal true, relay['itemsHeld'].first['giveRequires'], 'the spec is not served'
      assert_equal ['plain_note'], room_npc('plain')['itemsHeld'].map { |i| i['id'] }
      assert_equal ['scribe_note'], room_npc('scribe')['itemsHeld'].map { |i| i['id'] }
      assert_not_includes response.body, SECRET_TEXT
    end

    test 'a KO\'d NPC\'s item the player already holds is stripped from its list, a live NPC keeps its own' do
      build('npcHostility' => { 'brute' => { 'hostile' => true, 'ko' => true } },
            'inventory' => [BADGE.except('giveRequires', 'koDrop')])
      assert_equal [], room_npc('brute')['itemsHeld'].map { |i| i['id'] }
      assert_equal ['relay_card'], room_npc('relay')['itemsHeld'].map { |i| i['id'] }
    end

    # Review R1 m-2: the KO gate. A live NPC listing an id the player already holds keeps it listed.
    test 'a live NPC that lists an item the player already holds keeps it listed' do
      build('inventory' => [NOTE.except('giveRequires', 'koDrop')])
      assert_equal ['plain_note'], room_npc('plain')['itemsHeld'].map { |i| i['id'] }
    end

    # Review R1 n-5: an NPC body injected through npcs_added (a hostile NPC that followed the player) goes
    # through the same strip when it is KO'd, and is left alone when it is not.
    test 'an npcs_added body is stripped when KO\'d and left alone when live' do
      body = ->(id, item) { { 'id' => id, 'displayName' => id, 'npcType' => 'person', 'itemsHeld' => [item.deep_dup] } }
      build('npcHostility' => { 'brute' => { 'hostile' => true, 'ko' => true } },
            'inventory' => [BADGE.except('giveRequires', 'koDrop'), NOTE.except('giveRequires', 'koDrop')],
            'room_states' => { 'lobby' => { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {},
                                            'npcs_added' => [body.call('brute', BADGE), body.call('plain', NOTE)] } })
      get room_game_url(@game, room_id: 'lobby'), as: :json
      npcs = response.parsed_body['room']['npcs']
      assert_equal [[], []], npcs.select { |n| n['id'] == 'brute' }.map { |n| n['itemsHeld'].map { |i| i['id'] } }
      assert_equal [%w[plain_note], %w[plain_note]], npcs.select { |n| n['id'] == 'plain' }.map { |n| n['itemsHeld'].map { |i| i['id'] } }
      assert_equal [%w[plain_note]], [@game.reload.player_state['room_states']['lobby']['npcs_added'].last['itemsHeld'].map { |i| i['id'] }],
                   'the stored injected body is not changed'
    end

    test 'another player\'s KO\'d game serves no room to this player' do
      other = build(player: :other_user, 'npcHostility' => { 'brute' => { 'hostile' => true, 'ko' => true } })
      get room_game_url(other, room_id: 'lobby'), as: :json
      assert_response :forbidden
      assert_not_includes response.body, 'brute_badge'
    end

    test "another player's game is a 403 and records nothing" do
      other = build(player: :other_user, 'unlockedRooms' => %w[lobby vault])
      add(CARD, source: 'relay', game: other)
      assert_response :forbidden
      assert_equal [], Array(other.reload.player_state['inventory'])
      assert_nil other.player_state['npc_given_items']&.dig('relay')
    end

    # ── review R1 ────────────────────────────────────────────────────────

    test 'M1: a forged KO does not release a gated NPC-held container or what it holds' do
      build
      forge_ko('carrier')
      unknown = open_container('no_such_case')
      res = open_container('carrier_case')
      assert_equal 422, unknown.status
      assert_equal 422, res.status, 'the gated container resolves to nothing'
      refute_includes res.body, 'case_memo'
      assert_equal 404, container('carrier_case').status
      assert_equal 422, add(CASE_CONTENT).status, 'its contents cannot be taken either'
      assert_equal [], inventory_ids
      assert_equal 422, add(CASE, source: 'carrier').status
    end

    test 'M1: koDrop: true lets the KO release a gated container and its contents' do
      build
      forge_ko('carrier')
      res = open_container('open_case')
      assert_equal 200, res.status, res.body
      assert_equal ['open_memo'], res.parsed_body['contents'].map { |c| c['id'] }
      assert_equal 200, add(OPEN_CASE['contents'].first).status
    end

    test 'M1: once the gate is met the KO releases the gated container' do
      build
      forge_ko('carrier')
      open_vault
      res = open_container('carrier_case')
      assert_equal 200, res.status, res.body
      assert_equal ['case_memo'], res.parsed_body['contents'].map { |c| c['id'] }
    end

    test 'm5: a give naming an NPC that does not hold the item falls through to the gate and is refused' do
      build
      body = add(CARD, source: 'plain').parsed_body
      assert_response :unprocessable_entity
      assert_equal UNKNOWN_BODY, body['message']
      assert_equal [], inventory_ids
      open_vault
      assert_equal 200, add(CARD, source: 'plain').status, response.body
    end

    test 'm5: the refusal body without source_npc_id equals the unknown-item body with none' do
      build
      body = add(CARD).parsed_body
      assert_response :unprocessable_entity
      post inventory_game_url(@game), params: { action_type: 'add', item: { 'type' => 'keycard', 'id' => 'no_such_card', 'name' => 'Nothing' } },
                                      as: :json
      assert_response :unprocessable_entity
      assert_equal response.parsed_body, body.merge('message' => response.parsed_body['message'])
      assert_equal 'Item not found in scenario: keycard', response.parsed_body['message']
      assert_equal UNKNOWN_BODY, body['message']
    end

    test 'm5: the non-KO room-add offer leg refuses an unmet gate and allows a met one' do
      build
      held = @game.scenario_data.dig('rooms', 'lobby', 'npcs', 0, 'itemsHeld', 0)
      @game.stub(:npc_offers_item?, true) do
        refute @game.npc_room_drop_allowed?('relay', held)
        open_vault
        @game.reload
        assert @game.npc_room_drop_allowed?('relay', held)
      end
    end

    test 'm5: a headless record entry is gated the same way' do
      data = scenario
      data['social'] = { 'characters' => { 'quill' => { 'displayName' => 'Quill', 'channels' => { 'email' => 'quill_mail' },
                                                         'emailRecord' => { 'storyPath' => 'scenarios/x/quill_mail.ink',
                                                                            'itemsHeld' => [CARD.merge('id' => 'quill_card')] } } } }
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'encounteredNPCs' => [] }
      )
      item = CARD.merge('id' => 'quill_card')
      assert_equal 422, add(item, source: 'quill_mail').status
      assert_equal UNKNOWN_BODY, response.parsed_body['message']
      assert_equal [], inventory_ids
      open_vault
      assert_equal 200, add(item, source: 'quill_mail').status, response.body
      assert_equal ['quill_card'], inventory_ids
    end

    test 'm6: the NPC record sent to the client does not carry the text of an unmet gated note' do
      build
      held = room_npc('scribe')['itemsHeld'].find { |i| i['id'] == 'scribe_note' }
      assert held, 'the entry is still listed'
      refute_includes response.body, SECRET_TEXT
      assert_equal true, held['textWithheld']
      assert_equal 'Scribe note', held['name']
    end

    # A headless record (no room, no NPC sprite): the bootstrap (GET /scenario) is the only payload that carries it
    def headless_game(item)
      data = scenario
      data['social'] = { 'characters' => { 'quill' => { 'displayName' => 'Quill', 'channels' => { 'email' => 'quill_mail' },
                                                         'emailRecord' => { 'storyPath' => 'scenarios/x/quill_mail.ink',
                                                                            'itemsHeld' => [item] } } } }
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'encounteredNPCs' => [] }
      )
    end

    def bootstrap_held(index = 0)
      get scenario_game_url(@game), as: :json
      assert_response :success
      response.parsed_body.dig('social', 'characters', 'quill', 'emailRecord', 'itemsHeld', index)
    end

    test 'm6, R3 M1: the bootstrap payload does not carry a headless record\'s withheld text' do
      headless_game(SCRIBE_NOTE.merge('id' => 'quill_note'))
      held = bootstrap_held
      refute_includes response.body, SECRET_TEXT
      assert_equal true, held['textWithheld']
      assert_equal true, held['giveRequires']
      refute held.key?('text')
      assert_equal 'Scribe note', held['name']
    end

    test 'R3 M1: a headless record\'s gated contents are not in the bootstrap either' do
      headless_game(CASE.merge('id' => 'quill_case', 'contents' => [CASE_CONTENT.merge('text' => 'INNER SECRET MEMO')]))
      held = bootstrap_held
      refute_includes response.body, 'INNER SECRET MEMO'
      refute held.key?('contents')
      assert_equal true, held['hasContents']
    end

    test 'R3 M1: a met headless gate gives the text back, in the answer to the honest give' do
      headless_game(SCRIBE_NOTE.merge('id' => 'quill_note'))
      assert_equal 422, add(SCRIBE_NOTE.merge('id' => 'quill_note'), source: 'quill_mail').status
      refute_includes response.body, SECRET_TEXT
      open_vault
      assert_equal 200, add(SCRIBE_NOTE.merge('id' => 'quill_note'), source: 'quill_mail').status, response.body
      assert_equal({ 'text' => SECRET_TEXT }, response.parsed_body['released'])
      held = bootstrap_held
      assert_equal SECRET_TEXT, held['text'], 'a met gate ships the entry whole, as a room NPC copy does'
    end

    test 'R3 m1: a gated container ships no contents while the gate is unmet, and says it has some' do
      build
      held = room_npc('carrier')['itemsHeld'].find { |i| i['id'] == 'carrier_case' }
      refute held.key?('contents')
      assert_equal true, held['hasContents']
      assert_equal true, held['giveRequires']
      refute_includes response.body, 'case_memo'
      refute_includes response.body, 'Case memo'
    end

    test 'R3 m1: a gated container\'s inner text stays home, and the honest open after the give serves it' do
      build
      data = @game.scenario_data.deep_dup
      data['rooms']['lobby']['npcs'].find { |n| n['id'] == 'carrier' }['itemsHeld'][0]['contents'] =
        [CASE_CONTENT.merge('text' => 'INNER SECRET MEMO')]
      @game.update!(scenario_data: data)
      room_npc('carrier')
      refute_includes response.body, 'INNER SECRET MEMO'
      open_vault
      room_npc('carrier')
      held = response.parsed_body['room']['npcs'].find { |n| n['id'] == 'carrier' }['itemsHeld'].first
      assert_equal 'INNER SECRET MEMO', held['contents'].first['text'], 'a met gate ships the entry whole'
      assert_equal 200, add(CASE, source: 'carrier').status, response.body
      res = open_container('carrier_case')
      assert_equal 200, res.status, res.body
      assert_equal 'INNER SECRET MEMO', res.parsed_body['contents'].first['text']
      assert_equal 'INNER SECRET MEMO', container('carrier_case').parsed_body['contents'].first['text']
    end

    test 'R3 m1: a koDrop container keeps its contents in the payload' do
      build
      held = room_npc('carrier')['itemsHeld'].find { |i| i['id'] == 'open_case' }
      assert_equal ['open_memo'], held['contents'].map { |c| c['id'] }
    end

    test 'm6: the text is served again once the gate is met' do
      build('unlockedRooms' => %w[lobby vault])
      room_npc('scribe')
      assert_includes response.body, SECRET_TEXT
    end

    test 'R2 M1: an honest give of a gated note answers with the released text' do
      build
      open_vault
      assert_equal 200, add(SCRIBE_NOTE, source: 'scribe').status, response.body
      assert_equal({ 'text' => SECRET_TEXT }, response.parsed_body['released'])
      stored = @game.reload.player_state['inventory'].find { |i| i['id'] == 'scribe_note' }
      assert_equal SECRET_TEXT, (stored['scenarioData'].is_a?(Hash) ? stored['scenarioData'] : stored)['text']
    end

    test 'R2 M1: a gated text_file answers with fileContent and textVariants' do
      build('unlockedRooms' => %w[lobby vault])
      assert_equal 200, add(FILE, source: 'filer').status, response.body
      released = response.parsed_body['released']
      assert_equal FILE_TEXT, released['fileContent']
      assert_equal FILE['textVariants'], released['textVariants']
      refute released.key?('giveRequires')
    end

    test 'R2 M1: an ungated give has no released field, and a refusal never has one' do
      build
      assert_equal 200, add(NOTE, source: 'plain').status
      refute response.parsed_body.key?('released')
      assert_equal 422, add(SCRIBE_NOTE, source: 'scribe').status
      refute_includes response.body, SECRET_TEXT
      refute response.parsed_body.key?('released')
    end

    test 'R2 m2: the served NPC copy withholds every content key while unmet' do
      build
      held = room_npc('filer')['itemsHeld'].first
      assert_equal true, held['textWithheld']
      %w[fileContent textVariants].each { |k| refute held.key?(k), k }
      refute_includes response.body, FILE_TEXT
    end

    test 'R2 m5: the client copy carries a boolean, not the giveRequires spec' do
      build
      held = room_npc('relay')['itemsHeld'].first
      assert_equal true, held['giveRequires']
      refute_match(/"unlocked"\s*:\s*"vault"/, response.body)
    end

    test 'R3 M1: the bootstrap carries a boolean for a headless entry, not the giveRequires spec' do
      headless_game(CARD.merge('id' => 'quill_card'))
      held = bootstrap_held
      assert_equal true, held['giveRequires']
      refute_match(/"unlocked"\s*:\s*"vault"/, response.body)
    end

    def ko_sync(npc_id)
      post update_room_game_url(@game), params: {
        roomId: 'lobby', actionType: 'update_npc_state', data: { npcId: npc_id, stateChanges: { isKO: true, currentHP: 0 } }
      }, as: :json
      response
    end

    test 'R2 m3: the KO sync answer names a gated entry whose gate is already met' do
      build('unlockedRooms' => %w[lobby vault])
      assert_equal 200, ko_sync('relay').status, response.body
      assert_equal ['relay_card'], response.parsed_body['koReleased']
      assert_equal 200, drop('relay', CARD).status, 'the server accepts that drop'
    end

    test 'R3 m2: the KO sync answer carries the released text of a gated note whose gate is met' do
      build('unlockedRooms' => %w[lobby vault])
      assert_equal 200, ko_sync('scribe').status, response.body
      assert_equal ['scribe_note'], response.parsed_body['koReleased']
      assert_equal({ 'scribe_note' => { 'text' => SECRET_TEXT } }, response.parsed_body['koReleasedFields'])
      refute_includes response.body, 'giveRequires'
    end

    test 'R3 m2: an own-KO gate releases its text with the KO, and an unmet gate carries none' do
      build
      assert_equal 200, ko_sync('scribe').status
      refute response.parsed_body.key?('koReleasedFields')
      refute_includes response.body, SECRET_TEXT
      assert_equal 200, ko_sync('colin').status
      assert_equal ['colin_pass'], response.parsed_body['koReleased']
      refute response.parsed_body.key?('koReleasedFields'), 'a keycard with no text has no fields to send'
    end

    test 'R2 m3: the KO sync answer names nothing while the gate is unmet, or for an ungated or koDrop entry' do
      build
      assert_equal 200, ko_sync('relay').status
      refute response.parsed_body.key?('koReleased')
      assert_equal 200, ko_sync('brute').status
      refute response.parsed_body.key?('koReleased'), 'a koDrop entry drops through the normal KO path'
      assert_equal 200, ko_sync('plain').status
      refute response.parsed_body.key?('koReleased')
    end

    test 'R2 m3: a non-KO state update never carries koReleased' do
      build('unlockedRooms' => %w[lobby vault])
      post update_room_game_url(@game), params: {
        roomId: 'lobby', actionType: 'update_npc_state', data: { npcId: 'relay', stateChanges: { currentHP: 5 } }
      }, as: :json
      refute response.parsed_body.key?('koReleased')
    end

    test 'R2 n1: a refused gated give from a headless record leaves no encounter record' do
      data = scenario
      data['social'] = { 'characters' => { 'quill' => { 'displayName' => 'Quill', 'channels' => { 'email' => 'quill_mail' },
                                                         'emailRecord' => { 'storyPath' => 'scenarios/x/quill_mail.ink',
                                                                            'itemsHeld' => [CARD.merge('id' => 'quill_card')] } } } }
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'encounteredNPCs' => [] }
      )
      assert_equal 422, add(CARD.merge('id' => 'quill_card'), source: 'quill_mail').status
      refute_includes @game.reload.player_state['encounteredNPCs'], 'quill_mail'
    end

    test 'R2 M1: a pickup of a withheld dropped copy answers with the released text' do
      build
      forge_ko('dropper')
      assert_equal 200, drop('dropper', DROP_NOTE).status, response.body
      withheld = DROP_NOTE.except('giveRequires', 'koDrop', 'text').merge('textWithheld' => true)
      assert_equal 200, add(withheld).status, response.body
      assert_equal 'dropped text', response.parsed_body.dig('released', 'text')
    end

    test 'R2 m4: a persisted KO drop keeps no gate keys and its text, and a stored copy never has textWithheld' do
      build
      forge_ko('dropper')
      assert_equal 200, drop('dropper', DROP_NOTE).status, response.body
      dropped = @game.reload.player_state.dig('room_states', 'lobby', 'objects_added').find { |o| o['id'] == 'drop_note' }
      assert_equal 'dropped text', dropped['text']
      %w[giveRequires koDrop textWithheld].each { |k| refute dropped.key?(k), k }
    end

    test 'R2 m4: the stored inventory copy of a gated give never carries textWithheld' do
      build('unlockedRooms' => %w[lobby vault])
      add(SCRIBE_NOTE, source: 'scribe')
      stored = @game.reload.player_state['inventory'].find { |i| i['id'] == 'scribe_note' }
      assert_equal SECRET_TEXT, stored['text'] || stored.dig('scenarioData', 'text')
      refute_includes stored.to_json, 'textWithheld'
    end

    test 'nit: the stored inventory copy carries no giveRequires or koDrop' do
      build('unlockedRooms' => %w[lobby vault])
      assert_equal 200, add(BADGE, source: 'brute').status, response.body
      stored = @game.reload.player_state['inventory'].find { |i| i['id'] == 'brute_badge' }
      scenario_item = stored['scenarioData'].is_a?(Hash) ? stored['scenarioData'] : stored
      refute scenario_item.key?('giveRequires')
      refute scenario_item.key?('koDrop')
    end

    # ---- review R4 -----------------------------------------------------------------------------

    def contact_game(item)
      data = scenario
      data['social'] = { 'mailClient' => { 'contacts' => [{ 'npc' => 'pen_pal', 'name' => 'Pen Pal',
                                                             'emailRecord' => { 'storyPath' => 'scenarios/x/p.ink', 'itemsHeld' => [item] } }] } }
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby], 'encounteredNPCs' => [] }
      )
    end

    test 'R4 m1: koDrop on a headless record does not release its gated text in the bootstrap' do
      headless_game(SCRIBE_NOTE.merge('id' => 'quill_note', 'koDrop' => true))
      held = bootstrap_held
      refute_includes response.body, SECRET_TEXT
      assert_equal true, held['textWithheld']
      assert_equal true, held['giveRequires']
      refute held.key?('text')
      assert_equal 422, add(SCRIBE_NOTE.merge('id' => 'quill_note'), source: 'quill_mail').status
    end

    test 'R4 m1: koDrop on a koImmune room NPC does not release its gated text in the room payload' do
      build
      data = @game.scenario_data.deep_dup
      npc = data['rooms']['lobby']['npcs'].find { |n| n['id'] == 'scribe' }
      npc['koImmune'] = true
      npc['itemsHeld'][0]['koDrop'] = true
      @game.update!(scenario_data: data)
      held = room_npc('scribe')['itemsHeld'].first
      refute_includes response.body, SECRET_TEXT
      refute held.key?('text')
      assert_equal true, held['textWithheld']
      assert_equal 422, add(SCRIBE_NOTE, source: 'scribe').status
    end

    test 'R4 m1: koDrop on a holder that can be knocked out still ships the text (a KO releases it)' do
      build
      held = room_npc('dropper')['itemsHeld'].first
      assert_equal 'dropped text', held['text']
    end

    test 'R4 n1: a mail contact record ships a gated entry without its text or spec' do
      contact_game(SCRIBE_NOTE.merge('id' => 'pal_note'))
      get scenario_game_url(@game), as: :json
      assert_response :success
      refute_includes response.body, SECRET_TEXT
      refute_match(/"unlocked"\s*:\s*"vault"/, response.body)
      held = response.parsed_body.dig('social', 'mailClient', 'contacts', 0, 'emailRecord', 'itemsHeld', 0)
      assert_equal true, held['giveRequires']
      assert_equal true, held['textWithheld']
      refute held.key?('text')
    end

    test 'R4 n2: a note gated on its own holder\'s KO releases its text through koReleasedFields' do
      build
      data = @game.scenario_data.deep_dup
      npc = data['rooms']['lobby']['npcs'].find { |n| n['id'] == 'colin' }
      npc['itemsHeld'] << { 'type' => 'notes', 'id' => 'colin_note', 'name' => 'Colin note', 'takeable' => true,
                            'text' => SECRET_TEXT, 'giveRequires' => { 'npcKo' => 'colin' } }
      @game.update!(scenario_data: data)
      refute_includes room_npc('colin').to_json, SECRET_TEXT
      assert_equal 200, ko_sync('colin').status, response.body
      assert_includes response.parsed_body['koReleased'], 'colin_note'
      assert_equal({ 'colin_note' => { 'text' => SECRET_TEXT } }, response.parsed_body['koReleasedFields'])
    end

    test 'R4 n3: npc_ko_gate_released_fields takes the ids the caller already has' do
      build('unlockedRooms' => %w[lobby vault])
      ko_sync('scribe')
      ids = @game.reload.npc_ko_gate_released_ids('scribe')
      assert_equal ['scribe_note'], ids
      assert_equal({ 'scribe_note' => { 'text' => SECRET_TEXT } }, @game.npc_ko_gate_released_fields('scribe', ids))
      assert_equal({}, @game.npc_ko_gate_released_fields('scribe', []))
    end
  end
end
