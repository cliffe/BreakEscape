// test_topic_clues: cole's hub, with a relic errand (#quest_ask) that pays with a lock pick he no longer needs.
// The #ask_about body never runs: the engine takes the click and builds the Who, then Topic menu.
VAR pq_cole_wants = ""
VAR pq_cole_ready = false
VAR pq_cole_handed = false
VAR pq_cole_refused = ""
VAR keepsake_told = false

=== start ===
What.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ {pq_cole_wants == "" && not pq_cole_handed} [Lost anything? #kind:help] -> keepsake
+ {pq_cole_wants != "" && not pq_cole_handed} [What was it you lost? #kind:help] -> keepsake
+ {pq_cole_ready && not pq_cole_handed} [I found it. #kind:help] -> hand_over
+ [Goodbye #kind:leave]
    Yeah.
    #exit_conversation
    -> END

=== keepsake ===
{ keepsake_told: -> keepsake_again }
Funny you ask. #quest_ask:cole
{
- pq_cole_wants == "key_bells": My little brass bell. Bring it back and I'll make it worth your while.
- pq_cole_wants == "key_towns": My model village. Bring it back and I'll make it worth your while.
- pq_cole_wants == "int_diving": My old diving helmet. Bring it back and I'll make it worth your while.
- pq_cole_wants == "int_songs": My concertina. Bring it back and I'll make it worth your while.
- pq_cole_wants == "int_finds": My clay pot, the one off the seabed. Bring it back and I'll make it worth your while.
- pq_cole_wants == "int_bottles": My ship in a bottle. Bring it back and I'll make it worth your while.
- pq_cole_wants == "int_lights": My model lighthouse, the painted one. Bring it back and I'll make it worth your while.
- pq_cole_wants == "int_charts": My old sea chart. Bring it back and I'll make it worth your while.
- else: Not now.
}
{ pq_cole_wants != "":
    ~ keepsake_told = true
}
-> hub

=== keepsake_again ===
{
- pq_cole_wants == "key_bells": Still after my little brass bell.
- pq_cole_wants == "key_towns": Still after my model village.
- pq_cole_wants == "int_diving": Still after my old diving helmet.
- pq_cole_wants == "int_songs": Still after my concertina.
- pq_cole_wants == "int_finds": Still after my clay pot, the one off the seabed.
- pq_cole_wants == "int_bottles": Still after my ship in a bottle.
- pq_cole_wants == "int_lights": Still after my model lighthouse, the painted one.
- pq_cole_wants == "int_charts": Still after my old sea chart.
- else: Not now.
}
-> hub

=== hand_over ===
Let's see. #quest:cole
{
- pq_cole_handed:
    That's the one. Here, take my old picks. I've no use for them now. #give_item:lockpick
- pq_cole_refused == "kept":
    I do still want that back. Bring it over when you're ready.
- else:
    That's not it.
}
-> hub
