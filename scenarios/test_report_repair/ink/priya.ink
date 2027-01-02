=== start ===
# speaker:npc
Morning. I'm not much use until I've had a coffee.
-> hub

=== hub ===
+ [How's it going?]
    # speaker:npc
    Fine. Lots of email.
    -> hub
+ [See you later.] #exit_conversation
    # speaker:npc
    Bye.
    -> hub
