// SC1 "The Last Course": Dr Lark (suspect). STUB: placeholder lines, final structure per SC1_CASE_SHEET.md
// section 11.2. No grants, no tags except #exit_conversation. The ink agent writes the real dialogue.

=== start ===
Dr Edwin Lark: Stub warm greeting.
-> hub.topics

=== hub ===
Dr Edwin Lark: Stub re-entry line.
-> topics

= topics
+ [Where were you at nine?] -> ask_nine
+ [Was Sir Aubrey a good patient?] -> ask_own
+ [Leave it there.] -> leave

=== ask_nine ===
Dr Edwin Lark: Stub guarded line: a vague place, then a short rule about doctors (same construction as Thorne's).
Dr Edwin Lark: Stub follow-up line.
-> hub.topics

=== ask_own ===
Dr Edwin Lark: Stub warm topic: Sir Aubrey as a terrible patient.
Dr Edwin Lark: Stub follow-up line.
-> hub.topics

=== leave ===
Dr Edwin Lark: Stub goodbye. #exit_conversation
-> hub.topics
