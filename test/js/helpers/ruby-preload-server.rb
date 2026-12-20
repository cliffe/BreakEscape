# frozen_string_literal: true

# Warm `ruby -e` runner for the JS tests (test/js/helpers/ruby-preload.mjs starts and drives it).
#
# Requiring scripts/validate_scenario.rb costs about 0.5 s; a bare ruby starts in 0.04 s. A test file that
# spawns `ruby -e "require '.../validate_scenario.rb'; ..."` a hundred times pays the require a hundred times.
# This server requires it once, then runs each request in a fork of itself, so every case still gets its own
# process: its own globals, ENV, cwd, stdin, stdout, stderr and exit status. Nothing a case does can leak into
# the next one.
#
# Protocol (all under DIR, which the client owns):
#   DIR/req           a FIFO; the client writes one line per request: an id.
#   DIR/<id>.json     the request: {"script", "env", "cwd", "stdin"}; stdin is a file path or null.
#   DIR/<id>.out      the child's stdout, DIR/<id>.err its stderr.
#   DIR/<id>.status   written last (by rename): {"status": int|null, "signal": name|null}.
#   DIR/ready         written once the preload has finished; DIR/failed if it raised.
#
# A script that does not compile is handed to a real `ruby -e` (exec in the child), so syntax errors read
# exactly as they always have. The server exits when its parent (the node test process) goes away.
#
# Known differences from ruby -e: __dir__ is "." rather than nil (so require_relative resolves from the working
# directory where ruby -e raises "cannot infer basepath"), and a backtrace the script reads itself (caller,
# a rescued exception) says <compiled> for the top frame and goes on into this server's frames. An uncaught
# exception's message is trimmed and relabelled to read exactly as ruby -e prints it.

require 'fileutils'
require 'json'

dir, parent_pid, preload = ARGV
abort 'usage: ruby-preload-server.rb DIR PARENT_PID PRELOAD' unless dir && parent_pid && preload
parent_pid = Integer(parent_pid)

begin
  require preload
rescue Exception => e # rubocop:disable Lint/RescueException -- any load failure means "use real spawns"
  File.write(File.join(dir, 'failed'), e.full_message(highlight: false))
  exit 1
end

STDOUT.flush
STDERR.flush
# Open the FIFO before announcing ready: the client's non-blocking open fails while no reader holds it.
# RDWR keeps a writer open too, so gets never sees EOF between requests.
fifo = File.open(File.join(dir, 'req'), File::RDWR)
File.write(File.join(dir, 'ready'), Process.pid.to_s)

# The test process may die without its exit handler (SIGKILL, SIGTERM, a timeout). Once it has exited this
# process is re-parented, even while the dead parent waits as a zombie for its own parent to reap it.
def parent_alive?(pid)
  return false if Process.ppid != pid

  Process.kill(0, pid)
  true
rescue Errno::ESRCH
  false
rescue Errno::EPERM
  true
end

# The test process is gone without its exit handler (a signal or a timeout), so nothing else removes DIR or
# stops a case still running. The client starts this server as its own process group's leader.
def exit_orphaned(dir, case_pid = nil)
  FileUtils.rm_rf(dir)
  Process.kill('KILL', case_pid) if case_pid
  Process.kill('KILL', -Process.pid) if Process.getpgrp == Process.pid
  exit!(0)
end

# Wait for the case, but go if the test process does: a case that hangs must not keep this server alive.
def wait_case(pid, dir, parent_pid)
  polls = 0
  loop do
    done = Process.wait2(pid, Process::WNOHANG)
    return done[1] if done

    sleep 0.002
    polls += 1
    exit_orphaned(dir, pid) if (polls % 500).zero? && !parent_alive?(parent_pid)
  end
end

# ruby -e prints the cause chain too: trim the server's frames from each, as for the exception itself.
def trim_backtrace(err, here, seen = {})
  return if err.nil? || seen[err.object_id]

  seen[err.object_id] = true
  bt = err.backtrace || []
  bt = bt.first([bt.size - here, 1].max)
  # A compiled iseq's top frame is labelled <compiled>; ruby -e calls it <main>.
  err.set_backtrace(bt.map { |l| l.start_with?('-e:') ? l.sub('<compiled>', '<main>') : l })
  trim_backtrace(err.cause, here, seen)
end

def run_child(dir, id, req)
  out = File.join(dir, "#{id}.out")
  err = File.join(dir, "#{id}.err")
  ENV.replace(req['env'])
  Dir.chdir(req['cwd']) if req['cwd']
  $stdin.reopen(req['stdin'] || File::NULL)
  STDOUT.reopen(out, 'w')
  STDERR.reopen(err, 'w')
  STDERR.sync = true # as in a fresh ruby
  $0 = '-e'
  ARGV.replace([])
  # ruby -e reads its script in the locale's encoding (LANG is part of the server's key, so it matches the call's).
  script = req['script'].dup.force_encoding(Encoding.find('locale'))
  begin
    iseq = RubyVM::InstructionSequence.compile(script, '-e', '-e', 1)
  rescue SyntaxError
    exec('ruby', '-e', req['script'])
  end
  begin
    iseq.eval
  rescue Exception => e # rubocop:disable Lint/RescueException -- trim the server's frames, then re-raise
    raise if e.is_a?(SystemExit)

    trim_backtrace(e, caller_locations(0).size)
    # Leaving the fork block hands it to ruby's own top-level handling, as at the end of a ruby -e script:
    # the same error message, at_exit handlers, flushed output, and death by the signal for a SignalException.
    raise e
  end
end

loop do
  ready = IO.select([fifo], nil, nil, 1)
  unless ready
    exit_orphaned(dir) unless parent_alive?(parent_pid)
    next
  end
  id = fifo.gets&.strip
  break if id.nil?
  next if id.empty?

  req = JSON.parse(File.read(File.join(dir, "#{id}.json")))
  pid = fork { run_child(dir, id, req) }
  st = wait_case(pid, dir, parent_pid)
  sig = st.signaled? ? Signal.signame(st.termsig) : nil
  tmp = File.join(dir, "#{id}.status.tmp")
  File.write(tmp, JSON.generate(status: st.exitstatus, signal: sig && "SIG#{sig}"))
  File.rename(tmp, File.join(dir, "#{id}.status"))
end
