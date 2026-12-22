# frozen_string_literal: true

# How many parallel test workers a run uses. Everything it depends on is passed in, so it can be tested.
module TestWorkerCount
  MAX_DEFAULT = 8
  # Memory in MB (PSS). Measured 22 Dec 2026 over the full suite at BE_TEST_WORKERS=4 (9335 tests):
  # largest worker 414, or 696 with the subprocesses its tests started; its postgres backends 14 (private
  # memory); the parent 173; all of it together peaked at 1894. PER_WORKER_MB takes the largest worker,
  # not the average (about 430). RESERVE_MB is the parent plus room for the rest of the machine.
  PER_WORKER_MB = 710
  RESERVE_MB = 1024

  module_function

  # The number in BE_TEST_WORKERS, or nil when it is unset or empty.
  def requested(env)
    value = env["BE_TEST_WORKERS"].to_s.strip
    return if value.empty?
    return value.to_i if value.match?(/\A\d+\z/) && (1..16).cover?(value.to_i)

    raise ArgumentError, "BE_TEST_WORKERS=#{value} is not a whole number from 1 to 16"
  end

  # BE_TEST_WORKERS wins. CI (any value) runs one process. Otherwise the CPU rule, lowered to what the available
  # memory holds; nil available_mb (unreadable) leaves the CPU rule alone. Never below 1 by default.
  def workers(env:, cpus:, available_mb:)
    asked = requested(env)
    return asked if asked
    return 1 unless env["CI"].to_s.empty?

    by_cpu = cpus.clamp(1, MAX_DEFAULT)
    return by_cpu unless available_mb

    by_cpu.clamp(1, [ (available_mb - RESERVE_MB) / PER_WORKER_MB, 1 ].max)
  end

  # The line to print when memory, not CPU, lowered the count; otherwise nil.
  def memory_note(env:, cpus:, available_mb:)
    return if requested(env) || !env["CI"].to_s.empty?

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
