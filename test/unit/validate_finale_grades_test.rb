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

  test 'fedAt above the number of suspects warns' do
    d = D.new({ 'accusation' => GOOD, 'suspects' => %w[a b c] }, {})
    found = ValidateSocial::Deduction.dl52(d).grep(/above the number of suspects/)
    assert_equal 1, found.size
    assert_equal ValidateSocial::Deduction.warn_(found.first[/DL52.*/]), found.first
    assert_empty ValidateSocial::Deduction.dl52(D.new({ 'accusation' => GOOD, 'suspects' => %w[a b c d] }, {}))
  end

  test 'a grade id of fed is refused' do
    bad = [GRADES[0], GRADES[1], { 'max' => 3, 'id' => 'fed' }]
    assert(issues({ 'grades' => bad }).any? { |m| m.include?("may not be 'fed'") })
  end

  test 'a repeated grade id is refused' do
    bad = [GRADES[0], GRADES[1], { 'max' => 3, 'id' => 'clean' }]
    assert(issues({ 'grades' => bad }).any? { |m| m.include?('repeats an id') })
  end

  test 'a negative grade max is refused' do
    bad = [{ 'max' => -1, 'id' => 'none' }, *GRADES]
    assert(issues({ 'grades' => bad }).any? { |m| m.include?('may not be negative') })
  end

  test 'the last max must reach fedAt - 1' do
    assert(issues({ 'fedAt' => 5 }).any? { |m| m.include?('at least fedAt - 1 (4)') })
    assert_empty issues({ 'fedAt' => 3 })
  end

  # ---- noneStoppedGrade and the kind none_stopped (NG1) --------------------------------------------------------------

  test 'none_stopped is a known kind and needs no other key' do
    assert_empty issues({ 'finaleGlobals' => { 'n' => 'none_stopped' } }, drop: %w[fedAt grades])
  end

  test 'noneStoppedGrade naming one of the grades passes' do
    assert_empty issues({ 'noneStoppedGrade' => 'grim' })
  end

  test 'noneStoppedGrade must name one of the mission\'s own grades' do
    ['lost', 'fed', '', 3, nil].each do |bad|
      assert(issues({ 'noneStoppedGrade' => bad }).any? { |m| m.include?('noneStoppedGrade must name one of accusation.grades') }, bad.inspect)
    end
    assert(issues({ 'noneStoppedGrade' => 'grim' }, drop: %w[grades]).any? { |m| m.include?('noneStoppedGrade must name one of') })
  end

  # ---- the ending's line per person ----------------------------------------------------------------------------------

  def credit_issues(credits)
    ded = { 'suspects' => %w[a b], 'quests' => { 'a' => {}, 'barman' => {} }, 'accusation' => GOOD.merge('credits' => credits) }
    ValidateSocial::Deduction.dl52(D.new(ded, {})).grep(/accusation\.credits/)
  end

  test 'a suspect takes every outcome and another quest giver takes the two errand lines' do
    member = %w[beaten wronged handed_cultist helped_innocent standing standing_downed untouched errand_open].to_h { |k| [k, 'Text.'] }
    assert_empty credit_issues('a' => member, 'barman' => { 'errand_done' => 'Text.', 'errand_open' => 'Text.' })
  end

  test 'an unknown person, an outcome they cannot have and an empty line are refused' do
    assert_match(/neither a suspect nor a quest giver/, credit_issues('nobody' => { 'errand_open' => 'x' }).first)
    assert_match(/outcome 'errand_opened'/, credit_issues('a' => { 'errand_opened' => 'x' }).first)
    assert_match(/outcome 'errand_done'/, credit_issues('a' => { 'errand_done' => 'x' }).first)
    assert_match(/outcome 'untouched'/, credit_issues('barman' => { 'untouched' => 'x' }).first)
    assert_match(/must be text/, credit_issues('a' => { 'wronged' => ' ' }).first)
    assert_match(/must be an object/, credit_issues('a' => 'x').first)
    assert_match(/must be an object/, credit_issues([]).first)
  end
end
