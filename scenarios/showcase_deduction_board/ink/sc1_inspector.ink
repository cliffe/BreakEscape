// SC1 "The Last Course": Inspector Dace (phone handler). STUB: placeholder lines, final structure, tags and
// gates per SC1_CASE_SHEET.md section 11.3. The ink agent writes the real dialogue. Phone lines: no self-prefix.
// Synced scenario global.
VAR sc1_dace_briefed = false
// Synced scenario global.
VAR sc1_inspector_here = false
VAR sc1_study_seen = false
VAR deduction_closed = false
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
A tree is down on the road and I am a few minutes out. I need one name. #set_global:sc1_dace_briefed:true
The board holds the profile.
Name the wrong guest and the poisoner walks out with the storm, and I act on every name you give me.
{ sc1_dace_briefed:
    Sir Aubrey gave the station the study code after a break-in. It is 1847.
}
-> hub.topics

=== hub ===
Dace here. Go on.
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
    It is 1847, the study door.
}
-> hub.topics

=== board ===
Go on, open it, I'm listening. #trigger_minigame:case-file\|mode=deduction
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
One call, so make it count.
-> hub.topics

=== study ===
Sir Aubrey wrote his letters there. If there is a last one, read it. Families ask.
-> hub.topics

=== come_now ===
~ sc1_inspector_here = true
I will put my foot down. Watch for headlights. #set_global:sc1_inspector_here:true
-> hub.topics

=== bye ===
Right. Call when you need me. #exit_conversation
-> hub.topics

=== after_close ===
The case is with me now. Get some sleep.
+ [Goodnight, Inspector.]
    Goodnight. #exit_conversation
    -> after_close
