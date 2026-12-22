#!/usr/bin/env ruby
# frozen_string_literal: true

# Check that quoted in-game names in HacktivityLabSheets lab sheets still exist
# in the matching Break Escape scenario.
#
# Usage:
#   tools/sheet-names-check.rb [--hls DIR] [--root DIR] [--strict] <sheet.md>...
#   tools/sheet-names-check.rb [--hls DIR] [--root DIR] [--strict] --mission ID
#
# What it checks:
#   Maps each sheet to scenarios/<id>/scenario.json.erb (mission.json
#   lab_sheet_url first, then the filename, then front-matter source). Renders
#   the ERB with BreakEscape::ScenarioBinding, the same path the validator uses.
#   Collects room door signs and ids, object names, item names, NPC displayName
#   values, and ink displayName comments. Pulls candidate names from the sheet
#   (**bold**, "quoted", and Title Case phrases of 2-5 words), skipping headings,
#   code spans, image alt text, tool names and common words. A candidate is also
#   accepted when it is an instruction around a name ("Ask X", "Confronting X"),
#   an owner's possessive before a name, a person's short form ("Dr Surname"),
#   the sheet's own heading, or an organisation name or file_name that the
#   scenario's text uses. --mission takes a full id or a unique prefix (m02).
#   Prints sheet:line, candidate, best
#   suggestion for each candidate with no close match. Warnings only (exit 0)
#   unless --strict (exit 1). Usage errors exit 2. Prints names only, never
#   codes, PINs, passwords or flag values. Read-only: it writes nothing.
#
# Env:
#   HLS_DIR   HacktivityLabSheets checkout. Else --hls, then
#             $(dirname <BE main tree>)/../HacktivityLabSheets, then
#             <BE main tree>/../HacktivityLabSheets, then ../HacktivityLabSheets.
#             The main tree is the parent of `git rev-parse --git-common-dir`.
#
# Examples:
#   tools/sheet-names-check.rb --mission m07_architects_gambit
#   tools/sheet-names-check.rb --hls "$HLS_DIR" path/to/m10_full_disclosure.md
#   tools/sheet-names-check.rb --strict --mission m10_full_disclosure

require 'json'
require 'optparse'
require 'set'

BE_CHECKOUT = File.expand_path('..', __dir__)
require File.join(BE_CHECKOUT, 'lib', 'break_escape', 'scenario_binding')

module SheetNamesCheck
  ROOM_NOUNS = %w[
    room hall vault floor office tunnel post gallery core checkpoint chamber
    wing lab vaults rooms halls
  ].freeze
  GENERIC_EXTRA = %w[the a an room hall door rooms halls].freeze
  WEAK = %w[
    security card room hall sheet log flag host file home clock mission guide
    console control door key code server field plant duty shift note notes
    copy access system terminal station panel board kit pick lock badge vault
    office floor post core gallery tunnel body software lifecycle operations
    cloning history print site standard person bought late state monitoring
    release
  ].freeze
  STOP = %w[
    the a an of and or to in on at for from with by as is it its this that
    these those your you their our my his her be been being was were are
    into onto over under after before then than not no yes if when while
  ].freeze
  TOOLS = %w[
    nmap ssh sudo curl wget docker kubectl awk sed grep cat ls chmod chown
    ping traceroute nc netcat ncat hydra john hashcat nikto gobuster dirb
    smbclient rpcclient enum4linux linpeas winpeas msfconsole metasploit
    cyberchef base64 kali linux unix bash sh python ruby perl php node npm
    git gh vi vim nano tmux screen tcpdump wireshark burp zap
  ].freeze
  LABELS = %w[
    where goal lock clue hint nudge steps recipe note tip warning question
    action submit input purpose overview tags categories type difficulty
    source author license title description
  ].freeze
  LABEL_PHRASES = [
    'lock wants', 'learn it', 'to learn more in game', 'getting started',
    'how to use this sheet', 'how to play', 'stuck hints stage by stage',
    'after the game', 'after the game questions and exercises',
    'optional side content', 'further reading', 'what you did',
    'the route at a glance', 'from base64', 'to base64', 'full disclosure',
    'concepts', 'nudge', 'steps', 'recipe', 'show'
  ].freeze
  SECRETISH = /\A(?:\d{3,}|flag\{.*\}|.+(?:password|passwd|pin|secret|token))\z/i
  # Imperatives that open an instruction in a lab sheet. Gerunds are matched by
  # their -ing ending, and only ever in front of a name that exists.
  VERBS = %w[
    accept answer ask call carry check choose clone collect confront copy crack
    decode drop enter examine find finish follow get give go grab leave look
    meet name open pick plug press pull push read refuse return run scan search
    send show sign speak start stop submit take talk tell try type unlock use
    visit wait watch
  ].freeze
  HONORIFICS = %w[dr mr mrs ms prof professor sir].freeze
  # Last words of an organisation's name: cover-story firms and cells live in
  # the scenario's prose, not in any name field.
  ORG_NOUNS = %w[
    agency bank company corporation foundation group inc incorporated labs ltd
    media services syndicate trust
  ].freeze
  # names: everything quotable. rooms/people: for "Room Person" runs in prose.
  # text: the scenario's own wording, comments excluded.
  # tails: end-of-name aliases, good for matching but not a name's opening words.
  Catalog = Struct.new(:names, :rooms, :people, :text, :tails)

  module_function

  def run(argv, out: $stdout, err: $stderr)
    opts = { strict: false, hls: nil, root: nil, mission: nil }
    parser = OptionParser.new do |o|
      o.banner = 'Usage: tools/sheet-names-check.rb [--hls DIR] [--root DIR] [--strict] <sheet.md>... | --mission ID'
      o.on('--hls DIR', 'HacktivityLabSheets checkout') { |v| opts[:hls] = v }
      o.on('--root DIR', 'Break Escape tree that holds scenarios/') { |v| opts[:root] = v }
      o.on('--mission ID', 'Check every HLS sheet for this mission id') { |v| opts[:mission] = v }
      o.on('--strict', 'Exit 1 when any unmatched candidate is found') { opts[:strict] = true }
      o.on('-h', '--help') { out.puts o; return 0 }
    end
    rest = parser.parse(argv)
    if rest.empty? && opts[:mission].to_s.empty?
      err.puts parser.banner
      return 2
    end

    root = scenario_root(opts[:root])
    unless root && File.directory?(File.join(root, 'scenarios'))
      err.puts 'sheet-names-check: cannot find scenarios/ (pass --root or run inside the Break Escape tree)'
      return 2
    end

    sheets = rest.dup
    if opts[:mission]
      hls = resolve_hls(opts[:hls], err)
      return 2 unless hls

      opts[:mission] = full_mission_id(root, opts[:mission], err)
      return 2 unless opts[:mission]

      found = sheets_for_mission(hls, opts[:mission], root)
      if found.empty?
        err.puts "sheet-names-check: no lab sheets found for #{opts[:mission]} under #{hls}"
        return 2
      end
      sheets.concat(found)
    end

    sheets.uniq!
    warnings = 0
    sheets.each do |sheet|
      path = File.expand_path(sheet)
      unless File.file?(path)
        # Bare filenames are looked up in HLS.
        hls = resolve_hls(opts[:hls], err)
        return 2 unless hls

        alt = find_sheet(hls, sheet)
        unless alt
          err.puts "sheet-names-check: sheet not found: #{sheet}"
          return 2
        end
        path = alt
      end

      mission = opts[:mission] || mission_for_sheet(path, root)
      unless mission
        err.puts "sheet-names-check: cannot map #{path} to a scenario"
        return 2
      end

      names = load_names(root, mission)
      unless names
        err.puts "sheet-names-check: cannot load scenario for #{mission}"
        return 2
      end

      scan_sheet(path, names).each do |hit|
        suggestion = hit[:suggestion] || '(no close match)'
        out.puts "#{path}:#{hit[:line]}, #{hit[:candidate]}, #{suggestion}"
        warnings += 1
      end
    end

    return 1 if opts[:strict] && warnings.positive?

    0
  rescue OptionParser::ParseError => e
    err.puts e.message
    2
  end

  def full_mission_id(root, given, err)
    ids = Dir.children(File.join(root, 'scenarios')).select { |d| File.directory?(File.join(root, 'scenarios', d)) }
    return given if ids.include?(given)

    matches = ids.select { |id| id.start_with?("#{given}_") }.sort
    return matches.first if matches.size == 1

    problem = matches.empty? ? 'no scenario matches' : "ambiguous (#{matches.join(', ')}):"
    err.puts "sheet-names-check: #{problem} --mission #{given}; use the full scenario id"
    nil
  end

  def scenario_root(explicit)
    return File.expand_path(explicit) if explicit && !explicit.empty?

    top = git_stdout('rev-parse', '--show-toplevel')
    return top if top && File.directory?(File.join(top, 'scenarios'))

    BE_CHECKOUT
  end

  def main_tree
    common = git_stdout('rev-parse', '--git-common-dir')
    if common
      common = File.expand_path(common)
      return File.dirname(common)
    end
    scenario_root(nil)
  end

  def resolve_hls(explicit, err)
    if explicit && !explicit.empty?
      expanded = File.expand_path(explicit)
      return expanded if File.directory?(expanded)

      err.puts "sheet-names-check: HacktivityLabSheets not found at --hls #{explicit}"
      return nil
    end

    env = ENV['HLS_DIR'].to_s
    unless env.empty?
      expanded = File.expand_path(env)
      return expanded if File.directory?(expanded)

      err.puts "sheet-names-check: HacktivityLabSheets not found at HLS_DIR=#{env}"
      return nil
    end

    main = main_tree
    candidates = [
      File.expand_path(File.join(File.dirname(main), '..', 'HacktivityLabSheets')),
      File.expand_path(File.join(main, '..', 'HacktivityLabSheets')),
      File.expand_path('../HacktivityLabSheets')
    ]
    candidates.each do |dir|
      return dir if File.directory?(dir)
    end
    err.puts 'sheet-names-check: HacktivityLabSheets not found. Set HLS_DIR or pass --hls DIR.'
    nil
  end

  def git_stdout(*args)
    out = IO.popen(['git', *args], err: File::NULL, &:read)
    return nil unless $?.success?

    text = out.to_s.strip
    text.empty? ? nil : text
  rescue StandardError
    nil
  end

  def mission_index(root)
    by_slug = {}
    Dir.glob(File.join(root, 'scenarios', '*', 'mission.json')).each do |path|
      id = File.basename(File.dirname(path))
      data = JSON.parse(File.read(path))
      url = data['lab_sheet_url'].to_s
      slug = url[%r{/labs/[^/]+/([^/]+)/?}, 1]
      by_slug[slug] = id if slug
      by_slug[id] = id
      by_slug[id.tr('_', '-')] = id
    rescue JSON::ParserError
      next
    end
    by_slug
  end

  def mission_for_sheet(path, root)
    index = mission_index(root)
    base = File.basename(path, '.md')
    stripped = base.sub(/-vm-technical-steps\z/, '').sub(/_vm_technical_steps\z/, '')
    [stripped, stripped.tr('-', '_'), stripped.tr('_', '-')].each do |key|
      return index[key] if index[key]
    end

    source = front_matter_value(path, 'source')
    if source && (m = source[%r{scenarios/([A-Za-z0-9_]+)}])
      return m[1] if File.directory?(File.join(root, 'scenarios', m[1]))
    end

    [stripped, stripped.tr('-', '_')].each do |key|
      folder = key.tr('-', '_')
      return folder if File.directory?(File.join(root, 'scenarios', folder))
    end
    nil
  end

  def sheets_for_mission(hls, mission, root)
    index = mission_index(root)
    slugs = index.select { |_k, id| id == mission }.keys
    slugs << mission
    slugs << mission.tr('_', '-')
    slugs.uniq!
    found = []
    slugs.each do |slug|
      found.concat(Dir.glob(File.join(hls, '_labs', '**', "#{slug}.md")))
      found.concat(Dir.glob(File.join(hls, '_labs', '**', "#{slug}-vm-technical-steps.md")))
      found.concat(Dir.glob(File.join(hls, '_labs', '**', "#{slug}_vm_technical_steps.md")))
    end
    Dir.glob(File.join(hls, '_labs', '**', '*.md')).each do |path|
      next if found.include?(path)

      mapped = mission_for_sheet(path, root)
      found << path if mapped == mission
    end
    found.uniq.select { |p| File.file?(p) }
  end

  def find_sheet(hls, name)
    base = File.basename(name)
    hits = Dir.glob(File.join(hls, '_labs', '**', base))
    hits.find { |p| File.file?(p) }
  end

  def front_matter_value(path, key)
    lines = File.readlines(path, chomp: true)
    return nil unless lines.first == '---'

    lines[1..].each do |line|
      break if line == '---'
      return Regexp.last_match(1).strip.delete_prefix('"').delete_suffix('"') if line =~ /\A#{Regexp.escape(key)}:\s*(.+)\z/
    end
    nil
  end

  def load_names(root, mission)
    dir = File.join(root, 'scenarios', mission)
    erb = File.join(dir, 'scenario.json.erb')
    json = File.join(dir, 'scenario.json')
    data = if File.file?(erb)
      render_scenario(erb, dir)
    elsif File.file?(json)
      JSON.parse(File.read(json))
    end
    return nil unless data.is_a?(Hash)

    names = Set.new
    catalog = Catalog.new(names, Set.new, Set.new, +'', Set.new)
    rooms = data['rooms']
    if rooms.is_a?(Hash)
      rooms.each do |rid, room|
        next unless room.is_a?(Hash)

        add_name(names, rid.to_s.tr('_', ' ')) unless stale_room_id?(rid.to_s, room['door_sign'].to_s)
        add_name(names, rid.to_s)
        sign = room['door_sign'].to_s
        catalog.rooms << normalize(sign.split(/\s+--\s+/).first)
        add_name(names, sign)
        add_name(names, sign.split(/\s+--\s+/).first)
        add_name(names, room['name'])
      end
    end

    walk_names(data, names, catalog.tails)
    collect_people(data, catalog.people)
    collect_text(data, catalog.text)
    collect_ink_names(dir, names)
    collect_ink_text(dir, catalog.text)

    mission_json = File.join(dir, 'mission.json')
    if File.file?(mission_json)
      meta = JSON.parse(File.read(mission_json))
      add_name(names, meta['display_name'])
      add_name(names, meta['title'])
    end

    catalog.tails.subtract(names)
    names.merge(catalog.tails)

    catalog
  rescue JSON::ParserError, StandardError
    nil
  end

  def render_scenario(erb_path, dir)
    Dir.chdir(dir) do
      JSON.parse(BreakEscape::ScenarioBinding.render(File.read(erb_path), {}))
    end
  end

  def stale_room_id?(rid, door_sign)
    id_nouns = rid.tr('_', ' ').downcase.split & ROOM_NOUNS
    sign_nouns = door_sign.downcase.split(/\s+--\s+/).first.to_s.split(/[^a-z]+/) & ROOM_NOUNS
    return false if id_nouns.empty? || sign_nouns.empty?

    (id_nouns & sign_nouns).empty?
  end

  def walk_names(node, names, tails, parent_key = nil)
    case node
    when Hash
        if node['displayName'].is_a?(String)
          add_name(names, node['displayName'])
          add_aliases(names, tails, node['displayName'])
        end
      if node['name'].is_a?(String) && !voice_hash?(node, parent_key)
        add_name(names, node['name'])
        add_aliases(names, tails, node['name'])
      end
      # Clock and panel labels are on screen, so sheets quote them.
      add_name(names, node['label']) if node['label'].is_a?(String)
      node.each { |k, v| walk_names(v, names, tails, k) }
    when Array
      node.each { |v| walk_names(v, names, tails, parent_key) }
    end
  end

  def collect_people(node, people)
    case node
    when Hash
      if node['displayName'].is_a?(String)
        words = person_words(node['displayName'])
        people.merge([words.join(' '), words.first, words.last].compact) unless words.empty?
      end
      node.each_value { |v| collect_people(v, people) }
    when Array
      node.each { |v| collect_people(v, people) }
    end
  end

  # "Dr. I. Volkova, CTO" and "Robert Vance (ops desk)" without title and role.
  def person_words(display_name)
    words = normalize(display_name.sub(/\s*\([^)]*\)/, '').split(/,|\s+--\s+/).first).split
    words.drop_while { |w| HONORIFICS.include?(w) }
  end

  def collect_text(node, text)
    case node
    when Hash then node.each { |k, v| collect_text(v, text) unless k.to_s.start_with?('_') }
    when Array then node.each { |v| collect_text(v, text) }
    when String then text << node.tr('’', "'") << "\n"
    end
  end

  def collect_ink_text(dir, text)
    Dir.glob(File.join(dir, 'ink', '*.ink')).each do |path|
      File.foreach(path) do |line|
        text << line.sub(%r{(\A|\s)//.*}, '').tr('’', "'")
      end
    end
  end

  def voice_hash?(node, parent_key)
    parent_key == 'voice' || (node.key?('style') && node.key?('language'))
  end

  def collect_ink_names(dir, names)
    Dir.glob(File.join(dir, 'ink', '*.ink')).each do |path|
      File.foreach(path) do |line|
        add_name(names, Regexp.last_match(1).strip) if line =~ /displayName:\s*(.+)\z/
      end
    end
  end

  def add_name(names, value)
    text = value.to_s.strip
    return if text.empty?
    return if SECRETISH.match?(text)

    names << text
  end

  def add_aliases(names, tails, value)
    text = value.to_s.strip
    add_name(names, text.split(/\s+--\s+/).first)
    # "Voltage (Critical Mass)" and "Field Guide: Tomb Beta's Server".
    add_name(names, Regexp.last_match(1)) if text =~ /\(([^)]+)\)/
    add_name(names, text.split(/:\s+/, 2)[1])
    words = person_words(text)
    title = normalize(text).split.first
    add_name(names, "#{title} #{words.last}") if HONORIFICS.include?(title) && words.size >= 2
    add_name(names, text.sub(/\s*\([^)]*\)\s*/, ' ').squeeze(' ').strip)
    add_name(names, text.tr("'", ''))
    parts = text.gsub(/[^A-Za-z0-9.' -]/, ' ').split
    add_name(tails, parts.last) if parts.size >= 2 && parts.last.length >= 4
    add_name(tails, parts.last(2).join(' ')) if parts.size >= 3
  end

  def scan_sheet(path, known)
    catalog = known.names.map { |n| [n, tokens(n)] }
    openings = catalog.reject { |name, _| known.tails.include?(name) }
    hits = []
    in_front = false
    in_fence = false
    lines = File.readlines(path, chomp: true)
    # "see **Heading**" points into the sheet, not into the game.
    headings = lines.grep(/\A\s*\#{1,6}\s/).to_set { |l| normalize(l.sub(/\A[\s#]+/, '').sub(/\{[^}]*\}\s*\z/, '')) }
    lines.each_with_index do |raw, idx|
      line_no = idx + 1
      if idx.zero? && raw == '---'
        in_front = true
        next
      end
      if in_front
        in_front = false if raw == '---'
        next
      end
      if raw.start_with?('```')
        in_fence = !in_fence
        next
      end
      next if in_fence
      next if raw =~ /\A\s*\#{1,6}\s/

      line = strip_images(strip_code(raw))
      marked = marked_candidates(line)
      # A question in a <summary> ("Who ... answers to") is a heading, not names.
      prose = raw =~ /<summary\b[^>]*>\s*(?:who|what|why|how|where|when|which)\b/i ? [] : prose_candidates(line)
      (marked + prose).uniq.each do |cand|
        next if ignore_candidate?(cand)
        next if headings.include?(normalize(cand)) && cross_reference?(line, cand)

        match = best_match(cand, catalog)
        next if match && match[:close]
        next unless reportable?(cand, match)
        next if wraps_name?(cand, openings, known)
        next if scenario_wording?(cand, known) || room_then_person?(cand, known)

        hits << { line: line_no, candidate: cand, suggestion: match[:name] }
      end
    end
    hits
  end

  def strip_code(line)
    line.gsub(/`[^`]*`/, ' ')
  end

  def strip_images(line)
    line.gsub(/!\[[^\]]*\]\([^)]*\)/, ' ')
  end

  # "see **Heading**", "**Heading** in Concepts" or a link to it. Any other
  # mention of a heading's words may be a stale name and is still checked.
  def cross_reference?(line, cand)
    c = Regexp.escape(cand)
    line.match?(/\bsee\s+(?:the\s+)?(?:\*\*|\[|")?#{c}/i) || line.match?(/\[(?:\*\*)?#{c}(?:\*\*)?\]\(#/)
  end

  # An instruction or an owner around a name that does exist.
  def wraps_name?(cand, catalog, known)
    first, rest = cand.split(/\s+/, 2)
    return false unless rest

    verb = VERBS.include?(first.downcase)
    # "Take the attacker's own keys": no capitals after the verb, so no name.
    return true if verb && rest !~ /(?:\A|\s)[A-Z]/ && !near_miss?(rest, catalog)

    if verb || gerund?(first)
      return true if leads_a_name?(rest, catalog) || wraps_name?(rest, catalog, known)
    end

    owner = cand.match(/\A(.+?)(?:['’]s|s['’])\s+(.+)\z/)
    return false unless owner && known_owner?(owner[1], catalog, known)

    # Two real words at least: "Level 2" alone would excuse a renamed card.
    tokens(owner[2]).count { |t| t !~ /\A\d+\z/ } >= 2 && leads_a_name?(owner[2], catalog)
  end

  # "stopping", "taking", "naming": the -ing form of a verb above, so that
  # "Evening" or "Staging" is not read as an instruction.
  def gerund?(word)
    stem = word.downcase[/\A(.+)ing\z/, 1]
    return false unless stem

    [stem, "#{stem}e", stem.sub(/(.)\1\z/, '\1')].any? { |v| VERBS.include?(v) }
  end

  # A person, a whole name, or an acronym the scenario uses ("ENTROPY").
  def known_owner?(owner, catalog, known)
    words = person_words(owner)
    return true if known.people.include?(words.join(' '))
    return true if catalog.any? { |_name, nt| nt == tokens(owner) }

    owner.match?(/\A[A-Z]{3,}\z/) && known.text.match?(/\b#{owner}\b/)
  end

  # Lower-case wording that is nearly a name ("staging sign-in card"): the same
  # last word and at least one other.
  def near_miss?(phrase, catalog)
    pt = tokens(phrase)
    catalog.any? { |_name, nt| nt.last == pt.last && (nt & pt).size >= 2 }
  end

  # The whole of a name, or its opening words ("Ransomware Incorporated").
  def leads_a_name?(phrase, catalog)
    pt = tokens(phrase)
    return false if pt.empty?

    catalog.any? { |_name, nt| nt == pt || (pt.size >= 2 && nt.first(pt.size) == pt) }
  end

  def scenario_wording?(cand, known)
    return false unless cand.match?(/\A\w+_\w+\z/) || ORG_NOUNS.include?(normalize(cand).split.last)

    known.text.match?(/(?<![\w'])#{Regexp.escape(cand.tr('’', "'"))}(?![\w])/)
  end

  def room_then_person?(cand, known)
    # A room sign run straight into a person: "... the Patient Ward Hodan walks in".
    words = normalize(cand).split
    (1...words.size).any? do |i|
      known.rooms.include?(words.first(i).join(' ')) && known.people.include?(words.drop(i).join(' '))
    end
  end

  def marked_candidates(line)
    found = []
    line.scan(/\*\*([^*]+)\*\*/) do
      span = Regexp.last_match(1).to_s.strip
      next if span.start_with?('[')
      next if sentence_span?(span)

      found << clean_candidate(span)
    end
    line.scan(/"([^"]+)"/) do
      span = Regexp.last_match(1).to_s.strip
      next if sentence_span?(span)

      found << clean_candidate(span)
    end
    found.compact.uniq
  end

  def prose_candidates(line)
    found = []
    line.scan(/\b((?:Dr|Mr|Mrs|Ms|St)\.\s+)?((?:[A-Z][A-Za-z0-9'’-]*)(?:\s+(?:[A-Z][A-Za-z0-9'’-]*|[0-9]+)){1,4})\b/) do
      found << clean_candidate("#{Regexp.last_match(1)}#{Regexp.last_match(2)}")
    end
    found.compact.uniq
  end

  def sentence_span?(span)
    return true if span =~ /[.!?](?:\s|\z)/
    return true if span.include?(',')
    return true if span.split.size > 6
    return true if span =~ /\b(then|when|if|because|until)\b/i

    false
  end

  def clean_candidate(text)
    text.to_s.strip.sub(/:\z/, '').gsub(/\A\[|\]\z/, '').sub(/['’]s\z/, '').strip
  end

  def ignore_candidate?(cand)
    return true if cand.empty?
    return true if cand.length < 3
    return true if SECRETISH.match?(cand)
    return true if cand =~ /\A\[.*\]\z/
    return true if cand.split.size > 6

    norm = normalize(cand)
    return true if LABELS.include?(norm)
    return true if LABEL_PHRASES.include?(norm)
    words = tokens(cand)
    return true if words.empty?
    return true if words.all? { |w| STOP.include?(w) || TOOLS.include?(w) }
    return true if words.size == 1

    false
  end

  def reportable?(cand, match)
    return false unless match && match[:score].positive?

    ct = tokens(cand)
    nt = tokens(match[:name])
    return true if room_noun_conflict?(ct, nt)

    distinctive = ct.select { |t| nt.any? { |u| similar_token?(t, u) } && !WEAK.include?(t) && t.length >= 4 }
    return true if distinctive.size >= 2
    return true if match[:score] >= 2 && distinctive.size >= 1

    false
  end

  def room_noun_conflict?(ct, nt)
    c = ct & ROOM_NOUNS
    n = nt & ROOM_NOUNS
    return false if c.empty? || n.empty?

    (c & n).empty? && overlap_score(ct, nt).positive?
  end

  def best_match(cand, catalog)
    ct = tokens(cand)
    return { close: true, score: 99, name: cand } if ct.empty?

    best = nil
    catalog.each do |name, nt|
      next if nt.empty?

      exact = normalize(cand) == normalize(name)
      close = exact || close_tokens?(ct, nt)
      score = overlap_score(ct, nt)
      rec = { close: close, score: exact ? 100 : score, name: name }
      best = rec if best.nil? || rec[:score] > best[:score] || (rec[:close] && !best[:close])
      return rec if exact
    end
    best
  end

  def close_tokens?(ct, nt)
    # Last name or short alias of a longer name ("Hollis", "Dr Mercer").
    return true if ct.size == 1 && nt.include?(ct[0]) && ct[0].length >= 4
    return true if ct.size >= 2 && ct.all? { |t| nt.any? { |u| similar_token?(t, u) } }

    unmatched = ct.reject { |t| nt.any? { |u| similar_token?(t, u) } }
    # Shortening: every candidate token is in the name ("sign-in card").
    return true if unmatched.empty? && ct.size >= 2

    # Generic suffix the sheet adds: "SCADA control room" for "SCADA Control".
    # A conflicting room noun ("server room" vs "Server Hall") is not close.
    return false if room_noun_conflict?(ct, nt)
    return false unless unmatched.all? { |t| GENERIC_EXTRA.include?(t) }

    name_in_cand = nt.reject { |t| ct.any? { |u| similar_token?(t, u) } }
    name_in_cand.all? { |t| STOP.include?(t) || GENERIC_EXTRA.include?(t) }
  end

  def overlap_score(ct, nt)
    ct.count { |t| nt.any? { |u| similar_token?(t, u) } }
  end

  def similar_token?(a, b)
    return true if a == b
    return true if a.length >= 5 && b.length >= 5 && (a.start_with?(b[0, 5]) || b.start_with?(a[0, 5]))

    false
  end

  def tokens(text)
    normalize(text).split.reject { |w| w.empty? || STOP.include?(w) }
  end

  def normalize(text)
    text.to_s.downcase.tr('’', "'").gsub(/'s\b/, '').gsub(/[^a-z0-9]+/, ' ').squeeze(' ').strip
  end
end

exit SheetNamesCheck.run(ARGV) if $PROGRAM_NAME == __FILE__
