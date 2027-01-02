// test_influence: Gil. A one-step quest with both endings, a favour with one step (ask Nell about the kettle),
// a moment and a lapse. The #ask_about body never runs: the engine builds the Who, then Topic menu.
VAR pq_gil_taken = false
VAR pq_gil_ready = false
VAR pq_gil_handed = false
VAR pq_gil_revealed = false
VAR pq_gil_seen = false
VAR pq_gil_refused = ""
VAR fav_gil_taken = false
VAR fav_gil_done = false
VAR fav_gil_refused = ""
VAR demo_kettle_asked = false
VAR rap_gil = false

=== start ===
Evening. Wet one.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ {not pq_gil_handed} [Need a hand? #kind:quest] -> quest
+ {pq_gil_taken && pq_gil_ready && not pq_gil_handed} [Here's your tide table. #kind:quest] -> hand_in
+ {not fav_gil_taken && not fav_gil_done} [Anything small I can do? #kind:favour] -> favour
+ {fav_gil_taken && not fav_gil_done && demo_kettle_asked} [Nell says after the eight o'clock pot. #kind:favour] -> favour_done
* [Is the crossing bad tonight?] -> moment
* [Sunk anything lately?] -> lapse
* {rap_gil} [I saw your post. Is the Marigold dry yet? #kind:rapport] -> rapport
+ [Goodbye #kind:leave]
    Aye. Watch the step.
    #exit_conversation
    -> END

=== quest ===
I left my tide table in the hall crate. Fetch it over, would you? #set_global:pq_gil_taken:true #unlock_task:q_gil
-> hub

=== hand_in ===
Let's see. #quest:gil
{
- pq_gil_refused == "kept":
    Suit yourself. I'll wait.
    -> hub
- pq_gil_refused == "steps":
    Not yet. Look in the crate.
    -> hub
- pq_gil_refused == "item not held":
    You've not got it on you.
    -> hub
- pq_gil_refused != "":
    Not now.
    -> hub
}
#complete_task:q_gil
{ pq_gil_revealed: -> reveal }
Good. I've a school party crossing at seven and I didn't fancy guessing the depth. Thank you.
-> hub

=== reveal ===
Low water at one. That's what I needed.
The bell's been ringing under the bar since last night, and at one I can walk out to it.
I've carried half this town across that river. Tonight I'm not coming back for them.
Narrator: He pockets the table and does up his coat. #set_global:pq_gil_seen:true
-> END

=== reveal_replay ===
{ pq_gil_seen:
    -> END
}
-> reveal

=== favour ===
Ask Nell if I can have the kettle. There's a tin of ginger biscuits in it for you. #favour_ask:gil
{ fav_gil_refused == "":
    #unlock_task:f_gil
}
-> hub

=== favour_done ===
That'll do me. #favour:gil
{ fav_gil_refused == "":
    #complete_task:f_gil
    Here. Biscuits, as promised.
- else:
    Ask her first.
}
-> hub

=== moment ===
Bit of a swell. Nothing she can't take.
+ [You know that boat well.]
    Twenty years. She's steadier than I am. #moment:gil_moment
    Most folk only ask if she leaks.
    -> hub
+ [If you say so.]
    -> hub

=== rapport ===
Dry enough. One lad found the wet bit with his trousers. #moment:gil_rapport
Didn't think anybody read that.
-> hub

=== lapse ===
Not funny, that. I lost a good boat off the bar. #moment:gil_lapse
-> hub
