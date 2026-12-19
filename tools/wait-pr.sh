#!/usr/bin/env bash
# Wait for a BreakEscape PR to merge or close, then exit with its state.
# Run it in the background from a session that depends on the PR: the exit
# wakes that session with the result, so nobody has to relay "it landed".
#
#   tools/wait-pr.sh <pr-number> [--interval SECONDS] [--timeout SECONDS]
#
# Exit codes: 0 merged, 1 closed without merging, 2 usage, 124 timed out.
# On merge it prints the merge commit and origin/main's head after a fetch.
# WAIT_PR_GH overrides the gh binary (tests).
set -u
GH="${WAIT_PR_GH:-gh}"
REPO="${WAIT_PR_REPO:-cliffe/BreakEscape}"
interval=120; timeout=86400; pr=""
while [ $# -gt 0 ]; do
  case "$1" in
    --interval) interval="${2:-}"; shift 2 ;;
    --timeout)  timeout="${2:-}"; shift 2 ;;
    [0-9]*)     pr="$1"; shift ;;
    *) echo "usage: $0 <pr-number> [--interval S] [--timeout S]" >&2; exit 2 ;;
  esac
done
[[ "$pr" =~ ^[0-9]+$ && "$interval" =~ ^[0-9]+$ && "$timeout" =~ ^[0-9]+$ ]] || {
  echo "usage: $0 <pr-number> [--interval S] [--timeout S]" >&2; exit 2; }

start=$(date +%s)
while :; do
  out="$("$GH" pr view "$pr" --repo "$REPO" --json state,mergeCommit \
          -q '.state + " " + (.mergeCommit.oid // "")' 2>/dev/null)"
  state="${out%% *}"; commit="${out#* }"
  case "$state" in
    MERGED)
      git fetch -q origin 2>/dev/null
      echo "PR #$pr MERGED as ${commit:0:10}; origin/main is $(git rev-parse --short=10 origin/main 2>/dev/null || echo unknown)"
      exit 0 ;;
    CLOSED)
      echo "PR #$pr CLOSED without merging"; exit 1 ;;
  esac
  if [ $(( $(date +%s) - start )) -ge "$timeout" ]; then
    echo "PR #$pr still ${state:-unknown} after ${timeout}s"; exit 124
  fi
  sleep "$interval"
done
