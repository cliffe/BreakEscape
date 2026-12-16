// Test: NPC portrait gestures. A `# gesture:<name>` tag plays that gesture from the speaker's
// spriteGestures sheet with the line it sits on; the mouth and blinks keep moving over it.
VAR given_lockpick = false

=== start ===
# speaker:npc
Hi, I'm Kevin. Need something?
-> hub

=== hub ===
+ {not given_lockpick} [Can I borrow a lockpick set?]
    ~ given_lockpick = true
    #give_item:lockpick
    #gesture:give
    # speaker:npc
    Here you go. That kit opens most of the cabinets on this floor, so bring it back when you're done.
    -> hub
+ [Show me that again.]
    #gesture:give
    # speaker:npc
    Like this.
    -> hub
+ [Try a gesture you don't have.]
    #gesture:juggle
    # speaker:npc
    I don't know that one, so I just stand here.
    -> hub
+ [Bye.] #exit_conversation
    # speaker:npc
    See you.
    -> hub
