// ================================================
// Mission 9: Digital Archaeology - opening briefing (C1)
// Host: briefing_cutscene (hidden, loading_dock), person-chat cutscene opened
// by its timedConversation on game_loaded. The scenario sets briefing_played
// (setGlobalOnStart); this file doesn't.
// Task Force Null's room at the Citadel, morning of day 11 (UTC).
// Speakers: Director Magnus Netherton, Agent HaX, Agent 0x2D 'Anchor',
// Agent 0x5E 'Lantern', Officer Dev Malhotra, Officer Kenji Arakawa, Narrator.
// Entry knot: start. Ends #exit_conversation, -> DONE (hidden, mapping-opened).
// Contract §4.1; story arc §3 and §10; storytelling elements §2-3.
// No #give_item: the cracker is in the start kit; the handover is narrated.
// ================================================

INCLUDE m09_carryover_vars.ink

// m09 global (CONTRACT §5.3): set here, read by A1 dock, B1 and A3.
VAR raid_team_answer = ""

// Ink-local: the question hub, each topic once. The default path is the core
// (start to the_answer); everything else is an opt-in topic ("friction trim").
VAR asked_more = false
VAR asked_publication = false
VAR asked_schedule = false
VAR asked_numbers = false
VAR asked_courier = false
VAR asked_helena = false
VAR asked_architect = false
VAR asked_wall = false
VAR asked_team = false
VAR asked_cracker = false
VAR asked_leave = false
VAR asked_directly = false

=== start ===
// Core, beat 1: cold open on the order (friction trim: one screen).
Narrator: Task Force Null's room at the Citadel. No windows. On the screen, a photograph of one typed sheet: "Burn Helena before the Publication. Schedule attached. -- A."
// Beat 2 (fixed). How it was caught is the courier topic.
Director Magnus Netherton: Last night a courier in Helena, Montana, carried this to a records archive. We read it. Then we let it go on. If it had not arrived, he would know.
Director Magnus Netherton: The label named the building. Mountain States Records & Retention, a commercial archive on the edge of Helena.
Director Magnus Netherton: We believe ENTROPY keeps its people on paper in that building. Tonight they are burning it. #delivery: level and grave
// Beat 4: a HaX put on the floor in m08 says so (one extra line on that route only).
{ m08_hax_ko:
    hax_voice: You put me on the floor at the Citadel. I'm still running you.
}
-> the_suspect

// Topic: how the courier was caught (the first reason that applies).
=== courier_topic ===
{
- m04_lore_safehouse_address_found:
    Director Magnus Netherton: Your card from Albion had an address on it. Task Force Null went in yesterday. There was a courier account, and this was on it.
- m06_monitoring_enabled:
    Director Magnus Netherton: Your tags lit up last night.
    Director Magnus Netherton: The courier was paid from the fund you tagged at HashChain.
// Stage 8 SC 4: on m08_nightshade_tidied the holdall was gone before
// SAFETYNET reached it; the airline booking carries the ticket instead.
- m08_completed and m08_nightshade_tidied:
    Director Magnus Netherton: Nightshade cleared his locker before we reached it. The airline kept his booking. One way, to Helena.
    Director Magnus Netherton: We have read every courier out of that city since.
- m08_completed:
    Director Magnus Netherton: Nightshade's go-bag held a one-way ticket to Helena. We have read every courier out of that city since.
- else:
    // Cold start: Nightshade is introduced on the wall, so name him by what he did.
    Director Magnus Netherton: The traitor we took two days ago kept a one-way ticket to Helena in his go-bag. We have read every courier out of that city since.
}
// Stage 8 ruling 14, row 116: every m08 player hears the Helena ticket, so
// it follows the branch when an earlier reason (Albion's card, the tags) took it.
{ m08_completed and (m04_lore_safehouse_address_found or m06_monitoring_enabled):
    { m08_nightshade_tidied:
        Director Magnus Netherton: Nightshade cleared his locker before we reached it. The airline kept his booking. One way, to Helena.
    - else:
        Director Magnus Netherton: And Nightshade's go-bag held a one-way ticket to Helena.
    }
}
-> questions

// Topic (m08 players only): why Helena comes first.
=== helena_topic ===
// Beat 3 (fixed): the no-coordinate branch.
{ m08_completed and not m08_tomb_gamma_location_known:
    Director Magnus Netherton: We have Helena. Not the bunker. Not yet.
}
// Alignment R1 m2: the coordinate branch hears why the archive comes first.
{ m08_completed and m08_tomb_gamma_location_known:
    Director Magnus Netherton: Nightshade gave us a coordinate. What gets us through the door at the end of it is in Helena.
}
-> questions

// Topic: why the leave was cut short.
=== leave_topic ===
Narrator: Four officers sit in kit nobody has unpacked. Your leave was meant to run three days. It ran one.
// W-15: he said in m08 it would not be discussed, and it isn't.
{ m08_netherton_ko or m08_netherton_hostile:
    Narrator: Netherton takes the chair furthest from yours. Nobody mentions why.
}
hax_voice: Sorry about the leave. This is why.
-> questions

// Topic: the wall of operations (friction batch 2 made it opt-in; the trim makes it a hub topic).
=== the_wall ===
// HaX's one line says it is the short version.
hax_voice: One card for every operation against ENTROPY. The short version.
-> wall_cards

=== wall_cards ===
// Beat 5, SA §10.1. One fixed line per card per value. When five or more of
// m01-m08 are unplayed (M-11, C-1), the unplayed m01, m02, m03 and m06 cards
// share one line at the end; m04, m05, m07 and m08 always keep theirs.
// Played cards always get their own line. Never-played lines are the canon.
~ temp unplayed = 0
{ not m01_completed:
    ~ unplayed = unplayed + 1
}
{ not m02_completed:
    ~ unplayed = unplayed + 1
}
{ not m03_completed:
    ~ unplayed = unplayed + 1
}
{ not m04_completed:
    ~ unplayed = unplayed + 1
}
{ not m05_completed:
    ~ unplayed = unplayed + 1
}
{ not m06_completed:
    ~ unplayed = unplayed + 1
}
{ not m07_completed:
    ~ unplayed = unplayed + 1
}
{ not m08_completed:
    ~ unplayed = unplayed + 1
}
~ temp shorten = unplayed >= 5
// Stage 8 SC 3: "this year" dropped (m01-m03 ran in 2024).

// m01 Viral Dynamics. "" with m01_completed is Derek knocked out before he chose (an arrest).
{
- m01_completed and m01_final_choice == "fight":
    hax_voice: Viral Dynamics. Derek Lawson. You put him on the floor. He hasn't said a word since.
- m01_completed and m01_final_choice == "recruit":
    hax_voice: Viral Dynamics. You offered Derek Lawson a deal. He chose to be a martyr.
- m01_completed and m01_final_choice == "expose":
    hax_voice: Viral Dynamics. You put Derek Lawson's projections on every front page.
- m01_completed and m01_final_choice == "surrender":
    hax_voice: Viral Dynamics. Derek Lawson put the device down. He still hasn't said why.
- m01_completed or not shorten:
    // SE R1 C-08: the arrest (or "") shares the canon line.
    hax_voice: Viral Dynamics. Derek Lawson's cell planned a panic that would kill people. Arrested. He hasn't said a word since.
}

// m02 St. Catherine's. Ghost walked on every branch.
// S2: a deal said yes to but never used (keys unused) is void, so it reads as no deal.
{
- m02_completed and m02_exposed_hospital and m02_ghost_deal_accepted and m02_ghost_keys_used:
    hax_voice: St. Catherine's. You published the board's cover-up, and you made a deal with Ghost. Ghost walked.
- m02_completed and m02_exposed_hospital:
    hax_voice: St. Catherine's. You published the board's cover-up. Ghost walked.
- m02_completed and m02_ghost_deal_accepted and m02_ghost_keys_used:
    hax_voice: St. Catherine's. You made a deal with Ghost to get the hospital back. Ghost walked.
- m02_completed:
    hax_voice: St. Catherine's. The hospital came back, the board kept its secret, and Ghost walked.
- not shorten:
    hax_voice: St. Catherine's, a hospital held to ransom. It recovered. Ghost, who did it, was never caught.
}

// m03 Zero Day. A finished run with no fate recorded reads as the canon.
{
- m03_completed and m03_victoria_fate == "recruited":
    hax_voice: Zero Day. Victoria Sterling turned. We've never used her.
- m03_completed and m03_victoria_fate == "arrested":
    hax_voice: Zero Day. Victoria Sterling is in custody, and the CPS has a case.
- m03_completed and m03_victoria_fate == "escaped":
    hax_voice: Zero Day. Victoria Sterling got out. Gone.
- m03_completed and m03_victoria_fate == "ko":
    hax_voice: Zero Day. You put Victoria Sterling down. She's in custody, and silent.
// Stage 8 BP F-07: every finished m03 run ends at Sterling's choice, so a
// finished run with no fate recorded still names her.
- m03_completed:
    hax_voice: Zero Day. Victoria Sterling, their Cardiff broker. You dealt with her.
- not shorten:
    hax_voice: Zero Day, ENTROPY's exploit shop. Their Cardiff broker was never identified, and they kept trading.
}

// m04 Albion (always kept). Two lines when played (SE R1 C-08): Voltage taken
// or gone, then the report full, half or quiet.
{
- m04_completed:
    { m04_voltage_captured:
        hax_voice: Albion. Voltage is in custody.
    - else:
        hax_voice: Albion. Voltage got away.
    }
    {
    - m04_disclosure_choice == "full":
        hax_voice: You told the inquiry everything about how Critical Mass got in.
    // Stage 8 SC 6 / BP F-06: m04's inquest exists only when crew were
    // lost, and nine deaths were never filed as a maintenance fault.
    - m04_disclosure_choice == "partial" and m04_crew_lost:
        hax_voice: You told the inquiry half of how Critical Mass got in.
    - m04_disclosure_choice == "partial":
        hax_voice: You told the public half of how Critical Mass got in.
    - m04_crew_lost:
        hax_voice: The report said industrial accident, cause under investigation, and you let it.
    - else:
        hax_voice: The report said maintenance fault, and you let it.
    }
- else:
    hax_voice: Albion, a grid battery site. Critical Mass got in. Voltage, who led it, disappeared after.
}
Narrator: She walks the wall fast, like someone who has rehearsed it.

// m05 Quantum Dynamics (always kept).
{
- m05_completed and m05_final_choice == "public_exposure":
    hax_voice: Quantum Dynamics. You put David Torres in the papers, and the Recruiter's placements with him.
- m05_completed and m05_final_choice == "turn_double_agent":
    hax_voice: Quantum Dynamics. David Torres works for us now, from inside the Recruiter's network.
- m05_completed and m05_final_choice == "combat_lethal":
    hax_voice: Quantum Dynamics. David Torres died in that building.
- m05_completed and m05_final_choice == "combat_nonlethal":
    hax_voice: Quantum Dynamics. You put David Torres down and handed him over.
// Playtest phase 5 m-5: a turned Torres (he rings tonight as a live placement).
- m05_torres_turned:
    hax_voice: Quantum Dynamics. David Torres works for us now, from inside the Recruiter's network.
- else:
    // SE R1 C-08: arrest and the canon share one line.
    hax_voice: Quantum Dynamics. David Torres stole for the Recruiter to pay for his wife's treatment. Arrested.
}

// m06 the fund.
{
- m06_completed and m06_monitoring_enabled:
    hax_voice: ENTROPY's fund. You tagged its wallets, and we've watched it pay people ever since.
// Stage 8 BP F-03 / SC 7: the seized branch froze the fund (m06's debrief).
- m06_completed and m06_assets_seized:
    hax_voice: ENTROPY's fund. You froze it before it paid out. Twelve point eight million, in evidence.
- m06_completed:
    hax_voice: ENTROPY's fund. You found it, and it was gone by the next day.
- not shorten:
    hax_voice: ENTROPY's fund. Found, then lost.
}

// m07 Portland (always kept). Austin covered = trojan_horse (the redirect sets
// it too). Meltdown uncovered (row 85) carries the hospital line; Austin
// uncovered gets "Day eleven. Eleven counties." in the stakes beat instead.
{
- m07_completed and m07_team_assignment == "trojan_horse":
    hax_voice: Portland. You sent the team to Austin, and dispatch is still answering. The hospitals are still rebooking operations.
- m07_completed and m07_team_assignment == "fracture":
    hax_voice: Portland. You sent the team to Washington, and the election will run. The hospitals are still rebooking operations.
- m07_completed and m07_team_assignment == "meltdown":
    hax_voice: Portland. You sent the team to the hospitals, and four thousand of them had an ordinary night. Austin didn't.
- m07_completed:
    hax_voice: Portland. The team circled Denver all night and reached nobody. The hospitals are still rebooking operations.
- else:
    hax_voice: Portland. One team, four sites. Austin was reached in time. Two of ours died at the others.
}

// m08 The Mole (always kept). Every form carries the database, for the stakes.
{
- m08_completed and m08_nightshade_triple_agent:
    hax_voice: The Mole. Nightshade sent the threat database to Montana. You kept him in play anyway, at his desk and ours.
- m08_completed and m08_nightshade_ko_before_fate:
    hax_voice: The Mole. Nightshade sent the threat database to Montana. You put him down before he chose, and we handed him over.
- m08_completed:
    hax_voice: The Mole. Nightshade, fifteen years one of ours, sent the threat database to Montana. He's in custody.
- else:
    hax_voice: Nightshade, fifteen years one of ours, sent the threat database to Montana. He's in custody and saying nothing.
}
// Row 107: Netherton's visit, on an arrest that wasn't a knock-out. Stage 8
// ruling 10 (VT 1): not on never played, where HaX's card says "saying nothing".
{ m08_completed and m08_nightshade_arrested and not m08_nightshade_ko_before_fate:
    Director Magnus Netherton: He said you'd know where to find him. He meant the door.
}
{ shorten:
    hax_voice: The rest are files you can read on the plane.
}
-> last_two

=== last_two ===
// The two names: HaX doesn't read them (row 100).
Narrator: The last two cards have a photograph each and nothing written under them. HaX stops in front of them.
// R3 I-5: one player beat in the long run to the first choice.
+ [Who are the last two?]
-
Director Magnus Netherton: I will read those two myself. Later.
-> questions

=== the_suspect ===
// Core, beat 6: the suspect, without the name (one line).
Director Magnus Netherton: ENTROPY's planner. They call him the Architect. We have a suspect. I will not say the name in this room until we can prove it.
// Beat 7: the stakes, HaX, fact first (two lines; the "they're guessing" aside is a topic).
hax_voice: Whatever the Publication is, he's building it from that database. Every weakness we've ever catalogued.
hax_voice: One entry, for scale. A flaw in the infusion pumps of a hundred and forty hospitals. Analysis says hundreds dead in the first month if the cells get it.
// C-2: Austin uncovered = a finished m07 whose team didn't go to Austin
// (fracture, meltdown, or no tasking). The redirect also reads trojan_horse.
{ m07_completed and m07_team_assignment != "trojan_horse":
    hax_voice: Day eleven. Eleven counties.
}
-> the_team

// Topic: what the player knows of the Architect.
=== architect_topic ===
Narrator: Above the cards, pinned on its own, the signature from the order, blown up: -- A.
Director Magnus Netherton: ENTROPY's planner. Every card on this wall has his initial on it somewhere.
{ m06_architect_identity_found:
    hax_voice: You heard me say it after HashChain. I called it Satoshi's guess.
}
-> questions

=== questions ===
// The question hub, reached from the answer menu. Each topic once; "That's enough." goes back.
+ { not asked_publication } [What's the Publication?]
    ~ asked_publication = true
    hax_voice: We don't know. That's what tonight is for.
    Director Magnus Netherton: He chose the word. Whatever it is, he means everyone to read it.
    -> questions
+ { not asked_schedule } [Schedule attached. Of what?]
    ~ asked_schedule = true
    Director Magnus Netherton: Destruction. Series numbers from the archive's catalogue, and nothing else.
    hax_voice: Every box on that list is ash by the time the team lands. Be in the building first.
    -> questions
+ { not asked_numbers } [How sure are those numbers?]
    ~ asked_numbers = true
    hax_voice: They're guessing. I'd like to find out they guessed high.
    -> questions
+ { not asked_courier } [How did we catch the courier?]
    ~ asked_courier = true
    -> courier_topic
+ { m08_completed and not asked_helena } [Why Helena first?]
    ~ asked_helena = true
    -> helena_topic
+ { not asked_architect } [What do we know about the Architect?]
    ~ asked_architect = true
    -> architect_topic
+ { not asked_wall } [Walk me through the wall.]
    ~ asked_wall = true
    -> the_wall
+ { not asked_team } [Tell me about the team.]
    ~ asked_team = true
    -> team_topic
+ { not asked_cracker } [What's the cracker for?]
    ~ asked_cracker = true
    -> cracker_topic
+ { not asked_leave } [Why was my leave cut short?]
    ~ asked_leave = true
    -> leave_topic
+ { not asked_directly } [When do we go at the Architect directly?]
    ~ asked_directly = true
    hax_voice: Somebody always asks me that. This time it's now.
    -> questions
+ [That's enough.]
    -> the_answer

// Topic: the rest of the team and the cracker (lines fixed from SE §3).
=== team_topic ===
Director Magnus Netherton: Quintero leads on the ground. Kowalczyk breaches. Malhotra runs comms. Arakawa talks to the Americans.
// C-7: Malhotra's hidden re-vetting (m10) shows nothing here. He asks, is
// refused, and drops it at once, keen to be seen to be useful.
Officer Dev Malhotra: If something goes wrong in there, I'd like to hear it go wrong.
hax_voice: I run 0x00.
Officer Dev Malhotra: Of course. I'll keep the spare channel warm.
Officer Kenji Arakawa: I've asked Helena PD to keep their cars off that side of town tonight. Nobody asked who for. Nobody will.
-> questions

// Topic: what the cracker is for.
=== cracker_topic ===
hax_voice: That saves an hour on every keypad tonight.
Agent 0x5E 'Lantern': That's the idea. We are short of time tonight.
-> questions

=== the_team ===
// Core, beats 9-10: the one objection, then the cracker.
Agent 0x2D 'Anchor': One agent, no cover, in a building that's burning paper. If it goes wrong, I go into Montana a day late and one short.
Agent 0x2D 'Anchor': Orders like that don't get read by accident, Director. Someone wanted us to see it.
// Stage 8 ruling 11 (VT 2): no "again"; m10's "Twice now" counts this as the first.
Director Magnus Netherton: Then we go in knowing that. Noted, Agent Quintero.
// Beat 10: the cracker. Her one double-edged line is this one.
Agent 0x5E 'Lantern': Take this PIN cracker. Stores froze everything Nightshade ever signed for. This one's mine. Never been through stores, never been near him.
-> the_answer

=== the_answer ===
// Beat 11: the player's one answer to the team (MC §4.7). Paid back by HaX
// when the Recruiter names Kowalczyk, or at the Harwick & Lowe sheet.
// The question hub is one optional pick here, so the default path never clicks "Let's go".
+ { not asked_more } [Before I answer, a few questions.]
    ~ asked_more = true
    -> questions
+ [Quintero's right. Send me anyway.]
    #set_global:raid_team_answer:quintero
    Agent 0x2D 'Anchor': Then don't make me right.
    -> close
+ [Thank you. For the cracker.]
    #set_global:raid_team_answer:kowalczyk
    Agent 0x5E 'Lantern': Thank me when you're back. Bring it with you.
    -> close
+ [Say nothing.]
    You: ...
    -> close

=== close ===
// The debrief and HaX's card say "one of my four agents", and Kowalczyk's name
// matters later, so the four are named once on every path (team_topic or here).
{ not asked_team:
    Director Magnus Netherton: Quintero leads on the ground. Kowalczyk breaches. Malhotra runs comms. Arakawa talks to the Americans.
}
// Beat 12 (fixed).
Director Magnus Netherton: The plane leaves in ninety minutes. The team follows tonight. Bring me a name I can say in court.
hax_voice: Line's open from wheels down.
#exit_conversation
-> DONE
