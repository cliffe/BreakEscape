#!/usr/bin/env bash
# Follow one game's inbox and keep its heartbeat fresh. Run it under Monitor.
#
#   tools/companion/watch.sh GAME_ID [--since SEQ]
#
# --since first prints the inbox lines with a seq above SEQ: use the last seq
# seen, to read what arrived while nothing was watching.
#
# Prints each new inbox line, never more than 1 KB; a longer one becomes a short
# notice, and the session opens items/<n>.json if it needs the rest. The
# heartbeat (guide.alive) is touched from this loop, so it stops when this
# stops. One watcher per game. Without --since, lines already in the inbox are
# not replayed. An inbox replaced or truncated is read again from its start.
set -u
export LC_ALL=C   # ${#line} counts bytes

MAX_BYTES=1024
BEAT="${COMPANION_BEAT:-10}"   # seconds between heartbeats
POLL="${COMPANION_POLL:-1}"    # seconds between looks at the inbox

fail() { echo "watch.sh: $*" >&2; exit 1; }

usage() { echo "Usage: watch.sh GAME_ID [--since SEQ]" >&2; exit 2; }
since=''
if [ $# -eq 3 ] && [ "$2" = --since ] && [[ "$3" =~ ^(0|[1-9][0-9]{0,17})$ ]]; then
  since="$3"
elif [ $# -ne 1 ]; then
  usage
fi
# Under 0.1 s (or not a number) would be a busy loop.
[[ "$POLL" =~ ^([0-9]*[1-9][0-9]*(\.[0-9]+)?|0*\.[1-9][0-9]*)$ ]] || POLL=0.1
[[ "$1" =~ ^[1-9][0-9]{0,17}$ ]] || fail "game id must be a positive whole number"

dir="$(cd -P "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)" || fail "no repo root"
for part in tmp handover companion sessions "$1"; do
  dir="$dir/$part"
  [ -L "$dir" ] && fail "refusing symlink: $part"
  [ -d "$dir" ] || mkdir -m 700 "$dir" 2>/dev/null || [ -d "$dir" ] || fail "cannot make folder: $part"
done

inbox="$dir/inbox.jsonl"
alive="$dir/guide.alive"
lock="$dir/watch.lock"
for f in "$inbox" "$alive" "$lock"; do
  [ -L "$f" ] && fail "refusing symlink: ${f##*/}"
  [ -e "$f" ] && [ ! -f "$f" ] && fail "not a plain file: ${f##*/}"
done

exec 9>>"$lock" || fail "cannot open watch.lock"
flock -n 9 || fail "another session is already watching game $1"

emit() {
  local line="$1" seq=null item=null
  [ -n "$line" ] || return 0
  if [ "${#line}" -le "$MAX_BYTES" ]; then
    printf '%s\n' "$line"
  else
    [[ "$line" =~ ^\{\"seq\":([0-9]+) ]] && seq="${BASH_REMATCH[1]}"
    [[ "$line" =~ \"item\":([0-9]+) ]] && item="${BASH_REMATCH[1]}"
    printf '{"watch":"line too long","seq":%s,"item":%s,"bytes":%d}\n' "$seq" "$item" "${#line}"
  fi
}

open=0
partial=''
offset=0   # bytes read from the open inbox
# Reads every complete line now in the inbox; $1 is emit, skip or since.
drain() {
  local chunk line
  while IFS= read -r -u 3 chunk; do
    offset=$((offset + ${#chunk} + 1))
    line="$partial$chunk"
    partial=''
    case "$1" in
      emit) emit "$line" ;;
      since) [[ "$line" =~ ^\{\"seq\":([0-9]+) ]] && [ "${BASH_REMATCH[1]}" -le "$since" ] || emit "$line" ;;
    esac
  done
  offset=$((offset + ${#chunk}))
  partial+="$chunk"   # an unfinished line waits for its newline
}

open_inbox() {
  [ -f "$inbox" ] && [ ! -L "$inbox" ] || return 1
  exec 3<"$inbox" || return 1
  open=1
  partial=''
  offset=0
}

# True when the open inbox is now shorter than what has been read from it.
truncated() {
  local size
  size="$(stat -L -c %s /dev/fd/3 2>/dev/null)" && [ "$size" -lt "$offset" ]
}

if open_inbox; then
  if [ -n "$since" ]; then drain since; else drain skip; fi
fi
echo "{\"watch\":\"ready\",\"game_id\":$1}"

next_beat=0
while true; do
  # The session that started this has gone: stop, so the panel says so.
  kill -0 "$PPID" 2>/dev/null || exit 0
  [ -d "$dir" ] && [ ! -L "$dir" ] || fail "session folder has gone"

  if [ "$SECONDS" -ge "$next_beat" ]; then
    [ -L "$alive" ] && fail "refusing symlink: guide.alive"
    touch "$alive" || fail "cannot touch guide.alive"
    next_beat=$((SECONDS + BEAT))
  fi

  if [ "$open" -eq 1 ] && [ "$inbox" -ef /dev/fd/3 ] && ! truncated; then
    drain emit
  elif open_inbox; then
    drain emit   # new, replaced or truncated inbox: from its first line
  fi
  sleep "$POLL" 9>&-
done
