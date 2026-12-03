# L7 "End game": live-run script and checklist (Haiku)

For the L7 proof row of `EH_LODGE_PLAN.md` section 19: the end-to-end check of section 8.2, both ways down. Static proof is
done (`test/js/lodge-tide-sim.test.mjs`, the validator, the doom and Rails tests). This file is the live half. **Nothing here
has been run** (no live game was started in the L7 build; disk is tight). Run it on Haiku; a step that sticks goes to Sonnet.
Report pass or fail per step with the pasted values asked for. Record failures as engine questions with the trace, not fixes.

## Setup

- Worktree `/data/be-deduction` (read-only for this run). Port **3043**: `PLAYTEST_PORT=3043`. Node 22 first on the PATH
  (`/home/deploy/.local/node-v22.11.0-linux-x64/bin`), `TMPDIR=/data/tmp`. Check `df -h /data` first; stop below 2 GB free.
- `tools/playtest/start-keyless-server.sh`, then `tools/playtest/new-game.sh eh_lodge`. Do **not** use `swap-scenario-game.rb`.
  Drive through `window.__test` in a real browser; keep the tab visible and focused (drift pauses when hidden).
- Case calls through `window.deductionRuntime`: naming `recordVerdict(<suspect>, 'guilty', 'accuse', {})`; vouching
  `recordVerdict(<suspect>, 'clear', 'trust', {})`; then `close()` and `finishDebrief()`. Cultists: `ded_l_quayle`, `ded_l_oduya`.
  Innocents: `ded_l_menon`, `ded_l_wrona`, `ded_l_hargreaves`. Take the handler briefing first (`eh_briefing_done`).
- Reading state: `__test.doom.view()` (`level`, `crossed`), and the globals `deduction_solved`, `doom_threshold_robes`,
  `doom_threshold_rite`, `lodge_gone_below`, `lodge_dreamer_down`, `lodge_gate_closed`, `lodge_ending`, `eh_lodge_tide`.
  Ask the bridge for any other helper (hostile list, teleport, set global) before writing one; to place the player in a room use the bridge's own move/teleport.
- Rooms: the vestry (biometric) opens only at Finish; its **east** door leads down to the undercroft; the sea steps are
  north of the terrace and join the undercroft's **east** door. Positions of the hidden foes are a first draft: record where each stands.
- **No attack or exploit text in your report.** Ids, numbers and pass lines only.
- Expected numbers: tide levels and marks as `L6_LIVE_RUN.md` (start 23; mistake +27; marks 50, 70, 100).

## Part 1. Solved case, way down 1: the vestry stair (the solved case, one wave)

1. Fresh game, briefing. Name Quayle and Oduya guilty, vouch Menon, Wrona and Hargreaves (`trust`). **Pass:** level at most 40,
   no marks, `deduction_solved` false before the close.
2. Handler hub, "I'm ready to go below", confirm, "Go below". **Pass:** the debrief opens by itself after the phone closes;
   `deduction_closed` true, `deduction_solved` true.
3. Press **Finish**. **Pass:** hints "Somewhere below the hall, a bolt draws back", "The chant is thin and ragged. There are
   gaps in the circle."; `lodge_gone_below` true; the aim "Stop the rite" appears with three tasks; `eh_lodge_solved` true, `eh_lodge_tide` 0,
   `eh_lodge_wrong_calls` 0, `eh_lodge_missed` 0. The lights dip once (record: no dip if the lodge has no lighting block yet).
4. Walk to the vestry (now unlocked), read the Codex lectern. **Pass:** the margin reads "TOO FEW. THE DEEP WILL NOT ANSWER TOO FEW."
5. Take the stairs (the vestry's east door). **Pass:** `lodge_go_down` completes on entering; the two robe hooks read "A robe hangs
   unworn on the hook" (both cultists named right); **only** `ded_l_manifest_dim` is revealed (half see-through, tinted); no doormen, no figures.
6. **The one wave, and the EP3 warning ring: check by eye.** Stand 5 tiles from the Dreamer and wait. **Pass:** about 1.5 s
   before the hit a **ring on the floor fills in from the creature** (radius about 3 tiles), the hint "The dark presses in." shows once and
   the lights dip. Screenshot the ring mid-fill and again as it lands. Step outside the ring before it lands: **Pass:** no damage. Repeat with the
   player inside (a fresh game or reload): **Pass:** about 10 damage (player 100 HP), once. A second wave never comes (`maxWaves` 1). Record whether the ring is
   clear and readable, where its edge is against the walls, and whether the 1.5 s feels fair. **A wave that lands with no visible ring is a FAIL.**
7. Punch the Dreamer to the ground (30 HP: two punches). **Pass:** `lodge_dreamer_down` true; the hint "It is down. The gate is yours."
8. Walk to the tide gate (the brass wheel behind the font, north wall). Open it. **Pass:** `lodge_find_gate` completes on opening the panel; the
   status reads armed. Lift the flap and press: a confirm "CLOSE THE TIDE GATE?" with Cancel focused. Press Cancel: **Pass:** nothing changes
   (`lodge_gate_closed` false). Reopen, confirm. **Pass:** `lodge_rite_ended`, `lodge_close_gate`, `lodge_ending` true; a long dip; the credits roll headed
   "CASE CLOSED" with the neutral cyber theme; lines "The circle was too few, and the sea took back what stirred.", "Slack water." and the handler's
   "Slack water. Whatever it was, the sea has it back." Nothing says "complete". Screenshot the credits.
9. Reload during the credits: **Pass:** the conclusion screen returns, no second gate press.

## Part 2. Wrong-heavy case, way down 2: the sea door (the worse cases keep the full fight)

Needs Wrona's favour first (`eh_sea_door_known`): fetch his tobacco tin from the cloakroom per plan section 7, with him cleared (his `lodge_wrona_online` fact). If that is too slow, set the
globals by the bridge **and say so**; the open question for the server-owned global is whether the bridge may set it, record the result.

1. Fresh game, briefing, favour done. Name Menon and Hargreaves guilty (two mistakes: level 77, `stirs` and `robes` latched), name Quayle guilty, leave Oduya and Wrona unnamed.
2. Close, debrief, Finish. **Pass:** hints include "The sea door swings on its chain" and "Something below has risen. The stairs are wet."; the **risen** Dreamer
   (`ded_l_manifest_risen`, 140 HP) is the only Dreamer revealed; both doormen revealed (`doom_threshold_robes`); one robed figure (one cultist unnamed:
   `deduction_missed` 1); `eh_lodge_tide` 2.
3. Walk to the terrace, north to the **sea steps**. **Pass:** the room opens (unlocked at Finish), entering sets `eh_by_sea` and shows the hint about the steps. Go on through its west door into the undercroft.
   **Pass:** "They are all facing the stairs. You have come in behind them."; the doormen are at the **west** (stair) door, the far side from you.
4. Fight: record the order and the numbers (player HP lost, time). **Pass:** the Dreamer's wave rings appear every about 7 s with the same visible ring; with Hargreaves not cleared there is no ward (record).
   With `eh_player_warded` true (set it by the bridge or clear her and take the charm), the **first** ring is blocked (no damage, the ward spent) and the second hurts.
5. Defeat the Dreamer, close the gate as Part 1 step 8. **Pass:** the credits show "The tide came in early." (tide 2 band), the handler's early line, and the walked-free and thrown-out lines for the members who
   match (Oduya walked free; Menon and Hargreaves thrown out for nothing).
6. **Back out the other way (vestry).** Repeat setup in a fresh game and walk down the vestry stair instead: **Pass:** the doormen are met first, at the foot of the stair.

## Part 3. The tiers by the bridge (quick)

For each of: one mistake (waking, 80 HP), three mistakes with the rite taken (stands, 200 HP, two rings), the sea door unavailable: reach Finish and **Pass:** exactly the one Dreamer named in
section 10.2 is revealed (`ded_l_manifest_waking`, `_risen`, `_stands`), the hints match, and only the worst tier shows two rings in a row. `eh_end_a` (Quayle's cane fetched while she is a cultist) and `eh_end_b`
(Oduya's umbrella) each add one extra robed figure: **Pass:** one extra figure each.

## Part 4. Reload and refusal cases

1. Reload between Finish and the first undercroft entry. **Pass:** the doors stay open and the aim stays. Record whether the revealed Dreamer is still there on the second load.
2. Reload in the undercroft after a KO. **Pass:** the Dreamer stays down, `lodge_dreamer_down` true.
3. Try the vestry door and the undercroft **before** Finish (a fresh game): **Pass:** both locked ("Members of the inner circle only").

## Hand checks recorded for L7 (done in the build, not live)

- **X12 (no NPC unlock, no ink `#unlock_door` for an end-game room):** done by hand and in `lodge-tide-sim.test.mjs` ("X12 by hand"); DL35 (landed, 162b793de) is also quiet. The
  three rooms unlock only from `stakes.onClose`.
- **X14 (every server-run condition in the ActionCondition grammar):** done by hand and in the sim ("X14 by hand": every outcome, favour, onEarn, threshold and onClose condition
  matches the grammar and reads a declared global). The landed DL34 is quiet too (validator: 0 errors).
- **G15:** `beyond_close` counts `stakes.onClose`; test "G15 on the lodge" in `validator-social-deduction.test.mjs`.
- **Door alignment:** `check_door_alignment.py` reports no BAD pair; the undercroft is east of the vestry and the sea steps are a 10x10 room.
- **Not built, by decision:** `eh_by_sea` is flavour (a hint) in v1: no action lowers a hostile's HP from data.
