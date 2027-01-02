# frozen_string_literal: true

# Phone calls: the `ring` and `call` scenario forms, `#place_call`, voicemail knots and the "call me"
# rule (docs/achitechture/PHONE_CALLS_PLAN.md, 3.1 to 3.5 and 4.3). One entry point,
# check_phone_calls(json_data, base_dir), called by scripts/validate_scenario.rb.
#
# Field names, values and defaults follow public/break_escape/js/minigames/phone-chat/phone-ring-config.js
# (normaliseRing, normaliseCall). Where the engine warns and falls back, this check reports the same
# problem: an error where the plan says error, a warning where it says warning.
#
# It reads the compiled ink JSON next to each contact's story (the validator compiles it first) for
# knots and diverts, and the .ink source for tags, VAR lines and spoken text.
require 'json'
require 'set'

module ValidatePhoneCalls
  RING_KEYS = %w[onMissed voicemailKnot withheld untilAnswered callbackWhen ringWhile onHangUp].freeze
  ON_HANGUP = %w[callback none].freeze
  # Tags whose handlers do not check for a repeat: a Call back replaying the knot from the top runs them again.
  REPLAY_TAG = /(?<!\\)#\s*(give_item|influence_\w+|send_email|add_note|doom_add|trigger_minigame|helpdesk_request|deduction_favour)\b/.freeze
  REPLAY_ASSIGN = /\A\s*~\s*(?:.*(?:\+=|-=)|(\w+)\s*=\s*\1\s*[+-])/.freeze
  # {once...}, {stopping:/cycle:/shuffle:, {&a|b} {!a|b} {~a|b}, or a bare {a|b} (no colon: a conditional has one)
  REPLAY_SEQUENCE = /\{\s*(?:once|stopping|cycle|shuffle)\b|\{[^{}:]*\|[^{}:]*\}|\{[&!~][^{}:]*\}/.freeze
  CALL_KEYS = %w[knot when unavailable button].freeze
  # A contact's name shown until the story names it: { name, until } (phone-chat-speaker.js contactShownName)
  SHOWN_NAME_KEYS = %w[name until].freeze
  SHOWN_NAME_MAX = 40
  ON_MISSED = %w[callback voicemail].freeze
  UNAVAILABLE = %w[no_answer hidden].freeze
  CALL_ME = /\b(?:call|ring|phone) me\b/i.freeze
  # A promise of a call without "me": "Call anytime.", "Call if you get stuck.", "Phone me when ..."
  # (review A7a R2, N1). A match inside CALL_NOUN ("your call if") or SELF_RING ("I'll ring when")
  # is not a request to the player.
  CALL_PROMISE = /\b(?:call|ring|phone)(?:\s+me)?\s+(?:anytime|any\s+time|whenever|if|when|once)\b|\b(?:call|ring|phone)\s+back\b|\bcall\s+it\s+in\b/i.freeze
  CALL_NOUN = /\b(?:a|the|your|my|his|her|our|their|that|this|next|last|first|one|whose|on)\s+(?:(?:judg(?:e)?ment|conference|phone|video|voice|quick|short|long|bad|good|close|tough|hard|big|hot)\s+)?(?:call|ring|phone)\b/i.freeze
  SELF_RING = /\b(?:I['\u2019]ll|I will|we['\u2019]ll|she['\u2019]ll|he['\u2019]ll|they['\u2019]ll|I['\u2019]d)\s+(?:call|ring|phone)\b/i.freeze
  # Someone else's call back (review A7a R3, m1): "Tell him to call back", "Did she call back?",
  # "Ask Dev to ring back", "We will call back". "you to call back" is still a request.
  OTHER_RING = /\b(?:(?:he|she|they|we|it)(?:\s+(?:will|would|shall|should|may|might|must|could))?|(?!you\b)\w+\s+to)\s+(?:call|ring|phone)\b/i.freeze
  # Stage business between asterisks or in parentheses (dialoguelint.mjs STAGE_VERB)
  STAGE_VERB = /\A(?:sigh|laugh|pause|nod|shrug|cough|exhale|inhale|smile|grin|wink|chuckle|snort|groan|gasp|sniff|frown|scoff|smirk|yawn|whistle|mutter|whisper|wince|blink|glance|cry|sob|giggle|shudder|gulp|swallow|hesitate|beat|beep|grunt|huff|tut|clap|squint)(?:s|es|ed|d|ing)?\z/i.freeze
  DIVERT_KEYS = %w[-> ->t-> f() ^-> *].freeze

  module_function

  def check(json_data, base_dir)
    issues = []
    return issues unless json_data.is_a?(Hash)

    phones = phone_objects(json_data)
    recs = records(json_data).select { |npc, _| npc.is_a?(Hash) }
    globals = known_globals(json_data, recs, base_dir)
    recs.each do |npc, path|
      issues.concat(check_npc(npc, path, base_dir, phones, globals))
    end
    issues.concat(check_in_room(json_data, recs, base_dir))
    if recs.any? { |npc, _| npc.key?('shownName') }
      setters = known_globals(json_data.merge('globalVariables' => {}), recs, base_dir) |
                ink_assigned_names(recs, base_dir)
      recs.each do |npc, path|
        issues.concat(check_shown_name(json_data, npc, path, setters)) if npc.key?('shownName')
      end
      issues.concat(shown_name_prefix_checks(recs, base_dir))
    end
    issues
  end

  # ---- calls to people in the building (`inRoom`) ---------------------------------------
  # A phone contact with `inRoom` is answered by that room NPC (public/break_escape/js/systems/suspect-calls.js).
  # Contacts without it are not looked at here.
  def check_in_room(json_data, recs, base_dir)
    stray = stray_in_room(json_data)
    contacts = recs.select { |npc, _| npc.key?('inRoom') }
    stray += recs.select { |npc, _| npc.key?('callView') && !npc.key?('inRoom') }.map do |npc, path|
      "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) callView does nothing without inRoom"
    end
    return stray if contacts.empty?

    people = recs.select { |npc, path| npc['npcType'] == 'person' && path.start_with?('rooms/') }
                 .to_h { |npc, _| [npc['id'], npc] }
    declared = declared_for_ink(json_data)
    facts = json_data.dig('social', 'intelFacts')
    intel = facts.is_a?(Hash) ? facts.keys.to_set { |id| "se_intel_#{id.to_s.delete_prefix('se_intel_')}" } : Set.new
    taken = {}
    stray + contacts.flat_map do |npc, path|
      issues = []
      err = ->(msg) { issues << "❌ ERROR: phone calls: '#{path}' (#{npc['id']}) #{msg}" }
      warn = ->(msg) { issues << "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) #{msg}" }
      err.call('inRoom is only for phone NPCs') unless npc['npcType'] == 'phone'
      warn.call('phoneTheme is ignored on an inRoom contact') if npc.key?('phoneTheme')
      person = people[npc['inRoom']]
      if person.nil?
        err.call("inRoom #{npc['inRoom'].inspect} names no person NPC in any room")
      else
        if (other = taken[npc['inRoom']])
          err.call("inRoom \"#{npc['inRoom']}\" is already answered for by contact \"#{other}\"; one contact each")
        end
        taken[npc['inRoom']] ||= npc['id']
        %w[voice avatar].each do |key|
          next if npc[key].nil? || person[key].nil? || npc[key] == person[key]

          warn.call("#{key} differs from the room NPC \"#{person['id']}\", who is the same person")
        end
      end
      starts = [npc['call']].flatten.filter_map { |e| e['knot'].strip if e.is_a?(Hash) && e['knot'].is_a?(String) }
                            .reject(&:empty?)
      if starts.empty?
        err.call('inRoom needs a call entry with a knot, or the contact cannot be called')
      else
        issues.concat(check_call_knots(npc, path, base_dir, starts, declared, intel))
      end
      issues
    end
  end

  # The client registers phone contacts from rooms only: one in the top-level `npcs` never loads
  def stray_in_room(json_data)
    Array(json_data['npcs']).each_with_index.filter_map do |npc, i|
      next unless npc.is_a?(Hash) && npc['npcType'] == 'phone' && npc.key?('inRoom')

      "⚠️ WARNING: phone calls: 'npcs[#{i}]' (#{npc['id']}) never loads; put it in a room's npcs"
    end
  end

  # The names the engine syncs into a story (npc-conversation-state.js isGlobalVariable), plus the
  # two it sets itself on a call
  def declared_for_ink(json_data)
    names = Set['call_answer_seconds', 'call_is_callback']
    %w[globalVariables importedGlobals].each do |key|
      names.merge(json_data[key].keys.map(&:to_s)) if json_data[key].is_a?(Hash)
    end
    Array(json_data['importGlobals']).each { |e| (n = carry_over_name(e)) && names << n }
    names << 'player_role' if json_data['playerRoles'] # written into the game's copy (player_roles.rb)
    names
  end

  def check_call_knots(npc, path, base_dir, starts, declared, intel)
    issues = []
    err = ->(msg) { issues << "❌ ERROR: phone calls: '#{path}' (#{npc['id']}) #{msg}" }
    warn = ->(msg) { issues << "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) #{msg}" }
    compiled, source = read_ink(npc, base_dir)
    named = named_knots(compiled)
    return issues unless named

    home = knot_name(npc['currentKnot'] || 'start')
    knots = reachable_knots(named, starts, home)
    return issues if knots.empty? # a missing knot is reported with the call entry

    # A VAR the ink reads but never assigns is expected to come from the game
    vars = ink_nodes(named['global decl'], 'VAR=').to_set
    assigned = named.reject { |name, _| name == 'global decl' }.values.flat_map { |k| ink_nodes(k, 'VAR=') }.to_set
    knots.flat_map { |k| ink_nodes(named[k], 'VAR?') }.uniq.each do |name|
      next unless vars.include?(name)
      next if declared.include?(name) || assigned.include?(name) || name.start_with?('global_')

      err.call("the call reads \"#{name}\", which is not in globalVariables: the ink would keep its own stale value")
    end

    starts.uniq.each do |start|
      next unless named[start].is_a?(Array)
      next if reachable_knots(named, [start], home).any? { |k| ends_call?(named[k], home) }

      warn.call("call knot \"#{start}\" has no ending path (#exit_conversation or -> DONE)")
    end

    knot_at = source ? knot_of_lines(source) : []
    Array(source).each_with_index do |line, i|
      next unless knots.include?(knot_at[i]) && line.sub(%r{(\A|\s)//.*\z}, '').match?(/(?<!\\)#\s*grant_fact\b/)

      warn.call("line #{i + 1}: #grant_fact in a call knot: calls give notes and codes, not facts that count")
    end

    knots.each do |k|
      next unless once_only_choice?(named[k])

      warn.call("call knot \"#{k}\" has a once-only * choice: a ring-back must offer it again, so use +")
    end

    issues.concat(needs_checks(source, knots, declared - %w[call_answer_seconds call_is_callback], intel, warn)) if source
    issues
  end

  # `#needs:<global>` greys a choice; the line said when the fact is held is a second choice under `{<global>}`
  def needs_checks(source, knots, declared, intel, warn)
    knot_at = knot_of_lines(source)
    choices = source.each_with_index.filter_map do |line, i|
      code = line.sub(%r{(\A|\s)//.*\z}, '')
      [knot_at[i], code, i + 1] if knots.include?(knot_at[i]) && code.match?(/\A\s*[*+]/)
    end
    choices.each do |knot, code, line_no|
      name = code[/(?<!\\)#\s*needs\s*:\s*([^\s#\[\]]+)/, 1]
      next unless name

      unless declared.include?(name) || intel.include?(name)
        warn.call("line #{line_no}: #needs:#{name} is neither in globalVariables nor se_intel_<a declared intelFact>")
      end
      held = choices.any? do |other_knot, other, _|
        next false unless other_knot == knot && !other.match?(/#\s*needs\s*:/)

        other[/\A[\s*+]*(?:\(\w+\)\s*)?((?:\{[^{}]*\}\s*)*)/, 1].scan(/\{([^{}]*)\}/).any? do |(cond)|
          cond.match?(/\b#{Regexp.escape(name)}\b/) && !cond.match?(/(?:\bnot\s+|!\s*)#{Regexp.escape(name)}\b/)
        end
      end
      warn.call("line #{line_no}: #needs:#{name} has no matching {#{name}} choice in knot \"#{knot}\"") unless held
    end
    []
  end

  # Values of every `key` in a compiled ink container ("VAR?" reads, "VAR=" assignments)
  def ink_nodes(node, key, out = [])
    case node
    when Array then node.each { |n| ink_nodes(n, key, out) }
    when Hash
      out << node[key] if node[key].is_a?(String)
      node.each_value { |v| ink_nodes(v, key, out) }
    end
    out
  end

  def ends_call?(node, home)
    case node
    when Array
      node.each_with_index.any? do |n, i|
        next %w[end done].include?(n) || ends_call?(n, home) unless n == '#'

        node[i + 1].to_s.strip == '^exit_conversation'
      end
    when Hash
      node.any? do |key, value|
        next knot_name(value) == home if DIVERT_KEYS.include?(key) && value.is_a?(String)

        ends_call?(value, home)
      end
    else false
    end
  end

  # Compiled choice points carry flags: 16 is once-only (`*`), 8 an invisible fallback
  def once_only_choice?(node)
    case node
    when Array then node.any? { |n| once_only_choice?(n) }
    when Hash
      return true if node.key?('*') && (node['flg'].to_i & 24) == 16

      node.each_value.any? { |v| once_only_choice?(v) }
    else false
    end
  end

  # `shownName: { name, until }` on a phone contact: the name the player sees until the story sets the
  # global `until` (public/break_escape/js/minigames/phone-chat/phone-chat-speaker.js contactShownName).
  # The engine treats a malformed setting as absent and shows displayName, which gives the name away, so
  # shape problems are errors. `setters` are the global names something in the scenario writes.
  def check_shown_name(json_data, npc, path, setters)
    issues = []
    err = ->(msg) { issues << "❌ ERROR: phone calls: '#{path}' (#{npc['id']}) #{msg}" }
    warn = ->(msg) { issues << "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) #{msg}" }
    sn = npc['shownName']
    err.call('shownName is only for phone NPCs') unless npc['npcType'] == 'phone'
    unless sn.is_a?(Hash)
      err.call('shownName must be an object { "name": "...", "until": "<global>" }')
      return issues
    end
    sn.each_key { |k| warn.call("shownName: unknown field \"#{k}\" (the engine ignores it)") unless SHOWN_NAME_KEYS.include?(k) }
    display = npc['displayName'].is_a?(String) ? npc['displayName'].strip : ''
    name = sn['name']
    if !name.is_a?(String) || name.strip.empty?
      err.call('shownName.name must be a non-empty string')
    elsif name.strip.length > SHOWN_NAME_MAX
      err.call("shownName.name must be #{SHOWN_NAME_MAX} characters or fewer (got #{name.strip.length})")
    elsif !display.empty? && name.strip.casecmp?(display)
      warn.call("shownName.name equals displayName \"#{display}\" (no effect)")
    elsif !display.empty? && whole_word?(name, display)
      err.call("shownName.name \"#{name.strip}\" contains the contact's displayName, so it gives the name away")
    elsif (part = display.scan(/[[:alpha:]]{3,}/).find { |w| whole_word?(name, w) })
      warn.call("shownName.name \"#{name.strip}\" contains \"#{part}\" from displayName and may give the name away")
    end
    until_name = sn['until']
    if !until_name.is_a?(String) || until_name.strip.empty?
      err.call('shownName.until is required and must be a global name')
    else
      until_name = until_name.strip
      gv = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
      if !gv.key?(until_name)
        err.call("shownName.until \"#{until_name}\" is not in globalVariables: the name would never be revealed")
      else
        v = gv[until_name]
        warn.call("globalVariables.#{until_name} starts truthy: the real name shows from the start") unless [false, nil, 0, ''].include?(v)
      end
      if respond_to?(:scenario_server_owned_globals, true) && scenario_server_owned_globals(json_data).include?(until_name)
        err.call("shownName.until \"#{until_name}\" is a server-owned global, which ink cannot set")
      end
      warn.call("nothing sets globalVars.#{until_name} (no #set_global tag, ink assignment or setter): the name is never revealed") unless setters.include?(until_name)
    end
    unless display.empty?
      labels = [npc['callLabel']]
      tc = npc['timedConversation']
      labels << tc['callLabel'] if tc.is_a?(Hash)
      Array(npc['eventMappings']).each { |m| labels << m['callLabel'] if m.is_a?(Hash) }
      labels.compact.select { |l| l.is_a?(String) && l.downcase.include?(display.downcase) }.uniq.each do |l|
        warn.call("callLabel \"#{l}\" contains displayName and shows under the hidden name on a call")
      end
      video = Array(npc['eventMappings']).any? { |m| m.is_a?(Hash) && m['conversationMode'] == 'video-call' } ||
              (tc.is_a?(Hash) && (tc['videoCall'] == true || tc['conversationMode'] == 'video-call'))
      warn.call("a video call shows this contact's face while the name is hidden") if video
    end
    issues
  end

  # True when the text asks the player to call: "call me", or a call promise that is not a noun use
  # ("your call if") or the NPC's own ring ("I'll ring when ...").
  def call_promise?(text)
    return true if text.match?(CALL_ME)

    excuses = text.to_enum(:scan, Regexp.union(CALL_NOUN, SELF_RING, OTHER_RING)).map { Regexp.last_match.then { |m| m.begin(0)...m.end(0) } }
    text.to_enum(:scan, CALL_PROMISE).any? do
      m = Regexp.last_match
      excuses.none? { |r| r.begin < m.end(0) && m.begin(0) < r.end }
    end
  end

  # ---- globals (N2) ---------------------------------------------------------------------

  # Names a `globalVars.<name>` condition can see: globalVariables keys, the names a game merges in at
  # creation from importGlobals (CarryOver.import_name; they are not in globalVariables in the file),
  # names any engine setter writes (see the walk below), and `#set_global:` / `#set_variable:` tags in any contact's ink.
  def known_globals(json_data, recs, base_dir)
    names = Set.new
    gv = json_data['globalVariables']
    names.merge(gv.keys.map(&:to_s)) if gv.is_a?(Hash)
    imported = json_data['importedGlobals']
    names.merge(imported.keys.map(&:to_s)) if imported.is_a?(Hash)
    Array(json_data['importGlobals']).each do |e|
      n = carry_over_name(e)
      names << n if n
    end
    # Every setter the engine has (same set as validate_scenario.rb check_globals_never_read, plus
    # `set_global` action nodes): setGlobal / setVariable hashes, setGlobal* and globalVarOnKO strings
    # (not setGlobalPrefix), {type: set_global, key:}.
    walk = lambda do |node|
      case node
      when Hash
        node.each do |k, v|
          if %w[setGlobal setVariable].include?(k) && v.is_a?(Hash)
            v.each_key { |n| names << n.to_s }
          elsif k != 'setGlobalPrefix' && (k.to_s.start_with?('setGlobal') || k == 'globalVarOnKO') && v.is_a?(String) && !v.empty?
            names << v
          end
        end
        names << node['key'].to_s if node['type'] == 'set_global' && node['key'].is_a?(String)
        node.each_value { |v| walk.call(v) }
      when Array
        node.each { |v| walk.call(v) }
      end
    end
    walk.call(json_data)
    recs.each do |npc, _|
      _, source = read_ink(npc, base_dir)
      source&.each { |l| l.scan(/#\s*set_(?:global|variable)\s*:\s*(\w+)/) { |(n)| names << n } }
    end
    names
  end

  # True when `word` stands as whole words in `text`, ignoring case ("Lin" is not in "Private line")
  def whole_word?(text, word)
    text.match?(/(?<![[:alnum:]_])#{Regexp.escape(word)}(?![[:alnum:]_])/i)
  end

  # Previews, barks and exports drop only the thread's own prefix, so a "<displayName>:" line in
  # another phone contact's ink or message prints a hidden contact's real name. An id prefix is
  # no fix: those surfaces print the raw id.
  def shown_name_prefix_checks(recs, base_dir)
    hidden = recs.map(&:first).select { |n| n.key?('shownName') && !n['displayName'].to_s.strip.empty? }
    hidden.flat_map do |contact|
      name = contact['displayName'].strip
      prefix = /\A\s*#{Regexp.escape(name)}\s*:/i
      recs.filter_map do |npc, path|
        next if npc['npcType'] != 'phone' || npc['id'] == contact['id']

        ink = npc['storyPath'] == contact['storyPath'] ? [] : Array(read_ink(npc, base_dir)[1])
        lines = ink.map { |l| l.sub(/\A\s*[*+].*?\]/, '').sub(/\A(?:\s*(?:[*+]|-(?!>)))+/, '') }
        lines += message_texts(npc).flat_map { |_, text| text.to_s.split("\n") }
        next unless lines.any? { |l| l.match?(prefix) }

        "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) has a line starting \"#{name}:\", so previews, barks and " \
          "exports show #{contact['id']}'s real name. Reword it without a speaker prefix (an id prefix prints the raw id)"
      end
    end
  end

  # Names assigned in ink (`~ name = value`): the engine syncs those to a declared global
  def ink_assigned_names(recs, base_dir)
    recs.flat_map do |npc, _|
      _, source = read_ink(npc, base_dir)
      Array(source).filter_map { |l| l[/^\s*~\s*(\w+)\s*=(?!=)/, 1] }
    end.to_set
  end

  # Mirrors the engine model BreakEscape::CarryOver.import_name (app/models/break_escape/carry_over.rb),
  # which is what actually merges the imports into globalVariables at game creation. This is a separate
  # copy from validate_scenario.rb's carry_over_import_name (review A7a R3 nit 4): that one keeps a
  # blank `completed`/`as` as "" where this one treats a blank as "no name", because here the result
  # feeds a `globalVars.\w+` match that a "" could never satisfy. Keep this copy faithful to the model.
  def carry_over_name(entry)
    return nil unless entry.is_a?(Hash)
    return (entry['completed'].to_s.empty? ? nil : entry['completed'].to_s) if entry.key?('completed')
    return entry['as'].to_s unless entry['as'].to_s.empty?

    prefix = entry['from'].to_s[/\A((?:m|sis)\d\d)_/, 1]
    prefix && !entry['var'].to_s.empty? ? "#{prefix}_#{entry['var']}" : nil
  end

  def global_names(cond)
    cond.to_s.scan(/globalVars\.(\w+)/).flatten.uniq
  end

  # ---- records, ink ----------------------------------------------------------------------

  def records(json_data)
    list = []
    if json_data['rooms'].is_a?(Hash)
      json_data['rooms'].each do |room_id, room|
        next unless room.is_a?(Hash) && room['npcs'].is_a?(Array)

        room['npcs'].each_with_index { |npc, i| list << [npc, "rooms/#{room_id}/npcs[#{i}]"] }
      end
    end
    list += scenario_npc_records(json_data).reject { |_, p| p.start_with?('rooms/') } if respond_to?(:scenario_npc_records, true)
    list
  end

  # Phone items anywhere in the scenario: { phoneId => Set of npcIds }
  def phone_objects(json_data)
    out = Hash.new { |h, k| h[k] = Set.new }
    walk = lambda do |node|
      case node
      when Hash
        if node['npcIds'].is_a?(Array) && node['phoneId'].is_a?(String)
          node['npcIds'].each { |id| out[node['phoneId']] << id.to_s }
          out[node['phoneId']] # make the key exist even for an empty list
        end
        node.each_value { |v| walk.call(v) }
      when Array
        node.each { |v| walk.call(v) }
      end
    end
    walk.call(json_data)
    out
  end

  def knot_name(path)
    path.to_s.split('.').first.to_s
  end

  def read_ink(npc, base_dir)
    sp = npc['storyPath']
    return [nil, nil] unless sp.is_a?(String) && !sp.empty?

    json_path = File.join(base_dir, sp.sub(/\.ink\z/, '.json'))
    src_path = File.join(base_dir, sp.sub(/\.(?:ink\.)?json\z/, '.ink'))
    compiled = nil
    if File.exist?(json_path)
      begin
        compiled = JSON.parse(File.read(json_path))
      rescue JSON::ParserError
        compiled = nil
      end
    end
    source = File.exist?(src_path) ? File.readlines(src_path, chomp: true) : nil
    [compiled, source]
  end

  def named_knots(compiled)
    root = compiled.is_a?(Hash) ? compiled['root'] : nil
    named = root.is_a?(Array) ? root.last : nil
    named.is_a?(Hash) ? named : nil
  end

  def divert_targets(node, out = [])
    case node
    when Array
      node.each { |n| divert_targets(n, out) }
    when Hash
      node.each do |key, value|
        if DIVERT_KEYS.include?(key)
          out << value if value.is_a?(String) && !value.start_with?('.') && !node['var']
        elsif value.is_a?(Array) || value.is_a?(Hash)
          divert_targets(value, out)
        end
      end
    end
    out
  end

  # True when `node` diverts to `home` on some path that has not passed an #exit_conversation tag
  # first. Content is read in order; an exit tag covers what follows it in its own container and the
  # containers nested after it, never a sibling branch (a choice's c-0 does not exit c-1). A
  # conditional exit counts as no exit (conservative: it may warn on a call that does end).
  def diverts_home_without_exit?(node, home, exited = false)
    case node
    when Array
      node.each_with_index do |n, i|
        if n.is_a?(String) && n.strip == '^exit_conversation' && i > 0 && node[i - 1] == '#'
          exited = true
        elsif diverts_home_without_exit?(n, home, exited)
          return true
        end
      end
      false
    when Hash
      node.any? do |key, value|
        if DIVERT_KEYS.include?(key)
          !exited && value.is_a?(String) && !value.start_with?('.') && !node['var'] && knot_name(value) == home
        elsif value.is_a?(Array) || value.is_a?(Hash)
          diverts_home_without_exit?(value, home, exited)
        else
          false
        end
      end
    else
      false
    end
  end

  # The knots reachable from `starts`, never entering `home` (nil: no stop). Mirrors
  # TtsLineExtractor.reachable_knots.
  def reachable_knots(named, starts, home)
    knots = Set.new
    return knots unless named

    known = ->(name) { name != 'global decl' && named[name].is_a?(Array) }
    queue = starts.select { |k| known.call(k) }
    until queue.empty?
      knot = queue.shift
      next unless knots.add?(knot)

      divert_targets(named[knot]).each do |target|
        nxt = knot_name(target)
        queue << nxt if nxt != home && known.call(nxt) && !knots.include?(nxt)
      end
    end
    knots
  end

  # Functions: called from both sides without being a shared knot. The names come from the `f()` diverts
  # of the compiled ink, which holds INCLUDE'd functions too (review A7a R2, m3), and from
  # `=== function name(...) ===` lines in the source.
  def function_names(source, compiled = nil)
    names = source ? source.filter_map { |l| l.strip[/\A={2,}\s*function\s+(\w+)/, 1] }.to_set : Set.new
    collect = lambda do |node|
      case node
      when Array then node.each { |n| collect.call(n) }
      when Hash
        names << knot_name(node['f()']) if node['f()'].is_a?(String)
        node.each_value { |v| collect.call(v) }
      end
    end
    collect.call(compiled['root']) if compiled.is_a?(Hash)
    names
  end

  def reads_var?(node, name)
    case node
    when Array then node.any? { |n| reads_var?(n, name) }
    when Hash then node['VAR?'] == name || node.each_value.any? { |v| reads_var?(v, name) }
    else false
    end
  end

  # { line index => knot name } for an ink source (stitches belong to their knot)
  def knot_of_lines(source)
    knot = nil
    source.map do |line|
      if (m = line.strip.match(/\A={2,}\s*(?:function\s+)?(\w+)/))
        knot = m[1]
      end
      knot
    end
  end

  # ---- per-NPC ----------------------------------------------------------------------------

  def check_npc(npc, path, base_dir, phones, globals = Set.new)
    issues = []
    err = ->(msg) { issues << "❌ ERROR: phone calls: '#{path}' (#{npc['id']}) #{msg}" }
    warn = ->(msg) { issues << "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) #{msg}" }

    is_phone = npc['npcType'] == 'phone'
    voiced = npc['voiced'] == true
    home = knot_name(npc['currentKnot'] || 'start')
    compiled, source = read_ink(npc, base_dir)
    named = named_knots(compiled)
    fns = function_names(source, compiled)
    knot_exists = ->(k) { named.nil? || (k != 'global decl' && named[k].is_a?(Array)) }

    # ---- ring units: mappings and the timedConversation ----
    rings = []
    Array(npc['eventMappings']).each_with_index do |m, i|
      next unless m.is_a?(Hash) && ring_present?(m)

      rings << { cfg: m, where: "eventMappings[#{i}]", mapping: true }
    end
    tc = npc['timedConversation']
    rings << { cfg: tc, where: 'timedConversation', mapping: false } if tc.is_a?(Hash) && ring_present?(tc)

    # A mapping-level onHangUp (the only place a fight-held voiced call has one): value checked here for every
    # mapping; the ring loop below reads it for ring mappings
    Array(npc['eventMappings']).each_with_index do |m, i|
      next unless m.is_a?(Hash) && m.key?('onHangUp')

      err.call("eventMappings[#{i}]: onHangUp must be \"callback\" or \"none\", got #{m['onHangUp'].inspect}") unless ON_HANGUP.include?(m['onHangUp'])
      warn.call("eventMappings[#{i}]: onHangUp has no effect on a forced call (disableClose), which cannot be hung up") if m['disableClose'] == true && !ring_present?(m)
    end

    ring_starts = []
    replay_candidates = []
    ring_callback = false
    voicemail_knots = []
    rings.each do |r|
      cfg = r[:cfg]
      where = r[:where]
      forced = cfg['disableClose'] == true
      mode = r[:mapping] ? cfg['conversationMode'] : (cfg['videoCall'] == true || cfg['conversationMode'] == 'video-call' ? 'video-call' : 'phone-chat')
      err.call("#{where}: ring is not allowed on a non-phone NPC (npcType #{npc['npcType'].inspect})") unless is_phone
      if mode == 'video-call'
        err.call("#{where}: ring is not allowed on a video call")
      elsif mode != 'phone-chat'
        err.call("#{where}: ring needs conversationMode \"phone-chat\" (got #{mode.inspect})")
      end

      raw = cfg['ring']
      src = raw == true ? {} : raw
      unless raw == true || raw.is_a?(Hash)
        err.call("#{where}: ring must be true or an object, got #{raw.class.to_s.downcase}")
        src = {}
      end
      src.each_key { |k| warn.call("#{where}: ring has an unknown field \"#{k}\" (the engine ignores it)") unless RING_KEYS.include?(k) }

      on_missed = 'callback'
      if src.key?('onMissed')
        if ON_MISSED.include?(src['onMissed'])
          on_missed = src['onMissed']
        else
          err.call("#{where}: ring.onMissed must be \"callback\" or \"voicemail\", got #{src['onMissed'].inspect}")
        end
      end
      vm = src['voicemailKnot']
      unless vm.nil?
        if vm.is_a?(String) && !vm.strip.empty?
          vm = vm.strip
          voicemail_knots << vm
          err.call("#{where}: ring.voicemailKnot \"#{vm}\" is not a knot in the contact's ink") unless knot_exists.call(vm)
        else
          err.call("#{where}: ring.voicemailKnot must be a non-empty string")
          vm = nil
        end
      end
      err.call("#{where}: ring.onMissed \"voicemail\" needs ring.voicemailKnot") if on_missed == 'voicemail' && vm.nil?
      ring_callback = true if on_missed == 'callback'
      warn.call("#{where}: ring.onMissed \"voicemail\" has no effect on a forced call (disableClose), which cannot be missed") if on_missed == 'voicemail' && forced

      withheld = false
      if src.key?('withheld')
        if [true, false].include?(src['withheld'])
          withheld = src['withheld']
        else
          err.call("#{where}: ring.withheld must be true or false")
        end
      end
      if withheld && on_missed != 'voicemail' && !forced
        err.call("#{where}: a withheld call cannot be rung back, so ring.withheld needs ring.onMissed \"voicemail\" (or disableClose)")
      end

      until_answered = false
      if src.key?('untilAnswered')
        if [true, false].include?(src['untilAnswered'])
          until_answered = src['untilAnswered']
        else
          err.call("#{where}: ring.untilAnswered must be true or false")
        end
      end
      warn.call("#{where}: ring.untilAnswered has no effect on a forced call (disableClose), which auto-answers") if until_answered && forced

      if src.key?('callbackWhen') && !src['callbackWhen'].nil?
        cbw = src['callbackWhen']
        if cbw.is_a?(String) && !cbw.strip.empty?
          bad = when_misuse(cbw)
          if bad
            err.call("#{where}: ring.callbackWhen uses #{bad}, which a call condition cannot read (only globalVars. terms; plan 3.1)")
          elsif (gbad = ring_grammar_misuse(cbw))
            err.call("#{where}: ring.callbackWhen #{gbad}")
          end
          global_names(cbw).reject { |n| globals.include?(n) }.each do |n|
            err.call("#{where}: ring.callbackWhen reads globalVars.#{n}, which is not in globalVariables and nothing sets it: the condition sees undefined#{var_hint(source, n)}")
          end
          warn.call("#{where}: ring.callbackWhen has no effect unless ring.onMissed is \"callback\" (got #{on_missed.inspect})") if on_missed != 'callback'
        else
          err.call("#{where}: ring.callbackWhen must be a non-empty condition string")
        end
      end

      if src.key?('ringWhile') && !src['ringWhile'].nil?
        rw = src['ringWhile']
        if rw.is_a?(String) && !rw.strip.empty?
          bad = when_misuse(rw)
          if bad
            err.call("#{where}: ring.ringWhile uses #{bad}, which a call condition cannot read (only globalVars. terms; plan 3.1)")
          elsif (gbad = ring_grammar_misuse(rw))
            err.call("#{where}: ring.ringWhile #{gbad}")
          end
          global_names(rw).reject { |n| globals.include?(n) }.each do |n|
            err.call("#{where}: ring.ringWhile reads globalVars.#{n}, which is not in globalVariables and nothing sets it: the condition sees undefined#{var_hint(source, n)}")
          end
          warn.call("#{where}: ring.ringWhile has no effect on a forced call (disableClose), which is never dropped") if forced
          unless ring_condition_saveable?(rw.strip)
            warn.call("#{where}: ring.ringWhile is over #{RING_CONDITION_MAX} characters or has a character outside the saved-condition allow-list, so after a reload the ring would be logged as missed (a Missed call row), not re-rung")
          end
        else
          err.call("#{where}: ring.ringWhile must be a non-empty condition string")
        end
      end

      # onHangUp: ring.onHangUp wins; a mapping-level value covers a call with no ring object (a fight-held voiced call)
      hang = nil
      if src.key?('onHangUp')
        if ON_HANGUP.include?(src['onHangUp'])
          hang = src['onHangUp']
        else
          err.call("#{where}: ring.onHangUp must be \"callback\" or \"none\", got #{src['onHangUp'].inspect}")
        end
      end
      hang ||= cfg['onHangUp'] if ON_HANGUP.include?(cfg['onHangUp'])
      warn.call("#{where}: onHangUp has no effect on a forced call (disableClose), which cannot be hung up") if (src.key?('onHangUp') || cfg.key?('onHangUp')) && forced
      warn.call("#{where}: onHangUp has no effect on a withheld call, which is never rung back") if (src.key?('onHangUp') || cfg.key?('onHangUp')) && withheld && !forced

      target = cfg['targetKnot'] || cfg['knot']
      replay_candidates << knot_name(target) if target.is_a?(String) && !target.empty? && !forced && !withheld && hang != 'none'
      if !(target.is_a?(String) && !target.empty?) && !voiced
        # The engine falls back to the thread's current knot (npc-manager.js: targetKnot || knot || currentKnot),
        # so the call would open on the text hub, and the audio extractor adds no start knot for it.
        err.call("#{where}: ring needs a targetKnot: the call's own knot (plan 3.1, 3.5); without one the engine opens the thread's current knot")
      end
      if target.is_a?(String) && !target.empty?
        tk = knot_name(target)
        ring_starts << tk
        err.call("#{where}: targetKnot \"#{tk}\" is the contact's home knot; put the call in its own knot (plan 3.1)") if tk == home && !voiced
        err.call("#{where}: targetKnot \"#{tk}\" is not a knot in the contact's ink") unless knot_exists.call(tk)
        if until_answered && !forced && named && knot_exists.call(tk)
          reach = reachable_knots(named, [tk], home)
          unless reach.any? { |k| reads_var?(named[k], 'call_answer_seconds') }
            warn.call("#{where}: ring.untilAnswered, but the call never reads call_answer_seconds; add a line for a long wait (plan 3.1, 2.11)")
          end
        end
      end
    end

    # A voicemail knot that produces no `voice:` line (it only sets VARs) is overwritten, on a
    # contact the player has never texted, by the next intro preload (review A6 n-e, plan 2.6): the
    # preload sees only the "Voicemail" row, runs a fresh story and saves it over the voicemail's.
    # The shipped missions never hit this (every voicemail knot speaks); warn so it stays that way.
    if source && named && !voicemail_knots.empty?
      knot_at = knot_of_lines(source)
      voicemail_knots.uniq.each do |vm|
        next unless knot_exists.call(vm)

        reach = reachable_knots(named, [vm], home)
        speaks = source.each_with_index.any? { |line, i| reach.include?(knot_at[i]) && line.sub(%r{(^|\s)//.*\z}, '').strip.downcase.start_with?('voice:') }
        warn.call("ring.voicemailKnot \"#{vm}\" produces no voice: line (it only sets variables); a lines-less voicemail on a contact the player never texts is overwritten by the intro preload (review A6 n-e, plan 2.6)") unless speaks
      end
    end

    # A hung-up call leaves a "Call back" that replays the ring knot from the top (MI2). One warning per
    # contact: the ring knots that would repeat an effect, and (several ring knots) the later-ring check.
    if source && named
      replay = replay_message(replay_candidates.uniq, ring_starts.uniq, source, named)
      warn.call(replay) if replay
    end

    # ---- contact `call` entries ----
    call_entries = []
    raw_call = npc['call']
    unless raw_call.nil? || raw_call == false
      if !is_phone
        err.call('call is only for phone NPCs')
      end
      list = raw_call.is_a?(Array) ? raw_call : [raw_call]
      err.call('call must be an object or a list of objects') unless raw_call.is_a?(Hash) || raw_call.is_a?(Array)
      list.each_with_index do |entry, i|
        where = raw_call.is_a?(Array) ? "call[#{i}]" : 'call'
        unless entry.is_a?(Hash)
          err.call("#{where} must be an object")
          next
        end
        entry.each_key { |k| warn.call("#{where}: unknown field \"#{k}\" (the engine ignores it)") unless CALL_KEYS.include?(k) }
        knot = entry['knot']
        unless knot.is_a?(String) && !knot.strip.empty?
          err.call("#{where}.knot is required and must be a string")
          next
        end
        knot = knot.strip
        call_entries << knot
        err.call("#{where}.knot \"#{knot}\" is the contact's home knot; put the call in its own knot (plan 3.2)") if knot == home && !voiced
        err.call("#{where}.knot \"#{knot}\" is not a knot in the contact's ink") unless knot_exists.call(knot)
        if entry.key?('when') && !entry['when'].nil?
          if entry['when'].is_a?(String) && !entry['when'].strip.empty?
            bad = when_misuse(entry['when'])
            err.call("#{where}.when uses #{bad}, which a call condition cannot read (only globalVars. terms; plan 3.2)") if bad
            err.call("#{where}.when contains `||`, which the engine does not read: the whole condition fails and the entry never holds. Write two entries with the same knot") if entry['when'].include?('||')
            global_names(entry['when']).reject { |n| globals.include?(n) }.each do |n|
              err.call("#{where}.when reads globalVars.#{n}, which is not in globalVariables and nothing sets it: the condition sees undefined#{var_hint(source, n)}")
            end
          else
            err.call("#{where}.when must be a condition string")
          end
        end
        if entry.key?('unavailable') && !UNAVAILABLE.include?(entry['unavailable'])
          err.call("#{where}.unavailable must be \"no_answer\" or \"hidden\", got #{entry['unavailable'].inspect}")
        end
        err.call("#{where}.button must be true or false") if entry.key?('button') && ![true, false].include?(entry['button'])
      end
    end

    # Conditions on the mappings that open the thread or ring (the timedConversation too)
    cond_units = Array(npc['eventMappings']).each_with_index.select { |m, _| m.is_a?(Hash) && (ring_present?(m) || m['conversationMode'] == 'phone-chat') }
                                            .map { |m, i| [m, "eventMappings[#{i}]"] }
    cond_units << [tc, 'timedConversation'] if tc.is_a?(Hash)
    cond_units.each do |cfg, where|
      next unless cfg['condition'].is_a?(String)

      global_names(cfg['condition']).reject { |n| globals.include?(n) }.each do |n|
        warn.call("#{where}.condition reads globalVars.#{n}, which is not in globalVariables and nothing sets it: the condition sees undefined#{var_hint(source, n)}")
      end
    end

    has_ring = !rings.empty?
    has_call = !call_entries.empty?
    call_contact = has_ring || has_call
    # A contact with an old-style voiced form already takes calls, so the unused-VAR warning leaves it
    # alone. The "call me" warning is exempt only for a contact-level `voiced: true`: the player can ring
    # that one through callLaunch, but a mapping or timedConversation call cannot be rung (review A7a R1 m2).
    voiced_form = voiced || (tc.is_a?(Hash) && tc['voiced'] == true) ||
                  Array(npc['eventMappings']).any? { |m| m.is_a?(Hash) && m['voiced'] == true && m['conversationMode'] == 'phone-chat' }

    warn.call('has a ring or call entry but no voice; the call would have no voice (plan 4.3)') if call_contact && (npc['voice'].nil? || npc['voice'] == {} || npc['voice'].to_s.strip.empty?)
    # A call and its thread each emit conversation_closed:<npc> (review A5 R1 item 3, plan 3.2), so an
    # unguarded mapping on a calling contact can fire twice.
    if call_contact
      Array(npc['eventMappings']).each_with_index do |m, i|
        next unless m.is_a?(Hash) && m['eventPattern'].is_a?(String) && m['eventPattern'].start_with?('conversation_closed:')
        next if m['onceOnly'] == true || (m['condition'].is_a?(String) && !m['condition'].strip.empty?)

        warn.call("eventMappings[#{i}] listens for #{m['eventPattern']} with neither onceOnly nor a condition: it runs once per call and again on each later thread visit (plan 3.2)")
      end
    end
    warn.call('has callId and a call entry: the call button is hidden while callId is set') if has_call && npc['callId']

    # A `call` contact the phone never lists
    if has_call && is_phone
      listed = phones.fetch(npc['phoneId'] || 'player_phone', nil) # fetch: the default proc would create the key
      # A phone-chat mapping also opens the thread, and the minigame writes the history as it plays
      # (phone-chat-history.js addMessage), so the contact is listed afterwards.
      gives_history = has_ring || !Array(npc['timedMessages']).empty? ||
                      Array(npc['eventMappings']).any? { |m| m.is_a?(Hash) && (m['sendTimedMessage'].is_a?(Hash) || m['conversationMode'] == 'phone-chat') }
      # an empty npcIds filters nothing (phone-chat-ui.js: allowedNpcIds.length > 0), so it lists everyone
      if listed && !listed.empty? && !listed.include?(npc['id'].to_s) && !gives_history
        warn.call("has a call entry but is not in its phone's npcIds and nothing gives it history (no ring, timedMessages, sendTimedMessage or phone-chat mapping): its thread, and so its call button, never appears")
      end
    end

    # ---- ink: VARs, #place_call, call set ----
    if source
      issues.concat(ink_var_checks(source, npc, path, call_contact || voiced_form))
      issues.concat(place_call_checks(source, npc, path, call_entries, has_ring, ring_callback))
    end

    starts = (ring_starts + call_entries).uniq
    if named && !starts.empty? && !voiced
      reach_home = reachable_knots(named, [home], nil) - fns
      starts.each do |s|
        warn.call("call start knot \"#{s}\" is reachable from the home knot \"#{home}\": a thread opened by hand would replay the call as silent texts (plan 3.5)") if reach_home.include?(s) && s != home
      end
      call_set = reachable_knots(named, starts, home)
      (call_set - starts.to_set - fns).each do |k|
        warn.call("knot \"#{k}\" is in the call and also reachable from the home knot \"#{home}\": the thread and the call share it, and the call voices it (plan 3.5)") if reach_home.include?(k) && k != home
      end
      (call_set - fns).each do |k|
        if diverts_home_without_exit?(named[k], home)
          warn.call("call knot \"#{k}\" diverts to the home knot \"#{home}\" without #exit_conversation first: the text thread's lines would run inside the call, so the call hangs up there; end with #exit_conversation and -> DONE; until then the home knot's lines show unvoiced on the call screen before the hang-up (plan 3.5)")
        end
      end
    end

    # Voiced-line checks: the call set and the voicemail knots
    if source && named && call_contact
      voiced_knots = reachable_knots(named, starts + voicemail_knots, home)
      voiced_knots += reachable_knots(named, voicemail_knots, nil)
      issues.concat(voiced_line_checks(source, voiced_knots, path, npc))
    end

    # "Call me" with nothing to call
    issues.concat(call_me_checks(npc, path, source, named, home)) unless call_contact || voiced

    issues
  end

  # What a knot does before its first choice that a second run would repeat: names of the rules hit
  def replay_hits(source, knot)
    hits = []
    knot_at = knot_of_lines(source)
    source.each_with_index do |line, i|
      next unless knot_at[i] == knot
      next if line.strip.match?(/\A={2,}/)

      code = line.sub(%r{(^|\s)//.*\z}, '')
      break if code.strip.match?(/\A[*+]/)

      code.scan(REPLAY_TAG) { |m| hits << "##{m[0]} tag" }
      hits << '+=/-= assignment' if code.match?(REPLAY_ASSIGN)
      hits << '{once}/sequence text' if code.match?(REPLAY_SEQUENCE)
    end
    hits.uniq
  end

  def replay_message(candidates, ring_starts, source, named)
    parts = []
    candidates.each do |k|
      next unless named[k].is_a?(Array)

      hits = replay_hits(source, k)
      parts << "#{k} (#{hits.join(', ')})" unless hits.empty?
    end
    several = ring_starts.size > 1 && !candidates.empty?
    return nil if parts.empty? && !several

    msg = +"a hung-up call leaves a Call back that replays its ring knot from the top."
    msg << " Repeats before the first choice: #{parts.join('; ')}." unless parts.empty?
    msg << " This contact has several ring knots, and a later ring replaces the callback: check that the later ring knots (#{ring_starts.drop(1).join(', ')}) route back to the call they replace." if several
    msg << ' Fix: {call_is_callback: ...}, a sticky fallback choice, or ring.onHangUp: "none".'
    msg
  end

  def var_hint(source, name)
    return '' unless source&.any? { |l| l.match?(/\A\s*VAR\s+#{Regexp.escape(name)}\b/) }

    "; #{name} is a VAR in the contact's ink: declare it in globalVariables so the ink VAR syncs to it"
  end

  def ring_present?(cfg)
    cfg.key?('ring') && !cfg['ring'].nil? && cfg['ring'] != false
  end

  # `value`, `name` or `data.` in a call.when
  def when_misuse(cond)
    s = cond.gsub(/(["'])(?:\\.|(?!\1)[^\\])*\1/, '""').gsub(/globalVars\.\w+/, 'GV')
    return '`data.`' if s =~ /\bdata\s*\./
    return '`value`' if s =~ /\bvalue\b/
    return '`name`' if s =~ /\bname\b/

    nil
  end

  # ring.ringWhile / ring.callbackWhen are an `&&` chain of `globalVars.` terms — the only grammar
  # the engine's ringConditionHolds / callConditionHolds evaluates (mirrors globalOnly in
  # npc-manager.js). An `||`, or a term that reads anything but a single-segment `globalVars.` value
  # (optionally negated or compared to a literal or another `globalVars.` value), is skipped by the
  # engine, so the ring would never drop (ringWhile) or the callback be cleared at once (callbackWhen).
  # Returns a predicate fragment for the error message, or nil when the condition is a clean chain.
  # Assumes when_misuse has already cleared `value`, `name` and `data.`.
  RING_GRAMMAR_LITERALS = %w[true false null undefined].freeze
  # The saved-condition allow-list: the same pattern and limit as PHONE_CALL_CONDITION_FORMAT and
  # PHONE_CALL_CONDITION_MAX in app/models/break_escape/game.rb and RING_CONDITION_FORMAT and
  # RING_CONDITION_MAX in public/break_escape/js/minigames/phone-chat/phone-ringer.js. Keep all three in step.
  RING_CONDITION_FORMAT = /\A[A-Za-z0-9_$.!&|=<>'" ()-]+\z/
  RING_CONDITION_MAX = 400
  def ring_condition_saveable?(cond)
    cond.length <= RING_CONDITION_MAX && cond.match?(RING_CONDITION_FORMAT)
  end

  def ring_grammar_misuse(cond)
    s = cond.to_s
    return 'contains `||`, but only `&&` chains of globalVars. terms are evaluated' if s.include?('||')
    s.split('&&').map(&:strip).reject(&:empty?).each do |term|
      rest = term.gsub(/globalVars\.[A-Za-z_$][\w$]*/, ' ').gsub(/(['"])(?:\\.|(?!\1)[^\\])*\1/, ' ')
      ids = rest.scan(/[A-Za-z_$][\w$]*/).reject { |id| RING_GRAMMAR_LITERALS.include?(id) }
      return "has the non-globalVars. term `#{term}`; only single globalVars.<name> terms (optionally negated, or compared to a literal or another globalVars.<name>) are evaluated" unless ids.empty?
    end
    nil
  end

  # ---- ink source checks ----------------------------------------------------------------

  def ink_var_checks(source, npc, path, call_contact)
    issues = []
    source.each_with_index do |line, i|
      m = line.match(/\A\s*VAR\s+(call_answer_seconds|call_is_callback)\s*=\s*(.+?)\s*(?:\/\/.*)?\z/)
      next unless m

      name = m[1]
      default = m[2].strip
      ok = name == 'call_answer_seconds' ? default.match?(/\A-?\d+\z/) : %w[true false].include?(default)
      want = name == 'call_answer_seconds' ? 'an integer' : 'true or false'
      sp = File.basename(npc['storyPath'].to_s).sub(/\.json\z/, '.ink')
      if !ok
        issues << "❌ ERROR: phone calls: '#{path}' (#{npc['id']}) #{sp}:#{i + 1}: VAR #{name} must default to #{want}, got #{default}"
      elsif !call_contact
        issues << "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) #{sp}:#{i + 1}: VAR #{name} is declared, but the contact has no ring and no call entry, so it is always #{name == 'call_answer_seconds' ? '0' : 'false'}"
      end
    end
    issues
  end

  def place_call_checks(source, npc, path, call_entries, has_ring, ring_callback)
    issues = []
    sp = File.basename(npc['storyPath'].to_s).sub(/\.json\z/, '.ink')
    source.each_with_index do |line, i|
      code = line.sub(%r{(^|\s)//.*\z}, '')
      m = code.match(/(?<!\\)#\s*place_call\b(?:\s*:\s*([\w.]+))?/)
      next unless m

      at = "'#{path}' (#{npc['id']}) #{sp}:#{i + 1}"
      knot = m[1] ? knot_name(m[1]) : nil
      if code.strip.match?(/\A[*+]/)
        issues << "❌ ERROR: phone calls: #{at}: #place_call on a choice line is never run (a tag in or after a choice's brackets does not fire); put the tag on its own line in the choice's body, then -> DONE (plan 3.2)"
      else
        nxt = source[(i + 1)..].to_a.map { |l| l.sub(%r{(^|\s)//.*\z}, '').strip }.find { |l| !l.empty? }
        unless nxt && nxt.match?(/\A->\s*DONE\b/)
          issues << "⚠️ WARNING: phone calls: #{at}: the line after #place_call is not -> DONE, so the next visible line would be typed before the phone dials (plan 2.5)"
        end
      end
      if knot
        unless call_entries.include?(knot)
          issues << "❌ ERROR: phone calls: #{at}: #place_call:#{knot} is not one of the contact's call entries"
        end
      elsif call_entries.empty? && !(has_ring && ring_callback)
        issues << "❌ ERROR: phone calls: #{at}: #place_call with no knot, but the contact has no call entry and no ring with onMissed \"callback\" to dial"
      end
    end
    issues
  end

  # A spoken NPC line of the voiced set: not a comment, choice header, tag, logic, divert or Narrator line.
  # Returns the text to inspect or nil.
  def spoken_text(line)
    s = line.sub(%r{(^|\s)//.*\z}, '').strip
    return nil if s.empty? || s.start_with?('#', '~', '->', '<-', '=') || s.match?(/\A(?:VAR|CONST|EXTERNAL|INCLUDE|LIST)\b/)

    if s.match?(/\A[*+]/)
      # a choice: only text after the closing bracket is the NPC's
      after = s[/\]\s*(.*)\z/, 1]
      s = after.to_s
    end
    s = s.sub(/\A-(?!>)\s*(?:[^:{}]*:\s*)?/, '') if s.start_with?('-')
    s = s.sub(/(?<!\\)\s#.*\z/, '').sub(/\s*->\s*\S+\s*\z/, '')
    return nil if s.strip.empty? || s.match?(/\ANarrator(?:\[[^\]]*\])?:/i)

    s
  end

  def voiced_line_checks(source, knots, path, npc)
    issues = []
    sp = File.basename(npc['storyPath'].to_s).sub(/\.json\z/, '.ink')
    knot_at = knot_of_lines(source)
    source.each_with_index do |line, i|
      next unless knots.include?(knot_at[i])

      s = spoken_text(line)
      next unless s

      at = "'#{path}' (#{npc['id']}) #{sp}:#{i + 1}"
      printed = s.scan(/\{([^{}]*)\}/).flatten.find do |inner|
        inner = inner.strip
        !inner.empty? && !inner.match?(/[:|]/) && !inner.match?(/\A[-~&!]/)
      end
      if printed
        issues << "⚠️ WARNING: phone calls: #{at}: a voiced call line prints {#{printed.strip}}; voiced lines can't print variables (choose between whole lines with conditionals)"
      end
      stage = s.scan(/\*([^*\s][^*]{0,60})\*/).flatten.find { |c| c =~ /\s/ || c.match?(STAGE_VERB) } ||
              s.scan(/\(([A-Za-z]+)[^)]*\)/).flatten.find { |c| c.match?(STAGE_VERB) }
      if stage
        issues << "⚠️ WARNING: phone calls: #{at}: a voiced call line has an inline stage direction (#{stage}); use a #delivery: tag"
      end
    end
    issues
  end

  # ---- "call me" --------------------------------------------------------------------------

  def message_texts(npc)
    out = []
    Array(npc['timedMessages']).each_with_index do |t, i|
      out << ["timedMessages[#{i}]", t['message']] if t.is_a?(Hash)
    end
    Array(npc['eventMappings']).each_with_index do |m, i|
      next unless m.is_a?(Hash)

      stm = m['sendTimedMessage']
      out << ["eventMappings[#{i}].sendTimedMessage", stm['message']] if stm.is_a?(Hash)
      bark = m['bark']
      out << ["eventMappings[#{i}].bark", bark.is_a?(Hash) ? bark['message'] : bark] if bark
      out << ["eventMappings[#{i}].message", m['message']] if m['message'].is_a?(String)
    end
    out
  end

  def call_me_checks(npc, path, source, named, home)
    issues = []
    # Phone contacts only: an in-person NPC quoting "call me" is a person-chat line, not a text thread.
    return issues unless npc['npcType'] == 'phone'

    # The same text on many mappings (m06 repeats one per branch) is one warning with a count.
    grouped = {}
    message_texts(npc).each do |where, text|
      next unless text.is_a?(String) && call_promise?(text)

      (grouped[text] ||= []) << where
    end
    grouped.each do |text, wheres|
      more = wheres.size > 1 ? " (and #{wheres.size - 1} more with the same text: #{wheres[1..].first(3).join(', ')}#{wheres.size > 4 ? ', ...' : ''})" : ''
      issues << "⚠️ WARNING: phone calls: '#{path}/#{wheres.first}' (#{npc['id']}) says \"#{text[0, 80]}\", but this contact has no call entry and no ring, so the player can't call (plan 3.5, 7.3)#{more}"
    end
    return issues unless source

    # A contact-level voiced contact is a call already (the player can ring it): skip its knots.
    skip = Set.new
    skip = reachable_knots(named, [home], nil) if named && npc['voiced'] == true
    sp = File.basename(npc['storyPath'].to_s).sub(/\.json\z/, '.ink')
    knot_at = knot_of_lines(source)
    source.each_with_index do |line, i|
      next if skip.include?(knot_at[i])

      s = line.sub(%r{(^|\s)//.*\z}, '').strip
      next if s.empty? || s.start_with?('#', '~', '=')

      s = s[/\]\s*(.*)\z/, 1].to_s if s.match?(/\A[*+]/)
      next unless call_promise?(s)

      issues << "⚠️ WARNING: phone calls: '#{path}' (#{npc['id']}) #{sp}:#{i + 1} says \"#{s[0, 80]}\", but this contact has no call entry and no ring, so the player can't call (plan 3.5, 7.3)"
    end
    issues
  end
end

def check_phone_calls(json_data, base_dir)
  ValidatePhoneCalls.check(json_data, base_dir)
end
