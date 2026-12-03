// SC3 "Hot Desk": HaX, phone handler. Per SC3_CASE_SHEET.md 11.4. Lines carry no self-prefix. Dry, quick,
// warm underneath; never names a suspect, never says how many agents there are.
// Synced scenario global.
VAR sc3_briefed = false
// Synced scenario global.
VAR sc3_hax_cupboard_asked = false
VAR deduction_closed = false

=== start ===
{ deduction_closed:
    -> after_close
}
{ start > 1:
    -> hub
}
Morning. You're signed in as a day member at Quayside Works. Four members could be working the drop.
My laptop's in the meeting pod. The case file holds the Collector profile. Match the records, not the faces.
People here will ask you for little favours. They're a friendly lot.
Don't do favours for anyone you haven't cleared.
A favour for the Collector costs you. They'll use it to clean up: pages go missing, and the drop walks out the door.
You get one call, and I act on every name you give me. Make it count.
-> hub.choices

=== hub ===
{ deduction_closed:
    -> after_close
}
-> choices

= choices
+ {not deduction_closed} [Where do I start?] -> start_tip
+ {not sc3_hax_cupboard_asked and not deduction_closed} [Get me a pass for the IT cupboard.] -> cupboard_pass
+ {not deduction_closed} [Read me the profile again.] -> profile
+ {not deduction_closed} [Show me the case file.] -> board
+ [Talk later.] -> bye

=== start_tip ===
The floor plan on the wall first. Then the members' PC: the forum shows where each post was sent from.
The key to those records is behind the IT cupboard door.
I can get building IT to send you a pass; it takes a minute or two. Or someone here will open it for a favour.
-> hub.choices

=== cupboard_pass ===
~ sc3_hax_cupboard_asked = true
On it. Keep reading; I'll buzz you. #set_global:sc3_hax_cupboard_asked:true
-> hub.choices

=== profile ===
The Collector sits near the post shelf, posts as the drop handle, and signed for the drop parcel.
All three, or it isn't them. Two out of three is just a busy office.
-> hub.choices

=== board ===
Go on, open it. #trigger_minigame:case-file\|mode=deduction
It's all there. Come back when you've read it.
-> hub.choices

=== bye ===
Right. I'll be here, pretending this coffee is drinkable. #exit_conversation
-> hub.choices

=== after_close ===
The case is with me now. Good work today.
+ [Thanks, HaX.] #exit_conversation
    -> after_close
