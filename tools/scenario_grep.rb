#!/usr/bin/env ruby
# frozen_string_literal: true

# Masked search over scenario, ink and markdown files.
#
#   tools/scenario_grep.rb PATTERN [PATH...] [-i] [-C N]
#
# PATTERN is a Ruby regex matched against the RAW line, so ids and keys can be
# found. Only the masked text is printed; the raw line and the pattern are
# never echoed. Exit 0 with a hit count on stderr, 1 on no hits, 2 on misuse.
require 'optparse'

module ScenarioGrep
  EXT = /\.(json|json\.erb|ink|md)\z/
  HIDDEN = '[header line hidden]'
  STRING = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/
  B64 = %r{[A-Za-z0-9+/=]{16,}}
  ERB_HEADER = /^\s*[A-Za-z_]\w*\s*=/
  INK_VAR = /^(\s*)VAR\s+(\w+)\s*=.*$/
  INK_ASSIGN = /^(\s*)~\s*(\w+)\s*[-+*\/]?=(?!=).*$/

  module_function

  # Masks one raw line. Order matters: tags first (they hold quotes), then
  # ink assignments, then strings, then numbers, times and base64 runs.
  def mask(line, ink: false)
    t = line.chomp.dup
    t.gsub!(/<%.*?%>/, '[V]')
    t.sub!(/<%.*\z/, '[V]')
    t.sub!(/\A.*?%>/, '[V]') if t.include?('%>')
    if ink
      t = t.sub(INK_VAR) { "#{$1}VAR #{$2} = [V]" }
      t = t.sub(INK_ASSIGN) { "#{$1}~ #{$2} = [V]" }
    end
    t.gsub!(STRING) do
      m = Regexp.last_match
      key = m[0].start_with?('"') && m.post_match.match?(/\A\s*:/)
      key ? m[0] : '"…"'
    end
    t.gsub!(/\b\d{1,2}:\d{2}\b/, '[T]')
    t.gsub!(/\d{4,}/, '[N]')
    t.gsub!(B64) { |s| s.match?(/\d|[+\/=]/) || (s.match?(/[A-Z]/) && s.match?(/[a-z]/)) ? '[B]' : s }
    t
  end

  # Returns an array of booleans: true where the whole line must be hidden.
  def hidden_lines(lines, erb)
    return Array.new(lines.size, false) unless erb

    seen_first = false
    in_tag = false
    lines.map do |l|
      hide = ERB_HEADER.match?(l)
      if in_tag
        hide = true
        in_tag = false if l.include?('%>')
      elsif (i = l.index('<%'))
        hide = true unless seen_first && l.index('%>', i)
        seen_first = true
        in_tag = true unless l.index('%>', i)
      end
      hide
    end
  end

  def files_under(paths)
    paths.flat_map do |p|
      if File.directory?(p)
        Dir.glob(File.join(p, '**', '*'), File::FNM_DOTMATCH).select { |f| File.file?(f) && f.match?(EXT) }.sort
      elsif File.file?(p)
        [p]
      else
        warn "scenario_grep: no such path: #{p}"
        []
      end
    end
  end

  def render(lines, hidden, idx, ink)
    hidden[idx] ? HIDDEN : mask(lines[idx], ink: ink)
  end

  def search(re, files, context, out)
    hits = 0
    first_group = true
    files.each do |file|
      raw = File.binread(file).force_encoding('UTF-8').scrub('?')
      lines = raw.lines
      hidden = hidden_lines(lines, file.end_with?('.erb'))
      ink = file.end_with?('.ink')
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
        out.puts "#{file}#{sep}#{j + 1}#{sep} #{render(lines, hidden, j, ink)}"
        prev = j
      end
      first_group = false
    end
    hits
  end

  def run(argv, out: $stdout, err: $stderr)
    ignore = false
    context = 0
    parser = OptionParser.new do |o|
      o.banner = 'Usage: scenario_grep.rb PATTERN [PATH...] [-i] [-C N]'
      o.on('-i') { ignore = true }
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
    files = files_under(paths)
    hits = search(re, files, context, out)
    err.puts "#{hits} hit#{'s' unless hits == 1}"
    hits.positive? ? 0 : 1
  rescue OptionParser::ParseError => e
    err.puts "scenario_grep: #{e.class.name.split('::').last}"
    2
  end
end

exit ScenarioGrep.run(ARGV) if $PROGRAM_NAME == __FILE__
