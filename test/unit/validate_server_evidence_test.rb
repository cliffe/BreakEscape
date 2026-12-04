require 'test_helper'
require_relative '../../scripts/validate_scenario'

# scripts/validate_scenario.rb on concludeRequires.evidence (server trust S1): the evidence block is
# admitted, runs ServerEvidence.validate, and the tasksCompleted warning names client-completable tasks.
class ValidateServerEvidenceTest < ActiveSupport::TestCase
  FIXTURE = File.expand_path('../fixtures/server_evidence/scenario.json', __dir__)

  def scenario(requires = nil)
    data = JSON.parse(File.read(FIXTURE))
    data['objectives'][0]['concludeRequires'] = requires unless requires.nil?
    data
  end

  def issues(data)
    check_common_issues(data).select { |i| i.include?('concludeRequires') }
  end

  test 'the fixture scenario is accepted: no concludeRequires error, one free-key warning' do
    out = issues(scenario)
    assert_empty out.grep(/ERROR/)
    assert(out.grep(/WARNING/).any? { |i| i.include?('evidence costs one POST plus taking the key') })
  end

  test 'the evidence key is no longer unknown' do
    refute(issues(scenario).any? { |i| i.include?('unknown key') })
    assert(issues(scenario('evidence' => { 'roomUnlocked' => 'vault' }, 'bogus' => 1)).any? { |i| i.include?('unknown key') })
  end

  test 'evidence naming an unlocked room, a manual task or a malformed spec is an ERROR' do
    assert(issues(scenario('evidence' => { 'roomUnlocked' => 'lobby' })).grep(/ERROR/).any? { |i| i.include?('is not locked') })
    assert(issues(scenario('evidence' => { 'task' => 'story_a' })).grep(/ERROR/).any? { |i| i.include?('client completes on its own say') })
    assert(issues(scenario('evidence' => { 'nonsense' => 'x' })).grep(/ERROR/).any? { |i| i.include?('malformed') })
    assert(issues(scenario('evidence' => { 'roomUnlocked' => 'nowhere' })).grep(/ERROR/).any?)
  end

  test 'evidence of a plain global is an ERROR; a creditOnPass global is accepted' do
    plain = issues(scenario('evidence' => { 'serverGlobal' => { 'name' => 'story_done' } }))
    assert(plain.grep(/ERROR/).any? { |i| i.include?('not server-owned') })

    data = scenario('evidence' => { 'serverGlobal' => { 'name' => 'badge_cloned' } })
    data['rooms']['lobby']['doors'] = [{ 'connectedRoom' => 'vault', 'direction' => 'north',
                                         'gate' => { 'openFor' => ['x'], 'playerMayPassIf' => 'p',
                                                     'creditOnPass' => { 'viaPass' => { 'setGlobal' => { 'badge_cloned' => true } } } } }]
    assert_empty issues(data).grep(/ERROR/).grep(/not server-owned/)
  end

  test 'tasksCompleted naming a manual task warns client-completable; a submit_flags task does not' do
    manual = issues(scenario('tasksCompleted' => ['story_a'])).grep(/WARNING/).join
    assert_includes manual, 'client-completable'
    assert_includes manual, 'story_a'

    data = scenario('tasksCompleted' => %w[flag_task story_a])
    data['objectives'][0]['tasks'] << { 'taskId' => 'flag_task', 'title' => 'F', 'type' => 'submit_flags', 'targetFlags' => ['vm:f'], 'status' => 'active' }
    data['flags'] = { 'vm' => { 'f' => 'flag{x}' } }
    warn_text = issues(data).grep(/WARNING/).join
    assert_includes warn_text, 'story_a'
    refute_match(/flag_task: client-completable/, warn_text)
  end

  # H1: shaped like a deployed VM mission rendered without a VM set (flags: { vm => {} }), with the
  # station-form targetFlags every deployed task uses.
  def vm_mission(evidence)
    data = scenario('evidence' => { 'flag' => evidence })
    data['flags'] = { 'shatter_server' => {} }
    data['objectives'][0]['tasks'] << { 'taskId' => 'drop_flag', 'title' => 'Drop', 'type' => 'submit_flags',
                                        'targetFlags' => ['drop_terminal:shatter_server-flag1'], 'status' => 'active' }
    issues(data).grep(/ERROR/)
  end

  test 'flag evidence: a listed station ref and a vm:flag_N ref validate; an unlisted station ref does not' do
    assert_empty vm_mission('drop_terminal:shatter_server-flag1')
    assert_empty vm_mission('shatter_server:flag_1')
    assert(vm_mission('drop_terminal:shatter_server-flag2').any? { |i| i.include?('unknown flag ref') })
    assert(vm_mission('other_server:flag_1').any? { |i| i.include?('unknown flag ref') })
  end

  # M1: the validator's split proxy is the runtime one (room objects only), so an rfid_cloner an NPC
  # holds does not make a client-writable pass gate "split".
  def gated(cloner_place)
    data = scenario('tasksCompleted' => [])
    data['rooms']['lobby']['doors'] = [{ 'connectedRoom' => 'vault', 'direction' => 'north',
                                         'gate' => { 'openFor' => ['guard'], 'playerMayPassIf' => 'story_done' } }]
    guard = { 'id' => 'guard', 'displayName' => 'Guard', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 } }
    data['rooms']['lobby']['npcs'] = [guard]
    item = { 'type' => 'rfid_cloner', 'id' => 'cloner', 'name' => 'Cloner', 'takeable' => true }
    case cloner_place
    when :npc then guard['itemsHeld'] = [item]
    when :room then data['rooms']['lobby']['objects'] << item
    end
    check_gated_door_credit(data).grep(/split gated door whose playerMayPassIf/)
  end

  test 'a cloner in a room object splits the gate (client-writable pass ERROR); one an NPC holds does not' do
    refute_empty gated(:room)
    assert_empty gated(:npc)
    assert_empty gated(:none)
  end

  test 'a scenario with no evidence key gets no evidence output' do
    out = issues(scenario('tasksCompleted' => []))
    refute(out.any? { |i| i.include?('concludeRequires.evidence') })
  end
end
