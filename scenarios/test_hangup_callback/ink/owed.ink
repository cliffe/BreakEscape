// test_hangup_callback, contact (a). Hang up at the choice: the phone leaves "Call back". Dial it: the
// call replays from the top, and the choice sets owed_done, which clears the button (callbackWhen).
VAR call_answer_seconds = 0
VAR call_is_callback = false
VAR owed_done = false

=== start ===
Owed here. Text me if you need anything.
+ [Anything new?]
    Nothing yet.
    -> start

=== owed_call ===
// lint: call-knot
{call_is_callback: Thanks for ringing back. Here it is again.|Owed here. I have news.}
This is the second line. The answer is still to come.
+ [Tell me.]
    ~ owed_done = true
    The vault code is in the red folder.
    #exit_conversation
    -> DONE
+ [Not now.]
    ~ owed_done = true
    Fine. Goodbye.
    #exit_conversation
    -> DONE
