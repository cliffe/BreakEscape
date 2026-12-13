# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require 'fileutils'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'

# DL50, the casebook Quests page rules (PQ S6b R2 n2): the `taken` global must be declared and set by the quest
# giver's own ink, and the tiers must be an ascending list from 0. Each message has a negative case.
class ValidateQuestPageTest < ActiveSupport::TestCase
  Ctx = Struct.new(:repo_root)
  D = Struct.new(:ded, :json, :npcs, :ctx)

  def with_repo
    Dir.mktmpdir do |root|
      FileUtils.mkdir_p(File.join(root, 'ink'))
      File.write(File.join(root, 'ink/a.ink'), "=== start ===\nHi #set_global:pq_qa_taken:true\n-> END\n")
      File.write(File.join(root, 'ink/b.ink'), "=== start ===\nHi #set_global:pq_qa_taken:true\n-> END\n")
      File.write(File.join(root, 'ink/c.ink'), "=== start ===\nHi\n-> END\n")
      yield root
    end
  end

  def issues(root, quests: { 'qa' => {}, 'qb' => {} }, tiers: [{ 'at' => 0, 'label' => 'Low' }, { 'at' => 50, 'label' => 'High' }],
             globals: { 'pq_qa_taken' => false, 'pq_qb_taken' => false }, qb_story: 'ink/b.ink')
    npcs = [{ 'id' => 'qa', 'storyPath' => 'ink/a.json' }, { 'id' => 'qb', 'storyPath' => qb_story.sub('.ink', '.json') }]
    d = D.new({ 'quests' => quests, 'tiers' => tiers }, { 'globalVariables' => globals }, npcs, Ctx.new(root))
    ValidateSocial::Deduction.dl50_quest_page(d)
  end

  test 'a quest whose own ink sets its global passes' do
    with_repo { |root| assert_empty issues(root, quests: { 'qa' => {} }, globals: { 'pq_qa_taken' => false }) }
  end

  test 'a missing global is refused' do
    with_repo { |root| assert(issues(root, quests: { 'qa' => {} }, globals: {}).any? { |m| m.include?('needs a global pq_qa_taken') }) }
  end

  test 'another giver\'s tag does not satisfy a quest whose own ink lacks it' do
    with_repo do |root|
      out = issues(root, quests: { 'qa' => {}, 'qb' => {} }, globals: { 'pq_qa_taken' => false, 'pq_qb_taken' => false }, qb_story: 'ink/c.ink')
      assert(out.any? { |m| m.include?("qb's own ink does not set pq_qb_taken") }, out.inspect)
      assert(out.none? { |m| m.include?('pq_qa_taken') }, out.inspect)
    end
  end

  test 'missing tiers, a non-zero first tier and bad tiers are each refused' do
    with_repo do |root|
      solo = { quests: { 'qa' => {} }, globals: { 'pq_qa_taken' => false } }
      assert(issues(root, tiers: nil, **solo).any? { |m| m.include?('needs social.deduction.tiers') })
      assert(issues(root, tiers: [{ 'at' => 10, 'label' => 'x' }], **solo).any? { |m| m.include?('tiers must ascend and the first must be at 0') })
      assert(issues(root, tiers: [{ 'at' => 0, 'label' => '' }], **solo).any? { |m| m.include?('need an integer `at` and a text `label`') })
    end
  end
end
