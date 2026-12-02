// SC2 "Lamplight": Ines Calloway (suspect). Stub per SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
// Stub lines are placeholders for the ink agent.
VAR deduction_closed = false
VAR deduction_verdict_sc2_archivist = ""

=== start ===
Ines Calloway: Good evening. Mind the registers, and please don't lean on the shelves.
Ines Calloway: Placeholder second line of the warm greeting.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_archivist != "":
    Ines Calloway: I am not going to discuss this further. I have work to do.
- else:
    Ines Calloway: Back again? The stores are in order, which is more than I can say for the evening.
}
-> topics

= topics
+ [How was the lecture?] -> ask_night
+ [Tell me about the estate maps.] -> ask_own
+ {deduction_verdict_sc2_archivist == "" and not deduction_closed} [I know what you are.] -> accuse_check
+ [Leave it there.] -> leave

=== ask_night ===
Ines Calloway: It's an annex, not a museum. I was working.
Ines Calloway: Placeholder follow-up line.
-> hub.topics

=== ask_own ===
Ines Calloway: The oldest estate map in the stores is hand-drawn on calfskin. I unroll it twice a year.
Ines Calloway: Placeholder follow-up line.
-> hub.topics

=== accuse_check ===
Narrator: Say it and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ [Say it.] -> accuse

=== accuse ===
Narrator: You say it to Ines Calloway's face. #verdict:accuse
Ines Calloway: Cold. Disbelieving. I've never been so insulted in my own reading room.
Ines Calloway: Placeholder parting line. #exit_conversation
-> hub.topics

=== leave ===
Ines Calloway: Placeholder parting line. #exit_conversation
-> hub.topics
