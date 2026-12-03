// SC2 "Lamplight": Ines Calloway (suspect). SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc2_archivist = ""

=== start ===
Ines Calloway: Good evening. If you came for the talk, you missed it. If you came for the archive, you have taste.
Ines Calloway: Mind the registers, and please don't lean on the shelves. They lean back.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_archivist != "":
    Ines Calloway: You've made up your mind about me, I gather. Then I'd rather you let me get on.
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
Ines Calloway: Somebody has to keep the paper dry while everyone else listens to stories.
-> hub.topics

=== ask_own ===
Ines Calloway: The oldest estate map in the stores is hand-drawn on calfskin. I unroll it twice a year.
Ines Calloway: Three villages on it no longer exist. Nobody knows why. I find that oddly restful.
-> hub.topics

=== accuse_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_archivist == "" and not deduction_closed} [Say it. This can't be taken back.] -> accuse

=== accuse ===
Narrator: You say it to Ines Calloway's face. #verdict:accuse
Ines Calloway: I beg your pardon? Eleven years I have catalogued this Society. Get out of my reading room.
Ines Calloway: And close the door. The damp gets in. #exit_conversation
-> hub.topics

=== leave ===
Ines Calloway: Off you go, then. Close the door. The damp gets in. #exit_conversation
-> hub.topics
