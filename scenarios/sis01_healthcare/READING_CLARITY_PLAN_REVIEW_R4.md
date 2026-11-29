# sis01 reading and clarity plan: delta review, round 4

Subject: `scenarios/sis01_healthcare/READING_CLARITY_PLAN.md` (499 lines on disk 2026-11-29), against the round 3 findings and the Planner response in `READING_CLARITY_PLAN_REVIEW_R3.md`. Read only; nothing staged or committed.

## Check 1: round 3 outcomes

All ten are in the plan and correct.

- **P1 (C40).** `:345` now deletes only the `bark` and `barkDelay` fields; both mappings stay. Matches 5.5 `:350` and the drift check at `:455`. The validator accepting an action-less mapping is left to the builder, which is the right place for it (existing mappings with only `completeTask` or `unlockAim` show the shape is normal; a mapping with neither is not yet shown anywhere, so the build check matters).
- **P2 (reload twins).** 5.5 `:352` and `:370`. Claim confirmed below (Check 3).
- **P3 (ICO skip).** Rows 29 and 30, C35f `:341`, `:154`, and the route in 7.2 (`:453`).
- **P4.** `:163` and D3 `:473` say aim 2 stays hidden until Assess Ward 7 completes or Ravi's briefing reveals it.
- **P5.** C15a now reads "62 → 7, net −55".
- **P6, P7.** DC1 and DC12 rows carry the exemption and the `not asked_register or` drop.
- **P8.** Decisions run D1 to D7 with no gap and every reference resolves (grep of `\bD[0-9]+\b` finds D1 to D7 only, plus one stray, see M2).
- **P9.** Task ids `advise_helen_ransom` and `tell_hartley_disclosure`, both `manual` and `optional: true` (`:340`); the bed-patient sentence at `:25` is corrected.
- **Arithmetic.** Scenario subtotal 3,705 and objectives 1,103 are in 1.2.

## Check 2: the appended-mapping list

**The fixer's report does not contradict itself.** "Helen (6) and Hartley (2)" are the new array indices (Helen's array has 6 entries, 0 to 5; Hartley's has 2, 0 to 1), not counts. The total is **11**, and the plan's own table (`:354-364`) and its closing line (`:368`) say so.

Existing array lengths, rendered from `scenario.json.erb` by ERB then JSON parse: Sarah 23, Ravi 8, Helen 6, Hartley 2. Array starts in the file: `:804`, `:1768`, `:2285`, `:2363`. These match the plan's header column and give the stated indices.

All 11 are new. None already exists.

| NPC | New index | Event | Condition | Action |
|---|---|---|---|---|
| Sarah | 23 | `global_variable_changed:patient_bed4_deceased` | `value === true` | skipTask `bed4_estimate` |
| Sarah | 24 | `game_loaded` | `patient_bed4_deceased && !bed4_escalated && !sarah_given_soon_estimate` | skipTask `bed4_estimate` |
| Sarah | 25 | `global_variable_changed:network_isolated` | `value === true && ransom_advice !== ""` | completeTask `advise_helen_ransom` |
| Sarah | 26 | `global_variable_changed:network_isolated` | `value === true && patient_disclosure !== ""` | completeTask `tell_hartley_disclosure` |
| Sarah | 27 | `game_loaded` | `ransom_advice !== "" && network_isolated` | completeTask `advise_helen_ransom` |
| Sarah | 28 | `game_loaded` | `patient_disclosure !== "" && network_isolated` | completeTask `tell_hartley_disclosure` |
| Sarah | 29 | `global_variable_changed:debrief_started` | `value === true && !ico_notified` | skipTask `helen_ico_advisory` |
| Sarah | 30 | `game_loaded` | `debrief_started && !ico_notified` | skipTask `helen_ico_advisory` |
| Ravi | 8 | `global_variable_changed:siem_missed_alerts` | `value === true` | bark naming the four real alerts |
| Helen | 6 | `global_variable_changed:ransom_advice` | `value !== "" && network_isolated` | completeTask `advise_helen_ransom` |
| Hartley | 2 | `global_variable_changed:patient_disclosure` | `value !== "" && network_isolated` | completeTask `tell_hartley_disclosure` |

Totals: Sarah 8 (23 to 30, array grows 23 to 31), Ravi 1, Helen 1, Hartley 1 = 11. This reconciles with round 3's nine: nine was Sarah 2, Ravi 1, Helen 3, Hartley 3; moving four twins to Sarah gives Sarah 6, Helen 1, Hartley 1, Ravi 1 = 9; the ICO pair makes 11.

Each is appended last in its NPC's array (new index equals current length, no gaps, no existing index moves). Global names and defaults check out in the scenario: `ransom_advice` and `patient_disclosure` default `""` (`:240-241`), `ico_notified` false (`:227`), `debrief_started` false (`:255`), `siem_missed_alerts` false (`:167`). The ink sets `ransom_advice` and `patient_disclosure` only in Helen's and Hartley's own files (`npc_helen.ink:274-286`, `npc_hartley.ink:155-164`), so no other path changes them.

**M1 (minor).** The table gives no `onceOnly` and no field names. The existing twin pairs set the pattern: the event mapping has `onceOnly: true` (`:7` bypass skip) and the `game_loaded` twin has none (`:8`). Say so for 23, 25, 26, 29 (onceOnly) and 24, 27, 28, 30 (none), and for Helen 6 and Hartley 2 (once-only is safe; the completion is idempotent either way).

## Check 3: registration timing

Confirmed. `loadNPCsForRoom` runs from `rooms.js:1027` on room load and from `game.js:2246` for `gameScenario.startRoom` (always `ward_7`, even on reload). `registerNPC` calls `_setupEventMappings` (`npc-manager.js:402-403`). Nothing unregisters an NPC when the player leaves (`unregisterNPC` has no caller outside the manager). `game_loaded` emits at `game.js:2663`, after the start room only. Rooms: Sarah in `ward_7` (start), Ravi in `it_security_office` (locked), Helen, Hartley and Sharma in `major_incident_room`.

| Mapping | Host room | Can the event fire before the room has loaded? |
|---|---|---|
| Sarah 23 to 30 | start room | No. Always registered, including at `game_loaded`. |
| Ravi 8 (`siem_missed_alerts`) | IT office | No. The only writer is the SIEM minigame (`siem-dashboard-minigame.js:894-898`) on Ravi's laptop, which is an object in that room, so the player is inside. |
| Helen 6 (`ransom_advice`) | incident room | No. Only Helen's own ink sets it (`npc_helen.ink:274-286`), so she is registered while the player talks to her. Before the cut the condition is false and Sarah 25/27 take over. |
| Hartley 2 (`patient_disclosure`) | incident room | No, same reasoning (`npc_hartley.ink:155-164`). |

The two answer-triggered mappings cover "answer after the cut". Sarah 25/26 cover "answer before the cut", Sarah 27/28 cover reload, and none of the cases is left to a mapping whose room may be unloaded. No miss found.

## Check 4: the ICO skip (Sarah 29 and 30)

**Trigger is right.** `debrief_started` is set on every route that ends the response: Sarah's relay on `ico_deadline_missed` (`scenario.json.erb:919-925`, `setGlobal debrief_started`), and Sharma's drug-library-and-backup mappings (`:2424`, `:2432`). The timer only fires when `!ico_notified` (`:674`), so the deadline branch always has the condition true. Sarah's mapping is on a start-room NPC, so it hears the relay's own `setGlobal` change. A player who debriefs with the ICO unsent also hits it. The `game_loaded` twin (30) re-applies the skip on reload and does nothing once `ico_notified` is true.

**A skipped task does complete later.** Client: `completeTask` returns early only for `completed` or `completing` (`objectives-manager.js:787-789`); `skipTask` sets `skipped` and its comment states "A skipped task can still be completed later" (`:1034`). Server: `complete_task!` checks only for `completed` (`game.rb:5733`); `skip_task!` is documented the same way (`:5877`). Helen's late send is tagged `#complete_task:helen_ico_advisory` with `ico_notified = true` (`npc_helen.ink:110-116`). So the late send ticks it.

**Aim 3 is not closed too early.** Aim 3 has an `aimCompleted` unlock, not a global one, so `isStoryGated` is false and the skip POST runs even if aim 3 is still locked when the 45-minute timer fires; `checkAimCompletion` (`:1281-1282`) and `check_aim_completion` (`game.rb:7650`) still need the other required tasks (`ravi_signoff`, `david_safety_case`, `authorise_isolation_panel`) settled. Skipping early only removes the ICO from the blocking set; it does not complete the aim.

**M2 (minor).** `D173` appears at `:243` and `:276` with no explanation in the plan. It is an id from an earlier decision log, and a stand-alone reader will take it for a seventh-plus decision. Replace with "the owner-approved SIEM-miss pair".

**M3 (minor).** Three wording and coverage nits around the ICO skip. (a) `:154` says "a new Sarah mapping" (singular); two are added. (b) The route in 7.2 (`:453`) says "aim 3 completes" on the deadline-missed route, which only holds once the three sign-off tasks are done; say "aim 3 no longer waits on the ICO". (c) Add the case "deadline fires while aim 3 is still locked" to the route, because the skip then lands on a task in a locked aim and should be seen to show correctly when aim 3 opens.

## Check 5: totals and stand-alone

- **1.2 columns:** before 2,649 + 6,564 + 1,163 + 4,799 + 1,010 = 16,185; after 1,420 + 5,630 + 990 + 3,705 + 1,103 = 12,848, stated "about 12,850", so (16,185 − 12,850) / 16,185 = 20.6%. Run: before 1,250 + 3,974 + 2,232 + 4,260 + 548 = 12,264 ("12,260"); after 660 + 3,360 + 2,070 + 3,270 + 580 = 9,940; 2,320 / 12,260 = 18.9%. Both hold. The difference from round 3's 12,870 is exactly the two round 3 corrections (−30, +8). Sections 0 and 1.2 and the closing percentages agree (20.6% and 19%). I did not re-derive the per-change ink counts; round 3 did, and none changed.
- **Stand-alone:** no review references, round numbers or reviewer text (grep for `round [0-9]`, `reviewer`, `R[1-4]`, `finding`, `handover` finds nothing relevant). The C, Q and DC ids are the plan's own. Decisions D1 to D7 are consecutive and every reference points at a decision of that name (D7 deeper cut, D6 Q1 quiz, D4 bypass, D3 Bed 4). Only `D173` (M2) leaks.
- **Count consistency:** `:368` and `:455` say eleven; `:152` and `:340` match the two new tasks; the "Helen (6), Hartley (2)" wording appears nowhere in the plan.

## Severity table

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | none |
| Major | 0 | none |
| Minor | 3 | M1 (`onceOnly` and field names missing from the 5.5 table), M2 (`D173` unexplained, `:243`, `:276`), M3 (ICO skip wording and one extra route, `:154`, `:453`) |

## Verdict

**Build.** Every round 3 outcome is in the plan and correct. The appended-mapping list is right: 11 new mappings (Sarah 8 at 23 to 30, Ravi 1, Helen 1, Hartley 1), array lengths 23, 8, 6, 2 confirmed from the rendered scenario, all appended last. No hosted mapping can miss its event for want of a loaded room. The ICO skip has the right trigger and the late send does complete a skipped task, on both client and server. Totals hold. M1 to M3 are one-line edits the builder can make as it goes. No further review round is needed.
