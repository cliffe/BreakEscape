// Luis Ferreira: cook, in the mess. Warm, and thinks in meals.
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_luis_wants, set by #quest_ask:luis). His thank-you is his pass card, for every role.

// Topic clues: story mark, written by the server
VAR tc_mark_luis = false

// Relic quest: the clue id he asks for. The engine sets pq_luis_ready while the player holds it.
VAR pq_luis_wants = ""
VAR pq_luis_ready = false
VAR pq_luis_handed = false

// Server and engine globals
VAR pq_luis_revealed = false
VAR pq_luis_helped = false
VAR pq_luis_lost = false
VAR pq_finale = false
VAR pq_luis_beaten = false
VAR pq_luis_wronged = false
VAR pq_luis_refused = ""
// Mission global: set when a fight with him ends in a walk-away calm (npc_calmed mapping).
VAR s_luis_fought = false

// The other one in the mess is knocked out (mission global): one line about it, and no cheer afterwards.
VAR s_down_beatrix = false

// Story state
VAR luis_saw_ko = false
VAR luis_met = false
VAR luis_job_heard = false
VAR luis_beaten_seen = false
VAR luis_wronged_seen = false
VAR luis_found_seen = false
VAR luis_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR luis_lost_seen = false
// SB5: a chat closed mid-thanks keeps the thank-you. reward_told is set as the thanks shows; gift_taken just before the give.
VAR luis_reward_told = false
VAR luis_gift_taken = false

=== function luis_done() ===
~ return pq_luis_beaten or pq_luis_wronged or pq_luis_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function luis_fought() ===
~ return pq_luis_lost or s_luis_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function luis_cold() ===
~ return luis_fought() or pq_luis_refused == "accused"

=== start ===
{ luis_met or luis_done(): -> hub }
~ luis_met = true
// With Beatrix down, no soup and no introduction: the hub says the one line.
{ luis_fought() or s_down_beatrix: -> hub }
Luis Ferreira: Luis, the cook. Sit, sit. There's soup if you want it.
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_luis_beaten and not luis_beaten_seen: -> after_beaten }
{ pq_luis_wronged and not luis_wronged_seen: -> after_wronged }
{ pq_luis_helped and not luis_found_seen: -> reveal -> }
{ s_down_beatrix and not luis_saw_ko and not luis_done() and not luis_fought(): -> saw_ko }
{
- luis_done():
    {
    - pq_luis_beaten:
        Luis Ferreira: No more talk. They're still coming.
    - pq_luis_wronged:
        Luis Ferreira: Find somebody else to cook for you.
    - else:
        Luis Ferreira: Galley's shut. I'm waiting for my guests.
    }
- luis_fought() and not luis_lost_seen:
    ~ luis_lost_seen = true
    Luis Ferreira: Not after that. I don't want anything from you.
// Cold after the lost line: one cold line each visit, never a friendly one.
- luis_cold():
    Luis Ferreira: Say what you need.
- returning and s_down_beatrix:
    Luis Ferreira: Say what you need, my friend. Quietly.
- returning:
    Luis Ferreira: {&Hello again.|Back for more? Sit, sit.|Come in, come in.}
}
-> topics

// Short menu: Ask about, the relic slot (ask, then one hand-in per relic once held), the job, goodbye.
// Hand-in: one tap. The engine's popup is the only warning; #quest:luis sits on the spoken look line.
// The thanks and the tool are the same whatever his role; then the reveal, or his own small confession.
= topics
+ {not luis_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the thanks was cut off before the card; it stays on offer until taken.
+ {luis_reward_told and not luis_gift_taken and not pq_luis_beaten and not pq_luis_wronged} [You were about to say? #kind:help]
    -> luis_gift ->
    -> topics
+ {not luis_done() and not luis_fought() and not pq_finale and pq_luis_wants == "" and not pq_luis_handed} [Anything I can find for you? #kind:help]
    {
    - s_down_beatrix:
        Luis Ferreira: Now? All right. #quest_ask:luis
    - else:
        Luis Ferreira: Ah, since you ask. #quest_ask:luis
    }
    {
    - pq_luis_wants == "key_bells": Luis Ferreira: My friend, I would love the bell from a drowned chapel, if you find it.
    - pq_luis_wants == "key_towns": Luis Ferreira: If you find the map of the drowned villages, please bring it to me.
    - pq_luis_wants == "int_diving": Luis Ferreira: I would be so glad of the old brass diving helmet, my friend.
    - pq_luis_wants == "int_finds": Luis Ferreira: Please, if you see the clay pot off the seabed, bring it to me.
    - pq_luis_wants == "int_songs": Luis Ferreira: My friend, I would love the old concertina if it turns up.
    - pq_luis_wants == "int_bottles": Luis Ferreira: If the ship in a bottle turns up, I would love to have it.
    - pq_luis_wants == "int_lighthouses": Luis Ferreira: I would be grateful for the brass lamp from an old lighthouse, my friend.
    - pq_luis_wants == "int_charts": Luis Ferreira: Please bring me the old chart of the approaches, if you find it.
    - else: Luis Ferreira: Nothing comes to mind. Ask me again later.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "key_bells" && not luis_done() && not luis_fought() && not pq_finale} [Here's the bell from a drowned chapel. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: The chapel bell, thank you, my friend!
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "key_towns" && not luis_done() && not luis_fought() && not pq_finale} [Here's the map of the drowned villages. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: My friend, thank you for the village map.
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_diving" && not luis_done() && not luis_fought() && not pq_finale} [Here's the old brass diving helmet. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: The diving helmet, thank you, my friend!
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_finds" && not luis_done() && not luis_fought() && not pq_finale} [Here's the clay pot off the seabed. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: My friend, thank you for the seabed pot.
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_songs" && not luis_done() && not luis_fought() && not pq_finale} [Here's the old concertina. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: The concertina, thank you, my friend!
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_bottles" && not luis_done() && not luis_fought() && not pq_finale} [Here's the ship in a bottle. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: My friend, thank you for the ship in a bottle.
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_lighthouses" && not luis_done() && not luis_fought() && not pq_finale} [Here's the brass lamp from an old lighthouse. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: The lighthouse lamp, thank you, my friend!
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_charts" && not luis_done() && not luis_fought() && not pq_finale} [Here's the old chart of the approaches. #kind:show]
    Luis Ferreira: You found it? #quest:luis
    {
    - pq_luis_handed:
        ~ luis_reward_told = true
        Luis Ferreira: My friend, thank you for the old chart.
        -> luis_gift ->
        {pq_luis_revealed:
            -> reveal ->
        }
    - pq_luis_refused == "kept":
        Luis Ferreira: No matter, my friend, it stays with you.
    - else:
        Luis Ferreira: Wait, my hands are wet. Try again, my friend.
    }
    -> topics
* {not luis_done()} [{tc_mark_luis: About the galley tablet|About something you found} #kind:show #needs:tc_mark_luis] -> mark_talk
* {not luis_done() and not luis_job_heard} [What's cooking tonight? #kind:ask] -> job
+ [I'll leave you to cook. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { luis_cold() and not luis_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - luis_done():
        Luis Ferreira: Go.
    - not luis_cold() and s_down_beatrix:
        Luis Ferreira: Watch your step on the way out.
    - not luis_cold():
        Luis Ferreira: Come back when you're hungry. Everybody does.
    }
    -> hub

// The reveal after a hand-in that gives him away (a tunnel; no choices).
= reveal
~ luis_found_seen = true
Luis Ferreira: The ones who climb up out of the sea are hungry. I feed them, and I keep a door open for them.
Luis Ferreira: Soon there'll be more of them aboard than of us.
->->

// The story mark (a password stuck to the device). The same words whatever his role; two replies, each with its own answer.
= mark_talk
Luis Ferreira: The tablet lives by the stove, and my hands are always in flour. So the password lives on a note beside it, my friend.
+ [Anyone passing could order on your card. #kind:say]
    Luis Ferreira: Then anyone could buy their dinner on me. The note goes in my head, flour or no flour.
    -> topics
+ [Who else uses it? #kind:ask]
    Luis Ferreira: Whoever's hungry and wants something on the next order. It's a ship, my friend. We share.
    -> topics

=== job ===
~ luis_job_heard = true
Luis Ferreira: Fish stew, if the sea lets it sit in the pot. Bread in the morning, or the crew sulk.
Luis Ferreira: Everything comes out of the cold store behind the galley, my friend.
Luis Ferreira: The Wi-Fi's only any good in here, so my phone never leaves the mess.
-> hub.topics

=== luis_gift ===
~ luis_gift_taken = true
Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
->->

=== after_beaten ===
~ luis_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ luis_wronged_seen = true
-> wronged_speech ->
-> hub.topics

// His one line after Beatrix is knocked out. Says nothing of anyone's guilt.
=== saw_ko ===
~ back = 0
~ luis_saw_ko = true
Luis Ferreira: Somebody's gone down hard in my mess. Ask what you need, my friend, but from that side of the table.
-> hub.topics

=== wronged_speech ===
Luis Ferreira: I fed you. I fed all of you. And this is what I get.
->->

// Opened by the engine 5 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_luis_beaten and not luis_beaten_seen:
    ~ luis_beaten_seen = true
    -> caught_speech ->
- pq_luis_wronged and not luis_wronged_seen:
    ~ luis_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Luis is out cold.
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH03 4.4).
=== caught_speech ===
Luis Ferreira: Lock me in, then. They know the way through without me now.
Luis Ferreira: They've eaten well on this ship. They'll be strong when they come aboard.
->->

// For the foredeck at a loss, only if the player helped him (C4 places him). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ luis_won_seen:
    Luis Ferreira: Stay where you are. They're still hungry.
- else:
    ~ luis_won_seen = true
    Luis Ferreira: They're on deck now, every one of them fed from my galley.
}
+ [Leave him. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, after sign-off, when the player brought his errand and he was not one of them (A1).
=== helped_bow ===
~ back = 0
Luis Ferreira: Thank you again for finding that, my friend. There's coffee in the mess for anyone still up.
+ [Leave him. #kind:leave]
    #exit_conversation
    -> helped_bow
