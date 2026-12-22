# m01 First Contact: lift plan 2

Status: plan only. Tree: design/m01-lift-2, off design/m01-door-log at faf5729021. `erb` = scenario.json.erb (search with `ruby tools/scenario_grep.rb`, never read its Ruby header). Short ink names: phone, debrief, derek. Line numbers are at 77b58ffc5a; re-find each anchor by its quoted text. Items marked [builder: confirm] are unchecked.

Aims: fun with minimal friction; no answers given unless the player opts in; plain, brisk lines that never repeat what the player just heard; stakes through action.

Settled and not reopened: Derek's wipe is option A (IT room, both routes); both debrief lines about the paper log stay; the launch route is an operational fail, never a game fail. VM flags stay required. Credits at the end, warning before the debrief. The four re-art rooms (reception, which becomes room_m01_reception, main office, Derek's office, conference) get no map or tile edits here.

## 1. Rows, evidence and what lifts them

| Row | Evidence for the 3 | Now | After this plan |
|---|---|---|---|
| 1 No repetition | PX_REGRADE_533.md:39: the debrief told the deaths approval and "42 to 85" twice over. | Those are fixed in files (debrief:923; phone:530 sets m01_reported_after_device). HaX's knock-out text (erb:1317) still repeats the fight chat. | 3 holds. C3 removes the repeat; the live check is owed. |
| 2 Fun | PX_REGRADE_533.md:40: opening cut proven only in files; long debriefs; three yeses before the debrief. | The closing call has one choice (phone:616). Opening unproven live; debrief length unchanged. | Not lifted. C2 adds one tense beat. |
| 4 Digital threat | PX_REGRADE_533.md:43: "ENTROPY still sends nothing the player reads in play." | The wipe shows on the IT Monitoring Station (erb:2194, 2203-2204, "Entries: 0"), seen only by a player who opens it. | 4 with C2: the enemy reaches the player's own screen. |
| 5 Physical threat | PX_REGRADE_533.md:44: thorough runs never see Derek before the confrontation. | Fixed in files: the walk-on fires in the IT room on both routes. | 3 holds. Not lifted; camera proof owed. |
| 11 Antagonist acts | PX_REGRADE_533.md:45: "Derek's acts still cost the player nothing they must handle." | The door log carries no clue, so the wipe costs only a debrief line. | 4 with C1 plus C4: the cost is named as it happens, then handled, or felt, in front of Derek. |
| C Coherence | PX_REGRADE_533.md:42: HaX's surrender text against Derek's walk-out. | Clean in files: the surviving surrender text (erb:1185-1193) names no place or walk. | 4 once the surrender leg is proven. C3 also helps. |

## 2. Changes

### C1. Kevin says what the wipe costs (rows 11, 4; S)

Now: after the walk-on, Kevin, if up and the player is in the IT room, says "He's just wiped the server room door log. My flagged entries, the lot. Right in front of me." (erb:2054). The player loses nothing they know of.

After, by whether the player has read the paper "IT Incident Log" (erb:2208-2216, onPickup sets doc_it_incident_log, declared at erb:2836):
- Not read: `He's just wiped the server room door log. My paper log on the desk is the only copy left.`
- Read: `He's just wiped the server room door log. Hang on to my paper log. It's the only copy left.`

Both point at optional evidence, and the player still reads the log themselves.

Build: retire erb:2050-2054 in place (`"condition": "false"`, `_comment` saying why). Append two rows last on kevin_park with the same eventPattern (`global_variable_changed:m01_derek_walk_done`), onceOnly, delayMs 600 and whenPerceivable, and the old condition plus `&& globalVars.doc_it_incident_log !== true` (first line) or `=== true` (second). Voicing: 2 Kevin clips, 1 retired.

### C3. HaX's knock-out text stops repeating the fight (rows 1, C; S)

Now: a fight knock-out opens Derek's fight_outcome chat, where the narrator says backup arrives and the launch device lies where he fell (derek:335). About 2 s later, over that chat, HaX texts "Derek's down. He dropped the launch device: pick it up. Backup's on the way." (erb:1314-1317).

Build: retire that row in place (`"condition": "false"`, eventPattern kept). Append two rows last on agent_0x99 with the same eventPattern (`npc_ko:derek_lawson`), onceOnly and condition, each keeping `setGlobal m01_derek_ko: true` (other rows read it) and each with its own `sendTimedMessage` with delay 2000:
- add `&& globalVars.derek_fight_triggered === true`, `waitUntilIdle: true` inside sendTimedMessage: `Good work. Pick up that device before anyone else does.`
- add `&& globalVars.derek_fight_triggered !== true`: no waitUntilIdle, the old text unchanged. There the device and backup are news. No Derek bark.

The other knock-out row (erb:1318-1321, archive not yet read) stays. Voicing: [builder: confirm whether HaX texts are voiced].

### C4. The player can throw the wipe at Derek (row 11; S)

Every evidence opener needs the archive, which is behind the server room, and Derek wipes the log on the player's first exit from it. By the confrontation it is nearly always wiped, and nobody notices an option that was never there. So the loss happens in front of the player.

In derek:start, label the opening menu `- (openers)` just before the first choice (derek:67) and add:
- `+ {m01_door_log_wiped && doc_it_incident_log} [You wiped the server room door log. Kevin kept a paper copy.]` -> Derek: `Kevin. Of course he kept paper.` -> confrontation_choice, setting confrontation_approach "evidence_based" and derek_knows_safetynet true like its neighbours.
- `* {m01_door_log_wiped && not doc_it_incident_log} [You wiped the server room door log.]` -> Derek: `Did I? Then there's nothing to say I was ever in there.` -> openers. It fails, goes, and the player must use something else. Derek's opening lines do not replay.

The first three openers are sticky and unconditional, so nobody is stranded. confrontation_choice (derek:273-296) assumes no earlier speech: it introduces the device and the other cells itself, and nothing in the ink now reads heard_reasoning. So the landing option needs only the two VARs above, the same state as the "It's over, Derek" openers plus the approach they also set.

Who tells the player about the wipe:

| Case at Derek's walk-out | Told by |
|---|---|
| Kevin up, player in the IT room | Kevin's line (C1) |
| Kevin knocked out | HaX text (erb:1373-1377) |
| Kevin up, player has left the room | HaX text (erb:1378-1382) |
| Any, if the station is opened | "Entries: 0" (erb:2194, 2203-2204) |

Two gaps, both accepted: if the player is in the room at the walk-out but leaves before Kevin's line fires (600 ms, longer while a minigame holds it), or reloads in that window, nobody tells them. The same if they pick up the paper log in that window: the "not read" row fails its re-check and the "read" row was never scheduled. Only the station shows the wipe then, and the choice text is the first they hear of it. [builder: confirm] also that a reload mid-walk, after the wipe, still fires one of these rows.

Build: derek ink gains `VAR m01_door_log_wiped = false` and `VAR doc_it_incident_log = false` (both globals are declared: erb:2884, 2836). Voicing: 2 Derek clips. The debrief already pays both cases (debrief:175-180).

### C2. Derek summons the player after the report (rows 4, 2; M; needs O1)

Now: after the report HaX says "Good work discovering this. Now we know what we're dealing with." (phone:522), and ENTROPY never contacts the player.

After: once the player has reported and Derek's IT-room walk-on is over, in either order, a new thread arrives from "Derek Lawson (mobile)" (text only, not voiced):
`I know what you opened. Break room. We'll talk.`

In derek:start:
- derek:61 becomes `{m01_derek_summoned: You came. Good.|{m01_derek_walk_heard: I said I'd want to know why you were in my server room.|Still auditing? You've been busy.}}`
- derek:63 ("I've been watching you...") is wrapped in `{not m01_derek_summoned: ...}`, since the text says it.
- After the insufficient_evidence check (derek:54-56), tag `#set_global:m01_derek_talk_started:true`, so a player who has already started the talk is not summoned to it. [builder: confirm] the tag fires from that position.

Build:
- Globals m01_derek_summoned and m01_derek_talk_started (both false) beside m01_door_log_wiped (erb:2884); `VAR m01_derek_summoned = false` in derek ink.
- Contact: copy the shape of m03's victoria_sterling_phone (m03 erb:1918-1950), a phone sender left out of npcIds that sends from its own mapping. Here: id derek_lawson_phone, displayName "Derek Lawson (mobile)", avatar derek_lawson_headshot.png, phoneId "player_phone", storyPath the compiled ink/m01_phone_derek.json. Declare it in the room `npcs` list that holds agent_0x99 (reception_area now; the room is due a rename). The distinct displayName matters: a phone NPC would otherwise capture the confrontation's "Derek Lawson:" lines.
- Leave derek_lawson_phone out of the phone's npcIds (erb:551 unchanged): phone-chat-ui.js:851-863 then lists the contact only once it has history, so nothing shows before the text.
- Its ink is a stub with no NPC line, only `+ [(Close.)] #exit_conversation -> start` (as m03_phone_victoria_sterling.ink), so the words come only from the timed message and show once.
- Run the validator as soon as the contact is in, in case it objects to a phone contact outside npcIds.
- Two rows on the new contact's own eventMappings (a text sends from the mapping's NPC, npc-manager.js:2978-2993). Both are onceOnly, setGlobal `m01_derek_summoned: true`, and send the same line with skipIfGlobal "m01_derek_talk_started". The exclusions, shared by both: `globalVars.operation_shatter_reported === true && globalVars.m01_derek_summoned !== true && !globalVars.derek_confronted && !globalVars.derek_fight_triggered && !globalVars.m01_derek_ko && !globalVars.player_aborted_attack && !globalVars.player_launched_attack && globalVars.m01_player_in_break_room !== true && globalVars.m01_derek_talk_started !== true`.
  - Report after the walk-on: eventPattern `conversation_closed:agent_0x99`, condition `globalVars.m01_derek_walk_done === true` plus the exclusions, delay 1000.
  - Report before it (from inside the server room): eventPattern `global_variable_changed:m01_derek_walk_done`, condition `value === true && data.oldValue !== true` plus the exclusions (the form of erb:1375, 2052), delay 3000, so it follows the walk-out.
- Short delays and that skip because setGlobal runs at the event and skipIfGlobal is read at delivery, so the text should beat the player to Derek and never arrive mid-talk.

A gap remains, 1 to 2 s for the first row and 3 to 4 s for the second (the delivery check ticks once a second), in which "You came. Good." could play without the text. It is longer if another timed text arrived in the previous 4.5 s, or if MS2 holds this one behind a lock. The flag cannot be set on delivery: a delivered timed message sets no global and fires no event (npc-manager.js, _deliverTimedMessage). An engine field for that would close the gap; not planned, as a new feature with its own tests for a case this small.

When the summons is not sent:

| Case | Guard |
|---|---|
| Already sent | `m01_derek_summoned !== true` |
| Already confronted or fought | `!derek_confronted`, `!derek_fight_triggered` |
| Derek knocked out | `!m01_derek_ko` |
| Standing in the break room at the event (a later close of HaX's thread elsewhere can send it) | `m01_player_in_break_room !== true` |
| Derek's walk-on has not happened yet | `m01_derek_walk_done === true` on the first row; the second sends it afterwards |
| Talk already started | `m01_derek_talk_started !== true`, and skipIfGlobal at delivery |
| Device used to launch or abort first | `!player_launched_attack`, `!player_aborted_attack` |

The walk-on fires on the first IT room entry after the server room unless Derek is already confronted, fighting or down (erb:2165-2170), and every live row that sets walk_done needs it to have started. The archive is in the server room, so a player who can report meets it on the way out. Routes that get no text although one is wanted: standing in the break room at the event with no later close of HaX's thread elsewhere; and, [builder: confirm], a reload mid-walk if the walk_done change on load (erb:2121-2126) comes before the new contact's mappings are registered.

A player who talked to Derek early without enough evidence still gets the text. That is intended: the insufficient_evidence knot (derek:92-120) has him brush them off ("I'm kind of busy. Maybe check back later?"), so the summons is a change of tune. Voicing: 1 Derek clip.

### With MS2

MS2's change "ordinary phone texts wait while a conversation, lock or puzzle is open" is expected to land before this build. C2's texts are sent with no chat of their own open, so without the change the worst case is a badge arriving over a lock or puzzle, and with it the text waits. C3's fight row sets waitUntilIdle itself, so it is held over the chat either way (cap 120 s). C3's unprovoked row has no chat to wait for. The existing wipe texts need nothing.

## 3. New features considered

| Family | m01 uses now | Could use | Chosen, and why |
|---|---|---|---|
| Office life | Fatima and Graham at work; Derek's floor-clear sends them home | A Fatima-Graham exchange; routines that walk them out past the player | No: the open problem is Derek's cost. Worth a later mission-office-life pass. |
| Ops log (A24, `log_row`) | none | The IT station as an `ops_log_terminal` of badge swipes | No: rows are append-only and no registered event means "log deleted" (lib/break_escape/ops_log_events.rb:23-83), so it cannot show the wipe. |
| Card revocation (`revoke_card`) | the server room is rfid (erb:2673) | Derek pulls Kevin's card after the wipe | No: revocation is grow-only and would strand the archive and VM work behind that door. |
| Screen lock (`lock_screen`) | none | Derek locks the station | No: it hides "Entries: 0". |
| Gates, disguises, card copying, plants | none | - | Out: later missions teach them. |
| Antagonist contact | none | Derek's text (C2) | Yes: existing phone machinery, no new art. |

## 4. Build slices

Order: A, B, C, then D only on a yes to O1. A, B and C are complete without D and do not depend on O1. C4's lines and ink routes do not mention m01_derek_summoned; the routes with it true belong to slice D.

| Slice | Files | Tests to grep and update | Clips | Live proof |
|---|---|---|---|---|
| A: C1 | erb (kevin_park) | test/js/m01-r3-latches.test.mjs (finds Kevin's rows by first-occurrence text), m01-r4-minors.test.mjs, fixtures/ops_unchanged/validator_and_graph.json, test/fixtures/deduction_t5/m01_first_contact.*.json (re-record m01 only; rooms.json holds the old line) | Kevin +2, retire 1 | Each line, with the log unread and read; Kevin knocked out; pick up the log as soon as the walk ends: silence expected |
| B: C3 | erb (agent_0x99) | test/, scripts/ink_runtime_check/m01_routes for "Derek's down"; test/js/m01-r5-derek-ko.test.mjs; new node test running both new rows' conditions against derek_fight_triggered true and false | 0-1 | Fight knock-out: text after the chat closes; unprovoked: old text |
| C: C4 | derek ink | m01-r5-derek-ko.test.mjs (:35, :52, :63), m01-derek-stale-hub.test.mjs, person-chat-seeded-restart.test.mjs | Derek +2 | Wiped with paper; wiped without, then another opener |
| D: C2 | erb (contact, two mappings, globals), m01_phone_derek.ink, derek ink | the three tests under C; new node test running both send conditions against each excluding global, and both orders (report then walk-on, walk-on then report), expecting exactly one text in each | Derek +1 | See below |

Slice D live proof:
- At game start: no "Derek Lawson (mobile)" contact and no badge.
- Report from inside the server room: no text yet. Walk out, hear Derek, then the text arrives once.
- After the walk-on, report, get the text, open the thread (the line shows once), walk to the break room by tap, hear the new opener.
- Close HaX's thread beside the break room door and walk straight in: the text must be on the phone before Derek's opener.
- Confront first: no text.
- Reload once between HaX's thread closing and the text: it still arrives, once.

Ink routes to add (scripts/ink_runtime_check/m01_routes): in slice C, wiped with paper; wiped without paper then another opener; m01_door_log_wiped false, expecting neither wipe choice. In slice D, the first two again with m01_derek_summoned true.

Every slice: compile ink, run tools/run-ink-routes.sh, validator 0 ERROR, `tools/check_mapping_index_drift.rb main scenarios/m01_first_contact/scenario.json.erb`, npc-dialog-review on new lines before voicing, STORY_FACTS updated in the same commit. Commit before each test run.

Owed checks (no build), in one proof session. PX runs these three in its m01 leg to settle rows 1, 2 and 5:
- Row 1: ask Maya both room questions, ask HaX to decode after taking the guide, then play a non-launch, non-fight debrief through "Who is The Architect?". Look for any fact or sentence heard twice (the examine popup plus toast is MS2's). None: 4. Any: 3.
- Row 2: a cold new game to the first free step. Look for stacked popups, repeated lines and taps that show nothing new; record the seconds. None of the three: 4. Any: 3.
- Row 5: the thorough route (every room first, then leave the server room), by camera. Look for Derek walking in, speaking and leaving on screen before the confrontation, with no snag between servers3 and desk1. All seen: 4. Off camera, stuck or only heard: 3.

Also owed: the wipe on the station, brisk and thorough routes (row 4); the surrender leg, HaX's text against Derek's exit (row C); Keep-going screen; arrest then open HaX's thread.

## 5. Owner questions

O1. Should Derek text the player before the confrontation (C2)?
- Story facts this adds: Derek has the player's number (from the contractor booking), and he summons the player rather than running or hiding evidence.
- Yes (recommended): after the report the player's phone shows "I know what you opened. Break room. We'll talk." from Derek, and the confrontation opens "You came. Good." The enemy is on the player's own screen once.
- No: the phone shows nothing from ENTROPY; the player goes to Derek on HaX's word and hears "I've been watching you" there. Row 4 stays at 3.

Taken without asking:
- C1: one line becomes two state-true lines.
- C3: removes a repeat; no new mechanic.
- C4: two choices on existing state, closing the row 11 gap.

## 6. Left out, and why

- Derek taking Kevin's paper log: no action hides an authored room object, so it is engine work, and it punishes a choice the player could not see coming.
- A narrator line when Derek goes down: fight_outcome already says it.
- The fight countdown (docs/IDEAS_BACKLOG.md): large, and a timer is a difficulty change.
- Further debrief cuts: wait for the owed regrade to time it.
- The examine-popup double toast and stacked opening popups: engine, MS2.
- Any edit to the four re-art rooms.
