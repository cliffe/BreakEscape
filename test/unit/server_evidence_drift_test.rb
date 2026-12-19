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

    # The real Game: an unsaved row built from the scenario and run through the creation steps that
    # derive the server-owned names (prepare_scenario_data!, resolve_imported_globals with no player,
    # so no carry-over lookup, then initialize_player_state, which seeds every memo). The sets come
    # from Game#client_unwritable_global_names and #server_completed_only_task_ids, the methods the
    # server consults, so a change to how Game derives either shows here.
    def real_game(data)
      game = Game.new(scenario_data: data.deep_dup, player_state: {})
      game.send(:prepare_scenario_data!)
      game.send(:resolve_imported_globals)
      game.send(:initialize_player_state)
      game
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
        game = real_game(data)
        expected = game.client_unwritable_global_names.map(&:to_s).to_set
        bad << "#{name}: server-owned globals differ (validator only: #{(owned - expected).to_a.sort}, Game only: #{(expected - owned).to_a.sort})" if owned != expected

        tasks = scenario_server_completed_only_tasks(data)
        want = game.server_completed_only_task_ids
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

    # The import rule resolve_imported_globals applies: an entry needs a String `from`, an empty
    # `completed` names nothing, and a server-owned name is never imported (it stays server-owned
    # through SERVER_OWNED_GLOBAL_NAMES either way).
    test 'the validator imports exactly the entries Game imports' do
      data = {
        'startRoom' => 'r1',
        'rooms' => { 'r1' => { 'type' => 'room_office' } },
        'importGlobals' => [
          { 'from' => 'm06_follow_the_money', 'var' => 'assets_seized', 'default' => false },
          { 'from' => 'm06_follow_the_money', 'completed' => 'm06_completed' },
          { 'from' => 'm06_follow_the_money', 'completed' => '' },
          { 'from' => 'm05_x', 'as' => 'se_captures', 'default' => 0 },
          { 'as' => 'no_from_name', 'default' => false },
          { 'from' => 7, 'as' => 'numeric_from', 'default' => false },
          { 'from' => 'm06_follow_the_money', 'var' => 'kept', 'as' => 'renamed', 'default' => 'x' }
        ]
      }
      owned = scenario_server_owned_globals(data)
      game = real_game(data)
      assert_equal game.client_unwritable_global_names.map(&:to_s).to_set, owned
      assert_includes owned, 'm06_assets_seized'
      assert_includes owned, 'm06_completed'
      assert_includes owned, 'renamed'
      refute_includes owned, ''
      refute_includes owned, 'no_from_name'
      refute_includes owned, 'numeric_from'
    end

    test 'the corpus exercises each source of server-owned names' do
      all = scenarios(deployed_files + fixture_files).map(&:last)
      assert(all.any? { |d| Game.credit_global_names_in(d).any? }, 'a creditOnPass scenario')
      assert(all.any? { |d| Game.deduction_global_names_in(d).any? }, 'a deduction scenario')
      assert(all.any? { |d| Game.doom_global_names_in(d).any? }, 'a doom scenario')
      assert(all.any? { |d| BreakEscape::WearableModel.worn_globals(d).any? }, 'a wearable scenario')
      assert(all.any? { |d| Array(d['importGlobals']).any? }, 'an importGlobals scenario')
      assert(all.any? { |d| Game.lure_global_names_in(d).any? }, 'a serverJudge lure scenario')
      assert(all.any? { |d| BreakEscape::HelpdeskModel.on_fail_global_names(d).any? }, 'a helpdesk onFailGlobal scenario')
    end

    test 'the validator lure names equal Game.lure_global_names_in, and the lure global is server-owned' do
      data = load_scenario(ROOT.join('test/fixtures/server_evidence/lure_scenario.json').to_s)
      assert_equal ['lure_landed'], Game.lure_global_names_in(data), 'only the serverJudge target counts'
      assert_equal Game.lure_global_names_in(data), validator_lure_global_names(data)
      assert_includes scenario_server_owned_globals(data), 'lure_landed'
      refute_includes scenario_server_owned_globals(data), 'plain_note'
    end

    test 'a helpdesk onFailGlobal is server-owned on both sides, and a desk without one adds nothing' do
      data = load_scenario(ROOT.join('test/fixtures/server_evidence/helpdesk_on_fail_scenario.json').to_s)
      assert_equal ['it_desk_burned'], BreakEscape::HelpdeskModel.on_fail_global_names(data)
      owned = scenario_server_owned_globals(data)
      assert_includes owned, 'it_desk_burned'
      refute_includes owned, 'plain_note'
      game = real_game(data)
      assert_includes game.client_unwritable_global_names.map(&:to_s), 'it_desk_burned'
      assert_equal game.client_unwritable_global_names.map(&:to_s).to_set, owned
    end
  end
end
