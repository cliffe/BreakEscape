# A small doom-bar scenario for the server tests (DOOM_BAR_DESIGN.md section 3): the deduction case scenario
# plus a `doom` block, a culvert door that only a threshold opens, and one unlocked blank-`requires` object.
module DoomScenario
  module_function

  def doom(extra = {})
    {
      'label' => 'Tide', 'max' => 100, 'start' => 10, 'style' => 'tide',
      'drift' => { 'perMinute' => 6, 'from' => 'pump_read', 'until' => 60 },
      'sources' => {
        'bell' => { 'amount' => 10, 'reason' => 'You rang the bell' },
        'valve' => { 'amount' => 20, 'reason' => 'Wrong valve', 'repeat' => 2 },
        'lamp' => { 'amount' => -5, 'reason' => 'The lamp holds it back', 'toast' => false },
        'wrong_call' => { 'amount' => 35, 'reason' => 'Wrong call', 'repeat' => 3 },
        'right_call' => { 'amount' => 5, 'reason' => 'Right call', 'repeat' => 3 }
      },
      'thresholds' => [
        { 'id' => 'gallery', 'at' => 40, 'label' => 'The gallery floods', 'toast' => 'The grate gives way.',
          'actions' => [{ 'type' => 'unlock_door', 'room_id' => 'culvert' },
                        { 'type' => 'set_global', 'key' => 'gallery_wet', 'value' => true },
                        { 'type' => 'complete_task', 'taskId' => 'doom_task' },
                        { 'type' => 'hint', 'text' => 'Listen.' }] },
        { 'id' => 'warden', 'at' => 70, 'label' => 'The warden wakes', 'toast' => 'A shape moves.', 'actions' => [] },
        { 'id' => 'sluice', 'at' => 100, 'label' => 'The sluice', 'actions' => [{ 'type' => 'fail_mission', 'reason' => 'Drowned' }] }
      ]
    }.merge(extra)
  end

  # Without a case: the doom block and the culvert only.
  def scenario(with_case: false, doom_block: doom)
    s = DeductionCaseScenario.scenario.deep_dup
    s['social'].delete('deduction') unless with_case
    s['doom'] = doom_block
    s['globalVariables'] = { 'doom_level' => doom_block['start'] || 0, 'doom_threshold_gallery' => false, 'doom_threshold_warden' => false,
                             'doom_threshold_sluice' => false, 'gallery_wet' => false, 'pump_read' => false }
    s['objectives'] = [{ 'aimId' => 'aim_doom', 'title' => 'Hold the tide', 'tasks' => [{ 'taskId' => 'doom_task', 'title' => 'Reach the gallery', 'type' => 'manual' }] }]
    s['rooms']['lobby']['connections']['east'] = 'culvert'
    s['rooms']['culvert'] = { 'type' => 'room_office', 'connections' => { 'west' => 'lobby' }, 'locked' => true,
                              'lockType' => 'pin', 'objects' => [] }
    s['rooms']['lobby']['objects'] << { 'id' => 'open_box', 'type' => 'safe', 'name' => 'Box', 'locked' => false,
                                        'lockType' => 'pin' }
    s['rooms']['lobby']['objects'] << { 'id' => 'shut_box', 'type' => 'safe', 'name' => 'Box', 'locked' => true,
                                        'lockType' => 'pin' }
    s
  end

  def create(mission, player, scenario: self.scenario, state: {})
    BreakEscape::Game.create!(mission: mission, player: player, scenario_data: scenario,
                              player_state: DeductionCaseScenario.player_state(state))
  end
end
