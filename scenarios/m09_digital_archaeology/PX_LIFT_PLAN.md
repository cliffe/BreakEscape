# m09 Digital Archaeology: PX lift plan (PARTIAL, handover at context limit)

Status: complete. Part 1, then part 2 (supersedes sections 1-5 where they differ), then part 3 at the end (exact inserts, routes, tests, sizes, slice order; supersedes part 2 where they differ). Written 22 Dec by the opus55 planner from the PX grading page, PX_REVIEW_R6, the post-land legs on #461 and #472, STORY_FACTS.md, CONTRACT.md hub 13 and the four skills. The scenario body and the ink were **not** read, so this file has no exact before/after text, no erb or ink line numbers, no route or test lists yet. Part 2 (a fresh planner) adds those; see "Handover" at the end. No codes appear here.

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

---

# Part 3 (22 Dec, third planner): exact inserts, routes, tests, sizes, order

Part 3 supersedes part 2 where they differ. Line numbers are `scenario.json.erb` on `design/m09-lift` at b10e51199d (body read from 1578 on; header not read). Decisions taken by the orchestrator and not reopened here: row 1 (T4) is an engine bug for the engine stream; W plus R5 is the row-5 slice; the fixed card lock on `server_closet` stands, subject to P3, with part 2's fallback. All new player-facing lines below are drafts for **npc-dialog-review at build time**, then TTS.

## P3.1 What part 3 changed in part 2's design, and why

1. **A room once opened stays open.** Unlock is per room and there is no relock action (P2.2 item 3). Most players who leave Tran wiping still swipe into the closet after the clone, before the Recruiter's call, so by the race the door is already open. Part 2's reader text "LOCKED FROM INSIDE" would then contradict a door that opens. Fix: a new latch `server_closet_entered` (set on first entry), and the lock beat (Tran's move, the reader's locked text) runs only while it is false. A player who was already in gets Tran's line and the wipe lighting, not a false lock.
2. **Tran's line is a bark, never a chat, and it may play during the race.** A bark does not stop the clock (P2.2 item 4 rules out chats only), and push-back during the race is what row 5 wants. Off-room barks already work for this case: a person NPC in another room than the `room_entered` room is not a presence fire and shows as an off-room toast (`npc-manager.js:3232-3239`, `:3404-3416`). P1 proves it live.
3. **Tran's line no longer claims the door is locked** (so it holds for both groups in item 1) and no longer says who warned him (the Recruiter route is not read; "your friend on the phone" could be wrong on the buy route).
4. **The rack's race variant goes last, not first.** `test/js/m09-s4-wipe-race.test.mjs:142` pins `observationVariants[0]` to `beta_wiped`. The three conditions are disjoint, so order changes nothing in play.
5. **`stopOnArrival` dropped.** `patrolOverride` calls `goToAndStay` (`npc-manager.js:2785-2810`); the NPC stays on arrival with no extra field.
6. **Dillard's relay holds off during the race** (a person-chat would take seconds off the 120 s).
7. **P3 widened: the Victoria route.** `restricted_cage` opens for Victoria (`npcUnlockRequires` with `m03_victoria_fate` recruited, `:2174`) and `sorensen_hatch` hides on `cage_opened` (`:2125`), so a Victoria-route player may never clone `stacks_card` at the hatch. The physical card is then only on the cage Sorensen (`sorensen_stacks_card`, `:2204-2215`). If any route reaches the race with no `stacks_card` (clone or card) in hand, the closet lock strands the race: take part 2's fallback (no lock; reader, move and line only).

## P3.2 Exact inserts

### a. Closet lock (R5, option b): after `:1780` (`"door_sign": ...`) in `server_closet`

```json
      "_comment": "PX lift R5 (option b, probe P3): the closet takes Sorensen's stacks card (clone or card), the same card as the restricted cage. A lock belongs to the room; the closet has one door (west), so only that door is shut.",
      "locked": true,
      "lockType": "rfid",
      "requires": "stacks_card",
```

Same field order as `staff_passage` (`:1899-1902`) and `restricted_cage` (`:2170-2173`). No `npcUnlockRequires`. Card id `stacks_card` is Sorensen's (hatch `rfidCard` `:2089-2094`, cage keycard `:2204-2215`).

### b. Wipe lighting (W): `server_closet` lighting `:1779`

Before (end of the emitters object): `..., "server_rack": {"leds": 0.5}, "pc6": {"radius": 22, "intensity": 0.35}}},`
After: `..., "server_rack": {"leds": 0.5}, "pc6": {"radius": 22, "intensity": 0.35}, "beta_uplink_lead": [{"condition": "globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "color": "#ff4a3a", "radius": 12, "intensity": 0.6, "effect": "pulse", "above": true}, {"intensity": 0}]}},`

The lead only shows once `beta_wipe_started` is set (`revealOnGlobal`, `:1837`), so the glow cannot show early. One fallback entry replaces part 2's separate `beta_wiped` entry (same result).

### c. Wipe lighting (W): `salvage_cage` lighting `:2756`

Before: `"server_rack": {"color": "#ffb060", "radius": 56, "intensity": 0.8, "effect": "blink", "leds": 0.6, "ledColor": "#ffb060"},`
After: `"server_rack": [{"condition": "globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "color": "#ff4a3a", "radius": 56, "intensity": 0.8, "effect": "pulse", "leds": 0.9, "ledColor": "#ff4a3a"}, {"condition": "globalVars.beta_wiped", "intensity": 0, "leds": 0}, {"color": "#ffb060", "radius": 56, "intensity": 0.8, "effect": "blink", "leds": 0.6, "ledColor": "#ffb060"}],`

The last entry is today's entry, unchanged. Pulse, not blink or flicker, for the race (no photosensitivity clamp needed).

### d. Rack observation (W): `tomb_beta_rack` `:2776-2779`, appended as the third variant

Before (`:2778`): `{ "condition": "globalVars.beta_uplink_cut", "value": "The rack hums on, quieter. The uplink is out of it." }`
After:
```json
            { "condition": "globalVars.beta_uplink_cut", "value": "The rack hums on, quieter. The uplink is out of it." },
            { "condition": "globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "value": "Every drive light is racing. Someone outside is wiping it." }
```

### e. Closet reader (R5): new last object in `open_stacks`, after `hl_box` (`:1768` becomes `        },`)

```json
        {
          "_comment": "PX lift R5: the closet's card reader. Its text turns when Tran locks himself in (tran_closet_locked, only set while the player has never been in: server_closet_entered). Sprite: hq_badge_reader1 (assets/objects/hq_badge_reader1.png, lab_physical_pentest's badge_reader), no new art. Position: one tile in from the east door's north side; probe P2 checks it in a render.",
          "type": "notes",
          "id": "closet_reader",
          "name": "IT Closet Card Reader",
          "sprite": "hq_badge_reader1",
          "position": { "x": 18.6, "y": 1.3 },
          "takeable": false,
          "readable": true,
          "readDisplay": "gameDisplay",
          "addToNotes": false,
          "observations": "The IT closet's card reader. A red light.",
          "observationVariants": [
            { "condition": "globalVars.tran_closet_locked && globalVars.tran_outcome === 'left' && !globalVars.server_closet_entered", "value": "The reader shows a swipe from inside. Tran has locked himself in." }
          ],
          "text": "IT CLOSET. Contractor and director cards only.",
          "textVariants": [
            { "condition": "globalVars.tran_closet_locked && globalVars.tran_outcome === 'left' && !globalVars.server_closet_entered", "value": "LOCKED FROM INSIDE. Last card: J. TRAN, IT contractor." }
          ]
        }
```

Notes: `type: notes` with a `sprite` override follows `tape_side_console` (`:1863-1880`) and `hl_box` (`:1741-1742`). The sprite is loaded globally (`public/break_escape/js/core/game.js:1552`). Position: the stacks map is 20x10 tiles and the closet door sits at about tile y 2.5 on the east wall (`test/js/side-door-cut-real-rooms.test.mjs:36`, cutY -176 against the room's y -256); 18.6, 1.3 is a guess for the wall beside it, so P2 renders it and moves it if it sits on the door, the fire-alarm point or the item at (17.5, 0.94). "Director cards" is a role, not a name or a method: it points the player who meets a shut door at Sorensen's card, which they clone on the main route anyway. Drafts: tighten in npc-dialog-review.

### f. Dillard's relay (R5): after `:1725` on `archive_guard`, appended last (`:1725` becomes `            },`)

```json
            {
              "_comment": "PX lift R5 (P2.2 item 7): his line for a player who missed the walk-in (it fired with them in the closet; px/r7/m09L). Once, on entering the stacks. The knot sets archive_guard_warned, so a player who heard the walk-in never hears it twice. Not while the race runs: a chat would take seconds off the 120 s.",
              "eventPattern": "room_entered:open_stacks",
              "condition": "globalVars.tran_alerted && !globalVars.archive_guard_ko && !globalVars.archive_guard_warned && !(globalVars.beta_wipe_started && !globalVars.beta_uplink_cut && !globalVars.beta_wiped)",
              "onceOnly": true,
              "conversationMode": "person-chat",
              "targetKnot": "start"
            }
```

It sits after the catch-up `setVisible` mapping on the same event, so he is shown before he speaks.

### g. Tran's three mappings (R5): after `:1824` on `jesse_tran`, appended last (`:1824` gains a trailing comma)

```json
            { "_comment": "PX lift R5: latch the first entry. A room once opened stays open, so the lock beat below runs only for a player who has never been in.", "eventPattern": "room_entered:server_closet", "onceOnly": true, "setGlobal": { "server_closet_entered": true } },
            { "_comment": "PX lift R5: the Recruiter's call ends with Tran still wiping and the player never in: he walks to the door and locks himself in (the reader in the stacks shows it). Tile from probe P2; if no tile passes, drop patrolOverride and keep the setGlobal.", "eventPattern": "global_variable_changed:deck_choice_made", "condition": "value === true && globalVars.tran_outcome === 'left' && !globalVars.tran_hostile && !globalVars.server_closet_entered", "onceOnly": true, "patrolOverride": { "targetTile": { "x": 1.2, "y": 4.4 }, "speed": 60 }, "setGlobal": { "tran_closet_locked": true } },
            { "_comment": "PX lift R5: Tran through the wall, once, after the call. A bark (off-room toast, npc-manager.js presenceRoom), never a chat, so it may play during the race without costing time.", "eventPattern": "room_entered:open_stacks", "condition": "globalVars.deck_choice_made && globalVars.tran_outcome === 'left' && !globalVars.tran_hostile && !globalVars.beta_uplink_cut && !globalVars.beta_wiped", "onceOnly": true, "bark": "I know you're out there. Stay out of my closet. I'm working." }
```

Tran's line, tightened from part 2's draft (13 words, two claims that could be false) to 11 plain words in his contemptuous register, true on every route that reaches it. For npc-dialog-review.

Tile (1.2, 4.4): the closet is 5x6 tiles, west door mouth at about y 2.5, uplink lead at (1.9, 3.7), collision at (3.06, 2.12), props along y 5.4 and at the top-left. It is south of the mouth and off it, but within a tile of the lead, so P2 must check that a tap on the lead does not list Tran (the same fault room dressing R2 fixed for the console, `:1788`). Second candidate: back at his start (3.3, 3.5), i.e. no move.

### h. Dillard's ink: `ink/m09_archive_guard.ink`

- Insert at `:7` (blank line before `=== start ===`): `VAR archive_guard_warned = false` and a blank line.
- After `:11` (`#hostile:archive_guard`, stays above on purpose, puzzle chains R6 m1): `#set_global:archive_guard_warned:true`
- `:12` before: `Lyle Dillard: Dillard, Statewide Security. Stay where you are.`
  After (two lines):
  `Lyle Dillard: Statewide Security. The stacks are shut for the night.`
  `Lyle Dillard: Stay where you are. I won't ask twice.`
  He warns before he acts; plain, no metaphor. For npc-dialog-review. Recompile `m09_archive_guard.json`.

### i. Global defaults: `globalVariables`, end of the block `:3101`

Before: `    "tran_reels_told": false`
After:
```json
    "tran_reels_told": false,
    "tran_closet_locked": false,
    "server_closet_entered": false,
    "archive_guard_warned": false
```
None goes into `exportGlobals` (`test/js/m09-s0-wiring.test.mjs:27` checks the beta globals stay out; keep the new three out too).

## P3.3 Reader sprite

`public/break_escape/assets/objects/hq_badge_reader1.png` (key `hq_badge_reader1`, loaded at `game.js:1552`; used by `lab_physical_pentest`'s `badge_reader`). A small grey wall panel that suits an IT closet. Rejected: `lodge_reader_panel1.png` (brass lodge panel, Eldritch Hacker look). No new art.

## P3.4 Ink routes (`scripts/ink_runtime_check/m09_routes/`, run with `tools/run-ink-routes.sh`)

Existing routes to re-run (they drive the changed NPCs or the race globals): `r10_tran_letters_deal_talked`, `r11_tran_ko_no_deal_offered`, `r54_tran_ko_beta_globals_stay_false`, `r55_tran_stop_wipe_hostile`, `r56_tran_no_deal_hostile`, `r79_oc13_guard_sees_ko` (sets `tran_alerted`), `r58_hax_status_race_running`, `r59_hax_status_race_cut`, `r60_hax_status_race_missed`, `r61_debrief_named_race_cut`, `r62_debrief_taken_race_missed`. No existing route drives `m09_archive_guard.ink`. Tran's ink is unchanged; only his mappings are new.

New routes (the runner has `enter`, `event`, `set`, `talk`, `look`, `read`, `said`, `notSaid`, `expect`, `isHostile`; the builder confirms in `route.js` that `enter` fires `room_entered` mappings and `look`/`read` resolve variants):
- `r94_guard_relay_warns_once`: imports `m01_maya_ko`; set `tran_alerted`; enter `open_stacks`; said both Dillard lines; expect `archive_guard_warned` true and `isHostile archive_guard`; exit, enter again; notSaid. Then a second pass with `beta_wipe_started` true (race running): enter; notSaid.
- `r95_tran_locks_closet`: set `tran_outcome` left; set `deck_choice_made` true; read `closet_reader` says "LOCKED FROM INSIDE"; enter `open_stacks` says Tran's line once. Second pass: set `server_closet_entered` true first; read says "Contractor and director cards only"; Tran's line still says once.
- `r96_rack_race_variant`: set `beta_wipe_started`; look `tomb_beta_rack` says "Every drive light is racing"; set `beta_uplink_cut`; look says "quieter".

## P3.5 Tests (`grep -rn --exclude-dir=log` over `test/` and `test/js` for `archive_guard`, `server_closet`, `jesse_tran`, `beta_wipe_started`, `tomb_beta_rack`, `beta_uplink_lead`, `deck_choice_made`, "Stay where you are", and the new ids; run 22 Dec)

| File | Hit | Effect |
|---|---|---|
| `test/js/m09-s4-wipe-race.test.mjs` | `:114-116` lead reveal, `:141-142` rack `observationVariants[0]` is `beta_wiped` | Passes if the race variant goes last (P3.2 d). Run. |
| `test/js/m09-tran-wipe-signpost.test.mjs` | `:24` `tape_side_console` in `server_closet`, `:33` Tran's `npc_ko` mapping | Unchanged objects; run. |
| `test/js/m09-r6-mapping-shape.test.mjs` | `:60-62` the retired m18 `deck_choice_made` slot | Found by its `retired_2026_12_21` marker, so Tran's new mapping on the same pattern does not confuse it. Run. |
| `test/js/m09-s0-wiring.test.mjs` | `:19-27` beta globals not exported | Run. |
| `test/js/side-door-cut-real-rooms.test.mjs` | `:36` the closet's west door cut | Geometry, lock-blind; run. |
| `test/fixtures/combat_stats_golden.json` | `:2968` `archive_guard`, `:2995` `jesse_tran` | Combat fields unchanged; regenerate only if the check fails. |
| `test/js/fixtures/m01-m10-position-golden.json` | room positions | No new room or connection; no change. |
| `test/js/m09-office-delta`, `m09-shredder-optional`, `npc-hostile-sync-soon`, `phone-reopen-stale-exit` | render m09 or name a touched id in passing | Run. |

"Stay where you are" has no hit in tests. No hit for the new ids. New unit test (`test/js/m09-px-lift-r5.test.mjs`, plain node): the three Tran mappings and Dillard's relay are the last entries; the closet lock fields; the three defaults; the reader variant and the lock mapping both carry `!server_closet_entered`; the relay's race guard; the rack and lighting variants' conditions are disjoint. Add it to the harness copy list if it imports engine code (memory: js-test-harness-copy-list).

Also for the builder: validator 0 ERROR, lock/key diff (V9) shows only the new `server_closet` rfid edge, dungeon graph regenerated (own scenario only), `tools/check_mapping_index_drift.rb main`, ink compile.

## P3.6 Voiced lines (final)

3 new clips: Tran's bark (1), Dillard's two lines (2). 1 clip retired: Dillard's old line (move to `tmp/delete/`, tts-audio prune). Unvoiced text: the reader (text, observation, two variants) and the rack variant. HaX texts: none changed.

## P3.7 Size and risk

| Item | Size | Risk | Guard |
|---|---|---|---|
| W lighting (closet lead, salvage rack) | S | Low. Wrong-looking glow at worst. | Render both rooms mid-race and wiped. |
| W rack observation | S | Low. Test order (P3.1 item 4). | Append last; run s4 test. |
| R5 closet lock | M | **High.** A route that reaches the race with no `stacks_card` strands the race (Victoria route, P3.1 item 7). Also on `m01_maya_ko`, Tran's sighting and Dillard's walk-in move to the first post-clone entry, which can be mid-race (a forced chat costs race time; this was already possible for a player who first went in mid-race). | P3 on every route: hatch clone, Victoria route, Sorensen talked down (no physical card). Fallback: no lock. |
| R5 reader and `server_closet_entered` latch | S | Medium. If the latch misses an entry (reload in the closet before the call), the reader could say locked on an open door. | r95; P2 reload check. |
| R5 Tran's move | S | Medium. Tile blocks the door or the lead's tap. | P2; fallback: no move, keep the setGlobal. |
| R5 Tran's bark | S | Low to medium. Off-room toast not shown. | P1; fallback: drop the bark (reader carries the beat). |
| R5 Dillard relay and ink | S | Medium. If the m09L walk-in ran its knot unseen, `archive_guard_warned` is already true and the relay never fires. | P4 checks the global after the m09L sequence. |
| T4 | S to M | Engine, separate stream. | Not in this branch. |

Overall slice size M. No difficulty or timing change: the 120 s is untouched, the only new in-race beat is a bark, and the relay holds off during the race. VM flags untouched.

## P3.8 Slice order

1. **Probes** (one native Sonnet proof run, PROOF_BRIEF_RULES pasted): P1 off-room bark; P2 Tran tile, reader position, reload in the closet; P3 the `stacks_card` lock on every route that reaches the race (hatch clone, Victoria route, Sorensen talked down); P4 Dillard's global after the m09L sequence and Esc leaves him hostile. Each probe on a test copy or a temporary branch commit, never main.
2. **Slice A, W** (data only, Sonnet from this spec): P3.2 b, c, d. Validator, s4 test, render the closet and the salvage cage mid-race and wiped.
3. **Slice B, R5** (Sonnet from this spec): P3.2 a (only if P3 passed), e, f, g, h, i; new routes r94-r96; new unit test; re-run the listed routes and tests; mapping drift check; then npc-dialog-review on the three new lines and the reader text, then TTS (3 clips, 1 retired).
4. Build review (opus55 R1, Sonnet deltas), live proof of both main routes to the credits with real taps, PR with Stream: and Notify: PX.
5. **T4**: engine stream, own branch.

## P3.9 Left open

- The Victoria route's card availability was not read (the header and the hatch ink comments are hidden from this planner); P3 decides the lock.
- Who tips Tran off is not stated in his line, on purpose; if npc-dialog-review wants a reason, read the Recruiter's ink first.
- No HaX text needed changing; the header block (`:41-682`) was not read.
