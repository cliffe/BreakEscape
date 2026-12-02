// SC2 "Lamplight": Barnaby Quist (suspect). Stub per SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
// Stub lines are placeholders for the ink agent.
VAR deduction_closed = false
VAR deduction_verdict_sc2_collector = ""

=== start ===
Barnaby Quist: Ah, a new face. Do sit. Patrons are always glad of company.
Barnaby Quist: Placeholder second line of the warm greeting.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_collector != "":
    Barnaby Quist: We have said all there is to say, I think.
- else:
    Barnaby Quist: Back for more? How flattering. Ask away, my dear.
}
-> topics

= topics
+ [How was the lecture?] -> ask_night
+ [Tell me about your collection.] -> ask_own
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [I know what you are.] -> accuse_check
+ [Leave it there.] -> leave

=== ask_night ===
Barnaby Quist: Here and there. A patron doesn't account for his evening.
Barnaby Quist: Placeholder follow-up line.
-> hub.topics

=== ask_own ===
Barnaby Quist: My first auction, I lost by a single bid. I have never forgotten the man who beat me.
Barnaby Quist: Placeholder follow-up line.
-> hub.topics

=== accuse_check ===
Narrator: Say it and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ [Say it.] -> accuse

=== accuse ===
Narrator: You say it to Barnaby Quist's face. #verdict:accuse
Barnaby Quist: Ha! You are very amusing. Say it to the Society, and see who laughs.
Barnaby Quist: Placeholder parting line. #exit_conversation
-> hub.topics

=== leave ===
Barnaby Quist: Placeholder parting line. #exit_conversation
-> hub.topics
