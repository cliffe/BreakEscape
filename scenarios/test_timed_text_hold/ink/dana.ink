// test_timed_text_hold: a person NPC for the player to chat to while HaX's texts come due.
=== start ===
Dana: Got a minute? Take your time, I'm not going anywhere.
-> hub

=== hub ===
+ [Ask about the day.]
    Dana: Quiet so far. Ask me again if you like.
    -> hub
+ [Ask about the printer.]
    Dana: Jammed since Monday. Nobody owns it.
    -> hub
+ [That's all.]
    Dana: See you around.
    #exit_conversation
    -> DONE
