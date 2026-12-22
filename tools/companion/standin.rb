#!/usr/bin/env ruby
# frozen_string_literal: true

# Play companion: a scripted stand-in for the guide, for live checks. No database, no server.
#
#   ruby tools/companion/standin.rb <game id> [--say TEXT]... [--reply TEXT] [--beat SECONDS]
#
# Makes the session folder (each missing level mode 0700), keeps guide.alive fresh and writes lines
# only through send.rb. --say lines go out once at the start; --reply answers each question that
# arrives in inbox.jsonl afterwards. Takes watch.sh's lock, so it never runs beside a real watcher.
# Prints "standin ready pid N"; TERM or INT stops it. The last heartbeat is left in place, so the
# panel sees the guide go quiet.

require 'fileutils'
require 'json'
require 'stringio'
require_relative 'send'

module CompanionStandin
  BEAT = 10.0
  POLL = 0.1
  USAGE = 'Usage: standin.rb GAME_ID [--say TEXT]... [--reply TEXT] [--beat SECONDS]'

  Refused = CompanionSend::Refused

  module_function

  # [game id, options], or nil on misuse.
  def parse(argv)
    args = argv.dup
    id = args.shift.to_s
    return nil unless id.match?(CompanionSend::GAME_ID)

    opts = { say: [], reply: nil, beat: BEAT }
    until args.empty?
      flag = args.shift
      value = args.shift
      return nil if value.nil?

      case flag
      when '--say' then opts[:say] << value
      when '--reply' then opts[:reply] = value
      when '--beat' then opts[:beat] = Float(value, exception: false)
      else return nil
      end
    end
    opts[:beat]&.positive? ? [id, opts] : nil
  end

  def make_session_dir(root, id)
    [*CompanionSend::SESSIONS, id].reduce(root) do |dir, part|
      path = File.join(dir, part)
      begin
        Dir.mkdir(path, 0o700)
      rescue Errno::EEXIST
        nil
      end
      raise Refused, "refusing #{part}: not a plain folder" unless File.lstat(path).directory?

      path
    end
  end

  def open_plain(path, flags)
    File.open(path, flags | File::NOFOLLOW | File::NONBLOCK, 0o600) do |file|
      raise Refused, "refusing #{File.basename(path)}: not a plain file" unless file.stat.file?

      yield file
    end
  rescue Errno::ELOOP
    raise Refused, "refusing #{File.basename(path)}: symlink"
  end

  def beat(dir)
    open_plain(File.join(dir, 'guide.alive'), File::WRONLY | File::CREAT) { |_f| FileUtils.touch(File.join(dir, 'guide.alive')) }
  end

  def send_say(root, id, text, out, err)
    input = StringIO.new(JSON.generate('kind' => 'say', 'text' => text))
    CompanionSend.run([id], input: input, out: out, err: err, root: root) == 0
  end

  # The complete inbox lines after `offset` bytes, and the new offset.
  def new_lines(dir, offset)
    path = File.join(dir, 'inbox.jsonl')
    return [[], 0] unless File.exist?(path)

    open_plain(path, File::RDONLY) do |file|
      offset = 0 if file.size < offset
      file.seek(offset)
      chunk = file.read.to_s
      whole = chunk[0, (chunk.rindex("\n") || -1) + 1]
      [whole.lines, offset + whole.bytesize]
    end
  end

  def question?(line)
    data = JSON.parse(line.dup.force_encoding('UTF-8').scrub('?'))
    data.is_a?(Hash) && data['kind'] == 'say'
  rescue JSON::ParserError
    false
  end

  def follow(root, id, dir, opts, out, err, stop)
    _, offset = new_lines(dir, 0) # questions already there are not answered
    beat(dir)
    next_beat = clock + opts[:beat]
    out.puts "standin ready pid #{Process.pid}"
    out.flush
    return 1 unless opts[:say].all? { |text| send_say(root, id, text, out, err) }

    until stop.call
      if clock >= next_beat
        beat(dir)
        next_beat = clock + opts[:beat]
      end
      lines, offset = new_lines(dir, offset)
      lines.each { |line| send_say(root, id, opts[:reply], out, err) if opts[:reply] && question?(line) }
      out.flush
      sleep POLL
    end
    0
  end

  def clock
    Process.clock_gettime(Process::CLOCK_MONOTONIC)
  end

  def run(argv, out: $stdout, err: $stderr, root: CompanionSend.root, stop: -> { false })
    id, opts = parse(argv)
    unless id
      err.puts USAGE
      return 2
    end
    dir = make_session_dir(root, id)
    open_plain(File.join(dir, 'watch.lock'), File::WRONLY | File::CREAT) do |lock|
      raise Refused, "another session is already watching game #{id}" unless lock.flock(File::LOCK_EX | File::LOCK_NB)

      follow(root, id, dir, opts, out, err, stop)
    end
  rescue Refused => e
    err.puts "refused: #{e.message}"
    1
  rescue SystemCallError => e
    err.puts "refused: #{e.class.name.split('::').last}"
    1
  end
end

if $PROGRAM_NAME == __FILE__
  stopping = false
  %w[TERM INT].each { |sig| trap(sig) { stopping = true } }
  exit CompanionStandin.run(ARGV, stop: -> { stopping })
end
