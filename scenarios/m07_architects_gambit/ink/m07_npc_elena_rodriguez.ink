// ===========================================
// m07 "The Architect's Gambit" -- Elena Rodriguez
// Critical Mass electrical engineer. Server Room.
//
// The only sympathy in this mission. She joined because the grid is fragile
// and nobody would listen. She was told six hours of darkness, a hospital
// carve-out, nobody hurt. Mercer showed her numbers. They were not the real
// numbers, and she has now seen the real ones.
//
// She carries two things:
//   1. The revision intel -- she was copied on the cross-cell coordination
//      summaries and read the Trojan Horse vendor manifest. Sets
//      projection_revised. Redundant with VM flag 1 (NFS traffic), which is
//      the same document.
//   2. The SCADA control room password, and the rule for the cable vault
//      keypad (PASS 5 alignment r1, regression m-8: the rule, not the digits,
//      so the ATS-1 plate is still read). Both redundant elsewhere. Nothing is
//      gated on her.
//
// Outcomes: elena_outcome = "turned" | "fled" | "ko". KO is engine-side.
// ===========================================

// PASS 5 alignment r2 (m9): the unused EXTERNAL player_name() is gone.

// Synced from globalVariables by the engine at call-open
VAR elena_outcome = ""
VAR elena_ko = false
VAR projection_revised = false
VAR team_assignment = ""
VAR team_assigned = false
VAR team_redirected = false
VAR redirect_window_closed = false
VAR found_coordination_traffic = false
VAR casualty_projection_found = false
VAR scada_password_found = false
VAR elena_met = false
VAR hollis_resolved = ""

// Local conversation state
VAR asked_who = false
VAR asked_told = false
VAR asked_why = false
VAR asked_stayed = false
VAR asked_mercer = false
VAR revision_heard = false
VAR gave_keys = false
// Phase 4 dialogue C1 (D7-24): the player told her the brief said ninety.
VAR told_ninety = false
// Phase 4 dialogue C1 (D7-37): set on every return from inside a conversation
// and on the exits, so the re-entry line plays only on a re-talk (Hollis's pattern).
VAR hub_quiet = false
VAR asked_vault = false
// Blind A m4: the reminder goes once both doors it answers have been reached.
VAR scada_door_reached = false
VAR vault_entered = false
// RC 23 Dec (F3): Mercer's fate, synced. Once he is settled she must not speak as if
// he waits at the console. A Restart clears a "ko" fate, so these are read live.
VAR mercer_fate = ""
VAR mercer_ko = false
VAR mercer_left = false
// Local: the player has told her what happened to him (she does not see who walks out).
VAR fate_told = false
// Synced: the abort is in (RC F3, so "Help me stop it" is not offered after it).
VAR grid_saved = false
VAR countdown_expired = false
// Local (R1): the player has told her the abort is in. Once grid_saved, no line of hers
// treats the hospitals as at risk, told or not; this only decides whether she has reacted.
VAR told_stopped = false

=== function mercer_settled() ===
~ return mercer_ko or mercer_fate != "" or mercer_left

=== start ===
{elena_ko:
    -> already_down
}
{elena_outcome == "ko":
    -> already_down
}
{elena_outcome == "fled":
    -> already_gone
}
{elena_outcome == "turned":
    -> post_turn_hub
}
// A reload restores her local flags and the synced elena_met, then restarts here.
// Resume at the hub (her asked_ flags keep the topics already covered) instead of
// replaying the intro; hub_quiet false gives the re-entry line.
{elena_met:
    ~ hub_quiet = false
    -> hub
}
-> opening

// ===========================================
// FIRST CONTACT
// ===========================================

=== opening ===
// PASS 2 (lesson 44): the task completes on meeting her, not on the exit line.
// PASS 4 (design review fix 3): elena_met lets the debrief and credits tell
// "met and left at the rack" from "never spoken to".
#complete_task:question_elena
#set_global:elena_met:true
Narrator: She is kneeling at the SCADA backup rack, a laptop on one knee and a flashlight in her teeth. She sees you, and does not get up.

// R1: after the abort she still does not know, but nothing she says may put the
// hospitals at risk, so the rack and the clock are not mentioned.
// RC m1: once Mercer is settled he can't be told anything, so she drops that line.
{
- grid_saved:
    Elena Rodriguez: You're either one of his or you're law.
- mercer_settled():
    Elena Rodriguez: You're either one of his or you're law.

    Elena Rodriguez: Either way, let me finish this rack first.
- else:
    Elena Rodriguez: If you're one of his, you can tell him it isn't working and I'm not stopping.

    Elena Rodriguez: If you're not one of his, you're law. Either way, let me finish this rack first.
}

+ {grid_saved} [It's stopped. The abort's in.]
    -> stopped_news -> back

+ {not grid_saved} [Finish what, exactly?]
    Elena Rodriguez: The load-shed tables. He rewrote them. I'm trying to put back the ones that keep the hospitals on the priority list.
    Elena Rodriguez: Forty minutes I've been at it. It's read-only. Of course it is.
    -> back

+ {not grid_saved} [SAFETYNET. Hands where I can see them.]
    Elena Rodriguez: There. Now what? You've got as little time as I have, and you're spending it on me. #delivery: unimpressed, dry
    -> back

+ [You're Elena Rodriguez. Critical Mass.]
    Elena Rodriguez: You've read a file about me.
    Elena Rodriguez: Then you know what I did. You don't know what I was told. Nobody asks that.
    ~ asked_who = true
    -> back

// ===========================================
// HUB
// ===========================================

// Phase 4 dialogue C1 (D7-37): every in-conversation return comes through here.
=== back ===
~ hub_quiet = true
-> hub

=== hub ===
// A re-talk re-enters this knot (the owner of the saved choice), so the
// re-entry line lives here. hub_quiet is false only on a re-talk.
{not hub_quiet:
    // R1: the tables line is only true while the sequence can still run.
    {grid_saved:
        Elena Rodriguez: What else?
    - else:
        Elena Rodriguez: {&Ask. I can listen and type.|I haven't moved. Neither have the tables.}
    }
}
~ hub_quiet = false
+ {grid_saved and not told_stopped} [It's stopped. The abort's in.]
    -> stopped_news -> back

+ {not asked_told} [What were you told this was?]
    -> q_told

+ {not asked_why} [Why does an engineer end up working for ENTROPY?]
    -> q_why

// R1: after the abort nothing is coming, and her answer is about saving the hospitals.
+ {not asked_stayed and not grid_saved} [You know what's coming. Why are you still in the building?]
    -> q_stayed

// RC F3: once Mercer is settled the player can tell her; one of these shows.
+ {mercer_settled() and not fate_told and mercer_ko} [Mercer's on the floor in the control room. Out cold.]
    -> tell_fate -> back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "ko"} [Mercer came at me in the control room.]
    -> tell_fate -> back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "arrested"} [The police have Mercer.]
    -> tell_fate -> back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "escaped"} [I let Mercer walk out.]
    -> tell_fate -> back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "" and mercer_left} [Mercer's gone. He walked off the console.]
    -> tell_fate -> back

// RC F3: after the news, if he is settled, so she never talks past it.
+ {not asked_mercer and (fate_told or not mercer_settled())} [Tell me about Mercer.]
    -> q_mercer

// PASS 5 alignment r1 (M2): the player no longer names Austin out of nowhere.
// They ask about the other operations; she is the one who picks out Austin.
+ {asked_told and not revision_heard} [The other three operations tonight. What were you told about them?]
    -> lever_briefing

+ {casualty_projection_found and not revision_heard} [I've read the casualty projection. His signature's on it.]
    -> lever_projection

// RC F3: once the abort is in there is nothing left to stop; the player asks for the
// rest instead, so the turn (and her sheet, keys and vault rule) stays reachable.
// R1: after the abort, once she has been told (the choice above), so the news is said once.
+ {revision_heard and elena_outcome == "" and (not grid_saved or told_stopped)} [{grid_saved:Now tell me everything you know.|Help me stop it. You know this system and I don't.}]
    -> turn_offer

// RC F3: the player who has been through the north door no longer asks for it.
+ {revision_heard and elena_outcome == ""} [{scada_door_reached:You built this. Tell me what you know or I take it out of you.|You built this. Give me the control room or I take it out of you.}]
    -> pressure_break

+ [I need to keep moving.]
    Elena Rodriguez: Yes. You do.
    #exit_conversation
    -> back

=== q_told ===
~ asked_told = true

Elena Rodriguez: Six hours, one region, ten at night to four in the morning. The plan I signed was for a Sunday in September, when nobody needs heating.

Elena Rodriguez: They moved it to December. It's below freezing out there.

Elena Rodriguez: Hospitals, dialysis, water treatment: I asked about each one by name, and was shown all three marked exempt.

Elena Rodriguez: Six hours is long enough that the committee that's ignored this grid for eleven years has to read about it. Nobody hurt.

Elena Rodriguez: That was the plan I agreed to. I have the version I signed off. It's on that laptop.

-> back

=== q_why ===
~ asked_why = true

Elena Rodriguez: Because the grid really is that fragile. That part was never a lie. It's the part nobody wants to hear.

Elena Rodriguez: I wrote a cascade study in 2019. Twenty-three transformers. If the spares were gone, eighteen months to build replacements.

Elena Rodriguez: There are spares now, three states away. Four to seven days to move them. In December, that's long enough.

Elena Rodriguez: I sent it to the operator, the regulator and a congressional committee. One of them acknowledged receipt.

Elena Rodriguez: Then somebody read it properly. Asked me about page forty. Nobody had ever asked me about page forty.

Elena Rodriguez: That's how they get people like me. You'd think it was money.

-> back

=== q_stayed ===
~ asked_stayed = true

Elena Rodriguez: Where would I go? There isn't a version of tonight where I'm not part of it.

Elena Rodriguez: I could be out of the parking lot in four minutes. I'd still have written the sequencing.

Elena Rodriguez: And there's a small chance. The load-shed tables decide who stays on. Get them back, and the hospitals stay lit whatever else goes.

Elena Rodriguez: It's a thin plan. The other one is driving home and feeling sorry.

-> back

=== q_mercer ===
~ asked_mercer = true

Elena Rodriguez: James Mercer. My professor's professor. Twenty years at the Department of Energy, until he said out loud what everyone said in the corridor.

Elena Rodriguez: He's the most convincing man I've ever met. I think he believed it first, and then he sold it to me.

// RC F3: where he is only while that is news. Settled, she has just been told.
{
- mercer_settled():
    // nothing: the tell_fate reply has already answered where he is
- scada_door_reached:
    Elena Rodriguez: You've seen him, then. He won't come out to me. He'd have to look at somebody who believed him.
- else:
    Elena Rodriguez: He's in the control room, through the north door. He won't come out. He'd have to look at somebody who believed him.
}

// MS2 routes (23 Dec): once she has told the player about the revision she sets no terms.
{not scada_password_found and elena_outcome == "" and not scada_door_reached and not revision_heard:
    Elena Rodriguez: I have the door code. You get it when you've seen what he signed.
}

-> back

// ===========================================
// THE REVISION -- two ways in, same document
// ===========================================

=== lever_briefing ===
// After the abort she has already stopped, so the beat is cut.
{not told_stopped:
    Narrator: She stops working. For the first time, both her hands are still.
}

Elena Rodriguez: Told? Nothing. I was copied on their schedule. What were you told about Austin?

// Blind run A fixes (m3): names the source the player carries (the threat desk
// summary in the start kit), so a player who skipped the Trojan Horse brief isn't guessing.
+ [The desk summary says ninety days dormant. No deaths projected.]
    ~ told_ninety = true
    -> revision_beat
+ [Why Austin?]
    -> revision_beat

=== lever_projection ===
Narrator: You hold out the projection. She reads all of it, standing.

Elena Rodriguez: My schedule had a hospital carve-out on page one.

Elena Rodriguez: Same document. Carve-out removed, signature added. He didn't argue with me. He gave me a different copy.

Elena Rodriguez: There's something else you need to see. Austin.

-> revision_beat

=== revision_beat ===
~ revision_heard = true
#set_global:projection_revised:true

Elena Rodriguez: I got the coordination summaries. All four cells, one schedule, so we didn't step on each other.

Elena Rodriguez: I read the Austin row because it was the boring one.

// Phase 4 dialogue C1 (D7-24): she knows about "ninety" only if told; the
// manifest line names no name, so it doesn't promise one.
Elena Rodriguez: The dormancy field says T plus nine. Nine days. {told_ninety: Same table your ninety came out of, one column over.|The column next to it says ninety. That's the one somebody wanted read.}

Elena Rodriguez: And I read the vendor manifest. Over a third of the entries are prefixed EHR or CAD.

+ [Assume I don't know what those prefixes mean.]
    Elena Rodriguez: Electronic health records. And computer-aided dispatch.
    -> revision_dispatch
+ [Dispatch. As in 911 call routing.]
    Elena Rodriguez: Yes. Where every nine-one-one call goes first.
    -> revision_dispatch

=== revision_dispatch ===
Elena Rodriguez: Those vendors hold the signing keys for the systems that decide whether an ambulance comes, and where, and how fast.

Elena Rodriguez: Whoever wrote your brief didn't have the manifest, or was handed it by somebody who wanted it to look harmless.

Elena Rodriguez: I spent six months telling myself I was the one operation where nobody dies. I wasn't even the worst one on the page.

{found_coordination_traffic:
    Elena Rodriguez: You've already had the relay recover their schedule, haven't you. Good. I'd rather not be your only source.
- else:
    Elena Rodriguez: It's on the backup server, on a share nobody locked down. Read it yourself. Don't take it from me.
}

// PASS 5 alignment r2 (m8): a team already in Austin was not sent on the
// brief's numbers, and nobody needs her sympathy for it.
{team_assigned and team_assignment != "trojan_horse" and not redirect_window_closed:
    Elena Rodriguez: If you've already sent people somewhere tonight, you sent them on those numbers.
}
{team_assigned and team_assignment != "trojan_horse" and redirect_window_closed:
    Elena Rodriguez: You've already sent them, haven't you. I'm sorry. I should have said something months ago.
}
{team_assignment == "trojan_horse":
    Elena Rodriguez: If your people are in Austin, they're in the right place. Tell them about dispatch.
}

-> back

// ===========================================
// OUTCOME: TURNED
// ===========================================

=== turn_offer ===
Elena Rodriguez: You know what you're asking. Help you, and there's no version of my life after this that isn't a courtroom.

+ [I'm not going to pretend otherwise. There isn't.]
    Elena Rodriguez: No. There isn't. Thank you for not making it sound like a deal.
    -> turn_yes
// PASS 5 alignment r1 (regression m-6): only once she has told you about page forty.
+ {asked_why} [Then do it for the reason you wrote page forty.]
    Elena Rodriguez: That's a cheap thing to say to me.
    Elena Rodriguez: It's also the only true thing anyone's said in this building tonight.
    -> turn_yes
+ [Nine days. Dispatch systems. Decide.]
    Narrator: She does not answer for a long moment. Then she closes the laptop and stands up.
    -> turn_yes

=== turn_yes ===
~ elena_outcome = "turned"
// PASS 2 (lesson 3): tags above the lines, so an early close still records them.
#set_global:elena_outcome:turned
#set_global:scada_password_found:true
~ gave_keys = true

Narrator: She flattens a folded worksheet against the rack.

// RC F3: the same sheet and globals in every state; the words follow whether the player
// has already been through the north door, and what she knows of Mercer.
{not scada_door_reached:
    #give_item:notes:scada_door_code
    Elena Rodriguez: Control room door: CascadeWindow19, capitals exactly as I've written them. He's too vain to change it twice.

    Elena Rodriguez: He'll be at the master console. He won't be armed. He'll want to explain.
- else:
    #give_item:notes:scada_door_code
    Elena Rodriguez: You've been through his door already. Take the sheet anyway.
    {mercer_settled() and not fate_told:
        Elena Rodriguez: What happened to him in there?
    }
}

-> post_turn_back

// Phase 4 dialogue C1 (D7-37): the same re-entry pattern as the hub.
=== post_turn_back ===
~ hub_quiet = true
-> post_turn_hub

=== post_turn_hub ===
{not hub_quiet:
    // R1: no lock left to work round once the abort is in.
    {grid_saved:
        Elena Rodriguez: What else?
    - else:
        Elena Rodriguez: {&I'm working round the read-only lock. Slowly.|What else?}
    }
}
~ hub_quiet = false
// R1: the abort can land after the turn, between talks.
+ {grid_saved and not told_stopped} [It's stopped. The abort's in.]
    -> stopped_news -> post_turn_back

// PASS 2: was gated on "not gave_keys", which was always true by here, so
// the repeat could never be offered.
+ {not scada_door_reached} [Give me the control room door again.]
    Elena Rodriguez: CascadeWindow19, capitals as written.
    -> post_turn_back

+ {not asked_vault} [What else is down there?]
    ~ asked_vault = true
    {hollis_resolved == "talked":
        Elena Rodriguez: If Ray told you about the switch plate, that's the way into the vault.
    - else:
        Elena Rodriguez: Mercer's tech reset the vault keypad after my survey. The plant log's out of date.
        Elena Rodriguez: The new code is the last four of the serial on the transfer switch plate.
    }
    Elena Rodriguez: The trunk runs are down there. That's where they wired in the hardware.
    -> post_turn_back

+ {asked_vault and not vault_entered and hollis_resolved != "talked"} [Give me the vault code again.]
    Elena Rodriguez: The vault code is the last four of the serial on the transfer switch plate.
    -> post_turn_back

// RC F3: once Mercer is settled the player can tell her; one of these shows.
+ {mercer_settled() and not fate_told and mercer_ko} [Mercer's on the floor in the control room. Out cold.]
    -> tell_fate -> post_turn_back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "ko"} [Mercer came at me in the control room.]
    -> tell_fate -> post_turn_back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "arrested"} [The police have Mercer.]
    -> tell_fate -> post_turn_back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "escaped"} [I let Mercer walk out.]
    -> tell_fate -> post_turn_back
+ {mercer_settled() and not fate_told and not mercer_ko and mercer_fate == "" and mercer_left} [Mercer's gone. He walked off the console.]
    -> tell_fate -> post_turn_back

// RC F3: only while he is still there to be spoken to.
+ {not mercer_settled()} [What do I say to him?]
    Elena Rodriguez: Nothing that sounds like a negotiation. He's better at those than you are.
    Elena Rodriguez: Ask him what the carve-out page says. He'll answer. Then you'll both know he kept the deaths off my copy.
    -> post_turn_back

+ [What happens to you after tonight?]
    Elena Rodriguez: I tell somebody with a recorder everything I know, for as long as they want. Then I go where they put me.
    Elena Rodriguez: Don't call it brave. It's the one thing left I don't have to lie about.
    -> post_turn_back

// R1: both exits are about the tables, so after the abort the hub's plain exit stands in.
+ {not grid_saved} [Stay on the load-shed tables. Keep the hospitals lit.]
    Elena Rodriguez: That was the plan anyway. It helps, being told.
    Narrator: She is back on the floor beside the rack before you reach the door.
    #exit_conversation
    -> post_turn_back

+ {not grid_saved} [Go. Get out of the building.]
    Elena Rodriguez: I'll go when the tables are back. Not before.
    #exit_conversation
    -> post_turn_back

+ {grid_saved} [I need to keep moving.]
    Elena Rodriguez: Yes. You do.
    #exit_conversation
    -> post_turn_back

// ===========================================
// OUTCOME: FLED
// ===========================================

=== pressure_break ===
Narrator: She is on her feet before you finish, back against the rack.

Elena Rodriguez: No. No, you don't get to do that. Not you as well.

Elena Rodriguez: That's what he did. Put a number in front of me and told me what I owed. You've just done it with a different number.

+ [That wasn't a threat. Sit down.]
    -> pressure_recover
+ [I don't have time to be gentle with you.]
    -> flee
+ [(Say nothing.)]
    Narrator: The silence goes on a beat too long, and she reads it.
    -> flee

=== pressure_recover ===
Elena Rodriguez: Yes, it was. You just didn't mean it.

Narrator: She stays standing, but her shoulders come down a fraction.

Elena Rodriguez: Ask me again. Properly. If I say no, you leave me at this rack.

// R1: the news once, with her reaction, then the turn.
+ {grid_saved and not told_stopped} [It's stopped. The abort's in. Now tell me everything you know.]
    -> stopped_news -> turn_offer
+ {grid_saved and told_stopped} [Now tell me everything you know.]
    -> turn_offer
+ {not grid_saved} [Help me stop it. You know this system and I don't.]
    -> turn_offer
+ [Then stay at the rack. I'll do the rest.]
    ~ elena_outcome = "turned"
    #set_global:elena_outcome:turned
    #set_global:scada_password_found:true
    ~ gave_keys = true
    #give_item:notes:scada_door_code
    // RC F3: as in turn_yes, the code is not news to a player who has been through the door.
    {scada_door_reached:
        Elena Rodriguez: You've been through his door already. Take the sheet anyway.
    - else:
        Elena Rodriguez: Control room door is CascadeWindow19, capitals as written.
    }
    // R1: as in turn_yes, she asks after Mercer if he is settled and she has not been told.
    {scada_door_reached and mercer_settled() and not fate_told:
        Elena Rodriguez: What happened to him in there?
    - else:
        Elena Rodriguez: That's everything I have. Go.
    }
    -> post_turn_back

=== flee ===
~ elena_outcome = "fled"
// PASS 2: #hostile removed -- she runs, she does not attack. The scenario
// hides her on elena_outcome == "fled".
#set_global:elena_outcome:fled

Narrator: She goes sideways along the rack row, fast. She has walked this room in the dark a hundred times.

// R1: after the abort the tables no longer matter.
{not grid_saved:
    Elena Rodriguez: The tables are still read-only. Somebody has to fix that and it isn't going to be you.
}

Narrator: The service door swings. The stairwell is empty both ways.

#exit_conversation
-> already_gone

// ===========================================
// RC F3: MERCER'S FATE, AS THE PLAYER TELLS IT
// ===========================================

// She learns it only from the player. She kneels at the rack with her back to the north
// door, so she hears anyone who walks out past her (arrested, escaped, left) but does not
// see who; a KO or a fight inside the control room she cannot hear. A tunnel, so each hub
// keeps its own return.
=== tell_fate ===
~ fate_told = true
{
- mercer_ko:
    Elena Rodriguez: He's fifty-eight. I hope you didn't have to.
- mercer_fate == "ko":
    Elena Rodriguez: He came at you? Then he's run out of arguments.
- mercer_fate == "arrested":
    Elena Rodriguez: Good. I heard them go past. He'll lecture them all the way to the car.
- mercer_fate == "escaped":
    Elena Rodriguez: You let him walk. I heard him go past. He'll be in a car before the police reach the gate.
- else:
    Elena Rodriguez: Then that was him on the stairs. He knows every way out of this place.
}
->->

// ===========================================
// R1: THE ABORT, AS THE PLAYER TELLS IT
// ===========================================

// A tunnel from the opening, the hub, post_turn_hub and pressure_recover.
=== stopped_news ===
~ told_stopped = true
Narrator: She breathes out, slowly.
{countdown_expired:
    Elena Rodriguez: Then the rest of it stays on.
- else:
    Elena Rodriguez: Then the hospitals stay on.
}
->->

// ===========================================
// RE-ENTRY GUARDS
// ===========================================

=== already_gone ===
// R1: after the abort the half-done tables are not news.
{grid_saved:
    Narrator: Her laptop lies by the backup rack, screen dark.
- else:
    Narrator: Her laptop lies by the backup rack, screen dark. The load-shed tables are half done.
}

+ [Leave her laptop where it is.]
    {not grid_saved:
        Narrator: The half-finished tables stay as she left them.
    }
    #exit_conversation
    -> already_gone

=== already_down ===
{grid_saved:
    Narrator: She is face down beside the backup rack, breathing.
- else:
    Narrator: She is face down beside the backup rack, breathing. On the laptop by her hand, a hospital priority column, half put back.
}

+ [Leave her.]
    #exit_conversation
    -> already_down
