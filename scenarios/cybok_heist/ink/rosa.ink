// Dr Rosa Fenwick, release editor, at her desk in reception. The client for tonight's test.
// She opens the exercise, gives hints on request, takes the drive back from the player,
// and opens the findings drill.
// Globals declared in the scenario sync into these VARs.
VAR cybok_hdd_taken = false
VAR cybok_hdd_recovered = false
VAR drive_handed_over = false
VAR findings_done = false
VAR admin_open = false
VAR prof_open = false
VAR pc_open = false
VAR safe_open = false
VAR porter_lent_key = false
VAR porter_caught_you = false
VAR porter_read_letter = false
VAR porter_ko = false
// Ink-only: true for the moment between a goodbye and the park in back.
VAR said_bye = false
// Ink-only: how many hint layers she has given for each stage (0 to 3).
VAR h_door1 = 0
VAR h_door2 = 0
VAR h_pc = 0
VAR h_safe = 0
// Ink-only: one-off reactions, said once each.
VAR caught_said = false
VAR porter_ko_said = false

// A talk after a reload starts here: say where things stand, then the hub.
=== start ===
-> back

=== opening ===
Rosa Fenwick: You're the student from the security society? Good.
Rosa Fenwick: The file server's gone, the printers want the source by nine, and the only clean copy is on a drive in the Professor's safe.
Rosa Fenwick: Winston could open the doors, but the Head wants to know if someone without a key could.
Rosa Fenwick: Get the drive out, bring it back here, then tell me how you did it.
Rosa Fenwick: The letter on my desk is from the Head. Take it with you, in case anyone stops you.
-> hub

// Newest topics first. Each stage's hint is offered only while the player is at that
// stage, and each ask gives one layer more. The third layer is a recipe, never a code.
=== hub ===
+ {cybok_hdd_taken and not drive_handed_over} [I've got the drive.]
    -> hand_over
+ {drive_handed_over and not cybok_hdd_recovered} [Let's go through the findings.]
    -> findings_drill
+ {pc_open and not safe_open and not cybok_hdd_taken} [{h_safe == 0:What does the safe want?|{h_safe == 1:I still can't get the safe open.|Walk me through the safe.}}]
    -> hint_safe
+ {prof_open and not pc_open and not safe_open and not cybok_hdd_taken} [{h_pc == 0:What's this sticky note on the Professor's PC?|{h_pc == 1:I still can't get into the PC.|Walk me through the PC.}}]
    -> hint_pc
+ {admin_open and not prof_open and not cybok_hdd_taken} [{h_door2 == 0:I'm stuck on the Professor's door.|{h_door2 == 1:Still stuck on the Professor's door.|Walk me through the Professor's door.}}]
    -> hint_door2
+ {not admin_open and not cybok_hdd_taken} [{h_door1 == 0:I'm stuck on the admin office door.|{h_door1 == 1:Still stuck on that door.|Walk me through the pick.}}]
    -> hint_door1
+ {not admin_open and not cybok_hdd_taken} [Where's the safe again?]
    Rosa Fenwick: In the Professor's office, through the admin office behind me. Both doors are locked.
    -> hub
+ [I'll leave you to it.]
    #exit_conversation
    Rosa Fenwick: Go on, then.
    ~ said_bye = true
    -> back

// A re-talk re-enters here, so it says one fresh line for where things stand.
// Skipped once straight after a goodbye, which parks the story here.
=== back ===
{
- said_bye:
    ~ said_bye = false
- porter_ko and not porter_ko_said and not cybok_hdd_recovered:
    ~ porter_ko_said = true
    Rosa Fenwick: Winston's out cold. I'll ring someone for him. The Head will hear about that.
- porter_caught_you and not caught_said and not cybok_hdd_recovered:
    ~ caught_said = true
    -> caught_reaction
- cybok_hdd_recovered:
    Rosa Fenwick: Thanks again for tonight.
- drive_handed_over:
    Rosa Fenwick: Your findings, then.
- cybok_hdd_taken:
    Rosa Fenwick: Is that the drive?
- else:
    Rosa Fenwick: Need something?
}
-> hub

=== caught_reaction ===
{
- porter_read_letter:
    Rosa Fenwick: Winston says he caught you at a lock and you showed him the letter.
    Rosa Fenwick: A real intruder wouldn't have had one. That goes in the report.
- else:
    Rosa Fenwick: Winston says he caught you with a lock pick. I've squared it with him.
    Rosa Fenwick: A real intruder would have been stopped there, so that goes in the report.
}
-> hub

=== hint_door1 ===
{ porter_lent_key:
    Rosa Fenwick: You've got Winston's key. It's the door behind me.
    -> hub
}
{ h_door1 < 3:
    ~ h_door1 = h_door1 + 1
}
{
- h_door1 == 1:
    Rosa Fenwick: It's an old pin tumbler lock. You can pick it, or get hold of the key.
- h_door1 == 2:
    { porter_ko:
        Rosa Fenwick: There's a pick set in your bag. And Winston had the key on him when he went down.
    - else:
        Rosa Fenwick: There's a pick set in your bag. Or show Winston the Head's letter, and he can sign the key out to you.
    }
- else:
    Rosa Fenwick: Tap the tension wrench first and keep the tension on. Then press each pin up until it sets.
    Rosa Fenwick: If a pin goes too far, let the tension go and start again.
}
-> hub

=== hint_door2 ===
{ h_door2 < 3:
    ~ h_door2 = h_door2 + 1
}
{
- h_door2 == 1:
    Rosa Fenwick: That door takes the Professor's own key, or a pick.
- h_door2 == 2:
    Rosa Fenwick: The Professor keeps a spare key in that briefcase in the admin office.
- else:
    Rosa Fenwick: Pick the briefcase the way you did the first door, and the key's inside.
    Rosa Fenwick: Or pick the Professor's door itself. Same lock, same method.
}
-> hub

=== hint_pc ===
{ h_pc < 3:
    ~ h_pc = h_pc + 1
}
{
- h_pc == 1:
    Rosa Fenwick: Look at how the note ends. A string that ends in = signs is often encoded text.
- h_pc == 2:
    Rosa Fenwick: It's Base64. The CyberChef laptop in your bag turns it back, and there's a how-to in the reading room.
- else:
    Rosa Fenwick: Copy the whole note, = signs included, into CyberChef's From Base64.
    Rosa Fenwick: Then type what comes out into the Professor's PC.
}
-> hub

=== hint_safe ===
{ h_safe < 3:
    ~ h_safe = h_safe + 1
}
{
- h_safe == 1:
    Rosa Fenwick: The hint file on the Professor's PC says what the number is.
- h_safe == 2:
    Rosa Fenwick: It's a count of the CyBOK knowledge areas. The chart in the reading room lists them.
- else:
    Rosa Fenwick: Count the areas under the group headings, and leave out the Introduction.
    Rosa Fenwick: Then put zeros in front to make four digits.
}
-> hub

=== hand_over ===
Rosa Fenwick: That's it. The whole edition on one drive.
Narrator: Rosa plugs the drive into her laptop and copies the source.
~ drive_handed_over = true
Rosa Fenwick: Copied. Here, keep hold of it till the Professor's back. #complete_task:leave_with_cybok_hdd #set_global:drive_handed_over:true
-> findings_drill

// The drill opens after the trigger line. A choice must follow it at once, so the
// findings_done test only runs once the player has come back from the drill.
=== findings_drill ===
{ findings_done:
    -> findings_close
}
Rosa Fenwick: Now the part the Head asked for. Go through what you used, and put each one under the area it belongs to. # trigger_minigame:exercise-station exerciseId=cybok_findings
+ [That's all of it in the report.]
    -> findings_check

=== findings_check ===
{ findings_done:
    -> findings_close
}
Rosa Fenwick: Right, where were we? Your findings.
-> hub

=== findings_close ===
Rosa Fenwick: Good. That goes to the Head with the source.
+ [Good night, Rosa.]
    #complete_task:file_findings
    #exit_conversation
    Rosa Fenwick: Good night. Thank you.
    ~ said_bye = true
    -> back
