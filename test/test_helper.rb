# Configure Rails Environment
ENV["RAILS_ENV"] = "test"
ENV["BREAK_ESCAPE_STANDALONE"] = "true"  # Use standalone mode for tests

require_relative "../test/dummy/config/environment"
ActiveRecord::Migrator.migrations_paths = [ File.expand_path("../test/dummy/db/migrate", __dir__) ]
ActiveRecord::Migrator.migrations_paths << File.expand_path("../db/migrate", __dir__)
require "rails/test_help"

# Load fixtures from the engine (fixture_paths= is Rails 7.1+; fixture_path= for 7.0)
fixtures_dir = File.expand_path("fixtures", __dir__)
if ActiveSupport::TestCase.respond_to?(:fixture_paths=)
  ActiveSupport::TestCase.fixture_paths = [ fixtures_dir ]
  ActionDispatch::IntegrationTest.fixture_paths = ActiveSupport::TestCase.fixture_paths
else
  ActiveSupport::TestCase.fixture_path = fixtures_dir
  ActionDispatch::IntegrationTest.fixture_path = fixtures_dir
end
ActiveSupport::TestCase.file_fixture_path = fixtures_dir + "/files"

ActiveSupport::TestCase.set_fixture_class(
  break_escape_missions: BreakEscape::Mission,
  break_escape_demo_users: BreakEscape::DemoUser
)
ActiveSupport::TestCase.fixtures :break_escape_missions, :break_escape_demo_users

# Parallel workers, opt-in (the train check sets BE_TEST_WORKERS; owner's yes, 1 Dec 2026). Rails gives
# worker n its own database, "<test db>-<n>", and on every run drops, re-creates and loads the schema into
# it. That is allowed for break_escape_test-<n> only: anything but the plain test database as the base
# stops the run before a worker starts. PARALLEL_WORKERS (Rails' own switch) is refused so nobody turns
# this on by accident. Unset or 1: one process on break_escape_test, as before.
if ENV["PARALLEL_WORKERS"]
  abort "test_helper: PARALLEL_WORKERS is not used here; set BE_TEST_WORKERS (2-16) for parallel workers"
end
be_test_workers = ENV.fetch("BE_TEST_WORKERS", "1").to_i
if be_test_workers > 1
  base_db = ActiveRecord::Base.connection_db_config
  unless Rails.env.test? && base_db.adapter == "postgresql" && base_db.database == "break_escape_test" && be_test_workers <= 16
    abort "test_helper: BE_TEST_WORKERS=#{be_test_workers} refused: parallel workers need RAILS_ENV=test on the " \
          "postgresql database break_escape_test and at most 16 workers (got #{Rails.env}, " \
          "#{base_db.adapter} #{base_db.database})"
  end
  ActiveSupport::TestCase.parallelize(workers: be_test_workers)
end

# Reload configuration after setting ENV variable
BreakEscape.configure do |config|
  config.standalone_mode = true
  config.demo_user_handle = 'test_user'
end

require "tmpdir"
# Tests keep stories in fixtures and temporary folders, outside scenarios/,
# where the game finds stories only (InkStoryFile); Engine.root/tmp is used by
# the TTS controller tests
BreakEscape::InkStoryFile.allowed_roots += [File.expand_path("fixtures", __dir__), BreakEscape::Engine.root.join("tmp"), Dir.tmpdir]

# Access model tests (docs/achitechture/ACCESS_MODEL_PLAN.md, step 1). A test that
# hand-writes scenario_data skips Game#generate_scenario_data (it returns at once
# when scenario_data is set), so it would run without the access model loader.
# Every access model test with a hand-written scenario builds its game here.
module AccessGameHelper
  def create_access_game(mission:, player:, scenario:, player_state: {})
    game = BreakEscape::Game.new(
      mission: mission,
      player: player,
      scenario_data: scenario.deep_dup,
      player_state: player_state.deep_dup
    )
    game.prepare_scenario_data!
    game.save!
    game
  end
end

ActiveSupport::TestCase.include(AccessGameHelper)
