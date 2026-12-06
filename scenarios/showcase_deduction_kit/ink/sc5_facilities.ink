// SC5 "Access Review": Owen Brack (suspect). Structure per SC5_CASE_SHEET.md section 11.2:
// the same shape as the other three suspects (one guarded topic, one warm topic, no grants, no tags
// but #exit_conversation). The board decides who is referred; the voice never does.

=== start ===
Owen Brack: Tester, is it? Owen. Facilities. If it leaks, hums or bangs, it's mine.
Owen Brack: Anything round here that hisses, leave it to me.
-> hub.topics

=== hub ===
Owen Brack: You again. Go on, I've a minute.
-> topics

= topics
+ [How was your evening yesterday?] -> ask_evening
+ [How's the boiler?] -> ask_own
+ [I'll let you get on.] -> leave

=== ask_evening ===
Owen Brack: Oh, about the building somewhere. Boilers don't keep office hours.
Owen Brack: Nothing to report. A bacon sandwich and a long argument with the radio.
-> hub.topics

=== ask_own ===
Owen Brack: Older than me and twice as stubborn. I keep it going with patience and a spanner.
Owen Brack: Every winter someone says replace it. Every winter it proves them wrong.
-> hub.topics

=== leave ===
Owen Brack: Right. Shout if anything starts dripping. #exit_conversation
-> hub.topics
