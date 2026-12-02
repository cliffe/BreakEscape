// Fixture B, "Night shift" (deduction plan §9.1 "Other content", §7.1): Samira Haddad, service desk.
// A suspect. One small-talk topic, no tags: her ticket and her own laptop on the staff network (a
// policy breach that is not the profile). Her own account grants nothing. Tone parity: one warm line
// (start), one guarded line (the notes), the same register as the other three suspects.
// Resting point: hub.topics, re-entered through `hub`.

=== start ===
Samira Haddad: Hi. If anything on your laptop plays up tonight, I'm the one to shout for. Nights are slow, so I like a puzzle.
-> hub.topics

=== hub ===
Samira Haddad: Something broken already?
-> topics

= topics
+ [How's the service desk tonight?] -> desk
+ [I'll let you get on.] -> leave

=== desk ===
Samira Haddad: Slow. I went into the server room once, for a ticket I logged myself.
Samira Haddad: And yes, my own laptop's on the staff network. I know. Please don't put that in your notes.
-> hub.topics

=== leave ===
Samira Haddad: Shout if the wifi drops. #exit_conversation
-> hub.topics
