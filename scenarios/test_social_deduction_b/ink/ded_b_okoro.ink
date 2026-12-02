// Fixture B, "Night shift" (deduction plan §9.1 "Other content", §7.1): Ngozi Okoro, night operator.
// A suspect. Two topics, no tags (her night, and a light one): her own account of her night grants nothing (a suspect's
// own word is never a clue). Tone parity: one warm line (start), one guarded line (the rota), the
// same register as the other three suspects. Resting point: hub.topics, re-entered through `hub`.

=== start ===
Ngozi Okoro: Hello, you must be the new face. There are ginger biscuits in my top drawer. Nobody else eats them, so help yourself.
-> hub.topics

=== hub ===
Ngozi Okoro: Back for the biscuits?
-> topics

= topics
+ [Busy night on the console?] -> night
+ [What keeps you awake at four?] -> radio
+ [I'll let you get on.] -> leave

=== night ===
Ngozi Okoro: Quiet one. I was on the console all night.
Ngozi Okoro: The rota's a sore point, mind. Ask me about it again when I've had a coffee.
-> hub.topics

=== radio ===
Ngozi Okoro: The late phone-in on the radio. Grown men ringing in about their marrows. It's the best thing on air.
-> hub.topics

=== leave ===
Ngozi Okoro: Take a biscuit on your way. #exit_conversation
-> hub.topics
