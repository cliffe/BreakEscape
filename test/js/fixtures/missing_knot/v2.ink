// Fixture for missing-knot.test.mjs: v1.ink after a deploy. door is now door_info,
// briefing.detail is briefing.details, call_knot is gone.
VAR met = false

=== start ===
{met: -> hub}
~ met = true
Hi, it's Pat.
-> hub

=== hub ===
What do you need?
+ [Ask about the door] -> door_info
+ [Bye]
    #exit_conversation
    -> DONE

=== door_info ===
Try the side entrance.
Nobody checks it after six.
-> hub

=== briefing ===
Briefing line one.
-> details
= details
Detail line one.
~ met = true
Detail line two.
+ [Got it] -> hub

