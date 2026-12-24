# m08 The Mole: story facts

Status (12 Dec, second pass): all sections are checked against the source in the worktree. No dagger remains. Section 4 has per-line gate tables for Netherton, both HaX records and Nightshade. Remaining unchecked items are live checks only (see Open checks).

Update 13 Dec: the door audit now runs through the Leak Inquiry case board (section 5, "The Leak Inquiry case board"). Netherton's four audit questions are gone. Anything below that still says audit_c1 to audit_c4 or "three misreads" is superseded by that section and by the Netherton table in section 4.

Update 19 Dec (PX fix 1): M1 testimony once; M2 clone sign-off; M3 tidy wording; M4 route_log_pulled and Nightshade's lab bark; M5 held-then-KO; M6 held_at_choice synced; M7 HaX miss on the record; M8 struck HaX in the debrief. R1 review fixes: M4 text no longer names the locker; tidy lines name the go-bag and the file; reload-with-coordinates KO uses the after-confession outcome; M3 locker text is silent once the mole is named; `nightshade_line_heard` is exported. PA2: the delayed suite open waits while held_at_choice. Builder 5: held-KO follow-up text withdrawn. The silent-KO follow-up and the debrief narrator no longer name a place, because the debrief can open in the suite.

Update 19 Dec (PX R2 slice 1): M4 tell (`route_log_requested` 45 s after the breach; ATHENA's lobby bark; Nightshade's lab bark keyed on the tell); clean-route act (clock-out text, tidy and locker text); m1 same-clock locker text; m29 KO texts skipped once the debrief starts; m32 tidy blocked once the mole is named or the fate is decided.

Update 19 Dec (PX R2 slice 2): m2 second-visit exits (`left_before`); m3/m8/m30 arrest and Tomb Gamma lines; m4 `nightshade_instinct_first` (synced; debrief drops "clock, not the face" after an instinct-first call); m5/m23 way-in and safe sentences are guarded appended HaX mappings (only while suite_code_found is not true); m13 PIN-device clause removed (no source); m20 pointer names the server log or HaX's timeline by what the player holds; m31 HaX voice note after a KO before the fate; t8 Director's reading plays his minutes line; t10 debrief order (this file). Not changed: m11, m12, m16, t7, t11 (live proofs), m33 (backstop opens the board; live proof).
Update 23 Dec (endings continuity): the debrief stance mentions the sealed warning only if the player heard it (`neth:audit_right.reading`, not the Director's own reading after two wrong names) or read Okafor's evaluation; the tip-off line says nothing was cleared when there was no tidy; KO before fate after he admitted it says "half a confession on tape"; `debrief:the_next` no-coordinate line: "the court will not ask him for it. I shall put the question to him myself."; `neth:done` after all four flags: "Go. He is waiting for you in the suite." Routes r82 to r84, r2.

Update 19 Dec (PX R2 slice 1, R1 fixes): ATHENA's tell names a planning-access account, not terminal 03; the bark stays an early tell (`route_log_pulled` and `nightshade_tipped_off` both unset). Four-minute texts say "before he acts on it". The KO-before-he-spoke text skips once `start_debrief_cutscene` is set. Known limit: a reload before the 45 s / 240 s timers loses the tell and the act (delayed mappings are not persisted).

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only; they drift.
- Files: `sc` = scenario.json.erb. Ink (`ink/m08_*.ink`): `brief` opening_briefing, `neth` director_netherton, `hax` phone_agent_0x99, `haxp` agent_0x99 (HaX in the break room), `vec` suspect_vector, `pha` suspect_phantom, `ns` suspect_nightshade, `conf` nightshade_confrontation, `debrief` closing_debrief, `off` background_agent, `ana` background_analyst, `athena` receptionist_ai, `relief` relief_watch.
- No passwords, PINs, service numbers, flags, codes or coordinates belong here. Write "(code: see scenario)" or [coordinates].
- This file is not served to players: `static_files_controller.rb` serves only under `public/break_escape`, and ink is served only through an NPC's `storyPath` (`games_controller.rb` `def ink`).

## 2. The timeline

SAFETYNET headquarters, the Citadel, keeps UTC and is on Level Red. Nine days ago ENTROPY ran four operations "in one night" (Portland). The deployment plan had leaked: ENTROPY knew the player's identity and assignment, and two SAFETYNET agents died at the sites the one team could not reach. While SAFETYNET fought the four fires, ENTROPY walked the Global Threat Database out. Director Netherton has three suspects with planning access: Vector, Phantom and Nightshade. The mole is Nightshade, recruited by ENTROPY in training fifteen years ago. The player (Agent 0x00) works one night in the building: interviews, the code server (VM), the door audit, the Director's safe, then the interrogation suite and a disposition.

"One night" in the briefing (`brief:start` "Four sites in one night") is the Portland night. The present is also a single night, nine days later. Both hold; see 9.3.

### Before the mission

T-0 is the Portland deployment order, 10:41 UTC on D-0 (Leak Timeline "T-0 = deployment order"). D-2 is two days before it.

| When | Event | Pointer |
|---|---|---|
| fifteen years ago | Nightshade recruited in training, aged twenty-three, then left to wait | `conf:hub` "They found me at twenty-three"; credits "left to wait fifteen years" |
| a year ago | Dr S. Okafor's evaluation flags "ideological drift"; Netherton seals it | `neth:audit_right` "I sealed a warning about him a year ago"; `ns:hub` "Dr Okafor flagged you" |
| St. Catherine's (m02) | Nightshade signs out a PIN device and never returns it | Only the Persons of Interest dossier (scenario.json.erb) says it now; no spoken line does (the `brief:start`, `neth:176` and `conf:187` lines were cut in R2 slice 2) |
| T-72h | Pacific Northwest contingency plan finalised | `sc` Leak Timeline "T-72h" |
| T-68h | Agent 0x00 pre-positioned, Pacific Northwest | `sc` Leak Timeline "T-68h" |
| D-2 07:00-13:00 | Window of Phantom's badge-audit query | `sc` Badge Audit "Window: D-2 07:00 to 13:00" |
| D-2 07:52 | Off-duty agent 0x3C in (break room; out 13:10) | Badge Audit; `off:testimony` |
| D-2 10:09-11:54 | Phantom on the Zurich flight (wheels up, down) | Badge Audit "TRAVEL DESK"; `pha:hub` "Wheels up 10:09, forty passengers" |
| D-2 10:15 | Nightshade in through CL-1 (Crypto Lab door) | Badge Audit |
| D-2 10:24-10:32 | Vector in the lab, eight minutes; token signed out 10:26 | Badge Audit; `vec:audit_beat` "Eight minutes"; `sc` token slip "Out: D-2 10:26 UTC" |
| D-2 about 10:20-10:30 | Off-duty agent sees someone "the build of" Vector at the far bench | `off:testimony` "Just gone twenty past ten" |
| D-2 10:35 | Vector into the crypto library (LIB-2; out 13:40) | Badge Audit |
| D-2 10:38-11:25 | Plan file open 47 minutes on Cryptography Lab terminal 03 (T-48h) | `sc` Server Access Log; Leak Timeline |
| T-47h | ENTROPY coordination chatter begins | Leak Timeline |
| D-2 11:43 | Nightshade out (23 min before the open, 18 after the close) | Badge Audit; `neth:audit_right` "twenty-three minutes" |
| T-24h | ENTROPY fully prepared | Leak Timeline |
| D-0 09:50 (T-51m) | Deployment confirmed to ENTROPY (the intercept) | `sc` Portland intercept; Leak Timeline "T-51m" |
| D-0 10:41 (T-0) | Deployment order; four sites; two agents die; database stolen | Leak Timeline; `conf:hub` "walked the threat database out" |
| D-0 | Nightshade packs a go-bag: one-way e-ticket to Helena, Montana, for the morning after Portland, never used | `sc` go-bag "He packed to leave nine days ago" |
| D+1 to D+9 | Netherton holds the full intercept without finding the drop | `hax:hub` "the Director's had the key for nine days" |

### Tonight (the mission, about D+9)

No clock times for the present night. Anchors: "Nine days ago I sent you to Portland" (`neth:start`), "Today is day nine" (`brief` m07 branches), Agnieszka chatter "Nine days. Nobody here has slept." (`sc` agnieszka_duda), debrief narration "He looks older than he did at the briefing a few hours ago" (`debrief:start`, both branches). After: "Take your seventy-two hours. Then we go to Montana" (`debrief:the_next`).

### Order of play and triggers

1. ATHENA briefing cutscene on game_loaded (`sc` opening_briefing_cutscene). Sets briefing_played.
2. Netherton brief (`neth:start`). Completes brief_with_netherton; brief_taken. "I'll need access" before the interviews sends the player to the suspects (`neth:access_request`).
3. Interviews: Nightshade (Crypto Lab, west of lobby), Vector (ops floor), Phantom (intel analysis, north of ops). Each sets <name>_interviewed.
4. After interviews_done(): Netherton offers the card clone (`neth:clone_card`); Darkside crack; card emulated at the server-room reader. Earlier alternative: the lobby badge printer (PIN on the break-room post-it; badge_cloned).
5. Server room: Server Access Log excerpt (terminal 03, D-2 10:38, 47 min); VM flags 1 to 4 at the Evidence Relay Terminal. Each flag sends a HaX message.
6. Break room: post-it gives the archives passphrase (code: see scenario); Leak Timeline gives the clock (found_timeline).
7. Archives: Badge Audit Printout sets found_badge_audit, which also makes Julian Sallow and Agnieszka Duda visible (`sc` setVisible on global_variable_changed:found_badge_audit).
8. Netherton "[I can name the leak, sir.]" (`neth:audit_case`): needs the audit, a clock (timeline or access logs), and Vector or Nightshade having confirmed his row (vector_audit_confirmed / nightshade_audit_confirmed), unless both are KO or hostile. Until then the same knot is offered as "[About the door audit, sir.]" and a five-line stopping sequence sends the player back to the two men. With the gates passed he asks for the name (`neth:audit_report`: three names and "Not yet, sir"). Each name is filed on the Leak Inquiry board as a verdict report. Right: `neth:audit_right` sets named_on_evidence and mole_identified, completes name_the_mole, and asks "When was the plan opened?" (the `= when` stitch, section 4).
9. Safe: the Director's service number from the ops-floor Personnel Print Job opens it (code: see scenario). Holds the intercept, the suite code card, Okafor's evaluation and two sealed files. Netherton also says the suite code aloud on a correct naming if the player has not yet found it (`neth:audit_right`).
10. Suite keypad (suite code). Confrontation opens on room entry when all_flags_submitted, mole_identified and not fate_decided, and not held_at_choice. disableClose.
11. Disposition (`conf:the_choice`): arrest, triple agent, or "Not yet" (held_at_choice).
12. Debrief starts from the case board's close (IntelBoardMinigame completed or failed) once fate_decided and all four flags are in (`sc` "all_in"). The confrontation's close starts it only when the case was never closed (deduction_closed false); the debrief's `#verdict_close` backstop then opens the board. Room entry is the last backstop. A reload mid-debrief: the next room entry reopens it at the ink's `resume` knot (questions, or the hunt, or the top). Credits on conversation_closed:closing_debrief.

Other naming routes: wrong names go to `neth:audit_wrong` (audit_misread; the first is a warning, the second sets audit_closed; both read the server's deduction_wrong_calls). With Netherton KO or hostile, HaX takes the reading by phone (`hax:hax_read_1` to `hax_read_right`, named_by_hax).

## 3. Cast

Pronouns and voices come from the voice style blocks and comments in `sc`, and from the ink. Where a pronoun reaches the player (credits, ink, narration) it is noted; otherwise it lives in the voice style only.

| Character | Addressed as | Role | Pronouns | Where | Channel | Voice |
|---|---|---|---|---|---|---|
| Agent 0x00 | "Agent", "0x00" | player | by sprite | everywhere | | |
| Director Magnus Netherton | "Director", "sir" | mission authority | he | director_office; finds the player for the debrief (corridor, or the suite when the case board closes there) | in person | RP, low, deliberate (Charon) |
| ATHENA | "ATHENA" | building AI, reception; also the opening cutscene | she (credits "Her reception avatar"; `debrief:the_hunt` "her reception avatar") | main_lobby | in person, cutscene | RP, smooth, corporate-calm (Kore) |
| Agent HaX (agent_0x99) | "HaX", "0x99" | handler | she (`haxp:start` "a coffee she has let go stone cold") | phone; break_room (`agent_0x99_person`) | phone, in person | RP, clipped, businesslike (Aoede) |
| Agent 0x23 'Vector' | "Vector" | intelligence analyst, red herring | he | operations_floor | in person | Glasgow Scottish, early thirties, fast (Iapetus) |
| Agent 0x88 'Phantom' | "Phantom" | field coordinator, red herring, running his own hunt | he | intel_analysis | in person | British-Ghanaian, raised in Accra and educated in London, early forties (Fenrir) |
| Agent 0x47 'Nightshade' | "Nightshade" | cryptographic-hardware analyst; the mole | he | cryptography_lab, then interrogation_room (separate NPC record `nightshade_confrontation`) | in person | RP, calm, precise (Enceladus) |
| Off-Duty Agent (0x3C) | | witness | he (voice style) | break_room | in person | Geordie, forties (Puck) |
| Junior Analyst | | ambient | she (voice style, KO credit "at her desk") | operations_floor | bark, in person | British-Indian, Leicester, mid-twenties (Vindemiatrix) |
| Julian Sallow | "Julian" in the exchanges | senior night-duty officer, relief watch | he (voice style) | operations_floor, hidden until the audit | chatter, exchanges | southern English, mid-sixties (Rasalgethi) |
| Agnieszka Duda | "Agnieszka" in the exchanges; "Duda" is used at `relief:94` ("Duda, watch log...") | night-watch log-keeper, relief watch | she (voice style) | operations_floor, hidden until the audit | chatter, exchanges | lightly Polish-accented, thirties (Callirrhoe) |
| Dr S. Okafor | "Dr Okafor" | psychology division evaluator; document only | she (`neth:audit_right` "Read hers") | safe document | | |
| The Architect | | ENTROPY leader | he | Tomb Gamma, Montana | named only | |

Both Netherton records (`director_netherton`, `closing_debrief`) share a voice. Both Nightshade records share a voice with a different style note (interview "not yet unmasked", confrontation "unmasked").

Director's name forms (settled, 9.2): displayName and ink speaker label "Director Magnus Netherton"; door sign, personnel footer and disposition screen "Director M. Netherton"; safe documents "M.N."; keycard "Director Netherton"; spoken "Director Netherton" or "the Director".

## 4. What each character knows, and when

Gates are the ink conditions (`+ { ... }` choices and `{ ... }` blocks) and the `sc` mappings named. Globals are listed in section 8.

### Netherton (`neth`)

At the start he knows the three names with planning access, that ENTROPY had the player's name before he signed the order, and the Okafor warning he sealed. He gives no cover to the player: the player is openly the investigator and the one person he can clear without a log (`neth:hub` "without a log"). He learns the mole's name only from the player's reading. He never learns the VM contents except through the player's flags and the box (`found_access_logs`).

| Line or choice | Gate | Knot |
|---|---|---|
| Brief ("Nine days ago I sent you to Portland"; "Two of ours are dead"; "a mole in SAFETYNET") | first talk (`met` false); completes brief_with_netherton, sets brief_taken | `neth:start` |
| Per-suspect briefings ("Tell me about Vector / Phantom / Nightshade") | each once | `neth:hub` |
| Rules of engagement ("Interview all three as if none of them is guilty") | once | `neth:hub` |
| "I'll need access." | not netherton_card_taken, not badge_cloned, not access_offered; before the three interviews (each seen, KO or hostile) he sends the player to the suspects, naming each unseen one | `neth:access_request` |
| Card clone offered ("Step up beside him...") | access_offered, or interviews_done() and not badge_cloned; and not netherton_card_taken | `neth:clone_card` |
| Clone sign-off: one pointer line ("The server room is east of the operations floor. The archives take a passphrase, and staff write things down in the break room, which you reach through the Cryptography Lab."), then "[Understood, Director.]", then "Whatever you are carrying, Agent, I did not see it." / "Go." The suite-code hint is gone from this knot | only after the cloner read succeeds (netherton_card_taken); skipped to the hub once `server_room_entered`; a failed read gives "The cloner did not get a clean read" and returns to the hub, where the clone choice is offered again | `neth:clone_debrief` |
| "I have a name forming." (suspect_theory; the Director's instinct option, M8-Q5 = c, 14 Dec: unchanged) | interviews_done() and suspect_theory empty and not mole_identified | `neth:name_forming` |
| "I can name the leak, sir." | (found_badge_audit or found_access_logs) and not mole_identified and not audit_closed | `neth:audit_case` |
| "A login is a key, Agent, not a hand on it." | choice taken before found_badge_audit | `neth:audit_case` |
| "You've brought me a door. Bring me a clock." | audit found, none of found_timeline, found_access_logs_hint, found_access_logs | `neth:audit_case` |
| Five stopping lines ("take it to the men who went through that lab door"; "Put the log in front of Vector or Nightshade"; "Still nothing from the lab door"; "Take the printout to the men on it: Vector on the operations floor, Nightshade in the Crypto Lab"; "Vector, Nightshade, the lab door. Go.") | clock found, neither vector_audit_confirmed nor nightshade_audit_confirmed, and not (both men KO or hostile) | `neth:audit_case` |
| "You've brought me a door. Bring me a clock. When was the plan opened? Agent HaX is keeping a timeline in the break room." | audit found, none of found_timeline, found_access_logs_hint, found_access_logs | `neth:audit_case` |
| "[About the door audit, sir.]" in place of "[I can name the leak, sir.]" | same knot; the label reads "I can name the leak" only when audit_ready() (a row confirmed, or both men KO or hostile) | `neth:hub` |
| "Then give me the name." Choices: Vector, Phantom, Nightshade, "Not yet, sir." | gates above passed. Each name is a `#verdict:report:<npc>` on the Leak Inquiry board. A name already called is hidden (the engine refuses a second report on it) | `neth:audit_report`, stitch `names` |
| Wrong name, first time: "Read the door against the minute, not the man." (Phantom) or "Before it opened. Was he there when it did?" (Vector), then a warning ("Once more like that and I read it myself" with the box, "I take this off you" without) | deduction_wrong_calls == 1; sets audit_misread, audit_warned | `neth:audit_wrong` |
| Wrong name, second time. With the box (found_access_logs) he reads it himself (named_by_director, mole_identified, name_the_mole). Without it he takes the audit over (audit_closed, nightshade_tipped_off, tipoff_source "director") and says to get root | deduction_wrong_calls >= 2 | `neth:audit_wrong` |
| Right name: "When was the plan opened?" with `#verdict_close`. The minute choices are 10:15 UTC and 10:32 UTC ("That's a door moving, not a file opening"), 11:25 UTC ("That's when it was closed"), all looping back, and 10:38 UTC, which goes to the reading. Nothing is gated on the loop | Nightshade reported right_guilty; sets named_on_evidence, mole_identified, named_before_box if not found_access_logs | `neth:audit_right`, stitch `when` |
| The reading: "twenty-three minutes before that plan opened, and out again eighteen minutes after it closed"; the box's line (the plan open on terminal 03 from 10:38 to 11:25, the same forty-seven minutes), or "Get root on the box and bring me its logs" without it; then the chain line, the suite code aloud (only if not suite_code_found) and Okafor's evaluation (not found_nightshade_profile) | right minute chosen; sets heard_reading | `neth:audit_right`, stitch `reading` |
| "[About when the plan was opened, sir.]" | named_on_evidence and not heard_reading. A reload or closed chat cannot lose the reading; he re-asks the minute and files no second verdict | `neth:hub` to `audit_right.when` |
| He gives the Leak Inquiry file once ("This is the inquiry file... bring the name to me") | in the brief, after "[Say it, sir.]"; `#give_item:case-file:m08_leak_inquiry` | `neth:start` |
| "The suite code again, sir?" | named_on_evidence and not suite_code_found | `neth:repeat_code` |
| Re-open line "You've been in the logs... A terminal and a time is not a man" | found_access_logs, not mole_identified, not audit_closed | `neth:hub` |

He never says the mole is Nightshade until named, and never gives the clone's existence away.

### HaX, phone (`hax`)

She knows all three suspects personally ("I trained with him", "We did survival training together. He carried me two miles once" `hax:hub`). She is told the name only when the player says it. She is not told what the player carries; she reads the player's flags through the relay.

| Line or choice | Gate | Knot |
|---|---|---|
| First call text | first_call; says "a name I probably know", or "a name I know" if mole_identified | `hax:first_call_text` |
| "[I can name the leak.]" (the player names him to her) | (netherton_ko or netherton_hostile) and found_badge_audit and a clock and not mole_identified. She asks "Who opened the plan?" and files each name as a verdict report (`hax_read_1`, stitch `names`). A wrong name: "That's a miss, and it's on the record" (`hax_read_miss`); sets audit_misread; the names stay open. Right: she gives the row and `#verdict_close`; sets named_by_hax, mole_identified. Credits and debrief then record the miss (section 6) | `hax:hub`, `hax_read_1`, `hax_read_miss`, `hax_read_right` |
| "What does the Director need from me?" | not mole_identified and not audit_closed; the reply steps through: Director down or hostile and no audit; no clock ("My timeline's on the break-room table"); no confirmed row ("Ask the men who badge through the lab door"); audit_warned; audit_misread; else "Door, clock, a confirmed row" | `hax:hub` |
| "The Director's taken the audit off me." | audit_closed, Director neither KO nor hostile, not mole_identified | `hax:hub` |
| "Where would the door logs be?" | not found_badge_audit and not mole_identified; says Security Archives and "Try the break room, round the coffee machine" for the passphrase | `hax:hub` |
| "How do I get into the interrogation suite?" | before the name: "The code's in the Director's safe... Ask ATHENA, or look at what he signs"; after the name and before the fate: "His safe opens on his service number. He signs it on every personnel printout". Hidden when named on evidence (the Director reads the code out), unless he is KO or hostile before his reading (not heard_reading); hidden once suite_code_found | `hax:hub` |
| "It's really Nightshade." | mole_identified, not fate_decided, not asked_really | `hax:hub` |
| "Why isn't he in the interrogation room yet?" | mole_identified and not all_flags_submitted | `hax:hub` |
| VM hints, one per stage | each gated on the stage's found_ global (gitlist, leaked creds, architect comms, access logs); the intercept key line differs if found_drop_seal | `hax:hub` |
| Flag messages (texts) | after flags 1 to 3, a hint each. After flag 4: "Root. Cryptography Lab terminal 03, opened 10:38, closed 11:25 UTC, and no name on it. The root file says the night was about taking our threat database. Who was behind that lab door?" (if Director up and not already named); other text variants for Director down, hostile, or already named, each also saying the file is about the threat database. All in `sc` flag4_submitted mappings; every variant sets found_access_logs and database_theft_understood. The file (SAFETYNET Global Threat Database, complete vulnerability catalogue) says the whole catalogue was exfiltrated in the response window and the cost was "filed as an acceptable cost of acquiring the database". It names no person | `sc` agent_0x99 eventMappings |
| Director KO message | npc_ko:director_netherton | `sc` agent_0x99 |

She says nothing of Okafor and never gives the safe number.

### HaX, in person (`haxp`, break room)

| Line or choice | Gate | Knot |
|---|---|---|
| Opening ("Don't say anything kind, I'll come apart") | first talk; sets hax_person_met | `haxp:start` |
| "How are you holding up?" | two versions on mole_identified | `haxp:hub` |
| "Who's your money on?" | not mole_identified; reply differs on nightshade_suspected | `haxp:hub` |
| "Nightshade had a bag packed." | go_bag_lining_known, not nightshade_tidied, not asked_bag, not fate_decided | `haxp:hub` |
| "It's Nightshade." | mole_identified, not told_her, not fate_decided ("She already knew"; "You told me on the line" when named_by_hax, else "It got to me before you did") | `haxp:hub` |
| "It's done." | fate_decided and not told_fate; reply differs on nightshade_triple_agent | `haxp:hub` |
| "Any advice for the room?" | not fate_decided; "Don't argue the philosophy" | `haxp:hub` |
| "Netherton send you down here?" | always | `haxp:hub` |

### Nightshade, interview (`ns`)

He knows everything. His cover is that he is a trusted colleague who taught the player. He tells the player to pull the terminal logs and offers the locker key once asked.

| Line or choice | Gate | Knot |
|---|---|---|
| Opening ("There you are. I wondered when they'd send you") | first talk; sets nightshade_interviewed | `ns:start` |
| Alibi ("Here, most likely... Pull the terminal logs") | not asked_alibi | `ns:hub` |
| Fear, the dead, insider-threat lecture | each once; each sets nightshade_suspected | `ns:hub` |
| Root logs line (player: "The root log has the plan on terminal 03 in your lab, 10:38 to 11:25"; "I'll walk down myself") | mole_identified and found_access_logs and not asked_logs | `ns:hub` |
| Okafor line ("Ideological drift") | found_nightshade_profile and not asked_training | `ns:hub` |
| Door row confirmed ("that row's right") | found_badge_audit and not asked_audit; sets nightshade_audit_confirmed | `ns:hub` |
| Locker key | (asked_audit or asked_training) and not gave_locker_key | `ns:hub` |
| Accuse out loud | not mole_identified and not accused_nightshade; sets accused_nightshade, nightshade_suspected | `ns:accuse` |

### Nightshade, confrontation (`conf`)

Gates for the opening and the case beats are in section 2 (order of play 10 to 12) and section 6. He owns the 47 minutes, the recruitment and the database theft. The tip-off cause (`tipoff_source`) and a tidied lab change what he says (`conf:opening`, the `nightshade_tidied` and `tipoff_source` branches). Each tidied line ends "So I emptied my go-bag and wiped the file off the stick." (the locker-catch line splits that sentence onto its own beat, for the word cap). After a tidy, "Not well enough. You printed the stick. Fifteen years, and I forgot my own thumb." plays with `nightshade_print_lifted` when the print was not one of the pieces put to him. If it was, or with only `found_deep_state_manual`, he says "Not well enough, it seems." The player opens the case first (`conf:evidence`: the root log, the mail to the Architect, the thumbprint, the Helena ticket, or say nothing, the print and ticket only when held; the wall can be read before picking); he concedes only what a piece proves. The mail and the thumbprint (offered with `nightshade_print_lifted`) break him at once; the root log, the Helena ticket (offered with `go_bag_lining_known`, no tidy, no "let" at the clear-out) and silence get a concession and a denial, then `conf:press`, where the mail or the print breaks him. The admission is the same on every route.

Lab bark after he has read the route log (`sc` agent_nightshade, last mapping): first `room_entered:cryptography_lab` while `route_log_requested` and not `mole_identified` and he is not down, once: "Server room had a visitor tonight, I hear. Busy shift for you." He looks up from terminal 03. Does not name the mole or the locker.

### Vector

- Alibi "In the crypto library. Alone." Leaves out his eight minutes in the lab until shown the audit (`vec:audit_beat`, vector_audit_confirmed). Suspects Phantom. Apology choices exist before and after the naming (`vec:hub`, vector_apologised).

### Phantom

- Pulled the badge audit but was interrupted ("Printed. Not collected."). Will not give his alibi until the audit is found. Knows the 47 minutes on terminal 03 but cannot place the terminal (`sc` phantom_notes). Apology choices as Vector (`pha:hub`, phantom_apologised).

### Off-Duty Agent

- Saw someone "the build of" Vector at the far bench just after twenty past ten (`off:testimony`). True as far as it goes: Vector was in 10:24-10:32. Sees lockers being picked (locker_seen_picked). The hub choice "[What did you see that morning?]" is offered only while `testimony` is unset (`off:hub`).

### ATHENA, Junior Analyst, Julian, Agnieszka

- ATHENA will not read the personnel file; says the Director "signs his service number on every printout he requests" (`athena`).
- Tell, next lobby entry after `route_log_requested`, before the naming, the clock-out (`route_log_pulled`) or a tip-off, ATHENA up and not hostile, once (`sc` receptionist_ai, last mapping): "Agent, a courtesy notice. Your server-room entry has just been read, on a planning-access account." She names the account class, not the man or the terminal. All three suspects have planning access.
- Julian and Agnieszka: no clue and no task. They appear on found_badge_audit (`sc` setVisible). Chatter pool "cooler", gated on ops_watch_upset false. Three once-only exchanges, played by the needs system when the pair meet at the cooler with the player in earshot (`relief` header): `ex_relief_handover` (no story gate, only ops_watch_upset false and neither officer KO), `ex_lock_it` (also flag4_submitted), `ex_the_suite` (also mole_identified and all_flags_submitted). When ops_watch_upset, `julian_start` says "Not now, Agent" and `agnieszka_start` says "I've nothing to say to you."
- Office-life delta (`office_life/DELTA_PLAN.md`): a hit on either officer (short of a KO) sets `julian_hostile` or `agnieszka_hostile`, and HaX texts once, between them, "That's the night watch. They're no part of this. They won't follow you off the floor: leave them be." (no tip-off claim; a KO still sends the tip-off text). The Junior Analyst, while ops_watch_upset, opens on one line, "I saw that. I'm not saying a word to anyone. Please, just go." and exits (first talk or a later one); it replaces her opener under trouble. Eight fighters are leashed (Director, Vector, Phantom, Nightshade, analyst, off-duty agent, ATHENA, HaX in person), so a fight ends in the room it started in; Vector and the analyst give up after 96 px.

### Who learns that the player is looking (tip-off)

Before mole_identified, any one of these sets nightshade_tipped_off once, with `tipoff_source` recording the first cause (`sc` mappings, around the "PASS 4 (fix 10)" comments): accusing Vector, Phantom or Nightshade out loud (accused_*), locker_seen_picked (warning now, tip-off after the same 240 s window as the breach, source "locker"; `locker_breach_logged`), a KO of the off-duty agent, the analyst, ATHENA or the relief watch, and a second wrong name without the box (the Director). Values: the accused_* names, "locker", "offduty", "analyst", "athena", "watch", "director", "breach" (240 s after the player enters the server room, if nothing else has tipped him off; HaX warns on entry: "You've about four minutes before he acts on it." and sets `breach_logged`). Then nightshade_tidied latches on the next room entry (unless the player already holds the Architect mail, the go-bag or the manual, or the mole is named, or the fate is decided), emptying what was in his locker. HaX texts once, and only while the mole is still unnamed: "One of the break-room lockers was opened in the last ten minutes, and not by you."

Tell, for a brisk namer: 45 s after `breach_logged`, if the mole is not named, he is up and the fate is not decided, `route_log_requested` latches (`sc` HaX mapping, delay 45000). ATHENA's lobby bark and Nightshade's lab bark (section 4) follow. No HaX text of its own.

Clean, un-looted route, four minutes run out: the breach tip-off fires (`tipoff_source` "breach"), `route_log_pulled` latches, and HaX texts "That's the four minutes. He'll have read your route by now." The tidy and the locker text follow on the next room entry. If the player already holds something from the locker, the four minutes still pull the log without a tip-off: `route_log_pulled` and "That's the four minutes. Your route has been read, and nothing has moved yet. Keep going."

Locker pick seen while the server-room clock is already running, and the log not yet pulled: HaX texts "The off-duty agent saw you at the lockers, and it will be round the floor. Same clock, it hasn't reset." A locker pick with no server-room clock running gets "The off-duty agent saw you at the lockers. You've about four minutes before it reaches the mole and he acts on it."

## 5. World facts

### Places
Main lobby (ATHENA, badge printer); Director's office north of the lobby (safe); operations floor (Vector, analyst, relief watch, personnel print job; doors to archives and server room); intelligence analysis north of ops (Phantom); server room east of ops; security archives (passphrase); Cryptography Lab west of the lobby (Nightshade, terminal 03); interrogation suite south of the lab (keypad); break room west of the lab (HaX, off-duty agent, lockers, post-it, Leak Timeline). CL-1 is "The only way into the lab, the break room and the interrogation suite" (Badge Audit).

### The Analyst's Monitor (operations floor)

`ops_analyst_pc` is a decor PC the player can read. It is not the Junior Analyst. It shows an unsent facilities chat: the archives door is locked again, the writer needs last week's door audit, and the passphrase was written down "somewhere in the break room, apparently. Anyone seen it?" It points at the room and never gives the passphrase (13 Dec, blind leg 2; 171d638b9f keeps it from mentioning the inquiry). Same trail as HaX's "round the coffee machine" answer and the break-room post-it.

### The Leak Inquiry case board

- Item: `m08_leak_inquiry`, type case-file, sprite casebook, minigame mode "deduction". Netherton hands it over once in the brief (`neth:start`). Title "Leak Inquiry: Portland", safetynet skin, text board view.
- One slot, id "door" ("Crypto Lab door, D-2 morning", exactly one clue per suspect). Three clues: `lab_1015_1143` (Nightshade, in 10:15, out 11:43), `lab_1024_1032` (Vector, in 10:24, out 10:32, library 10:35), `flight_1009_1154` (Phantom, on a flight, wheels up 10:09, down 11:54).
- Where the clues come from: all three arrive together from the Badge Audit Printout in the Security Archives. Trigger `t_m08_door_audit` fires once on found_badge_audit and grants the three facts, so reading the printout in place also fills the board. The archives passphrase is in the break room, so the board stays empty until the player has been there.
- Profile `in_the_window` ("The leak": behind the Crypto Lab door for the whole time the plan file was open), rule: holds `lab_1015_1143`. Solution: Nightshade `in_the_window`; Vector and Phantom none. guiltyCount 1.
- `earlyCollapse` (maxGuilty 1, minOpen 0): the opening rooms hold all three rows by design, so the board may be full early. The rows are raw times; the board never shows the minute the plan opened or a conclusion.
- The decision rests on a clock the board does not carry. The player holds each row against the plan window, 10:38 to 11:25 UTC, taken from HaX's Leak Timeline in the break room (found_timeline), from the printed Server Access Log excerpt in the server room (found_access_logs_hint), or from the box's root log (flag 4, found_access_logs). The root file names no codename, agent number or recruitment history; its log lines carry the terminal and the open and close times, 10:38 and 11:25 UTC (VM M1/M2 option b, 16 Dec), so flag 4 is a clock source in the ink gates again (found_timeline or found_access_logs_hint or found_access_logs). Among the three suspects only Nightshade's row (0x47, 10:15 to 11:43) spans the window. The audit's 0x3C row (07:52 to 13:10) also spans it, but is labelled OFF-SHIFT, break room, no planning clearance, and 0x3C is not one of the three names the Director accepts, so it is not a second candidate.
- Verdicts: report only, any time, shown at once, knockouts "fight", closeBeat "story". Reports go through Netherton (`neth:audit_report`) or HaX (`hax_read_1`); the engine refuses a second report on the same name. The ladder is the server's deduction_wrong_calls (declared 0 in `sc`): the first wrong name warns, the second closes. The board closes from `#verdict_close` in `neth:audit_right` and `hax_read_right`, from trigger `t_m08_named_by_director` (the Director reads Nightshade himself), and from the debrief backstop if nothing closed it earlier. A close with nobody reported grades Vector and Phantom right_clear and Nightshade missed_guilty.
- Suspects' dossier flags (`suspect_dossiers`): decided M8-Q5 = c, 14 Dec. Vector's flag was vague and is now as concrete as Nightshade's: "works odd hours, nights only, screen locked at all times. Signs hardware tokens out of the annex cabinet at night, reason left blank. Project not on any roster." Each fact is true to his innocent story (`vec:audit_beat` token from the cabinet; `vec:asked_project` locked screen and key schedule; project sheet and token slip in his locker; vetting query). It names no lab entry and no minute, so the door audit still decides. Nightshade's and Phantom's flags unchanged. The Director's instinct option is unchanged.

### Numbers (single source)

| Figure | Value | Pointer |
|---|---|---|
| Days since Portland | nine | `neth:start`; `sc` scenario_brief; `ns`; `debrief:hub` |
| Dead | two | `brief:start`; `neth:start` |
| Sites | four | `brief:start` |
| Plan open | 47 minutes, 10:38-11:25, terminal 03 | Server Access Log; Leak Timeline |
| Nightshade in lab | 10:15-11:43; 23 before, 18 after | Badge Audit; `neth:audit_right` |
| Vector in lab | 10:24-10:32, eight minutes | Badge Audit; `vec:audit_beat` |
| Phantom's flight | up 10:09, down 11:54; forty passengers; ZRH, seat 14C | Badge Audit; `pha:hub`; boarding stub |
| Service years | Vector eleven, Nightshade fifteen, Phantom sixteen | `sc` dossiers |
| Rest before Montana | seventy-two hours | `debrief:the_next` |
| Codes | (code: see scenario) | `sc` |

### Not real (said, not true)
- Nightshade's interview calm as innocence.
- The off-duty agent's identification of Vector at the bench (a guess).
- Vector's "In the crypto library. Alone." as his whole morning.

## 6. Outcomes

### Nightshade's fate

| Route | Sets | Stated in |
|---|---|---|
| Arrest | nightshade_arrested, fate_decided; tomb_gamma_location_known only if the player asked "Where's The Architect?" before choosing (`conf:hub`, asked_architect) | credits "Handed to the police with the full case file. No deal."; disposition screen |
| Triple agent | nightshade_triple_agent, triple_agent_first_payment, fate_decided | credits "Left in place as a triple agent, on the Director's signature" |
| KO before fate | nightshade_arrested, fate_decided, nightshade_ko_before_fate (`sc` mapping npc_ko:nightshade_confrontation: !fate_decided, !held_at_choice, coordinates not known; the HaX text skips if `start_debrief_cutscene`) | credits "Knocked down before he could answer"; "TOMB GAMMA: Named, not located"; HaX "We've no coordinates for Tomb Gamma." then a second text "The Director is on his way to you." (the debrief can open in the suite or the corridor, so no line names where) |
| KO after confession ("Not yet", then punch; or a mid-scene reload after he gave the coordinates) | nightshade_arrested, fate_decided, nightshade_ko_after_confession (`sc` two held mappings and the reload-with-coordinates mapping; not exported) | credits "Confessed on tape, then knocked down. Handed to the police. No deal."; debrief `disposition` "He confessed on tape, then you put him on the floor. The police get the file and the recording."; HaX "You let him confess on tape, then put him down..." with or without coordinates, or on the reload route "The coordinates he gave stand." No follow-up text: the KO line is the last HaX text. The plain arrest credit is gated off this global |
| Held ("Not yet") | held_at_choice (synced scenario global) | No ending. Re-entering the suite does not reopen the scene; a tap on him returns to the_choice. Debrief and credits need fate_decided. A later KO uses the held-then-KO row, not KO-before-fate |

`conf:lock_in` sets tomb_gamma_location_known only for the leash (first payment, delivered by `conf:gamma_asked`). An arrest without the question plays `conf:gamma_withheld` (two plain lines: the address stays with him, Tomb Gamma is a name in the file) and ends "named, not located", as does the KO route. m09 reads both values (m09 sc ~428-429, two HaX texts); m10 does not read it.

### Naming route (credits)
Named from the audit before root / against the box's log / not on the first reading; two wrong names (the Director read it); read to HaX with the Director down or refusing. A miss read to HaX (`audit_misread`) uses "THE CASE: The door audit read to HaX, not on the first reading" and the debrief adds "Not on the first reading. I noticed."

### Others
Suspect lines per accusation, apology, KO or hostile; recovered items; debrief stance (defended or owned); Architect line on tomb_gamma_location_known.

Struck-and-left-standing lines (office-life delta), each printed when the NPC's latch is set and the KO global is not: "A JUNIOR ANALYST: Struck at her desk, and left standing." (analyst_hostile), "AN OFF-DUTY AGENT: Struck in the break room, and left standing. A witness, not a suspect." (offduty_agent_hostile), "THE NIGHT WATCH: Struck on duty, and left standing." (julian_hostile or agnieszka_hostile, neither officer KO; two disjoint &&-only lines, one prints), "ATHENA: Her reception avatar, struck. She logged it." (athena_hostile), "AGENT HAX: Struck by her own agent in the break room." (hax_hostile). A Restart reset clears the latches, so the struck line goes; ops_watch_upset stays true.

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| First theory to Netherton ("I have a name forming"; M8-Q5 = c, 14 Dec: unchanged) | suspect_theory (vector, phantom, nightshade) | credits "YOUR FIRST CALL TO THE DIRECTOR" (`sc`); `debrief:the_hunt` ("spent a night under a suspicion he did not earn"); set to nightshade by `neth:audit_right` if empty |
| Accuse a suspect out loud (Vector, Phantom, Nightshade; once each) | accused_vector, accused_phantom, accused_nightshade (`~` in the suspect ink; Nightshade also by tag) | `sc` tip-off mapping (before the naming: nightshade_tipped_off, tipoff_source); `conf:opening` ("You put it on Vector and Phantom both"); `debrief:the_hunt`; credits suspect lines |
| Apologise after a wrong accusation (Vector and Phantom only; open before or after the naming) | vector_apologised, phantom_apologised (set_global tags). Nightshade has no apology choice | `debrief:the_hunt`; credits ("You went back and apologised"); Vector's locker line |
| Pick a locker in view of the off-duty agent | locker_seen_picked | warning text now (four minutes, or "Same clock, it hasn't reset." if the server-room clock is already running), locker_breach_logged, tip-off (source locker) after the same 240 s window as the server-room breach, unless the go-bag, comms or manual are already out (before the naming); `off:on_locker_picked`; `debrief` line 139 group; credits |
| KO or strike a bystander before the naming | <id>_ko, <id>_hostile; for ATHENA, the analyst, the off-duty agent and the relief watch, the tip-off mapping | credits; debrief; HaX messages |
| Server-room route | netherton_card_cloned, badge_cloned, netherton_card_taken | credits "THE SERVER ROOM" |
| Audit reading | named_on_evidence, named_before_box, named_by_director, named_by_hax, audit_misread, audit_warned, audit_closed | credits; debrief; HaX hub |
| Fate | section 6 | credits, debrief, disposition screen, HaX in person |
| Debrief stance | debrief_stance (defended, owned) | credits "ON THE RECORD" |

## 8. Story-state globals

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| brief_taken | Netherton brief done | `neth:start`; `sc` Netherton npc_ko mapping | interviews |
| <name>_interviewed | interview done | each suspect's `start` knot | `neth` interviews_done() |
| found_badge_audit | audit read | `sc` badge_audit_printout onRead | `neth:audit_case`, `hax:hub`; relief watch visibility |
| found_timeline | the clock is known | `sc` timeline_reconstruction onPickup | `neth:audit_case` |
| found_access_logs_hint | access-log excerpt read | `sc` server_access_logs onRead | `neth:audit_case` |
| found_access_logs | root logs found (also a clock source) | `sc` flag-4 mappings | `neth`, `ns`, `hax` |
| vector_audit_confirmed / nightshade_audit_confirmed | a man on the audit owned his row | `vec:audit_beat`, `ns:hub` | `neth:audit_case` |
| mole_identified | case made | `neth:audit_right`, `neth:audit_wrong` (second wrong name with the box), `hax:hax_read_right`, `sc` flag-4 fallback mappings | suite, confrontation, debrief, music |
| named_by_hax | audit read to HaX | `hax:hax_read_right` | credits |
| heard_reading | right minute given, the Director's reading heard | `neth:audit_right` stitch `reading` | `neth:hub` ("About when the plan was opened"); `debrief:stance` (heard the sealed warning: heard_reading and not named_by_director, or found_nightshade_profile; otherwise "[You trusted him, in a war...]" and "[Then own that gap...]") |
| deduction_wrong_calls, deduction_closed, deduction_outcome_<npc> | the case board's record, written by the engine | deduction runtime | `neth:audit_report`, `hax:hax_read_1` |
| fate_decided | disposition entered | `conf:lock_in`, `sc` agent_0x99 npc_ko mapping | debrief start |
| tomb_gamma_location_known | coordinates heard | `conf:hub`, `conf:lock_in` | credits, debrief, Architect line |
| nightshade_ko_before_fate | suite KO before fate, coordinates not given | `sc` agent_0x99 mapping on npc_ko:nightshade_confrontation (text skipped if `start_debrief_cutscene`) | credits, debrief |
| nightshade_ko | interview NPC KO (globalVarOnKO) | engine | credits "Knocked down in his lab" |
| held_at_choice | disposition postponed; synced scenario global | `conf:the_choice` | `conf:start`; `sc` walked-out mapping (!held_at_choice); held-then-KO mappings |
| nightshade_ko_after_confession | suite KO after the confession and "Not yet", or a reload KO after he gave the coordinates | `sc` held and reload-with-coordinates npc_ko:nightshade_confrontation mappings (skipped if `start_debrief_cutscene` or `debrief_played`) | credits; `debrief:disposition`. Not in exportGlobals |
| nightshade_line_heard | player heard "Let it hurt afterwards, not during" | `conf` aftermath `#set_global` | `debrief` voice note and "sounded like HaX" choice. Exported for m09 (`m08_nightshade_line_heard`) |
| route_log_requested | 45 s after the server-room breach: he has read the player's route log | `sc` HaX mapping on breach_logged (delay 45000) | ATHENA lobby bark; Nightshade lab bark |
| route_log_pulled | four minutes after the server-room breach: the log was pulled. Clean un-looted path: with the breach tip-off. Looted path: with no tip-off | `sc` HaX mappings on tipoff_source "breach", and on breach_logged (delay 240000) | HaX clock-out / route-read texts |
| server_room_entered | player has entered the server room | `sc` server-room entry | `neth:clone_debrief` (skip the sign-off) |
| found_deep_state_manual | torn recruitment page taken | pickup | `conf:opening` "Not well enough" gate |
| nightshade_tipped_off / tipoff_source | the mole knows we are looking, and the first cause | `sc` mappings; `neth:audit_wrong` | `conf:opening`; credits "Tipped off before he was named" |
| nightshade_tidied | lab and locker cleared after a tip-off, before the naming and before the fate | `sc` room_entered mappings | `haxp:hub`, `conf:opening`, `debrief:the_hunt` (tipped off and not tidied: "He didn't get to clear anything, at least.") |
| found_go_bag with ns_move "done", no key from him, not tidied | the player emptied his locker first | locker search | `ns:hub` once: "You've been through my locker. A packed bag isn't evidence. Ask your questions." The after-locker line covers the other order; a player hears only one |
| found_nightshade_profile false at the evidence wall | the player never read his evaluation | archive search | `conf:wall`: the heading now has one name on it, his (with the profile found, the wall shows the pinned evaluation detail instead) |
| locker_breach_logged | witness saw a locker pick; HaX warned; starts the 240 s timer | `sc` locker_seen_picked mappings (fresh clock, or same clock if the breach is already logged) | `sc` timer mapping |
| breach_logged | HaX warned on server-room entry; starts the 240 s timer | `sc` server_room_entered mapping | `sc` timer mapping only (no ink VAR) |
| nightshade_broken_by | what broke him in the suite: "mail", "print" (the first piece) or "pressed" (he argued first); "" before | `conf:evidence`, `conf:press` | `debrief:disposition` (on KO before fate only to pick "half a confession on tape" over "without a word of his own on the record"; not on the after-confession KO) |
| asked_recruit | player asked how he was recruited | `conf` reply (`#set_global`) | `conf`, `debrief` |
| ops_watch_upset | trouble on the ops floor: a hit on an officer, a KO of an officer, the analyst or Vector, a hit on Vector or on the analyst (never cleared) | `sc` npc_attacked, KO mappings, and the delta setters on vector_hostile / analyst_hostile | `relief`; the analyst's ink (`upset`) |
| julian_hostile / agnieszka_hostile / analyst_hostile / athena_hostile / hax_hostile | the bystander was hit and left standing (cleared by a Restart reset) | `sc` HaX npc_hostile_state_changed latch mappings (appended last) | credits "struck" lines; the HaX watch text; the vector/analyst upset setters |

## 9. Open inconsistencies

9.1 Phantom's route. Badge Audit "Zurich handover"; stub "Destination ZRH"; `pha:hub` "the Zurich flight"; `pha:accuse` "thirty thousand feet over France with forty witnesses". Consistent: a UK-to-Zurich flight of 1 h 45 crosses France, and 10:38-11:25 falls mid-flight. The departure airport is never stated. Separate gap: the stub's "Usual place. Bring the list." is never explained in any ink.

9.2 Director's name forms. Not an inconsistency; the forms divide by medium (section 3). Two NPC records (director_netherton, closing_debrief) share the displayName.

9.3 "Nine days ago" against "one night". Not an inconsistency: "Four sites in one night" is the Portland night, and every "nine days" line agrees. "Nine days ago we handed the enemy the map" (`debrief:hub`) means the database theft that night. Real slip: ATHENA's "Vector has a hardware token out tonight" (`brief:start`) against the slip "Out: D-2 10:26 UTC", eleven days earlier and still out. Suggest "still out since before Portland".

9.4 Nightshade KO credits key. Not an inconsistency. The mapping sets nightshade_ko_before_fate and credits read it. "Knocked down in his lab" reads nightshade_ko from the interview NPC. Both wired.

9.5 Held route and credits. Not an inconsistency: "Not yet" sets no fate, and the debrief (and its backstop, which needs debrief_played) needs fate_decided. Pacing note (transcript part 5): the debrief starts straight after a real choice, so the narrator's "Anything else in the building, finish it first" helps only a player who picks "Not yet". The HaX voice note does play (debrief start, inline); keep the pacing point. Voice note (PX M5, M8): "He used my line" only when `nightshade_line_heard` (a held KO skips the aftermath). Default: "I heard the room, 0x00. He used my line, afterwards, not during." / "Someone taught us both." If the line was not heard: "I heard the room, 0x00. Get some sleep after this." Struck or KO HaX: "I heard the room. He used my line." / "We still need to talk about what you did in the break room." (or "I heard the room." plus the break-room line if his line was not heard). Netherton, if HaX was struck or KO: "You struck your own handler. She will still work with you. I would not count on more than that." (m09 `phone_agent0x99` "somebody taught me that line. I didn't say who" agrees with the default note.)

9.6 Julian Sallow and Agnieszka Duda never seen in the transcript. Designed: both are initiallyHidden and become visible on found_badge_audit. The transcript took no ops-floor listing after reading the audit. CLOSED by live check 22165: Julian and Agnieszka appear after found_badge_audit.

9.7 Safe overlay showing its code. Not so. The observations read "The keypad is the way in tonight: biometrics are logged, ..." with no code; the transcript's "[code]" there was the recorder's mask catching text after a colon.

9.8 Leak Timeline giving the door answer. Partly. No name, but it ends "a terminal in the Cryptography Lab. Find out who could get through the lab door. Get the door logs." With Netherton's brief placing Nightshade in the Crypto Lab, a player can guess before the audit. The method is also told by Phantom's notes, the access-log pencil note and HaX after flag 4. Owner call (clues-leave-deduction). The timeline's author ("someone's working notes") is never named. UPDATE 13 Dec: the item no longer ends with the door sentence; it stops at the T-0 row, so the lab-door link comes from the audit, the access logs or the suspects.

9.9 Netherton "Whatever you are carrying" repeat (transcript part 3). Source has it once; the repeat is a reopen replay. CLOSED by live check 22165.

9.10 "I can name the leak" loop (transcript part 4). Corrected: the stopping lines do point the player at the two men. Line 1 "take it to the men who went through that lab door", line 2 "Put the log in front of Vector or Nightshade", line 3 "Vector or Nightshade, Agent", line 4 names both and where they are (`neth:audit_case`, `stopping` block). HaX's hub also says "Ask the men who badge through the lab door". The transcript player chose the option three times with the same two lines on screen, so the pointer is there and the loop is the harness guard plus the hub keeping the option. Low severity. Line 1 does not name the men; reorder if the stopping block is touched.

9.11 Flag reward wording "Root: the access logs name the account" sits beside the later point that a login names no person. Probably consistent (account, not person). Reword the flag-4 reward to "the account and terminal" (scenario text, slice A1). Flag-1 reward against HaX's flag-1 text may disagree about the credential (VM-side, unchecked).

## Open checks

- 9.6 live proof that Julian and Agnieszka appear on the ops floor after found_badge_audit (`sc` setVisible mapping is in place for both).
- 9.9 on-screen check of the "Whatever you are carrying" repeat. Source has it once, in `neth:clone_debrief`, reached only after a successful clone (netherton_card_taken); a reopen of the same conversation can replay it.
- 9.11 reward wording: "Root: the access logs name the account" (`sc` flag reward, server_access_logs area) against Netherton's "A login is a key... not a hand on it".
- Credits text was not seen live; section 6 is keyed from `sc`.
- `conf` gate table for Nightshade's confrontation is summarised in sections 2 and 6, not per line.
- Known limit (PX R2 m4, 19 Dec): a reload before the 45 s / 240 s timers loses the tell and the act (delayed mappings are not persisted). `breach_logged` does not re-emit, so after a reload nothing latches `route_log_requested` or the breach tip-off. No room-entry backstop in this slice.

## Owner calls

- 9.8 Leak Timeline ends "Find out who could get through the lab door. Get the door logs." and the brief places Nightshade in the Crypto Lab (the item's closing door sentence was cut 13 Dec): a guess is possible before the audit (clues-leave-deduction). Keep or soften.
- 9.5 The debrief starts straight after the fate, so the narrator's "Anything else in the building, finish it first" (`conf:the_choice`) helps only a player who picks "Not yet". The HaX voice note was skipped.
- 9.3 ATHENA's "Vector has a hardware token out tonight" (`brief:start`) against the slip "Out: D-2 10:26 UTC". Suggested wording "still out since before Portland".
- 9.1 The stub's "Usual place. Bring the list." is never explained in any ink.
- 9.8 The timeline's author: settled, it is HaX's ("Leak Timeline (HaX's working notes)"; phone and Netherton now say it is in the break room).

## Build batch 1 notes (12 Dec, slice B)

- (Superseded 13 Dec: the quiz is gone, see the case board.) Quiz Q4 (`neth:audit_c4`) asked why Phantom's own row (he pulled the audit; he is on the Zurich flight) is safe to believe. Right answer: the row quotes a manifest on file. The old right answer ("the people on it confirm their own rows") was the gate's own instruction and is gone.
- The Director's safe: `neth:clone_debrief` no longer hints at the code ("work out from what people here leave written down"). ATHENA (opt-in) gives the method; the personnel print gives the number.
- "[I can name the leak, sir.]" shows only once a lab-door row is confirmed or both men are down or hostile; before that the same knot is offered as "[About the door audit, sir.]".
- Tomb Gamma name on the KO route comes from the m07 dossier ("the dossier from the vault", `m07_closing_debrief`), so `debrief:the_next` says "the dossier we recovered". "Cable vault" is an m07 room; m08 says "the Portland intercept" (m07: the intercept was recovered in the cable vault, name stripped).
- Fate choice: a narrator line states both prices before the choice (`conf:the_choice`); the arrest branch has a mirror line (the Tomb Gamma defences, built from our own database, go into the cell with him; m09 `phone_agent0x99` 652 agrees).
- New tip-off source "breach" (slice A1): `conf:opening` has a matching tidy line. Flow: on `server_room_entered` HaX texts a warning (7 s delay, names no locker, sets `breach_logged`). 240000 ms (240 s) later, if the player has not tipped him off, read the bag, brief or comms, or KO'd him, `nightshade_tipped_off` is set with `tipoff_source` "breach". The tidy then empties the USB stick and the holdall. The holdall stays in the locker but reads as emptied; before `mole_identified` its text names no contents, after it lists what is gone. Live proof measured about 70 s from server-room entry to reading the holdall, so 240 s stays.
- ATHENA (slice A2) gives orientation only and names no kit. Her replacement for the "calmest person" line (`receptionist_ai` ~:43) is "Nobody has badged out of the building tonight. Everyone here since we went to Level Red is still inside." (the mission's own term is Level Red, from the briefing). This stays true on the "breach" route: Nightshade tidies but never leaves the building.
- "Travel pack" no longer appears anywhere in the game (the briefing line was cut). My three ink files never mention it.
- Resolved (R2 slice 2): the spoken PIN-device lines (`neth:176`, `conf:187`) were cut. Only the Persons of Interest dossier names the PIN device, so no sign-out record has to be reachable in ATHENA's log.

## Slice notes (13 Dec, M8-4 / M8-6 / locker rule / M8-2)

- M8-4 (a): arrest gets Tomb Gamma's location only if asked; unasked arrest plays `conf:gamma_withheld`. The leash still pays it as first payment.
- M8-6 (a): the Leak Timeline is HaX's pad. Her phone text does not state the 47 minutes; the pad carries the times.
- Locker-pick breach: one rule with the server-room breach (warning, then 240 s window).
- M8-2: `scenario_brief` and the first objective no longer say "three names"; the brief names no rooms and no count.

## PX lift (22 Dec): Nightshade moves

- Once the door audit is read and the server-room clock is known, he leaves his bench, waits at ATHENA's desk in the lobby and has her read him the player's door log. If nothing has been taken from locker 0x47, he goes there next to clear it out; otherwise back to the bench.
- At the locker the player gets one choice (`clearout_outcome`): "stopped" (he puts the papers back and sends one message on the way out) or "let" (he empties the holdall into his coat). Closing the chat counts as "let". The chat opens only when he is at the locker.
- Back at the bench he remembers it: one line on the first talk afterwards, and a different exchange when asked for the locker key. The suite opening, the debrief and the go-bag credit follow the same outcome, with one go-bag credit per outcome. ENTROPY is warned if he was stopped, or if he was let go and accused out loud (before or after). When he goes to the locker HaX, just asked out of the break room, texts the player where he is, unless they are already there.
