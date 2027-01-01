# frozen_string_literal: true

# Scenario fixtures for the room preload server tests (ROOM_PRELOAD_PLAN 8.1, slice S1).
#
# `chain`: office (start) -> corridor -> annexe -> far, three lockless hops. Off the corridor sit
# `store` (locked, key) with `beyond` behind it, and `stepper` (a lockless room with a secondStep that is not a real step kind) and `keystep` (a locked room
# with a real `push` secondStep). `ward` (opt in with `ward: true`) is a lockless room off the
# office, for the route-room tests.
# `lodge`: the eh_lodge shape. The foyer's door toward the porch carries a gate (openFor empty, as
# in scenarios/eh_lodge), so the foyer cannot preview the porch, while the porch can preview the
# foyer. The quay is the start room and joins the porch outdoors, so it names no connection to it.
module RoomPreviewScenario
  module_function

  MUG = { 'type' => 'dirty_mugs1', 'id' => 'office_mugs', 'name' => 'Abandoned Mugs',
          'takeable' => true, 'needsTag' => 'dirty_mugs', 'position' => { 'x' => 4, 'y' => 7 } }.freeze

  # Outdoor doorways (outdoorLoadAhead): quay (start) has a plain doorway to slip and a locked one to
  # shed. Beyond the slip is `stairs` (two doorways from the quay); `store` is indoors. `yard` is a
  # further doorway off the quay, for a test to add a condition to.
  def outdoor(opt_in: true)
    room = lambda do |connections, extra = {}|
      { 'type' => 'room_office', 'connections' => connections, 'outdoor' => { 'openSides' => ['east'] },
        'objects' => [], 'npcs' => [] }.merge(extra)
    end
    scenario = {
      'scenario_brief' => 'Outdoor doorway probe',
      'startRoom' => 'quay',
      'rooms' => {
        'quay' => room.call({ 'south' => 'slip', 'north' => 'shed', 'west' => 'yard' }),
        'slip' => room.call({ 'north' => 'quay', 'south' => 'store', 'west' => 'stairs' },
                            'npcs' => [{ 'id' => 'sam', 'displayName' => 'Sam', 'npcType' => 'person',
                                         'position' => { 'x' => 4, 'y' => 4 } }],
                            'objects' => [{ 'type' => 'safe', 'id' => 'slip_safe', 'name' => 'Slip Safe', 'locked' => true,
                                            'lockType' => 'pin', 'requires' => '9137',
                                            'contents' => [{ 'type' => 'notes', 'id' => 'slip_paper', 'name' => 'Slip Paper',
                                                             'observations' => 'SLIP_TEXT_SECRET' }] }]),
        'shed' => room.call({ 'south' => 'quay' }, 'locked' => true, 'lockType' => 'key', 'requires' => 'shed_key'),
        'yard' => room.call({ 'east' => 'quay' }),
        'stairs' => room.call({ 'east' => 'slip' }),
        'store' => { 'type' => 'room_office', 'connections' => { 'north' => 'slip' }, 'objects' => [], 'npcs' => [] }
      }
    }
    scenario['outdoorLoadAhead'] = true if opt_in
    scenario
  end

  def chain(opt_in: true, ward: false)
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
          'connections' => { 'west' => 'office', 'east' => 'annexe', 'north' => 'store', 'south' => 'stepper',
                             'up' => 'keystep' },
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
        'keystep' => {
          'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'step_key',
          'secondStep' => { 'kind' => 'push', 'owner' => 'pat' },
          'connections' => { 'down' => 'corridor' },
          'objects' => [{ 'type' => 'notes', 'id' => 'keystep_note', 'name' => 'Keystep Note', 'observations' => 'KEYSTEP_TEXT_SECRET' }],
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
    if ward
      scenario['rooms']['office']['connections']['north'] = 'ward'
      scenario['rooms']['ward'] = {
        'type' => 'room_office', 'connections' => { 'south' => 'office' },
        'objects' => [MUG.merge('id' => 'ward_mugs', 'name' => 'Ward Mugs')], 'npcs' => []
      }
    end
    scenario
  end

  # A lockless room `gated` whose door from the office carries a gate naming pat (a gated route-room
  # split, as lab_physical_pentest has), but which the corridor reaches with no gate: previewable from
  # a reached corridor, and an NPC unlock for it must still record the route room. The scenario
  # holds an rfid_cloner so the gate splits.
  def with_gated_room(scenario)
    office = scenario['rooms']['office']
    office['connections']['northwest'] = 'gated'
    office['doors'] = [{ 'connectedRoom' => 'gated', 'direction' => 'northwest',
                         'gate' => { 'openFor' => ['pat'], 'openRadius' => 64, 'playerMayPassIf' => 'never_set' } }]
    office['npcs'].first['unlockable'] = ['gated']
    scenario['rooms']['corridor']['connections']['northeast'] = 'gated'
    scenario['rooms']['gated'] = {
      'type' => 'room_office', 'connections' => { 'southeast' => 'office', 'southwest' => 'corridor' },
      'objects' => [{ 'type' => 'notes', 'id' => 'gated_note', 'name' => 'Gated Note', 'observations' => 'GATED_TEXT_OK' }],
      'npcs' => []
    }
    scenario['rooms']['far']['objects'] << { 'type' => 'rfid_cloner', 'id' => 'far_cloner', 'name' => 'Cloner', 'takeable' => true }
    scenario
  end

  # A sign-in PC in the corridor with a `known` picker, and an account holder (lee) in the annexe:
  # the tile for lee shows only once he has been met.
  def with_login_picker(scenario)
    scenario['rooms']['corridor']['objects'] << {
      'type' => 'pc', 'id' => 'corridor_pc', 'name' => 'Corridor PC', 'locked' => true, 'lockType' => 'login',
      'loginPicker' => 'known', 'contents' => []
    }
    lee = scenario['rooms']['annexe']['npcs'].find { |n| n['id'] == 'lee' }
    lee['creds'] = { 'username' => 'lee_l', 'password' => 'fixture-only-pw' }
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
