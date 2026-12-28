# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_social'

# ValidateSocial.needs_tags: the ink's `#needs:<global>` and `#needs_reason:<key>` tags
class ValidateNeedsTagsTest < ActiveSupport::TestCase
  def check(ink, strings: {})
    Dir.mktmpdir do |dir|
      File.write(File.join(dir, 'a.ink'), ink)
      json = { 'globalVariables' => { 'met' => false },
               'rooms' => { 'hall' => { 'npcs' => [{ 'id' => 'a', 'storyPath' => 'a.json' }] } },
               'social' => { 'deduction' => { 'strings' => strings } } }
      ValidateSocial.needs_tags(ValidateSocial::Context.new(json: json, repo_root: dir, social: json['social']))
    end
  end

  test 'a declared global and a known reason key pass' do
    ink = "VAR seen = false\n+ [Ask #needs:met #needs_reason:needs_badge] -> END\n+ [Show #needs:seen #needs_reason:needsClue] -> END\n"
    assert_empty check(ink, strings: { 'needs_badge' => 'You need the badge.' })
    assert_empty check("// + [Old #needs:gone #needs_reason:nope] -> END\n")
  end

  test 'an unknown reason key is an error naming it, an undeclared global a warning' do
    out = check("+ [Ask #needs:nobody #needs_reason:needs_badge] -> END\n+ [B #needs:met #needs_reason:typo] -> END\n")
    assert(out.any? { |i| ValidateSocial.error?(i) && i.include?('needs_badge') })
    assert(out.any? { |i| ValidateSocial.error?(i) && i.include?('typo') })
    assert(out.any? { |i| !ValidateSocial.error?(i) && i.include?('#needs:nobody') })
  end

  test 'a needs_ string longer than the page shows is an error, with or without a tag' do
    assert_empty check('-> END', strings: { 'needs_badge' => "#{'x' * 120}  " })
    out = check('-> END', strings: { 'needs_badge' => 'x' * 121 })
    assert(out.any? { |i| ValidateSocial.error?(i) && i.include?('strings.needs_badge') })
  end
end
