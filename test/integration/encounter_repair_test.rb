# frozen_string_literal: true

require 'test_helper'
require_relative '../support/access_work_scenario'

module BreakEscape
  # Gap B (encounter repair-then-retry): when the room GET's met write was dropped, the write paths
  # that refuse "NPC not encountered" record the NPC themselves, using the unchanged
  # npc_talk_encounter_due? rule, and carry on in the same request. Nothing is widened: an NPC in
  # an unreached room stays refused, and a refused action writes nothing.
  class EncounterRepairTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    STORY = 'scenarios/ink/test-npc.json'
    GIFT = { 'type' => 'notes', 'id' => 'clerk_note', 'name' => 'Note', 'takeable' => true }.freeze

    CLONER = { 'type' => 'rfid_cloner', 'id' => 'cloner', 'name' => 'Cloner' }.freeze
    CARD = { 'card_id' => 'clerk_card', 'name' => 'Badge', 'rfid_protocol' => 'EM4100', 'rfid_data' => { 'hex' => '0102030405', 'facility' => 1, 'card_number' => 7 } }.freeze
    HANDOVER = [{ 'at' => 20, 'do' => 'emit', 'event' => 'gave_up' }].freeze
    # a phone item no ink offers: owner-bound, so a give of it is refused by the owner-bound check
    PHONE = { 'type' => 'phone_friendface', 'id' => 'held_phone', 'name' => 'Phone', 'takeable' => true }.freeze

    # Drops the first save! that would persist `npc` in encounteredNPCs. mode :raise raises a
    # harmless StatementInvalid; mode :sql runs a statement Postgres rejects first, so the
    # surrounding transaction really is aborted (as a production write failure would).
    module DropEncounterSave
      class << self
        attr_accessor :npc, :mode, :fired
      end

      def save!(*args, **kw)
        if DropEncounterSave.mode && Array(player_state['encounteredNPCs']).include?(DropEncounterSave.npc)
          mode = DropEncounterSave.mode
          DropEncounterSave.mode = nil
          DropEncounterSave.fired += 1
          self.class.connection.execute('SELECT 1/0') if mode == :sql
          raise ActiveRecord::StatementInvalid, 'test: simulated write failure'
        end
        super
      end
    end
    Game.prepend(DropEncounterSave)

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @owner = break_escape_demo_users(:test_user)
      DropEncounterSave.mode = nil
      DropEncounterSave.fired = 0
    end

    teardown { DropEncounterSave.mode = nil }

    # lobby (start, open): clerk (gives clerk_note, carries a card), gated (a giveRequires item).
    # locked_office (locked, not unlocked): guard (not reachable by the player).
    def build(unlocked: %w[lobby], extra_npcs: [], inventory: [], removed: nil, scenario_extra: {})
      npc = ->(id, extra = {}) { { 'id' => id, 'displayName' => id, 'npcType' => 'person', 'storyPath' => STORY, 'position' => { 'x' => 3, 'y' => 3 } }.merge(extra) }
      lobby = { 'type' => 'room_office', 'locked' => false, 'connections' => { 'south' => 'locked_office' },
                'npcs' => [npc.call('clerk', 'itemsHeld' => [GIFT],
                                             'rfidCard' => CARD, 'workarounds' => HANDOVER),
                           npc.call('phoner', 'itemsHeld' => [PHONE]),
                           npc.call('gated', 'itemsHeld' => [{ 'type' => 'notes', 'id' => 'gated_note', 'name' => 'Gated', 'takeable' => true, 'giveRequires' => { 'holding' => 'never_held' } }])] + extra_npcs }
      scenario = {
        'startRoom' => 'lobby',
        'objectives' => [{ 'aimId' => 'a1', 'title' => 'Talk', 'status' => 'active',
                           'tasks' => [{ 'taskId' => 't_clerk', 'title' => 'Talk to clerk', 'type' => 'npc_conversation', 'targetNPC' => 'clerk', 'status' => 'active' },
                                       { 'taskId' => 't_guard', 'title' => 'Talk to guard', 'type' => 'npc_conversation', 'targetNPC' => 'guard', 'status' => 'active' },
                                       { 'taskId' => 't_bad', 'title' => 'Bad', 'type' => 'npc_conversation', 'targetNPC' => %w[clerk], 'status' => 'active' }] }],
        'rooms' => {
          'lobby' => lobby,
          'locked_office' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'pin', 'requires' => '4821',
                               'connections' => { 'north' => 'lobby' },
                               'npcs' => [npc.call('guard', 'itemsHeld' => [GIFT.merge('id' => 'guard_note')], 'rfidCard' => CARD.merge('card_id' => 'guard_card'),
                                                    'workarounds' => HANDOVER)] }
        }
      }.merge(scenario_extra)
      state = { 'currentRoom' => 'lobby', 'unlockedRooms' => unlocked, 'unlockedObjects' => [], 'inventory' => inventory,
                'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
                'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      state['room_states'] = { 'lobby' => { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {}, 'npcs_removed' => removed } } if removed
      @game = Game.create!(mission: @mission, player: @owner, scenario_data: scenario, player_state: state)
    end

    def met
      @game.reload.player_state['encounteredNPCs']
    end

    def drop_write_for(npc, mode = :raise)
      DropEncounterSave.npc = npc
      DropEncounterSave.mode = mode
      get room_game_url(@game, room_id: 'lobby')
      assert_equal 1, DropEncounterSave.fired, 'the room GET write should have been dropped once'
      assert_not_includes met, npc
    end

    def give(npc, item)
      post inventory_game_url(@game), params: { action_type: 'add', item: item, source_npc_id: npc }, as: :json
      [response.status, response.parsed_body['message']]
    end

    def converse(task)
      post complete_task_game_url(@game, task_id: task), as: :json
      [response.status, response.parsed_body['error'] || response.parsed_body['message']]
    end

    def ko(room, npc)
      post update_room_game_url(@game), params: { roomId: room, actionType: 'update_npc_state',
                                                  data: { npcId: npc, stateChanges: { isKO: true, currentHP: 0 } } }, as: :json
      response.status
    end

    def clone(npc)
      post clone_card_game_url(@game), params: { card_id: "#{npc}_card", npc_id: npc }, as: :json
      response.status
    end

    # An artificial seed: an honest run cannot hold a `handed` record without the met record (the
    # hand-over needs the NPC met), so this only pins the belt-and-braces repair: with every other
    # check passed, only the met record stands in the way.
    def seed_handed(npc)
      state = @game.reload.player_state
      state['npcFrustration'] = { npc => { 'handed' => { '0' => { 'hand' => 1, 'time' => Time.now.to_f - 600 } } } }
      @game.update!(player_state: state)
    end

    # the last spent hand-over (a drop), with no `handed` record: only the replay branch can answer it
    def seed_last_spent(npc)
      state = @game.reload.player_state
      state['npcFrustration'] = { npc => { 'lastSpent' => { '0' => { 'hand' => 1, 'done' => false } } } }
      @game.update!(player_state: state)
    end

    def hand_over(npc)
      post npc_workaround_game_url(@game), params: { npc_id: npc, index: 0, hand: 1, dropped: true }, as: :json
      response.status
    end

    # ---------------- repair at each write path ----------------

    test 'a dropped room-GET write: the give succeeds in the same request and records met' do
      build
      drop_write_for('clerk')
      assert_equal 200, give('clerk', GIFT).first
      assert_includes met, 'clerk'
    end

    test 'a dropped room-GET write: npc_conversation completes and records met' do
      build
      drop_write_for('clerk')
      assert_equal 200, converse('t_clerk').first
      assert_includes met, 'clerk'
    end

    test 'a dropped room-GET write: the KO is accepted and records met' do
      build
      drop_write_for('clerk')
      assert_equal 200, ko('lobby', 'clerk')
      assert_includes met, 'clerk'
      assert @game.reload.npc_defeated?('clerk')
    end

    test 'a dropped room-GET write: the card clone succeeds and records met' do
      build(inventory: [CLONER])
      drop_write_for('clerk')
      assert_equal 200, clone('clerk')
      assert_includes met, 'clerk'
    end

    test 'a dropped room-GET write: a valid hand-over completes and records met' do
      build
      drop_write_for('clerk')
      seed_handed('clerk')
      assert_equal 200, hand_over('clerk')
      assert_includes met, 'clerk'
    end

    # The replay of the last spent hand-over answers only an NPC already met, so a forged repeat for
    # an unmet NPC in a reached room (the repair would be due) is refused and records nothing.
    test 'a replay of a spent hand-over for an unmet NPC in a reached room is refused and records nothing' do
      build
      drop_write_for('clerk')
      seed_last_spent('clerk')
      assert_equal 403, hand_over('clerk')
      assert_not_includes met, 'clerk'
    end

    test 'the same replay for a met NPC gets the replay answer (200, dropped)' do
      build
      get room_game_url(@game, room_id: 'lobby')
      assert_includes met, 'clerk'
      seed_last_spent('clerk')
      assert_equal 200, hand_over('clerk')
      assert_equal true, response.parsed_body['dropped']
    end

    test 'a hand-over refused for another reason (no handed record) writes no met record' do
      build
      drop_write_for('clerk')
      assert_equal 403, hand_over('clerk')
      assert_not_includes met, 'clerk'
    end

    test 'a refused give (owner-bound item the NPC does not offer) writes no met record' do
      build
      drop_write_for('phoner')
      status, message = give('phoner', PHONE)
      assert_equal 422, status
      assert_match(/NPC (does not give this item|not encountered)/, message)
      assert_not_includes met, 'phoner'
    end

    test 'a refused KO (koImmune NPC in a reached room) writes no met record' do
      build(extra_npcs: [{ 'id' => 'immune', 'displayName' => 'immune', 'npcType' => 'person', 'koImmune' => true, 'position' => { 'x' => 4, 'y' => 4 } }])
      drop_write_for('immune')
      assert_not_equal 200, ko('lobby', 'immune')
      assert_not_includes met, 'immune'
    end

    # ---------------- nothing extra is written ----------------

    test 'a gate-refused give writes nothing' do
      build
      drop_write_for('gated')
      status, = give('gated', { 'type' => 'notes', 'id' => 'gated_note' })
      assert_equal 422, status
      assert_not_includes met, 'gated'
    end

    test 'a trusted complete_task! writes no met record' do
      build
      @game.reload
      assert_not_includes @game.player_state['encounteredNPCs'], 'clerk'
      result = @game.complete_task!('t_clerk', nil, trusted: true)
      assert_equal false, result[:success]
      assert_not_includes met, 'clerk'
    end

    test 'a frustration report for an unmet NPC writes nothing' do
      build
      drop_write_for('clerk')
      post npc_frustration_game_url(@game), params: { reports: [{ npc_id: 'clerk', event: 'check', need: 'rota' }] }, as: :json
      assert_equal 200, response.status
      assert response.parsed_body['answers'].first['refused']
      assert_not_includes met, 'clerk'
    end

    # ---------------- masking and no widening ----------------

    test 'an NPC in an unreached room stays refused and the give reads Item not found in scenario' do
      build
      status, message = give('guard', GIFT.merge('id' => 'guard_note'))
      assert_equal 422, status
      assert_match(/Item not found in scenario/, message)
      assert_not_includes met, 'guard'
      assert_equal 422, converse('t_guard').first
      assert_not_equal 200, ko('locked_office', 'guard')
      assert_not_includes met, 'guard'
    end

    test 'an NPC in an unreached room is refused, with nothing recorded, at the card clone' do
      build(inventory: [CLONER])
      assert_equal 403, clone('guard')
      assert_not_includes met, 'guard'
      # control: the same clone for the reached-room NPC works once her write was dropped
      drop_write_for('clerk')
      assert_equal 200, clone('clerk')
    end

    test 'an NPC in an unreached room is refused, with nothing recorded, at the hand-over' do
      build
      seed_handed('guard')
      assert_equal 403, hand_over('guard')
      assert_not_includes met, 'guard'
      # control: the identical seeded hand-over for a reached-room NPC succeeds
      seed_handed('clerk')
      assert_equal 200, hand_over('clerk')
    end

    # ---------------- a real failing SQL write ----------------

    test 'a real failing SQL write inside the room GET keeps the room response and its unlock' do
      build(unlocked: %w[lobby])
      @game.update!(player_state: @game.player_state.merge('unlockedRooms' => %w[lobby], 'currentRoom' => 'lobby'))
      DropEncounterSave.npc = 'clerk'
      DropEncounterSave.mode = :sql
      get room_game_url(@game, room_id: 'lobby')
      assert_equal 1, DropEncounterSave.fired
      assert_equal 200, response.status
      assert_includes response.parsed_body['room']['npcs'].map { |n| n['id'] }, 'clerk'
      # the player is still in the game afterwards: the next write works
      assert_equal 200, give('clerk', GIFT).first
      assert_includes met, 'clerk'
    end

    # The start room is not yet in unlockedRooms, so the GET auto-unlocks it (and saves) before the
    # encounter write. Without the savepoint the failed write aborts the transaction and the unlock is lost.
    test 'a failing SQL write in the room GET does not lose the auto-unlock the same request made' do
      build(unlocked: [])
      assert_not_includes @game.reload.player_state['unlockedRooms'], 'lobby'
      DropEncounterSave.npc = 'clerk'
      DropEncounterSave.mode = :sql
      get room_game_url(@game, room_id: 'lobby')
      assert_equal 1, DropEncounterSave.fired
      assert_equal 200, response.status
      assert_includes @game.reload.player_state['unlockedRooms'], 'lobby'
    end

    # m2: the metAt noted for an NPC that can fail must not survive a failed encounter write
    test 'a failed encounter write restores the metAt it noted' do
      scenario = AccessWorkScenario.scenario
      state = { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby office], 'unlockedObjects' => [], 'inventory' => [],
                'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
                'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      game = Game.create!(mission: @mission, player: @owner, scenario_data: scenario, player_state: state)
      controller = GamesController.new
      controller.instance_variable_set(:@game, game)
      room_data = game.filtered_room_data('office')
      assert room_data['npcs'].any? { |n| n['id'] == 'dana' }
      DropEncounterSave.npc = 'dana'
      DropEncounterSave.mode = :raise
      controller.send(:track_npc_encounters, 'office', room_data)
      assert_equal 1, DropEncounterSave.fired
      assert_not_includes game.player_state['encounteredNPCs'], 'dana'
      assert_nil game.player_state.dig('npcFrustration', 'dana', 'metAt')
    end

    # ---------------- hostile inputs ----------------

    # The server finds the holder from the item, not from source_npc_id, so these name an item whose
    # holder is in an unreached room: refused, nothing written, whatever the param looks like.
    test 'give with source_npc_id as an array, hash, unknown id or huge string is refused and writes nothing' do
      build
      [%w[guard], { 'a' => 'guard' }, 'nobody', 'x' * 10_000].each do |bad|
        post inventory_game_url(@game), params: { action_type: 'add', item: GIFT.merge('id' => 'guard_note'), source_npc_id: bad }, as: :json
        assert_includes [403, 404, 422], response.status, "source_npc_id #{bad.class}"
        assert_empty met
      end
    end

    test 'npc_conversation with a non-string targetNPC is refused and writes nothing' do
      build
      status, = converse('t_bad')
      assert_equal 422, status
      assert_empty met
    end

    test 'an NPC the scenario removed is refused (422 NPC not encountered) and nothing is recorded' do
      build(removed: %w[clerk])
      status, message = give('clerk', GIFT)
      assert_equal 422, status
      assert_match(/NPC not encountered: clerk|Item not found in scenario/, message)
      assert_empty met
      assert_equal 422, converse('t_clerk').first
      assert_empty met
    end

    # the shape of deskadmin in scenarios/test_ops_privilege (an account with no person behind it),
    # placed in the reached lobby with an item so a give could name it
    DESKADMIN = { 'id' => 'deskadmin', 'displayName' => 'deskadmin', 'npcType' => 'person', 'accountOnly' => true, 'staff' => false,
                  'role' => 'it', 'creds' => { 'username' => 'deskadmin', 'password' => 'x', 'admin' => true, 'accountKind' => 'local', 'localTo' => %w[desk_a] },
                  'itemsHeld' => [GIFT.merge('id' => 'desk_note')] }.freeze

    test 'an account-only NPC in a reached room is not repaired and its give is refused' do
      build(extra_npcs: [DESKADMIN.deep_dup])
      assert_not @game.npc_met_or_record!('deskadmin')
      status, message = give('deskadmin', GIFT.merge('id' => 'desk_note'))
      assert_equal 422, status
      assert_match(/NPC not encountered: deskadmin|Item not found in scenario/, message)
      assert_not_includes met, 'deskadmin'
    end

    test 'npc_met_or_record! refuses an array, hash, huge or unknown id and an NPC in no room' do
      build
      assert_not @game.npc_met_or_record!('account_only_ghost')
      assert_not @game.npc_met_or_record!(%w[clerk])
      assert_not @game.npc_met_or_record!({ 'a' => 1 })
      assert_not @game.npc_met_or_record!('x' * 10_000)
      assert_empty met
    end

    test 'a KO with an array npcId is refused and writes nothing' do
      build
      assert_not_equal 200, ko('lobby', %w[clerk])
      assert_empty met
    end

    test 'no write without scenario_data loaded' do
      build
      narrow = Game.select(:id, :player_state).find(@game.id)
      assert_not narrow.has_attribute?(:scenario_data)
      assert_not narrow.npc_met_or_record!('clerk')
      assert_empty met
    end
  end
end
