// SC5 "Access Review": Nadia Ferro (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does.

=== start ===
Nadia Ferro: You're the tester? Hello. Don't mind the gloves; I'm about to gown up for the lab.
Nadia Ferro: Ask your questions now. Once I'm in there, I'm no use to anyone.
-> hub.topics

=== hub ===
Nadia Ferro: Back again? Quick, then. The coating won't wait.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the new lens coating?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Nadia Ferro: Why, did something go missing?
Nadia Ferro: Nothing worth telling, honestly. I burnt a risotto and blamed the pan.
-> hub.topics

=== ask_own ===
Nadia Ferro: Two layers, forty minutes each. One hair lands and the whole batch is scrap.
Nadia Ferro: So I fuss. The clean room is fussier than me, and it's winning.
-> hub.topics

=== leave ===
Nadia Ferro: Right. Mind the benches on your way out. #exit_conversation
-> hub.topics
