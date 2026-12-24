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
# Not covered: a clone with no such link on the same postgres server (it has its own locks), and serial
# runs, which share the plain break_escape_test as they always have.

require "fileutils"
require "tmpdir"

module TestDatabaseSets
  SET_SIZE = 16
  SETS = (1..4)
  BASE_DATABASE = "break_escape_test"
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

    # Returns [set, locked File], waiting while every set is held.
    def claim(dir, interval: 1.0, out: $stderr)
      waiting = false
      loop do
        SETS.each do |set|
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
          out.puts "test_helper: all #{SETS.size} test database sets are in use, waiting for one. Held by: " \
                   "#{SETS.map { |set| File.read(lock_path(dir, set)) }.join('; ')} (locks in #{dir})"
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

  # In each worker. A raise here drops nothing and fails every test the worker takes, though Rails still
  # runs them, on the plain break_escape_test connection inherited from the parent.
  module OffsetSchema
    def create_and_load_schema(i, env_name:)
      TestDatabaseSets.check_base!(env_name, ActiveRecord::Base.configurations.configs_for(env_name: env_name))
      super(TestDatabaseSets.database_number(i, set: TestDatabaseSets.claimed_set), env_name: env_name)
    end
  end
end
