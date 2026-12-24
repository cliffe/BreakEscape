// ===========================================
// PHONE NPC: Patricia Morgan (her mobile)
// Mission 5: Insider Trading
//
// PASS 3 P11. Lets the player name the insider without walking back
// through reception.
//
// Engine rules this file is written to (review r2 M1, r3 M3):
// - She is in the phone's npcIds, so `start` is preloaded the first time
//   the phone opens (phone-chat-minigame.js:283-380). Nothing before the
//   first choice prints or assigns (lesson 36).
// - A reopened chat with saved state, after any synced global changed,
//   re-runs the knot that owns the first saved choice, not `start`
//   (phone-chat-minigame.js:532-566). So every resting knot re-checks
//   patricia_ko and patricia_phone_available at its top, and the naming
//   knot returns to the hub once torres_identified is set.
// - Phone-calls M5: the call-ending choices now reach DONE (#exit_conversation then -> DONE); the
//   engine moves the story to the home knot `start` after the call. `hub` and the phone_* knots stay
//   mid-call resting knots that never fall through to DONE on their own (lesson 21).
// The naming conditions match m05_npc_patricia_morgan.ink exactly.
// PASS 4 fix 7: the two authorisations (office card, server-room password)
// can be asked for by phone too, with the same conditions as in person.
// They assign in the choice body and return to the hub, which prints
// nothing before its choices, so a re-navigation replays nothing.
// PASS 4 (whodunnit): naming offers the names the player has reasons for,
// as in person. phone_who is choices-only; every naming knot re-checks
// torres_identified and patricia_ko at its top.
// PASS 4 (dialogue): her own lines carry no prefix (phone convention). The
// case is stated by the player (struggling run A, D3), not read back by her.
// ===========================================

// Synced from scenario globals
VAR player_name = "Agent 0x00"
VAR torres_strain_heard = false // Synced scenario global (S4, new): the player has heard David is under strain at home
VAR heard_tin_story = false // Synced scenario global: Lisa told the tin story; gates the phone_case_why sleep decoy
VAR proof_given = false // Fixes round 3 (2026-10-17): local; the front-door reason completed the proof in phone_log_reason_right, so phone_case_why's right answer is the naming
VAR topic_taken = false // Phone-calls M3: local; set true when a topic is taken on this call (reset at phone_call), so the hub's goodbye reads right after one
VAR why_retry = false // Local: a partial answer was given in this reason menu, so the player may leave it
VAR patricia_ko = false
VAR patricia_phone_available = false
VAR torres_identified = false // Synced scenario global: Torres named on motive and exfil; also set by HaX (m05_phone_agent_0x99) and Patricia in person (m05_npc_patricia_morgan)
VAR final_choice = ""
VAR office_ok_said = false // local: she has already said Owen can have the spare for his office
VAR patricia_authorised_office = false // Synced scenario global: Owen may hand over Torres' office spare; also set by HaX (m05_phone_agent_0x99) and Patricia in person (m05_npc_patricia_morgan)
VAR vault_reader_seen = false
VAR in_vault = false // Synced scenario global: the player is in the data centre now; read only
VAR owen_ko = false
VAR office_card_obtained = false
VAR found_medical_bills = false
VAR found_torres_journal = false
VAR found_vetting_file = false
VAR case_completed_with_patricia = false // Synced scenario global (R5 M1): skips HaX's 'call her' text once Torres is named
VAR found_halloran_vetting = false // Synced scenario global: Halloran's vetting file is in the notes; set by its onRead
VAR found_stand_down_email = false // Synced scenario global: the CEO's stand-down email is in the notes
VAR flag3_submitted = false
VAR found_manifest = false
VAR found_upload_schedule = false
VAR found_pamphlet = false
VAR server_door_seen = false
VAR server_password_obtained = false
VAR patricia_authorised_server = false // Synced scenario global: Owen may give out the server-room password; also set by HaX (m05_phone_agent_0x99) and Patricia in person (m05_npc_patricia_morgan)
VAR torres_print_collected = false
VAR flag1_submitted = false
VAR flag2_submitted = false
VAR flag4_submitted = false
VAR torres_suspected = false // Synced scenario global: enough on Torres to search his office; also set by HaX (m05_phone_agent_0x99) and Patricia in person (m05_npc_patricia_morgan) and the case_motive/case_exfil mappings
VAR found_door_log = false
VAR found_halloran_alibi = false
VAR halloran_accused = false // Synced scenario global: Halloran suspended on the player's word; also set by HaX (m05_phone_agent_0x99) and Patricia in person (m05_npc_patricia_morgan)
VAR ashworth_named = false // Synced scenario global: the player named Ben Ashworth to Patricia or HaX, with or without the log; read by the debrief
VAR halloran_questioned = false
VAR found_ashworth_notice = false // Synced scenario global (D136 a): Ben Ashworth's final-demand notice has been read
VAR found_ashworth_vetting = false // Synced scenario global (D136 a): Ben Ashworth's vetting folder is in the notes
VAR door_log_reasoned = false // Synced scenario global: the player has read the badge-log pattern; also set by HaX (m05_phone_agent_0x99) and Patricia in person (m05_npc_patricia_morgan)
VAR it_notice_read = false
VAR door_log_reasoned_first = false // Synced scenario global (pass 5 R3-1): the front-door reason given in a reason menu, before the naming; set only in the *log_reason_right knots. The early-naming reward reads this, not door_log_reasoned
VAR owen_refused_password = false // Synced scenario global (pass 5 puzzle R1, P6): Owen has been asked for the server-room password and wanted a reason; set by Owen. Patricia's sign-off waits for it
VAR torres_reason_guessed = false // Synced scenario global (pass 5 R2 B2): a wrong reason or a wrong name was tried; also set by HaX and Patricia's phone/in person. Excludes the early-naming reward
VAR recruiter_contacted_player = false // Synced scenario global: the Recruiter has rung the player
VAR recruiter_threat_made = false // Synced scenario global: the Recruiter threatened to ring the CEO; t9 later line

=== function ashworth_lead()
~ return found_ashworth_notice or found_ashworth_vetting

=== function has_motive()
~ return found_medical_bills or found_torres_journal or found_vetting_file

=== function has_exfil()
// Post-engine follow-ups (2026-10-16, D1): the VM's flag-3 manifest now shows
// only badge #4471, so flag 3 counts only once the door log has tied that spare
// to his front-door swipe (door_log_reasoned): the deduction, not the VM, names him.
~ return found_upload_schedule or ((flag3_submitted or found_manifest) and door_log_reasoned) // E9 (2026-10-17): the printed manifest shows badge #4471, not his name

=== function all_flags_in()
~ return flag1_submitted and flag2_submitted and flag3_submitted and flag4_submitted

// Phone-calls M5 (Patricia callable). Patricia is a voiced callable contact now. The hub and the
// phone_* knots are reached only by the call knot `phone_call` (the `call` entry's knot, dialled by
// the green Call button / #place_call), gated by the entry's `when`
// (patricia_phone_available && !patricia_ko) and `unavailable: "no_answer"`. The whole conversation
// from `phone_call` through the phone_* knots is the voiced call; `start` stays a silent text stub.

=== start ===
// Home text stub (phone reopen rule). Opening the thread by hand only rests here; it never routes
// into a call knot as silent text. No NPC line: a preload would add an unread message.
+ [(Close.)]
    #exit_conversation
    -> start

// ===========================================
// CALL (the `call` entry's knot: phone_call)
// ===========================================
=== phone_call ===
// lint: call-knot
{patricia_ko: -> no_answer}
{not patricia_phone_available: -> not_yet}
// M3: reset the per-call "a topic was taken" flag (entered once per call, unlike hub).
~ topic_taken = false
#speaker:patricia_morgan
// M2: she answers before the menu, varied by state (three whole lines, not inline).
{
- torres_identified and final_choice == "":
    Morgan. Have you got him?
- final_choice != "":
    Morgan. I've been watching the vault log.
- else:
    Morgan.
}
-> hub

// Call fallbacks: Patricia becomes unreachable mid-call (the entry's `when` keeps her off the line
// otherwise). The old fake-ring choices are gone; the engine rings out via unavailable:"no_answer".
=== not_yet ===
// lint: call-knot
#exit_conversation
-> DONE

=== no_answer ===
// lint: call-knot
#exit_conversation
-> DONE

=== hub ===
// lint: call-knot
{patricia_ko: -> no_answer}
{not patricia_phone_available: -> not_yet}
#speaker:patricia_morgan
+ {not torres_identified and final_choice == ""} [I know who it is.]
    -> phone_share_findings
+ {torres_identified and final_choice == ""} [He's in the data centre.]
    -> phone_hold_him
+ {torres_suspected and not patricia_authorised_office and not office_card_obtained and final_choice == ""} [I need into David Torres' office.]
    ~ patricia_authorised_office = true
    ~ topic_taken = true
    I'll message Owen now. On my authority. If it's nothing, it was a routine audit.
    -> hub
// Puzzle R1 (P6): only once Owen has actually refused.
+ {owen_refused_password and not server_password_obtained and not patricia_authorised_server} [Owen won't give me the server-room password.]
    ~ patricia_authorised_server = true
    ~ topic_taken = true
    I sign the access log. IT holds the password. I'll tell Owen it's on my authority.
    -> hub
// M3: "Just checking in." fits only when no topic was taken on this call; otherwise a plain goodbye.
+ {not topic_taken} [Just checking in.]
    {not torres_identified:
        Still here. Ring me when you've got something.
    }
    {torres_identified and final_choice == "":
        You know where he is. Go.
    }
    {final_choice != "":
        {
        - final_choice == "combat_lethal":
            I'm watching the vault log. You came out. He didn't. Don't ring me again tonight.
        - final_choice == "public_exposure":
            You let him walk. I'll look after the building.
            Police are on their way for David.
        - final_choice == "turn_double_agent":
            He's gone home. I'll look after the building.
            I've told the police to stand down. Your call.
        - else:
            It's done, then. I'll look after the building.
        }
        {recruiter_threat_made:
            I've told the CEO you work for me tonight.
        }
    }
    #exit_conversation
    -> DONE
+ {topic_taken} [That's all for now.]
    Right.
    #exit_conversation
    -> DONE

=== phone_share_findings ===
// lint: call-knot
{torres_identified: -> hub}
#speaker:patricia_morgan
{halloran_accused:
    Another name? Make it a better one.
- else:
    Go on, then. Who?
}
-> phone_who

=== phone_who ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
+ {found_door_log and not halloran_accused} [Dr Ruth Halloran.]
    -> phone_accuse_halloran
// Struggling run A (D3, M3): a wrong name ends the call; her own facts.
// D136 a: Ben is a live name once the player holds his folder, his notice or the log.
+ {found_door_log or ashworth_lead()} [Ben Ashworth.]
    -> phone_accuse_ashworth
+ {found_door_log or torres_suspected or has_motive() or has_exfil()} [David Torres.]
    -> phone_name_torres
+ [I've got a feeling. Nothing I can show you yet.]
    So have I. Ring me back with evidence.
    #exit_conversation
    -> DONE

// D136 a: the third suspect, as in person (accuse_ashworth). Same lines, so the
// recordings are shared. Choices-only reason menu; the log rules him out.
=== phone_accuse_ashworth ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
~ ashworth_named = true
#speaker:patricia_morgan
Ben. Why?
-> phone_ashworth_why

=== phone_ashworth_why ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
+ {ashworth_lead()} [He's broke, and he works evenings.]
    -> phone_ashworth_money
+ {found_door_log} [His badge is on the server hallway on the log.]
    -> phone_ashworth_hallway

=== phone_ashworth_money ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
#speaker:patricia_morgan
{found_door_log:
    That's why he might. It isn't how. Ben's on that log one night, Thursday the 24th, eight in the evening, on his own badge.
    -> phone_ashworth_cleared
}
Skint and on evening runs. That's a lead, not a case. Half this building is skint.
Owen keeps the badge readers. See when Ben's really in that hallway, then ring back.
#exit_conversation
-> DONE

=== phone_ashworth_hallway ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
#speaker:patricia_morgan
Once. Front door at five past eight on a Thursday evening, the hallway six minutes later, on his own badge, 4419.
-> phone_ashworth_cleared

=== phone_ashworth_cleared ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
#speaker:patricia_morgan
~ torres_reason_guessed = true
The transfers I flagged run between two and four in the morning.
The first night went in on the spare, 4471. Ben isn't either of those.
Don't throw names at me. Ring back when you're sure.
#exit_conversation
-> DONE

=== phone_accuse_halloran ===
// lint: call-knot
{patricia_ko: -> no_answer}
{halloran_accused or torres_identified: -> hub}
#speaker:patricia_morgan
{found_halloran_alibi:
    // Puzzle R1 (P2): striking a cleared decoy is a guess too.
    ~ torres_reason_guessed = true
    Halloran was in Zurich the night that badge first went in. You've seen that.
    Don't throw names at me. Ring back when you're sure.
    #exit_conversation
    -> DONE
}
Ruth. Why?
-> phone_halloran_why

// S4 (D048): twin of halloran_why in person. The suspension rests on the log.
=== phone_halloran_why ===
// lint: call-knot
{patricia_ko: -> no_answer}
{halloran_accused or torres_identified: -> hub}
#speaker:patricia_morgan
+ {found_door_log} [Her spare is on the server hallway at night. It's in the badge log.]
    And why would Ruth sell?
    -> phone_halloran_motive
+ [Her own badge came in after seven on the nights the spare was used.]
    ~ torres_reason_guessed = true
    Her own badge never comes in after seven. Read the log again.
    #exit_conversation
    -> DONE
+ [Ben Ashworth's badge is on the server hallway those same nights.]
    ~ torres_reason_guessed = true
    Ben is on that log one evening, on his own badge. That isn't Ruth.
    #exit_conversation
    -> DONE
+ {found_door_log} [Her spare was swiped on the 23rd. She's the one carrying it.]
    ~ torres_reason_guessed = true
    Her spare. Not her hand on it. Who else could carry it?
    #exit_conversation
    -> DONE
+ {not found_door_log} [I can't prove the timing yet. Owen prints the door log.]
    Then get it from him and come back. I'm not naming anyone on a hunch.
    #exit_conversation
    -> DONE
// N5 (R4): always-on cost-free exit.
+ [Not yet. I want to check something first.]
    Do. I won't write a word until you're sure.
    #exit_conversation
    -> DONE

=== phone_halloran_motive ===
// lint: call-knot
{patricia_ko: -> no_answer}
{halloran_accused or torres_identified: -> hub}
#speaker:patricia_morgan
+ [She wants the research published, and the CEO blocked her.]
    -> phone_halloran_suspend
+ {found_halloran_vetting} [TalentStack approached her at a conference in Switzerland last September.]
    -> phone_halloran_suspend
+ [The spare is hers. She wants the night log left unread.]
    -> phone_halloran_suspend
// N6 (R4): near-duplicate rejected option dropped. N5 (R4): always-on exits.
+ {not found_halloran_vetting} [I'd better read the files first.]
    Do. I won't write a word until you're sure.
    #exit_conversation
    -> DONE
+ {found_halloran_vetting} [Not yet. I need to think it through.]
    Do. I won't write a word until you're sure.
    #exit_conversation
    -> DONE

=== phone_halloran_suspend ===
// lint: call-knot
{patricia_ko: -> no_answer}
{halloran_accused or torres_identified: -> hub}
#speaker:patricia_morgan
All right. I'll suspend her access and keep her in the lab for the police.
~ halloran_accused = true
If you're wrong, that's her career. And whoever it really is has just watched Security move.
#exit_conversation
-> DONE

=== phone_name_torres ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
#speaker:patricia_morgan
// Struggling run A (D3): with both halves, the player states the case.
{has_motive() and has_exfil():
    // PX #442 t1: the case is complete in her chat, so HaX's 'Call her' text stays quiet.
    ~ case_completed_with_patricia = true
    {torres_reason_guessed:
        Again? Fine. Convince me this time.
    - else:
        David. What have you got?
    }
    -> phone_case_why
}
// PASS 5 R2 (B2): the retry is allowed, and noticed.
{torres_reason_guessed:
    Again? Fine. Convince me this time.
- else:
    David. What have you got?
}
~ why_retry = false
-> phone_torres_why

// Round 3: the shared reason menu (see m05_npc_patricia_morgan.ink,
// torres_why). Choices-only; re-checks state for a re-navigation. A wrong
// reason ends the call.
=== phone_torres_why ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
+ {why_retry} [That's all I have for now.]
    -> hub

+ {found_door_log} [His badge is on the server hallway those nights.]
    ~ torres_reason_guessed = true
    Read it again. His badge never touches the server hallway. Hers does.
    #exit_conversation
    -> DONE
+ {found_door_log} [Ben's badge is in the log on the 24th. He's the one going in.]
    ~ torres_reason_guessed = true
    Once, at eight, on his own card. That's not the pattern.
    #exit_conversation
    -> DONE
+ {found_door_log} [His badge comes in the front door six minutes before her spare. Every night.]
    -> phone_log_reason_right
+ {halloran_questioned} [Halloran puts him in her lab after hours, and the spare is the lab's.]
    Her word, about her own badge. It's enough to look, not to act.
    -> phone_partial_retry
+ {not found_door_log} [I can't prove the timing yet. Owen prints the door log.]
    Not yet, then. Owen has the log. Bring me what's on it.
    #exit_conversation
    -> DONE

=== phone_log_reason_right ===
// lint: call-knot
{patricia_ko: -> no_answer}
#speaker:patricia_morgan
~ door_log_reasoned = true
~ door_log_reasoned_first = true
// Phase 4 dialogue C1 (D5-3): the player has said the pattern; she checks it.
...Every night. And Ruth's own badge never comes in after seven.
I sign that log off every Monday. I never once read the front door.
// Fixes round 3 (2026-10-17, blind B findings 3 and 4): as in person
// (m05_npc_patricia_morgan.ink, log_reason_right). With the proof now complete
// and a motive in hand she asks for the why, and a right answer is the naming.
{has_motive() and has_exfil():
    ~ torres_suspected = true
    ~ proof_given = true
    ~ case_completed_with_patricia = true
    {found_upload_schedule:
        That's a pattern. Put it with the upload schedule and it's proof. Now tell me why he'd do it.
    - else:
        That's a pattern. Put it with the staging manifest and it's proof. Now tell me why he'd do it.
    }
    -> phone_case_why
}
// D1 (2026-10-16): with flag 3 in, the pattern ties the manifest's badge 4471 to him.
{flag3_submitted or found_manifest or found_upload_schedule:
    That's a pattern, and it ties him to the package. That's how he's doing it.
    I still need why, and you'll find that in his office.
- else:
    That's a pattern. It puts him at the door. It doesn't tell me why, and it doesn't show me the data leaving.
}
-> phone_partial_naming

=== phone_partial_naming ===
// lint: call-knot
~ torres_suspected = true
~ topic_taken = true
{not patricia_authorised_office and not office_card_obtained:
    ~ patricia_authorised_office = true
    ~ office_ok_said = true
    It's enough to look in his office. I'll tell Owen you can have the spare.
}
-> hub

// A partial answer does phone_partial_naming's work, then the reason menu comes
// back (DEBRIEF TRIM, part 3): the right reason, or "That's all I have for now."
=== phone_partial_retry ===
// lint: call-knot
~ why_retry = true
~ torres_suspected = true
~ topic_taken = true
{not patricia_authorised_office and not office_card_obtained:
    ~ patricia_authorised_office = true
    ~ office_ok_said = true
    It's enough to look in his office. I'll tell Owen you can have the spare.
}
-> phone_torres_why

// Struggling run A (D3): the full case, stated by the player (see
// m05_npc_patricia_morgan.ink, case_why). Choices-only knots that re-check
// state for a re-navigation; a wrong answer ends the call.
=== phone_case_why ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
+ {recruiter_contacted_player} [The Recruiter rang me tonight. She'd have rung him the same way.]
    ~ torres_reason_guessed = true
    Maybe. That's how she works, not why he said yes.
    #exit_conversation
    -> DONE
+ {found_stand_down_email or found_vetting_file} [The CEO stood your investigation down. Someone senior is covering for him.]
    ~ torres_reason_guessed = true
    That's why nobody caught him. I asked why he did it.
    #exit_conversation
    -> DONE
+ {found_medical_bills or found_vetting_file} [Money. His wife's treatment isn't covered, and he's borrowed against the house.]
    {proof_given:
        Money. And you've shown me how. That's both.
        -> phone_significant_findings
    }
    Money. All right. And the proof it's leaving?
    -> phone_case_proof
+ {found_torres_journal} [His own journal. He knows what it costs, and he's doing it anyway.]
    {proof_given:
        In his own hand. And you've shown me how. That's both.
        -> phone_significant_findings
    }
    In his own hand. All right. And the proof it's leaving?
    -> phone_case_proof
+ {not found_stand_down_email and not found_vetting_file} [I need to put it together properly first.]
    Do. I won't write a word until you're sure.
    #exit_conversation
    -> DONE

=== phone_case_proof ===
// lint: call-knot
{patricia_ko: -> no_answer}
{torres_identified: -> hub}
+ {found_door_log} [His badge is on the server hallway those nights.]
    ~ torres_reason_guessed = true
    Read it again. His badge never touches the server hallway. Hers does.
    #exit_conversation
    -> DONE
+ {(flag3_submitted or found_manifest) and found_door_log} [The staging manifest. Badge 4471 staged it, and his swipe lets that spare in.]
    -> phone_significant_findings
+ [He's been in late, and nobody else has.]
    ~ torres_reason_guessed = true
    Late isn't leaving. I need the data going out, under his name.
    #exit_conversation
    -> DONE
+ {found_upload_schedule} [The upload schedule. He's the operator, on site, tonight.]
    -> phone_significant_findings

=== phone_significant_findings ===
// lint: call-knot
{torres_identified: -> hub}
#speaker:patricia_morgan
...Damn. His kids drew on the tablecloth at our Christmas party.
{halloran_accused:
    And I'll have Ruth's access back tonight. You can do your own apologising.
}
#complete_task:identify_torres
~ torres_identified = true
~ case_completed_with_patricia = true
~ patricia_authorised_office = true
{
- in_vault:
    If you're already in the data centre, stay there. That's the terminal he has to come back to.
- not torres_print_collected and not vault_reader_seen and (not server_password_obtained or owen_ko):
    The data centre door runs on fingerprints, and it just logged his. He's at the upload terminal.
- else:
    The data centre door just logged his print. He's at the upload terminal.
}
{not owen_ko and not office_card_obtained and not office_ok_said:
    I've told Owen you can have the spare for his office.
}
// m6: the "finish the research server" sign-off is HaX's job and her texts say it, so it is cut here.
{
- in_vault:
- torres_print_collected:
    That settles it. You've already got his print for the vault door, so go.
- vault_reader_seen:
    You'll need his print for that door. His office first.
}
Whatever you decide in front of him, ring me when it's done.
-> phone_significant_findings_choices

=== phone_significant_findings_choices ===
// lint: call-knot
{patricia_ko: -> no_answer}
+ {found_door_log and not door_log_reasoned} [And the badge log. He comes in the front door six minutes before her spare.]
    ~ door_log_reasoned = true
    ...Every night. And Ruth's own badge never comes in after seven.
    I sign that log off every Monday. I never once read the front door.
    -> phone_significant_findings_choices
+ [On my way.]
    #exit_conversation
    -> DONE

=== phone_hold_him ===
// lint: call-knot
{final_choice != "": -> hub}
#speaker:patricia_morgan
I know. I'm watching the vault log. He hasn't moved.
-> phone_hold_him_choices

=== phone_hold_him_choices ===
// lint: call-knot
+ [Understood.]
    #exit_conversation
    -> DONE
