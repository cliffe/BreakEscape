// ===========================================
// NPC: Helen Marsh (SCADA engineer, Albion Energy Storage). Voiced; East Midlands accent.
// Scenario: sis02 Albion Battery Hall (Saturday 21 March 2026)
// Role: briefing; asks the questions and reacts afterwards (HEL-1), the facts stay in the rooms.
//   Decision scenes: the dial or the screen (gauge_verdict), shut down now (shutdown_argument).
//   Her view on the patch: eight weeks without the automatic trip is its own risk (HEL-6).
//   evacuation_scene: the one cutscene for facility_evacuated (hydrogen at 2.0% by volume).
// ===========================================
//
// GLOBALS READ: anomaly_detected, historian_flatline_found, jump_server_confirmed,
//   sis_tamper_confirmed, esd_activated, hydrogen_alarm, facility_evacuated, network_isolated,
//   nis_notified, nis_form_read, nis_initial_choice, priya_s_visible, battery_hall_badge_collected, esd_before_dial,
//   marcus_webb_contacted, esd_held_by_helen
// GLOBALS WRITTEN: helen_briefed, esd_held_by_helen (the hold), gauge_verdict, shutdown_argument, helen_patch_view_heard;
//   esd_activated and priya_s_visible in evacuation_scene
// ===========================================

VAR anomaly_detected = false
VAR historian_flatline_found = false
VAR jump_server_confirmed = false
VAR sis_tamper_confirmed = false
VAR esd_activated = false  // Synced scenario global: set in evacuation_scene and by the SL4 mapping
VAR jump_server_isolated = false
VAR hydrogen_alarm = false
VAR facility_evacuated = false
VAR network_isolated = false
VAR nis_notified = false
VAR nis_form_read = false
VAR nis_initial_choice = ""
VAR marcus_webb_contacted = false
VAR priya_s_visible = false  // Synced scenario global: set here at the end of evacuation_scene
VAR battery_hall_badge_collected = false
VAR helen_briefed = false
VAR gauge_verdict = ""
VAR helen_gauge_asked = false  // Synced scenario global: Helen has put the dial-or-screen question in person (stops the radio asking it again)
VAR shutdown_argument = ""  // Synced scenario global, also set by Marcus (last argument wins)
VAR helen_patch_view_heard = false
VAR esd_before_dial = false  // Synced scenario global (read only): the ESD went in before the dial was read
VAR esd_held_by_helen = false  // Synced scenario global: Helen is holding the ESD on the player's word about the screen (no station is locked)

// Local state
VAR topic_dial_asked = false
VAR topic_historian_done = false
VAR topic_esd_explained = false
VAR topic_esd_cost = false
VAR topic_esd_reset = false
VAR topic_sis_explained = false
VAR topic_sis_port = false
VAR topic_sis_log = false
VAR topic_patch_discussed = false
VAR topic_h2_asked = false
VAR h2_detector_explained = false  // Local: why the alarm went at 1% with the SIS set to 3.8% (information_pack.md:795)
// Re-entry line on reopen, skipped once after an exit (m03 hub_quiet pattern)
VAR hub_quiet = false
// The first hub opening after the briefing is a first-meeting line; "What else" is for return visits
VAR helen_hub_seen = false

// Root divert: a variables-only restore continues from the root.
-> start


// ===========================================
// OPENING CUTSCENE (timedConversation on game_loaded)
// ===========================================

=== arrival_briefing ===
// Opens on the site exterior with the narrator alone (m01/m02 pattern), cuts
// inside Hall 1 for the second line, then cuts to the control room, where Helen
// is: Background[room] shows the room's chatBackground.
Background[assets/backgrounds/albion_energy.png]:
Narrator[none]: Albion Energy Storage, on the Trent near Newark. Saturday, half past six.
Background[assets/backgrounds/albion_battery_hall.png]:
Narrator: Two battery halls holding two hundred megawatt-hours of lithium-ion cells, charging off the grid overnight while the county sleeps.
Narrator: The site's SCADA engineer got in at quarter past six. She hasn't taken her eyes off the control room screens since.
Background[room]:
Helen Marsh: Morning. Helen Marsh, SCADA. You're the lot booked for the seven o'clock window on the grid PLC?
Helen Marsh: Before anybody touches that, I want a look in Hall 1. Every reading on that screen's normal. Too normal for a night on charge.
Helen Marsh: Jay was on nights. His handover says "uneventful". He's not wrong. Look at that screen. Nothing moved all night.
Helen Marsh: That's what bothers me. On a charge cycle, something always moves.
{ not battery_hall_badge_collected:
    #give_item:keycard
    Helen Marsh: Here's my hall badge. North door. There's an old dial gauge at Rack A2, on no network at all. Tell me what it says.
}
Helen Marsh: I'm staying on this desk while that screen's telling us fairy stories. Read the dial and come straight back.
~ helen_briefed = true
#set_global:helen_briefed:true
#complete_task:talk_to_helen
~ hub_quiet = true
#exit_conversation
-> hub


// ===========================================
// DEFAULT ENTRY
// ===========================================

=== start ===
#complete_task:talk_to_helen
{ not helen_briefed:
    Helen Marsh: There you are. Helen Marsh, SCADA. Every reading on that screen's normal, and I don't believe a word of it.
    { not battery_hall_badge_collected:
        #give_item:keycard
        Helen Marsh: Here's my hall badge. North door. Read the dial gauge at Rack A2 and tell me what it says.
    }
    ~ helen_briefed = true
    #set_global:helen_briefed:true
    ~ hub_quiet = true
}
-> hub


// ===========================================
// HUB
// ===========================================

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { helen_hub_seen:
        Helen Marsh: {&What else, duck?|Anything else?|Right. What else?}
    - else:
        ~ helen_hub_seen = true
        Helen Marsh: Go on, then. What do you want to know?
    }
}
// N1: never send anyone into the hall once it's in gas alarm.
+ { not anomaly_detected and not topic_dial_asked and not hydrogen_alarm } [What am I looking for in the hall?]
    ~ topic_dial_asked = true
    Helen Marsh: The dial gauge at Rack A2. It's old, it's mechanical, and nothing on any network can touch it.
    Helen Marsh: On a charge like last night's, that rack sits about thirty. Tell me what it says. Touch nothing else.
    -> hub
// M3: once the hall has burned, nobody asks about the dial as if it were live. D3-2: nor once
// the gas is up (facility_evacuated implies hydrogen_alarm). P7 (round 1b): nor once the ESD went
// in before the dial was read: the hall is already off, so "bet the hall on" no longer fits.
+ { anomaly_detected and gauge_verdict == "" and not hydrogen_alarm and not esd_before_dial } [That dial in the hall. Which do we believe?]
    -> gauge_decision
+ { anomaly_detected and gauge_verdict != "" and not historian_flatline_found and not facility_evacuated } [About that dial again.]
    Helen Marsh: You've told me what you think. Now let's see the historian.
    -> hub
// D3-2: no "five minutes with the historian" once the gas alarm is up.
+ { anomaly_detected and not esd_activated and not hydrogen_alarm and shutdown_argument == "" } [Should we shut Hall 1 down now?]
    -> shutdown_decision
+ { anomaly_detected and not esd_activated and shutdown_argument != "" } [About shutting down.]
    Helen Marsh: You know where the stations are. By the hall door, or on my console.
    -> hub
+ { historian_flatline_found and not topic_historian_done } [The historian's flat. What does that tell you?]
    -> historian_anomaly
+ { not topic_esd_explained } [Tell me about the emergency shutdown.]
    -> esd_explanation
+ { topic_esd_explained and not (topic_esd_cost and topic_esd_reset) } [More about the ESD.]
    -> esd_more
+ { sis_tamper_confirmed and not topic_sis_explained } [The SIS trip's at eighty-five. What does that mean?]
    -> sis_compromise
+ { sis_tamper_confirmed and topic_sis_explained and not (topic_sis_port and topic_sis_log) } [More about the SIS.]
    -> sis_more
+ { sis_tamper_confirmed and not topic_patch_discussed } [Why wasn't the SIS patched?]
    -> patch_situation
+ { hydrogen_alarm and not topic_h2_asked } [The hydrogen alarm. How bad is it?]
    -> hydrogen_alarm_response
+ [What next?]
    -> next_steps
+ [I'll get on.]
    Helen Marsh: {&Shout if you need me.|I'm not going anywhere.}
    ~ hub_quiet = true
    #exit_conversation
    -> hub


// ===========================================
// DECISION: THE DIAL OR THE SCREEN (HEL-1, pack decision 3)
// ===========================================

=== gauge_decision ===
~ helen_gauge_asked = true
#set_global:helen_gauge_asked:true
// R2-2 (round 2): once the ESD is in, the question is which reading they went on.
Helen Marsh: Fifty-one on the dial. Twenty-eight on my screen. {esd_activated: The ESD's in, but one of them was lying to us. Which did you go on?|One of them's lying to us. Which would you bet the hall on?}
+ [The screen. It's calibrated and logged, and an old dial can stick.]
    ~ gauge_verdict = "screen"
    #set_global:gauge_verdict:screen
    { not esd_activated and not hydrogen_alarm and not historian_flatline_found and shutdown_argument != "hazard":
        ~ esd_held_by_helen = true
        #set_global:esd_held_by_helen:true
        Helen Marsh: You're the response team. I'll hold the ESD on your word.
        Helen Marsh: If you're wrong, the first we'll know is the gas alarm in Hall 1, and by then there's almost no margin left.
        Helen Marsh: Look at the historian. If my numbers haven't moved, I want to know.
    - else:
        Helen Marsh: Dials stick. They don't climb twenty-three degrees by themselves, though.
        { historian_flatline_found:
            Helen Marsh: And you've seen the historian. My numbers haven't moved since last night.
        - else:
            Helen Marsh: Have a look at the historian. See if my numbers have moved at all.
        }
    }
    -> hub
+ [The dial. It's mechanical, and no network can touch what it reads.]
    ~ gauge_verdict = "dial"
    #set_global:gauge_verdict:dial
    Helen Marsh: That's my bet. A dial can stick, but it doesn't climb to fifty-one on its own.
    -> hub
+ { not historian_flatline_found } [{esd_activated:Neither. The ESD was a precaution, and the historian will show which one drifted.|Neither yet. The historian will show which one has drifted.}]
    ~ gauge_verdict = "historian"
    #set_global:gauge_verdict:historian
    Helen Marsh: {esd_activated: Fair enough. It's off charge, so take your time.|Fair enough. Be quick, mind. If the dial's right, every minute counts.}
    -> hub
+ { not esd_activated } [Let me think about it.]
    Helen Marsh: Don't think too long.
    -> hub


// ===========================================
// DECISION: SHUT DOWN NOW? (HEL-5, R1; Marcus argues the other side, MAR-1)
// ===========================================

=== shutdown_decision ===
Helen Marsh: If I'm wrong, that's half the site off the grid and a penalty every hour. If I'm right and we wait, we lose the hall.
+ [Then press it. The dial is enough.]
    ~ shutdown_argument = "hazard"
    #set_global:shutdown_argument:hazard
    // The hold ends when the player argues for shutting down: she never says "Press it" while holding.
    ~ esd_held_by_helen = false
    #set_global:esd_held_by_helen:false
    Helen Marsh: Agreed. The station on my console's right here. Press it, and I'll tell Marcus.
    -> hub
+ { not historian_flatline_found } [Give me five minutes with the historian first.]
    ~ shutdown_argument = "evidence"
    #set_global:shutdown_argument:evidence
    Helen Marsh: Five. Not six.
    -> hub
+ [Not sure yet.]
    Helen Marsh: Nor am I. That's the trouble.
    -> hub


// ===========================================
// HISTORIAN
// ===========================================

=== historian_anomaly ===
~ topic_historian_done = true
Helen Marsh: Since twelve minutes past eleven last night, exactly twenty-eight point nought. Not a flicker.
Helen Marsh: Real sensors wobble. That's somebody writing a number and holding it there. Over seven hours of it.
{ gauge_verdict == "screen":
    Helen Marsh: So that's the screen you backed. It's been making it up since before midnight.
}
Helen Marsh: Marcus needs this. He's OT security, and he's been on about that boundary for eighteen months.
-> hub


// ===========================================
// ESD (HEL-2): one knot, ending on the claim's evidence
// ===========================================

=== esd_explanation ===
~ topic_esd_explained = true
Helen Marsh: It's a relay and a pair of contactors. Press it and the A racks drop off charge. No software gets a vote.
Helen Marsh: That's only true if the wiring's still as drawn. We prove it every year with everything digital switched off.
Helen Marsh: Last test was October. Signed off. It's the one thing in here I'd stake my name on.
{ hydrogen_alarm:
    Helen Marsh: Use the station by the hall door or the one on my console, not the one inside. Stay out while that alarm's on. You don't need to ask.
- else:
    Helen Marsh: There's a station by the hall door, one on my console and one inside. Anybody can press one. Nobody needs to ask.
}
-> esd_more

=== esd_more ===
// P7: the player's question follows whether the ESD is already in (Helen's answer fits both).
+ { not topic_esd_cost } [What {esd_activated:has|does} pressing it cost us?]
    ~ topic_esd_cost = true
    Helen Marsh: Half the site. Fifty megawatts off the grid, and a penalty for every hour we can't deliver.
    Helen Marsh: Against a hall fire, that's cheap. It doesn't feel cheap at six in the morning.
    -> esd_more
+ { not topic_esd_reset } [Can it be undone?]
    ~ topic_esd_reset = true
    Helen Marsh: Twist the button to release it, then a reset at the hall panel. Somebody has to walk up and do it on purpose.
    -> esd_more
+ [Right.]
    -> hub


// ===========================================
// SIS (after the player has confirmed the change)
// ===========================================

=== sis_compromise ===
~ topic_sis_explained = true
Helen Marsh: Eighty-five. It was certified at fifty-five. And the hydrogen alarm's at three point eight per cent, not one.
// The SIS alarm was moved to 3.8%; the hall's own detector is separate and still at 1.0%
// (information_pack.md:769, 795). Said with the 3.8% figure, whether or not it has sounded.
{ not h2_detector_explained:
    ~ h2_detector_explained = true
    { hydrogen_alarm:
        Helen Marsh: The gas alarm you heard is the hall's own detector. It's separate from the safety system, and it's still set at one per cent.
    - else:
        Helen Marsh: That's the safety system's alarm. The hall's own gas detector is separate, and it's still set at one per cent.
    }
}
Helen Marsh: We trip at fifty-five, well short of eighty, where cells can start heating themselves. At eighty-five, it trips too late.
{
- facility_evacuated:
    Helen Marsh: So nothing automatic was going to save that hall. Only the ESD could, and it went in too late.
- esd_activated:
    Helen Marsh: So nothing automatic was going to save that hall. It took the ESD.
- else:
    Helen Marsh: So nothing automatic will act in time to save that hall. It's the ESD or nowt.
}
-> sis_more

=== sis_more ===
+ { not topic_sis_port } [How did they get in to change it?]
    ~ topic_sis_port = true
    Helen Marsh: The engineering port's on the SCADA network. Went on for commissioning. Never came off.
    Helen Marsh: There's a key on the safety controller. It's meant to sit in run. I'd bet you it's in program.
    -> sis_more
+ { not topic_sis_log } [How do we know it was three twenty-two?]
    ~ topic_sis_log = true
    Helen Marsh: The safety controller keeps no log of changes. We only know three twenty-two because the engineering workstation kept its own history.
    -> sis_more
+ [Back to it.]
    -> hub


// ===========================================
// PATCH (HEL-6): the safety side of the patch, as Helen's view
// ===========================================

=== patch_situation ===
~ topic_patch_discussed = true
~ helen_patch_view_heard = true
#set_global:helen_patch_view_heard:true
Helen Marsh: Patching meant eight weeks without the automatic trip. Rounds every four hours, gas monitors on our belts, no fast charging.
Helen Marsh: I'd have been walking those rounds at three in the morning. I'm not sure I'd have said yes either.
Helen Marsh: Mr Whitworth signed the deferral. It was due a review last March. Nobody did one.
+ [Why eight weeks?]
    Helen Marsh: Any change to that controller goes through our modification procedure. Impact analysis, retest, sign-off. That's the eight weeks and the hundred and eighty grand.
    -> hub
+ [Fair enough.]
    -> hub


// ===========================================
// HYDROGEN (S1, S2): per cent by volume; stay out
// ===========================================

=== hydrogen_alarm_response ===
~ topic_h2_asked = true
{ facility_evacuated:
    Helen Marsh: It went past two per cent and it's alight. Hall 1's the fire service's now. Nobody goes back in.
    -> hub
}
Helen Marsh: Hydrogen's at one per cent of the air in there. It burns at four. That's cells venting.
{ sis_tamper_confirmed and not h2_detector_explained:
    ~ h2_detector_explained = true
    Helen Marsh: That alarm's the hall's own gas detector. It's separate from the safety system, and it's still set at one per cent.
}
Helen Marsh: At two per cent we evacuate. Nobody goes into that hall now. Fire service are on their way.
{ not esd_activated:
    Helen Marsh: Use the station by the hall door, out here, or mine on the console. Not the one inside.
- else:
    Helen Marsh: ESD's in and the fans are on full. Now we watch it fall.
}
-> hub


// ===========================================
// NEXT STEPS: the question, not the answer
// ===========================================

=== next_steps ===
{
- facility_evacuated and not jump_server_isolated:
    Helen Marsh: Hall 1's the fire service's now, and everybody's out. Get on to Marcus, and get that jump server cable pulled.
- facility_evacuated and not network_isolated:
    Helen Marsh: Hall 1's the fire service's now, and everybody's out. Marcus has the plan for the network. CastleTech hold the enterprise side.
- facility_evacuated:
    Helen Marsh: Hall 1's the fire service's now. Everybody's out. {priya_s_visible: Priya from the NCSC is here when you're ready.}
- hydrogen_alarm and not esd_activated:
    Helen Marsh: Not the hall, not now. Press the station by the door.{ not anomaly_detected: The dial can wait.}
- hydrogen_alarm and not anomaly_detected and not historian_flatline_found:
    Helen Marsh: Leave the dial. Nobody goes in that hall till the gas is down. Get on the historian instead.
- not anomaly_detected and not hydrogen_alarm:
    Helen Marsh: Hall 1. Read the dial at Rack A2 and come and tell me what it says.
- not historian_flatline_found:
    Helen Marsh: The historian, on the operator screen. If that dial's right, my screen's been lying a while. Find out how long.
- not jump_server_confirmed and not marcus_webb_contacted:
    Helen Marsh: Message Marcus. Then the workshop. If somebody's in our network, the engineering workstation will show who.
- not jump_server_confirmed:
    Helen Marsh: The workshop. If somebody's in our network, the engineering workstation will show who.
- not sis_tamper_confirmed:
    Helen Marsh: The SIS panel in the workshop. Check it against what was certified. The paperwork's in the cabinet.
- not network_isolated:
    Helen Marsh: Get them out of our network. Marcus has the plan, and CastleTech hold the enterprise side.
- not jump_server_isolated:
    Helen Marsh: CastleTech have shut their side, but that jump server cable's still in. Check with Marcus, then pull it.
- not nis_notified and nis_initial_choice == "wait":
    Helen Marsh: You're holding the notification till you know more. Your call. The clock's still running, mind.
- not nis_notified and nis_form_read:
    Helen Marsh: The notification. You've read the form, so message Marcus. He has a draft for you to check.
- not nis_notified:
    Helen Marsh: The NIS notification. The form's on the clipboard by the workshop door. Marcus signs it.
- priya_s_visible:
    Helen Marsh: Priya from the NCSC is here. She'll want to go through it with you.
- else:
    Helen Marsh: That's the urgent stuff done. Have a breather.
}
// The nudge only once the player has the evidence or has said to shut down (not straight
// after Helen granted "five minutes" for the historian).
{ anomaly_detected and not esd_activated and not facility_evacuated and not hydrogen_alarm:
    { historian_flatline_found or shutdown_argument == "hazard":
        Helen Marsh: And that ESD still isn't in. You know where the stations are.
    - else:
        { esd_held_by_helen:
            Helen Marsh: I'm holding off on your word. Anybody can still press the ESD, mind.
        }
    }
}
-> hub


// ===========================================
// EVACUATION (decision 7): hydrogen at 2.0% by volume before any ESD.
// The one cutscene for facility_evacuated. Evacuating is the right call, not a failure.
// ===========================================

=== evacuation_scene ===
Helen Marsh: Two per cent. That's it. Everybody out of Hall 1, now. Nobody goes back in.
Helen Marsh: I've hit the ESD on my console. Too late for the A racks. They're going.
~ esd_activated = true
// Helen pressed it, not the player: the player's ESD task is skipped, not ticked (playtest C m5).
#skip_task:press_esd_button
#set_global:esd_activated:true
Helen Marsh: Fire service are pulling in. Everybody's out and counted. Hall 1's theirs now.
Helen Marsh: I've had the NCSC on the phone. Someone's coming to go through it with us.
~ priya_s_visible = true
#set_global:priya_s_visible:true
~ hub_quiet = true
#exit_conversation
-> hub
