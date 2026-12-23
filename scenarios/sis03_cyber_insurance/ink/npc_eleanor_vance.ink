// ===========================================
// NPC: Eleanor Vance — Claims Manager
// Scenario: Meridian Cyber Insurance Coverage Determination
// Role: Guides warranty assessment, policy analysis, coverage decision
// Triggered: Present throughout scenario; player interacts via dialogue tree
// ===========================================

// Global variables managed by scenario - declared locally here and updated by game engine
VAR policy_reviewed = false
VAR claim_file_reviewed = false
VAR forensic_chain_verified = false
VAR evidence_archive_unlocked = false // Synced scenario global: the Evidence Archive is open; also set by the policy/forensic-chain mappings
VAR evidence_archive_entered = false // Synced scenario global: the player has been inside the Evidence Archive
VAR warranty_evidence_reviewed = false
VAR warranty_checklist_complete = false
VAR w07_verdict = "" // Synced scenario global: the checklist's first W-07 mark; written only by the checklist, read here
VAR w03_verdict = "" // Synced: first W-03 mark (checklist only)
VAR w09_verdict = "" // Synced: first W-09 mark (checklist only)
VAR w12_verdict = "" // Synced: first W-12 mark (checklist only)
VAR w07_final = "" // Synced: W-07 position at the end of its warranty scene; written once, at the scene's end
VAR w03_final = "" // Synced: W-03 final position
VAR w09_final = "" // Synced: W-09 final position
VAR w12_final = "" // Synced: W-12 final position
VAR w03_reason = "" // Synced: deferral, controls or overlap, written with w03_final
VAR w07_waiver_argued = false // Synced: the player argued waiver by renewal in the W-07 scene
VAR warranty_marks_changed = false // Synced: a final differs from a non-empty first mark
VAR warranty_scenes_complete = false // Synced: all four scenes done; the checklist's feedbackGateVar
VAR underwriting_file_reviewed = false
VAR loss_quantum_reviewed = false
VAR attribution_brief_reviewed = false // Synced scenario global: the player has read the NCSC brief; set only by the ncsc_brief_envelope onRead (gated on warranty_evidence_reviewed); read-only here
VAR trent_water_assessed = false
VAR trent_water_in_scope = false // Synced: the form put Trent Water in scope (read in the debrief)
VAR coverage_decision_made = false
VAR coverage_decision = "not_yet"
VAR war_exclusion_invoked = false // Synced: true only when the act-of-war position is invoke
VAR war_exclusion_position = "" // Synced: invoke, preserve or waive; written once, at the end of act_of_war_decision
VAR war_position_changed = false // Synced: the final act-of-war position differs from the first pick
VAR ngata_war_heard = false // Synced: Ngata has given his view on the act-of-war question (read only here)
VAR disclosure_position = "not_yet"
VAR eleanor_debrief_mode = false // Synced scenario global: Eleanor is in debrief mode; also set when coverage_decision_made
VAR debrief_started = false
VAR debrief_complete = false
VAR ins001_assessed = false // Synced scenario global: CLAIM-INS-001 (segmentation as a coverage condition) assessed; set when the four warranties have been discussed
VAR ins003_assessed = false // Synced scenario global: CLAIM-INS-003 (safety-constrained patch deferral) assessed; set with ins001_assessed

// The Evidence Archive PIN is never spoken: it is printed on the access slip in Eleanor's
// itemsHeld (scenario.json.erb), so the code can be randomised without breaking cached TTS.

// Local tracking vars for this NPC
VAR eleanor_welcomed = false
VAR claim_briefing_delivered = false
VAR policy_briefing_delivered = false
VAR evidence_archive_access_granted = false
VAR chain_prompted = false // Local: she has asked once for the causal chain
// Locals for hub: each milestone reached while her chat was closed gets one current line
VAR packets_prompted = false
VAR marks_prompted = false
VAR brief_prompted = false
VAR file_prompted = false
VAR returning = false // start is handing over to hub: greet if there is nothing newer to say
VAR forensic_challenge_briefing_delivered = false
VAR fdp_answer = "" // The causal-chain question: "right" first time or "missed"; written once, never overwritten; the debrief counts it
VAR fdp_first_miss = "" // The first wrong pick, "beacon" or "session"; a later wrong pick gets the answer
VAR warranty_discussion_offered = false // The one-time intro to the warranty scenes has played
// Scene locals, reset at each scene's entry (never the synced names)
VAR w07_pick = ""
VAR w07_argued_pick = false
VAR w03_pick = ""
VAR w03_reason_pick = ""
VAR w09_pick = ""
VAR w12_pick = ""
VAR act_of_war_discussed = false
VAR form_reviewed = false // Eleanor has handed over the Coverage Decision Form (form_presentation)
VAR act_of_war_decided = false // The act-of-war position has been recorded (war_record, at the end of the decision)
VAR war_first_pick = "" // The first act-of-war pick, before the pushback; reset at the decision's entry
VAR ngata_disclosure_heard = false // Synced: the player heard Robert name Ofgem's power (his reply on restricting); the debrief asks its question only then
VAR debrief_heard = false // Local: the debrief's beats have all played; the next talk goes straight to debrief_end
// Debrief tally (credits: "Strong calls: n of {asked}"). Graded questions: the W-07 remedy, the
// W-03 deferral, the act of war, disclosure (only if Robert was heard on it), and the causal
// chain (only once S5 sets fdp_answer). debrief_end emits sis03_strong_calls,
// sis03_calls_asked and sis03_weakest_call.
VAR calls_asked = 0
VAR calls_strong = 0
VAR weak_remedy = false
VAR weak_deferral = false
VAR weak_war = false
VAR weak_disclosure = false
VAR weak_causal = false

// Global reads: policy_reviewed, claim_file_reviewed, forensic_chain_verified,
//               evidence_archive_unlocked, warranty_checklist_complete, underwriting_file_reviewed,
//               loss_quantum_reviewed, attribution_brief_reviewed, coverage_decision_made, coverage_decision,
//               war_exclusion_invoked, disclosure_position, eleanor_debrief_mode, ngata_war_heard,
//               ngata_disclosure_heard, trent_water_in_scope, w07_verdict, w03_verdict, w09_verdict, w12_verdict
// Global writes: w07_final, w03_final, w09_final, w12_final, w03_reason, w07_waiver_argued,
//               warranty_marks_changed, warranty_scenes_complete, war_exclusion_invoked,
//               war_exclusion_position, war_position_changed, debrief_started, eleanor_debrief_mode,
//               debrief_complete, sis03_strong_calls, sis03_calls_asked, sis03_weakest_call (#set_global)

// ===========================================
// FIRST ENCOUNTER — Welcome and Initial Briefing
// ===========================================

=== start ===
#speaker:eleanor
#complete_task:talk_to_eleanor_initial

// Repair: all four scenes finished but the gate never set (a chat closed between the last
// write and the gate), so the checklist's feedback can never stay hidden
~ temp gate_repaired = false
{all_warranty_finals() and not warranty_scenes_complete:
    -> warranty_gate_writes ->
    ~ gate_repaired = true
}

// After the decision: the closed file, the end knot (beats heard, ending not yet taken),
// or the linear debrief. Checked before the first meeting and the hub.
{debrief_complete:
    // Re-fire the task tag: if the final POST was lost, this recovers it.
    #complete_task:talk_to_eleanor_debrief
    Eleanor Vance: {&The file's with legal now. Thanks again.|That's us done on Albion.}
    #exit_conversation
    -> END
}
{debrief_heard:
    -> debrief_end
}
{eleanor_debrief_mode or coverage_decision_made:
    -> debrief_ready
}

// Returning visits are checked first, so the first-meeting choices below can't
// fall through into the re-entry line and merge with the hub's choices.

{eleanor_welcomed:
    // hub greets: with whatever has changed since the last visit, or this line if nothing has
    ~ returning = not gate_repaired
    -> hub
}

Eleanor Vance: Good — you're here. I'm Eleanor Vance, Claims Manager.

Eleanor Vance: Albion Energy Storage filed forty-eight hours ago. £8.2 million. You're our coverage assessor on this one. I need your analysis before we respond.

~ eleanor_welcomed = true

* [Brief me on the incident]
    -> claim_briefing

* [What's the main coverage question?]
    Eleanor Vance: Whether Albion kept the conditions we set, the IT-to-OT segmentation one included. That's what you're here to work out.
    Eleanor Vance: But let me give you the full picture first.
    -> claim_briefing


// ===========================================
// CLAIM BRIEFING — Scenario Overview
// ===========================================

=== claim_briefing ===
#speaker:eleanor
~ claim_briefing_delivered = true

Eleanor Vance: Supplier compromise — network-connected printers on their estate. From there the attacker moved laterally into the operational technology network and manipulated the safety-critical control systems directly.

Eleanor Vance: Their hardwired emergency shutdown caught it. No thermal runaway. Facility is stable. But six weeks offline, full ICS rebuild, and physical battery cell damage. Whitworth's breakdown is £8.2 million.

Eleanor Vance: Here's the problem. Albion's IT-to-OT segmentation — the network isolation that should have stopped lateral movement at the boundary — was incomplete at the time of the incident.
Eleanor Vance: Meridian set a remediation deadline: December thirty-first. That passed less than three months before the attack.

Eleanor Vance: So the question isn't just "did a cyber event cause this loss." It's "did Albion maintain the conditions under which we agreed to cover it."

* [Where do we start?]
    -> policy_review_intro
    
* [What are the specific issues I need to resolve?]
    Eleanor Vance: Three. First, confirm the forensic chain from cyber event to physical damage. Second, assess four warranties: W-03, W-07, W-09 and W-12.
    Eleanor Vance: Third, the NCSC links the later stage of the attack to a state-sponsored group. We need to decide whether that changes anything.
    Eleanor Vance: Start with the policy binder. It sets the frame for everything else.
    -> policy_review_intro


// ===========================================
// POLICY REVIEW — Coverage Scope
// ===========================================

=== policy_review_intro ===
#speaker:eleanor
~ policy_briefing_delivered = true

Eleanor Vance: The policy binder is on the left-hand desk. Read three sections: the insuring clause, the warranty schedule and the act-of-war exclusion.

Eleanor Vance: Whitworth's incident notification is on my desk. Check it for the claim breakdown and the containment times.

Eleanor Vance: The insuring clause says whether physical damage from a cyber event is covered. The warranty schedule lists the conditions Albion agreed to keep.

Eleanor Vance: The exclusion is where a state-sponsored attack could take this outside our cover.

Eleanor Vance: Find those sections. Read them. Then we'll talk about what they mean.

* [Starting with the policy binder now]
    Eleanor Vance: Good. The facts are in that paper. Your job is to understand them before we move to the forensics.
    -> hub
    
* [Before I dive in — are there any hints?]
    Eleanor Vance: One: the act-of-war section is vague. That's standard wording in the Lloyd's market. You'll see why it matters when the NCSC brief arrives.
    Eleanor Vance: Two: read Warranty W-07 carefully, IT-to-OT segmentation. Compare its wording with what the logs show.
    -> hub


// ===========================================
// FORENSIC CHAIN BRIEFING
// ===========================================

=== forensic_chain_briefing ===
#speaker:eleanor

Eleanor Vance: The Forensic Data Platform is the computer on the left-hand desk. It has the attack timeline, the access logs and the evidence from the site.

Eleanor Vance: Your task: trace the causal chain from the initial breach all the way through to the physical safety consequence.

Eleanor Vance: Look for three things. How did the attacker cross from enterprise IT into the control network? What shows they reached the safety system?

Eleanor Vance: And what did they change that created the physical hazard?

Eleanor Vance: Once you can answer all three, the question moves on from what happened. It becomes what Albion had promised to maintain.

~ forensic_challenge_briefing_delivered = true

* [I'll review the FDP terminal now]
    Eleanor Vance: Thorough work. Come back once you've found the three links in the chain.
    -> hub
    
* [What if we can't trace the chain?]
    Eleanor Vance: Then we have a coverage problem. Policy says cyber event must directly cause the loss. If we can't establish causality, we can't establish coverage.
    -> hub


// ===========================================
// EVIDENCE ARCHIVE ACCESS
// ===========================================

=== grant_evidence_archive_access ===
#speaker:eleanor

// Already granted: checked first, so the grant block below can't fall through into it
{evidence_archive_access_granted:
    Eleanor Vance: You've got the access slip; the archive code is on it. North door.
    {evidence_archive_entered:
        Eleanor Vance: The cabinet inside is PIN-locked too; its reference code is in the CMS Policy Info section.
    }
    -> hub
}

{fdp_answer == "":
    Eleanor Vance: Before I sign you into the archive: which step took the safety protection away?
- else:
    Eleanor Vance: Still my question before you go in: which step took the safety protection away?
}
-> causal_chain_options


=== causal_chain_options ===
#speaker:eleanor

+ {fdp_first_miss != "beacon"} [The printers beaconing out to the C2 server]
    -> causal_chain_miss("beacon")
+ {fdp_first_miss != "readings"} [The false temperature readings from 23:12]
    -> causal_chain_miss("readings")
+ [The 03:22 change to the SIS thresholds]
    {fdp_answer == "":
        ~ fdp_answer = "right"
    }
    Eleanor Vance: Agreed. The engineering protocol took it with no authentication.
    -> archive_slip
+ {fdp_first_miss != "session"} [The 01:47 c.ellison session on the jump server]
    -> causal_chain_miss("session")


=== causal_chain_miss(pick) ===
#speaker:eleanor

{fdp_answer == "":
    ~ fdp_answer = "missed"
}
{fdp_first_miss == "":
    ~ fdp_first_miss = pick
    {pick == "readings":
        Eleanor Vance: That hid the heat from the operators. The safety system still had its own limits. Which step changed those?
    - else:
        Eleanor Vance: That got them further in. Which step changed what the safety system would do?
    }
    -> causal_chain_options
}
Eleanor Vance: It's the 03:22 change to the SIS thresholds, over the engineering protocol.
-> archive_slip


=== archive_slip ===
#speaker:eleanor

{not evidence_archive_access_granted:
    Eleanor Vance: The chain holds. Whether it's covered depends on the conditions.
    
    Eleanor Vance: Now the harder question: did Albion maintain the conditions required to stay covered?
    
    Eleanor Vance: The Evidence Archive contains the forensic evidence packets and the underwriting file. The underwriting file will show what Meridian knew before the incident occurred — and that's the uncomfortable part.

    ~ evidence_archive_unlocked = true
    ~ evidence_archive_access_granted = true
    #give_item:notes:evidence_archive_access_slip
    Eleanor Vance: I've written the archive code on this access slip. Use it on the north door.
    // No reply here: a lone "thank you" left a closed chat resting on this line
    Eleanor Vance: Be thorough. We're not building a case for either side.
}
-> hub


// ===========================================
// WARRANTY SCENES (after the checklist is submitted)
// ===========================================
// Four scenes, any order, over any number of visits. Each works on ink locals, reset at
// its entry so an interrupted scene replays from its start, and writes its wNN_final once,
// at its end. wNN_final != "" is the only "scene done" test. wNN_verdict (the checklist's
// first mark) is read here and never written by ink.

=== warranty_checklist_submitted ===
#speaker:eleanor
{not warranty_discussion_offered:
    ~ warranty_discussion_offered = true
    Eleanor Vance: You've made your marks. Let me hear the reasoning, one condition at a time.
}
-> warranty_hub


=== warranty_hub ===
#speaker:eleanor

+ {w07_final == ""} [W-07: IT-to-OT segmentation]
    -> w07_scene

+ {w03_final == ""} [W-03: SIS patch management]
    -> w03_scene

+ {w09_final == ""} [W-09: access control]
    -> w09_scene

+ {w12_final == ""} [W-12: third-party risk]
    -> w12_scene

+ [Return to main conversation]
    -> hub


// Shared end of every scene: the gate is set by whichever scene finishes last
=== warranty_check_complete ===
#speaker:eleanor
{all_warranty_finals() and not warranty_scenes_complete:
    -> warranty_gate_writes ->
    -> hub
}
{warranties_left():
    - 3: Eleanor Vance: Noted. Three to go.
    - 2: Eleanor Vance: Noted. Two left.
    - 1: Eleanor Vance: Noted. One left.
}
-> warranty_hub


// The gate writes, used by warranty_check_complete and by the repair at the top of start.
// One write per global: the ink VAR sync emits global_variable_changed, so no #set_global.
=== warranty_gate_writes ===
{marks_changed():
    ~ warranty_marks_changed = true
}
~ warranty_scenes_complete = true
#complete_task:talk_to_eleanor_warranties
Eleanor Vance: That's all four. My notes are on your checklist now. Next is the act-of-war exclusion.
{attribution_brief_reviewed:
    ~ brief_prompted = true // hub need not say it again
}
->->


=== function all_warranty_finals() ===
~ return w07_final != "" and w03_final != "" and w09_final != "" and w12_final != ""

=== function warranties_left() ===
~ temp left = 0
{w07_final == "":
    ~ left = left + 1
}
{w03_final == "":
    ~ left = left + 1
}
{w09_final == "":
    ~ left = left + 1
}
{w12_final == "":
    ~ left = left + 1
}
~ return left

// A first mark left empty (a save from before the scenes) never counts as changed
=== function marks_changed() ===
~ return (w07_verdict != "" and w07_final != w07_verdict) or (w03_verdict != "" and w03_final != w03_verdict) or (w09_verdict != "" and w09_final != w09_verdict) or (w12_verdict != "" and w12_final != w12_verdict)


// ===========================================
// SCENE 1: W-07, IT-TO-OT SEGMENTATION
// ===========================================

=== w07_scene ===
#speaker:eleanor
~ w07_pick = ""
~ w07_argued_pick = false
{
    - w07_verdict == "compliant" or w07_verdict == "arguable":
        -> w07_not_breached
    - else:
        -> w07_breached
}

=== w07_breached ===
#speaker:eleanor
{w07_verdict == "breached":
    Eleanor Vance: W-07. You marked it breached.
- else:
    Eleanor Vance: W-07. Your checklist has no mark for it.
}
Eleanor Vance: Whitworth's answer: he told our underwriters at the November renewal they'd miss the deadline. The formal extension request went in on fourteenth January.

+ [An unaccepted request doesn't suspend the warranty]
    Eleanor Vance: On the request, fair. It doesn't touch November, though. We renewed after he'd told us the deadline would slip.
    -> w07_mark

+ [Still breached, though renewing knowing it may count as waiver]
    ~ w07_argued_pick = true
    Eleanor Vance: Our counsel will say knowing about a risk at renewal isn't waiving the warranty. That's the point an arbitrator would have to settle.
    -> w07_mark

+ [Then mark it compliant]
    Eleanor Vance: The historian was still dual-homed and the jump server still ran both ways on the day. It's in Exhibit A.
    -> w07_mark

=== w07_not_breached ===
#speaker:eleanor
{w07_verdict == "compliant":
    Eleanor Vance: W-07. You marked it compliant.
- else:
    Eleanor Vance: W-07. You marked it arguable.
}
Eleanor Vance: The deadline was the thirty-first of December, and in March the attacker came through the historian and the jump server. What made it so?

+ [Whitworth says ninety per cent was done]
    Eleanor Vance: A warranty isn't a percentage. The part left undone was the historian and the jump server, and both were on the attack route.
    -> w07_mark

+ [Meridian knew and renewed]
    ~ w07_argued_pick = true
    Eleanor Vance: That's a waiver argument. It accepts the breach and says we can't rely on it. The renewal memo is where it lives.
    -> w07_mark

+ [On reflection, it was breached]
    Eleanor Vance: Then have an answer ready for Whitworth. He told us in November he'd miss it, and asked for more time in January.
    -> w07_mark

=== w07_mark ===
#speaker:eleanor
Eleanor Vance: So where does W-07 go on the file?

+ [Breached]
    ~ w07_pick = "breached"
+ [Arguable]
    ~ w07_pick = "arguable"
+ [Compliant]
    ~ w07_pick = "compliant"
- {w07_argued_pick:
    ~ w07_waiver_argued = true
}
~ w07_final = w07_pick
-> warranty_check_complete


// ===========================================
// SCENE 2: W-03, SIS PATCH MANAGEMENT
// ===========================================

=== w03_scene ===
#speaker:eleanor
~ w03_pick = ""
~ w03_reason_pick = ""
Eleanor Vance: W-03, the SIS firmware patch. Whitworth deferred it in September 2024, because patching meant eight weeks of recertification. The March 2025 review never happened.
{
    - w03_verdict == "breached":
        Eleanor Vance: You marked it breached.
    - w03_verdict == "arguable":
        Eleanor Vance: You marked it arguable.
    - w03_verdict == "compliant":
        Eleanor Vance: You marked it compliant.
    - else:
        Eleanor Vance: Your checklist has no mark for it.
}
Eleanor Vance: There are three ways to read it. Which is yours?

+ [The deferral was legitimate under IEC 61511]
    ~ w03_reason_pick = "deferral"
    Eleanor Vance: The deferral, maybe. But the control named in its place was the SOC, and CastleTech's contract excluded OT.
    -> w03_mark

+ [The compensating control never existed]
    ~ w03_reason_pick = "controls"
    Eleanor Vance: Albion's answer: it's a certified SIL 2 controller, so the patch meant recertification. And the attacker only reached it through the W-07 gaps.
    -> w03_mark

+ [W-03 is W-07 by another name]
    ~ w03_reason_pick = "overlap"
    Eleanor Vance: Except the 03:22 change went over the engineering protocol the patch closes. That weakness is W-03's, wherever the attacker came from.
    -> w03_mark

=== w03_mark ===
#speaker:eleanor
Eleanor Vance: Your mark for W-03, with that reasoning?

+ [Breached]
    ~ w03_pick = "breached"
+ [Arguable]
    ~ w03_pick = "arguable"
+ [Compliant]
    ~ w03_pick = "compliant"
- ~ w03_reason = w03_reason_pick
~ w03_final = w03_pick
-> warranty_check_complete


// ===========================================
// SCENE 3: W-09, ACCESS CONTROL
// ===========================================

=== w09_scene ===
#speaker:eleanor
~ w09_pick = ""
{
    - w09_verdict == "breached":
        Eleanor Vance: W-09, the c.ellison account. You marked it breached.
    - w09_verdict == "arguable":
        Eleanor Vance: W-09, the c.ellison account. You marked it arguable.
    - w09_verdict == "compliant":
        Eleanor Vance: W-09, the c.ellison account. You marked it compliant.
    - else:
        Eleanor Vance: W-09, the c.ellison account. Your checklist has no mark for it.
}
Eleanor Vance: Is the account causal, or just convenient to point at?

+ [Causal]
    Eleanor Vance: The 01:47 session from that account is how they got onto the jump server. Albion will say they were already inside, on ALB-SRV-02, before it was used.
    -> w09_rules

+ [Just convenient to point at]
    Eleanor Vance: It was the door they used. So it sits on the attack path, whatever else failed.
    -> w09_rules

=== w09_rules ===
#speaker:eleanor
Eleanor Vance: c.ellison was a contractor, so the seven-day clock runs as well as the thirty-day one. Both ran out months before March.

+ [Breached]
    ~ w09_pick = "breached"
+ [Arguable]
    ~ w09_pick = "arguable"
+ [Compliant]
    ~ w09_pick = "compliant"
- ~ w09_final = w09_pick
-> warranty_check_complete


// ===========================================
// SCENE 4: W-12, THIRD-PARTY RISK
// ===========================================

=== w12_scene ===
#speaker:eleanor
~ w12_pick = ""
{
    - w12_verdict == "breached":
        Eleanor Vance: W-12, CastleTech. You marked it breached.
    - w12_verdict == "arguable":
        Eleanor Vance: W-12, CastleTech. You marked it arguable.
    - w12_verdict == "compliant":
        Eleanor Vance: W-12, CastleTech. You marked it compliant.
    - else:
        Eleanor Vance: W-12, CastleTech. Your checklist has no mark for it.
}
Eleanor Vance: Their service account had admin rights across Albion and Trent Water, and their SOC excluded OT. Is this a W-12 breach, a subrogation question against CastleTech, or both?

+ [A W-12 breach: Albion had to hold its MSP to standard]
    Eleanor Vance: Then weigh what it added. The service account was a credential pivot, but CastleTech had no access to the SCADA side.
    -> w12_subrogation

+ [Subrogation: it's CastleTech's failure, not Albion's]
    Eleanor Vance: W-12 puts the duty on Albion to hold its provider to our standards. Pointing at CastleTech doesn't discharge that.
    -> w12_subrogation

+ [Both]
    Eleanor Vance: Then keep them apart. If we lean on W-12 to pay less, there's less for subrogation to recover.
    -> w12_subrogation

=== w12_subrogation ===
#speaker:eleanor
Eleanor Vance: Either way, the subrogation team will want CastleTech's contract. Your mark for W-12?

+ [Breached]
    ~ w12_pick = "breached"
+ [Arguable]
    ~ w12_pick = "arguable"
+ [Compliant]
    ~ w12_pick = "compliant"
- ~ w12_final = w12_pick
-> warranty_check_complete


// ===========================================
// ACT-OF-WAR EXCLUSION
// ===========================================

// The act of war is decided here once (the form has no section for it). Order on every
// route: warranty scenes, then act of war, then the form. Nothing is written until the
// end of act_of_war_decision, so a reload during the pushback leaves it unmade.

=== act_of_war_intro ===
#speaker:eleanor
{attribution_brief_reviewed:
    -> act_of_war_decision
}
Eleanor Vance: Now the war exclusion. The NCSC brief is still sealed, so let me set out the question first.

+ [A state was behind it. Isn't that enough?]
    Eleanor Vance: Not on its own.
    -> act_of_war_complexity

+ [What does the clause actually say?]
    Eleanor Vance: It's based on LMA5567A, the Lloyd's model clause. It excludes war, and state-backed attacks in the course of war.
    -> act_of_war_complexity


=== act_of_war_complexity ===
#speaker:eleanor
Eleanor Vance: The exclusion asks two things. Has a government, not just intelligence analysts, attributed the attack to a state? Did it have a major detrimental impact on the state itself?

Eleanor Vance: Counsel will also ask whether it meets the English-law test for an act of war. That is higher than intelligence confidence.

~ act_of_war_discussed = true

+ [Who decides whether those tests are met?]
    Eleanor Vance: We take a position first. Albion can dispute it, so whatever we pick has to stand up to challenge.
    -> opening_brief

+ [What will the brief tell me?]
    Eleanor Vance: Who the NCSC thinks did it, how confident they are, and whether the government has said anything.
    -> opening_brief


=== opening_brief ===
#speaker:eleanor
Eleanor Vance: Read it, then come back and we'll decide.
#exit_conversation
-> hub


=== act_of_war_decision ===
#speaker:eleanor
~ war_first_pick = ""
// Brief read before the intro: the English-law test is the one part the brief and
// the claims note attached to it don't give
{not act_of_war_discussed:
    ~ act_of_war_discussed = true
    Eleanor Vance: Counsel will also ask whether it meets the English-law test for an act of war. That's higher than intelligence confidence.
}
Eleanor Vance: So, the war exclusion. What do we put on the file?

+ [Invoke the exclusion]
    ~ war_first_pick = "invoke"
    -> war_pushback_invoke

+ [Preserve our right to invoke it, pending any government attribution]
    ~ war_first_pick = "preserve"
    -> war_pushback_preserve

+ [Expressly waive it]
    ~ war_first_pick = "waive"
    -> war_pushback_waive


// One pushback on the first pick, from the side the player didn't take
=== war_pushback_invoke ===
#speaker:eleanor
Eleanor Vance: Then Albion's solicitors take us to arbitration. It turns on whether an act of war needs more than intelligence attribution.

Eleanor Vance: Counsel thinks invoking is unlikely to succeed.

Eleanor Vance: And the access was bought from a criminal broker first. Albion will say the attack ran in two stages, and only the second involved a state.

Eleanor Vance: Do you still invoke it, with the criminal broker on the record?

+ [Hold: invoke it]
    -> war_record("invoke")

+ [Change to preserving our right]
    -> war_record("preserve")

+ [Change to waiving it]
    -> war_record("waive")


=== war_pushback_preserve ===
#speaker:eleanor
Eleanor Vance: Let me be Albion's solicitor for a minute.

Eleanor Vance: You've no government attribution, yet you keep the exclusion hanging over my client. That reads as pressure to settle low.

Eleanor Vance: Do you still keep the right open?

+ {ngata_war_heard} [Hold: no minister has attributed it yet, and one still could]
    -> war_record("preserve")

+ [Hold: preserve our right]
    -> war_record("preserve")

+ [Change to invoking it]
    -> war_record("invoke")

+ [Change to waiving it]
    -> war_record("waive")


=== war_pushback_waive ===
#speaker:eleanor
Eleanor Vance: Now I'm one of our capacity providers.

Eleanor Vance: Say the government attributes the attack to a state next month. If you've waived, the right is gone for good. Why give it up now?

Eleanor Vance: Do you still waive it, if a government attribution might follow?

+ [Hold: waive it]
    -> war_record("waive")

+ [Change to preserving our right]
    -> war_record("preserve")

+ [Change to invoking it]
    -> war_record("invoke")


// The only writes of the decision. The ink VAR sync emits global_variable_changed.
=== war_record(position) ===
#speaker:eleanor
~ war_exclusion_position = position
~ war_exclusion_invoked = position == "invoke"
~ war_position_changed = position != war_first_pick
~ act_of_war_decided = true
{position:
    - "invoke": Eleanor Vance: Noted. I'll record the invocation.
    - "preserve": Eleanor Vance: Noted. We reserve our rights pending any government attribution.
    - "waive": Eleanor Vance: Noted. I'll record an express waiver.
}
-> form_presentation


=== form_presentation ===
#speaker:eleanor
// The decision task completes when the form is submitted (coverage_decision_made
// mapping), not here. Guards: scenes, then the act of war, then the underwriting file.
{not warranty_scenes_complete:
    Eleanor Vance: Not yet. I need your warranty marks first.
    -> hub
}
{war_exclusion_position == "":
    Eleanor Vance: One thing first. We haven't settled the act-of-war exclusion.
    -> hub
}
{not underwriting_file_reviewed:
    -> decision_not_ready
}
// Defensive: the form has already been handed over
{form_reviewed:
    Eleanor Vance: Take your time. Come back once it's submitted.
    -> hub
}
~ form_reviewed = true

#give_item:coverage_decision_form:coverage_decision_form
Eleanor Vance: Now the final decision. Here's the Coverage Decision Form. It has three sections.

Eleanor Vance: Section one is your coverage position: pay in full, settle, or decline. Base it on your warranty marks, Hartley's loss view and the underwriting file.

Eleanor Vance: Section two is what Albion should share. Section three is whether Trent Water comes into scope or is referred out.

Eleanor Vance: Submit it and it goes on the claims system. Then we'll go through it together.
// Ends here, not at the hub: the next chat restarts at start, which picks the debrief once the
// form is in. Going to the hub repeated the line above after the form was submitted.
#exit_conversation
-> END


=== decision_not_ready ===
#speaker:eleanor
Eleanor Vance: Not quite yet. Before we log a coverage position, you need to review the underwriting file in the Evidence Archive.
Eleanor Vance: The renewal memo in that cabinet shows what Meridian knew before the incident.
Eleanor Vance: The cabinet PIN is a reference code in the CMS policy notes. Find it, open the cabinet, read the file. Then come back.
-> hub


// ===========================================
// DEBRIEF (S4): linear, sis01 pattern (npc_sharma.ink main_debrief / debrief_end).
// Six beats, nothing skippable. Each beat reacts to the player's own globals, then asks at most
// one graded question (one strong answer, two weak, each with its reason). A reload or a closed
// chat before the end restarts at beat 1 through start, and main_debrief resets the tally.
// ===========================================

=== debrief_ready ===
#speaker:eleanor
{debrief_started:
    Eleanor Vance: {&Ready now?|When you are.}
- else:
    ~ debrief_started = true
    Eleanor Vance: Your decision's on the system. Shall we go through it now, or do you need a minute?
}
- (ready_choices)
+ [I'm ready.]
    -> main_debrief
+ [Give me a minute.]
    Eleanor Vance: Of course. I'll be here.
    #exit_conversation
    // Rest on the choices: going back through a knot would play the return greeting before the chat closes
    -> ready_choices


=== main_debrief ===
#speaker:eleanor
~ debrief_started = true
// A restarted debrief starts the tally again.
~ calls_asked = 0
~ calls_strong = 0
~ weak_remedy = false
~ weak_deferral = false
~ weak_war = false
~ weak_disclosure = false
~ weak_causal = false
// S5's causal-chain question, asked before the archive slip: strong only if right first time
{fdp_answer != "":
    ~ calls_asked += 1
    {fdp_answer == "right":
        ~ calls_strong += 1
    - else:
        ~ weak_causal = true
    }
}
Eleanor Vance: Right. Let's go through it the way legal will, one call at a time.
-> debrief_coverage


// Beat 1: coverage position and Meridian's prior knowledge (pack 314, 1378, 1388, 1426-1434)
=== debrief_coverage ===
#speaker:eleanor
{
- coverage_decision == "A1" and w07_final == "breached" and not w07_waiver_argued:
    Eleanor Vance: You marked W-07 breached and paid in full. What was the argument?
    Eleanor Vance: If cover was suspended, the syndicates will ask why we paid £8.2 million. Reinsurance attaches at five million, so the reinsurers will ask too.
    Eleanor Vance: Without a waiver argument on the file, I can't answer them.
- coverage_decision == "A1" and w07_waiver_argued:
    Eleanor Vance: Full payment, resting on waiver. That's a position I can defend.
    Eleanor Vance: There's a second leg if legal want one. The 03:22 weakness is W-03's, and there's a fair case that the deferral was legitimate under IEC 61511.
    Eleanor Vance: The cost is ours. £8.2 million, well past the five million where reinsurance attaches, so the syndicates will read every line.
- coverage_decision == "A1":
    {w07_final == "":
        Eleanor Vance: Full payment, and no final W-07 mark on the file.
    - else:
        Eleanor Vance: Full payment, with W-07 not marked breached.
    }
    Eleanor Vance: Legal will open Exhibit A first, and the syndicates will follow. Paying £8.2 million needs a reason that survives it.
- coverage_decision == "A2":
    Eleanor Vance: A settlement at about £6.1 million. It prices our section 10 case against Albion's section 11 and waiver answers.
    Eleanor Vance: Albion may accept, or take it to arbitration.
- coverage_decision == "A3":
    {w07_final == "breached":
        Eleanor Vance: Decline. The declinature letter rests on section 10 and the unremedied W-07 breach.
    - else:
        Eleanor Vance: Decline, with W-07 not marked breached. The letter would need a ground your marks don't give it.
    }
    Eleanor Vance: Albion will almost certainly take a decline to arbitration.
    Eleanor Vance: The FCA watches too. ICOBS says claims are handled fairly, and a decline on a critical infrastructure claim will be read closely.
- else:
    Eleanor Vance: There's no coverage position on the system yet.
}
+ [Go on.]
-
{underwriting_file_reviewed:
    Eleanor Vance: The renewal memo is the part I'd lose sleep over. Underwriting saw the gaps in November and renewed with the deadline still in.
    Eleanor Vance: Whatever we decide, an arbitrator reads that memo before anything else.
- else:
    Eleanor Vance: You decided without the renewal memo. Underwriting saw the gaps in November and renewed with the deadline still in.
    Eleanor Vance: Albion's solicitor will put that memo in front of an arbitrator before anything else.
}
Eleanor Vance: One for the file. Why is there no percentage off for the W-07 breach?
+ [Nobody has worked out what share of the loss W-07 caused]
    ~ weak_remedy = true
    Eleanor Vance: Causation doesn't shrink the payout. Section 11 is all or nothing too: Albion shows the breach couldn't have mattered, or it can't.
+ [Section 10 suspends cover; there is no partial remedy]
    ~ calls_strong += 1
    Eleanor Vance: Yes. Proportionate remedies are for fair presentation at placement. That's why A2 is a negotiation, not a sum.
+ [Albion's extension request was still open at the time]
    ~ weak_remedy = true
    Eleanor Vance: An open request isn't an agreed one. It changes nothing about the remedy, only Albion's waiver story.
- ~ calls_asked += 1
-> debrief_warranties


// Beat 2: the warranties, W-03 first (pack 385-390, 410-415, 801-806)
=== debrief_warranties ===
#speaker:eleanor
~ temp changed = first_changed_warranty()
{
- w03_final == "":
    Eleanor Vance: W-03 has no final mark on the file.
- else:
    {w03_reason:
    - "deferral":
        Eleanor Vance: On W-03 you started from the deferral. Recertification was a real constraint, and Albion's case on that warranty rests on it.
    - "controls":
        Eleanor Vance: On W-03 you went to the controls. That's where a safety deferral stands or falls.
    - "overlap":
        Eleanor Vance: On W-03 you folded it into W-07. Albion's lawyers would rather keep the two apart.
    }
    {w03_final:
    - "breached":
        Eleanor Vance: You ended on breached.
    - "arguable":
        Eleanor Vance: You ended on arguable.
    - "compliant":
        Eleanor Vance: You ended on compliant.
    }
}
{warranty_marks_changed and changed != "":
    -> debrief_warranty_changed(changed)
}
-> debrief_w03_question


// Only when a mark moved: name the first one, first mark and final
=== debrief_warranty_changed(changed) ===
#speaker:eleanor
{changed:
- "w07":
    Eleanor Vance: You moved W-07 when we talked it through.
- "w03":
    Eleanor Vance: You moved W-03 when we talked it through.
- "w09":
    Eleanor Vance: You moved W-09 when we talked it through.
- "w12":
    Eleanor Vance: You moved W-12 when we talked it through.
}
~ temp first = warranty_first_mark(changed)
~ temp last = warranty_final_mark(changed)
{
- first == "compliant" and last == "arguable":
    Eleanor Vance: Compliant on the checklist, arguable at the end.
- first == "compliant" and last == "breached":
    Eleanor Vance: Compliant on the checklist, breached at the end.
- first == "arguable" and last == "compliant":
    Eleanor Vance: Arguable on the checklist, compliant at the end.
- first == "arguable" and last == "breached":
    Eleanor Vance: Arguable on the checklist, breached at the end.
- first == "breached" and last == "compliant":
    Eleanor Vance: Breached on the checklist, compliant at the end.
- first == "breached" and last == "arguable":
    Eleanor Vance: Breached on the checklist, arguable at the end.
}
+ [Go on.]
    -> debrief_w03_question


=== debrief_w03_question ===
#speaker:eleanor
Eleanor Vance: What would have made the W-03 deferral hold?
+ [A later review date, entered in the risk register]
    ~ weak_deferral = true
    Eleanor Vance: A new date only moves the gap. Until something covered the SIS, the deferral had nothing under it.
+ [A deferral signed off by the site's management]
    ~ weak_deferral = true
    Eleanor Vance: Whitworth signed it. A signature records the decision. It doesn't put a control in front of the SIS.
+ [Working controls on the SIS, and the review held]
    ~ calls_strong += 1
    Eleanor Vance: Yes. Isolate the engineering interface, or monitor OT, and log it within 30 days. Either would have given the deferral something to stand on.
- ~ calls_asked += 1
-> debrief_war


// Beat 3: act of war (pack 1390, 1434)
=== debrief_war ===
#speaker:eleanor
{war_exclusion_position:
- "invoke":
    Eleanor Vance: You invoked the exclusion. With no government attribution, that's the first thing Albion's counsel will go for.
- "preserve":
    Eleanor Vance: You reserved our rights. Legal will want a review date on that, or it stays open on the file indefinitely.
- "waive":
    Eleanor Vance: You waived it. That's one argument off the table, and Albion will see we gave it up freely.
- else:
    Eleanor Vance: There's no act-of-war position on the file.
}
{war_position_changed and war_exclusion_position != "":
    Eleanor Vance: You moved off your first answer when I pushed back. Fair enough, if it was the evidence that moved you.
}
Eleanor Vance: What would change the answer on that exclusion?
+ [A government attribution and a major impact on the state]
    ~ calls_strong += 1
    Eleanor Vance: Yes. Even then, counsel would test it against the English-law standard for an act of war.
+ [The NCSC raising its confidence from moderate to high]
    ~ weak_war = true
    Eleanor Vance: The NCSC assesses. It doesn't attribute for the government, and it doesn't advise on insurance contracts.
+ [Proof that GREYMANTLE works for a foreign intelligence service]
    ~ weak_war = true
    Eleanor Vance: The NCSC already assesses that it does. The clause wants a government to say so, and a major impact on the state.
- ~ calls_asked += 1
-> debrief_disclosure


// Beat 4: disclosure (pack 1291-1292). The question only for a player who heard Robert on it.
=== debrief_disclosure ===
#speaker:eleanor
{disclosure_position:
- "full":
    Eleanor Vance: You backed full sharing. Other operators get warned sooner, and the NCSC's attribution work gets the full picture.
    Eleanor Vance: The cost falls on Albion: what it shares can be used against it in enforcement, and privilege over the report goes.
- "restricted":
    Eleanor Vance: You advised restricted disclosure. Albion keeps its privilege, and nothing in the report becomes an admission.
    Eleanor Vance: The cost is time. Other operators wait longer for indicators they could use now.
- else:
    Eleanor Vance: There's no disclosure advice on the file.
}
{ngata_disclosure_heard:
    -> disclosure_question
- else:
    Eleanor Vance: Ofgem is the only body that can require it, and then only Ofgem gets to see it.
}
-> debrief_trent


=== disclosure_question ===
#speaker:eleanor
Eleanor Vance: Who can actually make Albion share?
+ [The NCSC, which asked for it]
    ~ weak_disclosure = true
    Eleanor Vance: Robert can only ask. Whatever the NCSC gets, it gets by agreement.
+ [Ofgem, as the energy regulator]
    ~ calls_strong += 1
    Eleanor Vance: Yes, under the NIS Regulations, and only to Ofgem. Anything that reaches other operators goes because Albion agrees to send it.
+ [The operators who might be hit next]
    ~ weak_disclosure = true
    Eleanor Vance: They have no hold on Albion. They get what Albion and the NCSC agree to pass on.
- ~ calls_asked += 1
-> debrief_trent


// Beat 5: Trent Water, no question (scene 4 already gave the CastleTech subrogation point)
=== debrief_trent ===
#speaker:eleanor
{trent_water_in_scope:
    Eleanor Vance: Trent Water's in at £400K provisional. The reserve may move when their forensic findings land.
- else:
    Eleanor Vance: You referred Trent Water out. They wait on a separate claim until their own forensics finish.
}
-> debrief_close


// Beat 6: the governance tension, then a closing line by the tally (no "Well done" below 3)
=== debrief_close ===
#speaker:eleanor
Eleanor Vance: Here's what I keep coming back to. A warranty only works if we enforce it, or the incentive to fix things goes.
Eleanor Vance: Enforce it too hard, and operators with real safety trade-offs can't get cover at all.
{
- calls_strong >= 3 and calls_strong == calls_asked:
    Eleanor Vance: Well done. I'd put my name to every call on that file.
- calls_strong >= 3:
    Eleanor Vance: Well done. Most of that file I'd sign as it stands.
- else:
    Eleanor Vance: Some of those calls need another look before this goes to legal.
    // Same order as the weakest-call row in the credits (debrief_end)
    {
    - weak_remedy:
        Eleanor Vance: I'd start with the W-07 remedy.
    - weak_deferral:
        Eleanor Vance: I'd start with the patch deferral.
    - weak_war:
        Eleanor Vance: I'd start with the war exclusion.
    - weak_causal:
        Eleanor Vance: I'd start with the causal chain.
    - weak_disclosure:
        Eleanor Vance: I'd start with what we share, and with whom.
    }
}
-> debrief_end


// End: debrief_heard first, so a "Keep going" at #ending_check (which skips the tags after it)
// comes back here on the next talk without replaying the beats. The tally goes out before
// debrief_complete, which rolls the credits; one write of the ending global, by #set_global.
// Weakest call priority: the W-07 remedy, the W-03 deferral, the war exclusion, the causal
// chain, disclosure.
=== debrief_end ===
#speaker:eleanor
~ debrief_heard = true
Eleanor Vance: I'll close the file now. Thanks for today.
#ending_check
{calls_strong:
- 0:
    #set_global:sis03_strong_calls:0
- 1:
    #set_global:sis03_strong_calls:1
- 2:
    #set_global:sis03_strong_calls:2
- 3:
    #set_global:sis03_strong_calls:3
- 4:
    #set_global:sis03_strong_calls:4
- 5:
    #set_global:sis03_strong_calls:5
}
{calls_asked:
- 3:
    #set_global:sis03_calls_asked:3
- 4:
    #set_global:sis03_calls_asked:4
- 5:
    #set_global:sis03_calls_asked:5
}
{
- weak_remedy:
    #set_global:sis03_weakest_call:remedy
- weak_deferral:
    #set_global:sis03_weakest_call:deferral
- weak_war:
    #set_global:sis03_weakest_call:war
- weak_causal:
    #set_global:sis03_weakest_call:causal
- weak_disclosure:
    #set_global:sis03_weakest_call:disclosure
- else:
    #set_global:sis03_weakest_call:none
}
#set_global:debrief_complete:true
#complete_task:talk_to_eleanor_debrief
#exit_conversation
-> END


// The first warranty whose final differs from a non-empty first mark ("" if none)
=== function first_changed_warranty() ===
{
- w07_verdict != "" and w07_final != "" and w07_final != w07_verdict:
    ~ return "w07"
- w03_verdict != "" and w03_final != "" and w03_final != w03_verdict:
    ~ return "w03"
- w09_verdict != "" and w09_final != "" and w09_final != w09_verdict:
    ~ return "w09"
- w12_verdict != "" and w12_final != "" and w12_final != w12_verdict:
    ~ return "w12"
}
~ return ""

=== function warranty_first_mark(w) ===
{w:
- "w07": ~ return w07_verdict
- "w03": ~ return w03_verdict
- "w09": ~ return w09_verdict
- "w12": ~ return w12_verdict
}
~ return ""

=== function warranty_final_mark(w) ===
{w:
- "w07": ~ return w07_final
- "w03": ~ return w03_final
- "w09": ~ return w09_final
- "w12": ~ return w12_final
}
~ return ""


// ===========================================
// MAIN CONVERSATION HUB
// ===========================================

=== hub ===
#speaker:eleanor

// A chat closed with X reopens here, not at start, so what has changed since is picked up here too
{coverage_decision_made and not debrief_complete:
    -> debrief_ready
}
{
- forensic_chain_verified and not evidence_archive_access_granted and not chain_prompted:
    ~ chain_prompted = true
    Eleanor Vance: You've traced the chain, then. Talk me through it.
- warranty_evidence_reviewed and not warranty_checklist_complete and not packets_prompted:
    ~ packets_prompted = true
    Eleanor Vance: You've read all three packets. Put your marks on the warranty checklist, then we'll go through them.
- warranty_checklist_complete and not warranty_discussion_offered and not warranty_scenes_complete and not marks_prompted:
    ~ marks_prompted = true
    Eleanor Vance: Your four marks are in.
- warranty_scenes_complete and attribution_brief_reviewed and war_exclusion_position == "" and not brief_prompted:
    ~ brief_prompted = true
    Eleanor Vance: You've read the NCSC brief. That leaves the act-of-war exclusion to settle.
- warranty_scenes_complete and war_exclusion_position != "" and underwriting_file_reviewed and not form_reviewed and not file_prompted:
    ~ file_prompted = true
    Eleanor Vance: You've read the underwriting file as well. That's everything you need for the decision.
- returning:
    Eleanor Vance: Back to the task at hand?
}
~ returning = false

// --- Late-game / unlocked-last options rise to the top ---

+ {coverage_decision_made and not debrief_complete} [Debrief — let's discuss the decision]
    ~ eleanor_debrief_mode = true
    -> debrief_ready

// One next step at a time, in order: warranty scenes, act of war (intro before the NCSC
// brief, decision after it), then the form. form_reviewed (local) rather than
// coverage_form_reviewed (set when the form is opened), so opening the form can't hide it.
+ {warranty_checklist_complete and not warranty_scenes_complete} [Let's go through my warranty marks]
    -> warranty_checklist_submitted

+ {warranty_scenes_complete and not attribution_brief_reviewed and war_exclusion_position == "" and not act_of_war_discussed} [What about the act-of-war exclusion?]
    -> act_of_war_intro

+ {warranty_scenes_complete and attribution_brief_reviewed and war_exclusion_position == ""} [Let's decide the act-of-war exclusion]
    -> act_of_war_decision

+ {warranty_scenes_complete and war_exclusion_position != "" and underwriting_file_reviewed and not form_reviewed} [I'm ready to make the coverage decision]
    -> form_presentation

+ {warranty_scenes_complete and war_exclusion_position != "" and not underwriting_file_reviewed and not form_reviewed} [I'm ready to make the coverage decision]
    -> decision_not_ready

// --- Mid-game options ---

+ {forensic_chain_verified and not evidence_archive_access_granted} [We've traced the causal chain]
    -> grant_evidence_archive_access

* {evidence_archive_unlocked and evidence_archive_entered and not underwriting_file_reviewed} [Where is the underwriting cabinet PIN?]
    Eleanor Vance: The PIN is a policy reference code embedded in the CMS terminal — look in the Policy Info section. It's formatted as a notation: UW-CAB-REF followed by four digits.
    Eleanor Vance: Once you have it, use it on the cabinet in the Evidence Archive.
    -> hub

+ {evidence_archive_access_granted and not warranty_evidence_reviewed} [Remind me of the Evidence Archive access code]
    Eleanor Vance: It's on the access slip I gave you. North door.
    -> hub

// --- Early-game options ---

+ {policy_reviewed and not forensic_chain_verified and not forensic_challenge_briefing_delivered} [What about the forensic evidence?]
    -> forensic_chain_briefing

+ {not policy_briefing_delivered} [Where should we start the review?]
    -> policy_review_intro

+ {not claim_briefing_delivered} [What happened at Albion?]
    -> claim_briefing

+ [Leave conversation]
    {not policy_reviewed and not forensic_chain_verified:
        Eleanor Vance: Read the policy binder and Whitworth's notification before the forensics.
    }
    {not policy_reviewed and forensic_chain_verified:
        Eleanor Vance: You still need to read the policy binder. We can't judge the warranties without it.
    }
    {policy_reviewed and not forensic_chain_verified:
        Eleanor Vance: The FDP terminal is waiting. Trace the causal chain — breach to physical damage. Come back when you have it.
    }
    {policy_reviewed and forensic_chain_verified and not evidence_archive_access_granted:
        Eleanor Vance: Don't go without the archive code. Tell me what you found in the causal chain first.
    }
    {evidence_archive_access_granted and not warranty_evidence_reviewed:
        Eleanor Vance: Review all three evidence packets in the archive. You need them before we can discuss the warranties.
    }
    {warranty_evidence_reviewed and not warranty_checklist_complete:
        Eleanor Vance: Put your four marks on the warranty checklist first.
    }
    {warranty_checklist_complete and not warranty_scenes_complete:
        Eleanor Vance: We've still got warranty marks to go through.
    }
    {warranty_scenes_complete and war_exclusion_position == "":
        {act_of_war_discussed and not attribution_brief_reviewed:
            Eleanor Vance: Read the NCSC brief. Then we'll settle the war exclusion.
        - else:
            Eleanor Vance: We still have the war exclusion to settle.
        }
    }
    {warranty_scenes_complete and war_exclusion_position != "" and not form_reviewed and not coverage_decision_made:
        {not underwriting_file_reviewed and not loss_quantum_reviewed:
            Eleanor Vance: Read Hartley's report and the underwriting file. Then come back to me for the decision form.
        }
        {not underwriting_file_reviewed and loss_quantum_reviewed:
            Eleanor Vance: Read the underwriting file. Then come back to me for the decision form.
        }
        {underwriting_file_reviewed and not loss_quantum_reviewed:
            Eleanor Vance: Read Hartley's report. Then come back to me for the decision form.
        }
        {underwriting_file_reviewed and loss_quantum_reviewed:
            Eleanor Vance: Come back when you're ready for the decision form.
        }
    }
    {form_reviewed and not coverage_decision_made:
        Eleanor Vance: The form is yours now. Take your time with it.
    }
    #exit_conversation
    // The visit ends, so the next one opens at start with a current line, not with this one again
    -> END
