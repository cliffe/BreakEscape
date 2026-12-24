// ===========================================
// NPC: Priya S. (NCSC incident management; surname withheld, as NCSC officers do)
// Scenario: Northgate Hospital
// Role: post-incident debrief. State-driven verdicts, plus one question per
//       section that the player answers and Sharma confirms or corrects.
// Triggered: when debrief_started = true (or straight away if the ICO deadline is missed)
// CyBOK links: safety case claim-argument-evidence; PSIRF; UK GDPR Art. 33/34;
//              NIS; MHRA; normalisation of deviance
// ===========================================

// Global variables managed by scenario - declared locally here and updated by game engine
VAR bed4_escalated = false
VAR patient_bed4_deceased = false
VAR sarah_given_soon_estimate = false
VAR drug_library_compromised = false
VAR drug_library_restored = false
VAR drug_library_override = false
VAR sarah_pump_warned = false
VAR sarah_tamper_told = false
VAR pump_dose_correct = false
VAR pump_dose_error = false
VAR patient_bed2_deceased = false
VAR network_isolated = false
VAR network_isolation_authorised = false
VAR isolation_compensating_controls = false
VAR isolation_risk_accepted = false
VAR clinical_eng_authorised = false // Synced scenario global: David signed, with his name on the risk (npc_david)
VAR bed2_alarm_raised = false
VAR helen_tamper_view_heard = false
VAR safety_claim_hc001_assessed = false
VAR hc001_verdict = ""
VAR ico_notified = false
VAR ico_notified_early = false
VAR ico_deadline_missed = false
VAR ncsc_notified = false
VAR patient_disclosure = ""
VAR backup_restore_initiated = false
VAR backup_recovery_source = ""
VAR backup_reinfected = false
// Set by the recovery console when a restore starts: "isolated" or "open"; "" in older saves.
VAR global_restore_started_on_network = ""
VAR ransom_advice = ""
VAR vpn_anomaly_identified = false
VAR siem_escalated = false
VAR siem_missed_alerts = false
VAR pump_console_advice = ""
VAR safety_claim_hc003_assessed = false
VAR debrief_complete = false

VAR sharma_met = false
VAR closing_asked = 0

// Debrief tally (credits: "Strong calls: n of 7"). The seven graded questions are the pump rule,
// the HC-001 owner, the HC-003 control, who decides isolation, the recovery trade, the way in,
// and the accepted-risk pattern. The HC-001 owner question is skipped for a player who never
// judged HC-001 with David, and the recovery trade for one who never started a restore, so
// calls_asked counts what was actually asked. The weak_* flags and counters are working state;
// debrief_end emits debrief_strong_calls, debrief_calls_asked and debrief_weakest_call.
VAR calls_asked = 0
VAR calls_strong = 0
VAR weak_pump = false
VAR weak_claim = false
VAR weak_control = false
VAR weak_isolation = false
VAR weak_recovery = false
VAR weak_entry = false
VAR weak_risk = false

// ===========================================
// ENTRY POINT
// Blind playtest D1: Priya no longer uses restartOnRetalk:false. Every re-talk
// (in session, or after a reload restores only her ink variables) restarts
// here, so "Give me a few minutes" can always be followed by the debrief.
// Once debrief_complete is set the closing scene never replays.
// ===========================================

=== start ===
{debrief_complete:
    // Re-fire the task tag: if the final POST was lost, this recovers it. Completing a done task is a no-op.
    #complete_task:attend_debrief
    Priya S.: {&We're done. My notes go to Helen this week.|That's everything from me. Thank you.}
    #exit_conversation
    -> END
}
{sharma_met:
    Priya S.: {&Ready now?|When you are.}
- else:
    ~ sharma_met = true
    Priya S.: I'm Priya, NCSC incident management. Are you ready to go through it, or is there something to finish first?
}
+ [I'm ready.]
    -> main_debrief
+ [Give me a few minutes.]
    Priya S.: Take them. I'll be here.
    #exit_conversation
    -> start


=== main_debrief ===
// Reading pass C1: intro folded into two lines. Fix pass: the verdict-scheme announcement is cut.
Priya S.: I've read Helen's draft review and the decision log. Nobody's being blamed here, and what we learn goes out to other trusts. Patients first.
// A restarted debrief (page reload) starts the tally again.
~ calls_asked = 0
~ calls_strong = 0
~ weak_pump = false
~ weak_claim = false
~ weak_control = false
~ weak_isolation = false
~ weak_recovery = false
~ weak_entry = false
~ weak_risk = false
-> patient_outcomes


// ===========================================
// PATIENTS
// ===========================================

=== patient_outcomes ===
// Reading pass C2: one verdict line per patient branch, said first.
{
- patient_bed4_deceased:
    {sarah_given_soon_estimate:
        Priya S.: Mr Ahmed died of an arrhythmia nobody at the desk could see. Sarah was told "soon", so Amy stayed on the round. He needed a nurse beside him from half seven.
    - else:
        Priya S.: Mr Ahmed died of an arrhythmia nobody at the desk could see. His obs were borderline at half six, and he needed a nurse beside him from half seven.
    }
- bed4_escalated and sarah_given_soon_estimate:
    Priya S.: Mr Ahmed was escalated in the end, but "soon" cost him time. If Sarah had heard "hours" at half seven, Amy would have been sitting with him from then.
- bed4_escalated:
    Priya S.: Mr Ahmed had a nurse with him till outreach came, because Sarah got a straight answer. That was the right call.
- else:
    Priya S.: Nobody was ever put with Mr Ahmed. He's still alive, and that was luck.
}
// Blind playtest (lab sheet Q11): why escalating him belonged to the incident response.
// A player who never gave Sarah an estimate hears that she was waiting for one.
// If he died, the question carries the point, so nothing above it gives the answer.
{
- patient_bed4_deceased:
    Priya S.: The attack took the central station down, so how long it would be out was a question for your team. If it happened again, what would you tell Sarah?
- sarah_given_soon_estimate or bed4_escalated:
    Priya S.: The monitor went dark because of the attack, so when it would come back was an incident question. The honest answer had to come from your team.
- else:
    Priya S.: The attack took the central station down, so how long it would be out was a question for your team. Somebody had to take Sarah an answer, even if it was that you didn't know.
}
* {not patient_bed4_deceased} [Go on.]
* {patient_bed4_deceased} ["Hours", even though I'd be guessing.]
    Priya S.: That puts Amy with him. If the screens come back early, the round has lost a nurse for nothing. I'd take that.
* {patient_bed4_deceased} [That I don't know yet.]
    Priya S.: That's honest, and she'd have planned for hours. Tell her when she'll hear more, or she's left guessing again.
-
{
- patient_bed2_deceased:
    Priya S.: Ms Okafor died of a morphine overdose: the wrong rate went in, and nothing stopped it. It goes to the MHRA, and her family are owed the truth.
- pump_dose_error and bed2_alarm_raised:
    Priya S.: Ms Okafor got the wrong rate, and she had naloxone because someone raised the alarm. That alarm was the last check left.
- pump_dose_error:
    Priya S.: Ms Okafor got the wrong rate. It left her over-sedated, and nobody raised the alarm.
- drug_library_override and sarah_pump_warned:
    Priya S.: The pump called her dose too low, and you kept the chart's rate, and told Sarah. A defensible call, though one tap on Confirm stood between her and twenty.
- drug_library_override and sarah_tamper_told:
    Priya S.: The pump called her dose too low, and you kept the chart's rate.
    Priya S.: Sarah heard from you that the library had been changed, but not what her pump asked. One tap on Confirm stood between her and twenty.
- drug_library_override:
    Priya S.: You kept the chart's rate against the pump. Right, but you didn't tell Sarah. A weaker call: one tap on Confirm stood between her and twenty.
- pump_dose_correct and drug_library_restored:
    Priya S.: Ms Okafor's infusion went up at the prescribed rate, after the library was restored. Good.
- else:
    Priya S.: Ms Okafor's infusion was never renewed. Nobody overdosed her, but she went hours without her pain relief.
}
Priya S.: If a pump says the prescribed dose is below its minimum, what should the nurse do?
* [Raise it to the pump's minimum. The library is there to protect her.]
    ~ weak_pump = true
    Priya S.: That's the trap. The library had been changed, and the prescription hadn't.
* [Clear the warning and carry on. Pumps give false alarms all the time.]
    ~ weak_pump = true
    Priya S.: That's the habit they were counting on. Clear it, and she gets ten times her dose.
* [Keep the prescribed rate against the pump's warning.]
    ~ calls_strong += 1
    Priya S.: Yes. Trust the prescription, and get pharmacy to check before the infusion starts. The library is what they changed.
- ~ calls_asked += 1
-> safety_claims


// ===========================================
// SAFETY CASE: claim, argument, evidence
// ===========================================

=== safety_claims ===
{safety_claim_hc001_assessed:
    -> hc001_owner
}
-> hc001_valid

// Round 2 (PRI-5): a player who judged HC-001 with David gets a different
// question about the same claim (who checks it, and how often).
=== hc001_owner ===
// Reading pass C3: verdict first, then the "who checks it" question, shortened.
{
- hc001_verdict == "invalid":
    Priya S.: HC-001. You told David it didn't hold, because there were exception rules already. You were right.
- hc001_verdict == "holds":
    Priya S.: HC-001. You told David it held, but its conditions were already false on Monday morning, so it never held.
- hc001_verdict == "held_until_attack":
    Priya S.: HC-001. You told David it held until Monday, but the exception rules were older than the attack, so it never held.
- else:
    Priya S.: HC-001. David went through it with you on the day.
}
Priya S.: Whose job was it to check that claim against the network, and how often?
* [Clinical engineering, at the annual safety review.]
    ~ weak_claim = true
    Priya S.: Better than never, but the VLAN project changed the network every month. It needs checking at every change.
* [Whoever changes the network, every time they change it.]
    ~ calls_strong += 1
    Priya S.: Yes. If a claim depends on how the network's built, whoever changes the network has to check it.
- ~ calls_asked += 1
-> hc003_review

// Reading pass C3: players who skipped David get one verdict line, not a second quiz.
// It keeps the Q17 point (Ward 7 never on the new VLAN) from the old right answer.
=== hc001_valid ===
Priya S.: HC-001 never held. It needed no dual-homed PCs or exception rules. Both had been there eighteen months, and nobody checked it during the incident. That's a governance finding.
-> hc003_review

=== hc003_review ===
// Reading pass C4: stem and answers shortened, each answer keeps its reason.
Priya S.: HC-003 says library changes are authorised and audited. Did that control fail, or did the attacker beat it?
* [The attacker beat it. Real admin credentials get past any control.]
    ~ weak_control = true
    Priya S.: The control should have caught this one. Quarter to seven on a Monday evening, no change window, no pharmacist's sign-off, and the change sat unread in the audit log.
* [The control failed. The change went through and nobody noticed.]
    ~ calls_strong += 1
    Priya S.: Right. The control was there on paper, and the audit log had the change in it, but nobody read it.
- ~ calls_asked += 1
// Round R3 (PRI3-1, L1): the Q14 and Q2 points play after the gather, whatever the answer.
Priya S.: This was no random fault. It went for a drug that can kill. Your audit asked for a device risk register six months ago, with someone watching the library.
{
- drug_library_compromised && drug_library_restored:
    Priya S.: You found it and restored it from a verified copy. Call that recovery. It doesn't mean the claim held.
- drug_library_compromised:
    Priya S.: You found the change, but the library wasn't restored. Every pump that loaded it is still suspect.
- else:
    Priya S.: Nobody checked the library during the incident. Every pump that loaded it still pushes morphine upwards.
}
* [Go on.]
-
-> isolation_review


=== isolation_review ===
{
- not network_isolated:
    // Fix pass: no divert to regulatory here. The "who decides" question below now plays on this
    // branch too, which breaks a run of up to twelve lines (routes r58g-i, r60a-c).
    Priya S.: The network was never isolated. The attacker's route stayed open the whole time. That's the first containment finding.
- network_isolation_authorised:
    Priya S.: You isolated with both sign-offs, Ravi's and David's. That's HC-007 working as it should.
- else:
    Priya S.: You isolated without both sign-offs. It came out right, but the sign-off was the safety control. Each signature checks something the other can't, and you didn't have both.
}
// Reading pass C5: the HC-007 rehearsal line is cut (Helen's safety_case_hc007 and the
// credits carry it). The "who decides" question stays, shortened.
Priya S.: Who should decide on isolation?
* [IT security alone. They can see the attacker.]
    ~ weak_isolation = true
    Priya S.: Isolating takes the EHR copy off every ward, so it's a clinical decision too.
* [IT security and the exec on call. The exec owns the risk.]
    ~ weak_isolation = true
    Priya S.: Closer. But the exec can't see the clinical cost from there. David can.
* [IT security and clinical engineering. Each sees a cost the other misses.]
    ~ calls_strong += 1
    Priya S.: That's it. Ravi sees the attacker and David sees what the wards lose, and HC-007 means neither decides alone.
- ~ calls_asked += 1
// R2 C3/C5: the printouts verdict lives in risk_review (one line saved here).
-> regulatory


// ===========================================
// REGULATORY
// ===========================================

=== regulatory ===
// Reading pass C6: one verdict line per ICO branch. The NIS "on time" line is cut
// (Helen's start owns NIS).
{
- ico_deadline_missed:
    Priya S.: The ICO report missed the seventy-two hours. Helen has to explain the delay in writing, and "we were waiting until it was contained" won't help her.
- ico_notified_early:
    Priya S.: Helen told the ICO before the isolation, with what you knew and what you planned. That's Article 33 done properly.
- ico_notified:
    Priya S.: The ICO heard after the isolation. That's inside the window, but Article 33 doesn't wait for "contained". What you knew before the isolation was enough to send.
- else:
    Priya S.: The ICO hasn't been told yet. You're inside the window, so Helen sends it straight after this meeting.
}
{ncsc_notified:
    Priya S.: And you asked us in directly. I've been following your incident since you called.
- else:
    Priya S.: NHS England brought us in, because nobody asked us directly. Next time, ask. It costs you nothing.
}
* [Go on.]
-
{
- patient_disclosure == "now":
    Priya S.: Dr Hartley is writing to patients now, not after forensics. With a note threatening to publish, that's right.
- patient_disclosure == "wait":
    Priya S.: Patients won't hear until forensics is done. They can't guard against scams they don't know about, and if the records leak first, they'll hear it from a journalist.
- patient_disclosure == "only_if_leaked":
    Priya S.: Telling patients only if the data turns up online gets Article 34 backwards. It's about their risk. Our embarrassment doesn't come into it.
}
-> recovery


// ===========================================
// RECOVERY AND THE RANSOM
// ===========================================

=== recovery ===
// Blind playtest (decision: arguable backup choice, lab sheet Q9). Each source is a
// trade between recovery time and confidence that the copy is clean.
// Reading pass C7: one verdict line per source, naming both sides of the trade.
{
- backup_reinfected:
    Priya S.: You restored before the attacker was out, and they encrypted the restore too. Cut them off first, and that copy would still be there.
- backup_recovery_source == "nas_snapshot":
    Priya S.: The NAS was back in five hours, not eighteen. Ravi's scan only finds what he knew to look for, so you bought those hours with a risk. Write it down.
- backup_recovery_source == "cloud_vendor" && global_restore_started_on_network == "isolated":
    Priya S.: Cloud restore after isolation. The copy's clean, and the wards paid for it with eighteen hours on paper. You knew that when you chose it.
- backup_recovery_source == "cloud_vendor" && global_restore_started_on_network == "open" && network_isolated:
    Priya S.: Cloud restore, started before the isolation, while the attacker could still reach it. If they got in before the cut, the wards are on paper for days longer.
- backup_recovery_source == "cloud_vendor" && global_restore_started_on_network == "open":
    Priya S.: Cloud restore with the attacker's route still open. If they reach it, the wards are on paper for days longer.
- backup_recovery_source == "cloud_vendor":
    Priya S.: Cloud restore. It's the copy you can trust most, and it costs the wards eighteen hours on paper.
- backup_recovery_source == "tape_library":
    Priya S.: Tape comes back clean, but it takes three to five days and only reaches Friday night. You chose certainty, and the wards pay for it in days on paper.
- not backup_restore_initiated:
    Priya S.: No restore was started. Whichever source you pick, the recovery clock starts from now.
}
{backup_restore_initiated:
    -> recovery_trade
}
-> ransom_review

=== recovery_trade ===
Priya S.: When you chose a source, what were you trading?
* [Speed, against how sure we were it was clean.]
    ~ calls_strong += 1
    Priya S.: The NAS was quick but unverified. Cloud and tape were clean but slow. None was both.
* [Data lost, against time taken.]
    ~ weak_recovery = true
    Priya S.: That counts, but it's half the trade. Tape only gets you back to Friday night, and today the bigger question was whether the copy was clean.
* [Cost, against time on paper.]
    ~ weak_recovery = true
    Priya S.: None of the three was about cost. It was how clean the copy was, against how long you waited for it.
- ~ calls_asked += 1
-> ransom_review

// Reading pass C8: each branch's first line trimmed. The Q5 line below stays word for word.
=== ransom_review ===
{
- ransom_advice == "dont_pay":
    Priya S.: You told Helen not to pay: NHS policy, and right. Put it as risk: paying might raise the odds of a key, but decrypting takes days either way.
- ransom_advice == "pay":
    Priya S.: You told Helen to keep paying open. Put it as risk: paying funds the next attack, they keep the records anyway, and decrypting takes days.
- ransom_advice == "board":
    Priya S.: You left the ransom to the Board, with the costs in front of them. Put it as risk: a risk that size is theirs, and decrypting takes days either way.
}
// Blind playtest (lab sheet Q5): paying as likelihood and impact (R2: folded into the verdict line).
-> root_cause


// ===========================================
// ROOT CAUSE
// ===========================================

=== root_cause ===
Priya S.: Now, how did they get in?
// Reading pass C9: answers shortened, each still names both ways in.
* [A phishing email on a finance PC.]
    ~ weak_entry = true
    Priya S.: That's one: FINWKS-047 ran encoded PowerShell after the email. The other was a stolen NetSol password on the VPN, with no second factor.
* [A stolen NetSol password on the VPN, with no MFA.]
    ~ weak_entry = true
    Priya S.: That's one. The other was a phishing email on a finance PC. FINWKS-047 ran encoded PowerShell minutes after it was opened.
* [Both, the phishing email and the stolen VPN password.]
    ~ calls_strong += 1
    Priya S.: Both. The email's macro ran PowerShell on FINWKS-047 minutes later, and the VPN login came the same morning.
- ~ calls_asked += 1
// D173 (owner-approved): the SIEM miss, gated on the console's own outcome globals.
{siem_missed_alerts and not siem_escalated:
    Priya S.: The SIEM had the alerts that mattered, and the clock ran out before anyone escalated them.
    Priya S.: An alert nobody passes on is no alert at all. It's how this was missed yesterday morning, too.
}
* [Go on.]
-
{not vpn_anomaly_identified:
    Priya S.: Nobody checked the VPN log during the incident. Until the password is changed, they can walk back in the same way.
}
Priya S.: And a third door nobody had used yet: the pump vendor's VPN, straight into the clinical zone, with MFA "deferred". Your DSPT expects MFA on every remote login.
-> risk_review


// ===========================================
// RISK: the decisions behind the failures
// ===========================================

=== risk_review ===
// Reading pass C10: the accepted-risk quiz stays (D6), with a shorter stem and answers.
Priya S.: Your Board will read this as risk. The contractor's MFA exemption, the vendor's VPN, Ward 7's old segment. What did they have in common?
* [Each was a known risk that someone had accepted.]
    ~ calls_strong += 1
    Priya S.: Yes. Each one had a name against it and a date to look at it again, and the dates came and went.
* [Each was a gap nobody at the Trust had noticed.]
    ~ weak_risk = true
    Priya S.: They'd noticed, each time. Someone wrote it down and accepted it.
* [Each was unlikely on its own, so nobody planned for it.]
    ~ weak_risk = true
    Priya S.: Unlikely, perhaps. But likelihood times impact, with patients on the other side, gave a number nobody would sign today.
- ~ calls_asked += 1
Priya S.: Ward 7's exceptions were written up as "as low as reasonably practicable". They weren't. Finishing the VLAN move was reasonable, and it sat stalled for a year.
// Reading pass: the "soon" risk line is cut; the Bed 4 verdict in patient_outcomes owns it.
// Blind playtest: "your residual risk" no longer assumes one was named.
// Fix pass (MJ5): the "same kind of call" line is folded into each branch, one line shorter.
// R1 fix B2: the pump-console verdict is cut. It recapped Helen and David's scene; their own lines carry the reasons.
{network_isolated:
    {
    - isolation_compensating_controls:
        Priya S.: Isolation traded one risk for another. Printouts and phone checks cut what was left, and Dr Hartley's name went against it.
    - isolation_risk_accepted:
        {clinical_eng_authorised:
            Priya S.: Isolation traded one risk for another. No printouts went out first, but the gap was written down with a name against it. That's the minimum.
        - else:
            Priya S.: Isolation traded one risk for another. No printouts went out first. The risk was accepted, but nobody's name went against it. Fix that next time.
        }
    - else:
        Priya S.: Isolation traded one risk for another. No printouts went out first, nobody named an owner for the gap, and Dr Hartley could have arranged cover. Fix that next time.
    }
- else:
    Priya S.: Leaving the network connected was a risk decision too, and nobody wrote down who owned it.
}
* [Go on.]
-
-> closing


// ===========================================
// CLOSING: normalisation of deviance
// ===========================================

=== closing ===
// Fix pass (MJ5, 3b): "One last thing" folded in; the rehearsal is named with its nineteen months.
Priya S.: One last thing. Almost everything that failed today was known before Monday: the segmentation gap, the vendor VPN, and the six-monthly isolation rehearsal, last run nineteen months ago.
Priya S.: People knew, and nothing went wrong, so each quiet month the gaps looked safer. That's normalisation of deviance: a risky shortcut slowly becoming normal.
-> closing_questions

// Reading pass C11 (owner D7, DC5): one closing question, not three. The loop stays, so
// "That's everything" appears once the question has been asked.
=== closing_questions ===
* [What do you do about that?]
    Priya S.: Put the accepted risks in front of the Board every quarter, with a name against each. And check the safety case against the hospital every time the network changes.
+ {closing_asked > 0} [That's everything, thanks.]
    -> debrief_end
- ~ closing_asked += 1
{closing_asked >= 3:
    -> debrief_end
}
-> closing_questions

=== debrief_end ===
Priya S.: Thank you. My notes go to Helen this week, for the Trust's review.
{
- patient_bed4_deceased && patient_bed2_deceased:
    Priya S.: Two families will want to know why. Some of the answers are about things this Trust knew last year.
- patient_bed4_deceased || patient_bed2_deceased:
    Priya S.: A family will want to know why. Some of the answers are about things this Trust knew last year.
- else:
    Priya S.: Nobody died today. Some of that was your decisions and some of it was luck. The review will say which.
}
// The tally goes out before debrief_complete, which rolls the credits. Priority for the one
// weakest call: patient harm (the pump), then containment (who isolates, the recovery trade),
// then how they got in, then the safety-case and risk governance questions.
{calls_strong:
- 0:
    #set_global:debrief_strong_calls:0
- 1:
    #set_global:debrief_strong_calls:1
- 2:
    #set_global:debrief_strong_calls:2
- 3:
    #set_global:debrief_strong_calls:3
- 4:
    #set_global:debrief_strong_calls:4
- 5:
    #set_global:debrief_strong_calls:5
- 6:
    #set_global:debrief_strong_calls:6
- 7:
    #set_global:debrief_strong_calls:7
}
{calls_asked:
- 5:
    #set_global:debrief_calls_asked:5
- 6:
    #set_global:debrief_calls_asked:6
- 7:
    #set_global:debrief_calls_asked:7
}
{
- weak_pump:
    #set_global:debrief_weakest_call:pump
- weak_isolation:
    #set_global:debrief_weakest_call:isolation
- weak_recovery:
    #set_global:debrief_weakest_call:recovery
- weak_entry:
    #set_global:debrief_weakest_call:entry
- weak_control:
    #set_global:debrief_weakest_call:control
- weak_claim:
    #set_global:debrief_weakest_call:claim
- weak_risk:
    #set_global:debrief_weakest_call:risk
- else:
    #set_global:debrief_weakest_call:none
}
#set_global:debrief_complete:true
// The task completes after debrief_complete, at the end of the debrief (sis02 pattern). It used
// to complete as main_debrief began, which concluded nothing and raised "Not Yet..." over the chat.
#complete_task:attend_debrief
#exit_conversation
-> END
