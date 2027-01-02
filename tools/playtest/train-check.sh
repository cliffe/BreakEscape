#!/usr/bin/env bash
# One command for the whole train check. The last line of summary.txt is the verdict:
#   GREEN                       every step ran and nothing failed, and the tree is clean   (exit 0)
#   RED: <reasons>              something failed                                          (exit 1)
#   PARTIAL: <skipped steps>    nothing failed but a step was skipped; not green          (exit 3)
# Setup errors (bad arguments, a busy port) exit 2. Scripts can use `train-check.sh ... && merge`.
#
#   tools/playtest/train-check.sh <worktree> <outdir> <port>
#   TESTS_LOCK=/path/to/tests.lock tools/playtest/train-check.sh ...   (serialise with other batches;
#   the default is the shared lock <main checkout>/tmp/tests.lock, which every session uses; the main
#   checkout is the parent of `git rev-parse --git-common-dir`, which works on old and new git)
#   TRAIN_CHECK_PRINT_LOCK=1 tools/playtest/train-check.sh ...   (dry mode: checks the arguments, prints
#   TESTS_LOCK=<path or none> and BUNDLE_PATH=<value or (unset)>, exits 0; no lock, server or test)
#   TRAIN_CHECK_PRINT_TIER=1 tools/playtest/train-check.sh ...   (dry mode: prints the tier and gate lines
#   the run would use, after the gate and the ruby tier's JS pick, exits 0; no lock, server or test)
#
# First it sorts the changed files (main...HEAD; TRAIN_TIER_BASE overrides main) with train-tier.sh:
#   light  only markdown that no test or script names, and tools/video/ files: no lock, server or
#          suite; test/js/video-*.test.mjs when tools/video/ changed; then the HEAD and tree checks
#   tts    the same plus voice audio (tts_cache/): under the lock, every *_test.rb and test/js file
#          that names tts_cache
#   docs   the same plus a doc that tests name but nothing reads (the NAMED_DOCS list in train-tier.sh):
#          under the lock, every *_test.rb and test/js file that names the doc
#          (by its file name), plus the tts tests when tts_cache/ changed
#   ink    ink sources or compiled JSON under scenarios/<id>/ink/, optionally with light or tts
#          files: under the lock, the validator on each touched scenario, dialogue-lint, ink routes,
#          the Rails and JS tests tools/playtest/scenario-tests.rb picks for the touched ids plus any
#          test that names a changed ink file (and every test that mentions ink or a touched id when
#          runtime code names the id, train-tier.sh --runtime-ids, or the ink folder is a kit with no
#          scenario of its own). Scenarios whose source points into a touched ink/ folder are checked
#          too. Then the opened-state scan, and the tts checks when tts_cache files are present too.
#          No server, smoke, shell-x, rubocop, full validator corpus, mapdrift or kit tests.
#   scenario  scenarios/<id>/scenario.json.erb files, optionally with light or tts files: under the lock,
#          the validator on each touched scenario, mapdrift, ink routes, the opened-state scan, and the
#          Rails and JS tests tools/playtest/scenario-tests.rb picks for the ids (tests that name an id,
#          walk scenarios/, or reach a helper that does), plus the tts checks when there is audio. No
#          server, smoke, shell-x, rubocop, validator corpus or kit tests; ids the server, the engine,
#          the smoke games or a Rails fixture use are full (train-tier.sh).
#   ruby   only *.rb under app/ (not app/views, app/assets or app/javascript) or config/ (not
#          config/break_escape): the full check below, Rails suite, rubocop, server, games, smoke,
#          opened-state scan and kit tests included, except that JS step 2 runs only the tests
#          tools/playtest/scenario-tests.rb --ruby picks at train time (tests that name an app/ or config/
#          path, start Rails, or reach a helper that does; the tier line ends "js-tests: N") and shell-x and
#          the 4/4b/4c chain do not run. Needs a fresh green gate (below); if the gate is not green and
#          fresh, or the pick fails or picks nothing, the train runs full.
#   full   anything else: everything below. TRAIN_CHECK_TIER=full forces it.
# The summary's "tier" line says which ran and why. A light, tts, docs, ink, scenario or ruby GREEN lands like a full one.
#
# The safety-net gate. TRAIN_TIER_GATE names a file holding one line:
#   green|red <tested sha> <unix epoch> <run id>
# The merge bot writes it atomically after its full checks of main; the run id can be B57 (a train) or M3 (a
# main-only check), so its form is not restricted. This script reads it only through the env var. A file
# that is not exactly one LF-ended line (a CR, a second or blank line), a line with the wrong field count, a
# status other than green or red, a tested sha that is not 40 lower-case hex, or a non-numeric epoch is unreadable. It is stale
# when the epoch is more than TRAIN_TIER_GATE_MAX_AGE seconds old (default 93600, 26 h).
#   ruby                      runs only when the gate is set, readable, green and fresh; otherwise full.
#   tts, docs, ink, scenario  run full when the gate says red (fresh); unset, missing, unreadable or stale
#                             gates leave them as before.
#   light, full               not affected.
# The summary's "gate:" line, after the tier line, gives the gate's state and what it changed.
#
# For a full check, under the lock it records HEAD, starts a keyless server from the worktree
# on <port>, makes games for m01_first_contact, sis01_healthcare and sis02_energy, then runs:
#   0. tools/playtest/shell-x-check.mjs on the m01 game, once, in the background beside step 1 (shellx.txt),
#      only when the train changes a UI path (SHELLX_PATHS below, compared with main...HEAD); otherwise
#      the summary says "shell-x not needed". SHELL_X=always or SHELL_X=never overrides.
#   0b. bin/rubocop (the CI lint job), in the background beside step 1; any offence is RED (rubocop.txt)
#   1. the Rails suite                      (rails.txt), in the background beside step 2 (below)
#   1b. RUN_OPENED_SCAN=1 test/models/break_escape/payload_scan_opened_state_test.rb, after step 1 and
#      in the background beside steps 2 and 3 (the only other test-database user is step 1); a
#      missing file is RED, so a rename cannot switch the scan off (opened_scan.txt). A crash of Ruby
#      itself (exit 134 or 139 with no runs line, or the one in ActiveRecord's rollback) is rerun, three
#      times at most; a finding never is
#   2. MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j $TRAIN_CHECK_JS_JOBS (default 8)   (js.txt)
#   3. tools/playtest/train-smoke.mjs       (smoke.txt), in the background beside step 2 (below)
# Steps 1 and 3 run beside the JS step 2 (TO1): the JS suite never opens the test database, and smoke
# only needs the server and games already up. Every step keeps its own summary line and RED, in the order
# above. TRAIN_CHECK_RAILS_BESIDE_JS=0 runs Rails before JS and TRAIN_CHECK_SMOKE_BESIDE_JS=0 runs smoke
# after JS, as before; TRAIN_CHECK_OVERLAP=0 or MemAvailable under TRAIN_CHECK_OVERLAP_MIN_MB does both.
# Rails also needs MemAvailable of TRAIN_CHECK_RAILS_BESIDE_MIN_MB (default 16384) to run beside JS. When the
# shell-x check runs, smoke waits for it to finish (both drive the m01 game). A Rails exit 0 with no
# "N runs" line is RED. The summary's "order:" line says which ran.
#   4. the scenario validator over every scenarios/*/scenario.json.erb (v_<scenario>.txt)
#   4b. tools/check_mapping_index_drift.rb main: eventMappings inserted or removed before existing ones
#      is a WARNING line, not RED (a saved game keeps the scenario it was created with); a scenario that
#      won't render or a failed tool is RED; skipped with the corpus (mapdrift.txt; MAPDRIFT_BASE overrides main)
#   4c. tools/run-ink-routes.sh: every scripts/ink_runtime_check/*_routes/*.json with its route.js;
#      any failing route is RED; skipped with the corpus (ink_routes.txt). The ink and scenario tiers
#      run only the routes that name a touched id or ink file (run-ink-routes.sh --only)
# Steps 4, 4b and 4c need neither the server nor the test database (plain ruby and node on the worktree
# files, no network), so they run as one background chain (4, then 4b, then 4c) beside the JS step 2, and
# their results are reported in the same order and with the same lines as before. The validator's ink
# compile writes to a temp file and renames it into place (atomic, same bytes on a clean tree), and 201
# JS tests already run the validator in parallel with each other, so this adds no new kind of race. If
# MemAvailable is under TRAIN_CHECK_OVERLAP_MIN_MB (default 6144) when JS would start, or
# TRAIN_CHECK_OVERLAP=0, they run serially after smoke as before, and the summary's "overlap:" line says so.
# and writes <outdir>/summary.txt. Every step's line ends in its wall time, "(<n>s)"; a step that ran in
# the background is timed from its start to the last write of its output file. The "wall" line before DONE
# is the whole run. The Rails step runs verbose and writes rails_timings.tsv ("seconds<TAB>file", slowest
# first, summed per test class); the JS step writes js_timings.tsv (bin/test-js TEST_JS_TIMINGS).
# It kills only the server it started. It never touches ports 3000,
# 3085 or 3086 and runs no db: task.
# Env: PLAYWRIGHT_CHROMIUM_EXECUTABLE (default: the chrome-headless-shell in $HOME/.cache/ms-playwright),
#      RUBY (the ruby for the validator corpus; default /usr/bin/ruby3.2 if present, else ruby on PATH),
#      BUNDLE_PATH (default: <main checkout>/vendor/bundle when the worktree has no .bundle/config),
#      TESTS_LOCK (default: <main checkout>/tmp/tests.lock, shared by every session and worktree; if the
#      main checkout cannot be worked out the script exits 2 and asks for TESTS_LOCK;
#      TESTS_LOCK=none runs unlocked, with a warning in summary.txt and on stderr),
#      TRAIN_CHECK_JS_JOBS (JS files run at once; default 8, lower it on a loaded machine),
#      TRAIN_CHECK_RAILS_WORKERS (Rails test processes, each on its own break_escape_test-<n>; 1 = serial, unset = test_helper's default),
#      The other Rails calls set BE_TEST_WORKERS=1: test_helper is parallel by default, and they stay one process.
#      TRAIN_CHECK_SKIP_RAILS=1 / _SKIP_JS=1 / _SKIP_CORPUS=1 for a partial run (summary says SKIPPED;
#      a partial run exits 3 and is not a green train).
# Green also needs a clean tree afterwards (nothing in git status but node_modules and .bundle): the
# validator compiles ink in the worktree and renames the JSON into place, so a stale compiled file on
# the branch shows up there instead of failing a test. Stray *.tmp-* files are listed in the summary.
set -uo pipefail

if [ "$#" -ne 3 ]; then echo "usage: $0 <worktree> <outdir> <port>" >&2; exit 2; fi
WT="$(cd "$1" && pwd)" || exit 2
# The main checkout: the parent of git's common dir. Old git answers a relative ".git" in the main
# checkout and an absolute path in a worktree; new git may answer either. Fails closed.
main_checkout() {
  local common abs
  common="$(git -C "$WT" rev-parse --git-common-dir 2>/dev/null)" || common=""
  case "$common" in
    "") ;;
    /*) ;;
    *) common="$WT/$common" ;;
  esac
  abs=""
  if [ -n "$common" ]; then abs="$(cd "$common" 2>/dev/null && pwd)" || abs=""; fi
  if [ -z "$abs" ] || [ ! -d "$abs" ]; then
    echo "cannot work out the main checkout from $WT: set TESTS_LOCK" >&2
    exit 2
  fi
  dirname "$abs"
}
# A fresh worktree has no .bundle/config, so bundler would look for gems in the worktree's own
# vendor/bundle and the server would fail to start. Default to the main checkout's gems.
if [ -z "${BUNDLE_PATH:-}" ] && [ ! -f "$WT/.bundle/config" ]; then
  MAIN="$(main_checkout)" || exit 2
  export BUNDLE_PATH="$MAIN/vendor/bundle"
fi
mkdir -p "$2" || exit 2
OUT="$(cd "$2" && pwd)"
PORT="$3"
case "$PORT" in ''|*[!0-9]*) echo "port must be a number" >&2; exit 2;; esac
case "$PORT" in 3000|3085|3086) echo "port $PORT is reserved" >&2; exit 2;; esac
TOOLS="$WT/tools/playtest"

# Default: the newest headless shell installed under ~/.cache/ms-playwright (builds differ by machine:
# 1248 keeps it in chrome-headless-shell-linux64/, 1148 in chrome-linux/headless_shell).
if [ -z "${PLAYWRIGHT_CHROMIUM_EXECUTABLE:-}" ]; then
  for c in $(ls -d "$HOME"/.cache/ms-playwright/chromium_headless_shell-* 2>/dev/null | sort -V -r); do
    for exe in "$c/chrome-headless-shell-linux64/chrome-headless-shell" "$c/chrome-linux/headless_shell"; do
      if [ -x "$exe" ]; then PLAYWRIGHT_CHROMIUM_EXECUTABLE="$exe"; break 2; fi
    done
  done
fi
export PLAYWRIGHT_CHROMIUM_EXECUTABLE="${PLAYWRIGHT_CHROMIUM_EXECUTABLE:-$HOME/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell}"
if [ -n "${RUBY:-}" ]; then TC_RUBY="$RUBY"; elif [ -x /usr/bin/ruby3.2 ]; then TC_RUBY=/usr/bin/ruby3.2; else TC_RUBY=ruby; fi
export TC_RUBY

if [ -z "${TESTS_LOCK:-}" ]; then
  MAIN="$(main_checkout)" || exit 2
  TESTS_LOCK="$MAIN/tmp/tests.lock"
  [ "${TRAIN_CHECK_PRINT_LOCK:-0}" = 1 ] || mkdir -p "$(dirname "$TESTS_LOCK")"
fi
if [ "${TRAIN_CHECK_PRINT_LOCK:-0}" = 1 ]; then
  echo "TESTS_LOCK=$TESTS_LOCK"
  echo "BUNDLE_PATH=${BUNDLE_PATH:-(unset)}"
  exit 0
fi
# ---- tier: which checks this train needs (tools/playtest/train-tier.sh) ----
# light: only markdown no test reads, or tools/video/ files; no lock, server or suite, video JS tests if any.
# tts: light files plus voice audio (tts_cache/); the tests that name tts_cache, under the lock.
# ink: ink files, optionally with light or tts files; the ink checks below, under the lock.
# scenario: scenario.json.erb files, optionally with light or tts files; the scenario checks below, under the lock.
# ruby: app/ and config/ Ruby only; the full check with the picked JS tests, when the gate is green and fresh.
# full: everything below. TRAIN_CHECK_TIER=full forces the full check.
TIER_BASE="${TRAIN_TIER_BASE:-main}"
TIER_FILES="$(git -C "$WT" diff --no-renames --name-only "$TIER_BASE...HEAD" 2>/dev/null)" || TIER_FILES=""
case "${TRAIN_CHECK_TIER:-auto}" in
  full) TIER=full; TIER_WHY="TRAIN_CHECK_TIER=full" ;;
  auto)
    TIER_LINE="$(printf '%s\n' "$TIER_FILES" | (cd "$WT" && bash "$WT/tools/playtest/train-tier.sh"))" || TIER_LINE="full tier script failed"
    TIER="${TIER_LINE%% *}"; TIER_WHY="${TIER_LINE#* }"
    case "$TIER" in light|tts|docs|ink|scenario|ruby|full) ;; *) TIER=full; TIER_WHY="unreadable tier line: $TIER_LINE" ;; esac ;;
  *) echo "TRAIN_CHECK_TIER must be auto or full" >&2; exit 2 ;;
esac
# ---- safety-net gate (TRAIN_TIER_GATE; contract in the header) ----
# GATE_STATE: unset, missing, unreadable, stale, red or green. Read only through the env var.
GATE_MAX_AGE="${TRAIN_TIER_GATE_MAX_AGE:-93600}"
GATE_STATE=unset; GATE_WHY="TRAIN_TIER_GATE is not set"
if [ -n "${TRAIN_TIER_GATE:-}" ]; then
  if [ ! -f "$TRAIN_TIER_GATE" ] || [ ! -r "$TRAIN_TIER_GATE" ]; then
    GATE_STATE=missing; GATE_WHY="no readable file at TRAIN_TIER_GATE"
  else
    GATE_TEXT="$(head -c 4096 "$TRAIN_TIER_GATE" 2>/dev/null)" || GATE_TEXT=""
    GATE_F=(); read -r -a GATE_F <<< "${GATE_TEXT%%$'\n'*}"
    GATE_EPOCH="${GATE_F[2]:-}"
    if [[ "$GATE_TEXT" == *$'\r'* ]]; then
      GATE_STATE=unreadable; GATE_WHY="the gate file has a carriage return (CRLF)"
    elif [ -z "$GATE_TEXT" ] || [[ "$GATE_TEXT" == *$'\n'* ]] || [ "$(wc -l < "$TRAIN_TIER_GATE")" -gt 1 ]; then
      GATE_STATE=unreadable; GATE_WHY="the gate file is not exactly one line"
    elif [ "${#GATE_F[@]}" -ne 4 ]; then
      GATE_STATE=unreadable; GATE_WHY="the gate line has ${#GATE_F[@]} fields, not 4"
    elif [ "${GATE_F[0]}" != green ] && [ "${GATE_F[0]}" != red ]; then
      GATE_STATE=unreadable; GATE_WHY="the gate status is neither green nor red"
    elif ! [[ "${GATE_F[1]}" =~ ^[0-9a-f]{40}$ ]]; then
      GATE_STATE=unreadable; GATE_WHY="the gate's tested sha is not 40 hex characters"
    elif ! [[ "$GATE_EPOCH" =~ ^[0-9]{1,12}$ ]]; then
      GATE_STATE=unreadable; GATE_WHY="the gate epoch is not a number"
    elif ! [[ "$GATE_MAX_AGE" =~ ^[0-9]{1,12}$ ]]; then
      GATE_STATE=unreadable; GATE_WHY="TRAIN_TIER_GATE_MAX_AGE is not a number"
    else
      GATE_AGE=$(( $(date +%s) - 10#$GATE_EPOCH ))
      GATE_ID="${GATE_F[0]} ${GATE_F[1]:0:10} run ${GATE_F[3]}, ${GATE_AGE}s old"
      if [ "$GATE_AGE" -lt -300 ]; then
        GATE_STATE=unreadable; GATE_WHY="the gate epoch is in the future ($GATE_ID)"
      elif [ "$GATE_AGE" -gt $(( 10#$GATE_MAX_AGE )) ]; then
        GATE_STATE=stale; GATE_WHY="$GATE_ID, over ${GATE_MAX_AGE}s"
      else
        GATE_STATE="${GATE_F[0]}"; GATE_WHY="$GATE_ID"
      fi
    fi
  fi
fi
GATE_LINE="gate: $GATE_STATE ($GATE_WHY)"
case "$TIER" in
  ruby)
    if [ "$GATE_STATE" != green ]; then
      GATE_LINE="gate: $GATE_STATE ($GATE_WHY); the ruby tier needs a fresh green gate, so this train runs full"
      TIER=full; TIER_WHY="gate $GATE_STATE, was ruby $TIER_WHY"
    fi ;;
  tts|docs|ink|scenario)
    if [ "$GATE_STATE" = red ]; then
      GATE_LINE="gate: red ($GATE_WHY); main's last full check failed, so this $TIER train runs full"
      TIER_WHY="gate red, was $TIER $TIER_WHY"; TIER=full
    fi ;;
esac
# ---- ruby tier: pick the JS tests that can read the changed app/ and config/ Ruby, at train time ----
# tools/playtest/scenario-tests.rb --ruby greps test/, scripts/, tools/ and bin/ for paths, runs-Rails lines,
# app class names, the changed files' names and the helpers that reach them (no fixed list). Its two audited
# facts (lib/ and the engine JS name no app/ or config/ path) are checked each run; any failure runs full.
RUBY_JS=(); RUBY_PICK_RC=""
rm -f "$OUT/ruby_tests.txt" "$OUT/ruby_tests.err"
if [ "$TIER" = ruby ]; then
  mapfile -t RUBY_FILES <<< "$TIER_FILES"
  if (cd "$WT" && "$TC_RUBY" tools/playtest/scenario-tests.rb --ruby --base "$TIER_BASE" "${RUBY_FILES[@]}") > "$OUT/ruby_tests.txt" 2> "$OUT/ruby_tests.err"; then
    mapfile -t RUBY_JS < <(grep -E '^test/js/.*\.test\.mjs$' "$OUT/ruby_tests.txt")
  else
    RUBY_PICK_RC=$?
  fi
  if [ -n "${RUBY_PICK_RC:-}" ]; then
    TIER_WHY="the ruby tier's JS pick failed (exit $RUBY_PICK_RC, ruby_tests.err: $(grep -v '^note:' "$OUT/ruby_tests.err" | head -1)), was ruby $TIER_WHY"
    TIER=full
  elif [ "${#RUBY_JS[@]}" -eq 0 ]; then
    # Every app/ and config/ file is reached by some JS test, so an empty pick means the picker broke.
    TIER_WHY="the ruby tier's JS pick failed (it picked no JS test), was ruby $TIER_WHY"
    TIER=full
  else
    TIER_WHY="$TIER_WHY; js-tests: ${#RUBY_JS[@]}"
  fi
fi
if [ "${TRAIN_CHECK_PRINT_TIER:-0}" = 1 ]; then
  echo "tier $TIER: $TIER_WHY"; echo "$GATE_LINE"; grep -sE '^note:' "$OUT/ruby_tests.err"; exit 0
fi
# A light train uses no test database, so it neither waits for nor holds the shared lock.
[ "$TIER" = light ] && TESTS_LOCK=none && LIGHT_NOLOCK=1

if [ "$TESTS_LOCK" != none ]; then
  exec 9>"$TESTS_LOCK" || { echo "cannot open the lock file $TESTS_LOCK: set TESTS_LOCK" >&2; exit 2; }
  flock 9 || { echo "cannot take the lock $TESTS_LOCK" >&2; exit 2; }
  [ "${TRAIN_CHECK_LOCK_ONLY:-0}" = 1 ] && exit 0
elif [ "${LIGHT_NOLOCK:-0}" != 1 ]; then
  echo "WARNING: TESTS_LOCK=none; another train check or test batch may share the test database" >&2
  NOLOCK_WARN=1
fi

cd "$WT" || exit 2
SUM="$OUT/summary.txt"
SERVER_PID=""
JS_TMP=""
RED=()
SKIPPED=()
declare -A GAME
# Kills a background job of ours and every process under it, deepest first (Rails' parallel workers
# are grandchildren of the job and hold the tests lock's fd 9 until they exit).
kill_tree() {
  local _c
  for _c in $(pgrep -P "$1" 2>/dev/null); do kill_tree "$_c"; done
  kill "$1" 2>/dev/null || true
}
cleanup() {
  if [ -n "${SHELLX_PID:-}" ] && kill -0 "$SHELLX_PID" 2>/dev/null; then kill_tree "$SHELLX_PID"; fi
  if [ -n "${RUBOCOP_PID:-}" ] && kill -0 "$RUBOCOP_PID" 2>/dev/null; then kill "$RUBOCOP_PID" 2>/dev/null || true; fi
  if [ -n "${OPENED_PID:-}" ] && [ "$OPENED_PID" != beside ] && kill -0 "$OPENED_PID" 2>/dev/null; then kill "$OPENED_PID" 2>/dev/null || true; fi
  if [ -n "${SMOKE_PID:-}" ] && kill -0 "$SMOKE_PID" 2>/dev/null; then kill_tree "$SMOKE_PID"; fi
  if [ -n "${RAILS_PID:-}" ] && kill -0 "$RAILS_PID" 2>/dev/null; then kill_tree "$RAILS_PID"; fi
  if [ -n "${CHAIN_PID:-}" ] && kill -0 "$CHAIN_PID" 2>/dev/null; then kill_tree "$CHAIN_PID"; fi
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null
    for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$SERVER_PID" 2>/dev/null || break; sleep 1; done
    kill -9 "$SERVER_PID" 2>/dev/null || true
  fi
  # new-game.rb set a neutral player sprite on the shared demo user for each game (never the account's own);
  # put the saved one back (tools/playtest/lib/avatar_swap.rb).
  for _g in "${GAME[@]:-}"; do
    [ -n "$_g" ] && [ -f "tools/playtest/sprite-restore-$_g.txt" ] && BREAK_ESCAPE_STANDALONE=true RBENV_VERSION=2.7.8 bin/rails runner tools/playtest/restore-sprite.rb "$_g" >/dev/null 2>&1
  done
  # Only the exact mktemp dir created for the JS stage.
  if [ -n "$JS_TMP" ] && [ -d "$JS_TMP" ]; then rm -rf -- "$JS_TMP"; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM

T_RUN0="$(date +%s)"
# Seconds since an epoch start; "(<n>s)" for the end of a summary line.
since() { echo "($(( $(date +%s) - $1 ))s)"; }
# The opened-state scan. Ruby 2.7 itself sometimes dies part way (exit 134 abort, 139 segfault, and no
# "N runs," line), or trips inside ActiveRecord's rollback (exit 1; lib/opened_scan_crash.rb says which
# exits are only that). Neither says anything about the PR, so it runs again, three times at most, and each
# crashed log is kept. Any other exit 1 is a finding and is never rerun; a fourth crash stays RED.
run_opened_scan() {
  local rc try what
  rm -f "$OUT"/opened_scan.crash*.txt
  for try in 1 2 3 4; do
    # Ruby 2.7.0p0's GC can mark a freed object in this long single-process scan ("[BUG] try to mark
    # T_NONE", or a NoMethodError in attribute_set during a rollback). A big starting heap and high GC
    # limits make it collect far less often: 4 of 4 runs crashed without them, 0 of 4 with them (1 Jan 2027).
    # About 6 min and 650 MB a run. Remove once the VM runs Ruby 2.7.8.
    RUBY_GC_HEAP_INIT_SLOTS=4000000 RUBY_GC_HEAP_FREE_SLOTS=1000000 RUBY_GC_HEAP_GROWTH_FACTOR=1.25 \
    RUBY_GC_MALLOC_LIMIT=256000000 RUBY_GC_MALLOC_LIMIT_MAX=512000000 \
    RUBY_GC_OLDMALLOC_LIMIT=256000000 RUBY_GC_OLDMALLOC_LIMIT_MAX=1000000000 \
    RUN_OPENED_SCAN=1 RBENV_VERSION=2.7.8 BE_TEST_WORKERS=1 bin/rails test "$OPENED_TEST" > "$OUT/opened_scan.txt" 2>&1; rc=$?
    case "$rc" in
      134|139) grep -qE '^[0-9]+ runs, ' "$OUT/opened_scan.txt" && break; what="Ruby crashed (exit $rc)" ;;
      1) ruby tools/playtest/lib/opened_scan_crash.rb "$OUT/opened_scan.txt" >/dev/null 2>&1 || break
         what="Ruby crash (attribute_set.rb:46)" ;;
      *) break ;;
    esac
    cp "$OUT/opened_scan.txt" "$OUT/opened_scan.crash$try.txt"
    [ "$try" -lt 4 ] && echo "opened-scan: $what, run $try of 4; running it again" >> "$SUM"
  done
  return "$rc"
}
# A background step: from its start to the last write of its output file (or now, if there is none).
since_file() {
  local end; end="$(stat -c %Y "$2" 2>/dev/null)" || end="$(date +%s)"
  [ "$end" -lt "$1" ] && end="$1"
  echo "($(( end - $1 ))s)"
}
# Runs a step and writes its seconds to <outdir>/<name>.secs (the overlapped chain reports them later).
# Returns the step's own exit code.
timed() { local n="$1" t0 rc; shift; t0="$(date +%s)"; "$@"; rc=$?; echo $(( $(date +%s) - t0 )) > "$OUT/$n.secs"; return "$rc"; }
secs_of() { echo "($(cat "$OUT/$1.secs" 2>/dev/null || echo '?')s)"; }
# Memory: MemAvailable in MB (0 if unreadable, which falls back to serial).
mem_avail_mb() { awk '/^MemAvailable:/ { printf "%d", $2 / 1024; f = 1 } END { if (!f) print 0 }' /proc/meminfo 2>/dev/null; }
HEAD0="$(git rev-parse HEAD)"
echo "HEAD $HEAD0" > "$SUM"
[ "${NOLOCK_WARN:-0}" = 1 ] && echo "WARNING: TESTS_LOCK=none, test database not serialised" >> "$SUM"
echo "tier $TIER: $TIER_WHY" >> "$SUM"
echo "$GATE_LINE" >> "$SUM"
[ -s "$OUT/ruby_tests.err" ] && grep -E '^note:' "$OUT/ruby_tests.err" >> "$SUM"

# Shifted eventMappings alone (exit 3) warn; anything else that isn't clean is RED.
mapdrift_verdict() {
  case "$1" in
    0) ;;
    3) echo "WARNING mapdrift: eventMappings shifted (see mapdrift.txt; append new ones where you can)" >> "$SUM" ;;
    *) RED+=("mapdrift exit $1 (see mapdrift.txt)") ;;
  esac
}

# HEAD, tree and stray-file checks, then the verdict line; exits.
finish() {
  HEAD1="$(git rev-parse HEAD)"
  echo "HEAD after $HEAD1" >> "$SUM"
  [ "$HEAD1" != "$HEAD0" ] && RED+=("HEAD moved during the run")
  echo "git status:" >> "$SUM"
  DIRTY="$(git status --short | grep -vE '^\?\? (node_modules|\.bundle)/?$')"
  [ -n "$DIRTY" ] && echo "$DIRTY" >> "$SUM"
  [ -n "$DIRTY" ] && RED+=("git status not clean")
  STRAY="$(find scenarios -name '*.tmp-*' 2>/dev/null)"
  if [ -n "$STRAY" ]; then
    echo "stray temp files (a validator or test was killed mid-compile):" >> "$SUM"; echo "$STRAY" >> "$SUM"
    RED+=("stray *.tmp-* files")
  fi
  echo "wall $(since "$T_RUN0")" >> "$SUM"
  echo DONE >> "$SUM"
  if [ "${#RED[@]}" -gt 0 ]; then
    RC=1; VERDICT="RED: $(IFS=';'; echo "${RED[*]}" | sed 's/;/; /g')"
  elif [ "${#SKIPPED[@]}" -gt 0 ]; then
    RC=3; VERDICT="PARTIAL: skipped ${SKIPPED[*]}"
  else
    RC=0; VERDICT="GREEN"
  fi
  echo "$VERDICT" >> "$SUM"
  cat "$SUM"
  exit "$RC"
}

# JS test files through bin/test-js in their own temp dir; $1 names the step in the summary.
run_js_files() {
  local label="$1"; shift
  local t0; t0="$(date +%s)"
  JS_TMP="$(mktemp -d "${TRAIN_CHECK_TMP_BASE:-/tmp}/be-train-js.XXXXXX")"
  TMPDIR="$JS_TMP" bin/test-js "$@" > "$OUT/$label.txt" 2>&1; rc=$?
  echo "$label exit $rc: $(grep -E '^Files: ' "$OUT/$label.txt" | tail -1) $(since "$t0")" >> "$SUM"
  grep -E '^Failed: ' "$OUT/$label.txt" >> "$SUM" || true
  [ "$rc" -ne 0 ] && RED+=("$label exit $rc")
  rm -rf -- "$JS_TMP"; JS_TMP=""
}

# Dialogue-lint and validator ERROR counts from $OUT/v_*.txt. Shared by the full corpus and the
# ink tier's touched-scenario validators. Known validator ERRORs are reported; unknown ones fail.
# What counts as an error is in lib/validator-errors.sh, which pre-pr.sh uses too.
report_validator_errors() {
  local dl ke ue lib="$WT/tools/playtest/lib/validator-errors.sh"
  # shellcheck source=tools/playtest/lib/validator-errors.sh
  if ! . "$lib" || ! declare -F dialogue_lint_error_lines validator_known_error_lines validator_unknown_error_lines > /dev/null; then
    echo "validator ERROR lines: not counted, $lib did not load" >> "$SUM"
    RED+=("validator-errors.sh did not load")
    return
  fi
  local -a vfiles=("$OUT"/v_*.txt)
  if [ ! -e "${vfiles[0]}" ]; then
    echo "dialogue-lint ERROR lines: 0" >> "$SUM"
    echo "validator ERROR lines: known 0, unknown 0" >> "$SUM"
    RED+=("validator produced no output")
    return
  fi
  dl=$(dialogue_lint_error_lines "${vfiles[@]}" | wc -l)
  echo "dialogue-lint ERROR lines: $dl" >> "$SUM"
  [ "$dl" -ne 0 ] && RED+=("dialogue-lint ERROR lines $dl")
  ke=$(validator_known_error_lines "${vfiles[@]}" | wc -l)
  ue=$(validator_unknown_error_lines "${vfiles[@]}" | wc -l)
  echo "validator ERROR lines: known $ke, unknown $ue" >> "$SUM"
  [ "$ue" -ne 0 ] && RED+=("unknown validator ERROR lines $ue")
}

# ---- light, tts and docs tiers: only the checks those files can affect ----
if [ "$TIER" = light ] || [ "$TIER" = tts ] || [ "$TIER" = docs ]; then
  if grep -q '^tools/video/' <<< "$TIER_FILES"; then
    mapfile -t VIDEO_JS < <(ls test/js/video-*.test.mjs 2>/dev/null)
    if [ "${#VIDEO_JS[@]}" -gt 0 ]; then run_js_files video-js "${VIDEO_JS[@]}"; else echo "video-js: no test/js/video-*.test.mjs" >> "$SUM"; fi
  fi
  if [ "$TIER" = tts ] || { [ "$TIER" = docs ] && grep -q '^tts_cache/' <<< "$TIER_FILES"; }; then
    # Every test that names tts_cache, found afresh each run so a new one joins without an edit here.
    mapfile -t TTS_RB < <(grep -rlF tts_cache test --include='*_test.rb' | sort)
    mapfile -t TTS_JS < <(grep -rlF tts_cache test/js --include='*.test.mjs' | sort)
    if [ "${#TTS_RB[@]}" -gt 0 ]; then
      t0="$(date +%s)"
      RBENV_VERSION=2.7.8 BE_TEST_WORKERS=1 bin/rails test "${TTS_RB[@]}" > "$OUT/tts_rails.txt" 2>&1; rc=$?
      echo "tts-rails exit $rc (${#TTS_RB[@]} files): $(grep -E '^[0-9]+ runs, ' "$OUT/tts_rails.txt" | tail -1) $(since "$t0")" >> "$SUM"
      [ "$rc" -ne 0 ] && RED+=("tts-rails exit $rc")
    else
      echo "tts-rails FAILED: no test names tts_cache" >> "$SUM"; RED+=("tts-rails: no tests found")
    fi
    [ "${#TTS_JS[@]}" -gt 0 ] && run_js_files tts-js "${TTS_JS[@]}"
  fi
  if [ "$TIER" = docs ]; then
    # The tests that name each doc, found afresh each run; train-tier.sh has checked nothing else names it.
    read -ra NAMED <<< "${TIER_WHY##*named docs: }"
    DOC_RB=(); DOC_JS=()
    for d in "${NAMED[@]}"; do
      b="$(basename "$d")"
      mapfile -t -O "${#DOC_RB[@]}" DOC_RB < <(git grep -lF -e "$b" -- 'test/**/*_test.rb' 'test/*_test.rb')
      mapfile -t -O "${#DOC_JS[@]}" DOC_JS < <(git grep -lF -e "$b" -- 'test/js/*.test.mjs')
    done
    mapfile -t DOC_RB < <(printf '%s\n' "${DOC_RB[@]}" | sed '/^$/d' | sort -u)
    mapfile -t DOC_JS < <(printf '%s\n' "${DOC_JS[@]}" | sed '/^$/d' | sort -u)
    echo "docs-tests for ${NAMED[*]}: ${#DOC_RB[@]} Rails, ${#DOC_JS[@]} JS" >> "$SUM"
    if [ "${#DOC_RB[@]}" -gt 0 ]; then
      t0="$(date +%s)"
      RBENV_VERSION=2.7.8 BE_TEST_WORKERS=1 bin/rails test "${DOC_RB[@]}" > "$OUT/docs_rails.txt" 2>&1; rc=$?
      echo "docs-rails exit $rc (${#DOC_RB[@]} files): $(grep -E '^[0-9]+ runs, ' "$OUT/docs_rails.txt" | tail -1) $(since "$t0")" >> "$SUM"
      [ "$rc" -ne 0 ] && RED+=("docs-rails exit $rc")
    fi
    [ "${#DOC_JS[@]}" -gt 0 ] && run_js_files docs-js "${DOC_JS[@]}"
  fi
  finish
fi

# ---- ink tier: compile and lint the touched scenarios, then the tests that read ink ----
# Opened-scan is an IntegrationTest on the test database: it needs no live server, so it runs here.
if [ "$TIER" = ink ]; then
  INK_T0=$SECONDS
  INK_PAT='\bink\b|\.ink|/ink/|ink_'
  INK_IDS=()
  while IFS= read -r f; do
    [[ "$f" =~ ^scenarios/([^/]+)/ink/[^/]+\.(ink|json)$ ]] || continue
    INK_IDS+=("${BASH_REMATCH[1]}")
  done <<< "$TIER_FILES"
  if [ "${#INK_IDS[@]}" -gt 0 ]; then
    # A scenario whose source points into a touched scenario's ink/ folder uses that ink too (storyPath
    # across folders, e.g. test_m03_phase2_probe -> m03_ghost_in_the_machine/ink): check it as well.
    INK_TOUCHED=("${INK_IDS[@]}")
    for id in "${INK_TOUCHED[@]}"; do
      while IFS= read -r f; do
        [[ "$f" =~ ^scenarios/([^/]+)/scenario\.json\.erb$ ]] && INK_IDS+=("${BASH_REMATCH[1]}")
      done < <(git grep -lF "scenarios/$id/ink/" -- 'scenarios/*/scenario.json.erb' 2>/dev/null)
    done
    mapfile -t INK_IDS < <(printf '%s\n' "${INK_IDS[@]}" | sort -u)
  else
    echo "ink-validator FAILED: no scenario id in the diff" >> "$SUM"
    RED+=("ink-validator: no scenario id")
  fi

  if grep -q '^tools/video/' <<< "$TIER_FILES"; then
    mapfile -t VIDEO_JS < <(ls test/js/video-*.test.mjs 2>/dev/null)
    t0="$(date +%s)"
    if [ "${#VIDEO_JS[@]}" -gt 0 ]; then run_js_files video-js "${VIDEO_JS[@]}"; echo "video-js $(since "$t0")" >> "$SUM"
    else echo "video-js: no test/js/video-*.test.mjs $(since "$t0")" >> "$SUM"; fi
  fi

  # a. validator on each touched scenario (compiles its ink; --no-graph so dungeon_graph.* stay put)
  t0="$(date +%s)"
  : > "$OUT/ink_validator_fails.txt"
  ink_val_n=0
  for id in "${INK_IDS[@]}"; do
    f="scenarios/$id/scenario.json.erb"
    ink_val_n=$((ink_val_n + 1))
    if [ ! -f "$f" ]; then
      echo "FAIL $f (missing)" >> "$OUT/ink_validator_fails.txt"
      echo "missing $f" > "$OUT/v_$id.txt"
      continue
    fi
    LANG=C.UTF-8 "$TC_RUBY" scripts/validate_scenario.rb "$f" --no-graph > "$OUT/v_$id.txt" 2>&1 || echo "FAIL $f" >> "$OUT/ink_validator_fails.txt"
  done
  cf=0; [ -s "$OUT/ink_validator_fails.txt" ] && cf=$(wc -l < "$OUT/ink_validator_fails.txt")
  echo "ink-validator fails $cf of $ink_val_n $(since "$t0")" >> "$SUM"
  [ -s "$OUT/ink_validator_fails.txt" ] && sort "$OUT/ink_validator_fails.txt" >> "$SUM"
  [ "$cf" -ne 0 ] && RED+=("ink-validator fails $cf")

  # b. dialogue-lint and validator ERROR lines, counted as the full tier counts them
  t0="$(date +%s)"
  report_validator_errors
  echo "dialogue-lint and validator ERROR counts $(since "$t0")" >> "$SUM"

  # c. ink routes: those whose route file or route.js names a touched id or ink file (TO1). All of them
  #    when an ink folder has no scenario of its own (a kit other scenarios load without naming it),
  #    and when no id was found. run-ink-routes.sh runs a route that names no mission in any case.
  t0="$(date +%s)"
  ROUTE_KEYS=(); ROUTE_ALL=""
  for id in ${INK_IDS[@]+"${INK_IDS[@]}"}; do
    if [ -f "scenarios/$id/scenario.json.erb" ]; then ROUTE_KEYS+=("$id"); else ROUTE_ALL="no scenario of its own: $id"; fi
  done
  while IFS= read -r f; do
    [[ "$f" =~ ^scenarios/[^/]+/ink/([^/]+)\.(ink|json)$ ]] && ROUTE_KEYS+=("${BASH_REMATCH[1]}")
  done <<< "$TIER_FILES"
  [ "${#INK_IDS[@]}" -eq 0 ] && ROUTE_ALL="no scenario id"
  if [ -n "$ROUTE_ALL" ]; then
    echo "ink-routes: all routes ($ROUTE_ALL)" >> "$SUM"
    HEAVY_SLOT_SKIP=1 tools/run-ink-routes.sh "$WT" > "$OUT/ink_routes.txt" 2>&1
  else
    echo "ink-routes: routes naming ${INK_IDS[*]} or a changed ink file's stem (route.js FILES maps name stems)" >> "$SUM"
    HEAVY_SLOT_SKIP=1 tools/run-ink-routes.sh "$WT" --only "${ROUTE_KEYS[@]}" > "$OUT/ink_routes.txt" 2>&1
  fi
  rc=$?
  echo "$(grep -E '^ink-routes exit ' "$OUT/ink_routes.txt" | tail -1 || true) $(since "$t0")" >> "$SUM"
  grep -E '^  failing: ' "$OUT/ink_routes.txt" >> "$SUM" || true
  [ "$rc" -ne 0 ] && RED+=("ink-routes exit $rc (see ink_routes.txt)")

  # The tests that can read the touched ink, picked afresh each run (TO1): the tests
  # tools/playtest/scenario-tests.rb picks for the ids (tests that name an id, walk scenarios/, or reach
  # a helper that does), plus any test that names a changed ink file. An id that runtime code, a Rails
  # fixture or the dummy app names (train-tier.sh --runtime-ids) can have its ink read by a test that
  # never names it, so for those ids, and if the selector fails, the broad pick runs as well: every test
  # that mentions ink or names a touched id.
  OPENED_TEST=test/models/break_escape/payload_scan_opened_state_test.rb
  t0="$(date +%s)"
  INK_BROAD=""
  # Fail closed: if the runtime check cannot run, or a touched ink folder has no scenario of its own (a kit
  # such as _office_kit, whose ink other scenarios load without naming it), fall back to the broad pick too.
  if mapfile -t INK_RT_IDS < <(bash "$WT/tools/playtest/train-tier.sh" --runtime-ids ${INK_IDS[@]+"${INK_IDS[@]}"}; echo "rc=$?") && [ "${INK_RT_IDS[-1]}" = rc=0 ]; then
    unset 'INK_RT_IDS[-1]'
    [ "${#INK_RT_IDS[@]}" -gt 0 ] && INK_BROAD="runtime ids ${INK_RT_IDS[*]}"
  else
    INK_BROAD="runtime-id check failed (${INK_RT_IDS[-1]:-no output})"
  fi
  INK_KITS=()
  for id in ${INK_IDS[@]+"${INK_IDS[@]}"}; do [ -f "scenarios/$id/scenario.json.erb" ] || INK_KITS+=("$id"); done
  [ "${#INK_KITS[@]}" -gt 0 ] && INK_BROAD="${INK_BROAD:+$INK_BROAD; }no scenario of their own: ${INK_KITS[*]}"
  INK_SEL=()
  if [ "${#INK_IDS[@]}" -gt 0 ]; then
    if mapfile -t INK_SEL < <("$TC_RUBY" tools/playtest/scenario-tests.rb "${INK_IDS[@]}"; echo "rc=$?") && [ "${INK_SEL[-1]}" = rc=0 ]; then
      unset 'INK_SEL[-1]'
    else
      echo "ink-tests FAILED: tools/playtest/scenario-tests.rb ${INK_IDS[*]} (${INK_SEL[-1]:-no output})" >> "$SUM"
      RED+=("ink-tests selector failed"); INK_SEL=(); INK_BROAD="selector failed"
    fi
  fi
  collect_ink_tests() {
    local id f stem
    printf '%s\n' ${INK_SEL[@]+"${INK_SEL[@]}"}
    while IFS= read -r f; do
      [[ "$f" =~ ^scenarios/[^/]+/ink/([^/]+)\.(ink|json)$ ]] || continue
      stem="${BASH_REMATCH[1]}"
      grep -rlF -e "$stem.ink" -e "$stem.json" test --include='*_test.rb' --include='*.test.mjs'
    done <<< "$TIER_FILES"
    if [ -n "$INK_BROAD" ]; then
      grep -rlE "$INK_PAT" test --include='*_test.rb'; grep -lE "$INK_PAT" test/js/*.test.mjs
      for id in ${INK_IDS[@]+"${INK_IDS[@]}"}; do grep -rlF "$id" test --include='*_test.rb'; grep -lF "$id" test/js/*.test.mjs; done
    fi
  }
  mapfile -t INK_ALL < <(collect_ink_tests | sed '/^$/d' | sort -u)
  mapfile -t INK_RB < <(printf '%s\n' ${INK_ALL[@]+"${INK_ALL[@]}"} | grep -E '_test\.rb$' | grep -vxF "$OPENED_TEST")
  mapfile -t INK_JS < <(printf '%s\n' ${INK_ALL[@]+"${INK_ALL[@]}"} | grep -E '^test/js/.*\.test\.mjs$')
  echo "ink-tests for ${INK_IDS[*]}: ${#INK_RB[@]} Rails, ${#INK_JS[@]} JS, plus opened-scan; broad pick: ${INK_BROAD:-no} $(since "$t0")" >> "$SUM"

  # d. Rails tests
  t0="$(date +%s)"
  if [ "${TRAIN_CHECK_SKIP_RAILS:-0}" = 1 ]; then
    echo "ink-rails SKIPPED $(since "$t0")" >> "$SUM"; SKIPPED+=(ink-rails)
  else
    if [ "${#INK_RB[@]}" -gt 0 ]; then
      RBENV_VERSION=2.7.8 BE_TEST_WORKERS=1 bin/rails test "${INK_RB[@]}" > "$OUT/ink_rails.txt" 2>&1; rc=$?
      echo "ink-rails exit $rc (${#INK_RB[@]} files): $(grep -E '^[0-9]+ runs, ' "$OUT/ink_rails.txt" | tail -1) $(since "$t0")" >> "$SUM"
      [ "$rc" -ne 0 ] && RED+=("ink-rails exit $rc")
    else
      echo "ink-rails FAILED: no Rails test picked $(since "$t0")" >> "$SUM"
      RED+=("ink-rails: no tests found")
    fi
  fi

  # e. JS tests
  t0="$(date +%s)"
  if [ "${TRAIN_CHECK_SKIP_JS:-0}" = 1 ]; then
    echo "ink-js SKIPPED $(since "$t0")" >> "$SUM"; SKIPPED+=(ink-js)
  else
    if [ "${#INK_JS[@]}" -gt 0 ]; then
      run_js_files ink-js "${INK_JS[@]}"
      echo "ink-js ${#INK_JS[@]} files $(since "$t0")" >> "$SUM"
    else
      echo "ink-js FAILED: no JS test picked $(since "$t0")" >> "$SUM"
      RED+=("ink-js: no tests found")
    fi
  fi

  # f. opened-state scan: IntegrationTest, no live server
  t0="$(date +%s)"
  if [ "${TRAIN_CHECK_SKIP_RAILS:-0}" = 1 ]; then
    echo "opened-scan SKIPPED (rails skipped) $(since "$t0")" >> "$SUM"
  elif [ -f "$OPENED_TEST" ]; then
    run_opened_scan; rc=$?
    echo "opened-scan exit $rc: $(grep -E '^[0-9]+ runs, ' "$OUT/opened_scan.txt" | tail -1) $(since "$t0")" >> "$SUM"
    [ "$rc" -ne 0 ] && RED+=("opened-scan exit $rc")
    grep -qE ', [1-9][0-9]* skips' "$OUT/opened_scan.txt" && RED+=("opened-scan skipped tests")
  else
    echo "opened-scan FAILED: $OPENED_TEST is missing $(since "$t0")" >> "$SUM"
    RED+=("opened-scan test file missing")
  fi

  if grep -q '^tts_cache/' <<< "$TIER_FILES"; then
    t0="$(date +%s)"
    mapfile -t TTS_RB < <(grep -rlF tts_cache test --include='*_test.rb' | sort)
    mapfile -t TTS_JS < <(grep -rlF tts_cache test/js --include='*.test.mjs' | sort)
    if [ "${#TTS_RB[@]}" -gt 0 ]; then
      RBENV_VERSION=2.7.8 BE_TEST_WORKERS=1 bin/rails test "${TTS_RB[@]}" > "$OUT/tts_rails.txt" 2>&1; rc=$?
      echo "tts-rails exit $rc (${#TTS_RB[@]} files): $(grep -E '^[0-9]+ runs, ' "$OUT/tts_rails.txt" | tail -1) $(since "$t0")" >> "$SUM"
      [ "$rc" -ne 0 ] && RED+=("tts-rails exit $rc")
    else
      echo "tts-rails FAILED: no test names tts_cache $(since "$t0")" >> "$SUM"; RED+=("tts-rails: no tests found")
    fi
    if [ "${#TTS_JS[@]}" -gt 0 ]; then
      t0="$(date +%s)"
      run_js_files tts-js "${TTS_JS[@]}"
      echo "tts-js $(since "$t0")" >> "$SUM"
    fi
  fi

  echo "ink tier skipped: server boot, smoke games, shell-x, rubocop (no Ruby changed), validator corpus over other scenarios, mapdrift (eventMappings live in .erb), kit tests" >> "$SUM"
  echo "ink tier total $((SECONDS - INK_T0))s" >> "$SUM"
  finish
fi

# ---- scenario tier: validate the touched scenarios, then the tests that can read them ----
# train-tier.sh has sent to full any id that runtime code, a Rails fixture or the dummy app names, so no
# server or smoke game runs these scenarios; tools/playtest/scenario-tests.rb picks the tests that do.
if [ "$TIER" = scenario ]; then
  SC_T0=$SECONDS
  read -ra SC_IDS <<< "${TIER_WHY##*ids: }"
  if [ "${#SC_IDS[@]}" -eq 0 ]; then
    echo "scenario-validator FAILED: no scenario id in the tier line" >> "$SUM"
    RED+=("scenario-validator: no scenario id")
  fi

  if grep -q '^tools/video/' <<< "$TIER_FILES"; then
    mapfile -t VIDEO_JS < <(ls test/js/video-*.test.mjs 2>/dev/null)
    t0=$(date +%s)
    if [ "${#VIDEO_JS[@]}" -gt 0 ]; then run_js_files video-js "${VIDEO_JS[@]}"; echo "video-js $(since "$t0")" >> "$SUM"
    else echo "video-js: no test/js/video-*.test.mjs $(since "$t0")" >> "$SUM"; fi
  fi

  # Ink routes in the background beside the validator and the Rails tests (node processes, light on
  # memory). A route.js reads the scenario.json.erb of the mission its route names, so only the routes that
  # name a touched id (or a changed ink file) run (TO1); a route that names no mission runs in any case.
  SC_ROUTES_T0=$(date +%s)
  SC_ROUTE_ARGS=()
  if [ "${#SC_IDS[@]}" -gt 0 ]; then
    SC_ROUTE_ARGS=(--only "${SC_IDS[@]}")
    while IFS= read -r f; do
      [[ "$f" =~ ^scenarios/[^/]+/ink/([^/]+)\.(ink|json)$ ]] && SC_ROUTE_ARGS+=("${BASH_REMATCH[1]}")
    done <<< "$TIER_FILES"
    echo "ink-routes: routes naming ${SC_IDS[*]}" >> "$SUM"
  else
    echo "ink-routes: all routes (no scenario id)" >> "$SUM"
  fi
  ( HEAVY_SLOT_SKIP=1 tools/run-ink-routes.sh "$WT" ${SC_ROUTE_ARGS[@]+"${SC_ROUTE_ARGS[@]}"} > "$OUT/ink_routes.txt" 2>&1; echo $? > "$OUT/ink_routes.rc" ) &
  SC_ROUTES_PID=$!

  # a. validator on each touched scenario (--no-graph so dungeon_graph.* stay put)
  t0=$(date +%s)
  : > "$OUT/scenario_validator_fails.txt"
  for id in "${SC_IDS[@]}"; do
    f="scenarios/$id/scenario.json.erb"
    LANG=C.UTF-8 "$TC_RUBY" scripts/validate_scenario.rb "$f" --no-graph > "$OUT/v_$id.txt" 2>&1 || echo "FAIL $f" >> "$OUT/scenario_validator_fails.txt"
  done
  cf=0; [ -s "$OUT/scenario_validator_fails.txt" ] && cf=$(wc -l < "$OUT/scenario_validator_fails.txt")
  echo "scenario-validator fails $cf of ${#SC_IDS[@]} $(since "$t0")" >> "$SUM"
  [ -s "$OUT/scenario_validator_fails.txt" ] && sort "$OUT/scenario_validator_fails.txt" >> "$SUM"
  [ "$cf" -ne 0 ] && RED+=("scenario-validator fails $cf")
  report_validator_errors

  # b. mapdrift: compares only the changed scenario.json.erb files against the base
  t0=$(date +%s)
  MAPDRIFT_STRICT=1 LANG=C.UTF-8 "$TC_RUBY" tools/check_mapping_index_drift.rb "${MAPDRIFT_BASE:-main}" > "$OUT/mapdrift.txt" 2>&1; rc=$?
  echo "mapdrift exit $rc: $(tail -1 "$OUT/mapdrift.txt") $(since "$t0")" >> "$SUM"
  mapdrift_verdict "$rc"

  # c. the tests that can read these scenarios, picked afresh each run
  t0=$(date +%s)
  OPENED_TEST=test/models/break_escape/payload_scan_opened_state_test.rb
  if mapfile -t SC_TESTS < <("$TC_RUBY" tools/playtest/scenario-tests.rb "${SC_IDS[@]}"; echo "rc=$?") && [ "${SC_TESTS[-1]}" = rc=0 ]; then
    unset 'SC_TESTS[-1]'
  else
    echo "scenario-tests FAILED: tools/playtest/scenario-tests.rb ${SC_IDS[*]} (${SC_TESTS[-1]:-no output})" >> "$SUM"
    RED+=("scenario-tests selector failed"); SC_TESTS=()
  fi
  mapfile -t SC_RB < <(printf '%s\n' "${SC_TESTS[@]}" | grep -E '_test\.rb$' | grep -vxF "$OPENED_TEST")
  mapfile -t SC_JS < <(printf '%s\n' "${SC_TESTS[@]}" | grep -E '\.test\.mjs$')
  echo "scenario-tests for ${SC_IDS[*]}: ${#SC_RB[@]} Rails, ${#SC_JS[@]} JS, plus opened-scan $(since "$t0")" >> "$SUM"

  t0=$(date +%s)
  if [ "${TRAIN_CHECK_SKIP_RAILS:-0}" = 1 ]; then
    echo "scenario-rails SKIPPED $(since "$t0")" >> "$SUM"; SKIPPED+=(scenario-rails)
  elif [ "${#SC_RB[@]}" -gt 0 ]; then
    RBENV_VERSION=2.7.8 BE_TEST_WORKERS="${TRAIN_CHECK_RAILS_WORKERS:-}" bin/rails test "${SC_RB[@]}" > "$OUT/scenario_rails.txt" 2>&1; rc=$?
    echo "scenario-rails exit $rc (${#SC_RB[@]} files): $(grep -E '^[0-9]+ runs, ' "$OUT/scenario_rails.txt" | tail -1) $(since "$t0")" >> "$SUM"
    [ "$rc" -ne 0 ] && RED+=("scenario-rails exit $rc")
  else
    echo "scenario-rails FAILED: no Rails test picked $(since "$t0")" >> "$SUM"; RED+=("scenario-rails: no tests found")
  fi

  # d. opened-state scan: env-gated, so run on its own with the gate open; any skip is a failure
  t0=$(date +%s)
  if [ "${TRAIN_CHECK_SKIP_RAILS:-0}" = 1 ]; then
    echo "opened-scan SKIPPED (rails skipped) $(since "$t0")" >> "$SUM"
  elif [ -f "$OPENED_TEST" ]; then
    run_opened_scan; rc=$?
    echo "opened-scan exit $rc: $(grep -E '^[0-9]+ runs, ' "$OUT/opened_scan.txt" | tail -1) $(since "$t0")" >> "$SUM"
    [ "$rc" -ne 0 ] && RED+=("opened-scan exit $rc")
    grep -qE ', [1-9][0-9]* skips' "$OUT/opened_scan.txt" && RED+=("opened-scan skipped tests")
  else
    echo "opened-scan FAILED: $OPENED_TEST is missing $(since "$t0")" >> "$SUM"; RED+=("opened-scan test file missing")
  fi

  # e. JS tests
  t0=$(date +%s)
  if [ "${TRAIN_CHECK_SKIP_JS:-0}" = 1 ]; then
    echo "scenario-js SKIPPED $(since "$t0")" >> "$SUM"; SKIPPED+=(scenario-js)
  elif [ "${#SC_JS[@]}" -gt 0 ]; then
    run_js_files scenario-js -j "${TRAIN_CHECK_JS_JOBS:-8}" "${SC_JS[@]}"
  else
    echo "scenario-js FAILED: no JS test picked $(since "$t0")" >> "$SUM"; RED+=("scenario-js: no tests found")
  fi

  # f. ink routes, started at the top
  wait "$SC_ROUTES_PID"
  rc="$(cat "$OUT/ink_routes.rc" 2>/dev/null || echo 99)"
  echo "$(grep -E '^ink-routes exit ' "$OUT/ink_routes.txt" | tail -1 || true) $(since "$SC_ROUTES_T0") beside the steps above" >> "$SUM"
  grep -E '^  failing: ' "$OUT/ink_routes.txt" >> "$SUM" || true
  [ "$rc" -ne 0 ] && RED+=("ink-routes exit $rc (see ink_routes.txt)")

  if grep -q '^tts_cache/' <<< "$TIER_FILES"; then
    t0=$(date +%s)
    mapfile -t TTS_RB < <(grep -rlF tts_cache test --include='*_test.rb' | sort)
    mapfile -t TTS_JS < <(grep -rlF tts_cache test/js --include='*.test.mjs' | sort)
    if [ "${#TTS_RB[@]}" -gt 0 ]; then
      RBENV_VERSION=2.7.8 BE_TEST_WORKERS=1 bin/rails test "${TTS_RB[@]}" > "$OUT/tts_rails.txt" 2>&1; rc=$?
      echo "tts-rails exit $rc (${#TTS_RB[@]} files): $(grep -E '^[0-9]+ runs, ' "$OUT/tts_rails.txt" | tail -1) $(since "$t0")" >> "$SUM"
      [ "$rc" -ne 0 ] && RED+=("tts-rails exit $rc")
    else
      echo "tts-rails FAILED: no test names tts_cache $(since "$t0")" >> "$SUM"; RED+=("tts-rails: no tests found")
    fi
    if [ "${#TTS_JS[@]}" -gt 0 ]; then
      t0=$(date +%s)
      run_js_files tts-js "${TTS_JS[@]}"
      echo "tts-js $(since "$t0")" >> "$SUM"
    fi
  fi

  echo "scenario tier skipped: server boot, smoke games (no smoke id can reach this tier), shell-x, rubocop (no Ruby changed), validator corpus over other scenarios, Rails and JS tests that cannot read these scenarios, kit tests" >> "$SUM"
  echo "scenario tier total $((SECONDS - SC_T0))s" >> "$SUM"
  finish
fi

# ---- keyless server on <port> ----
if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:${PORT}/"; then
  echo "SETUP: something already answers on :${PORT}; pick a free port" | tee -a "$SUM" >&2
  exit 2
fi
T_SERVER="$(date +%s)"
rm -f "tmp/pids/server-${PORT}.pid"
mkdir -p tmp/pids
env -u GEMINI_API_KEY -u GOOGLE_API_KEY -u GOOGLE_GENERATIVE_AI_API_KEY RBENV_VERSION=2.7.8 BREAK_ESCAPE_STANDALONE=true \
  bundle exec rails server -b 127.0.0.1 -p "$PORT" -P "tmp/pids/server-${PORT}.pid" > "$OUT/server.log" 2>&1 &
SERVER_PID=$!
up=0
for _ in $(seq 1 120); do
  kill -0 "$SERVER_PID" 2>/dev/null || break
  if curl -s -o /dev/null --max-time 3 "http://127.0.0.1:${PORT}/"; then up=1; break; fi
  sleep 1
done
if [ "$up" -ne 1 ]; then echo "server FAILED to start on :${PORT} (see server.log)" | tee -a "$SUM" >&2; echo "RED: server did not start" >> "$SUM"; exit 1; fi
echo "server pid $SERVER_PID on :${PORT} $(since "$T_SERVER")" >> "$SUM"

# ---- games ----
T_GAMES="$(date +%s)"
for m in m01_first_contact sis01_healthcare sis02_energy; do
  PLAYTEST_PORT="$PORT" RBENV_VERSION=2.7.8 BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/new-game.rb "$m" > "$OUT/newgame_$m.txt" 2>&1
  GAME[$m]="$(sed -n 's/^GAME_ID=//p' "$OUT/newgame_$m.txt" | head -1)"
  if [ -z "${GAME[$m]}" ]; then echo "new-game FAILED for $m (see newgame_$m.txt)" >> "$SUM"; RED+=("new-game $m"); fi
done
echo "games m01=${GAME[m01_first_contact]:-none} sis01=${GAME[sis01_healthcare]:-none} sis02=${GAME[sis02_energy]:-none} $(since "$T_GAMES")" >> "$SUM"

# ---- 0. shell X check, once, beside the Rails suite ----
SHELLX_PID=""
# Shell X guards the minigame shell's close X, so it runs only when the train touches the shell's files.
SHELLX_PATHS='^(public/break_escape/(css|js/minigames|js/ui|assets/ui)/|app/views/|tools/playtest/shell-x-check\.mjs$|test/js/shell-x-check\.test\.mjs$)'
SHELLX_NEEDED=1
case "${SHELL_X:-auto}" in
  always) SHELLX_WHY="SHELL_X=always" ;;
  never) SHELLX_NEEDED=0; SHELLX_WHY="SHELL_X=never" ;;
  *)
    SHELLX_HITS="$(printf '%s\n' "$TIER_FILES" | grep -cE "$SHELLX_PATHS")"
    # No changed-file list (an unresolvable base) means we cannot tell, so run it.
    if [ -z "$TIER_FILES" ]; then SHELLX_WHY="no changed-file list against $TIER_BASE, running to be safe"
    elif [ "${SHELLX_HITS:-0}" -gt 0 ]; then SHELLX_WHY="$SHELLX_HITS UI file(s) changed against $TIER_BASE"
    else SHELLX_NEEDED=0; SHELLX_WHY="no UI file changed against $TIER_BASE"; fi ;;
esac
# The ruby tier holds only app/ and config/ Ruby outside app/views, so no UI file is in it.
if [ "$TIER" = ruby ] && [ "${SHELL_X:-auto}" != always ]; then SHELLX_NEEDED=0; SHELLX_WHY="ruby tier, no UI file in the train"; fi
if [ "$SHELLX_NEEDED" = 1 ] && [ "${TRAIN_CHECK_SKIP_JS:-0}" != 1 ] && [ -n "${GAME[m01_first_contact]:-}" ]; then
  T_SHELLX="$(date +%s)"
  rm -f "$OUT/shellx.done"
  # shellx.done marks the end for a smoke run started beside JS: both drive the m01 game, so smoke waits.
  { node "$TOOLS/shell-x-check.mjs" --port "$PORT" --game "${GAME[m01_first_contact]}" > "$OUT/shellx.txt" 2>&1
    _rc=$?; : > "$OUT/shellx.done"; exit "$_rc"; } &
  SHELLX_PID=$!
fi

# ---- 0b. rubocop (the CI lint job), beside the Rails suite ----
T_RUBOCOP="$(date +%s)"
RBENV_VERSION=2.7.8 bin/rubocop --format simple > "$OUT/rubocop.txt" 2>&1 &
RUBOCOP_PID=$!

# ---- 1. Rails, before the JS step or beside it ----
# The JS suite never opens the test database (CI's node job has none; the test/js files that name bin/rails
# stub it), so by default the Rails suite runs in the background beside step 2 and the smoke step 3 runs beside
# step 2 as well, on the server and games already up. The opened-state scan still starts only when the Rails
# suite has finished: it is the only other test-database user. Each step keeps its own summary line and its
# own RED, reported in the same order as before. TRAIN_CHECK_RAILS_BESIDE_JS=0 runs Rails before JS again,
# TRAIN_CHECK_SMOKE_BESIDE_JS=0 runs smoke after JS again, and TRAIN_CHECK_OVERLAP=0 does both (as well as
# the corpus chain); so does MemAvailable under TRAIN_CHECK_OVERLAP_MIN_MB. The summary's "order:" line says which.
OPENED_PID=""; RAILS_PID=""; SMOKE_PID=""
OPENED_TEST=test/models/break_escape/payload_scan_opened_state_test.rb
RAILS_BESIDE=0; SMOKE_BESIDE=0
if [ "${TRAIN_CHECK_SKIP_JS:-0}" != 1 ]; then
  ORDER_AVAIL="$(mem_avail_mb)"; ORDER_MIN="${TRAIN_CHECK_OVERLAP_MIN_MB:-6144}"
  if [ "${TRAIN_CHECK_OVERLAP:-1}" = 0 ]; then ORDER_WHY="TRAIN_CHECK_OVERLAP=0"
  elif [ "$ORDER_AVAIL" -lt "$ORDER_MIN" ]; then ORDER_WHY="MemAvailable ${ORDER_AVAIL} MB is under ${ORDER_MIN} MB"
  else
    ORDER_WHY="MemAvailable ${ORDER_AVAIL} MB, floor ${ORDER_MIN} MB"
    # Rails' workers beside bin/test-js need more room than the chain and smoke do.
    ORDER_RAILS_MIN="${TRAIN_CHECK_RAILS_BESIDE_MIN_MB:-16384}"
    if [ "${TRAIN_CHECK_SKIP_RAILS:-0}" != 1 ] && [ "${TRAIN_CHECK_RAILS_BESIDE_JS:-1}" != 0 ]; then
      if [ "$ORDER_AVAIL" -ge "$ORDER_RAILS_MIN" ]; then RAILS_BESIDE=1
      else ORDER_WHY="$ORDER_WHY; Rails beside JS needs ${ORDER_RAILS_MIN} MB"; fi
    fi
    [ "${TRAIN_CHECK_SMOKE_BESIDE_JS:-1}" != 0 ] && SMOKE_BESIDE=1
  fi
  if [ "$RAILS_BESIDE" = 1 ]; then ORDER_LINE="rails beside js, opened-scan after rails"; else ORDER_LINE="rails before js"; fi
  if [ "$SMOKE_BESIDE" = 1 ] && [ -n "$SHELLX_PID" ]; then ORDER_LINE="$ORDER_LINE; smoke beside js, after shell-x"
  elif [ "$SMOKE_BESIDE" = 1 ]; then ORDER_LINE="$ORDER_LINE; smoke beside js"; else ORDER_LINE="$ORDER_LINE; smoke after js"; fi
  echo "order: $ORDER_LINE ($ORDER_WHY)" >> "$SUM"
fi
# Parallel workers on break_escape_test-<n> (test/test_helper.rb guards the names); 1 runs it in one process.
# Verbose, so every test prints "Class#test = <s> s = <result>"; rails_timings.tsv sums those per file.
run_rails_suite() {
  RBENV_VERSION=2.7.8 BE_TEST_WORKERS="${TRAIN_CHECK_RAILS_WORKERS:-}" bin/rails test -v > "$OUT/rails.txt" 2>&1
}
# $1 the suite's exit code; its seconds are in rails.secs.
report_rails() {
  echo "rails exit $1: $(grep -E '^[0-9]+ runs, ' "$OUT/rails.txt" | tail -1) $(secs_of rails)" >> "$SUM"
  bash "$TOOLS/rails-timings.sh" "$OUT/rails.txt" > "$OUT/rails_timings.tsv" 2>/dev/null || true
  if [ "$1" -ne 0 ]; then RED+=("rails exit $1")
  elif ! grep -qE '^[0-9]+ runs, ' "$OUT/rails.txt"; then RED+=("rails exit 0 with no runs line")
  fi
}
# Beside JS: Rails, then the opened-state scan, in one background job. Each writes its exit code to a file;
# a missing file (the job died) reads as exit 99, so it fails closed.
start_rails_beside() {
  rm -f "$OUT/rails.rc" "$OUT/rails.secs" "$OUT/opened_scan.rc" "$OUT/opened_scan.t0"
  (
    timed rails run_rails_suite; echo "$?" > "$OUT/rails.rc.tmp" && mv "$OUT/rails.rc.tmp" "$OUT/rails.rc"
    if [ -f "$OPENED_TEST" ]; then
      date +%s > "$OUT/opened_scan.t0"
      run_opened_scan; echo "$?" > "$OUT/opened_scan.rc"
    fi
  ) &
  RAILS_PID=$!
}
# Waits for the Rails suite only (not the opened-state scan after it), then reports it.
join_rails() {
  while [ ! -f "$OUT/rails.rc" ] && kill -0 "$RAILS_PID" 2>/dev/null; do sleep 1; done
  report_rails "$(cat "$OUT/rails.rc" 2>/dev/null || echo 99)"
}

if [ "${TRAIN_CHECK_SKIP_RAILS:-0}" = 1 ]; then
  echo "rails SKIPPED" >> "$SUM"; SKIPPED+=(rails)
elif [ "$RAILS_BESIDE" = 0 ]; then
  timed rails run_rails_suite; report_rails "$?"
  # ---- 1b. opened-state payload scan, in the background beside steps 2 and 3 ----
  if [ -f "$OPENED_TEST" ]; then
    T_OPENED="$(date +%s)"
    run_opened_scan &
    OPENED_PID=$!
  fi
fi

# ---- steps 4, 4b, 4c: run (files only; results are reported further down, in the original order) ----
# The scenarios the corpus step runs: the one list both run_corpus and corpus_complete use.
corpus_scenarios() { ls scenarios/*/scenario.json.erb; }
run_corpus() {
  rm -f "$OUT/corpus_fails.txt"
  # $OUT travels as $2, never spliced into the command string.
  corpus_scenarios | xargs -P 3 -I{} bash -c '
    f="$1"; out="$2"; d=$(basename "$(dirname "$f")")
    LANG=C.UTF-8 "$TC_RUBY" scripts/validate_scenario.rb "$f" --no-graph > "$out/v_$d.txt" 2>&1 || echo "FAIL $f" >> "$out/corpus_fails.txt"
  ' _ {} "$OUT"
}
run_mapdrift() {
  MAPDRIFT_STRICT=1 LANG=C.UTF-8 "$TC_RUBY" tools/check_mapping_index_drift.rb "${MAPDRIFT_BASE:-main}" > "$OUT/mapdrift.txt" 2>&1
  echo $? > "$OUT/mapdrift.rc"
}
run_ink_routes() {
  HEAVY_SLOT_SKIP=1 tools/run-ink-routes.sh "$WT" > "$OUT/ink_routes.txt" 2>&1
  echo $? > "$OUT/ink_routes.rc"
}
# Starts the background chain beside the JS step unless memory is low or overlap is switched off.
CHAIN_PID=""; OVERLAP=0
start_chain_if_safe() {
  [ "${TRAIN_CHECK_SKIP_CORPUS:-0}" = 1 ] && return 0
  local avail min; avail="$(mem_avail_mb)"; min="${TRAIN_CHECK_OVERLAP_MIN_MB:-6144}"
  if [ "${TRAIN_CHECK_OVERLAP:-1}" = 0 ]; then
    echo "overlap: serial (TRAIN_CHECK_OVERLAP=0; MemAvailable ${avail} MB)" >> "$SUM"; return 0
  fi
  if [ "$avail" -lt "$min" ]; then
    echo "overlap: serial (MemAvailable ${avail} MB is under ${min} MB)" >> "$SUM"; return 0
  fi
  echo "overlap: corpus, mapdrift and ink-routes run beside js (MemAvailable ${avail} MB, floor ${min} MB)" >> "$SUM"
  rm -f "$OUT/mapdrift.rc" "$OUT/ink_routes.rc"
  ( timed corpus run_corpus; timed mapdrift run_mapdrift; timed ink_routes run_ink_routes ) &
  CHAIN_PID=$!; OVERLAP=1
}
# A step's files were not produced if the chain died: wait, then the reporting below reads the files as usual.
join_chain() { if [ "$OVERLAP" = 1 ]; then wait "$CHAIN_PID" 2>/dev/null; CHAIN_PID=""; fi; }

# ---- 3, started early: smoke beside the JS step (results are reported at step 3) ----
SMOKE_ARGS=()
for m in m01_first_contact sis01_healthcare sis02_energy; do [ -n "${GAME[$m]:-}" ] && SMOKE_ARGS+=(--game "${GAME[$m]}"); done
# Smoke and shell-x both drive the m01 game, so when shell-x is running smoke waits for its shellx.done
# (or for the job to end) before it starts; smoke.t0 records the real start for the summary's timing.
start_smoke_beside() {
  [ "${#SMOKE_ARGS[@]}" -gt 0 ] || return 0
  rm -f "$OUT/smoke.t0"
  (
    if [ -n "$SHELLX_PID" ]; then
      while [ ! -e "$OUT/shellx.done" ] && kill -0 "$SHELLX_PID" 2>/dev/null; do sleep 1; done
    fi
    date +%s > "$OUT/smoke.t0"
    exec node "$TOOLS/train-smoke.mjs" --port "$PORT" "${SMOKE_ARGS[@]}" > "$OUT/smoke.txt" 2>&1
  ) &
  SMOKE_PID=$!
}

# ---- 2. JS ----
# The ruby tier runs only the JS tests scenario-tests.rb --ruby picked (RUBY_JS), and not the corpus chain;
# otherwise it is the full JS step, with Rails and smoke beside it in the same way.
if [ "${TRAIN_CHECK_SKIP_JS:-0}" = 1 ]; then
  echo "js SKIPPED" >> "$SUM"; SKIPPED+=(js)
  start_chain_if_safe
else
  # Own temp dir: a shared /tmp clean-up removed bin/test-js's mktemp folder mid-run (T237, exit 143).
  # It must sit in plain /tmp, not under $OUT: disk-clean.sh refuses roots inside a Claude scratchpad or under $HOME,
  # so disk-clean.test.mjs fails when OUT is in either. Removed on exit (trap), path recorded in the summary.
  JS_TMP="$(mktemp -d "${TRAIN_CHECK_TMP_BASE:-/tmp}/be-train-js.XXXXXX")"
  echo "js tmpdir: $JS_TMP" >> "$SUM"
  [ "$RAILS_BESIDE" = 1 ] && start_rails_beside
  [ "$SMOKE_BESIDE" = 1 ] && start_smoke_beside
  # An empty ruby pick has already gone full, so the ruby tier always names its files here.
  JS_FILES=()
  if [ "$TIER" = ruby ]; then JS_FILES=("${RUBY_JS[@]}"); else start_chain_if_safe; fi
  rm -f "$OUT/js.secs"; t0="$(date +%s)"
  TMPDIR="$JS_TMP" TEST_JS_TIMINGS="$OUT/js_timings.tsv" MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j "${TRAIN_CHECK_JS_JOBS:-8}" ${JS_FILES[@]+"${JS_FILES[@]}"} > "$OUT/js.txt" 2>&1; js_rc=$?
  echo $(( $(date +%s) - t0 )) > "$OUT/js.secs"
  # The Rails line keeps its place before the JS line.
  [ "$RAILS_BESIDE" = 1 ] && join_rails
  echo "js exit $js_rc: $(grep -E '^Files: ' "$OUT/js.txt" | tail -1) $(secs_of js)" >> "$SUM"
  grep -E '^Failed: ' "$OUT/js.txt" >> "$SUM" || true
  [ "$js_rc" -ne 0 ] && RED+=("js exit $js_rc")
fi

# ---- shell X result (started at step 0) ----
if [ "${TRAIN_CHECK_SKIP_JS:-0}" = 1 ]; then
  echo "shell-x SKIPPED" >> "$SUM"
elif [ "$SHELLX_NEEDED" = 0 ]; then
  echo "shell-x not needed: $SHELLX_WHY" >> "$SUM"
elif [ -n "$SHELLX_PID" ]; then
  wait "$SHELLX_PID"; rc=$?
  echo "shell-x exit $rc ($SHELLX_WHY): $(grep -E '^SHELL-X-CHECK ' "$OUT/shellx.txt" | tail -1) $(since_file "$T_SHELLX" "$OUT/shellx.txt")" >> "$SUM"
  [ "$rc" -ne 0 ] && RED+=("shell-x exit $rc")
else
  echo "shell-x FAILED: no m01 game" >> "$SUM"; RED+=("shell-x: no m01 game")
fi

# ---- rubocop result (started at step 0b) ----
wait "$RUBOCOP_PID"; rc=$?
echo "rubocop exit $rc: $(grep -E 'files? inspected' "$OUT/rubocop.txt" | tail -1) $(since_file "$T_RUBOCOP" "$OUT/rubocop.txt")" >> "$SUM"
[ "$rc" -ne 0 ] && RED+=("rubocop exit $rc (see rubocop.txt; bin/rubocop -a fixes safe layout offences)")

# ---- 3. smoke (already running when it started beside JS) ----
if [ "${#SMOKE_ARGS[@]}" -gt 0 ]; then
  if [ -n "$SMOKE_PID" ]; then
    wait "$SMOKE_PID"; rc=$?; SMOKE_PID=""
    T_SMOKE="$(cat "$OUT/smoke.t0" 2>/dev/null || date +%s)"
  else
    T_SMOKE="$(date +%s)"
    node "$TOOLS/train-smoke.mjs" --port "$PORT" "${SMOKE_ARGS[@]}" > "$OUT/smoke.txt" 2>&1; rc=$?
  fi
  echo "smoke exit $rc: $(grep -E '^TRAIN-SMOKE ' "$OUT/smoke.txt" | tail -1) $(since_file "$T_SMOKE" "$OUT/smoke.txt")" >> "$SUM"
  grep -E '^SMOKE .* FAIL' "$OUT/smoke.txt" >> "$SUM" || true
  [ "$rc" -ne 0 ] && RED+=("smoke exit $rc")
else
  echo "smoke FAILED: no games to boot" >> "$SUM"; RED+=("smoke: no games")
fi

# ---- opened-state scan result (started at step 1b, or after Rails in the background job) ----
OPENED_NOSTART=""
if [ -n "$RAILS_PID" ]; then
  wait "$RAILS_PID" 2>/dev/null; RAILS_PID=""
  if [ -f "$OUT/opened_scan.t0" ]; then
    T_OPENED="$(cat "$OUT/opened_scan.t0")"; OPENED_PID=beside
  elif [ -f "$OPENED_TEST" ]; then
    OPENED_NOSTART=1
  fi
fi
if [ -n "$OPENED_NOSTART" ]; then
  echo "opened-scan FAILED: did not start (the background Rails job ended early)" >> "$SUM"; RED+=("opened-scan did not start")
elif [ -n "$OPENED_PID" ]; then
  if [ "$OPENED_PID" = beside ]; then rc="$(cat "$OUT/opened_scan.rc" 2>/dev/null || echo 99)"; else wait "$OPENED_PID"; rc=$?; fi
  OPENED_PID=""
  echo "opened-scan exit $rc: $(grep -E '^[0-9]+ runs, ' "$OUT/opened_scan.txt" | tail -1) $(since_file "$T_OPENED" "$OUT/opened_scan.txt")" >> "$SUM"
  [ "$rc" -ne 0 ] && RED+=("opened-scan exit $rc")
  grep -qE ', [1-9][0-9]* skips' "$OUT/opened_scan.txt" && RED+=("opened-scan skipped tests")
elif [ "${TRAIN_CHECK_SKIP_RAILS:-0}" = 1 ]; then
  echo "opened-scan SKIPPED (rails skipped)" >> "$SUM"
else
  echo "opened-scan FAILED: $OPENED_TEST is missing" >> "$SUM"; RED+=("opened-scan test file missing")
fi

# Completeness: if xargs or its subshell dies part way, unrun scenarios write no FAIL line. A scenario
# counts as validated only when its v_<dir>.txt holds the validator's closing "Result:" line. Y is the
# corpus_scenarios list the step ran (it has no skip list). Appends to $SUM and RED.
corpus_complete() {
  local out="$1" f d total=0 done_n=0
  while IFS= read -r f; do
    d=$(basename "$(dirname "$f")"); total=$((total + 1))
    grep -q '^Result:' "$out/v_$d.txt" 2>/dev/null && done_n=$((done_n + 1))
  done < <(corpus_scenarios)
  if [ "$done_n" -ne "$total" ]; then
    local msg="corpus incomplete: $done_n of $total scenarios validated (possible infra failure, e.g. OOM; re-run before blaming the PR)"
    echo "$msg" >> "$SUM"; RED+=("$msg")
  fi
}

# ---- 4. validator corpus (three at a time; ran beside JS when overlap is on) ----
if [ "$TIER" = ruby ]; then
  echo "ruby tier skipped: the JS tests it did not pick, shell-x, validator corpus, mapdrift and ink-routes (no scenario, ink, engine JS or validator file is in the train)" >> "$SUM"
elif [ "${TRAIN_CHECK_SKIP_CORPUS:-0}" = 1 ]; then
  echo "corpus SKIPPED" >> "$SUM"; SKIPPED+=(corpus)
else
  if [ "$OVERLAP" = 1 ]; then join_chain; else timed corpus run_corpus; fi
  cf=0; [ -f "$OUT/corpus_fails.txt" ] && cf=$(wc -l < "$OUT/corpus_fails.txt")
  echo "corpus fails $cf of $(ls scenarios/*/scenario.json.erb | wc -l) $(secs_of corpus)" >> "$SUM"
  [ -f "$OUT/corpus_fails.txt" ] && sort "$OUT/corpus_fails.txt" >> "$SUM"
  [ "$cf" -ne 0 ] && RED+=("corpus fails $cf")
  corpus_complete "$OUT"
  report_validator_errors
fi

# ---- 4b. eventMappings index drift against the train base (main) ----
# Once-only records are keyed npc:pattern:handlerIndex, but a saved game keeps the scenario it was
# created with, so a shifted mapping only warns (see the tool's header). Appends and content edits pass.
if [ "$TIER" = ruby ]; then
  :
elif [ "${TRAIN_CHECK_SKIP_CORPUS:-0}" = 1 ]; then
  echo "mapdrift SKIPPED" >> "$SUM"; SKIPPED+=(mapdrift)
else
  if [ "$OVERLAP" = 1 ]; then rc="$(cat "$OUT/mapdrift.rc" 2>/dev/null || echo 99)"; else timed mapdrift run_mapdrift; rc="$(cat "$OUT/mapdrift.rc" 2>/dev/null || echo 99)"; fi
  echo "mapdrift exit $rc: $(tail -1 "$OUT/mapdrift.txt" 2>/dev/null) $(secs_of mapdrift)" >> "$SUM"
  mapdrift_verdict "$rc"
fi

# ---- 4c. ink route pins (scripts/ink_runtime_check/m*_routes) ----
if [ "$TIER" = ruby ]; then
  :
elif [ "${TRAIN_CHECK_SKIP_CORPUS:-0}" = 1 ]; then
  echo "ink-routes SKIPPED" >> "$SUM"; SKIPPED+=(ink-routes)
else
  if [ "$OVERLAP" != 1 ]; then timed ink_routes run_ink_routes; fi
  rc="$(cat "$OUT/ink_routes.rc" 2>/dev/null || echo 99)"
  echo "$(grep -E '^ink-routes exit ' "$OUT/ink_routes.txt" | tail -1 || true) $(secs_of ink_routes)" >> "$SUM"
  grep -E '^  failing: ' "$OUT/ink_routes.txt" >> "$SUM" || true
  [ "$rc" -ne 0 ] && RED+=("ink-routes exit $rc (see ink_routes.txt)")
fi

# ---- 4d. awareness office-kit tests (ledgers, kit apply, twin byte-compare) ----
# A kit content edit that skips the ledger refresh or hand-edits a generated twin fails here.
if [ "${TRAIN_CHECK_SKIP_CORPUS:-0}" = 1 ]; then
  echo "kit-tests SKIPPED" >> "$SUM"; SKIPPED+=(kit-tests)
else
  KIT_DIR=planning_notes/phishing_and_social_engineering/awareness
  t0="$(date +%s)"
  : > "$OUT/kit_tests.txt"; kit_fail=()
  for t in test_kit_ledger test_office_kit test_proof5; do
    echo "== $t" >> "$OUT/kit_tests.txt"
    (cd "$WT" && python3 "$KIT_DIR/$t.py") >> "$OUT/kit_tests.txt" 2>&1 || kit_fail+=("$t")
  done
  echo "kit-tests failed: ${#kit_fail[@]} of 3 ${kit_fail[*]} $(since "$t0")" >> "$SUM"
  [ "${#kit_fail[@]}" -ne 0 ] && RED+=("kit-tests ${kit_fail[*]} (see kit_tests.txt; rebuild ledgers with apply_training_room.py --rebuild-ledger <scenario>)")
fi

finish
