// SC1 "The Last Course": Mira Kestrel (suspect). STUB: placeholder lines, final structure per SC1_CASE_SHEET.md
// section 11.2. No grants, no tags except #exit_conversation. The ink agent writes the real dialogue.

=== start ===
Mira Kestrel: Stub warm greeting.
-> hub.topics

=== hub ===
Mira Kestrel: Stub re-entry line.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [What was the fish course?] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Mira Kestrel: Stub guarded line: a joke about cooks being everywhere at once.
Mira Kestrel: Stub follow-up line.
-> hub.topics

=== ask_own ===
Mira Kestrel: Stub warm topic: the fish course and the port sauce Sir Aubrey insisted on.
Mira Kestrel: Stub follow-up line.
-> hub.topics

=== leave ===
Mira Kestrel: Stub goodbye. #exit_conversation
-> hub.topics
