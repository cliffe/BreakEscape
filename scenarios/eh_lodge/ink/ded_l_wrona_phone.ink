// Eldritch Hacker lodge. Tomasz Wrona on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_wrona.
// He RESISTS: he is on call for the night tide and keeps the line clear for the harbour. Fixed by character, the
// same in every deal. Gives nothing; every end is friendly. No researched line (no noted public fact; gap).
// His portal bio says he carries no phone: this is the harbour's work phone (see DRAFT.md). Reads no deal fact.
VAR ded_l_wrona_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_wrona_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_wrona_wronged = false // Synced scenario global: fought (read only together with _beaten)

=== start ===
+ [(No messages.)]
    -> start

=== wrona_call ===
// lint: call-knot
{ pq_ded_l_wrona_beaten or pq_ded_l_wrona_wronged:
    No. This line is for ships. Not for you.
    #exit_conversation
    -> DONE
}
{ ded_l_wrona_cold:
    I have nothing more for you tonight. Goodbye.
    #exit_conversation
    -> DONE
}
Wrona. Which ship?
-> menu

= menu
+ [It's the harbour office. Just checking you're available.]
    I know every voice in that office. Yours is not one of them. Nice try, friend.
    -> menu
+ [No ship. I'm a guest at the lodge. I wanted a word.]
    Then have it face to face. If the harbour rings and the line is busy, a ship waits at the bar.
    -> menu
+ [Sorry. I'll leave the line clear.]
    Good. Fair winds.
    #exit_conversation
    -> DONE
