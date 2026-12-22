#!/usr/bin/env ruby
# frozen_string_literal: true

# A short digest of one scenario for the guide session.
#
#   tools/companion/digest.rb SCENARIO                  stages, visible hints, ids
#   tools/companion/digest.rb SCENARIO --stage ANCHOR   that stage's hint layers
#
# It opens only: scenarios/SCENARIO/mission.json, the main game sheet in
# HacktivityLabSheets (named by mission.json), and the scenario file through
# tools/scenario_grep.rb --ids. The VM technical steps sheet is linked, never
# opened. Set BREAK_ESCAPE_LABSHEETS if the sheets repo is somewhere unusual.
#
# Sheet text is printed with the scenario's own secret values (and flag shapes)
# masked. Those values are held in memory only: never printed or logged.
require 'json'
require 'stringio'
require_relative '../scenario_grep'

module CompanionDigest
  Refused = Class.new(StandardError)

  NAME = /\A[a-z0-9][a-z0-9_-]{0,80}\z/i
  LAB_URL = %r{\Ahttps://cliffe\.github\.io/HacktivityLabSheets/labs/([a-z_]+)/([a-z0-9_-]+)/?\z}
  VM_SHEET = /vm[-_]?(technical[-_]?)?steps/i
  SHEET_BASE = 'https://cliffe.github.io/HacktivityLabSheets/labs'
  FACTS = /"(rooms|id|npcType|aimId|taskId|lockType)"\s*:|^\s*"\w+"\s*:\s*\{/
  ID = /\A[a-z][a-z0-9_]*\z/
  MIN_SECRET = 3
  ERB_TAG = /<%.*?%>/
  UNQUOTED_ERB = /"(\w+)"\s*:\s*(<%=.*?%>)/

  module_function

  def default_root
    File.expand_path('../..', __dir__)
  end

  # The sheets repo sits beside the game repo, or beside its parent folder.
  def default_labsheets(root)
    return ENV['BREAK_ESCAPE_LABSHEETS'] if ENV['BREAK_ESCAPE_LABSHEETS']

    dir = root
    3.times do
      dir = File.dirname(dir)
      candidate = File.join(dir, 'HacktivityLabSheets')
      return candidate if File.directory?(candidate)
    end
    nil
  end

  # base/parts..., or nil when missing. Refuses a symlink anywhere below base.
  def plain_file(base, *parts)
    path = base
    parts.each do |part|
      path = File.join(path, part)
      stat = File.lstat(path)
      raise Refused, "refusing symlink: #{part}" if stat.symlink?
    end
    File.file?(path) ? path : nil
  rescue Errno::ENOENT, Errno::ENOTDIR
    nil
  end

  def read(path)
    File.open(path, File::RDONLY | File::NOFOLLOW) { |f| f.read.force_encoding('UTF-8').scrub('?') }
  end

  def mission(root, name)
    path = plain_file(root, 'scenarios', name, 'mission.json')
    path ? JSON.parse(read(path)) : {}
  rescue JSON::ParserError
    {}
  end

  # [category, slug] of the main game sheet, or nil. A URL that names the VM
  # steps sheet is treated as no sheet.
  def sheet_ref(url)
    m = url.to_s.match(LAB_URL)
    m && !m[2].match?(VM_SHEET) ? [m[1], m[2]] : nil
  end

  def sheet_path(labsheets, ref)
    category, slug = ref
    return nil unless labsheets

    [slug.tr('-', '_'), slug].uniq.filter_map { |s| plain_file(labsheets, '_labs', category, "#{s}.md") }.first
  end

  # The companion sheet's published address, found by name only.
  def vm_steps_url(labsheets, ref)
    category, slug = ref
    return nil unless labsheets

    name = "#{slug.tr('_', '-')}-vm-technical-steps"
    File.file?(File.join(labsheets, '_labs', category, "#{name}.md")) ? "#{SHEET_BASE}/#{category}/#{name}/" : nil
  end

  # A pattern matching any of the scenario's secret values as a whole token, or
  # nil when there are none. The lab sheets should never hold one; this is the
  # guard for a sheet that does.
  def secret_pattern(root, name)
    file = scenario_file(root, name)
    return nil unless file

    values = secret_values(read(file).lines)
    return nil if values.empty?

    any = values.sort_by { |v| -v.length }.map { |v| Regexp.escape(v) }.join('|')
    # Part of a comma-grouped number (a sum of money) is not a match: masking it
    # would give the value away.
    Regexp.new("(?<![[:alnum:]])(?!(?<=\\d,)\\d{3}(?!\\d))(?:#{any})(?![[:alnum:]])(?!(?<=\\d),\\d{3}(?!\\d))",
               Regexp::IGNORECASE)
  end

  # scenario_grep's rule, plus the header values behind any ERB tag.
  def secret_values(lines)
    found = ScenarioGrep.secret_values(lines).to_a
    lines.each do |line|
      line.scan(UNQUOTED_ERB) do |key, tag|
        found << tag if key == 'requires' || key.match?(ScenarioGrep::SECRET_KEY)
      end
    end
    found.flat_map { |v| v.match?(ERB_TAG) ? erb_values(v, lines) : [v.gsub(/\\(["\\\/])/, '\1')] }
         .select { |v| v.length >= MIN_SECRET }.uniq
  end

  # Literals in the tag, and literals assigned to any name it uses, following
  # names through further assignments.
  def erb_values(text, lines, seen = {})
    values = text.scan(ScenarioGrep::STRING).map { |s| s[1..-2] }
    text.gsub(ScenarioGrep::STRING, ' ').scan(/[a-z_]\w*/i) do |name|
      next if seen[name]

      seen[name] = true
      lines.each do |line|
        rhs = line[/^\s*(?:<%-?\s*)?#{name}\s*=(?![=~])(.*)/i, 1]
        next unless rhs

        rhs = rhs.sub(/-?%>.*/, '')
        values.concat(erb_values(rhs, lines, seen))
        values.concat(rhs.gsub(ScenarioGrep::STRING, ' ').scan(/\b\d+\b/))
      end
    end
    values
  end

  def hide(text, secrets)
    secrets ? text.gsub(secrets, '[hidden]') : text
  end

  # The stages of the "Stuck? Hints" section: heading, anchor, visible hint and
  # the collapsed tiers. Spoiler blocks are left out.
  def stages(text, secrets = nil)
    list = []
    inside = false
    depth = 0
    tier = nil
    text.each_line(chomp: true) do |line|
      if depth.zero? && line.start_with?('## ')
        inside = line.include?('{#hints}') || line.match?(/\A## Stuck\?/i)
        next
      end
      next unless inside

      if depth.zero? && (m = line.match(/\A### (.*?)(?:\s*\{#([\w-]+)\})?\s*\z/))
        title = hide(m[1], secrets)
        list << { title: title, anchor: m[2] || title.downcase.gsub(/[^a-z0-9]+/, '-'), hints: [], tiers: [] }
      elsif (stage = list.last)
        if line.include?('<details')
          depth += 1
        elsif line.include?('</details>')
          depth -= 1 if depth.positive?
          tier = nil if depth.zero?
        elsif depth == 1 && (summary = line[%r{<summary>(.*?)</summary>}, 1])
          tier = summary.match?(/\Aspoiler/i) ? nil : { summary: hide(summary, secrets), body: [] }
          stage[:tiers] << tier if tier
        elsif depth.positive?
          tier[:body] << hide(line, secrets) if tier
        elsif line.start_with?('> Hint:', '> Warning:')
          stage[:hints] << hide(line.delete_prefix('> '), secrets)
        end
      end
    end
    list
  end

  def scenario_file(root, name)
    %w[scenario.json.erb scenario.json].filter_map { |f| plain_file(root, 'scenarios', name, f) }.first
  end

  def scenario_lines(file)
    out = StringIO.new
    ScenarioGrep.run([FACTS.source, file, '--ids'], out: out, err: StringIO.new)
    out.string.each_line(chomp: true).map { |l| l.sub(/\A#{Regexp.escape(file)}:\d+: /, '') }
  end

  # Rooms (NPC ids and lock types) and aims (task ids), by indentation.
  def facts(lines)
    rooms = {}
    aims = {}
    state = { rooms_at: nil, room_at: nil, room: nil, id: nil, aim: nil }
    lines.each do |line|
      indent = line[/\A */].size
      track_room(line, indent, state, rooms)
      line.scan(/"(id|npcType|aimId|taskId|lockType)"\s*:\s*"([^"]*)"/) do |key, value|
        next unless value.match?(ID)

        case key
        when 'aimId' then aims[state[:aim] = value] ||= []
        when 'taskId' then aims[state[:aim]] << value if state[:aim]
        when 'id' then state[:id] = value
        else note_room_fact(rooms[state[:room]], key, value, state, indent) if state[:room]
        end
      end
    end
    [rooms, aims]
  end

  def track_room(line, indent, state, rooms)
    if line.match?(/\A\s*"rooms"\s*:/)
      state[:rooms_at] = indent
    elsif state[:rooms_at] && (m = line.match(/\A\s*"(\w+)"\s*:\s*\{/))
      if indent <= state[:rooms_at]
        state.merge!(rooms_at: nil, room: nil)
      elsif indent <= (state[:room_at] ||= indent)
        state[:room] = m[1]
        state[:id] = nil
        rooms[m[1]] = { npcs: [], door: nil, locks: [] }
      end
    end
  end

  # An id followed by npcType is an NPC. A lockType indented as a room's own key
  # is its door; any deeper one is on something inside.
  def note_room_fact(room, key, value, state, indent)
    if key == 'npcType'
      room[:npcs] << state[:id] if state[:id]
      state[:id] = nil
    elsif indent == state[:room_at] + 2
      room[:door] = value
    else
      room[:locks] << value
    end
  end

  def overview(name, root, labsheets)
    info = mission(root, name)
    ref = sheet_ref(info['lab_sheet_url'])
    out = ["Scenario: #{name} (#{info['display_name'] || 'no display name'})",
           "VM mission: #{info['secgen_scenario'] ? 'yes' : 'no'}"]
    out.concat(sheet_overview(labsheets, ref, info['lab_sheet_url'], secret_pattern(root, name)))
    out.concat(scenario_overview(root, name))
  end

  def sheet_overview(labsheets, ref, url, secrets)
    path = ref && sheet_path(labsheets, ref)
    return ['', 'No walkthrough sheet found: hint from the scenario ids only.'] unless path

    out = ["Walkthrough: #{url}"]
    vm = vm_steps_url(labsheets, ref)
    out << "VM steps (give the link, never the steps): #{vm}" if vm
    out << '' << '## Hint stages (--stage ANCHOR for the deeper layers)'
    stages(read(path), secrets).each do |s|
      out << "- [#{s[:anchor]}] #{s[:title]}"
      s[:hints].grep(/\AHint:/).each { |h| out << "  #{h}" }
    end
    out
  end

  def scenario_overview(root, name)
    file = scenario_file(root, name)
    return ['', 'No scenario file.'] unless file

    rooms, aims = facts(scenario_lines(file))
    out = ['', '## Rooms']
    rooms.each do |id, room|
      parts = []
      parts << "npcs #{room[:npcs].join(', ')}" if room[:npcs].any?
      parts << "door lock #{room[:door]}" if room[:door]
      parts << "locks inside #{room[:locks].tally.map { |t, n| n > 1 ? "#{t} x#{n}" : t }.join(', ')}" if room[:locks].any?
      out << "- #{id}#{": #{parts.join('; ')}" if parts.any?}"
    end
    out << '' << '## Aims'
    aims.each { |aim, tasks| out << "- #{aim}: #{tasks.join(', ')}" }
    out
  end

  def stage_detail(name, anchor, root, labsheets)
    ref = sheet_ref(mission(root, name)['lab_sheet_url'])
    path = ref && sheet_path(labsheets, ref)
    raise Refused, 'no walkthrough sheet for that scenario' unless path

    stage = stages(read(path), secret_pattern(root, name)).find { |s| s[:anchor] == anchor }
    raise Refused, 'no such stage anchor' unless stage

    out = [stage[:title], *stage[:hints]]
    stage[:tiers].each { |t| out << '' << "[#{t[:summary]}]" << t[:body].join("\n").strip }
    out
  end

  def run(argv, out: $stdout, err: $stderr, root: default_root, labsheets: default_labsheets(root))
    name, flag, anchor = argv
    unless name&.match?(NAME) && (argv.size == 1 || (argv.size == 3 && flag == '--stage'))
      err.puts 'Usage: digest.rb SCENARIO [--stage ANCHOR]'
      return 2
    end
    raise Refused, 'no such scenario' unless File.directory?(File.join(root, 'scenarios', name))

    lines = anchor ? stage_detail(name, anchor, root, labsheets) : overview(name, root, labsheets)
    out.puts lines.join("\n").gsub(/flag\s*\{[^}\n]*\}?/i, '[flag]')
    0
  rescue Refused => e
    err.puts "refused: #{e.message}"
    1
  end
end

exit CompanionDigest.run(ARGV) if $PROGRAM_NAME == __FILE__
