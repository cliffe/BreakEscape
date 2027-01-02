# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_npc_needs'

# ValidateNpcNeeds: affordance.breakable.mend.by "maintenance" (NPC_NEEDS_SYSTEM 5.13)
class ValidateNeedsMendReportedTest < ActiveSupport::TestCase
  CAFFEINE = { 'caffeine' => { 'decayPerMin' => 1, 'urgentAt' => 50 } }.freeze
  UPKEEP = { 'decayPerMin' => 0.01, 'urgentAt' => 50, 'initial' => 100 }.freeze

  def check(by: 'maintenance', reported: false, upkeep: UPKEEP, dev: {}, priya: CAFFEINE, extra: [], mappings: nil)
    urn = { 'type' => 'kettle', 'id' => 'urn', 'affordance' => { 'satisfies' => 'caffeine', 'breakable' => {
      'spoil' => { 'label' => 'Unplug it' }, 'mend' => { 'by' => by, 'label' => 'Plug it in' }
    } } }
    globals = { 'urn_spoiled' => false }
    globals['urn_reported'] = reported unless reported.nil?
    npcs = [{ 'id' => 'dev', 'needs' => upkeep ? { 'maintenance' => upkeep } : CAFFEINE }.merge(dev)]
    npcs << { 'id' => 'priya', 'needs' => priya, 'eventMappings' => mappings }.compact if priya
    json = { 'globalVariables' => globals,
             'rooms' => { 'hall' => { 'objects' => [urn] + extra, 'npcs' => npcs }, 'yard' => { 'npcs' => [] } } }
    ValidateNpcNeeds.check(json)
  end

  def errors(out)
    out.grep(/ERROR/)
  end

  def warnings(out)
    out.grep(/WARNING/)
  end

  def assert_issue(out, level, text)
    assert(out.any? { |i| i.include?(level) && i.include?(text) }, "#{level} #{text}: #{out}")
  end

  test 'a complete setup passes, alone or with player' do
    ['maintenance', %w[maintenance player]].each do |by|
      out = check(by: by)
      assert_empty errors(out), out.to_s
      assert_empty warnings(out), out.to_s
    end
  end

  test 'maintenance goes with player only' do
    [%w[maintenance dev], %w[maintenance never]].each do |by|
      assert_issue check(by: by), 'ERROR', "can only be combined with 'player'"
    end
  end

  test 'somebody needs the need' do
    assert_issue check(upkeep: nil), 'ERROR', "no room NPC has a 'maintenance' need"
    assert_issue check(dev: { 'npcType' => 'phone' }), 'ERROR', "no room NPC has a 'maintenance' need"
  end

  test 'the reported global is declared false' do
    [nil, true].each { |v| assert_issue check(reported: v), 'ERROR', "'urn_reported' declared false" }
  end

  test 'each maintenance person is checked against the leash' do
    out = check(dev: { 'needsHome' => { 'room' => 'yard' }, 'needsRooms' => ['yard'] })
    assert_issue out, 'WARNING', "mend.by 'dev'"
  end

  test 'nothing need meet the need, unless nothing is mended by it' do
    assert_empty errors(check).grep(/has no object/)
    out = check(by: 'player')
    assert_issue out, 'ERROR', "need 'maintenance' has no object"
    assert_issue out, 'ℹ️', 'ordinary need'
  end

  test 'an ordinary maintenance need with a place to do it is only noted' do
    bench = { 'type' => 'bench', 'id' => 'bench', 'affordance' => { 'satisfies' => 'maintenance' } }
    out = check(by: 'player', upkeep: { 'decayPerMin' => 1, 'urgentAt' => 50, 'maxUnmetMin' => 5 }, extra: [bench])
    assert_issue out, 'ℹ️', 'ordinary need'
    assert_empty errors(out).grep(/maintenance/)
    assert_empty warnings(out).grep(/maintenance/)
  end

  test 'a mender need takes no maxUnmetMin' do
    assert_issue check(upkeep: UPKEEP.merge('maxUnmetMin' => 10)), 'ERROR', 'must not set maxUnmetMin'
  end

  test 'a need that turns urgent within two hours with nothing to meet it warns' do
    assert_issue check(upkeep: UPKEEP.merge('decayPerMin' => 1)), 'WARNING', 'turns urgent after 50 min'
    bench = { 'type' => 'bench', 'id' => 'bench', 'affordance' => { 'satisfies' => 'maintenance' } }
    assert_empty warnings(check(upkeep: UPKEEP.merge('decayPerMin' => 1), extra: [bench])).grep(/turns urgent/)
  end

  test 'nothing can report it: no finder and no write of the global' do
    assert_issue check(priya: nil), 'WARNING', 'may never be reported'
    assert_empty warnings(check).grep(/never be reported/)
    told = [{ 'eventPattern' => 'x', 'setGlobal' => { 'urn_reported' => true } }]
    other = { 'social' => { 'decayPerMin' => 1, 'urgentAt' => 50 } }
    assert_empty warnings(check(priya: other, mappings: told)).grep(/never be reported/)
  end

  test 'no person is called maintenance' do
    assert_issue check(dev: { 'id' => 'maintenance' }), 'ERROR', "NPC id 'maintenance' is a reserved word"
  end

  test 'the id is allowed when no object is mended by maintenance' do
    assert_no_match(/reserved word/, check(by: 'player', dev: { 'id' => 'maintenance' }).join)
  end

  test 'the messages say what to write' do
    assert_issue check(upkeep: nil), 'ERROR', '"decayPerMin": 0.01'
    assert_issue check(priya: nil), 'WARNING', 'setGlobal of it'
  end
end
