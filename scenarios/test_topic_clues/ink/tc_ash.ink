// test_topic_clues: Ash's hub, with the errand (a quests hand-in) that pays with the tool cupboard.
VAR pq_ash_refused = ""
VAR pq_ash_ready = false
VAR pq_ash_early = false
VAR pq_ash_handed = false
VAR errand_asked = false
VAR door_log_opened = false

=== start ===
Make it quick.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ {not pq_ash_handed} [Need anything? #kind:help] -> errand
+ {errand_asked && (pq_ash_ready || pq_ash_early) && not pq_ash_handed} [Here's your flask #kind:help] -> hand_in
+ [Goodbye #kind:leave]
    Right. Off you go.
    #exit_conversation
    -> END

=== errand ===
~ errand_asked = true
{
- door_log_opened or pq_ash_ready:
    My flask is in the store room. Bring it here. #set_global:pq_ash_taken:true
- else:
    My flask is in the store room. Bring it back once you've read the door log. #set_global:pq_ash_taken:true
}
-> hub

=== hand_in ===
Let's see it. #quest
{
- pq_ash_refused == "":
    Good. The tool cupboard's open for you.
- pq_ash_refused == "kept":
    I still want my flask back. Hand it over whenever you're ready.
- else:
    Not yet, then.
}
-> hub
