#!/usr/bin/env ruby
# frozen_string_literal: true

# Lists the tests a scenario-only train must run (TO1 item 4, the scenario tier of train-tier.sh).
#
#   ruby tools/playtest/scenario-tests.rb [--why] ID [ID ...]
#   ruby tools/playtest/scenario-tests.rb --pins     (exit 1 when a REVIEWED pin or a STOP fact no longer holds, or a test loads a helper by folder and a shared file name)
#
# Run from the repo root. Prints one test file per line (*_test.rb and test/js/*.test.mjs), sorted; with
# --why each line is "<reason>\t<file>". Exit 2 on a usage error.
#
# A test is picked when:
#   id     it names a changed scenario id (whole word: letters, digits, _ and - are part of a name)
#   no-id  it mentions "scenarios" and names no scenario id at all, so it may build paths or walk the folder
#   walk   it walks scenarios/: a known walk pattern, or "scenarios" next to a directory listing
#          (readdirSync, Dir.glob, Dir[], ...), unless the file is in REVIEWED with its pinned count
#   rt-walk it names (by file stem or class name) app/, lib/, config/ Ruby or db/seeds.rb that lists the
#          scenarios folder on one line (Dir.glob ... scenarios), or calls load_seed
#   via    it names a picked helper, by path, path without extension, or a file or stem name no other
#          tracked file shares. A helper is any picked non-test file under test/, scripts/, tools/playtest/
#          or bin/ (code or data), and helpers chain: a helper that names a helper is picked too.
#          Only code files join through a name; a data file (json, tsv, yml, txt) joins only by naming an
#          id itself, because data does not load what it mentions.
#
# Over-picking only costs time; missing a test lets a regression reach main. When in doubt, a file is picked.

require 'set'

USAGE = 'usage: ruby tools/playtest/scenario-tests.rb [--why] ID [ID ...] | --pins'
why = ARGV.delete('--why')
pins = ARGV.delete('--pins')
ids = ARGV.dup
if pins ? (why || !ids.empty?) : ids.empty? || ids.any? { |i| i.start_with?('-') || i !~ /\A[A-Za-z0-9_.-]+\z/ }
  warn USAGE
  exit 2
end

SEARCH = %w[test scripts tools/playtest bin].freeze
CODE_EXT = /\.(rb|mjs|js|cjs|sh|py|rake)\z/
DATA_EXT = /\.(json|tsv|ya?ml|txt|csv|erb|ink)\z/
# The tier tools and their own tests name scenario paths in order to classify them: that is not a read.
SELF = %w[tools/playtest/scenario-tests.rb tools/playtest/train-tier.sh tools/playtest/train-check.sh].freeze
SELF_TEST = %r{\Atest/js/train-(tier|check)[a-z0-9-]*\.test\.mjs\z}

WALK = Regexp.union(
  %r{scenarios/\*}, /scenarios['"], ?['"]\*/, /SCENARIOS_DIR/, /scenariosDir/, /scenario_dirs/, /scenarioDirs/,
  /all_scenarios/, /allScenarios/, /scenario_ids/
)
LISTER = /readdirSync|readdir\(|opendirSync|globSync|\bglob\(|Dir\.glob|Dir\[|Dir\.children|Dir\.entries|each_child|Find\.find|\bwalk\(|ls scenarios|find scenarios/

# Files that match the walk rule but read only their own scenario, the engine, assets or fixtures (checked by
# hand, TO1 item 4, 19 Dec 2026). The number is how many lines match LISTER: when it changes, the file counts
# as a walker again until someone re-reads it and updates the pin.
REVIEWED = {
  'scripts/validate_scenario.rb' => 9,                    # own ink folders, asset PNGs, engine source
  'scripts/validate_helpdesk.rb' => 1,                    # own ink folder
  'scripts/ink_runtime_check/tagdiff.mjs' => 2,           # own ink folder
  'scripts/ink_runtime_check/dialoguelint.mjs' => 2,      # the paths it is given
  'scripts/ink_runtime_check/m06_routes/route.js' => 1,   # m06's own ink folder
  'scripts/room_gen/pov_prep.py' => 2,                    # room maps and own ink folder
  'scripts/room_gen/check_room_walls.py' => 1,            # room maps
  'tools/playtest/network-skin-parity.mjs' => 2,          # walk() is a JSON tree walk
  'tools/playtest/showcase-lines-check.mjs' => 1,         # walk() is a JSON tree walk
  'test/js/helpers/mapping-sim.mjs' => 0,                 # renders the scenario its caller names
  'test/js/support/network-view-harness.mjs' => 4,        # recorded fixtures under test/
  'test/js/validator-quest-items-common.mjs' => 2         # copies eh_lodge's own folder
}.freeze

# Helpers whose users are not picked through them, with the fact that makes it safe. If the fact stops
# holding, the stop is dropped and the users are picked.
#   validate_scenario.rb: it reaches the walking realism catalog check only through validate_realism_skin.rb,
#   which passes scenarios_dir: nil, so validating one scenario reads no other. Its ~270 users each name the
#   scenario they validate.
STOP = {
  'scripts/validate_scenario.rb' => -> { File.read('scripts/validate_realism_skin.rb').include?('scenarios_dir: nil') }
}.freeze

if pins
  # A stale pin is safe (the file counts as a walker, or the stop is dropped) but costs time: say so.
  bad = REVIEWED.reject { |f, n| File.file?(f) && File.read(f, encoding: 'UTF-8', invalid: :replace).each_line.count { |l| l.match?(LISTER) } == n }
  bad.each_key { |f| puts "REVIEWED pin stale: #{f}" }
  stale_stops = STOP.reject { |f, ok| File.file?(f) && ok.call }
  stale_stops.each_key { |f| puts "STOP fact no longer holds: #{f}" }
  # Folder loads the pick cannot follow (TO1 R2, widened in R1 of #160): a file in the folders the pick
  # searches (test, helper or tool) that names a folder holding two or more code files, by its path or its
  # last name ('scripts', 'kit_x'), and one of those files only by a name other files share
  # (join(dir, 'index.js'), `${dir}/index`), reaches it through no key, so a helper there that names a
  # changed id would not bring it in. Name the file by its full path instead. Code elsewhere (the engine) is
  # the runtime-id rule's.
  files = `git ls-files -z`.split("\0")
  abort 'scenario-tests: git ls-files failed' unless $?.success?
  searched = files.select { |f| f.match?(CODE_EXT) && SEARCH.any? { |d| f.start_with?("#{d}/") } }
  in_dir = Hash.new { |h, k| h[k] = [] }
  searched.each { |f| in_dir[File.dirname(f)] << File.basename(f) }
  base_n = files.reject { |f| f.start_with?('tmp/') }.map { |f| File.basename(f) }.tally
  db_n = in_dir.keys.map { |d| File.basename(d) }.tally
  q = %q(['"`])
  gaps = []
  searched.each do |t|
    next if SELF.include?(t) || t.match?(SELF_TEST) || t.start_with?('test/dummy/') || !File.file?(t)

    txt = File.read(t, encoding: 'UTF-8', invalid: :replace)
    in_dir.each do |d, bases|
      next if bases.size < 2 || d == '.'
      next unless txt.include?(d) || txt.match?(/#{q}#{Regexp.escape(File.basename(d))}#{q}/)

      db = File.basename(d)
      next if db_n[db] == 1 && db.length >= 8 && db.match?(/[_-]/) && txt.include?("#{db}/")

      bases.each do |b|
        st = File.basename(b, '.*')
        next unless base_n[b] > 1 && "#{d}/#{b}" != t
        next if txt.include?("#{d}/#{b}") || txt.include?("#{db}/#{b}") || txt.include?("#{db}/#{st}")

        # Another folder's file of the same name, named by its path, is not a load from this folder.
        # Only paths with a folder, and only whole paths: a bare root name (server.py) would wipe the real load.
        rest = files.select { |f| File.basename(f) == b && !['.', d].include?(File.dirname(f)) }
                    .reduce(txt) do |acc, f|
                      [f, f.sub(/\.[^.\/]+\z/, '')].reduce(acc) { |a, x| a.gsub(/(?<![\w.\/-])#{Regexp.escape(x)}(?![\w-])/, '') }
                    end
        names = [b, st].uniq.map { |n| Regexp.escape(n) }.join('|')
        gaps << "#{t} -> #{d}/#{b}" if rest.match?(/[\/'"`](?:#{names})#{q}/)
      end
    end
  end
  gaps.each { |g| puts "folder load the pick cannot follow: #{g}" }
  exit(bad.empty? && stale_stops.empty? && gaps.empty? ? 0 : 1)
end

tracked = `git ls-files -z`.split("\0")
abort 'scenario-tests: git ls-files failed' unless $?.success?

all_ids = tracked.filter_map { |f| f[%r{\Ascenarios/([^/]+)/scenario\.json\.erb\z}, 1] }.uniq
name_re = ->(words) { /(?<![A-Za-z0-9_-])(?:#{words.sort_by { |w| -w.length }.map { |w| Regexp.escape(w) }.join('|')})(?![A-Za-z0-9_-])/ }
ANY_ID = name_re.call(all_ids)
CHANGED = name_re.call(ids)

base_count = Hash.new(0)
stem_count = Hash.new(0)
tracked.each do |f|
  next if f.start_with?('tmp/') # handover copies of tools would make every name they copy look shared

  b = File.basename(f)
  base_count[b] += 1
  stem_count[File.basename(b, '.*')] += 1
end

test_file = ->(f) { f.end_with?('_test.rb') || f.end_with?('.test.mjs') }
code_file = ->(f) { f.match?(CODE_EXT) || f.start_with?('bin/') }

text = {}
tracked.each do |f|
  next unless SEARCH.any? { |d| f.start_with?("#{d}/") }
  next if f.start_with?('test/dummy/') || SELF.include?(f) || f.match?(SELF_TEST)
  next unless code_file.call(f) || f.match?(DATA_EXT)
  next unless File.file?(f)

  text[f] = File.binread(f).force_encoding('UTF-8').scrub
end

# Runtime Ruby with a line that lists a scenarios folder (the TTS pruner and batch processor, db/seeds.rb): a
# test reaches it by class or file name without naming a scenario, so those names seed the pick too.
RUNTIME_LISTER = /Dir\.glob|Dir\[|Dir\.children|Dir\.entries|each_child|Find\.find/
rt_keys = []
tracked.each do |f|
  next unless f.match?(%r{\A(app|lib|config)/.*\.(rb|rake)\z}) || f == 'db/seeds.rb'
  next unless File.file?(f)

  t = File.read(f, encoding: 'UTF-8', invalid: :replace)
  next unless t.each_line.any? { |l| l.match?(RUNTIME_LISTER) && l.include?('scenarios') }

  stem = File.basename(f, '.*')
  rt_keys << stem << stem.split('_').map(&:capitalize).join
end
rt_keys << 'load_seed'
RUNTIME_WALK = rt_keys.empty? ? /(?!)/ : name_re.call(rt_keys.uniq)

reviewed_ok = ->(f, t) { REVIEWED.key?(f) && t.each_line.count { |l| l.match?(LISTER) } == REVIEWED[f] }
stopped = ->(f) { STOP.key?(f) && STOP[f].call }

picked = {}
text.each do |f, t|
  if t.match?(CHANGED)
    picked[f] = 'id'
  elsif code_file.call(f) && !reviewed_ok.call(f, t) && (t.match?(WALK) || (t.include?('scenarios') && t.match?(LISTER)))
    picked[f] = 'walk'
  elsif code_file.call(f) && t.match?(RUNTIME_WALK)
    picked[f] = 'rt-walk'
  elsif test_file.call(f) && t.include?('scenarios') && !t.match?(ANY_ID)
    picked[f] = 'no-id'
  end
end

# A folder that holds one code file stands for it: tests run scripts/ink_runtime_check/ca04_routes/route.js as
# join(dir, 'route.js') with dir = '.../ca04_routes', and route.js is too common a name to be a key (TO1 R1).
dir_code = Hash.new(0)
dir_base_count = Hash.new(0)
tracked.each { |f| dir_code[File.dirname(f)] += 1 if code_file.call(f) }
dir_code.each_key { |d| dir_base_count[File.basename(d)] += 1 }

keys_of = lambda do |h|
  b = File.basename(h)
  s = File.basename(b, '.*')
  d = File.dirname(h)
  k = [h, h.sub(/\.[^.\/]+\z/, '')]
  k << b if base_count[b] == 1
  k << s if stem_count[s] == 1 && s.length >= 8 && s.match?(/[_-]/)
  db = File.basename(d)
  distinct_dir = dir_base_count[db] == 1 && db.length >= 8 && db.match?(/[_-]/)
  if d != '.' && dir_code[d] == 1
    k << d
    k << db if distinct_dir
  end
  # Loads by the last folder and the name (require_relative 'validate_social/doom', or the interpolated
  # "validate_social/#{area}", which a distinctive folder name with its slash covers) (TO1, #160 R1).
  if d != '.'
    k << "#{db}/#{b}" << "#{db}/#{s}"
    k << "#{db}/" if distinct_dir
  end
  k.uniq
end

queue = picked.keys.reject { |f| test_file.call(f) || stopped.call(f) }
seen = Set.new(queue)
# One pass over the files per level of helpers: a single pattern holds every key of the level.
until queue.empty?
  owner = {}
  queue.each { |h| keys_of.call(h).each { |k| owner[k] ||= h } }
  re = name_re.call(owner.keys)
  queue = []
  text.each do |f, t|
    next if picked.key?(f) || !code_file.call(f)

    m = t[re] or next
    picked[f] = "via #{owner[m]}"
    next if test_file.call(f) || stopped.call(f) || seen.include?(f)

    seen << f
    queue << f
  end
end

picked.select { |f, _| test_file.call(f) }.sort.each do |f, reason|
  puts why ? "#{reason}\t#{f}" : f
end
