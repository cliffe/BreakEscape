# frozen_string_literal: true

require 'test_helper'

# *Room of a route* and the numbered cell grants (deduction plan §4.1, §5.14, §8), as
# lib/break_escape/deduction_routes.rb gives them to the validator (DL8, DL30) and the server's claim
# check: one case per rule, fixture B's routes (badge log trigger on a triggerOnInteract set_global,
# the device list's forensic_data_platform reviewedVar, Tomás by NPC) and A's (the camera object
# route, Okafor's key a KO drop), and cell_grants numbering.
module BreakEscape
  class DeductionRouteRoomsTest < ActiveSupport::TestCase
    R = DeductionRoutes

    def cell(suspect, clue = 'c')
      { 'deduction' => { 'suspect' => suspect, 'clue' => clue } }
    end

    def scenario
      {
        'social' => {
          'intelFacts' => { 'b_okoro_access' => cell('o'), 'b_haddad_access' => cell('h'), 'b_okoro_device' => cell('o'),
                            'a_okafor_carry_1' => cell('k'), 'a_venn_carry_1' => cell('v'), 'plain_fact' => {} },
          'deduction' => { 'favours' => { 'ded_a_venn' => { 'room' => 'a_cloakroom' } } }
        },
        'rooms' => {
          'b_office' => {
            'npcs' => [{ 'id' => 'ded_b_tomas' }],
            'objects' => [
              { 'id' => 'b_cabinet', 'type' => 'cabinet',
                'contents' => [{ 'id' => 'b_hr_summary', 'type' => 'notes', 'revealsFacts' => ['b_haddad_access'] }] },
              { 'id' => 'b_shred', 'type' => 'shredded_document',
                'scenarioData' => { 'minigameData' => { 'stateWrites' => { 'onComplete' => 'b_memo_done' } } } }
            ]
          },
          'b_server' => {
            'objects' => [
              { 'id' => 'b_badge_log', 'type' => 'pc',
                'triggerOnInteract' => [{ 'type' => 'set_global', 'key' => 'b_badge_log_done', 'value' => true }] },
              { 'id' => 'b_device_list', 'type' => 'forensic_data_platform',
                'minigameData' => { 'reviewedVar' => 'b_device_list_reviewed', 'confirmedVar' => 'b_device_list_marked' } }
            ]
          },
          'b_lab' => {
            'objects' => [
              { 'id' => 'b_vpn_log', 'type' => 'log_filter_terminal',
                'minigameData' => { 'completionActions' => [{ 'type' => 'set_global', 'key' => 'b_vpn_done', 'value' => true }] } },
              { 'id' => 'b_fdp2', 'type' => 'forensic_data_platform', 'minigameData' => {} },
              { 'id' => 'b_backup', 'type' => 'backup_recovery' }
            ]
          },
          'a_archive' => {
            'objects' => [{ 'id' => 'a_camera', 'type' => 'monitor',
                            'triggerOnInteract' => [{ 'type' => 'grant_fact', 'fact' => 'a_okafor_carry_1' }] }]
          },
          'a_hall' => {
            'npcs' => [
              { 'id' => 'ded_a_okafor', 'storyPath' => 'okafor.json',
                'itemsHeld' => [{ 'id' => 'a_okafor_key', 'type' => 'key', 'name' => 'Key', 'revealsFacts' => ['a_okafor_carry_1'] }] },
              { 'id' => 'ded_a_marsh', 'storyPath' => 'marsh.ink',
                'itemsHeld' => [{ 'id' => 'a_marsh_note', 'type' => 'notes', 'name' => 'Note' },
                                { 'id' => 'a_marsh_ring', 'type' => 'key', 'name' => 'Ring', 'key_id' => 'vault' },
                                { 'id' => 'a_marsh_card', 'type' => 'keycard', 'name' => 'Lodge pass' }] },
              { 'id' => 'ded_a_venn', 'storyPath' => 'venn.ink', 'rfidCard' => { 'card_id' => 'venn_badge' },
                'itemsHeld' => [{ 'id' => 'a_venn_pin', 'type' => 'pin', 'revealsFacts' => ['a_venn_carry_1'] }] }
            ]
          }
        },
        'triggers' => [
          { 'id' => 't_b_badge_log', 'on' => 'global_variable_changed:b_badge_log_done',
            'actions' => [{ 'type' => 'grant_fact', 'fact' => 'b_okoro_access' }] },
          { 'id' => 't_b_device_list', 'on' => 'global_variable_changed:b_device_list_reviewed',
            'actions' => [{ 'type' => 'grant_facts', 'facts' => %w[plain_fact b_okoro_device b_haddad_access] }] },
          { 'id' => 't_okafor_key', 'on' => 'item_picked_up:key', 'where' => { 'itemId' => 'a_okafor_key' }, 'actions' => [] }
        ],
        'timers' => [{ 'id' => 'tm', 'actions' => [{ 'type' => 'grant_fact', 'fact' => 'a_venn_carry_1' },
                                                   { 'type' => 'grant_fact', 'fact' => 'plain_fact' }] }]
      }
    end

    # Ink as the server or validator would hand it over: Marsh gives her ring by selector and her
    # pass by type in an .ink source; Okafor's compiled story gives nothing; Venn's gives everything.
    STORIES = {
      'okafor.json' => '{"root":[["^Leave me be.","\n",["done",{"#n":"g-0"}]]]}',
      'marsh.ink' => "Take it. # give_item:key|VAULT\n# give_item : keycard\n",
      'venn.ink' => "Fine. #give_npc_inventory_items\n"
    }.freeze
    TEXTS = ->(npc) { [STORIES[npc['storyPath']]].compact }

    def room(route, scn = scenario)
      R.room_of(scn, route, story_texts: TEXTS)
    end

    def trig(on, where = nil)
      R.trigger_room(scenario, { 'id' => 'x', 'on' => on, 'where' => where }.compact, story_texts: TEXTS)
    end

    test 'room override wins' do
      assert_equal 'b_lab', room({ 'via' => 'trigger', 'id' => 't_b_badge_log', 'room' => 'b_lab' })
      assert_equal 'b_lab', room({ 'via' => 'osint', 'room' => 'b_lab' })
    end

    test 'npc: the room whose npcs hold it (B: Tomás)' do
      assert_equal 'b_office', room({ 'via' => 'npc', 'id' => 'ded_b_tomas' })
      assert_nil room({ 'via' => 'npc', 'id' => 'nobody' })
    end

    test 'object: the room whose objects hold it, containers included (A: the camera)' do
      assert_equal 'a_archive', room({ 'via' => 'object', 'id' => 'a_camera' })
      assert_equal 'b_office', R.object_room(scenario, 'b_hr_summary')
    end

    test 'favour: the favour room' do
      assert_equal 'a_cloakroom', room({ 'via' => 'favour', 'id' => 'ded_a_venn' })
      assert_nil room({ 'via' => 'favour', 'id' => 'ded_a_marsh' })
    end

    test 'trigger on a triggerOnInteract set_global (B: badge log)' do
      assert_equal 'b_server', room({ 'via' => 'trigger', 'id' => 't_b_badge_log' })
    end

    test 'trigger on a forensic_data_platform reviewedVar or confirmedVar, and their defaults (B: device list)' do
      assert_equal 'b_server', room({ 'via' => 'trigger', 'id' => 't_b_device_list' })
      assert_equal 'b_server', trig('global_variable_changed:b_device_list_marked')
      assert_equal 'b_lab', trig('global_variable_changed:fdp_reviewed')
      assert_equal 'b_lab', trig('global_variable_changed:forensic_chain_verified')
    end

    test 'trigger on a log filter completionActions set_global, and on a stateWrites global' do
      assert_equal 'b_lab', trig('global_variable_changed:b_vpn_done')
      assert_equal 'b_office', trig('global_variable_changed:b_memo_done')
    end

    test 'trigger on a backup recovery global: the backup_recovery object room' do
      %w[backup_restore_initiated backup_recovery_source recovery_eta_hours backup_reinfected].each do |g|
        assert_equal 'b_lab', trig("global_variable_changed:#{g}")
      end
      assert_nil trig('global_variable_changed:never_written')
    end

    test 'trigger where objectId or itemId names a room object or an item in its contents' do
      assert_equal 'a_archive', trig('object_interacted', { 'objectId' => 'a_camera' })
      assert_equal 'b_office', trig('item_picked_up:notes', { 'itemId' => 'b_hr_summary' })
    end

    test 'trigger where itemId is NPC-held: the NPC room when a #give_item hands that item over' do
      assert_equal 'a_hall', trig('item_picked_up:key', { 'itemId' => 'a_marsh_ring' })    # by selector (key_id)
      assert_equal 'a_hall', trig('item_picked_up:keycard', { 'itemId' => 'a_marsh_card' }) # by type
      assert_equal 'a_hall', trig('item_picked_up:pin', { 'itemId' => 'a_venn_pin' })      # give_npc_inventory_items
    end

    test 'trigger where itemId is NPC-held and never handed over: none, a KO drop (A: Okafor\'s key)' do
      assert_equal R::NONE, room({ 'via' => 'trigger', 'id' => 't_okafor_key' })
      assert_equal R::NONE, trig('item_picked_up:notes', { 'itemId' => 'a_marsh_note' }) # the first key entry, not the note
      # with the default reader (no ink) nothing is handed over
      assert_equal R::NONE, R.trigger_room(scenario, { 'on' => 'x', 'where' => { 'itemId' => 'a_marsh_ring' } })
    end

    test 'a bare #give_item hands nothing over (the game refuses it)' do
      bare = ->(_npc) { ['# give_item'] }
      assert_equal R::NONE, R.item_room(scenario, 'a_marsh_note', story_texts: bare)
      assert_equal R::NONE, R.item_room(scenario, 'a_marsh_ring', story_texts: bare)
    end

    test 'a compiled story tag gives too' do
      compiled = ->(_npc) { ['["#","^give_item:key|Ring","/#"]'] }
      assert_equal 'a_hall', R.item_room(scenario, 'a_marsh_ring', story_texts: compiled)
      old = ->(_npc) { ['[{"#":"give_item:key|vault"}]'] }
      assert_equal 'a_hall', R.item_room(scenario, 'a_marsh_ring', story_texts: old)
    end

    test 'card_cloned or card_emulated with cardName: the room of the NPC holding that card' do
      assert_equal 'a_hall', trig('card_cloned', { 'cardName' => 'venn_badge' })      # rfidCard, card_id as the name
      assert_equal 'a_hall', trig('card_emulated', { 'cardName' => 'Lodge pass' })    # an itemsHeld card
      assert_nil trig('card_cloned', { 'cardName' => 'nobody' })
    end

    test 'connectedRoom and room_entered give that room' do
      assert_equal 'b_server', trig('door_unlocked', { 'connectedRoom' => 'b_server' })
      assert_equal 'a_hall', trig('room_entered:a_hall')
      assert_nil trig('room_entered:*')
    end

    test 'timer, osint, mail and anything not inferred are unknown' do
      assert_nil room({ 'via' => 'timer', 'id' => 'tm' })
      assert_nil room({ 'via' => 'osint' })
      assert_nil room({ 'via' => 'mail' })
      assert_nil room({ 'via' => 'trigger', 'id' => 'no_such_trigger' })
      assert_nil trig('npc_conversation_ended')
      assert_nil R.room_of(scenario, nil)
    end

    test 'revealing_items: a room item takes its room, a held item its NPC room or none' do
      okafor = R.revealing_items(scenario, 'a_okafor_carry_1', story_texts: TEXTS)
      assert_equal [['a_okafor_key', 'ded_a_okafor', R::NONE]], okafor.map { |r| [r['item']['id'], r['holder'], r['room']] }
      venn = R.revealing_items(scenario, 'a_venn_carry_1', story_texts: TEXTS)
      assert_equal [['a_venn_pin', 'ded_a_venn', 'a_hall']], venn.map { |r| [r['item']['id'], r['holder'], r['room']] }
      hr = R.revealing_items(scenario, 'b_haddad_access')
      assert_equal [['b_hr_summary', nil, 'b_office']], hr.map { |r| [r['item']['id'], r['holder'], r['room']] }
    end

    test 'cell_ids: intel facts with a deduction hash' do
      assert_equal %w[b_okoro_access b_haddad_access b_okoro_device a_okafor_carry_1 a_venn_carry_1], R.cell_ids(scenario)
    end

    test 'cell_grants numbers a source\'s cell grants in document order, onConfirm in place' do
      scn = scenario
      scn['rooms']['b_server']['objects'] << {
        'id' => 'b_switch', 'type' => 'switch',
        'triggerOnInteract' => [
          { 'type' => 'grant_fact', 'fact' => 'b_okoro_access', 'condition' => 'globalVars.a' },
          { 'type' => 'grant_fact', 'fact' => 'plain_fact' },
          { 'type' => 'confirm_action', 'text' => 'Sure?',
            'onConfirm' => [{ 'type' => 'set_global', 'key' => 'x', 'value' => true },
                            { 'type' => 'grant_fact', 'fact' => 'b_okoro_device' }] },
          { 'type' => 'grant_fact', 'fact' => 'b_haddad_access', 'condition' => '!globalVars.a' },
          { 'type' => 'grant_facts', 'facts' => %w[plain_fact] },
          { 'type' => 'grant_facts', 'facts' => %w[plain_fact a_venn_carry_1 b_okoro_access], 'place' => 'here' }
        ]
      }
      grants = R.cell_grants(scn, 'object', 'b_switch')
      assert_equal [[0, %w[b_okoro_access]], [1, %w[b_okoro_device]], [2, %w[b_haddad_access]],
                    [3, %w[a_venn_carry_1 b_okoro_access]]], grants.map { |g| [g['n'], g['facts']] }
      assert_equal 'globalVars.a', grants[0]['action']['condition']
      assert_equal 'here', grants[3]['action']['place']
    end

    test 'cell_grants of a trigger, a timer and an object; none for other vias or unknown ids' do
      assert_equal [[0, %w[b_okoro_access]]], R.cell_grants(scenario, 'trigger', 't_b_badge_log').map { |g| [g['n'], g['facts']] }
      assert_equal [[0, %w[b_okoro_device b_haddad_access]]],
                   R.cell_grants(scenario, 'trigger', 't_b_device_list').map { |g| [g['n'], g['facts']] }
      assert_equal [[0, %w[a_venn_carry_1]]], R.cell_grants(scenario, 'timer', 'tm').map { |g| [g['n'], g['facts']] }
      assert_equal [[0, %w[a_okafor_carry_1]]], R.cell_grants(scenario, 'object', 'a_camera').map { |g| [g['n'], g['facts']] }
      assert_equal [], R.cell_grants(scenario, 'npc', 'ded_b_tomas')
      assert_equal [], R.cell_grants(scenario, 'trigger', 'nope')
      assert_equal [], R.cell_grants(scenario, 'object', 'b_badge_log')
      assert_equal [], R.cell_grants(nil, 'object', 'a_camera')
    end
  end
end
