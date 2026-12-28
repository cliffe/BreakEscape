# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_scenario'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_social/deduction'

# DL63 (scripts/validate_social/deduction.rb): a global the server writes for the case reaches an NPC's ink only when
# the scenario's globalVariables lists it (npc-conversation-state.js isGlobalVariable). The fixture is
# scenarios/test_topic_clues, which lists every server name its inks read; each test takes one out.
class ValidateInkServerGlobalsTest < ActiveSupport::TestCase
  DED = ValidateSocial::Deduction
  Ctx = Struct.new(:json, :own_globals, :repo_root, :scenario_dir, :all_globals, :import_names)
  ROOT = File.expand_path('../..', __dir__)
  SCENARIO = render_erb_to_json(File.join(ROOT, 'scenarios/test_topic_clues/scenario.json.erb')).freeze

  def scenario
    Marshal.load(Marshal.dump(SCENARIO))
  end

  def dl63(json, root = ROOT)
    DED.check(Ctx.new(json, json['globalVariables'], root, nil, json['globalVariables'], [])).grep(/DL63:/)
  end

  def errors(json, root = ROOT)
    dl63(json, root).select { |i| ValidateSocial.error?(i) }
  end

  test 'the test scenario lists every server name its inks read' do
    assert_empty dl63(scenario)
  end

  test 'a missing relic wants name is an error naming the file, the harm and the line to add' do
    j = scenario
    j['globalVariables'].delete('pq_cole_wants')
    found = errors(j)
    assert_equal 1, found.size, dl63(j).join("\n")
    assert_includes found.first, 'ink tc_cole.ink reads'
    assert_not_includes found.first, 'scenarios/'
    assert_includes found.first, 'pq_cole_wants'
    assert_match(/Nothing comes to mind/, found.first)
    assert_includes found.first, '"pq_cole_wants": ""'
  end

  test 'a missing story mark name is an error' do
    j = scenario
    j['globalVariables'].delete('tc_mark_eve')
    found = errors(j)
    assert_equal 1, found.size, dl63(j).join("\n")
    assert_includes found.first, 'tc_eve.ink'
    assert_includes found.first, '"tc_mark_eve": false'
    assert_match(/never unlock/, found.first)
  end

  test 'without topicClues a missing server name is a warning only' do
    j = scenario
    j['social']['deduction'].delete('topicClues')
    j['globalVariables'].delete('pq_cole_handed')
    found = dl63(j)
    assert_equal 1, found.size, found.join("\n")
    assert_not ValidateSocial.error?(found.first)
    assert_includes found.first, 'pq_cole_handed'
  end

  test 'a name ink only mentions in a comment gives no message' do
    Dir.mktmpdir do |dir|
      j = scenario
      j['globalVariables'].delete('tc_mark_eve')
      eve = ValidateSocial.npc_records(j).find { |n| n['id'] == 'eve' }
      eve['storyPath'] = 'eve.json'
      File.write(File.join(dir, 'eve.ink'), "// tc_mark_eve comes from the server\n/* tc_mark_eve */\nHello.\n-> END\n")
      assert_empty dl63(j, dir)
      File.write(File.join(dir, 'eve.ink'), "VAR tc_mark_eve = false\nHello.\n-> END\n")
      assert_equal 1, errors(j, dir).size
    end
  end

  test 'every tc_ name the server writes is covered, tc_open_ included' do
    Dir.mktmpdir do |dir|
      j = scenario
      j['globalVariables'].delete('tc_open_eve')
      ValidateSocial.npc_records(j).find { |n| n['id'] == 'eve' }['storyPath'] = 'eve.json'
      File.write(File.join(dir, 'eve.ink'), "VAR tc_open_eve = false\nHello.\n-> END\n")
      found = errors(j, dir)
      assert_equal 1, found.size, dl63(j, dir).join("\n")
      assert_includes found.first, '"tc_open_eve": false'
    end
  end

  test 'a message prints no ink line and no ink value' do
    Dir.mktmpdir do |dir|
      j = scenario
      j['globalVariables'].delete('pq_cole_wants')
      j['globalVariables'].delete('tc_held_cole')
      ValidateSocial.npc_records(j).find { |n| n['id'] == 'cole' }['storyPath'] = 'sub/cole.json'
      FileUtils.mkdir_p(File.join(dir, 'sub'))
      File.write(File.join(dir, 'sub/cole.ink'), "VAR pq_cole_wants = \"zz_secret_clue\"\nVAR tc_held_cole = 7\n" \
                                                 "{pq_cole_wants == \"zz_other_secret\": The answer is here.}\n-> END\n")
      found = errors(j, dir)
      assert_equal 2, found.size, dl63(j, dir).join("\n")
      found.each do |m|
        ['zz_secret_clue', 'zz_other_secret', 'is here', 'sub/', 'VAR', '== '].each { |bad| assert_not_includes m, bad }
        assert_no_match(/\b7\b/, m)
      end
      assert(found.any? { |m| m.include?('"pq_cole_wants": ""') })
      assert(found.any? { |m| m.include?('"tc_held_cole": 0') })
    end
  end

  test 'a name no ink reads gives no message' do
    j = scenario
    j['globalVariables'].delete('pq_cole_revealed')
    assert_empty dl63(j)
  end
end
