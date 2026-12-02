// STUB (P10-K-C data). P10-K-C ink writes the story; knots, tags and gates are the contract.
// Phone ink: HaX's own lines carry no prefix (§7.8). Every knot returns to the hub.
VAR c_keycard_revoked = false
VAR c_comms_locked = false
VAR c_pull_out = false
VAR c_leaving = false
VAR deduction_closed = false
VAR c_waiting_ded_c_ahmed = false
VAR c_waiting_ded_c_novak = false
VAR c_waiting_ded_c_baptiste = false
VAR c_released_ded_c_ahmed = false
VAR c_released_ded_c_novak = false
VAR c_released_ded_c_baptiste = false
VAR c_out_ded_c_ahmed = false
VAR c_out_ded_c_baptiste = false
VAR ded_c_ahmed_wary = false
VAR ded_c_baptiste_wary = false

=== start ===
Safe house. Three field contacts share it with you. Stub brief.
Sleeper: Carries a cult-issued burner (there is one), or went to the quarry site and has no verified alibi for the night of the leak.
Trust no one.
-> hub

=== hub ===
{ c_waiting_ded_c_ahmed: Ahmed's in there. }
{ c_waiting_ded_c_novak: Novak's in there. }
{ c_waiting_ded_c_baptiste: Baptiste's in there. }
+ {(c_waiting_ded_c_ahmed or c_waiting_ded_c_novak or c_waiting_ded_c_baptiste) and not c_comms_locked} [Lock the comms room with whoever is waiting inside] -> lock_comms
+ {c_waiting_ded_c_ahmed and not c_comms_locked} [Let Ahmed go] -> release_ahmed
+ {c_waiting_ded_c_novak and not c_comms_locked} [Let Novak go] -> release_novak
+ {c_waiting_ded_c_baptiste and not c_comms_locked} [Let Baptiste go] -> release_baptiste
+ {c_keycard_revoked and (c_waiting_ded_c_ahmed or c_out_ded_c_ahmed or c_released_ded_c_ahmed or ded_c_ahmed_wary) and (c_waiting_ded_c_baptiste or c_out_ded_c_baptiste or c_released_ded_c_baptiste or ded_c_baptiste_wary)} [I need the office code.] -> office_code
+ {c_pull_out and not c_leaving and not deduction_closed} [About getting out.] -> pull_out
+ [Talk later.] -> bye

=== lock_comms ===
Stub. Lock it?
+ [Lock it.]
    Locked. #set_global:c_comms_locked:true
    + + [Go on] -> hub
+ [Not yet] -> hub

=== release_ahmed ===
I open the back door, he walks, and he's done with us. You won't get him back on this. Sure?
+ [Let him go. I can't take this back.]
    Done. He's out of it. #set_global:c_waiting_ded_c_ahmed:false #set_global:c_released_ded_c_ahmed:true
    + + [Go on] -> hub
+ [Not yet] -> hub

=== release_novak ===
I open the back door, she walks, and she's done with us. You won't get her back on this. Sure?
+ [Let her go. I can't take this back.]
    Done. She's out of it. #set_global:c_waiting_ded_c_novak:false #set_global:c_released_ded_c_novak:true
    + + [Go on] -> hub
+ [Not yet] -> hub

=== release_baptiste ===
I open the back door, she walks, and she's done with us. You won't get her back on this. Sure?
+ [Let her go. I can't take this back.]
    Done. She's out of it. #set_global:c_waiting_ded_c_baptiste:false #set_global:c_released_ded_c_baptiste:true
    + + [Go on] -> hub
+ [Not yet] -> hub

=== office_code ===
The office is 5183. Stub.
-> hub

=== pull_out ===
You've turned on two of our own. Get out now?
+ [Get out]
    Stub. Extraction's on its way. #set_global:c_leaving:true #set_global:c_comms_locked:true #verdict_close
    -> hub
+ [Not yet]
    Then I'll be here when you're ready to go.
    -> hub

=== bye ===
Stub. #exit_conversation
-> hub
