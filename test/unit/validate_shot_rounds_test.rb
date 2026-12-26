# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/deduction'

# DL58: the revolver's rounds global, when a scenario declares it, equals social.deduction.shot.rounds.
class ValidateShotRoundsTest < ActiveSupport::TestCase
  DED = ValidateSocial::Deduction
  Ctx = Struct.new(:json, :own_globals)

  def dl58(globals, shot: { 'roundsGlobal' => 'r', 'rounds' => 4 })
    ded = shot ? { 'shot' => shot } : {}
    DED.dl58(DED::Data.new(Ctx.new({ 'social' => { 'deduction' => ded } }, globals), ded))
  end

  test 'the declared value equal to rounds, or no declaration, or no shot, is fine' do
    assert_empty dl58({ 'r' => 4 })
    assert_empty dl58({})
    assert_empty dl58({ 'r' => 0 }, shot: nil)
    assert_empty dl58({ 'r' => 6 }, shot: { 'roundsGlobal' => 'r' }) # rounds defaults to 6
  end

  test 'a different or non-integer declared value is an error' do
    [0, 6, '4', false, nil].each do |value|
      out = dl58({ 'r' => value })
      assert_equal 1, out.size, value.inspect
      assert ValidateSocial.error?(out.first)
      assert_includes out.first, 'DL58'
    end
  end
end
