// test_phone_line_tags (E5): a call whose tags must run with their line.
// "Same hand." carries #complete_task, so "Task Complete" must appear with that line, not at call close.
// The #set_global before the choice must already be set when the choice is offered (ink reads it at once).
VAR call_started = false
VAR hand_matched = false
VAR choice_seen = false

=== hub ===
+ [Anything else?]
    Agent HaX: Nothing yet.
    -> hub

=== line_call ===
~ call_started = true
Agent HaX: I have the two files side by side.
Agent HaX: Same hand. #complete_task:match_hand
Agent HaX: That settles who wrote it. #set_global:hand_matched:true
Agent HaX: Give me a second to log it.
{hand_matched: Agent HaX: The match is confirmed. Your call.}
+ [Report it.]
    ~ choice_seen = true
    Agent HaX: Filed.
    #set_global:choice_seen:true
    #exit_conversation
    -> DONE
+ [Hold on.]
    Agent HaX: Understood.
    #exit_conversation
    -> DONE
