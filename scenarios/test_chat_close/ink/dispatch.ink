// test_chat_close, contact dispatch (chat-close cluster, line 81): a call that diverts into the home knot.
// start is the text thread's menu (the home knot). divert_call talks, then falls into start: the call
// must hang up there ("Call ended") and the thread shows the menu. stay_call is the guard: it stays
// in its own knots and ends on #exit_conversation as before.
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== start ===
Dispatch here. Pick a line to try.
+ [Ring me: the call drifts back to this menu.]
    #place_call:divert_call
    -> DONE
+ [Ring me: the call stays in its own knots.]
    #place_call:stay_call
    -> DONE
+ [Anything new?]
    Nothing new. Ring me when it matters.
    -> start

=== divert_call ===
// lint: call-knot
Dispatch: Right, listen. The van leaves at six.
+ [Understood.]
    Dispatch: Good. I'll put the rest in a text.
    -> start

=== stay_call ===
// lint: call-knot
Dispatch: Short one. The van leaves at six.
+ [Understood.]
    Dispatch: Good. Out.
    #exit_conversation
    -> DONE
