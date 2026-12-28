# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_npc_needs'

# ValidateNpcNeeds: affordance.shared and affordance.busyBlocksFitting
class ValidateNeedsSharedPcTest < ActiveSupport::TestCase
  def check(aff, extra = {})
    pc = { 'type' => 'pc', 'id' => 'pc1', 'requiresItem' => 'kit',
           'affordance' => { 'satisfies' => ['social_media'] }.merge(aff) }.merge(extra)
    ValidateNpcNeeds.check({ 'rooms' => { 'hall' => { 'objects' => [pc] } } })
                    .grep(/shared|busyBlocksFitting/)
  end

  test 'valid forms and absence pass' do
    assert_empty check({})
    assert_empty check({ 'shared' => true, 'busyBlocksFitting' => true })
    assert_empty check({ 'busyBlocksFitting' => { 'hint' => 'Wait.', 'of' => 'pc1' } })
  end

  test 'wrong types are errors' do
    [{ 'shared' => 'yes' }, { 'busyBlocksFitting' => 'yes' }, { 'busyBlocksFitting' => { 'hint' => 3 } },
     { 'busyBlocksFitting' => { 'of' => 'nothing' } }].each do |aff|
      assert(check(aff).any? { |i| i.include?('ERROR') }, aff.inspect)
    end
  end

  test 'shared with owner is an error' do
    assert(check({ 'shared' => true }, { 'owner' => 'ann' }).any? { |i| i.include?('ERROR') })
  end

  test 'a shared desk is a place for anyone, unless its policy blocks social media' do
    pc = { 'type' => 'pc', 'id' => 'pc1', 'workstation' => true,
           'affordance' => { 'satisfies' => ['social_media'], 'shared' => true } }
    npc = { 'id' => 'ann', 'needs' => { 'social_media' => {} } }
    data = { 'rooms' => { 'hall' => { 'objects' => [pc], 'npcs' => [npc] } } }
    places = ->(d) { BreakEscape::AccessWork.places(d, npc, 'social_media') }
    assert_equal ['pc1'], places.call(data)
    blocked = data.merge('defaultPolicy' => 'strict', 'policies' => { 'strict' => { 'social' => 'blocked' } })
    assert_empty places.call(blocked)
    pc['affordance'].delete('shared')
    assert_empty places.call(data)
  end
end
