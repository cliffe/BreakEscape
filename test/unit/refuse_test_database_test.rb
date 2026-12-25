# frozen_string_literal: true

require "test_helper"
require "open3"

# The scripts that make games and mission rows refuse a test database when run with "rails runner".
class RefuseTestDatabaseTest < ActiveSupport::TestCase
  ROOT = BreakEscape::Engine.root
  load ROOT.join("tools/playtest/lib/refuse_test_database.rb").to_s

  test "the test database and its numbered copies are refused, others are not" do
    [ "break_escape_test", "break_escape_test-16" ].each { |name| assert_match(/Not writing to #{name}/, RefuseTestDatabase.message(name)) }
    [ "break_escape_development", "hacktivity_db", nil ].each { |name| assert_nil RefuseTestDatabase.message(name) }
  end

  test "a test that loads one of the scripts is not stopped" do
    assert_nil RefuseTestDatabase.check!
  end

  # A mission name that does not exist: even without the refusal nothing would be written.
  { "new-game.rb" => [ "no_such_mission" ], "ensure-mission-rows.rb" => [ "--apply", "no_such_mission" ] }.each do |script, args|
    test "#{script} stops under rails runner" do
      # ensure_mission_rows_test.rb sets the last one in this process, and the script would do nothing.
      env = { "RAILS_ENV" => "test", "RACK_ENV" => nil, "DATABASE_URL" => nil, "ENSURE_MISSION_ROWS_NO_AUTORUN" => nil }
      out, status = Open3.capture2e(env, "bin/rails", "runner", "tools/playtest/#{script}", *args, chdir: ROOT.to_s)
      assert_not status.success?
      assert_match(/Not writing to break_escape_test/, out)
    end
  end
end
