require 'test_helper'
require_relative '../../scripts/validate_plant_hiding'
require_relative '../../scripts/validate_capture_log'
require_relative '../support/hiding_scenario'

# Validator checks for inRoom, whileGlobals, hideable.retrievable and hideable.roomGlobal.
class ValidateRogueWifiFieldsTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  include HidingScenario

  def scenario(proof: { 'planted' => 'kit_rogue_ap' }, hideable: {})
    s = hiding_scenario.deep_dup
    s['startItemsInInventory'].find { |i| i['id'] == 'kit_rogue_ap' }['hideable'].merge!(hideable)
    s['globalVariables'] = (s['globalVariables'] || {}).merge('ap_clone' => false, 'ap_room' => '')
    s['rooms']['reception']['npcs'] = [{
      'id' => 'pat', 'npcType' => 'person',
      'eventMappings' => [{ 'eventPattern' => 'npc_used:x', 'addCapture' => {
        'targetId' => 'pat_key', 'kind' => 'credential', 'secret' => 'Made-Up-Key-1', 'proof' => proof
      } }]
    }]
    s
  end

  def proof_errors(extra)
    s = scenario(proof: { 'planted' => 'kit_rogue_ap' }.merge(extra))
    check_capture_log(s).grep(/ERROR.*(inRoom|whileGlobals)/)
  end

  def hide_errors(hideable)
    check_plant_hiding(scenario(hideable: hideable), ROOT).grep(/ERROR.*(retrievable|roomGlobal)/)
  end

  test 'a listed room and a declared global pass' do
    assert_empty proof_errors('inRoom' => 'reception', 'whileGlobals' => { 'ap_clone' => true })
    assert_empty hide_errors('retrievable' => true, 'roomGlobal' => 'ap_room')
  end

  test 'inRoom must be a room the device can be hidden in' do
    assert_match(/not a room/, proof_errors('inRoom' => 'nowhere').join)
    assert_match(/hideable\.rooms/, proof_errors('inRoom' => 'comms').join)
  end

  test 'whileGlobals must be a non-empty object of declared globals' do
    assert_match(/not in globalVariables/, proof_errors('whileGlobals' => { 'nope' => true }).join)
    assert_match(/non-empty/, proof_errors('whileGlobals' => {}).join)
  end

  test 'retrievable is a boolean and roomGlobal a declared string global' do
    assert_match(/true or false/, hide_errors('retrievable' => 'yes').join)
    assert_match(/string default/, hide_errors('roomGlobal' => 'ap_clone').join)
    assert_match(/string default/, hide_errors('roomGlobal' => 'missing').join)
    assert_match(/name of a global/, hide_errors('roomGlobal' => 3).join)
  end
end
