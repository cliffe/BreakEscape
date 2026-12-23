require 'test_helper'
require_relative '../../../tools/playtest/lib/hacktivity_store'

module BreakEscape
  # tools/playtest/verify-run.rb: the store line, a missing game, and the read-only setting
  # --hacktivity gives Postgres.
  class HacktivityStoreVerifyRunTest < ActiveSupport::TestCase
    SCRIPT = File.expand_path('../../../tools/playtest/verify-run.rb', __dir__)

    def run_script(id)
      ARGV.replace([id])
      status = 0
      out, err = capture_io do
        verbose = $VERBOSE
        $VERBOSE = nil
        load SCRIPT
      rescue SystemExit => e
        status = e.status
      ensure
        $VERBOSE = verbose
      end
      [status, out, err]
    end

    test 'a report names the database it read' do
      scenario = { 'startRoom' => 'lobby', 'rooms' => { 'lobby' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [] } } }
      game = create_access_game(mission: Mission.create!(name: 'test_simple_success', display_name: 'V', published: true, difficulty_level: 1),
                                player: break_escape_demo_users(:test_user), scenario: scenario)
      _, out, = run_script(game.id.to_s)
      assert_includes out, "store           #{ActiveRecord::Base.connection_db_config.database}\n"
    end

    test 'a missing game names the database, and a malformed id is refused' do
      status, _, err = run_script('999999999')
      assert_equal 1, status
      assert_includes err, "no game 999999999 in #{ActiveRecord::Base.connection_db_config.database}"
      status, _, err = run_script('54x')
      assert_equal 1, status
      assert_includes err, 'not a game id: 54x'
    end

    test 'PGOPTIONS as given to the Hacktivity child refuses a write on a new session' do
      before = ENV['PGOPTIONS']
      ENV['PGOPTIONS'] = HacktivityStore.child_env({})['PGOPTIONS']
      config = ActiveRecord::Base.connection_db_config.configuration_hash
      params = { dbname: config[:database], host: config[:host], port: config[:port], user: config[:username], password: config[:password] }.compact
      connection = PG.connect(params)
      # No row matches; Postgres refuses the statement itself.
      assert_raises(PG::ReadOnlySqlTransaction) { connection.exec('UPDATE break_escape_games SET id = id WHERE false') }
    ensure
      connection&.close
      ENV['PGOPTIONS'] = before
    end
  end
end
