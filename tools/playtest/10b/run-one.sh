#!/usr/bin/env bash
# Run one 10b bridge on a fresh game and score it.
#   PLAYTEST_PORT=3047 tools/playtest/10b/run-one.sh <bridge-name> <scenario> [new-game.rb args...]
# Reads tools/playtest/10b/bridge-<name>.jsonl. A scenario with no mission row uses
# SWAP=<host_mission> (swap-scenario-game.rb) instead of new-game.rb.
# Prints the new-game id, then check-bridge's verdict. Exit 0 = PASS.
set -uo pipefail
cd "$(dirname "$0")/../../.."
export PATH=/home/deploy/.local/node-v22.11.0-linux-x64/bin:$PATH
export RBENV_VERSION=${RBENV_VERSION:-2.7.8} BREAK_ESCAPE_STANDALONE=true
PORT="${PLAYTEST_PORT:?set PLAYTEST_PORT (3047)}"
NAME=$1; SCEN=$2; shift 2
B=tools/playtest/10b/bridge-$NAME.jsonl
OUT=${OUT:-tmp/10b}; mkdir -p "$OUT"
[ -f "$B" ] || { echo "no $B" >&2; exit 2; }
if [ -n "${SWAP:-}" ]; then
  o=$(bin/rails runner tools/playtest/swap-scenario-game.rb "$SWAP" "$SCEN" "$@" 2>&1)
else
  o=$(if [ -z "${BE_SPRITE:-}" ]; then unset BE_SPRITE; fi; bin/rails runner tools/playtest/new-game.rb "$SCEN" "$@" 2>&1)
fi
GID=$(echo "$o" | grep -oP 'GAME_ID=\K\d+') || { echo "game creation failed: $o" | tail -5; exit 2; }
echo "bridge-$NAME game $GID"
rm -f "$OUT/$NAME.log"
# 15 min of this limit is the longest wait for a browser slot
timeout 1500 node .claude/skills/playtest-scenario/scripts/playtest-session.js \
  --url "http://127.0.0.1:$PORT/break_escape/games/$GID" --headless true --throttle-fps 20 \
  --log "$OUT/$NAME.log" < "$B" > "$OUT/$NAME.out" 2> "$OUT/$NAME.err"
node tools/playtest/se/check-bridge.mjs --expect "$B" "$OUT/$NAME.log" | tee "$OUT/$NAME.check"
exit "${PIPESTATUS[0]}"
