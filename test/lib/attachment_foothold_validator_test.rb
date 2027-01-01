# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_social/mail'

# The attachment foothold validator checks the payload kit against the needsAttachment of the target's own asks.
class AttachmentFootholdValidatorTest < ActiveSupport::TestCase
  Ctx = Struct.new(:json, :social)

  def issues(asks, kit_kind: 'document', others: nil)
    social = {
      'templates' => { 'ask_sheet' => { 'part' => 'ask', 'needsAttachment' => 'spreadsheet' },
                       'ask_any' => { 'part' => 'ask' } },
      'mailClient' => { 'payloadKit' => [{ 'id' => 'kit', 'kind' => kit_kind }] }
    }
    target = { 'serverJudge' => true, 'templateSets' => { 'ask' => asks },
               'foothold' => { 'networkHost' => 'sam_pc', 'account' => 'sam' } }
    social['phishTargets'] = [target, *others] if others
    json = { 'rooms' => { 'office' => {
      'network' => 'lan',
      'objects' => [{ 'type' => 'pc', 'id' => 'sam_pc', 'lockType' => 'login' }],
      'npcs' => [{ 'id' => 'sam', 'creds' => { 'username' => 'sam', 'password' => 'x' } }]
    } }, 'networks' => { 'lan' => { 'name' => 'Office' } }, 'social' => social }
    ValidateSocial::Mail.attachment_foothold(Ctx.new(json, social), target, 'phishTargets[0]')
  end

  test 'a kit of a kind no ask can pass is an error' do
    found = issues(['ask_sheet'])
    assert_equal 1, found.size, found.inspect
    assert_match(/needs an attachment of kind spreadsheet/, found.first)
  end

  test 'the needed kind, or one ask that needs nothing, is clean' do
    assert_equal [], issues(['ask_sheet'], kit_kind: 'spreadsheet')
    assert_equal [], issues(%w[ask_sheet ask_any])
  end

  test 'a warning when every serverJudge target has a computer to take' do
    found = issues(%w[ask_any], others: [])
    assert_equal 1, found.size, found.inspect
    assert_match(/every serverJudge target/, found.first)
    assert_equal [], issues(%w[ask_any], others: [{ 'serverJudge' => true }])
  end
end
