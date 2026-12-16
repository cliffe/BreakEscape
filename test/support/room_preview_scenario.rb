# frozen_string_literal: true

# Scenario fixtures for the room preload server tests (ROOM_PRELOAD_PLAN 8.1, slice S1).
#
# `chain`: office (start) -> corridor -> annexe -> far, three lockless hops. Off the corridor sit
# `store` (locked, key) with `beyond` behind it, and `stepper` (a lockless room with a secondStep).
# `lodge`: the eh_lodge shape. The foyer's door toward the porch carries a gate (openFor empty, as
# in scenarios/eh_lodge), so the foyer cannot preview the porch, while the porch can preview the
# foyer. The quay is the start room and joins the porch outdoors, so it names no connection to it.
module RoomPreviewScenario
  module_function

  MUG = { 'type' => 'dirty_mugs1', 'id' => 'office_mugs', 'name' => 'Abandoned Mugs',
          'takeable' => true, 'needsTag' => 'dirty_mugs', 'position' => { 'x' => 4, 'y' => 7 } }.freeze

  def chain(opt_in: true)
    scenario = {
      'scenario_brief' => 'Room preview probe',
      'startRoom' => 'office',
      'rooms' => {
        'office' => {
          'type' => 'room_office', 'connections' => { 'east' => 'corridor' },
          'objects' => [MUG.dup],
          'npcs' => [
            { 'id' => 'pat', 'displayName' => 'Pat', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
              'needsHome' => 'pat_desk', 'needs' => { 'caffeine' => { 'decayPerMin' => 10 } } }
          ]
        },
        'corridor' => {
          'type' => 'room_office',
          'connections' => { 'west' => 'office', 'east' => 'annexe', 'north' => 'store', 'south' => 'stepper' },
          'objects' => [
            { 'type' => 'notes', 'id' => 'corridor_board', 'name' => 'Board', 'observations' => 'CORRIDOR_TEXT_OK' },
            { 'type' => 'safe', 'id' => 'corridor_safe', 'name' => 'Safe', 'locked' => true, 'lockType' => 'pin',
              'requires' => '4821',
              'contents' => [{ 'type' => 'notes', 'id' => 'safe_paper', 'name' => 'Safe Paper', 'observations' => 'SAFE_TEXT_SECRET' }] }
          ],
          'npcs' => []
        },
        'annexe' => {
          'type' => 'room_office', 'connections' => { 'west' => 'corridor', 'east' => 'far' },
          'objects' => [
            { 'type' => 'notes', 'id' => 'annexe_log', 'name' => 'Log', 'observations' => 'ANNEXE_TEXT_OK',
              '_note' => 'AUTHOR_NOTE_SECRET' }
          ],
          'npcs' => [
            { 'id' => 'lee', 'displayName' => 'Lee', 'npcType' => 'person', 'position' => { 'x' => 4, 'y' => 4 } },
            { 'id' => 'acct_only', 'displayName' => 'Account Only', 'npcType' => 'person', 'accountOnly' => true,
              'position' => { 'x' => 5, 'y' => 5 } }
          ]
        },
        'far' => {
          'type' => 'room_office', 'connections' => { 'west' => 'annexe' },
          'objects' => [{ 'type' => 'notes', 'id' => 'far_poster', 'name' => 'Poster', 'observations' => 'FAR_TEXT_OK' }],
          'npcs' => [{ 'id' => 'fay', 'displayName' => 'Fay', 'npcType' => 'person', 'position' => { 'x' => 4, 'y' => 4 } }]
        },
        'store' => {
          'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'store_key',
          'connections' => { 'south' => 'corridor', 'north' => 'beyond' },
          'objects' => [{ 'type' => 'notes', 'id' => 'store_note', 'name' => 'Store Note', 'observations' => 'STORE_TEXT_SECRET' }],
          'npcs' => [{ 'id' => 'sam', 'displayName' => 'Sam', 'npcType' => 'person', 'position' => { 'x' => 4, 'y' => 4 } }]
        },
        'beyond' => {
          'type' => 'room_office', 'connections' => { 'south' => 'store' },
          'objects' => [{ 'type' => 'notes', 'id' => 'beyond_note', 'name' => 'Beyond Note', 'observations' => 'BEYOND_TEXT_SECRET' }],
          'npcs' => []
        },
        'stepper' => {
          'type' => 'room_office', 'secondStep' => { 'kind' => 'npc', 'owner' => 'pat' },
          'connections' => { 'north' => 'corridor' },
          'objects' => [{ 'type' => 'notes', 'id' => 'stepper_note', 'name' => 'Stepper Note', 'observations' => 'STEPPER_TEXT_SECRET' }],
          'npcs' => []
        }
      }
    }
    scenario['roomPreload'] = true if opt_in
    scenario
  end

  def lodge
    {
      'scenario_brief' => 'Lodge preview probe',
      'startRoom' => 'quay',
      'roomPreload' => true,
      'rooms' => {
        'quay' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [], 'npcs' => [] },
        'porch' => { 'type' => 'room_office', 'connections' => { 'north' => 'foyer' }, 'objects' => [], 'npcs' => [] },
        'foyer' => {
          'type' => 'room_office', 'connections' => { 'south' => 'porch', 'north' => 'hall', 'west' => 'lodge_office' },
          'doors' => [{ 'connectedRoom' => 'porch', 'direction' => 'south',
                        'gate' => { 'openFor' => [], 'openRadius' => 64, 'playerMayPassIf' => 'lodge_porch_never' } }],
          'objects' => [], 'npcs' => []
        },
        'hall' => { 'type' => 'room_office', 'connections' => { 'south' => 'foyer' }, 'objects' => [], 'npcs' => [] },
        'lodge_office' => {
          'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'office_key',
          'connections' => { 'east' => 'foyer' }, 'objects' => [], 'npcs' => []
        }
      }
    }
  end
end
