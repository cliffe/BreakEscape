// ===========================================
// m07 The Architect's Gambit -- THOMAS PARK
// NPC id: thomas_park   displayName: Thomas Park
// Room: cable_vault. Static. PASS 5 alignment r1 (M5): speaks first on every
// entry while he is still working (room_entered mapping in scenario.json.erb).
//
// Critical Mass sabotage tech, in the vault to cut the facility's own backup
// power. Cold, brief, busy. He is pressure on the last approach, not plot.
//
// Three resolutions per CONTRACT.md park_resolved: "talked" / "ko" / "evaded".
// The only thing that reaches him is the casualty projection, because he was
// briefed on a building and not on a number.
// ===========================================

VAR park_resolved = "" // Synced scenario global (a Restart clears "ko": scenario.json.erb)
VAR park_ko = false
// S5: the park_cut timer fired (synced scenario global). Park has opened the transfer switch and is leaving.
VAR backup_cut = false
// S5: the Architect has released Park (synced scenario global, set at T-10); the cut is under way.
VAR park_cut_started = false
VAR after_cut_seen = false
VAR after_cut_quiet = false
VAR casualty_projection_found = false

VAR park_greeted = false
// PASS 5 puzzle chains r1 (F1, closes C5): returns counted in an ink variable,
// so npcInkVariables carries it over a page reload (visit counts don't survive).
VAR park_returns = 0
// Fix-check N4: set while the player is backed off and waiting; a re-talk in
// the same room re-enters evaded_hold, which counts that as the return.
VAR park_hold_seen = false
VAR four_minutes_said = false // local: Park's four-minutes line plays once (R1 m07 tail)
// Blind A m2: the splice is in this room; reading it gives the player one more thing to put to him.
VAR splice_found = false
// Local: set in splice, read in stand_down (survives reload; the splice visit count does not).
VAR splice_asked = false
// Confirm-run minor: counted in ink variables (visit counts don't survive a reload).
// The two refusals are offered until each has been heard twice; the second one
// carries the "signed number" cue, and then the dead options leave the hub.
VAR refuse_count = 0
VAR paid_count = 0
VAR projection_nudge_said = false

=== start ===
{park_ko:
    -> down_and_out
}
{backup_cut and not park_ko:
    -> after_cut
}
{park_resolved == "talked":
    -> gone
}
{park_resolved == "evaded":
    -> back_at_it
}
-> entry

=== entry ===
// PASS 2: the transfer switch is upstairs in the generator hall; he is in the
// vault, cutting the control run that feeds it (the jumper upstairs is his too).
Narrator: He is kneeling at an open junction box on the control run to the transfer switch. He doesn't stop working.

{park_cut_started and not backup_cut and not four_minutes_said:
    Thomas Park: Four minutes and I'd have been out. Four.
    ~ four_minutes_said = true
}

~ park_greeted = true
-> hub

=== hub ===
// Tested here as well as in start: the cut can land while this chat is parked at the menu.
{backup_cut and not park_ko:
    -> after_cut
}
+ {refuse_count < 2} [Step away from the cable.]
    -> refuse
+ {casualty_projection_found} [Read this. It's the projection for what you're covering.]
    -> projection
+ {paid_count < 2} [Who's paying you to cut the backup?]
    -> paid
* {splice_found} [The north trunk's spliced. Someone's been listening to this building for months.]
    -> splice
// Blind run A fixes (M1, M2): the fight choice is marked, and so is the way out.
// On the second visit the way out says there won't be another.
+ [Then finish it and see what happens. (Fight him.)]
    -> goes_loud
+ {park_returns < 1} [Nothing. I was never here. (Back off.)]
    -> evade
+ {park_returns >= 1} [Nothing. I was never here. (Back off. Next time he swings.)]
    -> evade

// Blind A m2: a repeat gets a shorter answer, not the same speech again.
=== refuse ===
~ refuse_count = refuse_count + 1
{refuse_count > 1:
    Thomas Park: {&Still no.|I said no.|Words aren't going to move this wire.}
    {not casualty_projection_found and not projection_nudge_said:
        ~ projection_nudge_said = true
        Narrator: He was told the building was empty. Mercer's casualty projection, in the control room, might reach him.
    }
    -> hub
}
Thomas Park: No.

Narrator: He doesn't look up. The stripped wire in his hand stays a finger's width from the terminal.

Thomas Park: I lean in and this building loses its backup. Talk quieter.
-> hub

=== paid ===
~ paid_count = paid_count + 1
{paid_count > 1:
    Thomas Park: {&Same answer. A building.|I told you. I don't ask.}
    {not casualty_projection_found and not projection_nudge_said:
        ~ projection_nudge_said = true
        Narrator: He was told the building was empty. Mercer's casualty projection, in the control room, might reach him.
    }
    -> hub
}
Thomas Park: Job's a building. Cut the backup, walk out, get paid. I don't ask about the rest.
Thomas Park: Asking is how you end up in a room with someone like you.
-> hub

=== splice ===
~ splice_asked = true
Narrator: For the first time his hands stop.

Thomas Park: That's not mine. I cut wires. I don't listen in.
Thomas Park: If somebody's had a tap on that run for months, they already had what they wanted from this building. They just needed the backup gone.

Narrator: He goes back to the junction box, slower than before.
-> hub

=== projection ===
// A chat closed on this menu is re-entered here, so the cut is tested here too.
{backup_cut and not park_ko:
    -> after_cut
}
Narrator: You hold the page where the flashlight can find it. He reads two lines. The number is on the second.

Thomas Park: Two hundred and forty. Three hundred and eighty-five.

Narrator: The trunk runs hum.

Thomas Park: They said a building. Empty, they said. Nobody in it.

+ [The building's empty. The people are on the other end of the wires.]
    -> stand_down
+ [You've got four minutes. Spend them walking out.]
    -> stand_down

=== stand_down ===
~ park_resolved = "talked"
#set_global:park_resolved:talked
#complete_task:neutralise_park
Narrator: He lays the wire down on the mat and puts his hands on his knees.

Thomas Park: I'm not helping you. Put that on record. I'm just not doing this one.

{not splice_asked:
    Thomas Park: The north trunk run's tapped. Months ago. Not me.
}

Narrator: He picks up his bag and walks out past you, unhurried.

#exit_conversation
-> gone

=== goes_loud ===
Thomas Park: Right.
-> swing

// PASS 5 alignment r2 (m7): the third visit lands here too, without "Right."
= swing
Narrator: He comes up off his knees with the cable cutters swinging.
-> turned

// PASS 5 puzzle chains r1 (F1): he is already standing in last_chance.
= lunge
Narrator: You give ground. He comes after you with the cable cutters.
-> turned

= turned
~ park_resolved = "ko"
#set_global:park_resolved:ko
#hostile:thomas_park
#exit_conversation
-> parked

=== evade ===
Narrator: You back into the dark of the stairwell. He waits, then goes back to the junction box.

~ park_resolved = "evaded"
#set_global:park_resolved:evaded
#exit_conversation
-> evaded_hold

=== evaded_hold ===
// Fix-check N4: the engine resumes a closed chat by re-entering the knot its
// choices came from. The first pass (right after backing off) stops at the
// choice and the chat closes; a re-talk without leaving the room runs the top
// again, and goes to back_at_it exactly as a room re-entry does.
{park_hold_seen:
    -> back_at_it
}
~ park_hold_seen = true
+ [(Leave it.)]
    #exit_conversation
    -> evaded_hold

=== back_at_it ===
// A re-talk in the same room comes here from evaded_hold, not through start, so the cut is tested here too.
{backup_cut and not park_ko:
    -> after_cut
}
// PASS 5 alignment r1 (M5): the entry chat now opens on every return, so a
// third visit gets its own line rather than "Second time" again.
// PASS 5 puzzle chains r1 (F1, C5): branch on park_returns, not visit counts.
~ park_returns = park_returns + 1
~ park_hold_seen = false
{park_returns <= 1:
    Narrator: He is still at the junction box, working faster. His flashlight finds the door before you're through it.
    Thomas Park: Second time. There isn't a third.
    -> hub
}
// PASS 5 puzzle chains r1 (F1): HaX sends the player back with the projection,
// so carrying it on the third visit buys one sentence. Without it, he swings
// (alignment r2 m7: backing off twice is a real choice).
{casualty_projection_found:
    -> last_chance
}
Narrator: He sets the wire down on the mat without looking round.
Thomas Park: I said there wasn't a third.
-> goes_loud.swing

=== last_chance ===
// A chat closed on this menu is re-entered here, so the cut is tested here too.
{backup_cut and not park_ko:
    -> after_cut
}
Narrator: He comes up off his knees with the cable cutters in his fist, and waits.
Thomas Park: I said there wasn't a third. You've got one sentence.
+ [(Hold up the projection.)]
    -> projection
+ [(Step back. He'll come at you.)]
    -> goes_loud.lunge

=== gone ===
Narrator: The junction box cover is back on, finger-tight. His flashlight lies on the mat, still on.

+ [Move on.]
    #exit_conversation
    -> gone

// S5: Park finished the cut and is leaving. Its own knot pair: the once-only
// opening lines are in after_cut, the choices in after_cut_hub, so the lines
// never replay on a loop. S6 fix: a reopen in the same page re-enters the knot that
// owns the saved choices (person-chat-minigame.js re-navigates to it), so it never
// passes after_cut. The return-visit line therefore lives in after_cut_hub, gated by
// after_cut_quiet: set whenever the hub is entered straight after lines were said.
=== after_cut ===
{after_cut_seen:
    -> after_cut_hub
}
~ after_cut_seen = true
Narrator: Park is already shouldering his bag. The control run behind him is cut clean.
Thomas Park: It's done. You're late.
Thomas Park: I opened the transfer switch. It stays open till a crew comes.
~ after_cut_quiet = true
-> after_cut_hub

=== after_cut_hub ===
{after_cut_quiet:
    ~ after_cut_quiet = false
- else:
    Narrator: He is nearly at the service stair. He doesn't turn round.
}
* [Who sent you?]
    Thomas Park: A man I never met. The money came first, the instructions after.
    ~ after_cut_quiet = true
    -> after_cut_hub
+ [Let him go.]
    Narrator: He steps round you and takes the service stair.
    #exit_conversation
    -> after_cut_hub

=== down_and_out ===
{backup_cut:
    Narrator: He is out cold against the cable rack. The switch upstairs is already open.
- else:
    Narrator: He is out cold against the cable rack. The backup power stays up.
}

+ [Move on.]
    #exit_conversation
    -> down_and_out

// PASS 2 (lesson 21): never DONE. A hostile Park can't be talked to, so this
// only holds the story open.
=== parked ===
+ [Leave it.]
    #exit_conversation
    -> parked
