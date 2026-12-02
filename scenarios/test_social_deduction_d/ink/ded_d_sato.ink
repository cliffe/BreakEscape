// Fixture D, "Night train" (deduction plan §9.4, §7.1): Akiko Sato, a passenger in carriage 1.
// A suspect. Two topics: small talk and one more. No topic of any passenger grants a clue: the second
// topic's Narrator line points at something the player can look at (KD-R2-2 mechanics parity). Tone
// parity: one warm line (start), one guarded line (small talk, its own shape), one warm detail (topic 2).
// Resting point: hub.menu; a re-talk re-enters `hub`, which speaks first (dialoguelint).
VAR se_intel_d_sato_carry_1 = false

=== start ===
Akiko Sato: Hello. Have a mint, they're the strong kind. They keep me awake on night trains.
-> hub.menu

=== hub ===
Akiko Sato: Back again? There are plenty of mints left.
-> menu

= menu
+ [Long way to the coast?] -> small_talk
+ {not se_intel_d_sato_carry_1} [You look as if you've lost something.] -> ask_lost
+ [Sorry to bother you.] -> leave

=== small_talk ===
Akiko Sato: Far enough. Ask me again after a coffee. I'm no talker this late.
-> hub.menu

=== ask_lost ===
Narrator: She pats the empty seat beside her.
Akiko Sato: My notebook. Three years of recipes, all in pencil. The steward says lost property ends up in carriage 3.
-> hub.menu

=== leave ===
Akiko Sato: Goodnight. Take a mint for the road. #exit_conversation
-> hub.menu
