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
end
