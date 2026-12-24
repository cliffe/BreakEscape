# m03 Ghost in the Machine: story facts

Status (6 Dec, second pass): sections 1 to 9 checked against `scenario.json.erb` and the ink. Every fact was grepped in the source; no unchecked marks remain. Where the first version was wrong it has been corrected in place. Two limits: the price-list quotes come from the plain-text item `zero_day_price_list` (the printed sheet), not the encoded price board; and the ink was read as source (`.ink`), not the compiled JSON.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` plus a quoted phrase to grep. Line numbers are hints only; they drift.
- Files: `sc` = scenario.json.erb. Ink (`ink/m03_*.ink`): `brief` opening_briefing, `hax` phone_agent0x99, `closing` closing_debrief, `night` night_transition, `ffion` npc_ffion_rees, `vic` npc_victoria, `terry` npc_terry_mott, `danny` danny_choice, `zainab` npc_zainab_hussain, `yusuf` npc_yusuf_demir.
- Ink `//` lines and `sc` `_comment` / `#` / `<%# %>` lines are comments, not dialogue.
- No passwords, PINs, flags, safe or door codes, cipher shifts, CVE numbers or VM details belong here. Write "(code: see scenario)".
- This file is not served to players: the engine serves static files only from `public/break_escape/` (`static_files_controller.rb`) and ink only as compiled JSON resolved from an NPC's storyPath (`games_controller.rb#ink`).

## 2. The timeline

Last month Ghost of Ransomware Incorporated took down St. Catherine's Regional Medical Centre (m02) with a ProFTPD source-backdoor exploit bought from the Zero Day Syndicate. Zero Day runs as the back rooms of WhiteHat Security Services, a real pentest firm in Callaghan Square, Cardiff, founded in 2010 by its CEO Victoria Sterling, who signs Zero Day's approvals as "Sable". The player (Agent 0x00) goes in on a Thursday afternoon as a freelance pentester Sterling is looking at as a recruit, clones her executive card in the interview, comes back at eleven that night, works the training network for four flags, finds the paper trail, decides what happens to Danny Foster (the consultant whose hospital survey picked the target) and then to Sterling herself. Debrief at HQ the next morning.

### Before the mission

| When | Event | Pointer |
|---|---|---|
| 2010 | WhiteHat founded by Victoria Sterling; Danny there "since the beginning" | `sc` lore_fragment_1 "founded 2010 by Victoria Sterling"; `ffion:ask_danny` "He's been with WhiteHat since the beginning." |
| last spring / "since the spring" | Ffion turned away a lad off the telly; Zainab joined from Leeds | `ffion:company_overview` "Turned away a lad who'd been on the telly last spring."; `zainab:hub` "Since the spring. I came down from Leeds" |
| Mon 21 Oct 2024, 14:32 | Invoice ZDS-2024-0847 to Ghost verified | `sc` operational_log_content "[2024-10-21 14:32] Invoice ZDS-2024-0847" |
| Fri 15 Nov 2024, 02:47 | Deployment at St. Catherine's; ransom GBP 150,000 | `sc` "[2024-11-15 02:47] Deployment confirmed" (in-game); comment "Friday 15 November 2024, 02:47" |
| "for months" | Danny has known what his survey was for; went to Sterling, got a raise | `danny:protect` "I've carried it round for months"; `danny:the_question` "she gave me a raise" |
| "in weeks" | Danny off doughnuts; back only in the evenings | `ffion:ask_danny` "Hasn't touched a doughnut in weeks"; `zainab:ex_client_sites` "Evenings only, these days, I hear."; `yusuf:hub` "Zainab reckons he only comes in evenings now." |
| Tuesday | Sterling's packed bag under her desk | `terry:safetynet_cooperation` "a packed bag under her desk since Tuesday" |

Set date: early December 2024 (`sc` comment "m03 is set in early December 2024"). The year is never spoken; documents carry 2024.

### The mission day (clock times)

| Time | Event | Pointer |
|---|---|---|
| Thu 14:55 | Game clock starts | `sc` gameClock `start` "Thu 14:55" |
| 15:00 | The player's appointment ("the three o'clock") | `ffion:start` "You'll be the three o'clock, is it?"; `terry:start` "The three o'clock" |
| afternoon | Interview with Sterling in the conference room; card cloned | `brief:topic_cover` "conference-room meeting this afternoon"; `brief:deployment` "Interview this afternoon, server room after dark" (only if the cover question was skipped) |
| (no time given) | Ffion's "you'll be here till six" is a quip about how long Sterling would talk if asked about the motto. It is not her finishing time, and no source gives one | `ffion:ask_company_history` "you'll be here till six" |
| 23:00 | Player back; night scene | `night:start` "Eleven o'clock that night, you're back."; `sc` gameClock anchor "23:00" (on `clone_call_done`) |
| night | Ffion back for her charger; Terry on a double shift to 06:00 | `ffion:closing_up` "I only came back for my charger"; `terry:daytime` "Not till six tomorrow morning. Double shift." (also `terry:ask_shift` "On till six.") |
| within the hour of his call | Protected route: Danny rings from his desk; SAFETYNET's car has him | `closing:danny_discussion` "He rang us from his desk, and our car had him within the hour."; HaX text "Danny's rung us and he's coming out. Our car will meet him." |
| 06:00 | Netherton signs off the recruitment (recruited route) | `closing:victoria_recruited_path` "Netherton signed off at six this morning." |
| Fri 08:30 | Debrief at HQ, "The morning after" | `sc` gameClock anchor "Fri 08:30" (on `debrief_played`); `closing:start` "The morning after WhiteHat Security." |
| "Winter, within weeks" | Phase 2 window | `closing:directive_substance` "Winter, within weeks."; `sc` directive "The window opens within weeks. Winter." |

### Order of play and triggers

1. Briefing (Netherton, HaX, Nightshade) on game load; sets `briefing_played` (`sc` timedConversation `setGlobalOnStart`). HaX text 3 s after the briefing closes (`sc` timedMessages, `waitForEvent` `conversation_closed:briefing_cutscene`): "Your interview's with Victoria Sterling in the conference room."
2. Reception: Ffion signs the player in (visitor badge). Optional: clone her staff badge (`reception_badge_cloned`). Day staff Zainab and Yusuf in the lobby.
3. Conference room: Sterling's interview and NHS question; clone her card (`victoria_card_cloned`). Completing task `clone_rfid_card` (the card saved, or Sterling knocked out first) sets `mission_phase` to `act2_infiltration` (`sc` mapping on HaX, `objective_task_completed:clone_rfid_card`).
4. Entering the main hallway in act 2 plays the night transition; on close `clone_call_done` is set (`sc` mapping on the `night_transition` NPC, `conversation_closed:night_transition`) and the clock jumps to 23:00 (`sc` gameClock anchor). Sterling is on a call in the conference room (`vic:night_on_call`, sets `sterling_on_call_seen`).
5. Night: Ffion at reception until she has answered her night question, then she leaves (NO-21); Terry patrolling the executive wing. Server room via Sterling's card; four flags on the training network. HaX's text after each flag lands 2 s (scan, FTP, price list) or 4 s (distcc) later (`sc` HaX mappings).
6. About twenty seconds after the distcc flag, HaX texts "Got the distcc logs. Ring me, it's bad." and rings with the revelation (invoice, Sable, A) (`sc` HaX mapping, `delayMs` 20000, only if the player has not rung first); `revelation_heard` is set at the end of the call (`hax:m2_revelation_end`). The last flag unlocks only "Find out what the transaction log says"; Settle Accounts and Face Sterling wait for `revelation_heard`; Sterling's Office tasks wait for the night executive-wing entry (`exec_wing_night`).
7. Executive wing: Sterling's office (PC, drawer drive, roster), Danny's office (south). Danny's scene sets `danny_fate`. HaX texts "No list from him yet. That sale's still live." (exposed) or "He's not giving us the list tonight. That sale's still live." (left); both are dropped if the sale has already run. Once the sale has run (`next_site_sold`) the site shows it: Danny's opener has "a new message from Sterling sits unanswered" (or, exposed and re-talked, "Sterling's messaged me. I haven't answered."), his workstation Inbox holds Sterling's mail asking for his network notes for the next site, and Sterling's night call and confrontation carry the sale (see section 4). A left Danny's HaX sale text no longer promises a list.
8. The last of the four flags to arrive sets `night_confrontation_ready` (one `sc` mapping per flag); Sterling confronts the player at night. Her fate sets `victoria_choice_made` when her conversation closes (`sc` mapping, `conversation_closed:victoria_sterling`, fate not `ko`). If she was knocked out, the player rings HaX ("I'm done in here. Bring me in."); HaX says "Good. Walk out when you're ready. The team's outside." and one confirm ("On my way.") sends `hax:extract_go`, which sets it. If she left by the clock, `hax:extract_go_escaped` sets it (and skips the "Face Sterling" task).
9. `victoria_choice_made` raises the ending warning (`endingCheck`) and then opens the debrief (the player can pick "Keep going" and stay in the mission). `debrief_played` is set on the debrief's first line; the credits play when it closes (`sc` ending block, `conversation_closed:closing_debrief`).

## 3. Cast

Pronouns: "field" = `sc` gender field or voice style only; "text" = in-game text.

| Addressed as | Role | Pronouns | Where | Channel | Voice |
|---|---|---|---|---|---|
| Agent 0x00 (player) | SAFETYNET; cover "a freelance pentester Sterling's looking at as a recruit" | none used | all rooms | n/a | n/a |
| Agent HaX | handler | none in player-visible text or field; comments say "she" (see below) | briefing and debrief in person; phone at the mission | in person, phone | Aoede |
| Director Magnus Netherton | SAFETYNET director | he (field; text `closing` "He had me write") | briefing only | in person | Charon |
| Agent 0x47 "Nightshade" | technical analyst | they/them: no field. Narration "a man in a lab coat ... he built himself" (`brief:start`) is not tied to him by name | briefing | in person | Enceladus |
| Victoria Sterling ("Ms. Sterling", "Sterling", sign-off "Sable") | CEO of WhiteHat, Sable of Zero Day | she (field, text) | conference room by day; night call in the conference room | in person; phone once (OC1) | Despina |
| Danny Foster ("Mr Foster", "D. Foster") | consultant; drew the 214-site survey | he (field, text) | his office, south side of the executive wing | in person | Iapetus |
| Ffion Rees | receptionist, mid-twenties, Cardiff | she (field, text) | reception desk | in person | Kore |
| Terry Mott | contract night guard, in his fifties, South London | he (field) | executive wing patrol | in person | Algieba |
| Zainab Hussain | field engineer, mid-thirties, from Leeds | she (`sc` laptop text "she tips the screen away from you") | lobby sofa, day only | in person | Achernar |
| Yusuf Demir | senior security consultant, mid-forties | none in player-visible text or field; an `sc` comment says "him" (see below) | lobby chair, day only | in person | Alnilam |
| Narrator | scene directions | n/a | n/a | n/a | Algenib |

Unseen: the Architect; "0day" (cell lead, identity held); Ghost; the after-hours team (`zainab:hub` "pizza boxes"); Danny's daughter ("maybe four", `sc` family photo text).

Pronoun check (6 Dec, grep of ink dialogue, `sc` text, observations and phone texts in m01, m02 and m03; comments and voice fields excluded):
- Agent HaX: no player-visible line uses a pronoun for HaX in any of the three missions, and no `gender` field exists on HaX in any `sc`. Comments imply "she": m03 `sc` comments "the Call button shows only while she is waiting" and "if the player has not rung her ... she rings"; m02 `m02_phone_agent0x99.ink` comment "she lays out the routes"; m02 `sc` comment "HaX confirms in her own knot". The voice name (Aoede) is not a statement. m02 STORY_FACTS records "she (comments only)", which agrees; the earlier they/them idea was Nightshade's row, not HaX's. Keep HaX pronoun-free in dialogue.
- Yusuf Demir: no player-visible line uses a pronoun for Yusuf, and he has no `gender` field. One `sc` comment (day-staff break mappings) says "Zainab starting the cooler brings him", so he is "he" by comment only. Zainab's laptop text (above) is the only player-visible pronoun for the day staff.
- Nightshade: only the unnamed narration "a man in a lab coat ... he built himself" (`brief:start`).

## 4. What each character knows, and when

### Agent HaX
- Start (briefing): Zero Day sold Ghost the exploit, with the invoice found at St. Catherine's (`brief:start` short version, or `brief:st_catherines_connection`); "Twenty-five thousand for the exploit, with a healthcare premium built into the price" (`brief:mission_stakes`); Ghost's invoice bills for survey job ZD-S-214, 214 hospitals, and HaX does not know which is next (`brief:objectives` "What we don't know is who's next"); Sable is Sterling's sign-off (`brief:topic_victoria`); someone at WhiteHat drew the survey, identity unknown to HaX (`brief:last_advice` "someone at WhiteHat drew up that survey"). HaX does not name Danny at the briefing. Phase 2 is named in `brief:objectives` and explained as unknown in `brief:mission_stakes`.
- Speaks the player's m02 outcome only if m02 was finished (imported `m02_*` globals); "You worked St. Catherine's last month." is said to everyone.
- At the revelation call (after the distcc flag): reads the invoice lines, the target "St. Catherine's Regional", Sable's sign-off (`hax:m2_revelation_call` "Sable's sign-off on the approval"; "Sable's approval cites A."). If the player picks "I'll get everything", `paper_trail_promised` is set.
- Learns the rest from what the player finds and the fates set. Debrief knows every outcome, including overnight facts: Ffion "Concussed" (`closing:start`), Danny's call and pickup, Sterling's statements in custody ("Sterling swears she's never met them", only on recruited or arrested).
- Does not know the Architect's identity.

### Victoria Sterling
- Day: takes the player as a recruit ("Let's see if you match your file", `vic:start`). Lies about the lab: "My students break real things" (`vic:clone_rfid_distraction`).
- Learns in the day only what the player shows her: their NHS answer (`victoria_test_answer`), whether the cloner light was glimpsed (`cloner_glimpsed`, `cloner_deflection`), a dropped read (`read_dropped`), "keen" goodbye.
- Night: knows the player came back after hours. Knows SAFETYNET only if Terry was told (`guard_told_safetynet`: "my night guard rang me earlier ... SAFETYNET, he said."; on the walk route, "came to see me earlier"); otherwise asks "Who are you with?" (`vic:nighttime_confrontation`). Knows Ffion was knocked out if `receptionist_ko`.
- Hears "Sable" from the player only if `sable_named or transaction_log_read or revelation_heard`.
- Says she "read what that ward cost, down to the number" (`vic:the_reckoning`; see section 9).
- Does not have the Architect's name ("Nobody does", `vic:confrontation_recruit`).
- After the sale (`next_site_sold`): on a not-alerted night look-in she is on the phone saying the buyer gets the notes and, if Danny won't send them, she will (`vic:night_on_call`, or `vic:idle` if the first look-in was earlier; once in total, `sterling_sale_call_heard`). At the confrontation her phone lies on the table lit with a payment notice (`vic:nighttime_confrontation`, both alerted and not). She has mailed Danny for his network notes (the Inbox on his workstation).
- Her reckoning callback "I said I'd do it myself" plays only after the not-alerted look-in (`sterling_refusal_heard`, set where "I said I'd deal with it myself" plays); "You stood in my doorway earlier" plays after either look-in. The call plays once: a later look-in gets "Sterling's still on the phone" and "[Leave her to her call.]".
- After the sale, at the final choice (only while Danny has not named the sites): "[That payment. Which hospital?]" (`vic:sale_question`). She says that if she names it tonight it is patched by morning, her buyers know who talked, and she is no use to the player on the inside. With the drive the player can spend it: she names it in exchange for her cooperation going on record ("I'll say you helped"), shows the hospital's name on her phone (`sterling_site_traded`) and the recruit offer closes. Or keep it ("Then the hospital waits.", `sterling_sale_asked` only). Without the drive she refuses ("For free?"); finding the drive brings the question back.

- While the sale clock is still running (`flag_ftp_submitted`, not `next_site_sold`, not `danny_named_sites`, Danny not `protected`, not `sale_offer_closed`): her phone lies on the table lit with a buyer's offer (`vic:nighttime_confrontation`), and before the final choice she says she is accepting tonight: cuffing her kills that sale, turning her lets it go through but shows every one after it (`vic:the_reckoning_close`). "[That offer. Which hospital?]" leads to the same `vic:sale_question`. Spend the drive: she says she will still take their money, accepts the offer in front of the player and then shows the hospital's name. Recruit or release: she accepts it in the room (recruit: "A seller who stops selling gets noticed."). Arrest: her phone is bagged with the offer unanswered and the sale never happens. "Not yet" leaves the clock running. With no drive and a refusal already given, "Not yet" is still offered.

### Danny Foster
- Knows his survey picked St. Catherine's; was told it was "a security-awareness client" (`danny:reveal`); once he understood, went to Sterling, got a raise (`danny:the_question`). Knows nine more sites on the same FTP build (`danny:next_job`, only after the FTP flag); after the sale he says "Take them. And get them patched." instead of "before she sells the next one". Once the sale has run he has had a message from Sterling asking for his network notes and has not answered it (`danny:start` opener, or `danny:after_choice` when exposed and the sites are unnamed; `danny_inbox_told` keeps it to one telling).
- Knows the player is a stranger: "You're not one of ours. I'd know you." Assumes they read his files only if `danny_evidence_seen`.
- Knows SAFETYNET only if the player says so.
- After an exposed choice he rings the night desk and asks for a guard on his door (Terry 7/8 bark, 20 s later).
- Protected: he picks up a box file and the photo and leaves (`danny:protect_done`). A Danny protected and then knocked out before he leaves gets no sale clock (the timer still excludes `protected`) and no list; rare, accepted (slice 3).

### Ffion Rees
- Day: expects "the three o'clock" for "a consultation" with Ms. Sterling (`ffion:start`). Thinks Zero Day is Sterling's name for the back-room training programme (`ffion:company_overview` "Ms. Sterling calls it Zero Day.", at influence 10+). Knows Danny's office and hours, the floor plan, who is in after hours.
- Night: learns only what the player tells her (`ffion_night_story`: sterling / notebook / brushoff). The sterling and notebook answers both have "I'll let Terry know you're in." The brushoff ("Suit yourself") does not.
- Never knows SAFETYNET.

### Terry Mott
- Day: executive wing staff only; Sterling has not told him to expect anyone (`terry:daytime` "If Ms. Sterling wanted you back here, she'd have told me. She hasn't.").
- Night: what Ffion told him, keyed on `ffion_night_story` (`terry:start`); the afternoon face if `day_greeted`. Learns SAFETYNET only if told (`terry:safetynet_reveal`). Lie about Sterling or SAFETYNET (while her fate is open and she has not left): he walks to her, 20 s (`terry_reaches_sterling` sets `sterling_alerted`), then walks back and challenges a lie ("She sent nobody"; the SAFETYNET route and a bribe skip the challenge). The notebook answer is a caught lie, so `guard_lie_believed` stays false. On a Run he radios her. With her fate set or her room empty he tries her phone and it rings out. Knows the packed bag "since Tuesday". Sterling is the boss and signs his wages (`terry:ask_victoria`, `terry:safetynet_cooperation`); she has not cleared after-hours visitors (`terry:daytime`). "Hear me out" from a hostile menu: he takes his hand off the radio and, if the player leaves, does not set `guard_police_called` (`terry:hear_me_out`). Leaving the police-threat menu itself still sets it (`terry:hostile_confrontation`).

### Zainab Hussain and Yusuf Demir
- Take the player as a visitor (Zainab) or a possible late client (Yusuf, `yusuf:start` "If you're my client, you're very late"). Know nothing of Zero Day beyond the after-hours team nobody names. Know Danny is "out on client sites" (`yusuf:hub`) and in "evenings only" (`zainab:ex_client_sites`; Yusuf passes it on as "Zainab reckons").

### Netherton and Nightshade
- Netherton: briefing; frames the operation. In the debrief only as reported by HaX.
- Council review (m01 launch route only, `m01_player_launched_attack`): the SAFETYNET Command Council has opened a review of the service after Operation Shatter went through. Netherton says so once in the briefing (`brief:start`: "Operation Shatter went through on our watch. The Command Council has opened a review of this service." and "This operation goes in front of them. I would like it to be the one they cannot fault."). HaX adds one fact at the end of the revelation call (`hax:m2_revelation_end`): "That ledger's on the Council's table at nine. It's how Netherton answers for Shatter." The line is missed if the player ends the mission without taking the revelation call; the briefing lines still carry the fact. Nothing in m03 resolves the review and no outcome changes; m04 onwards may pay it off or close it. Not in the debrief (Netherton has no debrief lines).
- Nightshade: builds the relayed card copy if Sterling is knocked out before the clone (`hax:on_victoria_ko_card` "Nightshade had a sniffer on the conference reader and caught her keys (A13, 6 Dec; was "lifted its keys from the reader logs"); the relay copy is the fallback, HaX now says take or clone her own card first. Old quote: "Nightshade lifted its keys from the reader logs": "its" is the card).

## 5. World facts

### Places
| Fact | Pointer |
|---|---|
| WhiteHat Security, Callaghan Square, Cardiff | `brief:deployment` "WhiteHat Security, Callaghan Square, Cardiff" |
| Reception, then main hallway north; conference room first left (card); server room end of the hallway (executive cards only); executive wing east | `sc` Building Directory (notes object); `ffion:ask_building_layout` "Server room at the far end of the main hallway -- executive cards only." |
| Sterling's office ("CEO's office") in the executive wing; Danny's is "the door on the south side" | `ffion:ask_danny` "His is the door on the south side." |
| Training network reachable only from the server room terminal | `vic:clone_rfid_distraction` "Only from the server room terminal" |

### Organisations
SAFETYNET. ENTROPY. Zero Day Syndicate (cell lead "0day"; Sterling is Sable). Ransomware Incorporated (Ghost). Critical Mass (Phase 2: grid). Obsidian, Vortex, Eclipse (roster names). WhiteHat Security Services (the front). The Architect.

### Numbers
| Number | Meaning | Pointer |
|---|---|---|
| GBP 150,000 | St. Catherine's ransom | `sc` "Ransom demand: GBP 150,000 (BTC)" in `sc` operational_log_content |
| $55,000 | invoice ZDS-2024-0847 total | `sc` operational_log_content "TOTAL" |
| $25,000 | ProFTPD exploit line ("Twenty-five thousand") | `sc`; `brief:mission_stakes`; `vic:the_reckoning` |
| $15,000 / $10,000 / $5,000 | recon (214 hospitals) / target selection / deployment guide | `sc` operational_log_content; `vic:the_reckoning` "Ten thousand for target selection." |
| 15% | ENTROPY affiliate discount; line items are net | `sc` "all prices net of the 15% ENTROPY affiliate discount" |
| 40% | healthcare premium | `sc` lore_fragment_2 "healthcare premium +40% applied" |
| forty thousand | the buyer's offer in Sterling's NHS question | `vic:the_question` "A buyer offers forty thousand." |
| $18,000 / $45,000 | Struts2 / SMBv3 catalogue prices | `sc` lore_fragment_2 |
| GBP 500 | Terry's bribe ("A hundred quid" is the low offer) | `terry:offer_bribe` "Five hundred, cash", `terry:bribe_response_high` "You count five hundred into his hand"; `closing:start` "Five hundred pounds of ours" |
| 214 | hospitals in Danny's survey | `sc`; `danny:next_job`; `vic:the_reckoning` |
| 9 | more sites on the same FTP build | `danny:next_job` "I flagged it at nine more sites." |
| 4 | flags | `hax:hint_network` "Submit all four at the drop-site terminal" |
| 2010 | WhiteHat founded | `sc` lore_fragment_1 |
| 3 pm / 11 pm / 6 am | appointment / night return / Terry's shift end | section 2 |
| about thirty seconds | the Darkside step on Sterling's custom-key card, run after the read; the read happens during the whiteboard talk and drops if she walks off | `brief:topic_clone`; `hax:hint_clone`, `hax:hint_rfid`, `hax:request_rfid_guide` (agreed 6 Dec). The clone narrator keeps only the physical beat (OC2) |

## 6. Outcomes

### Sterling (`victoria_fate`)
| Route | What happens | Cost | Stated in |
|---|---|---|---|
| `recruited` (needs the drive: `usb_seen or lore_directive_found`, and not `sterling_site_traded`) | turned; stays at Zero Day, and after tonight passes on the name of each hospital a buyer asks for (`vic:confrontation_recruit`) | an open sale goes through; Danny's statement sealed; "Danny thinks Sterling's going down. She isn't." | `closing:victoria_recruited_path` "Counter-intelligence is running her now."; credits "VICTORIA STERLING: TURNED, a cold asset now, not a convert"; "ZERO DAY SYNDICATE: COMPROMISED, from the inside" |
| `arrested` | in custody; her keys open the client database, and HQ goes through her buyers (no claim to the transaction records or the Architect's channels) | "none of it reaches the Architect" (`vic:confrontation_arrest`; HaX says it too, `closing:victoria_arrested_path`); with the offer open this stops that one sale; nobody left inside to warn of the next hospital (`closing:victoria_arrested_path`) | `closing:victoria_arrested` "In custody. Conspiracy, computer misuse"; credits "ARRESTED, marketplace seized; the trail stops short of the Architect" |
| `escaped` (two sources: she walked past the player at the confrontation, or `sterling_gone` and the HaX call-in with no confrontation) | gone; "St. Catherine's was a proof of concept." (confrontation only) | walked past the player (confrontation), and an open sale goes through; on the clock route, warned by the guard's alert and gone before the player arrived | `closing:victoria_escaped` "Sterling's in the wind." plus "She left before you got to her. Our car watched her go." and "No warrant, orders to stay covert. That's the cost: no interview, no arrest, no deal." (`sterling_gone`) and the Friday bag line (`bag_seen` only); credits "ESCAPED, walked past you; ..." / "ESCAPED, warned, and gone before you reached her" |
| `ko` | knocked out; a day KO is collected at closing (`sterling_collected`) | no confession | night: "SAFETYNET collected her from the conference room before the building shut."; `closing:victoria_ko` "She's in a guarded bed, not a boardroom."; credits "NEUTRALISED, taken down on site" |

### Danny (`danny_fate`, `danny_ko`)
| Route | What happens | Stated in |
|---|---|---|
| `protected` | rings from his desk, car has him within the hour, not charged | `closing:danny_discussion`; credits "PROTECTED, rang us himself, not charged" |
| `exposed` | arrested; "He'll likely serve time" (ND-9, 6 Dec) | `closing` "Danny's been arrested."; credits "EXPOSED, charged alongside Sterling" (variants: "charged; Sterling wasn't", "charged; alone in the dock") |
| `left` | walks out; phone off, house watched | ink "After a moment he stands and leaves."; `closing` "He hasn't called. His phone's been off since last night and he's not at home."; credits "LEFT TO CHOOSE, phone off, whereabouts unknown" |
| `ko` (before a choice) | found unconscious, protective custody | `closing` "We've got him in protective custody."; credits "TAKEN DOWN IN HIS OWN OFFICE" |
| KO after a choice | picked up, hospital bed | `closing:danny_ko_after_choice` "We picked him up this morning."; credits "KNOCKED OUT AFTER YOU'D SPOKEN" |
| none (seen / not seen) | name still in the recon files | `closing`; credits "SEEN, NO DECISION" / "NOT SEEN" |

Next hospital (`danny_named_sites`, `next_site_sold`): named, not sold: "rung before breakfast" (recruited: "patched over the next month"), credits "NINE MORE HOSPITALS ... named by Foster"; sold then named (and not traded): "rung after the sale ... a hole that's already shut" (recruited: "You turned Sterling, and she's told us which one sold, so that one goes first, quietly"), credits "SOLD LAST NIGHT, patched before use"; sold, never named: "we don't know which" (Danny knocked out: "the slow way"; Sterling recruited, Danny knocked out or not: "The next hospital was sold last night. Sterling knows which one. We'll let her tell us when it won't burn her."), credits "SOLD LAST NIGHT, still unpatched"; sold, named by Sterling for the drive (`sterling_site_traded`): "Sterling named the hospital she'd sold. We rang them before six, and it's patched." (this comes before the Danny lines, so it also covers Danny naming the sites after the trade; if she is then arrested, a second line follows: "And it's in her file that she helped."; if Danny named the sites as well, a last line follows: "We rang the other eight on Danny's list straight after."), credits "SOLD LAST NIGHT, patched before use once Sterling named it" and, with Danny's list, "THE OTHER EIGHT ... named by Foster"; drive kept and not recruited: the "we don't know which" line (or "the slow way") is followed by "Sterling could have told us which one. Now she won't."; offer open and arrested (`sale_offer_closed`, not sold): "We took Sterling's phone before she answered the buyer, so that sale's dead. It's locked, so it can't tell us which hospital it was." then the "Somewhere on Danny's survey" line, credits "SALE STOPPED"; neither, Danny exposed or left and the sale never settled in the room (Sterling gone or knocked out): "The sale was still open when we pulled you out. Zero Day's gone quiet since. We're treating it as sold."; neither, otherwise (Sterling gone or knocked out, Danny never met or knocked out): "The sale was still open when we pulled you out." then "Somewhere on Danny Foster's survey", credits "somewhere on the 214-site survey". The Danny-KO route is SOLD only if the clock ran out before the debrief. Exposed Danny: "He'll talk, through a solicitor, in his own time."

### Paper trail and night handling
- Drive: decoded by the player, recovered and decoded at HQ, or "FOUND IN STERLING'S DESK BY THE SEARCH TEAM" (credits).
- Catalogue: in SAFETYNET hands, or not recovered / left in the safe and picked up with the marketplace (credits, by `victoria_fate`).
- Incomplete history or catalogue after "I'll get everything": debrief "You said you'd get everything. You got the part that convicts her." (`paper_trail_promised`).
- Guard: unseen (Perfect Stealth); lied to and believed (no walk: Sterling dealt with or gone); lied to, and went to check with Sterling (`terry_to_sterling`, not believed: notebook, or the alert reset); lied to, player reached Sterling first (`terry_to_sterling`, still believed); told SAFETYNET (line only if he reached her: `terry_to_sterling && sterling_alerted`); radioed her on a Run (`sterling_alerted`, no `terry_to_sterling`); bribed; caught; knocked out (`closing:start`; credits). When he reached her, the debrief adds "That's what put her car out front." once. Guard fight variant (blind c3e4): with `sterling_alerted`, no `terry_to_sterling`, not told to SAFETYNET, a player who knocked him out hears "When you fought the guard, he got a call out to Sterling before he went down."; otherwise the run line "When you ran from the guard, he radioed Sterling." stays. `sterling_alerted` is set only by Terry's "Try to run past" and "Run" choices, before any fight, so the fight line plays only on the run-then-fight route. A player who attacks first or sneaks past gets no guard line (accepted).
- Staff KOs: Ffion, Zainab, Yusuf each have a credits line.
- Always: "THE ARCHITECT: identity still unknown. Phase 2 looms."; "ENTROPY: Still operational. The hunt continues."

## 7. Choices and consequences

| Choice | Sets | Read later by |
|---|---|---|
| Briefing stance (thorough / fast / flexible) | `player_approach` cautious / aggressive / diplomatic | `closing:final_assessment`, Danny lines, credits |
| "So they knew it was a hospital, and put a price on that." | `called_it_murder` (set `brief:mission_stakes`) | `closing:mission_impact` |
| Asked "Who is Victoria Sterling?" | `sable_named` (set `brief:topic_victoria`) | Sterling's night "Sable" option |
| NHS question: take the forty / report then invoice / ask the buyer's purpose | `victoria_test_answer` sold / hedged / asked | Sterling at night; credits |
| Night answer to Ffion | `ffion_night_story` | Terry's opener and excuses |
| Terry: lie, bribe, SAFETYNET, force | `guard_lie_believed`, `guard_bribed`, `guard_told_safetynet`, `guard_detection_count`, `guard_knocked_out` | Sterling (SAFETYNET), debrief, credits |
| Danny: protect / expose / leave (each reversible once) | `danny_fate` | debrief, credits |
| Put target selection or Danny's survey to Sterling | `named_target_selection`, `defended_danny` | Sterling's reply, debrief Danny lines |
| Sterling's fate | `victoria_fate` | debrief, credits, Danny lines |
| Revelation: "I'll get everything" | `paper_trail_promised` | `closing:final_assessment` when history or catalogue is missing |

## 8. Story-state globals

Only globals that stand for a story fact. Grepped 6 Dec in the ink and `sc`; "HaX mapping" means an `sc` eventMapping on the `agent_0x99` NPC, "closing_debrief NPC" and "night_transition NPC" likewise. Readers list the knots (or `sc` blocks) that branch on the global; hint-only reads are summarised as "HaX hub".

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| `briefing_played` | the briefing has started | briefing NPC `timedConversation` `setGlobalOnStart` | `sc` music and day trigger; HaX hub options |
| `knows_m2_connection` | HaX has linked Zero Day to the m02 attack | `brief:st_catherines_connection`, `brief:start` | `brief:final_instructions` |
| `player_approach` | briefing stance (cautious / aggressive / diplomatic) | `brief:mission_approach` | `closing:final_assessment`, `closing:danny_discussion`, credits |
| `called_it_murder` | player said the hospital was priced in | `brief:mission_stakes` | `closing:mission_impact` |
| `sable_named` | player has heard "Sable" | `brief:topic_victoria` | `vic:nighttime_confrontation` |
| `m02_paid_ransom`, `m02_ghost_keys_used`, `m02_ward_recovering`, `m02_bed4_manually_stabilised`, `m02_completed` | imported m02 outcome | `sc` `importGlobals` from m02 | `brief:st_catherines_connection` |
| `m01_player_launched_attack` | imported m01 outcome: the player let Operation Shatter launch (default false: aborted, or no finished m01 run) | `sc` `importGlobals` from m01 (`player_launched_attack`) | `brief:start`, `hax:m2_revelation_end` |
| `reception_badge_cloned` | staff badge saved in the cloner | `sc` mapping on Ffion, `card_cloned` with cardName "Staff Access Badge" | `ffion` hub and clone knots, `closing:security_recap`, `hax:report_progress` |
| `victoria_card_cloned` | Sterling's executive card saved | HaX mapping, `card_cloned` with cardName "Executive Keycard" (also completes `clone_rfid_card`) | `vic` start, hub and clone knots, `closing:security_recap`, HaX hub |
| `mission_phase` | `act1_meeting`, then `act2_infiltration` | HaX mapping on `objective_task_completed:clone_rfid_card` (every route, including Sterling knocked out first) | Ffion and Terry day and night knots, `sc` day-staff hiding |
| `clone_call_done` | night has begun | night_transition NPC mapping on `conversation_closed:night_transition` | `sc` clock anchor, music, backgrounds, hiding of day staff; Sterling's day and night knots; HaX hub; Ffion's night bark |
| `victoria_test_answer` | answer to the NHS question: sold / hedged / asked | `vic:the_question` | `vic:clone_debrief`, `vic:hub`, `vic:nighttime_confrontation`, credits |
| `cloner_glimpsed`, `cloner_deflection`, `afternoon_goodbye` | what Sterling saw or heard by day | `vic:clone_check_2`; `vic:clone_debrief` | `vic:nighttime_confrontation` |
| `came_via_hospital` | night opened on St. Catherine's | `vic:nighttime_confrontation` | `vic:the_reckoning` |
| `named_target_selection`, `defended_danny` | player put target selection or Danny's survey to Sterling | `vic:the_reckoning`; `vic:target_followup` | `closing:victoria_arrested`; `closing:danny_discussion` |
| `sterling_on_call_seen` | player looked in on Sterling's night call | `vic:night_on_call` | `vic:idle`, `vic:the_reckoning_close`, HaX hub |
| `recruit_refused` | Sterling refused the first recruit offer | `vic:recruit_declined` | `vic:confrontation_decision` |
| `usb_seen` | the drawer drive has been read | `sc` drive item `onRead` | Sterling's night options; `closing` recruited and Phase 2 knots; HaX; credits |
| `lore_directive_found` | the drive's task completed | HaX mapping on `objective_task_completed:lore_fragment_3` | same readers as `usb_seen` |
| `directive_decoded`, `directive_guessed` | player decoded the drive for HaX / needed guesses | `hax:directive_right`; `hax:directive_wrong` | `closing:phase_2_discussion`, `vic:confrontation_decision`, HaX hub, credits |
| `catalogue_seen`, `roster_seen`, `transaction_log_read` | paper trail read | `sc` `onRead` on the catalogue, the client roster, the printed transaction log | `closing:final_assessment`, `closing:security_recap`, `closing:victoria_arrested`, `vic:nighttime_confrontation`, `vic:the_reckoning`, HaX calls, credits (catalogue) |
| `revelation_heard` | HaX revelation call heard to its end | `hax:m2_revelation_end` | `vic:nighttime_confrontation`, `vic:the_reckoning`, HaX hub; `sc` all-flags text |
| `paper_trail_promised` | player said "I'll get everything" on the revelation call | `hax:m2_revelation_impact_choices` | `closing:final_assessment` |
| `night_confrontation_ready` | all four flags in | four HaX mappings, one per flag global, the last flag in fires | `vic` start and idle, HaX hub, `sc` aim unlock and Danny and KO texts |
| `ffion_night_story` | what the player told Ffion at night | `ffion:night_answer` | `terry:start`, `terry:first_excuse`, `terry:excuse_menu`, `terry:excuse_victoria`, `ffion` hub and `closing_up` |
| `guard_lie_believed`, `guard_bribed`, `guard_told_safetynet`, `guard_challenged`, `guard_detection_count` | how the guard was handled | `terry` excuse knots, `bribe_response_high`, `safetynet_reveal`, `start`, hostile and lockpick knots | `closing:start`, `closing:final_assessment`, HaX hub, `vic:nighttime_confrontation` (SAFETYNET), credits |
| `guard_knocked_out`, `receptionist_ko`, `danny_ko`, `victoria_ko`, `zainab_ko`, `yusuf_ko` | KO flags | `sc` `globalVarOnKO` on each NPC (Sterling's also by the HaX KO mapping) | `closing` knots, HaX, `night:start`, `vic` start and hub, credits |
| `victoria_fate` | recruited / arrested / escaped / ko | `vic:confrontation_recruit`, `confrontation_arrest`, `confrontation_escape`; `hax:extract_go_escaped` (clock ran out, `sterling_gone`, no confrontation happened); on that route the task `victoria_choice_made` ("Face Sterling") is skipped, not completed (see Blind c3e4 notes); "ko" by HaX mapping on `npc_ko:victoria_sterling` | `closing` Sterling and Danny knots, `hax:report_progress`, `vic` start and idle, credits |
| `victoria_choice_made` | Sterling dealt with; opens the ending | closing_debrief NPC mapping on `conversation_closed:victoria_sterling` (fate not `ko`), reload backstops on room entry (night_transition NPC), `hax:extract_go` for the KO route, `hax:extract_go_escaped` for the clock-escape route | `sc` debrief trigger via `endingCheck`; HaX hub; Sterling's confrontation knots |
| `debrief_played` | debrief has started | `closing:start` first line | `sc` ending music, clock anchor, credits; HaX mapping skips `decode_directive` at the debrief if the drive was found but never decoded (a reload does not re-run it) |
| `danny_fate` | protected / exposed / left / ko | `danny:protect_done`, `expose_done`, `left_done`; "ko" by HaX mapping on `npc_ko:danny_foster` | `closing` Danny knots, `danny` after-choice and next-job, `vic:confrontation_decision`, `vic:target_followup`, HaX, credits |
| `danny_scene_opened`, `danny_named_sites`, `danny_evidence_seen` | Danny scene started / nine sites named / player has read his files | `danny:start`; `danny:next_job`; `danny:the_question` and Danny's assessment item `onRead` | `closing:danny_discussion`, `closing:architect_investigation`, `danny:start`, `danny:after_choice`, credits |
| `wh_staff_upset`, `wh_staff_attacked`, `wh_staff_witnessed` | day staff struck, or Ffion hit or knocked out by day | HaX mappings on `npc_attacked:zainab_hussain` and `yusuf_demir`, the staff KO globals, `npc_ko:ffion_rees` by day, `npc_attacked:ffion_rees` by day (not `wh_staff_attacked`) | `zainab` and `yusuf` start and hub (`upset`), `sc` coffee, cooler and Ffion's mug stations and the chatter pool gates; credits (`wh_staff_attacked`, `wh_staff_witnessed`, `zainab_ko`, `yusuf_ko`) |
| `receptionist_attacked` | Ffion was hit, day or night (set once, before any knock-out) | HaX mapping on `npc_attacked:ffion_rees` (HaX text "Hands off the receptionist. She's a bystander." 2.5 s on, true by day and at night; it comes before the knock-out text if she is then knocked out) | credits "FFION REES, WHITEHAT RECEPTION: STRUCK AT HER OWN DESK" (only if `receptionist_ko` is not true; a knocked-out Ffion keeps the "KNOCKED OUT" line alone) |
| `terry_to_sterling` | Terry set off to tell Sterling | Terry ink: `excuse_victoria` first line, notebook branch, `safetynet_reveal` (only with her fate open and `not sterling_gone`) | timer `terry_reaches_sterling`, Terry and Sterling ink, `closing:start`, credits |
| `sterling_alerted` | Terry reached her, or radioed her | timer `terry_reaches_sterling`; Terry ink Run choices | HaX car texts, arm mappings, Sterling ink, `closing:start`, credits |
| `sterling_clock_armed`, `sterling_gone` | her clock is running / she left by it | two `closing_debrief` arm mappings / timer `sterling_leaves` (8 min) | timer, Sterling and HaX ink, HaX "She's got away" text, Terry bark ("That's Ms. Sterling's car pulling out"; not while he is KO'd or attacking), `closing:victoria_escaped`, credits |
| `sterling_time_short` | 2 minutes left on her clock | timer `sterling_warning` (6 min after arming, only while her fate is open; not held by a chat, so a long chat cannot swallow it) | HaX warning text. The car watches the front doors and the square, never inside, so the text reports only what is visible from outside ("Her driver's out front with the car door open") and names no room or route |
| `next_site_sold`, `sites_phoned` | the next hospital sold / Danny phoned the list in | timer `next_site_sale` / two `closing_debrief` mappings | HaX texts, market board, lighting, Danny's opener, re-talk and Inbox, Sterling's call and confrontation, `closing:architect_investigation`, credits |
| `sale_offer_closed` | the open sale was settled in the room: accepted (with `next_site_sold`) or stopped by the arrest (without) | `vic:sale_question`, `vic:accept_offer`, `vic:confrontation_arrest`; always written before `next_site_sold` | sale timer condition, the three "just been sold" HaX rows, market board, credits, `closing:architect_investigation` |
| `sterling_sale_asked`, `sterling_site_traded` | the player spent or kept the drive over the sold hospital / spent it | `vic:sale_question` | `vic:confrontation_decision`, `closing:architect_investigation`, credits (`sterling_site_traded`) |
| `wing_warning_sent` | a wing-entry warning (either twin) has been sent | HaX mapping on `room_entered:executive_wing_hallway` | its twin for a challenged player, so the keyed-office text is sent once |
| `danny_named_sites` (also read here) | see above | see above | `vic:confrontation_decision` gates the payment question and notice |
| `sale_refused_nodrive` (ink-local, not a global) | she refused a player with no drive | `vic:sale_question` | hides the question until the drive is found |
| `bag_seen` | the player read Sterling's packed bag | bag `onRead` | `closing:victoria_escaped` (Friday bag line) |

## 9. Open inconsistencies

Real = the source disagrees with itself. No game file was changed.

| # | Item | Real? | Quotes | Suggested resolution |
|---|---|---|---|---|
| 1 | m02 carry-over counts and durations are stale against the reworked m02 | Real | `brief:st_catherines_connection` paid "Two died."; bagged "Five died in those eleven hours."; offline "Eleven and a half hours, and six people died in that window." vs m02 STORY_FACTS: paid 1 death, free keys 1, combined 2, offline 3 to 5 (bagged 3 or 4, not bagged 4 or 5), offline wards back ~14:30 (about 11¾ h after 02:47) | Fix in progress on `fix/m02-carryover-counts`; do not edit here. The ghost-keys ("One died.") and combined ("Two died, both critical before it started.") lines match **FIXED 2026-12-06** (main 6de5ede076: recap now matches m02 credits counts). |
| 2 | Stale continuity comment | Real (comment only) | `sc` comment "m02 always ends with at least one dead (1, 2, 5 or 6 ...) so m03 never states a count" vs the briefing lines above, which do state counts, and m02's 1 to 5 | **FIXED 2026-12-06**: comment rewritten to m02's 1 to 5 dead; it says only the briefing recap states a count |
| 3 | Where the 40% premium sits | Real | `sc` lore_fragment_2 "$25,000 (healthcare premium +40% applied)"; `sc` transaction log "(Healthcare list pricing carries a built-in premium; see catalogue.)"; `brief:mission_stakes` "healthcare premium already built into the price"; against the printed price list (`sc` `zero_day_price_list`, then a separate "+40%" line) and, before the fix, Sterling's encoded draft email ("healthcare +40% as ever") | Verdict, checked 6 Dec: real, minor. Three sources say the $25,000 already includes the premium, and the invoice bills $25,000. The price list sets the premium on its own "+40%" line under 25,000, which reads as extra on top. Fix the price list wording; leave the catalogue, log and briefing. **FIXED 2026-12-06** (NO-10): price list now reads "File-transfer source backdoor      25,000" then "  (healthcare: 40% premium included)"; Sterling's encoded unsent draft (`sc` draft email, was "healthcare +40% as ever") now reads "ProFTPD-class $25k with the healthcare premium in". The VM's own price board still carries the old wording: VM side, for the owner. **RESOLVED game-side 16 Dec (VM e2e):** the printed price list now reproduces the VM's decoded list word for word (inline "healthcare premium +40% applied", as in the catalogue), so the two match |
| 4 | Target selection: $10,000 vs "on request" | Only apparent | `sc` invoice "Target Selection Consultation $10,000"; `vic` "Ten thousand for target selection." vs price list "Target selection consultation on request" (`zero_day_price_list`) | Deliberate per `sc` comment (public list omits buyers and ledger). **16 Dec (VM e2e):** the printed list no longer has the "on request" line (the VM's list has no target selection line); the public list simply omits it, and the $10,000 line item is only in the transaction log |
| 5 | "forty" used two ways | Only apparent | `vic:the_question` "A buyer offers forty thousand." / credits "TAKE THE FORTY" vs `vic` "Forty per cent extra for a hospital" (`vic:the_reckoning`'s choice) and `sc` "40% premium" | No contradiction; if it confuses players, change the NHS offer to another figure |
| 6 | "I did walk away. With twenty-five thousand." | Only apparent | `vic:the_reckoning` vs invoice total $55,000 | She names the exploit line, the part she sold as her own. Keep, or say "fifty-five" if the point is the whole package |
| 7 | "You worked St. Catherine's last month." is unconditional | Only apparent | `brief:st_catherines_connection` (no gate) vs carry-over lines gated on `m02_*` | Canon: Agent 0x00 worked m02. Fine for a player who skipped m02 |
| 8 | HaX quotes the invoice at the briefing | Only apparent | `brief` "An invoice turned up at St. Catherine's with Zero Day's name on the sale."; "Twenty-five thousand on the invoice" vs first in-mission sight at the revelation call and the transaction log | SAFETYNET intel from m02 (`sc` zdlink comment: the boardroom-safe invoice). Keep |
| 9 | HaX names Danny as the recon author at the briefing | MOOT 2026-12-06 (briefing rewrite: HaX names only survey ZD-S-214; FTP text names the job id) | `brief:last_advice` "He did the hospital recon." vs evidence found later (`sc` HaX flag text after the FTP flag, "Danny Foster drew their survey -- he'll know which sites still run that build"; `hax:hint_danny` "He drew the recon") | Briefing intel; she hedges "Complicit, or lied to". Keep |
| 10 | Terry's "Ffion reckons" / "Ffion rang" | FIXED 2026-12-18 (m22): sterling and notebook answers both say "I'll let Terry know you're in." Brushoff still does not. | `terry:start` "Ffion reckons Ms. Sterling's expecting you." and "Ffion rang. Said someone come in at eleven"; `ffion:night_answer` sterling and notebook | Keep brushoff without the Terry line: she was not told why the player is there |
| 11 | Danny's title | Real, minor | `ffion:ask_danny` "one of our senior consultants" vs `sc` Danny's observation "Danny Foster, a WhiteHat consultant.", `hax:hint_danny` "a consultant", and Yusuf's style "Senior security consultant" | Pick one; "consultant" in Ffion's line is simplest |
| 12 | "Ms. Sterling had them fitted herself." | Only apparent | `ffion:ask_building_layout`; no other source | Flavour; nothing contradicts it |
| 13 | Sterling: "the oldest FTP box on the list" | Only apparent | `vic:the_reckoning` vs no text gives the survey's age order; Danny "Newer boxes, same build" for the nine others | Consistent with Danny's line. Keep |
| 14 | Sterling: Danny "paid a great deal of money ... agreed the price" | Contested by design | `vic:target_followup` vs `danny:reveal` "She told me it was a security-awareness client" and `danny:the_question` "a raise" | Her spin. `closing` "He'd worked out what the raise was for before he took it" sides with neither. Keep |
| 15 | Sterling: "My associates offered to deal with you." | Only apparent | `vic:the_reckoning_close` (gate `sterling_on_call_seen`) vs `vic:night_on_call` "I said I'd deal with it myself." | The overheard call is the source. Keep |
| 16 | Sterling: "I read what that ward cost, down to the number." | Only apparent | `vic:the_reckoning` vs no figure in m03 | She would have read the news. Keep; never give the number (see 1) |
| 17 | Sterling: "match your file" | Only apparent | `vic:start` vs no file object | Recruit vetting file; cover. Keep |
| 18 | Danny: "I'd know you." | Not real | `danny:start` | He knows the staff. Keep |
| 19 | Debrief: Danny "halfway to us before you got there" (KO before a choice) | Real, minor. FIXED 2026-12-06 (ND-14: "His notes say he'd thought about coming to us. You took the choice out of his hands.") | `closing:danny_discussion` vs no in-game sign beyond his unsent notes ("I should go to someone." in his unsent notes, `sc`) | Soften to "His notes say he was about to come to us", or keep as HaX's read of the PC |
| 20 | Debrief overnight facts | Not real | `closing` "Concussed"; "contacts at the other cells"; "she priced a hospital"; "Sterling swears she's never met them" (recruited or arrested only) | HaX learned them overnight; gates fit |
| 21 | Debrief "St. Catherine's was a trial run" vs "proof of concept" | CLOSED 2026-12-06 (A9: the directive speech with "a trial run" is cut; only Sterling's own "proof of concept" remains in her escape line) |  `closing:directive_substance` escape branch quotes Sterling; other branches "a trial run" | Branch-matched |
| 22 | Danny's KO custody vs hospital bed | Not real | `closing` "protective custody" (KO before a choice) vs `closing:danny_ko_after_choice` "hospital bed" (KO after) | Separate branches; both can hold |
| 23 | Lab as student training | Not real (lie) | `vic` "My students break real things." vs `sc` ftp note "We rehearse the St. Catherine's delivery on this box before every healthcare job." (FTP box note) | Cover story; see "not real" list |
| 24 | Guard loop comment | Real (comment only) | `sc` Terry comment "a 13 s loop" and "a loop of about 12 s" (same comment, guard patrol timing) | Fix the comment |
| 25 | Title punctuation | Real, minor | "Ms. Sterling" vs "Mr Foster" | Pick one house style |

### Not real (said in game, not true in the story)
- The player's cover: freelance pentester and recruit (`brief:topic_cover`, `vic:first_impression`, `ffion`).
- Sterling's training programme "starts next month" and "enrolment details" (`vic:clone_debrief`).
- The training lab as a student lab (`vic:clone_rfid_distraction`).
- The "security-awareness client" Sterling gave Danny (`sc` Sterling's reply "Security-awareness client, as discussed." on Danny's email printout).
- "I sold a vulnerability. What a buyer builds with it is a buyer's problem." (`vic`): the invoice bills target selection.
- Terry's "I'm calling the police.": a threat; no police event exists (`terry:hostile_confrontation` goes to "The guard reaches for his radio" and a hostile fight; `sc` mentions police only in a comment).
- "As far as Zero Day knows, he's off sick with stress." (`closing`, recruited route): SAFETYNET's cover for Danny.


## 10. Direct-build changes, 6 Dec (A4, A6, A7, A9, A10, A11, A13, A14, A15, A16, A19, ND-11, LDO-5, LDO-7)

- A4: Ffion's desk phone rings as she signs the player in; she says she will buzz them through the conference reader, "give me a minute", and does not. `ffion:start` sign-in branches. The day clone is still the way through. LDO-5: aim `act1_gain_access`, task `clone_reception_badge` and the Building Directory no longer say a visitor stops at reception (the executive wing is staff only; the conference reader wants a staff badge).
- A6: `hax:on_architect_directive_found` now says the plan "goes after hospitals running on generator" when the drive is found. Dates (winter) and names stay for the decode.
- A7/N25: `sc` lore_fragment_1 is now "ZERO DAY: NIGHT TEAM INDUCTION" and ends with "survey job ZD-S-214" (healthcare site list) and that surveys are drawn up in the office across the corridor from Sterling's. NEW FACT: the job id is `ZD-S-214`; the briefing/FTP-note rewrite (A1) must use the same id, not Danny's name. The aphorism house line is cut.
- A16: `sc` lore_fragment_2 is the "ACCESS KIT CATALOGUE": old public bugs, the product is the working kit plus the live target list. Prices and invoice id unchanged. The Friday release date (A2) is NOT added yet.
- A9: debrief cut. Gone: network recap, Netherton lines, the directive speech and its menu, the Architect revelation menu, the next-assignment menus. Kept: stealth/guard lines, per-fate Victoria menus (trust gains kept), Danny lines and reply menu, one decoder line (ND-15), the sites line (ND-2 recruited: patched over a month as routine; ND-10 others: "rung before breakfast"; ND-13 no-sites: "Danny Foster's survey"), paper-trail line, approach line, trust line, aftermath, optional security recap (one question) and a closing line. `handler_trust` bands moved from 70 to 60 because the cut revelation menu gave +10.
- ND-7: missing history/catalogue lines now say "was in the cabinet/safe, and you didn't open it". Credits (m7, 18 Dec): "the catalogue's buyer list and the reserved stock are still in the safe" / (arrested, 23 Dec) "left in the safe, picked up when the marketplace was seized", because the debrief says her keys opened the client database. HaX's "seller's ledger" stays the invoice ledger.
- ND-11: security recap says a reader in a bag, a few seconds close up, copies a MIFARE Classic badge (no arm's-length claim). Badge-reader room data not checked.
- A10: a mapping on the night_transition NPC (last in its list) sets `exec_wing_night` and unlocks aim `search_executive_office` when `night_confrontation_ready` flips; "Not yet" now shows whenever `danny_fate == ""`.
- A11: Sterling's aphorisms trimmed (about one per exchange). A15: the recruit choice reads "Work for us from inside. Feed us Phase 2, stay out of a cell."; her reply is "A desk instead of a cell. Fine." plus, if Danny is protected, "And Foster's statement stays sealed, I assume. He won't enjoy that."
- A14: new synced global `ffion_said_zero_day` (set when Ffion says the name Zero Day, influence >= 10); Sterling's "training programmes" choice needs it.
- A19: `vic:confrontation_arrest` ends with the narrator line "Two of ours come up the stairs for her."
- LDO-7: Yusuf's bark on Ffion's knock-out is "Ffion? Ffion! Can you hear me?"
- A12 (build 3): HaX's report knot reads the briefing approach. A thorough (`cautious`) player hears "Sterling's office is still unread..." before the network status; others hear it after. New VAR `player_approach` in `m03_phone_agent0x99.ink` (synced scenario global). The LD-14 diplomatic line stays with the briefing writer.
- A18 (build 3): two mappings appended last to Ffion's list (indexes 4, 5): hide on `clone_call_done` and on `room_entered:reception_lobby`, both when `receptionist_ko === true`. A day-knocked-out Ffion is not at reception at night. Needs live proof.
- A20: `victoria_computer` observation now "IT reset it on Tuesday, and she hasn't been back to change it."; the post-it alone carries the password clue. A21: the desk drawer observation is "A shallow compartment under the top drawer, not locked. Whatever she packed on Tuesday, she left this." (the packed bag is only known on the Terry/safetynet route until A2 adds the bag object). A22: runbook item 3 no longer names the brute-force method; the workstation keeps it.
- A17: NOT built. A mapping can run `actions: [{type: unlock_object, objectId}]` (npc-manager.js:1705 -> apply-actions.js:378), which unlocks the sprite client-side, but the persist POST sends method `event_mapping` and the server refuses it (UNLOCK_METHODS_BY_LOCK_TYPE; only `npc` with an `unlockable` entry, `flag_reward`, or the real secret opens a lock). So Danny's PC stays `locked: false`.
- OC-1: source check only. After "Keep going" (`confront_held`), `vic:start` sees `night_confrontation_ready` and the synced `victoria_decision_reached`, and goes to `confrontation_decision` (m03_npc_victoria.ink:99-100); in-session the idle knot reopens the same way. No change.
- Section 9 rows settled: 21 (above). Rows tied to A1/A2/A3/A8 stay open.

## 11. Briefing rewrite, 6 Dec (A1 opt 1, A5, LD-5, LD-6, LD-7, LD-8, LD-14, LD-15)

- The sale stays proven at the briefing (m02's debrief names Zero Day). The open question is which hospital is next: `brief:objectives` "Ghost's invoice bills for survey job ZD-S-214, two hundred and fourteen hospitals. St. Catherine's was the pick." The same id is on the induction sheet (lore_fragment_1) and in HaX's FTP-flag text ("Whoever drew ZD-S-214 knows which sites still run that build."). The transaction log does not carry the job id (unchanged; it may mirror VM text).
- HaX no longer names Danny at the briefing, nor in the FTP-flag text. The player learns the author from Ffion ("Hospitals, loads of them this year"), the induction sheet (office across from Sterling's), the night aim/task texts, or HaX's optional "anyone else in the building" hint. Section 9 row 9 is moot.
- The founding year is no longer told in the briefing (`brief:topic_victoria`); Ffion and the plaque carry it.
- A5: the briefing says what the cloner does and which two cards (Nightshade carries the tool lines); the whiteboard and the lanyard are no longer named there, nor in task `copy_staff_badge`, task `clone_rfid_card` (now "Clone Sterling's executive keycard"), HaX's conference-reader text ("That reader wants a staff badge. The receptionist wears one.") or Ffion's choice ("Lean in and let the cloner read her badge."). The exec-wing text drops "that's your pick kit". Methods stay in `hax:hint_rfid`, `hax:hint_clone` and the CyberChef observation (kept for A22).
- Mission Brief (`scenario_brief`) now leads with the proven sale and "One of the others is next".


## 12. Direct-build review round 1 fixes, 6 Dec
- Phone call (M1): Ffion no longer turns to the phone before giving directions. The ring comes as the player leaves her hub (once, `ffion_phone_rang`). If the player is back with the reader tried and no badge clone, she says once that the call ran on and the buzzer is playing up (`buzzer_line_said`), and her hub offers the cloner choice.
- Zero Day name (M6): Sterling's hub offers "What is Zero Day actually for?" only when `ffion_said_zero_day` is true; otherwise the same topic is asked as "What's the training side actually for?". Ffion's "What kind of training does Zero Day offer?" needs influence 10 or more.
- Directive check (M2): all three answers say hospitals on generator; they differ in order and season. The right one is unchanged (grid storage and substations first, hospitals on generator, winter).
- Phase 2 in the debrief (M3): a player who never found the drive hears "Phase 2 is the grid this winter, then hospitals on generator." A drive-finder hears it only in HaX's phone gist.
- KO card (M4): a knocked-out Sterling drops her executive card; HaX says "Her card came off when she went down. Pick it up." The sniffer line is unchanged.
- Sterling's knowledge (M5, 6 Dec): if Danny is protected she says only that he keeps quiet now; the recruit reply is now "You've got my drive. Whatever's on it, I know which week, and where."
- Sale stake (story-grading M5, 18 Dec): exposed or left, HaX texts that the sale is still live; debrief treats an open sale as sold, unless the sale was settled in Sterling's room (`sale_offer_closed`).
- Darkside (M7, 6 Dec): the player picks Darkside from the cloner menu after the read (about thirty seconds; closing the cloner cancels it). The whiteboard chat with Sterling is the card read. Briefing and task now say "run Darkside".
- Distcc wait (story-grading M7, 18 Dec): HaX texts "Got the distcc logs. Ring me, it's bad." and the ring-in delay is 20 s.
- Night task (M8): aim and task no longer name Danny. Task `danny_choice_made` is "Find who drew survey ZD-S-214". Paths to Danny without optional talk: HaX's all-flags texts and `hint_danny`, Terry, Ffion's "who else works here", the induction sheet ("the office across the corridor from hers").
- Induction sheet item renamed "Night Team Induction Sheet" (id `exec_filing_cabinet_content_0` unchanged). Debrief says "night-team induction sheet".
- A18: `receptionist_ko_day` (declared, false) is set by an `npc_ko:ffion_rees` mapping appended last on Ffion's list (index 6) only before the night turn. The two A18 hides and the charger bark read it, so a Ffion knocked out at night is not hidden.
- Reader text is "That reader won't take a visitor pass." The executive-wing text is 24 words. The executive computer says the reset slip is still on the monitor. The desk drawer says only "A shallow compartment under the top drawer, not locked."

## Phase 2 notes (slices 1-2, R1 fixes, 7 Dec)

- Terry's door-hold bark ("Mr Foster rang down. Wants someone on his door. Didn't say why.") has a source: Danny, frightened after the player's visit, rang the night desk himself. It plays 20 s after he is exposed. Nobody at SAFETYNET asked for it; HaX 75 says nothing about the guard.
- Door-hold tile (2,4) is provisional. Live probe P4 must measure Terry's sight lines to Sterling's door AND to the west doorway of the wing from that tile. Sterling's door is about 6 tiles away, outside his 150 px range, so exposing Danny may leave her lock unwatched; if P4 confirms it, move the tile near (4,3) or accept it as a lockpick reward and say so here.
- Older saves: a save past the night turn never gets HaX's car line; a save past the FTP flag gets a full "NEXT HOSPITAL SALE" clock on load; a save with Danny protected hides him again on re-entry without a walk; a reload inside the 6 s after the night turn may lose the car line. All low frequency, accepted.
- Sterling knocked out or taken (`victoria_fate` set) is never "alerted": no car text, no clock, and Terry does not walk back in (he is shown again on the next wing entry).
- Slice 4 (debrief and credits): HaX says "Danny" in the debrief except to a player who never met him; the debrief names only consequences the player saw (Terry's walk and the car text, the radio, "just been sold", "Sterling's gone", the bag if read).

## Blind c3e4 notes (fix/m03-blind-c3e4, 11–12 Dec)

- Skip mapping: when `sterling_gone` becomes true, the task `victoria_choice_made` ("Face Sterling in the conference room") is skipped, label "she got away", not completed: the player never made that choice. Mapping 21 on `closing_debrief` (`global_variable_changed:sterling_gone`, `victoria_choice_made !== true`, onceOnly). Two backstops, because a failed skip POST reverts the task to active and the onceOnly mapping is then spent: `hax:extract_go_escaped` also tags `#skip_task:victoria_choice_made`, and mapping 22 re-sends the skip on every `game_loaded` with `sterling_gone` true. The server answers a repeated skip of a skipped task as "Already skipped", and the client does nothing to a settled task. The skip is never the last required task of the aim: `hear_debrief` is, and it completes only after the debrief (test/unit/scenario_ending_bypass_test.rb pins this).
- Escape-aware revelation line: `hax:m2_revelation_end` says "Finish up. Sterling's gone, so take what evidence you can before you leave." when `sterling_gone` is true; else if `sterling_clock_armed` with her fate open and no KO, "She's leaving. Move now." (the car text already names the conference room, whichever arrives first); else if Danny is still open, "I'll send you the next name." and the Danny text is the one next step; else if the office paper trail is unread and `exec_wing_night` (Search Sterling's Office unlocked), "Her office is next. The paper trail's in there."; else no pointer. If Danny was still open at the call, that office text waits until his chat closes (`sc` HaX mapping on `conversation_closed:danny_foster`) or, if he is knocked out and the chat never closes, until `npc_ko:danny_foster`. Both mappings set `office_pointer_sent` so the line is sent once.
- m45 clock-armed impact: when `sterling_clock_armed` and the drive is unread, the call says "The logs point at a Phase 2." and does not add "once the paper trail is in."
- OC1: Sterling has the player's number from the interview and uses it once. After a guard KO on the radio or SAFETYNET path she texts the player's phone herself (`victoria_sterling_phone`): "Terry's stopped answering his radio. I assume that's you."
- Extract (m19, 18 Dec): one confirm. Hub "I'm done in here. Bring me in." opens `extract_call`: "Good. Walk out when you're ready. The team's outside." then "On my way." / "Not yet. I'm still looking." The phone never promises a side door.
- Scoring: the escaped route scores one task lower (the skipped task is not in `tasks_completed`). Accepted, because it is the failure route.
- Guard fight variant: see the guard line above.
- Office-life alignment (16 Dec): Ffion sips from her own mug on the reception counter (`sc` object `ffion_mug`, at-post thirst need, never leaves her post; first sip about 2.5 minutes after load, then about every 7.5). The mug is Ffion's alone and switches off with `wh_staff_upset`. She has a chase leash: a hit Ffion fights in reception or not at all, so a knock-out drops her badge and card in reception, where HaX's text puts them. A hit on her short of a knock-out sets `receptionist_attacked` (HaX text, credits "STRUCK" line) and, by day, `wh_staff_upset`, so the day staff stop chatting and the stations go quiet: by day Zainab and Yusuf see it. At night nobody else is in the building, so only the text and the credits line follow. Room tone: only the server room has a profile bed (`server`).
- Sterling has a chase leash too (23 Dec): a hit Sterling fights in her own room and turns back at the door. Unleashed, she could be knocked out in the main hallway by day, and the player, already in the hallway, could take her card into the server room before the night turn.

## Open checks

- Clock reload: a killed tab with no pagehide gives back up to 5 minutes, because scenarioClock syncs every 5 min. The fix would be a ~30 s sync while a startOnGlobal timer runs. BE0 decided to leave it (12 Dec).

- R4 (20 Dec): the nameplate on Danny's door reads Danny Foster (`danny:` office entry). Debrief times are relative ("within the hour"), not clock times. The debrief closing line names Terry only if he was knocked out. The t15 pointer to Sterling is sent once, after Danny is settled and the office was read first, via `danny_pointer_sent`.
