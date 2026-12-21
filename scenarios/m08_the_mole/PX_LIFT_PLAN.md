# m08 The Mole: player-experience lift plan

## Header

- Mission: m08 The Mole. Worktree `.claude/worktrees/mi3`, branch `design/mi3-m08-px-lift`, base commit read: `71fd574e35`. erb = `scenarios/m08_the_mole/scenario.json.erb`.
- Current rows (PX R6 plus the 21 Dec refresh): 4,4,3,4,3,4,4,4,4,4,3,4. Open counts 0/0/0/0. The rows this plan targets are design-level.
- PX's `LIFT_LIST.md` has no m08 section yet (its line 110 lists m08 as not done). The causes below come from the PX reviews.

| Row | Score | Cause |
|---|---|---|
| 3 Agency | 3 | The main consequence the player can cause is the tip-off (accusing out loud, a seen locker pick, a KO, or the four-minute breach clock). The tip-off sets a latch that empties the locker while the player is in another room (erb:763-769 runs on entry to any room except the lab and the break room). The cost reaches the player as a later text (erb:1399-1403) and an emptied holdall, never at the moment it happens (PX_REVIEW_R1:17 "the tip-off's cost is never seen"; coherence_notes M5). Fate and leash items were closed or accepted (R4 m7/m8, R6 m9 "KO is the fate"). |
| 5 Physical threat | 3 | "Read, not shown": the threat in the room is scratches on the locker and a wiped stick (PX_REVIEW_R3:15). Nightshade stands still in the lab and waits in the suite. The only fight is one the player starts (R2:21). |
| 11 Antagonist acts | 3 | "Acts are reported or read, not seen" (R3:21): the ATHENA tell (erb:786-791), a lab bark (erb:2575-2580), HaX texts (erb:1483-1488) and the unseen tidy. |

All three rows share one cause: the mole's only act happens off screen. This plan puts that act on screen, in the room, at the moment the player's choice causes it.

## Changes

### C1. The clear-out: Nightshade empties his locker where the player can see it (M, no engine work expected; probe first)

**Rows lifted.** 11: he acts in the world during play, and the result is seen (his empty bench, then him at the locker). 5: the antagonist is in the room with the player, destroying evidence within reach. 3: the tip-off the player caused shows its cost at once, and at the locker the player chooses whether to stop him, which changes what the locker holds and what the confrontation, board and credits say.

**Mechanism (scenario only).**
- A new hidden NPC record, `nightshade_clearout`, goes in `break_room`, standing at locker 0x47 (erb:2963). It uses the same sprite, voice and `globalVarOnKO: "nightshade_ko"` as `agent_nightshade`, with `storyPath` set to a new `ink/m08_nightshade_clearout.ink`. This follows the existing two-record pattern (`agent_nightshade` / `nightshade_confrontation`).
- A new global, `nightshade_clearing`, latches when the tip-off fires (`global_variable_changed:nightshade_tipped_off`) while `nightshade_interviewed`, he is not down, the mole is not named and the fate is not decided. With it:
  - `agent_nightshade` walks to the lab's west door (`patrolOverride`, the ca15 pattern), then `setVisible: false` after a short `delayMs`. If the player is in the lab (for example straight after accusing him there), they watch him leave for the break room.
  - `nightshade_clearout` becomes visible (`setVisible: true`). If the player is in the break room at that moment, use `walkIn` from the lab door instead.
  - The `nightshade_desk` observation gets a variant while `nightshade_clearing`: "His chair is pushed back. His coat is gone from it."
- The tidy moves. The existing room-entry latch (erb:763-769) gains `globalVars.nightshade_clearing !== true`, so a tip-off from an interviewed mole no longer tidies on the player's next entry into any room. New mapping: `global_variable_changed:nightshade_clearing`, `delayMs: 120000`, condition `clearout_met !== true` (plus the existing guards: nothing taken, not down, not named), sets `nightshade_tidied` and `nightshade_clearing: false`, hides `nightshade_clearout` and shows `agent_nightshade` again. 120 s comes from the map, not from playtest timings: from the server room, a player who reacts to HaX's text at once crosses four rooms (ops floor, lobby, lab, break room), which takes well under a minute of walking. The owner's 240 s breach clock (erb:1343, :1351) is not touched.
- When the player meets him (`room_entered:break_room` while `nightshade_clearing`), `clearout_met` is set and the conversation opens on him (`conversationMode` as the suite uses, no `disableClose`). Closing the chat without choosing counts as letting him finish (`conversation_closed:nightshade_clearout` while no choice global is set leads to the B outcome).
- Outcome A, "stop him": sets `clearout_stopped` and `accused_nightshade` (if not already set; tipped_off is already set, so no second tip-off text fires). The `unlock_object` action opens `nightshade_locker` for the player. He walks out (`walkOut`) and reappears at his lab bench. The locker keeps its full contents: no tidy, the holdall is not emptied.
- Outcome B, "let him finish": sets `nightshade_tidied` at once. He walks out (`walkOut`) and returns to the lab. The emptied variants that already exist (erb:2974, 2997-3003, 3035-3041, 3063-3068) apply.
- Looted variant (the player emptied the locker first). On the clean-route four-minute mapping (erb:1410-1416), also latch `nightshade_clearing_looted`. He goes to the locker the same way, finds it empty and comes back. There is no choice: if the player is in the lab or the break room they see it and get two lines. This gives the route where the player beats him to it an act of its own.
- Fallback where the clear-out cannot run (he was never interviewed, or the tip-off came from a source he cannot walk on, such as a KO'd mole): the old room-entry latch stays as it is.

**What the player sees, by route.**
- *Thorough (VM work in the server room, then the break room for the post-it):* the breach text at entry. Four minutes later, mid-VM, HaX: "That's the four minutes. He'll have read your route by now, and he'll be moving." If the player leaves at once, the lab bench is empty (coat gone), and in the break room Nightshade is at locker 0x47 with a holdall half-zipped while HaX watches from the corner. The player chooses A or B, and the locker, the confrontation, the board and the credits follow from it. If the player stays on the VM, at 120 s he finishes. The next lab visit shows him back at his bench, and the locker holds the existing emptied variants. HaX's existing text (erb:1399-1403) still points to the locker. So the act is seen as his empty bench, his return and the emptied locker, not only told.
- *Brisk (accuses out loud after the audit, names fast):* accusing him in the lab (suspect_nightshade.ink:117-125, "I'll be here when you come back") fires the tip-off. The chat closes and he walks straight out of the west door, which visibly breaks the line he has just said. If the player follows, he is at the locker. If the player names him within 120 s, the naming guards end the clear-out (mole_identified hides `nightshade_clearout`; the suite record takes over as now).
- *Brisk on a clean route (the locker looted first):* the looted variant above.
- *Rough (fights):* punching him at the locker uses the existing pre-naming KO rules through `globalVarOnKO: nightshade_ko`, which also hides `agent_nightshade`. A KO keeps the bag full. The credits read nightshade_ko as now.

**Friction and why it pays.** At most one extra walk and one two-option chat, and only for a player who chooses to react. It turns HaX's "four minutes" from a timer the player hears about into a chase the player can win, lose or ignore, and the player sees which happened. The deduction is not given away. Clearing a locker after the building learns a hunt is on is suspicious, not proof; HaX's existing text (erb:1390-1394, "An emptied bag only proves someone tidied up... The door audit still decides who.") still applies, and Netherton's naming gate (audit, clock, row confirmation) is unchanged.

**Files and anchors.**
- erb `agent_nightshade` eventMappings (ends about erb:2580): append the clearing walk-out, the hide, and the show again on `nightshade_clearing` false. erb `nightshade_desk` (about erb:2595): `observationVariants`.
- erb `break_room` npcs (erb:2788+): new `nightshade_clearout` record, `hidden`/visible false at start. Append mappings for the meeting and the walk-out on each outcome. Also append one `agent_0x99_person` mapping, a bark when he arrives with the player in view (`whenInView`).
- erb HaX list: append the `nightshade_clearing` latch, the 120 s tidy, and the looted latch (eventMappings last, then `check_mapping_index_drift`). Add the `nightshade_clearing !== true` guard to the latch at erb:766. That is a condition edit, so no index moves.
- erb globals (about erb:3400): declare `nightshade_clearing`, `nightshade_clearing_looted`, `clearout_met`, `clearout_stopped`. The credits block (erb:267-275) gets one variant line for `clearout_stopped`.
- New ink `ink/m08_nightshade_clearout.ink` (knots `start`, `stop_him`, `let_him`, `looted`). `ink/m08_nightshade_confrontation.ink` opening (the tidied branches): one line on `clearout_stopped`.
- STORY_FACTS section 4 "Who learns..." and section 8: record the clear-out.

**Spoken lines (all new; voiced unless marked).**
1. Narration (clearout:start): "Nightshade is at locker 0x47, a holdall open on the bench. He zips it halfway when he sees you."
2. Nightshade: "Agent. Personal things. I'll be a minute."
3. Choice (not voiced): "[Step away from the locker, 0x47. (Out loud: HaX is listening.)]"
4. Choice (not voiced): "[Say nothing. Let him finish.]"
5. Nightshade (stop_him): "As you like."
6. Narration (stop_him): "He leaves the bag where it is and walks back to the lab. The locker stays open."
7. Narration (let_him): "He zips the holdall, shoulders it and walks past you. The locker door swings shut on an empty shelf."
8. Narration (looted): "Nightshade is at locker 0x47, looking at the shelf you have already cleared."
9. Nightshade (looted): "You've been thorough."
10. HaX in-person bark on his arrival: "0x47. I didn't know you kept anything down here."
11. Confrontation, `clearout_stopped` branch: "You stood between me and my own locker. I knew then."
12. Credits variant (text, not voiced): "GO-BAG: He went for it. You stood in his way."
13. Changed HaX phone text (not voiced), erb:1488: "That's the four minutes. He'll have read your route by now." becomes "That's the four minutes. He'll have read your route by now, and he'll be moving."

Lines 1-11 run through npc-dialog-review before voicing. Line 11 must not repeat lines 5-6 (it gives his reading, not the event).

### C2. Probe slice for the unproven paths (S, no engine work expected)

Before C1 is built: a test scenario (`scenarios/test_clearout_walk`, or an addition to an existing `test_*` scenario) with two rooms and a locker, to prove the paths C1 relies on: `patrolOverride` to a door tile followed by `setVisible: false`; a hidden record in a second room shown on a global while that room is not loaded and while it is loaded (`walkIn`); `unlock_object` on a key-locked container, which must be accepted by the server (cheat-resistance policy); and a KO of the second record setting the shared `globalVarOnKO` and hiding the first. If `unlock_object` is refused by the server for a key container, outcome A hands over the key instead (`give_item` of `nightshade_locker_key`, a spoken line "Take it." added to line 5). That fallback is decided in the probe and needs no owner call.

## Build slices

1. **Probe (C2).** Test scenario plus node tests (plain node, add new engine imports to the harness copy lists if any) and a short live proof of the four paths. Output: which outcome-A route (unlock or key) the build uses.
2. **Scenario wiring (C1, erb).** New record, mappings appended last, latch guard, globals, desk variant, credits line, HaX text 13. Checks: validator, `check_mapping_index_drift`, dungeon graph regenerated (commit m08's graph only), no room edits.
3. **Ink (C1).** New `m08_nightshade_clearout.ink` and the confrontation line. Checks: ink compile, `tools/run-ink-routes.sh` (new routes: stop, let, looted, KO at the locker, naming during the clear-out), and a grep of tests and goldens for the edited ids and the text at erb:1488 (HaX texts are pinned in m08 tests and route JSONs).
4. **Docs and voicing.** STORY_FACTS; npc-dialog-review on lines 1-11; TTS for those lines; the stored TTS room-order test.

## Live-proof checklist

Real tap-to-walk talks from the front, seeded VM flags where needed (proofs never edit a game row), PROOF_BRIEF_RULES pasted into the brief.
1. Accuse Nightshade in the lab after the audit: he walks out of the west door on screen. His bench is empty and the desk variant shows.
2. Follow him: he is at locker 0x47 in the break room, HaX's bark shows, the chat opens. Choose A: the locker opens and holds its full contents, and he is back at his bench later.
3. New game, same route, choose B: he walks past, and the holdall, stick and brief read emptied.
4. Breach route: stay in the server room past 4 min + 120 s. The tidy latches without a meeting, the lab shows him back, and the locker reads emptied with one HaX locker text.
5. Looted route: loot the locker, enter the server room, and be in the break room at four minutes. Lines 8-9 play.
6. Punch him at the locker: KO, nightshade_ko set, the lab record stays hidden, and the run reaches the credits.
7. Both main routes (thorough with A, brisk with B) to the credits. The confrontation line 11 shows only on A, and the credits GO-BAG line matches the outcome.
8. Rewind timers with `_timerStartTimes` rather than waiting in real time, and keep main's 60 Hz feel.

## Owner calls

None. Every call here is a story or scenario call (m08 is m04 onward), and no change needs new art, engine work or money. If the probe finds a path that needs engine work, that item returns to BE0 as an owner call before the build.

## Calls taken (logged)

- **The clear-out can be seen, and that hints at the mole.** Taken: the act is the point of rows 5 and 11, it happens only after the player's own action or the owner's breach clock (M8-1 a), clearing a locker is not proof, and the naming gate still needs the audit. The alternative (a tidy that stays unseen) leaves all three rows at 3.
- **120 s at the locker.** Taken from route length, not from playtest timing. The 240 s breach clock stays.
- **Stopping him counts as an accusation.** Taken: it is said out loud in front of HaX, it fits the existing "out loud" rule (suspect_nightshade.ink:117), and it gives option A a stated cost when chosen.
- **M8-4 (Tomb Gamma) stays held.** This plan does not touch lock_in or gamma_asked.

## Rows not lifted by this plan

- Row 11 on a run that names him within four minutes of the breach, with the locker untouched (mostly runs with seeded flags). He is never tipped off, so he gets no clear-out and the run keeps the tell only (ATHENA's bark and his lab bark). A real player doing the VM work almost always passes four minutes. The plan accepts this rather than shortening the owner's clock.
- Coherence risk for the reviewer: HaX in person sits in the break room, so her existing unseen-route text (erb:1402, "...not by you") now sits beside a scene she could have watched. The text names no locker by rule. If a reviewer counts this, the cheapest fix is one phone-text rewording.
- Rows 1, 2, 4, 6-10 and C are not targeted.

## New features considered

Source: `tmp/handover/missions/NEW_FEATURES_DIGEST.md` (21 Dec). Its line refs may be a few off. Features it lists as unverified (A18-A24, N12-N16) are not relied on here.

| Family | m08 already uses | Could use, and rows | Chosen |
|---|---|---|---|
| Office life | Relief watch with needs, chatter and once-only exchanges; Junior Analyst; Off-Duty Agent as locker witness; HaX in person in the break room | Witness barks on the clear-out (rows 5, 11); a coffee-run window to beat him to the locker (row 3) | HaX's one witness bark (C1 line 10). A coffee-run window would add a second timer to the same race. Left out. Nightshade is a plot-located story NPC with no needs, so `patrolOverride` on him is allowed (the skill forbids it only for needs NPCs). Validator V2 "story NPC leaving room" is expected as a warning and is intended. |
| Physical security devices | RFID clone at the server-room reader (A3), badge printer PIN, lockpicks, PIN safe, suite keypad, key locker | Gated doors (A12); capture proof (A16) and item plants (A17: keylogger, rogue USB); network jack (N1); ops log reader (A24) | None. **Gates:** no m01-m10 mission uses one, and no m08 door has a tailgating beat. A gate would add a door rule but no antagonist act, so rows 3, 5 and 11 stay where they are. **Plants:** a grep of m01-m07 `scenario.json.erb` for keylogger, `rogueDevice`, `captureProof`, `networkJack` and `gate` finds nothing. The one `requiresItem` (m02 erb:4177) is the field kit, not a plant. Plants are proven only in `lab_physical_pentest`, so requiring them in m08 would break the cumulative kit. They are player acts, which serve row 4, not the mole's acts. **Ops log:** `logSources` is allowed only in `test_ops_*` / `demo_ops_*`, the read side is unverified, and the server writes rows only for player actions. The schema has no action that wipes a row. A mole who wipes the log is therefore engine and validator work for little gain over C1, which already shows the mole acting. |
| Threat that acts | The tell (ATHENA bark, lab bark), the HaX clock texts, the unseen tidy | The mole walks, clears and is met in the room (rows 3, 5, 11); `revoke_card` on the player's clone (rows 4, 11); `lock_screen` on a terminal (row 11) | The clear-out (C1): one act seen in the room that lifts all three rows, using walk and visibility machinery, probed first in C2. **Card revocation**, reconsidered: the action exists (`revoke_card`, which adds to `revoked_card_ids`), and revoked cards and clones open nothing. Revoking the clone on tip-off would lock the player out of the server room, where the VM flags are relayed. The tip-off usually fires during the VM work, so this would block required flags. Revoking only after the flags are in would be seen by few players and adds nothing C1 does not already do. Rejected. **Screen lock:** his desk already reads as session-locked, so `lock_screen` would change nothing the player can see. Rejected. |
