# frozen_string_literal: true

# "rails server" may not use break_escape_test or a numbered copy of it: any test run can reload those
# databases, which deletes every game a player has open. Only the server command defines Rails::Server, so
# tests, tasks and the runner are not affected.
if defined?(Rails::Server)
  Rails.application.config.after_initialize do
    database = ActiveRecord::Base.connection_db_config.database.to_s
    if File.basename(database).start_with?("break_escape_test")
      abort "Not starting a server on #{database}: test runs reload it, which would delete its games. " \
            "Use break_escape_development (unset RAILS_ENV, RACK_ENV and DATABASE_URL)."
    end
  end
end
