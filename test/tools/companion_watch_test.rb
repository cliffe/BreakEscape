require 'minitest/autorun'
require 'io/wait'
require 'json'
require 'tmpdir'
require 'fileutils'

# Run with: ruby -Itest test/tools/companion_watch_test.rb
# Runs a copy of watch.sh in a temporary tree with short timings. Only processes
# started here are signalled, by PID.
class CompanionWatchTest < Minitest::Test
  SCRIPT = File.expand_path('../../tools/companion/watch.sh', __dir__)
  FIXTURE = File.expand_path('../fixtures/companion/session', __dir__)
  ENVIRONMENT = { 'COMPANION_BEAT' => '1', 'COMPANION_POLL' => '0.1' }.freeze

  def setup
    @root = Dir.mktmpdir('companion_watch')
    @script = File.join(@root, 'tools/companion/watch.sh')
    FileUtils.mkdir_p(File.dirname(@script))
    FileUtils.cp(SCRIPT, @script)
    @sessions = File.join(@root, 'tmp/handover/companion/sessions')
    FileUtils.mkdir_p(@sessions)
    @dir = File.join(@sessions, '41')
    FileUtils.cp_r(FIXTURE, @dir)
    @inbox = File.join(@dir, 'inbox.jsonl')
    @alive = File.join(@dir, 'guide.alive')
    @pipes = []
  end

  def teardown
    @pipes.each { |io| stop(io) }
    FileUtils.remove_entry(@root)
  end

  def start(id = '41')
    io = IO.popen(ENVIRONMENT, ['bash', @script, id], err: %i[child out])
    @pipes << io
    io
  end

  def stop(io)
    return if io.closed?

    begin
      Process.kill('TERM', io.pid)
    rescue Errno::ESRCH
      # already gone
    end
    io.close
  end

  def read_line(io, wait: 5)
    assert io.wait_readable(wait), 'no output from watch.sh'
    io.gets&.chomp
  end

  def append(text)
    File.open(@inbox, 'a') { |f| f.write(text) }
  end

  def test_prints_new_lines_only_and_waits_for_the_newline
    io = start
    assert_equal({ 'watch' => 'ready', 'game_id' => 41 }, JSON.parse(read_line(io)))
    append('{"seq":3,"kind":"say",')
    assert_nil io.wait_readable(0.5), 'printed an unfinished or old line'
    append(%("text":"caf\u00e9 \\\\ $(id) `id`"}\n))
    assert_equal %({"seq":3,"kind":"say","text":"caf\u00e9 \\\\ $(id) `id`"}), read_line(io).force_encoding('UTF-8')
  end

  def test_no_printed_line_is_over_1_kb
    io = start
    read_line(io)
    frame = %({"seq":3,"text":""})
    exact = %({"seq":3,"text":"#{'a' * (1024 - frame.bytesize)}"})
    assert_equal 1024, exact.bytesize
    append("#{exact}\n")
    append(%({"seq":4,"item":9,"text":"#{'b' * 60_000}"}\n))
    append(%({"seq":5,"text":"#{"\u00e9" * 600}"}\n))
    printed = Array.new(3) { read_line(io) }
    assert(printed.all? { |l| l.bytesize <= 1024 }, printed.map(&:bytesize).inspect)
    assert_equal exact, printed[0]
    assert_equal({ 'watch' => 'line too long', 'seq' => 4, 'item' => 9 }, JSON.parse(printed[1]).except('bytes'))
    assert_equal 5, JSON.parse(printed[2])['seq']
    refute_includes printed.join, 'bbbb'
  end

  def test_follows_an_inbox_that_appears_later
    File.rename(@inbox, "#{@inbox}.old")
    io = start
    read_line(io)
    append(%({"seq":1,"kind":"say"}\n))
    assert_equal %({"seq":1,"kind":"say"}), read_line(io)
  end

  def test_heartbeat_stops_when_the_script_stops
    io = start
    read_line(io)
    wait_until { File.exist?(@alive) }
    first = File.mtime(@alive)
    wait_until { File.mtime(@alive) > first }
    stop(io)
    last = File.mtime(@alive)
    sleep 2.5
    assert_equal last, File.mtime(@alive)
  end

  def test_one_watcher_per_game
    first = start
    read_line(first)
    second = start
    assert_match(/already watching/, read_line(second))
    stop(first)
    wait_until do
      third = start
      JSON.parse(read_line(third))['watch'] == 'ready'
    rescue JSON::ParserError
      false
    end
  end

  def test_makes_a_missing_session_folder
    io = start('77')
    read_line(io)
    assert File.directory?(File.join(@sessions, '77'))
  end

  def test_refuses_bad_ids_and_symlinks
    ['0', '../41', '41x', '4 1'].each do |id|
      assert_match(/game id/, read_line(start(id)), id)
    end
    elsewhere = File.join(@root, 'elsewhere')
    FileUtils.mkdir_p(elsewhere)
    File.symlink(elsewhere, File.join(@sessions, '7'))
    assert_match(/refusing symlink/, read_line(start('7')))
    assert_empty Dir.children(elsewhere)

    File.rename(@inbox, "#{@inbox}.old")
    File.symlink('/etc/hostname', @inbox)
    assert_match(/refusing symlink: inbox/, read_line(start))
  end

  def wait_until(wait: 6)
    deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + wait
    until yield
      flunk 'timed out' if Process.clock_gettime(Process::CLOCK_MONOTONIC) > deadline
      sleep 0.1
    end
  end
end
