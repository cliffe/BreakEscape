// Fixture A, "Open evening" (deduction plan §9.2): the four hidden hostiles, named by role (DL32(b)).
// They fight; they barely talk. One line each in case the player reaches one calm; each ends the
// story (-> DONE), and a re-talk starts again at the NPC's currentKnot. No line names a
// guest or says who sent them.

=== doorman ===
Doorman: You've asked enough questions for one evening. The coats are this way, and so is the door. #exit_conversation
-> DONE

=== lookout ===
Lookout: Wrong room, friend. Nothing out here but the cold. #exit_conversation
-> DONE

=== acolyte ===
Acolyte: Hush. The rite has begun, and it doesn't care for latecomers. #exit_conversation
-> DONE

=== warden ===
Warden: No one leaves the sanctum until the candles are out. #exit_conversation
-> DONE
