# Sourced by tools/playtest/session-start.sh and tools/phone_calls/session-start.sh.
#
# session_wait_open DIR TAG PID: wait for the harness (process PID, output in DIR/out and DIR/err) to print its
# session-open line, print it with SESSION=TAG and return 0. Return 1 when the harness ends first or takes too
# long. A harness that waits for a browser slot, or for memory, says so in DIR/err: that line is passed on to our
# stderr and the limit grows by the longest wait heavy-slot.sh can make (twice its max wait, after a memory
# wait). On a failure the harness (and its slot and browser) and the holder in DIR/holder.pid are stopped, so
# nothing is left running that nobody drives.
session_wait_open() {
  local dir=$1 tag=$2 pid=$3 limit=${SESSION_OPEN_LIMIT:-220} queued=0 start=$SECONDS slot_wait
  slot_wait=${HEAVY_SLOT_BROWSER_MAX_WAIT:-900}
  [[ "$slot_wait" =~ ^[1-9][0-9]{0,6}$ ]] || slot_wait=900
  while [ $((SECONDS - start)) -lt "$limit" ]; do
    if [ -s "$dir/out" ]; then
      head -1 "$dir/out"
      echo "SESSION=$tag"
      return 0
    fi
    if [ "$queued" = 0 ] && grep -m1 -E 'heavy-slot: .* waits (for one of|for memory before taking)' "$dir/err" >&2; then
      queued=1
      # A slot waiter can meet a memory shortage later, so both lines get the longer wait.
      limit=$((limit + 2 * slot_wait))
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "harness exited during startup:" >&2; cat "$dir/err" >&2
      session_wait_stop "$dir" "$pid"
      return 1
    fi
    sleep 0.2
  done
  echo "TIMEOUT waiting for session-open; stopped the session, see $dir/err" >&2
  session_wait_stop "$dir" "$pid"
  return 1
}

# Only the two processes that this start launched.
session_wait_stop() {
  kill "$2" 2>/dev/null || true
  if [ -f "$1/holder.pid" ]; then kill "$(cat "$1/holder.pid")" 2>/dev/null || true; fi
}
