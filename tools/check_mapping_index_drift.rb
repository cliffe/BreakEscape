#!/usr/bin/env ruby
# frozen_string_literal: true

# Train check: eventMappings must not shift index.
#
# The engine keys once-only records as `${npcId}:${eventPattern}:${handlerIndex}`
# (public/break_escape/js/systems/npc-manager.js, _mappingWouldFire), where handlerIndex is the
# position in the NPC's eventMappings array. Inserting or removing a mapping before existing ones
# moves their indices, so saved games re-fire once-only texts. Appends and content edits are fine.
#
# Usage:
#   tools/check_mapping_index_drift.rb BASE_REF [scenario.json.erb ...]
#       Compares each changed scenarios/*/scenario.json.erb (base to the working tree) or the
#       paths given. The base is the merge-base of BASE_REF and HEAD, so mappings that landed on
#       BASE_REF after the branch was cut are not reported as removed by the branch. (On a tree with
#       BASE_REF merged in, as the merge bot tests, that is BASE_REF itself.) A scenario absent from
#       the base is new and skipped.
#   tools/check_mapping_index_drift.rb --pair NAME BASE.erb HEAD.erb
#       Compares two files directly (used by tests and for branches not checked out).
#
# An intended pattern rename (an NPC id renamed, so saved games keep their own scenario copy and
# their once-only keys) is listed in tools/mapping_drift_accepted.json as
# {scenario, npc, index, from, to}. Only an exact match of all five is not a failure: an insert,
# a removal or any other change at that index still fails.
#
# Prints "MAPDRIFT <scenario> <npc> base[i]=<pattern> head[i]=<pattern>" per failure and
# "MAPDRIFT-CHECK n scenarios, f failures". Exit 1 on any failure.

require 'json'
require 'open3'
require 'tmpdir'
require_relative '../lib/break_escape/scenario_binding'

module MappingDrift
  module_function

  ACCEPTED_PATH = File.expand_path('mapping_drift_accepted.json', __dir__)

  # The listed intended renames ([] when the file is absent).
  def accepted_list(path = ACCEPTED_PATH)
    return [] unless File.exist?(path)

    Array(JSON.parse(File.read(path))['accepted'])
  end

  # "scenarios/m01_first_contact/scenario.json.erb" -> "m01_first_contact"; a plain name stays.
  def scenario_key(name)
    m = name.to_s.match(%r{(?:\A|/)scenarios/([^/]+)/})
    m ? m[1] : name.to_s
  end

  # A failure is accepted only when scenario, npc, index, from and to all match, and the head
  # pattern exists (a removal is never accepted).
  def accepted?(name, npc, index, base_pattern, head_pattern, list)
    return false if head_pattern.nil?

    key = scenario_key(name)
    list.any? do |a|
      a['scenario'] == key && a['npc'] == npc && a['index'] == index &&
        a['from'] == base_pattern && a['to'] == head_pattern
    end
  end

  # { "npc id" => [eventMappings array, ...] } for every hash carrying an eventMappings array,
  # wherever it sits (rooms' npcs, top-level npcs, phone NPCs). A repeated id gets "#2", "#3".
  def collect(node, out = {})
    case node
    when Hash
      if node['eventMappings'].is_a?(Array)
        id = (node['id'] || node['npcId']).to_s
        id = '(no id)' if id.empty?
        key = id
        n = 1
        key = "#{id}##{n += 1}" while out.key?(key)
        out[key] = node['eventMappings']
      end
      node.each_value { |v| collect(v, out) }
    when Array
      node.each { |v| collect(v, out) }
    end
    out
  end

  def pattern(entry)
    entry.is_a?(Hash) ? entry['eventPattern'].to_s : entry.to_s
  end

  def render(erb_text)
    JSON.parse(BreakEscape::ScenarioBinding.render(erb_text, {}))
  end

  # Array of [npc, i, base_pattern, head_pattern_or_nil] failures.
  def compare(base_json, head_json)
    base = collect(base_json)
    head = collect(head_json)
    fails = []
    base.each do |npc, entries|
      next unless head.key?(npc)

      entries.each_index do |i|
        bp = pattern(entries[i])
        hp = head[npc][i] && pattern(head[npc][i])
        fails << [npc, i, bp, hp] unless hp == bp
      end
    end
    fails
  end

  # Render the base ref's ERB with the base tree's copy of the scenario directory as the working
  # directory, for ERBs that read sibling data files by relative path (the head tree's copies may
  # have changed with the ERB). Returns the parsed JSON.
  def render_in_base_tree(base_ref, path, base_erb)
    dir = File.dirname(path)
    Dir.mktmpdir('mapdrift-base') do |tmp|
      tar, ok = Open3.capture2('git', 'archive', '--format=tar', base_ref, '--', dir, err: File::NULL)
      raise "git archive #{base_ref} #{dir} failed" unless ok.success?

      _, st = Open3.capture2('tar', '-x', '-C', tmp, stdin_data: tar)
      raise 'tar extract failed' unless st.success?

      Dir.chdir(tmp) { render(base_erb) }
    end
  end

  # base_retry (optional, a callable returning the base JSON) runs only when the first base render
  # raises; if it raises too, that error propagates as a render-error.
  def check_texts(name, base_erb, head_erb, accepted: accepted_list, base_retry: nil)
    base_json = begin
      render(base_erb)
    rescue StandardError
      raise unless base_retry

      base_retry.call
    end
    fails = compare(base_json, render(head_erb))
    fails = fails.reject { |npc, i, bp, hp| accepted?(name, npc, i, bp, hp, accepted) }
    fails.map do |npc, i, bp, hp|
      "MAPDRIFT #{name} #{npc} base[#{i}]=#{bp} head[#{i}]=#{hp.nil? ? '(missing)' : hp}"
    end
  end
end

def git(*args)
  out, status = Open3.capture2(*%w[git] + args, err: File::NULL)
  [out, status.success?]
end

if $PROGRAM_NAME == __FILE__
  lines = []
  count = 0
  if ARGV[0] == '--pair'
    _, name, base_file, head_file = ARGV
    abort 'usage: --pair NAME BASE.erb HEAD.erb' unless head_file
    lines.concat(MappingDrift.check_texts(name, File.read(base_file), File.read(head_file)))
    count = 1
  else
    # MAPDRIFT_BASE: the merge bot pins each run's base so a landing mid-run cannot shift it.
    base_ref = ARGV.shift || ENV.fetch('MAPDRIFT_BASE', nil) || 'main'
    merge_base, ok = git('merge-base', base_ref, 'HEAD')
    base_ref = merge_base.strip if ok # no common history (shallow clone): compare with the ref itself
    paths = ARGV.dup
    if paths.empty?
      out, = git('diff', '--name-only', base_ref, '--', 'scenarios')
      paths = out.split("\n").grep(%r{\Ascenarios/[^/]+/scenario\.json\.erb\z})
    end
    paths.each do |path|
      base_text, ok = git('show', "#{base_ref}:#{path}")
      next unless ok && File.exist?(path) # new or deleted scenario: nothing to drift

      count += 1
      retry_base = -> { MappingDrift.render_in_base_tree(base_ref, path, base_text) }
      lines.concat(MappingDrift.check_texts(path, base_text, File.read(path), base_retry: retry_base))
    rescue StandardError => e
      lines << "MAPDRIFT #{path} render-error #{e.class}: #{e.message[0, 160]}"
    end
  end
  lines.each { |l| puts l }
  puts "MAPDRIFT-CHECK #{count} scenarios, #{lines.size} failures"
  exit(lines.empty? ? 0 : 1)
end
