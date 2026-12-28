// test_greyed_choices: seven choices, four greyed until their global is true.
VAR plain_1 = false
VAR plain_2 = false
VAR plain_3 = false
VAR plain_4 = false

=== start ===
Sam: Hello. What do you need?
-> hub

=== hub ===
+ [Who was here last night? #needs:plain_1 #needs_reason:needs_short]
    Sam: Only the porter.
    -> hub
+ [Can I help with anything?]
    ~ plain_2 = true
    Sam: Yes. Now ask about the key.
    -> hub
+ [Where is the spare key? #needs:plain_2 #needs_reason:needs_mid_a]
    Sam: In the blue tin.
    -> hub
+ [You were in the store room. #needs:plain_3 #needs_reason:needs_long]
    Sam: All right. I was.
    -> hub
+ [Nice weather.]
    Sam: I can't tell you that yet.
    -> hub
+ [I'm here to check the alarm. #needs:plain_4 #needs_reason:needs_mid_b]
    Sam: Go ahead.
    -> hub
+ [Goodbye.]
    Sam: Bye.
    #exit_conversation
    -> hub
