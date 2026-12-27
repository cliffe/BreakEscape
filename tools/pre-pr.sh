#!/usr/bin/env bash
# Pre-PR checks for a Break Escape branch. One command replaces the gates authors
# used to run by hand before `gh pr create` (rubocop on touched Ruby, ink routes,
# the scenario validator, mapping-index drift, dungeon graphs, combat golden,
# grepping tests for edited ids, Co-authored-by / Generated-with trailers).
#
#   tools/pre-pr.sh              run the checks the branch needs
#   tools/pre-pr.sh --list       print the plan and exit 0; change nothing
#   tools/pre-pr.sh --picks      print the plan and the JS and Rails tests it would run, then
#                                exit 0; runs no test (it does run scenario-tests.rb)
#   tools/pre-pr.sh --quick      static checks, plus the few JS tests that name a changed scenario folder
#                                and the T5 goldens of a changed mission that has them
#   tools/pre-pr.sh --apply      same as the default (accepted for callers that
#                                treat a dry run as the default of other scripts)
#   tools/pre-pr.sh --base REF   compare against REF (default origin/main)
#   tools/pre-pr.sh --no-queue   do not wait for a heavy-test slot (urgent runs)
#
# Changed files are those that differ from the merge-base of HEAD and the base,
# plus uncommitted and untracked files (a rename counts as both names). train-tier.sh classifies
# the list; this script then runs only the checks those files need. When it cannot tell what a file
# affects it runs everything and says why:
#
#   every branch     fail if any commit in base..HEAD has a Co-authored-by or
#                    "Generated with" trailer (lists the shas)
#   route runner     the runner, or a file every route folder loads, runs every route; a file some
#   dependencies     folders load runs those folders (tools/run-ink-routes.sh --deps; if that fails,
#                    any engine JS, lib/ or vendor/ change runs every route)
#   route folders    fail when a changed *_routes folder would run nothing and its scenario exists
#   ink or scenario  tools/run-ink-routes.sh, scoped file by file: a scenario file
#                    runs the routes naming its id, its ink stem or a scenario that
#                    points into its folder; a route file runs its *_routes folder;
#                    tests, docs, tmp, tts_cache, markdown, media and node_modules
#                    add nothing; scenarios/ink, kits, route helpers, engine and any
#                    other path run every route. A route-file-only branch runs its
#                    folders. The plan and result lines show "N of M routes" and why.
#                    Also scripts/validate_scenario.rb --no-graph
#                    on each changed scenario (for kit ink, the scenarios
#                    that use the changed file), tools/check_mapping_index_drift.rb
#                    (shifted eventMappings warn; a scenario that won't render fails)
#   scenario source  regenerate dungeon_graph.{json,md,html} and compare with
#                    HEAD; fail if they differ or were never committed; fail if
#                    another scenario's graphs changed. Working-tree graphs are
#                    restored afterwards so the check does not dirty the tree
#   scenario text    grep test/js, test/ and Rails goldens for changed object/NPC
#                    ids and edited line text; hits print as "check these tests"
#                    (warning, not a failure)
#   Ruby             bin/rubocop on the changed .rb files
#   scenario or ink  JS and Rails tests as train-check.sh picks them: what
#                    tools/playtest/scenario-tests.rb picks for the touched ids (run
#                    once) plus tests naming a changed ink file; the broad pick
#                    (every test mentioning ink or a touched id) is added for
#                    train-tier.sh --runtime-ids ids, kits, scenarios/ink, a failed or
#                    empty selector, or PRE_PR_BROAD_PICK=1
#   JS engine        node tests that import the changed modules. Warn when a newly
#                    imported file is missing from a test harness copy list
#   eventMappings    covered by the mapping-index drift tool (new rows must be
#                    appended last)
#   ideas backlog    when docs/IDEAS_BACKLOG.md changed, fail if an open row is also there struck
#                    (tools/check-backlog-doubles.mjs; the file's union merge can bring one back)
#   combat golden    node tools/combat-stats-dump.mjs --check when a scenario,
#                    combat JS or the golden itself changed
#
# --quick still runs the static gates (validator, routes, drift, graphs, rubocop,
# golden, trailer scan, test greps) and skips the Rails tests (bar the T5 goldens below) and the JS picks above. When a file under
# scenarios/<folder>/ changed (not scenarios/ink or scenarios/compiled) it still runs the test/js files that
# name that folder, plus ops-unchanged-validator.test.mjs and the quick tests that read every scenario
# (QUICK_ALWAYS), one at a time with plain node, and prints which. Those tests quote a scenario's text or
# count its warnings, so a wording change can fail them. At most PRE_PR_QUICK_JS_CAP
# files run: the ones that name the folder most often first, the slow ones (tools/test-js-slow-first.txt)
# last. If it stops short, the js-tests row is a WARN and a "stopped short" line names what was left out.
#
# --quick also runs the saved "T5" goldens (row t5-goldens) when a changed scenario folder is listed in
# DeductionT5::SCENARIOS (read from test/support/deduction_t5.rb, never copied here): the T5 tests for those
# ids only, by name filter, in deduction_room_data_test.rb and deduction_bootstrap_test.rb. Other missions,
# and a change to only mission.json or dungeon_graph.*, run nothing extra. A list that cannot be read, or a filter that runs no test, is a WARN.
#
# The ink routes, JS tests and Rails tests each run through tools/heavy-slot.sh, which lets two heavy
# commands run at once on this machine, across all worktrees. A run that has to wait says so in one line.
#
# Prints a pass/fail/warn/skip table. Exit 0 when nothing failed, 1 when a check
# failed or the run was refused, 2 on a usage error.
#
# Env:
#   PRE_PR_BASE          default base ref (overridden by --base)
#   BUNDLE_PATH          gems for bin/rubocop and Rails; default is
#                        <main checkout>/vendor/bundle, with the main checkout
#                        taken from `git rev-parse --git-common-dir`
#   RUBY                 ruby binary (default: /usr/bin/ruby3.2 if present, else ruby)
#   PRE_PR_QUICK_JS_CAP  most JS test files --quick runs (default 60; 0 runs none)
#   PRE_PR_BROAD_PICK=1  add the broad ink/id test pick for scenario and ink changes
#   HEAVY_SLOT_SKIP=1    the same as --no-queue (more settings in tools/heavy-slot.sh)
#   HLS_DIR              unused here; sibling HacktivityLabSheets is not required
#
# Works the same on the workstation and the Dev VM: no hard-coded home paths.
# Never runs db:* tasks, never writes a game row, never opens SecGen files.
# gh, if present and unauthenticated, is unused: this script does not talk to GitHub.
set -uo pipefail

usage() {
  echo "usage: tools/pre-pr.sh [--quick] [--list] [--picks] [--apply] [--no-queue] [--base REF]" >&2
  exit 2
}

QUICK=0
LIST=0
PICKS=0
BASE_REF="${PRE_PR_BASE:-origin/main}"
while [ $# -gt 0 ]; do
  case "$1" in
    --quick) QUICK=1; shift ;;
    --list) LIST=1; shift ;;
    --picks) PICKS=1; shift ;;
    --apply) shift ;;
    --no-queue) export HEAVY_SLOT_SKIP=1; shift ;;
    --base) BASE_REF="${2:-}"; [ -n "$BASE_REF" ] || usage; shift 2 ;;
    -h|--help) usage ;;
    *) usage ;;
  esac
done

ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "not a git repository" >&2; exit 2; }
cd "$ROOT" || exit 2

# Main checkout: parent of git's common dir (relative ".git" in the main tree,
# absolute or relative in a worktree). Used only to find vendor/bundle.
main_checkout() {
  local common abs
  common="$(git rev-parse --git-common-dir 2>/dev/null)" || common=""
  case "$common" in
    "") ;;
    /*) ;;
    *) common="$ROOT/$common" ;;
  esac
  abs=""
  if [ -n "$common" ]; then abs="$(cd "$common" 2>/dev/null && pwd)" || abs=""; fi
  if [ -z "$abs" ] || [ ! -d "$abs" ]; then
    echo ""
    return 1
  fi
  dirname "$abs"
}

if [ -z "${BUNDLE_PATH:-}" ] && [ ! -f "$ROOT/.bundle/config" ]; then
  MAIN="$(main_checkout)" || MAIN=""
  if [ -n "$MAIN" ] && [ -d "$MAIN/vendor/bundle" ]; then
    export BUNDLE_PATH="$MAIN/vendor/bundle"
  fi
fi

if [ -n "${RUBY:-}" ]; then
  PRE_RUBY="$RUBY"
elif [ -x /usr/bin/ruby3.2 ]; then
  PRE_RUBY=/usr/bin/ruby3.2
else
  PRE_RUBY=ruby
fi

if ! git rev-parse --verify "$BASE_REF" >/dev/null 2>&1; then
  if [ "$BASE_REF" = origin/main ] && git rev-parse --verify main >/dev/null 2>&1; then
    echo "warning: origin/main missing; using main" >&2
    BASE_REF=main
  else
    echo "cannot resolve base ref $BASE_REF" >&2
    exit 2
  fi
fi

MERGE_BASE="$(git merge-base "$BASE_REF" HEAD 2>/dev/null)" || {
  echo "no merge-base between $BASE_REF and HEAD" >&2
  exit 2
}

WORKDIR=""
cleanup() {
  # Restore any dungeon graphs the check regenerated, then park the work dir
  # under tmp/delete (gitignored) rather than rm.
  if [ -n "${GRAPH_RESTORE:-}" ] && [ -d "$GRAPH_RESTORE" ]; then
    local f rel
    while IFS= read -r f; do
      [ -n "$f" ] || continue
      rel="${f#"$GRAPH_RESTORE"/}"
      mkdir -p "$(dirname "$ROOT/$rel")"
      cat "$f" > "$ROOT/$rel"
    done < <(find "$GRAPH_RESTORE" -type f 2>/dev/null)
  fi
  if [ -n "$WORKDIR" ] && [ -d "$WORKDIR" ]; then
    mkdir -p "$ROOT/tmp/delete"
    mv "$WORKDIR" "$ROOT/tmp/delete/pre-pr-$(date +%s)-$$" 2>/dev/null || true
  fi
}
trap cleanup EXIT

mkdir -p "$ROOT/tmp"
WORKDIR="$(mktemp -d "$ROOT/tmp/pre-pr.XXXXXX")" || { echo "cannot create work dir" >&2; exit 2; }
GRAPH_RESTORE=""

# ---- changed files: merge-base to working tree, plus untracked ----
# NUL-separated, so the rules see real names (git quotes odd ones otherwise). --no-renames keeps the old path.
mapfile -d '' -t CHANGED < <(
  {
    git diff -z --name-only --no-renames "$MERGE_BASE"
    git ls-files -z --others --exclude-standard
  } | sort -zu
)

if [ "${#CHANGED[@]}" -eq 0 ]; then
  echo "no changed files against $BASE_REF ($MERGE_BASE)"
fi

TIER_LINE=""
if [ -f "$ROOT/tools/playtest/train-tier.sh" ]; then
  TIER_LINE="$(printf '%s\n' "${CHANGED[@]+"${CHANGED[@]}"}" | bash "$ROOT/tools/playtest/train-tier.sh")" || TIER_LINE="full train-tier.sh failed"
else
  TIER_LINE="full train-tier.sh missing"
fi
TIER="${TIER_LINE%% *}"
TIER_WHY="${TIER_LINE#* }"

# ---- classify ----
INK_IDS=()
SCENARIO_IDS=()
RUBY_FILES=()
JS_ENGINE=()
JS_TESTS_CHANGED=()
GRAPH_GENERATOR_CHANGED=0
GOLDEN_NEEDED=0
OTHER_GRAPHS=()

is_scenario_src() { [[ "$1" =~ ^scenarios/([^/]+)/scenario\.json\.erb$ ]]; }
is_ink() { [[ "$1" =~ ^scenarios/([^/]+)/ink/ ]]; }
is_graph() { [[ "$1" =~ ^scenarios/([^/]+)/dungeon_graph\.(json|md|html)$ ]]; }

for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
  [ -n "$f" ] || continue
  if is_ink "$f"; then INK_IDS+=("${BASH_REMATCH[1]}"); fi
  if is_scenario_src "$f"; then SCENARIO_IDS+=("${BASH_REMATCH[1]}"); fi
  if [[ "$f" =~ \.rb$ ]] || [[ "$f" == bin/rubocop ]] || [[ "$f" == *.rake ]]; then
    [ -f "$f" ] && RUBY_FILES+=("$f")
  fi
  if [[ "$f" =~ ^public/break_escape/js/ ]]; then JS_ENGINE+=("$f"); fi
  if [[ "$f" =~ ^test/js/.*\.test\.mjs$ ]]; then JS_TESTS_CHANGED+=("$f"); fi
  if [[ "$f" == scripts/generate_dungeon_graph.rb ]] || [[ "$f" == scripts/validate_scenario.rb ]]; then
    GRAPH_GENERATOR_CHANGED=1
  fi
  if is_scenario_src "$f" || [[ "$f" == test/fixtures/combat_stats_golden.json ]] \
     || [[ "$f" == tools/combat-stats-dump.mjs ]] \
     || [[ "$f" =~ ^public/break_escape/js/(systems/hostile|systems/npc-hostile|config/combat) ]]; then
    GOLDEN_NEEDED=1
  fi
done

if [ "${#INK_IDS[@]}" -gt 0 ]; then
  mapfile -t INK_IDS < <(printf '%s\n' "${INK_IDS[@]}" | sort -u)
fi
if [ "${#SCENARIO_IDS[@]}" -gt 0 ]; then
  mapfile -t SCENARIO_IDS < <(printf '%s\n' "${SCENARIO_IDS[@]}" | sort -u)
fi
if [ "${#RUBY_FILES[@]}" -gt 0 ]; then
  mapfile -t RUBY_FILES < <(printf '%s\n' "${RUBY_FILES[@]}" | sort -u)
fi
if [ "${#JS_ENGINE[@]}" -gt 0 ]; then
  mapfile -t JS_ENGINE < <(printf '%s\n' "${JS_ENGINE[@]}" | sort -u)
fi

# Graphs that changed for a scenario whose source did not.
for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
  is_graph "$f" || continue
  gid="${BASH_REMATCH[1]}"
  keep=0
  for id in "${SCENARIO_IDS[@]+"${SCENARIO_IDS[@]}"}"; do
    [ "$id" = "$gid" ] && keep=1 && break
  done
  [ "$keep" = 1 ] && continue
  [ "$GRAPH_GENERATOR_CHANGED" = 1 ] && continue
  OTHER_GRAPHS+=("$f")
done

NEED_INK=0
NEED_VALIDATOR=0
NEED_DRIFT=0
NEED_GRAPH=0
NEED_TEXT_GREP=0
[ "${#INK_IDS[@]}" -gt 0 ] && NEED_INK=1 && NEED_VALIDATOR=1
[ "${#SCENARIO_IDS[@]}" -gt 0 ] && NEED_INK=1 && NEED_VALIDATOR=1 && NEED_DRIFT=1 && NEED_GRAPH=1 && NEED_TEXT_GREP=1
[ "${#INK_IDS[@]}" -gt 0 ] && NEED_TEXT_GREP=1
# Shared ink under scenarios/ink/ (no scenario of its own): every route and the broad test pick.
SHARED_INK=0
printf '%s\n' "${CHANGED[@]+"${CHANGED[@]}"}" | grep -q '^scenarios/ink/' && SHARED_INK=1 && NEED_INK=1

# Combined ids for validator / grep
ALL_SCENARIO_IDS=()
if [ "${#INK_IDS[@]}" -gt 0 ] || [ "${#SCENARIO_IDS[@]}" -gt 0 ]; then
  mapfile -t ALL_SCENARIO_IDS < <(printf '%s\n' "${INK_IDS[@]+"${INK_IDS[@]}"}" "${SCENARIO_IDS[@]+"${SCENARIO_IDS[@]}"}" | sed '/^$/d' | sort -u)
fi

# A kit (a folder of shared ink such as scenarios/_office_kit, with no scenario.json.erb) has nothing of its
# own to validate. Its name starts with _, or it was at the merge base with no scenario.json.erb. A new
# mission folder without its scenario.json.erb, or a scenario whose source was deleted, is no kit and fails.
is_kit() {
  [ ! -f "scenarios/$1/scenario.json.erb" ] || return 1
  git cat-file -e "$MERGE_BASE:scenarios/$1/scenario.json.erb" 2>/dev/null && return 1
  [[ "$1" == _* ]] || git cat-file -e "$MERGE_BASE:scenarios/$1" 2>/dev/null
}

# A deleted ink file, or a changed one in a kit: the scenarios that use it are validated too, not only the
# folder that held it.
VALIDATOR_IDS=()
for id in "${ALL_SCENARIO_IDS[@]+"${ALL_SCENARIO_IDS[@]}"}"; do is_kit "$id" || VALIDATOR_IDS+=("$id"); done
for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
  [[ "$f" =~ ^scenarios/(.+/)?ink/.+\.(ink|json)$ ]] || continue
  if [ -e "$f" ]; then
    is_ink "$f" || continue
    is_kit "${BASH_REMATCH[1]}" || continue
  fi
  stem="${f##*/}"; stem="${stem%.*}"
  while IFS= read -r -d '' g; do
    [[ "$g" =~ ^scenarios/([^/]+)/ ]] || continue
    [ -f "scenarios/${BASH_REMATCH[1]}/scenario.json.erb" ] || continue
    VALIDATOR_IDS+=("${BASH_REMATCH[1]}"); NEED_VALIDATOR=1
  done < <(
    grep -lZF -e "${f%.*}." -- scenarios/*/scenario.json.erb 2>/dev/null
    git grep -zlE -e "^[[:space:]]*INCLUDE[[:space:]].*(^|[/[:space:]])${stem//./\\.}\.ink" -- 'scenarios/*.ink' 2>/dev/null
  )
done
if [ "${#VALIDATOR_IDS[@]}" -gt 0 ]; then mapfile -t VALIDATOR_IDS < <(printf '%s\n' "${VALIDATOR_IDS[@]}" | sort -u); fi
[ "${#VALIDATOR_IDS[@]}" -eq 0 ] && NEED_VALIDATOR=0

# ---- ink route scope, decided file by file ----
# A file that no route can load adds nothing. A scenario file asks for routes (bar the generated graph and
# mission.json) and keys its scenario id (plus the ink file's
# stem, as train-check.sh does), and also every scenario whose source names that scenario's folder (shared
# ink). A route file runs its own *_routes folder. Shared ink (scenarios/ink, kits, any scenarios/ folder
# with no scenario.json.erb of its own), route helpers, the runner, the engine and any path not listed
# here run every route. A branch whose only change is a route file now runs that folder's routes.
# The runner and the files the routes load (--deps) ask for routes on their own: all of them, or the
# folders that load the file. An engine file (or other unlisted path), dependency or not, widens to every
# route a run that a scenario, ink or route file asked for; engine files alone never widen one.
NEED_ROUTES="$NEED_INK"
ROUTE_KEYS=(); ROUTE_FOLDERS=(); ROUTE_ALL=""
declare -A ROUTE_SEEN
route_all() { [ -n "$ROUTE_ALL" ] || ROUTE_ALL="$1"; }
DEP_WHY=""
declare -A ROUTE_DEP
DEPS_OK=0
DEP_FOLDERS=(); DEP_PARTIAL=()
if [ "${#CHANGED[@]}" -gt 0 ] && [ -f "$ROOT/tools/run-ink-routes.sh" ] \
   && bash "$ROOT/tools/run-ink-routes.sh" "$ROOT" --deps > "$WORKDIR/deps.txt" 2>/dev/null; then
  while IFS=$'\t' read -r g users; do [ -n "$g" ] && ROUTE_DEP["$g"]="${users:-*}" && DEPS_OK=1; done < "$WORKDIR/deps.txt"
fi
# 0 = the routes depend on this file. Every folder: sets DEP_WHY once. Some: adds to DEP_FOLDERS.
route_dep() {
  local why="" users="${ROUTE_DEP["$1"]:-}" d
  if [ "$1" = tools/run-ink-routes.sh ] || [ "$users" = '*' ]; then
    why="route runner dependency $1"
  elif [ -n "$users" ]; then
    for d in $users; do DEP_FOLDERS+=("$d"); done
    DEP_PARTIAL+=("$1")
    return 0
  elif [ "$DEPS_OK" = 0 ]; then
    case "$1" in
      public/break_escape/js/*|lib/*|vendor/*|*/vendor/*) why="cannot derive the route runner's dependencies: $1" ;;
      *) return 1 ;;
    esac
  else
    return 1
  fi
  [ -n "$DEP_WHY" ] || DEP_WHY="$why"
  return 0
}

# A changed *_routes folder with no route.js, or no route left, would run nothing and still pass.
# FAIL while its scenario exists, or when which scenario it covers cannot be told. A whole folder moved
# (a rename, to git) into one folder that runs is a note.
FOLDER_FAIL=(); FOLDER_NOTE=()
declare -A FOLDER_DEAD
# Prints the other *_routes folder that git's rename detection says took the route.js and every route
# .json that folder $1 had at the merge base, if that folder runs and nothing is left behind.
moved_to() {
  local root=scripts/ink_runtime_check d="scripts/ink_runtime_check/$1" st src dst p base to="" x js=0 json=0
  local -A dest
  for p in "$d"/route.js "$d"/*.json; do [ -e "$p" ] && return 1; done
  while IFS= read -r -d '' st && IFS= read -r -d '' src; do
    [[ "$st" == R* ]] || continue
    IFS= read -r -d '' dst && dest["$src"]="$dst"
  done < <(git diff -z -M -l0 --name-status "$MERGE_BASE" -- "$root" 2>/dev/null)
  while IFS= read -r -d '' p; do
    base="${p##*/}"
    [[ "$base" == route.js || "$base" == [!.]*.json ]] || continue
    dst="${dest["$p"]:-}"
    [[ "$dst" =~ ^$root/([A-Za-z0-9][A-Za-z0-9_.-]*_routes)/([^/]+)$ ]] || return 1
    x="${BASH_REMATCH[1]}"; [ -z "$to" ] && to="$x"
    [ "$x" = "$to" ] || return 1
    if [ "$base" = route.js ]; then [ "${BASH_REMATCH[2]}" = route.js ] || return 1; js=1
    else [[ "${BASH_REMATCH[2]}" == [!.]*.json ]] || return 1; json=1; fi
  done < <(git ls-tree -z --name-only "$MERGE_BASE" "$d/" 2>/dev/null)
  [ "$js$json" = 11 ] && [ -f "$root/$to/route.js" ] || return 1
  for p in "$root/$to"/*.json; do [ -f "$p" ] && { echo "$to"; return 0; }; done
  return 1
}
dead_folder() { # $1 folder name: 0 = runs nothing (judged once)
  local d="scripts/ink_runtime_check/$1" stem="${1%_routes}" r g named=() live=()
  [ -n "${FOLDER_DEAD[$1]:-}" ] && return "${FOLDER_DEAD[$1]}"
  if [ -f "$d/route.js" ]; then
    for r in "$d"/*.json; do [ -f "$r" ] && { FOLDER_DEAD[$1]=1; return 1; }; done
  fi
  FOLDER_DEAD[$1]=0
  if g="$(moved_to "$1")"; then
    FOLDER_NOTE+=("$d moved to scripts/ink_runtime_check/$g")
    return 0
  fi
  mapfile -t named < <(
    {
      git grep -ohE 'scenarios/[A-Za-z0-9_]+' "$MERGE_BASE" -- "$d" 2>/dev/null
      grep -rohE 'scenarios/[A-Za-z0-9_]+' "$d" 2>/dev/null
    } | sort -u
  )
  for g in "${named[@]+"${named[@]}"}" scenarios/"$stem" scenarios/"$stem"_*; do
    [ -f "$g/scenario.json.erb" ] && live+=("$g")
  done
  if [ "${#live[@]}" -gt 0 ]; then
    FOLDER_FAIL+=("$d runs no route (route.js or route files missing) but ${live[0]} still exists")
  elif [ "${#named[@]}" -eq 0 ]; then
    FOLDER_FAIL+=("$d runs no route (route.js or route files missing) and which scenario it covers cannot be told")
  else
    FOLDER_NOTE+=("$d runs no route; its scenario is gone too (${named[*]})")
  fi
  return 0
}
for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
  [[ "$f" =~ ^scripts/ink_runtime_check/([A-Za-z0-9][A-Za-z0-9_.-]*_routes)/ ]] || continue
  dead_folder "${BASH_REMATCH[1]}" || true
done
no_route_reach() {
  case "$1" in
    node_modules|node_modules/*|tmp/*|test/*|docs/*|*/tts_cache/*|tts_cache/*|*.md) return 0 ;;
    *.png|*.jpg|*.jpeg|*.gif|*.webp|*.svg|*.ico|*.mp3|*.ogg|*.wav|*.m4a|*.mp4|*.webm|*.aseprite|*.psd|*.ttf|*.woff|*.woff2) return 0 ;;
  esac
  return 1
}
# A dependency takes the other rules as well. ASKED: something besides a dependency wants routes.
# WIDE: the first engine or unlisted file, which widens such a run to every route.
ASKED="$NEED_INK"; WIDE=""
for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
  [ -n "$f" ] || continue
  if [[ "$f" == *$'\n'* ]]; then route_all "a file name with a newline"; NEED_ROUTES=1; continue; fi
  if route_dep "$f"; then NEED_ROUTES=1; fi
  no_route_reach "$f" && continue
  if [[ "$f" =~ ^scripts/ink_runtime_check/([A-Za-z0-9][A-Za-z0-9_.-]*_routes)/[^/]+$ ]]; then
    dead_folder "${BASH_REMATCH[1]}" && continue
    ROUTE_FOLDERS+=("${BASH_REMATCH[1]}"); NEED_ROUTES=1; ASKED=1
  elif [[ "$f" == scripts/ink_runtime_check/* ]]; then
    route_all "route helper $f"; NEED_ROUTES=1
  elif [[ "$f" =~ ^scenarios/([^/]+)/ ]]; then
    rid="${BASH_REMATCH[1]}"
    # Any file here may be read by a route or by the scenario's render (m10's credits_sections.json), so it
    # asks for routes. Not the generated dungeon_graph.* or mission.json: lib/break_escape/scenario_binding.rb,
    # the route.js and route .json files and the scenario.json.erb reads name neither (mission.json: comments).
    case "${f##*/}" in
      dungeon_graph.json|dungeon_graph.html|dungeon_graph.md|mission.json) ;;
      *) NEED_ROUTES=1; ASKED=1 ;;
    esac
    if [ "$rid" = ink ] || [ ! -f "scenarios/$rid/scenario.json.erb" ]; then
      route_all "shared ink or no scenario of its own: $f"; continue
    fi
    ROUTE_KEYS+=("$rid")
    [[ "$f" =~ ^scenarios/[^/]+/ink/([^/]+)\.(ink|json)$ ]] && ROUTE_KEYS+=("${BASH_REMATCH[1]}")
    [ -n "${ROUTE_SEEN[$rid]:-}" ] && continue
    ROUTE_SEEN[$rid]=1
    while IFS= read -r g; do
      [[ "$g" =~ ^scenarios/([^/]+)/scenario\.json\.erb$ ]] && ROUTE_KEYS+=("${BASH_REMATCH[1]}")
    done < <(grep -lF -e "scenarios/$rid/" -- scenarios/*/scenario.json.erb 2>/dev/null)
  else
    [ -n "$WIDE" ] || WIDE="$f"
  fi
done
[ "$ASKED" = 1 ] && [ -n "$WIDE" ] && route_all "$WIDE"
[ "${#DEP_FOLDERS[@]}" -gt 0 ] && ROUTE_FOLDERS+=("${DEP_FOLDERS[@]}")
if [ "${#ROUTE_KEYS[@]}" -gt 0 ]; then mapfile -t ROUTE_KEYS < <(printf '%s\n' "${ROUTE_KEYS[@]}" | sort -u); fi
if [ "${#ROUTE_FOLDERS[@]}" -gt 0 ]; then mapfile -t ROUTE_FOLDERS < <(printf '%s\n' "${ROUTE_FOLDERS[@]}" | sort -u); fi
[ -n "$DEP_WHY" ] && ROUTE_ALL="$DEP_WHY"
[ -z "$ROUTE_ALL" ] && [ "${#ROUTE_KEYS[@]}" -eq 0 ] && [ "${#ROUTE_FOLDERS[@]}" -eq 0 ] && ROUTE_ALL="no scenario or route file picked"
ROUTE_ARGS=(); ROUTE_WHY=""
if [ -n "$ROUTE_ALL" ]; then
  ROUTE_WHY="all ($ROUTE_ALL)"
else
  for d in "${ROUTE_FOLDERS[@]+"${ROUTE_FOLDERS[@]}"}"; do ROUTE_ARGS+=(--folder "$d"); done
  [ "${#ROUTE_KEYS[@]}" -gt 0 ] && ROUTE_ARGS+=(--only "${ROUTE_KEYS[@]}")
  ROUTE_WHY="keys: ${ROUTE_KEYS[*]:-none}${ROUTE_FOLDERS[*]:+; folders: ${ROUTE_FOLDERS[*]}}${DEP_PARTIAL[*]:+; route dependency ${DEP_PARTIAL[*]}}"
fi
ROUTE_SCOPE=""
if [ "$NEED_ROUTES" = 1 ] && [ -f "$ROOT/tools/run-ink-routes.sh" ]; then
  ROUTE_COUNT="$(bash "$ROOT/tools/run-ink-routes.sh" "$ROOT" --list "${ROUTE_ARGS[@]+"${ROUTE_ARGS[@]}"}" 2>/dev/null | sed -n 's/^ink-routes list: //p' | tail -1)"
  ROUTE_SCOPE="${ROUTE_COUNT:-? routes} ($ROUTE_WHY)"
fi

# ---- plan ----
PLAN=()
PLAN+=("trailers")
NEED_BACKLOG=0
for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do [ "$f" = docs/IDEAS_BACKLOG.md ] && NEED_BACKLOG=1; done
[ "$NEED_BACKLOG" = 1 ] && PLAN+=("backlog-doubles")
for g in "${FOLDER_FAIL[@]+"${FOLDER_FAIL[@]}"}"; do PLAN+=("route-folders FAIL: $g"); done
for g in "${FOLDER_NOTE[@]+"${FOLDER_NOTE[@]}"}"; do PLAN+=("route-folders note: $g"); done
[ "$NEED_ROUTES" = 1 ] && PLAN+=("ink-routes $ROUTE_SCOPE")
[ "$NEED_VALIDATOR" = 1 ] && PLAN+=("validator ${VALIDATOR_IDS[*]}")
[ "$NEED_DRIFT" = 1 ] && PLAN+=("mapping-drift")
[ "$NEED_GRAPH" = 1 ] && PLAN+=("dungeon-graph ${SCENARIO_IDS[*]}")
[ "${#OTHER_GRAPHS[@]}" -gt 0 ] && PLAN+=("foreign-graphs")
[ "$NEED_TEXT_GREP" = 1 ] && PLAN+=("test-grep")
[ "${#RUBY_FILES[@]}" -gt 0 ] && PLAN+=("rubocop ${RUBY_FILES[*]}")
[ "$GOLDEN_NEEDED" = 1 ] && PLAN+=("combat-golden")
# ---- --quick: the JS tests that name a changed scenario folder ----
# Whole-word match, so lab_intro does not pick tests naming lab_intro_linux. scenarios/ink and
# scenarios/compiled are not scenarios and their names are all over the suite, so they pick nothing.
# QUICK_ALWAYS: tests that read every scenario folder without naming one, about 3 s together after the ops test.
QUICK_ALWAYS=(ops-unchanged-validator lab-ink-compiled-text gnf-scenario-glyphs closed-toast-on-skip-guard
  dialoguelint-wordcap-exempt timed-text-urgent-marks)
QUICK_IDS=()
QUICK_JS=()
QUICK_LEFT=()
pick_quick_js() {
  local f cap="${PRE_PR_QUICK_JS_CAP:-75}" args=() ranked=() always=()
  [[ "$cap" =~ ^[0-9]+$ ]] && cap=$((10#$cap)) || cap=75
  for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
    case "$f" in scenarios/ink/* | scenarios/compiled/*) continue ;; esac
    [[ "$f" =~ ^scenarios/([^/]+)/ ]] && QUICK_IDS+=("${BASH_REMATCH[1]}")
  done
  [ "${#QUICK_IDS[@]}" -gt 0 ] || return 0
  mapfile -t QUICK_IDS < <(printf '%s\n' "${QUICK_IDS[@]}" | sort -u)
  for f in "${QUICK_IDS[@]}"; do args+=(-e "$f"); done
  for f in "${QUICK_ALWAYS[@]}"; do [ -f "test/js/$f.test.mjs" ] && always+=("test/js/$f.test.mjs"); done
  # Columns: slow (0 or 1), minus the number of lines naming a folder, file. The QUICK_ALWAYS tests lead.
  mapfile -t ranked < <(
    [ "${#always[@]}" -eq 0 ] || printf '%s\n' "${always[@]}"
    git -c core.quotePath=false grep --untracked -cwF "${args[@]}" -- 'test/js/*.test.mjs' 2>/dev/null |
      grep -vE "^test/js/($(IFS='|'; echo "${QUICK_ALWAYS[*]}"))\.test\.mjs:" |
      awk -v slow="$ROOT/tools/test-js-slow-first.txt" '
        BEGIN { while ((getline l < slow) > 0) is_slow[l] = 1 }
        { n = $0; sub(/.*:/, "", n); file = $0; sub(/:[0-9]+$/, "", file); b = file; sub(/.*\//, "", b)
          print ((b in is_slow) ? 1 : 0) "\t" (0 - n) "\t" file }' | sort -t "$(printf '\t')" -k1,1n -k2,2n -k3,3 | cut -f3
  )
  QUICK_JS=("${ranked[@]:0:$cap}")
  QUICK_LEFT=("${ranked[@]:$cap}")
}
print_quick_js() {
  [ "${#QUICK_IDS[@]}" -gt 0 ] || return 0
  echo "quick js tests for ${QUICK_IDS[*]}: ${#QUICK_JS[@]} files"
  [ "${#QUICK_JS[@]}" -eq 0 ] || printf '  %s\n' "${QUICK_JS[@]}"
  if [ "${#QUICK_LEFT[@]}" -gt 0 ]; then
    echo "quick js tests STOPPED SHORT at ${#QUICK_JS[@]} (PRE_PR_QUICK_JS_CAP); ${#QUICK_LEFT[@]} files not run:"
    printf '  not run: %s\n' "${QUICK_LEFT[@]}"
  fi
}
# ---- --quick: the saved T5 goldens of a changed mission ----
T5_LIST=test/support/deduction_t5.rb
T5_TESTS=(test/controllers/break_escape/deduction_room_data_test.rb
  test/controllers/break_escape/deduction_bootstrap_test.rb)
T5_CHANGED=()
T5_IDS=()
T5_UNREAD=0
pick_t5() {
  local list id f
  # The generated dungeon_graph.* and mission.json are in no golden: the answers they hold never read them.
  for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
    case "$f" in scenarios/ink/* | scenarios/compiled/*) continue ;; esac
    [[ "$f" =~ ^scenarios/([^/]+)/ ]] || continue
    id="${BASH_REMATCH[1]}"
    case "${f##*/}" in dungeon_graph.json | dungeon_graph.md | dungeon_graph.html | mission.json) continue ;; esac
    T5_CHANGED+=("$id")
  done
  [ "${#T5_CHANGED[@]}" -gt 0 ] || return 0
  mapfile -t T5_CHANGED < <(printf '%s\n' "${T5_CHANGED[@]}" | sort -u)
  if ! list="$("$PRE_RUBY" -e 'load ARGV[0]; l = DeductionT5::SCENARIOS; abort if l.empty?; puts l' "$ROOT/$T5_LIST" 2>/dev/null)"; then
    T5_UNREAD=1
    return 0
  fi
  for id in "${T5_CHANGED[@]}"; do
    grep -qxF -e "$id" <<< "$list" && T5_IDS+=("$id")
  done
  return 0
}
t5_filter() { local IFS='|'; echo "/^test_T5_($*):_/"; }
if [ "$QUICK" = 1 ]; then
  pick_quick_js
  [ "${#QUICK_JS[@]}" -gt 0 ] && PLAN+=("js-tests (${#QUICK_JS[@]} naming ${QUICK_IDS[*]})")
  pick_t5
  [ "${#T5_IDS[@]}" -gt 0 ] && PLAN+=("t5-goldens ${T5_IDS[*]}")
  [ "$T5_UNREAD" = 1 ] && PLAN+=("t5-goldens WARN: cannot read DeductionT5::SCENARIOS from $T5_LIST")
else
  if [ "${#JS_ENGINE[@]}" -gt 0 ] || [ "${#JS_TESTS_CHANGED[@]}" -gt 0 ] || [ "$NEED_INK" = 1 ] || [ "$TIER" = scenario ] || [ "$TIER" = ink ]; then
    PLAN+=("js-tests")
  fi
  if [ "${#RUBY_FILES[@]}" -gt 0 ] || [ "$NEED_INK" = 1 ] || [ "$TIER" = scenario ] || [ "$TIER" = ink ]; then
    PLAN+=("rails-tests")
  fi
fi
[ "${#JS_ENGINE[@]}" -gt 0 ] && PLAN+=("copy-lists")

print_plan() {
  echo "base $BASE_REF"
  echo "merge-base $MERGE_BASE"
  echo "tier $TIER_LINE"
  echo "changed ${#CHANGED[@]}"
  local p
  for p in "${PLAN[@]}"; do echo "plan $p"; done
  echo "BUNDLE_PATH=${BUNDLE_PATH:-(unset)}"
}

# ---- scenario and ink test selection (as tools/playtest/train-check.sh picks for its ink and scenario tiers) ----
# For scenario and ink changes: the tests tools/playtest/scenario-tests.rb picks for the touched ids (plus any
# scenario whose source points into a touched ink folder), plus tests naming a changed ink file. The broad
# pick (every test mentioning ink or a touched id) runs as well when an id is one runtime code, a fixture
# or the dummy app names (train-tier.sh --runtime-ids), an ink folder has no scenario of its own (a kit),
# scenarios/ink changed, or the selector fails or picks nothing. scenario-tests.rb runs once per run.
SEL_TESTS=()
SEL_BROAD=""
SEL_IDS=()
select_scenario_tests() {
  local id f g stem rt rc
  SEL_IDS=("${ALL_SCENARIO_IDS[@]+"${ALL_SCENARIO_IDS[@]}"}")
  for id in "${INK_IDS[@]+"${INK_IDS[@]}"}"; do
    while IFS= read -r g; do
      [[ "$g" =~ ^scenarios/([^/]+)/scenario\.json\.erb$ ]] && SEL_IDS+=("${BASH_REMATCH[1]}")
    done < <(grep -lF -e "scenarios/$id/ink/" -- scenarios/*/scenario.json.erb 2>/dev/null)
  done
  if [ "${#SEL_IDS[@]}" -gt 0 ]; then mapfile -t SEL_IDS < <(printf '%s\n' "${SEL_IDS[@]}" | sort -u); fi
  [ "$SHARED_INK" = 1 ] && SEL_BROAD="shared scenarios/ink changed"
  local kits=() real=()
  for id in "${SEL_IDS[@]+"${SEL_IDS[@]}"}"; do
    if [ -f "scenarios/$id/scenario.json.erb" ]; then real+=("$id"); else kits+=("$id"); fi
  done
  [ "${#kits[@]}" -gt 0 ] && SEL_BROAD="${SEL_BROAD:+$SEL_BROAD; }no scenario of their own: ${kits[*]}"
  if [ "${#real[@]}" -gt 0 ]; then
    if rt="$(bash "$ROOT/tools/playtest/train-tier.sh" --runtime-ids "${real[@]}" 2>/dev/null)"; then
      [ -n "$rt" ] && SEL_BROAD="${SEL_BROAD:+$SEL_BROAD; }runtime ids $(echo $rt)"
    else
      SEL_BROAD="${SEL_BROAD:+$SEL_BROAD; }runtime-id check failed"
    fi
    if [ -f "$ROOT/tools/playtest/scenario-tests.rb" ]; then
      "$PRE_RUBY" "$ROOT/tools/playtest/scenario-tests.rb" "${real[@]}" > "$WORKDIR/scenario_tests.txt" 2> "$WORKDIR/scenario_tests.err"
      rc=$?
      if [ "$rc" -ne 0 ]; then SEL_BROAD="${SEL_BROAD:+$SEL_BROAD; }scenario-tests.rb exit $rc"; : > "$WORKDIR/scenario_tests.txt"; fi
    else
      SEL_BROAD="${SEL_BROAD:+$SEL_BROAD; }scenario-tests.rb missing"; : > "$WORKDIR/scenario_tests.txt"
    fi
  else
    : > "$WORKDIR/scenario_tests.txt"
  fi
  for f in "${CHANGED[@]+"${CHANGED[@]}"}"; do
    [[ "$f" =~ ^scenarios/[^/]+/ink/([^/]+)\.(ink|json)$ ]] || continue
    stem="${BASH_REMATCH[1]}"
    git grep -lF -e "$stem.ink" -e "$stem.json" -- 'test/**/*_test.rb' 'test/*_test.rb' 'test/js/*.test.mjs' >> "$WORKDIR/scenario_tests.txt" 2>/dev/null
  done
  mapfile -t SEL_TESTS < <(sed '/^$/d' "$WORKDIR/scenario_tests.txt" | sort -u)
  [ "${#SEL_TESTS[@]}" -eq 0 ] && [ "${#SEL_IDS[@]}" -gt 0 ] && [ -z "$SEL_BROAD" ] && SEL_BROAD="selector picked nothing"
  [ "${PRE_PR_BROAD_PICK:-0}" = 1 ] && SEL_BROAD="${SEL_BROAD:+$SEL_BROAD; }PRE_PR_BROAD_PICK=1"
  return 0
}
SEL_NEEDED=0
if [ "$NEED_INK" = 1 ] || [ "$TIER" = scenario ] || [ "$TIER" = ink ]; then SEL_NEEDED=1; fi

# ---- pick JS tests ----
pick_js_tests() {
  local t id eng base
  {
    if [ "$SEL_NEEDED" = 1 ]; then
      printf '%s\n' "${SEL_TESTS[@]+"${SEL_TESTS[@]}"}" | grep -E '^test/js/.*\.test\.mjs$'
      if [ -n "$SEL_BROAD" ]; then
        git grep -lE '\bink\b|\.ink|/ink/|ink_' -- 'test/js/*.test.mjs' 2>/dev/null
        for id in "${SEL_IDS[@]+"${SEL_IDS[@]}"}"; do
          git grep -lF -e "$id" -- 'test/js/*.test.mjs' 2>/dev/null
        done
      fi
    fi
    for eng in "${JS_ENGINE[@]+"${JS_ENGINE[@]}"}"; do
      base="$(basename "$eng")"
      git grep -lF -e "$base" -- 'test/js/*.test.mjs' 2>/dev/null
      git grep -lF -e "${eng#public/break_escape/js/}" -- 'test/js/*.test.mjs' 2>/dev/null
    done
    for t in "${JS_TESTS_CHANGED[@]+"${JS_TESTS_CHANGED[@]}"}"; do
      echo "$t"
    done
  } | sed '/^$/d' | sort -u
}

pick_rails_tests() {
  local id rf base
  {
    if [ "$SEL_NEEDED" = 1 ]; then
      printf '%s\n' "${SEL_TESTS[@]+"${SEL_TESTS[@]}"}" | grep -E '_test\.rb$'
      if [ -n "$SEL_BROAD" ]; then
        git grep -lE '\bink\b|\.ink|/ink/|ink_' -- 'test/**/*_test.rb' 'test/*_test.rb' 2>/dev/null
        for id in "${SEL_IDS[@]+"${SEL_IDS[@]}"}"; do
          git grep -lF -e "$id" -- 'test/**/*_test.rb' 'test/*_test.rb' 2>/dev/null
        done
      fi
    fi
    for rf in "${RUBY_FILES[@]+"${RUBY_FILES[@]}"}"; do
      base="$(basename "$rf" .rb)"
      git grep -lF -e "$base" -- 'test/**/*_test.rb' 'test/*_test.rb' 2>/dev/null
    done
  } | sed '/^$/d' | grep -v '^test/dummy/' | sort -u
}

if [ "$PICKS" = 1 ]; then
  print_plan
  if [ "$QUICK" = 1 ]; then print_quick_js; exit 0; fi
  [ "$SEL_NEEDED" = 1 ] && select_scenario_tests
  echo "test pick for ${SEL_IDS[*]:-no id}: ${#SEL_TESTS[@]} from scenario-tests.rb and ink names; broad pick: ${SEL_BROAD:-no}"
  mapfile -t JS_PICK < <(pick_js_tests)
  mapfile -t RB_PICK < <(pick_rails_tests)
  echo "picks js ${#JS_PICK[@]}"; printf '  %s\n' "${JS_PICK[@]+"${JS_PICK[@]}"}"
  echo "picks rails ${#RB_PICK[@]}"; printf '  %s\n' "${RB_PICK[@]+"${RB_PICK[@]}"}"
  exit 0
fi

if [ "$LIST" = 1 ]; then
  print_plan
  print_quick_js
  exit 0
fi

print_plan
echo

# ---- results table ----
declare -A RESULT
declare -A DETAIL
FAILED=0
WARNED=0

record() {
  local name="$1" status="$2" detail="${3:-}"
  RESULT["$name"]="$status"
  DETAIL["$name"]="$detail"
  [ "$status" = FAIL ] && FAILED=1
  [ "$status" = WARN ] && WARNED=1
}

# Run a heavy command in a machine-wide slot: heavy <label> <output file> [--mem-need NEED] <command...>
# The full suites pass their need, since a pick of files can be most of the suite.
heavy() {
  local label="$1" out="$2" need=()
  shift 2
  if [ "${1:-}" = --mem-need ]; then need=(--mem-need "$2"); shift 2; fi
  if [ -f "$ROOT/tools/heavy-slot.sh" ]; then
    bash "$ROOT/tools/heavy-slot.sh" --label "pre-pr $label" --out "$out" --while-pid "$$" "${need[@]+"${need[@]}"}" "$@"
  else
    "$@" > "$out" 2>&1
  fi
}

# ---- trailers ----
TRAILER_SHAS=()
while IFS= read -r sha; do
  [ -n "$sha" ] || continue
  body="$(git log -1 --format=%B "$sha")"
  if printf '%s\n' "$body" | grep -qiE '^(Co-authored-by:|Generated with)'; then
    TRAILER_SHAS+=("$sha")
  fi
done < <(git rev-list "$MERGE_BASE"..HEAD)
if [ "${#TRAILER_SHAS[@]}" -gt 0 ]; then
  record trailers FAIL "shas: ${TRAILER_SHAS[*]}"
  echo "FAIL trailers: Co-authored-by or Generated with on ${TRAILER_SHAS[*]}"
else
  record trailers PASS "no Co-authored-by or Generated with"
fi

# ---- backlog rows both open and struck ----
if [ "$NEED_BACKLOG" = 1 ]; then
  if [ ! -f "$ROOT/docs/IDEAS_BACKLOG.md" ] || [ ! -f "$ROOT/tools/check-backlog-doubles.mjs" ]; then
    record backlog-doubles SKIP "backlog or check tool missing"
  elif node "$ROOT/tools/check-backlog-doubles.mjs" "$ROOT/docs/IDEAS_BACKLOG.md" > "$WORKDIR/backlog.txt" 2>&1; then
    record backlog-doubles PASS
  else
    record backlog-doubles FAIL "$(tail -1 "$WORKDIR/backlog.txt")"
    echo "FAIL backlog-doubles:"
    cat "$WORKDIR/backlog.txt"
  fi
fi

# ---- foreign graphs ----
if [ "${#OTHER_GRAPHS[@]}" -gt 0 ]; then
  record foreign-graphs FAIL "${OTHER_GRAPHS[*]}"
  echo "FAIL foreign-graphs: other scenarios' graphs changed: ${OTHER_GRAPHS[*]}"
elif printf '%s\n' "${PLAN[@]}" | grep -qx 'foreign-graphs'; then
  record foreign-graphs PASS
fi

# ---- route folders that run nothing ----
if [ "${#FOLDER_FAIL[@]}" -gt 0 ]; then
  record route-folders FAIL "${FOLDER_FAIL[*]}"
  for g in "${FOLDER_FAIL[@]}"; do echo "FAIL route-folders: $g"; done
elif [ "${#FOLDER_NOTE[@]}" -gt 0 ]; then
  record route-folders PASS "${FOLDER_NOTE[*]}"
fi

# ---- ink routes ----
if [ "$NEED_ROUTES" = 1 ]; then
  if [ -x "$ROOT/tools/run-ink-routes.sh" ] || [ -f "$ROOT/tools/run-ink-routes.sh" ]; then
    # Scope decided file by file above (ROUTE_ARGS); empty means every route.
    heavy ink-routes "$WORKDIR/ink_routes.txt" \
      bash "$ROOT/tools/run-ink-routes.sh" "$ROOT" "${ROUTE_ARGS[@]+"${ROUTE_ARGS[@]}"}"
    rc=$?
    tail="$(grep -E '^ink-routes exit ' "$WORKDIR/ink_routes.txt" | tail -1 || true)"
    if [ "$rc" -eq 0 ]; then
      record ink-routes PASS "$tail; scope $ROUTE_SCOPE"
    else
      record ink-routes FAIL "$tail; scope $ROUTE_SCOPE"
      echo "FAIL ink-routes: $tail"
      grep -E '^  failing: |^=== FAIL' "$WORKDIR/ink_routes.txt" || true
    fi
  else
    record ink-routes FAIL "tools/run-ink-routes.sh missing"
  fi
fi

# ---- validator ----
if [ "$NEED_VALIDATOR" = 1 ]; then
  vfail=0
  vdetail=""
  # The merge bot's own list of what is an error (dialogue-lint lines too, which the exit code does not show)
  # shellcheck source=tools/playtest/lib/validator-errors.sh
  if ! . "$ROOT/tools/playtest/lib/validator-errors.sh" || ! declare -F dialogue_lint_error_lines validator_unknown_error_lines > /dev/null; then
    vfail=1
    vdetail=" validator-errors.sh did not load"
    VALIDATOR_IDS=()
    echo "FAIL validator: tools/playtest/lib/validator-errors.sh did not load"
  fi
  for id in "${VALIDATOR_IDS[@]}"; do
    f="scenarios/$id/scenario.json.erb"
    if [ ! -f "$f" ]; then
      vfail=$((vfail + 1))
      vdetail="$vdetail missing:$f"
      echo "FAIL validator: missing $f"
      continue
    fi
    if [ ! -f "$ROOT/scripts/validate_scenario.rb" ]; then
      vfail=$((vfail + 1))
      vdetail="$vdetail no-validator"
      continue
    fi
    LANG=C.UTF-8 "$PRE_RUBY" "$ROOT/scripts/validate_scenario.rb" "$f" --no-graph > "$WORKDIR/v_$id.txt" 2>&1
    rc=$?
    unknown="$(validator_unknown_error_lines "$WORKDIR/v_$id.txt")"
    lint="$(dialogue_lint_error_lines "$WORKDIR/v_$id.txt")"
    if [ "$rc" -ne 0 ] || [ -n "$unknown" ] || [ -n "$lint" ]; then
      n_unknown="$(grep -c . <<< "$unknown")"
      n_lint="$(grep -c . <<< "$lint")"
      vfail=$((vfail + 1))
      vdetail="$vdetail $id:exit$rc,errors$n_unknown,dialogue-lint$n_lint"
      echo "FAIL validator $id (exit $rc, unknown ERROR lines $n_unknown, dialogue-lint ERROR lines $n_lint)"
      if [ -n "$unknown$lint" ]; then
        printf '%s\n' "$unknown" "$lint" | sed '/^$/d'
      fi
      # A non-zero exit with no error line of its own, a crash say: show how it ended
      if [ "$rc" -ne 0 ] && [ -z "$unknown" ]; then tail -20 "$WORKDIR/v_$id.txt"; fi
    fi
  done
  if [ "$vfail" -eq 0 ]; then
    record validator PASS "${#VALIDATOR_IDS[@]} scenario(s)"
  else
    record validator FAIL "$vfail failed$vdetail"
  fi
fi

# ---- mapping drift ----
if [ "$NEED_DRIFT" = 1 ]; then
  if [ -f "$ROOT/tools/check_mapping_index_drift.rb" ]; then
    MAPDRIFT_STRICT=1 LANG=C.UTF-8 "$PRE_RUBY" "$ROOT/tools/check_mapping_index_drift.rb" "$BASE_REF" > "$WORKDIR/mapdrift.txt" 2>&1
    rc=$?
    last="$(tail -1 "$WORKDIR/mapdrift.txt" 2>/dev/null || true)"
    if [ "$rc" -eq 0 ]; then
      record mapping-drift PASS "$last"
    elif [ "$rc" -eq 3 ]; then
      # Shifted only: a saved game keeps the scenario it was created with (see the tool's header)
      record mapping-drift WARN "$last"
      echo "WARN mapping-drift: $last (append new eventMappings where you can)"
      cat "$WORKDIR/mapdrift.txt"
    else
      record mapping-drift FAIL "$last"
      echo "FAIL mapping-drift: $last"
      cat "$WORKDIR/mapdrift.txt"
    fi
  else
    record mapping-drift FAIL "tools/check_mapping_index_drift.rb missing"
  fi
fi

# ---- dungeon graphs: regenerate, compare with HEAD, restore ----
if [ "$NEED_GRAPH" = 1 ]; then
  GRAPH_RESTORE="$WORKDIR/graph-restore"
  mkdir -p "$GRAPH_RESTORE"
  gfail=0
  gdetail=""
  for id in "${SCENARIO_IDS[@]}"; do
    src="scenarios/$id/scenario.json.erb"
    [ -f "$src" ] || { gfail=$((gfail + 1)); gdetail="$gdetail missing:$id"; continue; }
    for ext in json md html; do
      gf="scenarios/$id/dungeon_graph.$ext"
      if [ -f "$gf" ]; then
        mkdir -p "$GRAPH_RESTORE/scenarios/$id"
        cat "$gf" > "$GRAPH_RESTORE/$gf"
      fi
    done
    if [ ! -f "$ROOT/scripts/generate_dungeon_graph.rb" ]; then
      gfail=$((gfail + 1))
      gdetail="$gdetail no-generator"
      echo "FAIL dungeon-graph: scripts/generate_dungeon_graph.rb missing"
      continue
    fi
    LANG=C.UTF-8 "$PRE_RUBY" "$ROOT/scripts/generate_dungeon_graph.rb" "$src" > "$WORKDIR/graph_$id.txt" 2>&1
    rc=$?
    if [ "$rc" -ne 0 ]; then
      gfail=$((gfail + 1))
      gdetail="$gdetail $id:generate-exit$rc"
      echo "FAIL dungeon-graph $id: generator exit $rc"
      continue
    fi
    for ext in json md html; do
      gf="scenarios/$id/dungeon_graph.$ext"
      if [ ! -f "$gf" ]; then
        gfail=$((gfail + 1))
        gdetail="$gdetail $id:missing-$ext"
        echo "FAIL dungeon-graph $id: $gf was not written"
        continue
      fi
      if ! git cat-file -e "HEAD:$gf" 2>/dev/null; then
        gfail=$((gfail + 1))
        gdetail="$gdetail $id:$ext-uncommitted"
        echo "FAIL dungeon-graph $id: $gf is not committed"
        continue
      fi
      head_sum="$(git show "HEAD:$gf" | git hash-object --stdin)"
      now_sum="$(git hash-object "$gf")"
      if [ "$head_sum" != "$now_sum" ]; then
        gfail=$((gfail + 1))
        gdetail="$gdetail $id:$ext-stale"
        echo "FAIL dungeon-graph $id: $gf does not match a fresh generate; regenerate and commit"
      fi
    done
  done
  if [ "$gfail" -eq 0 ]; then
    record dungeon-graph PASS "${SCENARIO_IDS[*]}"
  else
    record dungeon-graph FAIL "$gdetail"
  fi
fi

# ---- scenario text grep (warning) ----
if [ "$NEED_TEXT_GREP" = 1 ]; then
  hits_file="$WORKDIR/grep_hits.txt"
  : > "$hits_file"
  ids_file="$WORKDIR/changed_ids.txt"
  : > "$ids_file"
  texts_file="$WORKDIR/changed_texts.txt"
  : > "$texts_file"
  for id in "${ALL_SCENARIO_IDS[@]}"; do
    git diff "$MERGE_BASE" -- "scenarios/$id" >> "$WORKDIR/scen.diff" 2>/dev/null || true
  done
  if [ -f "$WORKDIR/scen.diff" ]; then
    grep -E '^[+-].*"id":[[:space:]]*"' "$WORKDIR/scen.diff" \
      | sed -n 's/.*"id":[[:space:]]*"\([^"]*\)".*/\1/p' | sort -u >> "$ids_file" || true
    grep -E '^[+-].*"npcId":[[:space:]]*"' "$WORKDIR/scen.diff" \
      | sed -n 's/.*"npcId":[[:space:]]*"\([^"]*\)".*/\1/p' | sort -u >> "$ids_file" || true
    # Edited spoken / display lines: added strings of 12+ characters.
    grep -E '^\+' "$WORKDIR/scen.diff" | grep -vE '^\+\+\+' \
      | sed -n 's/.*"\([^"]\{12,\}\)"/\1/p' | sort -u | head -40 >> "$texts_file" || true
  fi
  while IFS= read -r needle; do
    [ -n "$needle" ] || continue
    [ "${#needle}" -lt 3 ] && continue
    git grep -lF -e "$needle" -- 'test/js' 'test' ':!test/dummy' ':!test/fixtures/files' 2>/dev/null \
      | sed "s|^|id $needle: |" >> "$hits_file" || true
  done < <(sort -u "$ids_file")
  while IFS= read -r needle; do
    [ -n "$needle" ] || continue
    git grep -lF -e "$needle" -- 'test/js' 'test/**/*golden*' 'test/fixtures' 'test/support' 2>/dev/null \
      | sed "s|^|text: |" >> "$hits_file" || true
  done < "$texts_file"
  if [ -s "$hits_file" ]; then
    record test-grep WARN "check these tests"
    echo "WARN test-grep: check these tests"
    sort -u "$hits_file"
  else
    record test-grep PASS "no test or golden hits"
  fi
fi

# ---- rubocop ----
if [ "${#RUBY_FILES[@]}" -gt 0 ]; then
  if [ -x "$ROOT/bin/rubocop" ] || [ -f "$ROOT/bin/rubocop" ]; then
    if [ -z "${BUNDLE_PATH:-}" ] && [ ! -f "$ROOT/.bundle/config" ] && [ ! -d "$ROOT/vendor/bundle" ]; then
      record rubocop FAIL "BUNDLE_PATH unset and no vendor/bundle (worktree needs the main tree's gems)"
      echo "FAIL rubocop: set BUNDLE_PATH to the main checkout's vendor/bundle"
    else
      (cd "$ROOT" && bin/rubocop --format simple "${RUBY_FILES[@]}") > "$WORKDIR/rubocop.txt" 2>&1
      rc=$?
      last="$(grep -E 'files? inspected' "$WORKDIR/rubocop.txt" | tail -1 || true)"
      if [ "$rc" -eq 0 ]; then
        record rubocop PASS "$last"
      else
        record rubocop FAIL "$last"
        echo "FAIL rubocop"
        cat "$WORKDIR/rubocop.txt"
      fi
    fi
  else
    record rubocop FAIL "bin/rubocop missing"
  fi
fi

# ---- combat golden ----
if [ "$GOLDEN_NEEDED" = 1 ]; then
  if [ -f "$ROOT/tools/combat-stats-dump.mjs" ] && [ -f "$ROOT/test/fixtures/combat_stats_golden.json" ]; then
    node "$ROOT/tools/combat-stats-dump.mjs" --check > "$WORKDIR/golden.txt" 2>&1
    rc=$?
    if [ "$rc" -eq 0 ]; then
      record combat-golden PASS "$(tail -1 "$WORKDIR/golden.txt")"
    else
      record combat-golden FAIL "$(tail -1 "$WORKDIR/golden.txt")"
      echo "FAIL combat-golden: golden differs; update test/fixtures/combat_stats_golden.json in this PR if the change is intended"
    fi
  else
    record combat-golden SKIP "dump tool or golden missing"
  fi
fi

# ---- copy lists (warning) ----
if [ "${#JS_ENGINE[@]}" -gt 0 ]; then
  copy_warn=0
  : > "$WORKDIR/copy_warn.txt"
  for eng in "${JS_ENGINE[@]}"; do
    [ -f "$eng" ] || continue
    base="$(basename "$eng")"
    # Newly added static imports in this branch.
    mapfile -t NEW_IMPORTS < <(
      git diff "$MERGE_BASE" -- "$eng" | grep -E '^\+.*import .* from ' \
        | sed -n "s/.*from ['\"]\\([^'\"]*\\)['\"].*/\\1/p" | sed '/^$/d' | sort -u
    )
    [ "${#NEW_IMPORTS[@]}" -gt 0 ] || continue
    # Tests that copy this engine file into a harness.
    mapfile -t COPY_TESTS < <(git grep -lF -e "$base" -- 'test/js/*.test.mjs' 'test/js/**/*.mjs' 2>/dev/null | sort -u)
    for t in "${COPY_TESTS[@]+"${COPY_TESTS[@]}"}"; do
      [ -f "$t" ] || continue
      grep -qE 'copyFileSync|writeFileSync' "$t" || continue
      for imp in "${NEW_IMPORTS[@]}"; do
        ibase="$(basename "$imp")"
        if ! grep -qF "$ibase" "$t"; then
          echo "$t copies $base but does not list newly imported $ibase" >> "$WORKDIR/copy_warn.txt"
          copy_warn=1
        fi
      done
    done
  done
  if [ "$copy_warn" = 1 ]; then
    record copy-lists WARN "new static import missing from a harness copy list"
    echo "WARN copy-lists:"
    cat "$WORKDIR/copy_warn.txt"
  else
    record copy-lists PASS
  fi
fi

if [ "$QUICK" != 1 ] && [ "$SEL_NEEDED" = 1 ]; then
  sel_t0=$SECONDS
  select_scenario_tests
  echo "test pick for ${SEL_IDS[*]:-no id}: ${#SEL_TESTS[@]} from scenario-tests.rb and ink names ($((SECONDS - sel_t0)) s); broad pick: ${SEL_BROAD:-no}"
fi
# ---- JS tests ----
if [ "$QUICK" = 1 ]; then
  record rails-tests SKIP "--quick"
  print_quick_js
  if [ "${#QUICK_JS[@]}" -eq 0 ]; then
    if [ "${#QUICK_LEFT[@]}" -eq 0 ]; then
      record js-tests SKIP "--quick"
    else
      record js-tests WARN "none run, ${#QUICK_LEFT[@]} left out by PRE_PR_QUICK_JS_CAP"
    fi
  else
    quick_t0=$SECONDS
    # One file at a time needs far less memory than the suite, whatever the number of files picked.
    heavy js-tests "$WORKDIR/js.txt" --mem-need 3 bin/test-js -j 1 "${QUICK_JS[@]}"
    rc=$?
    last="$(grep -E '^Files: ' "$WORKDIR/js.txt" | tail -1 || true)"
    quick_note="${#QUICK_JS[@]} files, $((SECONDS - quick_t0)) s with any wait for a slot; ${last:-no summary, exit $rc}"
    [ "${#QUICK_LEFT[@]}" -eq 0 ] || quick_note+="; ${#QUICK_LEFT[@]} more not run"
    if [ "$rc" -eq 0 ] && [ "${#QUICK_LEFT[@]}" -gt 0 ]; then
      record js-tests WARN "$quick_note"
    elif [ "$rc" -eq 0 ]; then
      record js-tests PASS "$quick_note"
    else
      record js-tests FAIL "$quick_note"
      echo "FAIL js-tests"
      grep -E '^Failed: |FAIL|not ok' "$WORKDIR/js.txt" | head -20 || true
    fi
  fi
  # ---- T5 goldens ----
  if [ "$T5_UNREAD" = 1 ]; then
    record t5-goldens WARN "cannot read DeductionT5::SCENARIOS from $T5_LIST; goldens not checked"
    echo "WARN t5-goldens: cannot read DeductionT5::SCENARIOS from $T5_LIST; goldens not checked for ${T5_CHANGED[*]}"
  elif [ "${#T5_IDS[@]}" -gt 0 ]; then
    if [ -z "${BUNDLE_PATH:-}" ] && [ ! -f "$ROOT/.bundle/config" ] && [ ! -d "$ROOT/vendor/bundle" ]; then
      record t5-goldens FAIL "BUNDLE_PATH unset and no vendor/bundle"
    else
      t5_t0=$SECONDS
      heavy t5-goldens "$WORKDIR/t5.txt" --mem-need 3 \
        env RBENV_VERSION="${RBENV_VERSION:-2.7.8}" bin/rails test "${T5_TESTS[@]}" -n "$(t5_filter "${T5_IDS[@]}")"
      rc=$?
      last="$(grep -E '^[0-9]+ runs, ' "$WORKDIR/t5.txt" | tail -1 || true)"
      t5_note="${T5_IDS[*]}, $((SECONDS - t5_t0)) s with any wait for a slot; ${last:-no summary, exit $rc}"
      if [ "$rc" -eq 0 ] && [[ "$last" =~ ^[1-9] ]]; then
        record t5-goldens PASS "$t5_note"
      elif [ "$rc" -eq 0 ]; then
        record t5-goldens WARN "$t5_note"
        echo "WARN t5-goldens: no T5 test ran for ${T5_IDS[*]}; check the test names against the filter"
      else
        record t5-goldens FAIL "$t5_note"
        echo "FAIL t5-goldens"
        tail -30 "$WORKDIR/t5.txt"
        t5_bad=0
        for id in "${T5_IDS[@]}"; do
          grep -qF -e "#test_T5_${id}:_" "$WORKDIR/t5.txt" || continue
          t5_bad=1
          echo "FAIL t5-goldens: the saved golden for $id differs (or its test errored; see above)."
          echo "  If the change is intended, re-record $id only:"
          echo "    DEDUCTION_T5_WRITE=1 bin/rails test ${T5_TESTS[*]} -n '$(t5_filter "$id")'"
          echo "  then check the difference and add a dated note in $T5_LIST."
        done
        [ "$t5_bad" = 1 ] || echo "FAIL t5-goldens: the tests did not get as far as comparing a golden (${T5_IDS[*]})"
      fi
    fi
  fi
else
  mapfile -t JS_PICK < <(pick_js_tests)
  if [ "${#JS_PICK[@]}" -eq 0 ]; then
    if [ "${#JS_ENGINE[@]}" -gt 0 ] || [ "${#JS_TESTS_CHANGED[@]}" -gt 0 ] || [ "$NEED_INK" = 1 ]; then
      record js-tests WARN "no matching test/js files"
    else
      record js-tests SKIP "not needed"
    fi
  elif [ -x "$ROOT/bin/test-js" ] || [ -f "$ROOT/bin/test-js" ]; then
    heavy js-tests "$WORKDIR/js.txt" --mem-need js-suite bin/test-js "${JS_PICK[@]}"
    rc=$?
    last="$(grep -E '^Files: ' "$WORKDIR/js.txt" | tail -1 || true)"
    if [ "$rc" -eq 0 ]; then
      record js-tests PASS "${#JS_PICK[@]} files $last"
    else
      record js-tests FAIL "${#JS_PICK[@]} files $last"
      echo "FAIL js-tests"
      grep -E '^Failed: |FAIL' "$WORKDIR/js.txt" | head -20 || true
    fi
  else
    # Fall back to node on each file (bin/test-js absent in a stub repo).
    jsfail=0
    for t in "${JS_PICK[@]}"; do
      node "$t" > "$WORKDIR/js_one.txt" 2>&1 || jsfail=$((jsfail + 1))
    done
    if [ "$jsfail" -eq 0 ]; then
      record js-tests PASS "${#JS_PICK[@]} files"
    else
      record js-tests FAIL "$jsfail of ${#JS_PICK[@]} files"
    fi
  fi

  mapfile -t RB_PICK < <(pick_rails_tests)
  if [ "${#RB_PICK[@]}" -eq 0 ]; then
    if [ "${#RUBY_FILES[@]}" -gt 0 ]; then
      record rails-tests WARN "no matching Rails tests"
    else
      record rails-tests SKIP "not needed"
    fi
  elif [ -z "${BUNDLE_PATH:-}" ] && [ ! -f "$ROOT/.bundle/config" ] && [ ! -d "$ROOT/vendor/bundle" ]; then
    record rails-tests FAIL "BUNDLE_PATH unset and no vendor/bundle"
  else
    heavy rails-tests "$WORKDIR/rails.txt" --mem-need rails-suite \
      env RBENV_VERSION="${RBENV_VERSION:-2.7.8}" bin/rails test "${RB_PICK[@]}"
    rc=$?
    last="$(grep -E '^[0-9]+ runs, ' "$WORKDIR/rails.txt" | tail -1 || true)"
    if [ "$rc" -eq 0 ]; then
      record rails-tests PASS "${#RB_PICK[@]} files $last"
    else
      record rails-tests FAIL "${#RB_PICK[@]} files $last"
      echo "FAIL rails-tests"
      tail -30 "$WORKDIR/rails.txt"
    fi
  fi
fi

# ---- table ----
echo
echo "check            result  detail"
echo "---------------  ------  ------"
for name in trailers backlog-doubles foreign-graphs route-folders ink-routes validator mapping-drift dungeon-graph test-grep rubocop combat-golden copy-lists js-tests t5-goldens rails-tests; do
  [ -n "${RESULT[$name]:-}" ] || continue
  printf '%-15s  %-6s  %s\n' "$name" "${RESULT[$name]}" "${DETAIL[$name]}"
done

if [ "$FAILED" = 1 ]; then
  echo "PRE-PR FAIL"
  exit 1
fi
if [ "$WARNED" = 1 ]; then
  echo "PRE-PR PASS (warnings)"
  exit 0
fi
echo "PRE-PR PASS"
exit 0
