// SC1 "The Last Course": Rufus Thorne (suspect). STUB: placeholder lines, final structure per SC1_CASE_SHEET.md
// section 11.2. No grants, no tags except #exit_conversation. The ink agent writes the real dialogue.

=== start ===
Rufus Thorne: Stub warm greeting.
-> hub.topics

=== hub ===
Rufus Thorne: Stub re-entry line.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [How did you and Sir Aubrey start out?] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Rufus Thorne: Stub guarded line: a vague place, then a short rule about himself.
Rufus Thorne: Stub follow-up line.
-> hub.topics

=== ask_own ===
Rufus Thorne: Stub warm topic: the firm's first office above a chip shop.
Rufus Thorne: Stub follow-up line.
-> hub.topics

=== leave ===
Rufus Thorne: Stub goodbye. #exit_conversation
-> hub.topics
