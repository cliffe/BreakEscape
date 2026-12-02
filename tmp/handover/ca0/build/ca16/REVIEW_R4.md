# ca16 build plan: review R4 (delta)

Reviewer read the delta `c8f468fb0..bebece9cc` (PLAN.md, ASSETS.md), REVIEW_R3.md, PEN01_NOTES.md and the rubric, and checked the engine code named below in this worktree. The four ink files were compiled from the scratch copies (/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca16r4/) with bin/inklecate: all four compile with no errors or warnings, and the output is byte-identical to the planner's JSON. `exchangeLinesFromStory` on `ca16_cooler_talk` returns craig, sofia, craig, sofia, no null speaker. No server was started.

Verdict: both R3 Blockers and all five Majors are fixed, and 13 of the 14 minors. The mapping table is sound: no `||`, indices consistent, appended last, no harmful race. Three Majors remain, none of them structural: `whenPerceivable` does nothing on Samira's mapping as written (so her "heard" flag can be set when she was not heard), two debrief panels claim words from Sofia the learner may never have heard (the planned fallback path guarantees some never do), and the live-proof port rule is incomplete. Each is a few-line fix.

Counts: Blocker 0, Major 3, minor 9.

## Major

**M1. `whenPerceivable` holds back the whole mapping only when the mapping has `delayMs`; Samira's and Craig's W1 mappings have none, so it does nothing there.** The listener registers `delayMs > 0` mappings through `_scheduleDelayedMapping` and sends every other mapping straight to `_handleEventMapping` (npc-manager.js:866-870). The perceivable check lives only inside the delayed `fire` (npc-manager.js:967-970). When it applies it holds back the whole mapping, `setGlobal` included, because the mapping handler runs only after the check passes (npc-manager.js:941-975, setGlobal at 1790-1810). Without a delay it is never read. PLAN.md:160 (Samira, `room_entered:open_plan`, `whenPerceivable`, no delay) therefore fires the instant the learner crosses the threshold, sets `ca16_saw_samira_call` whether or not she can be seen or heard (a chat open, her off camera), and the debrief then says "You heard Samira say she needed to take a call" (PLAN.md:211). That is a rubric A1 claim the run may not support. Craig's W1 bark (PLAN.md:146) has the same dead flag, harmless there because it writes no global. The Ross intro, Craig turn and fallback mappings all have a delay, so they are fine.
Fix (named fallback): give Samira's W1 mapping `delayMs: 1500`. Then `whenPerceivable` holds the walk, the bark and the flag together until she is perceivable, and re-checks `w1_live` when it fires. Do the same for Craig's W1 bark for consistency. Replace the sentence "slice 4 checks that whenPerceivable holds back the whole mapping" with this answer. Add a route assertion that the Samira and Craig W1 mappings carry `delayMs` whenever they carry `whenPerceivable` (cheap to check in the `bark` step: fail a mapping that has `whenPerceivable` and no `delayMs`). Live check in step c: open a chat with Craig on entry, and confirm Samira's line and flag wait until it closes.

**M2. The "At the cooler" route and join panels attribute words to Sofia that the learner may not have heard (rubric A1).** PLAN.md:212 route: "Sofia had already said she couldn't talk about anyone's situation"; join: "Sofia's 'I can't talk about anyone's situation' was the HR answer". The planned fallback (Craig asks after 30 s when `heard_ca16_cooler_talk` is false, PLAN.md:149) is exactly the path where the learner never heard Sofia. Even when the flag is true it only means at least one line was overheard, and a cut exchange loses the later lines (docs/achitechture/NPC_NEEDS_SYSTEM.md "The heard rule", line 5771 region of npc-needs.js). Sofia's reply is line 2 of 4. So a learner who overheard only Craig's opening, or none, is told Sofia said something.
Fix: state the world fact, not what Sofia said. Route: "You sent Craig's theory to the right place: a manager, not the cooler. HR can't discuss anyone's situation, and 'I can't say' is not a yes." Join: "You added to Craig's theory at the cooler. HR can't discuss anyone's situation, 'I can't say' is not a yes, and the theory was wrong." Nothing then depends on `heard_ca16_cooler_talk`. If the owner wants the Sofia quote, add a second option set gated on `heard_ca16_cooler_talk === true` and accept the cut-line risk, but keep the no-quote line as the fallback.

**M3. The live-proof port rule is incomplete (PLAN.md:320).** The brief forbids 3000, 3001, 3006, 3017, 3018, 3025-3027, 3031, 3089, 3090, 3097, 3098, 3187, 3447, 3456, 3458, 3459. The plan names 3461 and offers "any free port in 3400-3499 other than 3447, 3458 and 3459": it omits 3456, which sits inside that range, and it never says to check the port is free. (3461 is free now: `ss -ltn` showed no listener when checked.)
Fix: rewrite the step: "Before starting the server run `ss -ltn | grep -E ':3461 '`; use 3461 only when it prints nothing. If it is taken pick another port in 3400-3499 the same way, never one of 3447, 3456, 3458, 3459 (and never 3000, 3001, 3006, 3017, 3018, 3025-3027, 3031, 3089, 3090, 3097, 3098, 3187)." Fresh games only, as already written.

## minor

1. **`cleared` is written after `placed`, so on one path the task is skipped instead of completed (PLAN.md:90, 93, 97-99).** Mapping 44-48 sets `ca16_w1_placed` and `ca16_w1_cleared`. setGlobal writes and emits per key in order, and the event dispatcher is synchronous (npc-manager.js:1790-1810), so everything on `placed` (49-53) runs before `cleared` is written. On the training-room branch, 51 sets done at once and 55-57 run with `cleared` still false: 57 skips `clear_ross_desk`. Reaching that branch with five items placed is unlikely (placing needs the open plan, so `ca16_in_op` is true), but the order is wrong on principle. Fix: list `ca16_w1_cleared` before `ca16_w1_placed` in the mapping's setGlobal.
2. **Three claims slightly beyond the run.** (a) Montage `""` for the stick, pass and notes says "sat on Ross's empty desk all week"; `""` also covers an item dropped on the floor (19-23 reset to ""). Reword the `""` options to "was left out in the open plan" or add the "floor" state. (b) The negative desk panel opens "each choice felt reasonable", also shown to a learner who touched nothing (cap with nothing placed). Use "what happened to each thing felt reasonable from Ross's chair". (c) The `found` panel says Sofia "took it to Ross's manager"; her bark says "I'll put it with Ross's handover". Use "put it with Ross's handover".
3. **An item can leave the open plan and strand.** A held desk item or the printout can be carried through the door into the training room and dropped there. The clean-up actions (49, 54, 72) pass `roomId: "open_plan"` only, so the dropped item stays as a takeable world object in the training room for the rest of the game (the pickup mappings ignore it after the beat, but it is visible clutter). Fix: add a second `remove_world_item` for each id with `roomId: "training_room"` (the client skips a missing sprite; the training room is always unlocked).
4. **Craig can ask twice.** If the 30 s fallback has fired (PLAN.md:149) and the exchange is then overheard late, the `npc_exchange_heard` mapping (+20 s) still passes `craig_choice === ''` and asks again with the "She'd know" line. Add one boolean, `ca16_craig_asked`, set by both ask mappings, and `!globalVars.ca16_craig_asked` on the turn mapping.
5. **Ross ink repeats himself.** In `hub`, "How's the last week going?" replies and goes `-> hub`, which says "Can't stop long. HR at four" again straight after. Set `~ hub_quiet = true` before `-> hub` in that branch (same voiced lines, no change to the count).
6. **Route driver details.** (a) The `bark` step must say how it gets the text: a mapping `bark` string, or, for `targetKnot` barks (Craig 11 and 12), run the knot's first line with the route globals (heard VAR decides which). (b) r2 and r4 "reopen" lines 25 and 16: with the hub_quiet pattern the first reopen after an exit may be quiet; state the reopen count that reaches each line and assert it. (c) r6's `{owner:'patrol'}`: a patrolOverride arrival carries no owner (npc-behavior.js:3640, 3757), so `data.owner` is undefined; use `{}` so the route matches the engine. (d) The `exchange` step needs a dynamic `import()` of the ES module from the CommonJS route.js (the scratch chk.mjs did this and works, with a harmless MODULE_TYPELESS warning). All three new step types are feasible and sensible; they are a model of the mapping, not the engine, which the live proof covers.
7. **Reload puts the learner in the training room.** Reload returns the player to the start room (player.js:213, owner decision 14 Nov; mission-brief-on-reload note). Step d's "reloading in the open plan" cannot happen: the learner reloads, appears in the training room and walks back. `ca16_in_op` is a saved global, so it resets only because `room_entered:training_room` fires on load (rooms.js:3225-3240, `currentPlayerRoom` starts ''): correct today, but add it to the live proof ("after a reload in the open plan, `ca16_in_op` is false") so a change to that event does not silently send placed to the open-plan branch with the learner next door (25 s dead wait for guard 1). Reword step d accordingly.
8. **Guards and a long chat.** Delayed mappings wait while any minigame is open (npc-manager.js:954-961) and each retries on its own timer. If the learner sits in a chat past the guard time, a guard and the walk it guards can fire in either order on close. The worst result is the goodbye cut short (done sets and Ross's list 4 walks him out), never a stuck state. Accept, and add one live check: open Craig's chat at `ca16_ross_leaving` and hold it for 30 s.
9. **Samira can stay suspended.** If her walk to the stairwell is blocked and never emits `npc_arrived`, `needs: "resume"` (PLAN.md:161) never runs. Add a mapping on `global_variable_changed:ca16_w1_done`, `value === true`, onceOnly: `needs: "resume"`.

## R3 findings: status

| R3 finding | Status | Evidence |
|---|---|---|
| B1 `||` in mapping conditions | Fixed | `||` appears only in the two conceptPanel conditions (PLAN.md:209-210), allowed by global-condition.js:60-62. Costume backstop is rows 58-59, craig 65-67, printout 68-69. The rule is stated at PLAN.md:75 and the validator line at :297 |
| B2 Sofia prefix | Fixed | `Sofia Marchetti:` in `ca16_cooler_talk`; checked: speakers resolve, both ids non-null; unit and route assert it (PLAN.md:302, 316) |
| M1 stray Ross | Fixed | Ross list 4 (walkOut on done), 5 (`game_loaded` hide), 6 (`room_entered` hide), list 0 has `!w1_done` (PLAN.md:137-143); live step d |
| M2 cap after Carry on, box back | Fixed | cap `cancelOnGlobal: ca16_w1_done` and `!done` (PLAN.md:169); 49/50 carry `!done`; the 300 ms re-check (npc-manager.js:941-975) keeps the sealed box away on the training-room path |
| M3 debrief claims | Mostly fixed | `_seen` gates, exact-complement desk panels, Sofia sole writer of `found`, `left`, `held`; residue is M2 above and minor 2 |
| M4 printout leak | Fixed | `ca16_list_show` set at 9, false at 72; the 403 note is at PLAN.md:66 |
| M5 stall guard | Fixed | two guards, 25 s and 26 s (rows 52, 53), see the check below |
| minor 1-14 | 14 of 14 addressed in text | 1: row 79; 2: rows 55-57; 3: every receptacle in range (E1); 4: hint past tense (PLAN.md:89); 5: row 2 of the intro, no delay; 6: `leaving` knot; 7: identical voice, unprefixed; 8: Samira opening and exit, Craig `ca16_turn` opening; 9: Friday line (PLAN.md:184); 10: "You heard"; 11: routes dir named; 12: kit_quiet sentence (PLAN.md:128); 13: custom-type validator run (PLAN.md:297); 14: dispenser sentence (PLAN.md:241). Minor 10's accuracy depends on M1 above |

## Mapping table checks (task 2)

- **No `||` in any mapping condition:** confirmed by reading all 72 Anjali rows and the Ross, Craig, Sofia and Samira lists; the plan's only `||` are the two conceptPanel conditions and none sits in a mapping.
- **Indices match the table:** 8-79 is 72 rows (6 + 5 + 5 + 20 + 5 + 31 = 72, counting 8-13, 14-18, 19-23, 24-43, 44-48, 49-79). Cross-references all land: "Anjali 52 and 53" (PLAN.md:23), 49/54 clear_costume, 58/59 backstops (:237), "55-57, 65-69 and 76-79" (:218), "8, 10-12 and 14-60" and "9, 13 and 61-79" (:362-363), guards 52/53 (:127), 78/79 (:125). Anjali has exactly 8 mappings today (erb:915-978), so 0-7 are untouched and the new ones are last.
- **Race checks:** placed (49-53): 49 and 51 are exclusive of Ross list 0 by `ca16_in_op`; 50 re-checks `!done` after 300 ms (training-room path: never shows the box); 52 is not scheduled once 51 has set done. Done (54-57, Ross 4-6): Ross list 4 is a no-op on a hidden NPC (npc-walk.js:788-807, the `noop` branch) and cancels an in-progress walk-in (:795-798); `npc_left` (list 3) then sets an already-true done. Double `remove_item` is a no-op when not held (apply-actions.js:371). Done and `kept`/`left` (72-75): `applyActions` is synchronous and reads each action condition when called (apply-actions.js:206-219), so 72's `remove_item` on `list_to === 'held'` runs before 73 changes it. 70/71 cannot both fire (`!w2_done`). 75 then 76 (500 ms) skip order is right. No breaking race on `placed`, `done`, `list_to` or `craig_choice`.
- **The 10 held tracking mappings (14-23):** correct. Pickup requires `_to === ''` and `!placed`; floor drop requires `!data.into` (negation term, npc-manager.js evaluateSingle) and `_to === 'held'`; `into` drops are 24-43. A re-pickup after a floor drop works because the drop resets to "". `onceOnly` is consumed only when the condition passes (npc-manager.js:1760-1775), so 44-48 (one mapping per `_to`, ten terms) correctly waits for the fifth.

## Speaker prefixes (task 3)

All hold. `Craig Pickering:` and `Sofia Marchetti:` in `ca16_cooler_talk`; `Craig Pickering:` in his hub and turn; `Samira Nawaz:` throughout hers; `Sofia Marchetti:` in `sofia_marchetti_ca16.ink`; each equals a displayName in PLAN.md:46. Ross's ink has no prefix, and the two Ross records carry an identical voice block (PLAN.md:42-45, ASSETS.md item 1). Chatter and bark lines are plain pool and bark text, and no voiced line contains ": ". Craig's id sorts before Sofia's, so his line is read first.

## Learner accuracy (task 4)

Truth table over the main paths (montage room lines M, desk panels D, Samira S, cooler C, printout P):

| Path | Shown | True? |
|---|---|---|
| W1 and W2 done, stick folder, pass returns, notes folder, Craig route, list folder | M three lines; D positive; S heard; C route; P folder | Yes, except C's Sofia clause (M2) |
| W1 only (W2 skipped) | M, D, S; no C, no P (`w2_seen` false); row 79 closes the aim | Yes |
| Skipped both | Nothing room-related; S shows the existing text | Yes |
| Looked up, never went next door | Nothing: `_seen` and `saw_samira_call` false; 51 skips the goodbye | Yes (S is true only once M1 is fixed) |
| Items left in the bag at the cap | M "still in his bag"; D negative | Yes |
| Item dropped on the floor, cap | M "sat on Ross's empty desk" | No, slightly (minor 2a) |
| W2: join, never heard the exchange (fallback) | C join quotes Sofia | No (M2) |
| W2: list untouched, Sofia finds it | P found | Yes (Sofia sole writer, gated on untouched) |
| W2: list picked up and dropped on the floor | `left` | Yes ("still lying about"); Sofia never comes (`moved`) |
| W2: list held at the end | `kept` | Yes |

The desk panels are an exact complement (checked term by term: seen and a stick in {folder, returns} and pass returns, versus seen and (stick outside that set or pass not returns)). "left" is correctly separate from "found".

## Stall guards (task 8)

Walk-in: the 1.5 s mapping delay plus WALK_DEFAULT_TIMEOUT_MS 20 s (npc-walk.js:24; the clock starts at `startWalk`, so the spawn search and the 3 s load wait are inside it; `onTimeout` places him and still arrives, :836-850) gives 21.5 s worst case; guard 1 at 25 s leaves 3.5 s. Walk-out: 3.5 s mapping delay plus 20 s plus the 400 ms fade (WALK_FADE_MS) gives 23.9 s worst case; guard 2 at 26 s leaves 2.1 s. Stall replans (WALK_STALL_MS 3 s, up to 4) sit inside the 20 s. So neither guard can cut a normal goodbye. The one exception is a chat held open past the guard time (minor 8), which ends the goodbye early rather than breaking it.

## Port, sync, rubric (tasks 9, 10)

- Port: see M3. Fresh games via new-game.sh only, no DB commands, no game-row edits: already in the plan.
- Delta-only sync: holds. Everything new is a scalar global, written a few times; `ca16_in_op` is a boolean flip; `triggeredEvents`, `globalVariables` and `npcVisibility` are keyed sections sent as deltas (state-sync.js:43, 587-588); timers ride `scenarioClock`; E1 posts one inventory remove per put; E2 reads only. The 72 mappings add at most about 60 once-only trigger keys, a fixed set.
- Voiced lines: the route table reaches all 26 (1 r1; 2 r3; 3, 4 r1; 5 r1, r3; 6 r2; 7-11 r4; 12 r5; 13 r4; 14 r5; 15 r6; 16 r2, r4; 17, 18 r2; 19 r6; 20 r4; 21, 22 r2; 23-25 r2; 26 r2), subject to the reopen counts in minor 6.

## Rubric (13 items, max 39, bar 26, A1 and A2 must be 3)

| | As written | After fixes | Note |
|---|---|---|---|
| F1 hook | 2 | 2 | Ross's intro line |
| F2 challenge | 2 | 2 | Examine thoughts make the wrong pick plausible |
| F3 agency | 3 | 3 | choices change montage, barks, Sofia, debrief |
| F4 living world | 2 | 3 | placeholders now; three sprites land later |
| F5 pace | 2 | 2 | about 20 min, owner question 1 |
| F6 replay/tell | 2 | 2 | not observable from a plan |
| O1 goal and method | 2 | 2 | |
| O2 reasoning visible | 3 | 3 | |
| O3 transfer | 2 | 2 | |
| O4 tone | 3 | 3 | |
| A1 correct | 2 | 3 | M1, M2 as written |
| A2 safe takeaway | 3 | 3 | |
| P1 practice | 3 | 3 | W2 applies the W1 habit |
| Total | 31 | 34 | clears 26, but A1 is 2 until M1 and M2 are fixed, so the release bar fails as written |

## Planner's assumptions to correct

- "`whenPerceivable` holds back the whole mapping": only with `delayMs` (M1).
- "`heard_ca16_cooler_talk` means Sofia's answer was heard": it means at least one line was overheard (M2).
- "Any free port in 3400-3499 bar three": four are forbidden there, and none was checked (M3).
- The rest of the R4 delta (mapping table, guards, ink, exchange, routes, sync) checks out.
