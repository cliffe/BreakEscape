#!/usr/bin/env ruby
# frozen_string_literal: true

# The only way the guide session writes to a play session: appends one checked
# line to that game's outbox.jsonl.
#
#   tools/companion/send.rb GAME_ID <<'JSON'
#   {"kind":"say","text":"Try the noticeboard by the lift."}
#   JSON
#
# Kinds: say, ask, sections, handback. "cmd" is refused until driving is built.
# Text with a flag shape is refused, so no hint can put a flag in the session
# folder. The folder comes from the integer game id only, and no symlink is
# followed. An "ask" is refused while the owner has guide questions off
# (settings.json). Exit 0 and print "sent seq N", 1 when refused, 2 on misuse.
require 'json'
require 'time'

module CompanionSend
  Refused = Class.new(StandardError)

  SESSIONS = %w[tmp handover companion sessions].freeze
  GAME_ID = /\A[1-9]\d{0,17}\z/
  FLAG_SHAPE = /flag\s*\{/i
  CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F]/
  MAX_TEXT = 2000
  # The server skips longer outbox lines, so writing one would lose it.
  MAX_LINE = 4096
  MAX_SECTIONS = 30
  # Enough of the outbox's end to hold the last whole line.
  TAIL = MAX_LINE * 4
  FIELDS = {
    'say' => { required: %w[text], optional: [] },
    'ask' => { required: %w[text], optional: %w[beat] },
    'sections' => { required: %w[items], optional: [] },
    'handback' => { required: %w[epoch why], optional: [] }
  }.freeze

  module_function

  def root
    File.expand_path('../..', __dir__)
  end

  # The game's session folder, which watch.sh or the server has already made.
  def session_dir(root, game_id)
    raise Refused, 'game id must be a positive whole number' unless game_id.to_s.match?(GAME_ID)

    [*SESSIONS, game_id.to_s].reduce(root) do |dir, part|
      path = File.join(dir, part)
      stat = lstat(path)
      raise Refused, 'no session folder for that game (start watch.sh first)' unless stat
      raise Refused, "refusing #{part}: not a plain folder" unless stat.directory?

      path
    end
  end

  def lstat(path)
    File.lstat(path)
  rescue Errno::ENOENT
    nil
  end

  def check_text(value, name, max: MAX_TEXT)
    raise Refused, "#{name} must be a string" unless value.is_a?(String) && value.valid_encoding?
    raise Refused, "#{name} is empty" if value.strip.empty?
    raise Refused, "#{name} is over #{max} characters" if value.length > max
    raise Refused, "#{name} holds control characters" if value.match?(CONTROL_CHARS)
    raise Refused, "#{name} holds a flag shape; say where to find it instead" if flag_shape?(value)
  end

  # Also catches look-alikes: fullwidth letters and invisible characters.
  def flag_shape?(value)
    value.unicode_normalize(:nfkc).gsub(/\p{Cf}/, '').match?(FLAG_SHAPE)
  end

  # Returns the line's fields, or raises Refused. Unknown keys are refused so
  # nothing rides along on an allowed kind.
  def validate(message)
    raise Refused, 'message must be a JSON object' unless message.is_a?(Hash)

    kind = message['kind']
    raise Refused, 'cmd lines are not allowed: driving is not built yet' if kind == 'cmd'

    spec = FIELDS[kind] if kind.is_a?(String)
    raise Refused, "unknown kind (use #{FIELDS.keys.join(', ')})" unless spec

    keys = message.keys - ['kind']
    missing = spec[:required] - keys
    raise Refused, "missing #{missing.join(', ')}" if missing.any?
    raise Refused, "unknown field for #{kind}" if (keys - spec[:required] - spec[:optional]).any?

    check_fields(message)
    message.slice('kind', *spec[:required], *spec[:optional])
  end

  def check_fields(message)
    check_text(message['text'], 'text') if message.key?('text')
    check_text(message['why'], 'why') if message.key?('why')
    if message.key?('beat') && !(message['beat'].is_a?(String) && message['beat'].match?(/\A[a-z0-9_:-]{1,80}\z/i))
      raise Refused, 'beat must be a short id'
    end
    if message.key?('epoch') && !(message['epoch'].is_a?(Integer) && !message['epoch'].negative?)
      raise Refused, 'epoch must be a whole number'
    end

    check_sections(message['items']) if message.key?('items')
  end

  def check_sections(items)
    unless items.is_a?(Array) && items.size.between?(1, MAX_SECTIONS)
      raise Refused, "items must be a list of 1 to #{MAX_SECTIONS}"
    end

    items.each do |item|
      raise Refused, 'each item is {id, label}' unless item.is_a?(Hash) && item.keys.sort == %w[id label]
      unless item['id'].is_a?(String) && item['id'].match?(/\A(aim|task|room|section):[A-Za-z0-9_-]{1,80}\z/)
        raise Refused, 'item id must look like aim:name, task:name, room:name or section:name'
      end

      check_text(item['label'], 'label', max: 120)
    end
  end

  # Whether the owner has turned the guide's questions off. Read as the server
  # reads it: no settings.json, a symlink or a garbled file means they are on.
  def questions_off?(dir)
    flags = File::RDONLY | File::NOFOLLOW | File::NONBLOCK
    raw = File.open(File.join(dir, 'settings.json'), flags) { |f| f.stat.file? ? f.read(1024) : nil }
    settings = raw && JSON.parse(raw)
    settings.is_a?(Hash) && settings['proactive'] == 'off'
  rescue SystemCallError, JSON::ParserError, EncodingError
    false
  end

  # Appends under flock; seq comes from the file under the same lock.
  def append(dir, fields)
    path = File.join(dir, 'outbox.jsonl')
    stat = lstat(path)
    raise Refused, 'refusing outbox.jsonl: not a plain file' if stat && !stat.file?

    flags = File::RDWR | File::CREAT | File::APPEND | File::NOFOLLOW | File::NONBLOCK
    File.open(path, flags, 0o600) do |file|
      raise Refused, 'refusing outbox.jsonl: not a plain file' unless file.stat.file?

      file.flock(File::LOCK_EX)
      file.seek([file.size - TAIL, 0].max)
      existing = file.read.to_s.force_encoding('UTF-8').scrub('?')
      seq = last_seq(existing) + 1
      # Stamped under the lock, so t never runs backwards against seq.
      line = JSON.generate({ 'seq' => seq, 't' => Time.now.utc.iso8601 }.merge(fields))
      # The newline counts, so the line fits however the reader measures it.
      raise Refused, "line is over #{MAX_LINE} bytes; send less" if line.bytesize >= MAX_LINE

      # A half-written earlier line must not swallow this one.
      lead = existing.empty? || existing.end_with?("\n") ? '' : "\n"
      file.write("#{lead}#{line}\n")
      file.flush
      seq
    end
  rescue Errno::ELOOP
    raise Refused, 'refusing outbox.jsonl: symlink'
  end

  def last_seq(text)
    text.each_line.filter_map { |line| line[/\A\{"seq":(\d+)/, 1]&.to_i }.max || 0
  end

  def run(argv, input: $stdin, out: $stdout, err: $stderr, root: self.root)
    unless argv.size == 1
      err.puts "Usage: send.rb GAME_ID < message.json (kinds: #{FIELDS.keys.join(', ')})"
      return 2
    end
    dir = session_dir(root, argv.first)
    raw = input.read(MAX_LINE * 4).to_s.force_encoding('UTF-8')
    raise Refused, 'message is not valid UTF-8' unless raw.valid_encoding?

    fields = validate(JSON.parse(raw))
    if fields['kind'] == 'ask' && questions_off?(dir)
      raise Refused, 'the owner turned guide questions off; send no "ask" lines (answers go as "say")'
    end

    seq = append(dir, fields)
    out.puts "sent seq #{seq}"
    0
  rescue JSON::ParserError
    # The parser's own message quotes the input, so it is not repeated.
    err.puts 'refused: not one JSON object'
    1
  rescue Refused => e
    err.puts "refused: #{e.message}"
    1
  rescue SystemCallError => e
    err.puts "refused: cannot write (#{e.class.name.split('::').last})"
    1
  end
end

exit CompanionSend.run(ARGV) if $PROGRAM_NAME == __FILE__
