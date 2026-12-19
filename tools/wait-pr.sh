#!/usr/bin/env bash
# Wait for a BreakEscape PR to merge or close, then exit with its state.
# Run it in the background from a session that depends on the PR: the exit
# wakes that session with the result, so nobody has to relay "it landed".
#
#   tools/wait-pr.sh <pr-number> [--interval SECONDS] [--timeout SECONDS]
#
# Exit codes: 0 merged, 1 closed without merging, 2 usage, 3 gh kept failing
# (no auth or network: 15 failed checks in a row), 124 timed out.
# On merge it prints the merge commit and origin/main's head after a fetch.
# The interval has a floor of 10 s. WAIT_PR_GH overrides the gh binary and
# WAIT_PR_MIN_INTERVAL the floor (tests only).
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

min="${WAIT_PR_MIN_INTERVAL:-10}"
if [ "$interval" -lt "$min" ]; then interval="$min"; fi
max_fail=15; fails=0
start=$(date +%s)
while :; do
  errf="$(mktemp)"
  out="$("$GH" pr view "$pr" --repo "$REPO" --json state,mergeCommit \
          -q '.state + " " + (.mergeCommit.oid // "")' 2>"$errf")"
  rc=$?; err="$(head -c 300 "$errf")"; rm -f "$errf"
  state="${out%% *}"; commit="${out#* }"
  if [ "$rc" -ne 0 ] || [ -z "$state" ]; then
    fails=$((fails + 1))
    if [ $((fails % 5)) -eq 0 ]; then echo "gh failed $fails times in a row: ${err:-no output}" >&2; fi
    if [ "$fails" -ge "$max_fail" ]; then
      echo "PR #$pr: gh failed $fails checks in a row, giving up: ${err:-no output}"; exit 3
    fi
  else
    fails=0
  fi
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
