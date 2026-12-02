// SC2 "Lamplight": Silas Penhallow (suspect). Stub per SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
// Stub lines are placeholders for the ink agent.
VAR deduction_closed = false
VAR deduction_verdict_sc2_caretaker = ""

=== start ===
Silas Penhallow: Evening. Don't touch anything that's labelled, and don't touch anything that isn't.
Silas Penhallow: Placeholder second line of the warm greeting.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_caretaker != "":
    Silas Penhallow: Aye. Well. That's that.
- else:
    Silas Penhallow: You again. Something broken?
}
-> topics

= topics
+ [How was the lecture?] -> ask_night
+ [Tell me about the boiler.] -> ask_own
+ {deduction_verdict_sc2_caretaker == "" and not deduction_closed} [I know what you are.] -> accuse_check
+ [Leave it there.] -> leave

=== ask_night ===
Silas Penhallow: Where's a caretaker ever? Wherever something's broken.
Silas Penhallow: Placeholder follow-up line.
-> hub.topics

=== ask_own ===
Silas Penhallow: Her name's Hester. She's older than the annex, and she's never let me down once.
Silas Penhallow: Placeholder follow-up line.
-> hub.topics

=== accuse_check ===
Narrator: Say it and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ [Say it.] -> accuse

=== accuse ===
Narrator: You say it to Silas Penhallow's face. #verdict:accuse
Silas Penhallow: ... Well. If you say so.
Silas Penhallow: Placeholder parting line. #exit_conversation
-> hub.topics

=== leave ===
Silas Penhallow: Placeholder parting line. #exit_conversation
-> hub.topics
