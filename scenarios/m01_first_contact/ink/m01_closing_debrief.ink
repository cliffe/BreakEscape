// ================================================
// Mission 1: First Contact - Closing Debrief
// Act 3: Mission Complete
// UPDATED: Feedback based on ACTUAL player choices,
// ================================================

// Variables from gameplay - these should be set by the game
VAR player_name = "Agent"
VAR final_choice = ""             // From Derek confrontation (arrest/recruit/expose)
VAR objectives_completed = 0      // Percentage of objectives done
VAR lore_collected = 0            // Number of LORE fragments found
VAR lore_tracked = false          // m01 has no lore fragments and nothing counts them, so the lore lines stay off until it does
VAR found_casualty_projections = false  // Found the critical evidence
VAR found_target_database = false       // Found the targeting demographics
VAR doc_it_security_concerns = false    // The six optional investigation notes (collect_investigation_docs)
VAR doc_patricia_notes = false
VAR doc_infiltration_timeline = false
VAR doc_it_incident_log = false
VAR doc_maya_research = false
VAR doc_maya_tip = false
VAR talked_to_maya = false              // Interacted with Maya Chen
VAR talked_to_kevin = false             // Got help from Kevin
VAR maya_identity_protected = true      // Did player protect Maya's identity
VAR revealed_informant = false          // Synced scenario global: Maya has said she sent the tip

// Moral choice: Kevin's frame-up
VAR kevin_choice = ""             // warn, evidence, ignore, wrongly_accused
VAR kevin_gear_all = false        // Took Kevin's lockpicks and keycard together
VAR confrontation_approach = ""   // From Derek confrontation (aggressive, evidence_based)
VAR kevin_protected = false       // Did player help Kevin?
VAR kevin_accused = false         // Did player accuse Kevin of being ENTROPY?
VAR contingency_file_read = false // Did player pick up the CONTINGENCY file?
VAR entropy_reveal_read = false   // Did player read the ENTROPY Network Architecture?

// Launch choice tracking
VAR player_aborted_attack = false
VAR player_launched_attack = false
VAR m01_derek_sending = false // Synced scenario global: Derek had started typing in the launch code
VAR m01_derek_code_in = false // Synced scenario global: his code was in and the countdown had started
VAR launch_timed_out = false // Synced scenario global: the countdown reached zero, nobody pressed launch
VAR m01_door_log_wiped = false
VAR m01_reported_after_device = false

// NPC casualty tracking
VAR kevin_ko = false              // Did player KO Kevin?
VAR sarah_ko = false              // Did player KO Sarah?
VAR maya_ko = false               // Did player KO Maya?
VAR framing_evidence_seen = false  // Was Kevin confronted with planted evidence?
VAR kevin_evidence_shown = false   // A44: Kevin showed the player the inconsistencies (set in m01_npc_kevin.ink)
VAR kevin_advice = ""              // A7: calm or document, the advice given when warning Kevin
VAR m01_kevin_warned_after_derek = false   // Kevin was warned once Derek was already dealt with
VAR architect_letter_taken = false // A8: The Architect's Letter taken from Derek's safe
VAR campaign_materials_taken = false // A8: Campaign Materials taken
VAR derek_ko_unprovoked = false    // A10: Derek knocked out without the fight choice

// Security Audit Assessment
VAR security_audit_completed = false    // Did player complete the security audit?
VAR audit_correct_answers = 0           // Number of correct security assessments
VAR audit_wrong_answers = 0             // Number of incorrect assessments
VAR m01_audit_offered = false             // Synced scenario global: Kevin's hub has offered the audit quiz

// ================================================
// START: DEBRIEF BEGINS
// ================================================

=== start ===
// Read the contingency file and did nothing: the "ignore" outcome. Only the
// phone knots that set it are unreachable, so the debrief infers it.
{ contingency_file_read && kevin_choice == "" && not kevin_ko:
    ~ kevin_choice = "ignore"
}
{launch_timed_out: -> launch_timeout}
{ player_launched_attack:
    -> launch_weight
- else:
    -> normal_opening
}

// ================================================
// LAUNCH PATH — MORAL WEIGHT
// ================================================

=== launch_weight ===

#speaker:agent_0x99

Agent HaX: You had the device in your hands, Agent. The logs show the launch code came from it. #delivery: very quiet, controlled, cold

Agent HaX: Tell me why.

+ [It was me. I didn't abort.]
    -> launch_confession
+ [Say nothing.]
    -> launch_assumed_derek

=== launch_assumed_derek ===
Agent HaX: Nothing. Then the report says what the logs say.

-> launch_toll

// The clock ran out with Derek's code in: the player did not press launch.
=== launch_timeout ===

#speaker:agent_0x99

Agent HaX: Derek got his code in, and the clock ran out before anyone stopped it.

-> launch_toll

=== launch_toll ===
Agent HaX: Forty-seven hospitals received simultaneous closure alerts. Switchboards drowned in spoof traffic. Eleven thousand bogus emergency calls in the first hour.

Agent HaX: We weren't fast enough.

Agent HaX: Your technical work is solid. The evidence package will prosecute Derek for life.

+ [What happens to the people who were hurt?]
    Agent HaX: Real callers couldn't get through. They're the ones I'm worried about.
    -> launch_aftermath
+ [What happens now?]
    Agent HaX: Damage control first. Then you and I write this up.
    -> launch_aftermath

=== launch_confession ===
Agent HaX: ...

Agent HaX: I see.

+ [I froze. I don't know why.]
    Agent HaX: People freeze. In this job you don't get to do it twice.
    -> launch_aftermath
+ [I wanted to understand what would happen.]
    Agent HaX: Now you know. Forty-seven hospitals got fake closure alerts.
    -> launch_aftermath
+ [Derek was right. People needed to learn.]
    Agent HaX: Then you and I have very different ideas about what this job is for.
    Agent HaX: We'll talk again. After I've had time to think about what to do with that.
    -> launch_aftermath

=== launch_aftermath ===
Agent HaX: Some people have died. The full number is still being assessed. Our teams are on the ground.

{launch_timed_out:
    Agent HaX: It went out on your watch, and you'll carry it.
- else:
    Agent HaX: It went out from your hands, and you'll carry it.
}

Agent HaX: Are you still fit for the next operation?

+ [Yes. It won't happen again.]
    Agent HaX: I'd like to believe you. It'll take more than your word, though.
    -> evidence_review
+ [I'm not certain.]
    Agent HaX: Honest answer. We'll talk before your next deployment.
    -> evidence_review

// ================================================
// NORMAL OPENING — abort path or attack stopped
// ================================================

=== normal_opening ===

#speaker:agent_0x99

{ m01_reported_after_device:
    Agent HaX: Agent. Forty-two to eighty-five people go home tonight because of you.
- else:
    Agent HaX: Agent. First, I need you to understand what you accomplished today.

    { found_casualty_projections:
        Agent HaX: Those casualty projections: 42 to 85 people.
    - else:
        Agent HaX: Operation Shatter would have killed people.
    }

    Agent HaX: They're going to live. Because of you.
}

+ [That's what matters]
    Agent HaX: It is. Remember that on the bad days.
    -> evidence_review
+ [It was close. Too close.]
    -> close_call

// ================================================
// CLOSE CALL ACKNOWLEDGMENT
// ================================================

=== close_call ===
{m01_derek_code_in:
    Agent HaX: Minutes. Derek's code was already in, and you stopped it with the clock running.
- else:
    Agent HaX: 72 hours. That's how close we cut it.
}

-> evidence_review

// ================================================
// EVIDENCE REVIEW - Based on what player actually found
// ================================================

=== evidence_review ===
Agent HaX: How you did it counts. You got onto their operative's account, escalated to the infrastructure account running Operation Shatter, and pulled its keys.

{player_launched_attack:
    Agent HaX: That chain is what will convict him.
- else:
    Agent HaX: That's the chain that stopped this.
}

{not player_launched_attack and m01_door_log_wiped and not doc_it_incident_log:
    Agent HaX: Derek wiped the door log before we copied it. Those night entries are gone from the system.
}
{not player_launched_attack and m01_door_log_wiped and doc_it_incident_log:
    Agent HaX: Derek wiped the door log, but the entries are still in Kevin's paper log.
}

{found_casualty_projections && found_target_database:
    -> evidence_complete
}
{found_casualty_projections && not found_target_database:
    -> evidence_partial_projections
}
{not found_casualty_projections && found_target_database:
    -> evidence_partial_database
}
{not found_casualty_projections && not found_target_database:
    -> evidence_minimal
}

=== function all_notes_found() ===
~ return doc_it_security_concerns and doc_patricia_notes and doc_infiltration_timeline and doc_it_incident_log and doc_maya_research and doc_maya_tip and architect_letter_taken and campaign_materials_taken

=== evidence_complete ===
{ all_notes_found():
    Agent HaX: You found everything. The casualty projections. The target demographics database. The complete Operation Shatter documentation.
- else:
    Agent HaX: You got the two that matter. The casualty projections and the target demographics database.
}

Agent HaX: This is exactly what prosecutors need. Derek's death calculations, with The Architect's approval at the bottom. The targeting methodology.

{ all_notes_found():
    Agent HaX: Thorough work. You didn't rush past the evidence.
- else:
    Agent HaX: A few notes around the office slipped past you. Forensics will sweep for them.
}

-> npc_interactions

=== evidence_partial_projections ===
Agent HaX: You found the casualty projections, the smoking gun. Derek's death calculations, The Architect's approval.

Agent HaX: We're missing the full target demographics database, but that's recoverable from their servers now that we have access.

-> npc_interactions

=== evidence_partial_database ===
Agent HaX: You found the target demographics database: 2.3 million people profiled for vulnerability.

Agent HaX: We don't have Derek's casualty projections, but the database alone proves intent. They were targeting vulnerable populations deliberately.

Agent HaX: Our forensics team is recovering the rest from their systems.

-> npc_interactions

=== evidence_minimal ===
{entropy_reveal_read:
    Agent HaX: The ENTROPY network file you read is with us now. You didn't get to the Shatter documents themselves.
- else:
    Agent HaX: The core Operation Shatter documentation is still being recovered by our forensics team.
}

{player_launched_attack:
    Agent HaX: We're relying on digital forensics for the prosecution evidence.
- else:
    Agent HaX: The operation is stopped, but we're relying on digital forensics for the prosecution evidence.
}

Agent HaX: Next time, prioritise document recovery. Physical evidence is harder to deny in court.

-> npc_interactions

// ================================================
// NPC INTERACTIONS - Based on who player talked to
// ================================================

=== npc_interactions ===
{sarah_ko:
    Agent HaX: Sarah on reception has filed a complaint about a contractor who punched her. Your cover at Viral Dynamics is gone with it.
}
// Both informants removed
{kevin_ko && maya_ko:
    -> both_removed
}
// Maya removed (Kevin still operational)
{maya_ko && talked_to_kevin:
    -> kevin_helped_maya_removed
}
{maya_ko:
    -> maya_removed_alone
}
// Kevin removed (Maya still operational or not talked to)
{kevin_ko && talked_to_maya:
    -> worked_with_maya_kevin_removed
}
{kevin_ko:
    -> kevin_removed_alone
}
// Normal paths
{talked_to_kevin && talked_to_maya:
    -> worked_with_both
}
{talked_to_kevin:
    -> worked_with_kevin
}
{talked_to_maya:
    -> worked_with_maya
}
-> worked_alone

=== worked_with_both ===
Agent HaX: I noticed you worked with both Kevin and Maya.

Agent HaX: Kevin gave you legitimate access: that's the IT contractor cover working as intended.

{maya_identity_protected:
    Agent HaX: And Maya... you protected her identity. She's safe. She can continue her work without looking over her shoulder.
    Agent HaX: That matters. She took a risk contacting us.
- else:
    Agent HaX: Maya's identity was compromised during the operation. We're relocating her for safety.
    Agent HaX: She'll be okay, but her career at Viral Dynamics is over. Collateral damage.
}

-> kevin_frame_discussion

=== worked_with_kevin ===
Agent HaX: Kevin's cooperation paid off. The IT contractor cover got you legitimate access without raising suspicion.

-> kevin_frame_discussion

=== worked_with_maya ===
Agent HaX: Maya was taking a risk talking to you. I hope you appreciated that.

{maya_identity_protected:
    Agent HaX: Her identity stayed protected. She can continue investigating on her own terms now.
- else:
    Agent HaX: Unfortunately, her identity was compromised. We're handling her protection.
}

-> kevin_frame_discussion

=== worked_alone ===
Agent HaX: You handled this mostly solo. Independent approach.

Agent HaX: Sometimes that's the right call. Fewer people involved means fewer potential leaks.

-> kevin_frame_discussion

=== worked_with_maya_kevin_removed ===
{revealed_informant:
    Agent HaX: You used Maya as your primary source. Good call. She knew exactly what was happening at Viral Dynamics.
- else:
    Agent HaX: You spoke to Maya, but you never got her story.
}

{maya_identity_protected:
    Agent HaX: Her identity stayed protected throughout. She can continue working without looking over her shoulder.
- else:
    Agent HaX: Unfortunately Maya's identity came out during the operation. We're handling her protection.
}

Agent HaX: Kevin Park was removed from the picture during the operation.

Agent HaX: We ran Kevin's background after the fact. Nothing connects him to ENTROPY. He was the IT manager, doing his job, flagging concerns, following procedure.

Agent HaX: You had the authority to make that call. I'm noting it as an operational decision, not a failure.

-> kevin_ko_discussion

=== kevin_removed_alone ===
{talked_to_kevin:
    Agent HaX: You never brought Maya in.
- else:
    Agent HaX: You ran this operation without building rapport with either Kevin or Maya. Self-sufficient approach.
}

Agent HaX: Kevin Park was removed from the picture during the operation.

Agent HaX: Post-operation check on Kevin's files confirms: no ENTROPY connections. No hidden agenda.

Agent HaX: He was exactly what he appeared to be: an IT manager who'd been raising security concerns nobody would listen to.

{
- launch_timed_out:
    Agent HaX: Shatter went out. I'm noting the loss.
- player_launched_attack:
    Agent HaX: You had the authority. I'm noting the loss.
- else:
    Agent HaX: You had the authority. The operation succeeded. I'm logging it as an operational casualty, not a failure of judgment.
}

-> kevin_ko_discussion

=== both_removed ===
Agent HaX: Both Kevin Park and Maya Chen were removed from the picture during the operation.

Agent HaX: Neither of them was ENTROPY.

Agent HaX: Kevin was an IT manager flagging concerns. Maya was our own informant, the one who brought us the lead on Operation Shatter in the first place.

Agent HaX: We lost whatever intelligence Maya had still to share. That's a real cost. ENTROPY's internal connections, the names she hadn't written down yet, gone.

{
- launch_timed_out:
    Agent HaX: Shatter went out. I'm noting the loss.
- player_launched_attack:
    Agent HaX: You had the authority. I'm noting the loss.
- else:
    Agent HaX: You had the authority to make those calls. The mission succeeded. But I'm noting it: two civilians removed, one of them our asset.
}

-> kevin_ko_discussion

=== kevin_helped_maya_removed ===
Agent HaX: Kevin gave you access: the IT contractor cover did its job.

Agent HaX: Maya Chen was removed during the operation.

Agent HaX: Maya was the one who contacted SAFETYNET. Whatever she was still going to tell us, we won't get now.

Agent HaX: She wasn't ENTROPY. She was trying to help. I'm logging it as an operational casualty.

+ [The mission still succeeded.]
    {player_launched_attack:
        Agent HaX: The technical work succeeded. Derek's in custody. That doesn't settle what today cost, and Maya is part of that cost.
    - else:
        Agent HaX: It did. Derek's in custody. Operation Shatter is stopped.
    }
    Agent HaX: Just remember what it cost. That's what makes you better at this.
    -> kevin_frame_discussion
+ [I know. It wasn't ideal.]
    Agent HaX: Honest answer. Carry it. It'll make you sharper next time.
    -> kevin_frame_discussion

=== maya_removed_alone ===
{not talked_to_maya:
    Agent HaX: You ran this mostly solo.
}

Agent HaX: Maya Chen was removed during the operation.

Agent HaX: We may never know what Maya had to tell us. She'd been documenting everything about ENTROPY's operations at Viral Dynamics.

Agent HaX: The parts she hadn't written down yet (names, contacts, methods), that intelligence is gone.

Agent HaX: Maya wasn't ENTROPY. She was our informant. She trusted SAFETYNET enough to reach out, and that cost her.

{
- launch_timed_out:
    Agent HaX: Shatter went out. I'm noting the loss.
- player_launched_attack:
    Agent HaX: You had the authority. I'm noting the loss.
- else:
    Agent HaX: You had the authority. The operation succeeded. I'm noting the loss.
}

+ [Understood. The mission came first.]
    {player_launched_attack:
        Agent HaX: Maya is gone, and her intelligence with her. Hold that.
    - else:
        { found_casualty_projections:
            Agent HaX: And it did. Keep that in proportion: the people in those projections are alive.
        - else:
            Agent HaX: And it did. Keep that in proportion: the people Shatter would have killed are alive.
        }
        Agent HaX: But we lost Maya's intelligence. That gap shows up in the next mission.
    }
    -> kevin_frame_discussion
+ [It wasn't something I'm proud of.]
    Agent HaX: Good. The day you stop caring about that is the day I worry about you.
    {player_launched_attack:
        Agent HaX: Stopping ENTROPY's next operation is still worth fighting for. That's what Maya wanted.
    - else:
        Agent HaX: Focus ahead. Operation Shatter is stopped. That's what Maya wanted.
    }
    -> kevin_frame_discussion

// ================================================
// KEVIN KO DISCUSSION - When player removed Kevin
// ================================================

=== kevin_ko_discussion ===
+ [He was in the way. Mission needed to proceed.]
    {player_launched_attack:
        Agent HaX: Derek is in custody. Kevin's removal is harder to justify against how this ended.
    - else:
        Agent HaX: And it did. Derek's in custody. Operation Shatter is stopped.
    }
    Agent HaX: Kevin's collateral won't be on the official record as anything other than operational necessity.
    -> security_audit_review
+ [I'd make the same call again.]
    Agent HaX: That's the mark of someone who can handle field work. You made a decision and owned it.
    Agent HaX: Just carry it with you. It'll make you better at this, not worse.
    -> security_audit_review
+ [It wasn't my finest moment.]
    Agent HaX: Honest answer. Those are the calls that stay with you.
    Agent HaX: Kevin will be fine physically. And he'll never know how close he came to being caught in all of this.
    {not player_launched_attack:
        Agent HaX: You stopped an attack that would have killed people. Keep that in perspective.
    }
    -> security_audit_review

// ================================================
// KEVIN FRAME-UP - Moral choice consequences
// ================================================

=== kevin_frame_discussion ===
{kevin_ko:
    // Kevin was already removed — the frame-up scenario doesn't apply
    -> security_audit_review
}
{kevin_choice == "":
    // Player didn't encounter the frame-up files
    -> security_audit_review
}
{kevin_choice == "warn":
    -> kevin_warned
}
{kevin_choice == "evidence":
    -> kevin_evidence
}
{kevin_choice == "ignore":
    -> kevin_ignored
}
{kevin_choice == "wrongly_accused":
    -> kevin_wrongly_accused_outcome
}

=== kevin_warned ===
Agent HaX: I saw in your report that you warned Kevin about the frame-up.

{
- m01_kevin_warned_after_derek:
    Agent HaX: You got to him before our team got to the logs. He knew what was coming.
- else:
    Agent HaX: That was risky. If he'd panicked, if Derek had noticed...
}

+ [He deserved to know]
    {
    - kevin_advice == "calm" and m01_kevin_warned_after_derek:
        Agent HaX: He did. He stayed put, and he can take investigators through every forgery.
    - kevin_advice == "calm":
        Agent HaX: He did. He kept his head down, and he can take investigators through every forgery.
    - kevin_advice == "document":
        Agent HaX: He did. He wrote everything down today, and his timeline is already with a solicitor.
    - else:
        Agent HaX: He did. When the forged logs come up, he'll be ready for them.
    }
    Agent HaX: His life isn't ruined, because you took five minutes to be decent.
    -> kevin_outcome_positive
+ [I couldn't just let Derek destroy him]
    Agent HaX: You're right. Kevin didn't ask to be part of this. He helped you because he's a good person.
    Agent HaX: Derek would have fed him to the wolves. You didn't let that happen.
    -> kevin_outcome_positive

=== kevin_evidence ===
Agent HaX: The contingency files you left for investigators: that was smart.

Agent HaX: Our team found them as soon as they went in, and they've flagged Kevin as a victim, not a suspect.

Agent HaX: He goes home to his family tonight.

-> kevin_outcome_positive

=== kevin_outcome_positive ===
Agent HaX: You know what Derek would have said? "Kevin is acceptable collateral damage."

Agent HaX: You disagreed. That matters.

-> security_audit_review

=== kevin_ignored ===
Agent HaX: They're arresting Kevin Park now.

+ [What?]
    Agent HaX: For what Derek did.
    -> kevin_arrest_details
+ [The frame-up worked?]
    Agent HaX: Exactly as Derek built it to.
    -> kevin_arrest_details

=== kevin_arrest_details ===
Agent HaX: Our team opened Viral Dynamics' systems and found his fake logs and forged emails. They all name Kevin.

Agent HaX: He'll be walked out in handcuffs. His kids will hear about it tonight.

{doc_it_incident_log:
    Agent HaX: The paper log you took shows Derek's badge in the server room at 2 AM. That should have him cleared within the hour.
- else:
    Agent HaX: He'll be questioned for hours before he's cleared.
}

+ [I... I saw the files. I knew.]
    Agent HaX: I know. You'd read what Derek had planned for him.
    Agent HaX: And you let it happen.
    Agent HaX: Sometimes that's the right call. Sometimes the mission really does come first.
    Agent HaX: Just remember him, next time you're weighing priorities.
    -> security_audit_review
+ [The mission had to come first]
    {player_launched_attack:
        Agent HaX: Did it? You still caught Derek.
    - else:
        Agent HaX: Did it? You still stopped Operation Shatter. You still caught Derek.
    }
    Agent HaX: Would five minutes to warn Kevin have changed that?
    Agent HaX: I'm not judging. Field decisions are hard. But consequences are real.
    Agent HaX: Live with it. Learn from it.
    -> security_audit_review

// ================================================
// KEVIN WRONGLY ACCUSED - Player used false evidence to report Kevin
// ================================================

=== kevin_wrongly_accused_outcome ===
Agent HaX: Kevin Park was reported as an ENTROPY operative. He's been taken in for questioning.

Agent HaX: He'll be cleared. The forged email had a "HEADER MISMATCH DETECTED" flag: the mail server's own forensic system flagged it as a forgery.

Agent HaX: The anomaly report showed his workstation running a simultaneous session, which means someone else was using his credentials.

Agent HaX: Any competent investigator will see that in the first hour. Kevin pointed all of this out to you directly.

{kevin_evidence_shown:
    Agent HaX: And you still called it in.
    Agent HaX: That's your call to make. You had the authority. But I want you to sit with that.
}

Agent HaX: The damage is the process: the questioning, the suspension, being walked out in handcuffs. His kids.

Agent HaX: He helped you. He trusted you.

Agent HaX: And you built a case on evidence Derek manufactured specifically to destroy him.

+ [The evidence, even forged, was enough to justify reporting him.]
    // Says nothing about the contingency file: it can be picked up after the report was made.
    Agent HaX: It wasn't. He showed you the flags and you didn't check.
    Agent HaX: He'll survive this. I'm not sure you should feel good about it.
    -> security_audit_review
+ [I know. I made a mistake.]
    Agent HaX: Honest answer. That counts for something.
    Agent HaX: Kevin gets cleared. You remember this. Everyone moves on.
    Agent HaX: The day you stop feeling this way is the day I start worrying about you.
    -> security_audit_review

// ================================================
// SECURITY AUDIT REVIEW - Assess player's security analysis
// ================================================

=== security_audit_review ===
// Not when he was left to be blamed and the paper log has just cleared him (kevin_arrest_details).
{kevin_gear_all and not kevin_ko and kevin_choice != "warn" and kevin_choice != "evidence" and not (kevin_choice == "ignore" and doc_it_incident_log):
    Agent HaX: You took the lockpicks and the keycard in one go.
    Agent HaX: Every door you badged through is logged under Kevin's name. If this ends up in court, he's the one explaining it.
}
// After a launch the cover-quality review ("your cover was completely convincing") reads like the
// happy route while casualties are being assessed: skip it and go straight to Derek.
{player_launched_attack:
    -> derek_discussion
}
{security_audit_completed and not kevin_ko:
    -> audit_feedback
}
{m01_audit_offered and not kevin_ko:
    -> no_audit_feedback
}
-> derek_discussion

=== audit_feedback ===
Agent HaX: I noticed you gave Kevin a security assessment during your cover operation.

{audit_correct_answers == 4:
    {kevin_choice == "wrongly_accused" or kevin_choice == "ignore":
        Agent HaX: Four of the five. Solid work.
    - else:
        Agent HaX: Your security analysis was strong. Four of the five, and the one you missed didn't cost you Kevin.
        Agent HaX: That's good security consulting.
    }
}
{audit_correct_answers == 5:
    Agent HaX: Your security analysis was excellent. You identified every major vulnerability correctly.
    Agent HaX: That's professional-grade security consulting.
}
{audit_correct_answers >= 4:
    // Derek always learns who the player is at the confrontation, so the cover line speaks only for Kevin.
    // warn/evidence: the player told Kevin about Derek's files and he guessed. Sarah KO already said the cover is gone;
    // wrongly accused gets nothing here.
    {not sarah_ko and kevin_choice != "wrongly_accused":
        {kevin_choice == "warn" or kevin_choice == "evidence":
            Agent HaX: Kevin guessed you weren't just an auditor once you told him about Derek's files. That was worth it.
        - else:
            Agent HaX: Kevin took you for exactly what you said you were.
        }
    }
    + [I wanted to maintain my cover properly]
        {
        - kevin_choice == "warn" or kevin_choice == "evidence":
            Agent HaX: Kevin trusted you because you showed real expertise. That's why the warning landed.
        - sarah_ko:
            Agent HaX: With Kevin, you did. He trusted you because you showed real expertise.
        - kevin_choice == "wrongly_accused":
            Agent HaX: It held. He trusted you right up to the report.
        - else:
            Agent HaX: And the expertise is what sold it.
        }
        -> derek_discussion
    + [The vulnerabilities were pretty obvious once I looked]
        Agent HaX: Maybe to you. But you spotted them under pressure, while holding your cover.
        Agent HaX: That's good work. Don't undersell it.
        -> derek_discussion
}

{audit_correct_answers == 3:
    Agent HaX: Your security analysis was solid. Three out of five correct assessments.
    Agent HaX: Enough to keep your credibility with Kevin. A few blind spots, but nothing that compromised the mission.
    + [Which ones did I miss?]
        {audit_wrong_answers >= 1:
            Agent HaX: You underestimated a couple of the vulnerabilities Kevin had already flagged.
            Agent HaX: In the field, always trust when an insider is telling you something's wrong. They see the patterns we miss.
        - else:
            Agent HaX: None that I can see. The other two aren't marked in your file.
        }
        -> derek_discussion
    + [I was focused on the bigger picture]
        Agent HaX: Fair enough. Your primary mission was Operation Shatter, not a comprehensive security audit.
        {not sarah_ko and kevin_choice != "warn" and kevin_choice != "evidence" and kevin_choice != "wrongly_accused":
            Agent HaX: Kevin bought your cover. That's what mattered.
        }
        -> derek_discussion
}

{audit_correct_answers <= 2:
    Agent HaX: Your security assessment was... rough. I'll be honest, I winced reading it back.
    Agent HaX: Kevin was asking you about obvious vulnerabilities he'd already identified. You dismissed most of them.
    + [I was trying not to alarm him]
        Agent HaX: Understandable. But when an insider is showing you red flags, validate their concerns.
        Agent HaX: You're supposed to be a security expert. Kevin needed you to see what he was seeing.
        Agent HaX: Fortunately, your other actions kept him cooperative. But that assessment almost blew your cover.
        -> derek_discussion
    + [Security assessment wasn't my priority]
        Agent HaX: It's part of your cover identity. When you're undercover as an expert, you need to be that expert.
        Agent HaX: Kevin noticed you were missing things he'd already flagged. That could have raised suspicions.
        Agent HaX: Mission succeeded anyway. But work on your tradecraft.
        -> derek_discussion
}

=== no_audit_feedback ===
Agent HaX: I noticed you didn't provide Kevin with a security assessment during your cover operation.

Agent HaX: That's fine. It wasn't required, though it would have strengthened your cover.

Agent HaX: Next time you're undercover as a professional, show real expertise. Trust gives you access.

-> derek_discussion

// ================================================
// DEREK DISCUSSION - Based on how player handled confrontation
// ================================================

=== derek_discussion ===
Agent HaX: Now, about Derek Lawson...

{confrontation_approach == "evidence_based":
    Agent HaX: You put the evidence in front of him before anything else. That order matters in court.
}

{derek_ko_unprovoked:
    -> consequence_ko
}
{final_choice == "fight":
    -> consequence_fight
}
{final_choice == "arrest":
    -> consequence_arrest
}
{final_choice == "recruit":
    -> consequence_recruit
}
{final_choice == "expose":
    -> consequence_expose
}
{final_choice == "surrender":
    -> consequence_surrender
}
// final_choice unset: Derek was knocked out without the confrontation (A10)
-> consequence_ko

// ================================================
// CONSEQUENCE: FIGHT (Hostile Engagement)
// ================================================

=== consequence_fight ===
Agent HaX: You took Derek down physically. Aggressive approach.

Agent HaX: Walk me through your tactical reasoning.

+ [He was planning mass murder. I ended the threat.]
    {player_launched_attack:
        Agent HaX: Direct. I won't argue with the motive.
    - else:
        Agent HaX: Direct and effective. Operation Shatter is stopped.
    }
    -> fight_outcome
+ [He calculated those deaths so coldly. I reacted.]
    Agent HaX: I saw the footage. Those numbers would get to anyone.
    Agent HaX: Understandable reaction.
    -> fight_outcome
+ [He reached for something. Threat assessment.]
    {m01_derek_sending:
        Agent HaX: He reached for the device after you went for him, Agent, not before. Don't write it the other way round. #delivery: flat and cold, a warning
    - else:
        Agent HaX: The footage shows him standing still, Agent. Don't write that in your report. #delivery: flat and cold, a warning
    }
    -> fight_outcome

=== fight_outcome ===
{player_launched_attack:
    Agent HaX: Derek's in custody.
- else:
    Agent HaX: Derek's in custody. Mission accomplished.
}

Agent HaX: His defence team is spinning the excessive force angle. You have field immunity, but it'll be part of his trial narrative. Worth noting for future ops.

{found_casualty_projections:
    Agent HaX: The hard evidence you recovered, his casualty projections, that's what convicts him. The confrontation is just noise.
- else:
    Agent HaX: Forensics is building the evidence case. The physical confrontation adds complexity to prosecution, but he's not walking free.
}

{not player_launched_attack:
    Agent HaX: Different approach than a quiet arrest, but the result's the same.
}

+ [Mission complete. That's what matters.]
    {player_launched_attack:
        Agent HaX: Derek's neutralised. Not in time, though.
    - else:
        Agent HaX: Agreed. Operation Shatter stopped, lives saved.
    }
    -> mission_end
+ [He planned to kill people. No sympathy.]
    {player_launched_attack:
        Agent HaX: None deserved. Derek's done.
    - else:
        Agent HaX: None deserved. Derek's done. ENTROPY lost this round.
    }
    -> mission_end

=== consequence_ko ===
{entropy_reveal_read:
    Agent HaX: You knocked Derek out before you'd put a word of the evidence to him. #delivery: dry, unimpressed
- else:
    Agent HaX: You knocked Derek out before you'd even opened his archive. #delivery: dry, unimpressed
    Agent HaX: He turned out to be the right man. That was luck.
}
Agent HaX: His lawyers will open with the assault. Your evidence has to carry the rest.

+ [He was the threat. I dealt with it.]
    Agent HaX: You dealt with him. Next time, get him talking first. Unconscious men don't confess.
    -> mission_end
+ [I didn't want to give him the chance to run.]
    Agent HaX: He wasn't going anywhere. Backup was minutes out. Next time, talk first.
    -> mission_end

// ================================================
// CONSEQUENCE: ARREST
// ================================================

=== consequence_arrest ===
Agent HaX: You chose arrest. Legal prosecution through proper channels.

Agent HaX: Don't expect him to cooperate. Fanatics rarely do.

{player_launched_attack:
    Agent HaX: He'll spend decades in prison explaining why the people who died were acceptable losses for his ideology.
- else:
    Agent HaX: He'll have decades in prison to explain Operation Shatter.
}

+ [Will the charges stick?]
    Agent HaX: Conspiracy to commit mass murder. Terrorism. Computer crimes.
    {found_casualty_projections:
        Agent HaX: With the casualty projections you recovered? He's done.
    - else:
        Agent HaX: We're building the evidence case. It'll take longer, but he's not walking free.
    }
    -> mission_end
+ [He seemed so certain he was right]
    Agent HaX: That's what makes fanatics dangerous. They've rationalised everything.
    Agent HaX: Derek doesn't think he's a murderer. He thinks he's an educator.
    Agent HaX: The jury will disagree.
    -> mission_end

// ================================================
// CONSEQUENCE: RECRUIT (Derek refuses)
// ================================================

=== consequence_recruit ===
Agent HaX: You offered him a chance to cooperate. Turn informant.

Agent HaX: His answer's in your report.

Agent HaX: Fanatics don't turn, Agent. They'd rather go to prison as martyrs.

+ [I had to try]
    Agent HaX: It was worth asking. His refusal tells us something about ENTROPY's organisational culture.
    Agent HaX: These aren't mercenaries. They're ideologues. That's useful intelligence.
    -> recruit_outcome
+ [I thought maybe he'd want to reduce his sentence]
    Agent HaX: A rational person would. Derek isn't rational. He's a believer.
    Agent HaX: His ideology matters more than his freedom.
    -> recruit_outcome

=== recruit_outcome ===
Agent HaX: He's in custody now. Same outcome as arrest.

Agent HaX: We'll need to find other ways to get inside intelligence.

-> mission_end

// ================================================
// CONSEQUENCE: EXPOSE
// ================================================

=== consequence_expose ===
Agent HaX: Public disclosure. Full transparency.

{found_casualty_projections:
    {found_target_database:
        Agent HaX: The casualty projections are on every news site. Derek's death calculations. The targeting lists.
    - else:
        Agent HaX: The casualty projections are on every news site. Derek's death calculations.
    }
- else:
    Agent HaX: Everything we recovered is on every news site. The world can read it.
}

Agent HaX: The world now knows what ENTROPY was willing to do.

+ [People deserve to know]
    Agent HaX: Maybe. But now ENTROPY knows we're onto Operation Shatter methodology.
    Agent HaX: They'll adapt. Change tactics. We've lost the element of surprise.
    -> expose_outcome
+ [Let them see who Derek really is]
    Agent HaX: They're seeing. "Acceptable losses." "Educational deaths."
    Agent HaX: The public is horrified. Good. They should be.
    -> expose_outcome

=== expose_outcome ===
Agent HaX: Director Netherton is... not happy. We don't usually expose methods.

{talked_to_maya:
    Agent HaX: Maya's name was in the disclosure. That's on you.
- else:
    Agent HaX: Our informant was named in the disclosure.
}

Agent HaX: But ENTROPY's tactics are now public knowledge. People know to verify. To question.

{player_launched_attack:
    Agent HaX: Derek got the lesson he wanted, deaths included.
- else:
    Agent HaX: In a twisted way, you taught the lesson Derek wanted, just without the deaths.
}

-> mission_end

// ================================================
// CONSEQUENCE: SURRENDER
// ================================================

=== consequence_surrender ===
Agent HaX: He surrendered. Voluntarily.

{architect_letter_taken:
    Agent HaX: You laid out the archive and The Architect's letter, and he put the device down.
- else:
    Agent HaX: You laid out the archive and the network map, and he put the device down.
}

+ [He said it stops being a lesson once it traces back to him.]
    Agent HaX: Fanatics don't surrender. That's what makes this unusual.
    Agent HaX: Either the evidence genuinely broke something in him, or he's calculating. Weighing martyrdom against cooperation.
    -> surrender_outcome_debrief
+ [He seemed almost relieved]
    Agent HaX: That tracks with someone who's been running a mass-casualty operation and, somewhere underneath all the ideology, knows it.
    Agent HaX: I'm not calling it conscience. But there's something there worth noting.
    -> surrender_outcome_debrief

=== surrender_outcome_debrief ===
{architect_letter_taken:
    Agent HaX: Forensics is going through Derek's files now. The Architect's letter alone is worth months of ENTROPY intelligence.
- else:
    Agent HaX: Forensics is going through Derek's files now. His safe is next.
}

{found_casualty_projections:
    Agent HaX: His casualty projections are what convict him. The surrender doesn't help him legally.
- else:
    Agent HaX: We're building the prosecution from his files. The surrender doesn't help him legally.
}

{player_launched_attack:
    Agent HaX: He could still be playing a longer game. We'll know when his lawyers start talking.
- else:
    Agent HaX: That was either the cleanest possible resolution, or he's playing a longer game. We'll know when his lawyers start talking.
}

+ [The evidence spoke for itself.]
    {player_launched_attack:
        Agent HaX: It did. Just not soon enough.
    - else:
        Agent HaX: It did. Thorough intelligence work has consequences.
    }
    -> mission_end
+ [I hope he's not playing us.]
    Agent HaX: If he is, he just handed us everything we needed to prosecute him. Not the smartest long game.
    {player_launched_attack:
        Agent HaX: We'll find out. Either way, he's in custody.
    - else:
        Agent HaX: We'll find out. Either way, he's in custody. Operation Shatter is stopped.
    }
    -> mission_end

// ================================================
// MISSION END - Personalized summary
// ================================================

=== mission_end ===
{player_launched_attack:
    { found_casualty_projections:
        Agent HaX: The attack went through. The people in those casualty projections weren't statistics. We failed them.
    - else:
        Agent HaX: The attack went through. The people it killed weren't statistics. We failed them.
    }

    Agent HaX: That stays with you. It should.
- else:
    Agent HaX: That's your first mission complete. Good work, Agent.
}

{lore_tracked && lore_collected >= 3:
    Agent HaX: And you recovered several intelligence fragments along the way. That's thorough investigative work.
}
{lore_tracked && lore_collected == 0:
    Agent HaX: You focused on the primary objectives. Efficient.
    Agent HaX: But next time, look for additional intelligence. Context helps future operations.
}

Agent HaX: Derek answered to The Architect. We still don't know who that is.

Agent HaX: Get some rest. Next briefing is in 48 hours.

{not player_launched_attack:
    Agent HaX: The people you saved will never know your name. That's what SAFETYNET is for.
}



#exit_conversation
-> END
