// ================================================
// Mission 8: The Mole
// Director Magnus Netherton -- the briefing. The familiar SAFETYNET director
// from m07, now hunting the leak that burned his own agent.
// Speaker: Director Magnus Netherton
// Entry knot: start   Completes: brief_with_netherton
// Lets the player clone his all-zones keycard once the three suspects have
// been interviewed (PASS 4). Lets the player form and state a theory.
// PASS 2: the task completes at the top of the first meeting (lesson 44; it
// used to complete only on the last line, and aim 0 gates everything). The
// conversation never reaches DONE (lesson 21): exits return to the hub, and a
// re-talk opens on return_visit instead of replaying the intro.
// ================================================

VAR player_name = "Agent 0x00"
VAR mole_identified = false // Synced scenario global: set here on a correct naming, or by the flag-4 fallback mappings
VAR suspect_theory = ""
VAR asked_vector = false
VAR asked_phantom = false
VAR asked_nightshade = false
VAR asked_why_me = false
VAR asked_rules = false
VAR met = false
VAR told_name = false
VAR brief_taken = false // Synced scenario global: Netherton's brief is done; also set by his npc_ko mapping
// PASS 3 (P6): the door-audit check. Globals synced in from the scenario.
VAR suite_code = ""
// PASS 3 (playtest B-F1): set by a pickup mapping when the keycard actually
// reaches the inventory, so a give lost to a force-closed conversation is
// re-offered.
VAR netherton_card_taken = false
VAR found_badge_audit = false
VAR found_timeline = false
VAR found_access_logs_hint = false
VAR vector_audit_confirmed = false
VAR nightshade_audit_confirmed = false
VAR vector_ko = false
VAR nightshade_ko = false
VAR named_on_evidence = false
VAR heard_reading = false // Synced scenario global: he has read the door against the minute (the payoff of the naming)
VAR audit_misread = false
VAR audit_closed = false
VAR suite_code_found = false
VAR found_nightshade_profile = false // Synced scenario global: Okafor's evaluation picked up from the safe
// PASS 4 (fixes 1 and 2): the card waits for the three interviews, then he lets
// the player clone it. netherton_card_taken is set by the card_cloned mapping
// (and by picking up his card after a KO); badge_cloned by the printer route.
VAR vector_interviewed = false
VAR phantom_interviewed = false
VAR nightshade_interviewed = false
VAR phantom_ko = false
VAR badge_cloned = false
// Local to this NPC (persisted with his ink state, commit 1de257bb).
VAR audit_reply = 0
VAR nightshade_instinct_first = false // R2 slice 2 (m4): synced scenario global; the first call was the face
VAR access_offered = false
// The sign-off has been shown once. A reopen at its choice goes to the hub, not a replay.
VAR clone_signed_off = false
// PASS 5 (alignment B1, Option B): the box gives a terminal and the open and close
// times, not a name. Naming is required and comes through the door-audit check here. Synced
// scenario globals:
VAR found_access_logs = false // set by the flag-4 mappings: the box's terminal and open/close times
VAR named_before_box = false // named on the audit before flag 4 (credits, debrief)
VAR named_by_director = false // Synced scenario global: two wrong names after flag 4: he reads it himself
VAR nightshade_tipped_off = false // Synced scenario global: two wrong names before flag 4: he takes it over, and it gets noticed
// PASS 5 (alignment C2, J5, N6): the warning at the first wrong name (read by
// HaX's ladder), and the relay line after the whole chain is in.
VAR audit_warned = false // Synced scenario global: he has warned the player once
VAR all_flags_submitted = false // Synced scenario global
VAR server_room_entered = false // Synced scenario global (m08 PX fix 1, M2): the clone sign-off is skipped once the card has been used
// Design C1 (D1): a lab-door witness punched and left standing won't talk, so
// can't confirm his row. Synced scenario globals.
VAR vector_hostile = false
VAR nightshade_hostile = false
// Design C2 (N1): Phantom punched and left standing counts as seen too.
VAR phantom_hostile = false
// Design C2 (N2): the first tip-off's cause; set here only if nobody has tipped him off yet.
VAR tipoff_source = "" // Synced scenario global (design C2, N2): the first tip-off's cause
// Phase 4 dialogue C1 (D8-2): the m03/m07 quiet flag. Every return from inside
// the conversation and every exit comes through back, so the hub's re-entry
// line (the old return_visit) plays only on a re-talk: a reopen lands on hub.
VAR hub_quiet = false
// Case board (slice 3): the server's record of the reports, synced in as the eh_lodge handler's are.
VAR deduction_closed = false
VAR deduction_wrong_calls = 0
VAR deduction_outcome_agent_vector = ""
VAR deduction_outcome_agent_phantom = ""
VAR deduction_outcome_agent_nightshade = ""

=== start ===
{ met: -> hub }
#complete_task:brief_with_netherton
~ brief_taken = true
Narrator: The Director's office, blinds drawn against the night. Netherton stands at the window, his back to the door. He does not turn round.

Director Magnus Netherton: Agent. Nine days ago I sent you to Portland.

Director Magnus Netherton: What I did not tell you, because I did not yet know it, is that ENTROPY had your name before I signed the order.

Director Magnus Netherton: They did not out-think us at Portland. They were handed the board: your assignment, your timing, your identity on the ground.
Director Magnus Netherton: Two of ours are dead at the sites the team could not reach.

Director Magnus Netherton: I have run field operations for five years. I have never had to say the next sentence.
+ [Say it, sir.]
    Director Magnus Netherton: There is a mole in SAFETYNET. I am reasonably certain they are within a hundred metres of where you are standing.
    Director Magnus Netherton: This is the inquiry file. What you find on the three suspects goes in it. When it gives you a name, bring the name to me. #give_item:case-file:m08_leak_inquiry
    Director Magnus Netherton: Ask me what you need. Then go and prove something.
    // Engine robustness audit (m01-m08): set after the opening lines, not before them, so an
    // Esc and a reload mid-opening replay it instead of losing it.
    ~ met = true
    -> back

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
{ not hub_quiet:
    { found_access_logs and not mole_identified and not audit_closed:
        Director Magnus Netherton: {You've been in the logs. Now read me the door.|The door, Agent. Read it to me when you can.}
    - else:
        Director Magnus Netherton: {&Agent. What do you need?|Agent. Go on.}
    }
}
~ hub_quiet = false
+ { not asked_why_me } [Why me, sir? I'm the one they compromised.]
    ~ asked_why_me = true
    Director Magnus Netherton: Precisely because they compromised you. Yours was the name they were selling. You are the one person in this building I can clear without a log.
    Director Magnus Netherton: You are also, forgive me, angry. I have found that useful before. Do not let it choose the suspect for you.
    -> back
+ { not asked_vector } [Tell me about Vector.]
    ~ asked_vector = true
    Director Magnus Netherton: Agent 0x23. Intelligence analyst, signals and cryptography, on the operations floor. Brilliant, friendless, keeps hours that make the roster clerk nervous.
    Director Magnus Netherton: He carries a crypto annex badge and keeps a locked screen, and he has never once explained either. I should like to know why.
    -> back
+ { not asked_phantom } [Tell me about Phantom.]
    ~ asked_phantom = true
    Director Magnus Netherton: Agent 0x88. Field coordinator, in intelligence analysis, north of the operations floor. Charming, connected, and lately asking questions that are not his to ask.
    Director Magnus Netherton: He has unlogged absences I cannot account for. Either he is running his own errand, or he is running the enemy's.
    -> back
+ { not asked_nightshade } [Tell me about Nightshade.]
    ~ asked_nightshade = true
    Director Magnus Netherton: Agent 0x47. Cryptographic-hardware analyst, in the Crypto Lab. Planning access, like the other two. He taught your intake.
    Director Magnus Netherton: He has stood beside me at most of your briefings. He helps write the plans ENTROPY seemed to be reading.
    // Route guard (23 Dec): once he is named, Netherton no longer speaks of it as an "if".
    { mole_identified:
        Director Magnus Netherton: It was him. I stood beside him for years and noticed nothing.
    - else:
        Director Magnus Netherton: If it is him, I have stood beside him for years and noticed nothing. I do not enjoy that thought.
    }
    -> back
+ { not asked_rules } [What are the rules of engagement, sir?]
    ~ asked_rules = true
    Director Magnus Netherton: Quiet. The instant the mole knows the net is out, they burn their access and walk. We lose the thread to The Architect with them.
    Director Magnus Netherton: Interview all three as if none of them is guilty. Get onto our own systems and bring me proof I can act on.
    Director Magnus Netherton: And Agent. If you are certain before you are sure, come and tell me the name.
    Director Magnus Netherton: I would rather talk you out of a mistake than read about it.
    -> back
+ { not netherton_card_taken and not badge_cloned and not access_offered } [I'll need access.] -> access_request
// Blind m08 M1: once the three interviews are done the clone is offered at once,
// without the "I'll need access" step (clone_card sets access_offered itself).
+ { (access_offered or (interviews_done() and not badge_cloned)) and not netherton_card_taken } [Step up beside him and let the cloner read his keycard.] -> clone_card
+ { interviews_done() and (suspect_theory == "") and not mole_identified } [I have a name forming.] -> name_forming
// PASS 5 (B1): the naming. The root logs no longer name anyone, so the old
// "[It's Nightshade, sir. The root logs name his account.]" is gone; the name
// comes only from the door audit.
// Blind m08 N2: "[I can name the leak]" only once a row is confirmed (or both men are down);
// until then the same knot is offered as a plain question about the audit.
+ { (found_badge_audit or found_access_logs) and not mole_identified and not audit_closed and audit_ready() } [I can name the leak, sir.] -> audit_case
+ { (found_badge_audit or found_access_logs) and not mole_identified and not audit_closed and not audit_ready() } [About the door audit, sir.] -> audit_case
// Slice 3 fix 3: a reload or a closed chat while the minute question was open must not lose the
// reading. The player's own line re-asks it; he speaks nothing new and no verdict tag fires again.
+ { named_on_evidence and not heard_reading } [About when the plan was opened, sir.] -> audit_right.again
+ { named_on_evidence and not suite_code_found } [The suite code again, sir?] -> repeat_code
+ [I'm ready. Let me work.] -> done

// PASS 5 (round 1 browser N5): the instinct question lives in a stitch of the
// hub, so a reopen after End Conversation re-navigates to the hub (person-chat
// returns to the top-level knot of the first choice) instead of asking it again.
// "[Not yet.]" backs out without committing to a name.
= name_forming
Director Magnus Netherton: Already? Say it. Not for the file. For me. Who is your instinct pointing at?
+ [Vector. The odd hours, the secrecy.]
    ~ suspect_theory = "vector"
    Director Magnus Netherton: Perhaps. Or perhaps he is the easiest man in the building to suspect, which is not the same thing.
    Director Magnus Netherton: Prove it, and I will sign it. Guess it, and you hand the real one another week of cover. #set_global:suspect_theory:vector
    -> back
+ [Phantom. The questions, the absences.]
    ~ suspect_theory = "phantom"
    Director Magnus Netherton: A man asking too many questions is either the leak or the only other person hunting it.
    Director Magnus Netherton: I have not decided which, and neither, yet, have you. Bring me the door log. #set_global:suspect_theory:phantom
    -> back
+ [Nightshade. Too calm. Too steady.]
    ~ suspect_theory = "nightshade"
    Director Magnus Netherton: An instinct is not evidence. Calm is a temperament, and half this floor keeps its nerve better than you would like. #set_global:nightshade_instinct_first:true
    {found_badge_audit:
        Director Magnus Netherton: You are already carrying the door audit. Hold each row against the minute the plan was opened. Go by the record, not by how he acts. #set_global:suspect_theory:nightshade
    - else:
        Director Magnus Netherton: If it is him, he has been careful for years. Careful men leave exactly one mistake. The doors keep their own records. Find it. #set_global:suspect_theory:nightshade
    }
    -> back
+ [Not yet, sir.]
    Director Magnus Netherton: Good. Keep it to yourself until it is more than a feeling.
    -> back

// PASS 4 (fixes 1 and 2): he no longer hands the card over. Before the three
// interviews, "[I'll need access.]" sends the player to the suspects (sticky,
// so it can be asked again); after, he turns his back and lets the player clone
// the card off his lanyard (clone rule, PASS3_PUZZLE_BRIEF.md: the tag sits on
// a throwaway line, then clone_debrief reads the synced global and the hub
// re-offers the clone if the save didn't happen). The badge printer is the
// early route for a player who won't wait.
=== access_request ===
{ interviews_done(): -> access_offer }
// R2 slice 2 (t1): fixed wording (voiceable); one lead line, then who is left.
Director Magnus Netherton: Not yet. I want all three to have seen you on the floor before anyone sees you at the server room.
// R3 slice 3 (t1): none seen yet is one line, not three.
{ not (vector_interviewed or vector_ko or vector_hostile) and not (phantom_interviewed or phantom_ko or phantom_hostile) and not (nightshade_interviewed or nightshade_ko or nightshade_hostile):
    Director Magnus Netherton: So far, none of them has.
    -> back
}
{ not (vector_interviewed or vector_ko or vector_hostile):
    Director Magnus Netherton: You have not seen Vector.
}
{ not (phantom_interviewed or phantom_ko or phantom_hostile):
    Director Magnus Netherton: You have not seen Phantom.
}
{ not (nightshade_interviewed or nightshade_ko or nightshade_hostile):
    Director Magnus Netherton: You have not seen Nightshade.
}
-> back

=== access_offer ===
~ access_offered = true
Director Magnus Netherton: Then, access. I am not handing my card to anyone tonight. The mole reads this building's paperwork, and a hand-over is paperwork.
// Engine regression fixes (2026-10-17, R1): the office has blinds, a globe and a desk, no maps.
Narrator: He turns back to the window and parts two slats of the blind with a finger. His lanyard hangs at his chest, card outward, well inside a cloner's reach.
Director Magnus Netherton: Stand where you like, Agent. I shall be looking out of the window.
-> back

=== clone_card ===
{ not access_offered:
    ~ access_offered = true
    Director Magnus Netherton: Then, access. I am not handing my card to anyone tonight. The mole reads this building's paperwork, and a hand-over is paperwork.
    Narrator: He turns back to the window and parts two slats of the blind with a finger. His lanyard hangs at his chest, card outward, well inside a cloner's reach.
}
Narrator: You step up beside him, as if to look out through the slats. The cloner in your jacket comes within an inch of his lanyard.
#clone_keycard:server_zone_badge
Narrator: He does not look down.
-> clone_debrief

// Round 2 (playtest): the sign-off went past unseen because the exit tag
// closed the chat on the same beat. A closing choice now holds it on screen.
// m08 PX fix 1 (M2): the card reader does hand back to this chat (rfid-minigame.js
// returnToConversationAfterRFID), but a player who closed it part-way through
// the old three-line sign-off came back later to the leftover lines mid-knot,
// "The suite takes a code from my safe" before any naming among them. Now the
// sign-off is one line before its choice, and clone_signed_off is set before
// that line, so a close at any point reopens on the hub (person-chat
// re-navigates to this knot at the choice, and the guard sends it on). The
// break-room pointer is that one line, the first thing heard on the return.
// A player who closed the chat before the return and has since used the card
// in the server room has moved on: no stale sign-off then.
=== clone_debrief ===
{ not netherton_card_taken:
    Narrator: The cloner did not get a clean read. He has not moved.
    -> back
}
{ clone_signed_off: -> hub }
~ clone_signed_off = true
{ server_room_entered: -> hub }
Director Magnus Netherton: The server room is east of the operations floor. The archives take a passphrase, and staff write things down in the break room, which you reach through the Cryptography Lab.
+ [Understood, Director.]
    Director Magnus Netherton: Whatever you are carrying, Agent, I did not see it.
    Director Magnus Netherton: Go.
    #exit_conversation
    -> back

// ================================================
// PASS 3 (P6): the door-audit check. when -> which of the three -> why not
// Vector -> why trust Phantom's printout. Rules (plan P6, R2-M5, R3-M1):
// - person-chat re-navigates to the TOP-LEVEL knot of the first choice's
//   sourcePath, so each step's choices live in their own top-level knot that
//   opens with the state check. PASS 4 (fix 3): the question now sits in that
//   knot too, after the check, so a reopen mid-check asks it again (pass 3 kept
//   it in a separate knot so a reopen replayed nothing, which left the player
//   looking at four answers with no question);
// - the counter and the booleans are set in choice-free knots, before any
//   visible text (audit_wrong, audit_right), which divert to hub;
// - booleans are set with ~ (the observer pushes declared globals) as well as
//   by tag;
// - "[Let me read it again.]" is a free exit at every step.
// ================================================
=== audit_case ===
// PASS 5 (B1): reachable from the box's account alone; a login is not a hand.
{ not found_badge_audit:
    // Alignment C3 (K3): no narrowing to two; the door audit does that.
    Director Magnus Netherton: On a login? A login is a key, Agent, not a hand on it.
    Director Magnus Netherton: Doors keep their own records. Bring me the door's.
    -> back
}
// The clock comes from HaX's timeline, the printed log excerpt, or the box's
// root log (flag 4), which carries the open and close times (VM M2 option b,
// 16 Dec). It gives the window, never the man: the player matches it to the door.
{ not (found_timeline or found_access_logs_hint or found_access_logs):
    Director Magnus Netherton: You've brought me a door. Bring me a clock. When was the plan opened? Agent HaX is keeping a timeline in the break room.
    -> back
}
{ not (vector_audit_confirmed or nightshade_audit_confirmed):
    { (vector_ko or vector_hostile) and (nightshade_ko or nightshade_hostile):
        // R3-m3: both men on the audit are down; nobody can confirm it. Three steps.
        // Design C1 (D1): or hostile (punched, standing, won't talk): the same.
        // Neither can confirm it; the check goes ahead without an owned row.
    - else:
        // PASS 5 (puzzle chains C1, m1): "the men who went through that lab door", so
        // Phantom's travel-desk row (circular at step 4) is plainly not the one.
        // Route guard (23 Dec): one lab-door man down or hostile can't own his row, so
        // he sends the player to the other one only.
        { nightshade_ko or nightshade_hostile:
            Director Magnus Netherton: Nightshade will not talk to you tonight. Take the printout to Vector on the operations floor and ask him about the lab door. #set_global:row_check_sent:true
            -> back
        }
        { vector_ko or vector_hostile:
            Director Magnus Netherton: Vector will not talk to you tonight. Take the printout to Nightshade in the Crypto Lab and ask him about the lab door. #set_global:row_check_sent:true
            -> back
        }
        { stopping:
        - Director Magnus Netherton: Take it to Vector and Nightshade, the two men on that lab door. Come back when one of them has told you his row is right. #set_global:row_check_sent:true
        - Director Magnus Netherton: Not yet. A row nobody has owned is only paper. Put the log in front of Vector or Nightshade.
        - Director Magnus Netherton: Still nothing from the lab door. Vector or Nightshade, Agent. One of them has to say "that row is mine" before I will weigh it.
        - Director Magnus Netherton: Take the printout to the men on it: Vector on the operations floor, Nightshade in the Crypto Lab. Ask each about the lab door. Then come back.
        - Director Magnus Netherton: Vector, Nightshade, the lab door. Go.
        }
        -> back
    }
}
-> audit_report

=== audit_report ===
{ mole_identified or audit_closed or named_on_evidence: -> hub }
// A reload while "He writes it down." was on screen restarts the story with the server's record
// of the call but none of the globals the next knot sets, so the record decides where to go. A wrong
// call goes straight to audit_wrong; a right one is offered again below (no second report).
{ deduction_wrong_calls >= 2 or (deduction_wrong_calls == 1 and not audit_misread):
    // The hint line is picked from the server's record of which name was wrong.
    { deduction_outcome_agent_vector == "wrong_guilty":
        ~ audit_reply = 5
    - else:
        { deduction_outcome_agent_phantom == "wrong_guilty":
            ~ audit_reply = 3
        }
    }
    -> audit_wrong
}
Director Magnus Netherton: Then give me the name.
-> names

// Each call is a #verdict:report on a line of its own; the outcome is read after it. The else
// branch has a line of its own: ink reads ahead past a tagged line, so a silent else would be
// passed before the verdict lands. A name already called is hidden (the engine refuses a second).
= names
+ { deduction_outcome_agent_nightshade == "right_guilty" } [Nightshade.]
    -> audit_right
+ { deduction_outcome_agent_vector == "" and deduction_outcome_agent_nightshade == "" } [Vector.]
    ~ audit_reply = 5
    Narrator: He writes it down. #verdict:report:agent_vector
    { deduction_outcome_agent_vector:
    - "wrong_guilty": -> audit_wrong
    - else: Director Magnus Netherton: Noted.
    }
    -> audit_report.names
+ { deduction_outcome_agent_phantom == "" and deduction_outcome_agent_nightshade == "" } [Phantom.]
    ~ audit_reply = 3
    Narrator: He writes it down. #verdict:report:agent_phantom
    { deduction_outcome_agent_phantom:
    - "wrong_guilty": -> audit_wrong
    - else: Director Magnus Netherton: Noted.
    }
    -> audit_report.names
+ { deduction_outcome_agent_nightshade == "" } [Nightshade.]
    ~ audit_reply = 0
    Narrator: He writes it down. #verdict:report:agent_nightshade
    { deduction_outcome_agent_nightshade:
    - "right_guilty": -> audit_right
    - "wrong_guilty": -> audit_wrong
    - else: Director Magnus Netherton: Noted.
    }
    -> audit_report.names
+ [Not yet, sir.]
    -> back

=== audit_wrong ===
~ audit_misread = true
// The ladder is the server's count of wrong calls (deduction_wrong_calls), so ink and the
// server agree after a reload. The first wrong name is a warning; the second closes the
// check, and the fallback costs something. After flag 4 he reads it against the box himself,
// here (named_by_director; no suite code aloud). Before flag 4 he takes the audit over, which
// gets noticed (nightshade_tipped_off: whatever is still in the locker is cleared), and names
// him when the box comes in (flag-4 mapping B).
{ deduction_wrong_calls == 1:
    ~ audit_warned = true
}
{ deduction_wrong_calls >= 2:
    ~ audit_closed = true
    { found_access_logs:
        ~ mole_identified = true
        ~ named_by_director = true
        ~ told_name = true
    - else:
        { not nightshade_tipped_off:
            ~ tipoff_source = "director"
        }
        ~ nightshade_tipped_off = true
    }
}
#set_global:audit_misread:true
{ deduction_wrong_calls == 1:
{ audit_reply:
- 3: Director Magnus Netherton: Phantom was in the air when that plan opened. Check every row against the minute it opened.
- 5: Director Magnus Netherton: Vector's row ends before the plan was opened. Read it again.
}
}
// PASS 5 (alignment C2, J5): the second wrong name is never a surprise.
{ deduction_wrong_calls == 1:
    { found_access_logs:
        Director Magnus Netherton: Once more like that and I read it myself, and the file will say that I had to. #set_global:audit_warned:true
    - else:
        Director Magnus Netherton: Once more like that and I take this off you, and I shall have to ask questions on the floor to do it. #set_global:audit_warned:true
    }
}
{ audit_closed:
    { named_by_director:
        Director Magnus Netherton: Enough. Give it to me. #set_global:audit_closed:true
        Narrator: He reads the audit against the box's log himself. It takes him less than a minute. #set_global:named_by_director:true #set_global:mole_identified:true #complete_task:name_the_mole
        // R2 slice 2 (t8): the reading plays here too, so the minutes are on the record.
        Director Magnus Netherton: He walked into his own lab twenty-three minutes before that plan opened, and out again eighteen minutes after it closed. #set_global:heard_reading:true
        Director Magnus Netherton: Nightshade. I should not have had to read that for you, Agent.
        { not suite_code_found and not found_nightshade_profile:
            Director Magnus Netherton: The suite code is in my safe, with Dr Okafor's evaluation. Read hers before you face him.
        }
        { suite_code_found and not found_nightshade_profile:
            Director Magnus Netherton: Dr Okafor's evaluation is in that safe as well. Read hers before you face him.
        }
        { not suite_code_found and found_nightshade_profile:
            Director Magnus Netherton: The suite code is in my safe. Take it with you.
        }
    - else:
        Director Magnus Netherton: Enough. Two wrong names. I am taking the audit back. #set_global:audit_closed:true #set_global:nightshade_tipped_off:true
        Director Magnus Netherton: People will notice. If he did not know we were looking, he will soon. Get root on the box. When its logs come in, I will name him.
    }
}
-> back

=== audit_right ===
// PASS 5 (B1): this is now where the mole is named (mole_identified moved
// here off the flag-4 mapping). The old told_him beat is folded in.
// Case board: the name and its globals stand as soon as the call is right. He then asks the
// minute once (the wrong times loop; nothing is gated), so the reading below is earned and
// does not give the minute away first. #verdict_close sits on the unconditional question line.
~ named_on_evidence = true
~ mole_identified = true
~ told_name = true
{ not found_access_logs:
    ~ named_before_box = true
}
{ suspect_theory == "":
    ~ suspect_theory = "nightshade"
}
// m08 fixes v2 (8d): name_the_mole ticks at the reading below, once the minute is answered.
#set_global:named_on_evidence:true
#set_global:mole_identified:true
Director Magnus Netherton: When was the plan opened?{ not found_timeline: { found_access_logs or found_access_logs_hint: The server log has it.|HaX's timeline in the break room has it.}} #verdict_close
-> when

// Blind m08 m4 (L2): asked again from the hub after a "Let me check my notes."
= again
Director Magnus Netherton: When was the plan opened?{ not found_timeline: { found_access_logs or found_access_logs_hint: The server log has it.|HaX's timeline in the break room has it.}}
-> when

= when
+ [Let me check my notes.]
    Director Magnus Netherton: Do. I will be here.
    #exit_conversation
    -> back
+ [10:15 UTC.]
    Director Magnus Netherton: That's a door moving, not a file opening.
    -> when
+ [10:32 UTC.]
    Director Magnus Netherton: That's a door moving, not a file opening.
    -> when
+ [10:38 UTC.]
    -> reading
+ [11:25 UTC.]
    Director Magnus Netherton: That's when it was closed.
    -> when

= reading
// m08 fixes v2 (8d): the naming ticks here, once the minute is answered (backstops in HaX's maps).
#complete_task:name_the_mole
~ heard_reading = true
#set_global:heard_reading:true
Director Magnus Netherton: He walked into his own lab twenty-three minutes before that plan opened, and out again eighteen minutes after it closed.
{ found_access_logs:
    Director Magnus Netherton: And the box's log has the plan open on terminal 03 from 10:38 to 11:25, the same forty-seven minutes. That I can act on.
- else:
    Director Magnus Netherton: A court will want the login as well. Get root on the box and bring me its logs.
}
Narrator: He puts one hand flat on the desk.
Director Magnus Netherton: I sealed a warning about him a year ago and told myself it was prudence.
// PASS 5 (round 1 browser N6): "through the relay" only while it isn't.
// m08 blind part 2: nothing he repeats once the player holds it. The code card
// is read from his safe (suite_code_found); the evaluation is picked up there
// (found_nightshade_profile). Each branch reuses a voiced line that exists.
{ all_flags_submitted:
    { suite_code_found:
        Director Magnus Netherton: The chain is in. He goes down to the suite now.
    - else:
        Director Magnus Netherton: The chain is in. He goes down to the suite now. The code is {suite_code}. #give_item:notes:interrogation_suite_code_note
    }
- else:
    { suite_code_found:
        Director Magnus Netherton: When the whole chain is through the relay, he goes down to the suite.
    - else:
        Director Magnus Netherton: When the whole chain is through the relay, he goes down to the suite. The code is {suite_code}. #give_item:notes:interrogation_suite_code_note
    }
}
{ not suite_code_found and not found_nightshade_profile:
    Director Magnus Netherton: Dr Okafor's evaluation is in my safe. Read it before you face him.
}
{ suite_code_found and not found_nightshade_profile:
    Director Magnus Netherton: Dr Okafor's evaluation is in that safe as well. Read hers before you face him.
}
-> back

=== repeat_code ===
Director Magnus Netherton: {suite_code}. It is in your notes now, Agent. #give_item:notes:interrogation_suite_code_note
-> back

=== done ===
// PASS 5 (B1): the naming can now happen here, so the sign-off follows it.
// m08 real-tap minor: once he has taken the audit back he no longer asks the agent for a name.
{
// m08 fixes v3: named, but his question about the time is not answered yet, so nobody is sent down.
- named_on_evidence and not heard_reading:
    Director Magnus Netherton: Go and check. I still need the time that plan was opened.
// Endings continuity (23 Dec): once the chain is in he has already sent Nightshade down.
- mole_identified and all_flags_submitted:
    Director Magnus Netherton: Go. He is waiting for you in the suite.
- mole_identified:
    Director Magnus Netherton: Go. Finish the chain. I want it all in front of him.
- audit_closed:
    Director Magnus Netherton: Go. Bring me the box's logs and I will do the rest.
- else:
    Director Magnus Netherton: Go. Whoever it is was one of us this morning. Bring me a name I can prove.
}
#exit_conversation
-> back

// Blind m08 N2: true once a lab-door witness has owned his row, or both men are down or hostile.
=== function audit_ready() ===
~ return vector_audit_confirmed or nightshade_audit_confirmed or ((vector_ko or vector_hostile) and (nightshade_ko or nightshade_hostile))

// PASS 4: true once each suspect has been interviewed or knocked down.
// Design C2 (N1): or punched and left standing (he won't talk again tonight).
=== function interviews_done() ===
~ return (vector_interviewed or vector_ko or vector_hostile) and (phantom_interviewed or phantom_ko or phantom_hostile) and (nightshade_interviewed or nightshade_ko or nightshade_hostile)
