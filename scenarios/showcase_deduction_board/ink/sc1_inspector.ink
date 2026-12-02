// SC1 "The Last Course": Inspector Dace (phone handler). Structure per SC1_CASE_SHEET.md section 11.3.
// Phone lines: no self-prefix. The study code is said only inside { sc1_dace_briefed: } blocks and stays
// re-askable. Every choice that could act is behind not deduction_closed. "I'm ready" asks first, with
// "Not yet" as the first (safe) choice; the arrival is set on the confirm (stitch come_now.go).
// Synced scenario global.
VAR sc1_dace_briefed = false
// Synced scenario global.
VAR sc1_inspector_here = false
VAR sc1_study_seen = false
VAR deduction_closed = false
// Synced scenario global.
VAR deduction_solved = false
VAR se_intel_sc1_partner_at_nine = false
VAR deduction_decidable_sc1_niece = false
VAR deduction_decidable_sc1_partner = false
VAR deduction_decidable_sc1_cook = false
VAR deduction_decidable_sc1_doctor = false

=== start ===
{ deduction_closed:
    -> after_close
}
{ sc1_dace_briefed:
    -> hub
}
-> first_call

=== first_call ===
~ sc1_dace_briefed = true
Inspector Dace. There's a tree across the Hollowmere road, so I'm a few minutes out. More if the tree wins. #set_global:sc1_dace_briefed:true
Here's what I need: one name, and your reasons. The profile is on your board. Match it; don't guess at it.
I act on every name you give me, so make it the right one.
{ sc1_dace_briefed:
    You'll want the study. Sir Aubrey gave the station its door code after his break-in. It's 1847.
}
Make the call on the case file in the dining room, once I'm there.
-> hub.topics

=== hub ===
{ sc1_inspector_here:
    Dace. I'm in the drive, dripping on the gravel. The case file's yours when you're ready.
- else:
    Dace. Still on the road, still raining. Go on.
}
-> topics

= topics
+ {not deduction_closed} [What's the study code again?] -> code
+ {not deduction_closed} [Read me what's on your board.] -> board
+ {not deduction_closed} [Where do I stand on each guest?] -> nudge
+ {sc1_study_seen and not deduction_closed} [I've been in the study.] -> study
+ {not sc1_inspector_here and not deduction_closed} [I'm ready. Get here as fast as you can.] -> come_now
+ [I'll call you back.] -> bye

=== code ===
{ sc1_dace_briefed:
    1847, for the study door. Same as before.
}
-> hub.topics

=== board ===
Go on, open it. I'm listening. #trigger_minigame:case-file\|mode=deduction
Right. Keep going.
-> hub.topics

=== nudge ===
{ deduction_decidable_sc1_niece:
    Pellow can be settled on what you hold.
- else:
    Don't name Pellow on a hunch; it isn't settled yet.
}
{ deduction_decidable_sc1_partner:
    Thorne can be settled on what you hold.
- else:
    Don't name Thorne on a hunch; it isn't settled yet.
}
{ deduction_decidable_sc1_cook:
    Kestrel can be settled on what you hold.
- else:
    Don't name Kestrel on a hunch; it isn't settled yet.
}
{ deduction_decidable_sc1_doctor:
    Lark can be settled on what you hold.
- else:
    Don't name Lark on a hunch; it isn't settled yet.
}
Settle what you can before I get there.
-> hub.topics

=== study ===
Sir Aubrey wrote his letters at that desk. If there's a last one, read it. Families always ask what it said.
And if he left a PIN on a sticky note again, that's how half my burglaries start.
-> hub.topics

=== come_now ===
Once I'm there, I'll want your call on every guest, and I'll act on it. Sure you're ready?
+ [Not yet. Give me a little longer.]
    Fine. I'll take the bends gently. Say the word when you're sure.
    -> hub.topics
+ [Yes. Come now.] -> go

= go
~ sc1_inspector_here = true
Then I'm putting my foot down. Watch for headlights. #set_global:sc1_inspector_here:true
Have the case file open when I walk in.
-> hub.topics

=== bye ===
Right. Message me if anything turns up. Keep everyone away from their cars. #exit_conversation
-> hub.topics

=== after_close ===
{ not se_intel_sc1_partner_at_nine:
    For the file: Thorne was at the end of that corridor at nine. #grant_fact:sc1_partner_at_nine
}
{ deduction_solved:
    You did the hard part. Go and get some sleep.
- else:
    It's with me now. I'll do what I can.
}
+ [Goodnight, Inspector.]
    Goodnight. Lock up behind me. #exit_conversation
    -> after_close
