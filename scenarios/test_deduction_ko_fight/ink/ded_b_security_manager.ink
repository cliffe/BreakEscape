// Fixture B, "Night shift" (deduction plan §9.1, §7.5, §7.8): Priya Nair, SAFETYNET handler, phone
// texts only (no voiced, no ring). Her own lines carry no speaker prefix (phone-self-prefix).
// start: the opening message (timedConversation at game_loaded), once; a reopen resumes at the knot
// that held the last choices, so every resting knot reads deduction_closed at its top.
// report_hub: one name choice per suspect, offered while that suspect has no verdict; each goes to a
// confirm ("Not yet" first, back to the names) and then a one-choice "Go on" beat (phone chat batches tags, so the guard reads the verdict after it).
// "That's everyone." leads to the warned close with its "Not yet" sibling; #verdict_close is the last
// action tag on the send line. After close: only the one closing line. Nothing here implies how many
// people are guilty, and her lines read no outcome (reveal: end; the debrief carries it).
VAR deduction_closed = false
VAR deduction_verdict_ded_b_okoro = ""
VAR deduction_verdict_ded_b_lindqvist = ""
VAR deduction_verdict_ded_b_haddad = ""
VAR deduction_verdict_ded_b_morgan = ""

=== start ===
{ deduction_closed:
    -> after_close
}
{ start > 1:
    -> report_hub
}
You're in. As far as the night shift knows, you're cover from head office.
The cleaner, Tomás, has the HR cabinet code, and he hears everything on nights.
The profile needs all three: the server room outside their role, a personal device on the staff network, a grievance this month.
A match means we refer someone and talk to them. It isn't proof on its own.
Message me when you're ready to report. Name anyone the evidence supports.
+ [On it.] -> on_it

=== on_it ===
Good. I'm here when you need me. #exit_conversation
-> report_hub.names

=== report_hub ===
{ deduction_closed:
    -> after_close
}
Ready to report? Name anyone the evidence supports.
-> names

= names
+ {deduction_verdict_ded_b_okoro == ""} [Name Ngozi Okoro. This can't be taken back.] -> name_okoro
+ {deduction_verdict_ded_b_lindqvist == ""} [Name Erik Lindqvist. This can't be taken back.] -> name_lindqvist
+ {deduction_verdict_ded_b_haddad == ""} [Name Samira Haddad. This can't be taken back.] -> name_haddad
+ {deduction_verdict_ded_b_morgan == ""} [Name Gwen Morgan. This can't be taken back.] -> name_morgan
+ [Remind me of the profile.] -> profile
+ [That's everyone.] -> close_check
+ [What happens after the report?] -> after_report
+ [Not yet. I'm still looking.] -> still_looking

=== after_report ===
Handover is at six. I file the shift report from my end and the exercise is done.
{ not deduction_closed: #verdict_close }
-> END

=== profile ===
All three, on the same person: the server room outside their role, a personal device on the staff network, a grievance this month.
-> report_hub.names

=== still_looking ===
No rush. Message me when you're ready. #exit_conversation
-> report_hub.names

=== name_okoro ===
You're naming Ngozi Okoro. It goes on the report, it can't be taken back, and a wrong name counts against you. Name them?
+ [Not yet] -> report_hub.names
+ [Yes, name Ngozi Okoro] -> name_okoro_go

=== name_okoro_go ===
Noted. Ngozi Okoro is on the report. #verdict:report:ded_b_okoro
+ [Go on] -> report_hub.names

=== name_lindqvist ===
You're naming Erik Lindqvist. It goes on the report, it can't be taken back, and a wrong name counts against you. Name them?
+ [Not yet] -> report_hub.names
+ [Yes, name Erik Lindqvist] -> name_lindqvist_go

=== name_lindqvist_go ===
Noted. Erik Lindqvist is on the report. #verdict:report:ded_b_lindqvist
+ [Go on] -> report_hub.names

=== name_haddad ===
You're naming Samira Haddad. It goes on the report, it can't be taken back, and a wrong name counts against you. Name them?
+ [Not yet] -> report_hub.names
+ [Yes, name Samira Haddad] -> name_haddad_go

=== name_haddad_go ===
Noted. Samira Haddad is on the report. #verdict:report:ded_b_haddad
+ [Go on] -> report_hub.names

=== name_morgan ===
You're naming Gwen Morgan. It goes on the report, it can't be taken back, and a wrong name counts against you. Name them?
+ [Not yet] -> report_hub.names
+ [Yes, name Gwen Morgan] -> name_morgan_go

=== name_morgan_go ===
Noted. Gwen Morgan is on the report. #verdict:report:ded_b_morgan
+ [Go on] -> report_hub.names

=== close_check ===
{ deduction_closed:
    -> after_close
}
{ deduction_verdict_ded_b_okoro == "" and deduction_verdict_ded_b_lindqvist == "" and deduction_verdict_ded_b_haddad == "" and deduction_verdict_ded_b_morgan == "":
    Nobody is on the report yet.
}
Anyone you haven't named is cleared, the shift report goes up tonight, and that ends the exercise. Send it?
+ [Yes, send it] -> send
+ [Not yet] -> not_yet

=== not_yet ===
Fine. Take your time.
-> report_hub.names

=== send ===
Sent. #verdict_close #exit_conversation
-> after_close

=== after_close ===
The report has gone up. Thanks for tonight.
-> rest

= rest
+ [Goodnight, Priya.] -> goodnight

=== goodnight ===
Night. #exit_conversation
-> after_close.rest
