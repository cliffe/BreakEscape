#!/usr/bin/env ruby
# frozen_string_literal: true

# What changed in a scenario since the owner last played it.
#
#   tools/companion/changed.rb SCENARIO [--game GAME_ID]   (GAME_ID: the game being played now)
#   tools/companion/changed.rb --record GAME_ID            (at the end of a play)
#
# The last played commit comes from tmp/handover/companion/sessions/_history.json,
# or else from the newest other session's meta.json. It prints commit subjects,
# changed files, and the ids or ink knots around the changed lines. Changed lines
# themselves are never printed (PINs and passwords live there): ids pass
# scenario_grep's rule, and subjects and file names have secret values and long
# digit runs masked. Uncommitted and untracked files count as changes.
require 'json'
require 'open3'
require 'securerandom'
require 'time'
require_relative 'digest'

module CompanionChanged
  Refused = Class.new(StandardError)

  SESSIONS = %w[tmp handover companion sessions].freeze
  HISTORY = '_history.json'
  GAME_ID = /\A[1-9]\d{0,17}\z/
  COMMIT = /\A[0-9a-f]{7,40}\z/
  SCENARIO_FILE = /(\A|\/)scenario\.json(\.erb)?\z/
  KNOT = /\A\s*={2,}\s*(?:function\s+)?(\w+)/
  INK_STRING = /\A\s*(?:VAR|CONST)\s+\w+\s*=\s*"([^"]*)"/
  HUNK = /\A@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/
  TOKEN = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[{}\[\]:,]/
  # Object keys that only group things: not worth naming on their own.
  GROUP_KEYS = %w[rooms objects npcs].freeze
  MAX_COMMITS = 30
  MAX_FILES = 60

  Frame = Struct.new(:parent, :object, :key, :id, :depth)

  module_function

  def default_root
    File.expand_path('../..', __dir__)
  end

  # --- the session files ---

  # root/tmp/handover/companion/sessions/parts..., or nil when missing. No symlink is followed.
  def session_file(root, *parts)
    CompanionDigest.plain_file(root, *SESSIONS, *parts)
  rescue CompanionDigest::Refused => e
    raise Refused, e.message
  end

  def read_json(path)
    value = JSON.parse(CompanionDigest.read(path))
    value.is_a?(Hash) ? value : {}
  rescue JSON::ParserError, SystemCallError
    {}
  end

  def usable?(entry)
    entry.is_a?(Hash) && entry['commit'].is_a?(String) && entry['commit'].match?(COMMIT)
  end

  def history(root)
    path = session_file(root, HISTORY)
    path ? read_json(path) : {}
  end

  # The last play of the scenario: { 'commit', 'played_at' }, or nil.
  def last_play(root, name, current)
    entry = history(root)[name]
    return entry if usable?(entry) && entry['game_id'].to_s != current.to_s

    newest_meta(root, name, current)
  end

  def newest_meta(root, name, current)
    dir = File.join(root, *SESSIONS)
    return nil unless File.directory?(dir)

    metas = Dir.children(dir).filter_map do |id|
      next unless id.match?(GAME_ID) && id != current.to_s

      meta = meta_for(root, id)
      play_of(meta) if usable?(meta) && meta['scenario'] == name
    end
    metas.max_by { |m| m['played_at'] }
  end

  def play_of(meta)
    play = { 'commit' => meta['commit'], 'played_at' => meta['started_at'].to_s }
    play['dirty'] = true if meta['dirty'] == true
    play
  end

  # A symlinked session folder or meta.json is skipped.
  def meta_for(root, id)
    path = session_file(root, id, 'meta.json')
    path ? read_json(path) : {}
  rescue Refused
    {}
  end

  def record(root, id)
    raise Refused, 'game id must be a positive whole number' unless id.to_s.match?(GAME_ID)

    path = session_file(root, id, 'meta.json')
    raise Refused, 'no meta.json for that game' unless path

    meta = read_json(path)
    name = meta['scenario']
    unless usable?(meta) && name.is_a?(String) && name.match?(CompanionDigest::NAME)
      raise Refused, 'meta.json has no scenario and commit'
    end

    with_history_lock(root) do
      all = history(root)
      all[name] = play_of(meta).merge('game_id' => id.to_i)
      write_history(root, all)
    end
    name
  end

  # Two plays recorded at once must not lose one.
  def with_history_lock(root)
    path = File.join(root, *SESSIONS, '.history.lock')
    File.open(path, File::RDWR | File::CREAT | File::NOFOLLOW, 0o600) do |f|
      f.flock(File::LOCK_EX)
      yield
    end
  end

  def write_history(root, all)
    dir = File.join(root, *SESSIONS)
    tmp = File.join(dir, ".#{HISTORY}.#{SecureRandom.hex(8)}")
    File.open(tmp, File::WRONLY | File::CREAT | File::EXCL | File::NOFOLLOW, 0o600) do |f|
      f.write("#{JSON.pretty_generate(all)}\n")
    end
    File.rename(tmp, File.join(dir, HISTORY))
  end

  # --- git ---

  # Output of a git command, or nil when it fails.
  def git(root, *args)
    out, status = Open3.capture2('git', '-C', root, '--literal-pathspecs', *args, err: File::NULL)
    status.success? ? out.force_encoding('UTF-8').scrub('?') : nil
  end

  # [[status, path]] under the scenario folder, committed or not.
  def changed_files(root, commit, folder)
    fields = git(root, 'diff', '--name-status', '--no-renames', '-z', commit, '--', folder).to_s.split("\0")
    untracked = git(root, 'ls-files', '--others', '--exclude-standard', '-z', '--', folder).to_s.split("\0")
    fields.each_slice(2).to_a + untracked.map { |path| ['?', path] }
  end

  # New-side line numbers (from 1) that differ from the commit. A pure removal
  # counts as the line it followed.
  def changed_lines(root, commit, path, total)
    out = git(root, 'diff', '-U0', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', commit, '--', path)
    out.to_s.each_line.flat_map do |line|
      m = line.match(HUNK)
      next [] unless m

      start = m[1].to_i
      count = m[2] ? m[2].to_i : 1
      count.zero? ? [[start, 1].max] : (start...(start + count)).to_a
    end.select { |n| n <= total }.uniq
  end

  # --- ids ---

  # For each line, the deepest objects or arrays that were open on it.
  def frames_by_line(lines, erb)
    # ERB tags, multi-line ones too, become "0"; the JSON around them keeps its brackets and lines.
    lines = lines.join.gsub(/<%.*?%>/m) { |tag| "0#{"\n" * tag.count("\n")}" }.lines if erb
    root = Frame.new(nil, true, nil, nil, 0)
    top = root
    key = last = nil
    lines.map do |line|
      deepest = [top]
      line.scan(TOKEN) do |token|
        case token
        when '{', '['
          top = Frame.new(top, token == '{', key, nil, top.depth + 1)
          key = last = nil
          deepest = [top] if top.depth > deepest.first.depth
          deepest << top if top.depth == deepest.first.depth && !deepest.include?(top)
        when '}', ']'
          top = top.parent || root
          key = last = nil
        when ':' then key = last
        when ',' then key = last = nil
        else
          value = token[1..-2]
          top.id = value if key == 'id' && top.object
          last = value
        end
      end
      deepest
    end
  end

  # "room/thing": the nearest showable id or object key, and the one above it.
  def frame_name(frame, blocked)
    names = []
    while frame && names.size < 2
      name = [frame.id, (frame.key if frame.object)].find do |s|
        s && !GROUP_KEYS.include?(s) && ScenarioGrep.show_id?(s, blocked)
      end
      names.unshift(name) if name
      frame = frame.parent
    end
    names.empty? ? '(top level)' : names.join('/')
  end

  def knot_name(lines, number, blocked)
    index = (number - 1).downto(0).find { |i| lines[i].match?(KNOT) }
    return '(top of file)' unless index

    name = lines[index][KNOT, 1]
    ScenarioGrep.show_id?(name, blocked) ? name : '(a knot)'
  end

  def names_in(root, commit, path, blocked)
    file = CompanionDigest.plain_file(root, *path.split('/'))
    return [] unless file

    lines = CompanionDigest.read(file).lines
    numbers = changed_lines(root, commit, path, lines.size)
    # An untracked file has no diff: all of it is new.
    numbers = (1..lines.size).to_a if numbers.empty? && git(root, 'ls-files', '--error-unmatch', '--', path).nil?
    if path.end_with?('.ink')
      numbers.map { |n| knot_name(lines, n, blocked) }.uniq
    else
      frames = frames_by_line(lines, path.end_with?('.erb'))
      numbers.flat_map { |n| frames[n - 1] }.map { |f| frame_name(f, blocked) }.uniq
    end
  rescue CompanionDigest::Refused
    []
  end

  # --- secrets ---

  # Secret values and ERB header values of the scenario's files, and the string
  # values of changed ink files' VARs, now and at the commit. Held in memory only.
  # A secret written only in ink prose is not caught.
  def blocklist(root, commit, folder, paths)
    scenario = paths.grep(SCENARIO_FILE) |
               %w[scenario.json.erb scenario.json].map { |f| "#{folder}/#{f}" }
    set = scenario.each_with_object(Set.new) do |path, set|
      now = CompanionDigest.plain_file(root, *path.split('/'))
      [now && CompanionDigest.read(now), git(root, 'show', "#{commit}:#{path}")].compact.each do |text|
        lines = text.lines
        set.merge(ScenarioGrep.header_blocklist(lines, ScenarioGrep.hidden_lines(lines, path.end_with?('.erb'))))
        set.merge(ScenarioGrep.secret_values(lines))
        set.merge(CompanionDigest.secret_values(lines).map(&:downcase))
      end
    end
    set.merge(ink_strings(root, commit, paths.grep(/\.ink\z/)))
  end

  def ink_strings(root, commit, paths)
    paths.flat_map do |path|
      now = begin
        CompanionDigest.plain_file(root, *path.split('/'))
      rescue CompanionDigest::Refused
        nil
      end
      [now && CompanionDigest.read(now), git(root, 'show', "#{commit}:#{path}")].compact.flat_map do |text|
        text.lines.filter_map { |line| line[INK_STRING, 1]&.downcase }
      end
    end
  end

  def safe_text(text, secrets)
    out = text.gsub(/[[:cntrl:]]/, ' ').gsub(/flag\s*\{[^}]*\}?/i, '[flag]')
    values = secrets.select { |v| v.length >= CompanionDigest::MIN_SECRET }.sort_by { |v| -v.length }
    if values.any?
      any = values.map { |v| Regexp.escape(v) }.join('|')
      out = out.gsub(Regexp.new("(?<![[:alnum:]])(?:#{any})(?![[:alnum:]])", Regexp::IGNORECASE), '[hidden]')
    end
    out.gsub(/\d{3,}/, '[N]')[0, 160]
  end

  # --- the report ---

  def report(root, name, current)
    last = last_play(root, name, current)
    return ["No earlier play of #{name} is recorded."] unless last

    commit = last['commit']
    head = "Last played: commit #{commit[0, 10]}"
    unless git(root, 'cat-file', '-e', "#{commit}^{commit}")
      return [head, 'That commit is not in this checkout, so there is nothing to compare.']
    end

    folder = "scenarios/#{name}"
    subjects = git(root, 'log', '--format=%s', '--no-decorate', "#{commit}..HEAD", '--', folder).to_s.lines(chomp: true)
    files = changed_files(root, commit, folder)
    return [head, "Nothing in #{folder} has changed since."] if subjects.empty? && files.empty?

    head = [head]
    head << 'The last play had uncommitted changes, so some of this may not be new.' if last['dirty'] == true
    [*head, *describe(root, commit, folder, subjects, files)]
  end

  def describe(root, commit, folder, subjects, files)
    secrets = blocklist(root, commit, folder, files.map(&:last))
    out = []
    out << '' << '## Commits' if subjects.any?
    out.concat(subjects.first(MAX_COMMITS).map { |s| "- #{safe_text(s, secrets)}" })
    out << "- and #{subjects.size - MAX_COMMITS} more" if subjects.size > MAX_COMMITS
    out << '' << '## Files changed'
    out.concat(files.first(MAX_FILES).map { |status, path| "#{status} #{safe_text(path, secrets)}" })
    out << "and #{files.size - MAX_FILES} more" if files.size > MAX_FILES
    ids = files.filter_map do |status, path|
      next if status == 'D' || !(path.match?(SCENARIO_FILE) || path.end_with?('.ink'))

      names = names_in(root, commit, path, secrets)
      "- #{safe_text(path.delete_prefix("#{folder}/"), secrets)}: #{names.join(', ')}" if names.any?
    end
    out << '' << '## Changed ids' if ids.any?
    out.concat(ids)
  end

  def run(argv, out: $stdout, err: $stderr, root: default_root)
    first, flag, id = argv
    if first == '--record' && argv.size == 2
      out.puts "recorded #{record(root, flag)}"
    elsif first&.match?(CompanionDigest::NAME) &&
          (argv.size == 1 || (argv.size == 3 && flag == '--game' && id.match?(GAME_ID)))
      raise Refused, 'no such scenario' unless File.directory?(File.join(root, 'scenarios', first))

      out.puts report(root, first, id)
    else
      err.puts 'Usage: changed.rb SCENARIO [--game GAME_ID] | changed.rb --record GAME_ID'
      return 2
    end
    0
  rescue Refused => e
    err.puts "refused: #{e.message}"
    1
  rescue SystemCallError => e
    err.puts "refused: cannot read or write (#{e.class.name.split('::').last})"
    1
  end
end

exit CompanionChanged.run(ARGV) if $PROGRAM_NAME == __FILE__
