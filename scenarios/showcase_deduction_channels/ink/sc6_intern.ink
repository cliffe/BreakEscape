// SC6 "Referral": Joss Amari (suspect). Structure per SC6_CASE_SHEET.md section 11.3: the same shape for all four
// members (one warm line, one guarded line, no grants, no tags but #exit_conversation). The board decides; the voice never does.

=== start ===
Joss Amari: Hi! Sorry, I'm Joss. Everyone here says I'll get used to the printer.
-> hub.topics

=== hub ===
Joss Amari: Back again? Go on.
-> topics

= topics
+ [How's your week?] -> ask_week
+ [Tell me about the cat in your margins.] -> ask_own
+ [Leave it there.] -> leave

=== ask_week ===
Joss Amari: Is this about the email?
Joss Amari: Sorry. Ignore me. It's been a long week.
-> hub.topics

=== ask_own ===
Joss Amari: That's Biscuit. Not my cat. Just a cat I draw.
Joss Amari: Fern says every margin needs a hobby. Biscuit's mine.
-> hub.topics

=== leave ===
Joss Amari: Right. I'll be here. #exit_conversation
-> hub.topics
