// SC5 "Access Review": Iris Cole (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does. Stub for the ink agent.

=== start ===
Iris Cole: You'll want my invoices. They are riveting. Nobody has ever said so.
-> hub.topics

=== hub ===
Iris Cole: Back again? Go on.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the year-end?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Iris Cole: Finance never goes anywhere interesting. We just count where everyone else went.
Iris Cole: The rest was ordinary. Tea, a programme, an early night.
-> hub.topics

=== ask_own ===
Iris Cole: Year-end is a month of reconciling. A cat sits on the invoices, which helps nobody.
Iris Cole: The cat belongs to the building. It has opinions about my filing.
-> hub.topics

=== leave ===
Iris Cole: Right. Mind how you go. #exit_conversation
-> hub.topics
