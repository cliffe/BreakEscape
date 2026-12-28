# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# T5 tide events: the validator's checks, the server-only twin and the hidden fix task (EH1 ruling 1), on the demo.
class ValidateTideEventsTest < ActiveSupport::TestCase
  PATH = BreakEscape::Engine.root.join('scenarios/test_tide_queue/scenario.json.erb')

  def demo
    JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
  end

  test 'the demo passes, and a scenario without the block is not checked' do
    assert_empty check_tide_events(demo)
    assert_empty check_tide_events({})
  end

  test 'errors: undeclared or non-false server-only global, marks out of order, unknown fixed, open fix aim, no deal' do
    d = demo
    d['globalVariables'].delete('tq_lights_cost')
    d['globalVariables']['tq_lights_due'] = true
    d['tideEvents']['marks'].reverse!
    d['tideEvents']['marks'][1]['fixed'] = 'nope'
    d['objectives'][1]['scored'] = true
    d['tideEvents']['pool'].pop
    text = check_tide_events(d).join("\n")
    ["'tq_lights_cost' is not declared", "'tq_lights_due' must be declared false", 'ascending order of peakRise',
     "fixed event 'nope'", 'scored', 'cannot fill the slots'].each { |s| assert_includes text, s }
  end

  def assert_error(data, text)
    errors = check_tide_events(data)
    assert errors.any? { |e| e.include?('ERROR') && e.include?(text) }, "no error with #{text.inspect} in #{errors.inspect}"
  end

  test 'a fix task needs its own scored false, not just the aim' do
    d = demo
    d['objectives'][1]['tasks'][0].delete('scored')
    assert_error d, "'tq_lights_fixed' needs its own \"scored\": false"
  end

  test 'a fix task aim needs an unlockCondition' do
    d = demo
    d['objectives'][1].delete('unlockCondition')
    assert_error d, "aim 'tq_aim_hidden' needs an unlockCondition"
  end

  test 'a fix task needs requireServerGlobal equal to its due' do
    [nil, 'tq_caller_due'].each do |value|
      d = demo
      d['objectives'][1]['tasks'][0]['requireServerGlobal'] = value
      assert_error d, "'tq_lights_fixed' needs \"requireServerGlobal\": \"tq_lights_due\""
    end
  end

  test 'a fix task that is not silent gets a warning, not an error' do
    d = demo
    assert_empty check_tide_events(d), 'the demo fix tasks are silent'
    d['objectives'][1]['tasks'][0].delete('silent')
    issues = check_tide_events(d)
    assert_equal 1, issues.size, issues.inspect
    assert_includes issues.first, 'WARNING'
    assert_includes issues.first, "'tq_lights_fixed' needs \"silent\": true"
  end

  test 'a missing fix task is one error, with no silent warning' do
    d = demo
    d['objectives'][1]['tasks'].shift
    issues = check_tide_events(d)
    assert_equal 1, issues.size, issues.inspect
    assert_includes issues.first, "fixedTask 'tq_lights_fixed' is not a task in objectives"
  end

  test 'every fixed event needs closedBy, in the schema too' do
    d = demo
    d['tideEvents']['fixed']['deep'].delete('closedBy')
    assert_error d, "fixed event 'deep' needs a closedBy"
    schema = JSON.parse(File.read(BreakEscape::Engine.root.join('scripts/scenario-schema.json')))
    assert_includes schema.dig('properties', 'tideEvents', 'properties', 'fixed', 'additionalProperties', 'required'), 'closedBy'
  end

  test 'a tide creature may not be a suspect or a rite member' do
    d = demo
    d['npcs'] = [{ 'id' => 'thing', 'tideCreature' => true }]
    d['rooms']['tq_cellar']['npcs'] = [{ 'id' => 'figure', 'tideCreature' => true }]
    assert_empty check_tide_events(d), 'an ordinary creature is fine'
    d['social'] = { 'deduction' => { 'suspects' => ['thing'], 'accusation' => { 'riteMembers' => { 'someone' => 'figure' } } } }
    assert_error d, "NPC 'thing' is a deduction suspect"
    assert_error d, "NPC 'figure' is a deduction suspect"
    d['social']['deduction'] = { 'suspects' => [{ 'id' => 's', 'npc' => 'thing' }] }
    assert_error d, "NPC 'thing' is a deduction suspect"
  end

  test 'lostTo must be declared false and differ from the due, warned and cost globals' do
    d = demo
    event = d['tideEvents']['pool'].first
    event['lostTo'] = 'tq_lost'
    assert_error d, "lostTo 'tq_lost' must be declared false"
    d['globalVariables']['tq_lost'] = true
    assert_error d, "lostTo 'tq_lost' must be declared false"
    d['globalVariables']['tq_lost'] = false
    assert_empty check_tide_events(d)
    %w[due warned cost].each do |key|
      event['lostTo'] = event.fetch(key)
      assert_error d, "must not be its #{key} global"
    end
  end

  test 'pool events warn when the drift does not pause in conversations' do
    [['vm'], nil].each do |value|
      d = demo
      value ? d['doom']['drift']['pauseIn'] = value : d['doom']['drift'].delete('pauseIn')
      assert check_tide_events(d).any? { |e| e.include?('WARNING') && e.include?('mid-talk') }, value.inspect
      d['tideEvents']['pool'] = []
      assert check_tide_events(d).none? { |e| e.include?('mid-talk') }
    end
  end

  test 'tide events need a doom drift' do
    d = demo
    d['doom'].delete('drift')
    assert_error d, "needs 'doom.drift'"
  end

  test 'DL33 accepts a tide due as a task key, with and without a case' do
    d = demo
    assert_includes ValidateSocial::Deduction.no_case_server_globals(d), 'tq_lights_due'
    assert_equal Set['tq_caller_cost', 'tq_caller_due', 'tq_deep_due', 'tq_lights_cost', 'tq_lights_due'],
                 ValidateSocial::Deduction.tide_server_globals(d)
    d.delete('doom')
    assert_empty ValidateSocial::Deduction.tide_server_globals(d)
  end

  test 'the validator server-owned set has every pool due and cost and the fixed due, as Game does' do
    data = demo
    owned = scenario_server_owned_globals(data)
    %w[tq_lights_due tq_lights_cost tq_caller_due tq_caller_cost tq_deep_due].each { |n| assert_includes owned, n }
    refute_includes owned, 'tq_lights_warned'
    game = BreakEscape::Game.new(scenario_data: data.deep_dup, player_state: {})
    game.send(:prepare_scenario_data!)
    game.send(:initialize_player_state)
    assert_equal owned, game.client_unwritable_global_names.map(&:to_s).to_set
  end

  test 'opt-in keys: well-formed ones pass, bad ones are errors' do
    d = demo
    npc = { 'id' => 'tq_someone' }
    d['npcs'] = Array(d['npcs']) + [npc]
    d['globalVariables'].merge!('tq_cause' => false, 'tq_start' => false)
    d['social'] = { 'deduction' => { 'quests' => { 's1' => {} } } }
    d['tideEvents'].merge!('bringForward' => [{ 'when' => 'pq_s1_helped', 'cause' => 'tq_cause' }],
                           'holdSeconds' => 5, 'graceCapSeconds' => 0, 'fromGlobal' => 'tq_start')
    d['tideEvents']['pool'][0]['graceNpc'] = 'tq_someone'
    assert_empty check_tide_events(d)

    d['tideEvents'].merge!('holdSeconds' => -1, 'graceCapSeconds' => '9', 'fromGlobal' => 'nope',
                           'bringForward' => [{ 'when' => 'pq_s2_helped', 'cause' => 'undeclared' }, { 'when' => 'x' }])
    d['tideEvents']['pool'][0]['graceNpc'] = 'nobody'
    ["'tideEvents.holdSeconds'", "'tideEvents.graceCapSeconds'", "'tideEvents.fromGlobal'", "'pq_s2_helped' is neither",
     'needs "when" and "cause"', "graceNpc 'nobody'", "'undeclared' is not declared"].each { |t| assert_error d, t }
  end

  test 'questConfirm: shape errors, and a warning for a quest suspect with no kept branch' do
    root = BreakEscape::Engine.root.to_s
    data = lambda do |setting, quest = { 'item' => 'pq_stick' }|
      { 'social' => { 'deduction' => { 'roleSets' => { 'rules' => { 'questConfirm' => setting } },
                                       'quests' => { 'ded_pq_ross' => quest } } },
        'npcs' => [{ 'id' => 'ded_pq_ross', 'storyPath' => 'scenarios/test_feed_read_quest/ink/ded_pq_ross.json' }] }
    end
    assert_empty check_quest_confirm({}, root)
    ['yes', { 'body' => 'b' }, { 'body' => 'b', 'confirm' => 'c', 'cancel' => 'n', 'role' => 'x' }].each do |bad|
      assert_includes check_quest_confirm(data.call(bad), root).join, 'ERROR'
    end
    warning = check_quest_confirm(data.call('vouch'), root)
    assert_equal 1, warning.size
    assert_includes warning[0], 'no "kept" branch'
    # A quest with no item is handed in by word: the client shows no popup, so it needs no kept branch
    [{}, { 'item' => '' }].each { |quest| assert_empty check_quest_confirm(data.call('vouch', quest), root), quest.inspect }
  end

  test 'questConfirm in a topic-clue case: read from topicClues, with item and relic quests needing a kept branch' do
    root = BreakEscape::Engine.root.to_s
    data = lambda do |setting, quest = { 'item' => 'pq_stick' }|
      { 'social' => { 'deduction' => { 'topicClues' => { 'questConfirm' => setting },
                                       'quests' => { 'ded_pq_ross' => quest } } },
        'npcs' => [{ 'id' => 'ded_pq_ross', 'storyPath' => 'scenarios/test_feed_read_quest/ink/ded_pq_ross.json' }] }
    end
    ['yes', { 'body' => 'b' }].each do |bad|
      assert_includes check_quest_confirm(data.call(bad), root).join, "ERROR: 'topicClues.questConfirm'", bad.inspect
    end
    [{ 'item' => 'pq_stick' }, { 'relic' => true }].each do |quest|
      warning = check_quest_confirm(data.call('vouch', quest), root)
      assert_equal 1, warning.size, quest.inspect
      assert_includes warning[0], 'no "kept" branch'
    end
    assert_empty check_quest_confirm(data.call('vouch', {}), root)
    given = { 'relic' => true, 'handOver' => 'Give it back?' }
    assert(check_quest_confirm(data.call('vouch', given), root).none? { |i| i.include?('handOver') })
    off = check_quest_confirm(data.call({ 'body' => 'b', 'confirm' => 'c', 'cancel' => 'n', 'heading' => '' }, given), root)
    assert_includes off.join, 'topicClues.questConfirm is off or its text has no <give>'
  end

  test 'quest handOver: plain text on a quest with an item, shown only where the popup says <give>' do
    root = BreakEscape::Engine.root.to_s
    data = lambda do |setting, quest|
      rules = setting.nil? ? {} : { 'questConfirm' => setting }
      { 'social' => { 'deduction' => { 'roleSets' => { 'rules' => rules }, 'quests' => { 'ded_pq_ross' => quest } } },
        'npcs' => [{ 'id' => 'ded_pq_ross', 'storyPath' => 'scenarios/test_feed_read_quest/ink/ded_pq_ross.json' }] }
    end
    good = { 'item' => 'pq_stick', 'handOver' => 'Give Ross his stick back?' }
    own = { 'body' => '<give> Sure?', 'confirm' => 'Yes', 'cancel' => 'No', 'heading' => '' }
    ['vouch', own, own.except('heading')].each do |setting|
      assert(check_quest_confirm(data.call(setting, good), root).none? { |i| i.include?('handOver') }, setting.inspect)
    end
    ['', 7, 'x' * 81, 'Give <b>Ross</b>?'].each do |bad|
      assert_includes check_quest_confirm(data.call('vouch', good.merge('handOver' => bad)), root).join, 'ERROR', bad.inspect
    end
    [[nil, good], [own.merge('body' => 'Sure?'), good], ['vouch', good.except('item')]].each do |setting, quest|
      issues = check_quest_confirm(data.call(setting, quest), root).select { |i| i.include?('handOver') }
      assert_equal 1, issues.size, [setting, quest].inspect
      assert_includes issues[0], 'WARNING'
    end
  end
end
