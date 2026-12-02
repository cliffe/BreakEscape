// SC1 "The Last Course": Ada Pellow (suspect). STUB: placeholder lines, final structure per SC1_CASE_SHEET.md
// section 11.2. No grants, no tags except #exit_conversation. The ink agent writes the real dialogue.

=== start ===
Ada Pellow: Stub warm greeting.
-> hub.topics

=== hub ===
Ada Pellow: Stub re-entry line.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [Tell me about your uncle's garden.] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Ada Pellow: Stub guarded line: a question thrown back (her camera; is that a crime now?).
Ada Pellow: Stub follow-up line.
-> hub.topics

=== ask_own ===
Ada Pellow: Stub warm topic: her uncle's garden and the camera he gave her.
Ada Pellow: Stub follow-up line.
-> hub.topics

=== leave ===
Ada Pellow: Stub goodbye. #exit_conversation
-> hub.topics
