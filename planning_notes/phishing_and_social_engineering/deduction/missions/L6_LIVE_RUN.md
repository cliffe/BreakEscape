# L6 "Tide": live-run script and checklist (Haiku)

For the L6 proof row of `EH_LODGE_PLAN.md` section 19 (slice table): the lodge's tide bar, driven live. Static proof is
done (`test/js/lodge-tide-sim.test.mjs`, the validator, the doom and Rails tests); this file is the live half. Nothing here
has been run. Run it on Haiku; a step that sticks goes to Sonnet. Report pass or fail per step with the pasted numbers
asked for. Record failures as engine questions with the trace, not fixes.

## Setup

- Worktree `/data/be-deduction` (read-only for this run: edit nothing, commit nothing). Port **3043** only:
  `PLAYTEST_PORT=3043`. Node 22 first on the PATH (`/home/deploy/.local/node-v22.11.0-linux-x64/bin`), `TMPDIR=/data/tmp`.
- Start `tools/playtest/start-keyless-server.sh`; make the game with `tools/playtest/new-game.sh eh_lodge`
  (or `swap-scenario-game.rb`, as the P8 probe did). Drive it through `window.__test` in a real browser.
- Tools: `__test.doom.view()` and `.level()` (the bar), `__test.doom.add(<source>)` (a client-run source: only
  `word_out` is accepted; the four case sources answer `reason: "server"`), `__test.doom.tick()`; the case through the
  client's own `window.deductionRuntime`: **naming** is `recordVerdict(<suspect>, 'guilty', 'accuse', {})`; **vouching**
  is `recordVerdict(<suspect>, 'clear', 'trust', {})` (the server refuses `clear` on any other kind: "value does not
  fit the kind"); then `close()`, `finishDebrief()`. Suspect ids: `ded_l_quayle`, `ded_l_oduya` (cultists); `ded_l_menon`, `ded_l_wrona`,
  `ded_l_hargreaves` (innocents). Ask the bridge for any other helper before writing one.
- **Keep the browser tab visible and focused for the whole run.** Drift pauses while `document.hidden` is true, so a
  hidden tab reads as "no drift" and the drift steps (Part 0 step 3, Part 5 step 5) would wrongly fail.
- **Lights.** The lodge has no `lighting` block yet (the lodge lighting pass is a later stage, plan L7l), so the `stirs`
  mark's `lighting_dip` does nothing. Record "no dip (pending the lighting pass)" and do **not** count it as a FAIL.
- **No attack or exploit text in your report.** Report ids, numbers and pass lines only.
- **Reading the bar's marks.** The three marks' labels are not visible text at rest: each is the `data-label` attribute of
  its `.doom-glyph` (read them with `document.querySelectorAll('.doom-bar .doom-glyph')` and `el.dataset.label`; hover or
  focus shows the label and reading in the tooltip). A "labelled in advance" pass therefore reads `data-label`, not the
  page text.
- **Reloads.** (a) After any page reload the "RESUME SESSION?" overlay (`#session-resume-overlay`) covers the game until it
  is answered: call `__test.dismissBlockingUi("Resume")` first (Enter also resumes; do not pick "Start over" or "New
  Session", which discard the game), then wait for `game_loaded`. The first load of a swapped game may also show the
  tutorial prompt ("Welcome to Hacktivity Games!"): dismiss it the same way (or "No"). Nothing can be read on a reload
  until both are cleared. (b) The client always starts a reloaded game in the scenario's `startRoom` (`lodge_foyer`): the
  saved `currentRoom` is only the sync baseline (`state-sync.js` `savedCurrentRoom`), never a placement. So after a reload
  the player is in the foyer; walk back to the room under test before judging "still in the room". This is expected, not a
  fail. (c) Hostility is saved and restored (`savedNpcHostility`; log line "Restored hostility for N NPC(s)").
- **Reading `ded_fl:` keys.** `ded_fl:<npc>` (a fight's saved walk-out) is an ordinary global with a colon in its name, held
  in `window.gameState.globalVariables`: read it with `window.gameState.globalVariables['ded_fl:ded_l_quayle']`, not with
  a name filter that expects `ded_l_quayle` at the start (`Object.keys(g).filter(k => k.startsWith('ded_l_quayle'))` misses
  it; use `k.includes('quayle')` or `k.startsWith('ded_fl:')`). It is written **only** when a fight verdict's
  `lose_ally` is deferred and the suspect is hostile at that moment, i.e. after the EP1 first-punch confirm, "Fight",
  with the suspect's outcome list holding `lose_ally`. A suspect who turned hostile any other way (a dialogue, or a
  naming that was not the fight) never gets the key. It is removed again when she calms or is knocked out.
- Start every part from a **fresh game** unless it says "continue". After each step read `__test.doom.view()` and the
  globals `doom_level`, `doom_threshold_stirs`, `_robes`, `_rite`, `deduction_closed`, `eh_briefing_done`, and take a
  screenshot of the HUD bar. Paste `level`, `crossed` and `recent` every time.

Expected levels (the model, the sim): start **23** ("1 ft"; the opening level is provisional, plan 10.1: if the scenario's
`doom_start` has been changed, add the difference to every number below); wrong call or vouched cultist **+27**; a
cultist named **+1** (no card); an innocent vouched for **-3**; `word_out` **+3**; marks at **50** ("The circle
stirs"), **70** ("Robes on the stairs"), **100** ("The rite begins"); drift **0.25 a counted minute, at most +12**,
from the briefing. So **one wrong call stirs the circle at once** (23 + 27 = 50).

## Part 0. The bar and the briefing (continue into Part 1)

1. Fresh game, before talking to anyone. **Pass:** no bar on the HUD (`showWhen: eh_briefing_done`), `doom_level` 23.
2. Open the handler's phone chat; take the briefing to its end. **Pass:** `eh_briefing_done` true, the bar appears on
   the right-hand side in the art skin, reading "1 ft", three marks labelled in advance (their text is in each `.doom-glyph`'s `data-label`, "The circle stirs", "Robes on
   the stairs", "The rite begins"; it is not visible at rest). Walk to the foyer and read the brass board: **Pass:** "Undercroft: 1 ft. Slack
   water."
3. Walk the hall and library for 3 minutes of play (no chat open, tab visible). **Pass:** the level stays 23 to 24 (drift
   0.25 a minute: 0 at 3 minutes, 1 at 4). Open a conversation for 2 minutes. **Pass:** the level does not move while it is
   open (drift pauses in conversations; the same for a minigame).

## Part 1. Crossing each threshold

Fresh game, briefing taken (as Part 0 step 2). Quick drift is not needed. Haiku's tool latency counts as walking minutes
while the tab is visible, so each level below may read 1 to 3 higher. Read `drift` from `view()` and subtract it
(`view().level` minus `drift` is the pass number); the levels below are "plus drift". Where a step needs an exact
level (Part 2 step 5), keep the run within 3 counted minutes, as drift is 0.25 a counted minute. Do not hide the tab.

1. **A cultist named right.** Name Quayle guilty. **Pass:** level 24 plus drift, no toast card (`right_call` is `toast: false`).
2. **Stirs, at once.** Name Menon guilty (a wrong call). **Pass:** a rise card ("Wrong call: the circle was warned"), then the
   mark card "The circle stirs" on the same call, level 51 plus drift (24 + 27), `crossed` = `stirs`, the handler's line (a hint:
   "The tide's turned early...") **once**, `lodge_codex_margin` 1, the brass board "Undercroft: 3 ft and rising."
   No lights dip (see Setup: record it, not a FAIL). Then `__test.doom.add('word_out')`. **Pass:** +3, level 54 plus drift, a rise
   card only (no second mark); a second `word_out` answers `done` and changes nothing.
3. **The Codex margin (vestry, locked).** The Codex lectern is in the **vestry**, not the library; its door off the hall
   is biometric and needs a lifted print (plan 5.1 route 5: Quayle's print from her sherry glass on Kwame's tip, or
   Menon's print once his `where` is known). Few players open it mid-case, so the margin is late lore, not mark
   feedback. If you can walk in, read the lectern: **Pass:** after step 2 it carries the first marginalia line ("...THE
   WATER HAS HEARD YOUR NAME."). If you cannot, check by the bridge instead: the global `lodge_codex_margin` (1 after
   `stirs`, 2 after `robes`) and, if the bridge can resolve an object's text, the lectern's resolved `text`. Say which
   way you checked.
4. **Robes.** Name Wrona guilty (wrong). **Pass:** level 81 plus drift (54 + 27), the mark card "Robes on the stairs", the handler's
   line once, `lodge_codex_margin` 2, the board "4 ft and rising fast." Nothing hostile appears anywhere mid-case.
5. **Rite offered once.** Name Hargreaves guilty (wrong, the third). **Pass:** level 100 (108 clamped), the rite's warned
   confirm appears **after** the verdict's own card and any open conversation (see Part 3): "The water's in the
   undercroft. Go down now?", with **"Not yet" focused** (the engine draws "Go below" first and "Not yet" second; do not
   fail on the order). Do not answer yet; screenshot it.
6. **Decline.** Choose "Not yet". **Pass:** the confirm closes, the case stays open, `doom_threshold_rite` true, the
   level 100, and nothing offers it again for 3 minutes of play (a latched threshold never re-offers).
7. **Falls and latches.** On a fresh game (briefing taken), name Menon and Wrona guilty (77: `stirs`, `robes`), then vouch
   for Hargreaves (`recordVerdict('ded_l_hargreaves', 'clear', 'trust', {})`, an innocent). **Pass:** the level falls by 3
   to 74 plus drift, the marks already passed stay passed (`crossed` still `stirs`, `robes`), no new line, and the toast says the
   water draws back.

## Part 2. Declining the offer and closing from the hub

1. Continue from Part 1 step 6 (declined, level 100). Open the handler's phone chat. **Pass:** the hub offers "I'm ready
   to go below." (it appears once `doom_threshold_rite` is true, or any call has been made).
2. Choose it; the warned confirm shows "Not yet" first. Choose "Not yet" once and check you are back at the hub; then
   choose it again and confirm. **Pass:** the case closes (`deduction_closed` true) and the debrief opens. (The way down
   does not open yet: the doors open at Finish.)
3. Finish the debrief. **Pass (P8 row, live):** the level at Finish equals the level at the close (100): no rise from the
   unnamed members, no handler line, no second rite confirm, no end screen early; and the undercroft way opens now, at
   Finish, as designed. Reload the page: same level, closed, no confirm.
4. Repeat from a fresh game at a lower level: two wrong calls only (level 77, `stirs` and `robes` crossed), close from the
   hub with Quayle, Oduya and Hargreaves unnamed. **Pass:** the level at Finish is 77 plus drift (not 77 + 27 + 27 - 3), no line or
   confirm, the board still reads "4 ft".
5. **A mark crossed after the close (the only live test of the triggers' close guard).** `__test.doom.add` calls the bar
   directly and so bypasses Kwame's own trigger guard: it can force a rise after the close. Fresh game, briefing taken,
   **at most 3 counted minutes of play** (drift is then 0 to 1; if the runner is slow, note `drift` at each read). Vouch
   for Hargreaves (`clear`, `trust`: level 20 plus drift), then name Menon guilty (`accuse`: level 47 plus drift, no mark
   yet; if 47 plus drift is already 50 or more the mark has crossed early, so restart faster), close from the hub
   ("Go below"), press Finish. Now `__test.doom.add('word_out')`. **Pass:** level 50 plus drift (47 + drift + 3), with
   `stirs` newly latched by this late `word_out`, `crossed` holds `stirs`, `doom_threshold_stirs` true, **no**
   handler line, no lights dip (nothing to see: check instead that `lodge_codex_margin` is still 0, which the trigger
   would have set to 1), and **no** "The circle stirs" card (live run 1 saw one; fixed: once `deduction_closed` is true a crossed mark latches
   silently, with no card or toast, though the events still fire and the bar still moves). Record any card as a FAIL.

## Part 3. The offer arriving only after the conversation, the EP1 confirm and a minigame have closed

Set up a fresh game at level 77 plus drift (two wrong calls: name Menon and Wrona guilty, as Part 1 steps 2 and 4; the
drift note of Part 1 applies). Every sub-step below makes the third wrong call to
reach 100; the rite's confirm must **not** appear until the named thing closes (the engine holds it until the player has been
idle for one continuous second: no open minigame or conversation, no open confirm, no unsettled first-punch request; plan
10.1, doom/CONTRACT.md section 8). So "it appears" below means about one second after the thing closes.

1. **Conversation.** Open Hargreaves's chat and accuse her from inside the conversation (the accuse knot). **Pass:** the
   level reaches 100 at the verdict, the confirm does **not** show while the chat is open; the moment you leave the chat
   it appears, once (after about a second).
2. **EP1 confirm.** (fresh game, 77 as Part 3's opening) Walk up to Hargreaves (calm) and throw the first punch. **Pass:** the EP1 confirm
   ("Not yet" first, naming the cost) appears and the rite confirm does not. Choose "Not yet": the level stays 77,
   nothing recorded. Throw again and confirm the fight: the verdict records (level 100) and the rite's confirm waits for
   the confirm and the fight start to settle (see Part 4 for the fight itself). Since live run 1 the wait also has a combat term:
   the rite's confirm stays down while a hostile suspect is within its attack range of the player, is chasing and closing
   in, or has hit the player in the last 4 seconds. **Pass:** the confirm does not open over a running hit; it opens
   after the fight has been quiet for the idle second (or after the suspect is calmed or knocked out). Record the player's
   HP when it opens (it should not fall behind the modal) and take the screenshot. The suspects' hostile numbers are now the m08 norm (`attackDamage` 4, `chaseSpeed` 90; they were the engine default 10 and 145, which took a full-HP player to a KO in about 12 s): record the HP lost and the time of the fight.
3. **Minigame.** (fresh game, 77 as Part 3's opening) Open any minigame you can reach in the lodge (the lock screen at a door, a log
   terminal) and, with it open, make the third wrong call with `window.deductionRuntime.recordVerdict(...)`.
   **Pass:** the level reaches 100 and the confirm waits until the minigame closes, then appears once.
4. In each sub-step **Pass** also requires: exactly one rite confirm in total, and `__test.doom.view().crossed` lists
   `rite` once.

## Part 4. "Go below" accepted in the middle of a fight

1. Fresh game, 77 (two wrong calls, Menon then Wrona, as Part 3's opening). Confirm the EP1 punch on Hargreaves (the naming, 100). The rite's confirm is held until the EP1 confirm
   and its verdict request have settled; once it shows, she is hostile and the fight is running (do not kill her; record
   how long after the punch it showed). Choose "Go below".
   Because the confirm now waits for a quiet moment (Part 3 step 2), it may not appear while she is still swinging: stay
   out of reach (leave the room, or let her calm) until it does, or, if you need the mid-fight close itself, close from the
   handler's hub with `window.deductionRuntime.close()` while she is hostile (both go through the same `close()`; since live run 2
   the stand-down also calms a punched suspect, who is hostile in the hostile system only: `isNPCHostile` false and the debrief
   opens a moment later; run it once from the hub and once with `close()`).
   **Pass:** no error in the console; the fight ends (closing the case calms every hostile suspect: `npcHostileSystem.isNPCHostile`
   false for all five, no further "You were attacked!"), the case closes (`deduction_closed`), the debrief opens, no
   hostile left running in the foyer or hall, no double debrief. A suspect already knocked out stays down.
2. **Reload mid-fight after `lose_ally` (EP1 d17 review m6).** **Not testable in the lodge:** every lodge `lose_ally` has `leave: false` (the named member stays and will not help again), so a fight verdict there never defers a walk-out and never writes `ded_fl:` (live run 2: Quayle gave `right_guilty` and no key, and no other lodge suspect differs). Run this step on `test_social_deduction_a` instead (`tools/playtest/swap-scenario-game.rb test_social_deduction_a <scenario>`): Venn's outcome lists both hold a `lose_ally` that leaves by default. Confirm the EP1 punch on Venn, check first that `window.gameState.globalVariables['ded_fl:ded_a_venn']` is set (if not, the step is not testable), and while he is **still hostile** reload, answer "RESUME SESSION?" with Resume (`bootstrap` now leaves a rite or fight confirm alone, so it is safe, or use `dismiss`), and wait for `game_loaded`. **Pass:** he is still in his room and hostile (not walked out at once), `ded_fl:ded_a_venn` is still set, and he walks out only once he calms or you leave the room. **Fail:** he walks out while hostile right after the reload (the replay ran before the saved hostility was restored; record the order of the `game_loaded` and hostile-restore log lines).

## Part 5. Reload

Run each check after a reload of the page (`F5`, then wait for `game_loaded`).

1. After Part 1 step 2 (level 54, `stirs`): reload. **Pass:** the bar shows 54 with the mark passed and **no** second
   mark card or handler line, no second lights dip; `lodge_codex_margin` still 1; the board still reads "3 ft".
2. The rite's offer and a reload, two cases. After each reload press "Resume" on the "RESUME SESSION?" overlay
   (`__test.dismissBlockingUi("Resume")`) before reading anything: the overlay stops the offer and every read until it is
   answered, so a run that skips it cannot tell "no offer" from "blocked" (live run 1 lost both cases to it). (a) **While it waits:** at 77, open a conversation, name the third innocent
   from inside it (level 100, the confirm held), and reload before closing the chat. **Pass:** after the reload the offer
   arrives once, after about a second of idle (nothing was marked while it waited). (b) **After it showed:** make the
   same call with no chat open so the confirm shows, then reload without answering. **Pass:** no second confirm (the mark was
   written when it opened); "Go below" from the handler's hub still works afterwards. Either way: never two confirms.
3. After Part 1 step 6 (declined): reload. **Pass:** no confirm, level 100, `doom_threshold_rite` true.
4. Before the briefing: reload. **Pass:** no bar; after the briefing and a reload the bar is drawn.
5. Mid-drift (tab visible): play 5 counted minutes after the briefing (level 24), reload, play 3 more (8 in all).
   **Pass:** the level is **25** (23 + 2), give or take 1 for runner latency, continuing from the saved drift (no jump back to 23, no double count).

## Watch item: the rite's confirm over a running hit (R1 round 2, n3)

Resolved after live run 1 (see "Engine fixes after live run 1" below): the idle check now has a combat term.

The idle check has no combat term. In Part 3 step 2 and Part 4 step 1, once the first punch is confirmed and the verdict
settles, the rite's confirm can open about a second later while the new hostile is still hitting the player, and
`gameConfirm` does not pause the game. When it opens, record: whether a hit landed or was in progress, the player's HP at
the moment the confirm opened and at the moment it was answered (so HP lost behind the modal), and a screenshot of the
confirm with the fight visible. Report it as an observation, not a FAIL. It decides whether `playerBusy({ fights })` needs
a "no hostile adjacent" term: more than a hit or two of HP lost behind the modal says yes.

## Report format (at most 15 lines to the orchestrator, plus a table file in your scratch folder)

For each Part and step: PASS, FAIL or SKIPPED, the level and `crossed` list read, and one line for any surprise. Name any
engine question as "Q: ..." with the step and the trace. Do not include scenario or attack text.

## Notes for the runner

- Level arithmetic assumes drift stays at 0 to 1 over the short Part 1 runs; if the level is 1 or 2 higher than the
  numbers above because of counted minutes, say so and subtract `drift` (view().level minus the sum of the rises).
- The `right_call` source never shows a card; the three others always do.
- The engine emits both `doom_threshold` (the mark's id in its data) and, since 75ed20f14, `doom_threshold:<id>`; the
  lodge's two mark triggers match `doom_threshold` with the id in `where`. If the margin global is missing when the mark
  card did show, report it as a trigger question.
- The P8 probe's runner could not walk to Hesketh because the player was stuck in the gallery. That was the probe's
  copy of `showcase_doom_bar_case`; the lodge has no gallery. If the player is stuck anywhere in the lodge, report the
  room, the position and the nearest door.

## Live run 1 (3 Dec, Haiku, server :3087 at f7bbdfd4)

Setup: HEAD f7bbdfd4fe48f53f3da0fceb4c20d9ac1f788845; `git status --short | wc -l` = 10 (untracked `scenarios/eh_lodge/ink/*.ink.json`, owned by others; not touched). Keyless server on 3087 (not 3043, which another agent holds). Games made with `tools/playtest/swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`; ids 1420 and 1430 to 1448 (one per part; see the `game-*.swap.txt` files). Logs and screenshots: `/data/tmp/scratch/ded-l6live/`. Browser driven through `playtest-session.js` (headless) with `window.__test` and `window.deductionRuntime`. Disk checked before each Part (/data 3.3 to 4.0 GB, / 1.1 GB; both above 0.8 GB). Mid-run, the swap script failed twice because another agent was regenerating `scripts/scenario-schema.json` (empty at 05:24); a retry succeeded.

Results (P = pass, F = fail, S = skipped, N = not run):

| Part | Step | Result | Note |
|---|---|---|---|
| 0 | 1 | P | no bar, `doom_level` 23 |
| 0 | 2 | P | "1 ft"; board "Undercroft: 1 ft. Slack water."; mark labels in `.doom-glyph` data-label, not visible text at rest |
| 0 | 3 | P | 23 after 3 min walk; 24 held for 2 min in Menon's chat |
| 1 | 1 | P | 24 to 25 (+1 right_call), no doom card |
| 1 | 2 | P | 25 to 52, `stirs`, codex margin 1, handler line (delayed about 5 s); word_out 55 (second word_out no change) |
| 1 | 3 | P | margin 1 from global (lectern text not read) |
| 1 | 4 | P | 55 to 82, `robes`, margin 2, handler line once; board "4 ft and rising fast." (game 1432) |
| 1 | 5 | P | 100, confirm "Go below"/"Not yet", "Not yet" focused |
| 1 | 6 | P | declined, 100, no re-offer over 3 min |
| 1 | 7 | P | 77 to 74, `stirs`, `robes` kept |
| 2 | 1 | P | "I'm ready to go below." offered |
| 2 | 2 | P | choices "1. Not yet." then "2. Go below."; closed; debrief (Case File) opened |
| 2 | 3 | P | Finish at 100, no rise; reload: 100, closed, no confirm |
| 2 | 4 | P | 77 closed and finished at 77, board "4 ft" |
| 2 | 5 | F | 50 with `stirs` latched by word_out, margin 0, no handler line; but "The circle stirs" mark card did show (doc: no card beyond the rise's) |
| 3 | 1 | P | 77 to 100 from inside the chat; no confirm while chat open; one confirm after the chat closed itself |
| 3 | 2 | F | EP1 "Not yet" left 77 (P); "Fight" took 100 and the rite confirm was not observed; Hargreaves KO'd the player (HP 0) before any answer |
| 3 | 3 | P | 100 with phone-chat open (no confirm); one confirm after close |
| 3 | 4 | N | rite once checked only on steps 1 and 3 |
| 4 | 1 | F | rite confirm seen 17.5 s after Fight, HP 100; "Go below" closed the case, but Hargreaves stayed hostile and KO'd the player after closing ("You were attacked!"); debrief not opened |
| 4 | 2 | F (inconclusive) | fight with Quayle; reload restored the player to lodge_foyer (not the library); `ded_fl:ded_l_quayle` not visible in globals; no hostile-restore log line; `game_loaded` only. Setup skipped the briefing in this game (drift not counted) |
| 5 | 1 | P | 53 with stirs before and after reload; no toasts after reload |
| 5 | 2 | N | (a) not run; (b) setup, then the reload hit the "RESUME SESSION?" dialog before any confirm, so no answer can be read |
| 5 | 3 | N | |
| 5 | 4 | P | no bar before briefing across reload (shown false) |
| 5 | 5 | N | mid-drift 8 min not run |

First failure per Part (with logs in `/data/tmp/scratch/ded-l6live/`):
- Part 0: none.
- Part 1: none.
- Part 2: step 5, the mark card for the late `word_out` still shows (`p4-s5-wordout.txt`, `p4-session.jsonl`).
- Part 3: step 2, KO before the rite confirm was seen (`p6-s3-2-fight.txt`, `p6-session.jsonl`).
- Part 4: step 1, hostile after Go below and KO (`p8-s4-1-after.txt`, `p8-s4-1-hostile.txt`, `p8-session.jsonl`). Step 2 inconclusive (`p9-s4-2-pre.txt`, `p9-s4-2-post.txt`).
- Part 5: none failed; steps 2, 3, 5 not run (step 2 blocked by the resume dialog on reload, `p11-s5-2b-now.txt`).

Watch item (rite confirm over a running hit): the confirm for game 1443 (`p8-s4-1-confirm-seen.txt`) opened with HP 100 and was answered about 0.5 s later. HP then fell to 80 and then 0 while Hargreaves stayed hostile, so HP was lost behind the modal or after it closed; not separable from this run. No screenshot was taken of the confirm over the fight (the doc asked for one). Game 1438 (`p6`) also gave no screenshot of its rite confirm.

Screenshots: `p0-s2-board.png`, `p0-s2-bar.png` (HUD bar, 1 ft), `p1-s2-wrongcall-notice-stack.png` (m11 notice stack on the first wrong call), `p1-s5-rite-confirm.png` (rite confirm, "Not yet" focused), `p0-s3-hall-stuck.png`, `p6-s3-2-ko.png` (KO state).

Q (engine): (1) Part 4 step 1: "Go below" does not end an active fight; the hostile NPC keeps attacking after the close. (2) Part 2 step 5: the mark card appears for a late mark (the trigger guard covers the handler line and margin but not the card). (3) Part 4 step 2: reload restores the room to the last save (foyer) and the hostile state is not visible; `ded_fl` not readable. (4) Part 3 step 2: the rite confirm did not reach the screen before a KO after Fight with no answer.

### Engine fixes after live run 1

Findings and what changed (the lodge data needed nothing):

1. **Rite confirm over a running fight (Part 3 step 2, Part 4 step 1).** Cause: the idle check had no combat term, so the
   confirm opened as soon as the EP1 confirm and verdict settled, while the new hostile was closing in or swinging
   (`gameConfirm` does not pause the game). Fix: `playerBusy({ combat: true })` (`systems/player-idle.js`) reads
   `window.playerInFight()` (`systems/player-damage-interrupt.js`): a live hostile NPC within its own attack range of the
   player (any behaviour state, same room, not KO'd or hidden), or `playerInCombat()` (a hostile chasing, or a hit on the
   player in the last 4 s). The doom confirm wait asks for it. Opt-in, like `fights`; the debrief's own check is unchanged.
2. **"Go below" left the fight running (Part 4 step 1).** Cause: nothing in the close calmed anyone. The plan (R2-m7) says
   "the fight ends and the close runs". Fix: `deduction-runtime.js` `standDownHostiles()` runs when a close answer lands and on
   `game_loaded` for a closed case: every hostile, standing suspect is calmed (`behavior.setHostile(false)`, tint and chase
   cleared; a KO'd suspect stays down). A fight's deferred walk-out then settles as for any calm.
3. **Late mark card (Part 2 step 5).** Cause: the trigger guards cover the handler line and the margin, but the card is the
   engine's own toast in `doom-bar.js` `applyAnswer`. Fix: once the global `deduction_closed` is true a crossed mark is
   announced (latched, events emitted so its triggers run) without a toast and without being held for later.
4. **Reload (Part 4 step 2).** Not engine faults: room restore does not exist by design (starts in `startRoom`), and the
   `ded_fl:` key was never set because the run's setup was not a fight verdict (and the dump filtered by name prefix).
   Reading notes are in Setup above.

## Live run 2 (3 Dec, Haiku, server :3087 at 7afa01c8)

Setup: HEAD 7afa01c88336198b22a41f442d8fb71521215ba7; `git status --short | wc -l` = 10 at the start (the same untracked files as run 1, not touched). Keyless server on 3087, restarted at HEAD (the doc's port 3043 was not used, per the user's instruction). Games made with `tools/playtest/swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge`; ids 1465 (Part 1), 1466 onward for the later setups (one game per setup; logs `game-<tag>.swap.txt`). Logs and screenshots: `/data/tmp/scratch/ded-lodge-live2/`, session logs `<tag>-session.jsonl`. Disk checked before each Part: /data 3.4 to 3.5 GB free, / 1.03 to 1.06 GB free (both above 0.8 GB). The Setup note on the title-screen reload was not needed.

Harness notes (not engine findings): `bootstrap` after a reload answers any confirm it finds with its first button ("Go below"), so a reload with a rite confirm up must not use `bootstrap`; the run used a plain page reload, the "RESUME SESSION?" Resume, and Enter at the title. A reload once hung on "Loading" for several minutes; a fresh session on the same game loaded.

| Part | Step | Result | Observed |
|---|---|---|---|
| 0 | 1 | P | no bar (`.doom-bar` display none), `doom_level` 23 |
| 0 | 2 | P | bar on the right (x 1322), "1 ft"; board "Undercroft: 1 ft. Slack water."; `data-label` "The circle stirs", "Robes on the stairs", "The rite begins" |
| 0 | 3 | P | 23 after 100 s, 24 after about 3 min of hall walking; 24 held for 2 min in the handler's phone chat |
| 1 | 1 | P | 23 to 24 (right call); toasts: case-file line and "named" line only, no doom card |
| 1 | 2 | P | 51 (24 after Quayle + 27); `crossed` stirs; rise card "Wrong call: the circle was warned" then "The circle stirs"; handler line once; margin 1; board "Undercroft: 3 ft and rising."; word_out to 54, second word_out no change |
| 1 | 3 | P (by global) | `lodge_codex_margin` 1; lectern text not read (vestry locked until Finish); checked by the global |
| 1 | 4 | P | 81, `robes` added, margin 2, handler line once, board "Undercroft: 4 ft and rising fast."; no hostile seen |
| 1 | 5 | P | 100 (108 clamped); confirm "The water's in the undercroft. Go down now?" with "Go below" and "Not yet"; "Not yet" focused (`L6P1-s5-rite-confirm.png`) |
| 1 | 6 | P | "Not yet": level 100, `doom_threshold_rite` true; about 2 min of idle walking, no re-offer (doc asks 3 min; 2 min run) |
| 1 | 7 | P (toast text unverified) | fresh game: 77 then vouch Hargreaves: 74, `crossed` stirs and robes kept; no new line; the "water draws back" toast was not captured in the toasts read |
| 2 | 1 | P | hub offered "5. I'm ready to go below." |
| 2 | 2 | P | "Not yet" back at the hub, then "Go below": confirm closed, `deduction_closed` true, Case File debrief opened (`L6P2-s2-debrief.png`) |
| 2 | 3 | P | Finish at 100 (no rise, no new handler line, no second confirm); reload at 100, closed, no confirm; undercroft door `door:lodge_vestry->lodge_undercroft` reads open per `__test.doorways('lodge_vestry')` (bridge, vestry not loaded, so a weak check) |
| 2 | 4 | P | two mistakes, closed from the hub with 3 unnamed; Finish at 77; board not re-read |
| 2 | 5 | P | vouch then name Menon (47), close, Finish, `word_out`: 50, `stirs` newly latched, `doom_threshold_stirs` true, margin 0, no handler line, no "circle stirs" card in the toasts after the word_out (`L6P25-session.jsonl`) |
| 3 | 1 | P | at 77, Hargreaves chat: "I know what you are", "Say it": 100 at the verdict with the chat open, no confirm while the chat was open; one confirm after the chat closed (`Skip`) |
| 3 | 2 | F | EP1 "Not yet": 77 (P). "Fight": 100, rite confirm not shown while the fight ran; Hargreaves hit the player every ~1 s, HP 100 to 0 in about 12 s, KO "Knocked out by Mei Lin Hargreaves" (`L6P32-s3-2-ko.png`). After the respawn the confirm appeared and the bootstrap auto-chose "Go below" (harness), so the case closed without a choice |
| 3 | 3 | P | phone chat open with the third mistake: 100, no confirm while the phone was open; one confirm after the close; "Not yet" then no repeat |
| 3 | 4 | P (partial) | `crossed` lists `rite` once in steps 1, 2 and 3; step 3 confirm seen once |
| 4 | 1 | F | fight with Hargreaves; `window.deductionRuntime.close()` (the doc's bridge alternative) with her hostile: `npcHostileSystem.isNPCHostile('ded_l_hargreaves')` stayed true, HP 90 to 70 to 40 to 20 over about 6 s, no debrief opened, `deduction_closed` true (`L6P41-s4-1-after-close.png`). The hub "Go below" was not the path tried |
| 4 | 2 | N (not testable) | fight with Quayle: `ded_fl:ded_l_quayle` not set (`window.__test.getState().globals` has no `ded_fl:` key); Quayle's outcome is `right_guilty` with no `lose_ally`. The doc says the step is not testable in this setup |
| 4 | 3 | P (vestry); undercroft not reached | vestry door `door:lodge_hall->lodge_vestry` refused: "door-locked", the reader asks for a fingerprint; undercroft is reached only through the vestry |
| 5 | 1 | P | at 53 (23+27+3, no right call; the doc's 54 assumed Quayle named right): reload, `stirs` kept, margin 1, no mark card or toast, board "Undercroft: 3 ft and rising." |
| 5 | 2a | P | at 100 with the Hargreaves chat open, reload before closing: after the reload the offer came once, about 1 s after the notes closed (`L6P53b`); nothing offered during the chat |
| 5 | 2b | P | the confirm open (from 2a), reload without answering: no second confirm (`L6P53c`); the hub "I'm ready to go below" then "Go below" still closed the case |
| 5 | 3 | P | declined rite, reload: no confirm, 100, `doom_threshold_rite` true (`L6P53d`) |
| 5 | 4 | P | before the briefing: `.doom-bar` display none before and after a reload; after the briefing and a reload: display flex |
| 5 | 5 | P | 24 after about 5 counted minutes (no reload yet), reload, then 25 after about 3 more minutes (`L6P5M`): continues from the saved drift |

First failure per Part (logs in `/data/tmp/scratch/ded-lodge-live2/`):
- Part 0: none.
- Part 1: none failed (step 7 toast text not captured).
- Part 2: none failed.
- Part 3: step 2, KO before the rite confirm was seen (`L6P32-session.jsonl`, `L6P32-s3-2-ko.png`).
- Part 4: step 1, Hargreaves stays hostile after the close and keeps hitting; no debrief (`L6P41-session.jsonl`, `L6P41-s4-1-after-close.png`).
- Part 5: none failed.

Q (engine): (1) Part 4 step 1: the close through `deductionRuntime.close()` does not stand down a hostile suspect (the L6 run 1 fix `standDownHostiles` did not run for this close, or the hostile was not in its list); the hub route was not tried in this run. (2) Part 3 step 2: the rite confirm was not offered during a running fight with no answer, and the player was KO'd before it showed. (3) Part 4 step 2 needs a `lose_ally` fight verdict; a Quayle naming via the EP1 "Fight" gave `right_guilty`, so the key is never written in this setup.

## Live run 3 (3 Dec, Haiku, server :3087 at 530cb7b2d; the four re-run items and Part 5)

Setup: HEAD 530cb7b2db33f69c816638ea3214aa3b11ddb6af; `git status --short | wc -l` = 10 at the start (the same untracked ink files, not touched). Keyless server on 3087, started at HEAD (3043 is held by another agent; 3085 and 3086 not used). Games: `swap-scenario-game.rb test_social_deduction_d scenarios/eh_lodge` (`test_social_deduction_a scenarios/test_social_deduction_a` for the Venn step); ids in the Game column; logs in `/data/tmp/scratch/ded-lodge-live3/<tag>-session.jsonl`. Disk: /data 2.9 to 3.1 GB free, / 0.99 to 1.00 GB free at the Part 3 and Part 5 checks (both above 800 MB). Nothing removed. Harness notes: a session that does not reach "ready" (a slow page load) was restarted once on the same game (R3P3); the "Mission Brief" overlay reopens after each reload and needs Continue; a KO's respawn shows the title overlay, which needs Enter; `bootstrap` was not used after setup (confirms answered with `dismiss`).

| Part | Step | Game | Result | Observed |
|---|---|---|---|---|
| 3 | 2 (HP and time in the fight) | 1529 | P (numbers) | Menon and Wrona named wrong: level 77 (`stirs`, `robes`). The EP1 "Start a fight with Mei Lin Hargreaves?" confirm: "Not yet" left 77 (P); "Fight" took the level to 100. The player did not punch back in this run. Hargreaves hit about every 1.6 to 2 s for 2 to 4 HP: **100 HP lost in 51 s, KO** "Knocked out by Mei Lin Hargreaves". No rite confirm showed during the fight (the hold held over 51 s of hits). After the respawn and Continue the rite confirm came up once: "The water's in the undercroft. Go down now?" (`R3P3-s3-fight-log.txt`) |
| 4 | 1 (hub "Go below") | 1529 | P (confirm route) | after the KO: the rite confirm "Go below" (dismissed), debrief (intel-board) opened, `deduction_closed` true; all five suspects not hostile; no double debrief. The hub route was not usable mid-fight: the confirm is held while she is hostile (see Part 3 step 2) |
| 4 | 1 (`close()`) | 1531 | P* | Menon and Wrona named wrong (77); EP1 "Fight" on Hargreaves (level 100); six punches (about 10 s). She KO'd the player (HP 0) during the punches, before the `close()` call, so the close did not run with her at 88 HP. `deductionRuntime.close()` was then called while she was KO'd: afterwards 0 suspects hostile, `deduction_closed` true, the intel-board debrief opened after respawn and Continue, no hits after the close (`R3P4-s1-close-mid-fight.txt`). The mid-fight close at full HP is not proven by this run |
| 4 | 2 (reload with Venn hostile) | 1532 (`test_social_deduction_a`) | P | Venn (`ded_a_venn`) punched, EP1 "Fight": `ded_fl:ded_a_venn` set, Venn hostile, player HP 70 to 60 (his hits). Reload while he was hostile, Resume, Enter at the title: `ded_fl:ded_a_venn` still set, Venn still hostile and still in `a_hall` (d 162 px) after 10 s of waiting (he did not walk out). Not tested: what happens when the player leaves the room |
| 5 | 1 (reload at 54, `stirs`) | 1541 | P | at 54 (Quayle named right, Menon wrong, `word_out`): reload: bar 54, "3 ft" (bar text "Tide: 3 ft. Next: Robes on the stairs at 4 ft."), no toast after the reload, `stirs` kept, margin 1. No dip (no lighting block) |
| 5 | 2a (reload while the offer waits, chat open) | 1543 | P | at 77, the Hargreaves chat: "I know what you are", a naming confirm line, "Say it": level 100 with the chat open, no confirm while it was open. Reload with the chat open, Resume, Enter: the rite offer came up once, on the first sample after resume (`R3P52-session.jsonl`) |
| 5 | 2b (reload after it showed) | 1543 | P | with the confirm up, reload, no answer: no second confirm over 6 s; the hub "I'm ready to go below" then "Go below" closed the case (`deduction_closed` true) |
| 5 | 3 (reload after the decline) | 1541 | P | at 100, "Not yet" answered; reload: no confirm, level 100, `doom_threshold_rite` true |
| 5 | 4 (before the briefing, then after) | 1541 | P | `.doom-bar` display none and `eh_briefing_done` false before the briefing and after a reload; after the briefing, `display` flex after a reload |
| 5 | 5 (mid-drift) | 1545 | P | about 6 min of browser waiting after the briefing left the level at 23 (waiting does not count); about 100 s of walking took it to 24; reload: 24 (no jump back to 23); about 200 s more walking: 25 (23 plus 2). The counted minutes were not measured exactly |

First failures per Part (logs in `/data/tmp/scratch/ded-lodge-live3/`):
- Part 3: none failed; step 2 numbers above (passive fight, `R3P3-session.jsonl`).
- Part 4: step 1 `close()` variant only partial (the close came after her KO, `R3P4-session.jsonl`); step 2 none.
- Part 5: none failed.

Engine questions (for the owner, not fixes):
1. Part 3 step 2: the fight ran 51 s with no punch from the player, and the hold kept the rite confirm off all that time. The doc's "record the HP lost and the time" is met by these numbers only with the player passive; a punch-back run is still needed for a true time-to-win.
2. Part 4 step 1 (hub): with the suspect hostile the rite confirm never comes up, so the "Go below from the hub while the fight runs" case cannot be reached by the hub. It is reachable only through `close()` (the suspect calms or is KO'd).
3. Part 4 step 2: the reload left Venn hostile and in his room; the `ded_fl` key survived the reload.

## After live run 3 (3 Dec): what the L7 live run 2 fixes change for this file

No L6 finding needed a code change; the three engine questions above stay open for the owner (the hub route while a suspect is hostile, the passive fight, Venn in his room). The L7 fixes touch L6 in two small ways:
- **The bridge now returns object globals as data.** `__test.getState().globals` used to show every `ded_*` record (`ded_hint`, `ded_mark:*`, `ded_fl:*`) as the string "[object Object]"; it now returns the object (`systems/test-bridge/state.js` `globalsState`, test `test/js/test-bridge-globals.test.mjs`). Part 4 step 2's check that `ded_fl:ded_a_venn` survived a reload still reads as "set"; read `.fight` style fields from the object if a step needs them.
- **The undercroft hostiles are leashed to their room** (data, `leash: true`). The suspects in the L6 fights are not: Hargreaves and Venn still follow the player through doors, so the L6 numbers (Hargreaves: 100 HP lost in 51 s with no punch back) are unchanged by this.

Re-run from this file: none required by the fixes. Still open from run 3: Part 3 step 2 with the player punching back (a true time-to-win), and Part 4 step 1's `close()` at full HP mid-fight.
