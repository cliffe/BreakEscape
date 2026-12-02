// Fixture B, "Night shift" (deduction plan §9.1 "Other content", §7.1): Gwen Morgan, shift supervisor.
// A suspect. Two topics, no tags: a light one, and what "in role" means for her server room checks. Her own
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
+ [What's the worst shift you've had?] -> worst_shift
+ [I'll let you get on.] -> leave

=== rounds ===
Gwen Morgan: Checks, mostly. My checks take me through the server room twice a shift, so that's in role. The rest is tea and paperwork.
Gwen Morgan: What goes in the shift book stays there until it's signed off. Nothing personal.
-> hub.topics

=== worst_shift ===
Gwen Morgan: The January the heating died. We did the whole week in coats and gloves, and the tea froze on the windowsill.
-> hub.topics

=== leave ===
Gwen Morgan: Give me a shout if the kettle's empty. #exit_conversation
-> hub.topics
