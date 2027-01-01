// Eldritch Hacker lodge. Prof. Harriet Quayle on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_quayle.
// She RESISTS: the chair does no business by telephone and checks anything that asks things of her (her portal
// bio says as much). Fixed by character, the same in every deal. Gives nothing; every end is friendly.
// No researched line: she has no noted public fact (gap, see DRAFT.md). Reads no deal fact.
VAR ded_l_quayle_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_quayle_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_quayle_wronged = false // Synced scenario global: fought (read only together with _beaten)

=== start ===
+ [(No messages.)]
    -> start

=== quayle_call ===
// lint: call-knot
{ pq_ded_l_quayle_beaten or pq_ded_l_quayle_wronged:
    I have nothing to say to you, on the telephone or off it.
    #exit_conversation
    -> DONE
}
{ ded_l_quayle_cold:
    I think we've said enough for one evening. Good night.
    #exit_conversation
    -> DONE
}
Harriet Quayle speaking.
-> menu

= menu
+ [It's the lodge office. We need to check a few of your details.]
    Then you'll have them on file already. Anything else can wait until I'm in front of you.
    -> menu
+ [The speaker's asking for you. Could you come down?]
    Then he can come up. He knows where the library is, and the stairs are kinder to him.
    -> menu
+ [I'm the new guest. Could I come and see the library?]
    You may. I don't give tours down a telephone, but I do give them.
    -> menu
+ [Sorry to bother you.]
    No bother at all. I'm not going anywhere. My knees have seen to that.
    #exit_conversation
    -> DONE
