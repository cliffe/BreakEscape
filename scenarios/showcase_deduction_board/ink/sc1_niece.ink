// SC1 "The Last Course": Ada Pellow, the niece and heir (suspect). Structure per SC1_CASE_SHEET.md section 11.2:
// the same shape as the other three guests (one warm topic, one guarded, no grants, no tags but
// #exit_conversation). The board decides guilt; the voice never does.

=== start ===
Ada Pellow: You're the one who wired the house. Uncle Aubrey said you'd make it cleverer than him. His joke, not mine.
Ada Pellow: Sorry. I keep quoting him. It's that or cry into the trifle.
-> hub.topics

=== hub ===
Ada Pellow: Back again? Go on, then. I've nowhere to be. Nobody has.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [Tell me about your uncle's garden.] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Ada Pellow: Upstairs, fetching my camera. Is that a crime now, or just interesting?
Ada Pellow: Everyone wandered between courses. Uncle Aubrey called it the Hollowmere shuffle.
-> hub.topics

=== ask_own ===
Ada Pellow: He let me plant anything I liked in the walled garden. I planted forty sunflowers. He pretended to hate them.
Ada Pellow: Then he gave me his old instant camera, so I could photograph every one. I did. Twice.
-> hub.topics

=== leave ===
Ada Pellow: Fine. I'll be here, not eating the trifle. #exit_conversation
-> hub.topics
