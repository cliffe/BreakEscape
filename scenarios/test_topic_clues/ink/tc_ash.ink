// test_topic_clues: Ash's hub, with the errand (a quests hand-in) that pays with the tool cupboard.
VAR pq_ash_refused = ""

=== start ===
Make it quick.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Need anything? #kind:help] -> errand
+ [Here's your flask #kind:help] -> hand_in
+ [Goodbye #kind:leave]
    Right. Off you go.
    #exit_conversation
    -> END

=== errand ===
My flask is in the store room. Bring it back once you've read the door log.
-> hub

=== hand_in ===
Let's see it. #quest
{ pq_ash_refused == "":
    Good. The tool cupboard's open for you.
- else:
    Not yet, then.
}
-> hub
