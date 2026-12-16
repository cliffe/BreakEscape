#!/usr/bin/env ruby
# frozen_string_literal: true

# Masked search over scenario, ink and markdown files.
#
#   tools/scenario_grep.rb PATTERN [PATH...] [-i] [-C N] [--md] [--prose] [--ids]
#
# Ink prose and dialogue (and markdown prose) print as "[prose, N words]";
# only structure lines (knots, diverts, choices, tags, VAR/~) are shown.
# *.md files are skipped unless --md is given.
# --prose is for Sonnet or Opus only, never in Haiku briefs: it prints prose
# with the ordinary masks, and unquoted passwords or code words can leak.
#
# --ids shows quoted strings that are snake_case ids (^[a-z][a-z0-9_]*$, no run
# of 4 or more digits) unless the same ERB file assigns that value in its
# header or first <% %> block (the blocklist is built internally, never
# printed). It also shows identifiers in ink { } conditions and gates; numbers
# and strings that fail the rule stay masked. Values of secret-named keys
# (password, pin, code, hash...) and "requires" values on non-item locks
# (password, pin, login...) are blocked too, in the file and in ink beside it.
#
# PATTERN is a Ruby regex matched against the RAW line, so ids and keys can be
# found. Only the masked text is printed; the raw line and the pattern are
# never echoed. Exit 0 with a hit count on stderr, 1 on no hits, 2 on misuse.
require 'optparse'
require 'set'

module ScenarioGrep
  EXT = /\.(json|json\.erb|ink)\z/
  MD_EXT = /\.md\z/
  HIDDEN = '[header line hidden]'
  RUBY_HIDDEN = '[ruby hidden]'
  STRING = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/
  B64 = %r{[A-Za-z0-9+/=]{16,}}
  ERB_HEADER = /^\s*[A-Za-z_]\w*\s*=/
  INK_VAR = /^(\s*)VAR\s+(\w+)\s*=.*$/
  INK_ASSIGN = /^(\s*)~\s*(\w+)\s*[-+*\/]?=(?!=).*$/
  ID_RE = /\A[a-z][a-z0-9_]*\z/
  COND_TOKEN = /"(?:[^"\\]|\\.)*"|[A-Za-z_]\w*|\d+(?:\.\d+)?|\s+|./
  COND_SKIP = %w[shuffle cycle stopping once].freeze

  module_function

  # Masks one raw line. Order matters: tags first (they hold quotes), then
  # ink assignments, then strings, then numbers, times and base64 runs.
  def prose_stub(line)
    "[prose, #{line.split.size} words]"
  end

  # True when the string may be shown under --ids. blocked is a Set of
  # downcased header-assigned values (or nil when --ids is off).
  def show_id?(str, blocked)
    return false unless blocked

    str.match?(ID_RE) && !str.match?(/\d{4,}/) && !blocked.include?(str.downcase)
  end

  # Downcased string values assigned in the ERB header and first <% %> block.
  def header_blocklist(lines, hidden)
    set = Set.new
    lines.each_index do |i|
      next unless hidden[i] == HIDDEN

      lines[i].scan(STRING) { |s| set << s[1..-2].downcase }
      lines[i].scan(/%[wWiI]\[([^\]]*)\]/) { |m| m[0].split.each { |w| set << w.downcase } }
    end
    set
  end

  # Key names whose string values are secrets (passwords, PINs, codes).
  SECRET_KEY = /pass|pin|code|secret|answer|hash|phrase|credential|combination|solution/i
  # Lock types whose "requires" names an item or person, not a secret.
  ITEM_LOCKS = %w[key rfid biometric bluetooth].freeze
  KV = /"(\w+)"\s*:\s*"((?:[^"\\]|\\.)*)"/

  # The lockType of the object enclosing line idx, or nil (brace counting,
  # strings ignored; a heuristic that fails safe: nil means blocked).
  def enclosing_lock_type(lines, idx)
    depth = 0
    start = idx
    idx.downto(0) do |i|
      s = lines[i].gsub(STRING, '""')
      s = s[0...s.index('"requires"')] if i == idx && s.include?('"requires"')
      depth += s.count('}') - s.count('{')
      start = i
      break if depth.negative?
    end
    depth = 0
    (start...lines.size).each do |i|
      t = lines[i][/"lockType"\s*:\s*"(\w+)"/, 1]
      return t if t && depth <= 1
      depth += lines[i].gsub(STRING, '""').count('{') - lines[i].gsub(STRING, '""').count('}')
      break if depth <= 0 && i > start
    end
    nil
  end

  # Downcased secret values in one JSON/ERB file: values of secret-named keys,
  # and "requires" values unless their lock takes an item or person.
  def secret_values(lines)
    set = Set.new
    lines.each_with_index do |l, i|
      l.scan(KV) do |k, v|
        if k.match?(SECRET_KEY) || (k == 'requires' && !ITEM_LOCKS.include?(enclosing_lock_type(lines, i)))
          set << v.downcase
        end
      end
    end
    set
  end

  # Secret values from the scenario files beside an ink file (its folder and
  # the parent, where scenario.json.erb lives).
  def sibling_secrets(file, cache)
    dirs = [File.dirname(file), File.dirname(File.dirname(file))]
    dirs.each_with_object(Set.new) do |d, set|
      cache[d] ||= Dir.glob(File.join(d, '*')).select { |f| File.file?(f) && f.match?(/\.json(\.erb)?\z/) }
                      .reduce(Set.new) { |s, f| s | secret_values(File.binread(f).force_encoding('UTF-8').scrub('?').lines) }
      set.merge(cache[d])
    end
  end

  # Renders the condition part of one { } group, or nil if it is not a gate.
  def cond_text(group, blocked)
    g = group.sub(/\A\s*-\s+/, '').strip
    colon = nil
    quote = nil
    g.each_char.with_index do |c, i|
      if quote then quote = nil if c == quote
      elsif ['"', "'"].include?(c) then quote = c
      elsif c == ':' then colon = i
        break
      end
    end
    cond = colon ? g[0...colon] : g
    return nil if cond.strip.empty? || cond.match?(/\A\s*[&~!]/) || cond.gsub('||', '').include?('|')
    return nil if COND_SKIP.include?(cond.strip)
    return nil if colon.nil? && !cond.match?(/\A[\w\s.!()&|=<>"'+\-*\/%?,]*\z/)

    body = cond.scan(COND_TOKEN).map do |t|
      if t.start_with?('"') then show_id?(t[1..-2], blocked) ? t : '"…"'
      elsif t.match?(/\A[A-Za-z_]/) then t.match?(/\A(not|and|or|true|false|has)\z/) || show_id?(t, blocked) ? t : '…'
      elsif t.match?(/\A\d/) then '[N]'
      else t
      end
    end.join
    "{#{body.strip}#{':' if colon}}"
  end

  # Every { } gate on the line, rendered with the --ids rule.
  def ink_conditions(text, blocked)
    groups = []
    depth = 0
    start = nil
    text.each_char.with_index do |c, i|
      if c == '{'
        start = i + 1 if depth.zero?
        depth += 1
      elsif c == '}' && depth.positive?
        depth -= 1
        groups << text[start...i] if depth.zero?
      end
    end
    groups << text[start..] if depth.positive? && start && text[start..].include?(':')
    groups.filter_map { |g| cond_text(g, blocked) }
  end

  # Structure-only view of an ink line: prose becomes a stub.
  def ink_structure(line, blocked = nil)
    l = line.chomp
    return l if l.strip.empty?
    return l if l.match?(%r{\A\s*(// …|/\* … \*/)})
    return mask(l, ink: true) if l.match?(/\A\s*(===|=\s*\w|->|#|VAR\s|~|INCLUDE\s|EXTERNAL\s)/)

    if (m = l.match(/\A(\s*(?:[*+]\s*)+)(\([^)]*\)\s*)?(.*)\z/))
      rest = m[3]
      divert = rest[/->\s*[\w.]+/]
      tags = rest[/\s#.*\z/]
      out = "#{m[1]}#{m[2]}"
      out += "#{ink_conditions(rest, blocked).join(' ')} " if blocked && ink_conditions(rest, blocked).any?
      out += '["…"]' if rest.include?('[')
      out += ' "…"' if rest.sub(/\[[^\]]*\]/, '').sub(/\s#.*\z/, '').sub(/->\s*[\w.]+/, '').strip.length.positive?
      return mask("#{out}#{" #{divert}" if divert}#{tags}", ink: true, blocked: blocked)
    end
    conds = blocked ? ink_conditions(l, blocked) : []
    conds.empty? ? prose_stub(l) : "#{prose_stub(l)} #{conds.join(' ')}"
  end

  def mask(line, ink: false, blocked: nil)
    t = line.chomp.dup
    t.gsub!(/<%#.*?%>/, '<%# … %>')
    t.sub!(/<%#(?:(?!%>).)*\z/, '<%# …')
    t.gsub!(/<%(?!#).*?%>/, '[V]')
    t.sub!(/<%(?!#).*\z/, '[V]') unless t.include?('<%# …')
    t.sub!(/\A(?:(?!<%).)*?%>/, '[V]')
    if ink
      t = t.sub(INK_VAR) { "#{$1}VAR #{$2} = [V]" }
      t = t.sub(INK_ASSIGN) { "#{$1}~ #{$2} = [V]" }
    end
    t.gsub!(STRING) do
      m = Regexp.last_match
      key = m[0].start_with?('"') && m.post_match.match?(/\A\s*:/)
      key || show_id?(m[0][1..-2], blocked) && m[0].start_with?('"') ? m[0] : '"…"'
    end
    t.gsub!(/\b\d{1,2}:\d{2}\b/, '[T]')
    t.gsub!(/\d{4,}/, '[N]')
    t.gsub!(B64) { |s| s.match?(/\d|[+\/=]/) || (s.match?(/[A-Z]/) && s.match?(/[a-z]/)) ? '[B]' : s }
    t
  end

  # Returns an array: nil for a visible line, else the marker to print.
  # The first <% %> block and header assignments show HIDDEN; every later
  # multi-line block shows RUBY_HIDDEN.
  def hidden_lines(lines, erb)
    return Array.new(lines.size) unless erb

    seen_first = false
    tag_marker = nil
    lines.map do |l|
      marker = ERB_HEADER.match?(l) ? HIDDEN : nil
      if tag_marker
        marker = tag_marker
        tag_marker = nil if l.include?('%>')
      elsif (i = l.index('<%'))
        closes = l.index('%>', i)
        marker = HIDDEN unless seen_first && closes
        marker = RUBY_HIDDEN if seen_first && !closes
        tag_marker = seen_first ? RUBY_HIDDEN : HIDDEN unless closes
        seen_first = true
      end
      marker
    end
  end

  # Replaces ink // and /* */ comment text (multi-line included) with a stub.
  def strip_ink_comments(lines)
    in_block = false
    lines.map do |l|
      started_in_block = in_block
      res = +''
      i = 0
      while i < l.length
        if in_block
          j = l.index('*/', i)
          in_block = false if j
          i = j ? j + 2 : l.length
        elsif l[i, 2] == '//'
          res << '// …'
          break
        elsif l[i, 2] == '/*'
          res << '/* … */'
          in_block = true
          i += 2
        else
          res << l[i]
          i += 1
        end
      end
      started_in_block && res.strip.empty? ? '/* … */' : res
    end
  end

  def files_under(paths, md: false)
    ok = ->(f) { f.match?(EXT) || (md && f.match?(MD_EXT)) }
    paths.flat_map do |p|
      if File.directory?(p)
        Dir.glob(File.join(p, '**', '*'), File::FNM_DOTMATCH).select { |f| File.file?(f) && ok.call(f) }.sort
      elsif File.file?(p)
        ok.call(p) ? [p] : []
      else
        warn "scenario_grep: no such path: #{p}"
        []
      end
    end
  end

  def render(lines, hidden, idx, kind, prose, blocked = nil)
    return hidden[idx] if hidden[idx]

    l = lines[idx]
    return mask(l, ink: kind == :ink, blocked: blocked) if prose || kind == :json
    return l.strip.empty? ? '' : prose_stub(l) if kind == :md

    ink_structure(l, blocked)
  end

  def search(re, files, context, out, prose: false, ids: false)
    hits = 0
    first_group = true
    secret_cache = {}
    files.each do |file|
      raw = File.binread(file).force_encoding('UTF-8').scrub('?')
      lines = raw.lines
      shown_lines = file.end_with?('.ink') ? strip_ink_comments(lines) : lines
      hidden = hidden_lines(lines, file.end_with?('.erb'))
      kind = if file.end_with?('.ink') then :ink elsif file.end_with?('.md') then :md else :json end
      blocked = ids ? header_blocklist(lines, hidden) | secret_values(lines) | sibling_secrets(file, secret_cache) : nil
      matches = lines.each_index.select { |i| re.match?(lines[i]) }
      next if matches.empty?

      hits += matches.size
      shown = {}
      matches.each do |i|
        ([i - context, 0].max..[i + context, lines.size - 1].min).each { |j| shown[j] ||= (j == i ? :hit : :ctx) }
        shown[i] = :hit
      end
      prev = nil
      shown.keys.sort.each do |j|
        out.puts '--' if context.positive? && prev && j > prev + 1
        out.puts '--' if context.positive? && prev.nil? && !first_group
        sep = shown[j] == :hit ? ':' : '-'
        out.puts "#{file}#{sep}#{j + 1}#{sep} #{render(shown_lines, hidden, j, kind, prose, blocked)}"
        prev = j
      end
      first_group = false
    end
    hits
  end

  def run(argv, out: $stdout, err: $stderr)
    ignore = false
    md = false
    prose = false
    ids = false
    context = 0
    parser = OptionParser.new do |o|
      o.banner = 'Usage: scenario_grep.rb PATTERN [PATH...] [-i] [-C N]'
      o.on('-i') { ignore = true }
      o.on('--md') { md = true }
      o.on('--prose', 'Sonnet or Opus only, never in Haiku briefs') { prose = true }
      o.on('--ids', 'Show snake_case ids (not header-assigned values) and ink condition identifiers') { ids = true }
      o.on('-C N', Integer) { |n| context = [n, 0].max }
    end
    args = parser.parse(argv)
    if args.empty?
      err.puts parser.banner
      return 2
    end
    begin
      re = Regexp.new(args.shift, ignore ? Regexp::IGNORECASE : 0)
    rescue RegexpError
      err.puts 'scenario_grep: invalid pattern'
      return 2
    end
    paths = args.empty? ? ['scenarios'] : args
    files = files_under(paths, md: md)
    hits = search(re, files, context, out, prose: prose, ids: ids)
    err.puts "#{hits} hit#{'s' unless hits == 1}"
    hits.positive? ? 0 : 1
  rescue OptionParser::ParseError => e
    err.puts "scenario_grep: #{e.class.name.split('::').last}"
    2
  end
end

exit ScenarioGrep.run(ARGV) if $PROGRAM_NAME == __FILE__
