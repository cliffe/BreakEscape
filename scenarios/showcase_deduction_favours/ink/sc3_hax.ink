// SC3 "Hot Desk": HaX, phone handler. Per SC3_CASE_SHEET.md 11.4. Lines carry no self-prefix. Dry, quick,
// warm underneath; never names a suspect, never says how many agents there are.
// Synced scenario global.
VAR sc3_briefed = false
VAR deduction_closed = false

=== start ===
{ deduction_closed:
    -> after_close
}
{ start > 1:
    -> hub
}
Morning. You're in as a day member at Quayside Works. Four members could be running the drop.
The board on my laptop in the meeting pod holds the Collector profile. Match the records, not the faces.
Don't do favours for anyone you haven't cleared.
You get one call, and I act on every name you give me. Make it count.
-> hub.choices

=== hub ===
{ deduction_closed:
    -> after_close
}
-> choices

= choices
+ {not deduction_closed} [Where do I start?] -> start_tip
+ {not deduction_closed} [Read me the profile again.] -> profile
+ {not deduction_closed} [Show me the case file.] -> board
+ [Talk later.] -> bye

=== start_tip ===
The floor plan on the wall first. Then see what's locked at reception.
Your kit has a pick that likes old desk locks. Use it before you owe anyone anything.
-> hub.choices

=== profile ===
The Collector sits near the post shelf, posts as the drop handle, and signed for the drop parcel.
All three parts, or it isn't them. Two out of three is a coincidence.
-> hub.choices

=== board ===
Go on, open it. #trigger_minigame:case-file\|mode=deduction
It's all there. Come back when you've read it.
-> hub.choices

=== bye ===
Right. I'll be here. #exit_conversation
-> hub.choices

=== after_close ===
The case is with me now. Good work.
+ [Thanks, HaX.] #exit_conversation
    -> after_close
