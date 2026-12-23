# m05 Insider Trading: story facts

Status (11 Dec, Phase 0, first version): sections 1 to 9 written from the two digests in `tmp/handover/m05_dialogue/story_facts/`, the inventory and the Part 1-2 transcript (which stops in the server room), with every section 9 item and the facts it rests on checked at source. Anything taken from a digest and not grepped carries a dagger (†). "(not found)" means the source has no such line. Sections 4 and 6 are thinner for HaX's phone topics, the Recruiter's call tree and the influence arithmetic than m02's file: a later pass should fill those from the ink.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the character in section 4 and any number or date in section 5. A line must not have a character know something before its gating event.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` or `file` plus a quoted phrase to grep. Line numbers (`:123`) are hints only; they drift.
- Files: `sc` = scenario.json.erb; `mj` = mission.json. Ink (`ink/m05_*.ink`): `brief` insider_trading_opening, `hax` phone_agent_0x99, `pphone` phone_patricia, `rec` phone_recruiter, `closing` closing_debrief, `torres` torres_confrontation, `pat` npc_patricia_morgan, `owen` npc_owen_gallagher, `hal` npc_dr_halloran, `lisa` npc_lisa_park, `niamh` npc_niamh_doherty, `thandiwe` npc_thandiwe_moyo, `bern` npc_bernadette_lyons.
- No passwords, PINs, badge numbers, lockbox codes, flags or VM details belong here. Write "(code: see scenario)". Badge numbers count as codes: one of them opens the IT lockbox.
- Scenario `.md` files are not served to players: `config/routes.rb` serves only css/js/assets/stylesheets and test pages as static files, and ink only through the `ink` endpoint by an NPC's storyPath. `public/break_escape/scenarios/` holds only a test JSON.

## 2. The night

Quantum Dynamics Corporation ("QDC"), on a science park outside Cambridge, builds quantum-safe key material for the Home Office: Project Heisenberg, the keys for the national 999 emergency dispatch network. David Torres, its cryptography lead, was recruited three months ago by ENTROPY's Insider Threat Initiative through "the Recruiter" (TalentStack Executive Recruiting) to pay for his wife Elena's Stage 3 cancer trial. He has been taking the key material and rollout schedule out at night, entering by the front door on his own badge and reaching the server hallway on Dr Ruth Halloran's visitor spare six minutes later. ENTROPY's name for the job is Operation Schrödinger. The final upload goes at 20:30 tonight. The player (Agent 0x00 of SAFETYNET) goes in at 16:30 on a Wednesday as an external security consultant brought in by the Chief Security Officer, Patricia Morgan, finds the insider among eight cleared staff, takes the research portal (four VM flags), and confronts Torres at the upload terminal in the data centre, where they decide his fate.

### Before tonight

No year is stated in player-visible text. The badge log's weekdays fit 2026 (Wed 23 Sep, Thu 24 Sep, Tue 6 Oct). The job night's own date is never stated; the log runs "Wed 16 Sep to Tue 6 Oct" and the incident log puts the 23:47 swipe "2 weeks ago", which together suggest Wednesday 7 October (inferred).

| When | Event | Pointer |
|---|---|---|
| "three months ago" | Torres recruited; the cover story (journalists exposing a corrupt contractor) held "for about two weeks"; he has "known for two months" | `torres:torres_knows_truth`; `closing` "three months"† |
| "six weeks" | 4.2 TB has left the building | `pat:briefing_details` "Four point two terabytes over six weeks" |
| "two weeks" | Patricia investigated, then was told to stop (the CEO's stand-down email) | `pat:briefing_details` "Two weeks to rule out legitimate remote work" |
| September | Halloran at a conference in Zurich; the Recruiter approached her there too; she declared it late | `sc` halloran vetting file "conference, Switzerland, September"; `closing` "Halloran had the same recruiter at her table in Zurich" |
| Wed 23 Sep, 23:41 / 23:47 | Torres's badge at the main entrance; the visitor spare (registered to Halloran) on the server hallway six minutes later. Halloran in Zurich ("The twenty-third") | `sc` door_log_text; `hal:spare_badge` "The twenty-third I was in Zurich" |
| Thu 24 Sep, 20:05 / 20:11 | Ben Ashworth, own badge, entrance then hallway: his only after-hours entries | `sc` door_log_text; `pat:ashworth_hallway` "Front door at five past eight on a Thursday evening" |
| Tue 29 Sep | Amara Okafor in 19:20, out 22:05 ("Amara stayed in the lab") | `sc` door_log_text |
| Wed 30 Sep, Fri 2 Oct, Mon 5 Oct, about 01:50-02:05 | Torres front door, then the spare on the hallway six minutes later | `sc` door_log_text |
| Sun 4 Oct, 22:10-23:55 | Owen, patching the core switch | `sc` door_log_text pencilled note |
| incident log, "2 weeks ago" to "3 days ago" | 23:47 hallway swipe; 02:00-04:00 transfers; failed portal logins; key-material downloads. Escalated; management: "Activity authorised." | `sc` security_incident_log |
| "last month" | Halloran's row with the CEO; Lisa saw Torres crying in the car park | `lisa`† "last month" |

### Tonight (clock times)

The phone clock starts "Wed 16:30" and runs at 2.5x real time (`sc` gameClock). Anchors: 19:50 on `torres_identified`; 20:02 or 20:14 on entering the data centre once he is named; "Thu 09:00" on `debrief_played`. No timer block: nothing fires at 20:30.

| Time | Event | Pointer |
|---|---|---|
| 16:30 Wed | Player deployed. "Wednesday afternoon, half past four." "You have four hours." | `brief:deployment` |
| evening | Staff leaving; Thandiwe goes home once the player is in the server room; Bernadette, the evening cleaner, appears then | `sc` thandiwe/bernadette mappings; `niamh:ex_heading_home` "Don't let them keep you past seven"† |
| 19:50 | The naming (Patricia in person or by phone, or HaX) | `sc` gameClock anchor |
| about 19:14 | Accused-Halloran route: Torres brings the upload forward; "One region's schedule went an hour ago" | `torres:confrontation_scene` |
| 20:02 | Scene time if named before flag 3 (and Halloran not accused): bar 88%, "Twenty-eight minutes to the window" | `torres:confrontation_scene` "Eight-oh-two" |
| 20:14 | Scene time otherwise: bar 94% ("Sixteen minutes"), or 99% if Halloran was accused | `torres:confrontation_scene` "Eight-fourteen" |
| 20:30 | The upload window | `hax:first_call` "before half past eight tonight"; `sc` upload schedule and transfer log "20:30" |
| Monday | Elena's first trial dose; Halloran told to treat David "as normal on Monday" on routes where he goes home | `sc` journal; `hal` hub; `closing:torres_turned_path` |
| Thu 09:00 | Debrief at SAFETYNET HQ. Netherton "wants you in his office at two"† | `hax` extract call "Thursday, nine o'clock. My office." (the debrief narrator no longer repeats it) |

### Order of play and triggers

1. Briefing (Netherton, Nightshade, HaX). Two forced choice screens: Netherton's opener ("Bought with what?" / "Then we find out who sold."), then HaX's hub, whose last option is "I'm ready. Send me in." Before the hub, on every route, HaX gives the stakes (the keys to the 999 dispatch network; if the last of them gets out, thirty to forty-five people die in the first wave) and the lead (Owen Gallagher in IT holds the spare cards; find the insider and bring a name with proof). Every other topic is opt-in and offers "I'm ready. Send me in."; "Send me in" ends with five short lines (time, four hours, phone, drop-site, "Patricia Morgan's expecting you"). That is the only place she is said to be expecting the player: the stakes line names Owen only, and the cover-story screen introduces her as "Your contact". m04 carry-over changes Netherton's Task Force Null line (`m04_voltage_captured` / `m04_voltage_escaped`). Sets `player_approach`, `knows_full_stakes`, `knows_insider_profile`, `handler_trust`.
2. Reception, then Patricia's office: visitor badge, the security incident log on her desk (`found_incident_log`). Closing her chat makes her mobile available (`patricia_phone_available`).
3. Owen (open-plan office): the 23:47 question opens the badge-reader log (`found_door_log`); the server-room password on a shown reason; his staff badge can be cloned for the server hallway. Task `obtain_server_badge`, "Get a badge the server-hallway reader accepts", ticks on the clone save (`card_cloned`) or on picking up either badge, wherever the player is. Patricia's reaction to a cloned badge ("Owen logged a cloned badge. Yours, I assume. Next time, ask me first.") comes as her opening line on the next visit.
4. Lisa (break room): the collection tin, Elena, the children. Halloran (research lab): the spare, the Zurich alibi, her lab spare card. Ashworth's final notice in the open office. TalentStack leaflet in the break room (under the coffee machine): reading it ticks `find_entropy_pamphlet` (`found_pamphlet`).
5. Naming. Patricia (or her phone, or HaX) takes a name and a reason, then the case (motive and proof). A wrong name or reason costs the call (`torres_reason_guessed`); naming Halloran suspends her (`halloran_accused`). A name plus the front-door reason gives `torres_suspected`; the full case gives `torres_identified`, `patricia_authorised_office`. Patricia's gate names what is missing: on the motive reason ("Money. He's hiding how much he owes.") without proof she says "That's why he might, but it isn't proof. A badge number isn't a name. Tie it to him or bring me the upload schedule." (with the manifest read and the door-log pattern not yet reasoned; with other cases she asks to see it leave the data centre's upload terminal; with proof but no motive she asks for why). She accepts motive plus exfil proof, where exfil proof is `found_upload_schedule`, or (`found_manifest` or `flag3_submitted`) with `door_log_reasoned`. The Halloran motive option "TalentStack sat with her in Zurich last September." shows only once `found_halloran_vetting` is set (her vetting file names the recruiter firm and the Swiss conference); patricia, phone_patricia and HaX all gate it. The transfer log (`found_transfer_log`) ticks `find_upload_schedule` but does not count as proof; the separate Upload Schedule note does.
6. Torres's office (Owen's spare on Patricia's say-so): journal and medical bills in the briefcase; the mug carries his print for the vault.
7. Server room: research portal VM, four flags; the IT lockbox holds the portal login (code: see scenario). Flag 4 is the Architect's sign-off; HaX rings (`architect_approval_confirmed`).
8. After the print lift, the Recruiter rings the early threat. The deal call rings on `final_choice`, not after the naming. A player who answered the early ring still gets the post-fate call: it rings on entering the server room after the fate (m05 lift C2) unless she has already made her offer or the line is dead.
9. Data centre (the key vault, Torres's print): transfer log, upload schedule, manifest, TalentStack envelope. Torres: turn, arrest, fight, or public exposure. On the turn, Torres asks one question ("what do you want me to do?", with "And Elena?" added after the journal and architect arguments and left off after the Elena argument). The player's only forced click is the offer (go back to his desk and feed her what you give him; we pay for the trial and keep the family safe), then a two-option choice on what the player needs from him. With neither the journal nor flag 4 there is no argument click: Torres raises Elena himself. On the arrest, the Elena fact is said once ("If I'm in a cell, nobody finds that money. Not for her."); his first reaction is only "Police, a cell, a record." HaX's extract call tells a player holding the envelope to read it before leaving, matching the optional read task and the ending warning. Each stops the upload. On a turn, Torres posts the envelope as David's cover (`envelope_posted`).
10. Sweep, then HaX's extract call (all four flags and a fate) completes the call-in task on opening. The hub choice "I'm done here. Call me." places the call; one "Bring me in" choice in it carries the single ending warning (`#ending_check`) and sets `mission_complete`; debrief; credits. There is no confirm step.

## 3. Cast

Pronouns: "text" = in player-visible text; "style" = voice style or comments only.

| Addressed as | Role | Pronouns | Where | Channel | Voice |
|---|---|---|---|---|---|
| Agent 0x00 / "Agent" (player) | SAFETYNET agent; cover: external security consultant | none used | starts in reception | n/a | n/a |
| Agent HaX (speaker id agent_0x99) | SAFETYNET handler | none in m05 text found | HQ | briefing and debrief in person; phone | Aoede |
| Director Magnus Netherton | SAFETYNET director | none in m05 text found† | HQ, briefing | in person | Charon |
| Agent 0x47 "Nightshade" | SAFETYNET technical analyst | he (text: "his trade") | HQ, briefing | in person | Enceladus |
| Patricia Morgan ("Morgan" on the phone) | Chief Security Officer; early fifties, ex-military police, fifteen years at the NCA, Cardiff | she (text) | Patricia's office, off reception, east side | in person; mobile | Kore |
| Owen Gallagher ("O. Gallagher" on logs) | IT systems administrator, late twenties, Manchester | he (text) | open-plan office | in person | Puck |
| Dr Ruth Halloran ("Dr Halloran", "Ruth" to Patricia and Torres) | Leads the cryptography team; "Chief Scientist" on her vetting file | she (text) | research lab | in person | Erinome |
| David Torres ("David" to colleagues) | Cryptography lead; late forties, born in Madrid, twenty years in England; the insider | he (text) | data centre (hidden until named) | in person | Schedar |
| Lisa Park | Marketing coordinator, early thirties, British-Korean, New Malden | she (style)† | break room | in person | Laomedeia |
| Thandiwe Moyo | Office manager, 30s | she (style) | break room | in person; ambient | Pulcherrima |
| Niamh Doherty | Internal communications officer, mid 20s, Northern Irish | she (style) | break room | in person; ambient | Leda |
| Bernadette Lyons | Evening cleaner, late 50s, Dublin | she (style) | break room, after the server room is entered | in person; ambient | Callirrhoe |
| The Recruiter ("R.") | ENTROPY Insider Threat Initiative talent spotter; runs TalentStack; former intelligence-agency talent spotter in her fifties | she (text) | unseen | phone, texts | Gacrux |

Unseen: Elena Torres (wife; Stage 3 breast cancer; trial at a California oncology centre, "referred from the UK"); Sofia (11) and Miguel (8) Torres; Jennifer Zhao, CEO (wants a clean file); the rest of the eight: Amara Okafor, Tomasz Wierzbicki, Hannah Leigh, Sanjay Rao, Ben Ashworth (junior engineer), Chloe Marsh; The Architect (signs the casualty projection; no name, no pronoun).

## 4. What each character knows, and when

Cover = what the character believes the player is.

### Agent HaX
- Start: the insider is one of eight in the cryptography division ("QDC's security chief has it down to eight"); the upload goes within four hours; 73% is staged; ENTROPY's Initiative is "taking it and keeping it"; thirty to forty-five excess deaths in the first rollout wave; twenty-three active placements, forty-seven more targets. Warns: "don't take anyone's hunch for proof. Patricia's included." (`brief`) Says the stakes (999 dispatch, thirty to forty-five deaths in the first wave) and the Owen lead before the hub, on every route; the other briefing topics are opt-in.
- Phone: the hint ladder (`hax:report_progress`) moves with the finds, from "Start with Patricia Morgan" to "You have both halves of the case". The method behind the badge log is held back until a wrong reason ("Look at who comes through the front door just before it" sets `door_log_hinted`).
- Can take the naming herself (`hax:name_to_hax_who`, `hax_case_why`, `hax_named`).
- Flag news per flag; flag 4 rings with the Architect's sign-off.
- On KO of Patricia or Owen, relays copies of what they would have handed over.
- Debrief (trimmed, about 15 screens typical): knows every outcome, the case strength, the upload percentage, the Recruiter's offer (the player confesses or denies), and that the Recruiter answers to the Architect. It no longer covers the portal logs, the vetting-file signs, Social Fabric or ENTROPY's fee.

### Patricia Morgan
- Start: the transfers (2-4 a.m.), 4.2 TB over six weeks, two weeks of looking, then the stand-down; the eight names. Takes the player as the consultant she called in.
- Influence starts at 5; at 6 she confesses "I let a polite email stop me"; at 7 (and the email found) she offers it.
- Gives the vetting files (Torres, Halloran, Ashworth) once the player has the door log, has questioned Halloran, or suspects Torres.
- Refuses a name on motive alone, and says what is missing: "That's why he might, but it isn't proof. A badge number isn't a name. Tie it to him or bring me the upload schedule." Accepts a name with motive and exfil proof (`found_upload_schedule`, or manifest/flag 3 with `door_log_reasoned`); the front-door reason alone clears the proof half in one click.
- Learns the front-door reason only from the player ("His badge comes in the front door six minutes before her spare"); "I sign that log off every Monday. I never once read the front door."
- Ben: "Skint and on evening runs. That's a lead, not a case."; cleared on the log.
- After the naming (in person: "Right. Your call from here." first): "The data centre door runs on fingerprints, and it just logged his. He's at the upload terminal." when the player has neither his print nor has seen the reader, and either has no server-room password or Owen is KO'd; otherwise "The data centre door just logged his print. He's at the upload terminal." (so the short line also plays once Owen has named the reader). The fingerprint method is stated once (m05 lift C1; the old second line "The data centre door opens on a fingerprint" is gone on Patricia's twins, and HaX's becomes "Get his print, then get down there. The window's close."). If the player is already in the data centre (`in_vault`) when they name him by phone, both calls say to stay there instead: "That's the terminal he has to come back to." Current truth after m10 (the old "badge went through the hallway" line contradicted the case).
- Fate reactions in her hub (called-in arrest: "Security walked him out. I handed him to the police."; other arrest: "I gave them the side door"; lethal: "Torres hasn't come up from the data centre"†).

### Owen Gallagher
- Holds the spare cards, the server-room password ("temporary ... for a year"), the reader logs. Needs a reason ("A badge where it shouldn't be, at an hour nobody told me about").
- Reads the log as Halloran's: "Odd. She's in that lab all day, but never at night."
- Names the vault reader: "Two thumbs enrolled, Ruth Halloran's and David's".
- Ben: "does the odd evening test run. Always behind, always skint".
- Told of David after the naming: "David? No way."

### Dr Ruth Halloran
- Knows the rotation windows ("Hold the keys, know the windows"); her lab spare is "signed out through me"; was in Zurich on the 23rd; who is in after hours ("Amara some evenings, gone by ten. Ben, for his test runs. David, some nights.").
- Never learns she was the cover until told; told after the naming: "I signed his overtime every week and never once asked what it was for."
- If accused: waits in the lab for the police, "On your say-so, I gather."

### Lisa Park
- Knows the collection tin is for "someone on the crypto team"; Elena's cancer; the children's names; at higher influence, "Three hundred and eighty thousand dollars" and the tin's "about two grand". Confirms "It's David" once the player knows his name.

### David Torres
- Knows everything about the upload and the casualty projection ("Thirty to forty-five people"). Knows who sent the player ("Patricia sent you", or "Security's gone quiet" if she was KO'd). Knows the vault logged the player. If Halloran was accused he watched her walked back to the lab and brought the upload forward.
- Knows the Recruiter told him he was "the only one"; learns otherwise if she rang the player.

### The Recruiter
- Knows the target, the name Operation Schrödinger, the failover window ("forty-to-seventy-minute ... across twelve regions"), forty-seven names in her pipeline. Early threat rings on the print lift; the deal call rings on `final_choice`. Offers the envelope's list for silence; when `recruiter_threat_made`, her deal terms admit the call ("The chief executive has had one call about you. There won't be a second."). Never caught in any ending. On a turn, Torres posts the envelope as cover. Her early threat is a call to QDC's chief executive (`recruiter_threat_made`, set on the answer, the missed call and the declined call alike); it pays off as a CEO-call text to the player and, in the debrief, HaX: "QDC's chief executive rang the Home Office about you. I've smoothed it." If the player holds the envelope she tells them to put it back, not leave it. After a death she says David is dead.

### Ambient staff (Thandiwe, Niamh, Bernadette)
- Know nothing of the operation. Exchanges hint at the tin and odd hours.

## 5. World facts

Places: reception lobby; main corridor; break room; open-plan office; server hallway (RFID); server room (password; VM terminal, flag drop-site, IT on-call lockbox); Torres's office (RFID, Owen's spare); research lab; Patricia's office (filing cabinet, picks); data centre = "the key vault" (biometric, Torres's or Halloran's print; upload terminal, envelope, schedule, manifest).

Organisations: SAFETYNET; ENTROPY and its Insider Threat Initiative; TalentStack Executive Recruiting (front); Quantum Dynamics Corporation (QDC); the Home Office (customer; readiness review); National Crime Agency (Patricia's past); Task Force Null (`brief`).

Projects: Project Heisenberg (QDC's key material); Operation Schrödinger (ENTROPY's name for the theft, on the upload schedule and from the Recruiter).

| Figure | Value | Pointer |
|---|---|---|
| Suspects | eight in cryptography: Halloran, five seniors (incl. Torres), two juniors | `pat:suspects_overview`, `ask_suspects` |
| Staged before tonight | 73% | `brief:damage_assessment` |
| Taken so far | 4.2 TB over six weeks | `pat:briefing_details` |
| Transfer hours | 02:00-04:00 | `sc` incident log; `pat`, `owen` |
| Deaths if it goes | thirty to forty-five excess, first rollout wave | `brief`, `torres`, `rec`, `sc` credits "30-45" |
| Ambulance delay | six to eleven minutes slower | `brief:buyers_and_stakes`† |
| Placements | twenty-three active, forty-seven targets | `brief:turning_explanation`; `rec` "Forty-seven" |
| Elena's treatment | $380,000 | `sc` medical bills; `lisa`; `torres` |
| Ben's debt | GBP 1,860, due Friday 9 October | `sc` ashworth_final_notice |
| ENTROPY's fee | $847,000 | `closing` "eight hundred and forty-seven thousand dollars" |
| Upload bar at the scene | 88% (early), 94% (else), 99% (Halloran accused) | `torres:confrontation_scene` |
| Upload stopped at | 91% / 97% / 99% | `closing` |
| VM flags | four | `sc` flags block |
| Readiness review | "in three weeks" | `pat:ask_company_politics` (section 9, item 6) |

### Not real (said in the game, not true in the story)
- The player is an external security consultant.
- Management's "Cryptography team is on a classified project. Activity authorised."
- The Recruiter's first story to Torres: journalists exposing a corrupt contractor.
- The badge log read quickly: Halloran's spare means Halloran.

## 6. Outcomes

### Torres (`final_choice`)
| Route | Set at | Other globals | Stated in |
|---|---|---|---|
| Turn | `torres:turn_double_agent_path` | torres_turned, elena_treatment_funded | `torres` "Elena starts treatment on Monday"; credits "TURNED"; "Father home, family together, for now"; `closing` "You turned him." |
| Arrest, talks first | `torres:arrest_cooperation` | torres_arrested, elena_treatment_funded | credits "HANDED TO THE POLICE: talked to SAFETYNET first"; `closing` "He talked to you before the police arrived." |
| Arrest, silent | `torres:arrest_path` | torres_arrested | credits "said nothing"; `closing` "She has months, maybe."† |
| Called in (player backs off) | `hax:call_in_security` | torres_called_in | credits "WALKED OUT BY SECURITY"; `closing` "You backed off and I called it in." |
| Fight, then help | `torres:post_ko_choice` or `hax:post_ko_safety_net_choices` | torres_arrested | credits "DETAINED AFTER A FIGHT" / "AT THE TERMINAL"; `closing` "He woke up in hospital under police guard" |
| Fight, walk away | same | none | credits "DEAD: left injured on the data-centre floor"; title "AT A COST"; `closing` "David Torres is dead." (then the head-on-rack and widow lines) |
| Public exposure | `torres:public_exposure_consequence` | entropy_program_exposed, torres_arrested | credits "EXPOSED"; `closing` "The Initiative is finished in this country, for now." (section 9, item 8) |

Police timing: on every arrest route the police take Torres the night of the upload (`closing` "picked Torres up that night"). If Patricia was knocked out, the player calls HaX and HaX calls the police (`torres` narrator line).

Every route stops the upload (credits "OPERATION SCHRÖDINGER: STOPPED"; "CIVILIAN LIVES SAVED: 30-45").

Early push (m05 lift C12): Torres starts the upload before his window on the first server-room entry (`escalation_fired`, timed text "The upload's started early. Half eight and it's done."). On every route except Halloran-accused the debrief says so once, before the bar ("Torres started pushing before his window, so most of it was gone before you reached him."), and the credits carry "SHARE PUSHED EARLY: most of it left, but the rotation windows never went". No figure, region or file is named, and the bar and "paperweight" lines that follow are unchanged. The Halloran route keeps its own cost line ("ROTATION WINDOW LOST").

Portal login (m05 lift C8): HaX's status rung for flag 3 (asked, never pushed) adds "The portal login you found might work on the server too. Try it there." The password-reuse point is made once, in the closing line "Every locked door...". The debrief has no separate login line.

Manifest (m05 lift C10): the printed Data Package Manifest no longer carries the casualty figure ("Projected impact: annex withheld."); HaX's flag-4 reveal is the first place most players meet it (Torres's journal is untouched). The Recruiter's choice reads "That cost was known before Torres ever touched the data."

### Wrong accusation
`halloran_accused`: title "MISSION COMPLETE: AT A COST"; "ROTATION WINDOW LOST: the East of England re-keyed a month early"; "WRONG ACCUSATION: Dr Ruth Halloran suspended, then cleared".

### The Recruiter
Refused (list recovered or not), unanswered, taken, taken then confessed, never pitched: one credit line each (`sc` THE RECRUITER block). OC6: a confession after a taken deal records that the list went to her courier and the player told SAFETYNET after; it stays on the record. On a turn, Torres posts the envelope as cover (`envelope_posted`); credits say so. The unread-under-keyboard line shows only while the envelope is still there. Denying it at the debrief costs handler trust 25.

### Staff harmed
KO of Patricia, Owen, Lisa, Halloran or an ambient: one credit line each; handler trust falls (`closing:start`).

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| Briefing stance (Netherton's opener, then the HaX hub; stakes are told on every route) | player_approach, knows_full_stakes, handler_trust | `closing` |
| Name the wrong person or reason | torres_reason_guessed, halloran_accused, ashworth_named | Torres scene, upload %, `closing`, credits |
| Front-door reason given before the naming | door_log_reasoned_first, named_before_portal | Torres "You're early", credits "NAMED ON THE EVIDENCE", `closing` |
| Torres's fate | final_choice and section 6 globals | credits, `closing`, staff hubs, m06 (exported) |
| The Recruiter's offer | recruiter_deal_accepted, _decided, _confessed | credits, `closing`, exported |
| Read the envelope | found_pipeline_list | credits, `torres`, exported |
| KO staff | *_ko | credits, `closing`, exported (four) |

## 8. Story-state globals

| Global | Meaning | Setter | Main readers |
|---|---|---|---|
| torres_suspected | A name and the front-door reason | Patricia, `pphone`, HaX; evidence mappings | aims, Owen, HaX |
| torres_identified | The full case | `pat:significant_orders`, `pphone`, `hax_named` | Torres visible, clock 19:50, Recruiter |
| halloran_accused | Halloran named and suspended | `pat:accuse_halloran`, `pphone` | Torres, credits, `closing` |
| named_before_portal | Named before flag 3 | mapping on torres_identified | scene time 20:02, credits |
| final_choice | Torres's fate | `torres`, `hax` | everything after |
| elena_treatment_funded | SAFETYNET pays for the trial | `torres` (turn; arrest with cooperation) | credits, `closing`, exported |
| mission_complete | Called in | `hax:extract_go` | debrief |

Imported from m04: voltage_captured, voltage_escaped (as `m04_voltage_*`, read by `brief`; `app/models/break_escape/carry_over.rb` prefixes the source mission). Exported to m06: final_choice, torres_turned, torres_arrested, elena_treatment_funded, entropy_program_exposed, recruiter_deal_accepted, recruiter_deal_confessed, found_pipeline_list, lisa_ko, owen_ko, halloran_ko, patricia_ko.

## 9. Open inconsistencies

Counts: 5 confirmed, 14 refuted, 3 unclear, 1 aligned (item 9).

1. **Ben's Thursday vs the Wednesday job night. REFUTED.** `pat:ashworth_money` / `pphone` "Ben's on that log one night, Thursday the 24th" vs `brief:deployment` "Wednesday afternoon". The 24th is a past night on the log (Thu 24 Sep); the job night is later and undated (Wed 7 Oct inferred). Optional: date the job night once, if ever needed.
2. **23:47: the spare or Torres? REFUTED.** `owen` "a crypto badge in the server hallway at 23:47", `hax:report_progress` "a cryptography badge at 23:47", `closing:the_night` "near midnight" vs `sc` door_log_text: 23:41 Torres at the front door, 23:47 the spare (registered to Halloran) on the hallway. The incident log files the spare as a "Cryptography badge"; Owen then reads it as Halloran's. Consistent.
3. **turn_double_agent, public_exposure, elena_treatment_funded never set. REFUTED.** Set in `torres:turn_double_agent_path` ("~ final_choice = \"turn_double_agent\""), `torres:public_exposure_consequence`, `torres:arrest_family_question` ("~ elena_treatment_funded = true"); all declared in `sc` globalVariables and exported.
4. **Four-hour clock's start. REFUTED.** `brief:deployment` "Wednesday afternoon, half past four ... You have four hours"; `sc` gameClock "Wed 16:30"; window 20:30 (`hax:first_call` "before half past eight"); scene 20:02 "Twenty-eight minutes", 20:14 "Sixteen minutes". All agree. The `brief:damage_assessment` "within four hours" is said a few minutes before 16:30: harmless.
5. **"QDC" never expanded. CONFIRMED (minor).** `brief` "Quantum Dynamics Corporation, on a science park" comes eleven lines before `brief:mission_objectives` "QDC's security chief", on every route, but nothing says the initials stand for it; `closing` "QDC's readiness review" and `hax` "QDC's night desk" rely on it. Suggest: "Quantum Dynamics Corporation, QDC," once in the briefing.
6. **Readiness review "in three weeks" vs "passed" the next morning. CONFIRMED.** `pat:ask_company_politics` "The Home Office readiness review is in three weeks." vs `closing:mission_outcome_assessment` "QDC's readiness review passed." at Thursday 09:00. Suggest: "QDC's readiness review will pass." or "is still on."
7. **Patricia's weeks vs the incident log. UNCLEAR. (She now says two weeks; the quote below is the older wording.)** `pat:briefing_details` "Transfer volumes ... Three weeks to rule out legitimate remote work. Then I was told to stop looking." vs `sc` security_incident_log "[1 week ago] Research share: unusual transfer volumes, 02:00-04:00" (the earliest entry is "2 weeks ago"). The log is headed "RECENT", so earlier work may predate it. Suggest: make the first transfer entry "4 weeks ago", or reword "three weeks".
8. **Ticker vs the public-exposure ending. CONFIRMED.** `sc` creditsOverlay ticker "INSIDER THREAT INITIATIVE: STILL RECRUITING" (comment: "True in every ending") vs `closing:public_exposure_consequence` "The Initiative is finished in this country, for now." Suggest: reword the debrief line ("set back years in this country") or make the ticker conditional.
9. **Ben's nights vs his log. ALIGNED on evenings (slice A ink, slice B1 erb).** Patricia, HaX and the Ashworth vetting file now say evening runs. Ben's notice asks Ruth for "more evenings". The log still has one evening entry (20:05) in three weeks. The log records only 19:00-07:00 entries, so a runner who arrives before seven would not show.
10. **"Two in the morning" on the spare vs 23:47. REFUTED.** `pat:accuse_halloran` "Her spare, on the server hallway at two in the morning." Three of the four spare swipes fall 01:52-02:05; the first is 23:47. Loose but true of the pattern.
11. **Key vault vs data centre door. REFUTED.** `owen` "Past the server room is the key vault. Fingerprint reader." vs `pat` "The data centre door reads his fingerprint." One room: `sc` header "data_center biometric the key vault".
12. **Where Torres lies on the lethal route. REFUTED.** `owen` "David's badge went into the vault an hour ago. It's not come out."† vs `pat` "Torres hasn't come up from the data centre."†: same room (item 11).
13. **Project Heisenberg vs Operation Schrödinger. REFUTED.** Heisenberg is QDC's project; Schrödinger is ENTROPY's operation: `sc` upload schedule "OPERATION SCHRÖDINGER - UPLOAD SCHEDULE ... Project Heisenberg key material"; `rec` "Operation Schrödinger, if your file needs a name." The schedule is a required find.
14. **player_approach / knows_full_stakes never set for the debrief. REFUTED.** Both are `sc` globals assigned in `brief` (the observer syncs them), so `closing` "player_approach == \"cautious\"" and "knows_full_stakes" branches can fire.
15. **player_approach "direct" never read. CONFIRMED (not player-facing).** `brief` "~ player_approach = \"direct\"" (objectives shortcut); `brief:mission_approach` overwrites it† and `closing` reads only cautious, aggressive, diplomatic. Suggest: drop the assignment.
16. **Team of eight. REFUTED.** `pat` "Dr Ruth Halloran leads the team. Five senior researchers, two junior engineers." The named list is eight with Halloran; `hal` "Eight people. I hired most of them myself." fits.
17. **"Forty-five deaths". REFUTED.** Player's `torres` line "The Architect signed off on forty-five deaths."† uses the upper bound of thirty to forty-five.
18. **Dollars in a Cambridge story. REFUTED.** Elena's trial is in California ("referred from the UK"), so $380,000 is billed in dollars; Ben's debt is in pounds. ENTROPY's $847,000 is unexplained but plausible. Optional polish only.
19. **"Eight o'clock last night". REFUTED.** `closing:torres_arrested_with_treatment_path` "It's more than they had at eight o'clock last night." means before the scene (20:02-20:14); it fits.
20. **Two weeks, two months, three months. REFUTED.** `torres:torres_knows_truth` "For about two weeks" (the cover held), "I've known for two months", recruited "Three months ago": roughly additive.
21. **Halloran's title. UNCLEAR (cosmetic).** `sc` vetting file "Dr Ruth Halloran, Chief Scientist"; `pat` "team lead"; her voice style "Cryptography research lead", while Torres is "cryptography lead". Suggest: one title for her in player text.
22. **mj description. CONFIRMED (cosmetic, out of world).** `mj` "National Emergency-Services Dispatch Network" vs the ink's "national emergency dispatch network". Suggest: match the ink.
23. **"The print kit you brought back from Albion"† for a player who skipped m04. UNCLEAR.** `brief:cover_story` assumes m04 was played; the kit is in every start kit (`sc` header "fingerprint kit (m04)") and the line is not gated on the import. Fine for a campaign player; reads oddly otherwise.

Not checked in this pass: the per-line gates in HaX's topics and the Recruiter's call tree beyond the knots named; the Part 3 transcript (data centre to credits) does not exist yet.
