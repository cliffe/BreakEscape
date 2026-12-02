// Fixture B, "Night shift" (deduction plan §9.1 "Other content", §7.1): Gwen Morgan, shift supervisor.
// A suspect. One small-talk topic, no tags: what "in role" means for her server room checks. Her own
// account grants nothing. Tone parity: one warm line (start), one guarded line (the shift book), the
// same register as the other three suspects. Resting point: hub.topics, re-entered through `hub`.

=== start ===
Gwen Morgan: Evening. Good to have another pair of hands. The kettle's yours, just wash your mug after.
-> hub.topics

=== hub ===
Gwen Morgan: Need me for something?
-> topics

= topics
+ [What does a supervisor do all night?] -> rounds
+ [I'll let you get on.] -> leave

=== rounds ===
Gwen Morgan: Checks, mostly. In role means my supervisor checks. I walk the server room twice a shift.
Gwen Morgan: What goes in the shift book stays there until it's signed off. Nothing personal.
-> hub.topics

=== leave ===
Gwen Morgan: Off you go, then. #exit_conversation
-> hub.topics
