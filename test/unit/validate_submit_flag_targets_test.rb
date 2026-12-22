require 'test_helper'
require_relative '../../scripts/validate_scenario'

# check_submit_flag_targets_reachable: a submit_flags target must be a name some station reports.
class ValidateSubmitFlagTargetsTest < ActiveSupport::TestCase
  def found(targets, objects: nil, npcs: [])
    station = { 'type' => 'flag-station', 'id' => 'drop', 'acceptsVms' => %w[win linux],
                'flags' => ['win:flag_1', 'linux:flag_1'] }
    check_submit_flag_targets_reachable(
      'objectives' => [{ 'aimId' => 'a', 'tasks' => [{ 'taskId' => 't', 'type' => 'submit_flags', 'targetFlags' => targets }] }],
      'rooms' => { 'r' => { 'objects' => objects || [station], 'npcs' => npcs } }
    )
  end

  test 'a target named after the second machine is reported, with the names that would work' do
    out = found(%w[win-flag1 linux-flag1])
    assert_equal 1, out.size
    assert_match(/WARNING: .*\(t\) targetFlags 'linux-flag1': no station/, out.first)
    assert_match(/Names available: win-flag1, win-flag2\./, out.first)
  end

  test 'positional names, plain or station-qualified, are accepted' do
    assert_empty found(%w[win-flag1 win-flag2])
    assert_empty found(%w[drop:win-flag1 win-flag2])
  end

  test 'a position past the end of the list is reported' do
    assert_match(/'win-flag3'/, found(%w[win-flag3]).first)
  end

  test 'a launch device with a name but no id, and a station an NPC holds, count' do
    device = { 'type' => 'launch-device', 'name' => 'Device', 'acceptsVms' => ['vm'], 'flags' => ['vm:flag_3'] }
    assert_empty found(%w[Device:vm-flag1 vm-flag1], objects: [device])
    assert_empty found(%w[vm-flag1], objects: [], npcs: [{ 'id' => 'n', 'itemsHeld' => [device] }])
  end

  test 'a flag lock counts by its own reference, on an object or a room' do
    lock = { 'type' => 'safe', 'locked' => true, 'lockType' => 'flag', 'requires' => 'vm:flag_1' }
    assert_empty found(%w[vm:flag_1], objects: [lock])
    assert_match(/Names available: none/, found(%w[vm:flag_2], objects: [lock]).first)
  end
end
