# L7 "End game": live-run script and checklist (Haiku)

For the L7 proof row of `EH_LODGE_PLAN.md` section 19: the end-to-end check of section 8.2, both ways down. Static proof is
done (`test/js/lodge-tide-sim.test.mjs`, the validator, the doom and Rails tests). This file is the live half. **Nothing here
has been run** (no live game was started in the L7 build; disk is tight). Run Parts 1 to 4 on Haiku (a step that sticks goes to Sonnet) and **Part 5 on Sonnet**.
Report pass or fail per step with the pasted values asked for. Record failures as engine questions with the trace, not fixes.

## Setup

- Worktree `/data/be-deduction` (read-only for this run). Port **3043**: `PLAYTEST_PORT=3043`. Node 22 first on the PATH
  (`/home/deploy/.local/node-v22.11.0-linux-x64/bin`), `TMPDIR=/data/tmp`. Check `df -h /data` first; stop below 2 GB free.
- `tools/playtest/start-keyless-server.sh`, then `tools/playtest/new-game.sh eh_lodge`. If `eh_lodge` has no Mission row and `new-game.sh` fails, use `tools/playtest/swap-scenario-game.rb` (plan section 2: games before landing come from it).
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
- **Engine fixes this doc expects** (from the L6 live run; another agent lands them): at the close the suspects **stand down** (a running fight with a suspect ends when the player says \"Go below\"
  and the debrief opens); and a **late mark** (a doom mark crossed after the close, for example by drift or a hostile's effect) is **silent**: no mark card shows. A step that sees a running fight
  after the close, or a mark card after it, is a **FAIL**; record the trace.
- Expected numbers: tide levels and marks as `L6_LIVE_RUN.md` (start 23; mistake +27; marks 50, 70, 100).

## Part 1. Solved case, way down 1: the vestry stair (the solved case, one wave)

1. Fresh game, briefing. Name Quayle and Oduya guilty, vouch Menon, Wrona and Hargreaves (`trust`). **Pass:** level at most 40,
   no marks, `deduction_solved` false before the close.
2. Handler hub, "I'm ready to go below", confirm, "Go below". **Pass:** the debrief opens by itself after the phone closes;
   `deduction_closed` true, `deduction_solved` true.
3. Press **Finish**. **Pass:** hints "Somewhere below the hall, a bolt draws back", "The chant is thin and ragged. There are
   gaps in the circle."; `lodge_gone_below` true; the aim "Stop the rite" is **not** in the objectives list before Finish (it is authored locked) and appears with three tasks only now; `eh_lodge_solved` true, `eh_lodge_tide` 0,
   `eh_lodge_wrong_calls` 0, `eh_lodge_missed` 0. No suspect is still hostile and no mark card shows after the close (the engine fixes above). The lights dip once (record: no dip if the lodge has no lighting block yet).
4. Walk to the vestry (now unlocked), read the Codex lectern. **Pass:** the margin reads "TOO FEW. THE DEEP WILL NOT ANSWER TOO FEW."
5. Take the stairs (the vestry's east door). **Pass:** `lodge_go_down` (an `enter_room` task, completed by the server) completes on entering, with no trigger needed; the two robe hooks read "A robe hangs
   unworn on the hook" (both cultists named right); **only** `ded_l_manifest_dim` is revealed (half see-through, tinted); no doormen, no figures.
6. **The one wave, and the EP3 warning ring: check by eye.** Let the Dreamer come to you; a wave starts only when it is within about 4 tiles (radius 3 plus one). **Pass:** about 1.5 s
   before the hit a **ring on the floor fills in from the creature** (radius about 3 tiles), the hint "The dark presses in." shows once and
   the lights dip. The wind-up is only 1.5 s, so do not try to time one shot: take a burst of at least four screenshots about 300 ms apart from the moment the Dreamer is within about 4 tiles (one early, one mid-fill, one at the hit, one after), and keep the burst that shows the ring filling; or pause the game at the wind-up if the bridge can. Step outside the ring before it lands: **Pass:** no damage. Repeat with the
   player inside (a fresh game or reload): **Pass:** about 10 damage (player 100 HP), once. A second wave never comes (`maxWaves` 1). The lights dip once, for the one wave (`t_lodge_dread_dip` fires on every wave, and there is only one here). Record whether the ring is
   clear and readable, where its edge is against the walls, and whether the 1.5 s feels fair. **A wave that lands with no visible ring is a FAIL.**
7. Punch the Dreamer to the ground (30 HP: two punches). **Pass:** `lodge_dreamer_down` true; the hint "It is down. The gate is yours."
8. Walk to the tide gate (the brass wheel behind the font, north wall). Open it. **Pass:** `lodge_find_gate` completes on opening the panel; the
   status reads armed. Lift the flap and press: a confirm "CLOSE THE TIDE GATE?" with the × ("Close: do not press") focused; there is no Cancel button. Press the × or Esc: **Pass:** nothing changes
   (`lodge_gate_closed` false). Reopen, confirm. **Pass:** `lodge_rite_ended`, `lodge_close_gate`, `lodge_ending` true; a long dip; the credits roll headed
   "CASE CLOSED" with the neutral cyber theme and the ticker "TIDE TABLES UNDER REVIEW"; lines "The circle was too few, and the sea took back what stirred.", "Slack water." and the handler's
   "Slack water. Whatever it was, the sea has it back." Nothing says "complete". Screenshot the credits.
9. Reload during the credits: **Pass:** the conclusion screen returns, no second gate press.

## Part 2. Wrong-heavy case, way down 2: the sea door (the worse cases keep the full fight)

Needs Wrona's favour first (`eh_sea_door_known`): earn his `lodge_wrona_online` fact (the favour is offered once the fact is earned; he does not have to be cleared), then fetch his tobacco tin from
the cloakroom per plan section 7. `eh_sea_door_known` is **server-written** and the sea steps' unlock reads it **on the server**, so a bridge write in the browser cannot open the sea steps. If the favour
is too slow, mark steps 3 and 6 BLOCKED, say so, and do the rest by the vestry; do not report a bridge-set global as a pass.

1. Fresh game, briefing, favour done. Name Menon and Hargreaves guilty (two mistakes: level 77, `stirs` and `robes` latched), name Quayle guilty, leave Oduya and Wrona unnamed.
2. Close, debrief, Finish. **Pass:** hints include "The sea door swings on its chain" and "Something below has risen. The stairs are wet."; the **risen** Dreamer
   (`ded_l_manifest_risen`, 140 HP) is the only Dreamer revealed; both doormen revealed (`doom_threshold_robes`); one robed figure (one cultist unnamed:
   `deduction_missed` 1); `eh_lodge_tide` 2.
3. Walk to the terrace, north to the **sea steps**. **Pass:** the room opens (unlocked at Finish), entering sets `eh_by_sea` and shows the hint about the steps. Go on through its west door into the undercroft.
   **Pass:** "They are all facing the stairs. You have come in behind them." (it shows because the robes latched); the doormen are at the **west** (stair) door, the far side from you.
4. Fight: record the order and the numbers (player HP lost, time). **Pass:** the Dreamer's wave rings appear every about 7 s with the same visible ring; without Hargreaves's favour there is no ward (record).
   The ward is her **favour**, not a clear. To test it, do her favour for real, or set `lodge_ward_up` true by the bridge **before** going down (setting `eh_player_warded` after the first undercroft entry does nothing: `t_lodge_go_down` is once). Then the **first** ring is blocked (no damage, the ward spent) and the second hurts.
5. Defeat the Dreamer, close the gate as Part 1 step 8. **Pass:** the credits show "The tide came in early." (tide 2 band), the handler's early line, and the walked-free and thrown-out lines for the members who
   match (Oduya walked free; Menon and Hargreaves thrown out for nothing).
6. **Back out the other way (vestry).** Repeat setup in a fresh game and walk down the vestry stair instead: **Pass:** the doormen are met first, at the foot of the stair. Also look at the sea steps first, go back, then take the vestry stair: **Pass:** no "behind the circle" line (entering the vestry clears `eh_by_sea`).
7. In a **solved** case that went by the sea door (Part 1 setup plus Wrona's favour): **Pass:** the line is "It has not seen you. It is looking at the stairs.", not the doormen line.

## Part 3. The tiers by the bridge (quick)

For each of: one mistake (waking, 80 HP), three mistakes with the rite taken (stands, 200 HP, two rings), the sea door unavailable: reach Finish and **Pass:** exactly the one Dreamer named in
section 10.2 is revealed (`ded_l_manifest_waking`, `_risen`, `_stands`), the hints match, and only the worst tier shows two rings in a row. `eh_end_a` (Quayle's cane fetched while she is a cultist) and `eh_end_b`
(Oduya's umbrella) each add one extra robed figure: **Pass:** one extra figure each, in a solved case too (a backfire figure appears whatever the case; 40 HP, 6 damage, plan section 10.2).
Also the tide mirror (L7 R1 m1): one mistake (level 50, `stirs` latched), then clear three innocents (level falls below 50): **Pass:** `eh_lodge_tide` is **1**, not 0, and the credits say "The tide came in early."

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

## Part 4b. Doorways (L7 R1 m8)

Walk through each of these in a fresh game after Finish, with a screenshot of each doorway from two tiles away, and record whether the player walks straight through with no squeeze (the font, the gate,
the robe hooks and the vestry's robing chest were moved or checked by `check_door_lanes.py` and a sprite-box script, but only a live walk proves it): the vestry's east door, the undercroft's west door
(stair foot), the undercroft's east door (sea), the sea steps' west door. **Pass:** none needs a sidestep. If one does, say which object.

**Font and gate click check (L7 R2 m-r2-1).** In the undercroft after the Dreamer is down, click the font (about x 6.0, y 3.5), then click the tide gate (about x 7.4, y 3.4), each from a spot where only that one is the nearest. **Pass:** the font opens the font's text and the gate opens the gate's panel, each time, with no wrong one answering. Say which one answered each click. (They are 1.4 tiles apart, outside the 32 px interaction range.)

## Part 5. The worst case, by a Sonnet persona (L7 R1 M2; Sonnet, not Haiku)

Persona: a **hasty, average player** (the 13.5 persona: pushes on, no care for the ring, no save-scumming, uses punches and the ring warning as a normal player would, does not know the plan).
Goal: show whether the worst case is winnable and fun before anyone tunes it. **Do not change any number during this run.**

Setup: fresh game, briefing, both backfiring favours done so that both backfire figures exist (`eh_end_a` and `eh_end_b` true: Quayle's cane, fetched while she is a cultist, and Oduya's umbrella), then
three mistakes (name Menon, Wrona and Hargreaves guilty) so the rite latches (`doom_threshold_rite`), and leave **both cultists unnamed**. When the third mistake takes the level to 100 the `rite` mark raises its "Not yet" confirm: press **Not yet** (or the ×), which keeps the case open, then close through the handler as usual (`close()`, `finishDebrief()`); do not press the confirm button, because it closes the case before the favours are named. Close, debrief, Finish. **Pass (setup):** `ded_l_manifest_stands`,
both doormen, both robed figures and both backfire figures are revealed (nine hostiles, about 400 HP), `eh_lodge_tide` 3. No ward.

Play it from the vestry stair (the worst way in), as a hasty player would: go down, fight, find the gate. Read HP and KO state from the test bridge's `getState()` (`player.hp`, `player.maxHp`, `player.isKO`; poll it about once a second and count each fall to `isKO` true, or each respawn at the start, as one KO); if the bridge will not give them, screenshot the HP bar at each wave and count the KOs by the respawn message. Record: **HP at each wave, the number of KOs, the order the hostiles fell, total time from the first
step down to the gate press, the longest stretch with no safe spot, and a plain verdict on "fun or a slog"** with one line why.

**The bar (agreed before the run).** It **passes** if the player reaches the gate with **at most one KO** in **at most 4 minutes**, and the persona does not call it a slog. Anything more is a **FAIL**: do not tune, report the numbers.

After a FAIL (in a later run, not this one), the plan's "Worst-case fallbacks" table (`EH_LODGE_PLAN.md`, section 10.2) lists the switches at the top of `scenario.json.erb`, to change one at a time, in the table's order, replaying this
part after each: first `fb_stands_rings` 1 (a ward-wide wave), then `fb_free_ward` true, then `fb_stands_hp` 160, `fb_stands_damage` 8, `fb_crowd_damage` 3, and fewer `fb_doormen` or `fb_figures`. Record which setting
first passes the bar. A KO respawns the player at the start with progress kept, so the fight can be won by attrition; a pass by attrition is a FAIL.
