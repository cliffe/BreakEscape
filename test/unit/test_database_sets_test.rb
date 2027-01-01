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
    assert_equal [ 1, 2 ], [ first, second ]
    file.close
    assert_equal 1, claim.first
  end

  test "a killed holder's set is free again" do
    script = 'f = File.open(ARGV[0], "a"); f.flock(File::LOCK_EX); puts "held"; $stdout.flush; sleep 60'
    holder = IO.popen([ RbConfig.ruby, "--disable-gems", "-e", script, File.join(@dir, "set-1.lock") ])
    begin
      assert_equal "held\n", Timeout.timeout(20) { holder.gets }
      assert_equal 2, claim.first
      Process.kill(:KILL, holder.pid)
      Process.wait(holder.pid)
      assert_equal 1, claim.first
    ensure
      begin
        Process.kill(:KILL, holder.pid)
      rescue Errno::ESRCH
        # already gone
      end
      holder.close
    end
  end

  test "with every set busy a claim says so once, names the holders and waits" do
    held = Array.new(TestDatabaseSets::SETS.size) { claim }
    out = StringIO.new
    waiter = Thread.new { claim(out: out) }
    assert_nil waiter.join(0.2)
    held[2].last.close
    assert waiter.join(10), "the waiter did not take the freed set"
    assert_equal 3, waiter.value.first
    assert_equal 1, out.string.lines.size
    assert_equal 4, out.string.scan("pid #{Process.pid} in #{Dir.pwd}").size
  end

  # 0 to 15 belong to checkouts without this lock.
  test "database numbers run from 16 to 79 and nothing outside" do
    assert_equal 16, TestDatabaseSets.database_number(0, set: 1)
    assert_equal 33, TestDatabaseSets.database_number(1, set: 2)
    assert_equal 79, TestDatabaseSets.database_number(15, set: 4)
    [ [ 16, 1 ], [ -1, 1 ], [ 0, 0 ], [ 0, 5 ], [ 0, nil ] ].each do |worker, set|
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

  # Only a run with workers can show this; the merge bot's full run is one.
  test "a parallel run has both hooks in place" do
    parallel = Minitest.parallel_executor.is_a?(ActiveSupport::Testing::ParallelizeExecutor)
    assert_equal parallel, ActiveSupport::Testing::Parallelization.include?(TestDatabaseSets::ClaimOnStart)
    assert_equal parallel, ActiveRecord::TestDatabases.singleton_class.include?(TestDatabaseSets::OffsetSchema)
  end

  test "Rails methods of another shape are not accepted" do
    start = ActiveSupport::Testing::Parallelization
    assert TestDatabaseSets.known_shape?(start, Class.new { def self.create_and_load_schema(i, env_name:); end })
    refute TestDatabaseSets.known_shape?(start, Class.new { def self.create_and_load_schema(i, name); end })
    refute TestDatabaseSets.known_shape?(start, Class.new)
    refute TestDatabaseSets.known_shape?(Class.new { def start(count); end }, ActiveRecord::TestDatabases)
  end

  test "the lock directory is in the shared git directory" do
    dir = TestDatabaseSets.lock_dir
    assert_equal "be-test-db-sets", File.basename(dir)
    assert_predicate Pathname.new(dir), :absolute?
  end

  test "a worktree and a separate clone use the main checkout's lock directory" do
    # Without a hook's GIT_DIR, which would send these commands to the real repository.
    location = %w[GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE GIT_INDEX_FILE]
    saved = location.to_h { |name| [ name, ENV.delete(name) ] }
    git = ->(*args) { assert system("git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", *args, chdir: @dir, out: File::NULL, err: File::NULL), args.join(" ") }
    git.call("init", "-q", "main")
    git.call("-C", "main", "commit", "-q", "--allow-empty", "-m", "x")
    git.call("-C", "main", "worktree", "add", "-q", "../worktree")
    git.call("clone", "-q", "--shared", "main", "shared")
    git.call("clone", "-q", "main", "unlinked")
    %w[shared unlinked].each { |name| git.call("-C", name, "remote", "set-url", "origin", "https://example.invalid/x.git") }

    root = File.realpath(@dir)
    expected = { "main" => "main", "worktree" => "main", "shared" => "main", "unlinked" => "unlinked" }
    expected.each do |tree, owner|
      assert_equal File.join(root, owner, ".git/be-test-db-sets"), TestDatabaseSets.lock_dir(File.join(root, tree)), tree
    end
  ensure
    saved&.each { |name, value| ENV[name] = value }
  end

  test "outside a repository the lock directory is the temporary one" do
    dir = nil
    _, err = capture_io { dir = TestDatabaseSets.lock_dir(@dir) }
    assert_equal File.join(Dir.tmpdir, "be-test-db-sets"), dir
    assert_match(/no shared git directory/, err)
  end

  # A copy with nothing claimed, whose databases are a list and whose rebuilds are only noted.
  def small_run(names)
    config = Struct.new(:adapter, :database).new("postgresql", "break_escape_test")
    dir = File.join(@dir, "main/.git/be-test-db-sets")
    FileUtils.mkdir_p(dir)
    rebuilt = []
    sets = TestDatabaseSets.dup
    sets.instance_variable_set(:@claimed_set, nil)
    sets.define_singleton_method(:existing_databases) { names }
    sets.define_singleton_method(:lock_dir) { dir }
    sets.define_singleton_method(:check_base!) { |env_name, _configs| TestDatabaseSets.check_base!(env_name, [ config ]) }
    sets.define_singleton_method(:reconstruct) { |_configs, number| rebuilt << number }
    [ sets, rebuilt ]
  end

  def without_tests_lock_setting
    saved = ENV.delete("TESTS_LOCK")
    yield
  ensure
    ENV["TESTS_LOCK"] = saved
  end

  test "a small run moves once to the last set that has a database, holding that set and tests.lock" do
    sets, rebuilt = small_run(%w[break_escape_test break_escape_test-0 break_escape_test-16 break_escape_test-32])
    without_tests_lock_setting { 2.times { sets.use_worker_database!(out: StringIO.new) } }
    assert_equal [ 32 ], rebuilt
    assert_equal 2, sets.claimed_set
    %w[tmp/tests.lock .git/be-test-db-sets/set-2.lock].each do |name|
      File.open(File.join(@dir, "main", name)) { |f| refute f.flock(File::LOCK_EX | File::LOCK_NB), name }
    end
  ensure
    %i[@lock @tests_lock].each { |name| sets&.instance_variable_get(name)&.close }
  end

  test "a small run takes another set when the last one is busy" do
    sets, rebuilt = small_run(%w[break_escape_test-16 break_escape_test-32])
    File.open(File.join(sets.lock_dir, "set-2.lock"), "w") do |busy|
      busy.flock(File::LOCK_EX)
      without_tests_lock_setting { sets.use_worker_database!(out: StringIO.new) }
    end
    assert_equal [ 16 ], rebuilt
  ensure
    %i[@lock @tests_lock].each { |name| sets&.instance_variable_get(name)&.close }
  end

  test "a small run with no worker database warns once and stays on the plain one, under tests.lock" do
    sets, rebuilt = small_run(%w[break_escape_test break_escape_test-0 break_escape_development])
    updates = 0
    sets.define_singleton_method(:update_plain_database) { updates += 1 }
    out = StringIO.new
    without_tests_lock_setting { 2.times { sets.use_worker_database!(out: out) } }
    assert_equal 1, out.string.scan(/WARNING: this test run is using break_escape_test itself/).size
    assert_equal 1, updates
    assert_empty rebuilt
    assert_nil sets.claimed_set
    File.open(File.join(@dir, "main/tmp/tests.lock")) { |f| refute f.flock(File::LOCK_EX | File::LOCK_NB) }
  ensure
    sets&.instance_variable_get(:@tests_lock)&.close
  end

  test "TESTS_LOCK names the lock file or turns it off" do
    dir = "/repo/.git/be-test-db-sets"
    assert_equal "/repo/tmp/tests.lock", TestDatabaseSets.tests_lock_path(dir, {})
    assert_equal "/x.lock", TestDatabaseSets.tests_lock_path(dir, { "TESTS_LOCK" => "/x.lock" })
    assert_nil TestDatabaseSets.tests_lock_path(dir, { "TESTS_LOCK" => "none" })
    assert_nil TestDatabaseSets.tests_lock_path("/tmp/be-test-db-sets", {})
  end

  test "the wait for tests.lock is short, as its holder may be waiting for the set this run holds" do
    assert_operator TestDatabaseSets::TESTS_LOCK_WAIT, :<=, 30
  end

  test "a tests.lock held elsewhere is waited for, then done without" do
    path = File.join(@dir, "tests.lock")
    script = 'f = File.open(ARGV[0], "a"); f.flock(File::LOCK_EX); puts "held"; $stdout.flush; sleep 60'
    holder = IO.popen([ RbConfig.ruby, "--disable-gems", "-e", script, path ])
    assert_equal "held\n", Timeout.timeout(20) { holder.gets }
    out = StringIO.new
    assert_nil TestDatabaseSets.take_tests_lock(path, wait: 0.1, interval: 0.02, out: out)
    assert_match(/waiting up to.*\n.*going on without it/, out.string)
    waiter = Thread.new { TestDatabaseSets.take_tests_lock(path, wait: 30, interval: 0.02, out: out) }
    Process.kill(:KILL, holder.pid)
    assert waiter.join(10), "the freed lock was not taken"
    @files << waiter.value
    assert_kind_of File, waiter.value
  ensure
    if holder
      begin
        Process.kill(:KILL, holder.pid)
      rescue Errno::ESRCH
        # already gone
      end
      holder.close
    end
  end

  # flock hands its descriptor down; the second form closes it for the command, as heavy-slot.sh does.
  test "a tests.lock held by a process that started this run is not waited for" do
    path = File.join(@dir, "tests.lock")
    FileUtils.touch(path)
    refute TestDatabaseSets.inherited?(path)
    check = [ RbConfig.ruby, "-e", "require ARGV[0]; print TestDatabaseSets.inherited?(ARGV[1])",
              File.expand_path("../support/test_database_sets", __dir__), path ]
    assert_equal "true", IO.popen([ "flock", path, *check ], &:read)
    closed = 'lock=$1; shift; exec 9>"$lock"; flock 9; "$@" 9>&-; :'
    assert_equal "true", IO.popen([ "bash", "-c", closed, "bash", path, *check ], &:read)
    assert_equal "false", IO.popen(check, &:read)
  end
end
