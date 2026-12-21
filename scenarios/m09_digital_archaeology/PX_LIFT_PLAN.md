# m09 Digital Archaeology: PX lift plan (PARTIAL, handover at context limit)

Status: part 1 of 2, with part 2 appended at the end (it supersedes sections 1-5 where they differ; a short part 3 remains). Written 22 Dec by the opus55 planner from the PX grading page, PX_REVIEW_R6, the post-land legs on #461 and #472, STORY_FACTS.md, CONTRACT.md hub 13 and the four skills. The scenario body and the ink were **not** read, so this file has no exact before/after text, no erb or ink line numbers, no route or test lists yet. Part 2 (a fresh planner) adds those; see "Handover" at the end. No codes appear here.

Kind of game: SAFETYNET campaign mission. TV spy thriller, HaX the handler, ENTROPY the enemy, VM flags required and diegetic.

Target rows (grading page, `const M`, m09 row): 1 No repetition 3, 3 Agency 3, 5 Physical threat 3, 7 Progressing 3, C Coherence 3. Others: 2=4, 4=5, 6=4, 8=4, 9=4, 10=4, 11=4.

## 1. What still holds each row at 3

m09 has no section in `tmp/handover/px/LIFT_LIST.md` (only a pointer line). The causes below come from PX_REVIEW_R6 (the scores' source) checked against the grading note, which says MI2's #393 closed M1 and every R6 item except m2, m-N1, t4, t-N5 and the t9 header check, #461 closed m2's sound half, and #472 closed m-N1. No PX regrade has run since #393. So each row splits into "stale, re-score owed" and "real, needs design".

| Row | R6 cause (PX_REVIEW_R6.md) | Closed since | Real remainder (design level) |
|---|---|---|---|
| 1 | HaX repeats in her own thread: m3 stamp/print, m4 three field-guide offers, m5 hand match x3, m6 stale "afterwards", m7 notice state x3, t6 | #393 (all), unproven by a PX regrade | The legacy box still goes by HaX text twice in about 25 s: "That box behind her is the last of the night. The legacy files." then "The shredder just took a full box. The legacy files." (postland461 RESULT.md:16-18). Same medium, same fact. |
| 3 | M1 notice sent with no cost; m8 Tran's reels; m9 Alpha tapes; m14; m16 sale never quoted back | #393 (M1 proven by MI2 proof B; m8, m9, m14, m16 by O-calls) | The legacy box trade. By design (CONTRACT hub 13) holding Nightshade's file starts the legacy clock and the talk-down needs the file, so taking the file costs the box. The player is not shown that cost when they open the plan cabinet; the only warning is a HaX text ("Open that cabinet and she'll feed the box while your back's turned.") that R6 m1 saw arrive late. A choice whose cost is a text in another thread reads as a trick, not a decision. |
| 5 | Sorensen at the feed is the only hostile presence; box loss arrives as a HaX text in the room; the race has no push-back | #461: shredder sound plays in the cage with the bark (PARTIAL, not "in the room" as an act) | (a) Sorensen does not visibly act: the box goes on a HaX text plus a sound, never by her hand with a line of her own. (b) The 120 s Tomb Beta race shows only a HUD count; nothing in the closet or the salvage cage shows Tesseract wiping, and nothing on the route pushes back (R6 "Nothing on the race route pushes back"; walked race never judged). |
| 7 | Pile-up after the identity call; deck pointer after the deck is settled (m6) | #393 (notice unlock moved after the race, m6 reworded) | Unproven. Likely stale. Needs one PX route after #393. |
| C | m13 Netherton on the plane after "can't reach him"; m15 four agents / Arakawa; m10 two loose-end lists; U1 race "neither" status; U2 Coyote's course; U4 Torres | #393 (m10, m13, m15, U1-U4 per grading note) | Unproven. Plus the legacy box: the debrief and credits treat the box as lost, saved or not, while the player may never have known it was at stake (ties to row 3). |

Conclusion for the orchestrator: rows 7 and C, and most of row 1, look stale. The real design gaps are the legacy box (rows 1, 3, 5, C) and the race's empty world (row 5). Ask PX for a regrade leg on main before building anything for rows 7 and C.

## 2. Proposed changes (no exact text yet)

Ordered by rows lifted. Sizes are estimates until part 2 reads the files.

### L1. Sorensen tips the legacy box herself, in the room (rows 5, 1, 3, C). Size M.

What the player sees: when `legacy_clock_run` sets with the player in `restricted_cage`, Sorensen (cage NPC) says one short voiced bark as she lifts the box into the feed, the existing `shredder_run` sound plays, and HaX's text that follows states only the cost (R6 m2's "Eleven names." idea), not the event. If the player is elsewhere, the existing HaX text stays, so the "not in the room" case still reads (R6 / postland461's untested half).
Why it lifts: the antagonist's act happens in front of the player (row 5); the same fact stops being texted twice (row 1); the cost is seen where it happens (row 3; row C because the debrief's "lost" line now matches what was seen).
Friction: none added; one bark.
Part 2 must: find the cage NPC's bark field or a conversation-closed/global mapping that can fire an NPC bark (spoken line in the scenario file, not engine text); keep the room check (the bark only in `restricted_cage`, the text arm only outside it, two disjoint mappings appended last); keep the pre-bark "That box behind her..." or cut it, and say which. Voiced lines: 1 new (Sorensen), 1 to 2 HaX texts changed (unvoiced).

### L2. Show the box-for-file trade at the cabinet (rows 3, 7, C). Size S to M.

What the player sees: on first interacting with the plan cabinet (before the print lock opens it), one plain line states the cost, from the source that would know it. Options for part 2 to choose between: (a) Sorensen at the feed, a voiced bark keyed on the cabinet interaction ("Open that and I finish the box." or similar, under 12 words, her aim served, menace not lecture); (b) the cabinet's lockedHint / observation text. Recommend (a), because it is the antagonist acting and it is in the room; (b) is the fallback if no bark hook fires on an object interaction while the cabinet is still locked. HaX's existing cabinet warning text is then cut or held behind `skipIfGlobal` so the fact is told once.
Why: the cost is stated on the choice (line-patterns, "Costs are stated on the choice"); keeps CONTRACT hub 13's design intact.
Friction: none; it removes a text.
Do not: give any code or how the print lock opens.

### L3. Tesseract's wipe visible in the world during the race (rows 5, 11, 7). Size M.

What the player sees: after [Understood.], the server closet's lead area and the salvage cage's Tomb Beta rack show the wipe: existing rack/printout variants already switch on a miss (STORY_FACTS beat 7b: "the rack goes dark, the mirror printout reads LINK LOST"). Part 2 checks whether a mid-race state can reuse those variants (a printout or console reading that the wipe is running) with no new art. Optionally one in-room push-back: Dillard's patrol or Tran (if refused) already sit on the route; confirm they are placed to cross the walked route, without changing the 120 s or any timing.
Why: the antagonist acts on screens in the room, not only on the HUD.
Friction: none if read-only; no difficulty change (no timing change from AI play).
Owner ask if art is needed: a "wiping" screen frame for the Tomb Beta rack.

### L4. Re-score legs, no build (rows 7, C, 1). Size S.

One PX leg on main after #393 that plays the identity call, the notice, the race (walked) and the debrief on the buy route, checking R6 m6, m7, m10, m13, m15 and M1's pile-up. If they pass, rows 7 and C go to 4 without design work.

## 3. Build slices (provisional)

1. L4 regrade leg first (PX, native Sonnet). Its result decides whether rows 7 and C need anything.
2. Slice A (scenario + Sorensen cage ink or bark data): L1 and L2 together, as both touch the cage, the legacy clock and HaX's legacy texts. New mappings go last. Sonnet builder from an Opus-written exact-text spec.
3. Slice B: L3, after part 2 confirms what the rack, printout and console variants can show mid-race.

## 4. Owner calls

- L3 art: only if no existing variant can show the wipe mid-race. Recommendation: reuse existing states; ask for art only if the reuse reads badly in a proof.
- None of L1 or L2 needs the owner (m04-onward rule: take the recommended call).

## 5. Voiced lines (estimate)

L1: 1 (Sorensen). L2 option (a): 1 (Sorensen). L3: 0. Total about 2 new voiced lines, plus 1 to 3 unvoiced HaX text edits.

## Handover (what part 2 must do)

Done: read the LTH brief, AGENT_RULES_1212, mission-story-review SKILL and line-patterns, mission-puzzle-chains SKILL, scenario-design-review SKILL, AGENTS.md sections, PX_REVIEW_R6, postland461 and postland472 RESULT, STORY_FACTS, CONTRACT hub 13 grep.

Not done:
1. mission-room-dressing SKILL not read (needed only if L3 moves an NPC or prop).
2. SCENARIO_DESIGN_REVIEW_R5 and NPC_DIALOG_REVIEW_R5 only outlined (R5 design: 0 blockers, 0 majors, 1 minor); not read in full.
3. The R7 legs (`tmp/handover/m09_dialogue/px/r7/`) and MI1's held R7 PR list are unread; the grading note says MI1 holds one PR for the R7 list. Check with the orchestrator that L1-L3 do not collide with it.
4. Scenario body (`tools/scenario_grep.rb` first; Read with offset >= 683 only): find the `legacy_clock_run` setters and the cabinet/exit triggers (R6 cites erb:281-291 and erb:577 at the time; lines drift), the cage NPC's bark options, the HaX legacy texts, the rack/printout/console variants, Dillard's and Tran's placement on the race route.
5. Ink: `ink/m09_sorensen_cage.ink` (whole), `ink/m09_phone_agent0x99.ink` around the legacy texts and `tesseract_call`.
6. For each change: exact before/after text, file and line, routes in `scripts/ink_runtime_check/m09_routes/` to update, tests in `test/` and `test/js` (grep with --exclude-dir=log for `m09`, `legacy_clock_run`, `legacy_files`, the edited strings), risk, final size.
7. Confirm with PX whether its regrade after #393 has run, since rows 7 and C may already be 4.

---

# Part 2 (22 Dec, second planner; stopped at the context limit, see "Part 3 handover")

Part 2 supersedes sections 1 to 5 above wherever they differ. Inputs added: PX's 22 Dec regrade (via the orchestrator), `tmp/handover/px/LIFT_LIST.md` m09 section (:128-148), `LTH_DESIGN_ITERATION_BRIEF.md:25-63`, `NEW_FEATURES_DIGEST.md`, the orchestrator's 22 Dec correction on A24, the scenario body (Read from 1560 on), and the ink of Tran, Dillard, the Recruiter, HaX (`status`, `deck_resume`, `identity_scene`) and the Sorensen hatch/door bins. No code, password or flag value is written here.

## P2.1 Re-rank after PX's 22 Dec regrade

| Row | Now | Owes | Plan item |
|---|---|---|---|
| 1 No repetition | 4 | S: stale objective toasts repeat on the brisk route (t4) | T4 (engine probe and fix, not scenario) |
| 3 Agency | 4 | nothing | none |
| 5 Physical threat | 3 | M: the one real row | R5 (Tran locks the closet, Dillard warns) plus W (the wipe seen in the room) |
| 7, C | 3 | PX checks on the next leg, not asks | none |

Dropped: L1 (Sorensen tips the box) and L2 (cabinet cost). Both aimed at rows 1, 3 and C, which PX now scores 4 or owes nothing; #461 already plays the shredder bark and sound in the cage. L4 dropped: the regrade has happened.

Choice between PX's row-5 proposal and L3: combine. PX's Tran-and-Dillard beat gives the antagonist side a visible act and a warning; L3 (renamed W) is data-only lighting and observation text that shows Tesseract's wipe running in the two rooms the race touches. W costs no lines, no time and no new step, so it rides in the same slice.

## P2.2 What the engine allows (checked, with pointers)

These decide how PX's proposal is built.

1. **No runtime ops-log row.** A24 rows come only from the player's own swipes and sign-ins, plus `seedRows` that must end at or before `gameClock.start` (`docs/ACCESS_AND_NETWORKS.md:957-990`). Only `scenarios/test_ops_*` and `demo_ops_*` may declare `logSources` (same doc, "Known limits"). An engine action for an authored row has been asked for (orchestrator, 22 Dec). So the ops-log line is optional and later; the build shows Tran's lock through a reader object whose text changes on a global.
2. **No gate on the closet door.** A12 gates take north and south doors only (digest :31); the closet joins the open stacks by its west door (`scenario.json.erb:1783-1785`).
3. **No relock action.** `apply-actions.js` has `unlock_door` (:225, :528) and no lock action; no lock field switches on a global (`game.rb`, schema and `doors.js` grepped for lockOnGlobal/lockedWhen/relock: no hits). The closet has no lock today (`scenario.json.erb:1776-1785`), so PX's "existing lockpick or cloner route" into it does not exist yet.
4. **The race timer runs through chats** (`scenario.json.erb:2949`, "no waitUntilIdle"), so any forced person-chat during the race takes seconds off the player's 120 s. That is a timing change and is ruled out: race-time beats must be non-blocking (observation text, lighting, a bark) or must fire before the race.
5. **Lighting emitter variants re-resolve every 250 ms** (`lighting.js:143-144`), keyed by object id or texture prefix, first matching `condition` wins (`lighting.js:20-36`), effects `blink|pulse|breathe`, `leds`, `ledColor`. m09 already uses a conditioned emitter (`m09_degausser`, `scenario.json.erb:1779`).
6. **Dillard's walk-in exists on every route, not only m01_maya_ko.** His mapping (`scenario.json.erb:1712-1719`) fires on `tran_alerted` with no route check; only Tran's sighting (`:1815-1818`, `requireGlobal: m01_maya_ko`) sets it today. Anything else that sets `tran_alerted` brings Dillard in, hostile, on any route. Do not set it from the new beat.
7. **Dillard's line was never seen in m09L.** PX saw him visible and hostile at the closet doorway with no line (`px/r7/m09L/RESULT.md:51-56`): `tran_alerted` was set while the player was in the closet, and the catch-up mapping (`:1720-1725`) only re-shows him. His knot (`ink/m09_archive_guard.ink:8-14`) has one line with `#hostile` above it (kept above on purpose, puzzle chains R6 m1).

## P2.3 Changes

### R5. Tran locks the closet on the Recruiter's call; Dillard warns (row 5, 3 to 4). Size M.

Trigger: `deck_choice_made` becomes true (the Recruiter's call ends; set in `ink/m09_phone_recruiter.ink:182, 194, 227, 238` and `m09_phone_agent0x99.ink:456`). Condition: `tran_outcome === 'left' && !tran_hostile`.

What the player sees:
- **Tran moves.** A `patrolOverride` (Tran has no needs, so allowed) takes him from (3.3, 3.5) to a tile inside the closet beside the west door, clear of its mouth, `stopOnArrival`. Room dressing R2 moved him off the door mouth so taps did not list him with the console (`:1788`); the new tile must keep that and must not block the door (probe P2).
- **A closet reader** (new object in `open_stacks`, beside the east door, sprite from an existing card-reader prop, no new art). `text` before: "IT -- AUTHORISED CONTRACTORS. Card reader." `textVariants` on `globalVars.tran_closet_locked`: "LOCKED FROM INSIDE. Last card: J. TRAN (IT contractor)." Observation variant: "The reader's light has gone red. Someone inside just locked it."
- **One plain line**, Tran, heard through the door: a once-only bark if probe P1 finds a bark path that plays in the next room; else a one-line person-chat the first time the player enters `open_stacks` or the closet with `tran_closet_locked` set and before `beta_wipe_started`. Proposed line: "Jesse Tran: Your friend on the phone says you're coming. Door's locked. Go home." (13 words, plain, his voice.) Not voiced yet; 1 new voiced line.
- **The door refusing the player.** Needs a lock that switches on a global, which does not exist (P2.2 item 3). Two ways; recommended (b):
  (a) an engine relock action plus server support (size L, outside m09), or
  (b) a static rfid lock on `server_closet` from the start that admits the card the player already clones at the hatch (`stacks_card_cloned`), so the "lost minute" is one swipe on the existing cloner route. Cost: the closet is shut to a player who has not cloned the card yet. Before the clone the closet only offers Tran's banter (the talk-down needs the letters from the same hatch), but on m01_maya_ko it also moves Tran's sighting and Dillard's call later. Builder must run the validator lock/key diff (V9) and the dungeon graph, and grep tests for `server_closet`.
  m09 is m04-onward, so I take (b) if probe P3 shows the cloned card opens an rfid room and the race route stays one swipe; otherwise ship R5 without the refusal (reader text, Tran's move and line) and list (a) for the engine queue.
- **Dillard warns before he acts.** `ink/m09_archive_guard.ink:12` before: "Lyle Dillard: Dillard, Statewide Security. Stay where you are." After (tag stays above): "Lyle Dillard: Dillard, Statewide Security. The stacks are shut for the night." / "Lyle Dillard: Step away from that door and stay where you are." Plus a relay mapping on `archive_guard`, appended last: `room_entered:open_stacks`, condition `globalVars.tran_alerted && !globalVars.archive_guard_ko && !globalVars.archive_guard_warned`, `conversationMode: person-chat`, `targetKnot: start`, `onceOnly`; the knot sets `#set_global:archive_guard_warned:true` (new global, default false). Two voiced lines replace one (2 new clips; delete the old clip by moving it to tmp/delete).

Friction: one swipe (option b) and one line. No new step, no timer change, VM flags untouched.

### W. The wipe seen in the room (rows 5 and 11). Size S. Data only.

- `server_closet` lighting (`:1779`), add an emitter keyed `beta_uplink_lead`: variants `[{condition: beta_wipe_started && !beta_uplink_cut && !beta_wiped, color "#ff4a3a", effect "pulse", radius 12, intensity 0.6, above true}, {condition: beta_wiped, intensity 0}, {intensity 0}]`.
- `salvage_cage` lighting (`:2756`), `server_rack` becomes a variant list: race running → `{color "#ff4a3a", effect "pulse", leds 0.9, ledColor "#ff4a3a"}`; `beta_wiped` → `{intensity 0, leds 0}`; else the current amber entry unchanged.
- `tomb_beta_rack` (`:2776-2779`), add a first variant for the race: "Every drive light is racing. Someone outside is wiping it." (No re-tell: HaX's status says where the lead is, this says what the rack is doing.)
Friction: none. 0 voiced lines.

### T4. Stale toasts repeat on the brisk route (row 1, owed S). Engine, not scenario.

Evidence: `px/r7/m09M/RESULT.md:29-43` ("Get into the tape room" at 06:41 and 06:47, the task done at 06:23; "New Objective: Take Tomb Beta's Server" at 06:29 and 06:37). Likely cause: the glimpse replay in `notifications.js:441-475`: a toast released after a panel closes and covered by the next viewer within 0.3 s is pulled back and replayed once. #491 (toast hold during clocks) does not touch this path. Plan: probe on main with a test scenario (release a held Task Complete, open a viewer within 0.3 s, close it, count toasts); if it repeats, fix in the engine with a unit test in `test/js` (bin/test-js or plain node per file), owner the engine stream, not MI1. The doubled "New Objective" needs its own check (a second unlock of the same aim). Not a scenario edit.

## P2.4 Probes (before build)

- P1: does a scenario-authored NPC bark play to a player in the next room (the #461 shredder bark path; its mapping sits in the header block at `scenario.json.erb:581`, read it via scenario_grep only)?
- P2: Tran's override tile in the closet: reachable, off the door mouth, the door still passable, taps on the console do not list him.
- P3: an rfid `server_closet` lock admits the hatch clone in m09 (A3 is unproven in this mission's rooms; `test_clone_left_card` is the reference).
- P4: Dillard's relay mapping opens his line once on room entry, and an Esc on it still leaves him hostile.

## P2.5 New features considered

| Family | m09 uses now | Could use | Rows | Chosen |
|---|---|---|---|---|
| Office life | Motion-lit rooms (`open_stacks`, `staff_passage`); no needs NPCs, no chatter | Dillard's warning as a once-only exchange; staff routines | 5, 7 | Not now. Dillard is a story NPC on a mapping; a plain relay line does the job with less machinery. m09's night archive has almost no staff. |
| Physical security devices | rfid staff passage (`:1899-1902`), card clone at the hatch, keypads | Closet reader and an rfid closet lock on the clone route (A2, A3); gate (A12) | 5 | Reader text plus option (b) lock. Gate ruled out (west door). Plants (A16, A17) add steps for no lift: out. |
| Threat that acts | Shredder bark (#461), Tesseract's timer with lighting dip | Tran locks the closet; Dillard warns; the wipe pulses on the lead and rack; ops-log row (A24) | 5, 11 | R5 and W. The ops-log row waits for the engine action (orchestrator, 22 Dec). |

## P2.6 Owner calls

None. m09 is m04-onward: I took the recommended calls myself (combine PX's row 5 with L3; closet lock option (b) if P3 passes; drop L1, L2, L4). No new art (the reader reuses an existing prop).

## P2.7 Build slices (in order)

1. Probes P1 to P4 (one native Sonnet proof run).
2. Slice A, data only: W. Validator, lighting render of the closet and the salvage cage, mid-race and wiped.
3. Slice B: R5 (scenario objects and mappings, Tran knot or bark, Dillard ink, the closet lock if P3 passes). New eventMappings go last on `jesse_tran` and `archive_guard`; run `tools/check_mapping_index_drift.rb main`. npc-dialog-review on the three new lines, then TTS (3 clips).
4. T4 engine fix, separate branch and owner.

Risks: the closet lock moves Tran's sighting later on m01_maya_ko; a Tran tile that blocks the door could strand the race (P2); a bark that does not play through the wall would leave the lock silent (P1 fallback is a short chat before the race only).

## Part 3 handover (not done)

1. HaX texts and phone mappings live in lines 41-682 (the hidden header region): exact before/after for any HaX text was not taken. None is needed for R5, W or T4 unless P1 needs the #461 bark mapping as a template.
2. Exact `scenario.json.erb` insert lines for the reader object (open_stacks objects start `:1730`), Tran's new mapping (after `:1824`), Dillard's relay (after `:1725`), the closet lock fields (`:1776-1785`), and the default for `archive_guard_warned` and `tran_closet_locked` in `globalVariables` (from `:2963`).
3. The reader sprite id (pick an existing card-reader prop from m09's or the lab's assets).
4. m09 ink routes (`scripts/ink_runtime_check/m09_routes/`) and `test/`, `test/js` grep for `archive_guard`, `server_closet`, `jesse_tran`, `beta_wipe_started` and Dillard's old line: not run.
5. Final sizes after the probes; voiced-line count stands at 3 (Tran 1, Dillard 2).
