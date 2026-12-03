// Fixture D, "Night train" (deduction plan §9.4, §7.1): Mei Chen, a passenger in carriage 2.
// A suspect. Two topics: small talk and one more. No topic of any passenger grants a clue: the second
// topic's Narrator line points at something the player can look at (KD-R2-2 mechanics parity). Tone
// parity: one warm line (start), one guarded line (small talk, its own shape), one warm detail (topic 2).
// Resting point: hub.menu; a re-talk re-enters `hub`, which speaks first (dialoguelint).
VAR se_intel_d_chen_carry_2 = false

=== start ===
Mei Chen: Oh, hello. Sit down if you like. I've a flask of tea and no one to share it with.
-> hub.menu

=== hub ===
Mei Chen: Back again? There's still tea in the flask.
-> menu

= menu
+ [Long way to the coast?] -> small_talk
+ {not se_intel_d_chen_carry_2} [What are you reading?] -> ask_reading
+ [Sorry to bother you.] -> leave

=== small_talk ===
Mei Chen: Four stops, then the sea. Why I'm going is a long story, and I won't bore you with it.
-> hub.menu

=== ask_reading ===
Narrator: She closes a notebook and slips it into the small case at her feet.
Mei Chen: My own notes. I write down what I see from the window. Tonight it's mostly my reflection.
-> hub.menu

=== leave ===
Mei Chen: Goodnight. Mind the step between the carriages. #exit_conversation
-> hub.menu
