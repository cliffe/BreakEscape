#!/usr/bin/env bash
# Run every 10b bridge, one after another, and print a table.
#   PLAYTEST_PORT=3047 tools/playtest/10b/run-all.sh        (ONLY="e6-m04 e4-m05" limits it)
# Each row: <bridge> <scenario> <new-game.rb args...>; BE_SPRITE (a sprite the mission offers) is
# set per row where new-game.rb cannot pick one itself (m01, m05, m07).
set -uo pipefail
cd "$(dirname "$0")/../../.."
: "${PLAYTEST_PORT:?set PLAYTEST_PORT (3047)}"
JOBS=(
  "e3-concern||test_exercise_station"
  "e6-m04||m04_critical_failure --start-room plant_room --set esd_authorized=true"
  "e6-sis02||sis02_energy --set esd_stations_live=true"
  "e10-mixer||m06_follow_the_money --start-room data_center"
  "e11-coverage||sis03_cyber_insurance --give coverage_decision_form"
  "e12-nsm-sis01||sis01_healthcare --unlock it_security_office --set itsec_authorised=true --set clinical_eng_authorised=true"
  "e12-nsm-plan||test-network-segmentation-plan"
  "e4-m05|female_hacker_hood_v2|m05_insider_trading --start-room open_office_area"
  "e4-m07|male_hacker_hood_v2|m07_architects_gambit --set inside_reached=true"
  "e5-lockpick||test_lockpick_range --give antechamber_lockpick_0"
  "e5-key||test_lockpick_range --start-room key_room_a --give key_room_a_key_1"
  "e5-pin|female_hacker_hood_v2|m01_first_contact --start-room main_office_area"
  "e5-item-pin|female_hacker_hood_v2|m01_first_contact --start-room storage_closet"
  "e7-logfilter-sis01||sis01_healthcare --unlock it_security_office"
  "e7-logfilter-sis02||sis02_energy --start-room engineering_workshop"
  "e7-forensic-sis03||sis03_cyber_insurance"
)
fail=0; rows=()
for j in "${JOBS[@]}"; do
  IFS='|' read -r name sprite args <<< "$j"
  if [ -n "${ONLY:-}" ]; then case " $ONLY " in *" $name "*) ;; *) continue;; esac; fi
  # shellcheck disable=SC2086
  out=$(BE_SPRITE="$sprite" tools/playtest/10b/run-one.sh $name $args 2>&1); rc=$?
  line=$(echo "$out" | grep -oP 'passed: \d+, failed: \d+, expected: \d+' | head -1)
  [ $rc -eq 0 ] || fail=1
  rows+=("$(printf '%-20s %-5s %s' "$name" "$([ $rc -eq 0 ] && echo PASS || echo FAIL)" "${line:-no check output}")")
  [ $rc -eq 0 ] || echo "$out" | grep -E "FAIL|game creation" | head -3
done
printf '%s\n' "${rows[@]}"
exit $fail
