# m08 PX lift plan: R1 adversarial review

Plan: `scenarios/m08_the_mole/PX_LIFT_PLAN.md` at 238cf8b9f6. Read-only review against the mi3 worktree. Findings are appended per check.


Scope note (coordinator update): row 5 is re-scored to 4 on the m11 live leg (tmp/handover/px/LIFT_LIST.md:205), so the targets are rows 3 and 11 only. C1 has to earn its cost on those two.

## Check 1: does C1 lift each row on the weakest route?

**B1 (blocker). The brisk route names Nightshade without ever tipping him off, so C1 never fires and row 11 stays at 3.** Naming at Netherton needs the audit plus the clock, and the clock comes from HaX's timeline in the break room or the access-log hint (ink/m08_director_netherton.ink:164, :297-301). It does not need the server room, the breach or the locker. PX R2 recorded a BRISK run that named 84 s after the breach (PX_REVIEW_R2.md:27), and a player who skips the locker names before any tip-off source latches (tip-off sources are at scenario.json.erb:1205-1314). C1 is gated on `nightshade_tipped_off` and `nightshade_interviewed`, so on that route nothing new happens. The plan admits this at PX_LIFT_PLAN.md:105 but files it as seeded-only, on the grounds that real players doing the VM work pass four minutes. Naming does not need the VM work, so it is an ordinary fast route. A row is scored on its weakest route, so C1 does not lift row 11. Fix: tie the visible act to a beat every naming route passes. The 45 s `route_log_requested` latch (erb:1476-1488) runs on every route that touches the server room. If the server room is optional for naming, gate it on the interview instead (the interview happens on every route that names). Or accept that the brisk namer sees the act in the debrief, and say so in the plan.

**M1 (major). Row 3: the plan's cause is stale.** R6 held row 3 on the m8 leash live check, not on missing choices (PX_REVIEW_R6.md:62-66; LIFT_LIST.md:204). PX is running that check. If it passes, row 3 goes to 4 without C1. C1's choice (stop him or let him go) only adds agency if both options carry a cost. See M7. Fix: drop row 3 from C1's justification, or show what C1 adds that the leash does not.

**M2 (major). Reload mid-clear-out leaves the mission stuck.** The 120 s tidy is a `delayMs` mapping, which is a plain setTimeout (npc-manager.js ~1150-1200) and is lost on reload. `nightshade_clearing` stays true. The old tidy latch at erb:746-769 is guarded off by the plan's change, so the tidy never fires. `patrolOverride` (goToAndStay) is not saved either, so after a reload agent_nightshade can be back at his lab spot while the clearout record also shows. That gives two Nightshades. Fix: hold the state in globals (`clearout_started_at` or a stage enum) and re-apply visibility in `room_entered` mappings. Let the old room-entry latch finish the tidy if `nightshade_clearing` is true and the timer is gone.

**m1 (minor). Player loots the locker first.** The plan's looted variant covers this, but the existing tidy guard already excludes "nothing found". Check that C1's guard matches erb:766 exactly. Otherwise a looted locker gets a clear-out with nothing to clear.

**m2 (minor). The `nightshade_interviewed` gate leaves the tip-off-before-interview route on the old unseen tidy.** That route is uncommon but real (an early break-room lockpick in view of the witness). Say in the plan that it keeps the old behaviour.

## Check 2: engine paths

**M3 (major). Outcome A's `unlock_object` is refused by the server.** apply-actions.js:511-526 sends `ApiClient.unlock('object', id, null, source)`, so the method is the mapping source. game.rb:6283 `unlock_method_matches_lock?` refuses any method that does not match the lock type: a key lock takes `key` or `lockpick` only. NPC unlocks (`validate_npc_unlock`, game.rb:6622) are wired only for doors. There is no ink `#unlock_object` tag either (chat-helpers.js has `unlock_door` and `give_item`). This matches the cheat-resistance policy, so the fix is in the plan, not the engine. Option: the clear-out record holds a second `nightshade_locker_key` and hands it over with `#give_item` when stopped, so the player opens the locker themselves. That clashes when the player already has the key (`gave_locker_key`, ink/m08_suspect_nightshade.ink:108-114). Settle that case in the plan rather than leaving it to the probe.

**M4 (major). The 120 s mapping cannot hide or show the Nightshade records.** `setVisible`, `walkIn` and `walkOut` act only on the mapping's own NPC (npc-manager.js:2840-2895). A mapping on HaX's list (actually ATHENA's, see m3) cannot move agent_nightshade or the clearout record. Each record needs its own mappings, and those only register once its room has loaded (README_scenario_design.md:3196-3219). A clearout record in the break room hears nothing until the player has entered the break room once. Fix: put the hide on agent_nightshade's own list (crypto lab), the show on the clearout record's own list, and re-apply both on `room_entered`.

**M5 (major). A KO or fight on `nightshade_clearout` misses every id-keyed hook.** KO texts (erb:995-1017), the hostile latch and the fight-opener arrays (erb:1038-1060) are keyed to `agent_nightshade`. A KO on the clearout record gets no HaX text, no `nightshade_ko`, and the credits still say "Struck in his lab" (erb:293). Adding the id to those ERB loops inserts mappings mid-list and causes index drift. Fix: give the clearout record `globalVarOnKO: nightshade_ko` and its own `behavior`, and append its KO and hostile mappings at the end of the list. Make the credits line room-neutral, or add a variant.

**m3 (minor). The plan says the tidy latch is on HaX's list (PX_LIFT_PLAN.md:47).** It is in ATHENA's (`receptionist_ai`) eventMappings at erb:746-769. This matters for M4 and for index drift.

**m4 (minor). The walk fires while the accuse chat is still open.** The accuse branch ends `-> back` to the hub (ink/m08_suspect_nightshade.ink:117-125), so the player is still in conversation when the walk mapping fires. His line "I'll be here when you come back. I've nowhere else to be." then plays against him leaving. Fix: trigger on `conversation_closed` for agent_nightshade, and rewrite that line on the clearing route.

**m5 (minor). Naming during the clear-out.** Nothing sets `nightshade_clearing` false or shows agent_nightshade again if the player names him while he is in the break room. The existing hide on `all_flags+mole_identified` only covers the lab record. Add an end-state mapping on the clearout record.

**m6 (minor). Use `walkOut` rather than `patrolOverride` plus `setVisible false`.** `walkOut` walks to an out-of-view cell, then hides, with `timeoutMs`. That removes a two-step race and the walk-to-door unknown from the probe.

**Probe (C2).** The probe order is mostly right but misses three items. Probe the server refusal (M3) before anything else, because it decides outcome A's design. Probe the room-loaded registration (M4) for a clearout record in a room the player has not entered. Probe the reload (M2). Run `check_mapping_index_drift` after every appended mapping.

## Check 3: the 120 s window

The 120 s is a design pick from map length (break room to crypto lab and back), not from AI timings. It is a setTimeout and does not touch physics or the 60 Hz step. It is acceptable. **m7 (minor):** the 240 s tip-off mappings (erb:1331-1353) and the new 120 s one have no `fireDuringMinigame`, so they wait while a minigame is open. The plan's "Four minutes later, mid-VM" at PX_LIFT_PLAN.md:37 reads as if the timer runs during the VM launcher. Say what actually happens: the timer fires once the minigame closes.

## Check 4: story and spoken lines

**M6 (major). Lines 1, 6, 7 and 8 contradict the locker as it exists.** The go-bag is "on the top shelf", and the tidied variant is "unzipped and empty" (erb:3058-3068). Containers keep listing their items (erb:747-750). Line 1 has him lift the holdall onto a bench. Line 7's "empty shelf" is false while the bag is still listed. Lines 6 and 8 have him take the bag. Fix: write the lines to match the variant (he empties the bag and leaves it), or add a third locker variant where the bag is gone and test that the container list follows.

**M7 (major). Outcome A dominates, so the choice is not real agency.** Once he is tipped off, accusing him costs nothing, and stopping him keeps the evidence. Outcome B has no upside. The confrontation ink then reads wrongly: outcome A sets `accused_nightshade` with no tidy, so the confrontation falls to its final branch, "You said it to my face before you could prove it. By then you'd been through my locker, so there was nothing left to tidy." (ink/m08_nightshade_confrontation.ink:161). That is false under A. Fix: give B a benefit (he leads you somewhere, or Netherton hears it from him first), or give A a cost (stopping him in front of the witness burns your cover with the Off-Duty Agent). Add a confrontation branch for A, or use a new variable rather than `accused_nightshade`.

**M8 (major). HaX is in the break room in person (erb:2777-2880) and would watch the clear-out.** Her existing text "One of the break-room lockers was opened in the last ten minutes, and not by you." (erb:1399-1403) then fires as well. The player is told the same thing twice, and the line makes no sense from someone who watched it happen. A handler who watches the mole empty his locker also nearly hands over the deduction. Fix: gate erb:1399-1403 on `clearout_seen !== true`, and either move HaX out of the break room during the clear-out or give her one line that reports what she saw without naming him.

**m8 (minor). Line 11 ("I knew then") contradicts a mole who is already tipped off, and it is vague.** Replace it with what he actually knew and when ("I read your route at the four-minute mark.").

**m9 (minor). The desk variant mentions a chair and coat.** Neither exists in the lab (erb:2476-2610, `nightshade_desk` is "A desk with nothing personal on it"). Drop them, or add the props.

Line verdicts: 2, 5, 9, 12 and 13 are plain and fine (no test pin found for 13). 10 is fine but adds to M8. 1, 6, 7 and 8: see M6. 11: see m8. No riddles. No cross-NPC re-tell apart from M8.

## Check 5: rejected features

- Gates and plants (A2, A16): the rejection holds. Gates are unused in m01-m10 and add steps the story does not need (NEW_FEATURES_DIGEST.md:31, :36; LIFT_LIST.md:210).
- Card revocation (apply-actions.js:670-686): the rejection holds. It would lock the player out of the server room and the VM flags.
- Screen lock (apply-actions.js:1176-1191): a cheap extra and safe, but it does not show an act on its own.
- A24 ops log: the rejection holds, and the reason is stronger than the plan gives. See the comparison below.

No better pick for rows 3 and 11 that avoids the VM-flag path has turned up. The fix for B1 is a trigger choice inside C1, not a different feature.

## Check 6: solvability

C1 adds no route around the VM flags. The flag station (erb:2320-2412) and the naming gate are unchanged, and the kit carries forward unchanged. A KO on the clearout record (M5) must not drop anything that counts as audit or clock evidence. As planned it drops only the locker key, which is fine.

## C1 compared with PX's proposal (shortened per the coordinator)

PX's claim is confirmed. No eventMapping can write an authored ops-log row at runtime. Rows come only from server-side player actions through `write_log_row!` (callers: app/models/break_escape/network_ops.rb:146-646, mfa_sign_in.rb:181-389, cached_credentials.rb:59, network_access.rb:309) and from seed rows (game.rb:10178-10180). apply-actions.js has no ops-log action, and `ops_log.rb:99-103` `with_events` is test only. A24 would need engine work, so PX's withdrawal in favour of C1 is right.

PX's Off-Duty Agent line does add something to C1: it gives the witness a reaction to the clear-out, so the act is seen by someone other than HaX. That helps with M8, because the witness can report it and HaX can stay out of it. Keep it once-only, gate it on the player being in the break room, and make it plain ("He's taking stuff out of his locker. In a hurry.").

## Severity table

| Id | Sev | Area | Fix in one line |
|---|---|---|---|
| B1 | Blocker | Weakest route | Trigger the act on a beat every naming route passes, or accept a debrief-only mention |
| M1 | Major | Row 3 cause | Drop row 3 from C1's case unless the leash check fails |
| M2 | Major | Reload | Globals plus room_entered re-application; old latch finishes a lost timer |
| M3 | Major | Server unlock | unlock_object refused; settle the key handover, including the held-key case |
| M4 | Major | Mapping scope | Per-record mappings, room-loaded registration, re-apply on entry |
| M5 | Major | KO/fight | Own globalVarOnKO, appended KO/hostile mappings, room-neutral credits |
| M6 | Major | Story | Lines 1, 6, 7, 8 against the top-shelf, unzipped-and-empty bag |
| M7 | Major | Agency | Give B a benefit or A a cost; fix the confrontation branch for A |
| M8 | Major | Told twice | Gate erb:1399-1403; HaX out of the room or one report line |
| m1-m9 | Minor | Various | See above |

Counts: 1 blocker, 8 major, 9 minor.

## Verdict

Revise. C1 is the right shape for row 11, and A24 is not available without engine work. As written, though, it misses the brisk route (B1), its outcome A cannot run on the server (M3), and its lines contradict the locker (M6). Fix B1, M3, M4 and M6 before R2.

## Planner response

- **B1: fixed.** The act now triggers on `found_badge_audit` (Netherton refuses a name without it, ink/m08_director_netherton.ink:297-301). It is shown in `main_lobby`, which every route from the archives to the director's office crosses (erb:1737, :639-643, :2426). See the plan's C1 "Triggers" and "What the player sees" (fast route).
- **M1: fixed.** Row 3 is no longer claimed. See the Header and "Rows not lifted".
- **M2: fixed.** The string global `ns_move` holds the phase, and each record re-applies its visibility on `room_entered`. The tidy keeps the existing room-entry latch as its clock, which survives a reload. No `delayMs` timer and no saved patrol. See C1 "Phase global" and "The tidy keeps its old clock", and probe item 3.
- **M3: fixed.** Outcome A no longer unlocks anything. The locker stays locked and full, and the player opens it with the key he hands over now (`gave_locker_key`) or with picks. See C1 "Outcomes".
- **M4: fixed.** Every record has its own mappings, appended last on its own list, with re-application on `room_entered`. The lobby record lives in the start room. See C1 "Records" and probe item 1.
- **M5: fixed.** All three records carry `globalVarOnKO: nightshade_ko`. The KO, hostile and fight-opener entries for the new records are appended last, and the ERB loops are not edited. The credits get a room-neutral KO line. See C1 "Records" and proof item 7.
- **M6: fixed.** The lines now follow the locker as it exists: he empties the bag into his pockets and leaves it on the top shelf, unzipped (lines 2, 7, 8, 9).
- **M7: fixed.** Row 3 is dropped (M1), so balance in the choice is no longer claimed. Outcome A sets `clearout_stopped` instead of `accused_nightshade`, and the confrontation gets its own branch (line 12) ahead of the :161 fallback.
- **M8: fixed.** HaX in person is hidden while `ns_move == "locker"` (out on a coffee run), so the text at erb:1399-1403 stays true. The Off-Duty Agent is the witness (line 11).
- **m1: fixed.** The latch's existing guards stay, so a looted locker is never tidied. The looted knot covers the meeting.
- **m2: fixed.** A tip-off before the interview now also moves him (the interview is not required). See C1 "Outcomes".
- **m3: fixed.** The latch is named as ATHENA's (`receptionist_ai`) throughout.
- **m4: fixed in part.** The walk fires on `conversation_closed`. The line "I'll be here when you come back" stays on purpose: he says it, then walks out, so the player sees it broken (logged under Calls taken).
- **m5: fixed.** `mole_identified` sets `ns_move = "done"`, and both new records hide on it.
- **m6: fixed.** `walkOut` with `timeoutMs` replaces `patrolOverride` plus `setVisible`.
- **m7: fixed.** The 120 s timer is gone. The 240 s tip-off still waits while a minigame is open, and the plan no longer says "mid-VM".
- **m8: fixed.** Line 12 now says what happened.
- **m9: fixed.** The desk variant is cut. The empty spot where he stood is what the player sees.
- **Probe additions: fixed.** C2 now covers room-load registration, reload, walkOut from `conversation_closed`, the KO on the extra records and the witness bark. The server-refusal item is no longer needed (M3).
