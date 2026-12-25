// Leah's closing talk in the foyer (NPC id: leah_foyer). Sam speaks in it by
// prefix (sam_foyer). Opened at start by the room_entered mapping; reopening
// after an early close returns to the hub, which still reaches the end.
// The step after its last line completes meet_in_foyer, on every route. Nothing else does.
// If a required step is still open, Leah names it and the ending waits.

// Scenario globals
VAR j1_right = false
VAR j2_right = false
VAR sam_line_read = false
VAR josh_left = false
VAR pc_open = false
VAR poster_matched = false
VAR j3_right = false
VAR sam_hurt = 0
VAR id_flaw_missed = false
VAR choice_report = false
VAR choice_apology = false
VAR choice_made = false
VAR mission_done = false

// Leah's own flags (foyer record)
VAR talked = false
VAR ended = false
VAR quiet = false

-> start

=== function all_done() ===
~ return j1_right and j2_right and sam_line_read and josh_left and pc_open and poster_matched and j3_right and choice_made

=== start ===
-> hub

=== hub ===
{
- ended or mission_done:
    -> after
- not all_done():
    -> not_yet
- not talked:
    -> closing
- quiet:
    ~ quiet = false
- else:
    leah_foyer: Still here. Neither of us is going anywhere.
}
+ [Glad you two are OK.]
    sam_foyer: So are we.
    -> close_line
+ [Any time. That's what the drop-in's for.]
    sam_foyer: Lucky you were on, then.
    -> close_line

=== closing ===
leah_foyer: You found us. #delivery: lighter, a little embarrassed
leah_foyer: From now on it's Sam's app, the key swapped in person, and nothing private in the year chat.
{
- sam_hurt == 0:
    sam_foyer: I'm just glad you know it wasn't me. #delivery: warm, relieved
- sam_hurt == 1:
    leah_foyer: We got it wrong and I had a go at you, Sam. If we'd checked what the text really was first, I wouldn't have.
    sam_foyer: It's done. You were upset. I get it. #delivery: kindly
- else:
    leah_foyer: We got it wrong twice and I had a go at you both times, Sam. If we'd checked what each text really was first, I wouldn't have.
    sam_foyer: We're fine. Honestly. #delivery: warm
}
{choice_apology:
    sam_foyer: Coming to the drop-in was the right call, Leah.
- else:
    leah_foyer: Telling Dr Rashid was the right call.
}
{
- id_flaw_missed and choice_apology:
    leah_foyer: But I told Dr Rashid the page was sound, and he'd told the course team before I put him right. So for now anyone with a class list can still match the IDs.
    leah_foyer: If I'd told him straight away, he'd have changed them tonight, to random ones nobody can work out from a username.
- id_flaw_missed:
    leah_foyer: But I told him the page was sound, and he'd told the course team before I put him right. So for now anyone with a class list can still match the IDs.
    leah_foyer: If I'd told him straight away, he'd have changed them tonight, to random ones nobody can work out from a username.
- else:
    leah_foyer: And the page needs IDs nobody can work out from a username. Random ones, kept on the server.
}
// Set only here, so a chat closed part-way through replays the whole closing.
~ talked = true
~ quiet = true
-> hub

// Every route ends here. The tags are a step of their own, below the last line, so
// the credits wait until the player has read it. Keep -> DONE: with no text or choices
// in the step, the engine also runs it when the chat is closed early on the last line.
=== close_line ===
leah_foyer: Right. Home. Thank you, really. #delivery: warm, tired
~ ended = true
#complete_task:meet_in_foyer
#exit_conversation
-> DONE

// A required step is still open: name it, and hold the ending.
=== not_yet ===
{
- quiet:
    ~ quiet = false
- not (j1_right and j2_right and sam_line_read):
    leah_foyer: Hang on. We never finished with Sam's message and mine. Can we go back over that?
- not (josh_left and pc_open):
    leah_foyer: Hang on. You never got onto that shared PC in Lab 3.
- not (poster_matched and j3_right):
    leah_foyer: Hang on. We still don't know whose ID that is.
- else:
    leah_foyer: Hang on. We haven't sorted things with Josh yet.
}
+ [I'll sort it.]
    leah_foyer: We'll wait here.
    #exit_conversation
    ~ quiet = true
    -> hub

=== after ===
{quiet:
    ~ quiet = false
- else:
    leah_foyer: Go home. It's late.
}
+ [Night, Leah.]
    leah_foyer: Night. And thanks.
    #exit_conversation
    ~ quiet = true
    -> after
