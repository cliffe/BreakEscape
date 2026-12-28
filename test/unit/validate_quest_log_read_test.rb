# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'

# DL57: a quest step (or its `or`) of kind log_read needs social.trackLogReads true, or the browser never
# reports the read and the step can never be done.
class ValidateQuestLogReadTest < ActiveSupport::TestCase
  D = Struct.new(:ded, :json)

  def issues(steps, social)
    ValidateSocial::Deduction.dl57(D.new({ 'quests' => { 'qa' => { 'steps' => steps } } }, { 'social' => social }))
  end

  test 'a log_read step with the flag passes' do
    assert_empty issues([{ 'kind' => 'log_read', 'id' => 'door' }], { 'trackLogReads' => true })
  end

  test 'a log_read step without the flag is refused' do
    out = issues([{ 'kind' => 'log_read', 'id' => 'door' }], {})
    assert(out.any? { |m| m.include?("DL57: quest 'qa'") }, out.inspect)
  end

  test 'a log_read step in the or half is refused too' do
    out = issues([{ 'kind' => 'feed_fact', 'id' => 'x', 'or' => { 'kind' => 'log_read', 'id' => 'door' } }], { 'trackLogReads' => false })
    assert_equal 1, out.size
  end

  test 'other steps need no flag' do
    assert_empty issues([{ 'kind' => 'talked', 'id' => 'x' }], {})
  end

  test 'no quests block is quiet' do
    assert_empty ValidateSocial::Deduction.dl57(D.new({}, {}))
  end

  # The live proof of 23 Dec found this scenario without the flag: its Ruby test wrote logsRead itself.
  test 'the feed-read quest scenario ships the flag to the browser' do
    json = JSON.parse(ERB.new(Rails.root.join('../../scenarios/test_feed_read_quest/scenario.json.erb').read).result(binding))
    assert_equal true, json.dig('social', 'trackLogReads')
  end

  test 'DL62: a quest with exactly one step is refused, since it could never be handed in' do
    run = ->(steps) { ValidateSocial::Deduction.dl62(D.new({ 'quests' => { 'qa' => { 'steps' => steps } } }, {})) }
    out = run.call([{ 'kind' => 'held', 'id' => 'x' }])
    assert(out.any? { |m| m.include?("DL62: quest 'qa' has one step") }, out.inspect)
    assert_empty run.call([{ 'kind' => 'held', 'id' => 'x' }, { 'kind' => 'held', 'id' => 'x' }])
    # no steps reads as two unticked slots on the server, so only a relic errand (which is asked for none) may have none
    assert(run.call([]).any? { |m| m.include?("DL62: quest 'qa' has no steps") })
    assert_empty ValidateSocial::Deduction.dl62(D.new({ 'quests' => { 'qa' => { 'relic' => true } } }, {}))
  end
end
