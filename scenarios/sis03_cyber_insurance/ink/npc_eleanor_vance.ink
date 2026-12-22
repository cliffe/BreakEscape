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
VAR forensic_challenge_briefing_delivered = false
VAR fdp_answer = "" // The causal-chain question: "right" first time or "missed"; written once, never overwritten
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
VAR debrief_warranty_synthesis = false
VAR debrief_war_exclusion_synthesis = false
VAR debrief_underwriting_synthesis = false

// Global reads: policy_reviewed, claim_file_reviewed, forensic_chain_verified,
//               evidence_archive_unlocked, warranty_checklist_complete, underwriting_file_reviewed,
//               loss_quantum_reviewed, attribution_brief_reviewed, coverage_decision_made, coverage_decision,
//               war_exclusion_invoked, disclosure_position, eleanor_debrief_mode, ngata_war_heard
//               w07_verdict, w03_verdict, w09_verdict, w12_verdict
// Global writes: w07_final, w03_final, w09_final, w12_final, w03_reason, w07_waiver_argued,
//               warranty_marks_changed, warranty_scenes_complete, war_exclusion_invoked,
//               war_exclusion_position, war_position_changed, debrief_complete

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

// Returning visits are checked first, so the first-meeting choices below can't
// fall through into the re-entry line and merge with the hub's choices.
{eleanor_debrief_mode:
    -> debrief_hub
}

{eleanor_welcomed:
    {not gate_repaired:
        Eleanor Vance: Back to the task at hand?
    }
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
    Eleanor Vance: Three. First: confirm the forensic chain — cyber event to physical damage. Second: assess four warranty positions, W-03 through W-12. Third: the NCSC is attributing post-exploitation activity to a state-sponsored group. We need to decide whether that changes anything.
    Eleanor Vance: Start with the policy binder. It sets the frame for everything else.
    -> policy_review_intro


// ===========================================
// POLICY REVIEW — Coverage Scope
// ===========================================

=== policy_review_intro ===
#speaker:eleanor
~ policy_briefing_delivered = true

Eleanor Vance: The policy binder is there on the table. You'll need to review three sections: the insuring clause itself, the warranty schedule, and the act-of-war exclusion. Whitworth's incident notification is on the table as well — check it for the claim quantum breakdown and the containment timeline.

Eleanor Vance: The insuring clause confirms whether cyber-physical damage is covered. The warranty schedule shows what conditions Albion needed to meet to keep full coverage. The exclusion tells us whether state-sponsored attribution takes this outside our remit entirely.

Eleanor Vance: Find those sections. Read them. Then we'll talk about what they mean.

* [Starting with the policy binder now]
    Eleanor Vance: Good. The facts are in that paper. Your job is to understand them before we move to the forensics.
    -> hub
    
* [Before I dive in — are there any hints?]
    Eleanor Vance: One: the act-of-war section is deliberately vague. That's not Meridian's fault — it's Lloyd's Market standard. You'll see why it matters when the NCSC attribution brief comes out.
    Eleanor Vance: Two: read Warranty W-07 carefully, IT-to-OT segmentation. Compare its wording with what the logs show.
    -> hub


// ===========================================
// FORENSIC CHAIN BRIEFING
// ===========================================

=== forensic_chain_briefing ===
#speaker:eleanor

Eleanor Vance: The Forensic Data Platform terminal — the laptop on the left — has the attack timeline, access logs, and evidence from the on-site investigation.

Eleanor Vance: Your task: trace the causal chain from the initial breach all the way through to the physical safety consequence.

Eleanor Vance: Look for three things: (1) How did the attacker cross from enterprise IT into the operational technology zone? (2) What evidence shows the attacker reached the safety-critical systems? (3) What specific manipulation did they perform that created the physical hazard?

Eleanor Vance: When you can answer all three, and connect them to a cyber event as defined in our policy, the coverage question shifts from "Did this happen?" to "What were the conditions Albion was supposed to maintain?"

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
    Eleanor Vance: Before I sign you into the archive: which link carried the physical hazard?
- else:
    Eleanor Vance: Still my question before you go in: which link carried the physical hazard?
}
-> causal_chain_options


=== causal_chain_options ===
#speaker:eleanor

+ {fdp_first_miss != "beacon"} [The beaconing from the compromised printers]
    -> causal_chain_miss("beacon")
+ [The 03:22 SIS threshold changes, sent over the engineering protocol with no authentication]
    {fdp_answer == "":
        ~ fdp_answer = "right"
    }
    Eleanor Vance: Agreed. That's the one.
    -> archive_slip
+ {fdp_first_miss != "session"} [The 01:47 session from the c.ellison account]
    -> causal_chain_miss("session")


=== causal_chain_miss(pick) ===
#speaker:eleanor

{fdp_answer == "":
    ~ fdp_answer = "missed"
}
{fdp_first_miss == "":
    ~ fdp_first_miss = pick
    Eleanor Vance: That got them further in. Which step changed the protection itself?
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

    * [Thank you. We'll review the evidence.]
        Eleanor Vance: Thorough is what we need. Not defensive. Just thorough.
        -> hub
}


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
Eleanor Vance: That's all four. My notes are on your checklist now. Next is the state attribution question.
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

Eleanor Vance: And think about the precedent. If operators lose cover against state attacks, why would they spend on cyber security?

Eleanor Vance: Where do you land?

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

Eleanor Vance: Where do you land?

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

Eleanor Vance: Where do you land?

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
#exit_conversation
-> hub


=== decision_not_ready ===
#speaker:eleanor
Eleanor Vance: Not quite yet. Before we log a coverage position, you need to review the underwriting file in the Evidence Archive.
Eleanor Vance: The renewal memo in that cabinet shows what Meridian knew before the incident.
Eleanor Vance: The cabinet PIN is a reference code in the CMS policy notes. Find it, open the cabinet, read the file. Then come back.
-> hub


// ===========================================
// DEBRIEF PHASE
// ===========================================

=== debrief_hub ===
#speaker:eleanor

{coverage_decision_made and not debrief_started:
    -> debrief_start
}

{debrief_started and not debrief_complete:
    + {not debrief_warranty_synthesis} [About the warranty breaches]
        -> debrief_warranty
        
    + {not debrief_war_exclusion_synthesis and war_exclusion_invoked} [About the act-of-war decision]
        -> debrief_war_exclusion
        
    + {not debrief_underwriting_synthesis and underwriting_file_reviewed} [About Meridian's prior knowledge]
        -> debrief_underwriting
        
    + [Is there anything else I should understand?]
        Eleanor Vance: That's everything. You've seen the evidence. You've made your decision. Now let's see if it holds up.
        -> debrief_hub

    + [That completes the scenario]
        Eleanor Vance: Well done. This was hard work, and it matters.
        // #ending_check first: with an optional objective still open, the player is warned this
        // ends the mission, and "Keep going" skips the rest of this line's tags (so debrief_complete
        // is never set and the hub choice above, gated on `not debrief_complete`, is offered again).
        // "End the mission now" lets the rest run. One write of the ending global: #set_global emits
        // global_variable_changed:debrief_complete once (which rolls the credits and concludes the
        // mission). The old `~ debrief_complete = true` is gone: a tag plus a `~` emitted it twice
        // (two /conclude POSTs in one instant), and a `~` cannot be skipped by "Keep going".
        #ending_check
        #set_global:debrief_complete:true
        #complete_task:talk_to_eleanor_debrief
        -> hub
}


=== debrief_start ===
#speaker:eleanor
~ debrief_started = true

Eleanor Vance: The decision is entered.

Eleanor Vance: Before you go, I want to walk through what this coverage decision means — not just for this claim, but for how insurance functions in critical infrastructure.

Eleanor Vance: Insurance is not just financial protection. It's a governance mechanism. When Meridian sets a warranty condition, we're saying: this security control is so important that we will charge you less if you implement it. We're using financial incentives to encourage safety.

Eleanor Vance: In practice, that meant four distinct Security-Informed Safety claims today: segmentation as a coverage condition, safety-constrained patch deferral with compensating controls, attribution below the act-of-war threshold, and Meridian's own prior knowledge at renewal.

Eleanor Vance: The problem is: that mechanism fails if we don't enforce the conditions. If Albion can skip a deadline and we still cover the claim, the warranty becomes meaningless. And if the warranty is meaningless, the incentive disappears.

Eleanor Vance: But the mechanism also fails if we enforce it too rigidly, in a way that makes insurance unaffordable or unavailable for organisations facing legitimate trade-offs.

Eleanor Vance: That tension — that's what today was about.

* [What did you think of our decision?]
    -> coverage_decision_review
    
* [What happens next?]
    Eleanor Vance: Albion has forty-eight hours to either accept our offer or refer to arbitration. We're prepared for both. The claim goes into the casualty reports. The underwriting team reviews what we should have done differently.
    -> debrief_hub


=== coverage_decision_review ===
#speaker:eleanor

{coverage_decision == "A1":
    Eleanor Vance: Full coverage at £8.2 million.

    Eleanor Vance: That's a generous position. It shows you read the underwriting file and concluded that Meridian's pre-incident knowledge of the deficiencies — combined with the renewal decision to accept the risk with a warranty condition — created a position where declining or reducing coverage is legally exposed.

    Eleanor Vance: I think you're right. But it's also commercially exposed. Our syndicate partners will argue we should have been firmer on W-07.

    Eleanor Vance: The question that matters: does full coverage incentivise Albion to remediate faster next time? Or does it say: "You can miss deadlines and we'll pay anyway"?

    -> debrief_hub
}

{coverage_decision == "A2":
    Eleanor Vance: A negotiated settlement, below the full claim.

    Eleanor Vance: That's the middle ground. The Insurance Act gives us no percentage off for a breach. On W-07 we could argue cover was suspended altogether.

    Eleanor Vance: But Albion could win on waiver after our renewal, or on section eleven. A settlement prices that risk for both sides. I think it's the most defensible position.

    Eleanor Vance: Albion may still refer to arbitration. But we have a solid factual foundation.

    -> debrief_hub
}

{coverage_decision == "A3":
    Eleanor Vance: Decline coverage entirely.

    Eleanor Vance: I hope you reviewed the underwriting file carefully. Because that renewal memo is going to haunt us if we deny this claim. We knew about the deficiencies. We set a warranty. We renewed the policy anyway.

    Eleanor Vance: A court will look at that sequence and ask: if the deficiencies were so serious you won't cover them, why did you renew?

    Eleanor Vance: Denial is possible, but it's high-risk. Only pursue it if you're confident in the warranty breach causality and Albion's litigation exposure.

    -> debrief_hub
}


=== debrief_warranty ===
#speaker:eleanor
~ debrief_warranty_synthesis = true

Eleanor Vance: The warranties are the visible part of how insurance enforces safety.

Eleanor Vance: W-07 required IT-to-OT segmentation: zones and conduits, in IEC 62443's terms. It's what keeps an attacker on the office network away from the safety system.
Eleanor Vance: The safety standard, IEC 61511, separately requires the SIS to be independent of the control system. Both depend on segmentation. That's why it's in our warranty.

Eleanor Vance: W-03 is more subtle. The SIS patch had a genuine safety trade-off. Albion couldn't apply it without weeks of recertification. But they committed to compensating controls. They didn't follow through.

Eleanor Vance: That's why W-03 matters educationally as much as contractually. It shows that Security-Informed Safety is not "patch immediately" versus "do nothing". It's whether the organisation recognised the safety constraint and then actually implemented the alternative controls it said it would.

Eleanor Vance: That's the scenario that keeps me up at night. Albion made a documented risk decision. That decision was reasonable. But the execution failed. The compensating controls were never implemented.

Eleanor Vance: If we hold Albion fully accountable for that — if we say "you had to patch, no exceptions" — we're ignoring the genuine safety constraint that made the deferral legitimate.

Eleanor Vance: But if we don't hold them accountable — if we say "the compensating controls didn't work out, but that's okay" — we've signalled that warranties are optional when execution gets hard.

Eleanor Vance: I don't have a clean answer. That's why your decision matters.

-> debrief_hub


=== debrief_war_exclusion ===
#speaker:eleanor
~ debrief_war_exclusion_synthesis = true

Eleanor Vance: You invoked the act-of-war exclusion.

Eleanor Vance: I understand the reasoning. GREYMANTLE attribution is credible. State-sponsored attacks are qualitatively different from criminal hacking.

Eleanor Vance: But I want you to think about this from Albion's perspective.

Eleanor Vance: Albion is an Operator of Essential Services. They invest in cyber security. They maintain defensive capabilities. They implement mitigations like the hardwired ESD that prevented thermal runaway in March.

Eleanor Vance: Now they face a state-sponsored attack. They act. They prevent catastrophe. And the insurance denies coverage because a nation-state was involved.

Eleanor Vance: What's the message? It's: "Your insurance will not protect you against the most sophisticated threat."

Eleanor Vance: If that message spreads — if every critical infrastructure operator knows they're uninsured against nation-state attacks — the financial incentive for security investment evaporates. Why spend on security if the worst-case scenario is uninsured anyway?

Eleanor Vance: Insurance is supposed to be a mechanism that strengthens the safety ecosystem. Denying coverage for state-sponsored attacks weakens it.

Eleanor Vance: That's not a legal argument. That's a policy argument. But policy is what matters in the long run.

-> debrief_hub


=== debrief_underwriting ===
#speaker:eleanor
~ debrief_underwriting_synthesis = true

Eleanor Vance: That renewal memo.

Eleanor Vance: November 2025. Our underwriting team reviewed Albion's quarterly security reports. They saw the IT-to-OT segmentation work in progress. Deadline looming. Work not completed.

Eleanor Vance: They had three options: (1) refuse to renew, (2) renew with a warranty and a premium increase, or (3) renew without warranty.

Eleanor Vance: They chose option two. They set a warranty. They renewed. And they accepted the risk that Albion might not remediate in time.

Eleanor Vance: That decision is legal. Our lawyers say knowing about a risk doesn't waive the warranty. Albion's will say renewing with our eyes open did. Neither side is certain.

Eleanor Vance: But it complicates things. Meridian knew. Meridian made a deliberate choice. Meridian accepted a known risk. And now, when that risk becomes a claim, we're trying to reduce coverage?

Eleanor Vance: That's the final claim in the chain. Insurance doesn't just observe safety-relevant weakness. It prices it, conditions coverage on it, and then has to justify what it does when the weakness later becomes a loss.

Eleanor Vance: That's a legal position. But it's also a reputational one. An arbitrator reads the contract. The market remembers whether we were fair.

Eleanor Vance: I think your coverage decision should reflect that tension — between what the contract says and what seems fair.

-> debrief_hub


// ===========================================
// MAIN CONVERSATION HUB
// ===========================================

=== hub ===
#speaker:eleanor

// --- Late-game / unlocked-last options rise to the top ---

+ {coverage_decision_made and not debrief_complete} [Debrief — let's discuss the decision]
    ~ eleanor_debrief_mode = true
    -> debrief_hub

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
    {not policy_reviewed:
        Eleanor Vance: The policy binder and Whitworth's notification are on the desk. Review them before we move to the forensics.
    }
    {policy_reviewed and not forensic_chain_verified:
        Eleanor Vance: The FDP terminal is waiting. Trace the causal chain — breach to physical damage. Come back when you have it.
    }
    {forensic_chain_verified and not warranty_evidence_reviewed:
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
    {coverage_decision_made:
        Eleanor Vance: Good work today.
    }
    #exit_conversation
    -> hub
