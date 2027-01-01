// Eldritch Hacker lodge. Tomasz Wrona on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_wrona.
// He RESISTS: he is on call for the night tide and keeps the line clear for the harbour. Fixed by character, the
// same in every deal. Gives a neutral note only; every end is friendly. No researched line (no noted public fact; gap).
// This is the pilot's phone the harbour rings (his portal bio says so). Reads no deal fact.
// Every choice sticky; a topic hides for the rest of that call only.
VAR ded_l_wrona_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_wrona_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_wrona_wronged = false // Synced scenario global: fought (read only together with _beaten)
VAR wrona_call_said_office = false // Local to this call: reset on every dial
VAR wrona_call_said_guest = false // Local to this call: reset on every dial
VAR wrona_call_noted = false // Contact-local, never reset: the call's note was added once

=== start ===
+ [(No messages.)]
    -> start

=== wrona_call ===
// lint: call-knot
~ wrona_call_said_office = false
~ wrona_call_said_guest = false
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
+ {not wrona_call_said_office} [It's the harbour office. Just checking you're available.]
    ~ wrona_call_said_office = true
    I know every voice in that office. Yours is not one of them. Nice try, friend.
    -> menu
+ {not wrona_call_said_guest} [No ship. I'm a guest at the lodge. I wanted a word.]
    ~ wrona_call_said_guest = true
    // The bridge's addNote does not merge duplicates: the note goes in on the first call only.
    { wrona_call_noted:
        Then have it face to face. If the harbour rings and the line is busy, a ship waits at the bar.
    - else:
        ~ wrona_call_noted = true
        Then have it face to face. If the harbour rings and the line is busy, a ship waits at the bar. #add_note:Tomasz Wrona, on the phone\|Keeps his line clear for the harbour. Talks face to face or not at all.
    }
    -> menu
+ [Sorry. I'll leave the line clear.]
    Good. Fair winds.
    #exit_conversation
    -> DONE
