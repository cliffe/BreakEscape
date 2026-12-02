// Fixture B, "Night shift" (deduction plan §9.1 "Other content", §7.1): Ngozi Okoro, night operator.
// A suspect. One small-talk topic, no tags: her own account of her night grants nothing (a suspect's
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
+ [I'll let you get on.] -> leave

=== night ===
Ngozi Okoro: Quiet one. I was on the console all night.
Ngozi Okoro: Just don't ask me about the rota. I've said all I'm going to say about the rota.
-> hub.topics

=== leave ===
Ngozi Okoro: Take a biscuit on your way. #exit_conversation
-> hub.topics
