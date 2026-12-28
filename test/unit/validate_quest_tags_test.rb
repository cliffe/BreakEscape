# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_social'

# ValidateSocial.quest_tags: in a topic-clue case a `#quest` tag needs spoken text before it on its line
class ValidateQuestTagsTest < ActiveSupport::TestCase
  def check(ink, deduction: { 'topicClues' => {} })
    Dir.mktmpdir do |dir|
      File.write(File.join(dir, 'a.ink'), ink)
      json = { 'rooms' => { 'hall' => { 'npcs' => [{ 'id' => 'a', 'storyPath' => 'a.json' }] } },
               'social' => { 'deduction' => deduction } }
      ValidateSocial.quest_tags(ValidateSocial::Context.new(json: json, repo_root: dir, social: json['social']))
    end
  end

  test 'a tag with no text of its own is an error' do
    ['# quest:a', '  #quest', '- # quest:a', '-> back # quest:a', '+ [Give it] # quest:a', '- else: # quest:a',
     '{pq_a_ready: # quest:a', '~ x = 1 # quest:a', '# speaker:a # quest:a'].each do |line|
      out = check("Words.\n#{line}\n")
      assert_equal 1, out.size, line
      assert ValidateSocial.error?(out.first), line
      assert_includes out.first, 'a.ink line 2'
      assert_includes out.first, 'put the tag at the end of the spoken line'
    end
  end

  test 'a tag on a spoken line passes' do
    ['Here you go. # quest:a', 'Ta. # speaker:a # quest', '- Ta. #quest:a', '+ Here you go. # quest:a',
     '* {pq_a_ready} Take it. # quest:a', '+ [Give it] There. # quest:a', '- else: Ta. # quest:a',
     '{pq_a_ready: Ta. # quest:a', 'Right: take it. # quest:a', '# quest_ask:a', '// # quest:a', '/* # quest:a */'].each do |line|
      assert_empty check("#{line}\n"), line
    end
  end

  test 'a case without topicClues is left alone' do
    assert_empty check("# quest:a\n", deduction: { 'quests' => {} })
  end
end
