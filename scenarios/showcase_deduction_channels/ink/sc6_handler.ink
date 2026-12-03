// SC6 "Referral": Agent HaX (phone handler). Structure per SC6_CASE_SHEET.md section 11.2.
// Phone lines: no self-prefix. Every choice that acts reads deduction_closed. The referral is marked locally
// (sc6_referred_<s>) because deduction_verdict_<s> arrives from the server after the choice list is built.
// A name drops off the referral list once referred (the local sc6_referred_<s> or the server's verdict).
// Synced scenario global.
VAR sc6_briefed = false
// Synced scenario global.
VAR sc6_roe_signed = false
// Synced scenario global.
VAR sc6_pack_visited = false
// Synced scenario global.
VAR sc6_test_note_sent = false
// Synced scenario global.
VAR sc6_concern_done = false
// Synced scenario global.
VAR sc6_referrals_done = false
VAR deduction_closed = false
VAR deduction_verdict_sc6_designer = ""
VAR deduction_verdict_sc6_intern = ""
VAR deduction_verdict_sc6_lead = ""
VAR deduction_verdict_sc6_admin = ""
// Synced scenario global.
VAR sc6_referred_sc6_designer = false
// Synced scenario global.
VAR sc6_referred_sc6_intern = false
// Synced scenario global.
VAR sc6_referred_sc6_lead = false
// Synced scenario global.
VAR sc6_referred_sc6_admin = false
VAR deduction_decidable_sc6_designer = false
VAR deduction_decidable_sc6_intern = false
VAR deduction_decidable_sc6_lead = false
VAR deduction_decidable_sc6_admin = false

=== start ===
{ deduction_closed:
    -> after_close
}
{ sc6_briefed:
    -> hub
}
-> first_call

=== first_call ===
HaX here. A design file has leaked from Brightwater Optics. Dr Hale-Okoro is in reception; she will take you through the rules.
We're running their awareness test, by their rules. It isn't a trap for anyone. A click is never a disciplinary finding.
The log tells us which phones aren't enrolled. That's all we take from it.
-> hub.topics

=== hub ===
HaX. Kettle's on. What have you got?
-> topics

= topics
+ {not deduction_closed} [Read me the board.] -> board
+ {not deduction_closed} [Where do I stand on the team?] -> nudge
+ {sc6_concern_done and not deduction_closed} [Send HR your referrals] -> referrals
+ [Talk later.] -> bye

=== roe_signed ===
Signed. Good. One warning for the review form: 'No further action' clears them for good. Only mark it when you're sure.
The simulation PC is in the HR office. Use the keys Dr Hale-Okoro gave you. #exit_conversation
-> hub.topics

=== results_in ===
Results are coming in on the console. When you've seen them, tell the team: their noticeboard screen's in the design office. #exit_conversation
-> hub.topics

=== concern_reply ===
You sent HR the facts. The referral is theirs to make, with you.
-> referrals

=== referrals ===
Anyone you name goes to HR for interview, and that can't be taken back. Who are we sending?
+ [Not yet. I'll come back to it.]
    Fine. The list's on my hub when you want it. #exit_conversation
    -> hub.topics
+ {not deduction_closed and not sc6_referred_sc6_designer and deduction_verdict_sc6_designer == ""} [Refer Callum Reyes] -> ref_designer
+ {not deduction_closed and not sc6_referred_sc6_intern and deduction_verdict_sc6_intern == ""} [Refer Joss Amari] -> ref_intern
+ {not deduction_closed and not sc6_referred_sc6_lead and deduction_verdict_sc6_lead == ""} [Refer Fern Whitlock] -> ref_lead
+ {not deduction_closed and not sc6_referred_sc6_admin and deduction_verdict_sc6_admin == ""} [Refer Ollie Baird] -> ref_admin
+ [That's everyone] -> ref_done

=== ref_designer ===
{ sc6_referred_sc6_designer or deduction_verdict_sc6_designer != "":
    Callum's call is already with HR.
    -> referrals
}
You're sending Callum Reyes to HR for interview. It goes on their record and can't be taken back. Sure?
+ [Not yet] -> referrals
+ [Yes, refer Callum] -> ref_designer_go

=== ref_designer_go ===
~ sc6_referred_sc6_designer = true
Sending Callum to HR. #set_global:sc6_referred_sc6_designer:true #verdict:report:sc6_designer
That name's with HR now. Anyone else?
-> referrals

=== ref_intern ===
{ sc6_referred_sc6_intern or deduction_verdict_sc6_intern != "":
    Joss's call is already with HR.
    -> referrals
}
You're sending Joss Amari to HR for interview. It goes on their record and can't be taken back. Sure?
+ [Not yet] -> referrals
+ [Yes, refer Joss] -> ref_intern_go

=== ref_intern_go ===
~ sc6_referred_sc6_intern = true
Sending Joss to HR. #set_global:sc6_referred_sc6_intern:true #verdict:report:sc6_intern
That name's with HR now. Anyone else?
-> referrals

=== ref_lead ===
{ sc6_referred_sc6_lead or deduction_verdict_sc6_lead != "":
    Fern's call is already with HR.
    -> referrals
}
You're sending Fern Whitlock to HR for interview. It goes on their record and can't be taken back. Sure?
+ [Not yet] -> referrals
+ [Yes, refer Fern] -> ref_lead_go

=== ref_lead_go ===
~ sc6_referred_sc6_lead = true
Sending Fern to HR. #set_global:sc6_referred_sc6_lead:true #verdict:report:sc6_lead
That name's with HR now. Anyone else?
-> referrals

=== ref_admin ===
{ sc6_referred_sc6_admin or deduction_verdict_sc6_admin != "":
    Ollie's call is already with HR.
    -> referrals
}
You're sending Ollie Baird to HR for interview. It goes on their record and can't be taken back. Sure?
+ [Not yet] -> referrals
+ [Yes, refer Ollie] -> ref_admin_go

=== ref_admin_go ===
~ sc6_referred_sc6_admin = true
Sending Ollie to HR. #set_global:sc6_referred_sc6_admin:true #verdict:report:sc6_admin
That name's with HR now. Anyone else?
-> referrals

=== ref_done ===
{ not sc6_referred_sc6_designer and not sc6_referred_sc6_intern and not sc6_referred_sc6_lead and not sc6_referred_sc6_admin and deduction_verdict_sc6_designer == "" and deduction_verdict_sc6_intern == "" and deduction_verdict_sc6_lead == "" and deduction_verdict_sc6_admin == "":
    -> none_referred
}
-> ref_close

= none_referred
You're referring no one. The review form clears whoever you mark. Sure?
+ [Not yet] -> referrals
+ [Sure. No referrals.] -> ref_close

=== ref_close ===
~ sc6_referrals_done = true
Then the review form is next: the PC in the HR office. Mark everyone, then send it. #set_global:sc6_referrals_done:true #exit_conversation
-> hub.topics

=== board ===
Go on, open it. I'll wait. #trigger_minigame:case-file\|mode=deduction
Right. Keep going. Facts first, names after.
-> hub.topics

=== nudge ===
{ deduction_decidable_sc6_designer:
    Callum can be settled on what you hold.
- else:
    Don't call Callum yet; it isn't settled.
}
{ deduction_decidable_sc6_intern:
    Joss can be settled on what you hold.
- else:
    Don't call Joss yet; it isn't settled.
}
{ deduction_decidable_sc6_lead:
    Fern can be settled on what you hold.
- else:
    Don't call Fern yet; it isn't settled.
}
{ deduction_decidable_sc6_admin:
    Ollie can be settled on what you hold.
- else:
    Don't call Ollie yet; it isn't settled.
}
A referral is a step, not a verdict.
-> hub.topics

=== bye ===
Right. Message me if anything turns up. #exit_conversation
-> hub.topics

=== after_close ===
HR has the review. The interviews are theirs now. Good work.
Dr Hale-Okoro's back in reception, if you want to hand it over in person.
+ [Thanks, HaX.]
    Any time. #exit_conversation
    -> after_close
