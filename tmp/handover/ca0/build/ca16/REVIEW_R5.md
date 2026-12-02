# ca16 build plan: review R5 (final)

Reviewer read the delta `bebece9cc..23e6637da` (PLAN.md), REVIEW_R4.md, PEN01_NOTES.md and the CA rubric (main checkout, tmp/handover/ac0/CA_FUN_USP_RUBRIC.md; the worktree has no copy), and checked the engine code named below in this worktree. No server was started and no database command was run.

Ink: the four scratch inks in /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16r5/ compile with bin/inklecate, no errors or warnings, and the output is byte-identical to the planner's JSON. Walking the compiled stories along the six routes (start at `start`, reopen re-enters `hub`, the lab_pp driver's rule) reaches every ink line in section 6; the barks (1, 2, 6, 19, 22) and pool lines (17, 18, 21, 26) come from scenario data. All 26 are reached. `exchangeLinesFromStory` on the R5 `ca16_cooler_talk` returns craig, sofia, craig, sofia, no null speaker.

Verdict up front: all three R4 Majors are fixed and the nine R4 minors are addressed. No Blocker, no Major. Five minors, each a wording or test-harness fix.

Counts: Blocker 0, Major 0, minor 5.

## Checks requested

1. **setGlobal and walkOut in one mapping (Ross list 2).** Holds. `_handleEventMapping` writes each setGlobal key and emits `global_variable_changed` synchronously (npc-manager.js:1807-1823), then starts the walk-out later in the same call (npc-manager.js:2006-2010). Guard 2 (Anjali 53) is scheduled from that emit, a few lines before `walkNPCOut` runs, so it counts from the start of the walk-out. Because list 2 is itself delayed, a chat held after the goodbye bark delays the walk-out and the guard together, as PLAN.md:128 says. The walk timeout runs on the wall clock (npc-walk.js:898), the same clock as the guard's setTimeout, so a walk-out is ended by its own 20 s timeout before guard 2 (26 s, which also waits for any open minigame) can cut it.
2. **whenPerceivable has a delay everywhere.** Holds: Ross intro 0 (20000), Craig W1 (1500), exchange ask (20000), fallback (30000), both re-asks (4000), Samira W1 (1500). The listener sends only `delayMs > 0` mappings to `_scheduleDelayedMapping` (npc-manager.js:865-870), and the perceivable check sits in its `fire` (npc-manager.js:967). The new Samira unit test is feasible: ask-cue.test.mjs:176-203 (`realRig`) already runs real scenario mappings through the real scheduler with fake timers and a stubbed `askCue.perceivable`; ca16's erb has no ERB tags, so it parses as JSON the same way. Perceivable does count an NPC seen through a doorway (minor 2). "You heard Samira say..." stays true in that case.
3. **Craig's re-asks.** Correct gating. Both re-asks re-check their condition when the delay ends, so once `ca16_craig_choice` leaves '' (an answer, or "gone" at 110 s) or `ca16_w2_live` goes false, they do nothing. While a chat is open they wait (npc-manager.js:967), so they never fire over the turn conversation. Only one can be pending per mapping (npc-manager.js:955). As a reminder after a reload it reads naturally. Repeated entries are the weak spot (minor 3).
4. **Guards.** Guard 2 counts from `ca16_ross_out`, guard 1 from placed: as planned. The held-chat claim is true as far as it goes. When the chat closes, the walk-in and guard 1 retry on 500 ms cycles, whichever wins: done is set, a hidden Ross gets a no-op walkOut, or a walking Ross has the walk-in cancelled and walks out (npc-walk.js:788-801). The sealed box goes at 54. 55 completes the task when all five were placed, and 57 skips it otherwise (`ca16_ross_leaving` never set). No panel names the goodbye. The 25 s threshold is wrong, though (minor 1).
5. **Samira's resume on w1_done.** Harmless. `control()` returns false at once when she is not suspended (npc-needs.js:1190-1191). If her W1 mapping is still pending when done is set, it fires later, re-reads `ca16_w1_live`, and does nothing, so it cannot suspend her after the resume.
6. **Truth table.** Spot-checked eight paths: did all; W1 only; skipped both; Looked up and never went next door; items in the bag at the cap; touched nothing; W2 list untouched with Sofia finding it; W2 Carry on at 30 s with the list on the copier ("left", 74, "still lying about": true). All the lines shown are true. The four reworded lines hold: the negative desk panel ("What happened to each thing", nothing claimed about a choice), the route and join cooler panels (the HR fact only, no Sofia quote; "'I can't say' is not a yes" is a maxim, not a quote), and `found` ("put it with Ross's handover", the same as her bark). The `""` montage options ("left lying about in the office") cover the desk, the floor and the training room. The desk panels are still an exact complement within `_seen`.
7. **Route driver.** The reopen-1 assertions match the compiled inks: r1 reopen gives line 3, r2 reopen Samira gives 25, r4 reopen Craig gives 16 (after `route` the hub falls through, `hub_quiet` already cleared). r1's notSaid 3 between line 4 and "See you" holds. Bark text sourcing is right: line 11 or 12 from `ca16_turn`'s first line by `heard_ca16_cooler_talk`. The r5 second pass holds: `npc_exchange_heard` with `ca16_craig_asked` true fails its condition. Two harness details remain open (minors 4, 5).
8. **Ink.** See the header: 26 of 26 reached, compile clean, identical output.
9. **Mappings and sync.** No `||` in any mapping condition; `||` appears only in the two conceptPanel conditions (PLAN.md:211-212). Anjali 8-79 is 72 rows and every cross-reference lands. Anjali has 8 mappings today and Ross, Craig, Samira and Sofia have no record in ca16 yet (erb:898 is the only one of the five), so every new mapping is last on its list. Sync stays delta-only: the new globals are scalars; the repeating mappings (10, 11, both re-asks) are not onceOnly and persist no trigger key; `ca16_in_op` is one boolean delta per crossing.
10. **Live proof.** PLAN.md:340 runs `ss -ltn | grep -E ':3461 '` first, falls back within 3400-3499 with the same check, and names all of 3000, 3001, 3006, 3017, 3018, 3025-3027, 3031, 3089, 3090, 3097, 3098, 3187, 3447, 3456, 3458 and 3459. Fresh games via new-game.sh only, no DB commands, no game-row edits.

## minor

1. **Guard 1 cuts the goodbye after a much shorter chat than 25 s (PLAN.md:127-128).** Guard 1 counts from placed, but a chat open at placed holds the walk-in until it closes (npc-manager.js:960-966). A chat closed at 18 s starts the walk-in at 18 s, and guard 1 fires at 25 s while Ross is still crossing (the plan's own 6-7 s with detours). So any chat held past about 15-18 s from placed ends the beat without the goodbye. The cap firing while the learner talks to Samira or Craig is a likely way in. Outcomes stay true, so this is not a correctness problem, but the plan states the wrong threshold and loses owner-question-6 content more often than it says.
   Fix: split guard 1. Ross list 0 also sets `ca16_ross_walking` true when it fires. Guard 1a: `global_variable_changed:ca16_w1_placed`, `value === true && !ca16_ross_walking && !ca16_w1_done`, delay 25000 (the walk-in never started, e.g. the learner stepped next door in the 1.5 s). Guard 1b: `global_variable_changed:ca16_ross_walking`, `value === true && !ca16_ross_leaving && !ca16_w1_done`, delay 23500 (20 s walk timeout plus margin, counted from the real start). Append both after 79 (or, since the branch is unmerged, replace 52 and add one row). Reword PLAN.md:128 to "a chat held at any point delays the guard with the walk it covers". Live step e keeps the held-chat check.
2. **Samira is perceivable through the doorway, so live step c's "step out within 1.5 s" check can fail as written (PLAN.md:228, 343).** `askPerceivable` passes when the NPC is on camera, whatever the room (ask-cue.js:74-79; `onCamera` from the camera's worldView, npc-world-bubbles.js:816-838). A learner standing just inside the training room's east door can have Samira's desk on screen, so her mapping fires and sets `ca16_saw_samira_call`. Her line then goes to a named toast, not a bubble, because the rooms differ (npc-barks.js:27-31), and the toast stays up while her voice plays (npc-barks.js:775). The learner reads and hears "Sorry, I need to take this.", so "You heard Samira say she needed to take a call" is still true. No logic change is needed.
   Fix: in step c, have the tester walk from the doorway to the kiosk (well off camera) inside the 1.5 s before asserting the flag stays false. Add one run standing in the doorway: assert that the flag is true only together with her line shown in a toast. In the truth table, reword the row to "Samira never on screen or in the learner's room while W1 is live".
3. **The re-asks repeat on every re-entry (PLAN.md:151).** Each crossing back into the open plan while Craig is unanswered brings his bark, the ask toast and the "!" again. The fallback version is a 20-word line. One re-ask after a reload reads as a reminder. A learner who walks the list next door and back (the plan expects this, PLAN.md:346) hears it twice more, which reads as nagging.
   Fix: give each re-ask `maxTriggers: 1` (npc-manager.js:1510 reads it; the trigger is persisted, one fixed key each, so a reload does not re-arm it). One reminder per variant is enough. Live step d's "he asks again after about 4 s, once" then also holds for a second re-entry.
4. **The exchange step cannot `await import()` inside route.js's loop as it stands (PLAN.md:321).** route.js is CommonJS and runs its steps in a synchronous top-level `for` (lab_pp_routes/route.js:70). CommonJS has no top-level await, and a bare `import()` there returns a promise the step would not wait for.
   Fix: load the module once before the loop, inside an async main: `(async () => { const { exchangeLinesFromStory } = await import(pathToFileURL(...).href); for (const step of route.steps) { ... } })();`, and exit non-zero on failures from inside it. Node here is v22.23.4. `require()` of the file would fail, because it is a `.js` ES module in a package with no `"type": "module"`, so keep `import()`.
5. **The `bark` step says "that NPC's mapping for the event", but Craig has five mappings on `room_entered:open_plan` (PLAN.md:319).** These are the W1 bark, the thirst set, the fallback and the two re-asks. The engine fires every listener on the event (npc-manager.js:865-873), so the driver must too.
   Fix: evaluate every mapping on that NPC and event in index order. Apply the setGlobal of each that holds, in order, so a later term sees an earlier write, as the synchronous emits do. Record every bark. Fail unless exactly one bark mapping held, or the count given by an optional `"count"` field. In r2 and r5 that is exactly one (checked: with r5's globals only the fallback holds; the W1 bark, both re-asks and the thirst mapping fail or carry no bark).

## R4 findings: status

| R4 finding | Status | Evidence |
|---|---|---|
| M1 whenPerceivable needs delayMs | Fixed | every whenPerceivable mapping carries a delay (check 2); rule stated at PLAN.md:75; driver fails a mapping without one (PLAN.md:319); unit test and live step c (PLAN.md:336, 343) |
| M2 Sofia attribution | Fixed | cooler panels state the HR fact only (PLAN.md:214); claims check says so (PLAN.md:216) |
| M3 port check | Fixed | PLAN.md:340 (check 10) |
| minor 1 cleared before placed | Fixed | PLAN.md:90 |
| minor 2 three claims | Fixed | `""` options, "what happened to each thing", "put it with Ross's handover" (PLAN.md:195-215) |
| minor 3 stranded items | Fixed | training_room removals in 54 and 72 |
| minor 4 Craig asks twice | Fixed | `ca16_craig_asked` on both first asks (PLAN.md:149-150) |
| minor 5 Ross repeats | Fixed | `hub_quiet` before `-> hub`; confirmed in the compiled story |
| minor 6 route driver | Fixed, two details left | minors 4 and 5 above |
| minor 7 reload room | Fixed | step d rewritten (PLAN.md:344) |
| minor 8 guards and chats | Fixed in part | guard 2 moved to `ca16_ross_out`; guard 1's threshold is minor 1 |
| minor 9 Samira suspended | Fixed | PLAN.md:163 |

## Rubric (13 items, max 39, bar 26, A1 and A2 must be 3)

| | Score | Note |
|---|---|---|
| F1 hook | 2 | Ross's intro line inside 20 s; kiosk still the first action |
| F2 challenge | 2 | Examine thoughts make the wrong pick plausible; no stall path (caps at 150 s and 120 s) |
| F3 agency | 3 | desk, Craig and printout choices change the montage, barks, Sofia's find and the debrief |
| F4 living world | 2 | needs, chatter, the exchange and the goodbye; 3 once the three sprites land |
| F5 pace | 2 | about 20 min (owner question 1) |
| F6 replay/tell | 2 | not observable from a plan |
| O1 goal and method | 2 | the learner sits in the insider's chair; insider risk here is accidental, so "attacker method" is the leak path, shown in the montage |
| O2 reasoning visible | 3 | Ross's own reasoning in each Examine line; the panel names "meant no harm" |
| O3 transfer | 2 | W2 applies the habit; the Monday action rests on the debrief |
| O4 tone | 3 | no blame: Sofia's line, Samira's truth, "unusual is not the same as wrong" |
| A1 correct | 3 | every panel and montage line checked against its condition (check 6); the procedures (notes to the successor, pass to security, client list to the manager or confidential waste, HR does not discuss cases) are sound practice |
| A2 safe takeaway | 3 | pattern level only; advice proportionate (a kind word first, take concerns to a manager) |
| P1 practice | 3 | W2 printout and Craig apply the W1 habits in a new situation, and Sofia's find shows a consequence |
| Total | 32 | clears 26; A1 and A2 at 3; 33 with F4 at 3 after the art |

None of the five minors touches a claim the learner sees, so A1 stays at 3 whether or not they are fixed. They should still go in before slice 4 (minors 1, 3, 4, 5) and slice 4's live proof (minor 2).

Verdict: settled (minors only).
