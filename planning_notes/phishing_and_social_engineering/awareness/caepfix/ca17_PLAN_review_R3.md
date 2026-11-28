# ca17 Acceptable use: plan review R3

Reviewed: `ca17_PLAN.md` (R2 plan, "Lunchtime at the dispatch desk" and "Your week at that desk"), against the engine, the validator, the generator, the kit tests, the ca17 trailer script and takes, ca15 and ca19, and the sibling plans. Every code reference below was opened for this review. Sibling plans, ca15, ca19 and the trailer files were read through a digest and the lines relied on were then opened.

Counts: **1 Blocker, 5 Major, 11 minor.**

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `SO` = `public/break_escape/js/minigames/framework/social-overlay.js`; `PM` = `public/break_escape/js/utils/pc-monitor.js`; `V` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca17_acceptable_use_defend/scenario.json.erb`; `AW` = `planning_notes/phishing_and_social_engineering/awareness`; `GEN` = `AW/gen_e8_e17_shells.py`; `KT` = `test/js/social-awareness-office-kit.test.mjs`; `TK` = `tools/video/takes/ca17`.

## Verdict

The R2 design is sound: the player is the outsider with hands on the PC, then sits at the same desk. Three things stop it going to build as written. Option A does not pass the validator. One of the five choices in the week (the lock) has no effect on anything. The trailer takes do break once the stage list changes, and the plan says they do not. The R3 plan keeps the two halves, fixes the route rule so every choice counts, and makes the week a set-then-Run puzzle so it stays apart from ca08.

## Blocker

**B1. Option A is rejected by the validator.** The plan (section 7 item 4) says the `_defend` rule "only runs one way", citing `V:281-282`. The next branch runs the other way: `V:283-284` raises an error when `variant` is `full` and the id ends in `_defend` (check missions excepted). A full-variant `e17_acceptable_use_defend` fails validation as the plan stands.
Fix: a named exception for this one id beside `check_mission?`, with a validator test, listed as work and as part of the owner's choice. Renaming the id instead would change the state key, the defend prefix (`EM:52`), `resultGlobal` in `mission.json`, the kit row, the TTS cache folder and the takes.

## Major

**M1. The generator cannot emit the planned shell, and the plan does not size the change.** `defend_only()` hard-codes `'variant': 'defendOnly'` (`GEN:916`) and `'stages': ['brief', 'defend', 'debrief']` (`GEN:919`), deletes every `flip*` string (`GEN:900-901`, so `strings.flipPlay` would be stripped), keeps only the brief, defend and debrief stage strings (`GEN:902-906`), copies only the defend-half keys (`GEN:859-864`, so a `play` block in `full_only.json` is not carried) and declares a fixed set of globals (`GEN:927-933`, so the landed global is not declared). e17 has no other builder (`GEN:987`). "Every scenario change goes into those fragments and the generator" is true but hides a new code path with its own tests.
Fix: list a per-episode override in the e17 config (variant, stages, kept string keys, extra episode keys, extra globals) and a generator test.

**M2. The lock choice changes nothing.** The week's fifth moment is "Lock, or leave it", and the lesson in section 1 ends on "whether I lock the screen". The route rule in section 4 is: converter installed, and protection off, and either the Accounts sign-in or the file on the desktop. The lock is not in it, which is correct for someone working through installed software and wrong for the puzzle: one of five choices is decoration, and O3's "lock" is never tested. The look-round desktop has no lock item either.
Fix: a second visit on Run, someone at the desk in person over lunch, whose route is the unlocked screen plus the same reach. Add a screen-lock item to the look-round desktop that tells the outsider it is no use from where they sit.

**M3. The trailer does break after the build, and the plan says it does not.** Section 7 says "the trailer can be filmed as scripted either before or after the build". Both gameplay takes reach the drill through `toIntro`, which presses Start and then requires an "Open the cards" button within 8 s (`TK/_ca17.mjs:52-53`, called at `TK/t04_sort_cards.mjs:17, 22` and `TK/t05_inbox.mjs:12`). With stages `brief, play, flip, defend, debrief` and a practice step ahead of the drill, Start leads to the play launch panel and the helper throws. The failure is loud, but nothing in the plan warns of it. Two smaller trailer points: `TK/t04_sort_cards.mjs:29` guards against the intro text with `/Not sure which bin|Our rules in one line/`, and the plan removes "Our rules in one line each" from the intro (`S:475`), which leaves half the guard dead; `docs/video/scripts/ca17_trailer_script.md:3` and its Shape paragraph say "defend only (no attacker, no flip, no step-away)".
Fix: say so. Either film `t04`, `t04b`, `t05` and `t05b` before the build, or update the helper to play through or seed past the new steps, and list every take with what it depends on.

**M4. The batch's line between ca08 and ca17 no longer holds.** `ca08_PLAN.md:83` says ca17 "is a combination puzzle: the player chooses which cards fit which slots, order does not matter, and nothing happens until Run", and that the two screens share no layout because "ca17 is cards and slots". R2 ca17 has no cards, no slots and no Run. What it does have is the thing ca08 also has: the attacker's visit replayed after the defender's choices (`ca08_PLAN.md:95`). Section 5 of the ca17 plan admits the shared replay and still describes ca08 as "action cards placed on an hour's timeline", which ca08 no longer is (`ca08_PLAN.md:43`: one action per turn, "no slots, nothing is dragged or arranged in advance, and there is no Run button").
Fix: make ca17's defend half the combination puzzle the batch expects. The five calls are set in any order on one strip, nothing is marked, and nothing happens until the player presses Run. ca08 stays one move at a time against a person who reacts, with one response replayed on the player's own hour. ca08's line 83 then needs its "cards and slots" wording replaced; that file is not this plan's to edit and goes to the orchestrator.

**M5. The week has one answer and it is obvious.** Straight after a rummage that named each gap, five choices arrive where the safe option is plain, and under the R2 rule holding any one of the first two stops the whole visit. A first-timer picks five safe answers, sees "Stopped here: nothing was installed", and has learned nothing from the replay. F2 is 1 on that reading, and the plan's own risk note ("may look obvious") has no mitigation beyond not pointing at the buttons.
Fix: two visits with different routes, so no single call stops both; ordinary pressure written into each moment (the price list is wanted before the two o'clock run); and after a clean run an invitation to let one call slip and Run again, which shows that one slip alone never lets a visit through. That last discovery is the lesson in section 1.

## minor

- m1. Timeline. The desktop shield reads "Protection off since Tuesday" and the outsider is told "Nobody checked your converter when it arrived", but the week installs the converter on Tuesday and switches protection off on Wednesday. Protection has to go off before the install for the line to be true.
- m2. Whether a clerk can switch protection off at all depends on how the PC is managed. ca19's nearer pattern is a blocked-file prompt with Allow (`scenarios/ca19_malware_and_updates/scenario.json.erb:456-457`). The wording should be "pause", flagged for the practitioner read, and no replay line may say protection would always have caught the converter.
- m3. The free converter appears in the look-round, in the week, on card S03 (`S:499-501`), in inbox item `e17_free_tool` (`S:350-357`) and as Nilesh's third question. Drop it from Nilesh; use one of the bank's other Ask first cards.
- m4. ca15 is the same firm and already says "The approved PDF editor is on the software portal" (`scenarios/ca15_shadow_it_defend/scenario.json.erb:391-393`). The plan calls it "the company store". Use ca15's name.
- m5. `mountPcMonitor` and the kiosk. The child scenes do not run inside the kiosk overlay. The bezel belongs to the runner (`ER:382-414`); a child is its own scene started through `launchChild` with `socialOverlayParams` (`ER:1229-1320`, `SO:27-29`). `mountPcMonitor` needs only `scene.container` and `scene.gameContainer` with a parent (`PM:396-398`) and moves `#minigame-close` into the bezel if it finds one (`PM:425-432`). Social overlays set `disableClose`, so the new scene must mount its own themed X on the bezel (`SO:79-88`). No social overlay uses the monitor today (callers: `text-file-minigame.js:96`, `container-minigame.js:798`, `password-minigame.js:750`), so this is plausible and unproven. The wallpaper comes from the scenario's `pcWallpaper` (`PM:418`).
- m6. The kit row. `AW/office_kits/episodes.json:684-695` has ca17 at tier S with `attack: false`. `KT:627` fails a tier S row that carries the layer 0 passage and `KT:654-661` requires its concept panel to equal the fragment's. Neither reads `variant`, so both pass if the row and panel stay as they are. The plan should say the row stays.
- m7. `mission.json` reads `"display_name": "Acceptable use: spot it"` and a description that starts "Sort everyday 'can I?' moments"; both come from the generator's e17 block and go stale. The plan lists only the minutes.
- m8. `kit_quiet` is set on the first write of the episode state (`S:733-738`) and released at the debrief (`S:753-760`). With play and the week ahead of the drill, the room is quiet for about five minutes longer. Harmless; say it.
- m9. `test/js/social-awareness-fragment-erb-parity.test.mjs:114` leaves every `_defend` folder out of its full-shell pass, and `test/js/social-awareness-rule-of-thumb.test.mjs:62-64` lists ca17 as a standalone defend-only shell. Neither fails; the full ca17 simply gets no full-shell coverage unless a test is added.
- m10. Section 5's descriptions of ca08 ("action cards placed on an hour's timeline") and ca16 ("timed replies") are out of date. ca16's board has no clock (`ca16_PLAN.md:25`).
- m11. Rubric projection of 32 is generous; 27 on this reading (table below).

## The R2 reviewer's open points

| Question | Finding |
|---|---|
| Does `defend_only()` assume a `_defend` id means defend-only? | Yes. It builds the id as `<full_id>_defend` (`GEN:889`) and hard-codes the variant, the three stages and the string stripping (M1). |
| Does the kit tier S test assume it? | No. `KT:652-663` compares the concept panel with the fragment and reads the row's tier, never the variant. It passes if the row stays tier S and the panel is unchanged (m6). |
| Do the course listings assume it? | Not in this repo. Nothing under `app/` or `lib/` reads `variant` or tests an id for `_defend`, and `mission.json` carries no variant. `AW/title_art.py:29-30` strips `_defend` only when the base name is in its key list; ca17 is listed under its full folder name (`:19`). Hacktivity's own listing code is in another repo and was not opened. |
| Does the validator? | Yes, both ways (B1). |
| Does `mountPcMonitor` work inside the kiosk overlay? | The scene is not inside it. Mounting should work from a social overlay with its own X; unproven (m5). |
| ca15 unchecked software | Present, defender side only: inbox item `e15_free_pdf_tool` ("PDFmangle Free ... one-click install", `ca15_shadow_it_defend/scenario.json.erb:303-311`) and the genuine reply at `:391`. Full shell adds a free rota app choice and three USB beats. No attacker's view of installed software. |
| ca19 unchecked software | Present, defender side only, at a different firm: the blocked-file Allow prompt (`ca19_malware_and_updates/scenario.json.erb:456`), the desktop save location (`:473-474`), a macro prompt and a consent prompt. ca19 has no attacker stage. |
| Overlap ruling | ca17 is the only one of the three where the player sees these habits from outside. Keep the converter, match ca15's wording (m4), and keep ca17's desktop-file moment even though ca19 has one: ca19's cost is a lost file, ca17's is a copied one. |

## Engine claims checked

| Claim | Result |
|---|---|
| `EM:36-37` stage ids and attack stages | Correct; `play` is in neither yet |
| `EM:233-234` defend-only drops attack stages | Correct |
| `EM:74-75` reserved state keys | Correct; `practice` is not yet in the list |
| `EM:52` defend prefix is built from the id alone | Correct, so the prefix and `resultGlobal` survive a variant change |
| `V:27` defend-only stage list | Correct |
| `V:281-282` "only runs one way" | Wrong (B1); `V:283-284` |
| `V:39-42`, `V:265-277` stage order whitelist | Correct; `stage_orders` returns a fixed list and `brief play flip defend debrief` is not in it |
| `ER:1294-1312` drill, concern, privacy chain | Correct (now `ER:1294-1320`) |
| `GEN:596`, `GEN:987` | Correct |
| `PM:395` | Correct |
| Trailer "changes none of them" | Wrong for the takes (M3); correct for Nilesh's welcome line (`scenarios/ca17_acceptable_use_defend/ink/nilesh_solanki.ink:24`), the card bank, `drawCount` 9 and the six inbox items |

## Rubric (projected, out of 3)

| | R2 claim | R2 as written | R3 plan | Evidence |
|---|---|---|---|---|
| F1 hook | 3 | 3 | 3 | A goal and a screen to click inside two minutes |
| F2 challenge | 2 | 1 | 2 | R2: five plain choices, one hold stops everything (M5). R3: two routes, no single hold stops both, a second Run with a slip |
| F3 agency | 3 | 2 | 3 | R2: the lock does nothing (M2). R3: all five calls change a visit; the rummage list varies |
| F4 characters | 1 | 1 | 1 | Staff by role; one exchange with Nilesh |
| F5 pace | 2 | 2 | 2 | 15 minutes, three screen sections |
| F6 replay | 2 | 1 | 2 | R2: one more go, same answer. R3: Run as often as wanted, with a reason to |
| O1 goal and method | 3 | 3 | 3 | The player takes the file and sees what each open thing gave |
| O2 reasoning | 3 | 3 | 3 | Each click says why it was open |
| O3 transfer | 3 | 2 | 3 | R2: the lock is untested, protection is arguably IT's. R3: each of the five has a visit it stops |
| O4 tone | 2 | 2 | 2 | Habits with reasons, nobody named |
| A1 accuracy | 2 | 2 | 2 | Timeline slip (m1), protection wording (m2); practitioner read still owed |
| A2 safe takeaway | 3 | 3 | 3 | Pattern level; looking and copying only |
| P1 practice | 3 | 2 | 2 | Applied unprompted and both outcomes seen, but on the desk just shown, so not a new situation |
| Total | 32 | 27 | 31 | Release bar 26, no zero |

Scores are projections from a plan. Nothing here was played.

## Cross-plan notes for the orchestrator

- `ca08_PLAN.md:83` describes ca17 as cards and slots. Under the R3 ca17 plan the true sentence is: ca17's defend half is a combination puzzle (five calls set in any order, nothing happens until Run, two visits tested against the set); ca08 is turn by turn against a person. The shared element left is that both show an attacker's visit after the defender has chosen; ca08 replays the player's own hour from one response, ca17 runs two fixed visits against five settings.
- ca11's plan writes the play block without the optional mark on `landedGlobal` (`ca11_PLAN.md:88`); ca16 writes it optional (`ca16_PLAN.md:81`). The ruling (required only when `play` precedes `flip`) should be in the shared spec. ca17 has `play` before `flip`, so it declares one.
- ca17 uses the same stage order as ca11 and ca08 (`brief play flip defend debrief`). It still registers it for its own id, and needs the id exception in B1, which no other episode needs.
- Not opened: Hacktivity's course listing code; `docs/video/takes_ca17.md`; Fatima's `ca17_react` knot; S14 and S20 beyond their one-line situations.
