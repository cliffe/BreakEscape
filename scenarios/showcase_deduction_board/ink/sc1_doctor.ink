// SC1 "The Last Course": Dr Edwin Lark, the family doctor (suspect). Structure per SC1_CASE_SHEET.md section 11.2:
// the same shape as the other three guests (one warm topic, one guarded, no grants, no tags but
// #exit_conversation). The board decides guilt; the voice never does.

=== start ===
Dr Edwin Lark: Ah, the house-sitter with the gadgets. Good evening. Or it was.
Dr Edwin Lark: Thirty years his doctor, and tonight I could do nothing for him. Forgive me if I'm short.
-> hub.topics

=== hub ===
Dr Edwin Lark: Yes? Ask away. The road isn't going anywhere, and neither am I.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [Was Sir Aubrey a good patient?] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Dr Edwin Lark: Somewhere about the house. Doctors never wear a watch to dinner; it makes the guests nervous.
Dr Edwin Lark: Dinners at Hollowmere run long. One stretches one's legs between courses, if one is lucky.
-> hub.topics

=== ask_own ===
Dr Edwin Lark: The worst patient in the county. He took advice the way a cat takes a bath.
Dr Edwin Lark: I told him to give up cigars ten years ago. He named a humidor after me instead.
-> hub.topics

=== leave ===
Dr Edwin Lark: Of course. I'll be here, failing to read. #exit_conversation
-> hub.topics
