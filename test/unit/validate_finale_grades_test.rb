# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'

# DL52, graded endings: the finaleGlobals kinds `grade` and `lost_ids`, and the keys `fedAt` and `grades`.
class ValidateFinaleGradesTest < ActiveSupport::TestCase
  D = Struct.new(:ded, :json)
  GRADES = [{ 'max' => 0, 'id' => 'clean' }, { 'max' => 1, 'id' => 'costly' }, { 'max' => 3, 'id' => 'grim' }].freeze
  GOOD = { 'fedAt' => 4, 'grades' => GRADES, 'finaleGlobals' => { 'g' => 'grade', 'l' => 'lost_ids' } }.freeze

  def issues(changes = {}, drop: [])
    acc = GOOD.merge(changes).except(*drop)
    ValidateSocial::Deduction.dl52(D.new({ 'accusation' => acc }, {}))
  end

  test 'the new kinds and keys pass' do
    assert_empty issues
  end

  test 'lost_ids alone needs neither key' do
    assert_empty issues({ 'finaleGlobals' => { 'l' => 'lost_ids' } }, drop: %w[fedAt grades])
  end

  test 'a bad fedAt is refused' do
    [0, -1, '4', 4.5, nil].each do |bad|
      assert(issues({ 'fedAt' => bad }).any? { |m| m.include?('fedAt must be a positive integer') }, bad.inspect)
    end
  end

  test 'grades out of order, repeated or badly shaped are refused' do
    [GRADES.reverse, [GRADES[0], GRADES[0]], [{ 'max' => '1', 'id' => 'x' }], [{ 'max' => 1 }], [], 'grim'].each do |bad|
      assert(issues({ 'grades' => bad }).any? { |m| m.include?('rising max') }, bad.inspect)
    end
  end

  test 'a grade kind needs both grades and fedAt' do
    %w[fedAt grades].each do |key|
      assert(issues({}, drop: [key]).any? { |m| m.include?("kind 'grade' needs") }, key)
    end
  end

  test 'the last max must reach fedAt - 1' do
    assert(issues({ 'fedAt' => 5 }).any? { |m| m.include?('at least fedAt - 1 (4)') })
    assert_empty issues({ 'fedAt' => 3 })
  end
end
