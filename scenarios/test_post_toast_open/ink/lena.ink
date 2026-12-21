VAR hub_quiet = false
=== start ===
# speaker:npc
Hi. Got a minute?
~ hub_quiet = true
-> hub

=== hub ===
{hub_quiet:
    ~ hub_quiet = false
- else:
    # speaker:npc
    Anything else?
}
+ [What are you working on?]
    # speaker:npc
    The quarterly report. It is as dull as it sounds.
    -> hub
+ [Anything new in the office?]
    # speaker:npc
    Not much. Jake posts a lot about his dog.
    -> hub
+ [I'll let you get on.] #exit_conversation
    ~ hub_quiet = true
    # speaker:npc
    See you.
    -> hub
