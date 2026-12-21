require 'test_helper'

# check_cutless_key_fit (scripts/validate_scenario.rb): key data the browser cannot use to see that
# a key fits. The lockpicking screen would then say "None of your keys fit this lock." about a key
# that opens it, so both shapes are warnings.
class ValidateCutlessKeyFitTest < ActiveSupport::TestCase
  SRC = File.read(File.expand_path('../../scripts/validate_scenario.rb', __dir__))
  Checker = Module.new
  Checker.module_eval(SRC[/^def check_cutless_key_fit.*?^end\n/m].sub('def check_cutless_key_fit', 'def self.check'))

  def lock(ref, pins)
    { 'lockType' => 'key', 'requires' => ref, 'keyPins' => pins }
  end

  def warnings(data)
    Checker.check(data).select { |i| i.start_with?('⚠️ WARNING') }
  end

  test 'a cutless key opening two locks with different pins is a warning' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]), 'b' => lock('door_a', [41, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'door_a', 'name' => 'Brass key' } }
    assert_equal 1, warnings(data).size
    assert_includes warnings(data).first, 'different keyPins'
  end

  test 'a cutless key whose locks share pins is clean' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]), 'b' => lock('door_a', [40, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'door_a' } }
    assert_empty Checker.check(data)
  end

  test 'a key with pins only in snake-case key_pins is a warning' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'door_a', 'name' => 'Old key', 'key_pins' => [40, 50, 30, 45] } }
    assert_equal 1, warnings(data).size
    assert_includes warnings(data).first, 'key_pins'
  end

  test 'key_pins beside keyPins or cuts is not flagged' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]),
             'k1' => { 'type' => 'key', 'id' => 'door_a', 'key_pins' => [1, 2], 'keyPins' => [40, 50, 30, 45] },
             'k2' => { 'type' => 'key', 'id' => 'door_a', 'key_pins' => [1, 2], 'cuts' => [40, 50, 30, 45] } }
    assert_empty warnings(data)
  end

  test 'a decoy that opens nothing stays info only' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]), 'k' => { 'type' => 'key', 'id' => 'spare' } }
    assert_empty warnings(data)
    assert_equal 1, Checker.check(data).size
  end
end
