# frozen_string_literal: true

# How many parallel test workers a run uses. Everything it depends on is passed in, so it can be tested.
module TestWorkerCount
  MAX_DEFAULT = 8
  # Memory in MB, set from a measurement (see below).
  PER_WORKER_MB = 500
  RESERVE_MB = 1500

  module_function

  # BE_TEST_WORKERS wins. CI runs one process. Otherwise the CPU rule, lowered to what the available
  # memory holds; nil available_mb (unreadable) leaves the CPU rule alone. Never below 1 by default.
  def workers(env:, cpus:, available_mb:)
    return env["BE_TEST_WORKERS"].to_i if env["BE_TEST_WORKERS"]
    return 1 unless env["CI"].to_s.empty?

    by_cpu = cpus.clamp(1, MAX_DEFAULT)
    return by_cpu unless available_mb

    by_cpu.clamp(1, [ (available_mb - RESERVE_MB) / PER_WORKER_MB, 1 ].max)
  end

  # The line to print when memory, not CPU, lowered the count; otherwise nil.
  def memory_note(env:, cpus:, available_mb:)
    return if env["BE_TEST_WORKERS"] || !env["CI"].to_s.empty?

    count = workers(env: env, cpus: cpus, available_mb: available_mb)
    by_cpu = cpus.clamp(1, MAX_DEFAULT)
    return if count >= by_cpu

    "test_helper: #{count} test worker(s) instead of #{by_cpu}: only #{available_mb} MB of memory is " \
      "available (set BE_TEST_WORKERS=#{by_cpu} to override)"
  end

  # MemAvailable in MB, or nil if it cannot be read.
  def available_memory_mb(path = "/proc/meminfo")
    kb = File.read(path)[/^MemAvailable:\s+(\d+) kB$/, 1]
    kb && (kb.to_i / 1024)
  rescue StandardError
    nil
  end
end
