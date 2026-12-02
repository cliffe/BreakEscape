// Fixture B, "Night shift" (deduction plan §9.1, §7.1): Erik Lindqvist, facilities engineer. A suspect.
// Pay: he hands over the copy of his overtime complaint once (#give_item:notes; he holds one notes
// item, b_overtime_complaint). The pickup's trigger grants his grievance cell, so this story grants
// nothing itself (a suspect's own word is never a clue, DL31).
// Alarm: offered only once Tomás has mentioned it (b_heard_alarm); he checks with Nair, then gives the
// server room code in plain text. His account of his own night grants nothing.
// A light topic (the building) as each suspect has. Tone parity (§7.1): one warm line (start), one guarded line (the check before the code), the same
// register as the other three suspects. Resting point: hub.topics, re-entered through `hub`.
VAR b_heard_alarm = false
VAR complaint_given = false

=== start ===
Erik Lindqvist: Evening. Watch the step by the door. It catches everyone, and I've been meaning to fix it since March.
-> hub.topics

=== hub ===
Erik Lindqvist: Still about? What can I do for you?
-> topics

= topics
+ [How's the pay on nights?] -> pay
+ [Does this building ever go quiet?] -> noises
+ {b_heard_alarm} [Tomás heard the server room alarm last night. What happened?] -> alarm
+ [I'll let you get on.] -> leave

=== pay ===
{ complaint_given:
    Erik Lindqvist: Still waiting on it. You've got my copy; that's the whole story.
    -> hub.topics
}
~ complaint_given = true
Erik Lindqvist: Overtime for the cooling checks has not been paid since August. Here, have a copy. #give_item:notes
Erik Lindqvist: Filed it in writing, so there's nothing to add. Saves me going on about it.
-> hub.topics

=== noises ===
Erik Lindqvist: Never. The pipes knock after midnight and the lift talks to itself. You get fond of it.
-> hub.topics

=== alarm ===
{ alarm > 1:
    Erik Lindqvist: Same as before. 4417, until I change it in the morning.
    -> hub.topics
}
Erik Lindqvist: I was in at twenty to twelve and gone by one. Check the log.
Erik Lindqvist: Nair said you'd be coming. Hang on… Right. It's 4417. I'm changing it in the morning.
-> hub.topics

=== leave ===
Erik Lindqvist: Right you are. #exit_conversation
-> hub.topics
