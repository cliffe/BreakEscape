# CA R5 C7 (Tarrowby) session 3 handover — 4 Dec 2026

Branch `fix/ca-r5-c7`, worktree `.claude/worktrees/b-ca-r5-c7`.
Merged main (acdcab2d87) at start -> merge commit efe18cf9bc.
**Session-3 content commit: f62d6040a557f55e1946fe8b78e34a84da914c6d** (explicit paths, no attribution).

## DONE this session (committed in f62d6040a5)

### ca09 O2/A1 :127 (major) — invented shared-desk "audit" referent removed
The episode cited an "audit" the learner never sees. Reworded to keep the accountability
lesson (shared logins + notes = no one can be tied to an action) without the invented event.
- `planning_notes/.../awareness/e9/defend.json` (conceptPanel "A password for free"):
  "the audit cannot tie a single action to a person" -> "no one can tie a single action to a person".
- `scenarios/ca09_passwords/scenario.json.erb` (HAND-AUTHORED full episode, edited directly — episodes.json handAuthored=True; proof5 does not cover it):
  - "the afternoon's audit could not tie a single action to a person" -> "no one could tie a single action to a person".
  - "and when the audit came, nothing done on that account could be tied to a person" -> "and nothing done on that account could be tied to a person".
- `scenarios/ca09_passwords_defend/scenario.json.erb` regenerated from e9/defend.json via gen_e8_e17_shells.py.
- No "audit" token remains in any ca09 shell or e9 source.

### ca17 m :140 — "the sheet" referent removed
Experiments drill `twoheld.shown` referenced "the sheet has five lines" (no visible sheet).
- `planning_notes/.../awareness/e17/defend.json`: "That's why the sheet has five lines." -> "That's why all five calls matter."
- `scenarios/ca17_acceptable_use_defend/scenario.json.erb` regenerated via gen_e8_e17_shells.py.

### Already fixed on main (re-check step, recorded — no work needed)
- **ca17 O3 :138** habitLine: e17 source already has acceptable-use habit ("When you are not sure whether something is allowed, ask first rather than assume."), served in the shell. (Second half of O3 — "debrief does not recap the desk calls" — NOT addressed; see below.)
- **ca09 A1 :126**: commits e97e2c4ae2 + 3f87980ced are on main (Train 574 c77ac4b922).
- **ca17 m below-fold**: E2c landed (ce75cd6541, sticky Finish / scroll result into view).
- **ca17 m two end screens**: E2b (endAfter) landed on main.
- **ca17 m "23% vs stored score" and "ask-first costs unseen"**: OUT OF SCOPE per CA_R5_FIX_PLAN intro (ca_score_stored owner; ca17 debrief ask-first costs -> C9).

## Checks (all run on f62d6040a5)
- proof5.py: **0 differences from HEAD** (byte-identical regeneration; 137 files compared).
- test_proof5.py: 3/3 OK. test_office_kit.py: 154/154 OK.
- Mapping drift (`check_mapping_index_drift.rb main`): 16 scenarios, 0 failures (no new eventMappings added).
- Validator (--skip-ink, ink unchanged) on ca09_passwords, ca09_passwords_defend, ca17_acceptable_use_defend: each 0 errors, 10 warnings (pre-existing baseline; no NEW warnings). Dungeon graphs regenerated and UNCHANGED (text-only edits) — nothing to commit.
- **bin/test-js: NOT CONFIRMED THIS SESSION.** Background task output never flushed (tail pipe buffered); re-run task b1wgelbe9 was still running at handover. Changes are JSON-content-only (no JS source touched), so the s2 baseline (1344 passed / 0 failed) should hold. **Next agent: confirm bin/test-js green before sending the hash to AC0.**

## Live proof (:3451, fresh games, one browser at a time; server + my orphan browser killed)
Driver: `/tmp/claude-1000/s/510681293983/scratchpad/c7s3-proof2.mjs` (scenario data read live, never a game-row edit).
Games: ca09_passwords=**16654**, ca17_acceptable_use_defend=**16655** (orphan unused games from capture retries: see new-game runs; harmless rows).
Screenshots + JSON in `tmp/handover/be0/ca-r5-c7/s3/`:
- `ca09_debrief.png` + c7s3_result: debrief conceptPanel rendered on the real path — DOM shows "no one could tie a single action to a person" AND "nothing done on that account could be tied to a person"; **no "audit"** in the rendered panel. (kit_ca09_note_choice='fine' to also surface the conditioned "A password on show" panel.)
- `ca17_play.png` + c7s3_result: play-stage episode-runner minigame loaded on the real path; served `twoheld.shown` = "...That's why all five calls matter." (servedHasSheet=false, servedHasAllFive=true). NB: I did not drive the chain-stopping experiment to completion to surface the toast on screen (copy-only change; the live minigame holds the corrected copy).
- Result JSON `pass: true`; 0 console errors in both runs.

## NOT DONE — remaining C7 rows (next agent)
- **ca02** (A1/O2/F2/P1/A2): untouched. A1 (tick for 2nd-step tell), O2+section-3-rank-7 (reply shows 2nd step landing), F2 (compose dead ends), P1 (Chidi options / scene required — VOICED), A2 (re-weight sort). ca02_cv_lures is hand-authored (edit erb direct); ca02_cv_lures_defend is generated from e2/defend.json via gen_e2_e4_shells.py; A1/A2 sort+tick likely in the defend triage. Needs E3 single-option for the compose rows (landed on main).
- **ca09 F3 :128**: research notes add candidates to the guess list — password-guesser mechanic wiring (not a pure text edit). ca09 m :131: flag option for odd location/time, "Read the screen" pointer, wrong-password "why" line.
- **ca17 P1 :136**: one inbox outcome shown in the room — needs engine/world-beat wiring (not pure data); defer / coordinate with the engine lane.
- **ca17 F4 :235**: name two kit staff in inbox items + desk visits — kit-coupled (Tarrowby staff: Fatima Begum, Chidi Okeke, Zainab Hussain) via kit-test exemptions; risky, needs care.
- **ca17 O3 second half**: debrief does not recap the desk calls.
- **ca17 m**: Wednesday tab label wraps — CSS min-width, engine (triage day-tabs), shared lane.

## New/changed spoken lines
NONE. All three edits are debrief conceptPanel / experiment-feedback prose (unvoiced kiosk/debrief copy). No ink, bark or chatter changed. No TTS needed. (C7 plan marks ca09 O2/A1 and ca17 m as unvoiced.)

## Gotchas
- gen_e8_e17_shells.py regenerates BOTH e9 and e17 defend shells (plus 10 others). After editing eN/defend.json, run it to a scratch out dir and copy back ONLY your changed shells' scenario.json.erb (diff first — I confirmed only the 2 intended lines changed).
- ca02/ca09 FULL episodes are handAuthored=True (edit erb directly, proof5 skips them); the _defend twins are generated (edit eN/defend.json).
