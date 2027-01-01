# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require 'fileutils'
require_relative '../../scripts/validate_scenario'

# check_end_choices: endChoices.nextMission names another scenario folder, and Play again can only show on a case
# that can be dealt again (roleSets or topicClues).
class ValidateEndChoicesTest < ActiveSupport::TestCase
  setup do
    @root = Dir.mktmpdir('end_choices')
    %w[next_one unseeded].each { |d| FileUtils.mkdir_p(File.join(@root, 'scenarios', d)) }
    File.write(File.join(@root, 'scenarios/next_one/scenario.json.erb'), '{}')
  end

  teardown { FileUtils.remove_entry(@root) }

  def issues(end_choices, extra = {})
    check_end_choices({ 'endChoices' => end_choices }.merge(extra), @root, 'this_one')
  end

  CASE = { 'social' => { 'deduction' => { 'topicClues' => {} } } }.freeze

  test 'no setting, or a good one on a case: nothing to say' do
    assert_empty check_end_choices({}, @root, 'this_one')
    assert_empty issues({ 'nextMission' => 'next_one', 'showLines' => true }, CASE)
    assert_empty issues({ 'nextMission' => 'next_one', 'playAgain' => false })
  end

  test 'a bad, own or missing next mission' do
    assert_match(/❌ INVALID: endChoices.nextMission/, issues({ 'nextMission' => 5 }, CASE).join)
    assert_match(/names this mission itself/, issues({ 'nextMission' => 'this_one' }, CASE).join)
    assert_match(/no scenarios\/gone folder/, issues({ 'nextMission' => 'gone' }, CASE).join)
  end

  test 'a next mission that is not published' do
    assert_match(/'unseeded' is not published/, issues({ 'nextMission' => 'unseeded' }, CASE).join)
  end

  test 'Play again on a case whose deal can only change the culprit' do
    deal = lambda do |clean|
      { 'social' => { 'deduction' => { 'suspects' => %w[a b], 'cultists' => { 'min' => 1, 'max' => 1 },
                                       'roleSets' => { 'rules' => { 'herrings' => [0, 0], 'marksPerCultist' => 1 },
                                                       'cells' => { 'a' => { 's' => {} }, 'b' => { 's' => {} } },
                                                       'cleanFor' => { 'a' => { 's' => clean } } } } } }
    end
    assert_match(/differ only in its culprit/, issues({}, deal.call(['x'])).join)
    refute_match(/differ only in its culprit/, issues({}, deal.call(%w[x y])).join)
  end

  test 'Play again on a mission that cannot be dealt again; no choices at all' do
    assert_match(/Play again never shows/, issues({ 'nextMission' => 'next_one' }).join)
    assert_match(/neither Play again nor nextMission/, issues({ 'playAgain' => false }).join)
  end
end
