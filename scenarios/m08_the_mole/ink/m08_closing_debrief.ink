// ================================================
// Mission 8: The Mole - Closing debrief
// Speaker: Director Magnus Netherton (the familiar SAFETYNET director from m07)
// Entry knot: start   Completes: take_the_debrief
// Branches on fate, the player's own suspicion history, and stance.
// conversation_closed:closing_debrief triggers victory + credits.
// PASS 2: debrief_played is set on the first line (reload guard, lesson 42); a reload
// mid-debrief comes back in at `resume` on the next room entry (scenario, closing_debrief);
// take_the_debrief completes on the LAST line (lesson 46); the handover wording
// follows canon (lesson 39); the debrief reads accusations, a KO'd Director and
// the no-coordinates case (the KO safety net, or an arrest where the player
// never asked "Where's The Architect?").
// ================================================

VAR clearout_outcome = "" // Synced scenario global (PX lift): "stopped" or "let" at the locker
VAR player_name = "Agent 0x00"
VAR nightshade_arrested = false
VAR nightshade_triple_agent = false
VAR database_theft_understood = false
VAR nightshade_suspected = false
VAR suspect_theory = ""
VAR tomb_gamma_location_known = false
VAR debrief_stance = ""
VAR debrief_at_questions = false // reached the questions: where `resume` picks the scene up
VAR asked_how = false
VAR asked_recruit = false // set in the confrontation; the recruitment question is not asked twice
VAR asked_database = false
VAR asked_next = false
VAR accused_vector = false
VAR accused_phantom = false
VAR accused_nightshade = false // Synced scenario global: named out loud at his bench
// Blind A (M1): the apology is remembered.
VAR vector_apologised = false
VAR phantom_apologised = false
VAR netherton_ko = false
// Round 2 (re-review m5): set only by the KO safety net before the fate.
VAR nightshade_ko_before_fate = false
// PX fix 1 (M5): knocked down after "Not yet", with the confession on tape.
VAR nightshade_ko_after_confession = false // Synced scenario global
// PX fix 1 (M8): HaX in person struck or knocked down (globalVarOnKO / hostile latch).
VAR hax_ko = false
VAR hax_hostile = false
VAR found_nightshade_profile = false
// PASS 3 (P6): the door-audit check
VAR named_on_evidence = false
VAR audit_misread = false
VAR audit_closed = false
// PASS 5 (B1, M5): how the name was reached, and the teacher's line.
VAR named_before_box = false
VAR named_by_hax = false
VAR asked_line = false
// Blind m08 finding 10: Nightshade's teacher's line was actually heard (set in the confrontation).
VAR nightshade_line_heard = false
// PASS 5 (alignment C2, n7): the tip-off goes on the record.
VAR nightshade_tipped_off = false
VAR locker_seen_picked = false // PASS 5 (puzzle chains C1, m6): seen picking a locker
VAR offduty_agent_ko = false // Puzzle chains C2 (N2): the off-duty agent knocked out
// Design C1 (D1, m6): the Director punched and left standing; the analyst and
// ATHENA's avatar knocked out. Synced scenario globals.
VAR netherton_hostile = false
VAR analyst_ko = false
// Relief watch (office life, slice 5): the night-duty officers knocked out. Synced scenario globals.
VAR julian_ko = false
VAR agnieszka_ko = false
VAR athena_ko = false
// Design C2 (N3): an innocent suspect punched (knocked out or left standing:
// a KO latches the hostile global too). Synced scenario globals.
VAR vector_hostile = false
VAR deduction_closed = false
VAR phantom_hostile = false
// R2 slice 2 (m4): the first call to the Director was Nightshade, before any audit. Synced scenario global.
VAR nightshade_instinct_first = false
// MI2 (23 Dec): what broke him in the suite: "mail", "print" or "pressed". Synced scenario global.
VAR nightshade_broken_by = ""
// Endings continuity (23 Dec): the sealed warning is spoken only in his own reading (not when he
// read the audit himself), or read in Okafor's evaluation. Synced scenario globals.
VAR heard_reading = false
VAR named_by_director = false
// The tidy cleared his lab and locker after the tip-off. Synced scenario global.
VAR nightshade_tidied = false

=== start ===
#set_global:debrief_played:true
// Case board: a silent backstop. A route where the name came another way (the KO safety net, a
// name the Director read) closes the case here; nothing is shown, the debrief speaks the outcome.
{ not deduction_closed: #verdict_close }
// PASS 5 (round 1 browser N2): HaX's "Same classroom" text used to arrive as a
// phone text 2.5 s into this scene, which blocks the phone, and went unseen. It
// is read here, before Netherton speaks (M5, U4: a hedge, never a name).
// Phase 4 dialogue C1 (D8-4): HaX's words in her own voice (Agent HaX resolves to
// her displayName), and the Director's arrival and HaX's text share one narrator line so
// the run before the stance stays within nine with a KO line.
// PX fix 1 (M5, M8): "He used my line" only after his last line was heard (a KO
// after "Not yet" skips it); a struck HaX is cooler and names the break room.
{ not nightshade_ko_before_fate:
    Narrator: Netherton finds you. He looks older than he did at the briefing a few hours ago. Your phone buzzes once: a voice note from HaX.
    {
    - nightshade_line_heard and (hax_ko or hax_hostile):
        Agent HaX: I heard the room. He used my line.
        Agent HaX: We still need to talk about what you did in the break room.
    - nightshade_line_heard:
        Agent HaX: I heard the room, 0x00. He used my line, afterwards, not during.
        Agent HaX: Someone taught us both.
    - hax_ko or hax_hostile:
        Agent HaX: I heard the room.
        Agent HaX: We still need to talk about what you did in the break room.
    - else:
        Agent HaX: I heard the room, 0x00. Get some sleep after this.
    }
- else:
    Narrator: Netherton finds you. He looks older than he did at the briefing a few hours ago.
    // R2 slice 2 (m31): the struck-HaX note is not lost when Nightshade was put down before the fate.
    { hax_ko or hax_hostile:
        Narrator: Your phone buzzes once: a voice note from HaX.
        Agent HaX: We still need to talk about what you did in the break room.
    }
}
{
- netherton_ko:
    Director Magnus Netherton: Before anything else. My jaw is fine, thank you for asking. We will not be discussing it.
- netherton_hostile:
    Director Magnus Netherton: Before anything else. You struck me in my own office tonight. We will not be discussing it.
}

Director Magnus Netherton: It's done, then. Agent 0x47. Nightshade.
Director Magnus Netherton: He was the best planner I had, and I did not want it to be true.
Director Magnus Netherton: Two of ours are dead in the space between what I knew and what I did.
Director Magnus Netherton: Say it, Agent. I would rather hear it than watch you swallow it.
-> stance

// The page reloaded part-way through: the next room entry opens the scene here, where the
// player had got to. Finished debriefs never reach this (mission_complete).
=== resume ===
{ debrief_stance == "" and not debrief_at_questions: -> start }
Narrator: Netherton hasn't moved. He waits for you to go on.
{ debrief_at_questions: -> hub }
-> the_hunt

=== stance ===
~ temp heard_warning = found_nightshade_profile or (heard_reading and not named_by_director)
+ [{heard_warning:You had a warning and no proof|You trusted him}, in a war. He's the crime, not you.]
    ~ debrief_stance = "defended"
    Director Magnus Netherton: Kinder than I would be. I shall carry it regardless. Thank you. #set_global:debrief_stance:defended
    -> the_hunt
+ { found_nightshade_profile } [Okafor warned you in writing. You sealed it. Own the gap, or it happens again.]
    -> owned
+ { not found_nightshade_profile and heard_warning } [You had a warning and you sealed it. Own the gap, or it happens again.]
    -> owned
+ { not heard_warning } [Then own that gap, or it happens again.]
    -> owned

= owned
    ~ debrief_stance = "owned"
    Director Magnus Netherton: Yes. I will put my own name in the report beside his. You were right to make me say it aloud. #delivery: after a long pause, quietly #set_global:debrief_stance:owned
    -> the_hunt

=== the_hunt ===
{ accused_vector or accused_phantom:
    Director Magnus Netherton: {accused_vector and accused_phantom:You accused both of the innocent men to their faces.|You accused {accused_vector:Vector|Phantom} to his face.} I read the transcripts.
    Director Magnus Netherton: It is in the file now, and it will follow {accused_vector and accused_phantom:them|him} longer than it follows you.
    { (accused_vector and vector_apologised) or (accused_phantom and phantom_apologised):
        { accused_vector and accused_phantom and vector_apologised and phantom_apologised:
            Director Magnus Netherton: So are the apologies you went back to make. They do not unsay the accusations. They sit beside them.
        - else:
            Director Magnus Netherton: So is the apology you went back to make{accused_vector and accused_phantom and not (vector_apologised and phantom_apologised): to {vector_apologised:Vector|Phantom}}. It does not unsay the accusation. It sits beside it.
        }
    }
}
{ vector_hostile or phantom_hostile:
    Director Magnus Netherton: You hit {vector_hostile and phantom_hostile:Vector and Phantom|{vector_hostile:Vector|Phantom}} on my floor. {vector_hostile and phantom_hostile:Two innocent men.|An innocent man.}
}
{ locker_seen_picked:
    Director Magnus Netherton: You tried to pick a colleague's locker in front of a witness. He said he saw nothing, and told the whole floor.
}
{ offduty_agent_ko:
    Director Magnus Netherton: You put an off-duty agent on the break-room floor. He was a witness, not a suspect. He'll mend. The floor's opinion of you may not.
}
{ analyst_ko:
    Director Magnus Netherton: You knocked out a junior analyst at her desk. She was a witness to nothing. She will remember you longer than she remembers tonight.
}
{ athena_ko:
    Director Magnus Netherton: ATHENA logged you putting her reception avatar on the floor. Facilities would like a word.
}
// Relief watch (office life, slice 5): one line for one officer, another for both.
// Multi-condition form (a bare brace, then one branch each): inklecate rejects a first
// condition on the opening line followed by a second.
{
- julian_ko and agnieszka_ko:
    Director Magnus Netherton: You knocked down both of the night watch while they were on duty. They were keeping the log, not hiding anything in it.
- julian_ko or agnieszka_ko:
    Director Magnus Netherton: You knocked down one of the night watch while they were on duty. They were keeping the log, not hiding anything in it.
}
// PX fix 1 (M8): HaX struck or knocked down.
{ hax_ko or hax_hostile:
    Director Magnus Netherton: You struck your own handler. She will still work with you. I would not count on more than that.
}
// Phase 4 dialogue C1 (D8-18): a player beat after the charge sheet, so the
// conduct lines and the case don't run on as one speech.
{ accused_vector or accused_phantom or vector_hostile or phantom_hostile or locker_seen_picked or offduty_agent_ko or analyst_ko or athena_ko or julian_ko or agnieszka_ko or hax_ko or hax_hostile:
    -> conduct_beat ->
}
{ named_on_evidence:
    // R2 slice 2 (m4): "the clock, not the face" only when the first call was not the face.
    { named_before_box:
        { nightshade_instinct_first:
            Director Magnus Netherton: You told me it was him on instinct, and then you proved it, before the box did, on something I could put in front of a lawyer.
        - else:
            Director Magnus Netherton: You named him to me before the box did, on something I could put in front of a lawyer. You read the clock, not the face.
        }
    - else:
        { nightshade_instinct_first:
            Director Magnus Netherton: The box gave me the times. You gave me the man at the keyboard, off a door log, after you had already told me it was him.
        - else:
            Director Magnus Netherton: The box gave me the times. You gave me the man at the keyboard, off a door log. You read the clock, not the face.
        }
    }
    { audit_misread:
        Director Magnus Netherton: Not on the first reading. I noticed.
    }
}
// PASS 3 (impl review M1): audit_closed has its own branch, so the closed-check
// line replaces the later tiers rather than stacking on them, and "the box made
// the case" is never said twice.
{
- named_by_hax:
    Director Magnus Netherton: {netherton_ko:You read the door audit to HaX while I was on my office floor.|You read the door audit to HaX, because after you struck me I would not have you in the room.} The name reached me secondhand.
    // PX fix 1 (M7): a miss read to HaX is on the record; the same line as the named_on_evidence branch.
    { audit_misread:
        Director Magnus Netherton: Not on the first reading. I noticed.
    }
    Director Magnus Netherton: Next time, bring the reading to me yourself.
- audit_closed:
    Director Magnus Netherton: You gave me two wrong names. In the end I read the door myself.
    Director Magnus Netherton: Next time, read it once, and read it right.
- suspect_theory == "vector" || suspect_theory == "phantom":
    { audit_misread:
        Director Magnus Netherton: Your first name for me was wrong too. You came back and corrected it, which is worth more than being right first.
    - else:
        Director Magnus Netherton: Your first name for me was the wrong one. You came back and corrected it, which is worth more than being right first.
    }
    // PX R4 (m27): the "suspicion he did not earn" line is gone from this branch. A private name to the
    // Director ("Not for the file. For me.") sets suspect_theory only, so the record must stay silent
    // about it. An out-loud accusation (accused_vector/accused_phantom) is covered by the accusation lines above.
- named_on_evidence:
// Design C1 (m10): the old else branch ("You let the box make the case") is
// gone. Under Option B every naming sets named_on_evidence, named_by_hax or
// audit_closed (flag 4 alone never names him), and each has a branch above,
// so it could not run and it misstated the design.
}
// PX lift: the locker choice is named before any earlier tip-off.
{
- clearout_outcome == "stopped":
    Director Magnus Netherton: You made him put the bag back, so we have his passport and his ticket. He also had time to warn ENTROPY that he was burned.
- clearout_outcome == "let":
    Director Magnus Netherton: You let him empty that bag in front of you.
    // PX regrade N1: on the arrest route he is in custody, so the loss is stated as it stands.
    { nightshade_triple_agent:
        Director Magnus Netherton: The passport went with him.
    - else:
        Director Magnus Netherton: By the time we had him, he'd got rid of the passport.
    }
    // PX regrade N3
    { accused_nightshade:
        Director Magnus Netherton: You also accused him out loud, so he had time to warn ENTROPY that he was burned.
    - else:
        Director Magnus Netherton: ENTROPY doesn't know he's burned, though.
    }
- nightshade_tipped_off:
    // Endings continuity (23 Dec): no tidy (the player held a locker piece first, or he was named
    // before the next room entry), so nothing was cleared.
    { nightshade_tidied:
        Director Magnus Netherton: And he knew we were coming before we came. Whatever he had time to clear, we will never see now.
    - else:
        Director Magnus Netherton: And he knew we were coming before we came. He didn't get to clear anything, at least.
    }
}
-> disposition

=== conduct_beat ===
+ [It was wrong, sir.]
    Director Magnus Netherton: It was. Now the case.
+ [It was the job, sir.]
    Director Magnus Netherton: Some of it. Not all of it. Now the case.
- ->->

=== disposition ===
{ nightshade_triple_agent:
    Director Magnus Netherton: And you've kept him in play. A triple agent.
    Director Magnus Netherton: I approved it, and that is on the record.
    // MI2 (23 Dec): the piece the player opened with colours what he is worth as an asset.
    {
    - nightshade_broken_by == "mail":
        Director Magnus Netherton: He owned that mail the moment you put it down. He is still a man who trades lives, and we are using him.
    - nightshade_broken_by == "print":
        Director Magnus Netherton: He did not argue with his own thumbprint. He is still a man who trades lives, and we are using him.
    - nightshade_broken_by == "pressed":
        Director Magnus Netherton: He argued before he admitted it. He trades lives, and he will argue every inch of this deal.
    - else:
        Director Magnus Netherton: We are using a man who trades lives.
    }
    { clearout_outcome == "stopped" or (clearout_outcome == "let" and accused_nightshade):
        Director Magnus Netherton: With ENTROPY warned, we'll have to check everything he gives us.
    }
    Director Magnus Netherton: Watch him as you would a live wire. If he burns you, it is on my signature.
- else:
    {
    - nightshade_ko_before_fate:
        Director Magnus Netherton: And you put him on the floor before he finished.
        // Endings continuity (23 Dec): a reload after he admitted it, then the KO: the admission is on tape.
    { nightshade_broken_by == "":
        Director Magnus Netherton: So he goes to the police with the case file, and without a word of his own on the record.
    - else:
        Director Magnus Netherton: So he goes to the police with the case file and half a confession on tape.
    }
    // PX fix 1 (M5): knocked down after the confession and "Not yet".
    - nightshade_ko_after_confession:
        Director Magnus Netherton: He confessed on tape, then you put him on the floor. The police get the file and the recording.
    // MI2 (23 Dec): the piece the player opened with goes on the record.
    - nightshade_broken_by == "mail":
        Director Magnus Netherton: The court has him, and he owned that mail on tape the moment you put it down. We have no claim on him now. I do not care.
    - nightshade_broken_by == "print":
        Director Magnus Netherton: The court has him, and on tape he did not argue with his own thumbprint. We have no claim on him now. I do not care.
    - nightshade_broken_by == "pressed":
        Director Magnus Netherton: The court has him. He argued on tape before he admitted it, and his counsel will play that part first. Let them.
    - else:
        Director Magnus Netherton: The court has him, and we have no claim on him after that. I do not care.
    }
}
Director Magnus Netherton: My own code server let you in without a password. I will have it locked before morning.
-> hub

=== hub ===
~ debrief_at_questions = true
+ { not asked_how and not asked_recruit } [How did they get him in the first place, sir?]
    ~ asked_how = true
    Director Magnus Netherton: In training, fifteen years ago. They took a tired young idealist and waited.
    Director Magnus Netherton: There may be others in this service, recruited the same way and still waiting.
    Director Magnus Netherton: I shall spend the rest of my career reading our own files.
    -> hub
+ { database_theft_understood and not asked_database } [The database. How bad is it, honestly.]
    ~ asked_database = true
    Director Magnus Netherton: As bad as it gets.
    Director Magnus Netherton: Nine days ago we handed the enemy the map to every battle still coming.
    -> hub
// PASS 5 (alignment M5, U4): a hedge, never a name. The M9 reveal stays intact.
+ { nightshade_line_heard and not nightshade_ko_before_fate and not asked_line } [He said something to me down there. It sounded like HaX.]
    ~ asked_line = true
    Narrator: He is quiet for a moment.
    Director Magnus Netherton: Then whoever taught her taught him. There are not many people left who could have done both, and I do not like any of the names.
    Director Magnus Netherton: We will not say one aloud until we can prove it.
    -> hub
+ { not asked_next } [Then what now.] -> the_next
+ [Nothing more, sir.] -> close

=== the_next ===
~ asked_next = true
{ tomb_gamma_location_known:
    Director Magnus Netherton: Tomb Gamma is the first hard address we've had for The Architect, and it is where the database went.
    Director Magnus Netherton: That is where this ends, or where we do.
    Director Magnus Netherton: Take your seventy-two hours. Then we go to Montana and we get it back.
- else:
    Director Magnus Netherton: Now we find where the database went. We have a name from the dossier we recovered, Tomb Gamma, and no coordinate.
    Director Magnus Netherton: He has it in his head, and the court will not ask him for it. I shall put the question to him myself.
    Director Magnus Netherton: Take your seventy-two hours. We are not finished until we have that coordinate.
}
-> hub

=== close ===
Narrator: Netherton stops at the door.
// Phase 4 dialogue C1 (D8-20): "turned it round" only for the triple agent.
// Pre-voicing (2026-10-18): a block, not an inline conditional, so the TTS
// walker and the endpoint's validator can see the whole line.
{ nightshade_triple_agent:
    Director Magnus Netherton: They turned one of ours into a weapon and pointed it at the rest of us. Tonight you turned it round.
- else:
    Director Magnus Netherton: They turned one of ours into a weapon and pointed it at the rest of us. Tonight you took it off them.
}
// Script edit round (S8, approved): the hook to the next mission plays on every path.
{ not asked_next:
    { tomb_gamma_location_known:
        Director Magnus Netherton: Montana in seventy-two hours, Agent. Tomb Gamma.
    - else:
        Director Magnus Netherton: Seventy-two hours, Agent. Then we find Tomb Gamma.
    }
}
Director Magnus Netherton: Go home. Sleep if the building will let you.
// PASS 2 (lesson 46): the conclusion aim's last task completes HERE, so the
// bond visualiser and credits come after the debrief, not over it.
#set_global:mission_complete:true
#complete_task:take_the_debrief
#exit_conversation
-> DONE
