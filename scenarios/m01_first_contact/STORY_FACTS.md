# m01 First Contact: story facts

## 1. How to use and maintain this file

- Brief every planner, reviewer and builder from it. Check each new or changed line against section 4 (would this character know this yet?) and section 5 (is this the number everyone else uses?).
- A change to a fact in the game changes this file in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep; line numbers are hints. Short names: `sc` = scenario.json.erb; `briefing`, `sarah`, `kevin`, `maya`, `derek`, `walkon`, `fatima`, `graham`, `phone`, `debrief` = the `m01_*.ink` files in ink/.
- No passwords, PINs, flags, codes or VM details: write "(code: see scenario)".
- † = taken from a digest and not re-checked in source. Unmarked = checked in source by a digest reader (grep-verified quotes) or by the writer.
- Written 21 Dec 2026 on design/m01-lift; briefing pointers re-checked 22 Dec at 237d1caaf4, after #497 (the briefing now has only `start`, `questions`, `deployment` and `arrival`). Batch 2 (fix/m01-px-batch2) rewrites Maya's and Kevin's Patricia lines, Derek's computer text, the safe note and some HaX texts. Re-check those rows after it lands.

## 2. The timeline

Premise. The player is a SAFETYNET agent under cover as an IT security auditor at Viral Dynamics Media, a city-centre marketing firm. Derek Lawson, Senior Marketing Manager, runs ENTROPY's Social Fabric cell there. Operation Shatter will send fake emergency alerts to profiled people on Sunday at 6 AM; the projected toll is 42 to 85 dead in the first 24 hours. The player gathers evidence, breaks into Derek's server account (VM), reads the encrypted archive, then deals with Derek and the launch device.

Before the mission

| When | Event | Pointer |
|---|---|---|
| About 18 months ago | Derek joins | briefing:questions "Eighteen months in post."; kevin:ask_about_derek "about 18 months" |
| About a year ago | Maya joins as content analyst | sarah:ask_about_staff "She's been here about a year." |
| Six months ago | Kevin asks for modern locks | kevin:audit_question_1 "six months ago" |
| Months, ongoing | Derek's server room visits at night | kevin:derek_suspicion "at 2 AM"; Visitor Sign-In Log (reception) |
| About a month ago | Patricia Wells (department manager) fired; Derek's name on the file request | sarah:ask_about_manager "about a month ago"; fatima:hub "Derek's name was on the request." |
| Weeks ago | Maya's anonymous tip naming Operation Shatter (HaX does not know the name until the player reports it) | briefing:questions "An anonymous tip from someone inside."; maya:reveal_check "About Operation Shatter." |

During the mission: a weekday morning (briefing:arrival "A weekday morning in the city centre."). Launch is Sunday 6 AM, three days away (maya:operation_details "Sunday. 6 AM."; "You have three days to stop it."). The debrief says "72 hours" (debrief:close_call).

Order of play and triggers (sc pointers are line hints)
1. Briefing (HaX), arrival. HaX's thread is empty until the first ring (no opening text). Sarah at reception hands over badge and office key (sarah:receive_items).
2. Main office: HaX's first ring on room entry (sc room_entered:main_office_area). Fatima and Graham at work.
3. Kevin in the IT room (keypad door, code: see scenario): gear, Derek suspicion, optional audit.
4. Maya in her office (east corridor): reveal by player choice (this ticks "Find whoever tipped off SAFETYNET" once Kevin is met), operation details, Derek intel. She skips the briefcase if the player has Patricia's notes, and says the launch date and the anonymous tip once each.
5. Patricia's office: briefcase (lockpick) holds Derek's office key and her notes.
6. Derek's office: PC (framing evidence, contingency file), safes, filing cabinet (casualty projections, campaign materials), personal safe (the Architect's letter).
7. Server room (keycard): Kali station, drop-site terminal; VM flags unlock the ENTROPY Encrypted Archive (ENTROPY Network Architecture sets entropy_reveal_read).
8. Report Operation Shatter to HaX (phone), then Derek in the break room (he texts the player there first, see Derek below); ending choice; launch device used (abort or launch); debrief call; credits.
The send and the countdown (sc "timers"). Choosing the fight, or hitting Derek unprovoked after the archive is read, sets m01_derek_sending: a SENDING bar over him fills for 60 s and each landed hit freezes it for 4 s. Down before it fills: "He never finished typing it in." and no countdown. Full: m01_derek_code_in, HUD clock "SHATTER LAUNCH" 05:00, held in the VM view; abort or launch on the device cancels it (it can only be picked up once Derek is down). Zero: launch_timed_out and player_launched_attack. The player still has to deal with Derek and enter the code before the debrief.

Side beats: Derek's walk-on twin in the IT room after the server room, where he wipes the door log (sc derek_lawson_walkon), the floor clearing (m01_floor_cleared), Kevin frame-up branch after the contingency file.

## 3. Cast

| Name (as addressed) | Role | Pronouns in player text | Where | Channel |
|---|---|---|---|---|
| Agent HaX (speaker id agent_0x99) | SAFETYNET handler | none found | remote | briefing, phone calls and texts, debrief |
| The player ("Agent"; "Agent 0x00" in phone and derek VARs) | SAFETYNET agent, cover IT auditor/contractor | you | | |
| Derek Lawson | Senior Marketing Manager, ENTROPY Social Fabric | he (briefing "Our lead suspect is Derek Lawson") | break room; walk-on twin | in person |
| Kevin Park | IT manager, "sole IT department" | he | IT room | in person |
| Maya Chen | content analyst; SAFETYNET's informant | she | Maya's office, east corridor | in person |
| Sarah O'Brien | receptionist | she † | reception | in person |
| Fatima Begum | HR (inferred from "HR doesn't take orders from Marketing") | her (delivery tag only) | main office | in person |
| Graham Whitfield | finance | none in player text | main office | in person |
| Patricia Wells | former department manager, fired | she | off-stage | none |
| The Architect | ENTROPY leader | none | off-stage | letters (sc safe letter, archive notes) |
| Director Netherton | SAFETYNET director | none | off-stage | mentioned once (debrief:expose_outcome) |

## 4. What each character knows, and when

HaX. Treats Derek as the lead suspect, not a proven operative (briefing:start "Our lead suspect is Derek Lawson"); wants proof before anyone confronts him (phone:what_now). Knows an inside tipster exists and does not name them: "If you work out who, protect them" (briefing:questions). HaX never names Maya first; "What about Maya?" appears only after talked_to_maya (phone:general_advice; route r45). The briefing no longer clears Kevin. Does not know what Shatter is until the player reports it (phone:report_operation_shatter "The tip only gave us the name."). Never names Patricia or "Social Fabric". Does not know who the Architect is.

Sarah. Knows Kevin is worried about server access, that Derek works very late (influence 3 gate), Patricia's firing and the briefcase still in her office. Sees the player as the IT contractor throughout. Never mentions ENTROPY, Shatter or the frame-up.

Kevin. Knows night access to the server room, 2 AM logins on Derek's credentials, his three reports to management, Patricia fired after raising concerns, Derek's "partners". Learns of the frame-up only if the player tells him (kevin:warn_kevin_details) or shows framing evidence (kevin:evidence_confrontation "Someone used my credentials remotely."). Suspects the player is more than an auditor; never told. Hears about Derek once he is dealt with (kevin:derek_news "I heard about Derek.", or kevin:start if first met afterwards), however it happened, so he never says how. If the launch went out he gets the fake alerts on his phone (kevin:alerts_news) and suspects they are fake; never learns who sent them or of any deaths. Never says Shatter, Sunday or the casualty range.

Maya. Knows Operation Shatter, the casualty range, Sunday 6 AM, Derek is ENTROPY in Social Fabric, Kevin and Sarah are innocent, Patricia was fired for finding out. Learns the player is SAFETYNET only by the player's choice (maya:reveal_check). Never learns the player's name or the frame-up. Once Derek is dealt with she asks about the launch (maya:derek_news); afterwards she asks whether it was stopped (maya:stopped_news) or has had one of the alerts herself (maya:launch_news). She learns the player pressed it only if the player says so; nobody tells her of deaths.

Derek. Before the archive is read he plays along ("Oh, you must be the IT contractor.", or "You again. Found anything in my server room, or just wandering?" once the player has heard him in the server room walk-in, m01_derek_walk_heard). After entropy_reveal_read he knows the player is not a contractor and has found Shatter (derek:start "You're not an IT contractor."). Hears "SAFETYNET" only if the player says it. Never names Maya or Patricia; names Kevin only after the player does, on the paper-log wipe choice. He has the player's number from the contractor booking: once HaX has the report and his walk-on is over, in either order, "Derek Lawson (mobile)" texts "I know what you opened. Break room. We'll talk." (sc derek_lawson_phone; not a contact before that text; not sent once he is confronted, fighting or down, the device is used, the talk has started or the player is in the break room. The break-room exclusion is checked when the event fires, not on delivery, so a player who walks in just after the event still gets the text). Summoned, his confrontation opens "You came. Good."

Fatima. Knows Patricia's file was pulled the morning she left, Derek's name on the request (gate: talked_to_kevin or talked_to_maya). Nothing about ENTROPY.

Graham. Knows Marketing's "partner services" line, eleven thousand a month with no invoices, and that Derek asked who he had been talking to (same gate). Nothing about ENTROPY.

Debrief (HaX). Knows every route outcome from globals (section 6).

## 5. World facts

Places: reception, main office, break room, conference room, IT room (keypad), server room (keycard, south of the IT room), west and east corridors, Patricia's (manager's) office, Kevin's office, Maya's office, Derek's office (key), storage closet. Sarah's directions: "IT room on the east", break and conference rooms "to the west" (sarah, about 130-132 †).

Organisations: Viral Dynamics Media; SAFETYNET; ENTROPY; Social Fabric (the cell); Zero Day Syndicate (named only in the archive's network file, sc ENTROPY Network Architecture); Operation Shatter.

| Figure | Meaning | Pointer |
|---|---|---|
| 42 to 85 | projected deaths, first 24 hours | maya:operation_details; derek:derek_admits_casualties; phone:support_hub (the player's own report); debrief:normal_opening; credits sc 139-140 |
| "Call it sixty" | Derek's rhetoric inside the range | derek:evil_monologue_part3 |
| 2.3 million | people profiled (target database) | sc archive Authorisation note and Target Database; debrief:evidence_partial_database |
| Sunday 06:00 | launch | maya:operation_details; sc archive Authorisation note |
| 72 hours / three days | lead time | debrief:close_call; maya:operation_details |
| 47 hospitals, 11,000 bogus calls in the first hour | launch-route harm | debrief:launch_toll (only source) |
| 60 s / 4 s / 5 minutes | send time, hit pause, launch countdown | sc timers; phone A4 "You've got five minutes." |
| Eleven thousand a month | partner-services budget | graham:hub |
| 18 months | Derek's tenure | briefing:questions, kevin |
| 2 AM / after midnight | Derek's night access | kevin, Visitor Sign-In Log |
| Three times | Kevin's reports to management | kevin:security_situation |
| Two kids | Kevin's children | kevin:warn_kevin_details |
| Hours / within the hour | Kevin's questioning on the ignore route; "within the hour" if the player took the paper log (doc_it_incident_log) | debrief:kevin_arrest_details |
| 48 hours | next briefing | debrief:mission_end |
| Eight floors | office building | briefing:arrival † |

Not real (said in game, not true in the story): Derek's "IT contractor? Security audit" brush-off and "education" framing; Sarah's "time zones" excuse for Derek's night access; Patricia's "performance issues"; the "IT contractor hired for their security audit" cover (briefing:start).

Said once (lift 2 E): the Base64/ROT13 identification is in Patricia's note and the two captions, the CyberChef step in HaX's opt-in decode topic and the guide (no automatic decode text). The anniversary date is on the Anniversary Card in the break-room bin; the envelope text at Derek's computer names the break room, and the month-first date order is both on the card and in that computer's password hint. The debrief starts straight from HaX's "ready" choices (hub, post-device report, after-abort call), with the one ending check; phone:closing_debrief remains only for saved games parked on it.

## 6. Outcomes

Launch axis

| State | What happens | Cost | Stated in |
|---|---|---|---|
| Abort | Shatter stopped | none | credits "OPERATION SHATTER: ABORTED", "LIVES SAVED: 42 to 85"; phone:shatter_reported_after_device "before a single alert went out"; debrief:normal_opening "They're going to live." |
| Launch | alerts go out | 47 hospitals, 11,000 calls; casualties assessed | credits "EXECUTED", "ESTIMATED CASUALTIES"; debrief:launch_weight "The logs show the launch code came from it."; phone "And those alerts went out." Operational fail, not mission failed. |
| Timed out | Derek's code went in and the clock ran out; nobody pressed launch | same harm as Launch | debrief:launch_timeout "Derek got his code in, and the clock ran out before anyone stopped it.", launch_aftermath "It went out on your watch"; device shows LAUNCHED. Exported: player_launched_attack and launch_timed_out both true (m02 and later read m01_launch_timed_out; do not blame the player for pressing). final_choice still says how Derek was dealt with. |

Derek axis (final_choice)

| State | Pointer | Credits |
|---|---|---|
| fight | derek:choice_fight, fight_outcome; debrief "You took Derek down physically." | "Neutralised, in custody" |
| arrest | derek:arrest_outcome "Backup is at the door within minutes. They take Derek out in cuffs."; he is gone when the chat closes (#remove_npc); HaX texts "Derek's in custody" | "Arrested, in custody" |
| recruit | refused; derek "I will never betray ENTROPY." | "Refused to cooperate, in custody" |
| expose | evidence to press; maya_identity_protected false; debrief "Maya's name was in the disclosure. That's on you." | "Exposed, in custody" |
| surrender | derek:choice_surrender "I won't resist."; surrender_outcome "Backup reaches the front door, and you send him out to them."; he walks out without a bark | "Surrendered, in custody" |
| KO unprovoked | sc npc_ko mapping sets final_choice fight and derek_ko_unprovoked; debrief "That was luck." | "Knocked out, in custody" |

Kevin axis (kevin_choice): warn (protected; debrief "his timeline is already with a solicitor" †), evidence (cleared by investigators), ignore (inferred by debrief:start; "They're arresting Kevin Park now", "His kids will hear about it tonight."), wrongly_accused (reported, being cleared), KO (removed). Credits sc 161-166.

Maya axis: protected (default), compromised (expose route only), removed (KO), not contacted. Credits sc 157-160.

Evidence axis: complete, key items only, projections only, database only, minimal (debrief evidence_* knots; credits sc 143-147).

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| Derek ending | final_choice, derek_confronted, derek_surrendered, derek_fight_triggered | debrief derek_discussion; credits; phone what_now |
| Expose | maya_identity_protected false | debrief; credits |
| Warn Kevin / leave evidence / accuse | kevin_choice, kevin_advice, kevin_protected, kevin_accused | debrief kevin_*; credits |
| Abort or launch | player_aborted_attack, player_launched_attack (device onAbort/onLaunch, sc) | phone, debrief, credits |
| Stop the send, or beat the clock | m01_derek_sending, m01_derek_send_paused, m01_derek_code_in, launch_timed_out (sc timers and rows; launch_timed_out is exported) | derek:start; phone; debrief; HaX and Derek rows |
| Reveal to Maya | revealed_informant (maya) | maya hub |
| Take Kevin's gear together | kevin_gear_all | debrief |

## 8. Story-state globals

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| entropy_reveal_read | read the ENTROPY Network Architecture file | sc archive item onPickup | derek:start gate; phone; debrief; HaX texts sc 1004-1020 |
| found_casualty_projections | took the projections | sc derek_cabinet item onPickup | derek choices; debrief; credits |
| found_target_database | took the database | sc archive item onPickup | debrief; credits |
| architect_letter_taken | took the safe letter | sc pickup mapping 1304-1306 | derek; debrief; credits |
| operation_shatter_reported | reported to HaX | phone:report_operation_shatter, shatter_reported_after_device | phone hub |
| server_room_entered | entered the server room | sc room_entered:server_room | phone hub; walk-on twin |
| contingency_file_read / framing_evidence_seen | saw the frame-up | sc derek_computer items | kevin; phone; debrief |
| talked_to_kevin / talked_to_maya | met them | kevin:start / maya:start | fatima, graham, phone, debrief, credits |
| revealed_informant | Maya has said she sent the tip | maya:reveal_check | maya hub; sc meet_kevin catch-up for talk_to_maya |
| m01_derek_walk_heard | heard the walk-on line (kept over a reload) | sc npc_arrived:derek_lawson_walkon | derek:start opener, derek:insufficient_evidence greeting |
| m01_derek_summoned | Derek has texted the player to the break room | sc derek_lawson_phone rows | derek:start opener |
| m01_derek_talk_started | the player has started the confrontation proper | derek:start tag | sc derek_lawson_phone rows (no summons mid-talk or after) |
| m01_floor_cleared | Derek sent staff home | sc † | HaX text sc 1301-1303 |
| m01_kevin_wipe_said | Kevin's wipe bark was shown | sc kevin_park wipe rows (applyOnShow) | kevin:hub (drops the paper-log pointer) |
| m01_kevin_wipe_greeted | Kevin has opened a chat on the wipe | kevin:hub | kevin:start, hub; sc wipe rows |
| m01_kevin_chat_closed | a first chat with Kevin has ended | sc kevin_park conversation_closed row | kevin:hub (the audit quiz opens) |
| m01_kevin_warned_after_derek | warned once Derek was dealt with | kevin:warn_kevin_details, evidence_exonerated | debrief:kevin_warned |
| security_audit_completed | the audit quiz was finished (not just opened) | kevin:audit_complete | kevin:hub; debrief:security_audit_review |
| kevin_derek_said / kevin_alerts_said | ink-local: Kevin has reacted to Derek / to the alerts | kevin:derek_news, alerts_news (kevin:start on a first meeting after Derek) | kevin:start, hub |
| maya_derek_said / maya_end_said | ink-local: Maya has reacted to Derek / to how the launch ended | maya:derek_news, stopped_news, launch_news, operation_details, derek_intel | maya:start, hub |
| m01_audit_offered | Kevin's hub has offered the audit quiz | kevin:hub | debrief:security_audit_review (the missed-audit remark needs it, and Kevin not KO) |

m01_door_log_wiped (Derek wiped the IT station's door log; set when the twin arrives at the station, or when the player leaves the IT room or reloads before his walk is over, so he wipes it either way; read by the station's text variants and the debrief). When the walk ends (`m01_derek_walk_done`) exactly one of three speaks: Kevin's bark (player in the IT room, Kevin up), or a HaX text (Kevin KO'd, or the player has left the IT room). There is no "read" flag: reading does not mean keeping, and Kevin's paper IT Incident Log (doc_it_incident_log) is what survives the wipe. At the confrontation (derek:start) a wipe can be thrown at Derek: with the paper log, "Kevin kept a paper copy" goes straight to the decision as evidence_based (Derek: "Kevin. Of course he kept paper."); without it, the accusation fails once ("there's nothing to say I was ever in there") and the player opens with something else.

A reload during Derek's walk leaves `m01_derek_walk_heard` as it was: it is set as his line shows, so a player who heard him is still greeted as one ("You again."). The `game_loaded` rows clear presence (`m01_player_in_it_room`) and set `m01_door_log_wiped` before marking the walk done. Leaving the IT room before he arrives also wipes the log and leaves `m01_derek_walk_heard` unset, so HaX (or Kevin's next chat) reports a wipe the player never saw. `m01_floor_cleared` is set when Fatima's line shows, and her walk-out follows it.

## 9. Open inconsistencies

1. Resolved by #497: the briefing says "lead suspect", and phone:what_now now says "lead suspect" too. Constraint for the lift plan: P3's new what_now else must say "lead suspect" and never "He's ENTROPY".
2. Closed: the "doesn't have the full picture" line no longer exists in the briefing.
3. briefing:questions (Derek choice) "He doesn't know we're onto him" against derek:start "I've been watching you". Fits as a reveal (he learned during play); no fix.
4. derek:fight_outcome narrates "The launch device lies on the floor" while choice_fight gives no item †; the device reaches the player by the KO drop (sc 1313 "He dropped the launch device"). Probably fine; builder confirms.
5. debrief:start comment "Only the phone knots that set it" for kevin_choice "ignore": no phone knot sets it. Stale comment only.
6. debrief:kevin_wrongly_accused "You had the contingency files. You knew it was fabricated." † is reachable without contingency_file_read (kevin accuse option is not gated on it). Real if the gate is missing; open.
7. walkon ink says only "Not now."; the bark "You've been in my server room. I'll want to know why." lives in sc (walk-on mapping), and derek:start calls back to it. Not an inconsistency; noted because a digest flagged it.
8. Closed (lift 2 E1, E2). The firing is told by Sarah, Kevin (kevin_stress, the audit's personnel question, the frame-up conversations, ask_about_derek), Maya and Fatima; the debrief does not recap it. Kevin's briefcase line and his second "nobody will tell me why" are cut.
9. Phone's player_name "Agent 0x00" against briefing and debrief "Agent". Display depends on the injected name; check on screen.
10. Closed (launch bar): the launch device's observations no longer give a time to launch; the screen reads "OPERATION SHATTER".
11. "Back on your feet" (derek:start) is reached only by saves made before the launch bar; kept for them.
