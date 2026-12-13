#!/usr/bin/env ruby
# frozen_string_literal: true

# PQ slice 7, the lodge gate from 7b on: "changed as intended" (tmp/handover/eh/plans/PQ_S7_PLAN.md section 5).
#
#   ruby tools/pq_lodge_diff.rb --snapshot DIR              write the snapshot of the CURRENT tree's lodge
#   ruby tools/pq_lodge_diff.rb [--main DIR] [--expected F] compare the branch with the snapshot of main
#
# The snapshot (default tmp/handover/eh/proofs/PQ-s7/main/, in the main tree) holds four files:
#   rooms.json               per room: type, size, layout, doors, connections, lighting, and each object's position
#   combat_ids.json          the NPC ids the combat golden knows for eh_lodge (hostile and default)
#   lock_key_baseline.json   scripts/lock_key_diff.rb --write
#   bootstrap_paths.json     the key paths of the public bootstrap: "main" for today's lodge, and A-D for a branch
#                            that deals (fixture games built the way lodge_bootstrap_fixture_test builds them)
#
# The compare fails (exit 1) on any change that no entry of LODGE_EXPECTED.yml matches, and on four invariants:
#   1. room geometry and lighting (rooms.*.{type,size,layout,doors,connections,lighting}) and object positions
#   2. the combat golden NPC ids
#   3. lock_key_diff additions and removals (and anything it flags)
#   4. new bootstrap key paths (fixtures A-D); none may have a role-bearing name, and A-D must agree
#
# An expected entry is { source: rooms|combat_golden|lock_key|bootstrap|validator|sweep, path: <glob>, change:
# add|remove|modify, reason: <text>, slice: 7b|7c|7d|7e }. `path` is matched with File.fnmatch (`*` crosses dots).
# A bootstrap entry may carry `role_name_ok: true` and a reason for a key that is public by design (the cultist range).
# Entries nothing matched are reported as stale (a warning; exit 0).
require 'json'
require 'yaml'
require 'open3'
require 'fileutils'
require 'set'
require_relative '../lib/break_escape/scenario_binding'

module PqLodgeDiff
  ROOT = File.expand_path('..', __dir__)
  SCENARIO = 'scenarios/eh_lodge/scenario.json.erb'
  MAIN_TREE = '/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape'
  DEFAULT_MAIN = File.join(MAIN_TREE, 'tmp/handover/eh/proofs/PQ-s7/main')
  DEFAULT_EXPECTED = File.join(MAIN_TREE, 'tmp/handover/eh/proofs/PQ-s7/LODGE_EXPECTED.yml')
  FIXTURES = %w[A B C D].freeze
  ROOM_KEYS = %w[type size layout doors connections lighting].freeze
  ROLE_NAME = /role|guilty|cultist|dealt|solution|onReveal|onGoBelow|credits|finaleGlobals/i.freeze
  SOURCES = %w[rooms combat_golden lock_key bootstrap validator sweep].freeze
  CHANGES = %w[add remove modify].freeze
  # Maps whose keys are ids, not names: the id segment becomes `*` in a bootstrap path.
  ID_MAPS = %w[rooms social.intelFacts social.deduction.clues social.deduction.quests social.deduction.slots social.people
               globalVariables social.deduction.suspects social.deduction.suspectNames social.accountProfiles].freeze

  module_function

  def render(path = File.join(ROOT, SCENARIO))
    JSON.parse(BreakEscape::ScenarioBinding.render(File.read(path)))
  end

  # ---- collectors ----------------------------------------------------------------------------------------------------

  def rooms_view(data)
    (data['rooms'] || {}).to_h do |id, room|
      objs = Array(room['objects']).each_with_index.to_h do |o, i|
        key = o['id'] || o['name'] || "#{o['type']}##{i}"
        [key, o.slice('position', 'x', 'y')]
      end
      [id, room.slice(*ROOM_KEYS).merge('objects' => objs)]
    end
  end

  def combat_ids
    out, status = Open3.capture2('node', File.join(ROOT, 'tools/combat-stats-dump.mjs'), chdir: ROOT)
    raise 'combat-stats-dump failed' unless status.success?

    lodge = JSON.parse(out).dig('scenarios', 'eh_lodge') || {}
    (lodge['hostile'] || {}).keys + Array(lodge['defaultNpcs'])
  end

  def lock_key_current(baseline)
    out, status = Open3.capture2('ruby', File.join(ROOT, 'scripts/lock_key_diff.rb'), File.join(ROOT, SCENARIO), baseline, '--json', chdir: ROOT)
    raise 'lock_key_diff failed (exit 64 means usage)' if status.exitstatus == 64

    JSON.parse(out)
  end

  # Leaf key paths of a JSON value, array indexes dropped, id segments under ID_MAPS collapsed to `*`.
  def key_paths(value, prefix = '', acc = [])
    case value
    when Hash
      value.each do |k, v|
        seg = ID_MAPS.include?(prefix) ? '*' : k.to_s
        key_paths(v, prefix.empty? ? seg : "#{prefix}.#{seg}", acc)
      end
    when Array
      value.each { |v| key_paths(v, prefix, acc) }
    else
      acc << prefix
    end
    acc
  end

  # Runs in the Rails test env (an unsaved Game, nothing written) so the real public view is what is measured.
  def bootstrap_paths(fixtures)
    script = File.join(ROOT, 'tools/pq_lodge_bootstrap_paths.rb')
    out, err, status = Open3.capture3({ 'RAILS_ENV' => 'test' }, 'bundle', 'exec', 'rails', 'runner', script, fixtures.join(','), chdir: ROOT)
    raise "bootstrap paths failed: #{err.lines.last(5).join}" unless status.success?

    JSON.parse(out.lines.reverse.find { |l| l.start_with?('{') })
  end

  # ---- snapshot ------------------------------------------------------------------------------------------------------

  def snapshot(dir)
    FileUtils.mkdir_p(dir)
    File.write(File.join(dir, 'rooms.json'), JSON.pretty_generate(rooms_view(render)))
    File.write(File.join(dir, 'combat_ids.json'), JSON.pretty_generate(combat_ids.sort))
    _o, status = Open3.capture2('ruby', File.join(ROOT, 'scripts/lock_key_diff.rb'), File.join(ROOT, SCENARIO), '--write', File.join(dir, 'lock_key_baseline.json'), chdir: ROOT)
    raise 'lock_key_diff --write failed' unless status.success?

    data = render
    has_deal = data.dig('social', 'deduction', 'roleSets')
    File.write(File.join(dir, 'bootstrap_paths.json'), JSON.pretty_generate(bootstrap_paths(has_deal ? FIXTURES : ['main'])))
  end

  # ---- compare -------------------------------------------------------------------------------------------------------

  Change = Struct.new(:source, :path, :change, :note, keyword_init: true) do
    def to_s
      "#{source} #{change} #{path}#{note ? " (#{note})" : ''}"
    end
  end

  def hash_diff(old, new, prefix, source, out)
    (old.keys | new.keys).sort.each do |k|
      path = "#{prefix}.#{k}"
      if !old.key?(k) then out << Change.new(source: source, path: path, change: 'add')
      elsif !new.key?(k) then out << Change.new(source: source, path: path, change: 'remove')
      elsif old[k].is_a?(Hash) && new[k].is_a?(Hash) then hash_diff(old[k], new[k], path, source, out)
      elsif old[k] != new[k] then out << Change.new(source: source, path: path, change: 'modify')
      end
    end
  end

  def room_changes(main_dir)
    old = JSON.parse(File.read(File.join(main_dir, 'rooms.json')))
    out = []
    hash_diff(old, rooms_view(render), 'rooms', 'rooms', out)
    out
  end

  def combat_changes(main_dir)
    old = JSON.parse(File.read(File.join(main_dir, 'combat_ids.json')))
    cur = combat_ids
    (cur - old).map { |i| Change.new(source: 'combat_golden', path: i, change: 'add') } +
      (old - cur).map { |i| Change.new(source: 'combat_golden', path: i, change: 'remove') }
  end

  def lock_key_changes(main_dir)
    diff = lock_key_current(File.join(main_dir, 'lock_key_baseline.json'))
    out = []
    (diff['changes'] || {}).each do |section, c|
      Array(c['added']).each { |l| out << Change.new(source: 'lock_key', path: "#{section}: #{l}", change: 'add') }
      Array(c['removed']).each { |l| out << Change.new(source: 'lock_key', path: "#{section}: #{l}", change: 'remove') }
    end
    Array(diff['flagged']).each { |f| out << Change.new(source: 'lock_key', path: "flagged: #{f}", change: 'modify') }
    out
  end

  def bootstrap_changes(main_dir)
    old = JSON.parse(File.read(File.join(main_dir, 'bootstrap_paths.json'))).values.flatten.to_set
    cur = bootstrap_paths(render.dig('social', 'deduction', 'roleSets') ? FIXTURES : ['main'])
    out = []
    sets = cur.transform_values(&:to_set)
    union = sets.values.reduce(Set.new, :|)
    (union - old).sort.each do |p|
      missing = sets.keys.reject { |f| sets[f].include?(p) }
      note = missing.empty? ? nil : "absent in fixture #{missing.join(',')}"
      role = p.split('.').any? { |seg| seg != '*' && seg.match?(ROLE_NAME) }
      out << Change.new(source: 'bootstrap', path: p, change: 'add', note: [note, role ? 'role-bearing name' : nil].compact.join('; ').then { |n| n.empty? ? nil : n })
    end
    (old - union).sort.each { |p| out << Change.new(source: 'bootstrap', path: p, change: 'remove') }
    out
  end

  def load_expected(file)
    entries = YAML.safe_load(File.read(file), permitted_classes: [Symbol]) || []
    entries = entries['entries'] if entries.is_a?(Hash)
    entries.each_with_index do |e, i|
      raise "expected entry #{i}: needs source, path, change, reason, slice" unless %w[source path change reason slice].all? { |k| e[k].to_s != '' }
      raise "expected entry #{i}: source #{e['source']}" unless SOURCES.include?(e['source'])
      raise "expected entry #{i}: change #{e['change']}" unless CHANGES.include?(e['change'])
    end
    entries
  end

  def matches?(entry, change)
    entry['source'] == change.source && entry['change'] == change.change && File.fnmatch?(entry['path'], change.path, File::FNM_EXTGLOB)
  end

  # Returns [unmatched changes, used entry indexes, bad changes]. A bootstrap change with a role-bearing name or an
  # A-D disagreement fails even when an entry matches it, unless that entry says role_name_ok (names) and the note
  # names only the fixtures disagreement (never ok).
  def evaluate(changes, entries)
    used = Set.new
    bad = []
    unmatched = changes.reject do |c|
      idx = entries.index { |e| matches?(e, c) }
      next false unless idx

      used << idx
      if c.note&.include?('absent in fixture')
        bad << c
        next false
      end
      if c.note&.include?('role-bearing name') && !entries[idx]['role_name_ok']
        bad << c
        next false
      end
      true
    end
    [unmatched, used, bad]
  end

  def compare(main_dir, expected_file)
    changes = room_changes(main_dir) + combat_changes(main_dir) + lock_key_changes(main_dir) + bootstrap_changes(main_dir)
    entries = load_expected(expected_file)
    unmatched, used, bad = evaluate(changes, entries)
    failures = unmatched + bad
    puts "pq_lodge_diff: #{changes.size} change(s), #{changes.size - failures.size} expected, #{failures.size} not allowed"
    failures.uniq.each { |c| puts "  FAIL #{c}" }
    stale = entries.each_index.reject { |i| used.include?(i) }
    stale.each { |i| puts "  stale expected entry #{i}: #{entries[i]['source']} #{entries[i]['path']}" }
    failures.empty?
  end
end

if $PROGRAM_NAME == __FILE__
  require 'optparse'
  require 'set'
  opts = { main: PqLodgeDiff::DEFAULT_MAIN, expected: PqLodgeDiff::DEFAULT_EXPECTED }
  OptionParser.new do |o|
    o.on('--snapshot DIR') { |v| opts[:snapshot] = v }
    o.on('--main DIR') { |v| opts[:main] = v }
    o.on('--expected FILE') { |v| opts[:expected] = v }
  end.parse!
  if opts[:snapshot]
    PqLodgeDiff.snapshot(opts[:snapshot])
    puts "snapshot written to #{opts[:snapshot]}"
  else
    exit(PqLodgeDiff.compare(opts[:main], opts[:expected]) ? 0 : 1)
  end
end
