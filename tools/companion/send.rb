#!/usr/bin/env ruby
# frozen_string_literal: true

# The only way the guide session writes to a play session: appends one checked
# line to that game's outbox.jsonl.
#
#   tools/companion/send.rb GAME_ID <<'JSON'
#   {"kind":"say","text":"Try the noticeboard by the lift."}
#   JSON
#
# Kinds: say, ask, sections, handback, cmd. A "cmd" (steps for the owner's page
# to run) is refused unless control.json says the guide holds control at the
# line's epoch and hand-over, and a guide is watching (watch.sh holds
# watch.lock); its steps are checked against companion/rules.json.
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
    'handback' => { required: %w[epoch why], optional: [] },
    'cmd' => { required: %w[epoch handover steps], optional: %w[note goal] }
  }.freeze
  RULES = File.expand_path('../../public/break_escape/js/companion/rules.json', __dir__)
  HANDOVER = /\A[0-9a-f]{16}\z/
  SECTION_ID = /\A(aim|task|room|section):[A-Za-z0-9_-]{1,80}\z/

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
    spec = FIELDS[kind] if kind.is_a?(String)
    raise Refused, "unknown kind (use #{FIELDS.keys.join(', ')})" unless spec

    keys = message.keys - ['kind']
    missing = spec[:required] - keys
    raise Refused, "missing #{missing.join(', ')} for #{kind}" if missing.any?
    raise Refused, "unknown field for #{kind}" if (keys - spec[:required] - spec[:optional]).any?

    kind == 'cmd' ? check_cmd(message, rules) : check_fields(message)
    message.slice('kind', *spec[:required], *spec[:optional])
  end

  # --- cmd ---

  # The rules table the page and the server use. Read beside this script, never
  # under the root its tests override.
  def rules
    @rules ||= begin
      parsed = JSON.parse(File.open(RULES, File::RDONLY | File::NOFOLLOW, &:read))
      raise Refused, 'cmd: rules.json is not a rules table' unless parsed.is_a?(Hash) && parsed['ops'].is_a?(Hash)

      parsed
    end
  rescue SystemCallError, JSON::ParserError
    raise Refused, 'cmd: cannot read rules.json'
  end

  def check_cmd(message, rules)
    epoch = message['epoch']
    raise Refused, 'cmd: epoch must be a whole number' unless epoch.is_a?(Integer) && !epoch.negative? && epoch.to_s.length <= 18
    raise Refused, 'cmd: handover must be 16 hex characters' unless message['handover'].is_a?(String) && message['handover'].match?(HANDOVER)

    steps = message['steps']
    unless steps.is_a?(Array) && steps.size.between?(1, rules['max_steps'].to_i)
      raise Refused, "cmd: steps must be a list of 1 to #{rules['max_steps']}"
    end

    steps.each_with_index { |step, i| check_step(step, i + 1, rules) }
    check_note(message['note'], rules) if message.key?('note')
    check_goal(message['goal'], rules) if message.key?('goal')
  end

  def check_step(step, number, rules)
    fields = step.is_a?(Hash) && step['op'].is_a?(String) ? rules['ops'][step['op']] : nil
    raise Refused, "cmd: step #{number} has an unknown op (use #{rules['ops'].keys.join(', ')})" unless fields.is_a?(Hash)
    raise Refused, "cmd: step #{number} has a field #{step['op']} does not take" unless (step.keys - ['op'] - fields.keys.map { |k| k.delete_suffix('?') }).empty?

    fields.each do |name, type|
      key = name.delete_suffix('?')
      next if !step.key?(key) && name.end_with?('?')
      raise Refused, "cmd: step #{number} (#{step['op']}) needs #{key}" unless step.key?(key)
      raise Refused, "cmd: step #{number} (#{step['op']}) has a bad #{key}" unless value_ok?(rules, type, step[key])
    end
  end

  def value_ok?(rules, type, value)
    case type
    when 'id' then value.is_a?(String) && value.match?(/\A(?:#{rules['id_pattern']})\z/)
    when 'target' then value_ok?(rules, 'id', value) || door_id?(rules, value)
    when 'dir' then value.is_a?(String) && Array(rules['dirs']).include?(value)
    when 'key' then value.is_a?(String) && Array(rules['keys']).include?(value)
    else
      spec = rules[type]
      if spec.is_a?(Array) && spec.size == 2 && spec.all?(Integer)
        value.is_a?(Integer) && value.between?(*spec)
      else
        spec.is_a?(Array) && value.is_a?(String) && spec.include?(value)
      end
    end
  end

  # A door's id (door:<room>-><room>), the one id that holds ">".
  def door_id?(rules, value)
    pattern = rules['door_id_pattern']
    pattern.is_a?(String) && value.is_a?(String) && value.match?(/\A(?:#{pattern})\z/)
  end

  def check_note(note, rules)
    raise Refused, 'cmd: note must be a string' unless note.is_a?(String) && note.valid_encoding?
    raise Refused, "cmd: note is over #{rules['note_max']} characters" if note.length > rules['note_max'].to_i
    raise Refused, 'cmd: note holds control characters' if note.match?(CONTROL_CHARS)
    raise Refused, 'cmd: note holds a flag shape' if flag_shape?(note)
  end

  def check_goal(goal, rules)
    ok = goal.is_a?(Hash) && (goal.keys - %w[type id]).empty? && Array(rules['goal_types']).include?(goal['type'])
    ok &&= !goal.key?('id') || (goal['id'].is_a?(String) && goal['id'].match?(SECTION_ID) && goal['id'].start_with?("#{goal['type']}:"))
    raise Refused, "cmd: goal must be {type, id?} with type in #{Array(rules['goal_types']).join(', ')}" unless ok
  end

  # Opens the folder's .lock (the server's with_lock file) and holds it for the block.
  def with_folder_lock(dir)
    path = File.join(dir, '.lock')
    stat = lstat(path)
    raise Refused, 'refusing .lock: not a plain file' if stat && !stat.file?

    File.open(path, File::RDWR | File::CREAT | File::NOFOLLOW | File::NONBLOCK, 0o600) do |file|
      raise Refused, 'refusing .lock: not a plain file' unless file.stat.file?

      file.flock(File::LOCK_EX)
      yield
    end
  rescue Errno::ELOOP
    raise Refused, 'refusing .lock: symlink'
  end

  # Refused unless control.json says the guide holds control at this epoch and hand-over.
  # Read only: a lapse that is due is the server's to write.
  def check_control(dir, fields)
    flags = File::RDONLY | File::NOFOLLOW | File::NONBLOCK
    raw = File.open(File.join(dir, 'control.json'), flags) { |f| f.stat.file? ? f.read(4096) : nil }
    control = raw && JSON.parse(raw)
    raise Refused, 'cmd: control.json is not readable' unless control.is_a?(Hash)
    raise Refused, 'cmd: the owner holds control; wait for a hand-over' unless control['holder'] == 'guide'
    unless control['epoch'] == fields['epoch'] && control['handover'] == fields['handover']
      raise Refused, "cmd: stale epoch or hand-over (control is at epoch #{control['epoch'].to_i})"
    end
  rescue Errno::ENOENT
    raise Refused, 'cmd: the owner holds control; wait for a hand-over'
  rescue SystemCallError, JSON::ParserError, EncodingError
    raise Refused, 'cmd: control.json is not readable'
  end

  # A guide is watching when watch.sh holds watch.lock: a non-blocking lock on it fails.
  def check_watcher(dir)
    path = File.join(dir, 'watch.lock')
    File.open(path, File::RDONLY | File::NOFOLLOW | File::NONBLOCK) do |file|
      raise Refused, 'cmd: watch.lock is not a plain file' unless file.stat.file?

      if file.flock(File::LOCK_EX | File::LOCK_NB)
        file.flock(File::LOCK_UN)
        raise Refused, 'cmd: no guide is watching this game (start watch.sh)'
      end
    end
  rescue Errno::ENOENT, Errno::ELOOP
    raise Refused, 'cmd: no guide is watching this game (start watch.sh)'
  end

  # Checks control and appends under the folder lock, so no take-back lands in between.
  def send_cmd(dir, fields)
    check_watcher(dir)
    with_folder_lock(dir) do
      check_control(dir, fields)
      append(dir, fields)
    end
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

    seq = fields['kind'] == 'cmd' ? send_cmd(dir, fields) : append(dir, fields)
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
