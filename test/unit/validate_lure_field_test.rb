require 'test_helper'
require_relative '../../scripts/validate_scenario'

# A `lure` on a fridge object (or a food's magnet) outside Dispensers::LURE_MODES does nothing
# at run time, so a typo ("neares") must show up as a validator warning, not stay silent.
class ValidateLureFieldTest < ActiveSupport::TestCase
  def scenario(object)
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => [object], 'npcs' => [] } } }
  end

  test 'lure "nearest" on a fridge gives no warning' do
    assert_empty check_lure_fields(scenario('type' => 'undercounter_fridge', 'id' => 'f', 'lure' => 'nearest'))
  end

  test 'a misspelt lure value on a fridge warns and names the allowed values' do
    issues = check_lure_fields(scenario('type' => 'undercounter_fridge', 'id' => 'f', 'lure' => 'neares'))
    assert_equal 1, issues.size
    assert_match(/WARNING.*lure.*neares.*nearest/, issues.first)
  end

  test 'a misspelt lure on a magnet block warns too' do
    obj = { 'type' => 'cake1', 'id' => 'c', 'affordance' => { 'magnet' => { 'lure' => 'closest' } } }
    assert_equal 1, check_lure_fields(scenario(obj)).size
  end

  test 'no lure field gives no warning' do
    assert_empty check_lure_fields(scenario('type' => 'undercounter_fridge', 'id' => 'f'))
  end
end
