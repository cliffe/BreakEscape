# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'

# DL56: every key in social.deduction.quests must be in social.people with a name, so the Quests row
# heading is never the raw id.
class ValidateQuestPeopleTest < ActiveSupport::TestCase
  D = Struct.new(:ded, :people)

  def issues(quests, people)
    ValidateSocial::Deduction.dl56(D.new({ 'quests' => quests }, people))
  end

  test 'a quest whose people entry has a name passes' do
    assert_empty issues({ 'qa' => {} }, { 'qa' => { 'name' => 'Ada Vale' } })
  end

  test 'a quest key missing from social.people is refused' do
    out = issues({ 'qa' => {} }, {})
    assert(out.any? { |m| m.include?("quest 'qa' is not in social.people") }, out.inspect)
  end

  test 'a quest whose people entry has no name is refused' do
    out = issues({ 'qa' => {} }, { 'qa' => { 'name' => '  ' } })
    assert(out.any? { |m| m.include?("quest 'qa' has no social.people name") }, out.inspect)
  end

  test 'no quests block is quiet' do
    assert_empty ValidateSocial::Deduction.dl56(D.new({}, {}))
  end
end
