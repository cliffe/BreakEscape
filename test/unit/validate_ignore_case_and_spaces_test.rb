require 'test_helper'
require_relative '../../scripts/validate_scenario'

# ignoreCaseAndSpaces works on password locks only, and only as a real true.
class ValidateIgnoreCaseAndSpacesTest < ActiveSupport::TestCase
  def issues(lock)
    lock = { 'locked' => true, 'requires' => 'Hidden Phrase' }.merge(lock)
    box = { 'id' => 'box', 'type' => 'safe', 'name' => 'Box' }.merge(lock)
    data = { 'startRoom' => 'hall', 'rooms' => { 'hall' => { 'type' => 'room_office', 'connections' => { 'north' => 'vault' }, 'objects' => [box] },
                                                 'vault' => { 'type' => 'room_office', 'connections' => { 'south' => 'hall' } }.merge(lock) } }
    check_access_model(data, nil, nil).grep(/ignoreCaseAndSpaces/)
  end

  test 'true and false on a password lock are accepted, and so is leaving it out' do
    [{}, { 'ignoreCaseAndSpaces' => true }, { 'ignoreCaseAndSpaces' => false }].each do |extra|
      assert_empty issues({ 'lockType' => 'password' }.merge(extra))
    end
  end

  test 'anything but true or false is an error on a door and an object' do
    ['true', 1, nil].each do |value|
      out = issues('lockType' => 'password', 'ignoreCaseAndSpaces' => value)
      assert_equal 2, out.grep(/ERROR.*not true or false/).size, value.inspect
    end
  end

  test 'the setting on another lock type is a warning, and no message shows the answer' do
    out = issues('lockType' => 'pin', 'ignoreCaseAndSpaces' => true)
    assert_equal 2, out.grep(/WARNING.*not a password lock/).size
    assert_no_match(/Hidden/, out.join)
  end

  test 'the schema has the setting for doors and objects' do
    schema = File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__))
    assert JSON.parse(schema)
    assert_equal 2, schema.scan('"ignoreCaseAndSpaces": { "type": "boolean"').size
  end
end
