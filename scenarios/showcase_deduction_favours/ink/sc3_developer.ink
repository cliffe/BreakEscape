// SC3 "Hot Desk": Dario Pike, freelance developer (an asker, the guilty member). Per SC3_CASE_SHEET.md 11.1, 11.2.
// Identical shape to Halloway's. The code 4417 is said only inside { sc3_developer_asked: } blocks. His
// reward (the IT cupboard door, the tip) comes from the server, not from ink.
VAR deduction_closed = false
VAR se_intel_sc3_developer_desk = false
VAR deduction_favour_sc3_developer = false
// Synced scenario global.
VAR sc3_developer_asked = false
// Synced scenario global.
VAR sc3_has_charger_box = false

=== start ===
Dario Pike: Hi. Headphones are on, but I can still hear you. Mostly.
-> hub.topics

=== hub ===
Dario Pike: Oh, hello again. Build's running, so I'm all yours.
-> topics

= topics
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ [What are you building?] -> ask_own
+ {se_intel_sc3_developer_desk and not sc3_developer_asked and not deduction_favour_sc3_developer and not deduction_closed} [Need a hand with anything?] -> ask_favour
+ {sc3_developer_asked} [What's the locker-room code again?] -> code_again
+ {sc3_developer_asked and sc3_has_charger_box and not deduction_favour_sc3_developer and not deduction_closed} [Here's your box from locker 3.] -> favour_done
+ [Leave it there.] -> leave

=== ask_shelf ===
Dario Pike: Not really. Headphones on, eyes on the screen. I don't watch shelves.
Dario Pike: Rule of mine: what's not on my desk is not my problem.
-> hub.topics

=== ask_own ===
Dario Pike: A game, at weekends. You run a lighthouse and keep the ships off the rocks. Sounds easy. It isn't.
Dario Pike: Nobody has finished it yet, including me.
-> hub.topics

=== ask_favour ===
~ sc3_developer_asked = true
Dario Pike: Now you mention it, yes. My charger is in locker 3. It never latches properly. #set_global:sc3_developer_asked:true
{ sc3_has_charger_box:
    Dario Pike: Oh, you've got it already. Hand it over and I'll open the IT cupboard for you. The forum's admin console is in there.
- else:
    Dario Pike: Fetch it and I'll open the IT cupboard for you. The forum's admin console is in there.
}
{ sc3_developer_asked:
    Dario Pike: Locker room code is 4417. Lockers are along the back wall.
}
-> hub.topics

=== code_again ===
{ sc3_developer_asked:
    Dario Pike: 4417. Four, four, one, seven. Easy to remember, hard to forget.
}
-> hub.topics

=== favour_done ===
Narrator: You hand it over. #deduction_favour
Dario Pike: Cheers. Careful with that one, it's precious cargo. Don't shake it.
Dario Pike: The IT cupboard's open now. Go and have a look at that console.
-> hub.topics

=== leave ===
Dario Pike: Right. Back to the build. #exit_conversation
-> hub.topics
