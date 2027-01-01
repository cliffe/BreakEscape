// Eldritch Hacker lodge. Kwame Mensah on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_barman. Staff, never a suspect.
// RESISTS: behind the bar, and once fooled by a caller claiming authority, so nothing is done on a phone's say-so.
// Fixed by character, the same in every deal. Gives nothing; every end is friendly. No researched line (no noted
// public fact; gap). Reads no global at all: the bar never holds a grudge down the phone.

=== start ===
+ [(No messages.)]
    -> start

=== barman_call ===
// lint: call-knot
Bar, Kwame speaking. Make it quick, there's a queue.
-> menu

= menu
+ [It's the committee. We need tonight's takings counted early.]
    Then the committee can come to the bar and ask me. I don't move money for a voice on the phone. Not any more.
    -> menu
+ [Could you keep a tea warm for me?]
    I don't take orders by phone, or the whole room would. The pot's always on, though. Come and get it.
    -> menu
+ [That's all. Thanks, Kwame.]
    No problem. Mind how you go.
    #exit_conversation
    -> DONE
