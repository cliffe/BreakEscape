// ===========================================
// NPC: Priya S. (NCSC incident management; surname withheld, as NCSC officers do). Voiced.
// The same officer as sis01 (decision 10). She helps; she doesn't investigate, inspect or
// demand remediation plans: that's Ofgem's job, as competent authority with DESNZ.
// Scenario: sis02 Albion Battery Hall (Saturday 21 March 2026)
// Shape: a linear debrief like sis01's. Each section gives verdicts gated on what the player
//   did and heard (PRI-1, PRI-7), then asks one question. No spoken section headers: each
//   section opens on its first verdict. Claim, argument and evidence are named once, in the
//   safety-case scene; "nobody reviewed it" is said once, in the closing.
//   the_hall (R1, R2, dial)  → safety_case (EN-002, R9; EN-008, EN-007)
//   → isolation_review (R5, TOM-2, PRI-8 arguable view) → patch_review (R3, R4, L4, R8)
//   → notifications (NIS, R7) → root_cause (F3, R4) → closing_summary → closing_end
// Revealed by priya_s_visible (safe state, or the end of Helen's evacuation scene). Never forced.
// Renamed from npc_priya_sharma.ink with the id dr_nalini_bashir → priya_s (2026-10-05).
// ===========================================

VAR anomaly_detected = false
VAR esd_activated = false
VAR early_esd_activation = false
VAR esd_before_dial = false
VAR esd_held_by_helen = false
VAR hold_ended_by_alarm = false  // Synced scenario global: the gas alarm, not the historian, ended Helen's hold
VAR nis_briefed = false  // Synced scenario global: Marcus explained the notification and Ofgem's role
VAR nis_report_picked_what_jump_claim = false
VAR nis_report_picked_unk_entry_stale = false
VAR nis_report_picked_unk_safety_stale = false
VAR historian_flatline_found = false
VAR hydrogen_alarm = false
VAR facility_evacuated = false
VAR gauge_verdict = ""
VAR shutdown_argument = ""
VAR evidence_before_esd = ""
VAR bms_registers_saved = false  // the register export was read before the ESD (scenario mapping)
VAR entered_hall_in_gas_alarm = false
VAR esd_pressed_inside_in_alarm = false
VAR sis_tamper_confirmed = false
VAR jump_server_confirmed = false
VAR global_marcus_rdp_briefed = false  // Synced: Marcus explained the session and the gap
VAR jump_server_isolated = false
VAR cable_pull_agreed = false
VAR network_isolated = false
VAR isolation_scope = ""
VAR tom_refused_unverified = false
VAR tom_told_false_authority = false
VAR nis_notified = false
VAR nis_initial_choice = ""
VAR nis_deadline_missed = false
VAR trent_water_raised = false
VAR trent_water_notified = false
VAR trent_water_verify_first = false
VAR trent_lateral_ioc_viewed = false
VAR helen_patch_view_heard = false
VAR marcus_airgap_view_heard = false
VAR en001_claim_assessed = false
VAR network_architecture_reviewed = false  // Synced scenario global (read only): the network diagram was opened
VAR en002_verdict = ""
VAR patch_decision = ""

// Local state
VAR priya_met = false
VAR start_quiet = false
VAR debrief_closed = false
VAR debrief_quiet = false

-> start


// ===========================================
// ENTRY
// ===========================================

=== start ===
// Once the closing has run, it never replays: replaying it re-ran #set_global:debrief_complete,
// which rolled the credits and POSTed /conclude a second time (commit 33f7e1e).
{ debrief_closed:
    // Re-fire the task tag: if the final POST was lost, this recovers it. Completing a done task is a no-op.
    #complete_task:talk_to_priya_s
    -> debrief_over
}
{ start_quiet:
    ~ start_quiet = false
- else:
    { priya_met:
        Priya S.: {&Ready now?|When you are.}
    - else:
        ~ priya_met = true
        Priya S.: Priya. I'm here to help, not to inspect. Ready to go through it, or is there something to finish?
    }
}
+ [I'm ready.]
    -> main_debrief
+ [Give me a few minutes.]
    Priya S.: Take them. I'll be here.
    ~ start_quiet = true
    #exit_conversation
    -> start


=== main_debrief ===
Priya S.: Ofgem will want their own account, and HSE may too. I'd like yours first, while it's fresh. Nobody's being blamed.
-> the_hall


// ===========================================
// HALL 1: the dial, the shutdown, the evidence (HEL-1, R1, R2, PRI-1, MJ1, MJ2, MJ4)
// ===========================================

=== the_hall ===
{ facility_evacuated:
    Priya S.: The gas hit two per cent before anyone pressed the ESD. Helen pressed it as everyone got out, and getting out was right. That's what the alarm is for.
- else:
    {
    - esd_held_by_helen and shutdown_argument != "hazard" and early_esd_activation and not hydrogen_alarm:
        Priya S.: Helen held off on your word, and you pressed anyway. That's the rule working: anyone can press on a credible hazard.
    - esd_before_dial and early_esd_activation and not hydrogen_alarm:
        Priya S.: The ESD went in before anyone had read the dial. A precaution, and it happened to be right.
    - early_esd_activation and not hydrogen_alarm:
        Priya S.: You shut Hall 1 down on a dial reading, before you knew why. That had a real cost: half the site off the grid, and penalties under the grid contract.
        Priya S.: It was the right trade.
    - hydrogen_alarm:
        { esd_held_by_helen and hold_ended_by_alarm:
            Priya S.: You backed the screen, so Helen waited. The screen was the one thing an attacker could reach.
        }
        Priya S.: The ESD went in after the gas alarm. The hall survived, but that was the margin you spent.
    - shutdown_argument == "evidence":
        // Playtest 24 Dec: the evidence line below says when the ESD went in and that the margin was luck,
        // so no "right time" verdict here pulling the other way.
    - else:
        Priya S.: The ESD went in before the gas alarm sounded. That was the right time.
    }
}
{
- esd_pressed_inside_in_alarm:
    Priya S.: You pressed the one inside the hall, in a gas alarm. The one by the door does the same job from outside.
- entered_hall_in_gas_alarm:
    Priya S.: Someone walked into Hall 1 in a gas alarm. Nothing in there was worth that.
}
{
- gauge_verdict == "dial":
    Priya S.: You backed the dial over the screen. Right call, and for the right reason.
- gauge_verdict == "screen" and not (hydrogen_alarm and esd_held_by_helen and hold_ended_by_alarm and not facility_evacuated):
    Priya S.: You backed the screen over the dial. The screen was the one thing an attacker could reach.
- gauge_verdict == "historian":
    Priya S.: You wanted the historian before you'd back the dial. Fair, as long as it's quick.
// Gas alarm before the dial: leaving it was right (round 4). The early press before the dial is
// already covered above, so the dial isn't mentioned twice.
// mn2: not after someone went into the hall in the alarm (said just above).
// D173 (owner-approved): read the dial, never said which to believe (same condition as the credits line).
// sis02six (owner, 24 Dec): not after a shutdown argued on the hazard, which already says the dial was believed.
- anomaly_detected and gauge_verdict == "" and not esd_before_dial and shutdown_argument != "hazard":
    Priya S.: You read the dial and never said whether you believed it, and the screen was the one thing an attacker could reach.
- not anomaly_detected and hydrogen_alarm and not entered_hall_in_gas_alarm:
    Priya S.: The gas came up before anyone read the dial. Leaving it was right by then.
}
{
- shutdown_argument == "hazard" and facility_evacuated:
    Priya S.: You argued to shut down on the hazard. An argument only counts once somebody acts on it.
- shutdown_argument == "hazard" and hydrogen_alarm:
    Priya S.: You argued to shut down on the hazard. Then nobody pressed it till the gas came up. An argument only counts once somebody acts on it.
- shutdown_argument == "hazard":
    Priya S.: And you argued to shut down on the hazard. That was right. The cause could wait.
- shutdown_argument == "evidence" and hydrogen_alarm:
    Priya S.: You wanted more evidence before shutting down, and the gas came up before the ESD went in. The dial was proof enough.
- shutdown_argument == "evidence":
    Priya S.: You wanted more evidence first, and the ESD still went in before the gas alarm sounded. You can't count on having that long.
}
{
- bms_registers_saved:
    Priya S.: You took ten seconds to save the BMS registers. The ESD wiped them. That export's the only record of what they wrote into the controller.
- facility_evacuated:
    // nothing more on evidence: the hall came first and Helen pressed it on the way out
- evidence_before_esd == "save":
    Priya S.: You meant to save the registers first, and the ESD went in before anyone did. Its shutdown routine wrote over them. The hall came first.
- evidence_before_esd == "press":
    Priya S.: You pressed it without saving the registers. Its shutdown routine wrote over them. The historian kept the screen values, but what they wrote into the controller is gone.
}
-> safety_case


// ===========================================
// SAFETY CASE: claim, argument, evidence, said once (PRI-6, R9, MJ5)
// ===========================================

=== safety_case ===
{ not sis_tamper_confirmed:
    Priya S.: Nobody reported the attackers' SIS changes. Helen found them afterwards. The thermal trip went from fifty-five to eighty-five degrees, the hydrogen alarm from one to three point eight per cent.
}
Priya S.: Albion's safety case claimed the safety system trips whatever happens to SCADA, because it sat on its own network. Did that hold this morning?
-> en002_question

=== en002_question ===
+ [No. The engineering port sat on the SCADA network, so SCADA could reach the trip.]
    ~ en002_verdict = "broken"
    #set_global:en002_verdict:broken
    Priya S.: Right. It broke at commissioning, when that port went on. The attackers just found it.
    -> claims_more
+ [Yes. The trip logic ran as designed; only the number inside it was wrong.]
    ~ en002_verdict = "held"
    #set_global:en002_verdict:held
    Priya S.: The logic worked. The claim didn't. It promised the trip whatever happened on the network.
    -> claims_more

=== claims_more ===
// Dial claim only when the main debrief did not already say nobody weighed the dial against the screen (slice 5 live, 12 Dec).
{ anomaly_detected and gauge_verdict == "" and not esd_before_dial:
    Priya S.: The ESD claim held: Helen's team tests it every year with SCADA and the network switched off.
- else:
    Priya S.: The ESD claim held: Helen's team tests it every year with SCADA and the network switched off.
    Priya S.: The claim that an independent reading would catch false data held only in part: the dial was there, but nothing compared it with the screen.
}
{ marcus_airgap_view_heard:
    Priya S.: Marcus would air-gap the safety system. Air gaps get bridged, usually by a laptop or a USB stick.
}
-> isolation_review


// ===========================================
// GETTING THEM OUT (MAR-2, R5, TOM-2, PRI-8, m17)
// ===========================================

=== isolation_review ===
{
- isolation_scope == "historian" and network_isolated:
    Priya S.: On the network side, you cut the historian's enterprise leg as well. Ops lose the dispatch feed for a day. That's the price of closing the second way in.
- isolation_scope == "watch" and network_isolated:
    Priya S.: On the network side, you left the historian connected and watched it. You kept the dispatch feed. If it was their second way in, you'd have seen it late.
- isolation_scope == "scada" and network_isolated:
    Priya S.: To stop them, you shut SCADA down. That stopped everything, and put someone in Hall 2 every hour with a gas monitor.
- network_isolated:
    Priya S.: On the network side, how far to cut was never decided. The historian stayed connected by default.
}
{ network_isolated:
    {
    - tom_told_false_authority:
        Priya S.: You told Tom that Marcus had signed it off before he had. Tom rang him to check. That check stops a stranger talking a supplier into opening your firewall.
    - tom_refused_unverified:
        Priya S.: Tom wouldn't touch your firewall until Marcus confirmed. Annoying on the night. It's exactly what you want from a supplier.
    - else:
        Priya S.: CastleTech rang Marcus back before they touched your boundary. That's how it should work.
    }
- else:
    Priya S.: The enterprise side was never cut off. Whoever got in through it may still be there.
}
{
- not jump_server_isolated:
    -> cable_left_in
- not cable_pull_agreed:
    -> cable_question
}
-> patch_review

=== cable_left_in ===
// The player can finish with the jump server cable still in: ask why, never score it
Priya S.: The jump server cable's still in{ network_isolated:, even with CastleTech's side shut}. What was the thinking?
* { network_isolated } [The firewall block covers it. Nothing can reach the jump server from the enterprise side.]
    Priya S.: If the rule's right, and nobody changes it back. The attackers held an administrator's account last night. A cable that's out doesn't depend on anyone's login.
* [Cutting them off mid-write could have left the safety controller half-configured.]
    Priya S.: That's a real risk, so agree the timing with Marcus and Helen. It's no reason to leave their way in plugged in.
* [No thinking. We missed it.]
    Priya S.: Then write that down as it happened. And don't call this contained until that cable's out.
- -> patch_review

// Priya's arguable view (decision 4d), with one push-back for the player.
=== cable_question ===
Priya S.: I'd push you on one thing. You pulled the jump server cable before Marcus knew about the session. Cutting a session mid-write to a safety controller can leave it half-configured.
* [I cut it at once. Every minute that session stayed up made things worse.]
    Priya S.: That's fair, and you may be right. I'd still want ten seconds on the phone first, not after.
* [Fair. A call to Marcus first would have taken ten seconds.]
    Priya S.: It worked out. Ten seconds on the phone next time.
- -> patch_review


// ===========================================
// THE PATCH, AS RISK OWNER (PRI-5, R3, R4, L4, R8)
// ===========================================

=== patch_review ===
Priya S.: A patch for the safety controller has been on the shelf since September 2024.{ not helen_patch_view_heard: Patching meant eight weeks without the automatic trip: manual rounds, gas monitors, no fast charging.}
Priya S.: Say you're Albion's risk owner, today. Patch, or defer with controls that really work?
* [Patch. Eight weeks of manual rounds is a risk we can see and manage.]
    ~ patch_decision = "active_management"
    #set_global:patch_decision:active_management
    Priya S.: That closes the hole in the controller. The eight weeks are your risk, though. Who walks the rounds at three in the morning, and who checks they did?
* [Defer, with the safety controller in its own zone and someone watching it.]
    ~ patch_decision = "deferral"
    #set_global:patch_decision:deferral
    Priya S.: That keeps the automatic trip in service. The hole stays open, though. Who checks your controls are still real in a year?
-
// R4, the appetite beat: the old deferral only fitted the board's appetite on paper.
Priya S.: On paper, Albion's deferral was within the board's risk appetite, the risk it had agreed to accept. It rested on monitoring that never covered the plant.
Priya S.: The standard, IEC sixty-two four four three, wants every link between zones controlled. The safety controller's key belongs in run, so nobody can change its trip settings remotely.
{ patch_decision == "deferral":
    Priya S.: In 2017, Triton attackers reprogrammed a Triconex safety controller because its key switch was left in program mode. A bug in their code then shut the plant down.
}
-> notifications


// ===========================================
// NOTIFICATIONS (MAR-3, REG-1, decision 6; R7 Trent Water)
// ===========================================

=== notifications ===
{
// "Waiting for the full picture" only to players who chose to hold it; anyone else late hears it was late.
- nis_notified and nis_deadline_missed and nis_initial_choice == "wait":
    Priya S.: Your NIS notification went in after your own clock ran out. Ofgem will ask why. Waiting for the full picture won't satisfy them.
- nis_notified and nis_deadline_missed:
    Priya S.: Your NIS notification went in after your own clock ran out. Ofgem will ask why.
- nis_notified and nis_initial_choice == "wait":
    Priya S.: You held the NIS notification for the full picture, then sent what you knew. Sending it was the right call.
    { nis_report_picked_what_jump_claim:
        Priya S.: Your notice named the jump server as the way in. Only say that once somebody's checked it. Ofgem plan their response around what you tell them.
    - else:
        { nis_report_picked_unk_entry_stale or nis_report_picked_unk_safety_stale: -> stale_unknowns -> }
    }
- nis_notified and nis_report_picked_what_jump_claim:
    Priya S.: Your notice named the jump server as the way in. Only say that once somebody's checked it. Ofgem plan their response around what you tell them.
- nis_notified and (nis_report_picked_unk_entry_stale or nis_report_picked_unk_safety_stale):
    -> stale_unknowns ->
- nis_notified:
    Priya S.: Your initial NIS notification reached Ofgem in good time, unknowns marked as unknown. That's what they want.
- nis_deadline_missed:
    Priya S.: Your own notification clock ran out and nothing's gone to Ofgem. That's the line in this review I'd most like changed. Send what you know today.
- nis_initial_choice == "wait":
    Priya S.: You chose to wait for the full picture before notifying. It still hasn't gone. Ofgem should hear today, even if it's only what you know.
- else:
    Priya S.: The NIS notification hasn't gone yet. Marcus can send it today. Initial, with the unknowns marked.
}
{ not nis_briefed:
    Priya S.: Ofgem's the competent authority, with the energy department. We're told alongside, and we help. We don't fine anyone.
}
{ trent_water_raised:
    -> trent_review
}
-> root_cause

// The first foothold was only ever likely (root_cause calls it a "Likely path"), so leaving it unknown
// is accepted even after the jump server session is found. The trip settings were known, so that isn't. Chip conditions: TESTING_WALKTHROUGH.md:504-508.
=== stale_unknowns ===
{ nis_report_picked_unk_entry_stale:
    Priya S.: You marked how they got in as unknown. How they first got into your network was still open, so fair enough.
}
{ nis_report_picked_unk_safety_stale:
    Priya S.: You marked the safety system as unknown, after you'd found its trip settings changed.
    Priya S.: Ofgem can only act on what you tell them.
}
->->

=== trent_review ===
{
- trent_water_notified and not trent_water_verify_first:
    Priya S.: You let Tom warn Trent Water straight away. They found the file on one PC and they're cleaning it.
- trent_water_notified and trent_lateral_ioc_viewed:
    Priya S.: You read the extract before letting Tom warn Trent Water. Defensible for a morning.
- trent_water_notified:
    Priya S.: You waited before letting Tom warn Trent Water. Defensible for a morning.
- trent_water_verify_first:
    Priya S.: You waited to be sure before telling Trent Water. Defensible for a day. Not for a week.
- else:
    Priya S.: Trent Water still don't know. That file's still on one of their PCs.
}
Priya S.: Did Trent Water need telling under NIS?
* [Yes. Water supply is an essential service, so they fall under NIS.]
    Priya S.: No. Water supply is covered by NIS only above a size threshold, and Trent Water runs one small pumping station, well under it.
    Priya S.: Telling them is still right, because they share your file server. That's a duty of care, not a NIS duty.
* [No. One small station is under the NIS thresholds, so it is duty of care.]
    Priya S.: Right. They're under the thresholds, so NIS doesn't apply. They share your file server, though, so they need to know.
-
-> root_cause


// ===========================================
// HOW THEY GOT IN (F3, PRI-4, R4)
// ===========================================

=== root_cause ===
Priya S.: It's early days for forensics.{ network_architecture_reviewed: Their route is marked on your network diagram.} Likely path: in through a printer, then CastleTech's management account, then your domain.
Priya S.: The last step was an old contractor's account, Ellison's: locked on the domain when he left, still alive on the jump server with its default password.
// Playtest 24 Dec: the screen was false from 23:12 but the session starts at 01:47 (pack: historian
// proxy needs no RDP). Marcus explains it when told of the session; isolation_scope is only set after that.
{ historian_flatline_found and jump_server_confirmed and isolation_scope == "" and not global_marcus_rdp_briefed:
    Priya S.: The session on the jump server only started at 01:47. The screen values had been false since 23:12, written through the historian's proxy, which needs no remote desktop at all.
    Priya S.: So the jump server was never their only way in.
}
-> closing_summary


// ===========================================
// CLOSING
// ===========================================

=== closing_summary ===
Priya S.: Nothing today was new: a commissioning link nobody closed, a dead account nobody removed, a patch nobody rescheduled. The link and the patch were written down, then left alone. The account was simply missed.
-> closing_questions

=== closing_questions ===
* [What happens now?]
    Priya S.: Ofgem decide whether to look further. If they do, they'll want a remediation plan. I can help you write one.
    -> closing_questions
+ [Nothing else from us.]
    -> closing_end


// The debrief's last beat. debrief_complete rolls the credits (music event) and concludes the
// mission, so it is set here, after Priya's last line. Set exactly once: nothing diverts back
// here once debrief_closed is true (start and debrief_over both route past it).
=== closing_end ===
~ debrief_closed = true
Priya S.: Then thank you, all of you. My notes go to Marcus this week.
#set_global:debrief_complete:true
// SL5: the task completes after debrief_complete, so the server never answers "Not Yet…".
#complete_task:talk_to_priya_s
~ debrief_quiet = true
#exit_conversation
-> debrief_over


// Where the story rests after the debrief (m03 "hub_quiet" pattern). A re-talk resumes here
// (saved state) or via start's debrief_closed guard (variables-only restore); neither replays
// the closing, so debrief_complete is never set twice.
=== debrief_over ===
// A reopen after closing the chat resumes here (saved story state), so re-send the task:
// recovers a lost final POST; a no-op once completed (game.rb:3637, objectives-manager.js:616).
#complete_task:talk_to_priya_s
{ debrief_quiet:
    ~ debrief_quiet = false
- else:
    Priya S.: {&We're done here.|That's everything from me.}
}
+ [Thanks, Priya.]
    Priya S.: Get some rest. It's been a long morning.
    ~ debrief_quiet = true
    #exit_conversation
    -> debrief_over
