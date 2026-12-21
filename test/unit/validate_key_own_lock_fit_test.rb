require 'test_helper'

# check_key_own_lock_fit (scripts/validate_scenario.rb): fit is exact, so a key whose authored pins
# differ from the keyPins of a lock it opens never turns there.
class ValidateKeyOwnLockFitTest < ActiveSupport::TestCase
  SRC = File.read(File.expand_path('../../scripts/validate_scenario.rb', __dir__))
  Checker = Module.new
  Checker.module_eval(SRC[/^def check_key_own_lock_fit.*?^end\n/m].sub('def check_key_own_lock_fit', 'def self.check'))

  def lock(ref, pins)
    { 'lockType' => 'key', 'requires' => ref, 'keyPins' => pins }
  end

  test 'a key whose keyPins differ from its own lock is flagged' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'k_a', 'opens_lock' => 'door_a', 'keyPins' => [40, 50, 30, 47] } }
    assert_equal 1, Checker.check(data).size
  end

  test 'cuts are compared under the pin minus 20 rule' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'k_a', 'opens_lock' => 'door_a', 'cuts' => [20, 30, 10, 25] },
             'j' => { 'type' => 'key', 'id' => 'j_a', 'opens_lock' => 'door_a', 'cuts' => [20, 30, 10, 26] } }
    issues = Checker.check(data)
    assert_equal 1, issues.size
    assert_includes issues.first, 'j_a'
  end

  test 'equal pins, cutless keys and keys of pin-less locks are clean' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]), 'b' => { 'lockType' => 'key', 'requires' => 'door_b' },
             'k' => { 'type' => 'key', 'id' => 'k_a', 'opens_lock' => 'door_a', 'keyPins' => [40, 50, 30, 45] },
             'c' => { 'type' => 'key', 'id' => 'k_c', 'opens_lock' => 'door_a' },
             'd' => { 'type' => 'key', 'id' => 'k_b', 'opens_lock' => 'door_b', 'keyPins' => [30, 30, 30, 30] } }
    assert_empty Checker.check(data)
  end

  test 'a pin-less lock whose keys carry different pins is flagged' do
    data = { 'b' => { 'lockType' => 'key', 'id' => 'box', 'requires' => %w[r_one r_two] },
             'k1' => { 'type' => 'key', 'id' => 'r_one', 'keyPins' => [40, 50, 30, 45] },
             'k2' => { 'type' => 'key', 'id' => 'r_two', 'keyPins' => [41, 50, 30, 45] } }
    assert_equal 1, Checker.check(data).size
    data['k2']['keyPins'] = [40, 50, 30, 45]
    assert_empty Checker.check(data)
  end
end
