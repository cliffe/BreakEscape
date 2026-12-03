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
3. Press **Finish** (a server error here now brings the debrief back, so press it again; record the server log line if one shows, `grep -n 'deduction/finish' test/dummy/log/development.log`). **Pass:** hints "Somewhere below the hall, a bolt draws back", "The chant is thin and ragged. There are
   gaps in the circle."; `lodge_gone_below` true; the aim "Stop the rite" is **not** in the objectives list before Finish (it is authored locked) and appears with three tasks only now; `eh_lodge_solved` true, `eh_lodge_tide` 0,
   `eh_lodge_wrong_calls` 0, `eh_lodge_missed` 0. No suspect is still hostile and no mark card shows after the close (the engine fixes above). The lights dip once (record: no dip if the lodge has no lighting block yet).
4. Walk to the vestry (now unlocked), read the Codex lectern. **Pass:** the margin reads "TOO FEW. THE DEEP WILL NOT ANSWER TOO FEW."
5. Take the stairs (the vestry's east door). **Pass:** `lodge_go_down` (an `enter_room` task, completed by the server) completes on entering, with no trigger needed; the two robe hooks read "A robe hangs
   unworn on the hook" (both cultists named right); **only** `ded_l_manifest_dim` is revealed (half see-through, tinted); no doormen, no figures.
6. **The one wave, and the EP3 warning ring: check by eye.** The dim Dreamer's wave (`maxWaves` 1) now starts only when the player is **inside** the ring (radius 3 tiles; live run 1: it started at 3.8 tiles, the player outside, the one wave was spent on a miss and never seen). Its melee is 5 a hit about every 2 s (was 8). Screenshots are slow (about 1 to 2 s a frame through the session), the wind-up is 1.5 s, so a burst taken after the hint toast "The dark presses in." has already missed it: **start the screenshot loop before the Dreamer is within 3 tiles** (arrive in the undercroft, take a frame at once, then keep taking frames back to back). Since the live run 2 fixes the Dreamer stands 6.6 tiles from the arrival and wakes at 5, so there is a walk of about two tiles first: **Pass (arrival):** nothing hits and nothing chases on arrival; the first hit comes after the ring. **Step 6b (room-bound):** with the Dreamer awake and chasing, walk back out through the west door to the vestry: **Pass:** it does not follow, no damage lands in the vestry (record the HP over 10 s), and it is back at its spot when you return, and keep the frame that shows the ring (a violet disc filling from the Dreamer, a violet tint on the creature). **Pass:** about 1.5 s before the hit the ring fills in, the hint shows once and the lights dip. Standing inside it until it lands: about 10 damage (player 100 HP), once; then only the 5-a-hit melee, no second wave. Step outside the ring before it lands (a fresh game): no damage. If the player is outside the ring when the Dreamer arrives, **no** wind-up starts until the player is inside (record this, it is intended). The lights dip once (`t_lodge_dread_dip` fires on every wave, and there is only one here). Record whether the ring is clear and readable, where its edge is against the walls, and whether 1.5 s feels fair. **A wave that lands with no visible ring is a FAIL.** Read the `hostile_area_windup` / `hostile_area_wave` events if the bridge can (a log of the last events), not only the screenshots.
7. Punch the Dreamer to the ground (30 HP: two punches). **Pass:** `lodge_dreamer_down` true; the hint "It is down. The gate is yours."
8. Walk to the tide gate (the brass wheel behind the font, north wall). Open it. **Pass:** `lodge_find_gate` completes on opening the panel; the
   status reads armed. Lift the flap and press: a confirm "CLOSE THE TIDE GATE?" with the × ("Close: do not press") focused; there is no Cancel button. Press the × or Esc: **Pass:** nothing changes
   (`lodge_gate_closed` false). Reopen, confirm. **Pass:** `lodge_rite_ended`, `lodge_close_gate`, `lodge_ending` true; a long dip; the credits roll headed
   "CASE CLOSED" with the neutral cyber theme and the ticker "TIDE TABLES UNDER REVIEW"; lines "The circle was too few, and the sea took back what stirred.", "Slack water." and the handler's
   "Slack water. Whatever it was, the sea has it back." Nothing says "complete": the header reads "CASE CLOSED" and the STATUS row reads "CLOSED" (it read "COMPLETE" in live run 2: the cyber theme's default, now overridden by `statusText`). Screenshot the credits.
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
4. Fight: record the order and the numbers (player HP lost, time). **Pass (live run 2 fix, risen tier at melee 8, wave 12, crowd 2):** no KO for a player who punches steadily (the arithmetic ceiling is 81 HP, plan 10.2); **and** the Dreamer's wave rings appear every about 7 s with the same visible ring; without Hargreaves's favour there is no ward (record).
   The ward is her **favour**, not a clear. To test it, do her favour for real, or set `lodge_ward_up` true by the bridge **before** going down (setting `eh_player_warded` after the first undercroft entry does nothing: `t_lodge_go_down` is once). Then the **first** ring is blocked (no damage, the ward spent) and the second hurts.
5. Defeat the Dreamer, close the gate as Part 1 step 8. **Pass:** the credits show "The tide came in early." (tide 2 band), the handler's early line, and the walked-free and thrown-out lines for the members who
   match (Oduya walked free; Menon and Hargreaves thrown out for nothing).
6. **Back out the other way (vestry).** Repeat setup in a fresh game and walk down the vestry stair instead: **Pass:** the doormen are met first, at the foot of the stair. Also look at the sea steps first, go back, then take the vestry stair: **Pass:** no "behind the circle" line (entering the vestry clears `eh_by_sea`).
7. In a **solved** case that went by the sea door (Part 1 setup plus Wrona's favour): **Pass:** the line is "It has not seen you. It is looking at the stairs.", not the doormen line.

## Part 3. The tiers by the bridge (quick)

For each of: one mistake (waking, 80 HP), three mistakes with the rite taken (stands, 200 HP, two rings), the sea door unavailable: reach Finish and **Pass:** exactly the one Dreamer named in
section 10.2 is revealed (`ded_l_manifest_waking`, `_risen`, `_stands`), the hints match, and only the worst tier shows two rings in a row. `eh_end_a` (Quayle's cane fetched while she is a cultist) and `eh_end_b`
(Oduya's umbrella) each add one extra robed figure: **Pass:** one extra figure each, in a solved case too (a backfire figure appears whatever the case; 40 HP, 6 damage, plan section 10.2).
Also the tide mirror (L7 R1 m1): one mistake (name one innocent guilty: level 50, `stirs` latched), then vouch for the **two** innocents left (there are three innocents and one was the mistake; each right vouch is -3, so the level falls to 44 plus any drift, below 50; live run 3 read 46): **Pass:** `eh_lodge_tide` is **1**, not 0, and the credits say "The tide came in early."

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
both doormen, both robed figures and both backfire figures are revealed (nine hostiles; Dreamer 160 HP, melee 8, one 15-point ring; crowd 30 HP at 2 a hit; backfire 40 HP at 6; about 360 HP in all since the live run 2 fixes), `eh_lodge_tide` 3. No ward.

Play it from the vestry stair (the worst way in), as a hasty player would: go down, fight, find the gate. Read HP and KO state from the test bridge's `getState()` (`player.hp`, `player.maxHp`, `player.isKO`; poll it about once a second and count each fall to `isKO` true, or each respawn at the start, as one KO); if the bridge will not give them, screenshot the HP bar at each wave and count the KOs by the respawn message. Record: **HP at each wave, the number of KOs, the order the hostiles fell, total time from the first
step down to the gate press, the longest stretch with no safe spot, and a plain verdict on "fun or a slog"** with one line why.

**The bar (agreed before the run).** It **passes** if the player reaches the gate with **at most one KO** in **at most 4 minutes**, and the persona does not call it a slog. Anything more is a **FAIL**: do not tune, report the numbers.

After a FAIL (in a later run, not this one), the plan's "Worst-case fallbacks" table (`EH_LODGE_PLAN.md`, section 10.2) lists the switches at the top of `scenario.json.erb`. **Live run 2 already applied** `fb_stands_rings` 1, `fb_stands_hp` 160, `fb_stands_damage` 8, `fb_crowd_damage` 2 and the risen tier's melee 8 and wave 12 (arithmetic in the plan: the worst-case ceiling is 199 HP, under two health bars), so this run tests those numbers. If it still fails, the next levers are `fb_free_ward` true, then fewer `fb_doormen` or `fb_figures`, then the backfire figures; change one at a time and replay this
part after each. Record which setting first passes the bar. A KO respawns the player at the start with progress kept, so the fight can be won by attrition; a pass by attrition is a FAIL.

## Live run 1 (3 Dec, Haiku, server :3087 at 7afa01c8; Parts 1 to 4b, Part 5 skipped as asked)

Setup: HEAD 7afa01c88336198b22a41f442d8fb71521215ba7; `git status --short | wc -l` = 10 at the start (the same untracked files as the L6 runs; not touched). Keyless server on 3087 restarted at HEAD (not 3043). Games from `tools/playtest/swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`, one game per setup (`game-<tag>.swap.txt`). Logs and screenshots: `/data/tmp/scratch/ded-lodge-live2/`; session logs `<tag>-session.jsonl`. Disk before each Part: /data 3.2 to 3.5 GB free, / about 1.05 GB free (both above the 800 MB stop line in the brief; the L7 doc's 2 GB line was checked for /data only, which stayed above it). Dreamer and KO notes: the L6 `bootstrap` harness issue applies (it auto-answers confirms with the first button).

Harness and setup notes: `moveToNear` reached the hook positions and walked the player within the Dreamer's reach (see Part 1 step 5); `interact` on the robe hooks returned no overlay text in this run.

| Part | Step | Result | Observed |
|---|---|---|---|
| 1 | 1 | P | Quayle and Oduya named right, Menon, Wrona, Hargreaves vouched: level 16 (<= 40), no marks, `deduction_solved` false before the close |
| 1 | 2 | P | "I'm ready to go below", "Go below", "Signing off": debrief (intel-board) opened itself; `deduction_closed` true, `deduction_solved` true |
| 1 | 3 | P | Finish (second game, `L7P1b`): hints "Somewhere below the hall, a bolt draws back. The vestry stair is open." and "The chant is thin and ragged. There are gaps in the circle."; `lodge_gone_below` true; "Stop the rite" was `locked` before Finish and appears with three tasks after; `eh_lodge_solved` true, `eh_lodge_tide` 0, `eh_lodge_wrong_calls` 0, `eh_lodge_missed` 0; no suspect hostile; no mark card; no lights (no lighting block). NOTE: in the first game (`L7P1`) the Finish click did not register ("The case file could not be closed yet. Open the case file to try again"); the debrief was no longer open, and the handler cannot reopen it. Cause not found; the fresh game closed normally |
| 1 | 4 | P | Codex lectern (`lodge_codex_lectern`, vestry): "...In the margin... TOO FEW. THE DEEP WILL NOT ANSWER TOO FEW." (`L7P1b-s4-lectern.png`) |
| 1 | 5 | P (partial) | the vestry east door leads to `lodge_undercroft` (entered); `lodge_go_down` completed on entering; only `ded_l_manifest_dim` ("The Dreamer") in the nearby list, no doormen or figures. The robe-hook text was not read: the approach (`moveToNear`) walked into the Dreamer's reach, so the hook read was not captured (see step 6) |
| 1 | 6 | F | Dreamer within about 3.8 tiles at the arrival point (`L7P1c`, Dreamer at 455,-434, player 337,-463): the frames taken were 1 s apart, not the doc's 300 ms (see Screenshots). HP 100 to 92, 84, 76, 60, 52, 44 over about 6 s with the player standing still; a further walk took HP to 4, then the player was KO'd ("Knocked out by The Dreamer"). "The dark presses in." toast was seen. The doc expected one hit of about 10 damage and a wind-up ring; the burst frames were taken, the paths are below (not judged here). The repeat (`L7P1b`, after the hook walk) also dropped HP 100 to 12 before any step outside the reach was made |
| 1 | 7 | N | not run: the Dreamer was not beaten (the player was KO'd in the undercroft in both attempts) |
| 1 | 8 | N | not run (depends on step 7) |
| 1 | 9 | N | not run (depends on step 8) |
| 2 | 1-7 | N | not run: Wrona's favour (`eh_sea_door_known`, server-written) and the wrong-heavy setup were not reached in this run's time |
| 3 | 1-4 | N | not run |
| 4 | 1 | N | not run (reload between Finish and the first undercroft entry: the undercroft entry was reached in `L7P1c` with the Dreamer alive; the reload check was not done) |
| 4 | 2 | N | not run (reload in the undercroft after a KO: a KO occurred in `L7P1c` and the respawn went to the foyer; no check of `lodge_dreamer_down` as the Dreamer was not down) |
| 4 | 3 | P | fresh game, before Finish: the vestry door `door:lodge_hall->lodge_vestry` refused: "door-locked"; the reader says "needs a fingerprint. You haven't lifted any prints yet." The undercroft was not reachable before Finish (only through the vestry) |
| 4b | vestry east door | P (by the enter helper) | after Finish (`L7P4b`): moveTo to about (262,-432) ended at (257,-459) (not exact); `enter lodge_undercroft` passed through the vestry's east doorway (`door:lodge_vestry->lodge_undercroft`), ok. Screenshots `L7P4b-s-vestry-east-door-2tiles.png` and `L7P4b-s-vestry-east-door-through.png`. The squeeze check is the screenshots, not judged here |
| 4b | undercroft west door, undercroft east door, sea steps west door | N | not run (the undercroft fight with the Dreamer alive; the sea steps need Wrona's favour) |
| 4b | font and gate click check | N | not run |

First failure per Part:
- Part 1: step 6 (Dreamer wave: HP 100 to 4 with no step outside; KO), logs `L7P1c-session.jsonl` (and `L7P1b-session.jsonl` for the second attempt). Earlier Finish not registering in `L7P1-session.jsonl` (step 3, fixed by a fresh game).
- Part 2: not run.
- Part 3: not run.
- Part 4: none failed; steps 1 and 2 not run.
- Part 4b: none failed; the other doorways not run.

Screenshots (paths; the Part 1 step 6 burst per the doc):
- Part 1 step 6 burst, game `L7P1b` (after the hook walk, HP 12 at the time): `/data/tmp/scratch/ded-lodge-live2/L7P1b-s6-burst-1.png`, `/data/tmp/scratch/ded-lodge-live2/L7P1b-s6-burst-2.png`, `/data/tmp/scratch/ded-lodge-live2/L7P1b-s6-burst-3.png`, `/data/tmp/scratch/ded-lodge-live2/L7P1b-s6-burst-4.png`. Taken as a loop of 4 screenshots with a 0.3 s sleep between calls; the real gap is not measured.
- Part 1 step 6 watch frames, game `L7P1c` (standing at the arrival point, Dreamer within about 4 tiles): `/data/tmp/scratch/ded-lodge-live2/L7P1c-s6-watch-1.png` to `L7P1c-s6-watch-6.png` (about 1 s apart; these are six, not the 300 ms spacing the doc asks for).
- Part 1 step 6 KO: `/data/tmp/scratch/ded-lodge-live2/L7P1c-s6-ko.png`; `L7P1b-s6-ko-respawn.png` (after respawn).
- Other: `L7P1-s3-after-finish.png` (the Finish that did not register), `L7P1b-s4-lectern.png` (Codex lectern), `L7P4b-s-vestry-east-door-2tiles.png`, `L7P4b-s-vestry-east-door-through.png`.

Q (engine): (1) Part 1 step 6: the Dreamer's damage was continuous while the player stood within about 4 tiles of it (about 8 HP a second), not one hit of about 10 after a ring; no ring is recorded in the frames' text (the frames are for the reviewer). (2) Part 1 step 3: Finish on the first game did not register ("The case file could not be closed yet"), with the debrief already closed; the cause was not found. (3) Part 1 step 5: `moveToNear` onto a robe hook walks inside the Dreamer's wave range; the hook text was not captured.

## Live run 2 (3 Dec, Haiku, server :3087 at 530cb7b2d; Parts 1 to 4b, Part 5 not run)

Setup: HEAD 530cb7b2db33f69c816638ea3214aa3b11ddb6af; `git status --short | wc -l` = 10 at the start (the untracked `scenarios/eh_lodge/ink/ded_l_*.ink.json`, not touched). Keyless server on 3087, started at HEAD (3043 is held by another agent; 3085 and 3086 not used). Games: `swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`, one game per setup (ids in the Game column). Logs and screenshots: `/data/tmp/scratch/ded-lodge-live3/` (session logs `<tag>-session.jsonl`, the bridge replies in `<tag>.out`). Disk before each Part: /data 2.7 to 3.5 GB free, / 0.99 to 1.04 GB free (both above the 800 MB line). Nothing was trimmed or removed.

Harness notes (not engine findings): (a) `bootstrap` was used only for the setup; the confirms were answered with `dismiss` as the docs say. (b) The "Mission Brief" notes overlay reopens after every reload and needs its Continue; a respawn after a KO shows the title overlay, which needs Enter. (c) The tide gate's flap (`#esd-guard`) and button are DOM controls with no canvas, so `mg clickCanvas` is refused; the run clicked them by DOM, the way the doc allows for a visible control. (d) `pressKey Escape` is refused while a minigame is open, so the gate confirm's Esc was not run.

| Part | Step | Game | Result | Observed |
|---|---|---|---|---|
| 1 | 1 | 1515 | P | level 16 (<= 40); no marks; `deduction_solved` false before the close |
| 1 | 2 | 1515 | P | "I'm ready to go below", "Go below", "Signing off": intel-board debrief opened itself; `deduction_closed` and `deduction_solved` true |
| 1 | 3 | 1517 (and 1515) | P | Finish: the two hints arrive as toasts 5 to 6 s after Finish, not at once (a read at +3 s missed them): "The way down: Somewhere below the hall, a bolt draws back. The vestry stair is open." and "Below: The chant is thin and ragged. There are gaps in the circle." `lodge_gone_below` true; "Stop the rite" appears after Finish with three tasks (it was not read before Finish in this run); `eh_lodge_solved` true; tide 0; wrong calls 0; missed 0; no suspect hostile apart from the revealed Dreamer; no mark card; no lights dip (no lighting block) |
| 1 | 4 | 1515 | P | lectern: "...In the margin... TOO FEW. THE DEEP WILL NOT ANSWER TOO FEW." (`R2P1-s4-lectern.png`) |
| 1 | 5 | 1517 | P | vestry east door to the undercroft; `lodge_go_down` completed on entering; robe hook: "A robe hangs unworn on the hook, still creased from the cupboard. Whoever owned it is not here."; the undercroft nearby list had only `ded_l_manifest_dim` (no doormen, no figures) |
| 1 | 6 | 1515 | F | the Dreamer was already about 1 tile from the arrival point (d 31 px). HP 100 to 90 at once, then 5 about every 1.5 to 2 s while the player stood still; the player stepped to the vestry, HP kept falling there and the KO cause is `ded_l_manifest_dim` (`player_ko`, log `R2P1-s6-drain-after-ko.txt`). HP 100 to 0 in about 40 s. Frames `R2P1-s6-burst-1..4.png`. Step outside the ring did not stop the damage. |
| 1 | 6 | 1517 | for the user | fresh game: the vestry pre-frames (`R2P1b-s6-vestry-pre-1..3.png`), then six frames 1 s apart on arrival (`R2P1b-s6-arrive-1..6.png`). The first hit (10) landed about 1.4 s after arrival; then 5 a hit. The violet ring is not judged here: I did not read it from the frames; the user judges `R2P1b-s6-arrive-*.png` |
| 1 | 7 | 1517 | P | 8 punch presses over about 28 s; "It is down. The gate is yours."; `lodge_dreamer_down` true; HP 100 to 55 in that fight (includes the arrival hits) |
| 1 | 8 | 1517 | P | "×" (Close: do not press): nothing changed (`lodge_gate_closed` false). Esc not run (see harness note d). Confirm: `lodge_rite_ended`, `lodge_close_gate`, `lodge_ending` true; credits "CASE CLOSED", "The circle was too few, and the sea took back what stirred.", "Slack water.", "Your handler: Slack water. Whatever it was, the sea has it back.", ticker "TIDE TABLES UNDER REVIEW" (`R2P1b-s8-credits.png`). The overlay's top bar reads "STATUS: COMPLETE" (see questions) |
| 1 | 9 | 1517 | P | reload during the credits: the conclusion screen returns (`R2P1b-s9-reload-credits.png`); `lodge_gate_closed` still true; no second press |
| 2 | 1 | 1519 | P | Menon and Hargreaves named wrong, Quayle right: level 78 (77 plus Quayle's +1); `stirs` and `robes` crossed |
| 2 | 2 | 1519 | P* | Finish: "Something below has risen. The stairs are wet."; only `ded_l_manifest_risen` among the Dreamers; both doormen and one robed figure revealed; `deduction_missed` 1; `eh_lodge_tide` 2. The sea-door hint ("The sea door swings on its chain") did not come: `eh_sea_door_known` is not set (Wrona's favour not earned) |
| 2 | 3 | - | BLOCKED | needs Wrona's favour (`eh_sea_door_known`); not earned in this run's time, so the sea steps were not entered |
| 2 | 4 | 1519 | F | the vestry way down: the doormen were nearest on arrival (25 px and 68 px). First punch on doorman 1: HP 100 to 38 in about 4 s, KO by "Robed figure" about 8 s after the first punch (`R2P2-s4-ko.png`, log `R2P2-session.jsonl`). No wave ring seen (the fight ended first). Numbers, not a tuning claim |
| 2 | 5 | - | N | no win, so no credits check |
| 2 | 6 | 1519 | P* | the doormen were met first at the foot of the vestry stair (`R2P2-s6-vestry-pre.png`). "Look at the sea steps first, then back out" not run (sea steps locked) |
| 2 | 7 | - | BLOCKED | the solved-case sea line needs the favour |
| 3 | one mistake (80 HP tier) | 1521 | P | Menon wrong; Quayle and Oduya right; Wrona and Hargreaves cleared. Finish: exactly `ded_l_manifest_waking` revealed (no doormen, no figures); "Something below is waking."; `deduction_solved` false. The 80 HP was not measured |
| 3 | three mistakes, rite taken (200 HP) | 1522 | P | Menon, Wrona and Hargreaves named wrong: level 100, the rite confirm; "Go below" (dismissed) and Finish. Exactly `ded_l_manifest_stands` among the Dreamers; both doormen and one robed figure; "Something below is standing, and the whole circle is with it." The two rings were not observed (no fight) |
| 3 | sea door unavailable | 1519 | P | `ded_l_manifest_risen` only; "Something below has risen. The stairs are wet." (see 2.2) |
| 3 | eh_end_a and eh_end_b (backfire figures) | 1524 | N | not run: the cane and umbrella favours need the Quayle and Oduya facts from the Society forum, not found in this run's time. (In that game a stray click on the intel board, `clickControl` 5, set a notebook mark; the board says marks are notes, not calls. Not a case call.) |
| 3 | tide mirror (one mistake, then clear three) | 1521 | P (tide) / N (credit) | Finish: `eh_lodge_tide` 1; level 46 (stirs stays latched). The "The tide came in early." credit needs the gate close: not run |
| 4 | 1 | 1525 | P | a reload after the close and before Finish reopened the debrief (intel-board) with Finish still to press; after Finish a second reload: vestry door open, aims kept (`lodge_go_down`, `lodge_find_gate`, `lodge_close_gate`), the revealed Dreamer still there (`R2P4-s4-after-reload.png`) |
| 4 | 2 | 1525 | P | KO by the Dreamer after a 32 s stand (`lodge_undercroft`), respawn; punched down; reload with the Dreamer down: `lodge_dreamer_down` true; over 8 s no HP lost. `isNPCHostile` still reads true for the KO'd Dreamer (the KO state is `isKO` true) |
| 4 | 3 | 1525 | P | before Finish, vestry door `door:lodge_hall->lodge_vestry`: refused, reason `door-locked`, lock `biometric`. The reader text was not captured. The undercroft is reached only through the vestry, so it could not be entered |
| 4b | vestry east door (vestry to undercroft) | 1525 | P | 2-tile frame `R2P4-4b-vestry-east-door-2tiles.png`; trace: start (266,-432), aligned (266,-432) inside the gap, crossed; through `R2P4-4b-vestry-east-door-through.png` |
| 4b | undercroft west door (undercroft to vestry) | 1525 | P | 2-tile frame `R2P4-4b-undercroft-west-door-2tiles.png`; trace: start (411,-432), aligned along the door's axis to (358,-432) inside the gap, crossed (no lateral move); through `R2P4-4b-undercroft-west-door-through.png` |
| 4b | undercroft east door (sea) | 1525 | BLOCKED | `lockType` rfid, locked; the sea steps need the favour |
| 4b | sea steps west door | - | BLOCKED | not reachable (see above) |
| 4b | font and gate click | 1525 | P | the font answered: "The font: A stone font, brimming with seawater that has no way in..." (`R2P4-4b-font-click.png`); the gate answered with its own panel (`R2P4-4b-gate-click.png`); each click from a spot where only it was nearest. (`R2P4-4b-undercroft-east-door-near.png` was taken after a move that crossed the west door, so it shows the vestry; ignore it) |

First failures per Part (logs in `/data/tmp/scratch/ded-lodge-live3/`):
- Part 1: step 6, `R2P1-session.jsonl` and `R2P1-s6-drain-after-ko.txt` (the fresh game `R2P1b-session.jsonl` punched the Dreamer down; the ring is for the user).
- Part 2: step 4, `R2P2-session.jsonl` (KO about 8 s after the first punch).
- Part 3: none failed; eh_end_a/b and the tide credit not run.
- Part 4: none failed.
- Part 4b: none failed; two doorways BLOCKED by the sea-door favour.

Engine questions (for the owner, not fixes):
1. Part 1 step 6: the arrival point is inside the Dreamer's reach (d 31 px), and its hits kept landing after the player walked out through the vestry door (`R2P1-session.jsonl`). The doc's "step outside the ring, no damage" does not hold in this run.
2. Part 1 step 8: the credits header bar shows "STATUS: COMPLETE" (`R2P1b-s9-reload-credits.png`). The doc says nothing says complete; the bond visualiser's own status field may be what says it.
3. The `ded_hint` global is persisted as the string "[object Object]" in the sync payloads (`R2P1-session.jsonl`, sync entries); the event payload is `{hinted: true}`. A state-sync serialisation question.
4. Part 2 step 4: the wrong-heavy vestry fight, 100 to 0 in about 8 s from the first punch (`R2P2-session.jsonl`). Numbers for the Part 5 bar.
5. Part 4 step 2: `isNPCHostile` stays true for a KO'd Dreamer; the KO state is what keeps it down.

## Fixes after live run 2 (3 Dec; the data and engine changes, then what to re-run)

Live run 2's five findings, in the order the user listed them. Proof is static: `test/js/lodge-tide-sim.test.mjs` (arrival, leash, arithmetic, fallbacks, credits), `test/js/test-bridge-globals.test.mjs`, the validator (0 errors), `scripts/check_door_alignment.py` and `scripts/check_door_lanes.py` (20 doors clear). No live game was started.

1. **Arrival (Part 1 step 6).** The Dreamer stood 3.8 tiles from the arrival inside both its wake range (5 tiles) and the ring trigger (4), so it ran at the player at once (the first hit about 1.4 s in). The four tiers now stand at (6.6, 6.0), 6.6 tiles from the vestry stair's arrival at about (1, 2.5) and 4.2 from the sea door; the doormen are at (3.8, 5.4) and (3.4, 6.6), figure 1 at (5.0, 5.0), figure 2 at (5.4, 7.4), and the crowd's `aggroDistance` is 112 (3.5 tiles), so every hostile is at least 4 tiles from the arrival and none wakes on arrival. The warning ring itself was judged fine (R2P1b-s6-arrive-2.png and -4.png: a red ring with a "!", then the purple wave) and is unchanged.
2. **Room-bound (Part 1 step 6).** Cause: the undercroft's hostiles had no `leash`, so the engine let them follow the player through the door ("an unleashed one follows the player anywhere", `npc-chase-leash.js`), and their melee and rings then landed in the vestry (the KO cause in `R2P1-s6-drain-after-ko.txt` is the Dreamer). Fix is data: `leash: true` on all ten undercroft hostiles (none sets `chaseAcrossRooms`), so each gives up once the player is in another room, walks home, and chases again on return. No engine change; the test runs the engine's `hostileMayChase` on the rendered data.
3. **Risen tier (Part 2 step 4).** Old risen worst case: 15.6 HP/s (12 melee + 15 wave + three crowd at 5), 133 HP over the fight, a KO (live run 2: 100 to 38 in 4 s). Now: Dreamer melee 8, wave 12 (a per-tier change), crowd 2 (`fb_crowd_damage`), so 8.7 HP/s and 81 HP at worst (about 57 with the waves dodged). The stands tier took `fb_stands_rings` 1, `fb_stands_hp` 160, `fb_stands_damage` 8: 311 HP worst case down to 199, under two health bars. The table and the model are in the plan's 10.2.
4. **`ded_hint` "[object Object]".** Not a save bug: `window.gameState.globalVariables.ded_hint` is the object `{hinted: true}` (the event in the same log says so), and so are `ded_mark:*` and `ded_fl:*`. The string came from the test bridge's `getState().globals`, which flattened every non-primitive with `String(v)` (`systems/test-bridge/state.js` `globalsState`); the runs read globals through it. `globalsState` now copies objects and arrays as JSON data, with a string only for what JSON cannot carry. The game's own sync (`state-sync.js`) was never involved; its payload was not read in this run, only the bridge's display.
5. **Credits "STATUS: COMPLETE".** Data: the cyber credits theme's status row defaults to "COMPLETE" (`credits-theme.js:92`) and the lodge set only `headerText`. The plan's intent is "no 'complete'" (plan 10.3 and the AP-3 note), so the doc stands and the scenario now sets `statusText: "CLOSED"` on the ending's music event and the conclusion screen's `bondVisualiserOpts`.

**Re-run list.** (a) Part 1 steps 5, 6 and 6b on Haiku (arrival gap, ring before any hit, stepping out is safe), plus step 8's credits header and STATUS row. (b) Part 2 steps 3 to 5 on Haiku after Wrona's favour is earned (the sea door from behind, risen numbers, the KO count), and Part 4b's two BLOCKED doorways (undercroft east door and sea steps west door) once the favour is. (c) **Part 5 on Sonnet** (the hasty persona, the worst case at the new numbers; the bar is unchanged). (d) Part 3's rite-tier rings (one ring now) and the `eh_end_a`/`eh_end_b` backfire figures, never run. Re-run at 932b50bb7 or later.

## Part 5 run 1 (3 Dec, Sonnet hasty persona, server :3093 at 390ebe6d1 (includes 932b50bb7); worst case, vestry stair)

Setup: game 1551 (`swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`), briefing, `eh_end_a`/`eh_end_b` set true in the page (`window.gameState.globalVariables`, a setup shortcut, not the real favours), Menon, Wrona and Hargreaves named guilty (level 100, rite confirm answered "Not yet"), then the handler close and Finish. `eh_lodge_tide` 3, `doom_threshold_rite` true, no ward. Revealed: the stands Dreamer (160 HP, melee 8), both doormen, both robed figures (30 HP, melee 2) and, after a repair, both backfire figures (40 HP, melee 6): 7 hostiles, 360 HP. Harness note: the client-side globals did not reveal the backfire figures at Finish (they were hidden on arrival), so I revealed them with `setNPCVisible` plus `npc_became_hostile`, the same call the `reveal_hostiles` action makes; the page reload at the first Respawn dropped the client-set globals, but the revealed figures stayed. Files: `/data/tmp/scratch/ded-l7p5/` (`trace.jsonl` = one sample per punch cycle, `P5a-session.jsonl`, `drv.py`, screenshots `s01-vestry.png`, `s02-arrive.png`, `s03-all-revealed.png`, `f002.png`, `f001.png`, `g*.png`, `h001-h003.png`).

**Result: FAIL (not beaten; 2 KOs; 325 s elapsed with the Dreamer at 160/160).**

| Measure | Value |
|---|---|
| KO count | 2 (first about 14 s after the first step in; second about 321 s) |
| Time | about 325 s (5 min 25 s) from stepping into the undercroft to the run's stop; the Dreamer never fell, so no gate press |
| Hostiles down | none. HP left at the end: doormen 30 and 20, figures 20 and 30, backfire 40 and 40, Dreamer 160/160 (about 20 of 360 HP dealt in four engagements) |
| Dealt vs taken | each engagement lasted 3 to 7 s from the first contact and took 40 to 70 HP; about 1 punch in 3 s of contact landed |

HP over time (s from the first move, HP): engagement 1: 0 s 100, 3.9 s 81, 5.5 s 61, 7.5 s 45, 9.9 s 29, KO by 17 s (my retreat command arrived too late; the driver stopped for me to decide, and the game does not pause). Respawn in the foyer at 65 HP (not 100), title card, Mission Brief note, walk down (about 20 s). Engagement 2 (98 s): 65, 43 at 107 s, 31, 23 at 109 s, out to the vestry at 11 HP at 111 s (stepping out was safe: no damage in the vestry, hostiles stayed in their room). Regen out of combat: nothing for about 10 s, then about 0.6 HP/s (11 at 119 s, 16 at 129 s, 39 at 174 s). Engagement 3 (178 s): 41, 28 at 191 s, 14 at 193 s, out at 10 HP at 195 s. Regen to 50 at 289 s. Engagement 4 (312 s): 50, 26 at 318 s, 24 at 320 s, 0 at 321 s (KO: 24 to 0 in about 1 s, a wave plus melee).

Telegraphs: the red ring with a "!" shows (`f002.png`), but only once the hostiles had already piled onto the player; in the pile the player is inside the ring and the damage numbers (2, 8, 6) are stacking, so there is nothing to step out of. By the time a wave winds up the player is already surrounded, so it is readable as an icon but not dodgeable in these four engagements. The worst case at these numbers: all seven wake together at about 3.5 tiles, 6 to 7 NPCs swing at once, about 10 to 20 HP a second, against a punch that needs the target in front of you.

Persona verdict (hasty player): I went in, punched the nearest thing, and was at a third of my health before I had knocked anyone down. Stepping back out through the door was safe, which was a relief, and I did it twice, but then I stood in the vestry for a minute watching my health creep up 0.6 a second, and each trip back cost me the whole bar again for one or two hits. That is a slog and it is unfair: I never got a fair exchange, and there was nothing to learn from the ring because I was already in the middle of the crowd when it showed. I would have quit and gone back to the handler, or looked for a way round (the sea door, a ward) that the game had not told me about.

**Against the bar: FAIL** (2 KOs against at most 1; over 4 minutes and not beaten; called a slog). Not tuned. Questions for the owner: (a) all hostiles aggro as one group, so the one-ring and 160 HP numbers do not matter when the crowd's melee alone takes 40 to 70 HP in 5 s; (b) the respawn HP is 65, not 100; (c) the backfire figures did not appear from client-set `eh_end_a/b` (they come from the server-written globals); (d) the next fallback levers in the plan are `fb_free_ward` true, then fewer `fb_doormen` or `fb_figures`, then the backfire figures.

## Live run 3 (3 Dec, Haiku, keyless server :3087 at 390ebe6d1 (includes 932b50bb7); Parts 1, 2, 3 and 4b as far as the favour allowed)

Setup: HEAD 390ebe6d1f03d2b7bf15966ec023f9e460d9f672 at the start and the server's HEAD (recorded in `/data/tmp/scratch/ded-l7r3/HEAD.txt`). The server was stopped at the end. The shared branch moved on during the run (e5d5774f3, other agents' commits); the code tested is 390ebe6d1. Disk before each Part: /data 3.4 GB down to 2.8 GB free, / 0.96 to 0.97 GB free (above the 800 MB line). Games: 1552 (Part 1 steps 1 to 5 and the hook reads), 1553 (Part 1 steps 1 to 9, the clean arrival and ring run), 1554 (Part 2), 1555 (Part 3 one mistake), 1556 (Part 3 rite tier). Session logs `/data/tmp/scratch/ded-l7r3/P1-session.jsonl` (1552), `P1b-session.jsonl` (1553), `P2-session.jsonl` (1554), `P3a-session.jsonl` (1555), `P3b-session.jsonl` (1556); screenshots in `/data/tmp/scratch/ded-l7r3/`.

Harness notes (not engine findings): (a) `pressKey Escape` is refused while the gate minigame is open (`minigame-active`), so the gate's Esc was not run. (b) The `toasts` read returns a short queue and drops older messages; the Finish hints were read from the session logs where present. (c) The tide gate's flap, button and confirm are DOM controls: clicked by DOM. (d) A reload shows "Resume session?"; `bootstrap` with `resume` continues the game.

**The favour (Part 2 and the favour-gated steps).** `lodge_wrona_online` is earned from the Society forum's directory, which sits behind the Members' portal PC sign-in (`lodge_portal_pc`, a login lock with its own pretext steps). Not completed in this run, and nothing was bridge-set. So every step that needs `eh_sea_door_known`, the sea door, or Quayle's and Oduya's favours is BLOCKED, as the doc allows. The vestry route was run instead where the doc allows it.

| Part | Step | Game | Result | Observed |
|---|---|---|---|---|
| 1 | 1 | 1552, 1553 | P | level 16 in both; no marks; `deduction_solved` false before the close |
| 1 | 2 | 1552, 1553 | P | "I'm ready to go below", "Go below", "Signing off": the intel-board debrief opened itself a few seconds after the phone closed; `deduction_closed` and `deduction_solved` true |
| 1 | 3 | 1552, 1553 | P | hints "Somewhere below the hall, a bolt draws back. The vestry stair is open." and "The chant is thin and ragged. There are gaps in the circle." (session logs); "New Objective: Stop the rite" arrived after Finish; `lodge_gone_below`, `eh_lodge_solved` true; tide 0, wrong 0, missed 0; no marks; no suspect hostile; no lights dip (no lighting block). The aim was not read before Finish in this run |
| 1 | 4 | 1552 | P | lectern margin "TOO FEW. THE DEEP WILL NOT ANSWER TOO FEW." (`P1-s4-lectern.png`) |
| 1 | 5 | 1552, 1553 | P, with finding 1 | the vestry east door entered the undercroft; `lodge_go_down` completed (tracker "1/3 Find the tide gate", `P1-s5-hook-a.png`). Hook A and hook B both read "A robe hangs unworn on the hook, still creased from the cupboard. Whoever owned it is not here." Hook B's approach woke the Dreamer (1552, finding 1). Only `ded_l_manifest_dim` revealed; no doormen, no figures |
| 1 | 6 | 1553 | P (arrival, ring); finding 2 | arrival at (341,-463), Dreamer 221 px (6.9 tiles): eight frames over about 4.5 s, HP 100, nothing chased (`P1b-s6-watch-1.png` to `-8.png`, `P1-s5-arrive.png`). Walked to 91 px (2.8 tiles): the violet ring showed with the toast "The dark presses in." (`P1b-s6-ring-1.png`). One hit of 10 (100 to 90), then 5 a hit (85, 80). No second wave in about 50 s |
| 1 | 6b | 1553 | P | the exit through the undercroft's west door toward the vestry stalled (moveTo shortfall 99) with the Dreamer adjacent, and HP fell 45 to 15 in the undercroft. In the vestry (297,-463) HP stayed 15 for 7 s; the Dreamer went back to 252 px (its spot) and did not follow. The damage landed before the vestry, not in it |
| 1 | 7 | 1553 | P | four `pressKey f` presses from about 27 px: `lodge_dreamer_down` true (HP 17) |
| 1 | 8 | 1553 | P (Esc not run) | flap by DOM: "Guard open. Press button to continue."; button enabled; confirm "CLOSE THE TIDE GATE?" with × focused and no Cancel (`P1b-s8-confirm.png`). × closed it with `lodge_gate_closed` false. Confirm: `lodge_gate_closed`, `lodge_rite_ended`, `lodge_ending` true. Credits: header "CASE CLOSED", STATUS: CLOSED, "Slack water.", "The circle was too few, and the sea took back what stirred.", ticker "TIDE TABLES UNDER REVIEW" (`P1b-s8-credits.png`). "COMPLETE" not on the screen |
| 1 | 9 | 1553 | P | reload: "Resume session?" then `bootstrap` resume: the credits screen was left alone; `lodge_gate_closed` still true; no second press (`P1b-s9-reload-credits.png`) |
| 2 | 1 | 1554 | P | Menon and Hargreaves wrong, Quayle right: level 78 (the doc says 77; Quayle's right call adds 1, as in live run 2); `stirs` and `robes` crossed |
| 2 | 2 | 1554 | P | Finish: "Something below has risen. The stairs are wet." (session log); only `ded_l_manifest_risen` among the Dreamers; both doormen; one robed figure (`ded_l_robed_figure_1`); `deduction_missed` 1; tide 2; no sea-door hint (favour not earned) |
| 2 | 3 | - | BLOCKED | needs the favour (`eh_sea_door_known`); see the favour note above |
| 2 | 4 | 1554 | F (KO) | the vestry route, since the sea door was blocked. Arrival: doormen at 141 and 161 px, figure at 165, risen at 225; nothing hit on arrival. Then 37 `pressKey f` presses over about 30 s. HP 100, 96, 84, 80, 78, 68, 52, 40, 32, 24, 16, 4, 0 (KO by the robed figure) at bridge times 47.8 to 75 s. No foe fell (the same four foes were in the scan list throughout). Whether the presses landed is not confirmed (`pressKey` returns ok only). `P2-s4-fight-mid.png`. Against the risen-tier bar: FAIL, a KO for a steady puncher. The fight was not run to a win |
| 2 | 5 | - | N | no win, so no credits check |
| 2 | 6 | 1554 | P (vestry route) | the doormen were the nearest foes on arrival (141 and 161 px). "Behind the circle" and the sea steps not run (sea steps locked) |
| 2 | 7 | - | BLOCKED | the solved-case sea line needs the favour |
| 3 | one mistake (waking) | 1555 | reveal P; hints not confirmed; fight F | Menon wrong; Quayle and Oduya right; Wrona and Hargreaves cleared. Finish: exactly `ded_l_manifest_waking` among the Dreamers, no doormen, no figures; tide 1; `stirs` latched. The Finish hints ("The way down", "Something below is waking.") are not in the logged toasts (`P3a-session.jsonl`). The waking Dreamer was not downed: about 30 presses with it at 26 to 46 px, HP 100 to 0 (KO). Not resolved; the gate and the credits line were not reached |
| 3 | three mistakes, rite (stands) | 1556 | P (reveal, rite confirm) | Menon, Wrona and Hargreaves wrong: level 100 and "The water's in the undercroft. Go down now?". "Not yet" kept the case open (`lodge_rite_ended` false). Then Go below and Finish. Exactly `ded_l_manifest_stands` among the Dreamers; both doormen; no robed figure (finding 4); "Something below is standing, and the whole circle is with it." (session log); tide 3 |
| 3 | rings (stands) | 1556 | observed, not counted | moveToNear to 20 px: HP 100 to 75 at first contact, 75 to 67 (melee 8), then 67 to 52 about 6 s later. Stopped at 52 HP. `P3b-s-stands-watch.png`. Whether the 15 drop is a second ring is not confirmed (finding 5). Stands HP not measured |
| 3 | tide mirror | 1555 | tide P; credit N | one mistake (level 46, `stirs` latched) and two innocents cleared (Wrona, Hargreaves; Menon is the mistake): `eh_lodge_tide` 1. The doc's "three innocents" was not done as written. The "The tide came in early." credit was not reached |
| 3 | `eh_end_a`, `eh_end_b` (backfire figures) | - | BLOCKED | need the Quayle and Oduya favours (the same forum chain) |
| 4b | vestry east door | 1552, 1553 | crossed (not judged) | crossed by the enter helper in 1552 and 1553 (step 5); no two-tile squeeze frames taken in this run |
| 4b | undercroft west door | 1553 | crossed (not judged) | crossed in step 6b by the enter helper (`door:lodge_undercroft->lodge_vestry`, alignment via pointer-then-keyboard); no squeeze frames |
| 4b | undercroft east door (sea) | - | BLOCKED | rfid lock; the sea steps need the favour |
| 4b | sea steps west door | - | BLOCKED | not reachable without the favour |

First failures per Part:
- Part 1: none failed. Finding 1 (the hook B approach) and finding 2 (the exit) are the points to read.
- Part 2: step 4, KO at 37 presses (`P2-session.jsonl`, the fight between about 47.8 and 75 s).
- Part 3: the one-mistake fight (`P3a-session.jsonl`, KO without a down; the Finish hints not in the log); the stands ring count (not confirmed).
- Part 4b: none failed; four doorways were not judged (two crossed, two BLOCKED by the favour).

Engine questions (for the owner, not fixes):
1. Part 1 step 5 and step 6 order: the hook B approach (`lodge_hook_b`, `P1-s5-hook-b.png`) put the player 3.9 tiles from the Dreamer, and it woke and closed to 1.8 tiles within about 15 s (1552). The doc reads the hooks before the step 6 arrival; the hook B read therefore breaks the "nothing chases on arrival" pass for any game that reads both hooks first. Step 6 was run in a fresh game (1553) that read hooks only after the Dreamer was down.
2. Part 1 step 6b: the exit moveTo stalled 99 px short with the Dreamer adjacent, and HP fell 45 to 15 on the way out. The vestry itself was clean. Whether the stall is pathing against the Dreamer's body is not known.
3. Part 2 step 4 and Part 3 waking: about 37 and 30 `pressKey f` presses with no foe down. The bridge does not confirm a hit, so either the presses were out of reach (the Dreamer at 26 to 46 px) or the target was wrong. Check the punch's reach and target before any tuning.
4. Part 3 stands: no robed figure was revealed (1556), while live run 2 saw one for the same tier. Check the figure's reveal condition against the tier.
5. Part 3 stands rings: the HP drops were 25 (first contact), 8, then 15 about 6 s later. The doc says the stands tier has one ring; a 15 drop six seconds after the first is either a second ring or a melee plus a late hit. Frames needed.
6. Toast queue: the bridge's `toasts` returns a short queue and dropped the Finish hints in 1555; the hint checks need the session log.
7. The gate minigame refuses Esc (`minigame-active`), so the Esc close path is still untested.

## Part 5 re-run setup (after 9dde63833: the staged finale; plan 10.2 "Worst-case fallbacks and the staged finale")

What changed, so the persona is not surprised: the finale is staged. Only the Dreamer and (with the robes) two doormen are there at Finish. The doormen hold the stair foot.
The circle's figures (one per unnamed cultist) step out only when both doormen are down (or at once if there are no doormen, or if you came in by the sea door), with a light
dip and the line "The chant breaks. The circle turns from the font and comes for you." The backfire figures come only when those are down ("More robes step out of the dark:
the favours you did tonight sent them."). The Dreamer stands in the far corner, (7.0, 7.6), wakes only within 3 tiles, and opens with its ring (2 s wind-up). Every foe is
slower than the player. Regen is 1 HP/s after 6 s, to 60. A Respawn now comes back at 100 HP. Numbers: doormen and figures 30 HP at 2, backfire 40 HP at 3, the stands
Dreamer 160 HP at 6 with one 15 ring every 9 s. The plan's ceiling is 126 HP with every ring taken, 97 with the rings stepped out of.

**Server and code.** Commit 9dde63833 or later, port 3043 (`PLAYTEST_PORT=3043`), Node 22 first on the PATH, `TMPDIR=/data/tmp`, scratch in `/data/tmp/scratch/ded-l7p5b/`.
Record the server's HEAD. A fresh game from `tools/playtest/swap-scenario-game.rb` as before.

**Earning the backfire figures with the real globals (no page writes).** `eh_end_a` and `eh_end_b` are server-written when a favour for a cultist is done, so a value set in
the page does not reach `onClose` (Part 5 run 1, harness note). With the staging they are read on the client, but set them the real way so the server agrees:
1. Siobhan's PC in the office (`lodge_siobhan_pc`, a password lock). The password is on the sticky note in the office's unlocked filing cabinet (`lodge_siobhan_note`,
   "PC: ..."). Open the PC and take the **Membership roll** (`lodge_item_28`): picking it up grants `lodge_quayle_online`, `lodge_wrona_online` and
   `lodge_hargreaves_online` at once (trigger on `item_picked_up:notes`, itemId `lodge_item_28`). This is the short route; the Members' portal sign-in is not needed.
2. Oduya's favour needs `lodge_oduya_where`: read the vestry door log (`lodge_door_log_done`), or open Oduya's phone and take the selfie (`lodge_item_08`).
3. Talk to Quayle and to Oduya: each now offers a favour. Fetch Quayle's cane (`lodge_fav_cane`) and Oduya's umbrella (`lodge_fav_umbrella`) from the cloakroom (the
   lockpick opens its hatch) and hand each over in their hand-over conversation. Since both are cultists the favours backfire: `eh_end_a` and `eh_end_b` become true on the
   server (read them back from the globals; Quayle's is written the moment the favour is done).
4. For Part 2 the same step 1 gives Wrona's `lodge_wrona_online`; fetch his tobacco tin (`lodge_fav_tin`) for `eh_sea_door_known` (also server-written). For the ward, do
   Hargreaves's favour (her notebook, `lodge_fav_notebook`): `eh_player_warded`.
If the chain sticks, a server-side setup is acceptable only as **assisted**: with the server stopped or the game idle, write the two keys into that game's saved globals
(`player_state['globalVariables']['eh_end_a'] = true`, the same for `eh_end_b`) under the row lock, in development only, before Finish, and say so in the report. Do not
write them in the page.

**The case.** Then three mistakes (Menon, Wrona and Hargreaves guilty), "Not yet" on the rite confirm, both cultists unnamed, close through the handler, debrief, Finish.
**Pass (setup):** `deduction_missed` 2 (read it: live run 3 saw no figure in this tier, and this is the number the circle reads), `doom_threshold_rite` true,
`lodge_stair_held` true, `eh_end_a` and `eh_end_b` true; revealed at Finish: `ded_l_manifest_stands` and the two doormen **only**. The Finish hints queue two at a time
(`MAX_SHOWN_TOASTS` 2), so the bridge's toast read can miss them: read them from the console lines `[applyActions] hint:` in the session log instead.

**Driving a fight (agents).** A landed punch throws the foe 62 px and a hit taken throws the player 40 px, past the 32 px reach, so a player who stands and presses misses
(live run 3: 37 presses, no foe down). Before **each** press: move to within about 20 px of the target (`moveToNear`), then press once; read the target's HP from
`getState()` after the press and count landed presses. Step out of a ring by walking 4 tiles directly away from the Dreamer as soon as the ring shows (`hostile_area_windup`
in the event log, or the violet disc), then step back in after the flash. Retreat to the vestry is always safe (foes are leashed to the room); waiting there regains 1 HP/s.

**Record:** for each stage, HP at its start and end, time, and the order foes fell; whether a stage ever had more than two foes awake; HP at each ring and whether it was
dodged; KOs and the HP after each Respawn (**must be 100**); total time from the first step down to the gate press; a plain verdict on "fun or a slog" with one line why.
**The bar (unchanged):** the gate reached with at most one KO in at most 4 minutes, and not called a slog. If it fails, report the numbers and which stage cost most; the
switches are at the top of the ERB and the plan's table says what each does.

**Live run 3 findings, answered by this change.** (1) Hook B no longer wakes the Dreamer: it is 5.8 tiles away and wakes at 3; the sim pins every undercroft object at least
4 tiles from it. (3) The stands tier's figures: the `onClose` rows were right (the sim plays every reachable run); the figures now come from `t_lodge_stage_circle` on the
client, and the setup above reads `deduction_missed` first. (4) The hints are queued, not dropped (two toasts on screen at a time); read the console lines. (5) Respawn at
65: fixed in the engine (`markRespawn`). (6) The tide-mirror step said three innocents; it is two (Part 3 corrected). Part 1 step 6: the walk to the dim Dreamer is now
about 5 tiles from the arrival before anything happens (it wakes at 3), and its wave winds up for 2 s, not 1.5.

## Part 5 run 2 (3 Dec, Sonnet hasty persona, keyless server :3094 at be80c6bf9; worst case, vestry stair, staged finale; plus one sea-door run)

Setup: three fresh games (1559 = the timed run A, 1561 = the sea-door run B, 1562 = a repeat C for ring screenshots), each from `swap-scenario-game.rb`, briefing taken. The backfire globals were earned the real way, no page or server writes: the key safe and spare staff card, the office, the sticky note in the desk drawer, Siobhan's PC and the Membership roll (`lodge_quayle_online`, `lodge_wrona_online`, `lodge_hargreaves_online` came at once), the door controller's anomaly row (`lodge_door_log_done`, which gave `lodge_oduya_where`), Gwen's keys (the "I'll mind the desk" line), the cloakroom hatch, then Quayle's cane and Oduya's umbrella handed over. `verify-run.rb` read `eh_end_a` and `eh_end_b` back from the saved state for game 1559. **Not assisted** (no server-side write was used), with one exception to the "earned" rule: **the key-safe code was typed from the source, not earned.** The route to it is the lodge phone (`lodge_phone`) dialling Siobhan's desk line, and in the live game the phone only opens an Examine card ("The lodge's desk phone."): its scenario object has no `npcIds` or `phoneId`, the `ded_l_secretary_line` NPC is registered on phone id `lodge_phone` but nothing opens phone-chat for it (`interactions.js` 2012 admits only a phone with `text`, `voice` or `npcIds`), and the player's own phone lists only the Handler. So the pretext call cannot be made. **Engine/data question for the owner (blocker for the real chain):** give `lodge_phone` an `npcIds: ["ded_l_secretary_line"]` (or a `phoneId`), or the code and so the office are unreachable without guessing. Also noted: the door controller needs a CONFIRM click after "Flag it" (the doc's wording stops at "flag"). The case: Menon, Wrona and Hargreaves guilty, "Not yet" on the rite confirm, handler close, debrief, Finish. Read back: `deduction_missed` 2, `doom_threshold_rite` true, `lodge_stair_held` true, `eh_end_a` and `eh_end_b` true, tide 3; only `ded_l_manifest_stands` and the two doormen were revealed at Finish (the first undercroft sample showed doormen at 145 and 148 px, 30 HP each, nothing else awake).

Files: `/data/tmp/scratch/ded-l7p5b/` (`HEAD.txt` = be80c6bf9889f98dbe3675132d8a768c303e3cf7; `trace-v.jsonl` run A, `trace-sea.jsonl` run B, `trace-c.jsonl`/`trace-c2.jsonl` run C; `A-session.jsonl`, `B-session.jsonl`, `C-session.jsonl`; `fight-v.log`; `fight2.py` is the driver; screenshots `s01` to `s13`, `st00` to `st07`, `sea01`, `sea02`, `c2ring1.png`, `c2ring3.png`). The driver samples `getState()` about twice a second, steps in with `moveToNear` to about 20 px before each press of F, steps out of a ring with `moveTo` directly away from the Dreamer, and would retreat to the vestry at 32 HP (never needed). No test shortcut touched a foe.

**Result, run A (the bar run): PASS. 0 KOs, fight of 34.5 s, no slog.** The bar is at most one KO in about 4 minutes.

| Measure | Value |
|---|---|
| Stages, in order | doormen first (down at 5.6 s and 7.7 s); the circle's two figures step out as the second doorman falls (7.7 s; both down by 11.3 s); the two backfire figures step out as the last figure falls (11.3 s; both down by 17.7 s); then the Dreamer, alone, woken at 19.3 s with its ring, down at 34.5 s |
| Foes awake at once | never more than 3 (stage 1: Dreamer asleep plus two doormen; stage 2: two figures; stage 3: two backfire figures). The Dreamer listed as "awake" in the sample is the asleep one 135 to 145 px away |
| KOs | 0. Respawn HP not tested (no KO) |
| Time | first foe contact to the Dreamer down 34.5 s; to the gate press 78.3 s of wall time, of which about 43 s was my tool round trips between the kill and the button (a player walks it in about 10 s). The bar run began with about 29 s of tooling pause at the stair foot before the first press, not counted; counted from the first step down it is about 107 s |
| HP over time (s into the fight, HP) | 0 s 100; 3.8 s 96; 5.6 s 94; 10.3 s 92; 14.1 s 89; 15.6 s 86; 19.3 s 86 (first ring); 27.6 s 86 (second ring); 34.5 s 86. Total lost 14 HP; lowest 86; no retreat |
| Longest stretch with no safe spot | the whole 34.5 s, but never below 86 HP |
| Rings | 2, both from the stands Dreamer (radius 3 tiles, wind-up 2000 ms, 15 damage): both stepped out of, outcome `miss`, 0 damage. The disc is a violet circle, readable (`c2ring3.png`), and it is dodgeable with room to spare: 150 px/s means about 0.4 s to walk from the Dreamer's side out of a 96 px radius, against a 2 s warning |
| Blocks | none used |

Run B (sea door, game 1561, Part 2 setup: Menon and Hargreaves guilty, level 77, tide 2; Wrona's favour done for real, the tin handed over, `eh_sea_door_known` true; entering the sea steps set `eh_by_sea`): **0 KOs, Dreamer (the risen one, 140 HP) down at 33.5 s, HP 100, 92, 86, 74, 72, lowest 72.** On entering the undercroft by the sea steps the toasts were "The sea door: The doormen face the stair. The sea door comes in behind them.", "Behind the circle: They are all facing the stairs. You have come in behind them." and "The circle: The chant breaks. The circle turns from the font and comes for you." **Confirmed: the circle comes at once and the doormen are not the first stage.** A caveat for the doc's "skips the doormen": the doormen were still alive and awake at the stair end (one at 170 px on arrival) and walked across to join the fight about 9 s in (the second doorman at 9.4 s); they were not met at the foot of the stair, but they are not removed. Rings: 3 (risen Dreamer, 12 damage each), 1 hit for 12 (my step-out was late), 2 dodged.

Run C (repeat of A, game 1562, for ring screenshots): 0 KOs, lowest HP 45; 4 rings, 3 hit for 15, 1 dodged. The hits were my driver's latency (each step-out cost about 2 s of tool round trip, as long as the 2 s wind-up; a screenshot taken before the move made the first one worse), and a stretch of about 100 s in the log is the driver idling after it lost sight of the far-away Dreamer in the nearby list, not game time; the foes still fell in the same order. Not counted for the bar; recorded for the screenshots and the ring numbers.

Persona verdict (hasty player): it was brisk and fair. I walked down, the two doormen came at me one at a time, I punched them until they fell, and the next lot only appeared when the last had dropped, so I never had more than two or three on me and I always knew who was next. The chant breaking and the extra robes stepping out were a nice beat, and the Dreamer waiting alone in the corner with its purple circle was easy to read: I walked out of the circle, it went off for nothing, and I walked back in and finished it. It was over in about half a minute with most of my health left, and I did not once want to retreat to the vestry. That is the opposite of the first run's slog; if anything it is now a little too gentle for a worst case, since nothing in it asks me to do anything I have not already done. Fun, fair, and not a slog. The tedious part of the whole worst case is no longer the fight but getting the favours: with the lodge phone not ringing the desk line, the real chain stops at the key safe unless you already know the code.

**Against the bar: PASS** (0 KOs against at most 1; about 35 s of fight and about 80 s to the gate press against about 4 minutes; not called a slog). Caveats: the bot is a perfect puncher and its dodges are limited by tool latency, so a human takes a few more hits (run C shows up to three ring hits, 45 HP at the lowest, still no KO); the worst case may now be too easy, and a number change is the owner's call, not this run's. Questions for the owner: (a) `lodge_phone` cannot dial Siobhan (above); (b) with the sea door the doormen still join after about 9 s, so "skips the doormen" means "not first"; (c) the nearby-NPC list drops the far Dreamer beyond about 180 px, which a driver should handle by id.

## Follow-ups from Part 5 run 2 and the staged review (R1), 3 Dec

Fixed in the data, the engine and the sim (no fight numbers changed):

1. **Blocker, the lodge phone.** `lodge_phone` now has `phoneId: "lodge_phone"` and `npcIds: ["ded_l_secretary_line"]`, so interactions.js opens phone-chat on Siobhan's desk line and the key-safe code is reachable by its route. Sim test: the phone, the NPC's `phoneId`, the handler-only player phone and the gated code line.
2. **S2, the sea door.** The doormen's posts moved to the south-west stair foot, (2.0, 6.2) and (1.6, 7.8), behind the `fb_sea_hold` switch (false restores the old posts). They are 4 or more tiles from the sea door, the tide gate and the Dreamer fight (wake 3.5), and still wake at the stair-side hooks. Run 2 had one at 170 px on arrival that joined about 9 s in, because the gate was 3.05 tiles from the old post.
3. **S3, the circle's figures.** Figures and backfire figures moved: figure 1 (5.2, 4.2), figure 2 (5.6, 2.4), backfire (3.4, 7.2) and (3.4, 8.4). Each is 3 or more tiles from either arrival and from where the previous wave stood, and 3.5 or more from the Dreamer (outside its 3-tile wake). The sim checks this.
4. **M1.** game.js now calls `playerHealth.restore` unconditionally at load, so a Respawn mark is always used up even when the server withholds a 0 HP save. Tests in `player-health-persistence.test.mjs`.
5. **M2.** The sim's `playFinale` now models who is alive and awake at once (player spots per route, each foe's own aggro): at most 2 awake, by the stairs and by the sea door, over all the reachable runs; at most 4 alive in any state (asleep doormen by the sea door count). It does not model a player who runs about on purpose, knockback or walking time.
6. **"Flag it".** Both ops-log terminals show "Select the row that does not fit, press Flag it, then press CONFIRM." (`instructionText`); the plan's route rows say the same.

Not changed, owner call: the worst case "a little too gentle" (recorded in the plan's fallback table). Re-run list: lodge-tide-sim, player-health-persistence, player-regen, the 110 phone/ops-log/hostile/KO tests, the validator (0 errors), door alignment, dialoguelint and inkcheck/loopcheck on the desk line (no ink edited). A live check is still needed for: the phone opening the desk line, the doormen staying asleep by the sea door, and the figures' reveal distance.

### Follow-up S4 (stair route, a player who avoids the hooks), 3 Dec

Found while reviewing S2: the doormen's new posts are 3.8 tiles from the stair arrival, just outside their 3.5-tile wake, so a robes player who came down the vestry stair and walked east without touching the hooks never woke them. `lodge_stair_clear` waits for the doormen to fall (or the sea door), so the circle's figures and the backfire figures never turned: the worst case could be skipped by walking past. Fixed in the data: `t_lodge_stair_wake` (undercroft entry, once, `lodge_stair_held` and not `eh_by_sea`, only with `fb_sea_hold`) starts each doorman's deferred patrol (`start_patrol`, no new engine code), they walk to (2.4, 3.4) and (2.2, 4.4), inside the arrival's wake, and chase. A sea-door arrival keeps them asleep. The sim's `playFinale` has a `walkPast` mode (the player stays at the arrival; a doorman counts only when awake in its own aggro, from its patrol waypoint once started): over all the cases it meets the same groups as walking up to them, at most 2 awake, and with the trigger removed it meets nothing. Re-run: lodge-tide-sim (PASS), validator 0 errors, door alignment and lanes clear. A live check is still needed for: the doormen walking up and chasing after a stair arrival (patrol start is not saved across a reload; after a reload they stand at the foot again until the next undercroft entry).


## Follow-up live check (3 Dec, Haiku, keyless server :3087 started at 275e95ef2; scratch /data/tmp/scratch/ded-lodge-fu/)

HEAD at the start: 275e95ef245a2e6dfe007ae5c30ec6eb4586da0c. The shared branch moved during the run (by the last checks it was 0afe4aa94, which includes acffaf57b: `public/break_escape/js/systems/doom-bar.js` and `test-bridge/minigames.js` changes). Dev mode reloads code, so checks after that commit may run newer code. Games used: 1571 (items 1, 2, 6), 1573 (items 3 and 5), 1576 (case before the desk check, see item 1), 1581 (desk code, key safe, item 4 attempt). The swap helper (`swap-scenario-game.rb test_social_deduction_a eh_lodge`, no unlock-all) was used for all of them. Server stopped at the end. No code, scenario or ink was edited.

| Item | Result | Evidence |
|---|---|---|
| 1. Desk phone opens Siobhan's desk line; key-safe code obtainable | PASS | `s1-phone-open.png`, `s1-desk-line.png`, `s1-desk-thread-1.png` (desk line thread); the desk route (menu option 2, then the spare-card option 3) gives the key-safe code (line text in the session log); the key safe then answers "PIN Correct! Access Granted." (`s4-safe-after-enter.png`, game 1581). Observation: the same desk route no longer gives the code once the case is closed (game 1576, the spare-card option is gone from the menu). Read the code before the close. |
| 2. Carried favour items show inventory icons | PASS | Umbrella (`bag2.png`), tobacco tin (`qdc_collection_tin1.png`), notebook (`notes_notebook1.png`) and Oduya's first-edition catalogue (`book1.png`) all load (naturalWidth 19, 10, 14, 18). Tray screenshots: `s2-inventory-cloakroom.png` (three items), `s2-catalogue-try.png` (four items, bottom tray). The tin is a small 10 px sprite; readable but small. |
| 3. Stair route, robes mark: doormen walk up and come at you; reload, re-enter, do they still wake | PASS for the first part; FAIL for the reload part | Game 1573 (two wrong calls, robes latched, Finish via the debrief button). On the arrival (t+0) the doormen were at 3.6 and 5.2 tiles, visible and hostile. Within 1.2 s they stood at 24 and 31 px (`s3-run3-arrival-a.png`, `-b.png`). With me standing still they hit: HP 100 to 84 over about 8 s (`run3.log`). Reload in the undercroft (HP 88 then): the game reloaded in lodge_foyer (title "Continue?"), HP 84, not in the undercroft (`s3-run3-reload-0.png`). Re-entry by the stair (`reentry.mjs`): both doormen stayed at their posts (3.75 and 5.2 tiles), did not move or hit for 14 s (`s3-reentry-0.png`, `s3-reentry-end.png`). Cause (data, not changed): `t_lodge_stair_wake` is `"once": true`, so a second undercroft entry does not restart their patrol. The line "they wake on the next undercroft entry" in the S4 note does not hold. A player who reloads and walks past them is not met, and the finale can be skipped (the S4 regression). |
| 4. Sea-door route with Wrona's favour: doormen stay asleep | BLOCKED | The favour needs `eh_sea_door_known`, which needs Wrona's `lodge_wrona_online` (Siobhan's PC, Membership roll) and then the tobacco tin. The key safe and the spare staff card worked (game 1581: the card is in the inventory). The office door (rfid, `requires` lodge_office_card; the spare card has that card_id) stayed locked after an interact on the door and after using the card from the tray (game 1581; `door2.mjs`, `door3.mjs`). Cause not found (the office has `needsPrivateTo` ded_l_secretary; Siobhan's presence not checked). So the sea door was not tested, and the figures-at-once check on the sea route was not run. |
| 5. Robed figures: distance when they appear | PASS (borderline) | Game 1573, after both doormen were KO'd (`fight2.log`: doorman 1 down after 3 presses at 82 HP, doorman 2 after 2 presses at 80 HP). The first reading of `ded_l_robed_figure_1` was 92 px (2.9 tiles) from me. It then walked in and hit: 0.7 tiles at about 40 s, HP 80 to 76 (`figs.mjs`, `s5-fight2-end.png`, `s5-figures.png`). Only one figure (the other unnamed cultist count is 1; figure_2 stayed hidden). |
| 6. Vestry door log wording: "press Flag it, then press CONFIRM" | PASS | Game 1571, the vestry reader log (ops-log): "Select the row that does not fit, press Flag it, then press CONFIRM." (`s6-vestry-log.png`). |

Engine and data questions found on the way (not fixed here):
1. Stair re-entry after a reload (item 3): see above. The wake trigger is once-only and the saved room after a reload is the foyer, not the undercroft.
2. A debrief dismissed with Enter/Escape (game 1571, my harness) still ran `deduction/close` and `deduction/finish` on the server, but the client did not apply `reveal_hostiles`: the doormen and the risen Dreamer stayed hidden (`visible` false, no recorded visibility). The same case closed through the debrief's Finish button (game 1573, 1576) revealed them. Check whether a dismissed debrief should still reveal.
3. The desk line's spare-card option is not offered after the case closes (game 1576); the key-safe code then cannot be read.
4. The office rfid door refuses the spare staff card (item 4; cause not found).

Incident (my error, the owners should check): I passed the wrong game id twice. Game 1574 (scenario sc3, room sc3_pod, another session's game) and game 1577 (eh_lodge, not one of mine, updated 11:16) received my bridge calls: page loads, dialogue presses, the phone opened, and on 1577 the key-safe PIN 3917 with ENTER (unlock POSTs). The server log shows `PUT sync_state` for 1574 (11:13:20) and `unlock`, `inventory` and `doom/tick` for 1577. I did not delete or write anything directly. The owners of 1574 and 1577 should check those games' state.

Disk: `/data` fell to about 740 MB free during the run (below the 800 MB floor). Most of it is the server log in the worktree (`tmp/keyless-3087.log`, 69 MB) and my copy in scratch (`keyless-3087-server.log`, 71 MB). `tools/safe-rm.sh --dry-run` refused the copy (the clean guard reports the protected worktree under /data/tmp), so it is left for the owner to remove.
