#!/usr/bin/env ruby
# frozen_string_literal: true

# Masked search over scenario, ink and markdown files.
#
#   tools/scenario_grep.rb PATTERN [PATH...] [-i] [-C N] [--md] [--prose] [--ids]
#
# Ink prose and dialogue (and markdown prose) print as "[prose, N words]";
# only structure (knots, diverts, choices, tags, VAR/~) is shown. Text after
# a divert target is a prose stub; the target, tunnels (-> a -> b, ->->) and
# arguments stay. A # tag keeps its key; its value shows only for id-type
# keys (speaker, display, give_item, unlock_task...) when it is one
# identifier-shaped token, else it is a prose stub, as is a bare tag that is
# not a known engine tag. *.md files are skipped unless --md is given.
# --prose is for Sonnet or Opus only, never in Haiku briefs: it prints prose
# with the ordinary masks, and unquoted passwords or code words can leak.
#
# --ids shows quoted strings that are snake_case ids (^[a-z][a-z0-9_]*$, no run
# of 4 or more digits) unless the same ERB file assigns that value in its
# header or first <% %> block (the blocklist is built internally, never
# printed). It also shows identifiers in ink { } conditions and gates; numbers
# and strings that fail the rule stay masked. Values of secret-named keys
# (password, pin, code, hash...), including numeric values and arrays of
# numbers such as keyPins, and "requires" values on non-item locks
# (password, pin, login...) are blocked too, in the file and in ink beside it.
# Digit runs of 3 or more that equal a collected secret are masked wherever
# they appear.
# --ids also shows the ink story path in a JSON "storyPath", "changeStoryPath"
# or "inkStoryPath" value, but only when it names a story file that exists
# inside this repo's scenarios/ folder, found the way the game finds it
# (relative to the repo root, ending in .json, its .ink.json, .json or .ink
# form a regular file, symlinks resolved inside scenarios/). Absolute paths,
# "..", odd characters and paths that match no file stay "…". Only the value
# in the file is tested, never the pattern. A path segment is blocked only
# when it equals a secret, so a secret inside a longer file name can show.
# Every other key's paths stay masked. Event patterns and names (the value of
# "eventPattern", "event", "eventKey" and similar keys, with or without a
# colon, and every string on a line holding such an array) print as "…" in
# every mode, --ids included. The value or its "[" must be on the key's own
# line: on a later line --ids can show a colon-less event name. A knot name
# or tag key always shows, so never use a secret as one.
#
# PATTERN is a Ruby regex matched against the MASKED line, the exact text
# printed after "file:N: " in the same mode (default, --ids or --prose). A
# hidden value (anything that mode does not print) can never give a hit: a
# pattern that matches only hidden text gives the same "0 hits" and exit 1
# as one that matches nothing. The mask forms are: "…" (a quoted string), [N]
# (a number or code), [V] (an ERB tag or an ink VAR/~ value), [T] (a time),
# [B] (base64), [prose, N words] (ink or markdown prose, divert tails and tag
# text), ["…"] and "…" (ink choice text), [header line hidden] (the ERB
# header and first <% %> block), [ruby hidden] (a later multi-line <% %>
# block), // … and /* … */ (ink comments) and <%# … %> (ERB comments).
# To find a quoted id search with --ids, and search keys, knots and VAR names
# by name. The raw line and the pattern are never echoed. Exit 0 with a hit
# count on stderr, 1 on no hits, 2 on misuse.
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
  # Leading ink comment stubs (/* … */) may come before VAR and ~ lines.
  INK_VAR = %r{^(\s*(?:/\* … \*/\s*)*)VAR\s+(\w+)\s*=.*$}
  INK_ASSIGN = %r{^(\s*(?:/\* … \*/\s*)*)~\s*(\w+)\s*[-+*/]?=(?!=).*$}
  ID_RE = /\A[a-z][a-z0-9_]*\z/
  COND_TOKEN = /"(?:[^"\\]|\\.)*"|[A-Za-z_]\w*|\d+(?:\.\d+)?|\s+|./
  COND_SKIP = %w[shuffle cycle stopping once].freeze
  # JSON keys whose value the game reads as a story path (InkStoryFile.find)
  PATH_KEYS = %w[storyPath changeStoryPath inkStoryPath].freeze
  PATH_KEY_BEFORE = /"(?:#{PATH_KEYS.join('|')})"\s*:\s*\z/
  # Relative segments of letters, digits, _ . - only: no leading /, ~ or .
  PATH_RE = %r{\A[A-Za-z0-9_][A-Za-z0-9_.-]*(?:/[A-Za-z0-9_][A-Za-z0-9_.-]*)*\z}
  # An ink comment stub left by strip_ink_comments at the start of a line
  LEAD_STUBS = %r{\A\s*(?:/\* … \*/\s*)+}
  # Stands in for a shown path while the later masks run (deleted from input)
  PATH_MARK = "\u0001"
  # JSON keys whose value is an event pattern or event name: never shown, and
  # every non-key string on a line where such an array is open is masked too.
  EVENT_KEYS = %w[event events eventPattern eventPatterns eventKey eventKeys eventName eventNames
                  triggerEvent triggerEvents emitEvent emitEvents onEvent].freeze
  EVENT_KEY_BEFORE = /"(?:#{EVENT_KEYS.join('|')})"\s*:\s*\z/
  EVENT_ARRAY_OPEN = /"(?:#{EVENT_KEYS.join('|')})"\s*:\s*\[/
  # Ink tag keys (chat-helpers processGameActionTags, speaker and display cues)
  # whose value is an id, item, task or pose name. Only these show a value;
  # set_global, set_variable, verdict, quest, grant_fact, add_note and every
  # unknown key could carry an answer, so their values print as a prose stub.
  TAG_ID_KEYS = %w[speaker display portrait gesture patrol_mode hostile remove_npc give_item
                   give_npc_inventory_item give_npc_inventory_items unlock_door unlock_task unlock_aim
                   complete_task skip_task fail_task place_call transition_to_person_chat influence
                   influence_increased influence_decreased influence_gained influence_lost lighting_dip
                   doom_add].freeze
  # Tags with no value that may show as they are; any other bare word is stubbed.
  TAG_BARE = (TAG_ID_KEYS + %w[player npc exit_conversation end_conversation start_gameplay report_in
                               ending_check ending_confirmed verdict_close quest]).freeze
  TAG_SEG = /\A(\s*)([A-Za-z_][\w-]*)(\s*)(?::(\s*)(.*?))?(\s*)\z/m
  # One identifier-shaped value, optionally with :parts (give_item:lockpick:3)
  TAG_VALUE = /\A[A-Za-z0-9_][\w.-]*(?:\s*:\s*[A-Za-z0-9_][\w.-]*)*\z/
  # The divert or tunnel chain at the start of a line: -> a, -> a -> b, ->->, -> a(x, 2)
  DIVERT_HEAD = /\A\s*(?:->(?:->)?\s*[\w.]*(?:\s*\([^()]*\))?\s*)+/

  class << self
    attr_writer :repo_root

    # The folder story paths are resolved against (the game's engine root)
    def repo_root
      @repo_root ||= File.expand_path('..', __dir__)
    end
  end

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

  # True when a story path value may be shown under --ids: a relative path
  # ending in .json, no "..", no digit run of 4 or more or equal to a secret,
  # no segment on the blocklist, and a story file the game would find for it.
  # Only the value from the file reaches here, never the search pattern.
  def show_path?(str, blocked, digit_secrets, cache)
    return false unless blocked
    return false unless str.length <= 300 && str.match?(PATH_RE) && str.end_with?('.json') && !str.include?('..')
    return false if str.match?(/\d{4,}/) || str.scan(/\d{3,}/).any? { |r| digit_secrets.include?(r) }
    return false if str.split(%r{[/.-]}).any? { |w| blocked.include?(w.downcase) }

    cache.fetch(str) { cache[str] = story_file?(str) }
  end

  # InkStoryFile.find with compile: false: the path, expanded from the repo
  # root, lies in scenarios/; its compiled JSON (the path, its .ink.json or
  # its .json form, first regular file) or its .ink exists; and every one
  # found resolves, symlinks followed, to a regular file inside scenarios/.
  def story_file?(str)
    root = File.realpath(repo_root)
    allowed = File.join(root, 'scenarios')
    real_allowed = File.realpath(allowed)
    full = File.expand_path(str, root)
    return false unless full.start_with?("#{allowed}/")

    json = [full, full.sub(/(?<!\.ink)\.json\z/, '.ink.json'), full.sub(/\.ink\.json\z/, '.json')].find { |f| File.file?(f) }
    ink = full.sub(/\.(ink\.)?json\z/, '.ink')
    found = [json, (ink if File.file?(ink))].compact
    found.any? && found.all? { |f| regular_inside?(f, real_allowed) }
  rescue SystemCallError
    false
  end

  def regular_inside?(path, real_allowed)
    real = File.realpath(path)
    real.start_with?("#{real_allowed}/") && File.lstat(real).file?
  rescue SystemCallError
    false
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

  # Key names whose values are secrets (passwords, PINs, codes, key pins).
  SECRET_KEY = /pass|pin|code|secret|answer|hash|phrase|credential|combination|solution/i
  SECRET_KEY_HEAD = /"(\w+)"\s*:\s*/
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

  # Quoted keys stay; quoted values become "" so brackets inside strings are ignored.
  def structural_line(line)
    line.gsub(STRING) do
      m = Regexp.last_match
      m[0].start_with?('"') && m.post_match.match?(/\A\s*:/) ? m[0] : '""'
    end
  end

  # A flag per line: true when an event-key array ("eventPatterns": [...]) is
  # open anywhere on that line (brackets inside strings ignored).
  def event_array_lines(lines)
    depth = 0
    lines.map do |line|
      s = structural_line(line)
      flag = depth.positive?
      pos = 0
      loop do
        if depth.zero?
          m = s.match(EVENT_ARRAY_OPEN, pos)
          break unless m

          flag = true
          depth = 1
          pos = m.end(0)
        end
        close = scan_brackets(s, pos, depth)
        depth, pos = close
        break if depth.positive?
      end
      flag
    end
  end

  # Walks brackets from pos; returns [depth, index after the closing ']'] or
  # [depth, end of line] when the array is still open.
  def scan_brackets(str, pos, depth)
    (pos...str.length).each do |i|
      depth += 1 if str[i] == '['
      depth -= 1 if str[i] == ']'
      return [0, i + 1] if depth.zero?
    end
    [depth, str.length]
  end

  # Numeric values of secret-named keys, plus a flag per line that sits inside
  # a multi-line secret array (the key's '[' opened on an earlier line).
  def numeric_secret_scan(lines)
    values = Set.new
    array_lines = Array.new(lines.size, false)
    open = false
    lines.each_with_index do |line, i|
      struct = structural_line(line)
      if open
        array_lines[i] = true
        close_at = struct.index(']')
        region = close_at ? struct[0...close_at] : struct
        region.scan(/\d+/) { |n| values << n }
        if close_at
          open = false
          struct = struct[(close_at + 1)..] || ''
        else
          next
        end
      end
      open = scan_secret_numeric_keys(struct, values)
    end
    [values, array_lines]
  end

  # Collects numbers from secret-named keys on one structural line. Returns
  # true when a secret-named array is still open at the end of the line.
  def scan_secret_numeric_keys(struct, values)
    still_open = false
    pos = 0
    while (m = struct.match(SECRET_KEY_HEAD, pos))
      key = m[1]
      val_at = m.end(0)
      pos = val_at
      next unless key.match?(SECRET_KEY)

      rest = struct[val_at..] || ''
      if rest.start_with?('[')
        close_at = rest.index(']')
        if close_at
          rest[0..close_at].scan(/\d+/) { |n| values << n }
          pos = val_at + close_at + 1
        else
          rest.scan(/\d+/) { |n| values << n }
          still_open = true
          break
        end
      elsif (nm = rest.match(/\A-?\d+/))
        values << nm[0].delete_prefix('-')
        pos = val_at + nm[0].length
      end
    end
    still_open
  end

  # Downcased secret values in one JSON/ERB file: values of secret-named keys
  # (quoted strings and numbers, including arrays), and "requires" values
  # unless their lock takes an item or person.
  def secret_values(lines)
    set = Set.new
    lines.each_with_index do |l, i|
      l.scan(KV) do |k, v|
        if k.match?(SECRET_KEY) || (k == 'requires' && !ITEM_LOCKS.include?(enclosing_lock_type(lines, i)))
          set << v.downcase
        end
      end
    end
    set.merge(numeric_secret_scan(lines).first)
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
  def ink_structure(line, blocked = nil, secrets: nil)
    l = line.chomp
    return l if l.strip.empty?
    # A line that is only comment stubs prints as it is; text after leading
    # /* … */ stubs is masked like any other ink line.
    if (lead = l[LEAD_STUBS])
      rest = l[lead.length..]
      return l if rest.empty? || rest == '// …'

      return "#{lead}#{ink_structure(rest, blocked, secrets: secrets)}"
    end
    return l if l.match?(%r{\A\s*// …\z})
    if (head = l[DIVERT_HEAD])
      tail = ink_tail(l[head.length..], secrets: secrets, blocked: blocked)
      return mask(tail.empty? ? head.rstrip : "#{head.rstrip} #{tail}", ink: true, secrets: secrets)
    end
    if l.match?(/\A\s*#/)
      return mask("#{l[/\A\s*/]}#{ink_tail(l.lstrip, secrets: secrets, blocked: blocked)}", ink: true, secrets: secrets)
    end
    return mask(l, ink: true, secrets: secrets) if l.match?(/\A\s*(===|=\s*\w|VAR\s|~|INCLUDE\s|EXTERNAL\s)/)

    if (m = l.match(/\A(\s*(?:[*+]\s*)+)(\([^)]*\)\s*)?(.*)\z/))
      rest = m[3]
      divert = rest[/->\s*[\w.]+/]
      tags = rest[/\s#.*\z/]
      out = "#{m[1]}#{m[2]}"
      out += "#{ink_conditions(rest, blocked).join(' ')} " if blocked && ink_conditions(rest, blocked).any?
      out += '["…"]' if rest.include?('[')
      out += ' "…"' if rest.sub(/\[[^\]]*\]/, '').sub(/\s#.*\z/, '').sub(/->\s*[\w.]+/, '').strip.length.positive?
      tags = " #{ink_tail(tags.lstrip, secrets: secrets, blocked: blocked)}" if tags
      return mask("#{out}#{" #{divert}" if divert}#{tags}", ink: true, blocked: blocked, secrets: secrets)
    end
    # Prose with tags at the end: the prose is a stub, the tags follow the tag rule.
    at = l =~ /(?<!\\)#/
    prose = at ? l[0...at] : l
    conds = blocked ? ink_conditions(prose, blocked) : []
    text = prose.strip.empty? ? '' : prose_stub(prose)
    text = "#{text} #{conds.join(' ')}" if conds.any?
    return text unless at

    mask([text, ink_tail(l[at..], secrets: secrets, blocked: blocked)].reject(&:empty?).join(' '),
         ink: true, secrets: secrets)
  end

  # Renders what follows a divert target, or a run of tags: free text becomes
  # a prose stub, each # tag follows tag_segment, comment stubs are kept.
  def ink_tail(rest, secrets: nil, blocked: nil)
    comment = rest[%r{\s*// …\z}] || ''
    body = rest[0...(rest.length - comment.length)]
    at = body =~ /(?<!\\)#/
    head = at ? body[0...at] : body
    head_text = head.gsub(%r{/\* … \*/}, ' ')
    parts = [head_text.strip.empty? ? head.strip : prose_stub(head_text)]
    if at
      segs = body[at..].gsub(%r{/\* … \*/}, ' ').split(/(?<!\\)#/, -1).drop(1)
      parts << segs.map { |seg| "##{tag_segment(seg, secrets, blocked)}" }.join.rstrip
    end
    parts << comment.strip
    parts.reject(&:empty?).join(' ')
  end

  # One tag after its '#': the key shows when it is followed by ':' (or is a
  # known bare tag), the value only when the key is in TAG_ID_KEYS and the
  # value is one identifier-shaped token that is not a collected secret.
  def tag_segment(seg, secrets, blocked)
    return seg if seg.strip.empty?

    m = seg.match(TAG_SEG)
    return "#{seg[/\A\s*/]}#{prose_stub(seg)} " unless m
    return seg if m[4].nil? && TAG_BARE.include?(m[2])
    return "#{m[1]}#{prose_stub(seg)}#{m[6]}" if m[4].nil?

    value = m[5]
    return seg if value.empty? || tag_value_shown?(m[2], value, secrets, blocked)

    "#{m[1]}#{m[2]}#{m[3]}:#{m[4]}#{prose_stub(value)}#{m[6]}"
  end

  def tag_value_shown?(key, value, secrets, blocked)
    return false unless TAG_ID_KEYS.include?(key) && value.match?(TAG_VALUE)

    hidden = Set.new(secrets || []) | (blocked || Set.new)
    value.split(/\s*:\s*/).none? { |part| hidden.include?(part.downcase) }
  end

  # Masks numbers that are the value of a secret-named key, including inside
  # [...] on this line. When secret_array is true the line continues such an
  # array, so numbers up to ']' are masked too.
  def mask_secret_key_numbers(text, secret_array)
    t = text.dup
    if secret_array
      close_at = structural_line(t).index(']')
      if close_at
        t[0...close_at] = t[0...close_at].gsub(/\d+/, '[N]')
        t = t[0...close_at] + mask_secret_key_numbers(t[close_at..], false)
        return t
      end
      return t.gsub(/\d+/, '[N]')
    end

    t.gsub(/"(\w+)"(\s*:\s*)(-?\d+)/) do
      key = Regexp.last_match(1)
      key.match?(SECRET_KEY) ? "\"#{key}\"#{Regexp.last_match(2)}[N]" : Regexp.last_match(0)
    end.gsub(/"(\w+)"(\s*:\s*)\[([^\]]*)\]/) do
      key = Regexp.last_match(1)
      inner = Regexp.last_match(3)
      if key.match?(SECRET_KEY)
        "\"#{key}\"#{Regexp.last_match(2)}[#{inner.gsub(/\d+/, '[N]')}]"
      else
        Regexp.last_match(0)
      end
    end.gsub(/"(\w+)"(\s*:\s*)\[([^\]]*)$/) do
      key = Regexp.last_match(1)
      inner = Regexp.last_match(3)
      if key.match?(SECRET_KEY)
        "\"#{key}\"#{Regexp.last_match(2)}[#{inner.gsub(/\d+/, '[N]')}"
      else
        Regexp.last_match(0)
      end
    end
  end

  # A code read aloud: "4-8-2-1", "48-21", "4 8 2 1", "four, eight, two, one". Commas between figures
  # count only in ink and markdown: in JSON they are a list of numbers ("[1, 2, 3]").
  SPOKEN_WORD = /(?:zero|oh|nought|one|two|three|four|five|six|seven|eight|nine)/i
  SPOKEN_CODE = /\b(?:\d(?:(?:\s?[-–—]\s?|\s|\.{2,3}\s?|…\s?)\d){2,}|\d{2}[-–—]\d{2}(?:[-–—]\d{2})*|#{SPOKEN_WORD}(?:[-–—,.…\s]{1,4}#{SPOKEN_WORD}){2,})\b/i
  SPOKEN_COMMAS = /\b\d(?:(?:,|\.)\s?\d){2,}\b/

  def mask(line, ink: false, blocked: nil, secrets: nil, secret_array: false, spoken_commas: false, paths: nil,
           event_array: false)
    t = line.chomp.delete(PATH_MARK)
    t.gsub!(/<%#.*?%>/, '<%# … %>')
    t.sub!(/<%#(?:(?!%>).)*\z/, '<%# …')
    t.gsub!(/<%(?!#).*?%>/, '[V]')
    t.sub!(/<%(?!#).*\z/, '[V]') unless t.include?('<%# …')
    t.sub!(/\A(?:(?!<%).)*?%>/, '[V]')
    if ink
      t = t.sub(INK_VAR) { "#{$1}VAR #{$2} = [V]" }
      t = t.sub(INK_ASSIGN) { "#{$1}~ #{$2} = [V]" }
    end
    digit_secrets = Set.new((secrets || []).map(&:to_s).select { |v| v.match?(/\A\d{3,}\z/) })
    shown_paths = []
    t.gsub!(STRING) do
      m = Regexp.last_match
      key = m[0].start_with?('"') && m.post_match.match?(/\A\s*:/)
      if !key && (event_array || m.pre_match.match?(EVENT_KEY_BEFORE))
        '"…"'
      elsif paths && m[0].start_with?('"') && m.pre_match.match?(PATH_KEY_BEFORE) &&
         show_path?(m[0][1..-2], blocked, digit_secrets, paths)
        shown_paths << m[0]
        PATH_MARK
      else
        key || show_id?(m[0][1..-2], blocked) && m[0].start_with?('"') ? m[0] : '"…"'
      end
    end
    t = mask_secret_key_numbers(t, secret_array)
    t.gsub!(/\b\d{1,2}:\d{2}\b/, '[T]')
    t.gsub!(SPOKEN_CODE, '[N]')
    t.gsub!(SPOKEN_COMMAS, '[N]') if ink || spoken_commas
    t.gsub!(/\d{3,}/) { |run| run.length >= 4 || digit_secrets.include?(run) ? '[N]' : run }
    t.gsub!(B64) { |s| s.match?(/\d|[+\/=]/) || (s.match?(/[A-Z]/) && s.match?(/[a-z]/)) ? '[B]' : s }
    t.gsub(PATH_MARK) { shown_paths.shift }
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

  def render(lines, hidden, idx, kind, prose, blocked = nil, secrets: nil, secret_array: false, paths: nil,
             event_array: false)
    return hidden[idx] if hidden[idx]

    l = lines[idx]
    if prose || kind == :json
      return mask(l, ink: kind == :ink, blocked: blocked, secrets: secrets, secret_array: secret_array,
                     spoken_commas: kind == :md, paths: (paths if kind == :json),
                     event_array: event_array && kind == :json)
    end
    return l.strip.empty? ? '' : prose_stub(l) if kind == :md

    ink_structure(l, blocked, secrets: secrets)
  end

  def search(re, files, context, out, prose: false, ids: false)
    hits = 0
    first_group = true
    secret_cache = {}
    path_cache = {}
    files.each do |file|
      raw = File.binread(file).force_encoding('UTF-8').scrub('?')
      lines = raw.lines
      shown_lines = file.end_with?('.ink') ? strip_ink_comments(lines) : lines
      hidden = hidden_lines(lines, file.end_with?('.erb'))
      kind = if file.end_with?('.ink') then :ink elsif file.end_with?('.md') then :md else :json end
      file_secrets = secret_values(lines) | sibling_secrets(file, secret_cache)
      _, array_flags = numeric_secret_scan(lines)
      event_flags = kind == :json ? event_array_lines(lines) : Array.new(lines.size, false)
      blocked = ids ? header_blocklist(lines, hidden) | file_secrets : nil
      # The pattern sees only the text that would be printed for each line,
      # never the raw line, so a hidden value can never be found by guessing.
      rendered = lines.each_index.map do |j|
        render(shown_lines, hidden, j, kind, prose, blocked, secrets: file_secrets, secret_array: array_flags[j],
                                                         paths: (path_cache if ids), event_array: event_flags[j])
      end
      matches = rendered.each_index.select { |i| re.match?(rendered[i]) }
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
        out.puts "#{file}#{sep}#{j + 1}#{sep} #{rendered[j]}"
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
      o.banner = 'Usage: scenario_grep.rb PATTERN [PATH...] [-i] [-C N] [--md] [--prose] [--ids] ' \
                 '(PATTERN matches the masked text only; --ids also shows story paths of files that exist)'
      o.on('-i') { ignore = true }
      o.on('--md') { md = true }
      o.on('--prose', 'Sonnet or Opus only, never in Haiku briefs') { prose = true }
      o.on('--ids', 'Show snake_case ids (not header-assigned values), ink condition identifiers, and',
           'storyPath/changeStoryPath/inkStoryPath values that name a story file in scenarios/') { ids = true }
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
