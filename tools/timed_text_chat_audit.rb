#!/usr/bin/env ruby
# frozen_string_literal: true

# One row per timed text in every scenario, for the "timed texts wait while a chat or minigame is
# open" default (systems/timed-text-hold.js). Each row needs a class in
# tools/timed_text_chat_audit_classes.yml:
#   a  may wait until the chat or minigame closes
#   b  needs "urgent": true (tells the player what to do inside the open chat or minigame)
#   c  countdown, deadline, alarm or fail-state warning (needs "urgent": true)
# A row linked to a timer or fail state and classed a needs a one-line reason:
#   npc:someone:0: { class: a, reason: "..." }
#
# Prints ids, kinds, booleans, numeric delays and class letters only. Never a message or any other
# scenario string value, and render errors are reported without their text (it holds the whole file).
#
#   ruby tools/timed_text_chat_audit.rb [--unclassed] [--summary] [MISSION...]
# Exit 0 when every row is classed, 1 when one is not (or a scenario fails to render), 2 on misuse.

require 'yaml'
require 'stringio'
require_relative 'scenario_grep'
require_relative '../scripts/validate_scenario'

module TimedTextAudit
  ROOT = File.expand_path('..', __dir__)
  CLASSES = File.join(__dir__, 'timed_text_chat_audit_classes.yml')
  ID = /\A[\w:.\-*\/]+\z/
  # Time pressure in the message. Only the yes/no is printed.
  URGENCY = /\b(seconds?|minutes?|hurry|quick(ly)?|now|alarm|countdown|deadline|before (it|they|he|she)\b|running out|too late)\b/i
  GLOBAL_EVENT = /\Aglobal_variable_changed:(\w+)\z/

  module_function

  def safe(value)
    value.to_s.match?(ID) ? value.to_s : '?'
  end

  def scenario_files(wanted)
    files = ScenarioGrep.files_under([File.join(ROOT, 'scenarios')])
                        .select { |f| File.basename(f) == 'scenario.json.erb' && !f.include?('/secgen/') }
    wanted.empty? ? files : files.select { |f| wanted.include?(File.basename(File.dirname(f))) }
  end

  # The renderer may print warnings holding scenario text, so both streams are swallowed.
  def render(path)
    out, err = $stdout, $stderr
    $stdout = $stderr = StringIO.new
    render_erb_to_json(path)
  ensure
    $stdout, $stderr = out, err
  end

  def each_hash(node, &block)
    case node
    when Hash
      block.call(node)
      node.each_value { |v| each_hash(v, &block) }
    when Array
      node.each { |v| each_hash(v, &block) }
    end
  end

  # Every key and string under a node whose key names a timer, countdown or fail state.
  def timer_names(json)
    names = Hash.new { |h, k| h[k] = [] }
    Array(json['timers']).each_with_index do |timer, i|
      id = safe(timer['id'] || "timer#{i}")
      %w[startOnGlobal cancelOnGlobal].each { |k| names[timer[k]] << id if timer[k] }
      timer['condition'].to_s.scan(/globalVars\.(\w+)/) { |g,| names[g] << id }
      each_hash(timer) do |h|
        h['setGlobal'].keys.each { |g| names[g] << id } if h['setGlobal'].is_a?(Hash)
        names[h['key']] << id if h['type'] == 'set_global' && h['key']
        names[h['global']] << id if h['global'].is_a?(String)
      end
    end
    each_hash(json) do |h|
      h.each do |key, value|
        next unless key.match?(/fail(State|Condition)|countdown/i) && (value.is_a?(Hash) || value.is_a?(Array))

        each_hash(value) do |inner|
          inner.each_value { |v| names[v] << safe(key) if v.is_a?(String) && v.match?(/\A\w+\z/) }
        end
      end
    end
    names
  end

  def links(names, *mapping_parts)
    mapping, text = mapping_parts
    globals = [text['skipIfGlobal'], mapping['holdWhileGlobal']]
    globals << mapping['eventPattern'].to_s[GLOBAL_EVENT, 1]
    found = globals.compact.uniq.select { |g| names.key?(g) }
    found += ['timer_event'] if mapping['eventPattern'].to_s.match?(/timer|countdown|deadline/i)
    found.map { |g| safe(g) }.uniq
  end

  def bucket(delay)
    ms = delay.to_i
    if ms <= 10_000 then '0-10s'
    elsif ms <= 60_000 then '10-60s'
    elsif ms <= 300_000 then '1-5m'
    else '5m+'
    end
  end

  def flags(mapping, text)
    out = []
    %w[urgent deliverWhileTalking waitUntilIdle].each { |k| out << k if text[k] == true }
    out << "maxWaitMs=#{text['maxWaitMs'].to_i}" if text.key?('maxWaitMs')
    out << 'skipIfGlobal' if text['skipIfGlobal']
    out << 'holdWhileGlobal' if mapping['holdWhileGlobal']
    out << 'targetKnot' if text['targetKnot']
    out << 'timeWords' if text['message'].to_s.match?(URGENCY)
    out
  end

  def rows_for(json)
    names = timer_names(json)
    rows = []
    seen = Hash.new(0)
    unique = lambda do |id|
      seen[id] += 1
      seen[id] > 1 ? "#{id}##{seen[id]}" : id
    end
    each_hash(json) do |holder|
      npc = safe(holder['id'] || 'anon')
      Array(holder['timedMessages']).each_with_index do |msg, i|
        next unless msg.is_a?(Hash) && msg.key?('message')

        event = msg['waitForEvent']
        rows << { id: unique.call("npc:#{npc}:#{i}"), kind: 'npc', on: event ? safe(event) : nil,
                  delay: msg['delay'].to_i, flags: flags({}, msg), links: links(names, {}, msg) }
      end
      mappings = holder['eventMappings']
      mappings = [mappings] if mappings.is_a?(Hash)
      Array(mappings).each_with_index do |mapping, i|
        text = mapping.is_a?(Hash) && mapping['sendTimedMessage']
        next unless text.is_a?(Hash)

        rows << { id: unique.call("map:#{npc}:#{i}"), kind: 'map', on: safe(mapping['eventPattern']),
                  delay: text['delay'].to_i, flags: flags(mapping, text), links: links(names, mapping, text) }
      end
      next unless holder['timedConversation'].is_a?(Hash)

      talk = holder['timedConversation']
      rows << { id: unique.call("conv:#{npc}"), kind: 'conv', on: talk['waitForEvent'] && safe(talk['waitForEvent']),
                delay: talk['delay'].to_i, flags: talk['skipIfGlobal'] ? ['skipIfGlobal'] : [], links: [] }
    end
    rows
  end

  def load_classes
    return {} unless File.exist?(CLASSES)

    YAML.safe_load(File.read(CLASSES)) || {}
  end

  # Returns [class letter or nil, problem or nil]. A conversation is not a text and is never held.
  def classify(row, entry)
    return ['-', nil] if row[:kind] == 'conv'

    letter, reason = entry.is_a?(Hash) ? entry.values_at('class', 'reason') : [entry, nil]
    return [nil, 'no class'] unless %w[a b c].include?(letter)
    return [letter, 'no reason'] if letter == 'a' && row[:links].any? && reason.to_s.strip.empty?

    [letter, nil]
  end

  def run(argv, out: $stdout)
    unclassed_only = argv.delete('--unclassed')
    summary = argv.delete('--summary')
    return 2 if argv.any? { |a| a.start_with?('-') }

    classes = load_classes
    counts = Hash.new(0)
    problems = 0
    scenario_files(argv).each do |file|
      mission = File.basename(File.dirname(file))
      begin
        rows = rows_for(render(file))
      rescue StandardError => e
        out.puts "#{mission}: RENDER FAILED (#{e.class})"
        problems += 1
        next
      end
      known = classes[mission] || {}
      lines = rows.filter_map do |row|
        letter, problem = classify(row, known[row[:id]])
        problems += 1 if problem
        counts["#{row[:kind]} #{letter || 'unclassed'}"] += 1
        next if summary || (unclassed_only && !problem)

        on = row[:on] ? " on=#{row[:on]}" : ''
        link = row[:links].any? ? "yes(#{row[:links].join(',')})" : 'no'
        delay = row[:on] ? 'on event' : bucket(row[:delay])
        "  #{row[:id]} #{row[:kind]} [#{delay}] delay=#{row[:delay]}#{on} flags=#{row[:flags].join(',')} " \
          "timer=#{link} class=#{letter || '?'}#{" (#{problem})" if problem}"
      end
      out.puts mission, lines if lines.any?
      (known.keys - rows.map { |r| r[:id] }).each { |id| warn "#{mission}: stale class entry #{safe(id)}" }
    end
    counts.sort.each { |key, n| out.puts "#{key}: #{n}" }
    out.puts "#{problems} row#{'s' unless problems == 1} without a class or reason"
    problems.zero? ? 0 : 1
  end
end

exit TimedTextAudit.run(ARGV) if $PROGRAM_NAME == __FILE__
