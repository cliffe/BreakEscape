// Closing debrief for test_forced_scene_resume. Three choice stops; reload at any of them.
// debrief_played and debrief_answers are scenario globals, synced by the engine.
VAR debrief_played = false
VAR debrief_answers = 0

=== start ===
# speaker:npc
# set_global:debrief_played:true
I've read your report. Let's go through it while it's fresh.
-> report

=== report ===
# speaker:npc
What did you notice first?
* [What happens to the report now?]
    ~ debrief_answers += 1
    # speaker:npc
    It goes to the site manager, and they fix what you found.
    -> report
+ [The side door was propped open.]
    ~ debrief_answers += 1
    # speaker:npc
    That matches the camera footage. Anyone could have walked in.
    -> cause

=== cause ===
# speaker:npc
Why do you think it was left like that?
+ [People were taking deliveries through it.]
    ~ debrief_answers += 1
    # speaker:npc
    Likely enough. The front desk is a long walk with a heavy box.
    -> advice
+ [Nobody thought it was their job to shut it.]
    ~ debrief_answers += 1
    # speaker:npc
    I've seen that before. Everyone assumes someone else will.
    -> advice

=== advice ===
# speaker:npc
Last one. What would you change?
+ [Fit a door alarm that sounds after a minute.]
    ~ debrief_answers += 1
    -> close
+ [Give deliveries a proper way in.]
    ~ debrief_answers += 1
    -> close

=== close ===
# speaker:npc
# complete_task:hear_debrief
# exit_conversation
Good. I've got everything I need. That's us done.
-> END
