# m01 First Contact: lift plan 2

Status: plan only, built by MI1 after a handover. Tree: design/m01-lift-2, off design/m01-door-log at faf5729021. `erb` = scenario.json.erb (search with `ruby tools/scenario_grep.rb`, never read its Ruby header). Short ink names: phone, debrief, derek, kevin, sarah, briefing. Line numbers are at faf5729021; re-find each anchor by its quoted text. Items marked [builder: confirm] were not checked by the planner.

Aims: fun with minimal friction; no answers given unless the player opts in; plain, brisk lines that never repeat what the player just heard; stakes through action.

Settled and not reopened: Derek's wipe is option A (IT room, both routes); both debrief lines about the paper log stay; the launch route is an operational fail, never a game fail. VM flags stay required. Credits at the end, warning before the debrief. The four re-art rooms (reception, which becomes room_m01_reception, main office, Derek's office, conference) get no map or tile edits here.

## 1. Rows, evidence and what lifts them

| Row | Evidence for the 3 | Still true on this tree? | What lifts it |
|---|---|---|---|
| 1 No repetition | PX_REGRADE_533.md:39: debrief:910 then :933 tell who approved the deaths twice; post-device report then debrief tell "42 to 85" twice in 20 s. | Fixed in files. "ran the numbers" no longer exists (only debrief:923 "Derek calculated deaths and signed off on them." remains). The post-device fold is in: phone:530 sets m01_reported_after_device and the debrief skips the figures (FIX_REVIEW_DOORLOG.md note 1). Sarah's IT-room question is gated (sarah:73 `not asked_it_location`). | No change. Check owed: one live route that asks Maya both room questions, asks HaX to decode after taking the guide, then plays a non-launch debrief through "Who is The Architect?". The examine-popup-plus-toast double is engine (MS2), not this plan. |
| 2 Fun | PX_REGRADE_533.md:40: opening cut proven only in files; debriefs 26-46 lines; three yeses before the debrief. | Partly fixed. The call now has one choice (phone:616, comment :621-624) and opens "Good work in there. Let's go through it." (phone:613); "Give me a minute." now replies (phone:541). Opening still unproven live. Debrief length unchanged. | C2 (a jolt from the antagonist between report and confrontation) and C4 (the KO beat). Check owed: the opening live (lines, popups, seconds from load to first tap). |
| 4 Digital threat | PX_REGRADE_533.md:43: "ENTROPY still sends nothing the player reads in play." | Partly. The wipe now shows on the IT Monitoring Station (erb:2194 observationVariants, erb:2203-2204 textVariants "Entries: 0 / Export deleted") and Kevin says it (erb:2050-2054). It is seen only by a player who opens the station; nothing from the enemy reaches the player's own screen. | C2: Derek texts the player after the report. Check owed: the wipe variant seen live. |
| 5 Physical threat | PX_REGRADE_533.md:44: thorough runs never see Derek before the confrontation. | Fixed in files. The walk-on moved to the IT room and fires on both routes after the server room (erb:2164-2170, condition reads no break-room flag). | No change. Check owed: camera proof on the brisk and thorough routes; the west-door approach is a 0.8-tile strip between servers3 and desk1, passable on paper only (FIX_REVIEW_DOORLOG.md note 3). |
| 11 Antagonist acts | PX_REGRADE_533.md:45: "Derek's acts still cost the player nothing they must handle." | Still true. The door log is not clue-bearing (PX_LIFT_PLAN.md:19), so the wipe's only cost is a debrief line, and debrief text alone does not count (line-patterns.md, "Costs are stated on the choice and shown in the building"). | C1 names the cost in the room, as it happens, and points at the one route left open (Kevin's paper log). C2 adds a second act with a consequence: Derek knows, and says so before the confrontation. |
| C Coherence | PX_REGRADE_533.md:42: N2, HaX's "Backup has Derek" text against Derek's on-screen walk-out on surrender, untimed since R3. | Unsettled. | C3: one surrender leg; if the text lands mid-walk, move it to Derek's npc_left. |

## 2. Changes, by lift per unit of work

### C1. Kevin says what the wipe costs (rows 11, 4; S)

Now: Derek stops at the station, says "You've been in my server room. I'll want to know why.", walks out. Kevin, if up and the player is in the room, says "He's just wiped the server room door log. My flagged entries, the lot. Right in front of me." (erb:2054). The player loses nothing they know of until the debrief.

After: Kevin's line says what is left and where, depending on whether the player already carries his paper "IT Incident Log" (erb:2209-2216, onPickup sets doc_it_incident_log).
- Not carrying it: `He's just wiped the server room door log. My paper log on the desk is the only copy left.` (18 words)
- Carrying it: `He's just wiped the server room door log. Hang on to my paper log. It's the only copy left.` (19 words)

The screen record is the option that closed; the paper log is the route left open. The debrief lines from the door-log slice then pay it off. This is a pointer to optional evidence, not a puzzle answer, and the player reads the paper log themselves.

Files and ids: erb, kevin_park eventMappings. Retire the S3 row (erb:2050-2054) in place: `"condition": "false"`, `_comment` "retired: split by paper log, see the two rows appended below". Append last on kevin_park, two rows, each a copy of the retired row (same eventPattern `global_variable_changed:m01_derek_walk_done`, onceOnly, delayMs 600, whenPerceivable) with the old condition plus `&& globalVars.doc_it_incident_log !== true` (line a) or `&& globalVars.doc_it_incident_log === true` (line b). [builder: confirm] doc_it_incident_log is a declared top-level global that mapping conditions can read (the debrief reads it as a VAR); if it is not, declare it false beside m01_door_log_wiped (erb:2884).

Lines cut: the old Kevin line (one clip retired).
Friction: none added; one line replaced by one line.
Routes: quiet (no confrontation yet) as above. Confronted, fighting or KO'd Derek before the server room: no walk, no wipe, no line (erb:2166). Kevin KO'd, or the player left the IT room during the walk: HaX's existing text rows fire instead, unchanged. Reload mid-walk: the walk is marked done (erb:2121-2126, 2171-2176) and the onceOnly rows do not replay. Launch route: unaffected (the walk needs no launch state).
Voicing: 2 new Kevin clips, 1 retired.

### C2. Derek texts the player after the report (rows 4, 11, 2, 7; M)

Now: after the player reports Operation Shatter, HaX closes with "Good work discovering this. Now we know what we're dealing with." (phone:522). The player walks to the break room on their own reading of what_now ("You've got the proof. Confront Derek.", phone:466). ENTROPY never contacts the player.

After: about four seconds after the report call closes, a new thread from Derek Lawson arrives on the player's phone:
`You were in my server room. I know what you opened. Break room. We'll talk.` (16 words, text only, not voiced)
The enemy is now on the player's own screen, he shows he has been watching (the wipe was the first sign), and the one next step comes from him. derek:start's existing opener ("You're not an IT contractor.") already fits; add one variant so it answers the text:
- derek:start, when `m01_derek_summoned`: `You came. Good. You're not an IT contractor, are you?` (one new Derek clip). [builder: confirm] the opener's exact current line and keep the existing one as the default branch, so the stale-hub tests keep passing.

Files and ids:
- New global `m01_derek_summoned` (false), declared beside m01_door_log_wiped (erb:2884) and as a VAR in derek ink.
- A phone contact for Derek, text only, no calls. m01 already declares two phone contacts (phoneId at erb:1432 and erb:2324 sit beside avatars at :1443 and :2333) [builder: confirm what they are and copy the shape of the text-only one]. Use Derek's existing headshot as the avatar (no new art). If the engine needs a storyPath for a phone contact, give it a one-knot ink `m01_phone_derek.ink` that shows the message and offers no reply.
- The send: append last on that contact (or on agent_0x99 if the engine can only send from a declared phone NPC's own list) one mapping: eventPattern `global_variable_changed:operation_shatter_reported`, condition `value === true && !globalVars.derek_confronted && !globalVars.derek_fight_triggered && !globalVars.m01_derek_ko && !globalVars.player_aborted_attack && !globalVars.player_launched_attack`, onceOnly, setGlobal `m01_derek_summoned: true`, sendTimedMessage delay 4000 with the line above. Mapping conditions allow `&&` only, as above.
- Probe first (a feature not proven in this mission): a second phone sender in m01 sends one text, the badge shows, and the HaX thread is unaffected.

Lines cut: none.
Friction: none. The text arrives after the call closes and adds no step; it names the place the player already needs.
Routes: report before the device and before Derek (the main route): text, then the confrontation opener variant. Player confronts Derek before reporting: no text (derek_confronted). Fight or unprovoked KO first: no text. Device used before the report (abort or launch): no text; the report goes to shatter_reported_after_device as now. Kevin KO'd: no effect. Reload after the text: onceOnly and the global hold; the thread stays in the phone. Debrief: no change (C2 needs no debrief line; the confrontation is its pay-off).
Voicing: 1 Derek clip; the text itself is not voiced.

### C3. Settle N2: HaX's surrender text against Derek's walk-out (row C; S)

Now: on surrender, HaX's "Backup has Derek" text may land while Derek is still walking out on screen (R3 N2, seen 0.6 s into the walk).
After: one surrender leg on this tree times the text against the walk. If the text arrives before Derek has left, retire its row in place and append a copy keyed on `npc_left:derek_lawson` with the same condition and text. No new lines, 0 clips. [builder: confirm] the row's current eventPattern by scenario_grep `Backup has Derek`.
Routes: only surrender changes; arrest and fight rows untouched.

### C4. A beat when Derek goes down (rows 2, 5; S)

Now: on a fight KO Derek's sprite disappears with no line; the only follow-up is HaX's bark that the device dropped (PX_REVIEW_R4.md R4-4).
After: a narrator line before HaX's bark: `Derek goes down. The launch device skids across the floor.` (narrator, as the other m01 narrator lines; 1 clip if narrator lines are voiced in m01 [builder: confirm]). Append it as a new mapping last on the list that owns the KO drop mapping (STORY_FACTS section 9 item 4 points at the KO drop, "He dropped the launch device"), with HaX's bark delay raised so the two do not overlap [builder: confirm the KO mapping's owner and delay].
Routes: fight KO and unprovoked KO both get it; surrender and arrest never KO.

## 3. New features considered

| Family | m01 uses now | Could use | Chosen, and why |
|---|---|---|---|
| Office life | Fatima and Graham at work; Derek's floor-clear sends them home (m01_floor_cleared); office_life/ folder in the mission | A once-only Fatima-Graham exchange about Derek's order; routines that walk them out past the player | Not in this plan. The floor-clear already shows them leave; the open problem is Derek's cost, not ambient life. Worth a later mission-office-life pass. |
| Ops log (A24, #520: campaign missions may declare logSources; `log_row` appends an authored event row) | none | The IT station as an `ops_log_terminal` with seed rows of Derek's night badge swipes and the player's own swipes | Not chosen. Rows are append-only and no registered event means "log deleted" (lib/break_escape/ops_log_events.rb:25-83), so the reader cannot show the wipe the owner chose; it would need a new event and a new UI in the first mission for a log that is not clue-bearing. The text variants already show "Entries: 0". |
| Card revocation (`revoke_card`, apply-actions.js:729-736) | the server room is rfid (erb:2673) | Derek pulls Kevin's card from the server room door after the wipe | Not chosen. Revocation is grow-only (game.rb:5242-5259), the walk fires on the first exit from the server room, and the archive and VM work are behind that door. It would strand the critical path for any player who has not finished there. |
| Screen lock (`lock_screen`) | none | Derek locks the station after the wipe | Not chosen: it hides the "Entries: 0" screen, the one place the wipe is seen. |
| Gates, disguises, card copying, plants | none | - | Out: later missions teach them, and m01 is the first. |
| Phone texts from the antagonist | HaX only | Derek's summons (C2) | Chosen: existing phone machinery, no new art, puts the enemy on the player's own screen. |

## 4. Build slices

| Slice | Owner | Files | Tests and goldens to grep and update | Clips | Live proof |
|---|---|---|---|---|---|
| A: C1 Kevin split | MI1 | erb (kevin_park mappings) | test/js/m01-r3-latches.test.mjs (finds Kevin's rows by first-occurrence text; check the appended rows do not match its markers), test/js/m01-r4-minors.test.mjs (door-log rows), test/js/fixtures/ops_unchanged/validator_and_graph.json, test/fixtures/deduction_t5/m01_first_contact.*.json (re-record m01 only); grep test/ and tmp/handover/m01_dialogue routes for "My flagged entries" | Kevin +2, retire 1 | Walk-on with the paper log on the desk (line a), then with it carried (line b); Kevin KO'd (HaX text, no Kevin line) |
| B: C2 probe | MI1 | a test scenario only | new unit test for a second phone sender | 0 | headless: second sender's text arrives, HaX thread unchanged |
| C: C2 build | MI1 | erb (new phone contact, mapping, global), ink/m01_phone_derek.ink if needed, derek ink opener | grep test/ for derek:start opener text (m01-derek-stale-hub.test.mjs, person-chat-seeded-restart.test.mjs); tools/run-ink-routes.sh m01; new route: report then Derek with and without the text | Derek +1 | Report, see Derek's text within about 5 s, walk to the break room by tap, hear the new opener; confront before the report, no text |
| D: C3 and C4 | MI1 | erb | grep test/ for the moved row's text and for the KO bark | 0-1 | Surrender leg timing; fight KO with the narrator line |

Every slice: compile ink, validator 0 ERROR, `tools/check_mapping_index_drift.rb main scenarios/m01_first_contact/scenario.json.erb`, npc-dialog-review on new lines before voicing, STORY_FACTS updated in the same commit (C1: section 8 note on Kevin's line; C2: section 3 Derek channel gains "text", section 8 new global). Commit before each test run.

Owed checks (no build), in one proof session: opening live (row 2); Maya both questions plus decode after the guide plus non-launch debrief (row 1); wipe seen on the station, brisk and thorough routes by camera (rows 4, 5); Keep-going screen; arrest then open HaX's thread (no framing topic).

## 5. Owner questions

O1. Should Derek text the player before the confrontation (C2)?
- Context: ENTROPY sends nothing to the player in m01. Derek's walk-on and wipe show he is watching; the text makes him act on it.
- Yes (recommended): after the report, "You were in my server room. I know what you opened. Break room. We'll talk." arrives from Derek; the confrontation opens "You came. Good." The player sees the enemy on their own phone once.
- No: the player goes to Derek on their own; rows 4 and 11 rely on the wipe alone.

Taken without asking: C1 (one line replaced by two state-true lines, no new mechanic); C3 (a timing fix with no new words); C4 (a one-line beat that a review already asked for).

## 6. Left out, and why

- Derek taking Kevin's paper log from the desk: no action hides an authored room object (only remove_world_item, for dropped items), so it is engine work, and it punishes a first-time player for a choice they could not see coming.
- The fight countdown (docs/IDEAS_BACKLOG.md): L, and a timer is a difficulty change.
- Further debrief cuts (t2): the debrief already shrank on this tree; cut again only after the owed regrade times it.
- The examine-popup double toast and stacked opening popups: engine, MS2.
- Any edit to the four re-art rooms.
