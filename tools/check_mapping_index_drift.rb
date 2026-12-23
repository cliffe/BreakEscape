#!/usr/bin/env ruby
# frozen_string_literal: true

# Train and pre-PR warning: eventMappings that shift index. It does not fail a PR.
#
# The engine saves some records by `handlerIndex`, the mapping's position in the NPC's eventMappings
# array: once-only firings (`${npcId}:${eventPattern}:${handlerIndex}`, public/break_escape/js/systems/
# npc-manager.js, _mappingWouldFire), held conversations, holdWhileGlobal holds and ending-check holds.
# Inserting or removing a mapping before existing ones moves their indices. That does not reach a game
# in progress: all of these belong to one game, and a game renders its scenario once, when it is created
# (Game#generate_scenario_data), and keeps that copy. (DeductionCase#withhold_case_ties! filters the
# mappings it serves, the same way on every load of a game.) Order would matter if a stored game's
# eventMappings ever changed after creation (a refresh from the repo, a FormatUpgrade step, a per-load
# filter that varies); anyone building that must deal with the saved indices first. Appending new
# mappings stays the tidy habit.
#
# Usage:
#   tools/check_mapping_index_drift.rb BASE_REF [scenario.json.erb ...]
#       Compares each changed scenarios/*/scenario.json.erb (base to the working tree) or the
#       paths given. The base is the merge-base of BASE_REF and HEAD, so mappings that landed on
#       BASE_REF after the branch was cut are not reported as removed by the branch. (On a tree with
#       BASE_REF merged in, as the merge bot tests, that is BASE_REF itself.) With several
#       merge-bases, or a merge in progress, the tree is compared with each of them. A scenario
#       absent from a base is new and skipped.
#       Not reported on a branch behind BASE_REF: both sides appending to the same NPC. That shows
#       as a merge conflict, or here once BASE_REF is merged in.
#   tools/check_mapping_index_drift.rb --pair NAME BASE.erb HEAD.erb
#       Compares two files directly (used by tests and for branches not checked out).
#
# An intended pattern rename (an NPC id renamed, so saved games keep their own scenario copy and
# their once-only keys) is listed in tools/mapping_drift_accepted.json as
# {scenario, npc, index, from, to}. Only an exact match of all five is not a failure: an insert,
# a removal or any other change at that index is still reported.
#
# Prints "MAPDRIFT <scenario> <npc> base[i]=<pattern> head[i]=<pattern>" per shifted mapping and
# "MAPDRIFT-CHECK n scenarios, f failures" last, where a failure is a scenario that would not render
# (the merge bot reads "0 failures"). Shifted mappings are counted in a WARNING line and only
# warn: exit 0, or 3 with MAPDRIFT_STRICT=1 so a caller can tell (tools/pre-pr.sh and
# tools/playtest/train-check.sh set it and show a warning). Exit 1 when a scenario would not render, the
# base ref doesn't exist or the tool itself failed (they fail).

require 'json'
require 'open3'
require 'tmpdir'
require_relative '../lib/break_escape/scenario_binding'

module MappingDrift
  module_function

  # Exit status for shifted mappings alone when MAPDRIFT_STRICT=1, which the callers treat as a warning.
  DRIFT_ONLY = 3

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

# Every merge-base of base_ref with HEAD and, while a merge is in progress, with the commits being
# merged: the working tree holds their mappings too. A base that is an ancestor of another is left
# out, or a shift already made on base_ref between the two would be blamed on this tree. No common
# history (a shallow clone): the ref itself.
# With two bases, a conflict over one NPC's list settled by hand on base_ref can be reported although
# the tree matches base_ref; that is accepted, since it can't be told apart from a real shift here.
def drift_bases(base_ref)
  merge_file = git('rev-parse', '--git-path', 'MERGE_HEAD').first.strip
  merging = !merge_file.empty? && File.exist?(merge_file) ? File.readlines(merge_file, chomp: true) : []
  bases = ['HEAD', *merging].flat_map { |tip| git('merge-base', '--all', base_ref, tip).first.split }.uniq
  bases = git('merge-base', '--independent', *bases).first.split if bases.size > 1
  bases.empty? ? [base_ref] : bases
end

def ref?(ref)
  git('rev-parse', '--verify', '--quiet', "#{ref}^{commit}").last
end

def changed_scenarios(base)
  out, = git('diff', '--name-only', base, '--', 'scenarios')
  out.split("\n").grep(%r{\Ascenarios/[^/]+/scenario\.json\.erb\z})
end

# The lines for one path against one base, or nil when there is nothing to compare. A scenario that would
# not render is added to render_errors.
def drift_lines(base, path, render_errors)
  base_text, ok = git('show', "#{base}:#{path}")
  return nil unless ok && File.exist?(path) # new or deleted scenario: nothing to drift

  retry_base = -> { MappingDrift.render_in_base_tree(base, path, base_text) }
  MappingDrift.check_texts(path, base_text, File.read(path), base_retry: retry_base)
rescue StandardError => e
  render_errors << path
  ["MAPDRIFT #{path} render-error #{e.class}: #{e.message[0, 160]}"]
end

if $PROGRAM_NAME == __FILE__
  lines = []
  render_errors = []
  if ARGV[0] == '--pair'
    _, name, base_file, head_file = ARGV
    abort 'usage: --pair NAME BASE.erb HEAD.erb' unless head_file
    lines.concat(MappingDrift.check_texts(name, File.read(base_file), File.read(head_file)))
    count = 1
  else
    # MAPDRIFT_BASE: the merge bot pins each run's base so a landing mid-run cannot shift it.
    base_ref = ARGV.shift || ENV.fetch('MAPDRIFT_BASE', nil) || 'main'
    # GitHub's checkout has origin/main and no local main.
    base_ref = 'origin/main' if base_ref == 'main' && !ref?('main') && ref?('origin/main')
    abort "MAPDRIFT-CHECK no such base ref: #{base_ref}" unless ref?(base_ref)
    checked = []
    drift_bases(base_ref).each do |base|
      (ARGV.empty? ? changed_scenarios(base) : ARGV).each do |path|
        found = drift_lines(base, path, render_errors)
        next unless found

        checked |= [path]
        lines |= found
      end
    end
    count = checked.size
  end
  lines.each { |l| puts l }
  failed = render_errors.uniq.size
  shifted = lines.size - failed
  summary = "MAPDRIFT-CHECK #{count} scenarios, #{failed} failures"
  puts "WARNING: #{shifted} eventMappings shifted. Games in progress are not affected; append new ones where you can." if shifted.positive?
  puts summary
  exit 1 if failed.positive?
  exit 0 if lines.empty?
  exit(ENV['MAPDRIFT_STRICT'] == '1' ? MappingDrift::DRIFT_ONLY : 0)
end
