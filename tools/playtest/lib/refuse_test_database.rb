# frozen_string_literal: true

# For scripts run with "rails runner" that write games or missions: stops before the first write when the
# database is break_escape_test or a numbered copy. A test run reloads those: it deletes the missions and
# leaves the games behind, and then every small test run fails on its fixtures.
# Tests that load the same scripts are not affected: only the runner command defines RunnerCommand.
module RefuseTestDatabase
  module_function

  def message(database)
    return unless File.basename(database.to_s).start_with?('break_escape_test')

    "Not writing to #{database}: test runs reload it, which breaks the games there. " \
      'Use break_escape_development (unset RAILS_ENV, RACK_ENV and DATABASE_URL).'
  end

  def check!(runner: defined?(Rails::Command::RunnerCommand))
    text = message(ActiveRecord::Base.connection_db_config.database) if runner
    abort text if text
  end
end
