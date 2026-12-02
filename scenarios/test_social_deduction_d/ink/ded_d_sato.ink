// Fixture D, "Night train" (deduction plan §9.4, §7.1): Akiko Sato, a passenger in carriage 1.
// A suspect. Two topics: small talk and one more. Nothing the suspect says grants a clue; a clue they
// show is granted on the Narrator line that describes it (truth only). Tone parity: one warm line
// (start), one guarded line (small talk), the same register as the other passengers.
// Resting point: hub.menu; a re-talk re-enters `hub`, which speaks first (dialoguelint).

=== start ===
Akiko Sato: Hello. Have a mint, they're the strong kind. They keep me awake on night trains.
-> hub.menu

=== hub ===
Akiko Sato: Back again? There are plenty of mints left.
-> menu

= menu
+ [Long way to the coast?] -> small_talk
* [You look as if you've lost something.] -> ask_lost
+ [Sorry to bother you.] -> leave

=== small_talk ===
Akiko Sato: Far enough. I'd rather not talk about work, if you don't mind. It's been a long week of it.
-> hub.menu

=== ask_lost ===
Akiko Sato: My notebook. I had it on the seat beside me, and now it's gone.
Akiko Sato: If someone hands it in, I'd be grateful.
-> hub.menu

=== leave ===
Akiko Sato: Goodnight. Take a mint for the road. #exit_conversation
-> hub.menu
