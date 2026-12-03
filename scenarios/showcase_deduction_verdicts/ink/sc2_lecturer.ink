// SC2 "Lamplight": Thea Morrow (suspect). SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc2_lecturer = ""

=== start ===
Thea Morrow: Darling, you came! Was it not a dreadfully atmospheric evening for lanterns?
Thea Morrow: Folk lanterns, moorland ghosts and one very nervous projector. I'm still buzzing. Ask me anything.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_lecturer != "":
    Thea Morrow: So you've made up your mind about me. Fine. The curtain's down, then.
- else:
    Thea Morrow: Back again! Do ask. I adore an audience of one.
}
-> topics

= topics
+ [How was the lecture?] -> ask_night
+ [Tell me about your students.] -> ask_own
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [I know what you are.] -> accuse_check
+ [Leave it there.] -> leave

=== ask_night ===
Thea Morrow: Around and about. On my feet for an hour. Speakers don't get to sit.
Thea Morrow: Ask me again when my voice comes back.
-> hub.topics

=== ask_own ===
Thea Morrow: One student tonight asked the best question I have had in years. What were the lanterns actually for?
Thea Morrow: I told her: mostly, finding your way home. She looked so disappointed. I adored her.
-> hub.topics

=== accuse_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [Say it. This can't be taken back.] -> accuse

=== accuse ===
Narrator: You say it to Thea Morrow's face. #verdict:accuse
Thea Morrow: I'm a what? Oh, that is priceless. Wait until I tell my students. Ha. Oh. You mean it.
Thea Morrow: Go on, then. Off you go, detective. #exit_conversation
-> hub.topics

=== leave ===
Thea Morrow: Go and mingle, darling. Someone ought to enjoy the canapés. #exit_conversation
-> hub.topics
