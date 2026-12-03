// SC2 "Lamplight": Silas Penhallow (suspect). SC2_CASE_SHEET.md section 11.2: the same shape for all four members.
// No grants, no tags but #verdict:accuse and #exit_conversation. The board decides guilt; the voice never does.
VAR deduction_closed = false
VAR deduction_verdict_sc2_caretaker = ""

=== start ===
Silas Penhallow: Evening. Don't touch anything that's labelled, and don't touch anything that isn't.
Silas Penhallow: Anything rattles, drips or smokes tonight, you come and find me before you find Dunmore.
-> hub.topics

=== hub ===
{ deduction_verdict_sc2_caretaker != "":
    Silas Penhallow: Aye. Made your mind up, have you. Well. That's that.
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
Silas Penhallow: Tonight it was a radiator that groans like it remembers something.
-> hub.topics

=== ask_own ===
Silas Penhallow: Her name's Hester. She's older than the annex, and she's never let me down once.
Silas Penhallow: Bangs like a drum when she's cold. You get fond of a thing that complains.
-> hub.topics

=== accuse_check ===
Narrator: Say it to their face and it is said. It cannot be taken back.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_caretaker == "" and not deduction_closed} [Say it. This can't be taken back.] -> accuse

=== accuse ===
Narrator: You say it to Silas Penhallow's face. #verdict:accuse
Silas Penhallow: ... Twenty-two years I've kept this place warm. Say what you like.
Silas Penhallow: I've a boiler to see to. #exit_conversation
-> hub.topics

=== leave ===
Silas Penhallow: Right you are. Mind how you go. #exit_conversation
-> hub.topics
