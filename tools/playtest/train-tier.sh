#!/usr/bin/env bash
# Sorts a train's changed files into a check tier for train-check.sh. Reads one repo-relative path per
# line on stdin (git diff --name-only main...HEAD), run from the repo root, and prints one line:
#   light <why>   every file is prose, a video tool or a handover file: markdown outside the code folders
#                 (or an allowlisted per-scenario prose doc), tools/video/, or tmp/handover/
#   tts <why>     every file is light or voice audio (tts_cache/), and at least one is audio
#   docs <why>    every file is light or voice audio, and at least one is a NAMED_DOCS doc that a test names
#                 but nothing reads; the line ends "named docs: <path> ...". train-check.sh runs the
#                 tests that name those docs (and the tts tests when there is audio)
#   ink <why>     at least one ink source or compiled JSON (scenarios/<id>/ink/<file>.ink|.json), and
#                 every other file is light, tts or ink. A test naming an ink path does not send it
#                 to full: the ink tier runs the tests that read ink.
#   scenario <why> at least one scenarios/<id>/scenario.json.erb, and every other file is light or tts. The
#                 line ends "ids: <id> ...". train-check.sh validates those scenarios, runs mapdrift and the
#                 tests tools/playtest/scenario-tests.rb picks for the ids. An id that runtime code, a test
#                 fixture or the dummy app names goes to full, as does a deleted scenario, and a scenario
#                 with ink or a named doc in the same train.
#   ruby <why>    every file is engine Ruby: *.rb under app/ (not app/views, app/assets or app/javascript) or
#                 under config/ (not config/break_escape). The line is "ruby <n> files: <a> app, <c> config".
#                 A test naming the file does not send it to full: train-check.sh runs the whole Rails suite
#                 and the JS tests tools/playtest/scenario-tests.rb --ruby picks (which include the tests
#                 that name it), and only when the tier gate is green (see train-check.sh). Ruby with any
#                 other file, light ones included, is full.
#   full <why>    anything else, an empty list, or a non-ink, non-scenario file whose path or name a test mentions
# A file counts as light or tts only when no test, script or tool names it (its path or its file name),
# so a doc a test reads (the realism index, README_scenario_design.md) sends the train to the full check.
# Exit 0 whatever the tier; exit 2 on a usage error.
# "train-tier.sh --runtime-ids ID..." prints, one per line, the ids that runtime code, a Rails fixture or
# the dummy app names (the ids the scenario tier sends to full). The ink tier keeps its broad test pick
# for those, since tests can read their ink without naming them.
set -uo pipefail
RT_MODE=0
if [ "${1:-}" = --runtime-ids ]; then shift; RT_MODE=1
elif [ "$#" -ne 0 ]; then echo "usage: git diff --name-only main...HEAD | $0   or   $0 --runtime-ids ID..." >&2; exit 2; fi
RUNTIME_IDS=("$@")

# Folders whose markdown may be read by code or served: never light.
CODE_DIRS='^(scenarios|test|public|app|lib|config|bin|db|scripts|tools/playtest)/'
# Where a mention makes a file count as read by tests.
MENTION_DIRS=(test scripts tools/playtest bin)
# Per-scenario prose beside scenario.json.erb. Nothing in test/, scripts/, tools/, bin/, app/, lib/
# or public/ reads these names (globs and folder walks included). mentioned() still applies, so an
# exact-path mention (m04 STORY_FACTS.md) still sends that file to full. dungeon_graph.md,
# LIGHTING_PLAN.md, CONTRACT.md and README.md stay off this list: code reads or generates them.
# Deeper paths (scenarios/<id>/office_life/, planning/) stay full. Ink files are classified below.
SCENARIO_PROSE_MD='^(STORY_FACTS|ROOM_DRESSING|POV_BACKGROUNDS|DECISIONS_PENDING|DIALOGUE_REVIEW|DIALOGUE_EDIT_NOTES|PUZZLE_CHAINS_PLAN|ALIGNMENT_PLAN|DESIGN_REVIEW|DESIGN_REREVIEW_1|IMPROVEMENT_LOOP_LOG|CYBOK_MAPPING|VM_INTEGRATION|VOICING_PREP|PASS4_PLAYTEST|PASS2_IMPROVEMENTS|PLAYTEST|TESTING_WALKTHROUGH|SOLUTION_GUIDE|information_pack|labsheet|TODO)\.md$'
# One scenario folder, the ink folder, one file: source or compiled JSON. Nothing deeper, and not
# an .ink sitting beside scenario.json.erb.
INK_FILE='^scenarios/[^/]+/ink/[^/]+\.(ink|json)$'
# A scenario's source, and nothing else in its folder (dungeon_graph.*, mission.json, maps stay full).
SCENARIO_FILE='^scenarios/([^/]+)/scenario\.json\.erb$'
# Where a scenario id makes the scenario tier unsafe: runtime code reads that scenario by name (the server,
# the engine and the smoke games run it), Rails fixtures (test/fixtures/*.yml) make games of it, or the dummy
# app names it. Fixture JSON under test/fixtures is data a test loads: scenario-tests.rb picks that test. A scenario
# train cannot see those readers, so the id goes to full.
FULL_ID_DIRS=(app lib config public/break_escape/js db 'test/fixtures/*.yml' test/dummy)

# Exit 0 when something in FULL_ID_DIRS names <id> as a whole word (letters, digits, _ and - join names),
# 1 when nothing does, 2 or more when git grep fails (callers treat that as "named": fail closed).
id_read_at_runtime() {
  local id="$1" re
  re="(^|[^A-Za-z0-9_-])$(printf '%s' "$id" | sed 's/[][\.*^$+?(){}|]/\\&/g')([^A-Za-z0-9_-]|\$)"
  git grep -qE -e "$re" -- "${FULL_ID_DIRS[@]}" 2>/dev/null
}

if [ "$RT_MODE" = 1 ]; then
  for id in ${RUNTIME_IDS[@]+"${RUNTIME_IDS[@]}"}; do
    id_read_at_runtime "$id"; rc=$?
    if [ "$rc" -eq 0 ]; then echo "$id"
    elif [ "$rc" -ne 1 ]; then echo "train-tier.sh: git grep failed (rc $rc) looking for $id" >&2; exit 3; fi
  done
  exit 0
fi

# scenarios/<one folder>/<allowlisted name>: prose, not "markdown in a code folder".
scenario_prose_doc() {
  local f="$1" base
  [[ "$f" =~ ^scenarios/[^/]+/[^/]+$ ]] || return 1
  base="${f##*/}"
  [[ "$base" =~ $SCENARIO_PROSE_MD ]]
}

# Docs that tests name but nothing reads (TO1 item 2, checked 19 Dec 2026): every mention in a test file
# is a comment, and every mention anywhere else in the mention folders is pinned here as file:count. A
# mention that is not pinned (a script or test helper that might read the doc) sends the doc back to
# full until someone checks it and updates the pin. Test files are *_test.rb and *.test.mjs.
# README_scenario_design.md is not here: door-gates-sound, validator-room-preload and
# validator-social-followups read it together with engine JS, the schema and the validator.
declare -A NAMED_DOCS=(
  [AGENTS.md]='scripts/ink_runtime_check/dialoguelint.mjs:2 scripts/validate_scenario.rb:1 tools/playtest/signin-fit.mjs:1'
  [docs/IDEAS_BACKLOG.md]=''
)
# Exit 0 when <path> is a NAMED_DOCS doc whose mentions outside test files match its pin exactly.
named_doc_ok() {
  local path="$1" base got
  [ "${NAMED_DOCS[$path]+set}" = set ] || return 1
  base="$(basename "$path")"
  got="$(git grep -cF -e "$base" -- "${MENTION_DIRS[@]}" ':!tools/playtest/train-tier.sh' ':!test/js/train-tier.test.mjs' 2>/dev/null \
    | grep -vE '(_test\.rb|\.test\.mjs):[0-9]+$' | sort | tr '\n' ' ')"
  [ "${got% }" = "$(printf '%s\n' ${NAMED_DOCS[$path]} | sort | tr '\n' ' ' | sed 's/ $//')" ]
}

mentioned() {
  local path="$1" base
  base="$(basename "$path")"
  # Tracked files only (git grep): a test reads only what is committed, and test/dummy/log is huge.
  # The tier script and its test name allowlisted paths in order to classify them; that is not a read.
  git grep -qF -e "$path" -- "${MENTION_DIRS[@]}" ':!tools/playtest/train-tier.sh' ':!test/js/train-tier.test.mjs' 2>/dev/null && return 0
  # The bare file name too (a test may join folder pieces), unless several tracked files share it
  # (SKILL.md, INDEX.md, README.md): a mention of a shared name does not single this file out.
  local same
  same="$(git ls-files | grep -cE "(^|/)$(printf '%s' "$base" | sed 's/[][\.*^$]/\\&/g')$")"
  if [ "${same:-0}" -le 1 ] && git grep -qF -e "$base" -- "${MENTION_DIRS[@]}" ':!tools/playtest/train-tier.sh' ':!test/js/train-tier.test.mjs' 2>/dev/null; then return 0; fi
  return 1
}

# Engine Ruby the ruby tier takes: app/**/*.rb outside views, assets and javascript, config/**/*.rb outside
# config/break_escape (the realism catalog and its schema, which the validator reads).
ruby_file() {
  case "$1" in
    app/views/*|app/assets/*|app/javascript/*|config/break_escape/*) return 1 ;;
    app/*.rb|config/*.rb) return 0 ;;
  esac
  return 1
}

# A full verdict stops early: read the rest of stdin first, or a writer still sending a long list
# (train-check.sh's printf under pipefail) dies of SIGPIPE and the tier is reported as failed.
full() { echo "full $1"; cat >/dev/null; exit 0; }

n=0; audio=0; video=0; handover=0; ink=0; scen=0; rb_app=0; rb_config=0; named=(); ids=()
while IFS= read -r f; do
  [ -n "$f" ] || continue
  n=$((n + 1))
  case "$f" in
    tts_cache/*) audio=$((audio + 1)); continue ;;
    tools/video/*) kind=video ;;
    # Session handover notes, review-page sources and proof evidence: written by agents and proof scripts,
    # read by no test or code (a test or script naming the exact file still sends it to full, below).
    tmp/handover/*) kind=handover ;;
    *.md) if scenario_prose_doc "$f"; then kind=md
          elif [[ "$f" =~ $CODE_DIRS ]]; then full "$f is markdown in a code folder"; fi
          kind=md ;;
    *) if ruby_file "$f"; then
         kind=ruby
         # Ruby goes alone: a light file before it has already been counted.
         [ $((n - 1)) -eq $((rb_app + rb_config)) ] || full "$f needs the full check"
         # A ruby path gone from HEAD (deleted, or a rename's old side) may still be required elsewhere.
         [ -f "$f" ] || full "$f is deleted or renamed"
       elif [[ "$f" =~ $INK_FILE ]]; then kind=ink
       elif [[ "$f" =~ $SCENARIO_FILE ]]; then
         kind=scenario; id="${BASH_REMATCH[1]}"
         [ -f "$f" ] || full "$f is deleted or renamed"
         id_read_at_runtime "$id"; rc=$?
         [ "$rc" -eq 0 ] && full "$f: runtime code, a fixture or the dummy app names $id"
         [ "$rc" -ne 1 ] && full "$f: could not check whether runtime code names $id (git grep rc $rc)"
         ids+=("$id")
       else full "$f needs the full check"; fi ;;
  esac
  # Tests name ink paths by design; the ink tier runs those tests. Every other kind still goes to
  # full when a test or script names it (video tools stay exempt, as before), unless it is a
  # NAMED_DOCS doc whose mentions match its pin.
  # Scenario sources too: the scenario tier picks the tests that name the id or the path.
  # Ruby too: the ruby tier picks the tests that name the file.
  if [ "$kind" != video ] && [ "$kind" != ink ] && [ "$kind" != scenario ] && [ "$kind" != ruby ] && mentioned "$f"; then
    if [ "$kind" = md ] && named_doc_ok "$f"; then named+=("$f")
    else full "$f is named by a test or script"; fi
  fi
  [ "$kind" = video ] && video=$((video + 1))
  [ "$kind" = handover ] && handover=$((handover + 1))
  [ "$kind" = ink ] && ink=$((ink + 1))
  [ "$kind" = scenario ] && scen=$((scen + 1))
  if [ "$kind" = ruby ]; then case "$f" in app/*) rb_app=$((rb_app + 1)) ;; *) rb_config=$((rb_config + 1)) ;; esac; fi
done

if [ "$n" -eq 0 ]; then echo "full no changed files against the base"; exit 0; fi
rb=$((rb_app + rb_config))
if [ "$rb" -gt 0 ] && [ "$rb" -ne "$n" ]; then echo "full ruby source with other files in one train"; exit 0; fi
if [ "$rb" -gt 0 ]; then echo "ruby $n files: $rb_app app, $rb_config config"; exit 0; fi
# Ink and a named doc in one train: rare, and neither tier runs the other's tests, so check it all.
if [ "$ink" -gt 0 ] && [ "${#named[@]}" -gt 0 ]; then echo "full ink together with named docs: ${named[*]}"; exit 0; fi
# A scenario with ink or a named doc: each tier runs only its own tests, so check it all.
if [ "$scen" -gt 0 ] && [ "$ink" -gt 0 ]; then echo "full scenario source and ink in one train"; exit 0; fi
if [ "$scen" -gt 0 ] && [ "${#named[@]}" -gt 0 ]; then echo "full scenario source and a named doc (${named[*]}) in one train"; exit 0; fi
if [ "$scen" -gt 0 ]; then
  echo "scenario $n files: $scen scenario, $audio voice audio, $video video tool, $handover handover, $((n - scen - audio - video - handover)) markdown; ids: $(printf '%s\n' "${ids[@]}" | sort -u | tr '\n' ' ' | sed 's/ $//')"
  exit 0
fi
if [ "$ink" -gt 0 ]; then echo "ink $n files: $ink ink, $audio voice audio, $video video tool, $handover handover, $((n - ink - audio - video - handover)) markdown"; exit 0; fi
if [ "${#named[@]}" -gt 0 ]; then
  echo "docs $n files: $audio voice audio, $video video tool, $handover handover, $((n - audio - video - handover)) markdown; named docs: ${named[*]}"
  exit 0
fi
if [ "$audio" -gt 0 ]; then echo "tts $n files: $audio voice audio, $video video tool, $handover handover, $((n - audio - video - handover)) markdown"; exit 0; fi
echo "light $n files: $video video tool, $handover handover, $((n - video - handover)) markdown"
