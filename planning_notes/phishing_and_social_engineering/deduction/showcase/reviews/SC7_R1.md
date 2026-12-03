# SC7 R1: doom bar showcase "High Water" (DB-F, `8df85bb5b`), fresh review

Reviewer: Opus 5.5, read-only (`git show` only: no exports, no live runs). Scope: `scenarios/showcase_doom_bar/`,
`showcase/cases/SC7_DOOM_CASE_SHEET.md`, `tools/playtest/doom-age-game.rb`, `tools/playtest/showcase/bridge-sc7-*.jsonl`,
against `DOOM_BAR_DESIGN.md` rev 5.1 (§7 DB-F row and "The showcase scenario", l.1220-1284) and the owner's d4, d17, d19.
All line numbers are at `8df85bb5b`; `S:` is `scenarios/showcase_doom_bar/scenario.json.erb`.

**Verdict: revise.** The engine wiring is correct (culvert, DB16, `showWhen`, DB4) and the main bridge is a good proof.
One blocker in the staged aging bridges (they cannot pass as written), and two majors: the design's case variant is
missing, and on the natural path a newcomer never meets a mark, so the tide's pressure is not felt.

## Severity table

| Id | Sev | Area | Finding (short) |
|---|---|---|---|
| B1 | blocker | bridges | The Warden mark crosses in stage 2, so stage 3's A6 waits for a toast a reload never replays: fails every run |
| M1 | major | coverage | The two-suspect case variant (design l.1257-1259, l.1284) is not built: the bar's main use is not shown. Add it |
| M2 | major | fun | The natural path ends at about 1.5 ft: no mark, no Warden, no culvert. Nothing makes spending water worth it |
| m1 | minor | bridges | A3's range 18 to 21 leaves out the gap between the two stages: 22 is a likely value |
| m2 | minor | coverage | `pauseIn: ["vm"]` is the default and the scenario has no VM, so the player can't see `pauseIn` |
| m3 | minor | truth-only | A second use of either wrong valve, the green valve or the bell repeats a hint that claims an effect that doesn't happen |
| m4 | minor | clarity | The brief says "Watch the gauge" before any gauge shows; read the note first and drift runs unseen, with its toasts held |
| m5 | minor | age script | The "two keys only" check is circular, and the count asserts run after the commit and race on the shared DB |
| m6 | minor | bridges | D7 fails until H-m7 is fixed (`doom-bar.js:150-156` vs `:238-240`): route H-m7 before DB-G |
| m7 | minor | bridges | X6 spams ticks with drift off (the note is unread), so it says nothing about drift |
| m8 | minor | process | The manual staging has no wrapper, and the case sheet's block uses an unset `$OUT` |
| n1 | nit | ink | "That gauge on your right" (`sc7_foreman.ink:15`) is not true for the phone strip |
| n2 | nit | clarity | The valves and the bell use electrical-panel sprites, and the culvert "short way" uses the same number of doors as the stair |

Counts: **1 blocker, 2 major, 8 minor, 2 nits.**

## 1. Coverage: the case variant (M1, m2)

**What is shown.** Sources: an action through a trigger (`bell`, `S:171-185`), a mistake on an object (`wrong_valve`,
`S:300-305`, `:332-336`), an authored fall (`pump_primed`, `S:363-367`). Also: drift with `from`/`until` (`S:70-77`), three
thresholds with `unlock_door`, a server `set_global`, `reveal_hostiles` and a declinable `confirm_action`
(`S:95-156`), `showWhen` (`S:63`), the HUD in feet (`S:64-69`), and an ending that reads `doom_level` (`S:455-481`).
d19 (a declinable top mark, with the lever as the second route) is shown well.

**What is not (M1).** The design does not make the variant optional. "a variant file adds a two-suspect case"
(l.1226). It spells out the variant (l.1257-1259: `onWrongGuilty` +35, `onRightGuilty` +5, no drift, sources named only in
the case's lists) and its own bridge (l.1284: the verdict answer's `serverGlobals` carry the +35, and that answer
carries the gallery toast and the culvert unlock while the ticker is off). The author read the owner's "a wrong call
on cultists" as "a wrong valve" (case sheet §15 item 1, l.260-263). A wrong valve breaks a written rule
("Do NOT turn the red or blue valves", `S:221`). That is disobedience, not a wrong *call*: no judgement under uncertainty is
graded. As a result, no scenario exercises:
- a server-run `doom_add` from a verdict list (`deduction_case.rb:587-593`), or the `serverOnly` refusal to the browser
  (DB18; `doom_model.rb:79`);
- M2, a threshold crossed by the verdict answer itself, whose `unlock_door` effect rides that answer
  (`deduction_case.rb:595-596`, `doom-bar.js:193-252`);
- d4, where a wrong naming costs more than a right one (DB15, `+35` vs `+5`). The main file has no right call that also
  raises the level, so d4 cannot be seen there;
- DB10 (`reveal: "end"`) and the interplay with the deduction routes' lock order.

The Rails tests cover the server half (`test/controllers/break_escape/doom_routes_test.rb:103`, `:186`). The lodge only
pre-wires it as a comment (`scenarios/eh_lodge/scenario.json.erb:3491`, `_L6_hooks`). So the browser path, from verdict
answer to mark toast to culvert effect, has no scenario proof until DB-I lands.

**Recommendation: add the variant** as a small follow-up packet (call it DB-F2, Opus, same author) before DB-G. Build it in its
own folder (`scenarios/showcase_doom_bar_case/`: one scenario per folder) with the same rooms, two suspects (say, which keeper
left the weir open), `when: "anytime"`, `reveal: "now"`, no drift, and `doom_add`s in the outcome lists from sources used
only there. Give it one bridge as in l.1284, plus a right-call run that stays under 40. Optionally show d17 there: the Warden
as a named suspect whose KO is the naming (the lodge's EP1 semantics, design §2.4). DB-G can run the main file's bridges
first and the variant's when it lands.

**m2 `pauseIn`.** `pauseIn: ["vm"]` (`S:74-76`) is the default when the key is absent (`doom.rb:130`,
`doom-bar.js:93`). The showcase has no VM, so the only pause a player can cause is a window blur
(`vm-context-pause.js:46-49`), which nothing explains. To make the feature visible, use `["vm", "conversation"]` and say it
in the walkthrough (`doom-bar.js:341`). The brief's "keeps rising on its own while you work" stays true. If a line has
Brindle say the water holds while you talk, keep it truthful.

## 2. Fun and clarity for a newcomer (M2, m3, m4, n1, n2)

**Path length.** The critical path is 7 interactions (case sheet §13.0, l.184-186). Walked it comes to about 8 to 10 bridge
steps: talk, "I'm going", the note, gallery, the stair pad 2611, stair, sluice, the lever, "Drop it". **Well under 25.**

**Spoilers in `mission.json`.** None (`mission.json:1-8`). The description names the features, not what the marks do. The
brief (`S:6`) gives no code and no mark effects.

**Is the pressure felt? (M2) No, on the natural path.** A newcomer does what Brindle and the note say: talk, read, take the
stair with the code from the note, pull the lever. That takes about 3 to 5 minutes. Drift is 0.2 ft a minute from the note
(`S:70-77`; `doom_model.rb:32-45`), so the run ends at about 1.6 to 2.0 ft with the dry ending (`S:466-471`). The player never
sees a mark pass, the culvert open or the Warden, and has no choice to weigh. The first mark comes from drift alone at
15 minutes. Every feature past the HUD is reached only by doing what the note forbids (`S:221`) or by idling. The stair and
the culvert are the same length (both two doors from the gallery, `S:256-263`, `:386-440`), so "the short way"
(`sc7_foreman.ink:21`, `:45`) has no value. The game never offers the trade the bar exists for: spend water now for speed, and pay
later (the Warden, the flooded ending).

Recommendations (pick one or two; all data-only):
- Make the dry route genuinely long, as the design says (l.1229: "the long dry route"). Put the stair code somewhere that
  takes a few minutes (not on Brindle's note), so the culvert at 4 ft is a real shortcut and the bell and valves are a
  deliberate gamble.
- Or raise drift to `perMinute: 3` (DB6's limit is 3.33 at `max` 100), so dawdling reaches 4 ft in about 10 minutes, the
  design's `expectMinutes`.
- Or (with M1) let the case variant supply the natural rise: a wrong call is the newcomer's honest mistake, and the culvert
  opening from the verdict answer is the moment the showcase exists to show.

**Is the cause of each rise clear? Yes.** Each source has a reason toast (`S:82`, `:87`, `:92`; `doom-bar.js:136-143`). Brindle's
`ask_rise` and `ask_marks` (`sc7_foreman.ink:33-48`) match the data: bell 1 ft, valves 2 ft, marks at 4, 7 and 10 ft, and
the fall's clamp (`doom_model.rb:86`).

**Is the ending fair? Yes.** The lever is reachable at any level: the stair always works, and the culvert works from 40.
It completes the task with one of two exclusive bodies (`S:466-479`). The mark at 100 is an offer with "Not yet"
(`S:136-152`), and it latches. No ending is a loss.

**m3 Truth-only on repeat.** Each wrong valve's `doom_add` and the green valve's `pump_primed` are conditioned on their own
global, but the hint after them is not. A second turn says "Below the floor, the river pours in" (`S:311-315`, `:342-346`) or
"The water falls back" (`S:377-381`), and the level does not move. A second ring of the bell says "the weir gates start to
open" (`S:247-251`), but `sc7_bell_rung` is already true, so the trigger does not fire again. Fix: give each hint the same
`condition` (`apply-actions.js:290-292` honours it on any action), and add a second hint for the repeat ("The wheel is
already open."). The condition reads the global before that list's own `set_global`, so order the hint first or condition
on the pre-state.

**m4 The gauge before Brindle.** The brief says "Watch the gauge" (`S:6`), but the bar is hidden until
`sc7_gauge_shown` (`S:63`), which only Brindle's first line sets (`sc7_foreman.ink:14`). Drift starts from the note
(`S:222-226`), so a player who reads the note first has the water rising unseen. A culvert crossing in that state is
held with no toast (`doom-bar.js:148`, `:240`). Fix: have the note say "watch the water gauge" and also set
`sc7_gauge_shown` in its `onRead` (that keeps H-n7: the text that shows the bar names it). Or change the brief to "Brindle
will show you the gauge".

**n1** "That gauge on your right" (`sc7_foreman.ink:15`) is true for the rail but not for the phone strip under the
objectives (design l.101-102). "That gauge on your screen" is always true.
**n2** The red and blue valves use `aes_breaker_panel1` and `pnw_switch_cabinet1`, and the bell uses `alarm_panel`
(`S:232`, `:291`, `:322`): they read as electrical cabinets, not valve wheels or a bell. A room-dressing pass can fix it later.

## 3. Correctness against the engine

**The culvert threshold opens the PIN room. Correct.**
- Crossing: `doom_model.rb:59-69` latches the id; `doom.rb:221-231` runs it.
- `run_doom_threshold!` (`doom.rb:234-245`) loads the scenario data and calls the shared runner. There `unlock_door` runs
  `unlock_room!` (`deduction_case.rb:595-596` → `game.rb:151-157`), and the top-level `set_global` is a server write
  (`deduction_case.rb:577-579`).
- The browser runs the effect once under `doom_ran:gallery` with `source: 'deduction_server'` (`doom-bar.js:178-188`).
  `apply-actions.js:374-391` then unlocks the door sprites and the room without a POST.
- The pad can never open the room: `secret_matches?` refuses a blank `requires` (`game.rb:5174-5175`, used at `:5329-5332`).
  `maxAttempts: 1` reaches the door (`doors.js:542`), and the refusal toast carries the `lockedHint` (`minigame-starters.js:627`).
- `enter` walks through the real door and fails on a locked one (`test-bridge/index.js:1297-1345`), so the bridge's D10 proves
  the door opens without a PIN.

**DB16's second close route. Correct.** The `sluice` confirm has a `cancelLabel` (`S:137-141`). DB16 finds the lever's
`show_end_screen` outside `doom.thresholds` (`scripts/validate_social/doom.rb:688-693`, `:712-714`). The lever's two screens
are exclusive and cover every level (`< 70`, `>= 70`; the grammar is `utils/global-condition.js:41-50`), so exactly one
shows. One caveat, not a defect: DB16 credits any end screen anywhere and does not check that it is reachable. Here it is
(§2 above).

**`showWhen`. Correct.** The public view carries it (`doom.rb:126`). The browser holds the bar and its toasts until the
global is true (`doom-bar.js:123-129`, `:145-148`, `:158-168`), and listens on `global_variable_changed:sc7_gauge_shown`
(`:366`), which the ink VAR sets (`sc7_foreman.ink:5`, `:14`, declared at `S:164`).

**`pauseIn`. Correct, but unseen (m2).** `doom-bar.js:336-345`: a hidden tab always pauses; `vm` pauses on the
`vm-context-pause.js:36-50` signals, which include a window blur. The server counts only real gaps of at most the grace
(`doom_model.rb:101-107`).

**The DB4 warning accepted. Sound.** `doom.rb:324` warns because `pump_primed` is a fall in a client-run list. The game is
single-player, so a forged early prime only lowers the forger's own water. The clamp (`doom_model.rb:86`) even makes an
early prime cost the forger part of the fall. The `_why` note sits in the source (`S:90`). It never reaches the browser, since
the memo keeps only the tuple (`doom.rb:61-70`).

**The case sheet's reach note. Correct.** It fixes the design's "priming first caps at 95": primed at level 10, the clamp
takes only 10, so 100 is still reachable (`doom_model.rb:86`; case sheet l.236-242).

## 4. `tools/playtest/doom-age-game.rb` (m5)

| Guard (design l.1268-1279) | Present | Where |
|---|---|---|
| Row lock in a transaction | yes | `:40-41` (`Game.transaction` + `Game.lock.find`). Sync and tick also lock the row (`games_controller.rb:906`, `:2084`), so no lost update |
| Development and test only | yes | `:30` |
| Doom games only; `--minutes` positive and finite | yes | `:44`, `:32-34` |
| Two keys only | yes, but circular | `:54-62` |
| No new rows | yes, but late | `:37-38`, `:71-74` |
| Prints before and after | yes | `:66-68`, `:75` |
| No `db:` task; one game row | yes | whole file |

**Safe for the shared dev DB: yes.** It edits one row, under a lock, and runs no `db:` task. An `abort` inside the block
raises `SystemExit`, which an ActiveRecord transaction rolls back.

The m5 details:
- **The "two keys only" check is circular.** `expect` is `before` with the same two writes applied (`:55-58`). Nothing else
  touches `ps`, so the comparison can only catch a future bug in this script. Make it meaningful: after `save!`,
  `g.reload` and compare `player_state` with `before`, ignoring the two keys. A save callback or serialiser that rewrites the
  hash would then show.
- **The count asserts come late.** They run after the commit (`:71-74`), so they cannot roll anything back. On the shared
  dev database, another session's `new-game.rb` moves `Game.count` and makes the script falsely report "must not create
  games". Assert the Mission count only (as `door-strip-game.rb` does), or compare inside the transaction.
- **Nit.** With no saved `scenarioClock` (`:51-52`) it creates `{elapsedMs: add_ms}`. That can put the tick's cap
  (`doom_model.rb:106`) below the aged `activeMs`, which loses later real gaps (the level never falls). In practice a synced
  game always has the clock. Refuse a game without one instead.

## 5. The bridges (B1, m1, m6, m7, m8)

**Do they assert real behaviour? Mostly yes.** They check the server's state (`savedDoom`, `savedGlobalVariables`, the
room route's 403/200), walk the real door, forge a hand-made `unlock`, `sync_state` and `doom/add`, reload, and check
toast order and the latch. `bridge-sc7-doom`, `-fall` and `-forged` are sound apart from m6 and m7.

**B1 (blocker for DB-G): stage 3 cannot pass.**
- Stage 1 ends at level 14: drift starts at A1's tick, and three 40 s gaps give `floor(4.0x)`.
- A3 then reads 20 to 22 (+6 from the 3 aged minutes, plus the real gap between the two stages when it is under 90 s).
- Stage 2 then rings the bell and turns both wrong valves (+50), so at A5 the level is **70 to 72 on every run**, and the
  `warden` mark crosses in stage 2. A5 accepts that (`l<70 ? … : true`).
- Stage 3's A6 then waits for the "oilskins" toast on a fresh page. A reload never replays a passed mark's toast
  (`doom-bar.js:113` seeds `announced` from `view.crossed`; `:234-236`). This is exactly what `bridge-sc7-doom` D11 asserts.
  So A6 fails every time.

The design's own step 7 (l.1280) has the same arithmetic problem. Fix: stage 2 stops after the red valve (A4, about 50).
Stage 3 ages 10 minutes and ticks, so drift alone crosses 70: that is a better proof of a drift crossing, with its toast on
the live page. Turn the blue valve at the end of stage 3 or in stage 4. Stage 4's +15 minutes still caps at 100.

**m1.** A3's 18 to 21 (`bridge-sc7-age-2.jsonl:5`) leaves out the gap between the stages (Rails runner boot plus browser
start, often 40 to 80 s, which counts when it is under 90 s): 22 is likely. Use 19 to 23. Or read the level at the end of
stage 1 from the script's printed `activeMs` and assert +6 or more.

**m6.** D7 (`bridge-sc7-doom.jsonl:36`) asserts H-m7's order: the cause's toast before the effect's. At this commit a rise
waits `riseFoldMs` in the fold (`doom-bar.js:150-156`) while a mark toasts at once (`:238-240`). So D7 fails until H-m7 lands
(DB-D1's owner). The case sheet says so (l.278-279). Route H-m7 before DB-G, or DB-G will report a known red.

**m7.** X6 (`bridge-sc7-forged.jsonl`, last `eval`) spams ten ticks with drift off (the note is unread), so a level of 60
says nothing about drift. Read the note first, then assert the level moved by no more than the wall-clock gaps allow.

**Is running the aging bridges by hand acceptable?** Yes. The design rules out a clock seam (n10, l.1262-1266), and
`run-suite.sh` has no step between jobs. Staging in four sessions with `doom-age-game.rb` between them is the only honest
way. Two conditions (m8):
- Add a small wrapper, `tools/playtest/showcase/run-sc7-aging.sh` (port 3043, `TMPDIR=/data/tmp`), so that DB-G (Haiku) runs
  one command and pastes one table, instead of retyping §13.2.
- Fix §13.2's block: `$OUT` is never set (case sheet l.203).

## 6. Truth-only and house rules in the inks

`sc7_foreman.ink`: every line is attributed (`Foreman Brindle:`); there is one hub with `= topics`, and every reply returns to
`hub.topics`. The exit line carries `#exit_conversation` (`:51`). `sc7_gallery_wet` is read-only (`:7`, `:20`), and the
validator's DB8 is quiet. Every quantity matches the data: bell 1 ft (`:35`, `S:86`), the fall 1.5 ft once and clamped
(`:41`, `S:91`, `doom_model.rb:86`), the marks at 4, 7 and 10 ft (`:45-47`, `S:98`, `:116`, `:131`), and "it never stops"
up to drift's cap. Strictly, it stops at `until`, +5 ft; "slowly, but it never stops" (`:36`) is a small overstatement. Use
"it keeps creeping".

`sc7_warden.ink`: one attributed line, `#exit_conversation`, `-> DONE`. Clean. UK English throughout. The truth-only gaps are
in the object hints, not the ink (m3), plus n1.

## 7. What DB-F should do next

1. B1, m1, m7, m8: restage the aging bridges, widen A3, put drift into X6, add the wrapper.
2. M2 (one of the options) and m3, m4, n1: data and ink edits in the main file.
3. M1: commission DB-F2, the case variant, before DB-G's variant step.
4. m5: tighten `doom-age-game.rb`'s check and move the count asserts.
5. m6: confirm with the orchestrator that H-m7 lands before DB-G.

A round 2 should check B1's restaging arithmetic and M2's choice. Run it as an Opus delta, since M2 adds a design decision.

## Outcomes (DB-F R1 fixes, 2026-12-03)

Commit "Doom DB-F R1 fixes: two-suspect case (DB-F2), felt pressure, aging bridges restaged". Static proof only (disk:
no exports, worktrees or live runs). Case sheet: `showcase/cases/SC7_DOOM_CASE_SHEET.md` (status line, §4.1, §13, §15
items 1, 11 to 15, and the new §16).

| Id | Outcome |
|---|---|
| B1 | **Fixed.** Restaged so each stage crosses exactly one mark on its own live page: stage 2 (+1 min) the bell crosses `gallery`; stage 3 (+10 min) drift alone crosses `warden`; stage 4 (+15 min) drift is capped at exactly 85 and the red valve takes it to 100, so the `sluice` offer shows on that page. The second wrong valve is no longer turned. Arithmetic in the case sheet §13.2 (start 25, 0.3 ft a minute after M2) |
| m8 | **Fixed.** `tools/playtest/showcase/run-sc7-aging.sh` (port 3043, `TMPDIR=/data/tmp`, `GAME=<id>` for a swapped game): stage 1, age 1, stage 2, age 10, stage 3, age 15, stage 4; stops at the first failure and writes `table.md`. §13.2's `$OUT` block is replaced by the wrapper call |
| m1 | **Fixed.** A3 is now 32 to 38 (nominal 34, plus the gap between the stages when it is under 90 s) |
| M1 | **Built (DB-F2).** `scenarios/showcase_doom_bar_case/`: two keepers, "Who Opened the Weir"; `wrong_call` +35 (repeat 2: a wrong accusation, and the opener let go at the close) and `right_call` +5 (d4), named only in the case's lists (DB18); no drift; `when: "anytime"`, `reveal: "now"`, `allowed: ["accuse", "ko"]`. A wrong call from 10 crosses `gallery` from the verdict answer and opens the culvert (M2 of the design). Bridges `bridge-sc7c-wrong` and `bridge-sc7c-right`, suite jobs `sc7c-wrong` and `sc7c-right`. Main path 19 steps. DB16: Brindle's `#verdict_close` ("Not yet" first) closes the case; the lever is the second end route; quiet. DL8: every clue is in the opening rooms on purpose, `allowEarly` with `_why`; quiet. Two DL9 notes are a validator gap (`doom_add` is not in DL9's play-changing list), recorded in `stakes._why` and §16 for the DL9 owner |
| M2 | **Fixed (data only).** Start 25 (2.5 ft), drift 3 a minute (DB6's limit 3.33), `until: 75` (still +50 at most), and the stair code moved from the note to a duty board in the gallery. The creep alone crosses 4 ft about five minutes after the note, so a newcomer on the dry route usually sees the culvert mark; a dawdler meets the Warden at about 17 minutes. The ending stays fair (the lever at any level, two neutral bodies). Main-file bridge values moved with it (D1 25, D3 exactly 35 with the note read after the mark, D8 55, F1 75, F3 60, X1 25, X4 75) |
| m2 | **Fixed.** `pauseIn: ["vm", "conversation"]`; Brindle's `ask_rise` says the water holds while you talk (true: `doom-bar.js` `pausedBy` and the H-m2 resume tick), and the walkthrough says it |
| m3 | **Fixed.** The bell, both wrong valves and the green valve each have a first-use hint and a repeat hint, conditioned on their own global, ordered before the `set_global` |
| m4 | **Fixed.** The brief says Brindle will show you the gauge; the note names the gauge and also sets `sc7_gauge_shown`. Brindle's intro is gated on a new `sc7_met_brindle`, so reading the note first does not skip it |
| m5 | **Fixed.** `doom-age-game.rb` reloads the row after `save!` and compares `player_state` without the two keys with the copy taken under the lock; it checks the saved values; the Mission count is checked inside the transaction (a failure rolls back); the Game count is no longer asserted (other sessions create games); a game with no saved `scenarioClock.elapsedMs` is refused |
| m6 | **Noted, not fixed here.** D7 (and the variant's C4) wait on H-m7, which another agent is fixing now. DB-G must run after H-m7 lands (case sheet §15 item 11) |
| m7 | **Fixed.** `bridge-sc7-forged` reads the note before X6, so drift is on; X6 asserts ten forged ticks in a burst add no more than the wall time allows |
| n1 | **Fixed.** "That gauge on your screen" |
| n2 | **Left** for a room-dressing pass (case sheet §15 item 15). The culvert is now the shorter route (no board, no PIN) |
| ink nit | **Fixed.** "It keeps creeping up on its own while you work"; the clamp line in `ask_fall` is gone (from 2.5 ft the fall is never cut short) |

**Proof (static).** `validate_scenario.rb --strict-social --no-graph`: main 0 errors, 1 warning (DB4, accepted);
variant 0 errors, 2 warnings (DB4, accepted; DL9 the `doom_add` gap above). Door alignment OK on both (5 OK pairs).
`bin/inklecate`: 6 stories compiled. `dialoguelint.mjs`: "Totals by rule: none" on both folders. `inkcheck.js` and
`loopcheck.js` on every story under the start, met, gallery-wet, closed and verdict-given states: 0 runaway, 0 failing.
Bridges: 9 files, 298 JSON lines, 104 `eval` bodies parse (Node 22). `ruby -c` and `bin/rubocop` on
`doom-age-game.rb`: no offences. `run-sc7-aging.sh`: `bash -n` clean. Not run live (DB-G; a Mission row for
`showcase_doom_bar_case`, or `swap-scenario-game.rb`).

A round 2 should check the restaged arithmetic against a live run and the variant's Finish step on the case notes.

## Round 2 (delta), 2026-12-03

Reviewer: Opus 5.5, read-only (`git show` only: no exports, worktrees or live runs). Scope: the fix commit `a0e137ff0`, with
the DL9 fix `b25139ce9` (the coordinator's note). `V:` is `scenarios/showcase_doom_bar_case/scenario.json.erb`, `S:` the main file,
both at `a0e137ff0`.

**Verdict: the loop closes after one data line (R2-M1).** B1 is fixed and the staging arithmetic holds. The variant is a fair,
small case that shows d4 and the verdict-to-doom path clearly. M2 is partly fixed, and now minor, because the variant carries the
mark-on-the-natural-path moment. No round 3 is needed: R2-M1 is checked by the validator (0 errors), and the live proof is DB-G's.

### Severity table

| Id | Sev | Area | Finding (short) |
|---|---|---|---|
| R2-M1 | major | DL9 / truth-only | The variant must say `rigidity: "costly"` (`b25139ce9`). "light" is a validator error, and it puts a false stakes line on the board |
| R2-m1 | minor | variant flow | The lever ends the mission with the case still open, so a player who heads straight for the gate never sees a call's cost |
| R2-m2 | minor | variant, no spoilers | Rowe's lines before any verdict sound eerie and point at her; Hesketh's do not |
| R2-m3 | minor | M2 | The creep is felt, but on the focused path the 4 ft mark is still usually missed; the outcomes claim it is "usually" seen |
| R2-m4 | minor | B1 bridge | A3's upper bound 38 has little margin; 39 is a correct state that fails it |
| R2-n1 | nit | variant, truth-only | `sc7c_hesketh_where` says he "has been on watch", from a roster line on the board |
| R2-n2 | nit | variant, red herring | The pump plate says "Hallam and Rowe": a reader may take it as a clue |
| R2-n3 | nit | variant, fiction | The bell "tells the weir keeper upstream" to open, but the weir keeper is in the gallery |

Counts: **0 blockers, 1 major, 4 minor, 3 nits.**

### 1. B1: the restaged aging bridges. Fixed

**Why each awaited toast fires on its own page.** `crossed` is written only by `crossings` in a tick or an apply
(`doom_model.rb:59-69`, called from `:93`, `:114`). `doom-age-game.rb` changes only `activeMs` and `elapsedMs`, so after
aging, the stored level is past a mark that `crossed` does not list yet. On the next page, `announced` is seeded from the
saved `crossed` (`doom-bar.js:115`), and the `game_loaded` handler ticks once (`doom-bar.js:388-394`). That tick returns the new
crossing, which gets its toast on that page (`:238-246`). The harness captures toasts from the start of the page
(`toast-capture.js`, through `page.addInitScript` in `playtest-session.js:223`), so a crossing before the bridge's helpers
install is still in `__toastLog`. If a headless blur pauses the ticker (`pausedBy`, `:341-350`), the bridge's
`__test.doom.tick()` is `force: true` (`test-bridge/index.js:900`), and the crossing happens there instead. Either way it is
on that stage's page.

**The arithmetic** (start 25, drift 3 per minute from the note, cap `until` 75, so +50; `doom_model.rb:33-44`):
- Stage 1: about 121 s counted, so 31 (29 to 33).
- Stage 2: the drift at A3 is at most about 276 s counted. That is 123 s of stage 1, plus a gap of at most 90 s between the
  stages, plus 60 s aged, plus about 3 s of A3 ticks. So the level is at most 38; at least 32 (from driftFromMs 40 s late,
  and a gap over the grace). The gallery mark is not passed. The bell (+10) crosses 40 on the live page. If drift crossed it
  first during the walk, A4 still holds, since the toast is on this page and the level is 42 or more.
- Stage 3: 44 to about 52 at the end of stage 2 (under 70), +30 aged. The load tick crosses `warden`: 73 to 85.
- Stage 4: +45 more caps drift at +50, so exactly 85. The red valve takes it to 100 on the page, and the offer shows.
  A10's "past seven feet" matches `S:523`.

**R2-m4.** A3 accepts 32 to 38 (`bridge-sc7-age-2.jsonl`, A3). If an interval or pause tick sets `driftFromMs` a few seconds
before A1, and the gap is just under 90 s, the level is 39. Gallery is still not crossed, but A3 fails. Widen to 32 to 39
(40 would cross).

**The wrapper** (`tools/playtest/showcase/run-sc7-aging.sh`). It is safe. There is no `rm`, no `db:` task and no reset. It
makes one game with `new-game.rb`, or uses `GAME=<id>`, and ages it only through the guarded `doom-age-game.rb`. That script's
m5 changes are in: the reload and compare outside the two keys, the Mission count inside the transaction, and the refusal
without a clock. Each harness run has `timeout 900`. The wrapper stops at the first failing stage and writes to
`$TMPDIR` (`/data/tmp`). It is ready for DB-G (Haiku): one command, one table.

**m6 note.** At `a0e137ff0`, `doom-bar.js:240` already flushes the folded rises before a mark's toast ("H-m7"). D7 and the
variant's C4 should pass. DB-G confirms.

### 2. M1: the variant "Who Opened the Weir"

**Fair and truth-only. Yes.**
- The profile has two lines (`V:` profile `opener`).
- The four facts are one per suspect per slot. Each slot alone decides, and the two agree: the key card (`V:` pegboard
  hint), the telephone book and the duty board. Solution: Rowe.
- Every clue's text matches its fact text.
- Brindle never names anyone. Her costs are true: "three and a half feet" is +35, "half a foot" is +5, and "let the opener
  go and it's the same" is `onMissedGuilty` with `wrong_call`, repeat 2.
- "Not yet" comes first in all three verdict checks: Hesketh's `accuse_check`, Rowe's `accuse_check` and Brindle's
  `close_check`.
- Mechanics parity: each keeper has two topics, the gated accuse, the warned check and a leave. Each accuse tag is
  `#verdict:accuse`. Both are non-hostile and both can be knocked out (`allowed: ["accuse", "ko"]`).
- `mission.json` has no spoilers. Path: 19 steps.
- Exceptions: R2-m2 (tone), R2-n1, R2-n2.

**`allowEarly` with `_why`. Acceptable for a showcase.** The variant exists to show a call's cost on the gauge, not the
search. Two suspects with every clue in the opening rooms keep it short, which fits "fun, not hard". The `_why` says so, and
it is in the source only.

**d4 and the verdict-to-doom path. Clear.**
- A wrong call from 1.0 ft gives two toasts: the reason ("Wrong keeper named: ...") and then the mark ("forced the culvert
  grate"). The culvert opens with no drift configured, so the answer carries it.
- A right call gives +0.5 ft and no mark.
- The brief, Brindle's `ask_cost` and the debrief's closing line all say the same thing.
- The bridges cover both: `bridge-sc7c-wrong` C3 to C7 and `bridge-sc7c-right` R4 and R5. DB18's browser refusal is C2.
- The right-call player's natural route (the duty board is both a clue and the stair code) never passes a mark. That is the
  point of d4: the mark is the wrong call's price.

**R2-M1 (major): rigidity.** With `b25139ce9`, DL9 counts a positive `doom_add` in an outcome list as play-changing when a
threshold has actions. The validator now reports: `DL9: stakes.rigidity is 'light' but onWrongGuilty holds doom_add, which is
'costly'` (1 error under `--strict-social`).

It is also a player-facing truth problem. "light" shows the board's stakes line `stakesLight`, "Stakes: a wrong call shows in
the debrief. It does not change what you can do." (`deduction-strings.js:50`, picked at `deduction-model.js:67-75`). Here a
wrong call opens the culvert and can wake the Warden.

**For the fixer, in `V:` `social.deduction.stakes`:**
- Set `"rigidity": "costly"`.
- Leave `strings.stakesCostly` unset. The default is exactly DL9's required opening, **"Stakes: a wrong call will change
  what you can do next."** (`deduction-strings.js:49`; DL9 checks the prefix, `deduction.rb` `STAKES_TEXT`). With
  `scoreLine: true`, the board appends " A wrong or missed call also costs part of your score." If you write a custom line,
  it must begin with that sentence.
- Replace `stakes._why` with the reason it is costly: a wrong call from 1.0 ft crosses the 4 ft mark and opens the culvert,
  and with the opener missed it crosses 7 ft.
- Update case sheet §16's DL9 paragraph.

DL9's other costly check, `dl9_headers`, stays quiet: there is no bond visualiser or credits music entry, and the ticker has
no victory words. The DL9 "a wrong call on 'sc7c_hesketh' changes nothing in play" warning also goes, because the same
`play_changing?` now accepts the `doom_add`.

**R2-m1 (minor): the lever skips the case.** The lever's `onConfirm` (`V:` `sc7c_sluice_lever`) ends the mission whether or
not the case is closed. Closing is Brindle's `#verdict_close` only, so `onMissedGuilty` never runs. A newcomer who goes
straight for the gate takes the stair and sees no call and no cost, which is the variant's whole purpose. Fix (data only):
- Give the lever a first hint conditioned on `!globalVars.sc7c_case_closed`, such as "Brindle wants the keepers settled
  before the gate goes down."
- Put the confirm behind `globalVars.sc7c_case_closed`.

DB16 still has the `sluice` mark's confirm as a second end route, so check DB16 after the change. If the owner prefers the
lever to stay open, say in the brief that the case is optional.

**R2-m2 (minor): a tone tell.**
- Before any verdict, Rowe says "You'd think it was saying something" (`sc7c_rowe.ink`, `start`) and "Listen to it. Go on,
  listen." (`hub`). The second is her default hub line, which a player sees on every visit.
- Hesketh only grumbles that "Everybody looks at me".
- The case sheet calls Rowe "a little taken with the river's noise". A newcomer can name her from the voice alone, without
  the board, and that weakens the "obvious suspect" trap.

Fix: give both keepers flat, ordinary lines before a verdict, and keep the eerie line for her `accuse` reply, where it
already is ("It asked me to.").

**R2-n1.** `sc7c_hesketh_where` says "has been on watch ... since 20:00", but its place is the duty board, which shows a
roster ("Watch on Pump No. 4 from 20:00 ... Not to leave the gallery"). Hesketh says the same himself ("I've been at this
pump since eight"), so it is true in the fiction, but the cited source only shows the assignment. Either reword the fact
("is on the duty board for the pump watch from 20:00") or add Hesketh's line as a second route.

**R2-n2.** The pump plate reads "Hallam and Rowe, 1907" (`V:` `sc7c_pump`). Only Hesketh's optional `ask_pump` defuses it ("no
relation to Tamsin"). Under "no red herrings", rename the maker in the variant (for example "Hallam and Pike"). The main
file can keep it.

**R2-n3.** The bell's observation and hint say it tells "the weir keeper upstream" to open the gates (`V:` `sc7c_bell`), but
in this story the weir keeper is in the gallery. Use "tells the weir hut upstream".

### 3. M2: felt pressure in the main file. Partly fixed (R2-m3, minor)

**Better.** The gauge now visibly moves, 0.1 ft about every 20 s after the note.
- The duty board says "Gives at 4 ft of water" (`S:288`), and Brindle's `ask_marks` says the culvert is quicker "if you can
  wait for it". So the trade is named.
- Talking pauses the creep (`pauseIn: ["vm", "conversation"]`; Brindle says so truthfully).
- The ending stays fair: the lever works at any level, and both bodies are neutral. Drift alone stops at 7.5 ft, which gives
  the flooded body, not a loss.

**Still short of "usually sees the mark".** 4 ft is 5 counted minutes after the note (`(40 - 25) / 3`). After the note, a
focused newcomer needs about 2 to 3 minutes (gallery, board, stair PIN, sluice, lever), so they end at about 3.1 to 3.4 ft
with no mark. Priming the pump (the optional task) moves the mark 5 minutes further off. The outcomes row's "a newcomer on
the dry route usually sees the culvert mark" is overstated; correct it in the case sheet.

The main file is not the only showcase now: the variant's wrong call is the natural-path mark the design wanted (R1
option 3), so this need not block. If the owner wants the main file to show it too, use start 31. The mark then lands at
about 3 minutes, near the stair door, which is the moment of choice. That needs stage 1 cut to one real minute and A2/A3
recomputed, or stage 1 ends at about 37 and aging pushes it past 40 before the bell.

### 4. Static checks (shared tree at `b25139ce9`; the scenario files are unchanged since `a0e137ff0`)

- `validate_scenario.rb --strict-social --no-graph`:
  - Main: 0 errors, 1 warning (DB4, accepted).
  - Variant: **1 error** (DL9 rigidity, R2-M1) and 1 warning (DB4, accepted). The DL9 "changes nothing in play" warning is gone.
- `bin/inklecate`, compiled to a scratch folder: 6 of 6 stories compile, and each output equals the committed `.json`.
- `dialoguelint.mjs`: "Totals by rule: none" on both folders.
- `inkcheck.js` at `start`: all 6 report 0 runaway and 0 failing.
- `loopcheck.js` at `start`, and on the variant under the closed, gallery-wet and verdict-given states: no runtime errors.

### 5. For the fixer

1. **R2-M1:** `rigidity: "costly"`, the default `stakesCostly` line, the reworded `stakes._why` and §16. Then the validator on
   the variant must report 0 errors.
2. R2-m1 (the lever gate), R2-m2 (flatten Rowe's pre-verdict lines), R2-m4 (A3 range 32 to 39).
3. R2-m3: correct the case sheet's claim; start 31 only if the owner wants it, with stage 1 restaged.
4. The nits, as time allows.

None of these needs another review round: R2-M1 is proven by the validator, and the rest by DB-G's live runs.

## Round 2 fixes, 2026-12-03

- **R2-M1:** `showcase_doom_bar_case` `stakes.rigidity` is `costly` with the default stakes line; `stakes._why` and case sheet section 16 reworded. Validator `--strict-social --no-graph`: variant 0 errors (1 warning); main 0 errors (2 warnings: DB4 accepted, the timedConversation recommendation).
- **R2-m1:** the sluice lever shows a "settle the keepers first" hint until `sc7c_case_closed`, and its confirm waits for it.
- **R2-m2:** both keepers' pre-verdict lines are flat and ordinary (same shape: two topics, "Mind the valves", "Still asking? Ask quick."); Rowe's eerie line stays only in her accuse reply.
- **R2-m3:** the main file's drift is 5 a minute (was 3), so 4 ft comes 3 minutes after the note. Start 31 was not used: it would break the exact-level assertions in `bridge-sc7-doom`, `-forged` and the others. Aging bridges restaged: stage 1 is half a minute (26 to 30), A4 waits for 41 or more, A6 and A7 unchanged (cap still 85); `bridge-sc7-forged` X6 cap uses 5. Not run live.
- **R2-m4:** A3 now accepts 31 to 39 (27 + 5 aged + gap up to 7; 40 would cross). The lower bound is 31, not 32, because of the restage.
- **Nits:** n1 fact reworded, n2 plate "Hallam and Pike" (Hesketh's `ask_pump` matches), n3 "weir hut".
- **Proof:** inklecate compiles both changed stories; dialoguelint "Totals by rule: none"; inkcheck and loopcheck on Rowe and Hesketh: 0 runaway, 0 failing, no runtime errors; the five edited bridges parse (every `eval` body).

## DB-G live results

Run on the keyless server at :3081 (2026-12-03). `showcase_doom_bar` and `showcase_doom_bar_case` have no Mission row, so `new-game.rb` aborts ("No mission"). Each game was made with `tools/playtest/swap-scenario-game.rb test_social_deduction_d scenarios/<dir>` (no refusal), and the bridge was then run with the same harness and `check-bridge.mjs --expect` as the suite job. `run-suite.sh` itself was not changed. Disk: 4.5 GB free at the start, 1.6 GB at the end.

| Job | Stage | Passed/expected | Result | First failing step |
|---|---|---|---|---|
| `bridge-sc7-doom` | suite | 16/24 | FAIL | D5 (line 51): `pin()` errors, `reading 'container'` of null (no pad open). D6 to D14 also fail. |
| `bridge-sc7-fall` | suite, run 1 | 2/14 | FAIL | Browser closed at seq 15 (harness). Re-run once as the packet asks. |
| `bridge-sc7-fall` | suite, re-run | 10/14 | FAIL | F1 (line 51): exactly 75 after bell and two wrong valves. F3, F4, F5 also fail. |
| `bridge-sc7-forged` | suite | 9/9 | PASS | none |
| `bridge-sc7c-wrong` | suite | 5/14 | FAIL | route step "accuse to their face" (line 39), so C3 to C8 do not run cleanly. |
| `bridge-sc7c-right` | suite | 8/18 | FAIL | R1 (line 43): the pump house gives three of the four clues. |
| `sc7-age-1` | aging | 5/6 | FAIL | A2 (line 37): half a minute, then a forced tick, level not within 26 to 30. |
| `sc7-age-2` to `sc7-age-4` | aging | not run | n/a | The wrapper stops at the first failing stage. |

Notes: H-m7 (a167cd08d) is an ancestor of HEAD, but D7 is not the first failure, so its effect is not isolated here. The logs are under `/data/tmp/scratch/ded-dbg/` (suite jobs and `sc7-aging/`).

## DB-G diagnosis

Worked from the logs in `/data/tmp/scratch/ded-dbg/` and the code only (no server, no live run). Two root causes explain six of the seven failures, and one is environment.

**Cause 1 (scenario bug): the gallery's map blocks its own south door.** Both scenarios used `room_aes_dock` for the gallery. In `public/break_escape/assets/rooms/room_aes_dock.json`, the "Object Layer 1" collision rectangles `(42,250,26x10)` and `(42,286,26x10)` (with `(74,286,26x10)` beside them) sit directly north of the south doorway, whose gap is x 32 to 64. The side gaps are 10 px and 6 px, too narrow to walk through. The player enters at feet y 57 and stops at sprite y 14 to 26 whatever the target. `m04` uses the dock with a west door only, so it never met this. A scan of every 10x10 room map for collision rectangles in the lanes in front of a south, north or west door found `room_aes_dock` blocked on S and W; `room_aes_security` is clear on all three, and the culvert already uses it.
Evidence in the logs: `sc7-doom.log` seq 43 and 45, `moveToNear` on the culvert door: `arrivedAt (52,26)` then `(49,14)`, `moveShortfall` 230 and 218, "Something blocked the approach". Seq 53 and 55, the red valve (map y -160): stuck at y 14 to 18, shortfall 123 to 126. `sc7-fall-rerun.log` seq 35 to 55: the blue valve (y -32) is reached only because its interact range is 110, the red valve (y -160) never is (seq 57: distance 142, range 32). Seq 63 to 67: the green valve gets `different-room` because the pathfinder sent the player round through the pump house at y 45. `sc7c-wrong.log` seq 31 to 35: Hesketh (y -63) out of range from `arrivedAt (174,45)`.
Fix: gallery `type` is now `room_aes_security` in both files (`showcase_doom_bar` line 268, `showcase_doom_bar_case` line 374). `check_door_alignment.py` still reports all doors OK; the validator on both (`--strict-social --no-graph --skip-ink`) gives 0 errors (warnings unchanged: DB4 and the timedConversation recommendation). The room-dressing side effect: the valves and board were placed for the dock's floor, so the sprites may sit over `room_aes_security`'s furniture (only the pump overlaps a collision rectangle, by about 14 px at a corner; it is still reachable). Not checked by eye: a render is worth a look on the re-run. The workshop (stair) east lane has a rectangle `(224,96,64,16)` just below the east door row; not proven blocked, watch for it on the first run that enters the stair from the gallery.

**Cause 2 (bridge bug): `closeAny` ignores display panels.** The helper in every sc7 bridge loops only `while window.MinigameFramework.currentMinigame`. A `hint` with `display: "panel"` (the key pegboard, phone log, duty board and the pump plate) is a plain DOM `.game-display-dialog`, not a minigame, so `closeAny` returned at once and the panel stayed open. `__test.minigame.close()` already closes it (`test-bridge/minigames.js:610`), the loop never called it. Evidence: `sc7c-right.log` seq 35 to 39: `blocking-ui` "Weir key card", the next `moveToNear`/`interact` on the phone log blocked, so R1 got three of four clues (`se_intel_sc7c_hesketh_key`, `_rowe_key`, then `_rowe_where` missing). Fix: the loop condition now also tests `document.querySelector('.game-display-dialog')`, in all nine `bridge-sc7*.jsonl` files.

| Failure | Class | Cause | Fix / status |
|---|---|---|---|
| sc7-doom D5 (`pin()` null `container`), D6 to D14 | scenario (cause 1) | Culvert door out of range (stuck at the gallery's south door), so no pad ever opened and `pin()` read `currentMinigame.container` of null. D6 onwards fail because the red valve is never turned. | Gallery room type changed. Re-run. |
| sc7-fall F1 (not 75), F3 to F5 | scenario (cause 1) | Red valve unreachable (+20 never sent), green valve `different-room`, so 75 and the fall to 60 never happen. Run 1 (2/14) was the browser closing at seq 15. | Gallery room type changed. Re-run. Run 1 is environment (browser closed). |
| sc7-forged 9/9 | none | Passes: it uses no gallery movement. Note: X6 only bounds the drift (`l1>=l0`, cap), it does not prove drift is on. | none |
| sc7c-wrong "accuse to their face" | scenario (cause 1) | Hesketh in the gallery out of range (`still-out-of-range` 101 px), then the 20 s `minigame` wait timed out; the later steps ran against Brindle's open chat. | Gallery room type changed. Re-run. |
| sc7c-right R1 (3 of 4 clues) | bridge (cause 2) | Key pegboard panel left open, blocked the phone log. R2 onwards also needs the gallery (cause 1); R-stair PIN (`pin()` null) follows. | `closeAny` fixed, gallery changed. Re-run. |
| sc7-age-1 A2 (level not 26 to 30) | bridge (race), cause not proven | Drift starts at the first server tick after `sc7_note_read` is in the SERVER's saved globals (`doom_model.rb:109` to `:112`, globals from `doom.rb:264`). The bridge ticks about a second after reading the note, but the client's sync is debounced 750 ms (`state-sync.js:28`), so the A1 tick can reach the server before the global, leaving `driftFromMs` nil and the A2 tick (30 s later) starting the clock with drift 0 (level 25, outside 26 to 30). The log holds only the boolean, so this is the best fit, not a proof. Arithmetic itself is right: 5 a minute for 30 s is floor(2.5) = 2, level 27. | A1 now polls `/scenario` `savedGlobalVariables.sc7_note_read` (and calls `requestSoon`) for up to 10 s before the first tick. If A2 still fails, the tick path or the clock cap (`doom_model.rb:107`) is next; log the server level in A2. |
| sc7-age-2 to age-4 | not run | The wrapper stops at the first failing stage. | Re-run. |

No engine bug was found, so no engine code or unit test changed.

**Open questions:** (1) whether A2 was the sync race (re-run will show; if not, add the level to the A2 failure output). (2) D7 (H-m7 toast order) is still unproven live; it was never reached. (3) The new gallery map's furniture vs the valve and board sprites needs a screenshot.

**Re-run list (in this order, each on its own fresh game from `swap-scenario-game.rb`):** `bridge-sc7-doom`, `bridge-sc7-fall`, `bridge-sc7c-wrong`, `bridge-sc7c-right`, then the aging chain `run-sc7-aging.sh` (stages age-1 to age-4). `bridge-sc7-forged` need not be re-run for the fix, but its `closeAny` line changed (parses; a cheap run is welcome).

## DB-G re-run

Run on `9b6f65352` (the server at :3081 was restarted at that HEAD; the earlier server had started before the fix). Each job used its own fresh game from `swap-scenario-game.rb` (`run-job.sh` copy in `/data/tmp/scratch/ded-dbg2/`). Logs: `/data/tmp/scratch/ded-dbg2/<job>/`. Disk: `/data` 4 to 5 GB free, `/` 1 to 2 GB free; no trim needed.

| Job | Game | Passed/expected | First failing line | Log |
|---|---|---|---|---|
| `bridge-sc7-doom` | 1403 | 17/24 (was 16/24) | line 21: route, Brindle's first visit (`sc7_gauge_shown` false); `interact sc7_foreman` gave no minigame in 20 s | `sc7-doom/sc7-doom.log` |
| `bridge-sc7-fall` | 1404 | 13/14 (was 10/14) | line 73: F4, the "Pump No. 4 is primed" toast count is not 1 | `sc7-fall/sc7-fall.log` |
| `bridge-sc7c-wrong` | 1405 | 5/14 (same) | line 39: `dlg().choices[0]` undefined after "You opened the weir" (no "Not yet" choice) | `sc7c-wrong/sc7c-wrong.log` |
| `bridge-sc7c-right` | 1406 | 10/18 (was 8/18) | line 65: R3, the same `choices[0]` error at the same point | `sc7c-right/sc7c-right.log` |
| `run-sc7-aging.sh` | 1407 | stage 1 6/6 PASS, stage 2 5/5 PASS, stage 3 3/4 FAIL; stage 4 not run | line 11 of `sc7-age-3`: A6 | `sc7-aging/sc7-age-<n>.log` |
| `bridge-sc7-forged` (optional) | 1409 | 9/9 PASS | none | `sc7-forged/sc7-forged.log` |

Extra: `bridge-sc7-fall` with two screenshots (game 1408, `sc7-fall-shot/`): 13/14, F4 fails at line 77, same as above. Screenshots: `/data/tmp/scratch/ded-dbg2/gallery-valves-red-blue.png` and `/data/tmp/scratch/ded-dbg2/gallery-after-green.png`.

Answers to the watch list:

- **A2 (aging stage 1):** passes. The bridge returns only a boolean (`l >= 26 && l <= 30`), so the server level is not in the log. I could not print it for that moment; the nominal is 27.
- **D7 (toast order):** the step ran in `bridge-sc7-doom` (line 63) but failed, and the run was already off route (Brindle never opened, so the bell and valve steps ran in the wrong state). Not a valid check yet.
- **Gallery map:** the screenshots show the red and blue valves on the gallery's east side, the blue one in front of the blue locker bank. From these images I could not confirm a clean overlap or a clear gap; a closer look is needed. The board sprite was not in frame.
- **Stair east door:** no stall seen. The stair was not reached in any run (the aging stage 3 failure and the fall route both stop before it).

Notes for the next fix:

- **Gallery Brindle route:** `bridge-sc7-doom` line 21 failed, but the same step passed in the first DB-G run, so this is a regression or a race. The log shows `interact` returning `inRange:true` at `distance 34.3` against `interactDistance 14.8`; the harness's direct-mode range check looks suspect and is worth a look before blaming the scenario.
- **"Not yet" choice missing:** `sc7c-wrong` line 39 and `sc7c-right` line 65 both read `choices[0]` after "You opened the weir" and find the list empty. The warned check may appear after a delay (a sleep before reading the choices would test that), or the Hesketh dialogue shape has changed.
- **F4 toast:** the toast text is not in the log (only the bridge's count). The screenshot after F3 (before F4's 2.5 s wait) shows red, blue and "Water rises" toasts but no "Pump No. 4" toast yet, so the count may only need the wait; not proven.
- **A6 (aging stage 3):** returned false in about 12 s. `waitLevel` and `waitG` must have passed quickly, so the likely failure is `waitToast('oilskins', 10000)`, which times out. The server record for game 1407 shows `crossed: ["gallery", "warden"]`, so the warden was crossed, but the oilskins toast did not fire on this page. Stage 4 was not run (the wrapper stops at the first failure). The A6 comment says "0.5 ft a minute" while the R2 notes say 5 a minute; check the units.

## DB-G diagnosis 2

Worked from the logs in `/data/tmp/scratch/ded-dbg2/` and the code only (no server, no live game). No engine bug was found, so no engine code or unit test changed; no ink changed, so nothing was recompiled. The validator on both showcase scenarios (`--strict-social --no-graph`) gives 0 errors (2 and 1 warnings, as before), and `check_door_alignment.py` reports every door of both OK.

| # | Failure | Class | Cause and evidence | Fix |
|---|---|---|---|---|
| 1 | `bridge-sc7-doom` line 21: no minigame for Brindle | scenario (placement), with a harness reading | Brindle is in the pump house, which the gallery change never touched (`scenario.json.erb:190-210`, `room_aes_plant`), so this is not a regression of cause 1. The log has the player stuck at sprite centre y 160 on both tries (`sc7-doom.log` seq 13, 15: `arrivedAt (102,160)` then `(79,160)`, `moveShortfall` 35 and 25, third nudge `moved 0`). A desk in `room_aes_plant.json` (`tables`, `34,186,78x39`) stops the player there, and Brindle's sprite centre was (64,129), so the engine's 32 px gather radius was met only from a lane about 16 px wide straight below him. The first DB-G run got 31.0 (seq 13, `plainDistance 31`); this run got 34.3 to 34.8. The odd `inRange:true` at 34.3 is the bridge's own measure (`test-bridge/state.js:440-468`: the minimum of plain, body-edge and facing-offset distance, which was 14.8) against the engine's click selection, which uses the plain distance; `moveToNear` itself reported `arrived-but-outside-plain-range` and `interact` returned `engineDistance 18.1, plainDistance 35.9, range 32`. So the harness was right and the stand-point was marginal. | Brindle moved from tile (2,5) to (2,4) in `showcase_doom_bar` (sprite centre about y 97, open floor on his east side, clear of the desk, whose edge is at x 111 and the other table at x 100 to 131 is further north). `showcase_doom_bar_case` has no Brindle. |
| 2 | `sc7c-wrong` line 39, `sc7c-right` lines 43 and 65 (the R3 step): `choices[0]` undefined | bridge | `sc7c_hesketh.ink:34-37`: picking "You opened the weir" goes to `accuse_check`, which first shows a Narrator line ("Say it to his face...") and only then the two choices. Right after `pick()` the dialogue is `canContinue` with `choices: []`, so `d.choices[0].text` throws. The "Not yet" choice is there; the step read it one click early. The same shape is in the "made my call" step with Brindle (`bridge-sc7c-right` line 47, `-wrong` line 34). | New helper `__s.warned()` in both case bridges: it clicks on through the narrator line until a choice list holding `^Not yet` is up, then returns whether it is the first choice. The five inline reads use it. |
| 3 | `sc7-fall` F4: "Pump No. 4 is primed" toast count is not 1 | bridge (timing). Count 0, not 2, is the best fit. Not proven live | The only text that matches is the fall's reason (`scenario.json.erb:94`); the valve's own hints say "coughs, catches" and "already drawing". The fall toast is queued by `doom-bar.js:162` for `RISE_FOLD_MS` (1500 ms), then goes through the notification line (`notifications.js`, a waiting line and a limit on toasts shown). The shot run at F3 (`gallery-after-green.png`) shows Red valve, Water rises and Blue valve toasts filling the lane and no pump toast yet, and F4 only slept 2.5 s. | F4 now waits up to 20 s for the toast (`waitToast`), then 1.5 s more, then counts exactly one. If it still fails the count is 2, which would be an engine fold bug: look at `foldRises` then. |
| 4 | aging stage 3, A6: `waitToast('oilskins')` timed out though crossed is `[gallery, warden]` | bridge (ordering), cause of the missing toast not proven | The crossing is made by the page's own load tick (`doom-bar.js:407-411`, `game_loaded` runs `tickNow`), because the 10 aged minutes are already saved when the page opens (`doom-age-game.rb`). The log proves it: `sc7-age-3.log` seq 3, the bootstrap result, already lists `doom_threshold_warden` and `doom_ran:doom:warden` in `recentGlobals`, so the warden had crossed and its effect had run before A6 started. The bridge's own ticks (A6) then add nothing. The wrapper's claim that every mark toast fires on the live page of its stage (`run-sc7-aging.sh` header) is therefore wrong for a crossing caused by aging. The toast should still be in the page's log (the log is not cleared between steps), but modal holds during the bootstrap (title card, welcome dialog) can hold or drop it (`notifications.js` `holdRecentNotifications`). I could not tell which from the log. The units are consistent: `drift.perMinute 5` is in level units and the bar scale is 0.1, so 5 a minute is 0.5 ft a minute (A2 nominal: floor(5 x 0.5) = 2, level 27). Both notes are right; the A6 comment said 0.5 ft in one place and 10 minutes at 0.5 in another, and now says 5 level units (0.5 ft). The cap is `until 75` minus `start 25`, i.e. +50 on top of the 10 from the bell: 85, which A6 accepts (72 to 85). | A6 keeps the level, crossed and Warden-revealed checks, and writes a note with the client level, crossed list and every toast captured so far (a `drain` follows). The toast is a separate step, A6c, so the re-run shows what the log held. Stage 3 now has 5 assertions (the wrapper counts them from the file). If A6c fails and the dump lacks the toast, the cause is the bootstrap hold: then the right fix is to reach stage 3 by a live tick, not a load tick (age the game from inside the stage, or accept the server globals plus `doom_ran:doom:warden` as the proof and leave the toast to stage 2's live gallery toast). |
| 5 | Gallery sprites | scenario (dressing) | In the images the blue valve is the grey and blue cabinet (`pnw_switch_cabinet1`, tile (2,7); it turns blue when highlighted). The blue locker bank is on the opposite, east wall (map items near x 214 to 290, y 300), about six tiles away, so the valve is not in front of it. The real overlap is smaller: the valve's box (64..97, 224..283) lies over the chair (map item at 76,230, 25x37) and the desk's lower edge (desk `60,200,51x39`), and its base runs into the south wall band beside the door. | Blue valve moved to tile (4,7) in both scenarios (box 128..161: clear of the chair and the desk; a 5 px corner on a small item at 118,204). The south door gap (x 32 to 64) is clear. Not seen live after the move: worth one screenshot on the re-run. |

Other changes: A2 (`bridge-sc7-age-1`) now writes the server level and the client level to the page log and a `drain` prints it, so the run shows the number whether it passes or not. D7 (`bridge-sc7-doom`) writes the two toast indexes and the whole toast list in order, then a `drain`. Both bridges still return a plain boolean.

**Re-run list (each on a fresh game from `swap-scenario-game.rb`):** `bridge-sc7-doom` (watch line 21 and D5 onwards; D7 is the first real check of H-m7), `bridge-sc7-fall` (F4), `bridge-sc7c-wrong`, `bridge-sc7c-right`, then `run-sc7-aging.sh` stages 1 to 4 (read the A2 line and the A6 dump in the drained log; A6c is the toast check), and one screenshot of the gallery's south-west corner (blue valve) and the pump house (Brindle). `bridge-sc7-forged` is unchanged in behaviour and need not be re-run.

## DB-G re-run 2

Run on `e3f43ad15` (HEAD at the start, `git status --short` 20 lines from other agents' work, untouched). Keyless server on :3081 started at that HEAD and stopped at the end. Each job used a fresh game from `swap-scenario-game.rb`, with `run-job.sh` in `/data/tmp/scratch/ded-dbg3/`. Logs: `/data/tmp/scratch/ded-dbg3/<job>/`. Disk before each job: `/data` 3.9 GB free, `/` 1.1 GB free; no trim needed.

| Job | Game | Passed/expected | First failing line | Log |
|---|---|---|---|---|
| `bridge-sc7-doom` | 1413 | 20/24 (was 17/24) | line 63: D7 (`Wrong valve` not in the toast list); D10 (line 91), D13 (119) and D14 (121) also fail | `sc7-doom/sc7-doom.log` |
| `bridge-sc7-fall` | 1415 | 14/14 PASS (was 13/14) | none (F4 passes) | `sc7-fall/sc7-fall.log` |
| `bridge-sc7c-wrong` | 1416 | 12/14 (was 5/14) | line 45: C4, no `Wrong keeper named` toast within 15 s; C6 (line 53) also fails | `sc7c-wrong/sc7c-wrong.log` |
| `bridge-sc7c-right` | 1417 | 17/18 (was 10/18) | line 131: the lever's `waitConfirm` ("Drop it") | `sc7c-right/sc7c-right.log` |
| `run-sc7-aging.sh` | 1418 | stage 1 6/6 PASS, stage 2 5/5 PASS, stage 3 4/5 FAIL; stage 4 not run | line 11 of `sc7-age-3`: A6 | `sc7-aging/sc7-age-<n>.log` |
| screenshots | 1419 | n/a | n/a | `shots/` (see below) |

Answers to the watch list:

- **Line 21 (Brindle's first visit):** passes. **D5 onwards:** D5 and D6 pass; D7 fails. A `Wrong valve` toast does not exist: the valve's toast title is `Red valve`.
- **D7 toast order:** the note reads `-1, 4`. The drained toast list, in order: `Flood bell`, `Water rises`, `PIN Rejected`, `Red valve | The wheel spins. Below the floor, the river pours in.`, `The culvert grate gives` (the mark, index 4). So the cause (index 3) comes before its mark (index 4). The order is right; the step's text match was wrong. Not fixed (bridges are out of scope).
- **A2 (aging stage 1) levels:** server level 27, client level 27, nominal 27 (`sc7-age-1.log`, the A2 note).
- **A6 dump (stage 3):** client level 85, crossed `["gallery","warden"]`, toasts so far `["The Warden walks | Something in oilskins climbs out of the stairwell water."]`. Level and crossed pass; the warden toast is present; `wardenShown()` was false, which fails line 11. Stage 4 was not run.
- **Screenshots:** `/data/tmp/scratch/ded-dbg3/shots/gallery-sw-blue-valve.png` (blue valve, gallery south-west, game 1419) and `/data/tmp/scratch/ded-dbg3/shots/pump-house-brindle.png` (Brindle, pump house). Captured by the bridge; not visually inspected for the overlap question.

Notes for the next fix:

- `bridge-sc7-doom` D7 looks for `Wrong valve`; the toast title is `Red valve`. Bridge text fix needed (owner: whoever owns the showcase bridges).
- The D10, D13 and D14 failures sit after the culvert step; the sluice route was not completed in this run.
- The `sc7c-wrong` C4 toast (`Wrong keeper named`) did not appear within 15 s; the toast list for that run was not drained into the log, so the cause is not yet known.
- A6 `wardenShown()` returns false although the warden is crossed and its toast is present; check how `wardenShown` reads the reveal.

## DB-G diagnosis 3

Worked from the logs in `/data/tmp/scratch/ded-dbg3/` and the code only (no live game). Validator on both showcases (`--strict-social --no-graph --skip-ink`): 0 errors (2 and 1 warnings, as before); `check_door_alignment.py` reports no failure. No engine bug was found; one unit test was added for the engine path the A6 question touched. Every `bridge-sc7*.jsonl` still parses and each eval function compiles (`new Function`).

| # | Failure | Class | Cause and evidence | Fix |
|---|---|---|---|---|
| 1a | `sc7-doom` D7 (log seq 63) | bridge (text match) | The cause is the valve's own toast, title `Red valve` ("The wheel spins..."), index 3, before the mark at index 4 (D7 note in `sc7-doom.log` seq 75). `Wrong valve` is only the source's reason text (`scenario.json.erb:84`), which would be the message of a `Water rises` toast. That rise toast is absent from the list. It is an info toast and a display panel is open (the valve's hint), so info toasts are held (`notifications.js:82-135`, "info and success toasts wait") while the mark, a warning, shows at once. So H-m7's rise-before-mark order is shown for the engine by `doom-bar.test.mjs:732`, not by this live step. | D7 matches `Red valve` (the cause toast) against the mark. |
| 1b | `sc7-doom` D10 (seq 91) and `sc7c-wrong` C6 (seq 53) | bridge (wrong field) | `getState().currentRoom` does not exist; the state field is `room` (`test-bridge/state.js:329`; 55 other steps use `.room`). The `enter` results in the logs say `to: sc7_sluice` / `sc7c_sluice`, `crossed: true`. | Both read `.room`. |
| 1c | `sc7-doom` D13 (seq 119) and D14 (121) | bridge (route) | After the reload (seq 103) the player is back in `sc7_pump_house` at (160,224), so `moveToNear sc7_sluice_lever` gives `unknown-entity` (the sluice room is not loaded), there is no confirm, and no ending. D13 and D14 are knock-on failures of the route, not of the lever. The earlier bridge shape (lever straight after D12) assumed the player stays in the sluice room across a reload. | Three `enter` steps (gallery, culvert, sluice) before the lever. |
| 2 | `sc7c-wrong` C4 (seq 45): no `Wrong keeper named` toast in 15 s | bridge (probable), not proven | The rise toast is an info toast raised while the verdict dialogue was open, and info toasts wait for any panel (`notifications.js:82-135`); the mark toast is a warning and shows at once, as in doom D7. C3 passed (level 45, culvert open), so the server side is right. The log holds no toast list and no panel state for that moment. | C4 now calls `closeAny()` first (closes a display panel the helper used to leave), then waits, and writes a note with the result, the count of open panels and every toast in order (a `drain` shows it). If it still fails the note decides: no panel and no toast would be an engine fault in `foldRises` for a server-run `doom_add`. |
| 3 | `sc7c-right` line 131 (seq 131): the lever's "Drop it" confirm | scenario (map) | `moveToNear sc7c_sluice_lever` stops at feet (-163,-211), shortfall 139, distance 138 (seq 125, 127); the player never leaves the south door (the sluice floor starts at y -224). `room_pnw_ops.json` has collision rectangles `(36,290,22x10)` and `(62,290,20x10)` straight in front of the south door gap (x 32 to 64) and a table `(40,236,64x49)` behind them: free width 4 px (same fault as `room_aes_dock` in cause 1). The case scenario enters the sluice by that door, from the stair. The doom scenario would meet it on the same stair route; its bridge enters by the east door, whose lane is clear, which is why D10 passed. | `sc7_sluice` and `sc7c_sluice` now use `room_se_engagement` (scan of every 10x10 map for collision, table and furniture in the south door lane, the east door lane at y 100 to 124, and the lever's tile (5,3): only `room_hq_interview`, `room_lw_briefing` and `room_se_engagement` are clear; it is the plainest floor). Door sides unchanged. |
| 4 | aging stage 3 A6: `wardenShown()` false | bridge (wrong check), not an engine bug | The Warden is placed in `sc7_stair` (`scenario.json.erb:444`), a locked room the player has not entered, so no NPC entry and no sprite exist and `npcManager.getNPC('sc7_warden')` is `null` (the helper reads only that, and a behaviour sprite). `reveal_hostiles` copes with exactly this: `setNPCVisible` records the visibility (`npc-behavior.js:460-495`, "recorded isVisible=true for when it is created"), saves it with the sync (`npc-manager.js:2663`, `exportNpcVisibility`) and applies it when the NPC registers. Level, crossed list and the toast pass, which shows the effect ran (`doom_ran:doom:warden` is in the bootstrap's `recentGlobals`). The load-tick replay is therefore fine. | `wardenShown()` (all nine sc7 bridges) also accepts `npcManager.exportNpcVisibility().sc7_warden === true`. Unit test added: `hostiles-hidden-music.test.mjs`, "a reveal for an NPC whose room is not loaded is recorded, saved and applied when it registers". |
| 5 | Screenshots | none needed | `gallery-sw-blue-valve.png`: the blue valve (blue cabinet) sits on the south side of the gallery, right of the south door gap, clear of the chair and desk (a gap of one tile to the chair, the door lane free); the player stands beside it. `pump-house-brindle.png`: Brindle is just inside the pump house's north door, one tile east of the door lane, beside the generator; he is not in the door gap and the desk is south of him. Both read well. | none |

**Re-run list (each on a fresh game from `swap-scenario-game.rb`; port 3081 or 3087 and up):** `bridge-sc7c-right` (needs the new sluice map; R-lever), `bridge-sc7-doom` (D7, D10, D13, D14, and the two new `enter` routes after the reload), `bridge-sc7c-wrong` (C4 note, C6), then `run-sc7-aging.sh` (stage 3 A6, stage 4 never ran), and a screenshot of the sluice room (lever) from either scenario. `bridge-sc7-fall` and `-forged` need no re-run (only the `wardenShown` helper text changed).

## DB-G re-run 3

Run on `628bb1039` (HEAD at the start; `4d1bb4939` is its ancestor and the only later commit is the docs file `L7_R1.md`, so the code is the DB-G diagnosis 3 code). `git status --short` was 11 lines at the start, from other agents' work, untouched. Keyless server on :3089, started at that HEAD and stopped at the end. Each job used a fresh game from `swap-scenario-game.rb` (`test_social_deduction_d`), except the aging chain (one game, `GAME=1427`) and the sluice screenshot, which resumed existing games. Logs: `/data/tmp/scratch/ded-dbg4/<job>/`. Disk before each job: `/data` 3.7 to 3.9 GB free, `/` 1.1 GB free; no trim needed.

| Job | Game | Result | First failure | Log |
|---|---|---|---|---|
| `bridge-sc7c-right` (`showcase_doom_bar_case`) | 1422 | 18 of 18 PASS | none | `/data/tmp/scratch/ded-dbg4/sc7c-right/sc7c-right.log` |
| `bridge-sc7-doom` (`showcase_doom_bar`) | 1424 | 24 of 24 PASS | none | `/data/tmp/scratch/ded-dbg4/sc7-doom/sc7-doom.log` |
| `bridge-sc7c-wrong` (`showcase_doom_bar_case`) | 1426 | 13 of 14 | line 45 (seq 45), C4: eval returned false | `/data/tmp/scratch/ded-dbg4/sc7c-wrong/sc7c-wrong.log` |
| `run-sc7-aging.sh`, stages 1 to 4 | 1427 | stages 1 to 3 PASS (6, 5, 5); stage 4 first try FAIL (0 of 8: `window.__test never appeared`); stage 4 retry on the same game PASS (8 of 8) | stage 4 first try: the page did not expose the test bridge, no assertion ran | `/data/tmp/scratch/ded-dbg4/sc7-aging/` (table in `table.md`; first-try files `sc7-age-4.first-attempt.*`) |
| sluice screenshot | 1431 (fresh), 1422 and 1424 (resumed) | NOT TAKEN OF THE SLUICE | see below | `/data/tmp/scratch/ded-dbg4/sluice-shot*/` |

**C4 note.** The C4 step writes its note with the page-side `window.__test.note`, which goes to the in-page event buffer, not the harness log. The bridge has no `drain` step, so the note text is not in `sc7c-wrong.log`. What the log does show: the C4 eval returned after about 2 s (seq 44 to 45). `waitToast('Wrong keeper named')` and `waitToast('forced the culvert grate')` both returned at once, so both toasts were already in the page's toast log, and the final order check (`Wrong keeper named` index before `forced the culvert grate`) returned false. This ordering is inferred from the timing and the return value, not read from the toast list. So the rise toast came after the mark toast, which is the opposite of H-m7's cause-first order. The C4 note text needs a run with a `drain` before `quit`; it was not re-run, to keep to the job list.

**Stage 4 first try.** The page never exposed `window.__test` (`sc7-age-4.check`: `warn line 1`). The server was up and answered (HTTP 200 for the game page; the game's `GET` came 8 s after the harness started it). Stage 4 was re-run alone on game 1427 with the same harness command and `bridge-sc7-age-4.jsonl`; it passed 8 of 8. Stages 1 to 3 were not re-run. Cause not established (a one-off page load timing is the likely reading; it did not recur).

**Sluice screenshot.** Not obtained. Fresh game 1431: the `sc7_gallery` to `sc7_culvert` door is `door-locked` (`lockType: pin`), so `sc7_sluice` could not be entered. Game 1422 (case variant): the reload puts the player in `sc7c_pump_house`, the gallery to culvert door is locked there too, and `sc7c_sluice` was not reached. Game 1424 (doom): the saved room is `sc7_pump_house`. The screenshots taken are pump-house and gallery views, not the sluice. A sluice shot needs the culvert opened first (the route the full bridge takes), which this re-run did not do. Files, for reference only: `/data/tmp/scratch/ded-dbg4/sluice-shot/sluice-room.png`, `/data/tmp/scratch/ded-dbg4/sluice-shot-c/sluice-room-c.png`, `/data/tmp/scratch/ded-dbg4/sluice-shot-d/sluice-room-d.png`.

**Re-run list for the next pass:** `bridge-sc7c-wrong` with a `drain` before `quit` (C4 note text; also tells whether the rise toast is listed before or after the mark); a sluice screenshot taken inside a full route that opens the culvert (for example, the end of `bridge-sc7-doom` before its lever step).

## DB-G diagnosis 4

Code and log reading only; no live games. Base `906832d43`.

**Cause of the C4 failure: an engine ordering bug, not the bridge.** The server-run `doom_add` rise reaches the browser in the verdict answer (`StateSync#applyServerWrites` to `doom-bar.js` `applyAnswer`). `applyAnswer` already queues the rise and, when a mark is passed, calls `flushRises()` before `markToast` (doom-bar.js, the H-m7 line; the existing H-m7 unit test covers it, and `RISE_FOLD_MS` 1500 only delays rises with no mark). So `gameAlert` is called cause first. The reorder happens one layer down, in `notifications.js`: `showNotification` holds `info` and `success` toasts while a panel is open (`shouldHoldNotification`, `HOLDABLE_TYPES`, l.18 to 25 and l.270), but `warning` toasts show at once. The rise is `info` (`foldRises`); the mark is `warning` (`markToast`). The verdict answer arrives while Hesketh's conversation is still open (the minigame closed about 5.8 s later, seq 40 to 41), so the mark rendered at once and the rise rendered when the chat closed. The bridge's order check reads `window.__toastLog`, which records render order (`tools/playtest/toast-timing-proof.mjs` style observer), so it was reading the right list and correctly saw mark first. That is also what a player saw. The earlier inference stands.

**Fix.** `doom-bar.js`: `flushRises` returns how many rises it toasted; in `applyAnswer`, when a cause toast was just shown and the player is busy (`!playerIdle()`), the mark toast goes out as `info` so it queues behind the cause in the same hold; otherwise it stays `warning`. Unit test `H-m7: with a chat open the mark queues as info behind the cause` in `test/js/doom-bar.test.mjs` (the file passes).

**Bridge changes.** `bridge-sc7c-wrong.jsonl`: a `drain` step after C4, so the C4 note (toast list in order) is logged. `bridge-sc7-doom.jsonl`: a `screenshot` step after D10 (the player is inside `sc7_sluice` once the culvert is open), writing `/data/tmp/scratch/ded-dbg4/sluice-room-doom.png`. The sc7c-wrong bridge also reaches the sluice (C6) but the doom bridge was chosen.

**Re-run list (port 3087 or higher, not 3085 or 3086):** `bridge-sc7c-wrong` (expect 14 of 14; read the C4 note from the log), `bridge-sc7-doom` (expect 24 of 24 plus the sluice screenshot), and `bridge-sc7c-right` as a regression check (18 of 18). Run `test/js/doom-bar.test.mjs` and `doom-bar-ui.test.mjs` first.

## DB-G re-run 4

Live re-run on port 3089 (keyless, `PLAYTEST_PORT=3089`), one fresh game per job from `swap-scenario-game.rb test_social_deduction_d`. Run at HEAD `5d947f953` (`git rev-parse HEAD` at server start; `git status --short` showed 31 entries then, all other sessions' work). HEAD had moved to `b6fd713cd` by the time the jobs finished (committed 05:41, after the last job at 05:37), so these results are for `5d947f953`. Logs and checks in `/data/tmp/scratch/ded-dbg5/`.

| Job | Game | Result | First failure | Log |
|---|---|---|---|---|
| `doom-bar.test.mjs` (Node 22) | n/a | 43 of 43 PASS (`bin/test-js` PASS) | none | n/a |
| `doom-bar-ui.test.mjs` (Node 22) | n/a | 29 of 29 PASS (`bin/test-js` PASS) | none | n/a |
| `bridge-sc7c-wrong` (`showcase_doom_bar_case`) | 1435 | 14 of 14 PASS | none | `/data/tmp/scratch/ded-dbg5/sc7c-wrong/sc7c-wrong.log` |
| `bridge-sc7-doom` (`showcase_doom_bar`) | 1437 | 23 of 24 | line 103 (seq 103), `reloaded: page reloaded, bridge back`: `page.evaluate: Execution context was destroyed` (warn at line 101, the `waitFor` for `!window.__preReload && isReady()` at seq 100 failed on the same navigation) | `/data/tmp/scratch/ded-dbg5/sc7-doom/sc7-doom.log` |
| `bridge-sc7c-right` (`showcase_doom_bar_case`) | 1439 | 18 of 18 PASS | none | `/data/tmp/scratch/ded-dbg5/sc7c-right/sc7c-right.log` |

**C4 note (sc7c-wrong, drained log, seq 44 to 47).** `C4 rise toast true; panels open: 0; all toasts in order: ["Water rises | Wrong keeper named: the other goes back up and opens the last gate","The culvert grate gives | The water has forced the culvert grate. The short way to the sluice room is open."]`. The cause toast is first, as H-m7 requires. This is the run that failed C4 in re-run 3.

**Screenshot.** `bridge-sc7-doom` step 46 wrote `/data/tmp/scratch/ded-dbg4/sluice-room-doom.png` (130,459 bytes, 05:37, new this run). The bridge writes it there; the file is not under `ded-dbg5`. Taken from the doom run that stopped at seq 103, so the reload step had already run before the screenshot; the image is valid but was not checked by eye.

**Disk.** Before each job `/data` had 3213 to 3309 MB free and `/` had 1067 to 1074 MB free (both above 800).

**Open.** The sc7-doom reload step (seq 100 to 103) is a harness timing race: the page navigated while the harness was evaluating in it, and the bridge's own `waitFor` did not survive. It is not a game assertion failure. A re-run on a fresh game would show whether it recurs; not done here, to keep to the job list.

## Regression sweep 3 Dec (ded-sweep2): sc7c-wrong 13 of 14 and sc7-doom 0 of 24

**sc7c-wrong, line 83 (C7).** Cause: `6c6268408` (marks latch silently once `deduction_closed` is true; the same rule applied to held marks by `acffaf57b`). C7 waited for the `oilskins` toast of the `warden` mark. By the time the debrief's Finish runs `onMissedGuilty`, the case is closed, so the mark crosses (level 80, `doom_threshold_warden` true, the `reveal_hostiles` action and the `doom_threshold:warden` events still run) but shows no card. The 15 s `waitToast` timed out. The earlier 14 of 14 (`ded-dbg5`) predates that rule. The new behaviour is intended (CONTRACT.md "L6 live run 1", lodge checklist row 18; a card after the verdict is noise). The other listed commits (`b6fd713cd`, `663261c17`, `f0f65a497`, `941e76676`) did not change this step. Fix: bridge only, `bridge-sc7c-wrong.jsonl` C7 now requires level 80, `deduction_closed`, `missed_guilty` and `doom_threshold_warden`, then asserts no `oilskins` toast after 2.5 s (commit e116b91af). No engine change, so no new unit test; the doom-bar silent-after-close tests from those commits already pin the rule.

**sc7-doom, 0 of 24.** Cause: environment, not a crash or game fault. `.err` was empty; the log has one line, `window.__test never appeared`, after about 2 minutes. It was the first game load on a cold server after the suite's own first attempt had failed at once (no game row); `sc7-fall` on the same scenario ran fine 4 minutes later. A cold first page load that outlasted the bridge's wait.

**Re-run (port 3102, my own keyless server, stopped after, sweep3 scratch `/data/tmp/scratch/ded-sweep3/`).**
- `bridge-sc7c-wrong` (game 1636): 14 of 14 PASS.
- `bridge-sc7-doom` (game 1638): 24 of 24 PASS (the known `Execution context was destroyed` warn at the reload step, line 101, is non-fatal now).
