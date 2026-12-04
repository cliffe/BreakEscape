require 'test_helper'
require_relative '../../scripts/validate_scenario'

module BreakEscape
  # The validator cannot load the Rails concerns that hold the deduction, doom and lure lists, so
  # scripts/validate_scenario.rb derives the server-owned global set and the server-completed-only
  # task set itself (scenario_server_owned_globals, scenario_server_completed_only_tasks). Game
  # derives the same two sets at run time. This asserts they agree on every deployed scenario and
  # every fixture scenario, so a spec the validator passes is one the server will honour.
  class ServerEvidenceDriftTest < ActiveSupport::TestCase
    ROOT = BreakEscape::Engine.root

    def deployed_files
      (Dir[ROOT.join('scenarios/*/scenario.json.erb').to_s] + Dir[ROOT.join('scenarios/*/scenario.json').to_s]).sort
    end

    def fixture_files
      Dir[ROOT.join('test/fixtures/**/*.json').to_s].sort
    end

    def load_scenario(file)
      text = File.read(file)
      JSON.parse(file.end_with?('.erb') ? BreakEscape::ScenarioBinding.render(text, {}) : text)
    rescue JSON::ParserError
      nil
    end

    # The set Game#server_owned_global_name? tests against, derived from scenario data alone.
    def game_union(data)
      names = BreakEscape::WearableModel.worn_globals(data)
      names += Array(data['importGlobals']).filter_map { |e| BreakEscape::CarryOver.import_name(e) }
      names += Game.credit_global_names_in(data)
      names += Game.deduction_global_names_in(data)
      names += Game.doom_global_names_in(data)
      names += Game.lure_global_names_in(data)
      names += Game::SERVER_OWNED_GLOBAL_NAMES
      names.map(&:to_s).to_set
    end

    def scenarios(files)
      files.filter_map do |f|
        data = load_scenario(f)
        [f, data] if data.is_a?(Hash) && data['rooms'].is_a?(Hash)
      end
    end

    def assert_no_drift(pairs)
      bad = []
      pairs.each do |file, data|
        name = file.sub("#{ROOT}/", '')
        owned = scenario_server_owned_globals(data)
        expected = game_union(data)
        bad << "#{name}: server-owned globals differ (validator only: #{(owned - expected).to_a.sort}, Game only: #{(expected - owned).to_a.sort})" if owned != expected

        tasks = scenario_server_completed_only_tasks(data)
        want = Game.completed_only_task_ids_in(data)
        bad << "#{name}: completed-only tasks differ (validator #{tasks}, Game #{want})" if tasks.sort != want.sort
      end
      assert_empty bad, bad.join("\n")
    end

    test 'the validator server-owned set equals the Game union on every deployed scenario' do
      pairs = scenarios(deployed_files)
      assert_operator pairs.size, :>, 100, 'expected to find the scenario corpus'
      assert_no_drift(pairs)
    end

    test 'the validator server-owned set equals the Game union on every fixture scenario' do
      pairs = scenarios(fixture_files)
      assert_operator pairs.size, :>=, 4, 'expected the fixture scenarios (doom, deduction, server_evidence)'
      assert_no_drift(pairs)
    end

    test 'the corpus exercises each source of server-owned names' do
      all = scenarios(deployed_files + fixture_files).map(&:last)
      assert(all.any? { |d| Game.credit_global_names_in(d).any? }, 'a creditOnPass scenario')
      assert(all.any? { |d| Game.deduction_global_names_in(d).any? }, 'a deduction scenario')
      assert(all.any? { |d| Game.doom_global_names_in(d).any? }, 'a doom scenario')
      assert(all.any? { |d| BreakEscape::WearableModel.worn_globals(d).any? }, 'a wearable scenario')
      assert(all.any? { |d| Array(d['importGlobals']).any? }, 'an importGlobals scenario')
    end
  end
end
