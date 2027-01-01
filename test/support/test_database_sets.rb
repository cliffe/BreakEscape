# frozen_string_literal: true

# Keeps two parallel test runs on one machine off each other's databases. In every parallel run Rails
# drops, re-creates and loads "break_escape_test-<i>", i from 0, so two runs at once would destroy each
# other's. Databases are numbered in sets of 16 (set 1 = 16..31, ... set 4 = 64..79) and a run claims a
# set before it forks its workers. Set 0 (0..15) is never claimed: those are the numbers Rails itself
# hands out, still used without a lock by checkouts from before this file.
#
# A claim is a flock on one file per set in the main checkout's git directory. Every worktree uses that
# one, and so does every clone on this machine that links back to it (tools/heavy-slot.sh finds it, for
# its own locks too). The kernel frees it when the run ends for any reason. Forked workers inherit the
# descriptor, so a set stays held while an orphaned worker lives.
#
# A run in one process (50 tests or fewer, or BE_TEST_WORKERS=1) claims a set too and works in that set's
# first database, never in the plain break_escape_test, where it would delete the games of anything else
# using it. It only uses a database that a parallel run has already made; on a machine with none it says so
# and uses the plain one. It also takes tests.lock, as scripts that run small batches do. CI keeps the plain
# database: it has no other.
#
# Not covered: a clone with no such link on the same postgres server (it has its own locks), and programs
# a test starts by itself, which connect to the plain break_escape_test.

require "fileutils"
require "tmpdir"

module TestDatabaseSets
  SET_SIZE = 16
  SETS = (1..4)
  BASE_DATABASE = "break_escape_test"
  # Seconds. Short, because the holder can itself be waiting for a set: "flock tests.lock bin/rails test"
  # once sat behind four runs that each held a set and were waiting here for its lock.
  TESTS_LOCK_WAIT = 20
  HEAVY_SLOT = File.expand_path("../../tools/heavy-slot.sh", __dir__)

  class << self
    attr_reader :claimed_set

    # Hooks the two Rails methods involved. Aborts if either has changed shape: running unlocked could
    # drop a database another run is using.
    def install!
      require "active_support/testing/parallelization"
      require "active_record/test_databases"

      start = ActiveSupport::Testing::Parallelization
      databases = ActiveRecord::TestDatabases
      unless known_shape?(start, databases)
        abort "test_helper: Rails' parallel test methods (Parallelization#start, " \
              "TestDatabases.create_and_load_schema) have changed, so test/support/test_database_sets.rb " \
              "cannot keep runs apart. Run with BE_TEST_WORKERS=1 until it is updated."
      end

      start.prepend(ClaimOnStart)
      databases.singleton_class.prepend(OffsetSchema)
    end

    def known_shape?(start, databases)
      start.method_defined?(:start) && start.instance_method(:start).arity.zero? &&
        databases.respond_to?(:create_and_load_schema) &&
        databases.method(:create_and_load_schema).parameters == [ [ :req, :i ], [ :keyreq, :env_name ] ]
    end

    # Claims a set for this process, once. Only called when the run really is parallel.
    def claim_for_run!
      return @claimed_set if @claimed_set

      # The File is kept in @lock: if it were collected, the lock would be dropped.
      @claimed_set, @lock = claim(lock_dir)
      @claimed_set
    end

    # For a run in one process, before its first test: moves this process to a worker database. Does
    # nothing in a parallel run, whose parent claimed a set before it forked. With no worker database to use,
    # the run warns and stays on the plain one, brought up to date as Rails does by default.
    def use_worker_database!(env_name: "test", out: $stderr)
      return if @claimed_set || @on_plain_database

      configs = ActiveRecord::Base.configurations.configs_for(env_name: env_name)
      check_base!(env_name, configs)
      sets = sets_with_database(existing_databases)
      dir = lock_dir
      # The set comes first: that wait has no limit, and tests.lock is not held through it.
      set, @lock = claim(dir, sets: sets, out: out) if sets.any?
      @tests_lock = take_tests_lock(tests_lock_path(dir), out: out)
      if sets.empty?
        @on_plain_database = true
        out.puts "", "*** WARNING: this test run is using #{BASE_DATABASE} itself. ***",
                 "It deletes the games of anything else using that database. There is no worker database " \
                 "(#{BASE_DATABASE}-#{SET_SIZE} or another set's first) to use instead; any run of more than 50 " \
                 "tests makes them.", ""
        return update_plain_database
      end

      reconstruct(configs, database_number(0, set: set))
      @claimed_set = set
    end

    # Sets whose first database exists, last first: a parallel run looks from the front.
    def sets_with_database(names)
      SETS.select { |set| names.include?("#{BASE_DATABASE}-#{database_number(0, set: set)}") }.reverse
    end

    # tests.lock in the main checkout, or TESTS_LOCK (a path, or "none") as in train-check.sh.
    def tests_lock_path(dir, env = ENV)
      asked = env["TESTS_LOCK"].to_s
      return if asked == "none"
      return asked unless asked.empty?

      git_dir = File.dirname(dir)
      File.join(File.dirname(git_dir), "tmp", "tests.lock") if File.basename(git_dir) == ".git"
    end

    # The locked File, or nil when there is none to take. The wait has a limit because a claimed set
    # keeps this run apart anyway, and the holder may itself be waiting for something this run holds.
    def take_tests_lock(path, wait: TESTS_LOCK_WAIT, interval: 1.0, out: $stderr)
      return if path.nil? || inherited?(path)

      FileUtils.mkdir_p(File.dirname(path))
      file = File.open(path, File::RDWR | File::CREAT, 0o644)
      deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + wait
      waiting = false
      until file.flock(File::LOCK_EX | File::LOCK_NB)
        if Process.clock_gettime(Process::CLOCK_MONOTONIC) >= deadline
          out.puts "test_helper: #{path} is still held after #{wait} s, going on without it"
          file.close
          return
        end
        out.puts "test_helper: waiting up to #{wait} s for #{path}" unless waiting
        waiting = true
        sleep interval
      end
      file
    end

    # Whether this process or one that started it has tests.lock open ("flock <file> bin/rails test",
    # train-check.sh): that lock already covers this run, and waiting for it would never end. The parents
    # are looked at too because tools/heavy-slot.sh does not hand the descriptor down.
    def inherited?(path)
      return false unless File.exist?(path)

      pid = Process.pid
      while pid > 1
        return true if open_in?(pid, path)

        pid = File.read("/proc/#{pid}/stat").rpartition(")").last.split[1].to_i
      end
      false
    rescue SystemCallError
      false
    end

    # Returns [set, locked File], waiting while every one of the sets is held.
    def claim(dir, sets: SETS, interval: 1.0, out: $stderr)
      waiting = false
      loop do
        sets.each do |set|
          file = File.open(lock_path(dir, set), File::RDWR | File::CREAT, 0o644)
          if file.flock(File::LOCK_EX | File::LOCK_NB)
            file.truncate(0)
            file.write("pid #{Process.pid} in #{Dir.pwd}")
            file.flush
            return [ set, file ]
          end

          file.close
        end
        unless waiting
          waiting = true
          out.puts "test_helper: all #{sets.size} test database sets are in use, waiting for one. Held by: " \
                   "#{sets.map { |set| File.read(lock_path(dir, set)) }.join('; ')} (locks in #{dir})"
          out.flush
        end
        sleep interval
      end
    end

    def lock_dir(root = File.expand_path("../..", __dir__))
      git_dir = IO.popen([ "bash", HEAVY_SLOT, "--git-dir" ], chdir: root, err: File::NULL, &:read).to_s.strip
      if Process.last_status&.success? && !git_dir.empty?
        dir = File.join(git_dir, "be-test-db-sets")
        FileUtils.mkdir_p(dir)
        return dir if File.writable?(dir)
      end
      fallback_lock_dir
    rescue SystemCallError
      fallback_lock_dir
    end

    # The number in "break_escape_test-<n>" for worker i of the run holding the set.
    def database_number(worker, set:)
      unless set.is_a?(Integer) && SETS.cover?(set) && worker.is_a?(Integer) && (0...SET_SIZE).cover?(worker)
        raise "test database refused: worker #{worker.inspect} of set #{set.inspect} is outside " \
              "#{SETS.min * SET_SIZE}..#{((SETS.max + 1) * SET_SIZE) - 1}"
      end

      (set * SET_SIZE) + worker
    end

    # Rails appends "-<n>" to whatever name it finds, so the name must still be the plain one.
    def check_base!(env_name, db_configs)
      return if env_name == "test" && !db_configs.empty? &&
                db_configs.all? { |c| c.adapter == "postgresql" && c.database == BASE_DATABASE }

      raise "test database refused: only #{BASE_DATABASE}-<n> may be re-created, from postgresql " \
            "#{BASE_DATABASE} in RAILS_ENV=test (got #{env_name}: " \
            "#{db_configs.map { |c| "#{c.adapter} #{c.database}" }.join(', ')})"
    end

    private

    def open_in?(pid, path)
      Dir.children("/proc/#{pid}/fd").any? { |fd| File.identical?("/proc/#{pid}/fd/#{fd}", path) }
    rescue SystemCallError
      false
    end

    def existing_databases
      ActiveRecord::Base.connection.select_values("SELECT datname FROM pg_database")
    end

    # What loading rails/test_help does by default; test_helper turns it off there.
    def update_plain_database
      ActiveRecord::Migration.load_schema_if_pending!
    end

    # What Rails does for a parallel worker, on a database already known to exist.
    def reconstruct(configs, number)
      verbose, ENV["VERBOSE"] = ENV["VERBOSE"], "false"
      configs.each do |config|
        config._database = "#{config.database}-#{number}"
        ActiveRecord::Tasks::DatabaseTasks.reconstruct_from_schema(config, ActiveRecord.schema_format, nil)
      end
    rescue StandardError => e
      abort "test_helper: could not prepare #{configs.map(&:database).join(', ')}: #{e.class}: #{e.message}"
    ensure
      ActiveRecord::Base.establish_connection
      ENV["VERBOSE"] = verbose
    end

    def lock_path(dir, set)
      File.join(dir, "set-#{set}.lock")
    end

    def fallback_lock_dir
      dir = File.join(Dir.tmpdir, "be-test-db-sets")
      $stderr.puts "test_helper: no shared git directory for the test database locks, using #{dir}"
      FileUtils.mkdir_p(dir)
      dir
    end
  end

  # In the parent, just before the workers fork; they inherit the lock and the set number.
  module ClaimOnStart
    def start
      TestDatabaseSets.claim_for_run!
      super
    end
  end

  # Prepended to ActiveSupport::TestCase, so it runs before the first test loads its fixtures.
  module WorkerDatabaseFirst
    def before_setup
      TestDatabaseSets.use_worker_database!
      super
    end
  end

  # In each worker. A raise here drops nothing and fails every test the worker takes, though Rails still
  # runs them, on the plain break_escape_test connection inherited from the parent.
  module OffsetSchema
    def create_and_load_schema(i, env_name:)
      TestDatabaseSets.check_base!(env_name, ActiveRecord::Base.configurations.configs_for(env_name: env_name))
      super(TestDatabaseSets.database_number(i, set: TestDatabaseSets.claimed_set), env_name: env_name)
    end
  end
end
