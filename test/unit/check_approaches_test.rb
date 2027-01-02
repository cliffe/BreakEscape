# frozen_string_literal: true

# Tests for check_approaches.rb. Plain Ruby, no Rails: ruby test/unit/check_approaches_test.rb
# Each test starts from references/example.yml, changes one thing, and runs the checker on a copy.
require 'minitest/autorun'
require 'open3'
require 'tmpdir'
require 'yaml'

class CheckApproachesTest < Minitest::Test
  SCRIPT = File.expand_path('../../.claude/skills/mission-approach-variety/scripts/check_approaches.rb', __dir__)
  EXAMPLE = File.expand_path('../../.claude/skills/mission-approach-variety/references/example.yml', __dir__)

  def example
    YAML.safe_load(File.read(EXAMPLE))
  end

  def quest(data, person)
    data['quests'].find { |entry| entry['person'] == person }
  end

  def run_checker(data)
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'approaches.yml')
      File.write(path, data.is_a?(String) ? data : YAML.dump(data))
      out, status = Open3.capture2e('ruby', SCRIPT, path)
      [out, status.exitstatus]
    end
  end

  def assert_refused(data, message)
    out, code = run_checker(data)
    assert_equal 1, code, out
    assert_includes out, message
  end

  def test_the_example_passes_and_prints_the_role_table
    out, code = run_checker(File.read(EXAMPLE))
    assert_equal 0, code, out
    assert_includes out, 'tools it can earn'
    assert_match(/^Technician\s+hack\s+locks, phish, rfid$/, out)
  end

  def test_without_quests_the_output_is_unchanged
    data = example
    data.delete('quests')
    data.delete('finds')
    data.delete('favours')
    data.delete('influence')
    data.delete('features')
    out, code = run_checker(data)
    assert_equal 0, code, out
    refute_includes out, 'tools it can earn'
    assert_equal "0 errors, 0 warnings\n", out.lines.last
  end

  def test_features_not_covered_yet_are_a_warning_only
    out, code = run_checker(example)
    assert_equal 0, code, out
    line = out.lines.find { |l| l.include?('features: not yet covered:') }
    assert line, out
    ids = line.split('covered:').last.delete('.').split(',').map(&:strip)
    assert_includes ids, 'S2'
    example['features'].each_key { |id| refute_includes ids, id }
  end

  def test_an_unknown_feature_id_is_refused
    data = example
    data['features']['Z99'] = 'used'
    assert_refused data, 'features: unknown id Z99'
  end

  def test_a_feature_left_out_needs_a_reason
    data = example
    data['features']['A13'] = ' '
    assert_refused data, 'features / A13: say used, planned, or why it\'s left out.'
  end

  def test_features_must_be_a_map
    data = example
    data['features'] = %w[D1 D3]
    assert_refused data, 'features must be a map'
  end

  def test_a_tool_may_work_on_everyone
    data = example
    data['suspects'].each_value { |ways| ways['hack'] = { 'result' => 'yes', 'gives' => ['interests'] } }
    out, = run_checker(data)
    refute_match(/^(ERROR|WARN)\s+hack:/, out)
  end

  def test_a_role_whose_starting_tools_reach_too_few
    data = example
    data['suspects'].each do |who, ways|
      next if %w[ash bram].include?(who)

      ways['phish'] = { 'result' => 'no', 'why' => 'Careful', 'tell' => 'Says so', 'refusal' => 'No thanks' }
    end
    data['suspects']['ash']['phish'] = { 'result' => 'no', 'why' => 'Careful', 'tell' => 'Says so', 'refusal' => 'No thanks' }
    assert_refused(data, 'Con artist: the starting tools reach only 1 of 4; at least 2 needed')
  end

  def test_a_suspect_without_a_quest
    data = example
    data['quests'].reject! { |entry| entry['person'] == 'cole' }
    assert_refused data, 'cole: every suspect needs exactly one quest (has 0)'
  end

  def test_a_suspect_with_two_quests
    data = example
    data['quests'] << quest(data, 'ash').merge('kind' => 'skill', 'errand' => 'Tune the radio.')
    assert_refused data, 'ash: every suspect needs exactly one quest (has 2)'
  end

  def test_a_reward_no_role_starts_with
    data = example
    quest(data, 'ash')['reward'] = 'bluetooth'
    assert_refused data, 'ash: the reward bluetooth is not a tool any role starts with'
  end

  def test_missing_told_has_it_and_held_as
    data = example
    quest(data, 'bram').delete('told')
    quest(data, 'bram').delete('has_it')
    quest(data, 'cole')['held_as'] = ''
    out, = run_checker(data)
    assert_includes out, "bram: the quest needs 'told'"
    assert_includes out, 'bram: say what a role that already has hack gets instead'
    assert_includes out, "cole: the quest needs 'held_as'"
  end

  def test_a_token_quest_needs_no_has_it
    out, = run_checker(File.read(EXAMPLE))
    refute_includes out, 'dara: say what'
  end

  def test_a_tool_from_two_people
    data = example
    quest(data, 'eryl')['reward'] = 'phish'
    assert_refused data, 'phish: given by 2 people; no reward is given by two people in one mission'
  end

  def test_a_hidden_enemy_needs_all_three_fields_on_each_suspects_quest
    %w[helps_enemy risk_line if_guilty].each do |key|
      data = example
      quest(data, 'cole').delete(key)
      assert_refused data, "cole: with a hidden enemy, the quest needs '#{key}'"
    end
  end

  def test_someone_who_is_not_a_suspect_needs_none_of_them
    data = example
    %w[helps_enemy risk_line].each { |key| quest(data, 'eryl').delete(key) }
    out, code = run_checker(data)
    assert_equal 0, code, out
  end

  def test_two_quests_serving_the_same_part_of_the_plan
    data = example
    quest(data, 'eryl')['helps_enemy'] = "#{quest(data, 'ash')['helps_enemy'].upcase}!"
    assert_refused data, '2 quests have the same helps_enemy'
  end

  def test_without_a_hidden_enemy_the_fields_are_optional
    data = example
    data.delete('hidden_enemy')
    data['quests'].each { |entry| %w[helps_enemy risk_line if_guilty].each { |key| entry.delete(key) } }
    out, code = run_checker(data)
    assert_equal 0, code, out
  end

  def test_without_a_hidden_enemy_repeated_parts_are_allowed
    data = example
    data.delete('hidden_enemy')
    data['quests'].each { |entry| entry['helps_enemy'] = 'The same' }
    out, code = run_checker(data)
    assert_equal 0, code, out
  end

  def test_a_kind_used_three_times
    data = example
    %w[bram cole].each { |who| quest(data, who)['kind'] = 'fix' }
    assert_refused data, 'fix: used by 3 quests'
  end

  def test_too_few_kinds_across_five_quests
    data = example
    quest(data, 'ash')['kind'] = 'fetch'
    quest(data, 'bram')['kind'] = 'find_out'
    assert_refused data, 'Only 3 kinds of quest across 5 quests'
  end

  def test_an_unknown_kind
    data = example
    quest(data, 'ash')['kind'] = 'escort'
    assert_refused data, "ash: unknown kind 'escort'"
  end

  def test_two_quests_the_same_errand
    data = example
    quest(data, 'eryl')['errand'] = quest(data, 'bram')['errand']
    assert_refused data, 'Two quests are the same errand'
  end

  def test_food_is_a_reward_that_every_role_can_use
    data = example
    eryl = quest(data, 'eryl')
    eryl['reward'] = 'food'
    eryl.delete('has_it')
    out, = run_checker(data)
    refute_match(/^ERROR.*eryl/i, out)
    refute_includes out, 'the reward food is not'
  end

  def test_two_people_giving_food
    data = example
    quest(data, 'eryl')['reward'] = 'food'
    quest(data, 'bram')['reward'] = 'food'
    assert_refused data, 'food: given by 2 people; no reward is given by two people in one mission'
  end

  def test_two_token_quests_and_two_token_finds
    data = example
    quest(data, 'eryl')['reward'] = 'tokens'
    data['finds'] << { 'what' => 'Another file', 'where' => 'A laptop', 'reward' => 'tokens' }
    out, = run_checker(data)
    assert_includes out, '2 quests give tokens; at most 1'
    assert_includes out, '2 finds give tokens; at most 1'
  end

  def test_a_find_needs_where
    data = example
    data['finds'].first.delete('where')
    assert_refused data, "A file of tokens: the find needs 'where'"
  end

  def test_a_quest_that_mentions_guilt
    data = example
    quest(data, 'ash')['held_as'] = 'Took them from the cultist meeting.'
    assert_refused data, 'the table must say nothing about guilt'
  end

  def test_a_reward_every_role_starts_with
    data = example
    data['kits'].each_value { |kit| kit << 'phish' unless kit.include?('phish') }
    assert_refused data, 'cole: every role starts with phish, so it opens nothing new'
  end

  def test_a_quest_with_nothing_at_stake_or_nothing_later
    data = example
    %w[stake stake_how later].each { |key| quest(data, 'ash').delete(key) }
    out, code = run_checker(data)
    assert_equal 0, code, out
    assert_includes out, 'WARN   ash: nothing is at stake in this quest'
    assert_includes out, 'WARN   ash: say what the quest leads to'
  end

  def test_an_unknown_stake_and_a_stake_without_how
    data = example
    quest(data, 'ash')['stake'] = 'money'
    quest(data, 'bram').delete('stake_how')
    assert_refused(data, "ash: unknown stake 'money'")
    assert_refused(data, 'bram: say how the stake shows')
  end

  def test_mostly_doubt_is_not_enough
    data = example
    %w[ash bram cole dara].each { |who| quest(data, who)['stake'] = 'doubt' }
    assert_refused(data, 'Only 1 of 5 quests have something in the way')
  end

  def test_a_suspects_reward_must_work_on_others
    data = example
    data['suspects']['bram']['locks'] = { 'result' => 'no', 'why' => 'None', 'tell' => 'None', 'refusal' => 'None' }
    assert_refused(data, 'ash: the reward locks works on 1 of the other suspects')
  end

  def test_fewer_than_two_or_more_than_three_favours_is_a_warning
    data = example
    data['favours'] = data['favours'].first(1)
    out, code = run_checker(data)
    assert_equal 0, code, out
    assert_includes out, 'WARN   1 favours; two or three is about right.'

    data['favours'] = %w[ash bram cole dara].map { |who| { 'person' => who, 'want' => 'x', 'gift' => "gift #{who}" } }
    out, code = run_checker(data)
    assert_equal 0, code, out
    assert_includes out, 'WARN   4 favours'
  end

  def test_favour_mistakes
    data = example
    data['favours'][0].delete('want')
    data['favours'][1]['gift'] = data['favours'][0]['gift']
    data['favours'] << { 'person' => 'eryl', 'want' => 'x', 'gift' => 'y' }
    out, code = run_checker(data)
    assert_equal 1, code, out
    assert_includes out, "the favour needs 'want'"
    assert_includes out, 'the gift of 2 favours'
    assert_includes out, 'eryl: only a suspect has a favour.'
  end

  def test_a_missing_con_or_rapport_line_is_a_warning
    data = example
    data['influence']['ash'].delete('con')
    data['influence'].delete('bram')
    out, code = run_checker(data)
    assert_equal 0, code, out
    assert_includes out, 'WARN   ash: no con line'
    assert_includes out, 'WARN   bram: no con line'
    assert_includes out, 'WARN   bram: no rapport line'
    refute_includes out, 'ash: no rapport line'
  end
end
