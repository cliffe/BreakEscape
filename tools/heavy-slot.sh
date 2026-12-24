#!/usr/bin/env bash
# Run one heavy command in a machine-wide slot, so that several streams do not run the JS suite, Rails tests
# and ink routes all at once, and so that only a few headless browsers run at a time.
#
#   tools/heavy-slot.sh bin/test-js                      wait for a slot, run, free it
#   tools/heavy-slot.sh --label rails bin/rails test ... the label shown to whoever is waiting
#   tools/heavy-slot.sh --out FILE cmd ...               send the command's stdout and stderr to FILE
#                                                        (this script's own lines stay on stderr)
#   tools/heavy-slot.sh --while-pid PID cmd ...          stop waiting (exit 75) once PID has gone
#   tools/heavy-slot.sh --mem-need GB cmd ...            the memory a tests run needs, in whole GB, or js-suite or
#                                                        rails-suite for those figures (pre-pr.sh passes these);
#                                                        without it the need is guessed from the command
#   tools/heavy-slot.sh --pool browser node drv.mjs      use the browser pool (own-browser drivers; start them
#                                                        in the background when --status shows it full)
#   tools/heavy-slot.sh --pool browser --hold            take a slot, print one line on stdout, keep the slot
#                                                        until stdin closes (playtest-session.js uses this);
#                                                        stdin closing while it waits gives up (exit 75)
#   tools/heavy-slot.sh --status                         list both pools, who holds each slot and for how long,
#                                                        who waits, and how many waiters have given up
#   tools/heavy-slot.sh --git-dir                        print the git directory whose folder holds the locks
#                                                        (test/support/test_database_sets.rb uses this)
#
# Pools have their own lock files and never block each other: "tests" (the default, 2 slots) and "browser"
# (6 slots; a waiter goes ahead anyway after 15 minutes, or see "Memory wait" below). Exits with the command's own status. Usage errors exit 2.
#
# How it works: a slot is a kernel lock (flock) on one file per slot in the repository's shared git directory,
# which every worktree and every sandboxed session on this machine sees, and which no tmp sweep empties. This
# process holds the lock and the command does not inherit it, so when this process ends for any reason, kill
# -9 included, the slot is free at once. Nothing has to be cleaned up afterwards. A separate clone uses the
# folder of the checkout on this machine that it was cloned from, so its runs count with everyone else's; a clone
# with no such checkout keeps its own. HEAVY_SLOT_DIR overrides both.
#
# Order: first come, first served within each pool. A waiter puts a ticket file beside the slots, named by its
# arrival time and flocked by the waiter for as long as it waits. Only the first live ticket (the head) tries the
# slots, every HEAVY_SLOT_HEAD_POLL seconds; the others block on the flock of the ticket just ahead of them. A
# ticket whose lock is free belongs to a waiter that has gone (kill -9 included, PIDs not involved), so whoever
# finds it removes it, and nobody waits for it. A waiter that gives up, or whose caller goes, drops its ticket.
# Each give-up after the max wait adds one line to give-up.log beside the lock files (all worktrees share it).
# Order follows the wall clock: a clock stepped back puts newcomers ahead until it catches up.
#
# Memory wait: the head tries for a slot only when memory allows, and holds no slot while it waits. All of:
# MemAvailable is at least the run's need; memory pressure ("full avg10") is under the limit; and MemAvailable is
# at least the run's need plus the needs of every run, in either pool, that started (and is still going) within
# the last GAP seconds, so a run just started has time to use its memory. A browser run needs NEED_BROWSER. A
# tests run needs HEAVY_SLOT_MEM_NEED if set, else --mem-need, else a figure by its command (see guess_need
# below: a full JS or Rails suite, a small run with files named, or in between for a command it does not know);
# the figures sit together near the top of this script. Slot files and tickets record the need on their third
# line. A file that is missing or unreadable (macOS) passes; inside a container the host's figures are used. A
# need above the machine's memory is cut to three quarters of it. After the max wait a waiter stops looking at
# memory and takes the next free slot. One that was short of memory or under pressure runs without a slot only
# if every slot is still held at twice the max wait. Order, --while-pid and --hold are the same as for a slot
# wait. HEAVY_SLOT_SKIP=1 and nested calls do not look at memory.
#
# A starved tests run holds back new browsers: once the tests head has been short of memory (below its need or
# under pressure; not waiting for a slot or the gap) for HEAVY_SLOT_BROWSER_HOLD_AFTER seconds in all, its ticket
# gets a fourth line, and browser waiters do not start until it starts, gives up, dies or stops responding (not
# merely until memory is back: a browser needs less, so it would pass the head at the gap). Running
# browsers are not touched, a browser still goes at its own max wait, and one asked for from inside a tests run
# (HEAVY_SLOT_HELD set) ignores the hold. --status names the run holding browsers back.
#
# A stopped waiter (Ctrl-Z, SIGSTOP, a frozen sandbox) keeps its ticket lock, so every waiter also touches its
# own ticket each time round its loop. A ticket that is locked but untouched for HEAVY_SLOT_STALE seconds is
# skipped, never removed, and --status marks it "not responding"; when its waiter resumes it has its old place
# again. A wrong skip only lets two waiters try for a slot at once, and the slot lock keeps that safe.
#
# Copies of this script from before the queue (other worktrees, not yet merged with main) take no ticket and
# poll every 3 s. They still work and never block the queue, but they are not in order: when a slot frees, an
# old waiter beats the head about one time in twelve (0.5 s head poll against a 3 s poll), and among
# themselves old waiters race as before. --status cannot list old waiters, and they log no give-ups. New
# waiters never wait longer than the max wait, whatever old copies do.
#
# run-ink-routes.sh runs itself through the tests pool. Not used by: the merge bot (train-check.sh has its own
# lock, calls bin/test-js directly and run-ink-routes.sh with HEAVY_SLOT_SKIP=1; its smoke step launches its
# own browser), CI, video captures and the ops capture (bin/ops-golden-compare locks itself; do not wrap it
# in this).
#
# Env:
#   HEAVY_SLOT_SKIP=1     do not queue: run straight away, taking no slot (urgent runs)
#   HEAVY_SLOT_COUNT      tests slots on this machine (default 2; use the same number everywhere)
#   HEAVY_SLOT_MAX_WAIT   seconds a tests waiter waits before running anyway (default 2700), so hung runs
#                         cannot stop every stream (twice this after a memory wait, see above)
#   HEAVY_SLOT_BROWSER_COUNT, HEAVY_SLOT_BROWSER_MAX_WAIT   the same for the browser pool (6, 900)
#   HEAVY_SLOT_POLL       seconds a waiter behind the head blocks on the ticket ahead before it looks again
#                         (default 3, and never more than a third of HEAVY_SLOT_STALE)
#   HEAVY_SLOT_HEAD_POLL  seconds between the head's tries for a slot (default 0.5; a --hold waiter also
#                         checks stdin this often)
#   HEAVY_SLOT_STALE      seconds without a touch before a waiter's ticket is skipped (default 15)
#   HEAVY_SLOT_REPEAT     seconds between "still waiting" lines (default 180)
#   HEAVY_SLOT_DIR        folder for the lock files, in place of the main checkout's (tests use it)
#   HEAVY_SLOT_MEM_NEED   whole GB that must be available before a tests run starts, over --mem-need and the
#                         figure by command ("off" or 0 for no memory check: no floor, pressure or gap)
#   HEAVY_SLOT_BROWSER_MEM_NEED   the same for the browser pool (default NEED_BROWSER)
#   HEAVY_SLOT_BROWSER_HOLD_AFTER seconds a tests head is short of memory before new browsers wait for it
#                         (default 600; 0 never)
#   HEAVY_SLOT_MEM_PRESSURE       "full avg10" must be under this (default 10)
#   HEAVY_SLOT_MEM_GAP    seconds after another run of the pool starts before the next may (default 20, 0 allowed)
#   HEAVY_SLOT_MEMINFO, HEAVY_SLOT_PRESSURE       the files read (tests use them)
#   HEAVY_SLOT_HELD       set for the command, so a nested call runs inside the slot it already has
#                         (HEAVY_SLOT_HELD_BROWSER for the browser pool: each pool has its own mark). A
#                         waiter that gives up after the max wait sets it to "gave-up", so a nested call in
#                         that pool goes straight on too; "none" marks a run with no queue here (no flock or no
#                         writable lock folder). A nested call in the other pool still queues. Anything
#                         the command leaves running (a server) inherits the mark, so it skips that queue too
#   HEAVY_SLOT_MEM_CAP    memory cap for the command's systemd scope (default 8G, any MemoryMax value; "off"
#                         for no scope)
#   HEAVY_SLOT_SCOPED     set for a command that has its own scope, so a nested call makes no second one
#
# Memory: each command runs in its own user scope (heavy-POOL-*.scope) with MemoryMax, so that running out of
# memory kills that run alone and not the editor's scope with every session in it. Without systemd-run or a
# user bus (CI, containers), or if a trial scope cannot be made, the command runs directly. Swap is off for
# the run (swapping is what stalls the whole PC). An exit of 137 in a scope prints one line naming the cap.
# After the command, a scope that is still loaded with no process in it (systemd can miss the emptying when
# inotify runs short) is stopped; one with processes left running is left alone.
set -uo pipefail

usage() {
  echo "usage: tools/heavy-slot.sh [--pool NAME] [--label NAME] [--out FILE] [--while-pid PID] [--mem-need GB] command [args...]" >&2
  echo "       tools/heavy-slot.sh [--pool NAME] [--label NAME] [--while-pid PID] [--mem-need GB] --hold | [--pool NAME] --status | --git-dir" >&2
  exit 2
}

# The git directory the clone with git directory $1 was made from, when that is a checkout on this machine that
# can be written to: one it borrows objects from (git clone --shared or --reference), else its origin if that is
# a local path. Nothing when there is none. A GIT_DIR from a hook must not answer for the origin's folder.
clone_source() (
  unset GIT_DIR GIT_COMMON_DIR GIT_WORK_TREE
  try() { if [ "${1##*/}" = .git ] && [ "$1" != "$own" ] && [ -w "$1" ]; then echo "$1"; exit 0; fi; }
  own="$1"
  if [ -r "$own/objects/info/alternates" ]; then
    while IFS= read -r from; do
      [ -z "$from" ] || try "$(cd "$own/objects" 2>/dev/null && cd "$from/.." 2>/dev/null && pwd -P)"
    done < "$own/objects/info/alternates"
  fi
  from="$(git --git-dir="$own" config --get remote.origin.url 2>/dev/null)"
  from="${from#file://}"
  case "$from" in
    /* | ./* | ../*) try "$(cd "$own/.." 2>/dev/null && cd "$from" 2>/dev/null && cd "$(git rev-parse --git-common-dir 2>/dev/null)" 2>/dev/null && pwd -P)" ;;
  esac
)

# The main checkout's git directory, from anywhere in it, a worktree or a clone. Fails outside a repository.
main_git_dir() {
  local dir from
  dir="$(git rev-parse --git-common-dir 2>/dev/null)" && dir="$(cd "$dir" 2>/dev/null && pwd -P)" && [ -n "$dir" ] || return 1
  # A clone of a clone leads back to the main checkout in a few steps; the limit ends a loop.
  for _ in 1 2 3 4 5 6 7 8; do
    from="$(clone_source "$dir")"
    [ -n "$from" ] || break
    dir="$from"
  done
  echo "$dir"
}

LABEL="" OUT="" WHILE_PID="" STATUS=0 HOLD=0 POOL="" MEM_NEED_ARG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --label) [ $# -ge 2 ] || usage; LABEL="$2"; shift 2 ;;
    --mem-need) [ $# -ge 2 ] || usage; MEM_NEED_ARG="$2"; shift 2 ;;
    --out) [ $# -ge 2 ] || usage; OUT="$2"; shift 2 ;;
    --while-pid) [ $# -ge 2 ] || usage; WHILE_PID="$2"; shift 2 ;;
    --pool) [ $# -ge 2 ] || usage; POOL="$2"; shift 2 ;;
    --hold) HOLD=1; shift ;;
    --status) STATUS=1; shift ;;
    --git-dir) [ $# -eq 1 ] || usage; main_git_dir; exit ;;
    --) shift; break ;;
    -*) usage ;;
    *) break ;;
  esac
done
if [ "$STATUS" = 1 ] || [ "$HOLD" = 1 ]; then [ $# -eq 0 ] || usage; else [ $# -gt 0 ] || usage; fi
[ "$STATUS" = 0 ] || [ "$HOLD" = 0 ] || usage
[[ "$WHILE_PID" =~ ^[0-9]*$ ]] || usage
[[ "$MEM_NEED_ARG" =~ ^([1-9][0-9]{0,3}|js-suite|rails-suite)?$ ]] || usage
POOLS=(tests browser)
if [ -n "$POOL" ]; then
  case "$POOL" in tests|browser) ;; *) echo "heavy-slot: no pool called $POOL (tests or browser)" >&2; usage ;; esac
  POOLS=("$POOL")
fi
POOL="${POOL:-tests}"
CMD=("$@")
LABEL="${LABEL:-$(basename -- "${1:-$POOL}")}"

say() { echo "heavy-slot: $*" >&2; }
number() { if [[ "$1" =~ ^[1-9][0-9]{0,6}$ ]]; then echo "$1"; else echo "$2"; fi; }
POLL="$(number "${HEAVY_SLOT_POLL:-}" 3)"
HEAD_POLL="${HEAVY_SLOT_HEAD_POLL:-0.5}"
[[ "$HEAD_POLL" =~ ^([1-9][0-9]{0,3}|[0-9]{1,3}\.[0-9]{1,3})$ ]] && [[ ! "$HEAD_POLL" =~ ^[0.]+$ ]] || HEAD_POLL=0.5
REPEAT="$(number "${HEAVY_SLOT_REPEAT:-}" 180)"
STALE="$(number "${HEAVY_SLOT_STALE:-}" 15)"
# The longest block on the ticket ahead. A healthy waiter touches its ticket at least this often.
AHEAD_WAIT=$((STALE / 3))
[ "$AHEAD_WAIT" -ge 1 ] || AHEAD_WAIT=1
[ "$AHEAD_WAIT" -le "$POLL" ] || AHEAD_WAIT="$POLL"

MEMINFO="${HEAVY_SLOT_MEMINFO:-/proc/meminfo}"
PRESSURE="${HEAVY_SLOT_PRESSURE:-/proc/pressure/memory}"
PRESSURE_MAX="$(number "${HEAVY_SLOT_MEM_PRESSURE:-}" 10)"
GAP="${HEAVY_SLOT_MEM_GAP:-20}"
[[ "$GAP" =~ ^(0|[1-9][0-9]{0,6})$ ]] || GAP=20
HOLD_AFTER="${HEAVY_SLOT_BROWSER_HOLD_AFTER:-600}"
[[ "$HOLD_AFTER" =~ ^(0|[1-9][0-9]{0,6})$ ]] || HOLD_AFTER=600
TESTS_COUNT="$(number "${HEAVY_SLOT_COUNT:-}" 2)"
BROWSER_COUNT="$(number "${HEAVY_SLOT_BROWSER_COUNT:-}" 6)"

# Whole GB a tests run needs. Recorded peaks of each run's scope on 22 Dec 2026: all ink routes 1.9 GB, pre-pr.sh
# --quick at most 0.6 GB, and nothing else over 1.9 GB. The small figure is the largest peak with half as much
# again on top. No full suite was recorded, so both suites ask for the scope's own cap, the most they can use.
NEED_SMALL=3        # ink routes, pre-pr.sh --quick, bin/test-js or bin/rails test with files named
NEED_UNKNOWN=4      # a command or script with none of the known runs in it: twice the largest recorded peak
NEED_JS_SUITE=8     # bin/test-js with no file named, and pre-pr.sh's js-tests step (--mem-need js-suite)
NEED_RAILS_SUITE=8  # bin/rails test with no file named, and pre-pr.sh's rails-tests step (--mem-need rails-suite)
NEED_BROWSER=3      # every browser run
# The larger full suite: a tests --hold, pre-pr.sh without --quick, and a tests ticket or slot file from an older
# copy (no need line).
NEED_FULL=$((NEED_JS_SUITE > NEED_RAILS_SUITE ? NEED_JS_SUITE : NEED_RAILS_SUITE))
MANY_FILES=20       # this many files named, or more, counts as the full suite (a glob the shell has filled in)

# 0 when a word names a file: it has a slash or ends .rb, .js or .mjs (with or without :line). An option's value
# such as "--seed 1" or "-n test_x" does not, nor does a folder, a pattern or VAR=value, so those runs count as
# the full suite.
is_file() {
  [[ "$1" != -* && "$1" != *[*?=]* ]] && [[ "$1" == */* || "$1" =~ \.(rb|js|mjs)(:[0-9]+)?$ ]] && [ ! -d "$1" ]
}
# 0 for a word that only leads into the command: env, VAR=value, bash, timeout, then.
is_leader() {
  case "$1" in
    env|bash|sh|time|timeout|nice|ionice|nohup|setsid|stdbuf|flock|xargs|exec|eval|command|bundle|ruby|sudo|prlimit|xvfb-run|systemd-run|if|then|else|do|while|until|!|\{) return 0 ;;
  esac
  [[ "$1" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]
}
# Sets GUESS to the need of one command, given as words; empty for a command not known here. After a leader the
# words are searched for a known command, whatever the leader's own options are: a figure too high only waits,
# one too low is what runs the PC out of memory. A word with a space in it is shell text, for guess_text to read.
guess_words() {
  local base files=0 w
  GUESS=""
  if [ $# -gt 0 ] && is_leader "${1##*/}"; then
    while [ $# -gt 0 ]; do
      [[ "$1" == *[[:space:]]* ]] || case "${1##*/}" in run-ink-routes.sh|pre-pr.sh|test-js|rails|rake) break ;; esac
      shift
    done
  fi
  [ $# -gt 0 ] || return 0
  base="${1##*/}"
  shift
  if [ "$base" = rails ] || [ "$base" = rake ]; then
    case "$base ${1:-}" in *" t"|*" test"|*" test:"*) shift ;; "rake ") ;; *) return 0 ;; esac
    base=rails
  fi
  for w in "$@"; do ! is_file "$w" || files=$((files + 1)); done
  [ "$files" -lt "$MANY_FILES" ] || files=0
  case "$base" in
    run-ink-routes.sh) GUESS="$NEED_SMALL" ;;
    pre-pr.sh) GUESS="$NEED_FULL"; for w in "$@"; do [ "$w" != --quick ] || GUESS="$NEED_SMALL"; done ;;
    test-js) GUESS="$NEED_JS_SUITE"; [ "$files" = 0 ] || GUESS="$NEED_SMALL" ;;
    rails) GUESS="$NEED_RAILS_SUITE"; [ "$files" = 0 ] || GUESS="$NEED_SMALL" ;;
  esac
}
# Sets GUESS from shell text (bash -c "..." or a script): the largest need of the known commands in it, a rough
# read that splits at line ends, ; & |, brackets and backquotes. Comments, quotes and redirections are dropped
# first, so that "bin/test-js > /tmp/out" names no file.
guess_text() {
  local line best="" words
  while IFS= read -r line; do
    read -ra words <<< "$line"
    [ "${#words[@]}" -gt 0 ] || continue
    guess_words "${words[@]}"
    [ -z "$GUESS" ] || [ "${best:-0}" -ge "$GUESS" ] || best="$GUESS"
  done < <(printf '%s\n' "${1//\\$'\n'/ }" | sed -E "s/(^|[[:space:]])#.*//; s/[\"']//g; s/[0-9&]*[<>]+&?[[:space:]]*[^[:space:];&|()]*//g" | tr ';&|()`' '[\n*]')
  GUESS="$best"
}
# Sets GUESS, the need of the command to run. A script that is not known by name is read for known commands.
guess_need() {
  local i=0 w
  if [ "${#CMD[@]}" -eq 0 ]; then GUESS="$NEED_FULL"; return 0; fi
  guess_words "${CMD[@]}"
  [ -z "$GUESS" ] || return 0
  while [ "$i" -lt "${#CMD[@]}" ]; do
    w="${CMD[$i]}"
    i=$((i + 1))
    if is_leader "${CMD[0]##*/}" && [[ "$w" =~ ^-[a-z]*c$ ]]; then
      guess_text "${CMD[$i]:-}"
      break
    fi
    if [[ "$w" == *.sh ]] && [ -f "$w" ] && [ -r "$w" ]; then
      guess_text "$(head -c 65536 -- "$w" | tr -d '\0')"
      break
    fi
  done
  GUESS="${GUESS:-$NEED_UNKNOWN}"
}

# Sets PREFIX (lock file names), COUNT, MAX_WAIT, NEED and HELD_VAR for pool $1. The tests pool keeps the names it
# had before there were pools. A tests run's need: HEAVY_SLOT_MEM_NEED, else --mem-need, else by its command.
use_pool() {
  if [ "$1" = tests ]; then
    PREFIX=slot HELD_VAR=HEAVY_SLOT_HELD
    COUNT="$TESTS_COUNT"
    MAX_WAIT="$(number "${HEAVY_SLOT_MAX_WAIT:-}" 2700)"
    NEED="${HEAVY_SLOT_MEM_NEED:-}"
    [ "$NEED" = 0 ] && NEED=off
    if [ "$NEED" != off ] && [[ ! "$NEED" =~ ^[1-9][0-9]{0,3}$ ]]; then
      case "$MEM_NEED_ARG" in
        js-suite) NEED="$NEED_JS_SUITE" ;;
        rails-suite) NEED="$NEED_RAILS_SUITE" ;;
        "") guess_need; NEED="$GUESS" ;;
        *) NEED="$MEM_NEED_ARG" ;;
      esac
      [ -z "${HEAVY_SLOT_MEM_NEED:-}" ] || [ "$STATUS" = 1 ] || \
        say "HEAVY_SLOT_MEM_NEED=$HEAVY_SLOT_MEM_NEED is not a whole number of GB (1 to 9999) or off; using $NEED"
    fi
  else
    PREFIX=browser.slot HELD_VAR=HEAVY_SLOT_HELD_BROWSER
    COUNT="$BROWSER_COUNT"
    MAX_WAIT="$(number "${HEAVY_SLOT_BROWSER_MAX_WAIT:-}" 900)"
    NEED="${HEAVY_SLOT_BROWSER_MEM_NEED:-}"
    [ "$NEED" = 0 ] && NEED=off
    [ "$NEED" = off ] || NEED="$(number "$NEED" "$NEED_BROWSER")"
  fi
}
use_pool "$POOL"


# Sets SCOPE (the systemd-run command line that goes before CMD) and UNIT, empty to run CMD directly. The trial
# runs "true", so a scope that cannot be made never loses or repeats the command.
plan_scope() {
  SCOPE=() UNIT=""
  local cap="${HEAVY_SLOT_MEM_CAP:-8G}" exe flag
  [ "$cap" != off ] && [ -z "${HEAVY_SLOT_SCOPED:-}" ] || return 0
  command -v systemd-run >/dev/null && [ -S "${XDG_RUNTIME_DIR:-}/bus" ] || return 0
  # A missing or non-executable command (or a shell builtin) runs directly, to keep bash's 127 and 126.
  exe="$(type -P -- "${CMD[0]}")" && [ -x "$exe" ] || return 0
  # Newer systemd-run can rewrite $VAR in the arguments unless told not to; older ones lack the option.
  for flag in --expand-environment=no ""; do
    SCOPE=(systemd-run --user --scope --quiet --collect ${flag:+"$flag"} -p "MemoryMax=$cap" -p MemorySwapMax=0)
    if timeout 10 "${SCOPE[@]}" -- true </dev/null >/dev/null 2>&1 9>&-; then
      UNIT="heavy-$POOL-$$-$RANDOM$RANDOM"
      SCOPE+=("--unit=$UNIT" --)
      return 0
    fi
  done
  say "cannot make a memory-capped scope (HEAVY_SLOT_MEM_CAP=$cap); running $LABEL without one"
}

# Stop scope $UNIT if it is still loaded but has no process in it.
drop_empty_scope() {
  local cg
  cg="$(timeout 10 systemctl --user show -p ControlGroup --value "$UNIT.scope" 2>/dev/null 9>&-)" && [ -n "$cg" ] || return 0
  if grep -qx 'populated 1' "/sys/fs/cgroup$cg/cgroup.events" 2>/dev/null; then return 0; fi
  timeout 10 systemctl --user stop --no-block "$UNIT.scope" >/dev/null 2>&1 9>&-
}

run_command() {
  if [ -z "$UNIT" ]; then "${CMD[@]}"; else HEAVY_SLOT_SCOPED="$UNIT" "${SCOPE[@]}" "${CMD[@]}"; fi
}

# Go ahead: run the command, or for --hold print $1 on stdout. With a slot ($2 = slot, fd 9 locked) --hold keeps
# it until stdin closes. Fd 9 is closed for the command, so only this process holds the slot.
proceed() {
  if [ "$HOLD" = 1 ]; then
    echo "$1"
    if [ "${2:-}" = slot ]; then while IFS= read -r _; do :; done; fi
    exit 0
  fi
  plan_scope
  local rc
  if [ -n "$OUT" ]; then run_command > "$OUT" 2>&1 9>&-; else run_command 9>&-; fi
  rc=$?
  if [ -n "$UNIT" ]; then
    [ "$rc" != 137 ] || say "$LABEL was killed (exit 137); if it ran out of memory, its cap is ${HEAVY_SLOT_MEM_CAP:-8G} (HEAVY_SLOT_MEM_CAP)"
    drop_empty_scope
  fi
  exit "$rc"
}

if [ "$STATUS" = 0 ]; then
  if [ -n "${!HELD_VAR:-}" ]; then
    # A number is the slot an outer call holds; "gave-up" marks an outer call that waited and ran anyway, and
    # "none" one that found no queue here.
    if [[ "${!HELD_VAR}" =~ ^[0-9]+$ ]]; then proceed "inside $POOL slot ${!HELD_VAR}"; fi
    if [ "${!HELD_VAR}" = none ]; then proceed "inside a $POOL run with no queue here"; fi
    proceed "inside a $POOL run that gave up waiting"
  fi
  if [ "${HEAVY_SLOT_SKIP:-}" = 1 ]; then say "queue skipped for $LABEL"; proceed "no $POOL slot: queue skipped"; fi
fi

DIR="${HEAVY_SLOT_DIR:-}"
if [ -z "$DIR" ] && common="$(main_git_dir)"; then DIR="$common/be-heavy-slots"; fi
if ! command -v flock >/dev/null || [ -z "$DIR" ] || ! mkdir -p "$DIR" 2>/dev/null || [ ! -w "$DIR" ]; then
  none="no queue here (needs flock and a writable git directory)"
  if [ "$STATUS" = 1 ]; then say "$none"; exit 0; fi
  say "$none; running $LABEL straight away"
  # Marked, so that a script that queues itself (run-ink-routes.sh) does not come round again.
  export "$HELD_VAR=none"
  proceed "no $POOL slot: no queue here"
fi

ago() { if [ "$1" -lt 120 ]; then echo "$1 s"; else echo "$(($1 / 60)) min"; fi; }

# The line in slot or ticket file $1, and how long since (its second line is when it took the slot or joined).
# $2 is the verb: held or waited.
describe() {
  local line="" t=""
  { IFS= read -r line; IFS= read -r t; } 2>/dev/null < "$1"
  line="${line:-unknown}"
  [[ "$t" =~ ^[0-9]+$ ]] && line="$line, ${2:-held} $(ago $(($(date +%s) - t)))"
  echo "$line"
}
holder() { describe "$DIR/$PREFIX.$1" held; }

# Take slot $1 on fd 9 without waiting. >> creates the file and keeps the holder's lines.
try_slot() { exec 9>>"$DIR/$PREFIX.$1" && flock -n 9; }

GIVE_UP_LOG="$DIR/give-up.log"

# The readers below use bash builtins only: the head calls them every HEAD_POLL.
# Sets AVAIL_KB, TOTAL_KB and PRESSURE_NOW ("full avg10", whole part), each empty when it cannot be read.
read_memory() {
  local key value rest
  AVAIL_KB="" TOTAL_KB="" PRESSURE_NOW=""
  if [ -r "$MEMINFO" ]; then
    while read -r key value rest; do
      [ "$key" != MemTotal: ] || { [[ "$value" =~ ^[0-9]{1,12}$ ]] && TOTAL_KB="$value"; }
      [ "$key" != MemAvailable: ] || { [[ "$value" =~ ^[0-9]{1,12}$ ]] && AVAIL_KB="$value"; break; }
    done 2>/dev/null < "$MEMINFO"
  fi
  if [ -r "$PRESSURE" ]; then
    while read -r key value rest; do
      [ "$key" != full ] || { [[ "$value" =~ ^avg10=([0-9]{1,3})(\.[0-9]+)?$ ]] && PRESSURE_NOW="${BASH_REMATCH[1]}"; break; }
    done 2>/dev/null < "$PRESSURE"
  fi
}
# 0 when some slot of this pool is free. Fd 6 closes at once, which drops the lock taken to look.
free_slot() {
  local i r
  for ((i = 1; i <= COUNT; i++)); do
    [ -e "$DIR/$PREFIX.$i" ] || return 0
    { exec 6<"$DIR/$PREFIX.$i"; } 2>/dev/null || continue
    flock -n 6; r=$?
    exec 6<&-
    [ "$r" != 0 ] || return 0
  done
  return 1
}
# Sets RECENT_TESTS and RECENT_BROWSER, the slots of each pool taken under GAP seconds ago and still held, and
# RECENT_GB, what those runs need between them (both pools: a browser and a tests run share the same memory). A
# slot file's third line is its run's need. A file from an older copy has none: NEED_FULL is assumed for tests
# (older copies run anything) and NEED_BROWSER for browsers. That guess can hold others back only for GAP seconds
# after the older copy took its slot, since a slot counts here only while its start is under GAP s old.
count_started() {
  local i line t g now r pre cnt def
  RECENT_TESTS=0 RECENT_BROWSER=0 RECENT_GB=0
  printf -v now '%(%s)T' -1
  for pre in slot browser.slot; do
    if [ "$pre" = slot ]; then cnt="$TESTS_COUNT" def="$NEED_FULL"; else cnt="$BROWSER_COUNT" def="$NEED_BROWSER"; fi
    for ((i = 1; i <= cnt; i++)); do
      t="" g=""
      { IFS= read -r line; IFS= read -r t; IFS= read -r g; } 2>/dev/null < "$DIR/$pre.$i"
      [[ "$t" =~ ^[0-9]+$ ]] && [ $((now - t)) -lt "$GAP" ] || continue
      { exec 6<"$DIR/$pre.$i"; } 2>/dev/null || continue
      flock -n 6; r=$?
      exec 6<&-
      [ "$r" != 0 ] || continue
      if [ "$pre" = slot ]; then RECENT_TESTS=$((RECENT_TESTS + 1)); else RECENT_BROWSER=$((RECENT_BROWSER + 1)); fi
      if [[ "$g" =~ ^[0-9]{1,7}$ ]]; then RECENT_GB=$((RECENT_GB + g)); elif [ "$g" != off ]; then RECENT_GB=$((RECENT_GB + def)); fi
    done
  done
}
# Sets GB to $1 KB in GB with one decimal, rounded down; "?" when unknown.
gb() { if [ -n "$1" ]; then GB="$(($1 / 1048576)).$(($1 % 1048576 * 10 / 1048576))"; else GB="?"; fi; }
# 0 when a run of this pool may start as far as memory goes; else 1, with WHY in words. SHORT becomes 1 once
# memory has been below the need or under pressure (not for the gap alone); SHORT_NOW is 1 when it is so now.
memory_allows() {
  WHY="" SHORT_NOW=0
  [ "$NEED" != off ] || return 0
  read_memory
  if [ -n "$TOTAL_KB" ] && [ $((NEED * 1048576)) -gt "$TOTAL_KB" ]; then
    local cut=$((TOTAL_KB * 3 / 4 / 1048576))
    gb "$TOTAL_KB"
    say "the $POOL memory need of $NEED GB is more than this machine's $GB GB; using $cut GB"
    NEED="$cut"
  fi
  local need_kb=$((NEED * 1048576))
  gb "$AVAIL_KB"
  if [ -n "$AVAIL_KB" ] && [ "$AVAIL_KB" -lt "$need_kb" ]; then
    WHY="$GB GB free, $NEED GB needed" SHORT=1 SHORT_NOW=1
    return 1
  fi
  if [ -n "$PRESSURE_NOW" ] && [ "$PRESSURE_NOW" -ge "$PRESSURE_MAX" ]; then
    WHY="memory pressure $PRESSURE_NOW, limit $PRESSURE_MAX; $GB GB free, $NEED GB needed" SHORT=1 SHORT_NOW=1
    return 1
  fi
  # A run just started has not used its memory yet: this one waits until there is room for its own need and
  # the needs of every run started in the last GAP seconds, in either pool.
  [ "$GAP" -gt 0 ] && [ -n "$AVAIL_KB" ] || return 0
  count_started
  # With no free slot the wait is for a slot, not for memory.
  [ $((RECENT_TESTS + RECENT_BROWSER)) -gt 0 ] && [ "$AVAIL_KB" -lt $(((NEED + RECENT_GB) * 1048576)) ] && free_slot || return 0
  local runs="" n p
  for p in tests browser; do
    if [ "$p" = tests ]; then n="$RECENT_TESTS"; else n="$RECENT_BROWSER"; fi
    [ "$n" -gt 0 ] || continue
    if [ "$n" = 1 ] && [ "$p" = "$POOL" ]; then runs="$runs and another $p run"
    elif [ "$n" = 1 ]; then runs="$runs and a $p run"
    else runs="$runs and $n $p runs"; fi
  done
  WHY="${runs# and } started under $GAP s ago; $GB GB free, $((NEED + RECENT_GB)) GB needed"
  return 1
}

# The queue. A ticket is $PREFIX.wait.<arrival in ns>.<pid>.<random>, locked on fd 8 by its waiter. Its lines:
# who and when (the two that older copies read), the need in GB, and "hold <since> <short s>" while a tests head
# holds back new browsers.
TICKET="" JOIN_TMP="" TICKET_WHO="" TICKET_T="" HOLDING=0 SHORT_S=0
join_queue() {
  local tmp="$DIR/.$PREFIX.join.$$.$RANDOM" ns name
  # However this process ends from here (kill -9 apart), the temporary file goes with it.
  JOIN_TMP="$tmp"
  trap 'rm -f "$JOIN_TMP"' EXIT
  TICKET_WHO="$LABEL, pid $$, $PWD, since $(date +%H:%M)" TICKET_T="$(date +%s)"
  printf '%s\n%s\n%s\n' "$TICKET_WHO" "$TICKET_T" "$NEED" > "$tmp" 2>/dev/null || { rm -f "$tmp"; trap - EXIT; return 1; }
  # Locked before it gets its queue name, so nobody ever sees a live waiter's ticket unlocked.
  if ! { exec 8<"$tmp"; } 2>/dev/null || ! flock -n 8; then exec 8<&-; rm -f "$tmp"; trap - EXIT; return 1; fi
  ns="$(date +%s%N)"
  [[ "$ns" =~ ^[0-9]{19}$ ]] || ns="$(date +%s)000000000"
  name="$DIR/$PREFIX.wait.$ns.$$.$RANDOM$RANDOM"
  if ! mv -f "$tmp" "$name" 2>/dev/null; then exec 8<&-; rm -f "$tmp"; trap - EXIT; return 1; fi
  trap - EXIT
  TICKET="$name"
}
# Rewrite the ticket in place (its lock is on the file, so a new file would lose it), with the hold line if any.
write_ticket() {
  local h=""
  if [ "$HOLDING" = 1 ]; then printf -v h '%(%s)T' -1; h="hold $h $SHORT_S"; fi
  printf '%s\n%s\n%s\n%s' "$TICKET_WHO" "$TICKET_T" "$NEED" "${h:+$h$'\n'}" > "$TICKET" 2>/dev/null
}
# Removed first, then unlocked, so the waiter behind wakes to a queue without it.
leave_queue() { if [ -n "$TICKET" ]; then rm -f "$TICKET"; TICKET=""; fi; exec 8<&-; }
# Ticket file $1 still has its waiter. A ticket whose lock is free is removed: its waiter has gone.
alive() {
  local r=0
  { exec 7<"$1"; } 2>/dev/null || return 1
  if flock -n 7 8<&-; then rm -f "$1"; r=1; fi
  exec 7<&-
  return $r
}
# The waiter of live ticket $1 has not been round its loop for STALE seconds: stopped or frozen.
stale() {
  local touched now
  touched="$(stat -c %Y "$1" 2>/dev/null)" || return 1
  printf -v now '%(%s)T' -1
  [ $((now - touched)) -gt "$STALE" ]
}
# --hold: give up once the caller has closed stdin. Waits up to HEAD_POLL for something to read.
check_stdin() {
  local rc
  # read times out (status above 128) or, at end of input, fails at once.
  IFS= read -r -t "$HEAD_POLL" _
  rc=$?
  if [ "$rc" -ne 0 ] && [ "$rc" -le 128 ]; then leave_queue; say "$LABEL gave up: its caller closed stdin"; exit 75; fi
}
# Ticket key $1 (time.pid.random, from the file name) came before key $2.
before() {
  local a1="${1%%.*}" b1="${2%%.*}" a="${1#*.}" b="${2#*.}"
  local a2="${a%%.*}" b2="${b%%.*}" a3="${a#*.}" b3="${b#*.}"
  [[ "$a1$a2$a3$b1$b2$b3" =~ ^[0-9]+$ ]] || return 1
  [ "${#a1}" = 19 ] && [ "${#b1}" = 19 ] || return 1
  if ((10#$a1 != 10#$b1)); then ((10#$a1 < 10#$b1)); return; fi
  if ((10#$a2 != 10#$b2)); then ((10#$a2 < 10#$b2)); return; fi
  ((10#$a3 < 10#$b3))
}
# Sets AHEAD (the nearest responding ticket before ours, empty when this waiter is the head) and NAHEAD.
scan_queue() {
  AHEAD="" NAHEAD=0
  [ -n "$TICKET" ] || return 0
  local f k best="" mine="${TICKET##*/}"
  mine="${mine#"$PREFIX".wait.}"
  for f in "$DIR/$PREFIX".wait.*; do
    [ -e "$f" ] && [ "$f" != "$TICKET" ] || continue
    k="${f##*/}"; k="${k#"$PREFIX".wait.}"
    before "$k" "$mine" || continue
    alive "$f" || continue
    ! stale "$f" || continue
    NAHEAD=$((NAHEAD + 1))
    if [ -z "$best" ] || before "$best" "$k"; then best="$k" AHEAD="$f"; fi
  done
}
# 0 when a live, responding tests waiter holds back new browsers; sets HOLD_WHO (its first ticket line), HOLD_FOR
# (seconds it has held them) and HOLD_SHORT (seconds it has been short of memory). Only a ticket whose waiter
# still has its lock and still touches it counts, so a waiter that starts, gives up, dies or stops lets go.
tests_hold() {
  local f line t g h now
  HOLD_WHO="" HOLD_FOR=0 HOLD_SHORT=0
  printf -v now '%(%s)T' -1
  for f in "$DIR"/slot.wait.*; do
    [ -e "$f" ] || continue
    line="" t="" g="" h=""
    { IFS= read -r line; IFS= read -r t; IFS= read -r g; IFS= read -r h; } 2>/dev/null < "$f"
    [[ "$h" =~ ^hold\ ([0-9]{1,12})\ ([0-9]{1,9})$ ]] || continue
    HOLD_FOR=$((now - BASH_REMATCH[1])) HOLD_SHORT="${BASH_REMATCH[2]}"
    alive "$f" && ! stale "$f" || continue
    [ "$HOLD_FOR" -ge 0 ] || HOLD_FOR=0
    HOLD_SHORT=$((HOLD_SHORT + HOLD_FOR)) HOLD_WHO="$line"
    return 0
  done
  return 1
}

# One line per give-up after the max wait, in a log every worktree shares.
log_give_up() {
  local label="${LABEL//[$'\n\r']/ }"
  echo "$(date +%Y-%m-%dT%H:%M:%S) $POOL gave up after $limit s${1:+ waiting for memory ($1)}: $label, pid $$, $PWD" >> "$GIVE_UP_LOG" 2>/dev/null
}

# The third and fourth lines of ticket $1 in words: ", needs N GB" and, while it holds browsers back, ", holding
# new browsers back for T". Empty for a ticket from an older copy.
ticket_extra() {
  local line t g h now
  { IFS= read -r line; IFS= read -r t; IFS= read -r g; IFS= read -r h; } 2>/dev/null < "$1"
  if [ "$g" = off ]; then echo -n ", needs no memory check"; elif [[ "$g" =~ ^[0-9]{1,7}$ ]]; then echo -n ", needs $g GB"; fi
  if [[ "$h" =~ ^hold\ ([0-9]{1,12})\ [0-9]{1,9}$ ]]; then
    printf -v now '%(%s)T' -1
    echo -n ", holding new browsers back for $(ago $((now - BASH_REMATCH[1])))"
  fi
}
# Sorted ticket names of this pool.
tickets() { for f in "$DIR/$PREFIX".wait.*; do [ -e "$f" ] && echo "${f##*/}"; done | LC_ALL=C sort; }

# One --status line: memory now, and whether a run of each pool could start (queue aside). Tests runs differ in
# need, so the tests figure is that of the first waiter in the queue, or with nobody waiting the smallest, with
# the others in brackets.
memory_status() {
  local p parts="" can="" f g head
  for p in "${POOLS[@]}"; do
    use_pool "$p"
    POOL="$p"
    head=""
    if [ "$p" = tests ] && [ -z "${HEAVY_SLOT_MEM_NEED:-}" ]; then
      while IFS= read -r f; do
        [ -n "$f" ] && alive "$DIR/$f" && ! stale "$DIR/$f" || continue
        g=""; { IFS= read -r _; IFS= read -r _; IFS= read -r g; } 2>/dev/null < "$DIR/$f"
        if [ "$g" = off ] || [[ "$g" =~ ^[1-9][0-9]{0,6}$ ]]; then NEED="$g"; else NEED="$NEED_FULL"; fi
        head=1
        break
      done < <(tickets)
      [ -n "$head" ] || NEED="$NEED_SMALL"
    fi
    if ! memory_allows; then can="$can, $p no ($WHY)"
    elif [ "$p" = browser ] && tests_hold; then can="$can, $p no (new browsers held back for ${HOLD_WHO%%, pid *})"
    elif ! free_slot; then can="$can, $p no (all slots held)"
    else can="$can, $p yes"; fi
    if [ "$NEED" = off ]; then parts="$parts, $p needs nothing"
    elif [ -n "$head" ]; then parts="$parts, $p head needs $NEED GB"
    elif [ "$p" = tests ] && [ -z "${HEAVY_SLOT_MEM_NEED:-}" ]; then
      parts="$parts, $p needs $NEED GB (full JS suite $NEED_JS_SUITE, full Rails suite $NEED_RAILS_SUITE, other commands $NEED_UNKNOWN)"
    else parts="$parts, $p needs $NEED GB"; fi
  done
  read_memory
  gb "$AVAIL_KB"
  echo "memory: $GB GB free$parts, pressure ${PRESSURE_NOW:-?}; could start now: ${can#, }"
}

if [ "$STATUS" = 1 ]; then
  memory_status
  for p in "${POOLS[@]}"; do
    use_pool "$p"
    for ((i = 1; i <= COUNT; i++)); do
      if try_slot "$i"; then echo "$p slot $i free"; else echo "$p slot $i held by $(holder "$i")"; fi
      exec 9>&-
    done
    waiters=() n=0
    while IFS= read -r f; do
      [ -n "$f" ] && alive "$DIR/$f" || continue
      n=$((n + 1)); line="$p waiter $n: $(describe "$DIR/$f" waited)$(ticket_extra "$DIR/$f")"
      ! stale "$DIR/$f" || line="$line, not responding"
      waiters+=("$line")
    done < <(tickets)
    gave="$(grep -c "^[^ ]* $p gave up " "$GIVE_UP_LOG" 2>/dev/null)"
    gave="${gave:-0}"
    line="$p queue: $n waiting, $gave give-up"
    [ "$gave" = 1 ] || line="${line}s"
    line="$line logged"
    if [ "$gave" != 0 ]; then line="$line (last $(grep "^[^ ]* $p gave up " "$GIVE_UP_LOG" | tail -1 | cut -d' ' -f1))"; fi
    echo "$line"
    [ "$n" = 0 ] || printf '%s\n' "${waiters[@]}"
    if [ "$p" = browser ] && tests_hold; then
      echo "browser starts held back for $HOLD_WHO, for $(ago "$HOLD_FOR"): a tests run short of memory for $(ago "$HOLD_SHORT")"
    fi
  done
  exit 0
fi

started=$SECONDS last_look=$SECONDS
told=0
WHY="" SHORT=0 short_why="" last_try=0
join_queue || TICKET=""
while :; do
  if [ -n "$WHILE_PID" ] && ! kill -0 "$WHILE_PID" 2>/dev/null; then
    leave_queue
    say "$LABEL not run: process $WHILE_PID has gone"
    exit 75
  fi
  # Say this waiter is still going, before it judges anyone else.
  [ -z "$TICKET" ] || touch -c "$TICKET" 2>/dev/null
  scan_queue
  waited=$((SECONDS - started))
  # Every waiter looks at memory until the max wait, so that one behind the head knows it was short too. It does
  # so before it locks anything, so no slot is held while it waits. After the max wait memory no longer counts.
  WHY="" allowed=1 SHORT_NOW=0
  if [ "$waited" -lt "$MAX_WAIT" ]; then
    memory_allows || allowed=0
    [ "$SHORT" = 0 ] || [ -z "$WHY" ] || short_why="$WHY"
    # A browser waits while a tests run starved of memory holds new browsers back. Not counted as short of
    # memory: its limit is unchanged. Any HEAVY_SLOT_HELD skips the hold, because each value means a tests run is
    # already going and waits for this browser: a number (it holds a tests slot), "gave-up" (it runs without one
    # after its max wait) and "none" (no queue here). Holding would make that run wait on the starved head, which
    # waits for the memory that run keeps in use for longer: the two would wait on each other until a max wait.
    if [ "$POOL" = browser ] && [ "$allowed" = 1 ] && [ -z "${HEAVY_SLOT_HELD:-}" ] && tests_hold; then
      allowed=0
      hold_label="${HOLD_WHO%%, pid *}" hold_pid="${HOLD_WHO#*, pid }"
      WHY="new browsers held back for $hold_label (pid ${hold_pid%%,*}), a tests run short of memory for $(ago "$HOLD_SHORT")"
    fi
  fi
  # A tests head counts the time it is short of memory (not the time it waits for a slot or for the gap). Past
  # HOLD_AFTER its ticket says so, and new browsers wait for as long as it is the head: the line goes with the
  # ticket, once the slot file is written.
  if [ "$POOL" = tests ] && [ -n "$TICKET" ] && [ "$HOLD_AFTER" -gt 0 ]; then
    hold_now=0
    if [ -z "$AHEAD" ]; then
      hold_now="$HOLDING"
      [ "$SHORT_NOW" = 0 ] || SHORT_S=$((SHORT_S + SECONDS - last_look))
      [ "$SHORT_S" -lt "$HOLD_AFTER" ] || hold_now=1
    fi
    if [ "$hold_now" != "$HOLDING" ]; then HOLDING="$hold_now"; write_ticket; fi
  fi
  last_look=$SECONDS
  # Running with no slot comes later for a waiter that memory held back: the slots it did not take then may
  # only just have filled.
  limit="$MAX_WAIT"
  [ "$SHORT" = 0 ] || limit=$((MAX_WAIT * 2))
  # The head tries the slots when memory allows. Past the limit, any waiter does, before it goes without one.
  if { [ -z "$AHEAD" ] && [ "$allowed" = 1 ]; } || [ "$waited" -ge "$limit" ]; then
    # One start at a time across both pools, with memory looked at again under the lock: the two heads would
    # otherwise both see room for one run and both start, as neither has written its slot file yet. The lock is
    # held for a few ms. If its holder is stopped, go on without it after 2 s rather than wait for ever.
    { exec 5>>"$DIR/start.lock"; } 2>/dev/null && flock -w 2 5
    if [ "$waited" -lt "$MAX_WAIT" ] && ! memory_allows; then
      exec 5>&-
      continue
    fi
    for ((i = 1; i <= COUNT; i++)); do
      if try_slot "$i"; then
        printf '%s\n%s\n%s\n' "$LABEL, pid $$, $PWD, since $(date +%H:%M)" "$(date +%s)" "$NEED" > "$DIR/$PREFIX.$i"
        exec 5>&-
        leave_queue
        [ "$told" = 0 ] || say "$LABEL starts after $((SECONDS - started)) s"
        export "$HELD_VAR=$i"
        proceed "held $POOL slot $i" slot
      fi
      exec 9>&-
    done
    exec 5>&-
  fi
  if [ "$waited" -ge "$limit" ]; then
    # Another waiter's look at a free slot locks it for a moment, so try once more before going without one.
    if [ "$last_try" = 0 ]; then
      last_try=1
      sleep 1
      continue
    fi
    leave_queue
    log_give_up "$short_why"
    say "no $POOL slot after $limit s${short_why:+ (waiting for memory: $short_why)}; running $LABEL anyway"
    # Mark the command as past this pool's queue, so a nested call in the same pool does not wait all over again.
    export "$HELD_VAR=gave-up"
    proceed "no $POOL slot: waited $limit s"
  fi
  if [ "$told" = 0 ]; then
    told=1 last=$SECONDS
    holders=""
    [ -n "$WHY" ] || for ((i = 1; i <= COUNT; i++)); do holders="$holders [$(holder "$i")]"; done
    queue=""
    [ "$NAHEAD" = 0 ] || queue=", $NAHEAD ahead of it in the queue"
    tail="(urgent: HEAVY_SLOT_SKIP=1)"
    [ "$POOL" = browser ] && tail="$tail; start browser sessions in the background, as foreground commands stop at 10 minutes"
    if [ -n "$WHY" ]; then
      say "$LABEL waits for memory before taking a $POOL slot: $WHY $tail"
    else
      say "$LABEL waits for one of $COUNT $POOL slots, held by$holders$queue $tail"
    fi
  elif [ $((SECONDS - last)) -ge "$REPEAT" ]; then
    last=$SECONDS
    what="for a $POOL slot"
    [ -z "$WHY" ] || what="for memory: $WHY"
    say "$LABEL still waits $what ($(ago $((SECONDS - started))) so far; tools/heavy-slot.sh --status)"
  fi
  if [ -n "$AHEAD" ]; then
    # Behind someone: wake as soon as the waiter ahead leaves or dies (its lock frees), or after AHEAD_WAIT.
    # Fd 8 is closed for children, so an orphan cannot keep a dead waiter's ticket locked.
    if [ "$HOLD" = 0 ]; then
      { exec 7<"$AHEAD"; } 2>/dev/null && flock -w "$AHEAD_WAIT" 7 8<&-
    elif { exec 7<"$AHEAD"; } 2>/dev/null; then
      # --hold also looks at stdin every HEAD_POLL, without going through the whole queue again.
      until_=$((SECONDS + AHEAD_WAIT))
      while ! flock -w "$HEAD_POLL" 7 8<&- && [ "$SECONDS" -lt "$until_" ]; do
        ! read -r -t 0 || check_stdin
      done
      ! read -r -t 0 || check_stdin
    fi
    exec 7<&-
  elif [ "$HOLD" = 1 ]; then
    # The head waits on stdin instead of sleeping.
    check_stdin
  else
    sleep "$HEAD_POLL" 8<&-
  fi
done
