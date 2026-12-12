# frozen_string_literal: true

require 'test_helper'
require 'json'
require 'set'

module BreakEscape
  # The mission-ending convention: before the debrief or credits the player is warned that optional
  # objectives are still open and can carry on playing (systems/ending-check.js confirmEnding). Two
  # engine paths end the mission without that warning:
  #
  #  - F1: skipTask (objectives-manager.js) calls handleMissionConcluded straight from the skip
  #    answer, so a `skipTask` eventMapping or a `#skip_task:<id>` ink tag that settles the last
  #    task of a missionConclusion aim would roll the credits with no warning.
  #  - F2: a server credit (a door gate's creditOnPass.completeTask) that completes a conclusion
  #    task, or a concludeRequires gate task, concludes the mission on the server inside a sync or
  #    unlock; the client can only show the ending afterwards (applyServerMissionConcluded).
  #
  # The engine paths stay as they are; this test fails if a scenario starts to use them, so the bypass
  # cannot come back unnoticed. A concluding task must be completed by the player through completeTask,
  # which asks first. The F1 rule, per missionConclusion aim (optional tasks never count, the server
  # ignores them while a required one exists):
  #
  #  - the concluding task is the LAST REQUIRED task of the aim. A skip must never name it.
  #  - a skip of any EARLIER required task is allowed only when it is listed in EARLY_SKIPS_ALLOWED
  #    with the reason the concluding task cannot already be done when the skip lands. Skipping a task
  #    after the concluding one is complete settles the aim from the skip answer (skipTask calls
  #    handleMissionConcluded), which is the same bypass, and the order is runtime, not visible here.
  #    So a skip that leaves "every other required task done before the concluding task" must be
  #    argued case by case; m03 has one, pinned in its own test below.
  class ScenarioEndingBypassTest < ActiveSupport::TestCase
    ROOT = BreakEscape::Engine.root
    SKIP_TAG = /#\s*skip_task\s*:\s*([\w-]+)/

    def scenario_files
      (Dir[ROOT.join('scenarios/*/scenario.json.erb').to_s] + Dir[ROOT.join('scenarios/*/scenario.json').to_s]).sort
    end

    def render_scenario(f)
      text = File.read(f)
      JSON.parse(f.end_with?('.erb') ? BreakEscape::ScenarioBinding.render(text, {}) : text)
    end

    def walk(obj, path = [], &blk)
      blk.call(obj, path)
      case obj
      when Hash then obj.each { |k, v| walk(v, path + [k], &blk) }
      when Array then obj.each_with_index { |v, i| walk(v, path + [i], &blk) }
      end
    end

    def conclusion_task_ids(scenario)
      Array(scenario['objectives']).select { |a| a.is_a?(Hash) && a['missionConclusion'] }
                                   .flat_map { |a| Array(a['tasks']).map { |t| t['taskId'] } }.compact.to_set
    end

    # Skips that settle a task before the concluding one, with why they cannot end the mission early.
    # Keyed "<scenario dir>:<task id>".
    EARLY_SKIPS_ALLOWED = {
      'm03_ghost_in_the_machine:victoria_choice_made' =>
        'the debrief (which sets debrief_played, the only thing that completes hear_debrief) is launched by ' \
        'victoria_choice_made, and the skip mapping needs victoria_choice_made !== true',
      # Probe copy of m03: same aims and ink, and its skip comes only from the shared #skip_task tag.
      'test_m03_phase2_probe:victoria_choice_made' =>
        'a copy of m03 aims and ink; the tag runs in the call that sets victoria_choice_made and so launches the debrief'
    }.freeze

    def required_conclusion_tasks(aim)
      Array(aim['tasks']).reject { |t| t['optional'] }
    end

    def conclusion_aims(scenario)
      Array(scenario['objectives']).select { |a| a.is_a?(Hash) && a['missionConclusion'] }
    end

    # The LAST REQUIRED task of each conclusion aim: settling it settles the aim, which concludes the mission.
    def last_conclusion_task_ids(scenario)
      conclusion_aims(scenario).map { |a| required_conclusion_tasks(a).last&.dig('taskId') }.compact.to_set
    end

    # Required tasks of a conclusion aim that sit before the concluding one.
    def early_conclusion_task_ids(scenario)
      conclusion_aims(scenario).flat_map { |a| required_conclusion_tasks(a)[0...-1].map { |t| t['taskId'] } }.compact.to_set
    end

    def gate_task_ids(scenario)
      Array(scenario['objectives']).select { |a| a.is_a?(Hash) && a['missionConclusion'] }.flat_map do |a|
        req = a['concludeRequires']
        req.is_a?(Hash) ? Array(req['tasksCompleted']) : []
      end.to_set
    end

    # The .ink sources a scenario's NPCs and phones play, plus their neighbours (INCLUDEd files).
    def ink_sources(scenario_file, scenario)
      dirs = Set[File.join(File.dirname(scenario_file), 'ink')]
      walk(scenario) do |o, _|
        next unless o.is_a?(Hash) && o['storyPath'].is_a?(String)

        dirs << File.dirname(ROOT.join(o['storyPath']).to_s)
      end
      dirs.flat_map { |d| Dir[File.join(d, '**/*.ink')] }.uniq
    end

    # [task id, where] for every skip in the scenario's mappings and ink.
    def skips(scenario_file, scenario)
      found = []
      walk(scenario) do |o, path|
        next unless o.is_a?(Hash) && o.key?('skipTask')

        Array(o['skipTask']).each { |t| found << [t, path.join('.')] }
      end
      ink_sources(scenario_file, scenario).each do |ink|
        File.foreach(ink).with_index(1) do |line, n|
          line.scan(SKIP_TAG) { |(id)| found << [id, "#{ink.sub("#{ROOT}/", '')}:#{n}"] }
        end
      end
      found
    end

    # [task id, where] for every server credit that completes a task.
    def credits(scenario)
      found = []
      walk(scenario) do |o, path|
        next unless o.is_a?(Hash) && o['creditOnPass'].is_a?(Hash)

        o['creditOnPass'].each do |pass, c|
          next unless c.is_a?(Hash)

          Array(c['completeTask']).each { |t| found << [t, "#{path.join('.')}.creditOnPass.#{pass}"] }
        end
      end
      found
    end

    test 'no skip can end a mission early: never the concluding task, earlier ones only when argued (F1)' do
      files = scenario_files
      assert_operator files.size, :>, 100, 'expected to find the scenario corpus'
      last_bad = []
      early_bad = []
      files.each do |f|
        s = render_scenario(f)
        last = last_conclusion_task_ids(s)
        early = early_conclusion_task_ids(s)
        dir = File.basename(File.dirname(f))
        rel = f.sub("#{ROOT}/", '')
        skips(f, s).each do |id, where|
          last_bad << "#{rel}: #{id} at #{where}" if last.include?(id)
          early_bad << "#{rel}: #{id} at #{where}" if early.include?(id) && !EARLY_SKIPS_ALLOWED.key?("#{dir}:#{id}")
        end
      end
      assert_empty last_bad, "Skipping the last required task of a missionConclusion aim ends the mission with no optional-objectives warning (objectives-manager.js skipTask). Complete it through the player instead:\n#{last_bad.join("\n")}"
      assert_empty early_bad, "Skipping an earlier required task of a missionConclusion aim is only safe if the concluding task cannot already be done when the skip lands (a late skip settles the aim from the skip answer, with no warning). Argue it in EARLY_SKIPS_ALLOWED:\n#{early_bad.join("\n")}"
    end

    test 'the allowed early skips still name a real, non-concluding required task' do
      EARLY_SKIPS_ALLOWED.each_key do |key|
        dir, id = key.split(':')
        s = render_scenario(ROOT.join("scenarios/#{dir}/scenario.json.erb").to_s)
        assert_includes early_conclusion_task_ids(s), id, "#{key} is no longer an early required task of a conclusion aim; drop it from EARLY_SKIPS_ALLOWED"
      end
    end

    # m03's early skip is safe only because hear_debrief stays the last required task of the conclusion
    # aim and only completes after the debrief, which victoria_choice_made launches.
    %w[m03_ghost_in_the_machine test_m03_phase2_probe].each do |dir|
      test "#{dir}: hear_debrief is the last, required task and completes only after the debrief" do
        assert_m03_skip_safety(dir)
      end
    end

    def assert_m03_skip_safety(dir)
      f = ROOT.join("scenarios/#{dir}/scenario.json.erb").to_s
      s = render_scenario(f)
      aim = conclusion_aims(s).first
      assert aim, 'm03 has a missionConclusion aim'
      tasks = Array(aim['tasks'])
      assert_equal 'hear_debrief', tasks.last['taskId'], 'hear_debrief must stay the last task of the conclusion aim'
      refute tasks.last['optional'], 'hear_debrief must stay required'
      assert_equal 'hear_debrief', required_conclusion_tasks(aim).last['taskId']
      completes = []
      walk(s) { |o, path| completes << [o, path.join('.')] if o.is_a?(Hash) && Array(o['completeTask']).include?('hear_debrief') }
      refute_empty completes, 'something must complete hear_debrief'
      completes.each do |m, where|
        assert_match(/debrief_played\s*===\s*true/, m['condition'].to_s, "hear_debrief completes without debrief_played at #{where}")
      end
      guarded = []
      walk(s) do |o, _|
        guarded << o if o.is_a?(Hash) && Array(o['skipTask']).include?('victoria_choice_made') && o['eventPattern'] != 'game_loaded'
      end
      refute_empty guarded if dir == 'm03_ghost_in_the_machine'
      guarded.each { |m| assert_match(/victoria_choice_made\s*!==\s*true/, m['condition'].to_s, 'the m03 skip mapping must stop once the debrief has been launched') }
      launch = []
      walk(s) { |o, _| launch << o if o.is_a?(Hash) && o['eventPattern'] == 'global_variable_changed:victoria_choice_made' }
      refute_empty launch, 'victoria_choice_made must still launch the debrief'
    end

    test 'no server credit completes a mission conclusion or concludeRequires task (F2)' do
      bad = scenario_files.flat_map do |f|
        s = render_scenario(f)
        watched = conclusion_task_ids(s) | gate_task_ids(s)
        credits(s).select { |id, _| watched.include?(id) }.map { |id, where| "#{f.sub("#{ROOT}/", '')}: #{id} at #{where}" }
      end
      assert_empty bad, "A creditOnPass completeTask on a conclusion or gate task concludes the mission on the server with no warning first:\n#{bad.join("\n")}"
    end

    # The detectors themselves, on a hand-built scenario, so an empty corpus result means "none"
    # and not "the walk found nothing".
    test 'the last-required rule ignores optional tasks and the early set excludes the last' do
      aim = { 'missionConclusion' => true, 'tasks' => [{ 'taskId' => 'a' }, { 'taskId' => 'b' }, { 'taskId' => 'c', 'optional' => true }] }
      s = { 'objectives' => [aim] }
      assert_equal Set['b'], last_conclusion_task_ids(s)
      assert_equal Set['a'], early_conclusion_task_ids(s)
    end

    test 'the detectors find a skip and a credit on a conclusion task' do
      s = {
        'objectives' => [
          { 'aimId' => 'end', 'missionConclusion' => true, 'tasks' => [{ 'taskId' => 'debrief' }],
            'concludeRequires' => { 'tasksCompleted' => ['flag_1'] } },
          { 'aimId' => 'side', 'tasks' => [{ 'taskId' => 'chat' }] }
        ],
        'rooms' => {
          'r' => {
            'npcs' => [{ 'eventMappings' => [{ 'skipTask' => %w[chat debrief] }] }],
            'doors' => [{ 'gate' => { 'creditOnPass' => { 'viaPass' => { 'completeTask' => 'flag_1' } } } }]
          }
        }
      }
      assert_equal Set['debrief'], conclusion_task_ids(s)
      assert_equal Set['flag_1'], gate_task_ids(s)
      skipped = skips('/nonexistent/scenario.json', s).map(&:first)
      assert_includes skipped, 'debrief'
      assert_equal Set['debrief'], last_conclusion_task_ids(s)
      assert_equal ['flag_1'], credits(s).map(&:first)
      assert_equal %w[a-b c], "x #skip_task:a-b y\n# skip_task: c".scan(SKIP_TAG).flatten
    end
  end
end
