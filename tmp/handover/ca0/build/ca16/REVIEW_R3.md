# ca16 build plan: review R3

Reviewer read PLAN.md and ASSETS.md at c8f468fb0, PEN01_NOTES.md, REVIEW_R2.md (only to check its findings), the owner picks and the CA rubric, and checked the engine and server code named below in this worktree (main b10b2b50c base). No server was run.

Verdict: R2's five Majors and fifteen minors are all addressed in the text. The structure is sound and the two-Ross design holds up. The plan still cannot be built as written: three of its mappings use `||`, which the NPC mapping evaluator does not support, and the cooler exchange names Sofia in a way the exchange loader refuses, so the W2 exchange would never play. Several end states also leave stray world state (a visible Ross through W2, a sealed box revealed late) or debrief text that claims things the learner did not do.

Counts: Blocker 2, Major 5, minor 14.

## Blocker

**B1. Mapping conditions with `||` never fire, and the validator rejects them.** NPC eventMapping conditions go through `safeEvaluateCondition` (public/break_escape/js/systems/npc-manager.js:25-136), which splits on `&&` only. A term like `value === 'route' || value === 'join'` is read as `value === <the string "'route' || value === 'join'">`, so it is always false. scripts/validate_scenario.rb:7186-7196 reports it as an ERROR ("Split it into simpler mappings, one per '||' branch"). Affected: Anjali 43 (the costume backstop), 49 (`completeTask answer_craig`) and 50 (`completeTask deal_with_printout`). As written, the learner who answers Craig or files the printout is left with an open optional task, and the ending warning (systems/ending-check.js:51-62) lists "Answer Craig at the cooler" when the episode ends, with nothing the learner can do about it. `||` is fine in conceptPanel and `flipMontageWorld` conditions and in action `condition`s (utils/global-condition.js evaluateActionCondition), which is where the plan's other `||` uses sit.
Fix: split each into one mapping per branch: 43 becomes two (`globalVars.ca16_w1_placed === true` and `globalVars.ca16_w1_done === true`; both run `clear_costume`, which is idempotent), 49 becomes three (`value === 'route'`, `'join'`, `'change'`), 50 becomes two. That is +4 mappings, so Anjali's new range is 8-63 (56 new), and every later index in the table moves. Rewrite the table in one pass and re-run `tools/check_mapping_index_drift.rb main`. Add a line to section 3 "Mappings": "Mapping conditions are `&&` only (safeEvaluateCondition); `||` is allowed only in action, panel and montage conditions."

**B2. The cooler exchange is refused: `Sofia:` does not name an NPC.** Exchange lines resolve their `Name:` prefix by exact id or exact displayName, case-insensitive (systems/npc-needs-chatter.js:47-57). "Sofia" matches neither `sofia_marchetti` nor "Sofia Marchetti", so the speaker comes back null, and the needs system skips any exchange where a line's speaker is not one of the pair (systems/npc-needs.js:3122). The exchange never plays, `heard_ca16_cooler_talk` and `npc_exchange_heard:ca16_cooler_talk` never fire, and every learner gets only the fallback. The owner's p2 C beat is then only half built. Existing exchanges use full names (scenarios/demo_ops_passwords/ink/graham_whitfield.ink:51-55, `Niamh Doherty:`).
Fix: section 3b, `craig_pickering.ink` `ca16_cooler_talk`: Sofia's lines are prefixed `Sofia Marchetti:` (or `sofia_marchetti:`); Craig's are unprefixed or `Craig Pickering:`. Add a unit test that runs `exchangeLinesFromStory` on the compiled knot with the scenario's two NPC records and asserts both speaker ids are non-null. Drop "sets heard_ca16_cooler_talk as Niamh's exchange does": the engine sets `heard_<knot>` itself (docs/achitechture/NPC_NEEDS_SYSTEM.md:741-746), and an exchange runs on a separate story, so a VAR set there is not the route.

## Major

**M1. Ross can be left standing visible at his desk for the rest of the game.** Nothing hides `ross_garside` when `ca16_w1_done` is set by any route other than his own `npc_left`. Three ways in: (a) a reload during the goodbye: the walk-in records him visible at the trigger (npc-walk.js:640-643), the reload shows him at his position, Anjali 44 sets done, his arrival and leaving mappings never fire again; (b) the 20 s stall guard (Anjali 40) firing while he is still walking in or standing; (c) the late cap below (M2) firing his walk-in when the learner happens to be in the open plan during W2 (his walk-in mapping has no `!ca16_w1_done`, and his arrival mapping then refuses to bark or leave because done is true). In each case the learner meets a talkable Ross ("Can't stop long. HR at four") in W2 after watching him leave, or after the montage says he has gone.
Fix: on ross_garside add `global_variable_changed:ca16_w1_done`, `value === true`, onceOnly: `walkOut { "to": "training_room" }` (a no-op when he is already hidden), and a `game_loaded` mapping, condition `globalVars.ca16_w1_done === true`: `setVisible: false`. Add `&& !globalVars.ca16_w1_done` to his walk-in mapping. Add a live step to 8d: "reload while Ross is walking in: after the reload he is gone, and he is not in the open plan in W2".

**M2. The 150 s cap still fires after Carry on, and Anjali 38 can bring the sealed box back.** The cap's only condition is `!globalVars.ca16_w1_placed`. A learner who Looks up and then Carries on from the kiosk (the plan's own Carry-on-after-Look-up case) gets done through Anjali 41 at once, and then, 150 s after Look up, the cap sets `ca16_w1_placed`. That re-runs 37 (harmless), 38 (sets `ca16_box_sealed_show` true, so the sealed box appears on Ross's desk, live if the open plan is loaded, else at the next load, i.e. in W2) and Ross's walk-in (M1 c). Separately, on the learner-in-the-training-room path, 39 sets done synchronously, 41 sets `ca16_box_sealed_show` false, and then 38's 300 ms delay sets it true again: the sealed box shows in W2 for every learner who was in the training room when W1 ended. Delayed mappings re-check their condition when they fire (npc-manager.js:939-975), so a condition fixes it.
Fix: give the cap timer `"cancelOnGlobal": "ca16_w1_done"` and the condition `!globalVars.ca16_w1_placed && !globalVars.ca16_w1_done`; add `&& !globalVars.ca16_w1_done` to Anjali 38 (and 37, for symmetry). Unit or live check: Carry on 10 s after Look up, wait 150 s, then enter the open plan: no sealed box, no Ross.

**M3. Debrief and montage claim things the learner did not do (rubric A1).** Four cases:
- The positive "Ross's desk" panel shows when the stick went to the confidential waste (`usb_to !== 'box' && usb_to !== ''`), and says the notes "went to whoever takes the work on". The montage line for the same choice says the opposite (marked unsafe: the successor rebuilt the list).
- The negative panel opens "keeping things felt reasonable: his contacts, his twelve years", which is untrue for a learner who filed the stick correctly and only put the pass in the box, or left it on the desk.
- `ca16_list_to` "found" (Anjali 55) is set whenever the list is "" at W2 done, so the debrief says "Sofia found the client list on the copier" when she never did: when the learner held the list at 90 s (the Sofia timer is consumed by its condition, scenario-timer-dispatcher.js:256-263) and later dropped it on the floor (48 sets ""), or when the learner Looked up and never entered the open plan (her mappings were never registered). Her bark also says "on the copier" for a list the learner dropped on a desk.
- A learner who Looks up for W1 and stays in the training room until the cap gets three "sat on Ross's empty desk all week" montage lines and the "From Ross's chair" panel for a desk they never saw. The same goes for an item held in the bag when the cap fires: it is removed (37) and reported as left on the desk.
Fix: positive panel on `usb_to === 'folder' && pass_to === 'returns' || usb_to === 'returns' && pass_to === 'returns'` (with `w1_on` in each branch), the negative panel on the exact complement, and negative text that names no specific keeping ("Some of Ross's things went where they felt right from his chair..."). Have Sofia's find mapping alone write "found"; 55 writes a new value "left" with its own panel ("The client list was still lying about when the moment passed. A client list belongs with its owner's manager or in confidential waste."). Set a new `ca16_w1_seen` on `room_entered:open_plan` while `ca16_w1_live`, and gate the room montage entries and the desk panel on it instead of `ca16_w1_on`; do the same for W2 (`ca16_w2_seen`) on the Craig and printout panels. Optionally set an item's `_to` to "held" on pickup (as the list does) and give "held" its own montage option ("Ross still had the stick in his bag when he left").

**M4. The printout leaks out of W2 when the open plan was never unlocked.** `ca16_client_list` reveals on `ca16_w2_on`, which is never reset, and the only removal is `remove_world_item` (Anjali 53). The server refuses `update_room` for a room not in `unlockedRooms` (games_controller.rb:1106-1108, Game#room_unlocked? game.rb:157-159), and the client only removes a sprite that exists. A learner who skipped W1 and Looked up for W2 without entering the open plan finds the client list on the copier on any later visit (the W3 walk or after). This is the R2 minor 3 pattern, already fixed for the desk items, not yet for the printout.
Fix: reveal the list on a new `ca16_list_show` (true at Anjali 9, false at W2 done), as `ca16_desk_show` does. Note in section 3 that `remove_world_item` before the room is unlocked is refused with a 403 and ignored (checked: answer to the brief's question), so reveal globals are the only removal that works there.

**M5. The 20 s stall guard is shorter than a normal goodbye.** Ross's goodbye runs: 1.5 s delay, a spawn search, a walk across the open plan (room_lw_accounts is 20 tiles wide; at the default 100 px/s about 6 s), the bark, the 3.5 s hold, a walk back (about 6 s), a 0.4 s fade. That is about 18 s before any detour round desks, NPCs or the learner, and each walk may take up to WALK_DEFAULT_TIMEOUT_MS = 20 s (npc-walk.js:24). The guard will often fire mid walk-out, and the runner's 4 s grace then pulls the learner to the kiosk before Ross reaches the door: the moment owner question 6 is about is cut short. Delayed Anjali mappings also wait while any minigame is open (npc-manager.js:956-965), so a chat with Samira pushes it later, which is fine.
Fix: two guards: `ca16_w1_placed` + 25 s with `!globalVars.ca16_ross_leaving && !globalVars.ca16_w1_done`, and `ca16_ross_leaving` + 20 s with `!globalVars.ca16_w1_done`. Both set done (and M1's done mapping then hides him).

## minor

1. **W1 played, W2 skipped: the optional aim never completes.** An all-optional aim completes only when every task is settled (objectives-manager.js:1278-1282); 57/58 need `ca16_w2_on`, so W2's locked tasks stay locked and "Out in the office" stays open in the panel for good. It does not block the conclusion (ending-check.js:51-62 counts only active tasks), and skipTask accepts a locked task on both sides (objectives-manager.js:1037-1044, game.rb:5996-6026). Fix: a mapping on `ca16_w2_done` with `value === true && !globalVars.ca16_w2_on && globalVars.ca16_w1_on === true`: skipTask both W2 tasks. Correct section 8's test wording: the aim closes because of this mapping.
2. **Carry on mid-W1 completes `clear_ross_desk`** (Anjali 42 needs only `w1_on`). Make it `w1_on && w1_placed`-style: complete when five were placed or the goodbye ran, skip otherwise.
3. **"Put in" offers only the nearest receptacle.** Four receptacles sit beside one desk; at 1.25 tiles each, the learner standing by the box may get only the folder. Either list every in-range receptacle as its own entry (and test the order), or fix a minimum spacing of 2.5 tiles in the dressing and test it in the focused scenario.
4. **The personal-item hint fires after the item is gone.** "That's Ross's own. It can go home with him." reads as an instruction the learner can no longer follow. Use "That was Ross's own. It could have gone home with him." (text only, not voiced).
5. **Kiosk-first intro walk waits for the kiosk to close.** The walkOut is a 4 s delayed mapping, and delayed mappings wait while a minigame is open (npc-manager.js:956-960). In the "opens the kiosk first" path Ross stands by the east door, behind the overlay, until the learner first closes the kiosk (usually at W1 Look up, when the `w1_live` mapping hides him first). Put the walkOut directly on the `kit_quiet` mapping, with no delay, so he leaves behind the kiosk. Live step a should state the real behaviour.
6. **Ross's ink at the goodbye.** `start` says "HR at four, then that's me." A learner who clicks him during the goodbye hears it after his HR meeting. Give `ross_garside` its own knot (start at `goodbye`) or a variant on `ca16_w1_placed`.
7. **Two Ross records: keep the voice block identical and the ink unprefixed.** TTS keys on text and voice, not npc id (tts_service.rb:149-157), so identical voice blocks share clips. Exchange and chat speaker scans pick the first record with a matching displayName (npc-needs-chatter.js:47-57; npc-manager.js:237-253 prefers the conversation's own NPC), so neither file should prefix "Ross Garside:". m05's patricia_morgan / patricia_phone is the precedent. Answer to the brief: the two-record design is sound. walkIn always targets the home room (npc-walk.js:617, tileToWorld(home, …)) and walkOut always ends with hideAndHome (npc-walk.js:652-666), so one record cannot be seen in both rooms. The only single-record route would be a training-room Ross spawned in the open plan via `from: { room, x, y }` and walked home, which fades him in at his desk and walks him away from it: worse.
8. **Samira's and Craig's knots need opening lines and an exit.** `samira_nawaz.ink` has one choice and no exit; `ca16_turn` lists three choices and no NPC line before them. README_ink_best_practices.md asks for exits. Reuse line 11's text as `ca16_turn`'s opening (same text and voice, same clip) and give Samira an opening line ("Hi.") and a "Leave her to it" exit, +1 voiced line.
9. **W2's time is unclear after the montage.** The flip montage narrates the week after ("on Monday he starts at a competitor"), then W2 returns to Ross's last week (HR "this week", the handover copy). Give `worldBeatCorner` a time marker: "Back to Friday afternoon. The office is busy..." (text only).
10. **"Seen, said, true": "You saw Samira take a call"** while the phone pose is held: she says the line and walks. "You heard Samira say she needed to take a call" is accurate either way.
11. **No ca16 routes exist** in scripts/ink_runtime_check (only m01-m10, sis01, lab_pp). Say "create scripts/ink_runtime_check/ca16_routes on the lab_pp_routes model" in section 8.
12. **kit_quiet is cleared in more places** than "Anjali 5 and 6": also the erb mappings at 1023 and 1086 (Darren and Niamh). Nothing in the plan depends on it, but correct the sentence.
13. **Custom object type.** Run the validator on `ca16_client_list` with its own type in slice 2 (the focused scenario), before W2 depends on it: the sprite check reads `sprite || type`, and a type with no handler loses the notes reading behaviour (fine here, Examine shows `observations`).
14. **PEN01's dispenser and fridge entries are in action-menu.js, not inventoryMenuFor** (grep finds none in inventory-menu.js; both branches are merged). The wrapper still leaves them alone; correct the sentence so a builder does not go looking.

## Checked and settled (answers to the brief)

| Claim | Result | Evidence |
|---|---|---|
| walkIn/walkOut end in the home room | True | npc-walk.js:617 (target in home), 652-666 (hideAndHome), 329 (homeRoomOf) |
| Two Ross records | Sound; see minor 7, M1 | above |
| walkIn `{ from: "training_room" }` | Client-only; picks that door, needs the room loaded (it is the start room) | npc-walk.js:527-541, 343-358 |
| remove_world_item before the open plan loads | Client skips the missing sprite; server answers 403 "Room not accessible" and the post is ignored | apply-actions.js:476-503, games_controller.rb:1106-1108 |
| Timers resume across a reload | True: saved `started`, resumed on the clock's timeline; setGlobal-already-held skip | scenario-timer-dispatcher.js:57-118, 195-207; state-sync.js:573-579 |
| Global changes sync within 1.5 s | True for mapping writes (requestSoon) | npc-manager.js:1827-1830, state-sync.js:28-29 |
| Timer conditions | `&&` only, as the plan's four use | scenario-timer-dispatcher.js:392-457 |
| Mapping `||` | Not supported (B1) | npc-manager.js:25-136, validate_scenario.rb:7186-7196 |
| Mapping `data.*`, `!data.into` | Supported | npc-manager.js:55-123 |
| Action conditions (`_to === ''`) | Strict grammar, fine | global-condition.js:72-127 |
| conceptPanel `||` | Supported (evaluateActionCondition) | debrief-view.js:443-447 |
| skipTask on a locked task | Works client and server; does not block the conclusion | objectives-manager.js:1037-1044, game.rb:5996-6026, ending-check.js:51-62 |
| scenario_ending_bypass_test as a gate | Right gate: it checks only missionConclusion aims, and the new aim is not one | test/unit/scenario_ending_bypass_test.rb:44-105 |
| item_picked_up:ca16_client_list | Correct with its own type; `data.itemId` carried | inventory.js:1093-1104 |
| item_dropped:<id> | Correct (objectId) | item-drop.js:550 |
| npc_arrived `data.owner === 'walk'` | Correct for walk-ins | npc-walk.js:496, npc-behavior.js:3802-3810 |
| Costume action shapes, `talk` | Correct | apply-actions.js:433-441, costume-actions.js:6, 49-86 |
| episode_world_beat `data.beatId` | Correct | episode-runner-minigame.js:715 |
| Carry on writes the done global without the event | Correct | episode-runner-minigame.js:629-650 |
| Return to kiosk after done, 4 s grace, no minigame open | Correct; a reload passes `returnToSpot: null` (no teleport) | episode-runner-minigame.js:1839-1876, episode-starter.js:94 |
| room_entered:<room> | Emitted on each room change | rooms.js:3241-3252 |
| Harness copy list for E1 | lock-step-real-stack.mjs:29 only | test/js/helpers/lock-step-real-stack.mjs:29 |
| Test files named | All exist (inventory-menu, item-drop, desk-footprints, social-awareness-office-kit, ops-unchanged-validator) | test/js |
| Mapping count | 52 rows match 8-59 as written; 56 after B1 | PLAN.md:76-104 |
| Voiced table vs ink sketches | Knot names match section 3b; gaps in minor 8 | PLAN.md:191-195, 228-254 |
| PEN01 | No lab files, no costume files; run list conditional; reload backstop at 4 s after B1's split | PLAN.md:206, 271 |
| Delta-only sync | Holds: scalar globals, two fixed visibility keys, timers in scenarioClock | PLAN.md:221-222 |
| Live proof | Port range 3400-3499, fresh game via new-game.sh, BE_SPRITE, real path: as required. Name a port in the plan (not 3447, 3458, 3459) | PLAN.md:272 |
| Merge order | Right: fix/ca-fictional-copy first, brief edits last | PLAN.md:306 |

## Rubric (CA_FUN_USP_RUBRIC.md: 13 heuristics, 0-3, bar no 0, at least 26/39, Accuracy 3 on every checkable item)

Plan-level estimate, as written, then after the fixes above. Placeholders lower F4 by one until the art lands.

| | As written | After fixes | Note |
|---|---|---|---|
| F1 hook | 2 | 2 | Ross's intro line |
| F2 challenge | 2 | 2 | Examine thoughts make the wrong choice plausible |
| F3 agency | 2 | 3 | Choices change montage, barks, Sofia's find, debrief; B1/B2 break W2's half |
| F4 living world | 2 | 3 | Exchange dead (B2); stray Ross (M1) |
| F5 pace | 2 | 2 | about 20 min (owner question 1) |
| F6 replay/tell | 2 | 2 | not observable from a plan |
| O1 goal and method shown | 2 | 2 | The learner plays the unwitting insider; the data walking out is shown, the competitor's gain is told |
| O2 reasoning visible | 3 | 3 | Ross's own thinking, Craig's "don't forget your stick" |
| O3 transfer | 2 | 2 | pass back, notes to successor, rumour to a manager |
| O4 tone | 3 | 3 | no blame in Sofia's line or the panels |
| A1 correct | 1 | 3 | M3 panel claims; release bar fails until fixed |
| A2 safe takeaway | 3 | 3 | |
| P1 practice | 2 | 3 | W2 printout applies the W1 habit unprompted |
| Total | 28 | 33 | bar fails on A1 as written |

## Owner questions

The seven in the plan stand. My answers, for AC0: 1, cut the kiosk Samira card only if the first timed playtest runs over 21 minutes; 2, accept; 3, keep one room; 4, stock; 5, per item; 6, accept, with M1 and M5 fixed, or it will often be cut short; 7, keep Craig, different voice. One new:
8. If a learner Looks up for a beat and never walks next door, should the montage and debrief say nothing about that beat (M3's `_seen` gate, recommended), or say plainly "You didn't get to Ross's desk"?

## Planner's assumptions

- "Mapping conditions using || work": wrong (B1).
- "The exchange plays with `Sofia:`": wrong (B2).
- "Every new global's removal path works before the room loads": wrong for the printout (M4).
- "20 s covers a stalled walk": too short for a normal one (M5).
- "Carry on in the middle of the beat is covered by 41": not with the cap still armed (M2).
- "Two Rosses never at once": holds during W1; fails after done on three routes (M1).
- The rest (timers, costume, server acceptance of puts, skipTask, test file names, merge order) check out.
