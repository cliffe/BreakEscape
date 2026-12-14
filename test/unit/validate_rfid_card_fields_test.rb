require 'test_helper'
require_relative '../../scripts/validate_scenario'

# The NPC rfidCard keys the engine reads (rfid-data.js) and saves (game.rb): the validator must
# not call them unknown, and must still call a made-up key unknown.
class ValidateRfidCardFieldsTest < ActiveSupport::TestCase
  SCHEMA = JSON.parse(File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__)))

  CARD = {
    'card_id' => 'employee_badge', 'rfid_protocol' => 'EM4100', 'name' => 'Staff Badge',
    'rfid_hex' => '2A0000114E', 'rfid_facility' => 42, 'rfid_card_number' => 4430,
    'rfid_data' => { 'cardId' => 'employee_badge', 'hex' => '2A0000114E', 'facility' => 42, 'cardNumber' => 4430 }
  }.freeze

  def scenario(card)
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [], 'npcs' => [{ 'id' => 'n1', 'rfidCard' => card }] } } }
  end

  def rfid_card_warnings(card)
    check_unknown_fields(scenario(card)).grep(/rfidCard/)
  end

  test 'the schema declares the four rfidCard keys with the engine types' do
    props = SCHEMA.dig('definitions', 'npc', 'properties', 'rfidCard', 'properties')
    { 'rfid_hex' => 'string', 'rfid_facility' => 'number', 'rfid_card_number' => 'number',
      'rfid_data' => 'object' }.each do |key, type|
      assert_equal type, props.dig(key, 'type'), "npc.rfidCard.#{key}"
    end
  end

  test 'an NPC rfidCard with all four RFID fields gives no unknown-field warning' do
    assert_empty rfid_card_warnings(CARD)
  end

  test 'a made-up key on an NPC rfidCard still gives an unknown-field warning' do
    warnings = rfid_card_warnings(CARD.merge('rfid_bogus' => 1))
    assert_equal 1, warnings.size
    assert_match(/unknown field 'rfid_bogus'/, warnings.first)
  end
end
