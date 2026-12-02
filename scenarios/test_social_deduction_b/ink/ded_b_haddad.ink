// Fixture B, "Night shift" (deduction plan §9.1 "Other content", §7.1): Samira Haddad, service desk.
// A suspect. Two topics, no tags: a light one, and her ticket and her own laptop on the staff network (a
// policy breach that is not the profile). Her own account grants nothing. Tone parity: one warm line
// (start), one guarded line (what the ticket was), the same register as the other three suspects.
// Resting point: hub.topics, re-entered through `hub`.

=== start ===
Samira Haddad: Hi, welcome. If your laptop plays up tonight, shout for me. Nights are slow, so I like a puzzle. Mints are on my desk.
-> hub.topics

=== hub ===
Samira Haddad: Something broken already?
-> topics

= topics
+ [How's the service desk tonight?] -> desk
+ [What's the oddest ticket you've had?] -> odd_ticket
+ [I'll let you get on.] -> leave

=== desk ===
Samira Haddad: Slow. I went into the server room once, for a ticket I logged myself. I'd rather not go into what it was.
Samira Haddad: And yes, my own laptop's on the staff network. I know. It's on my list to sort.
-> hub.topics

=== odd_ticket ===
Samira Haddad: Someone logged their keyboard as haunted. It was a crumb under the space bar. I closed it as exorcised.
-> hub.topics

=== leave ===
Samira Haddad: Shout if the wifi drops. #exit_conversation
-> hub.topics
