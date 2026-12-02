// SC1 "The Last Course": Mira Kestrel, the cook (suspect). Structure per SC1_CASE_SHEET.md section 11.2:
// the same shape as the other three guests (one warm topic, one guarded, no grants, no tags but
// #exit_conversation). The board decides guilt; the voice never does.

=== start ===
Mira Kestrel: You did the locks, didn't you? Then you'll know my kitchen door sticks. Mind your fingers.
Mira Kestrel: Twelve years I cooked for him. Jokes are how I keep my hands from shaking.
-> hub.topics

=== hub ===
Mira Kestrel: Back again? Mind the stove. I'm making tea nobody will drink.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [What was the fish course?] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Mira Kestrel: At nine? Everywhere. A cook at a dinner party is in four places at once, and blamed in all of them.
Mira Kestrel: Between courses this house is a railway station. Doors everywhere, nobody where you left them.
-> hub.topics

=== ask_own ===
Mira Kestrel: Sole, with a port sauce. Sir Aubrey insisted on the port sauce. Every year I told him it was wrong with sole.
Mira Kestrel: Every year he had two helpings and said I was right. Tonight he never got to the fish.
-> hub.topics

=== leave ===
Mira Kestrel: Off you go. Don't touch the stock. #exit_conversation
-> hub.topics
