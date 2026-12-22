# frozen_string_literal: true

require "test_helper"
require "rbconfig"
require "timeout"

# The claims use a temporary directory, never the real lock files.
class TestDatabaseSetsTest < ActiveSupport::TestCase
  setup do
    @dir = Dir.mktmpdir
    @files = []
  end

  teardown do
    @files.each { |f| f.close unless f.closed? }
    FileUtils.remove_entry(@dir)
  end

  def claim(out: StringIO.new)
    set, file = TestDatabaseSets.claim(@dir, interval: 0.02, out: out)
    @files << file
    [ set, file ]
  end

  test "two claims get different sets, and a released set is free again" do
    first, file = claim
    second, = claim
    assert_equal [ 0, 1 ], [ first, second ]
    file.close
    assert_equal 0, claim.first
  end

  test "a killed holder's set is free again" do
    script = 'f = File.open(ARGV[0], "a"); f.flock(File::LOCK_EX); puts "held"; $stdout.flush; sleep 60'
    holder = IO.popen([ RbConfig.ruby, "--disable-gems", "-e", script, File.join(@dir, "set-0.lock") ])
    begin
      assert_equal "held\n", Timeout.timeout(20) { holder.gets }
      assert_equal 1, claim.first
      Process.kill(:KILL, holder.pid)
      Process.wait(holder.pid)
      assert_equal 0, claim.first
    ensure
      begin
        Process.kill(:KILL, holder.pid)
      rescue Errno::ESRCH
        # already gone
      end
      holder.close
    end
  end

  test "with every set busy a claim says so once and waits" do
    held = Array.new(TestDatabaseSets::SET_COUNT) { claim }
    out = StringIO.new
    waiter = Thread.new { claim(out: out) }
    assert_nil waiter.join(0.2)
    held[2].last.close
    assert waiter.join(10), "the waiter did not take the freed set"
    assert_equal 2, waiter.value.first
    assert_equal 1, out.string.lines.size
  end

  test "database numbers run from 0 to 63 and nothing outside" do
    assert_equal 0, TestDatabaseSets.database_number(0, set: 0)
    assert_equal 17, TestDatabaseSets.database_number(1, set: 1)
    assert_equal 63, TestDatabaseSets.database_number(15, set: 3)
    [ [ 16, 0 ], [ -1, 0 ], [ 0, 4 ], [ 0, nil ] ].each do |worker, set|
      assert_raises(RuntimeError) { TestDatabaseSets.database_number(worker, set: set) }
    end
  end

  test "only the plain postgresql test database may be re-created from" do
    config = Struct.new(:adapter, :database)
    plain = config.new("postgresql", "break_escape_test")
    assert_nil TestDatabaseSets.check_base!("test", [ plain ])
    [ [ "development", [ plain ] ], [ "test", [] ],
      [ "test", [ config.new("postgresql", "break_escape_development") ] ],
      [ "test", [ config.new("postgresql", "break_escape_test-1") ] ],
      [ "test", [ config.new("sqlite3", "break_escape_test") ] ] ].each do |env_name, configs|
      assert_raises(RuntimeError) { TestDatabaseSets.check_base!(env_name, configs) }
    end
  end

  test "the lock directory is in the shared git directory" do
    dir = TestDatabaseSets.lock_dir
    assert_equal "be-test-db-sets", File.basename(dir)
    assert_predicate Pathname.new(dir), :absolute?
  end
end
