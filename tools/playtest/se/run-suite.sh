#!/usr/bin/env bash
# Re-run every committed SE bridge check as a regression suite.
#
#   tools/playtest/se/run-suite.sh [out_dir]
#
# Needs the keyless server on :3001 (tools/playtest/start-keyless-server.sh) and Node 24 at
# ~/.cache/ms-playwright-go/1.57.0/node. Each bridge gets a fresh game from new-game.rb for its
# scenario and a headless playtest-session.js run, then is scored with
# `check-bridge.mjs --expect <bridge> <log>`. Up to 3 run at once. bridge-3b resumes the game
# bridge-1b leaves behind, so it runs straight after 1b on the same game. bridge-5-600 runs at
# a 600 px wide viewport (VW=600).
#
# Writes <out_dir>/<bridge>.{log,out,err,check} and <out_dir>/table.md (default out_dir:
# tmp/se-suite-<timestamp>). ONLY="1b 4" limits the run to those bridges. Exit status is 1 if any bridge fails.
set -uo pipefail
cd "$(dirname "$0")/../../.."
NODE=${NODE:-$HOME/.cache/ms-playwright-go/1.57.0/node}; [ -x "$NODE" ] || NODE=$(command -v node); if [ "$("$NODE" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -lt 18 ]; then for n in "$HOME"/.local/node-v2*/bin/node; do [ -x "$n" ] && NODE=$n; done; fi
PORT="${PLAYTEST_PORT:-3001}"
OUT=${1:-tmp/se-suite-$(date +%Y%m%d-%H%M%S)}
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
HARNESS=.claude/skills/playtest-scenario/scripts/playtest-session.js
SE=tools/playtest/se
bridge_file() { [ -f "$SE/bridge-$1.jsonl" ] && echo "$SE/bridge-$1.jsonl" || echo "tools/playtest/showcase/bridge-$1.jsonl"; }  # showcase bridges live in tools/playtest/showcase
tools/playtest/start-keyless-server.sh >/dev/null || { echo "keyless server not available on :$PORT" >&2; exit 2; }

# name:scenario[:VW]. bridge-3b is chained after 1b below, not listed here.
JOBS=(
  1a:test_social_slice 1b:test_social_slice 2:test_social_slice 3:test_social_slice
  3c:test_social_slice 4:test_social_slice 5:test_social_slice 5-600:test_social_slice:600
  m5-slice:test_social_slice 6:lab_social_engineering r4-door:lab_social_engineering
  board-indicators:test_social_board_indicators freetext:test_social_freetext
  m5-channels:test_social_m5_channels p7-channels:test_social_p7_channels p9:test_social_p9
  p7-episode:test_social_episode
  e1-full:ca01_invoice_fraud e2-full:ca02_cv_lures
  e3-full:ca03_helpdesk_reset e4-full:ca04_exec_whaling
  e5-full:ca05_signin_pages e6-full:ca06_texts_and_qr
  e7-full:ca07_voice_ceo
  e8-full:ca08_after_the_click
  e9-full:ca09_passwords
  e10-full:ca10_downloads_and_fake_checks
  e11-full:ca11_misdirected_data
  e12-full:ca12_visitor_tailgater
  e13-full:ca13_ai_assistant e13-plain:ca13_ai_assistant
  e14-full:ca14_social_media
  e15-full:ca15_shadow_it
  e16-full:ca16_insider_risk
  e18-full:ca18_credential_attacks_at_scale
  e18-close:ca18_credential_attacks_at_scale
  e19-full:ca19_malware_and_updates
  e20-full:ca20_remote_and_mobile_working
  e17-defend:ca17_acceptable_use_defend
  core00:ca00_first_play
  core17:ca_annual_2027_defend
  deduction-d:test_social_deduction_d deduction-d-end:test_social_deduction_d deduction-d-fail:test_social_deduction_d
  deduction-b:test_social_deduction_b deduction-b-wrong:test_social_deduction_b deduction-b-600:test_social_deduction_b:600
  deduction-a:test_social_deduction_a deduction-a-wrong:test_social_deduction_a deduction-a-out:test_social_deduction_a
  deduction-c:test_social_deduction_c deduction-c-wrong:test_social_deduction_c deduction-c-wary:test_social_deduction_c deduction-c-release:test_social_deduction_c
  sc1-board:showcase_deduction_board sc1-retry:showcase_deduction_board sc1-decline:showcase_deduction_board sc1-reload:showcase_deduction_board
  sc6:showcase_deduction_channels sc6-quick:showcase_deduction_channels sc6-overlap:showcase_deduction_channels sc6-uncalled:showcase_deduction_channels sc6-noreferral:showcase_deduction_channels sc6-reload:showcase_deduction_channels
  sc5-kit:showcase_deduction_kit sc5-forced:showcase_deduction_kit sc5-cleanup:showcase_deduction_kit sc5-cleanup-b:showcase_deduction_kit sc5-cleanup-c:showcase_deduction_kit
  sc5-isolate:showcase_deduction_kit sc5-isolate-b:showcase_deduction_kit sc5-reload:showcase_deduction_kit
  sc4:showcase_deduction_tamper sc4-recover:showcase_deduction_tamper sc4-order:showcase_deduction_tamper sc4-compromised:showcase_deduction_tamper
  sc4-compromised-stick:showcase_deduction_tamper sc4-compromised-isolated:showcase_deduction_tamper sc4-rope:showcase_deduction_tamper sc4-press:showcase_deduction_tamper
  sc4-press-band:showcase_deduction_tamper sc4-accuse:showcase_deduction_tamper sc4-lift:showcase_deduction_tamper sc4-lockout:showcase_deduction_tamper
  sc2-verdicts:showcase_deduction_verdicts sc2-wrong:showcase_deduction_verdicts sc2-photo:showcase_deduction_verdicts sc2-kindled:showcase_deduction_verdicts sc2-novouch:showcase_deduction_verdicts sc2-ko:showcase_deduction_verdicts
  sc3-favours:showcase_deduction_favours sc3-favours-backfire:showcase_deduction_favours sc3-favours-release:showcase_deduction_favours sc3-favours-lost:showcase_deduction_favours sc3-favours-declined:showcase_deduction_favours sc3-favours-checked:showcase_deduction_favours sc3-favours-backfire-checked:showcase_deduction_favours sc3-favours-late:showcase_deduction_favours
  # sc3-favours-cardholder is retired (FP-2 removed Wren's guest card; no card can exist before the door); its bridge file stays, out of JOBS.
  sc7-doom:showcase_doom_bar sc7-fall:showcase_doom_bar sc7-forged:showcase_doom_bar
  sc7c-wrong:showcase_doom_bar_case sc7c-right:showcase_doom_bar_case
)

new_game() { # scenario -> game id
  local o; o=$(PLAYTEST_PORT=$PORT BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/new-game.rb "$1" 2>&1)
  echo "$o" | grep -oP 'GAME_ID=\K\d+' || { echo "new-game failed for $1: $o" >&2; return 1; }
}

run_bridge() { # name scenario game_id [vw]
  local name=$1 scen=$2 gid=$3 vw=${4:-}
  # 15 min of this limit is the longest wait for a browser slot
  VW=$vw timeout "${BRIDGE_TIMEOUT:-1800}" "$NODE" "$HARNESS" --url "http://127.0.0.1:$PORT/break_escape/games/$gid" --headless true \
    --log "$OUT/$name.log" < "$(bridge_file "$name")" > "$OUT/$name.out" 2> "$OUT/$name.err"
  "$NODE" "$SE/check-bridge.mjs" --expect "$(bridge_file "$name")" "$OUT/$name.log" > "$OUT/$name.check" 2>&1
  local rc=$? ; local line; line=$(grep -oP 'passed: \K\d+(?=, failed)' "$OUT/$name.check" | head -1)
  local exp; exp=$(grep -oP 'expected: \K\d+' "$OUT/$name.check" | head -1)
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$scen" "$gid" "${line:-0}" "${exp:-?}" "$([ $rc = 0 ] && echo PASS || echo FAIL)" > "$OUT/$name.row"
}

job() { # name:scenario[:vw]
  IFS=: read -r name scen vw <<< "$1"
  local gid; gid=$(new_game "$scen") || { printf '%s\t%s\t-\t0\t?\tFAIL\n' "$name" "$scen" > "$OUT/$name.row"; return; }
  run_bridge "$name" "$scen" "$gid" "$vw"
  if [ "$name" = 1b ]; then run_bridge 3b "$scen" "$gid"; fi   # 3b resumes 1b's game
  # new-game.rb set a neutral player sprite on the shared demo user (never the account's own): put the saved one back.
  [ -f "tools/playtest/sprite-restore-$gid.txt" ] && bin/rails runner tools/playtest/restore-sprite.rb "$gid" >/dev/null 2>&1
}

# ONLY="1b 4 6" reruns just those bridges (3b rides with 1b).
running=0
for j in "${JOBS[@]}"; do
  # Bridges still being written (e3-full, e5-full) are skipped until their file exists.
  [ -f "$(bridge_file "${j%%:*}")" ] || { echo "skip ${j%%:*}: no bridge file" >&2; continue; }
  if [ -n "${ONLY:-}" ]; then case " $ONLY " in *" ${j%%:*} "*) ;; *) continue;; esac; fi
  job "$j" &
  running=$((running+1))
  if [ $running -ge 3 ]; then wait -n; running=$((running-1)); fi
done
wait

{
  echo '| Bridge | Scenario | Game id | Passed/expected | Result |'
  echo '|---|---|---|---|---|'
  cat "$OUT"/*.row | sort -V | awk -F'\t' '{printf "| bridge-%s | %s | %s | %s/%s | %s |\n",$1,$2,$3,$4,$5,$6}'
} | tee "$OUT/table.md"
! grep -q FAIL "$OUT/table.md"
