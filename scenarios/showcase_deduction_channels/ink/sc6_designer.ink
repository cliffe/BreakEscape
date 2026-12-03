// SC6 "Referral": Callum Reyes (suspect). Structure per SC6_CASE_SHEET.md section 11.3: the same shape for all four
// members (one warm line, one guarded line, no grants, no tags but #exit_conversation). The board decides; the voice never does.

// Synced scenario global. Read only for the "This was a test" reaction on re-entry (same shape in all four).
VAR sc6_test_note_sent = false

=== start ===
Callum Reyes: Oh, hello. Come in, mind the type specimens.
-> hub.topics

=== hub ===
{ sc6_test_note_sent:
    {stopping:
    - Callum Reyes: Saw the test note. Fair play, it looked just like our packs. I'll check the sender next time.
    - Callum Reyes: Back again? Mind the specimens.
    }
- else:
    Callum Reyes: Back again? Mind the specimens.
}
-> topics

= topics
+ [How's your week?] -> ask_week
+ [Tell me about your specimen book.] -> ask_own
+ [Leave it there.] -> leave

=== ask_week ===
Callum Reyes: Busy, mostly. I don't count my emails.
Callum Reyes: Deadlines are Thursday. That's the whole week.
-> hub.topics

=== ask_own ===
Callum Reyes: It's a 1960s foundry catalogue. Every typeface that ever mattered, and some that shouldn't have.
Callum Reyes: I keep it on my desk. It's the only thing I'd save from a fire.
-> hub.topics

=== leave ===
Callum Reyes: Right. I'll be at my desk. #exit_conversation
-> hub.topics
