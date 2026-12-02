// SC5 "Access Review": Owen Brack (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does. Stub for the ink agent.

=== start ===
Owen Brack: Tester, is it? Mind the boiler pipes. They bite.
-> hub.topics

=== hub ===
Owen Brack: Back again? Go on.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the boiler?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Owen Brack: Oh, about the building. I don't clock myself in and out.
Owen Brack: The rest was ordinary. Tea, a programme, an early night.
-> hub.topics

=== ask_own ===
Owen Brack: Older than me, that boiler. I keep it alive with patience and a spanner.
Owen Brack: Every winter someone says replace it. Every winter I say it has one more in it.
-> hub.topics

=== leave ===
Owen Brack: Right. Mind how you go. #exit_conversation
-> hub.topics
