// Eldritch Hacker lodge. Tomasz Wrona on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_wrona.
// He RESISTS: he is on call for the night tide and keeps the line clear for the harbour. Fixed by character, the
// same in every deal. Gives a neutral note only; every end is friendly. No researched line (no noted public fact; gap).
// This is the pilot's phone the harbour rings (his portal bio says so). Reads no deal fact.
// Every choice sticky; a topic hides for the rest of that call only, except the failed pretext, which stays spent.
VAR ded_l_wrona_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_wrona_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_wrona_wronged = false // Synced scenario global: fought (read only together with _beaten)
VAR pq_ded_l_wrona_lost = false // Synced scenario global: the player lost a fight with them
VAR wrona_call_said_office = false // Contact-local, never reset: he saw through the pretext
VAR wrona_call_said_guest = false // Local to this call: reset on every dial
VAR wrona_call_noted = false // Contact-local, never reset: the call's note was added once

=== start ===
+ [(Close.)]
    #exit_conversation
    -> start

=== wrona_call ===
// lint: call-knot
~ wrona_call_said_guest = false
// Refusal after a fight: the player lost it (_lost), or wronged them. After _beaten the contact's `when` gives
// "No answer" before this knot runs; _beaten stays here as a backstop.
{ pq_ded_l_wrona_beaten or pq_ded_l_wrona_wronged or pq_ded_l_wrona_lost:
    Not after that fight. This line is for ships, not for you.
    #exit_conversation
    -> DONE
}
{ ded_l_wrona_cold:
    I don't like what you've been up to tonight. This line stays clear. Goodbye.
    #exit_conversation
    -> DONE
}
{ wrona_call_said_office:
    Wrona. You rang before, and you're not the harbour office. What is it?
- else:
    Wrona. Which ship?
}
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
        Then have it face to face. If the harbour rings and the line is busy, a ship waits outside the harbour.
    - else:
        ~ wrona_call_noted = true
        Then have it face to face. If the harbour rings and the line is busy, a ship waits outside the harbour. #add_note:Tomasz Wrona, on the phone\|Keeps his line clear for the harbour. Talks face to face or not at all.
    }
    -> menu
+ [Sorry. I'll leave the line clear.]
    Good. Fair winds.
    #exit_conversation
    -> DONE
