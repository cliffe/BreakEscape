// test_greyed_choices: seven choices, four greyed until their global is true.
VAR icons_1 = false
VAR icons_2 = false
VAR icons_3 = false
VAR icons_4 = false

=== start ===
Jo: Hello. What do you need?
-> hub

=== hub ===
+ [Who was here last night? #needs:icons_1 #needs_reason:needs_short #kind:ask]
    Jo: Only the porter.
    -> hub
+ [Can I help with anything? #kind:help]
    ~ icons_2 = true
    Jo: Yes. Now ask about the key.
    -> hub
+ [Where is the spare key? #needs:icons_2 #needs_reason:needs_mid_a #kind:show]
    Jo: In the blue tin.
    -> hub
+ [You were in the store room. #needs:icons_3 #needs_reason:needs_long #kind:accuse]
    Jo: All right. I was.
    -> hub
+ [Nice weather. #kind:say]
    Jo: I can't tell you that yet.
    -> hub
+ [I'm here to check the alarm. #needs:icons_4 #needs_reason:needs_mid_b #kind:trick]
    Jo: Go ahead.
    -> hub
+ [Goodbye. #kind:leave]
    Jo: Bye.
    #exit_conversation
    -> hub
