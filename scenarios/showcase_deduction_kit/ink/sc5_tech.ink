// SC5 "Access Review": Nadia Ferro (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does. Stub for the ink agent.

=== start ===
Nadia Ferro: You're the tester. Mind the benches; the new coating is fussy about dust.
-> hub.topics

=== hub ===
Nadia Ferro: Back again? Go on.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the new lens coating?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Nadia Ferro: Why, did something go missing?
Nadia Ferro: The rest was ordinary. Tea, a programme, an early night.
-> hub.topics

=== ask_own ===
Nadia Ferro: The coating needs a spotless clean room and a steady hand. I have one of those.
Nadia Ferro: Two layers, forty minutes each, and the whole batch rejected if a hair lands. So I fuss.
-> hub.topics

=== leave ===
Nadia Ferro: Right. Mind how you go. #exit_conversation
-> hub.topics
