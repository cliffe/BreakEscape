// Comes up the slipway to the west quay: met by the server before the talk opens
=== start ===
Runner: I've come up from the slipway with the tide table.
-> hub

=== hub ===
* [I'll take the tide table]
    #give_item:notes
    #complete_task:talk_runner
    Runner: There you are.
    -> hub
+ [Leave] #exit_conversation
    Runner: See you.
    -> hub
