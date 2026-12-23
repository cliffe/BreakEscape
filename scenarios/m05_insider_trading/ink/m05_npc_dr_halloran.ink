// ===========================================
// Mission 5: NPC - Dr Ruth Halloran
// Chief Scientist, Project Heisenberg lead
//
// PASS 2: never reaches DONE/END (lesson 21). Her spare badge now opens
// the server hallway (second route beside Owen's clone). The old
// #unlock_room / #unlock_task tags were not engine tags and did nothing.
// Her Heisenberg lines now match the mission's stakes (the 999 dispatch
// rollout), not the pre-alignment "military communications" draft.
//
// PASS 4 (whodunnit): she is the red herring. Asked about her spare badge
// (the night log), she gives her Zurich alibi, says the spare is signed out through her,
// and who works in her lab late. That clears her. Round 2: it no longer
// sets torres_suspected on its own (the player still has to make the case).
// If the player accused her first, she's suspended and says so, still
// answers, and won't hand over her spare.
//
// PASS 4 (dialogue): hub_quiet gives the hub a re-entry line (m03 pattern).
// It is also set before the hub after the scenes that end on a hard line
// (her suspension, the alibi, the news about David), so "What else?"
// doesn't follow "Oh, no."
// ===========================================

VAR halloran_influence = 0                // 0-100 scale
VAR topic_heisenberg = false
VAR topic_team = false
VAR topic_torres_defense = false
VAR told_about_torres = false
VAR first_meeting = true
VAR accused_acknowledged = false
VAR hub_quiet = false
VAR asked_vault = false       // puzzle R1 (D-A): the gloves answer, once
VAR reinstated_said = false   // scenario design R2 (R2-M1): the "access back" line, once
VAR spare_handed = false      // puzzle browser F3: retires the ask in the same conversation (the synced server_badge_obtained only arrives with the pickup)
VAR spare_in_briefcase = false // local: the player has told her the spare was in David's briefcase
VAR spare_found_told = false  // local (S4): the 'where did you find it' answer has been given, once
VAR fate_noted = false        // Phase 4 dialogue C1 (D5-8): her reaction to Torres' fate, once

// Synced from scenario globals
VAR player_name = "Agent 0x00"
VAR torres_identified = false
VAR server_badge_obtained = false
VAR found_door_log = false
VAR found_halloran_alibi = false // Synced scenario global: the player has Halloran's Zurich alibi; also set by the conference lanyard's onRead
VAR halloran_questioned = false
VAR halloran_accused = false
VAR final_choice = "" // Synced scenario global: Torres' fate; set by m05_torres_confrontation and HaX's post-KO call. Read for her reaction (D5-8)
VAR patricia_ko = false
VAR vault_reader_seen = false
VAR server_password_obtained = false
VAR spare_missing_known = false // Synced scenario global (S4): Halloran has said the lab spare is missing from its hook; set by Halloran
VAR torres_strain_heard = false // Synced scenario global (S4, new): the player has heard David is under strain at home (Halloran or Lisa); gates Patricia's torres_why option
VAR spare_badge_taken = false // Synced scenario global (puzzle R2, R2-2): the player holds the visitor spare (set on pickup), so the variant survives a reload

// ===========================================
// INITIAL MEETING
// ===========================================

=== start ===
#complete_task:talk_to_dr_halloran
{halloran_accused and not accused_acknowledged:
    ~ accused_acknowledged = true
    ~ first_meeting = false
    -> accused_greeting
}
{not first_meeting:
    -> hub
}
// Engine robustness audit (m01-m08): the met flag is set in each opening choice, not
// before the opening, so an Esc (this knot owns the choices, so a reopen re-runs it) or a
// reload at these choices brings the opening back instead of skipping to the hub.
#speaker:narrator
Narrator: A woman in her mid-forties looks up from a whiteboard dense with lattice notation.

#speaker:dr_halloran
Dr Ruth Halloran: You're the consultant. Ruth Halloran. I run Heisenberg.

Dr Ruth Halloran: Find whoever did this, and quickly. Patricia says it's one of mine. I hope to God she's wrong.

+ [Walk me through what was taken. It'll help me narrow it down.]
    ~ first_meeting = false
    // No tag here: heisenberg_explanation's own tag lands on the same line,
    // and two tags would show two popups (D5-6).
    ~ halloran_influence += 10
    -> heisenberg_explanation

+ [I need to talk to everyone with access to Heisenberg.]
    ~ first_meeting = false
    Dr Ruth Halloran: My team didn't do this.
    -> defensive_response

+ [Could you have missed someone behaving differently?]
    ~ first_meeting = false
    ~ halloran_influence -= 5
    #influence_decreased
    Dr Ruth Halloran: I know my people.
    -> defensive_response

=== heisenberg_explanation ===
#speaker:dr_halloran
~ topic_heisenberg = true
~ halloran_influence += 5
#influence_increased

Dr Ruth Halloran: They've been taking the production keys and the rotation schedule. Years of lattice work.

Dr Ruth Halloran: Lattice-based, built to survive a quantum computer. That's a problem for the 2030s.

{halloran_influence >= 15:
    Dr Ruth Halloran: Tonight's problem is simpler.
    ~ halloran_influence += 5
    #influence_increased
    Dr Ruth Halloran: The keys rotate region by region during the rollout. Hold the keys, know the windows, and you don't need to break anything. You wait.
    Dr Ruth Halloran: People could die waiting for an ambulance. I've done the arithmetic. I try not to look at it.
}

-> hub

=== defensive_response ===
#speaker:dr_halloran

Dr Ruth Halloran: My team are brilliant, and vetted to the hilt.

Dr Ruth Halloran: If one of them did this, somebody gave them a reason. Pressure. Coercion.

+ [I'm not here to judge. Whoever did this might be a victim too.]
    ~ halloran_influence += 10
    #influence_increased
    Dr Ruth Halloran: Thank you. Not many in your line would say that.
    -> hub

+ [A reason doesn't make it right. They made a choice.]
    ~ halloran_influence -= 10
    #influence_decreased
    Dr Ruth Halloran: We're done here.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// ===========================================
// CONVERSATION HUB
// ===========================================

=== hub ===
// Scenario design R1 (M1): a reopened person-chat resumes at the hub, so a
// player who met her before accusing her hears the suspension here.
{halloran_accused and not accused_acknowledged:
    ~ accused_acknowledged = true
    -> accused_greeting
}
#speaker:dr_halloran
// Phase 4 dialogue C1 (D5-8): after the fate, the first reopen notices it.
{
- hub_quiet:
    ~ hub_quiet = false
- final_choice != "" and not fate_noted:
    ~ fate_noted = true
    {
    - final_choice == "arrest" or final_choice == "combat_nonlethal":
        Dr Ruth Halloran: The police have David. Nobody's told me anything else.
    - final_choice == "public_exposure":
        Dr Ruth Halloran: David put his head round my door on his way out. He said thank you, and went.
    - final_choice == "combat_lethal":
        Dr Ruth Halloran: I've rung David twice. He's not answering.
    - else:
        Dr Ruth Halloran: {patricia_ko:Security say|Patricia says} I'm to treat David as normal on Monday. I don't know how I'll manage that.
    }
- else:
    Dr Ruth Halloran: {&What else?|Go on, so.|Quickly, please. I've work to do.}
}

+ {not topic_heisenberg} [What exactly is Heisenberg?]
    -> heisenberg_explanation

+ {not topic_team} [Tell me about your team.]
    -> ask_team_members

+ {topic_team and not topic_torres_defense and halloran_influence >= 20} [What can you tell me about David Torres?]
    -> ask_torres

+ {found_door_log and not halloran_questioned} [Your spare badge has been through the server hallway at night. Four times.]
    -> spare_badge

+ {not server_badge_obtained and not spare_handed and not spare_badge_taken and topic_heisenberg and not halloran_accused} [I need into the server hallway. Your badge opens it.]
    -> request_research_access

// Puzzle R1 (D-A): the vault's second enrolled print, once the player has
// heard of the vault (Owen's password handover, or the reader itself).
+ {(vault_reader_seen or server_password_obtained) and not asked_vault} [The key vault takes your thumbprint. Could someone have lifted it?]
    -> ask_vault

// C2 (D5C2-6): after the fate she may have just said his name herself.
+ {torres_identified and not told_about_torres and final_choice == ""} [It's David.]
    -> halloran_guilt

+ {torres_identified and not told_about_torres and final_choice != ""} [It was David. I'm sorry.]
    -> halloran_guilt

+ [That's all for now.]
    Dr Ruth Halloran: Good luck. I mean that.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== ask_team_members ===
#speaker:dr_halloran
~ topic_team = true
~ halloran_influence += 5
#influence_increased

Dr Ruth Halloran: Eight people. I hired most of them myself.

Dr Ruth Halloran: Amara and Tomasz could rebuild the key exchange from memory. David Torres is my cryptography lead, the best I've worked with.

{halloran_influence >= 20:
    ~ halloran_influence += 5
    #influence_increased
    Dr Ruth Halloran: Ben's frightened of falling behind. David's had a hard year at home. I've carried both of them.
    ~ torres_strain_heard = true
}

-> hub

=== ask_torres ===
#speaker:dr_halloran
~ topic_torres_defense = true

Dr Ruth Halloran: David made Heisenberg work. Two years of his life are in that key exchange.

{halloran_influence >= 30:
    ~ halloran_influence += 10
    #influence_increased
    Dr Ruth Halloran: I've watched him fight the insurer for months. Every denial letter, he'd come in next morning and work twice as hard.
}

-> hub

// Puzzle R1 (P8), R2 (R2-2): the spare she hands over is the lab's visitor
// spare, #4471, the badge the log shows at night. It is signed out through
// her; the hook by the door is set dressing only, never a source.
=== ask_vault ===
#speaker:dr_halloran
~ asked_vault = true
Dr Ruth Halloran: Off me? Not in this lab. Gloves at the bench, always. It's the first rule I wrote.
Dr Ruth Halloran: You'll not lift anything of mine in here.
-> hub

=== request_research_access ===
#speaker:dr_halloran

{halloran_influence >= 25:
    {spare_missing_known:
        Dr Ruth Halloran: Still not on the hook.
        -> hub
    }
    ~ halloran_influence += 5
    #influence_increased
    ~ spare_missing_known = true
    Dr Ruth Halloran: I'd give you the lab spare. It should be on the hook by the door.
    Dr Ruth Halloran: It isn't. Nobody's signed it out, and I'm the only one who can.
    -> hub
- else:
    Dr Ruth Halloran: I don't know you well enough to hand you my access.
    Dr Ruth Halloran: Owen's own badge opens it. He won't lend it, but you're the security expert.
    -> hub
}

// Scenario design R2 (R2-M1): once Torres is named she has been reinstated,
// so the greeting says that instead (and halloran_guilt doesn't repeat it).
=== accused_greeting ===
{torres_identified:
    ~ reinstated_said = true
    #speaker:dr_halloran
    {patricia_ko:
        Dr Ruth Halloran: Security have given me my access back. I'll want an apology from you. Not tonight.
    - else:
        Dr Ruth Halloran: Patricia's given me my access back. I'll want an apology from you. Not tonight.
    }
    ~ hub_quiet = true
    -> hub
}
#speaker:narrator
Narrator: Dr Halloran sits at her bench with her coat on, as if she's been told to wait.
#speaker:dr_halloran
Dr Ruth Halloran: Security have suspended my access. I'm to wait here for the police. On your say-so, I gather.
Dr Ruth Halloran: Ask what you came to ask.
~ hub_quiet = true
-> hub

=== spare_badge ===
#speaker:dr_halloran
~ halloran_questioned = true
~ found_halloran_alibi = true
// Phase 4 dialogue C1 (D5-11): the wrong accusation costs something here.
{halloran_accused and not torres_identified:
    Dr Ruth Halloran: You could have asked me this before you rang Security.
}
{
- spare_badge_taken and not spare_found_told:
    Dr Ruth Halloran: The spare. Where did you find it?
    -> spare_found
- spare_missing_known:
    Dr Ruth Halloran: The spare that went missing tonight. I've never signed it out at night.
- else:
    Dr Ruth Halloran: My spare? It's the visitor spare, signed out through me. I haven't signed it out in months.
}
-> spare_alibi

=== spare_found ===
#speaker:dr_halloran
{spare_found_told: -> hub}
+ [In David's briefcase.]
    ~ spare_found_told = true
    ~ spare_in_briefcase = true
    Dr Ruth Halloran: ...David. He knew where the hook was. Everyone does.
    -> spare_alibi
+ [Somewhere it shouldn't have been.]
    ~ spare_found_told = true
    Dr Ruth Halloran: Then someone borrowed it. I never signed it out at night.
    -> spare_alibi

=== spare_alibi ===
#speaker:dr_halloran
Dr Ruth Halloran: The twenty-third I was in Zurich, giving a paper to two hundred people. The conference lanyard's still on my monitor.
// PASS 5 (m3): three names, not one. The badge log's front-door times decide it.
Dr Ruth Halloran: Who's in here after hours? Amara some evenings, gone by ten. Ben, for his test runs. David, some nights. He says it's quieter than his office.
{not spare_in_briefcase:
    Dr Ruth Halloran: Any of them could have walked out with it. I never thought to count.
}
~ hub_quiet = true
-> hub

=== halloran_guilt ===
#speaker:dr_halloran
~ told_about_torres = true
{halloran_accused and not reinstated_said:
    ~ reinstated_said = true
    {patricia_ko:
        Dr Ruth Halloran: Security have given me my access back. I'll want an apology from you. Not tonight.
    - else:
        Dr Ruth Halloran: Patricia's given me my access back. I'll want an apology from you. Not tonight.
    }
}

Dr Ruth Halloran: I should have seen it. He was pulling away, working late, alone, avoiding my eye.

Dr Ruth Halloran: I signed his overtime every week and never once asked what it was for.

+ [Someone picked him because he was drowning. That isn't on you.]
    Dr Ruth Halloran: It doesn't help. Thank you anyway.
    {final_choice != "turn_double_agent": -> torres_defense}
    ~ hub_quiet = true
    -> hub

+ [He made his choice.]
    Dr Ruth Halloran: He did. So did they, when they picked him.
    ~ hub_quiet = true
    -> hub

=== torres_defense ===
#speaker:dr_halloran

Dr Ruth Halloran: What happens to him now?

// D5-8: once his fate is settled, the player can't promise anything.
+ {final_choice == ""} [That depends on whether he helps us.]
    Dr Ruth Halloran: Then think about his circumstances when you're in front of him. Please.
    ~ hub_quiet = true
    -> hub

+ {final_choice == "combat_lethal"} [He's dead. I'm sorry.]
    Dr Ruth Halloran: Then there's nothing left to decide.
    ~ hub_quiet = true
    -> hub

+ {final_choice != "" and final_choice != "combat_lethal"} [It's out of my hands now.]
    Dr Ruth Halloran: It was never in yours.
    ~ hub_quiet = true
    -> hub

+ {final_choice == ""} [He'll face justice.]
    Dr Ruth Halloran: I suppose he will. #delivery: quietly
    ~ hub_quiet = true
    -> hub
