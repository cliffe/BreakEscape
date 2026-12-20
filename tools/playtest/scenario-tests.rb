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
#
#   ruby tools/playtest/scenario-tests.rb --ruby [--why] [--base REF] [CHANGED_FILE ...]
#
# The ruby tier's JS pick (TO1): the test/js files that can read the app/ or config/ Ruby a train changes
# (the Rails suite runs whole in that tier). It prints test/js/*.test.mjs files only. Lines that are
# comments (#, //, *, /*) never count. The search covers test/, scripts/, tools/ and bin/ (not test/dummy,
# not binaries). A file is picked when:
#   path   it names an app/ or config/ path: 'app/models/...', '../../config/routes.rb', or app/<folder> and
#          config/<entry> as git has them anywhere ("#{root}/app/models"). Not config/break_escape/, app/views,
#          app/assets or app/javascript (train-tier.sh sends those to full) and not the engine's config/*.js.
#          A data file counts with a path that goes on ('app/models', not prose); in JSON only a whole string
#          value ("app/models/x.rb") counts, not a description that mentions one.
#   split  it builds one from pieces: 'app', 'models' (controllers, services, ...); 'config', 'routes.rb'
#   runs   it starts or loads Rails: bin/rails, rails runner, bundle exec, rake, config/environment,
#          Rails.application, require 'break_escape'
#   class  it names a BreakEscape:: class or module defined under app/. Its users are not picked through it:
#          app code is live only inside Rails, and whatever starts Rails is picked by the runs rule.
#   named  it names a changed file by path, or by a file or stem name no other tracked file shares
#   via    it names a picked helper, as in the scenario pick (keys as above), and helpers chain.
# Two audited facts keep the pick from spreading through lib/ and the engine. Both are checked on every run;
# when one fails the run exits 3 and train-check.sh runs the full check instead:
#   lib    no Ruby under lib/ names an app/ or config/ path (config/break_escape aside). The engine boot
#          (lib/break_escape.rb, lib/break_escape/engine.rb) and lib/tasks/ run only inside Rails, which the
#          runs rule covers. So the validator and the tools that require lib/ load no app/ or config/ code.
#   engine no engine JS (public/break_escape/js) names a root app/ or config/ path ('/app/<key>' URLs and
#          its own '../config/combat-config.js' are not).
# The validator stop: scripts/validate_scenario.rb reads app/**/*.rb only as text, for one SUGGESTION ("global
# 'x' is set ... but nothing reads it", engine_text in check_globals_never_read). Its ~220 users are not picked
# through that glob when --base is given and no word the change adds to or removes from the app/ Ruby (and
# that lib/ and the engine JS do not hold) appears in a file under scenarios/, test/ or planning_notes/,
# where every scenario a validator run reads comes from. Otherwise they are picked. A "note:" line on stderr
# says which. The stop holds only while the glob is the validator's one line that names app/ or config/,
# starts Rails or names an app class, and only while the validator loads (require, load, File/IO/Dir, a
# shell-out) no picked helper; else its users are picked as usual.
#
# Exit 2 on a usage error; 3 when an audited fact fails, a changed file is not app/ or config/ Ruby, or git
# fails (the caller falls back to full).

require 'set'

USAGE = 'usage: ruby tools/playtest/scenario-tests.rb [--why] ID [ID ...] | --pins | --ruby [--why] [--base REF] [FILE ...]'
why = ARGV.delete('--why')
pins = ARGV.delete('--pins')
ruby_mode = ARGV.delete('--ruby')
ruby_base = nil
if (bi = ARGV.index('--base'))
  ruby_base = ARGV[bi + 1]
  ARGV.slice!(bi, 2)
  if !ruby_mode || ruby_base.nil? || ruby_base.start_with?('-')
    warn USAGE
    exit 2
  end
end
ids = ARGV.dup
bad_usage =
  if pins
    why || ruby_mode || !ids.empty?
  elsif ruby_mode
    ids.any? { |i| i.start_with?('-') }
  else
    ids.empty? || ids.any? { |i| i.start_with?('-') || i !~ /\A[A-Za-z0-9_.-]+\z/ }
  end
if bad_usage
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

# ---- --ruby: constants, the audited facts and the validator word check ----
RUBY_SEARCH = %w[test scripts tools bin].freeze
VALIDATOR = 'scripts/validate_scenario.rb'
# app/views, app/assets and app/javascript hold no Ruby the tier lets through (train-tier.sh sends them to full),
# so a test that reads a view is not picked for them.
NOT_RUBY_APP = '(?:views|assets|javascript)(?![\\w-])'
# A relative app/ or config/ path ('app/models/x.rb', '../../config/routes.rb'), not config/break_escape/ and not
# the engine's own config/*.js. The (?:^|[^\w./-]) start keeps public/break_escape/js/config/ and '/app/<key>'
# URLs out; the folder rule below (app/models, config/initializers, ... from git) catches "#{root}/app/models".
PATH_RE = %r{(?:^|[^\w./-])(?:\.\./)*(?:app/(?!#{NOT_RUBY_APP})|config/(?!break_escape/)(?![\w.-]+\.m?js\b))(?=[\w*\{$#])}
# Data does not load what it names: a data file seeds only with a path that goes on ('app/models', not prose
# like "no reader in app/, lib/").
PATH_DATA_RE = /(?:#{PATH_RE.source})\w/
# In JSON only a whole string value counts: "app/models/x.rb", not a description that mentions one.
PATH_JSON_RE = %r{"(?:\.\./)*(?:app/(?!#{NOT_RUBY_APP})|config/(?!break_escape/)(?![\w.-]+\.m?js"))[^"\s]*"}
Q = %q(['"`])
SPLIT_RE = /#{Q}app#{Q}\s*,\s*#{Q}(?:models|controllers|services|policies|helpers|jobs|mailers|\*\*)#{Q}|#{Q}config#{Q}\s*,\s*#{Q}(?:routes(?:\.rb)?|initializers|environment(?:\.rb)?|application(?:\.rb)?|\*\*)#{Q}/
RUNS_RE = %r{bin/rails\b|bin/rake\b|#{Q}rails#{Q}|\brails\s+(?:runner|r|server|s|test|t|console|c|db)\b|\bbundle#{Q}?\s*,?\s*#{Q}?exec\b|#{Q}bundle#{Q}|\brake\b|config/environment|Rails\.application|\brequire\s*\(?\s*['"]break_escape['"]}
COMMENT = %r{\A\s*(?:#|//|\*|/\*)}
# Engine boot and rake tasks run only inside Rails, which the runs rule covers.
LIB_BOOT = %r{\Alib/(?:break_escape\.rb|break_escape/engine\.rb|tasks/)}

code_lines = ->(t) { t.each_line.reject { |l| l.match?(COMMENT) } }
ruby_fail = lambda do |msg|
  warn "scenario-tests: #{msg}"
  exit 3
end
git_out = lambda do |*cmd|
  out = IO.popen(['git', *cmd], err: File::NULL, &:read)
  ruby_fail.call("git #{cmd.first} failed") unless $?.success?
  out
end
# Words as the validator's (?<!\w)name(?!\w) can see them: \w runs and every hyphenated run inside a longer one.
words_of = lambda do |s|
  w = Set.new(s.scan(/\w+/))
  s.scan(/\w+(?:-\w+)+/).uniq.each do |run|
    parts = run.split('-')
    (0...parts.size).each { |i| (i + 1...parts.size).each { |j| w << parts[i..j].join('-') } }
  end
  w
end
rev_text = lambda do |rev, dir, ext|
  files = git_out.call('ls-tree', '-r', '--name-only', rev, '--', dir).split("\n").select { |f| f.end_with?(ext) }
  IO.popen(%w[git cat-file --batch], 'r+') do |io|
    out = +''
    files.each do |f|
      io.write("#{rev}:#{f}\n")
      io.flush
      size = io.gets.to_s.split[2].to_i
      out << io.read(size).to_s.b << "\n"
      io.read(1)
    end
    out.force_encoding('UTF-8').scrub
  end
end
disk_text = ->(glob) { Dir.glob(glob).sort.map { |f| File.binread(f).force_encoding('UTF-8').scrub }.join("\n") }

tracked = `git ls-files -z`.split("\0")
abort 'scenario-tests: git ls-files failed' unless $?.success?

all_ids = tracked.filter_map { |f| f[%r{\Ascenarios/([^/]+)/scenario\.json\.erb\z}, 1] }.uniq
name_re = ->(words) { /(?<![A-Za-z0-9_-])(?:#{words.sort_by { |w| -w.length }.map { |w| Regexp.escape(w) }.join('|')})(?![A-Za-z0-9_-])/ }
ANY_ID = name_re.call(all_ids)
CHANGED = ruby_mode ? /(?!)/ : name_re.call(ids)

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

search = ruby_mode ? RUBY_SEARCH : SEARCH
text = {}
tracked.each do |f|
  next unless search.any? { |d| f.start_with?("#{d}/") }
  next if f.start_with?('test/dummy/') || SELF.include?(f) || f.match?(SELF_TEST)
  next unless code_file.call(f) || f.match?(DATA_EXT)
  next unless File.file?(f)

  raw = File.binread(f)
  next if raw.byteslice(0, 8000).include?("\0") # a binary (bin/inklecate, 64 MB) loads no script by name

  text[f] = raw.force_encoding('UTF-8').scrub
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
  break if ruby_mode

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

if ruby_mode
  ids.each { |f| ruby_fail.call("not an app/ or config/ Ruby file: #{f}") unless f.match?(%r{\A(?:app|config)/.*\.rb\z}) }
  # app/<folder> and config/<entry> anywhere (after "#{root}/" or a quote and a slash), from what git tracks.
  tops = tracked.filter_map { |f| f[%r{\A((?:app|config)/[^/]+)/}, 1] || f[%r{\A(config/[^/]+?)(?:\.rb)?\z}, 1] }.uniq - %w[config/break_escape app/views app/assets app/javascript]
  dir_re = tops.empty? ? /(?!)/ : %r{(?:#{tops.map { |d| Regexp.escape(d) }.join('|')})(?![\w-])}
  path_hit = ->(l) { l.match?(PATH_RE) || l.match?(dir_re) }
  # The audited facts (see the header).
  lib_bad = tracked.select { |f| f.match?(%r{\Alib/.*\.(?:rb|rake)\z}) && !f.match?(LIB_BOOT) && File.file?(f) }
                   .select { |f| code_lines.call(File.read(f, encoding: 'UTF-8', invalid: :replace)).any? { |l| path_hit.call(l) || l.match?(SPLIT_RE) } }
  ruby_fail.call("lib fact fails: #{lib_bad.join(' ')} names app/ or config/") unless lib_bad.empty?
  eng_bad = tracked.select { |f| f.start_with?('public/break_escape/js/') && f.end_with?('.js') && File.file?(f) }
                   .select { |f| code_lines.call(File.read(f, encoding: 'UTF-8', invalid: :replace)).any? { |l| path_hit.call(l) } }
  ruby_fail.call("engine fact fails: #{eng_bad.join(' ')} names app/ or config/") unless eng_bad.empty?

  app_classes = tracked.select { |f| f.match?(%r{\Aapp/.*\.rb\z}) && File.file?(f) }.flat_map do |f|
    File.read(f, encoding: 'UTF-8', invalid: :replace).scan(/^\s*(?:class|module)\s+(?:BreakEscape::)?([A-Z]\w*)/).flatten
  end.uniq - ['BreakEscape']
  class_re = app_classes.empty? ? /(?!)/ : /BreakEscape::(?:#{app_classes.map { |c| Regexp.escape(c) }.join('|')})\b/
  # A changed file's own names, without the folder keys (config/routes.rb alone in config/ would make "config"
  # a key).
  named_keys = ids.flat_map { |f| keys_of.call(f) - [File.dirname(f), File.basename(File.dirname(f)), "#{File.basename(File.dirname(f))}/"] }.uniq
  named_re = named_keys.empty? ? /(?!)/ : name_re.call(named_keys)

  text.each do |f, t|
    lines = code_file.call(f) ? code_lines.call(t) : []
    reason =
      if code_file.call(f) ? lines.any? { |l| path_hit.call(l) } : t.match?(f.end_with?('.json') ? PATH_JSON_RE : PATH_DATA_RE) then 'path'
      elsif lines.any? { |l| l.match?(SPLIT_RE) } then 'split'
      elsif code_file.call(f) && lines.any? { |l| l.match?(RUNS_RE) } then 'runs'
      elsif code_file.call(f) && lines.any? { |l| l.match?(class_re) } then 'class'
      elsif lines.any? { |l| l.match?(named_re) } then 'named'
      end
    picked[f] = reason if reason
  end

  # The validator stop. Its fact: the one line of it that names app/ or config/, starts Rails or names an app
  # class is the engine_text glob, so it reads app/ Ruby only as text.
  vlines = File.file?(VALIDATOR) ? code_lines.call(File.read(VALIDATOR, encoding: 'UTF-8', invalid: :replace)) : []
  vhits = vlines.select { |l| path_hit.call(l) || [SPLIT_RE, RUNS_RE, class_re].any? { |r| l.match?(r) } }
  stop_fact = vhits.size == 1 && vhits.first.include?("'app/**/*.rb'")
  lift =
    if !stop_fact
      "the validator's only app/ read is no longer the engine_text glob"
    elsif ruby_base.nil?
      'no --base to compare the validator engine_text words with'
    else
      git_out.call('rev-parse', '--verify', '--quiet', "#{ruby_base}^{commit}")
      flipped = (words_of.call(rev_text.call(ruby_base, 'app', '.rb')) ^ words_of.call(disk_text.call('app/**/*.rb'))) -
                words_of.call(disk_text.call('lib/**/*.rb') + disk_text.call('public/break_escape/js/**/*.js'))
      hits = []
      unless flipped.empty?
        require 'tempfile'
        Tempfile.create('ruby-words') do |tf|
          tf.write(flipped.to_a.join("\n"))
          tf.flush
          out = IO.popen(['git', 'grep', '-l', '-w', '-F', '-f', tf.path, '--', 'scenarios', 'test', 'planning_notes'], err: File::NULL, &:read)
          ruby_fail.call('git grep failed') unless [0, 1].include?($?.exitstatus)
          hits = out.split("\n")
        end
      end
      if hits.empty?
        warn "note: validator users not picked: #{flipped.size} engine_text word(s) changed, none in scenarios/, test/ or planning_notes/"
        nil
      else
        "#{flipped.size} engine_text word(s) changed, #{hits.size} file(s) under scenarios/, test/ or planning_notes/ contain one"
      end
    end
  warn "note: validator users picked: #{lift}" if lift && picked.key?(VALIDATOR)
  # Through a helper, the validator counts only where it loads one (require, load, File/IO/Dir, a shell-out),
  # not where a message names a tool. Elsewhere a name on a line that is not a comment joins.
  validator_loads = vlines.select { |l| l.match?(/\brequire(?:_relative)?\b|\bload\b|\b(?:File|IO|Dir|Open3)\b|\bsystem\b|\bspawn\b|`|%x/) }.join
  via_text = text.to_h { |f, t| [f, f == VALIDATOR ? validator_loads : code_lines.call(t).join] }
  # A file seeded only by naming an app class reaches app code only inside Rails, and whatever starts Rails is
  # seeded by the runs rule itself: its users are not picked through it.
  stopped = ->(f) { picked[f] == 'class' || (f == VALIDATOR && lift.nil? && picked[f] == 'path') }
end

# The first key a text names, as name_re would find it (leftmost, then longest), without one huge regex: a
# name is bounded by characters outside [A-Za-z0-9_-], so inside a run of [A-Za-z0-9_./-] it starts at the
# run's start or after a . or /, and ends at the run's end or before one. Keys with other characters (rare)
# go through name_re.
KEY_RUN = %r{[A-Za-z0-9_./-]+}
KEY_SEP = %r{[./]}
first_key = lambda do |t, keys, maxlen, other_re|
  other_at = other_re && t =~ other_re
  t.scan(KEY_RUN) do
    md = Regexp.last_match
    break if other_at && md.begin(0) > other_at

    run = md[0]
    unless run.match?(KEY_SEP)
      next unless run.length <= maxlen && keys.include?(run)
      return run
    end
    starts = [0]
    ends = []
    run.scan(KEY_SEP) do
      i = Regexp.last_match.begin(0)
      ends << i
      starts << i + 1
    end
    ends << run.length
    starts.each do |a|
      hi = ends.bsearch_index { |e| e > a + maxlen } || ends.length
      (hi - 1).downto(0) do |j|
        b = ends[j]
        break if b <= a

        k = run[a...b]
        return k if keys.include?(k) && !(other_at && md.begin(0) + a > other_at)
      end
    end
  end
  other_at ? t[other_re] : nil
end

queue = picked.keys.reject { |f| test_file.call(f) || stopped.call(f) }
seen = Set.new(queue)
# One pass over the files per level of helpers.
until queue.empty?
  owner = {}
  queue.each { |h| keys_of.call(h).each { |k| owner[k] ||= h } }
  plain = owner.keys.select { |k| k.match?(/\A#{KEY_RUN}\z/) }.to_set
  other = owner.keys.reject { |k| plain.include?(k) }
  other_re = other.empty? ? nil : name_re.call(other)
  maxlen = plain.map(&:length).max || 0
  queue = []
  text.each do |f, t|
    t = via_text[f] if ruby_mode
    if ruby_mode && f == VALIDATOR && stopped.call(f) && !seen.include?(f) && (m = first_key.call(t, plain, maxlen, other_re))
      # It loads a picked helper, so it reads more than the glob: its users are picked after all.
      picked[f] = "via #{owner[m]}"
      seen << f
      queue << f
      next
    end
    next if picked.key?(f) || !code_file.call(f)

    m = first_key.call(t, plain, maxlen, other_re) or next
    picked[f] = "via #{owner[m]}"
    next if test_file.call(f) || stopped.call(f) || seen.include?(f)

    seen << f
    queue << f
  end
end

picked.select { |f, _| ruby_mode ? f.end_with?('.test.mjs') : test_file.call(f) }.sort.each do |f, reason|
  puts why ? "#{reason}\t#{f}" : f
end
