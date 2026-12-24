// ===========================================
// NPC: Sarah Mitchell (Charge Nurse, Ward 7)
// Scenario: Northgate Hospital
// Role: opening briefing; the Bed 4 decision (an honest estimate from IT decides
//       whether Amy leaves the round until outreach arrive); reacts to isolation,
//       the drug library tamper, the Bed 2 pump and Mr Ahmed's death.
// Event reactions are barks + a pending check at the top of `hub` (a re-talk
// resumes at `hub`, so `start` only runs on a first conversation).
// ===========================================

// Global variables managed by scenario - declared locally here and updated by game engine
VAR briefing_played = false
VAR bed4_escalated = false
VAR bed4_monitor_viewed = false
VAR sarah_given_soon_estimate = false
VAR patient_bed4_deceased = false
VAR patient_bed2_deceased = false
VAR network_isolated = false
VAR siem_escalated = false
VAR vpn_anomaly_identified = false
VAR itsec_authorised = false
VAR network_isolation_authorised = false
VAR isolation_compensating_controls = false
VAR isolation_risk_accepted = false
VAR drug_library_compromised = false
VAR drug_library_override = false
VAR drug_library_restored = false
VAR pump_dose_correct = false
VAR pump_dose_error = false
VAR bed2_alarm_raised = false // Synced scenario global: help called for Ms Okafor (Bed 2), which cancels her timers; also set via Mrs Kowalski (npc_bed5_patient)
VAR bed2_seen_unwell = false
VAR sarah_pump_warned = false
VAR sarah_at_bed2 = false

// Local tracking vars for this NPC
VAR sarah_briefed = false
VAR bed4_raised = false
VAR isolation_discussed = false
VAR tamper_told = false
VAR death_told = false
VAR okafor_death_told = false
VAR asked_bed2 = false
VAR topic_network = false
VAR topic_pumps = false
VAR asked_tamper_change = false
VAR asked_tamper_drugs = false
VAR hub_quiet = false
VAR amy_noted = false
VAR asked_candour = false
VAR told_rate = false
VAR told_first = false

// ===========================================
// TIMED OPENING CUTSCENE (called by timedConversation)
// ===========================================

=== arrival_briefing ===
// Opens on the hospital exterior (timedConversation background) with the
// narrator alone, then Background[room] cuts to Ward 7 (Sarah's room background).
Narrator[none]: Northgate General Hospital. Tuesday, half past seven in the morning.
Narrator: The night shift should be going home by now. Nobody is. Two ambulances wait under the A&E canopy.
Narrator: Ransomware went through the Trust's network at quarter past ten last night. Up on Ward 7, the charge nurse is waiting for you.
Background[room]:
Sarah Mitchell: You're the incident response team? Sarah Mitchell, charge nurse. Ravi Anand in IT security sent for you.
Sarah Mitchell: That screen behind me's been showing a ransom note since half ten last night. It should be showing six patients' hearts.
Sarah Mitchell: So we're on paper. Two nurses, six patients, and the only alarms are at the bedsides.
Sarah Mitchell: Mr Ahmed in Bed 4 is two days after heart surgery. He should be on continuous monitoring. He isn't.
~ sarah_briefed = true
#give_item:keycard
Sarah Mitchell: Ravi left you this pass for the IT office. Before you go up, look at Bed 4's monitor and come back to me.
~ hub_quiet = true
#complete_task:talk_to_sarah
#exit_conversation
-> hub


// ===========================================
// DEFAULT ENTRY POINT (first conversation only)
// ===========================================

=== start ===
#complete_task:talk_to_sarah
{
- not briefing_played and not sarah_briefed:
    Sarah Mitchell: You're the response team? Sarah Mitchell, charge nurse. Ravi said you were coming.
    ~ sarah_briefed = true
    #give_item:keycard
    Sarah Mitchell: He left you this pass for the IT office. Before you go up, look at Bed 4's monitor and come back to me.
    ~ hub_quiet = true
    -> hub
// An unreported wrong rate in Bed 2's pump goes straight to the hub, where telling her is the first option.
- pump_dose_error and not bed2_alarm_raised and not patient_bed2_deceased:
    -> hub
- not bed4_raised and not bed4_escalated and not patient_bed4_deceased and not network_isolated and not drug_library_compromised:
    -> bed4_concern
- else:
    -> hub
}


// ===========================================
// BED 4: the estimate decision
// Outreach is called whatever happens; the estimate decides whether Amy
// comes off the round to sit with him until they arrive.
// ===========================================

=== bed4_concern ===
~ bed4_raised = true
{bed4_monitor_viewed:
    Sarah Mitchell: You've seen his monitor. Low sats, low pressure, slow heart, and he's drowsy. I've bleeped outreach.
- else:
    Sarah Mitchell: Mr Ahmed's six-thirty obs were borderline, and his monitor's been alarming since. I've bleeped outreach.
}
// He can die while this is closed part-way: she tells the player that instead of asking again.
{patient_bed4_deceased:
    -> hub
}
Sarah Mitchell: They're stretched across the hospital. Until they come, someone should be with him, and that means taking Amy off the round.
-> bed4_options

// Blind playtest (lab sheet Q7/Q11): the estimate is the escalation decision, and
// Sarah now says so before the player answers, so it reads as its own decision.
=== bed4_options ===
{patient_bed4_deceased:
    -> hub
}
Sarah Mitchell: If it's hours, I escalate him, and Amy sits with him till outreach come. If it's minutes, she stays on the round.
{patient_bed4_deceased:
    -> hub
}
Sarah Mitchell: So when does that central station come back? Minutes, or hours?
+ [Hours at least. Plan as if it's not coming back today.]
    ~ bed4_escalated = true
    #set_global:bed4_escalated:true
    Sarah Mitchell: Then I'm escalating him. Amy sits with him until outreach arrive.
    Sarah Mitchell: That leaves me on my own with the other five. If anything else changes here, I want to hear it from you first.
    -> hub
+ [Could be soon. They're working on it now.]
    ~ sarah_given_soon_estimate = true
    #set_global:sarah_given_soon_estimate:true
    Sarah Mitchell: Then Amy stays on the round and I'll watch him from here. Come straight back if that changes.
    -> hub
+ [I can't say. Nobody's given me a time.]
    ~ bed4_escalated = true
    #set_global:bed4_escalated:true
    Sarah Mitchell: No time means I plan for hours. I can't leave him on a guess.
    Sarah Mitchell: I'm escalating him. Amy's going on one-to-one until outreach arrive.
    -> hub


// ===========================================
// POST-ISOLATION (pending check in hub once network_isolated)
// ===========================================

=== post_isolation ===
~ isolation_discussed = true
Sarah Mitchell: So the link's cut. Helen's people are calling that contained. From down here, every ward's just joined us on paper.
Sarah Mitchell: And the pumps have lost their console. Anything new on my ward, I want pharmacy on the phone before it goes up.
+ [Was it the right call?]
    {
    - isolation_compensating_controls:
        Sarah Mitchell: Yes. The wards had their printouts before the link went. Somebody thought about them first.
    - isolation_risk_accepted:
        Sarah Mitchell: Probably. It's down as an accepted risk. I'm the one living with it.
    - network_isolation_authorised:
        Sarah Mitchell: Probably. David signed it, so someone weighed it up. I'd still rather have been asked.
    - else:
        Sarah Mitchell: Probably. But nobody asked the wards before it happened. Next time, ask.
    }
    -> hub
+ [It'll be worth it.]
    Sarah Mitchell: I hope so. I'm the one explaining it to my nurses.
    -> hub


// ===========================================
// DRUG LIBRARY TAMPER (pending check in hub once drug_library_compromised)
// The player sets Bed 2's pump (decision 2): Sarah is the second check and
// the rule is "the paper chart is the prescription; if the pump disagrees, don't let it win, and tell Sarah".
// ===========================================

=== post_drug_tamper ===
~ tamper_told = true
#set_global:sarah_tamper_told:true
#complete_task:warn_sarah
{
- patient_bed2_deceased:
    Sarah Mitchell: The drug library's been changed? Then that's what let that rate go into Ms Okafor without a murmur.
    Sarah Mitchell: Nothing new goes on a pump here until pharmacy clears it. Not one.
- drug_library_restored:
    Sarah Mitchell: So the drug library was changed, and it's been put right. Pharmacy still checks anything new on this ward today.
- else:
    Sarah Mitchell: The drug library's been changed? Then nothing new goes on a pump here until pharmacy clears it.
}
{
- patient_bed2_deceased:
    Sarah Mitchell: Her pump's quarantined. It gets reported to the MHRA.
// Once a wrong rate has been owned up to, "already on two, from her chart" isn't true.
- pump_dose_correct and not (pump_dose_error and bed2_alarm_raised):
    Sarah Mitchell: Ms Okafor's already on two, from her chart. Nobody touches that pump until pharmacy's been.
- pump_dose_error:
    Sarah Mitchell: And pharmacy checks whatever went into Bed 2 this morning.
- drug_library_restored:
    Sarah Mitchell: Ms Okafor still needs her new bag. Set it from her paper chart, and check each digit twice.
- else:
    Sarah Mitchell: Except Ms Okafor. She needs a new bag, and she can't wait hours for a verified library.
    // Reading pass C30: the pump rule is said once, here or in the hub's Bed 2 answer.
    {asked_bed2:
        Sarah Mitchell: Same as I said. Her paper chart, each digit checked twice.
    - else:
        Sarah Mitchell: I've got no one free. You set it from the paper chart, and check each digit twice.
        Sarah Mitchell: The paper chart is the prescription. If the pump disagrees with it, don't let the pump win. Come and tell me.
    }
}
-> tamper_choices

=== tamper_choices ===
+ {not asked_tamper_change} [They raised the morphine minimum to twenty.]
    ~ asked_tamper_change = true
    {
    - patient_bed2_deceased or pump_dose_error:
        Sarah Mitchell: Twenty? Her chart says two. With that library, the pump could take a badly wrong rate without a word.
    - drug_library_restored:
        Sarah Mitchell: Twenty? Her chart says two. So the pump would have called the right dose too low.
    - else:
        Sarah Mitchell: Twenty? Her chart says two. Then the pump will tell us the right dose is too low.
    }
    -> tamper_choices
+ {not asked_tamper_drugs} [Which medicines are affected?]
    ~ asked_tamper_drugs = true
    Sarah Mitchell: Anything on a pump with that library. On this ward this morning, that's her morphine.
    -> tamper_choices
+ [I'll get on.]
    {not pump_dose_correct and not pump_dose_error and not patient_bed2_deceased:
        Sarah Mitchell: The paper charts are in my desk drawer. Read hers twice.
    - else:
        Sarah Mitchell: Go on, then.
    }
    -> hub


// ===========================================
// BED 2 PUMP REPORT (hub option once the player kept the prescribed rate)
// ===========================================

=== pump_override_report ===
~ sarah_pump_warned = true
#set_global:sarah_pump_warned:true
// She already knows a wrong rate went in: "You did right to stop" would be wrong.
{told_rate:
    Sarah Mitchell: So it took the wrong rate and argued with the right one. You did right to keep two.
    {not tamper_told and not drug_library_restored:
        Sarah Mitchell: David Osei needs to hear that. He's in the incident room.
    }
    -> hub
}
Sarah Mitchell: Twenty. That's ten times her prescription, and the chart even warns about that decimal point.
{
- tamper_told:
    Sarah Mitchell: Somebody built that to catch a tired nurse clearing a warning. You did right to stop.
- drug_library_restored:
    Sarah Mitchell: You did right to stop. And the library's back to a clean copy, so that pump will warn properly now.
- else:
    Sarah Mitchell: You did right to stop. A pump doesn't get morphine that wrong by itself.
    Sarah Mitchell: Tell David Osei in the incident room. Someone needs to check that library.
}
-> hub


// ===========================================
// BED 2 WRONG RATE REPORTED (first hub option as soon as a wrong rate has gone in)
// Putting the rate right doesn't help her on its own: she needs naloxone, so
// telling Sarah is what sends help. Same switch as the other two ways of calling it.
// ===========================================

=== pump_rate_report ===
// She can die while this menu is open.
{patient_bed2_deceased:
    -> hub
}
~ bed2_alarm_raised = true
#set_global:bed2_alarm_raised:true
{bed4_escalated:
    Sarah Mitchell: I'm going to her. Put out the crash call, and get me the naloxone.
- else:
    Sarah Mitchell: Amy! Bed 2, now, and bring the naloxone. Put out the crash call.
}
{pump_dose_correct:
    Sarah Mitchell: What went in before is still in her. With two on the screen, none of us would have thought to check.
- else:
    Sarah Mitchell: We'll stop the pump. Too much morphine can stop her breathing, and I can't treat what I don't know about.
}
Sarah Mitchell: Did the pump say anything when you put that rate in?
-> pump_rate_answers

=== pump_rate_answers ===
~ told_rate = true
+ [Nothing. It just took it.]
    {tamper_told:
        Sarah Mitchell: That's what they changed the library for. One slip, and nothing in the pump to catch it.
    - else:
        Sarah Mitchell: Our range is half to four. That pump should never have taken a rate that far out. Get David Osei to look at that library.
    }
+ [It asked me to check it against the chart. I said yes.]
    Sarah Mitchell: Then the pump did its job and we didn't.
- Sarah Mitchell: Next time, check the chart before you start it.
~ hub_quiet = true
-> hub


// ===========================================
// MR AHMED'S DEATH (pending check in hub once patient_bed4_deceased)
// ===========================================

=== bed2_death ===
~ okafor_death_told = true
Sarah Mitchell: Ms Okafor's gone. The crash team couldn't bring her back.
{
- pump_dose_correct and sarah_pump_warned:
    Sarah Mitchell: You told me you'd kept two. You never said the wrong rate had gone in first.
- pump_dose_correct:
    Sarah Mitchell: Her pump had the wrong rate in it before it was set to two. Somebody put it right and didn't tell any of us.
- else:
    Sarah Mitchell: Her pump was running badly wrong. Her chart says two.
}
Sarah Mitchell: I'm reporting it. Nobody touches that pump.
-> hub

=== bed4_death ===
~ death_told = true
Sarah Mitchell: Mr Ahmed arrested. We put out the crash call, but the team couldn't get him back.
Sarah Mitchell: His alarm had been sounding at the bedside. Nobody at this desk could see it.
Sarah Mitchell: I'm reporting it as a patient safety incident. Somebody has to ring his daughter.
-> hub


// ===========================================
// REPEATABLE HUB (re-talks resume here)
// ===========================================

=== hub ===
{
- patient_bed2_deceased and not okafor_death_told:
    -> bed2_death
- patient_bed4_deceased and not death_told:
    -> bed4_death
- network_isolated and not isolation_discussed:
    -> post_isolation
}
// Round R3 (D5): at Ms Okafor's bedside after answering the Bed 2 alarm.
{
- hub_quiet:
    ~ hub_quiet = false
- sarah_at_bed2 and not patient_bed2_deceased:
    Sarah Mitchell: {&I'm not leaving her. What is it?|She's coming round. Go on.}
// Blind 2: the urgent greetings and the exit line no longer play once the link is cut.
- network_isolated:
    Sarah Mitchell: {&Paper and phones now. What next?|The link's down. What next?|On paper now. Go on.}
- else:
    {
    - tamper_told and not pump_dose_correct and not pump_dose_error:
        Sarah Mitchell: Her morphine bag's not hung. What now?
    - bed4_escalated and not amy_noted:
        ~ amy_noted = true
        Sarah Mitchell: Amy's with Mr Ahmed.
    - else:
        Sarah Mitchell: {&Talk to me.|One minute.|What now?}
    }
}
// 24 Dec: a wrong rate can be reported at once, whether or not it has been put right,
// and even if the pump's warning has already been talked about.
+ {pump_dose_error and pump_dose_correct and not bed2_alarm_raised and not patient_bed2_deceased} [I put the wrong rate in Bed 2's pump, then changed it to two.]
    -> pump_rate_report
+ {pump_dose_error and not pump_dose_correct and not bed2_alarm_raised and not patient_bed2_deceased} [The rate I put in Bed 2's pump is wrong.]
    -> pump_rate_report
// Round 2 (C2): once the pump has argued, this report is the first option: the credits verdict hangs on it.
+ {drug_library_override and not sarah_pump_warned} [The pump called 2.0 too low. I kept two against its warning.]
    -> pump_override_report
// Sarah only learns of the tamper when the player tells her (no auto-route).
+ {drug_library_compromised and not drug_library_restored and not tamper_told} [Someone tampered with the pump drug library.]
    -> post_drug_tamper
+ {drug_library_restored and not tamper_told} [Someone tampered with the pump drug library. I've restored it from a clean copy.]
    -> post_drug_tamper
+ {pump_dose_error and bed2_seen_unwell and not bed2_alarm_raised and not patient_bed2_deceased} [Ms Okafor's barely breathing. She needs help now.]
    ~ bed2_alarm_raised = true
    #set_global:bed2_alarm_raised:true
    {bed4_escalated:
        Sarah Mitchell: I'm going to her. Put out the crash call, and get me the naloxone.
    - else:
        Sarah Mitchell: Amy! Bed 2, now, and bring the naloxone. Put out the crash call.
    }
    Sarah Mitchell: When she's safe, you're telling me exactly what went into that pump.
    -> hub
// Round R3 (SAR3-1, decision E3): the player owns the misread rate. Two barriers
// failed together: a misread decimal, and a library changed to let it through.
+ {pump_dose_error and bed2_alarm_raised and not patient_bed2_deceased and not told_rate} [About Ms Okafor's pump. I read her chart badly wrong.]
    Sarah Mitchell: Badly wrong? Her chart says two point nought. Did the pump say anything?
    -> pump_rate_answers
+ {sarah_given_soon_estimate and not bed4_escalated and not patient_bed4_deceased} [About Mr Ahmed. Plan for hours, not minutes.]
    ~ bed4_escalated = true
    #set_global:bed4_escalated:true
    {bed2_alarm_raised and not patient_bed2_deceased:
        Sarah Mitchell: Right. The crash team's got Ms Okafor, so Amy goes to him now. I wish I'd known that sooner.
    - else:
        Sarah Mitchell: Right. Amy goes to him now. I wish I'd known that sooner.
    }
    -> hub
+ {not bed4_raised and not bed4_escalated and not patient_bed4_deceased} [About Mr Ahmed in Bed 4.]
    -> bed4_concern
+ {not tamper_told and not pump_dose_correct and not pump_dose_error and not asked_bed2} [What about Bed 2's infusion?]
    ~ asked_bed2 = true
    Sarah Mitchell: Her morphine runs out at quarter to eight and I've no one free. Set it from her paper chart, and check each digit twice.
    Sarah Mitchell: The paper chart is the prescription. If the pump disagrees with it, don't let the pump win. Come and tell me.
    -> hub
+ {death_told and not asked_candour} [Who tells Mr Ahmed's daughter?]
    ~ asked_candour = true
    Sarah Mitchell: His consultant. In person if she can get here, and she gets the whole truth.
    -> hub
+ {not topic_network} [Is anything else affected?]
    ~ topic_network = true
    Sarah Mitchell: The ward PC can't reach the EHR, so drug charts and allergies are on paper. The printer's gone too. Printouts would be Dr Hartley's call.
    Sarah Mitchell: I'd not be surprised if it's hit more than just Ward 7.
    -> hub
+ {not topic_pumps} [What about the infusion pumps?]
    ~ topic_pumps = true
    Sarah Mitchell: The pumps run on their own network, but their drug library comes from a central server.
    Sarah Mitchell: If someone's been in that server, I don't want to think about it.
    -> hub
// Blind playtest: this option used to vanish once Bed 4 was escalated. It now
// stays, and the answer follows where the player has got to.
+ {not network_isolated} [What should I do first?]
    // 12 Dec (gate m7): a repeat answer names where the player has got to, not "Same as I said".
    {
    - not bed4_raised and not bed4_escalated and not patient_bed4_deceased:
        Sarah Mitchell: Look at Bed 4's monitor, then come back to me. The paper drug charts are in my desk drawer.
        Sarah Mitchell: After that, Ravi's in the IT office. Your pass opens the door.
    - not siem_escalated and not bed4_escalated and not patient_bed4_deceased:
        Sarah Mitchell: Ravi's in the IT office. Your pass opens the door. And keep half an eye on Bed 4 for me.
    - not siem_escalated and vpn_anomaly_identified:
        Sarah Mitchell: Ravi's laptop in the IT office has the alert log. Have a look at that too.
    - not siem_escalated:
        Sarah Mitchell: Ravi's in the IT office, and the incident room's through the back of his. Your pass opens the door.
    // 12 Dec (R1 m2): once the alerts are escalated, point at the next open step in order:
    // the VPN log, then Ravi's briefing, then the isolation signatures.
    - not vpn_anomaly_identified:
        Sarah Mitchell: The VPN logs are on a terminal in the IT office. Start there.
    - not itsec_authorised:
        Sarah Mitchell: Take what you've found back to Ravi. He's in the IT office.
    - else:
        Sarah Mitchell: Ravi's signed for IT. David Osei signs for the clinical side, and he and Helen Carver are in the incident room, through the back of the IT office.
    }
    {not told_first and not pump_dose_correct and not pump_dose_error and not patient_bed2_deceased:
        Sarah Mitchell: And Ms Okafor's bag runs out at quarter to eight. Her chart's in my drawer.
    }
    ~ told_first = true
    -> hub
+ {network_isolated} [What's left to do?]
    Sarah Mitchell: Up there? Ask Helen. Down here, we're on paper and managing. Tell me before anything else changes.
    -> hub
+ [I'll come back when I know more.]
    {
    - sarah_at_bed2 and not patient_bed2_deceased:
        Sarah Mitchell: Off you go. I'm staying with her.
    - network_isolated:
        Sarah Mitchell: Right. We'll manage on paper down here.
    - else:
        Sarah Mitchell: Please be quick. Every minute without monitoring, I'm guessing.
    }
    ~ hub_quiet = true
    #exit_conversation
    -> hub
