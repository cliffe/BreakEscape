#!/usr/bin/env bash
# Runs every scripts/ink_runtime_check/*_routes/*.json route with that folder's route.js
# (one route per node call). Prints the full output of each failing route, then one summary line:
#   ink-routes exit N: X routes, Y failed
# and the failing route names after it. Exit 0 when none failed, else 1.
#   tools/run-ink-routes.sh [repo-root] [--list] [--folder NAME_routes]... [--only KEY...]
# With --only (TO1), a route runs when its .json or its folder's route.js contains one of the KEYs
# (fixed strings: scenario ids, ink file stems), and also when neither names a mission at all
# ("mission" or scenarios/<x>), so a route whose target cannot be told from its text is never skipped.
# The summary line then ends "(N skipped)". An empty KEY list is refused (exit 2): pass no --only to run all.
# --folder (repeatable, before --only) also runs every route in that *_routes folder; with --folder and
# no --only, only those folders run. --only must come last: every word after it is a key.
# --list runs nothing: it prints each route that would run, then "ink-routes list: X of Y routes".
set -uo pipefail
if [ "$#" -gt 0 ] && [[ "$1" != --* ]]; then ROOT_ARG="$1"; shift; else ROOT_ARG="$(dirname "$0")/.."; fi
USAGE="usage: tools/run-ink-routes.sh [repo-root] [--list] [--folder NAME_routes]... [--only KEY...]"
ONLY=0; KEYS=(); LIST=0; FOLDERS=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --list) LIST=1; shift ;;
    --folder)
      [[ "${2:-}" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*_routes$ ]] || { echo "run-ink-routes: --folder needs a *_routes folder name" >&2; exit 2; }
      FOLDERS+=("$2"); shift 2 ;;
    --only)
      shift; ONLY=1; KEYS=("$@"); set --
      [ "${#KEYS[@]}" -gt 0 ] || { echo "run-ink-routes: --only needs at least one key" >&2; exit 2; }
      for k in "${KEYS[@]}"; do [ -n "$k" ] || { echo "run-ink-routes: empty key" >&2; exit 2; }; done ;;
    *) echo "$USAGE" >&2; exit 2 ;;
  esac
done
ROOT="$(cd "$ROOT_ARG" && pwd)" || exit 2
cd "$ROOT" || exit 2
GREP_KEYS=()
for k in "${KEYS[@]+"${KEYS[@]}"}"; do GREP_KEYS+=(-e "$k"); done
wanted() { # $1 route.js, $2 route json: 0 = run it. grep reads the files itself: a pipe from cat could
  # die of SIGPIPE when grep -q stops early, and under pipefail that would read as "no key" (TO1 R1).
  grep -qF "${GREP_KEYS[@]}" -- "$1" "$2" && return 0
  grep -qE '"mission"|scenarios/[A-Za-z0-9_]' -- "$1" "$2" && return 1
  return 0
}
in_folders() { # $1 folder name: 0 = named by --folder
  local f
  for f in "${FOLDERS[@]+"${FOLDERS[@]}"}"; do [ "$f" = "$1" ] && return 0; done
  return 1
}
SCOPED=0; { [ "$ONLY" = 1 ] || [ "${#FOLDERS[@]}" -gt 0 ]; } && SCOPED=1
total=0; failed=0; skipped=0; names=()
for dir in scripts/ink_runtime_check/*_routes; do
  [ -f "$dir/route.js" ] || continue
  for r in "$dir"/*.json; do
    [ -f "$r" ] || continue
    if [ "$SCOPED" = 1 ] && ! in_folders "${dir##*/}" && { [ "$ONLY" = 0 ] || ! wanted "$dir/route.js" "$r"; }; then
      skipped=$((skipped+1)); continue
    fi
    total=$((total+1))
    if [ "$LIST" = 1 ]; then echo "$r"; continue; fi
    if ! out="$(node "$dir/route.js" "$r" 2>&1)"; then
      failed=$((failed+1)); names+=("$r")
      echo "=== FAIL $r"; echo "$out" | grep -E 'FAIL|Error|\[result\]' | head -8
    fi
  done
done
if [ "$LIST" = 1 ]; then echo "ink-routes list: $total of $((total+skipped)) routes"; exit 0; fi
rc=0; [ "$failed" -ne 0 ] && rc=1
extra=""; [ "$SCOPED" = 1 ] && extra=" ($skipped skipped)"
echo "ink-routes exit $rc: $total routes, $failed failed$extra"
for n in "${names[@]+"${names[@]}"}"; do echo "  failing: $n"; done
exit "$rc"
