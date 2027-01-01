// Wendell Briggs, plant engineer (demo_ops_explore).
// key_offer: until he has handed over the jump box key (#give_item:text_file, from his itemsHeld).

VAR jump_key_given = false
// nas_done: scenario global, set when the player signs in to the plant NAS.
VAR nas_done = false
// met_wendell: ink-local first-meeting flag.
VAR met_wendell = false

=== start ===
{ met_wendell:
    # speaker:npc
    Still here. The chiller's still cold.
    -> hub
}
~ met_wendell = true
# speaker:npc
You'll be the tester. Mind the cables.
-> hub

=== hub ===
- (choices)
+ { not jump_key_given and not nas_done } [How do you get onto the plant network?]
    -> key_offer
+ [What's the jump box for?]
    # speaker:npc
    It's got a foot in both networks: the comms room one here and the plant one. The office can reach the comms side, so I sign in to it from my desk and check the chiller from there.
    -> choices
* [What's on the plant NAS?]
    # speaker:npc
    My notes, and the office's backups. They ran out of space, so I let them use it.
    -> choices
+ { nas_done } [I've been through to the NAS. Can we wrap up?]
    -> wrap_confirm
+ [I'll let you get on.]
    # speaker:npc
    Right you are.
    # exit_conversation
    -> END

=== key_offer ===
~ jump_key_given = true
#set_global:jump_key_given:true
#give_item:text_file
# speaker:npc
Through the jump box. Here's the saved key I use. It's in your inventory now.
# speaker:npc
It only works once you can reach the comms room network. The office can't see the plant side directly.
-> hub

=== wrap_confirm ===
# speaker:npc
Once we go through it, that's the demo done. If you want to try pulling the drop box out first, do that now.
+ [Go through it. #ending_check]
    -> debrief
+ [Not yet.]
    # speaker:npc
    Fine. I'm here when you're ready.
    -> hub

=== debrief ===
# speaker:npc
You came in through one wall port, took the front desk PC, read the backup password there, and the jump box did the rest.
# speaker:npc
Put the chiller in your report: it takes set points from anything on the plant network, with no sign-in.
# speaker:npc
The jump box had a cable in both networks, so nothing stood between the office and the plant.
# speaker:npc
Take it off the plant side, or put a firewall there that only lets the chiller checks through. Do that, keep the backup password out of a file, and you'd have stopped at the comms room.
#complete_task:debrief
# exit_conversation
-> END
