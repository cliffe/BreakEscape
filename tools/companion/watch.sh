#!/usr/bin/env bash
# Follow one game's inbox and keep its heartbeat fresh. Run it under Monitor.
#
#   tools/companion/watch.sh GAME_ID
#
# Prints each new inbox line, never more than 1 KB; a longer one becomes a short
# notice, and the session opens items/<n>.json if it needs the rest. The
# heartbeat (guide.alive) is touched from this loop, so it stops when this
# stops. One watcher per game. Lines already in the inbox are not replayed.
set -u
export LC_ALL=C   # ${#line} counts bytes

MAX_BYTES=1024
BEAT="${COMPANION_BEAT:-10}"   # seconds between heartbeats
POLL="${COMPANION_POLL:-1}"    # seconds between looks at the inbox

fail() { echo "watch.sh: $*" >&2; exit 1; }

[ $# -eq 1 ] || { echo "Usage: watch.sh GAME_ID" >&2; exit 2; }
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
# Reads every complete line now in the inbox; $1 is emit or skip.
drain() {
  local chunk
  while IFS= read -r -u 3 chunk; do
    [ "$1" = emit ] && emit "$partial$chunk"
    partial=''
  done
  partial+="$chunk"   # an unfinished line waits for its newline
}

open_inbox() {
  [ -f "$inbox" ] && [ ! -L "$inbox" ] || return 1
  exec 3<"$inbox" || return 1
  open=1
  partial=''
}

if open_inbox; then drain skip; fi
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

  if [ "$open" -eq 1 ] && [ "$inbox" -ef /dev/fd/3 ]; then
    drain emit
  elif open_inbox; then
    drain emit   # new or replaced inbox: from its first line
  fi
  sleep "$POLL" 9>&-
done
