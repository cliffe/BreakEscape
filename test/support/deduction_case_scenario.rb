# A small deduction case for P10-S1's Rails tests (plan §11.9 "Public view", "Cells", "Room data",
# "Route claims"). One suspect pair, nine cells, each on a different route kind, and every place a cell
# can be tied to in a room, a container, an inventory item or the bootstrap.
module DeductionCaseScenario
  CELLS = %w[c_a_motive c_a_means c_a_item c_a_said c_b_office c_b_closed c_b_flag c_b_trig c_b_timer].freeze

  SLOTS = %w[motive means item said office closed flag trig timer].freeze

  module_function

  def cell(suspect, slot, routes, extra = {})
    { 'text' => "#{suspect} #{slot} text", 'label' => "#{suspect} #{slot}", 'subject' => suspect,
      'deduction' => { 'suspect' => suspect, 'clue' => "clue_#{slot}", 'routes' => routes } }.merge(extra)
  end

  def intel_facts
    {
      'plain_fact' => { 'text' => 'Not a cell.', 'label' => 'Plain' },
      'open_fact' => { 'text' => 'Not a cell, no award route.', 'label' => 'Open' },
      'c_a_motive' => cell('ded_a', 'motive', [{ 'via' => 'object', 'id' => 'desk', 'place' => 'the desk' }]),
      'c_a_means' => cell('ded_a', 'means', [{ 'via' => 'object', 'id' => 'desk', 'place' => 'the desk' }]),
      'c_a_item' => cell('ded_a', 'item', []),
      'c_a_said' => cell('ded_a', 'said', [{ 'via' => 'npc', 'id' => 'witness' }]),
      'c_b_office' => cell('ded_b', 'office', [{ 'via' => 'object', 'id' => 'cabinet', 'place' => 'the cabinet' }]),
      'c_b_closed' => cell('ded_b', 'closed', [{ 'via' => 'npc', 'id' => 'witness', 'closedBy' => 'gate_closed' }]),
      'c_b_flag' => cell('ded_b', 'flag', []),
      'c_b_trig' => cell('ded_b', 'trig', [{ 'via' => 'trigger', 'id' => 't_desk', 'place' => 'the desk' }]),
      'c_b_timer' => cell('ded_b', 'timer', [{ 'via' => 'timer', 'id' => 'tm1', 'place' => 'the clock' }])
    }
  end

  # As authored (§4.1): a hash keyed by clue id, each naming its slot. A fact's `deduction` names only its
  # clue; the skeleton's slot comes from here.
  def clues
    SLOTS.to_h do |slot|
      ["clue_#{slot}", { 'slot' => slot, 'label' => "#{slot} clue", 'count' => 1 }]
    end
  end

  def deduction
    {
      'title' => 'Who did it', 'verdictNoun' => 'insider',
      'suspects' => [{ 'id' => 'ded_a', 'npc' => 'witness' }, { 'id' => 'ded_b' }],
      'slots' => SLOTS.map { |id| { 'id' => id, 'perSuspect' => 'oneOrMore' } }, 'clues' => clues,
      'profiles' => [{ 'id' => 'insider', 'rule' => { 'has' => 'clue_motive' } }],
      'guiltyCount' => 1, 'strings' => { 'toast' => '{name}' }, 'nudge' => { 'after' => 3 },
      'brief' => { 'source' => 'scenario_brief' },
      'verdicts' => { 'allowed' => ['report'], 'when' => 'final', 'reveal' => 'end' },
      'closeHint' => 'Close it.', 'allowEarly' => true,
      'solution' => { 'ded_a' => 'insider', 'ded_b' => nil },
      'stakes' => { 'rigidity' => 'firm', 'disclosure' => 'brief', 'briefText' => 'Stakes.', 'retry' => 'once',
                    'solvedTask' => 'solve_it', 'twistNote' => 'secret twist',
                    'onRightGuilty' => [{ 'type' => 'set_global', 'key' => 'win', 'value' => true }],
                    'onWrongGuilty' => [], 'onMissedGuilty' => [], 'onRightClear' => [],
                    'suspects' => { 'ded_a' => { 'onRightGuilty' => [] } } },
      'escalation' => [{ 'at' => 1, 'actions' => [] }],
      'onClose' => [{ 'type' => 'set_global', 'key' => 'closed_x', 'value' => true }],
      'onEarn' => { 'c_a_motive' => [{ 'type' => 'set_global', 'key' => 'a_key_sighted', 'value' => true }] },
      'debrief' => { 'heading' => 'Debrief', 'notes' => [{ 'suspect' => 'ded_a', 'text' => 'note text' }],
                     'closingLine' => 'It was A all along.' },
      'favours' => { 'ded_b' => { 'unlockFact' => 'c_b_office', 'room' => 'lobby', 'item' => 'mug',
                                  'reward' => [], 'onBackfire' => [], 'debriefLine' => 'B helped.' } }
    }
  end

  def desk
    { 'id' => 'desk', 'type' => 'desk', 'name' => 'Desk',
      'triggerOnInteract' => [
        { 'type' => 'grant_fact', 'fact' => 'c_a_motive', 'condition' => 'globalVars.first_ok === true' },
        { 'type' => 'set_global', 'key' => 'desk_seen', 'value' => true },
        { 'type' => 'confirm_action', 'onConfirm' => [
          { 'type' => 'grant_facts', 'facts' => %w[c_a_means plain_fact], 'place' => 'desk', 'condition' => 'globalVars.second_ok === true' }
        ] }
      ],
      'commandBoard' => {
        'timeline' => [{ 'id' => 'tl_text', 'text' => 'secret line', 'condition' => 'globalVars.se_intel_c_a_motive' },
                       { 'id' => 'tl_fact', 'fact' => 'c_a_motive' },
                       { 'id' => 'tl_plain', 'text' => 'plain line' }],
        'statusRows' => [{ 'id' => 'row', 'states' => [{ 'label' => 'A flagged', 'condition' => 'globalVars.se_intel_c_a_said' },
                                                       { 'label' => 'idle' }] }]
      } }
  end

  def scenario
    {
      'startRoom' => 'lobby',
      'scenario_brief' => 'Find the insider.',
      'rooms' => {
        'lobby' => {
          'type' => 'room_office', 'connections' => { 'north' => 'office' },
          'objects' => [
            desk,
            { 'id' => 'evidence', 'type' => 'notes', 'name' => 'Evidence', 'takeable' => true,
              'revealsFacts' => %w[c_a_item plain_fact] },
            { 'id' => 'drawer', 'type' => 'safe', 'name' => 'Drawer', 'locked' => true, 'lockType' => 'key',
              'contents' => [{ 'id' => 'memo', 'type' => 'notes', 'name' => 'Memo', 'takeable' => true,
                               'revealsFacts' => ['c_a_item'],
                               'triggerOnInteract' => [{ 'type' => 'grant_fact', 'fact' => 'c_b_trig' }] }] },
            { 'id' => 'station', 'type' => 'flag-station', 'name' => 'Station',
              'flagRewards' => [{ 'type' => 'grant_fact', 'fact' => 'c_b_flag' },
                                { 'type' => 'set_global', 'key' => 'station_used', 'value' => true },
                                { 'type' => 'grant_facts', 'facts' => %w[c_b_flag plain_fact] }] }
          ],
          'npcs' => [{ 'id' => 'witness', 'displayName' => 'Witness', 'npcType' => 'person',
                       'eventMappings' => [{ 'eventPattern' => 'global_variable_changed:se_intel_c_a_motive', 'targetKnot' => 'x' },
                                           { 'eventPattern' => 'item_picked_up:memo', 'targetKnot' => 'y',
                                             'onTrigger' => [{ 'type' => 'grant_fact', 'fact' => 'c_a_said' }] }],
                       'itemsHeld' => [{ 'id' => 'card', 'type' => 'keycard', 'name' => 'Card', 'revealsFacts' => ['c_a_said'] }] }]
        },
        'office' => {
          'type' => 'room_office', 'connections' => { 'south' => 'lobby' }, 'locked' => true, 'lockType' => 'key',
          'objects' => [{ 'id' => 'cabinet', 'type' => 'filing_cabinet', 'name' => 'Cabinet',
                          'triggerOnInteract' => [{ 'type' => 'grant_fact', 'fact' => 'c_b_office' }] }]
        }
      },
      'triggers' => [
        { 'id' => 't_desk', 'on' => 'object_interacted', 'where' => { 'objectId' => 'desk' },
          'actions' => [{ 'type' => 'grant_fact', 'fact' => 'c_b_trig' }] },
        { 'id' => 't_hook', 'on' => 'global_variable_changed', 'condition' => 'globalVars.se_intel_c_a_said === true',
          'actions' => [{ 'type' => 'set_global', 'key' => 'hooked', 'value' => true }] }
      ],
      'timers' => [{ 'id' => 'tm1', 'delay' => 1000, 'actions' => [{ 'type' => 'grant_fact', 'fact' => 'c_b_timer' }] }],
      'social' => { 'intelFacts' => intel_facts, 'deduction' => deduction }
    }
  end

  def player_state(extra = {})
    { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'], 'unlockedObjects' => ['drawer'], 'inventory' => [],
      'encounteredNPCs' => [], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
      'objectivesState' => { 'tasks' => {}, 'aims' => {} } }.merge(extra)
  end

  def create(mission, player, state: {}, scenario: self.scenario)
    BreakEscape::Game.create!(mission: mission, player: player, scenario_data: scenario, player_state: player_state(state))
  end

  # Every cell id that appears anywhere in a payload's revealsFacts, grant_fact or grant_facts.
  def cell_ties(node, found = [])
    case node
    when Hash
      found.concat(Array(node['revealsFacts']) & CELLS)
      found << node['fact'] if %w[grant_fact].include?(node['type']) && CELLS.include?(node['fact'])
      found.concat(Array(node['facts']) & CELLS) if node['type'] == 'grant_facts'
      node.each_value { |v| cell_ties(v, found) }
    when Array then node.each { |v| cell_ties(v, found) }
    end
    found
  end
end
