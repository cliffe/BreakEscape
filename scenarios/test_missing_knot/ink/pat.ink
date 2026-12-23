// The contact as the game was created. test/js/fixtures/missing_knot/v2.ink is the same contact after a
// deploy (door renamed, call_knot gone): copy it over this file mid-game to see the fallback.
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
