// A helped cultist on the door steps (shared by all five <s>_steps placements). No speaker prefix, so the
// line is the speaking NPC's own. The first line is RP section 5's, kept word for word.

VAR steps_spoken = false

=== start ===
{ steps_spoken:
    We're finished with you. Go and watch it from your deck.
- else:
    ~ steps_spoken = true
    You've done your part. Go back to your ship.
}
+ [Leave. #kind:leave]
    #exit_conversation
    -> start
