// Stub for checkpoint 1 of P10-K-A (fixture A data): HaX, a phone contact. Knots, choices, conditions and
// tags only; checkpoint 2 writes the story. No speaker prefix on a phone contact's own lines.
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
Five guests, three profiles. A Courier carrying the Codex can't carry a ward charm with it.
Don't do favours for anyone you haven't cleared.
-> hub

=== hub ===
+ {a_key_sighted and deduction_verdict_ded_a_okafor == "" and a_key_choice == ""} [About the key] -> key_seen
+ {a_thrown_out and not deduction_closed} [They're onto me. Get me out.] -> thrown_out
+ {not deduction_closed} [I'm ready for the sanctum.] -> close_check
+ [Nothing for now.] -> hub_wait

=== hub_wait ===
Stay sharp. #exit_conversation
-> hub

=== key_seen ===
That's the brass key on the feed, and Okafor is pocketing it. Your call.
+ [Confront her now. This can't be taken back.]
    ~ a_key_choice = "confront"
    You face her down. #verdict:accuse:ded_a_okafor
    -> key_after
+ [Have it taken off her at the door tonight. This can't be taken back.]
    ~ a_key_choice = "seize"
    I'll have it done. #verdict:act:ded_a_okafor
    -> key_after
+ [Leave her be and watch where she goes]
    ~ a_key_choice = "follow"
    Watching, then. She still needs naming before the night is out.
    -> hub

=== key_after ===
+ [Go on] -> hub

=== close_check ===
Once you go in, you can't come back out to question anyone. Anyone you haven't named stays free.
+ [Go in]
    Opening the sanctum now. #unlock_door:a_sanctum #verdict_close
    -> after_close
+ [Not yet, I want to check something]
    -> hub

=== thrown_out ===
You've burned the evening. Get out now?
+ [Get out]
    Out you come. #set_global:a_got_out:true #verdict_close
    -> after_close
+ [Not yet]
    -> hub

=== after_close ===
The case is closed. Finish it.
-> hub_wait
