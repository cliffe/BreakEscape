// SC6 "Referral": Joss Amari (suspect). Structure per SC6_CASE_SHEET.md section 11.3: the same shape for all four
// members (one warm line, one guarded line, no grants, no tags but #exit_conversation). The board decides; the voice never does.

// Synced scenario global. Read only for the "This was a test" reaction on re-entry (same shape in all four).
VAR sc6_test_note_sent = false

=== start ===
Joss Amari: Hi! Sorry, I'm Joss. Everyone here says I'll get used to the printer.
-> hub.topics

=== hub ===
{ sc6_test_note_sent:
    {stopping:
    - Joss Amari: The test note said nobody's in trouble for clicking. I read it three times, just to be sure.
    - Joss Amari: Hi again! The printer's still winning.
    }
- else:
    Joss Amari: Hi again! The printer's still winning.
}
-> topics

= topics
+ [How's your week?] -> ask_week
+ [Tell me about the cat in your margins.] -> ask_own
+ [Leave it there.] -> leave

=== ask_week ===
Joss Amari: Is this about the email?
Joss Amari: I don't count my emails. Sorry. Ignore me. It's been a long week.
-> hub.topics

=== ask_own ===
Joss Amari: That's Biscuit. Not my cat. Just a cat I draw.
Joss Amari: Fern says every margin needs a hobby. Biscuit's mine.
-> hub.topics

=== leave ===
Joss Amari: Okay! Bye. Sorry. Bye. #exit_conversation
-> hub.topics
