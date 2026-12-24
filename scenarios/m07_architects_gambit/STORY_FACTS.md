# m07 The Architect's Gambit: story facts

Status (19 Dec, m07 R3 minors): updated for the PX R3 recommended minor fixes. Section 9 items were checked at file:line in this worktree; the few left unchecked are marked †.

## 1. How to use and maintain this file

- Before changing or adding a line, look up the speaker in section 4 and every figure in section 5. No character may know a thing before its gate.
- Change a fact in the game, change it here in the same commit.
- Pointers are `file:knot` or `file:line` plus a quoted phrase to grep. Line numbers are hints; they drift.
- Files: `sc` = scenario.json.erb. Ink (`ink/m07_*.ink`): `OB` opening_briefing, `PA` phone_agent_0x99 (HaX), `AC` architect_comms, `CD` closing_debrief, `elena`, `mercer`, `hollis`, `park`, `okafor`, `pritchard` (npc_* files).
- No passwords, PINs, flags, codes or door times belong here. Write "(code: see scenario)".
- This file is not served to players: the engine serves only `public/break_escape/` (static_files_controller.rb); `scenarios/` sits outside it.

## 2. The timeline

ENTROPY runs four operations on one schedule, signed by one authority ("-- A."). Three are live elsewhere (Fracture, Washington; Trojan Horse, Austin; Meltdown, San Francisco). The fourth, Blackout, is a scripted SCADA cascade at Pacific Northwest Regional Grid Control outside Portland: 147 substations, 8.4 million people, in December, in freezing weather. The Architect fed SAFETYNET the casualty figures through the intercepted tasking, and a mole inside SAFETYNET told him the agent's deployment before the order went out. The player (Agent 0x00) is driven in, commits SAFETYNET's one tactical team to one of the three remote operations, gets through the checkpoint, takes the attack host in the server hall over the VM (four flags), and puts the abort in. The Architect calls throughout. The Trojan Horse brief was cooked (dormancy nine days, not ninety, EHR and dispatch keys on the manifest); the player can find that and move the team while the window is open.

### Before tonight

| When | Event | Pointer |
|---|---|---|
| 2019 | Elena's cascade study (23 transformers, 18 months without spares); Mercer's solar storm near-miss | `elena:175` "Twenty-three transformers"; `mercer:183` "In 2019 a solar storm" |
| Eleven years | Mercer's warnings ignored by "the committee" | `elena:164`; `mercer:110` "the first in eleven years" |
| Twice in eight years | Mercer's submission "costed and declined"; tonight's projection is the third | `mercer:239`, `mercer:180` |
| 14 to 16 June | Visitor log: Mercer (OptiGrid Solutions, SCADA stack, 14, 15, 16 Jun; 16 Jun "CREDENTIALS RENEWED"), Elena (OptiGrid, server hall cabling survey, 15 Jun), T. Park (OptiGrid, plant keypad service, 16 Jun), all escorted by R. Hollis except Mercer on the 16th | `sc:1824` visitor log entries 215-219 |
| 15 June | Elena's rack note: survey runs from rack 4 down the plant riser to the cable vault, for "the demonstration outage" | `sc:2237` Cabling Survey Note |
| 15 June | Maintenance log: "Cable vault opened for OptiGrid cabling survey. Escorted." | `sc:2440` |
| 16 June | Transfer switch firmware applied out of window; the plant-log vault code marked void "see 16 JUN"; Park reset the vault keypad (relay decode "T.P. Vault keypad reset 16 JUN") | `sc:2440`; `sc:2201` decode line 19; `hollis:217` |
| 16 June | Hollis renews Mercer's credentials under his own login | `hollis:97` "sixteenth of June"; sc handover sheet |
| About six months ago | Hollis bought; Elena "six months telling myself I was the one operation where nobody dies" | `hollis:7` header; `elena:269` |
| Months ago | North trunk tapped and spliced; Park denies it | `park:138` "Months ago. Not me."; `sc` vault_trunk_runs † |
| Thursday | Portland on SAFETYNET's contingency board, 0x00 pencilled in | `OB:82` "since Thursday"; `elena:304` "since Thursday" |
| Three days ago | Player followed the fund (m06) | `OB:29` |
| Last month | SAFETYNET "cleared" Hollis on revalidation | `PA:768` |

### Tonight (clock)

| Time | Event | Pointer |
|---|---|---|
| (six hours before the briefing) | Threat desk receives the tasking intercept | `OB:79`, `OB:252` "Six hours old" |
| 01:50 PST (09:50 UTC) | Mole mail "0x00 to Portland ... Window: forty minutes", 51 minutes before the tasking summary | `sc:2596`; `sc:350` "Issued 02:41 PT / 10:41 UTC"; `CD:553` "fifty-one minutes" |
| 02:40 PT | ENTROPY window opens, all cells | `sc:2201` decode "WINDOW OPENS 02:40 PT" |
| 02:41 PT | Briefing starts; agent driving on the I-5; desk summary issued | `OB:24`; `sc:350` |
| 03:00 | Mercer at the console | `sc:2201` decode "J.M. Console from 03:00" |
| 03:24 | Arrival at the industrial park | `OB:96` |
| commit + 11 min | Team on the ground | `OB:331` |
| commit + 10 min | Architect T-20 call | `sc` timer architect_taunt_t20 (team_assigned, 10 min) |
| commit + 30 min | Architect T-10 call | `sc` timer architect_taunt_t10 (team_assigned, 30 min); `AC:197-199` |
| commit + 40 min | Redirect window shuts (or earlier, on flag 3) | `sc` timer redirect_window_close (team_assigned, 40 min) |
| ops floor entry | Architect T-30 first call | `sc` ops-floor mapping sets architect_contact |
| flag 3 | Cascade armed, visible 15-minute clock; window shuts | `sc:1052-1080` flag-3 rows |
| flag 3 + 10 / 14 / 15 min | T-5, T-1, cascade_zero (step one runs: Seattle) | `sc:727`, `sc:737`, `sc:747` startOnGlobal cascade_armed |
| flag 4 | Root; job killed; console unlocks, grid_saved | `sc:1083` flag-4 row; `sc:630-637` shut_down_the_cascade onComplete |
| grid saved | Architect sign-off rings | `AC:408` sign_off |
| abort + 9 min | Debrief opens regardless | `sc:761-770` debrief_fallback 540000 ms on grid_saved |
| "four hours in" | Debrief, same night | `CD:168`, `CD:379`, `CD:411` |

### Order of play and triggers

1. Briefing (game_loaded, once): questions, the three briefs, side by side, the commit (team_assigned; starts T-20, T-10, window timers).
2. Checkpoint: Hollis (talk, clone, KO, back off) or the badge station (PIN from the handover sheet on the ops floor).
3. Ops floor entry: HaX "Team's turned. Let it hurt afterwards, not during." (once, hurt_line_said); Architect T-30 call about 8 s later; Okafor and Pritchard bark only if the player is still on the floor, otherwise on the next ops-floor entry. If staff have already gone, HaX texts "Every screen on the floor is red. Nobody is at the desks." If first contact lands while the player is in the server hall, Elena barks "Every screen out there just went red." and that latches the red-screen fact, so Okafor and HaX do not repeat it. The situation board and workstation descriptions switch to a red remote-session variant, and the existing ops-floor red tint stays. From contact the board also carries a "REMOTE SESSION NOTE -- FOUR OPERATIONS, ONE SCHEDULE -- A." block: Fracture (Washington), Trojan Horse (Austin) and Meltdown (San Francisco) each ANSWERED (SAFETYNET) or UNANSWERED, Blackout (this site) PENDING; after a redirect Austin reads "ANSWERED (SAFETYNET, MOVED)"; with no team committed all three read UNANSWERED. No figures. After `backup_cut` the board's backup line reads "OFFLINE -- TRANSFER SWITCH FAULT" (also after expiry and after `grid_saved`). When the final clock runs out every room's lights dip once, the caption reads "Red alarm light covers it. Seattle's panel, top left, has gone red.", and the tally drops off for the running sequence. HaX's RFID offer names the handover sheet's PIN only if the sheet has not been read; a read during the delay skips that text and sends the reader variant with no PIN. A read after the PIN text has gone out does not send the reader variant. The sheet keeps the PIN; it no longer says the line is about coffee or that Hollis has it too. The fight-controls text on briefing close is "Before you go near Hollis: F to punch, hold Q to block, face him squarely."
4. Server hall (server_hall_reached unlocks the control-room aim; the optional trace aim opens once flag 1 is also in, in either order, through trace_aim_open): Elena; relay terminal; VM launcher. HaX's plant-door lockpick offer goes out once, 9 s after the player first enters the server hall or 2.5 s after they enter the control room, whichever comes first (one shared latch, so never twice; skipped once the maintenance key is found). It no longer fires after Elena's chat or the redirect call. When the correction is in and the window is open, the Architect's redirect call rings with HaX on the line.
5. Flag 1: relay decode (the open share gives the operator's name and the flag; the relay recovers the schedule from the host's records, and the correction is readable). Flag 2: listener capture (operator password; same string as the control room door). Flag 3: operator login, arms the cascade, shuts the window. Flag 4: root, abort.
6. Control room: Mercer, casualty projection, cascade display, console.
7. Optional plant: generator hall (ATS plate gives the vault rule), cable vault (Park, splice, Tomb Gamma dossier, mole intercept).
8. Architect sign-off after the abort; HaX hub "Bring me in" or the 9-minute fallback; debrief; credits.

### After the server hall (from ink and scenario, not a recorded run)

1. **Before flag 3.** HaX's clock answer with no cascade: "No clock yet ... So open the control room door first. Mercer's projection is on the console in there." (`PA:161-162`). Opening the control room before flag 3 sets scada_door_reached; a login before it sets logged_in_before_door (`sc:1047-1055`), which the debrief reads (`CD:126-131`). On the VM launcher, if the window is open and the team not Trojan or redirected: "Log in as the operator and they see you, and the team assignment locks. Move the team first if you mean to." (`sc:1068-1071`).
2. **Control room, grid not saved.** Mercer at the console, typing: "You're early. Not by much." (`mercer:73`). He picks the stance first (condemned / reasoned / silent, `mercer:90-117`), then a hub: the lesson, the numbers, Elena, the page (needs casualty_projection_found), the diversion (needs found_coordination_traffic). He tells the player the chair takes no abort: "You need the host in the server hall." (`mercer:289-291`).
3. **Flag 3.** HaX: "They saw you. Sequence armed: fifteen minutes. The window to move the team just shut. A user shell can't kill it. Get root." (`sc:1063`); uncommitted variant names Denver (`sc:1079`). Wall display and lights go to the armed state (`sc:2359-2368`, `sc:1854`). Flag 3 arms the cascade and Park's cut lands at once (`backup_cut`) unless he was KO'd or talked round. If Mercer's feeder clock then runs out, the server hall goes dark (`relay_powered` false) and the relay will not take flags until the feeders are closed. The T-10 call no longer releases Park once the cut has landed.
4. **T-5 call** (10 minutes after flag 3): "Say the other two out loud" naming the two the team did not cover (`AC:286-318`). The missed-call voicemail names Mercer (`AC:683`).
5. **T-1 call** (14 minutes): "But the grid was never the point." (`AC:353-375`); either "They do. And I have written every one of them down." or "I know the names of everyone who chose tonight. I'm keeping the list." (`AC:434-439`); the voicemail has only "Eight point four million people. I have written every one of them down." ("I know the names..." is cut there, R4 n1).
6. **Clock runs out** (15 minutes, flag 4 not in): step one runs, Seattle dark. HaX: "Seattle's dark. Step one ran. Steps two to four haven't. Get root and put it through the relay." (`sc:1104-1106`). The Architect's seattle_call: "Seattle first. Exactly as scheduled. Three to go" (`AC:517-530`). Nothing fails the mission (`sc:46-50` header).
7. **Flag 4.** HaX: "Root. Their job's dead, they're locked out, and the abort went through with it." (`sc:1086`). If the backup is still up and the feeder clock is nearly out, HaX texts "Root first. The feeders are a bonus if you have the seconds." With the backup cut, losing the feeders shuts the relay until they are closed, so the reclose is needed for any flags still to submit; the aim title doesn't say optional. The flag reward unlocks the Cascade Control System, which completes shut_down_the_cascade and sets grid_saved and mission_complete (`sc:2183`, `sc:630-637`). The console shows ABORT ACCEPTED with all steps cancelled, or step one executed and two to four cancelled (`sc:2339-2343`). Interacting with the console before root: "That console takes nothing typed into it." (`sc:1095-1097`).
8. **Sign-off** (rings on grid_saved, cannot be missed): "You saved eight point four million people. I'm not being sarcastic." or "You saved the rest of it" after Seattle; names the two operations left; "You'll have the figures too. Then you'll know what your choice cost, and so will I."; "I wasn't playing for tonight." (`AC:408-466`). Sets architect_signoff_done.
9. **HaX after sign-off**, all four flags in: if Mercer is still unmet, "Mercer's still at the console, north of the server hall. Netherton comes on in nine minutes either way." "Where do I stand?" with Mercer unmet, not KO'd, not deferred and not gone: "It's done. The grid's holding. Face Mercer if you want, then tell me to bring you in." (the progress line no longer repeats where Mercer is; the sign-off text and the bring-in warning name it) If Mercer has a fate or is KO'd, "Netherton wants you ... Nine minutes from the abort, he's on anyway." with a plant pointer if the mole mail is not yet found. Expired variant first: "Abort accepted. Steps two to four are cancelled ... Seattle's on manual" (`sc:1357`). After "Not yet", Bring me in opens with "Mercer's still at the console. Bring you in now and he's gone before the police reach that room." unless he is already KO'd. The confront aim title is "Decide what happens to Mercer".
10. **Mercer after the abort**: "His screen says ABORT ACCEPTED." and "Your host in the server hall did that." (`mercer:65-69`). Four endings (section 6). He can still be met first after the abort, because the debrief waits. If the player picks "Not yet. (Leave him for now.)" and then leaves the control room, Mercer stays for 90 s; a return inside that window keeps him and the choice. About 60 s after the player leaves he says "I'm not waiting here to be arrested." (off-room toast; once per latch `mercer_tell_told`; neither the tell nor the walk-out runs once `debrief_requested` is set). After 90 s he is gone, the confront aim is skipped, and HaX texts "Mercer's off the console. Police are on the gate." Empty `mercer_fate` still credits "Left at the console".
11. **Plant** (optional, any time after the server hall): generator hall, then the vault (rule from the decode, Hollis on talk, or Elena on "What else is down there?", plus the ATS-1 plate). After T-10, if the backup is still up and the vault is unvisited, HaX texts "Park. Plant contractor on the June visitor log. He's in the cable vault, south of the server hall." When `backup_cut` fires, every room's lights dip once (`lighting_dip`; nothing under reduced motion). One telling per case: with the player in the server hall and Elena present she barks "Backup's gone. If the power drops now, these racks go dark." (she does not name Park; HaX's feeder text, seconds later, says Park cut the backup); anywhere else, or with Elena KO'd or fled, HaX texts "The plant's backup just dropped. Park cut the transfer switch's control run. The grid's still ours to hold." Park at the junction box: "Four minutes and I'd have been out. Four." (`park:49`). After the cut, "Let him go." sends him up the service stair and he is hidden. The splice, the Tomb Gamma dossier and the mole intercept are in the vault. The vault-code lesson on the keypad is "They took the code off the switch plate's serial. A code you can read off the room isn't a secret."
12. **Debrief** on "Bring me in" (`PA:261`) or the fallback: the_win, covered_operation, revision_payoff, operations_gone_dark, the_people, the_coda (full with the mole mail, thin without), debrief_hub, the_stance, handoff (`CD:80-760`). If the correction was found and Elena was met, Netherton says "Elena Rodriguez told you the Trojan Horse projection was understated."; otherwise "The Trojan Horse projection was understated." (`CD:219-222`). Then credits.

## 3. Cast

| Character | Addressed as | Role | Pronouns | Where | Channel | Voice (sc) |
|---|---|---|---|---|---|---|
| Director Magnus Netherton | "sir", "Director" | SAFETYNET director | he | HQ | briefing, debrief | Charon, British RP, grave |
| Agent HaX (`agent_0x99`) | HaX | handler | she (`AC:110` "her agents") | HQ | phone and texts | Aoede, British RP |
| The Architect | none | ENTROPY's planner, sixties | he | unknown | withheld calls, voicemails | Sadaltager, unplaceable mid-Atlantic |
| Ray Hollis | Ray | checkpoint guard, bought, 36, two children | he | security_checkpoint | in person, patrol | Puck, working-class American |
| Adaeze Okafor | | grid scheduler, forties | she | operations_floor | in person, office life | Gacrux, General American |
| Gwen Pritchard | Gwen | systems support lead, late thirties | she | operations_floor | in person, office life | Sulafat, General American |
| Elena Rodriguez | Elena | Critical Mass engineer, early thirties | she | server_room (backup rack) | in person | Leda, Californian |
| Dr. James Mercer | Mercer, "doctor" | "Blackout", ex-DoE grid engineer, 58 | he | scada_control | in person | Iapetus, General American, Pacific Northwest |
| Thomas Park | Park | OptiGrid plant contractor (Critical Mass), forties | he | cable_vault | in person | Rasalgethi, Korean-American, Pacific Northwest |
| Narrator | | | | | all ink | Algenib, British RP |
| D. Halvorsen | (paper only) | shift supervisor | she (`hollis:176` "She never could leave a thing alone") | absent | handover sheet | none |
| "T.O." | (paper only) | plant maintenance log author | unknown | absent | log | none |
| The mole | (paper only) | "[REDACTED]@safetynet.gov", level five | unknown | absent | intercepted mail | none |
| Cell leads Reeves, Walsh, Ashford | named by Netherton | Fracture, Trojan Horse, Meltdown leads | he / she / he | elsewhere | briefing only | none |

Voice lines: `sc:112` narrator, `sc:817` Netherton, `sc:850` HaX, `sc:1504` Hollis, `sc:1627` Architect, `sc:1894` Okafor, `sc:1931` Pritchard, `sc:2090` Elena, `sc:2289` Mercer, `sc:2514` Park.

## 4. What each character knows, and when

### Netherton
- Start: four operations live "inside the same sixty seconds" (`OB:29`); grid figures (`OB:49`, `OB:69-71`); the three briefs, all "out of that intercept" (`OB:79`, `OB:135-226`). Projections are "The threat desk, modelling off the intercepted tasking" (`OB:251`).
- Side by side (`OB:238-244`): reads deaths per op flat, Trojan "No projected fatalities"; if the player picks Meltdown for its toll: "Loudest and worst are not always the same brief." (`OB:248`).
- Asked to choose: "I will not take it off you" (`OB:277`). After the commit: "On the record, that is my decision as much as yours" (`OB:357`). One guard is compromised (`OB:363`); he does not name him.
- Debrief: "Our threat desk did not derive one of those numbers ... His. The Architect let us capture them" (`CD:318-320`); the Trojan projection "was wrong, in the direction that made it easy to set aside" (`CD:299`, analysis note added an hour before). With the mole mail, "Level five is a small room" (`CD:619`); without it, "Nobody outside this agency could have." (`CD:594`). Never learns the mole's name.

### Agent HaX
- Start: "I've got your channel and the board." (`PA:121`). Knows the layout. The checkpoint line is "One checkpoint guard is bought" until Hollis is resolved, then "The checkpoint is behind you", or "Hollis is down" after a KO (`PA:149-160`). No clock figure until cascade_armed (`PA:145-165`). Fight controls go out once: the briefing-close text "Before you go near Hollis: F to punch, hold Q to block, face him squarely.", HaX's stuck choice "The guard. What if he swings?", or the first Hollis fight text, latched by `fight_tip_sent`. During a live Hollis fight (`hollis_fight_tips_pending`) the hub says only "You're in a fight. Close this and deal with Hollis." After a walk-away the full hub returns.
- On commit or ops-floor entry, once: "Team's turned. Let it hurt afterwards, not during." (`sc:983`, guarded by hurt_line_said). The Architect does not say that line on T-30.
- Hollis (after resolution): "We cleared him last month. Routine revalidation, clean sheet." then "Our vetting signed off a man ENTROPY already owned." (`PA:768`).
- Elena (after an outcome): "She was sold a six-hour demonstration with nobody hurt." (`PA:778`).
- Traffic (after found_coordination_traffic): "the Austin row says nine days, not ninety. The brief was cooked." (`PA:796`).
- The correction: by deduction in her hub (Trojan Horse, then "The dormancy" or "The manifest", `PA:624-669`) or from Elena. When the correction lands with the window open, the Architect's redirect call rings at once, with HaX: "I'm here. Say it and I'll move them." (`AC:300`). The hub fallback stays for a missed call. Redirect offered only with projection_revised, team assigned, not redirected, window open (`PA:276`); "It's logged under your name" (`PA:710`); declined, "I'll log that you weighed it and held" (`PA:716`); closed, "That window's shut." (`PA:722`). After sign-off, the plant pointer in the held and breakers-lost texts goes out once (`plant_nudge_sent`).
- Flag texts: section 2 "After the server hall".
- Mercer (after his fate): "James Mercer, twenty years a Department of Energy grid engineer. Then he built the failure he'd warned about." (`PA:814`).
- Teacher (after architect_echo_heard; m06_architect_identity_found): "The man it names taught it to me." else "Somebody who taught a lot of us." (`PA:314`, `PA:847-850`).
- Debrief: times the mole mail against the tasking order (`CD:552-553`); without it, "There's no point where he could have learned any of that" (`CD:569`).

### The Architect
- No body; handset only (`AC:5-7`). Knows the commit and every choice (`AC:143-163`, `AC:223-236`), the "no bodies in the brief" bait (`AC:156`), that Mercer signed the projection (`AC:301`), the deployment (via the mole).
- T-30 (ops floor, first contact): "Make it however you like. I only want to see it made." (`AC:109-119`). The echo "Let it hurt afterwards, not during" is not on T-30. The first of T-20, T-10, T-5 or T-1 that closes without `architect_echo_heard` says it and sets the latch (`AC` t20_close, t10_close, t5_close, t1_close). The live T-10 close no longer adds "You can still move your team. I'd hurry" (R4 m11; the T-10 body already nudges, and the voicemail keeps it).
- T-20 / T-10 read team_assignment; T-10 "You moved them. I had wondered whether you would." on a redirect (`AC:225`). T-10 says the team can still move only when the projection is revised and the team has not been moved (`AC:270-271`). T-5 and T-1, see section 2. Sign-off names the two left unanswered (`AC:430-445`). Missed taunts leave voicemails (`AC:557-669`); the sign-off cannot be missed.

### Hollis
- Start: bought, not converted (`hollis:6-7`). "Building's evacuating. So you're lost, or you're the other thing." (`hollis:63`). Lies: "Contractors came out with everyone else. I walked them out myself." (`hollis:120`).
- After the Architect's first contact, a player who backed off and returns (badge not yet cloned or in hand) hears once: "Desk phone rang. No number. Voice said you're SAFETYNET." (`hollis:295-301`, `hollis_told_by_call`). The contractor-list bluff is gone from then on. The "There you are" sighting still plays on the next visit.
- Leverage needs the renewal read (`hollis:100`); partial leverage (`hollis:167-172`); always names Halvorsen, the sheet's author (`hollis:176`). Denies: "I renewed a badge. That's all I did." (`hollis:187`).
- Talked route (deal_take) only: badge (`hollis:208`), "Badge station behind me prints contractor stock" (`hollis:214`), the vault rule and Park: "their plant guy reset the vault keypad. I held the riser door." "Bag, cable cutter. Went down the riser. Hasn't come up." (`hollis:217-221`). Other routes give none of that; he stays bought.

### Okafor, Pritchard
- Both take the player for someone from the utility. Okafor: "I'm the grid scheduler" and the paper handover on a desk (`okafor:45`, `okafor:53`, sets told_sheet). Pritchard: "Elena, in the server hall, at the backup rack. She won't come up. And Ray on the gate." "He's been strange since the contractor renewals in the summer." (`pritchard:45-46`).
- Exchanges ex_last_two then ex_going_now play through the needs system until the cascade clock starts (`cascade_armed`) or either operator is struck. Both leave for good on the first entry to the generator room or the control room; struck, they stay (leashed, quiet) until then (office-life delta 6.1, `okafor:6-8`).
- Office-life delta (2026-12-17): Adaeze opens "Hello. I'm the grid scheduler" (the player arrives at 03:24, so not "Evening") and says the supervisor wrote "her handover" (Halvorsen is she). Her cooler lines: "I'm not touching anything on this floor." and "I'm only saving my work now." (true with or without the red floor); hub repeat line "Still here? I'm leaving, I promise." The operator position's observations say "a paper cup of water still full" (the coffee machine is broken). Both cooler pools are silent once `ops_staff_upset` or `cascade_armed` is true.
- New global `elena_struck` (bool): set true by the first hit on Elena short of a knock-out, cleared by a Restart (`npc_hostile_state_changed`, reset). HaX texts, once each: after a hit on Elena "Elena wasn't going to fight you. Whatever she knows, she isn't telling you now. The vault code and control room login are both on their host." (this is also the only text on a knock-out; the "Elena's down" row stands down once she has been hit); after a hit on either operator "Leave the operators alone. They're only trying to get out of the building." (written, not voiced). Credits: "ELENA RODRIGUEZ: Struck at the rack" (struck, not knocked out, not fled); exactly one Elena line prints in every state.
- Hollis, Park, Mercer and Elena are leashed (they stop at their room's door and walk back); Elena is a cowering fighter (2 damage, flees at 120), so the server hall stays passable after a hit.

### Elena
- Start (elena_met set on the opening, `elena:86`): signed off "Six hours. One region. Ten at night to four in the morning, on a Sunday in September" with hospitals, dialysis and water carved out (`elena:158-162`); "It's December." (`elena:160`). Her copy is on her laptop (`elena:166`). Copied on all four cells' summaries (`elena:247`); read the Austin row "T plus nine. Nine days" and the manifest's EHR and CAD prefixes (`elena:249-265`); points to the unlocked share unless the player already has the traffic (`elena:271-275`).
- "They found spares since. Four to seven days, this time." (`elena:177`).
- Refuses the door until turned: "Don't ask me for the door. Not yet." (`elena:209-210`).
- On turn (`elena:312-325`) or pressure_recover (`elena:394-402`): gives the control room code (also the operator login) and "He won't be armed. He'll want to explain." (`elena:324`). The vault rule ("Mercer's tech reset the vault keypad after my survey") and the trunk runs come only if the player asks "What else is down there?" (`elena:344-352`).
- If the team went elsewhere and the window is shut: `elena:279-284` "I'd rather have known this in June."
- Has not seen the casualty projection or the human-cost annex (`mercer:222`).

### Mercer
- Start: knows the projection is his, 240 to 385 (`mercer:198`, `mercer:237`). Knows the abort state when he speaks (`mercer:61-71`). Knows Elena's turn state (`mercer:214-217`): "Page one of her copy had the carve-out. Mine didn't." Admits: "I withheld from her." (`mercer:226`).
- Diversion (needs found_coordination_traffic): "I am nobody's distraction ... This is a scheduling artefact." (`mercer:253-261`), sets mercer_told_diversion.
- Knows the chair cannot abort: "I built it that way so I couldn't be leaned on." (`mercer:289-290`).

### Park
- Briefed on "a building. Empty, they said. Nobody in it." (`park:120`). Learns the numbers only from the projection the player carries (`park:113-116`). Cutting the control run to the transfer switch in the generator hall (`park:47-49`). His tool is cable cutters throughout. Denies the north tap (`park:107`, `park:136-138`). Hint layers when stuck: "Somebody in this building signed one." (`park:80`). After the cut, "Let him go." hides him (`park_left`).

## 5. World facts

### Places
security_checkpoint (start) -> operations_floor -> server_room ("Server Hall -- Restricted"); server_room north to scada_control, south to generator_room ("Backup Generation Hall"), then cable_vault ("Underground Cable Vault", down the plant riser). Muster point: north parking lot. Organisations: SAFETYNET, ENTROPY (cells Critical Mass, Ghost Protocol, Supply Chain Saboteurs, Digital Vanguard, Zero Day Syndicate, Social Fabric), OptiGrid Solutions (the cover employer for Mercer, Elena and Park on the visitor log, `sc:1824`), TechForge, TechCore, Pacific Northwest Regional Grid Control (PNRGC), Department of Energy, state police.

### Numbers (single source)

| Figure | Value | Pointer |
|---|---|---|
| Substations | 147 | `OB:49`; sc board |
| Transformers at risk | 23 | `OB:69`; `sc:2006` map |
| People served | 8.4 million (board 8,412,000) | `OB:49`; sc situation_board † |
| Blackout deaths, 72 h | 240 to 385 | `OB:71`; `sc:2380` projection; `mercer:198` |
| Restoration | 4 to 7 days | `OB:69`; `elena:177`; `mercer:202` |
| Hospitals on backup / water | 72 h / 48 h | `OB:70` |
| Cascade clock | 15 min from flag 3 | `sc:747` |
| Redirect window | 40 min from commit, or flag 3 | `sc` redirect_window_close; `sc:1062` |
| Team to ground | 11 min | `OB:331` |
| Fracture | 187M voter records, 43 states, 60M gone, 20 to 40 dead in week one, disorder in 20 cities | `OB:137-148`; `CD:378-381` |
| Trojan Horse | TechForge, 2,400 vendors, 840 keys, 47M systems; brief 90 days, real 9; redirected stop at about 30%, 14M systems; dark 90 to 160 dead over a month, 11 counties dispatch | `OB:170-176`; `CD:199`, `CD:384-391` |
| Meltdown | 12 Fortune 500 firms, 47 zero-days, 4,200 hospitals, 80 to 140 dead this week, markets 12 to 18% | `OB:204-210`; `CD:206-212`, `CD:410-416` |
| Mole mail | 09:50 UTC = 01:50 PST; tasking summary 10:41 UTC; 51 minutes | `sc:2596`; `sc:350`; `CD:553` |
| Mercer | 58; 20 years DoE; four papers; third submission | `mercer:391`, `mercer:372`; `PA:814` |
| Hollis | 36, two children; paid about six months | `CD:488`; `hollis:7` |
| Park | "Four minutes" from done | `park:49`; `CD:506` |

### Not real (said in game, untrue in story)
- Trojan Horse "dormant for ninety days ... No projected fatalities" (`OB:174-176`; `sc:350` desk summary): the Architect's figures.
- "Contractors came out with everyone else. I walked them out myself." (`hollis:120`): Park is in the vault.
- Elena's six-hour September outage with carve-outs: Mercer's copy for her only.
- "This is a scheduling artefact." (`mercer:261`): Mercer's denial; the debrief treats Blackout as one of four on one schedule.

## 6. Outcomes

| Axis | State | What happens | Stated in |
|---|---|---|---|
| Grid | saved before expiry | sequence cancelled, 0 customers affected | sc credits "CUSTOMERS AFFECTED: 0 of 8,400,000"; `CD:101` "All twenty-three transformers held" |
| Grid | expired then saved | Seattle dark from expiry and still dark at the debrief (crews are bringing it back), steps 2 to 4 cancelled | credits "STEP ONE RAN"; `sc:1106`; `AC:517`; `CD:108-109` |
| Feeders | clock ran out, never reclosed | twelve substations south of the city dark about two hours, until crews reclose them by hand | Netherton in the debrief; credits "before crews reclosed them" |
| Feeders | clock ran out, then the player pressed Reclose | twelve substations went dark, then supply returned; crews are not involved. The loss still counts | Netherton "One hundred and forty-seven substations are carrying load", "went dark before you closed the feeders"; credits "before you reclosed them" |
| Team | fracture / trojan / redirected / meltdown / none | covered or dark read-out per op | credits "TACTICAL TEAM:" lines; `CD:148-218`, `CD:327-416` |
| Correction | found open, before commit, late, never | timing lines | credits "CORRECTION ..." / "PROJECTION UNCHALLENGED"; `CD:255-306`, `CD:393-407` |
| Hollis | talked / ko / cloned / evaded / left | badge, arrest cost | credits Hollis lines; `CD:485-502` |
| Elena | turned / fled / ko / never met / met | | credits `sc:257-261`; `CD:470-482` |
| Mercer | arrested (record or hollowed) / ko / escaped / left | record needs the projection, hollowed needs the diversion; state police take him | credits; `mercer:334-436`; `CD:428-463` |
| Park | talked / ko / evaded / left after the cut / never found | talked walks out; after the cut, "Let him go" hides him; KO'd "four minutes from cutting the backup power" | credits; `park:127-173`; `CD:504-520` |
| Debrief stance | defended / owned / refused / hardened | | credits; `CD:645-720` |
| Mole evidence | found / not | coda_full / coda_thin | credits "MOLE INTERCEPT"; `CD:543-575` |

## 7. Choices and consequences

| Choice | Globals | Read by |
|---|---|---|
| Commit the team (OB or HaX hub) | team_assignment, team_assigned | timers, HaX, AC, CD, credits, export |
| Redirect to Austin (HaX, window open, projection_revised) | team_redirected / redirect_declined | AC, CD, credits, export |
| Find the correction (deduction or Elena) | projection_revised, revision_*, decode_* | credits, CD |
| Open the control room before flag 3 | scada_door_reached, logged_in_before_door | CD |
| Hollis route | hollis_resolved, hollis_cloned, hollis_backed_off | credits, CD, export |
| Elena route | elena_outcome, scada_password_found | credits, CD, export |
| Mercer stance and ending | mercer_stance, mercer_fate, mercer_told_diversion | credits, CD, PA, export |
| Park route | park_resolved, park_returns | credits, CD |
| Debrief stance | debrief_stance | credits, export |

## 8. Story-state globals

team_assignment, team_assigned, team_redirected, redirect_declined, redirect_window_closed, projection_revised, found_coordination_traffic, cascade_armed, countdown_expired, grid_saved, scada_door_reached, logged_in_before_door, hollis_resolved, elena_outcome, mercer_fate, mercer_stance, park_resolved, found_tomb_gamma, found_mole_evidence, casualty_projection_found, architect_echo_heard, architect_signoff_done, hurt_line_said, debrief_requested, debrief_stance, teacher_discussed, fight_tip_sent, plant_nudge_sent, park_hint_given, park_left, mercer_deferred, mercer_left, in_server_room, hollis_fight_tips_pending, rfid_pin_text_sent. Imports (read-only, carry_over.rb): m06_assets_seized, m06_monitoring_enabled, m06_architect_identity_found, m06_completed. Setters and readers: EXISTING_INVENTORY.md section 3.

## 9. Open inconsistencies

Needs a fix:

1. **Hospitals 4,200 vs 18,000 (real).** `OB:210` and `CD:208,413` "four thousand two hundred hospitals" (Meltdown); `CD:391` "Eighteen thousand hospitals rebuild from bare metal" (Trojan dark route). Different operations, but 18,000 is about three times the number of US hospitals and sits beside 4,200 in the same debrief. Fix: drop the count ("Then the health record systems. Hospitals rebuild them from bare metal.") or use a plausible share.
2. **Window warning keyed on flag 2, window shuts on flag 3 (real, wording and gate).** `sc:1007` and `sc:1015` (projection_revised / team_assigned rows): "it shuts early the moment that operator flag goes through the relay". The window closes in the flag-3 rows (`sc:1058-1078`). Said straight after the operator-credentials flag, "that operator flag" reads as the one just sent. Fix: "the operator login flag, the next one". Guards: these two rows do check team_assigned and team_assignment != trojan_horse (checked `sc:1004`, `sc:1012`); the earlier note that they lacked guards was wrong for these rows. The vm-launcher row (`sc:1068`) lacks team_assigned, so an uncommitted player is told "Move the team first".
3. **Restoration: spares vs no stock (real).** `elena:177` "They found spares since. Four to seven days, this time." vs `mercer:202` "four to seven days, because nobody stocks transformers of that class" and `OB:69` "They are not a stock item. Restoration takes four to seven days." The map note says "4-7 DAYS EACH. WE DO NOT HAVE 23" (`sc:2006`). Without stock the figure would be months (Elena's own 2019 "eighteen months", `elena:175`). Elena's version is the coherent one. Fix: Mercer "Restoration is four to seven days, and that's with the spares they bought after Elena's study."; Netherton drop "They are not a stock item".
4. **Park's tool (resolved).** Park's lines now say cable cutters, matching Hollis (`hollis:217`) and the vault observations.
5. **Cascade timer comment (comment only).** `sc:666-668` say "10 / 14 / 15 min after flag3_submitted"; the timers start on cascade_armed (`sc:727`, `sc:737`, `sc:747`), which the flag-3 rows set in the same mapping (`sc:1062`, `sc:1078`). Same moment. Fix the comment wording.

Looks only, or a call for the owner:

6. **Keypad reset attribution (looks, minor).** `elena:321` "Mercer's tech reset the vault keypad after my survey" vs `hollis:217` "their plant guy" and the decode "T.P. Vault keypad reset 16 JUN" (`sc:2201`). The visitor log puts Mercer, Elena and T. Park all under OptiGrid Solutions (`sc:1824`), so Park is Mercer's man and the facts agree. A player who has not read the log may not link "Mercer's tech" to Park. Optional: "Mercer's plant man, Park". (The maintenance log does not say "reset by OptiGrid"; that phrase is its puzzle_graph_reveals id, `sc:2442`.)
7. **Hollis "cleared last month" vs "paid in June".** `PA:768`; `CD:488`. The vetting missing him is the point. Keep; at most "last month" becomes "in November".
8. **"Three states" (minor).** `CD:585`, `CD:751`, `CD:753`, `PA:870` "most of three states" vs `OB:49` "Washington, Oregon and Northern California". Fix to "three states' worth" or leave.
9. **Briefing clock (minor).** `OB:24` "Two forty-one" plus "Forty minutes of rain" vs `OB:96` "three twenty-four". 43 minutes; close enough.
10. **Population 8,400,000 vs 8,412,000.** Credits round the board figure.
11. **Hollis card names (cosmetic).** Clone shows "Server Zone Badge - R. Hollis" (`sc:1540`), the held card is "Facility Access Badge -- Server Zone" (`sc:1607`). card_cloned is matched on the first name (`sc:1274`), so a rename must change both.
12. **Repetition.** The echo line: HaX texts it once (`sc:876-898`, hurt_line_said) and may say it again in her hub (`PA:750`); the Architect says it once, on the first of T-20, T-10, T-5 or T-1 that still needs it. Two to three tellings by design, which the teacher topic pays off. "This is going to be a fight." is in four places (`hollis:254`, `park:152`, `park:157`, `mercer:391`); Park's two are alternatives, so at most three per run. "Eight point four million" appears eight times in ink (OB 2, PA 1, CD 2, AC 3), fewer per run.
13. **Mercer's "fourth submission" (looks).** `mercer:424` "When the fourth submission is declined" after the abort vs "third" otherwise (`mercer:426`). Intended: tonight's projection was the third.

Checked and consistent (no fix):

14. **Briefing ranks the ops.** `OB:238-244` read deaths per op flat (Trojan "No projected fatalities"), and `OB:248` warns "Loudest and worst are not always the same brief". The transcript tester skipped the side by side; the bait is visible to anyone who asks.
15. **Netherton's ownership.** `OB:277` (he will not choose for the agent) and `OB:357` (after the commit, he shares the record). Different moments; they fit.
16. **Survey location.** One survey from rack 4 down the riser to the vault (`sc:2237`); the visitor log says server hall (`sc:1824`), the plant log says vault opened (`sc:2440`). Same survey, two ends.
17. **Mole timing.** `sc:350` "Issued 02:41 PT / 10:41 UTC" (PST, UTC-8, right for December). The mail's 09:50 UTC is 01:50 PST, 51 minutes earlier, matching `CD:553`. Digest B's "02:50 PDT" inference was wrong.
18. **Import names.** carry_over.rb:12-13 defaults the local name to the source prefix plus the var (m06_assets_seized); m06 exports all three vars (`m06 sc:668-669`); ink declares `m06_*` (`OB:13-15`, `PA:81`).
19. **Ops-floor exchanges.** heard_ex_last_two has no setter in m07 files, but the engine writes heard_<knot> when an exchange plays (`public/break_escape/js/systems/npc-needs.js:3429`), so ex_going_now can follow ex_last_two (`sc:1907`).
20. **Ending continuity (ms2, 23 Dec).** The full Meltdown read-out says "held the grid" on `countdown_expired or (breakers_lost and not mercer_sabotage_reversed)` (twelve substations still dark), else "saved eight point four million". The sign-off on lost feeders: "The other hundred and thirty-five never went out" (true whether or not they were reclosed). `revision_before_commit` can come from Elena alone, so Netherton says the player "had their real timing", not that they read the schedule; on the defended stance it gets "You had the real numbers when you made it." Mercer silent: "You opened with silence" (the hub follows). Hollis evaded and not cloned or backed off: "never stopped you" (he may have challenged the player). HaX on a KO'd Mercer: "He didn't get the last word" (he may have talked first).

Not checked †: the situation board 8,412,000 text and the vault_trunk_runs "six months" text (sc object ids from digest A).
