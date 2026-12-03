// Fixture A, "Open evening" (deduction plan §9.2, §7.3, §7.5, §7.8): HaX, a phone contact.
// No speaker prefix on a phone contact's own lines; each line at most 25 words.
// - start: the briefing (timedConversation on a_briefed): the charm line and "Don't do favours for
//   anyone you haven't cleared." After the close, start goes to after_close; a second run of start
//   goes to hub (as fixture B's handler does).
// - hub re-offers the key choice (neutral global, neutral words) and the forced exit. A reopen
//   resumes at the knot that held the last choices, so hub reads deduction_closed at its top, and
//   after_close is a resting knot of its own: after the close nothing here changes an outcome (KA-R1-2).
// - key_seen: the unique-item choice (§7.8), stored in a_key_choice. An event mapping can open it
//   directly, so it reads deduction_closed at its top too (KA-R2-1). Confront and seize are verdicts
//   (a phone verdict names the suspect); follow is not. The knot names Okafor and ships whole (§13.8).
// - key_seen, close_check and thrown_out put the reversible choice first (KA-R3-3): an unasked prompt
//   never offers an instant verdict or close as its first option.
// - close_check and thrown_out: warned closes, each with a "Not yet" sibling (DL12). #unlock_door and
//   #set_global come before #verdict_close on the line (DL12).
VAR a_key_sighted = false
VAR a_key_choice = ""
VAR a_thrown_out = false
VAR a_got_out = false
VAR deduction_closed = false
VAR deduction_verdict_ded_a_okafor = ""

=== start ===
{ deduction_closed:
    -> after_close
}
{ start > 1:
    -> hub
}
You're in. Five guests, three profiles, and the board keeps count. Match the clues to the profiles, not the faces.
A Courier carrying the Codex can't carry a ward charm with it. The charm and the book don't travel together.
Don't do favours for anyone you haven't cleared.
-> hub

=== hub ===
{ deduction_closed:
    -> after_close
}
-> choices

= choices
// "Nothing for now." comes first, so skimming the briefing can never start a close (bridge run).
+ [Nothing for now.] -> hub_wait
+ {a_key_sighted and not deduction_closed and deduction_verdict_ded_a_okafor == "" and a_key_choice == ""} [About the key] -> key_seen
+ {a_thrown_out and not deduction_closed} [They're onto me. Get me out.] -> thrown_out
+ {not deduction_closed} [I'm ready for the sanctum.] -> close_check

=== hub_wait ===
Stay sharp, and keep your drink in your hand. Nobody suspects someone holding a glass. #exit_conversation
-> hub

=== key_seen ===
{ deduction_closed:
    -> after_close
}
That's the brass key on the lecture hall feed, and Okafor is slipping it into her pocket. There's only one. Your call.
+ [Leave her be and watch where she goes]
    ~ a_key_choice = "follow"
    Watching, then. She still needs naming before the night is out.
    -> hub
+ [Confront her now. This can't be taken back.]
    ~ a_key_choice = "confront"
    Then go and face her down. I'll be listening. #verdict:accuse:ded_a_okafor
    -> key_after
+ [Have it taken off her at the door tonight. This can't be taken back.]
    ~ a_key_choice = "seize"
    Consider it done. She won't leave the building with it. #verdict:act:ded_a_okafor
    -> key_after

=== key_after ===
+ [Go on] -> hub

=== close_check ===
Once you go in, you can't come back out to question anyone. Anyone you haven't named stays free.
+ [Not yet, I want to check something]
    Take your time. The candles will keep.
    -> hub
+ [Go in]
    Opening the sanctum now. Mind the candles. #unlock_door:a_sanctum #verdict_close
    -> after_close

=== thrown_out ===
You've burned the evening. They know what you're asking, and they've stopped smiling. Get out now?
+ [Not yet]
    Your neck. Message me when you've had enough.
    -> hub
+ (get_out) [Get out]
    Out you come. Side door, then don't look back. #set_global:a_got_out:true #verdict_close
    -> after_close

=== after_close ===
{ thrown_out.get_out:
    You're clear of the lodge, and the case is closed. Whatever they light down there, they light it without you.
- else:
    The case is closed. The sanctum is through the archive, and the altar ends the evening.
}
-> rest

= rest
+ [Signing off.] -> signing_off

=== signing_off ===
Night. And don't touch the candles. Some of them aren't wax. #exit_conversation
-> after_close.rest
