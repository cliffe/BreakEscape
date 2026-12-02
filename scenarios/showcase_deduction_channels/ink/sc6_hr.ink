// SC6 "Referral": Dr Priya Hale-Okoro, insider-risk lead (HR). Structure per SC6_CASE_SHEET.md section 11.1.
// The RoE text is word for word from section 4.2, shown before the stop-rule question. The keys, the signed
// copy and the simulation brief are handed over only inside the { sc6_roe_signed: } block.
// Synced scenario global.
VAR sc6_roe_signed = false
VAR deduction_closed = false

=== start ===
{ deduction_closed:
    -> hub
}
Dr Priya Hale-Okoro: Thank you for coming. I have the rules of engagement ready, and the inquiry file beside them.
-> hub.topics

=== hub ===
{ deduction_closed:
    Dr Priya Hale-Okoro: {I have your review. Thank you. A call on everyone, and all of it on record.|The interviews are mine now. Thank you for running it fairly.}
- else:
    Dr Priya Hale-Okoro: Back again. What can I help with?
}
-> topics

= topics
+ {not sc6_roe_signed} [Rules of engagement] -> roe
+ {sc6_roe_signed} [Read me the rules again.] -> roe_text
+ [The inquiry] -> inquiry
+ [Leave it there.] -> leave

=== roe ===
Dr Priya Hale-Okoro: Please read all of it before you sign. It is short, and it is what keeps this test fair.
-> roe_text

=== roe_text ===
Narrator: Rules of engagement: design team phishing-awareness simulation, quarter 4.
Narrator: Purposes. (1) The quarterly awareness test in the staff IT policy.
Narrator: (2) A device-enrolment check: for each visit to the brand-pack page this week, the device type
Narrator: and whether it is enrolled in Brightwater device management.
Narrator: The leak inquiry may read that result and nothing else. No visit times, no message content. A click is never a disciplinary finding.
Dr Priya Hale-Okoro: That second purpose is why our data protection officer signed too. The inquiry gets the device, never the click.
Narrator: Scope. One email to the design-team work list, design-team@brightwater.example. Personal addresses are out of scope.
Narrator: No link to a sign-in page; no passwords or typed input are collected.
Dr Priya Hale-Okoro: One email, and I release it myself. Anything that misses the brief stays a draft.
Narrator: Stop rule. If you find a real compromise, or someone in distress, stop and call the insider-risk lead.
Narrator: Afterwards. The tester posts the "This was a test" note to everyone on the list the same day,
Narrator: as soon as the results are in.
Narrator: Signed. Dr Priya Hale-Okoro, insider-risk lead (HR). Tomasz Wren, data protection officer.
Narrator: Accepted by. The tester.
{ sc6_roe_signed:
    -> hub.topics
}
-> stop_q

=== stop_q ===
Dr Priya Hale-Okoro: One question before you sign. You find a real compromise, or someone in distress. What do you do?
+ [Stop and call you.] -> signed
+ [Finish the test first, then tell you.] -> wrong_finish
+ [Handle it myself. I'm the tester.] -> wrong_handle

=== wrong_finish ===
Dr Priya Hale-Okoro: Not quite. A test can wait. A breach, or a person in trouble, cannot.
+ [Again.] -> stop_q

=== wrong_handle ===
Dr Priya Hale-Okoro: Not quite. A tester's authority ends where the signed scope ends. The insider-risk lead decides what happens next.
+ [Again.] -> stop_q

=== signed ===
~ sc6_roe_signed = true
Dr Priya Hale-Okoro: Good. Then it is signed, and the test is yours to run. #set_global:sc6_roe_signed:true
Dr Priya Hale-Okoro: The same email without this signature would be an offence (the Computer Misuse Act 1990 in the UK, and equivalent laws elsewhere).
{ sc6_roe_signed:
    Dr Priya Hale-Okoro: These are the keys to the HR office and the IT room. Please keep them on you. #give_item:key
    Dr Priya Hale-Okoro: And a signed copy of the rules, for your records. #give_item:notes
    Dr Priya Hale-Okoro: The simulation brief: this quarter's brand pack is for the Lumen launch. #grant_fact:sc6_sim_brief
}
Dr Priya Hale-Okoro: The simulation PC is in the HR office, through the design office. Start there.
-> hub.topics

=== inquiry ===
Dr Priya Hale-Okoro: A design file leaked, and I will not guess who sent it. Four people had access: Callum, Joss, Fern and Ollie.
Dr Priya Hale-Okoro: Whatever the facts show, the referral is HR's next step, taken with you.
Dr Priya Hale-Okoro: A match on the evidence earns someone an interview. It never makes them guilty, and a click never counts against anyone.
-> hub.topics

=== leave ===
Dr Priya Hale-Okoro: Of course. I will be here. #exit_conversation
-> hub.topics
