require 'minitest/autorun'
require 'io/wait'
require 'json'
require 'tmpdir'
require 'fileutils'

# Run with: ruby -Itest test/tools/companion_standin_test.rb
# Runs a copy of standin.rb and send.rb in a temporary tree. Only processes started
# here are signalled, by PID.
class CompanionStandinTest < Minitest::Test
  TOOLS = File.expand_path('../../tools/companion', __dir__)

  def setup
    @root = Dir.mktmpdir('companion_standin')
    FileUtils.mkdir_p(File.join(@root, 'tools/companion'))
    %w[standin.rb send.rb].each { |f| FileUtils.cp(File.join(TOOLS, f), File.join(@root, 'tools/companion', f)) }
    @dir = File.join(@root, 'tmp/handover/companion/sessions/41')
    @pipes = []
  end

  def teardown
    @pipes.each { |io| stop(io) }
    FileUtils.remove_entry(@root)
  end

  def start(*args)
    io = IO.popen(['ruby', File.join(@root, 'tools/companion/standin.rb'), *args], err: %i[child out])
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

  def read_line(io)
    assert io.wait_readable(10), 'no output from standin'
    io.gets.to_s.chomp
  end

  def wait_until(what)
    deadline = Time.now + 10
    until yield
      flunk "timed out: #{what}" if Time.now > deadline
      sleep 0.05
    end
  end

  def outbox
    path = File.join(@dir, 'outbox.jsonl')
    File.exist?(path) ? File.readlines(path).map { |l| JSON.parse(l) } : []
  end

  def inbox(line)
    File.open(File.join(@dir, 'inbox.jsonl'), 'a') { |f| f.write(line) }
  end

  def test_makes_private_folders_sends_lines_answers_questions_and_stops_by_pid
    io = start('41', '--say', 'first', '--say', '<b>second</b>', '--reply', 'try the lift', '--beat', '0.2')
    assert_equal "standin ready pid #{io.pid}", read_line(io)
    assert_equal 'sent seq 1', read_line(io)
    assert_equal 'sent seq 2', read_line(io)
    assert_equal(['first', '<b>second</b>'], outbox.map { |l| l['text'] })

    path = @root
    %w[tmp handover companion sessions 41].each do |part|
      path = File.join(path, part)
      assert_equal 0o700, File.stat(path).mode & 0o777, part
    end

    alive = File.join(@dir, 'guide.alive')
    File.utime(Time.now - 100, Time.now - 100, alive)
    wait_until('heartbeat') { Time.now - File.mtime(alive) < 50 }

    inbox(%({"seq":1,"kind":"feedback","item":1}\n))
    inbox(%({"seq":2,"kind":"say","item":2,))
    sleep 0.4
    assert_equal 2, outbox.size, 'feedback and an unfinished line are not answered'
    inbox(%("text":"where?"}\n))
    wait_until('reply') { outbox.size == 3 }
    assert_equal 'try the lift', outbox.last['text']
    assert_equal 'say', outbox.last['kind']
    sleep 0.4
    assert_equal 3, outbox.size, 'one reply per question'

    pid = io.pid
    Process.kill('TERM', pid)
    wait_until('exit') { Process.waitpid(pid, Process::WNOHANG) }
    assert_equal 0, $?.exitstatus
    assert File.exist?(alive), 'the last heartbeat stays'
  end

  def test_questions_already_in_the_inbox_are_not_answered
    FileUtils.mkdir_p(@dir)
    inbox(%({"seq":1,"kind":"say","item":1}\n))
    io = start('41', '--reply', 'late')
    read_line(io)
    sleep 0.4
    assert_empty outbox
  end

  def test_only_one_at_a_time
    first = start('41')
    read_line(first)
    assert_equal 'refused: another session is already watching game 41', read_line(start('41'))
  end

  def test_refuses_misuse_symlinks_and_text_send_would_refuse
    assert_match(/\AUsage/, read_line(start('../41')))
    assert_match(/\AUsage/, read_line(start('41', '--beat', '0')))
    assert_match(/\AUsage/, read_line(start('41', '--say')))

    elsewhere = Dir.mkdir(File.join(@root, 'elsewhere')) && File.join(@root, 'elsewhere')
    FileUtils.mkdir_p(File.dirname(@dir))
    File.symlink(elsewhere, @dir)
    assert_match(/\Arefused: refusing 41/, read_line(start('41')))
    assert_empty Dir.children(elsewhere)

    io = start('42', '--say', 'flag{made_up}')
    read_line(io)
    assert_match(/\Arefused: text holds a flag shape/, read_line(io))
  end
end
