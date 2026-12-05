// Craig Pickering, account handler, Quayholt open plan. Lines carry his displayName.
// ca16_cooler_talk is the exchange with Sofia Marchetti (needs system, never reached from chat).
VAR ca16_w2_live = false
// Synced scenario global
VAR ca16_craig_choice = ""
VAR heard_ca16_cooler_talk = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ ca16_w2_live && ca16_craig_choice == "": -> ca16_turn }
{ hub_quiet:
    ~ hub_quiet = false
- else:
    Craig Pickering: Water's warm again. Somebody should report it. #delivery: idle grumble, Bristol
}
+ [Leave him to it.]
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== ca16_turn ===
{ heard_ca16_cooler_talk:
    Craig Pickering: She'd know, wouldn't she? What do you reckon? #delivery: conspiratorial, low
- else:
    Craig Pickering: You heard? Ross and Samira, both in with HR this week. Bet they're off to the same place. What do you reckon? #delivery: conspiratorial, low
}
+ [If you're worried about something, take it to your manager. Not the cooler.]
    ~ ca16_craig_choice = "route"
    Craig Pickering: Fair enough. Wasn't going to say anything anyway. #delivery: slightly sheepish
    Craig Pickering: You're right. I'll leave it there. #delivery: a bit sheepish
    -> after_turn
+ [Yeah, I'd heard that too.]
    ~ ca16_craig_choice = "join"
    Craig Pickering: Right? Two in one week. Can't be a coincidence. #delivery: pleased, gossipy
    Craig Pickering: I'll see what else I can dig up. #delivery: pleased, gossipy
    -> after_turn
+ [No idea. Anyway, how's your week?]
    ~ ca16_craig_choice = "change"
    Craig Pickering: Ha. Fine, back to work. #delivery: shrugging
    Craig Pickering: I'll ask around, see what sticks anyway. #delivery: shrugging, already moving on
    -> after_turn

=== after_turn ===
~ hub_quiet = true
#exit_conversation
-> hub

=== ca16_cooler_talk ===
// Craig's ask is keyed on the last line (ca16_cooler_talk:5) in scenario.json.erb and the ca16 r4 route: update both, and the 6000 ms delay, if lines change.
// Exchange lines carry no tags (the validator reads tag text as a line) and each fits one 40-character bubble.
Craig Pickering: Ross and Samira, both in with HR.
Craig Pickering: Same new job, d'you reckon?
Sofia Marchetti: I can't discuss anyone's situation.
Sofia Marchetti: Craig, you know that.
Craig Pickering: That's a yes, then.
Sofia Marchetti: And don't go reading anything into that.
-> DONE
