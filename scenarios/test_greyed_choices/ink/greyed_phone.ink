// test_greyed_choices: seven choices, four greyed until their global is true.
VAR phone_1 = false
VAR phone_2 = false
VAR phone_3 = false
VAR phone_4 = false

=== start ===
Hello. What do you need?
-> hub

=== hub ===
+ [Who was here last night? #needs:phone_1 #needs_reason:needs_short]
    Only the porter.
    -> hub
+ [Can I help with anything?]
    ~ phone_2 = true
    Yes. Now ask about the key.
    -> hub
+ [Where is the spare key? #needs:phone_2 #needs_reason:needs_mid_a]
    In the blue tin.
    -> hub
+ [You were in the store room. #needs:phone_3 #needs_reason:needs_long]
    All right. I was.
    -> hub
+ [Nice weather.]
    I can't tell you that yet.
    -> hub
+ [I'm here to check the alarm. #needs:phone_4 #needs_reason:needs_mid_b]
    Go ahead.
    -> hub
+ [Goodbye.]
    Bye.
    #exit_conversation
    -> hub
