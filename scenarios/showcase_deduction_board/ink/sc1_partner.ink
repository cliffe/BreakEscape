// SC1 "The Last Course": Rufus Thorne, the business partner (suspect). Structure per SC1_CASE_SHEET.md section 11.2:
// the same shape as the other three guests (one warm topic, one guarded, no grants, no tags but
// #exit_conversation). The board decides guilt; the voice never does.

=== start ===
Rufus Thorne: Ah, the one who wired the house. Good, a sensible face. The rest of us are no use to anyone tonight.
Rufus Thorne: Forty years I knew Aubrey. I keep expecting him to stroll in and complain about the soup.
-> hub.topics

=== hub ===
Rufus Thorne: Still at it? Fair enough. Ask away.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [How did you and Sir Aubrey start out?] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Rufus Thorne: About the house, here and there. I'd not noticed the clock; Aubrey hated people who did.
Rufus Thorne: Aubrey's gadgets log everything now, doors and photos and all. Nothing I know of has me down at nine.
-> hub.topics

=== ask_own ===
Rufus Thorne: Our first office was above a chip shop. Everything we owned smelled of vinegar for three years.
Rufus Thorne: Aubrey answered the phone in a posh voice so clients thought we had staff. We had a kettle.
-> hub.topics

=== leave ===
Rufus Thorne: Right you are. I'll be here, watching the rain. #exit_conversation
-> hub.topics
