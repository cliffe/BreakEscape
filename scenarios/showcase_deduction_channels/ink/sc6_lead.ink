// SC6 "Referral": Fern Whitlock (suspect). Structure per SC6_CASE_SHEET.md section 11.3: the same shape for all four
// members (one warm line, one guarded line, no grants, no tags but #exit_conversation). The board decides; the voice never does.

=== start ===
Fern Whitlock: Whitlock. Design lead. You've got two minutes before my next call.
-> hub.topics

=== hub ===
Fern Whitlock: Back again? Go on.
-> topics

= topics
+ [How's your week?] -> ask_week
+ [Tell me about the Lumen moodboard.] -> ask_own
+ [Leave it there.] -> leave

=== ask_week ===
Fern Whitlock: Monday client call. Tuesday review. Thursday deadline.
Fern Whitlock: That's all of it. Nothing else this week.
-> hub.topics

=== ask_own ===
Fern Whitlock: Warm greys and one loud orange. Lumen's people asked for calm. I gave them calm with a spark.
Fern Whitlock: It's pinned by the window if you want to look.
-> hub.topics

=== leave ===
Fern Whitlock: Right. I'll be here. #exit_conversation
-> hub.topics
