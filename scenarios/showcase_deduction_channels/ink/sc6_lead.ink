// SC6 "Referral": Fern Whitlock (suspect). Structure per SC6_CASE_SHEET.md section 11.3: the same shape for all four
// members (one warm line, one guarded line, no grants, no tags but #exit_conversation). The board decides; the voice never does.

// Synced scenario global. Read only for the "This was a test" reaction on re-entry (same shape in all four).
VAR sc6_test_note_sent = false

=== start ===
Fern Whitlock: Whitlock. Design lead. You've got two minutes before my next call.
-> hub.topics

=== hub ===
{ sc6_test_note_sent:
    {stopping:
    - Fern Whitlock: Got me too. Good test, honestly. I'm telling the team to look twice when a deadline's on.
    - Fern Whitlock: Back? Quickly, then. I've a call on the hour.
    }
- else:
    Fern Whitlock: Back? Quickly, then. I've a call on the hour.
}
-> topics

= topics
+ [How's your week?] -> ask_week
+ [Tell me about the Lumen moodboard.] -> ask_own
+ [Leave it there.] -> leave

=== ask_week ===
Fern Whitlock: Monday client call. Tuesday review. Thursday deadline.
Fern Whitlock: Mostly the client. I send them more than I send my mum.
Fern Whitlock: That's all of it. Nothing else this week.
-> hub.topics

=== ask_own ===
Fern Whitlock: Warm greys and one loud orange. Lumen's people asked for calm. I gave them calm with a spark.
Fern Whitlock: It's pinned by the window if you want to look.
-> hub.topics

=== leave ===
Fern Whitlock: Good. Mind the moodboard on your way out. #exit_conversation
-> hub.topics
