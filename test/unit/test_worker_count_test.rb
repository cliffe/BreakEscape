# frozen_string_literal: true

require "test_helper"

class TestWorkerCountTest < ActiveSupport::TestCase
  PLENTY = 1_000_000

  def count(env: {}, cpus: 32, available_mb: PLENTY)
    TestWorkerCount.workers(env: env, cpus: cpus, available_mb: available_mb)
  end

  def room_for(workers)
    TestWorkerCount::RESERVE_MB + (workers * TestWorkerCount::PER_WORKER_MB)
  end

  test "BE_TEST_WORKERS wins over CPUs, memory and CI" do
    assert_equal 12, count(env: { "BE_TEST_WORKERS" => "12", "CI" => "true" }, cpus: 2, available_mb: 1)
    assert_equal 1, count(env: { "BE_TEST_WORKERS" => "1" })
  end

  test "an empty BE_TEST_WORKERS counts as unset, and anything but 1 to 16 is refused" do
    assert_equal 4, count(env: { "BE_TEST_WORKERS" => "" }, cpus: 4)
    assert_equal 16, count(env: { "BE_TEST_WORKERS" => "16" })
    %w[0 17 -3 4x abc].each do |value|
      assert_raises(ArgumentError) { count(env: { "BE_TEST_WORKERS" => value }) }
    end
  end

  test "CI runs one process" do
    assert_equal 1, count(env: { "CI" => "true" })
  end

  test "lots of CPUs and memory give 8, few CPUs give the CPU count" do
    assert_equal 8, count
    assert_equal 4, count(cpus: 4)
  end

  test "short memory lowers the count, and almost none still gives 1" do
    assert_equal 3, count(available_mb: room_for(3))
    assert_equal 2, count(available_mb: room_for(3) - 1)
    assert_equal 1, count(available_mb: 10)
  end

  test "unreadable memory leaves the CPU rule alone" do
    assert_equal 8, count(available_mb: nil)
  end

  test "the note appears only when memory lowered the count" do
    note = TestWorkerCount.memory_note(env: {}, cpus: 32, available_mb: room_for(3))
    assert_match(/\A[^\n]*3 test worker\(s\) instead of 8[^\n]*BE_TEST_WORKERS=8[^\n]*\z/, note)
    [ [ {}, PLENTY ], [ {}, nil ], [ { "CI" => "true" }, 10 ], [ { "BE_TEST_WORKERS" => "2" }, 10 ] ].each do |env, mb|
      assert_nil TestWorkerCount.memory_note(env: env, cpus: 32, available_mb: mb)
    end
  end

  test "reads MemAvailable from meminfo text" do
    Dir.mktmpdir do |dir|
      path = File.join(dir, "meminfo")
      File.write(path, "MemTotal:       32530000 kB\nMemFree:          800000 kB\nMemAvailable:    5242880 kB\n")
      assert_equal 5120, TestWorkerCount.available_memory_mb(path)
      File.write(path, "MemTotal:       32530000 kB\n")
      assert_nil TestWorkerCount.available_memory_mb(path)
      assert_nil TestWorkerCount.available_memory_mb(File.join(dir, "absent"))
    end
  end
end
