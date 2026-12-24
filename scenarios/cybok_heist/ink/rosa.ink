// Dr Rosa Fenwick, release editor, at her desk in reception. The client for tonight's test.
// She opens the exercise, takes the drive back from the player, and opens the findings drill.
// Globals declared in the scenario sync into these VARs.
VAR cybok_hdd_taken = false
VAR cybok_hdd_recovered = false
VAR drive_handed_over = false
VAR findings_done = false
// Ink-only: true for the moment between a goodbye and the park in back.
VAR said_bye = false

=== start ===
-> hub

=== opening ===
Rosa Fenwick: You're the student from the security society? Good.
Rosa Fenwick: The file server's gone, the printers want the source by nine, and the only clean copy is on a drive in the Professor's safe.
Rosa Fenwick: Winston could open the doors, but the Head wants to know if someone without a key could.
Rosa Fenwick: Get the drive out, bring it back here, then tell me how you did it.
-> hub

=== hub ===
+ {cybok_hdd_taken and not drive_handed_over} [I've got the drive.]
    -> hand_over
+ {drive_handed_over and not cybok_hdd_recovered} [Let's go through the findings.]
    -> findings_drill
+ {not cybok_hdd_taken} [Where's the safe again?]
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
