// SC2 "Lamplight": Barnaby Quist (suspect). SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc2_collector = ""

=== start ===
Barnaby Quist: Ah, a new face. Do sit. Patrons are always glad of company at these things.
Barnaby Quist: Dunmore will have told you not to touch anything. He tells me every month. I've stopped listening.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_collector != "":
    Barnaby Quist: Your mind is made up about me, I gather. Then we have very little left to discuss.
- else:
    Barnaby Quist: Back for more? How flattering. Ask away.
}
-> topics

= topics
+ [How was the lecture?] -> ask_night
+ [Tell me about your collection.] -> ask_own
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [I know what you are.] -> accuse_check
+ [Leave it there.] -> leave

=== ask_night ===
Barnaby Quist: Here and there. A patron doesn't account for his evening.
Barnaby Quist: Though I will say the sherry tonight was older than some of the exhibits.
-> hub.topics

=== ask_own ===
Barnaby Quist: My first auction, I lost by a single bid. A pair of brass bookends shaped like owls.
Barnaby Quist: I have never forgotten the man who beat me. He wore a yellow waistcoat. Unforgivable.
-> hub.topics

=== accuse_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [Say it. This can't be taken back.] -> accuse

=== accuse ===
Narrator: You say it to Barnaby Quist's face. #verdict:accuse
Barnaby Quist: Ha! Oh, that is very good. Say it to the Society, my dear, and see who laughs.
Barnaby Quist: Run along now. Do mind the exhibits. #exit_conversation
-> hub.topics

=== leave ===
Barnaby Quist: Until later. Do enjoy the exhibits. #exit_conversation
-> hub.topics
