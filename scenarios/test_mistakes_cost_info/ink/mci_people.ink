// Hearsay engine fixture: Ada Quill and Ben Rowe. Each one's gossip about the other is a #grant_fact hearsay item
// (reported speech, no cell). Each also takes the accuse and the close.
VAR deduction_closed = false
VAR deduction_verdict_mci_ada = ""
VAR deduction_verdict_mci_ben = ""
VAR se_intel_mci_hs_ada_tattoo = false
VAR se_intel_mci_hs_ben_hall = false

=== ada ===
Ada Quill: Evening, Inspector. Ask away.
-> ada_topics

= ada_topics
+ [What do you know about Ben?] -> ada_ben
+ {deduction_verdict_mci_ada == "" and not deduction_closed} [You took the ledger.] -> ada_accuse
+ {not deduction_closed} [I've made my call.] -> ada_close
+ [That's all.] -> ada_leave

= ada_ben
Ada Quill: Ben was in the hall all evening, I'm sure of it. #grant_fact:mci_hs_ben_hall
-> ada_topics

= ada_accuse
Ada Quill: Say it, then, if you are sure.
+ [Not yet.] -> ada_topics
+ [Say it. This can't be taken back.] -> ada_accuse_go

= ada_accuse_go
Narrator: You tell Ada Quill she took the ledger. #verdict:accuse
-> ada_topics

= ada_close
Ada Quill: Once you say you are done, I stop talking.
+ [Not yet.] -> ada_topics
+ [I'm done.] -> ada_close_go

= ada_close_go
Ada Quill: Then I'll stop talking. #verdict_close
-> ada_topics

= ada_leave
Ada Quill: Good luck. #exit_conversation
-> ada_topics

=== ben ===
Ben Rowe: Inspector. I've been on the terrace most of the night.
-> ben_topics

= ben_topics
+ [What do you know about Ada?] -> ben_ada
+ {deduction_verdict_mci_ben == "" and not deduction_closed} [You took the ledger.] -> ben_accuse
+ {not deduction_closed} [I've made my call.] -> ben_close
+ [That's all.] -> ben_leave

= ben_ada
Ben Rowe: Ada has a wave tattoo on her wrist, if that helps. #grant_fact:mci_hs_ada_tattoo
-> ben_topics

= ben_accuse
Ben Rowe: Say it, then, if you are sure.
+ [Not yet.] -> ben_topics
+ [Say it. This can't be taken back.] -> ben_accuse_go

= ben_accuse_go
Narrator: You tell Ben Rowe he took the ledger. #verdict:accuse
-> ben_topics

= ben_close
Ben Rowe: Once you say you are done, I stop talking.
+ [Not yet.] -> ben_topics
+ [I'm done.] -> ben_close_go

= ben_close_go
Ben Rowe: Then I'll stop talking. #verdict_close
-> ben_topics

= ben_leave
Ben Rowe: Good luck. #exit_conversation
-> ben_topics
