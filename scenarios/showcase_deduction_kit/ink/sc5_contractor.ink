// SC5 "Access Review": Rupert Dane (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does.

=== start ===
Rupert Dane: Agency sent me. Maintenance. Rupert.
Rupert Dane: Tell me where to look and I'll look. Tell me what to fix and I'll fix it.
-> hub.topics

=== hub ===
Rupert Dane: Back again? Go on, I'm between jobs.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the allotment?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Rupert Dane: Oh, wherever the rota sent me. Contractors go where they're told.
Rupert Dane: Nothing to report. Chips on the way home and the football on the radio.
-> hub.topics

=== ask_own ===
Rupert Dane: Beans are in. The slugs have their eye on them, but I have a plan.
Rupert Dane: The rota changes every week. The allotment's the one thing I get to plan.
-> hub.topics

=== leave ===
Rupert Dane: Right you are. I'll be about. #exit_conversation
-> hub.topics
