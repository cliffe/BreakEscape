// SC5 "Access Review": Rupert Dane (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does. Stub for the ink agent.

=== start ===
Rupert Dane: Agency sent me. Maintenance. Tell me where to look and I'll look.
-> hub.topics

=== hub ===
Rupert Dane: Back again? Go on.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the allotment?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Rupert Dane: Wherever the rota sent me. Contractors go where they're told.
Rupert Dane: The rest was ordinary. Tea, a programme, an early night.
-> hub.topics

=== ask_own ===
Rupert Dane: Beans are in. Slugs have their eye on them, but I have a plan.
Rupert Dane: The agency rota changes weekly, so the allotment is the one thing I plan.
-> hub.topics

=== leave ===
Rupert Dane: Right. Mind how you go. #exit_conversation
-> hub.topics
