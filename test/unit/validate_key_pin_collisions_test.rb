require 'test_helper'

# check_key_pin_collisions (scripts/validate_scenario.rb): a key whose pins equal those of a key
# lock it does not open turns in that lock and is then refused by the server.
class ValidateKeyPinCollisionsTest < ActiveSupport::TestCase
  SRC = File.read(File.expand_path('../../scripts/validate_scenario.rb', __dir__))
  Checker = Module.new
  Checker.module_eval(SRC[/^def check_key_pin_collisions.*?^end\n/m].sub('def check_key_pin_collisions', 'def self.check'))

  def lock(ref, pins)
    { 'lockType' => 'key', 'requires' => ref, 'keyPins' => pins }
  end

  test 'a key with authored pins equal to another lock is flagged' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]), 'b' => lock('door_b', [40, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'k_a', 'opens_lock' => 'door_a', 'keyPins' => [40, 50, 30, 45] } }
    assert_equal 1, Checker.check(data).size
  end

  test 'a cutless key takes its own lock pins and collides with an identical lock' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]), 'b' => lock('door_b', [40, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'k_a', 'opens_lock' => 'door_a' } }
    assert_equal 1, Checker.check(data).size
  end

  test 'distinct pins, or a lock the key opens, are clean' do
    data = { 'a' => lock('door_a', [40, 50, 30, 45]), 'b' => lock('door_b', [41, 50, 30, 45]),
             'c' => lock('door_a', [40, 50, 30, 45]),
             'k' => { 'type' => 'key', 'id' => 'k_a', 'opens_lock' => 'door_a' } }
    assert_empty Checker.check(data)
  end
end
