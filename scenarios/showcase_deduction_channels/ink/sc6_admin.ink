// SC6 "Referral": Ollie Baird (suspect). Structure per SC6_CASE_SHEET.md section 11.3: the same shape for all four
// members (one warm line, one guarded line, no grants, no tags but #exit_conversation). The board decides; the voice never does.

=== start ===
Ollie Baird: Morning. Or whatever it is. Tea's in the kitchen, plants are by the window.
-> hub.topics

=== hub ===
Ollie Baird: Back again? Go on.
-> topics

= topics
+ [How's your week?] -> ask_week
+ [Tell me about the plant rota.] -> ask_own
+ [Leave it there.] -> leave

=== ask_week ===
Ollie Baird: Fine, I suppose. Admins don't make fuss.
Ollie Baird: The rota does itself. Mostly.
-> hub.topics

=== ask_own ===
Ollie Baird: There's a rota for watering the plants. Nobody follows it, so I water them.
Ollie Baird: The big fern is thriving. Don't tell anyone I've named it.
-> hub.topics

=== leave ===
Ollie Baird: Right. I'll be here. #exit_conversation
-> hub.topics
