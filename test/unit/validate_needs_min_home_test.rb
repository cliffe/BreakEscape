# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_npc_needs'

# ValidateNpcNeeds: needsMinHomeS (0 to 300 seconds, for people with needs)
class ValidateNeedsMinHomeTest < ActiveSupport::TestCase
  NEEDS = { 'caffeine' => { 'decayPerMin' => 1, 'urgentAt' => 50 } }.freeze

  def check(npc)
    ValidateNpcNeeds.check({ 'rooms' => { 'hall' => { 'npcs' => [npc.merge('id' => 'dan')] } } })
                    .grep(/needsMinHomeS/)
  end

  test 'in range on someone with needs passes' do
    [0, 30, 300].each { |v| assert_empty check({ 'needs' => NEEDS, 'needsMinHomeS' => v }) }
    assert_empty check({ 'needs' => NEEDS })
  end

  test 'out of range or not a number is an error' do
    [-1, 301, '30'].each do |v|
      out = check({ 'needs' => NEEDS, 'needsMinHomeS' => v })
      assert(out.any? { |i| i.include?('ERROR') }, "#{v.inspect}: #{out}")
    end
  end

  test 'on someone without needs is a warning' do
    out = check({ 'needsMinHomeS' => 30 })
    assert_equal 1, out.size
    assert_includes out.first, 'WARNING'
  end
end
