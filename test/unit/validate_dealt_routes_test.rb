# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/deduction'

# DL59, DL60: a dealt case's clue cells have a route other than talking to their suspect, one every role can take.
# DL61: shot.calmTargets names authored fighters only.
class ValidateDealtRoutesTest < ActiveSupport::TestCase
  DED = ValidateSocial::Deduction
  Ctx = Struct.new(:json, :own_globals, :repo_root)

  # One suspect 'sam' with one cell 'c'; a note in a key-locked drawer (only the 'picker' role has a lockpick)
  def scenario(routes:, drawer_locked: true, extra: [])
    note = { 'type' => 'notes', 'id' => 'note' }
    drawer = { 'type' => 'safe', 'id' => 'drawer', 'locked' => drawer_locked, 'lockType' => 'key', 'requires' => 'k',
               'contents' => [note] }
    pick = { 'type' => 'lockpick', 'id' => 'pick' }
    ded = { 'roleSets' => {}, 'suspects' => ['sam'] }
    {
      'startRoom' => 'hall', 'startItemsInInventory' => [pick],
      'playerRoles' => [{ 'id' => 'picker', 'items' => [pick] }, { 'id' => 'talker', 'items' => [] }],
      'social' => { 'deduction' => ded,
                    'intelFacts' => { 'c' => { 'deduction' => { 'suspect' => 'sam', 'routes' => routes } } } },
      'rooms' => { 'hall' => { 'objects' => [drawer] + extra, 'npcs' => [{ 'id' => 'sam' }, { 'id' => 'ann' }] } }
    }
  end

  def run_rule(rule, json)
    DED.public_send(rule, DED::Data.new(Ctx.new(json, {}, nil), json['social']['deduction']))
  end

  TALK = { 'via' => 'npc', 'id' => 'sam' }.freeze
  NOTE = { 'via' => 'object', 'id' => 'note' }.freeze

  test 'DL59: talking to the suspect alone is an error naming the cell; another witness or a thing is not' do
    out = run_rule(:dl59, scenario(routes: [TALK]))
    assert_equal 1, out.size
    assert ValidateSocial.error?(out.first)
    assert_includes out.first, "'c'"
    assert_empty run_rule(:dl59, scenario(routes: [TALK, { 'via' => 'npc', 'id' => 'ann' }]))
    assert_empty run_rule(:dl59, scenario(routes: [TALK, NOTE]))
  end

  test 'DL60: a role that cannot open the only other route is an error naming the role and the cell' do
    out = run_rule(:dl60, scenario(routes: [TALK, NOTE]))
    assert_equal 1, out.size
    assert ValidateSocial.error?(out.first)
    assert_includes out.first, "role 'talker'"
    assert_includes out.first, "'c'"
  end

  test 'DL60: an open drawer, or a second route every role reaches, is fine' do
    assert_empty run_rule(:dl60, scenario(routes: [TALK, NOTE], drawer_locked: false))
    board = { 'type' => 'notes', 'id' => 'board' }
    assert_empty run_rule(:dl60, scenario(routes: [NOTE, { 'via' => 'object', 'id' => 'board' }], extra: [board]))
  end

  test 'DL61: a calm target that is not an authored fighter is an error naming the id' do
    json = scenario(routes: [NOTE])
    json['rooms']['hall']['npcs'] += [{ 'id' => 'brute', 'behavior' => { 'hostile' => {} } },
                                      { 'id' => 'crowd', 'behavior' => { 'hostile' => { 'bystander' => true } } }]
    json['social']['deduction']['shot'] = { 'calmTargets' => %w[brute crowd ann nobody] }
    out = run_rule(:dl61, json)
    assert_equal 3, out.size
    %w[crowd ann nobody].each { |id| assert(out.any? { |m| m.include?("'#{id}'") }, id) }
  end
end
