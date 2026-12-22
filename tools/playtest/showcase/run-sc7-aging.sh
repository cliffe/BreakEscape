#!/usr/bin/env bash
# SC7 "High Water": the four staged aging bridges on one game, by hand (SC7 R1 B1 and m8; case sheet section 13.2).
#
#   PLAYTEST_PORT=3043 tools/playtest/showcase/run-sc7-aging.sh [out_dir]
#
# Drift counts only real gaps of at most 90 s between ticks, and the app has no clock seam (DOOM_BAR_DESIGN.md
# section 7, n10), so time moves only by tools/playtest/doom-age-game.rb between page sessions. Each stage is a
# fresh page on the same game:
#   stage 1 (new game) -> age 1 min -> stage 2 (bell crosses gallery) -> age 10 min -> stage 3 (drift crosses
#   warden) -> age 15 min -> stage 4 (drift capped at 85; the red valve offers sluice; Not yet; the lever).
# Every awaited mark toast fires on the live page of its own stage (a reload never replays a passed mark's toast).
#
# Needs the keyless server (tools/playtest/start-keyless-server.sh with the same PLAYTEST_PORT) and a
# showcase_doom_bar Mission row (or make the game with swap-scenario-game.rb and pass GAME=<id>).
# Writes <out_dir>/sc7-age-<n>.{log,out,err,check}, <out_dir>/age-<m>.txt and <out_dir>/table.md (one row per stage).
# Stops at the first failing stage, because later stages assume its state. Exit status 1 on any failure.
set -uo pipefail
cd "$(dirname "$0")/../../.."
export TMPDIR=${TMPDIR:-/data/tmp}
NODE=${NODE:-}
if [ -z "$NODE" ]; then
  for n in "$HOME"/.local/node-v22*/bin/node "$HOME"/.cache/ms-playwright-go/1.57.0/node; do [ -x "$n" ] && { NODE=$n; break; }; done
fi
[ -n "$NODE" ] || { echo "no Node 18+ found; set NODE=" >&2; exit 2; }
PORT="${PLAYTEST_PORT:-3043}"
OUT=${1:-$TMPDIR/sc7-aging-$(date +%Y%m%d-%H%M%S)}
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
HARNESS=.claude/skills/playtest-scenario/scripts/playtest-session.js
DIR=tools/playtest/showcase

if [ -z "${GAME:-}" ]; then
  o=$(PLAYTEST_PORT=$PORT BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/new-game.rb showcase_doom_bar 2>&1)
  GAME=$(echo "$o" | grep -oP 'GAME_ID=\K\d+') || { echo "new-game failed: $o" >&2; exit 2; }
fi
echo "game $GAME, out $OUT"
printf '| Stage | Game | Passed | Expected | Result |\n|---|---|---|---|---|\n' > "$OUT/table.md"

stage() { # n
  local name="sc7-age-$1"
  # 15 min of this limit is the longest wait for a browser slot
  timeout 1800 "$NODE" "$HARNESS" --url "http://127.0.0.1:$PORT/break_escape/games/$GAME" --headless true \
    --log "$OUT/$name.log" < "$DIR/bridge-$name.jsonl" > "$OUT/$name.out" 2> "$OUT/$name.err"
  "$NODE" tools/playtest/se/check-bridge.mjs --expect "$DIR/bridge-$name.jsonl" "$OUT/$name.log" > "$OUT/$name.check" 2>&1
  local rc=$?
  local passed; passed=$(grep -oP 'passed: \K\d+(?=, failed)' "$OUT/$name.check" | head -1)
  local exp; exp=$(grep -oP 'expected: \K\d+' "$OUT/$name.check" | head -1)
  printf '| %s | %s | %s | %s | %s |\n' "$name" "$GAME" "${passed:-0}" "${exp:-?}" "$([ $rc = 0 ] && echo PASS || echo FAIL)" >> "$OUT/table.md"
  [ $rc = 0 ] || { echo "$name failed: see $OUT/$name.check" >&2; cat "$OUT/table.md"; exit 1; }
}

age() { # minutes
  BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/doom-age-game.rb --game "$GAME" --minutes "$1" > "$OUT/age-$1.txt" 2>&1 \
    || { echo "doom-age-game.rb failed: see $OUT/age-$1.txt" >&2; cat "$OUT/table.md"; exit 1; }
}

stage 1; age 1; stage 2; age 10; stage 3; age 15; stage 4
cat "$OUT/table.md"
