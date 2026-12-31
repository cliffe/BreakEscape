# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_npc_needs'

# ValidateNpcNeeds.check_breakable: affordance.breakable (NPC_NEEDS_SYSTEM 5.13)
class ValidateNeedsBreakableTest < ActiveSupport::TestCase
  NEEDS = { 'caffeine' => { 'decayPerMin' => 1, 'urgentAt' => 50 } }.freeze

  def check(breakable, id: 'urn', global: false, dan: { 'needs' => NEEDS }, extra: [])
    urn = { 'type' => 'kettle', 'affordance' => { 'satisfies' => 'caffeine', 'breakable' => breakable } }
    urn['id'] = id if id
    globals = id && !global.nil? ? { "#{id}_spoiled" => global } : {}
    json = { 'globalVariables' => globals,
             'rooms' => { 'hall' => { 'objects' => [urn] + extra, 'npcs' => [dan.merge('id' => 'dan')] },
                          'yard' => { 'npcs' => [] } } }
    ValidateNpcNeeds.check(json).grep(/breakable object/)
  end

  def ok(mend = { 'by' => 'dan', 'seconds' => 20 }, spoil = { 'label' => 'Unplug it' })
    { 'spoil' => spoil, 'mend' => mend }
  end

  def assert_error(out, text)
    assert(out.any? { |i| i.include?('ERROR') && i.include?(text) }, "#{text}: #{out}")
  end

  test 'a complete block passes' do
    assert_empty check(ok)
    assert_empty check(ok({ 'by' => %w[dan player], 'label' => 'Plug it in' }))
    item = [{ 'type' => 'salt_cellar', 'id' => 'salt' }]
    assert_empty check(ok({ 'by' => 'dan' }, { 'label' => 'Salt it', 'needsItem' => 'salt' }), extra: item)
    assert_empty check(ok({ 'by' => 'dan' }, { 'label' => 'Salt it', 'needsItem' => 'salt_cellar' }), extra: item)
  end

  test 'id, global and spoil label' do
    assert_error check(ok, id: nil), 'has no id'
    assert_error check(ok, global: nil), "'urn_spoiled' declared false"
    assert_error check(ok, global: true), "'urn_spoiled' declared false"
    assert_error check({ 'mend' => { 'by' => 'never' } }), 'spoil.label'
    assert_error check('yes'), 'must be an object'
  end

  test 'menders' do
    assert_error check(ok({ 'by' => 'nobody' })), "unknown NPC 'nobody'"
    assert_error check(ok, dan: {}), 'with needs or interests'
    assert_error check(ok({ 'by' => %w[never dan] })), 'cannot be mixed'
    assert check(ok({ 'by' => 'player' })).any? { |i| i.include?('WARNING') && i.include?('mend.label') }
    away = check(ok, dan: { 'needs' => NEEDS, 'needsHome' => { 'room' => 'yard' }, 'needsRooms' => ['yard'] })
    assert(away.any? { |i| i.include?('WARNING') && i.include?('never sent') }, away.to_s)
  end

  test 'nobody to mend it: stays spoiled for the mission' do
    [{ 'by' => 'never' }, {}, { 'by' => [] }].each do |mend|
      out = check(ok(mend))
      assert(out.any? { |i| i.include?('WARNING') && i.include?('rest of the mission') }, out.to_s)
    end
    assert_empty check(ok({ 'by' => 'player', 'label' => 'Fix' }))
  end

  test 'seconds and needsItem' do
    [0, 61, 'long'].each { |v| assert_error check(ok({ 'by' => 'dan', 'seconds' => v })), 'mend.seconds' }
    assert_error check(ok({}, { 'label' => 'Salt it', 'needsItem' => 'salt' })), 'spoil.needsItem'
    assert_error check(ok({ 'by' => 'player', 'label' => 'Fix', 'needsItem' => 'spanner' })), 'mend.needsItem'
  end

  test 'usesItem is a boolean with a needsItem to use up' do
    item = [{ 'type' => 'salt_cellar', 'id' => 'salt' }]
    spoil = { 'label' => 'Salt it', 'needsItem' => 'salt', 'usesItem' => true }
    assert_empty check(ok({ 'by' => 'dan' }, spoil), extra: item)
    assert_error check(ok({}, spoil.merge('usesItem' => 'yes')), extra: item), 'spoil.usesItem must be'
    assert_error check(ok({ 'by' => 'dan', 'usesItem' => true })), 'mend.usesItem has no'
    typed = spoil.merge('needsItem' => 'salt_cellar')
    assert_error check(ok({ 'by' => 'dan' }, typed), extra: item), 'is a type'
    assert_empty check(ok({ 'by' => 'dan' }, typed.merge('usesItem' => false)), extra: item)
  end
end
