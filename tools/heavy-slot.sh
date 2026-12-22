#!/usr/bin/env bash
# Run one heavy test command in a machine-wide slot, so that several streams do not run the JS suite,
# Rails tests and ink routes all at once beside the browsers of the live proofs.
#
#   tools/heavy-slot.sh bin/test-js                      wait for a slot, run, free it
#   tools/heavy-slot.sh --label rails bin/rails test ... the label shown to whoever is waiting
#   tools/heavy-slot.sh --out FILE cmd ...               send the command's stdout and stderr to FILE
#                                                        (this script's own lines stay on stderr)
#   tools/heavy-slot.sh --while-pid PID cmd ...          stop waiting (exit 75) once PID has gone
#   tools/heavy-slot.sh --status                         list the slots and who holds them
#
# Exits with the command's own status. Usage errors exit 2.
#
# How it works: a slot is a kernel lock (flock) on one of HEAVY_SLOT_COUNT files in the repository's shared
# git directory, which every worktree and every sandboxed session on this machine sees, and which no tmp
# sweep empties. This process holds the lock and the command does not inherit it, so when this process ends
# for any reason, kill -9 included, the slot is free at once. Nothing has to be cleaned up afterwards.
#
# Not used by: the merge bot (train-check.sh has its own lock and calls bin/test-js and run-ink-routes.sh
# directly), CI, and the ops capture (bin/ops-golden-compare locks itself; do not wrap it in this).
#
# Env:
#   HEAVY_SLOT_SKIP=1     do not queue: run straight away, taking no slot (urgent runs)
#   HEAVY_SLOT_COUNT      slots on this machine (default 2; use the same number everywhere)
#   HEAVY_SLOT_MAX_WAIT   seconds to wait before running anyway (default 2700), so hung runs cannot stop
#                         every stream
#   HEAVY_SLOT_POLL       seconds between tries (default 3)
#   HEAVY_SLOT_DIR        folder for the lock files (tests use it)
#   HEAVY_SLOT_HELD       set for the command, so a nested call runs inside the slot it already has
set -uo pipefail

usage() {
  echo "usage: tools/heavy-slot.sh [--label NAME] [--out FILE] [--while-pid PID] command [args...] | --status" >&2
  exit 2
}

LABEL="" OUT="" WHILE_PID="" STATUS=0
while [ $# -gt 0 ]; do
  case "$1" in
    --label) [ $# -ge 2 ] || usage; LABEL="$2"; shift 2 ;;
    --out) [ $# -ge 2 ] || usage; OUT="$2"; shift 2 ;;
    --while-pid) [ $# -ge 2 ] || usage; WHILE_PID="$2"; shift 2 ;;
    --status) STATUS=1; shift ;;
    --) shift; break ;;
    -*) usage ;;
    *) break ;;
  esac
done
[ "$STATUS" = 1 ] || [ $# -gt 0 ] || usage
[[ "$WHILE_PID" =~ ^[0-9]*$ ]] || usage
LABEL="${LABEL:-$(basename -- "${1:-status}")}"

number() { if [[ "$1" =~ ^[1-9][0-9]{0,6}$ ]]; then echo "$1"; else echo "$2"; fi; }
COUNT="$(number "${HEAVY_SLOT_COUNT:-}" 2)"
MAX_WAIT="$(number "${HEAVY_SLOT_MAX_WAIT:-}" 2700)"
POLL="$(number "${HEAVY_SLOT_POLL:-}" 3)"

say() { echo "heavy-slot: $*" >&2; }

# Fd 9 is the lock: closed for the command, so only this process holds the slot.
run() {
  if [ -n "$OUT" ]; then "$@" > "$OUT" 2>&1 9>&-; else "$@" 9>&-; fi
  exit $?
}

if [ "$STATUS" = 0 ]; then
  [ -z "${HEAVY_SLOT_HELD:-}" ] || run "$@"
  if [ "${HEAVY_SLOT_SKIP:-}" = 1 ]; then say "queue skipped for $LABEL"; run "$@"; fi
fi

DIR="${HEAVY_SLOT_DIR:-}"
if [ -z "$DIR" ]; then
  common="$(git rev-parse --git-common-dir 2>/dev/null)" && DIR="$(cd "$common" 2>/dev/null && pwd)/be-heavy-slots"
fi
if ! command -v flock >/dev/null || [ -z "$DIR" ] || ! mkdir -p "$DIR" 2>/dev/null || [ ! -w "$DIR" ]; then
  none="no queue here (needs flock and a writable git directory)"
  if [ "$STATUS" = 1 ]; then say "$none"; exit 0; fi
  say "$none; running $LABEL straight away"
  run "$@"
fi

holder() { local line=""; IFS= read -r line < "$DIR/slot.$1" 2>/dev/null; echo "${line:-unknown}"; }

# Take slot $1 on fd 9 without waiting. >> creates the file and keeps the holder's line.
try_slot() { exec 9>>"$DIR/slot.$1" && flock -n 9; }

if [ "$STATUS" = 1 ]; then
  for ((i = 1; i <= COUNT; i++)); do
    if try_slot "$i"; then echo "slot $i free"; else echo "slot $i held by $(holder "$i")"; fi
    exec 9>&-
  done
  exit 0
fi

started=$SECONDS
told=0
while :; do
  if [ -n "$WHILE_PID" ] && ! kill -0 "$WHILE_PID" 2>/dev/null; then
    say "$LABEL not run: process $WHILE_PID has gone"
    exit 75
  fi
  for ((i = 1; i <= COUNT; i++)); do
    if try_slot "$i"; then
      echo "$LABEL, pid $$, $PWD, since $(date +%H:%M)" > "$DIR/slot.$i"
      [ "$told" = 1 ] && say "$LABEL starts after $((SECONDS - started)) s"
      export HEAVY_SLOT_HELD="$i"
      run "$@"
    fi
    exec 9>&-
  done
  if [ $((SECONDS - started)) -ge "$MAX_WAIT" ]; then
    say "no slot after $MAX_WAIT s; running $LABEL anyway"
    run "$@"
  fi
  if [ "$told" = 0 ]; then
    told=1
    holders=""
    for ((i = 1; i <= COUNT; i++)); do holders="$holders [$(holder "$i")]"; done
    say "$LABEL waits for one of $COUNT slots, held by$holders (urgent: HEAVY_SLOT_SKIP=1)"
  fi
  sleep "$POLL"
done
