// Josh Kendall. Two NPC ids share this file: josh_lab (Lab 3, opens at lab_brush)
// and josh_common (common room, opens at start). Branch on globals only.
// He deflects until the six globals are true, then folds on the hash match
// and the sign-in sheet (which puts two people in Lab 3; only the hash says which). Leah co-speaks in the confrontation.
// "quiet" is set before every exit, so the knot the chat rests in says nothing
// more until the player opens it again.

// Scenario globals
VAR j1_right = false
VAR j2_right = false
VAR sam_line_read = false
VAR j3_right = false
VAR pc_open = false
VAR poster_matched = false
VAR second_post_up = false
VAR id_flaw_missed = false
VAR choice_report = false
VAR choice_apology = false
VAR choice_made = false

// Josh's own flags
VAR quiet = false
VAR asked_pc = false
VAR asked_post = false
VAR confronted = false
VAR shown_hash = false
VAR shown_sheet = false
VAR folded = false
VAR chose = false
VAR lab_left = false

-> start

=== function ready() ===
~ return j1_right and j2_right and sam_line_read and j3_right and pc_open and poster_matched

=== start ===
-> hub

// Lab 3: Josh logs off and goes. The scenario walks him out.
=== lab_brush ===
{
- quiet:
    ~ quiet = false
- lab_left:
    josh_lab: Can't stop, sorry.
- else:
    josh_lab: Oh. Sorry, I'm off. It's all yours. #delivery: breezy, already moving
}
+ {not lab_left} [Were you just on that PC?]
    ~ lab_left = true
    josh_lab: Checking my timetable. See you.
    #exit_conversation
    ~ quiet = true
    -> lab_brush
+ [See you.]
    ~ lab_left = true
    josh_lab: Yeah, see you.
    #exit_conversation
    ~ quiet = true
    -> lab_brush

// Common room
=== hub ===
{
- choice_made or chose:
    -> after
- ready():
    -> confront
- quiet:
    ~ quiet = false
- second_post_up:
    josh_common: There's another post up. That page is a bit much tonight. #delivery: light, not looking up
- else:
    josh_common: Alright? Just waiting for my bus. #delivery: breezy
}
+ {not asked_pc} [Were you on the shared PC in Lab 3?]
    ~ asked_pc = true
    josh_common: For a bit. Half the year uses it.
    ~ quiet = true
    -> hub
+ {not asked_post} [Did you post Leah's message?]
    ~ asked_post = true
    josh_common: Me? I don't even know their code. You can't say it was me. #delivery: a little too quick
    ~ quiet = true
    -> hub
+ [Never mind.]
    josh_common: Sure.
    #exit_conversation
    ~ quiet = true
    -> hub

// Ready: Leah comes over and the player lays out the evidence.
=== confront ===
{
- folded:
    -> choice
- shown_hash and shown_sheet:
    -> folds
- quiet:
    ~ quiet = false
- not confronted:
    ~ confronted = true
    leah: Josh. Got a minute? #delivery: cool, steady
    josh_common: What's this about?
- else:
    josh_common: Still here, then.
}
+ {not shown_hash} [The poster ID is a hash of your username. I checked.]
    ~ shown_hash = true
    josh_common: That page is anonymous. It says so.
    leah: It isn't, though. Anyone can hash a name and compare.
    ~ quiet = true
    -> confront
+ {not shown_sheet} [You were in Lab 3 when it went up from the shared PC.]
    ~ shown_sheet = true
    josh_common: So was Aisha. Loads of people use that PC.
    leah: Two of you, then. And the hash says which.
    ~ quiet = true
    -> confront
+ [Give me a minute.]
    josh_common: Take your time. #delivery: dry
    #exit_conversation
    ~ quiet = true
    -> confront

=== folds ===
~ folded = true
// The last evidence pick set quiet; clear it so Leah's question in choice is heard.
~ quiet = false
josh_common: Fine. It was me. Both posts. #delivery: deflating, quiet
josh_common: It was sitting there in the year chat. I thought that page was anonymous. #delivery: quiet, embarrassed
josh_common: Sorry, Leah. It wasn't fair on you, or on Sam. #delivery: quiet, meaning it
-> choice

=== choice ===
{quiet:
    ~ quiet = false
- else:
    leah: Do we tell Dr Rashid, or does Josh take them down himself?
}
+ [Tell Dr Rashid. That's what he's there for.]
    ~ chose = true
    ~ choice_report = true
    #complete_task:settle_with_josh
    leah: I'm messaging him now.
    josh_common: Fair enough. #delivery: quietly
    -> choice_done
+ [Josh takes them down now and says sorry to you and Sam.]
    ~ chose = true
    ~ choice_apology = true
    #complete_task:settle_with_josh
    josh_common: Deleting them now. I'll message Sam as well.
    -> choice_done
+ [Give me a minute.]
    leah: Don't be long.
    #exit_conversation
    ~ quiet = true
    -> choice

=== choice_done ===
{choice_apology and not id_flaw_missed:
    leah: I'll still tell Dr Rashid about those IDs.
}
leah: Sam's meeting me in the foyer, through the door at the bottom of this room. Come and find us.
#exit_conversation
~ quiet = true
-> after

// After the choice: Josh is on his way out.
=== after ===
{
- quiet:
    ~ quiet = false
- choice_report:
    josh_common: I'll wait to hear from Dr Rashid.
- else:
    josh_common: They're gone. I'm going home.
}
+ [Night, Josh.]
    josh_common: Night.
    #exit_conversation
    ~ quiet = true
    -> after
