// ===========================================
// NPC: Marcus Webb (OT Security Manager, at home, on the phone). Unvoiced phone texts.
// Scenario: sis02 Albion Battery Hall (Saturday 21 March 2026)
// Role: cyber containment. He never authorises the ESD (decision 3): anyone may press it.
//   Decision scenes: shut down now or logs first (MAR-1, his arguable view), save the PLC-BMS
//   registers before the ESD (R2, MJ2: the trip's shutdown routine overwrites them), how far to isolate (MAR-2, R5), what goes in the initial NIS notification (MAR-3).
//   His other arguable view: air-gap the SIS (L4); Priya S. answers it with the bridging point and zones.
// ===========================================
//
// GLOBALS READ: anomaly_detected, historian_flatline_found, jump_server_confirmed,
//   jump_server_threat_intel_viewed, jump_server_isolated, sis_tamper_confirmed, esd_activated,
//   hydrogen_alarm, facility_evacuated, network_isolated, network_isolation_requested, nis_form_read,
//   bms_registers_saved (set by a scenario mapping when the register export was read before the ESD)
// GLOBALS WRITTEN: marcus_webb_contacted (first message, M2), shutdown_argument,
//   evidence_before_esd, cable_pull_agreed, network_isolation_authorised, isolation_scope,
//   nis_initial_choice, nis_notified, nis_briefed, en001_claim_assessed, marcus_airgap_view_heard
// GLOBALS READ: esd_held_by_helen (current_status)
// GLOBALS WRITTEN: esd_held_by_helen (cleared when the player argues for the hazard shutdown)
// GLOBALS READ (draft form): nis_report_done, nis_report_picked_what_jump_claim, nis_report_picked_unk_entry_stale, nis_report_picked_unk_safety_stale
// ===========================================

VAR anomaly_detected = false
VAR historian_flatline_found = false
VAR jump_server_confirmed = false
VAR jump_server_threat_intel_viewed = false
VAR jump_server_isolated = false
VAR sis_tamper_confirmed = false
VAR esd_activated = false
VAR hydrogen_alarm = false
VAR facility_evacuated = false
VAR bms_registers_saved = false
VAR network_isolated = false
VAR network_isolation_requested = false
VAR network_isolation_authorised = false
VAR priya_s_visible = false  // Synced scenario global (read only): Priya is on site (N4)
VAR marcus_webb_contacted = false
VAR cable_pull_agreed = false  // Synced scenario global: also set by the evacuation text mapping (P2)
VAR shutdown_argument = ""  // Synced scenario global, also set by Helen (last argument wins)
VAR evidence_before_esd = ""  // "save" (said they'd export the registers first) / "press"
VAR isolation_scope = ""
VAR nis_form_read = false
VAR nis_notified = false
VAR nis_initial_choice = ""
VAR esd_held_by_helen = false  // Synced scenario global (read only): Helen is holding the ESD on the player's word about the screen
VAR nis_deadline_missed = false  // Synced scenario global (read only): the notification clock ran out
VAR nis_briefed = false  // Synced scenario global: Marcus has explained the notification (Priya reads it)
VAR nis_report_done = false  // Synced scenario global (read only): the draft form was closed with Done
VAR nis_report_picked_what_jump_claim = false  // Synced (read only): the draft still names the jump server as the way in
VAR nis_report_picked_unk_entry_stale = false  // Synced (read only): marked the entry route unknown after finding it
VAR nis_report_picked_unk_safety_stale = false  // Synced (read only): marked the safety change unknown after confirming it
VAR en001_claim_assessed = false
VAR marcus_airgap_view_heard = false

// Local state
VAR marcus_called = false
VAR marcus_rdp_briefed = false
VAR global_marcus_rdp_briefed = false  // Synced: Marcus explained the session and the gap (Priya reads it)
VAR jump_server_asked = false  // Local: the "what am I looking for" answer has been given once
VAR topic_shutdown_argued = false
VAR topic_claim001_discussed = false
VAR topic_why_not_fixed = false
VAR topic_patch_view = false
VAR nis_draft_opened = false  // Local: the draft form has been launched once
VAR nis_decision_asked = false  // Local: the send/hold question has been put since the draft was done
// Slice 4: hub topics in priority order
LIST hub_item = safety, nis, rdp_or_scope, tom, lore_boundary, lore_patch, lore_jump

-> start


// ===========================================
// FIRST MESSAGE
// ===========================================

=== start ===
// SL2: the task tag sits inside the first-message block, so it no longer re-fires on every
// later call (the marcus_webb_contacted mapping completes it too; the validator wants the tag).
{ not marcus_called:
    #complete_task:call_marcus_initial
    ~ marcus_called = true
    ~ marcus_webb_contacted = true
    #set_global:marcus_webb_contacted:true
    Helen said you'd be in touch. Whitworth's on leave, so it's me and Helen this morning. What have you got?
    -> first_call
}
-> hub

=== first_call ===
+ { anomaly_detected and not facility_evacuated } [The dial at Rack A2 has hit fifty-one. The HMI says twenty-eight.]
    Fifty-one? On the dial?
    That dial isn't on any network. If it says fifty-one, something's feeding SCADA a story.
    -> first_call_next
+ { historian_flatline_found and not facility_evacuated } [The historian's been flat at twenty-eight since 23:12.]
    Seven hours without a flicker? That's no sensor fault. That's someone on our network.
    -> first_call_next
+ { facility_evacuated } [Hall 1's on fire. Helen got everyone out.]
    I've heard from Helen. The hall's the fire service's. Whoever did this is still on our network.
    -> first_call_next
+ { jump_server_confirmed and not facility_evacuated } [ENG-02 shows c.ellison on the jump server since 01:47.]
    -> rdp_session_confirmed
+ { esd_activated and not facility_evacuated and not anomaly_detected and not historian_flatline_found } [We've pressed the ESD on Hall 1 already.]
    Helen told me. Good, if it needed it. Now I want to know why it needed it.
    -> first_call_next
// D3-4: in a gas alarm nobody is sent to the dial (N1).
+ { hydrogen_alarm and not facility_evacuated and not anomaly_detected and not historian_flatline_found and not esd_activated } [Hall 1's in gas alarm. Nobody's read the dial yet.]
    Then leave the dial. Door station, now. We'll find the cause after.
    -> first_call_next
+ { not hydrogen_alarm and not facility_evacuated and not anomaly_detected and not historian_flatline_found and not esd_activated } [Nothing solid yet. Helen doesn't like the look of the screens.]
    Helen's gut has a better record than our monitoring. Get me something I can look at. The dial, the historian, anything.
    -> hub

=== first_call_next ===
// G1 (round 2): evidence reported in a gas alarm still puts the door station first. The
// gas-alarm first option already said it, and needs no dial or historian, so this is disjoint.
{ hydrogen_alarm and not esd_activated and not facility_evacuated and (anomaly_detected or historian_flatline_found):
    Hall 1's in gas alarm, though. Door station first, now. Then the rest.
}
{ esd_activated and not facility_evacuated and (anomaly_detected or historian_flatline_found):
    Helen says Hall 1's already off. Good.
}
{ not jump_server_confirmed:
    Get into the workshop and open the jump server log on ENG-02. The key's in the duty desk drawer.
}
{ not sis_tamper_confirmed:
    And look at the SIS panel while you're there. I want to know if anyone's touched the setpoints.
}
-> hub


// ===========================================
// HUB
// ===========================================

=== hub ===
// The draft is done and nothing is decided: the phone reopens straight on the send/hold question, once.
{ nis_decision_due():
    ~ nis_decision_asked = true
    -> nis_send_or_hold
}
// Slice 4: at most four choices a screen. "Where are we?" and "That's all for now." stay on this
// screen; the open topics are ranked (hub_item order is the priority, safety first). With two or
// fewer open topics they all show; with more, the first shows and "Something else." opens hub_more.
// The three hub knots take no parameters: a phone reopen re-runs the knot that owns the saved
// choices, and a knot argument would be lost there. Every temp below is recomputed on each run.
~ temp all = ranked_items()
~ temp cap = 2
{ LIST_COUNT(all) > 2:
    ~ cap = 1
}
~ temp shown = keep_first(all, cap)
+ { shown has safety and anomaly_detected and not esd_activated and not hydrogen_alarm and not topic_shutdown_argued } [I think Hall 1 should come off now.]
    -> shutdown_argument_scene
+ { shown has safety and anomaly_detected and not esd_activated and topic_shutdown_argued and evidence_before_esd == "" and not bms_registers_saved } [We're pressing the ESD now.]
    -> evidence_scene
+ { shown has nis and not nis_form_read } [About the NIS notification.]
    -> nis_scene
+ { shown has nis and nis_form_read and not nis_draft_opened and not nis_report_done } [About the NIS notification.]
    -> nis_draft
+ { shown has nis and nis_draft_opened and not nis_report_done } [Open the draft again.]
    -> nis_draft_again
+ { shown has nis and nis_report_done } [The draft's ready to go.]
    -> nis_send_or_hold
+ { shown has rdp_or_scope and jump_server_confirmed and not marcus_rdp_briefed } [{nis_notified:c.ellison on the jump server since 01:47. What now?|ENG-02 shows c.ellison on the jump server since 01:47.}]
    -> rdp_session_confirmed
+ { shown has rdp_or_scope and marcus_rdp_briefed and isolation_scope == "" } [How far do we cut them off?]
    -> isolation_scope_scene
+ { shown has tom } [Tom at CastleTech needs your sign-off to isolate.]
    -> tom_signoff
+ { shown has lore_boundary and not topic_claim001_discussed } [Has anyone ever written up that jump server?]
    -> claim_en001
+ { shown has lore_boundary and topic_claim001_discussed } [About that boundary again.]
    -> boundary_more
+ { shown has lore_patch } [Why was the SIS patch deferred?]
    -> sis_patch_view
+ { shown has lore_jump } [What am I looking for on the jump server?]
    -> jump_server_question
+ { LIST_COUNT(all) > 2 } [Something else.]
    -> hub_more
+ [Where are we?]
    -> current_status
+ [That's all for now.]
    // Round 2 (a): once it is contained and notified there is nothing to hurry back for.
    { network_isolated and nis_notified:
        Right. If Ofgem ring, I'll deal with them.
    - else:
        Don't be long.
    }
    #exit_conversation
    -> hub

// The next topics by rank (skipping the one on the main screen): up to three and "Back.", or two,
// "More." and "Back.".
=== hub_more ===
{ nis_decision_due():
    ~ nis_decision_asked = true
    -> nis_send_or_hold
}
~ temp rest = drop_first(ranked_items(), 1)
~ temp shown = rest
{ LIST_COUNT(rest) > 3:
    ~ shown = keep_first(rest, 2)
}
+ { shown has safety and anomaly_detected and not esd_activated and not hydrogen_alarm and not topic_shutdown_argued } [I think Hall 1 should come off now.]
    -> shutdown_argument_scene
+ { shown has safety and anomaly_detected and not esd_activated and topic_shutdown_argued and evidence_before_esd == "" and not bms_registers_saved } [We're pressing the ESD now.]
    -> evidence_scene
+ { shown has nis and not nis_form_read } [About the NIS notification.]
    -> nis_scene
+ { shown has nis and nis_form_read and not nis_draft_opened and not nis_report_done } [About the NIS notification.]
    -> nis_draft
+ { shown has nis and nis_draft_opened and not nis_report_done } [Open the draft again.]
    -> nis_draft_again
+ { shown has nis and nis_report_done } [The draft's ready to go.]
    -> nis_send_or_hold
+ { shown has rdp_or_scope and jump_server_confirmed and not marcus_rdp_briefed } [{nis_notified:c.ellison on the jump server since 01:47. What now?|ENG-02 shows c.ellison on the jump server since 01:47.}]
    -> rdp_session_confirmed
+ { shown has rdp_or_scope and marcus_rdp_briefed and isolation_scope == "" } [How far do we cut them off?]
    -> isolation_scope_scene
+ { shown has tom } [Tom at CastleTech needs your sign-off to isolate.]
    -> tom_signoff
+ { shown has lore_boundary and not topic_claim001_discussed } [Has anyone ever written up that jump server?]
    -> claim_en001
+ { shown has lore_boundary and topic_claim001_discussed } [About that boundary again.]
    -> boundary_more
+ { shown has lore_patch } [Why was the SIS patch deferred?]
    -> sis_patch_view
+ { shown has lore_jump } [What am I looking for on the jump server?]
    -> jump_server_question
+ { LIST_COUNT(rest) > 3 } [More.]
    -> hub_more2
+ [Back.]
    -> hub

// The remainder, capped at three (at most six topics can be open together, and keep_first guards it).
=== hub_more2 ===
{ nis_decision_due():
    ~ nis_decision_asked = true
    -> nis_send_or_hold
}
~ temp shown = keep_first(drop_first(ranked_items(), 3), 3)
+ { shown has safety and anomaly_detected and not esd_activated and not hydrogen_alarm and not topic_shutdown_argued } [I think Hall 1 should come off now.]
    -> shutdown_argument_scene
+ { shown has safety and anomaly_detected and not esd_activated and topic_shutdown_argued and evidence_before_esd == "" and not bms_registers_saved } [We're pressing the ESD now.]
    -> evidence_scene
+ { shown has nis and not nis_form_read } [About the NIS notification.]
    -> nis_scene
+ { shown has nis and nis_form_read and not nis_draft_opened and not nis_report_done } [About the NIS notification.]
    -> nis_draft
+ { shown has nis and nis_draft_opened and not nis_report_done } [Open the draft again.]
    -> nis_draft_again
+ { shown has nis and nis_report_done } [The draft's ready to go.]
    -> nis_send_or_hold
+ { shown has rdp_or_scope and jump_server_confirmed and not marcus_rdp_briefed } [{nis_notified:c.ellison on the jump server since 01:47. What now?|ENG-02 shows c.ellison on the jump server since 01:47.}]
    -> rdp_session_confirmed
+ { shown has rdp_or_scope and marcus_rdp_briefed and isolation_scope == "" } [How far do we cut them off?]
    -> isolation_scope_scene
+ { shown has tom } [Tom at CastleTech needs your sign-off to isolate.]
    -> tom_signoff
+ { shown has lore_boundary and not topic_claim001_discussed } [Has anyone ever written up that jump server?]
    -> claim_en001
+ { shown has lore_boundary and topic_claim001_discussed } [About that boundary again.]
    -> boundary_more
+ { shown has lore_patch } [Why was the SIS patch deferred?]
    -> sis_patch_view
+ { shown has lore_jump } [What am I looking for on the jump server?]
    -> jump_server_question
+ [Back.]
    -> hub

// MJ1: sticky, but no sign-off on no evidence at all. It signs once there is some.
=== tom_signoff ===
{ not (anomaly_detected or historian_flatline_found or jump_server_confirmed or sis_tamper_confirmed or facility_evacuated):
    Isolate on what? I'm not cutting the enterprise side off on a hunch.
    { hydrogen_alarm:
        Get me the historian or the jump server log, then I'll sign it.
    - else:
        Get me the dial, the historian or the jump server log, then I'll sign it.
    }
    -> hub
}
~ network_isolation_authorised = true
#set_global:network_isolation_authorised:true
Signed off. Message Tom. He'll ring me to check, and I'll confirm.
-> hub

=== jump_server_question ===
{ not jump_server_asked:
    ~ jump_server_asked = true
    Anyone on it who shouldn't be. Look at who, when, and where from. Flag it on ENG-02, then tell me.
- else:
    Same as before, an account that shouldn't be there. Flag it on ENG-02, then tell me.
}
-> hub

// ---- Ranking helpers (hub_item order is the priority; the list is declared with the VARs) ----

// Every topic that is open now, from the same gates the old single hub used.
=== function ranked_items() ===
~ temp l = ()
{ anomaly_detected and not esd_activated and ((not hydrogen_alarm and not topic_shutdown_argued) or (topic_shutdown_argued and evidence_before_esd == "" and not bms_registers_saved)):
    ~ l += safety
}
// SL3/MF1: open once the team knows of the incident by any route, not only the historian.
// Same sources as the scenario's incident_aware global (the NIS clock); marcus_rdp_briefed
// implies jump_server_confirmed.
{ (historian_flatline_found or jump_server_confirmed or sis_tamper_confirmed or facility_evacuated or network_isolated or marcus_rdp_briefed) and not nis_notified:
    ~ l += nis
}
{ (jump_server_confirmed and not marcus_rdp_briefed) or (marcus_rdp_briefed and isolation_scope == ""):
    ~ l += rdp_or_scope
}
{ network_isolation_requested and not network_isolation_authorised:
    ~ l += tom
}
{ marcus_webb_contacted and (not topic_claim001_discussed or not (topic_why_not_fixed and marcus_airgap_view_heard)):
    ~ l += lore_boundary
}
{ sis_tamper_confirmed and not topic_patch_view:
    ~ l += lore_patch
}
{ marcus_webb_contacted and not jump_server_confirmed:
    ~ l += lore_jump
}
~ return l

// The draft is done, the question has not been put, nothing is decided, and no safety item is open.
=== function nis_decision_due() ===
~ temp open = ranked_items()
~ return nis_report_done and not nis_decision_asked and nis_initial_choice == "" and not nis_notified and not (open has safety)

// The list without its n highest-priority items.
=== function drop_first(l, n) ===
{ n > 0 and LIST_COUNT(l) > 0:
    ~ return drop_first(l - LIST_MIN(l), n - 1)
}
~ return l

// The list cut down to its n highest-priority items.
=== function keep_first(l, n) ===
{ LIST_COUNT(l) > n:
    ~ return keep_first(l - LIST_MAX(l), n)
}
~ return l


// ===========================================
// DECISION: SHUT DOWN ON THE HAZARD, OR LOGS FIRST? (MAR-1, R1)
// Marcus's arguable view. The player can win the argument.
// ===========================================

=== shutdown_argument_scene ===
~ topic_shutdown_argued = true
// He has already told the player to press it (rdp_session_confirmed), so there's nothing left to argue.
{ marcus_rdp_briefed:
    ~ shutdown_argument = "hazard"
    #set_global:shutdown_argument:hazard
    ~ esd_held_by_helen = false
    #set_global:esd_held_by_helen:false
    Agreed. Don't wait on me.
    -> evidence_scene
}
{ shutdown_argument == "hazard":
    Helen says you want Hall 1 off on the dial alone.
}
{
- historian_flatline_found:
    The screen's no use to us, but that doesn't prove the dial. If it's wrong, we lose half the site and pay penalties for nothing.
- jump_server_confirmed:
    An intruder on the jump server doesn't prove the dial's right. If it's a fault, we lose half the site and pay penalties for nothing.
- else:
    I'd want the jump server logs before we drop half the site. If it's a sensor fault, we've paid penalties for nothing.
}
+ [The dial says fifty-one. Shut down on the hazard, find the cause later.]
    ~ shutdown_argument = "hazard"
    #set_global:shutdown_argument:hazard
    // Arguing for the shutdown ends Helen's hold, whichever of us hears it first.
    ~ esd_held_by_helen = false
    #set_global:esd_held_by_helen:false
    Fair. You're right. A sensor fault doesn't put twenty-three degrees on a mechanical dial.
    -> evidence_scene
+ { jump_server_confirmed } [Understood. Give me a few more minutes.]
    ~ shutdown_argument = "evidence"
    #set_global:shutdown_argument:evidence
    Then be quick. Every minute you're checking, those cells get hotter.
    -> hub
+ { not jump_server_confirmed } [Understood. I'll get you the logs first.]
    ~ shutdown_argument = "evidence"
    #set_global:shutdown_argument:evidence
    Then be quick. Every minute you're in that workshop, those cells get hotter.
    -> hub


// ===========================================
// DECISION: EVIDENCE BEFORE THE ESD? (R2; sets up sis03's forensic exhibit)
// ===========================================

=== evidence_scene ===
{ bms_registers_saved:
    You've saved the BMS register table already? Good. Then press it. Don't wait on me.
    -> hub
}
One thing before you press it. The ESD makes the BMS run its shutdown routine. That overwrites whatever they've written into its registers.
The historian only has what the screen showed. Got ten seconds? Export the BMS register table on OPS-01 first. If not, press it anyway.
{ hydrogen_alarm:
    With the gas up, only if you're already at OPS-01.
}
+ [I'll save the registers, then press it.]
    ~ evidence_before_esd = "save"
    #set_global:evidence_before_esd:save
    That keeps a record of what they wrote. It costs ten seconds with the cells climbing. The export's on OPS-01, by the live status.
    -> hub
+ [No. We press it now.]
    ~ evidence_before_esd = "press"
    #set_global:evidence_before_esd:press
    That takes the hall off charge ten seconds sooner. We lose the record of what they wrote, so forensics work from the historian.
    -> hub


// ===========================================
// THE SESSION (F3): who, how, and what next
// ===========================================

=== rdp_session_confirmed ===
~ marcus_rdp_briefed = true
#set_global:global_marcus_rdp_briefed:true
// Playtest route 1: after the notification has gone, the session isn't news to him.
{ nis_notified:
    Ellison's account. Dormant for fourteen months. Fosse Controls, the lot who commissioned the grid upgrade.
- else:
    Ellison? That account's been dormant for fourteen months. Fosse Controls, the lot who commissioned the grid upgrade.
}
We locked his domain account when he left. Nobody checked the jump server's own local accounts.
{ jump_server_threat_intel_viewed:
    And from ALB-SRV-02. That's a print server. Nobody logs in from a print server.
}
{ historian_flatline_found:
    The historian went flat at 23:12, before he logged in. So there's a second way in. The historian's proxy needs no RDP.
- else:
    I've had a look at the historian from here. It's been flat since 23:12, before he logged in.
    So there's a second way in. The historian's proxy needs no RDP.
}
{ not esd_activated:
    If the ESD's not in, get it in. Don't wait on me.
}
// Round 2 (b): a pull he hadn't agreed already drew his "Who pulled...?" text; don't scold twice.
{ jump_server_isolated:
    { cable_pull_agreed:
        And the jump server cable's out. Good.
    - else:
        The jump server cable's already out, I know.
    }
- else:
    Pull the jump server's network cable. JS-SCADA-LAN, right-hand panel. The physical cable, mind. A firewall rule won't do.
    ~ cable_pull_agreed = true
    #set_global:cable_pull_agreed:true
}
// P6 (round 1b): out of order, CastleTech may already have acted on his sign-off.
{ network_isolated:
    And CastleTech have the enterprise side shut already. Good.
- else:
    Then message Tom at CastleTech for the enterprise side. I'll tell him it's coming from me.
}
~ network_isolation_authorised = true
#set_global:network_isolation_authorised:true
// N4 (round 2): after the evacuation Priya from the NCSC is already on site.
{ priya_s_visible:
    The NCSC are with you already. Priya. Use her.
- else:
    I'm ringing the NCSC too. They'll send someone to help.
}
-> hub


// ===========================================
// DECISION: HOW FAR TO ISOLATE (MAR-2, R5, CLAIM-EN-010)
// ===========================================

=== isolation_scope_scene ===
The cable stops the RDP session. It doesn't stop the historian. That's dual-homed, and I've seen Modbus from it I can't explain.
Cut the historian's enterprise leg and we lose the dispatch feed and NESO reporting. Ops fly blind for a day.
Shut SCADA down and Hall 2 runs on local BMS only. Somebody walks it every hour with a gas monitor.
+ [Cut the historian's enterprise leg too. We can live without the feed.]
    ~ isolation_scope = "historian"
    #set_global:isolation_scope:historian
    That closes their second way in. Ops lose the dispatch feed and work NESO by phone for a day.
    {network_isolated: I'll ring Tom and get him to add it.|I'll tell Tom it's in scope.}
    -> hub
+ [Leave the historian. Watch it, and cut it if it moves.]
    ~ isolation_scope = "watch"
    #set_global:isolation_scope:watch
    That keeps the dispatch feed and NESO reporting. If it's their second way in, we'll see it late.
    {network_isolated: I'll ask Tom to flag any traffic off it.|I'll tell Tom to watch it.}
    -> hub
+ [Shut SCADA down. Hall 2 gets manual rounds.]
    ~ isolation_scope = "scada"
    #set_global:isolation_scope:scada
    That stops them using SCADA at all. The price is someone in Hall 2 every hour with a gas monitor. I'll ring the shift in.
    -> hub
+ [Let me think.]
    Not too long. {esd_activated: They're still in our network.|Those cells won't wait.}
    -> hub


// ===========================================
// DECISION: THE INITIAL NIS NOTIFICATION (MAR-3, REG-1, decision 5)
// ===========================================

=== nis_scene ===
{ not nis_briefed:
    ~ nis_briefed = true
    #set_global:nis_briefed:true
    We're a designated OES, so it goes to the competent authority. Ofgem, jointly with DESNZ. The NCSC get told alongside.
    { nis_deadline_missed:
        Without undue delay, seventy-two hours at the outside, from when we became aware. We're past that, so every hour counts against us now.
    - else:
        Without undue delay, seventy-two hours at the outside, from when we became aware. For us, that's this morning.
    }
    The form's on the clipboard by the workshop door. Read it, then message me.
- else:
    Clipboard by the workshop door. Read it first, then message me.
}
-> hub

=== nis_draft ===
// Reading the clipboard first skips nis_scene, so he counts as briefed here too (Priya reads nis_briefed).
~ nis_briefed = true
#set_global:nis_briefed:true
I've started the draft. Fix what's wrong, and say what we don't know yet.
~ nis_draft_opened = true
#trigger_minigame:exercise-station exerciseId=nis_initial setGlobalPrefix=nis_report_
-> hub

=== nis_draft_again ===
Back to my draft. I didn't keep your earlier changes.
#trigger_minigame:exercise-station exerciseId=nis_initial setGlobalPrefix=nis_report_
-> hub

=== nis_send_or_hold ===
{ nis_initial_choice == "wait":
    Send it now?
- else:
    Before I sign it. Do we send what we've got, or wait till we know more?
}
+ [Send it now, as an initial report.]
    -> nis_send
+ { nis_initial_choice != "wait" } [Hold it until we know how far they got.]
    ~ nis_initial_choice = "wait"
    #set_global:nis_initial_choice:wait
    Getting it right matters, fair. But the clock runs from when we knew, not from when we're sure.
    It's your call. I won't sign what you don't stand behind.
    ++ [Fine. Send what we know.]
        -> nis_send
    ++ [No. We wait.]
        Then I'll hold it. Ofgem will still ask when we became aware.
        -> hub
+ { nis_initial_choice == "wait" } [Not yet. Still holding.]
    Your call. Say the word.
    -> hub
+ { nis_initial_choice != "wait" } [Not yet. Something else first.]
    Fine. Say the word when you're ready.
    -> hub

=== nis_send ===
{ nis_initial_choice == "":
    ~ nis_initial_choice = "now"
    #set_global:nis_initial_choice:now
}
~ nis_notified = true
#set_global:nis_notified:true
#complete_task:complete_nis_form
Sent. Ofgem have it, NCSC copied. We update it as we learn more.
{ nis_report_picked_what_jump_claim and not jump_server_confirmed:
    It names the jump server as the way in, and we haven't checked ENG-02. That will need correcting.
}
{ nis_deadline_missed:
    We sat on that longer than we should have, and Ofgem will ask why.
- else:
    No undue delay, and well inside the seventy-two hours.
}
{
- hydrogen_alarm:
    The fire service already know. I'll ring HSE.
- esd_activated:
    The ESD went in, so I'll ring HSE about the dangerous occurrence.
- anomaly_detected:
    That dial's a real hazard in the hall, so I'll ring HSE now.
- else:
    No gas alarm or ESD yet, so HSE can wait.
}
I'll ring the grid operator, NESO. The overnight charging made our local feeder's frequency wander briefly.
They hear about that under the grid contract, separately from the NIS notice.
-> hub


// ===========================================
// THE BOUNDARY (CLAIM-EN-001, R4, L4)
// ===========================================

=== claim_en001 ===
~ topic_claim001_discussed = true
~ en001_claim_assessed = true
#set_global:en001_claim_assessed:true
I have. Twice. Quarterly risk reports. Both times the board noted it and moved on.
The jump server was meant to be one-way. Two-way RDP for commissioning, never reverted. The historian on both networks, same story.
There's meant to be a DMZ between level four and level three. There is one. It just lets RDP through both ways.
-> boundary_more

=== boundary_more ===
+ { not topic_why_not_fixed } [Why wasn't it fixed?]
    ~ topic_why_not_fixed = true
    Cost and downtime. Fixing the jump server means SCADA down for a weekend. Nobody wanted to sign that.
    I've seen it at every site I've worked. Nobody gets thanked for closing a link that still works.
    -> boundary_more
+ { not marcus_airgap_view_heard } [What should the safety system's network look like?]
    ~ marcus_airgap_view_heard = true
    #set_global:marcus_airgap_view_heard:true
    Honestly? Nothing. Air-gap the SIS. If it's not plugged in, they can't reach it.
    Every time we've connected something for convenience, it's come back to bite us.
    -> boundary_more
+ [Thanks.]
    -> hub


// ===========================================
// THE PATCH (his part in it)
// ===========================================

=== sis_patch_view ===
~ topic_patch_view = true
Patching meant eight weeks with no automatic trip, and a hundred and eighty grand. I wrote the deferral up in September 2024.
The control we accepted was SOC monitoring. The contract excluded OT, so it never existed.
That's partly on me. I wrote it down and didn't push.
A risk accepted with a control that isn't there? That's risk pretence.
-> hub


// ===========================================
// STATUS
// ===========================================

=== current_status ===
{
- not esd_activated and esd_held_by_helen and shutdown_argument != "hazard" and not historian_flatline_found and not hydrogen_alarm and not facility_evacuated:
    Helen's holding the ESD on your call. Get the evidence, one way or the other. If the screen's wrong, the hall's still on charge.
- hydrogen_alarm and not esd_activated and not facility_evacuated:
    Hall 1's in gas alarm. Door station, now. Never mind the dial.
// P2 (round 1b): whenever Marcus says "cable", that is his go-ahead (cable_pull_agreed), so
// the pull isn't later called "before telling Marcus".
- facility_evacuated and not network_isolated:
    { jump_server_isolated:
        Hall 1's gone and everyone's out. Now get them off our network. Tom, for the enterprise side.
    - else:
        ~ cable_pull_agreed = true
        #set_global:cable_pull_agreed:true
        Hall 1's gone and everyone's out. Now get them off our network. Cable, then Tom.
    }
- facility_evacuated and not jump_server_isolated:
    ~ cable_pull_agreed = true
    #set_global:cable_pull_agreed:true
    Hall 1's gone and everyone's out. CastleTech's side is shut, but the jump server cable's still in. Pull it.
    { not nis_notified:
        And the notification's still to go. Message me when you're ready to send.
    }
// N4 (round 2): "off our network" overclaimed while the historian stays connected.
- facility_evacuated and not nis_notified:
    Hall 1's gone and everyone's out, and the enterprise side's cut off. Now the notification.
- facility_evacuated:
    Hall 1's gone, but everyone's out and it's reported. The NCSC are with you. Talk to them.
- not anomaly_detected and not esd_activated and not hydrogen_alarm and not historian_flatline_found and not jump_server_confirmed and not sis_tamper_confirmed:
    Nothing to go on yet. Get Helen's dial read.
- not anomaly_detected and not esd_activated and not hydrogen_alarm and not historian_flatline_found:
    Somebody's been in our control network. Now get Helen's dial read, so we know what the hall's really doing.
- not esd_activated and shutdown_argument == "evidence" and not jump_server_confirmed:
    Logs first, you said. Be quick about it.
- not esd_activated and shutdown_argument == "hazard":
    You said shut down. Hall 1's still on charge.
- not jump_server_confirmed:
    I want to know who's on that jump server. ENG-02, in the workshop.
- not sis_tamper_confirmed:
    Now the SIS panel. Check it against the certified setpoints in the cabinet.
- not esd_activated:
    Hall 1's still on charge. What are we waiting for?
- not network_isolated:
    { jump_server_isolated:
        Hall's safe. Now get the attackers out. Tom, for the enterprise side.
    - else:
        ~ cable_pull_agreed = true
        #set_global:cable_pull_agreed:true
        Hall's safe. Now get the attackers out. Cable, then Tom.
    }
// The cable is still in: nothing is contained yet, whatever CastleTech have shut.
- not jump_server_isolated:
    ~ cable_pull_agreed = true
    #set_global:cable_pull_agreed:true
    CastleTech's side is shut, but the jump server cable's still in. Pull it.
    { not nis_notified:
        And the notification's still to go. Message me when you're ready to send.
    }
- not nis_notified and nis_initial_choice == "wait":
    Contained. You're holding the notification. Say when.
- not nis_notified and nis_form_read:
    Contained. Now the notification. Message me when you're ready to send.
- not nis_notified:
    Contained. Now the notification. Read the form and message me.
- else:
    Contained and notified. Priya from the NCSC is with you. Go through it with her.
}
{ esd_activated and network_isolated and jump_server_isolated and isolation_scope == "watch" and not facility_evacuated:
    Helen's calling it contained. With the historian still connected, I'd call it watched.
}
// N4: no scope chosen leaves the historian connected by default; say so once isolated.
{ network_isolated and isolation_scope == "" and marcus_rdp_briefed:
    The historian's still connected, mind. We never decided on it.
}
-> hub
