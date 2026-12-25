// Test contact with a shownName: the player sees "Unknown number" until test_caller_named is set.
VAR call_answer_seconds = 0
VAR call_is_callback = false
VAR test_caller_named = false

=== hub ===
+ [Are you still there?]
    I'm here.
    -> hub

=== first_call ===
{call_is_callback: Thanks for calling back.}
{call_answer_seconds > 10: You took a while to pick up.}
I've been trying to reach you about the delivery.
+ [Who is this?]
    It's Victor. Victor Hale. #set_global:test_caller_named:true
    Save the number this time. #complete_task:ask_name
    #exit_conversation
    -> hub
+ [I can't talk now.]
    Another time, then.
    #exit_conversation
    -> hub

=== second_call ===
{call_is_callback: You rang back.}
{call_answer_seconds > 10: I nearly gave up.}
This one is from a withheld line.
+ [Goodbye.]
    Goodbye.
    #exit_conversation
    -> hub

=== first_voicemail ===
voice: I rang and got no answer. Ring me back when you can.
-> hub

=== second_voicemail ===
voice: A message from a withheld line. Check your texts.
-> hub
