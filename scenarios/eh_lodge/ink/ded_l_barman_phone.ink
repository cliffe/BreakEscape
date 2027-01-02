// Eldritch Hacker lodge. Kwame Mensah on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_barman. Staff, never a suspect.
// RESISTS: behind the bar, and nothing is done on a phone's say-so (the same care as his tryon story, in person).
// Fixed by character, the same in every deal. Gives nothing; every end is friendly. No researched line (no noted
// public fact; gap). Reads no scenario global: the bar never holds a grudge down the phone.
// Every choice sticky; a topic hides for the rest of that call only, except the failed pretext, which stays spent.
VAR barman_call_said_takings = false // Contact-local, never reset: the pretext failed
VAR barman_call_said_tea = false // Local to this call: reset on every dial

=== start ===
+ [(Close.)]
    #exit_conversation
    -> start

=== barman_call ===
// lint: call-knot
~ barman_call_said_tea = false
{ barman_call_said_takings:
    Bar, Kwame again. The takings are staying put. What else?
- else:
    Bar, Kwame speaking. Make it quick, there's a queue.
}
-> menu

= menu
+ {not barman_call_said_takings} [It's the committee. We need tonight's takings counted early.]
    ~ barman_call_said_takings = true
    Then the committee can come to the bar and ask me. I don't touch the takings because a voice on the phone says so.
    -> menu
+ {not barman_call_said_tea} [Could you keep a tea warm for me?]
    ~ barman_call_said_tea = true
    I don't take orders by phone, or I'd never be off it. The pot's always on, though. Come and get it.
    -> menu
+ [That's all. Thanks, Kwame.]
    No problem. Mind how you go.
    #exit_conversation
    -> DONE
