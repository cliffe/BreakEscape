// SC5 "Access Review": Iris Cole (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does.

=== start ===
Iris Cole: You'll be the tester. You'll want my invoices, I expect. They're riveting.
Iris Cole: Nobody has ever said so, but there's a first time for everything.
-> hub.topics

=== hub ===
Iris Cole: Back again? I'm mid-column, but go on.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the year-end?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Iris Cole: Finance never goes anywhere interesting. We just count where everyone else went.
Iris Cole: A crossword, mostly. I lost, as usual. Seven down is still bothering me.
-> hub.topics

=== ask_own ===
Iris Cole: A month of matching numbers that refuse to match. I've stopped taking it personally.
Iris Cole: I take the invoices home and my cat sits on them. She has strong views on filing.
-> hub.topics

=== leave ===
Iris Cole: Off you go. These won't reconcile themselves. #exit_conversation
-> hub.topics
