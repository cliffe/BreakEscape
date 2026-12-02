// SC2 "Lamplight": Thea Morrow (suspect). Stub per SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
// Stub lines are placeholders for the ink agent.
VAR deduction_closed = false
VAR deduction_verdict_sc2_lecturer = ""

=== start ===
Thea Morrow: Darling, you came! Was it not a dreadfully atmospheric evening for lanterns?
Thea Morrow: Placeholder second line of the warm greeting.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_lecturer != "":
    Thea Morrow: Well. That was rather a chill, wasn't it? Let us talk of something else.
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
Thea Morrow: Placeholder follow-up line.
-> hub.topics

=== ask_own ===
Thea Morrow: One student tonight asked the best question I have had in years. I shall dine out on it.
Thea Morrow: Placeholder follow-up line.
-> hub.topics

=== accuse_check ===
Narrator: Say it and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ [Say it.] -> accuse

=== accuse ===
Narrator: You say it to Thea Morrow's face. #verdict:accuse
Thea Morrow: Oh! Oh, you can't mean that. Ha. Ha. You do.
Thea Morrow: Placeholder parting line. #exit_conversation
-> hub.topics

=== leave ===
Thea Morrow: Placeholder parting line. #exit_conversation
-> hub.topics
