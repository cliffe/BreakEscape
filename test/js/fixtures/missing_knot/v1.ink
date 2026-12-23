// Fixture for missing-knot.test.mjs: the story a game was created with.
// v2.ink is the same contact after a deploy: door renamed, a stitch renamed, call_knot removed.
VAR met = false

=== start ===
{met: -> hub}
~ met = true
Hi, it's Pat.
-> hub

=== hub ===
What do you need?
+ [Ask about the door] -> door
+ [Bye]
    #exit_conversation
    -> DONE

=== door ===
Try the side entrance.
Nobody checks it after six.
-> hub

=== briefing ===
Briefing line one.
-> detail
= detail
Detail line one.
~ met = true
Detail line two.
+ [Got it] -> hub

=== call_knot ===
Calling about the alarm.
+ [OK] -> hub
