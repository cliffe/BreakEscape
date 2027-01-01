// Luis Ferreira: cook, in the mess. Warm, and thinks in meals.
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_luis_wants, set by #quest_ask:luis). Favour (FB3): he also asks the player to tip a
// pail of spoilt fish over the stern rail (the pail on the open deck sets s_fav_luis_done). Only then does he pay:
// Mythos tokens when s_favour_mythos is on, else a sponge cake, for every role.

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
// SB5: a chat closed mid-thanks keeps the thank-you. reward_told is set as the thanks shows; gift_taken just before the give line.
VAR luis_reward_told = false
VAR luis_gift_taken = false
// The after-gift part reached its last line.
VAR luis_told = false
// He has said he noticed the job was done.
VAR luis_noticed = false

// Mission global: the reward is Mythos tokens (true) or a sponge cake (false); picks the narrator line and the tag.
VAR s_favour_mythos = false
// Favour (FB3): declared mission globals. agreed = said yes; refused = said no or changed their mind; done = the pail
// went over the side; fixed = at an innocent hand-in he stops the scraps and sends Kit to the stern light.
VAR s_fav_luis_agreed = false
VAR s_fav_luis_refused = false
VAR s_fav_luis_done = false
VAR s_fav_luis_fixed = false
// The keepsake was offered with the pail still full: he said so, and the give-up choice shows.
VAR luis_nudged = false

// He named a keepsake (never after "Nothing comes to mind. Ask me again later.").
=== function luis_wants_known() ===
~ return pq_luis_wants == "key_bells" or pq_luis_wants == "key_towns" or pq_luis_wants == "int_diving" or pq_luis_wants == "int_finds" or pq_luis_wants == "int_songs" or pq_luis_wants == "int_bottles" or pq_luis_wants == "int_lighthouses" or pq_luis_wants == "int_charts"

// Asked, and neither yes nor no yet.
=== function luis_fav_undecided() ===
~ return luis_wants_known() and not s_fav_luis_agreed and not s_fav_luis_refused

=== function luis_done() ===
~ return pq_luis_beaten or pq_luis_wronged or pq_luis_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function luis_relic_open() ===
~ return not luis_done() and not luis_fought() and not pq_finale and not pq_luis_handed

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
Luis Ferreira: Luis, the cook. Sit, sit. There's soup if you want it. #set_global:s_phone_luis_soup:true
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
{ pq_luis_helped and not luis_found_seen: -> speech }
// A hand-in closed before its last line: the rest plays once on the next talk.
{ pq_luis_handed and not luis_told and not luis_found_seen and not s_fav_luis_fixed and not pq_luis_beaten and not pq_luis_wronged: -> speech }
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
// Pail tipped, keepsake still to come: said once, and on each return, so no old "go and do it" line is left last.
- s_fav_luis_done and luis_wants_known() and luis_relic_open() and (returning or not luis_noticed):
    ~ luis_noticed = true
    Luis Ferreira: I saw the pail is empty, thank you. I would still love what I asked for, my friend.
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
// SB5: the chat closed before the reward; it stays on offer until given (handed in, pail tipped, reward not given).
+ {pq_luis_handed and s_fav_luis_done and not luis_gift_taken and not pq_luis_beaten and not pq_luis_wronged} [You were about to say? #kind:help]
    -> luis_gift ->
    -> topics
+ {luis_relic_open() and pq_luis_wants == ""} [Anything I can find for you? #kind:help]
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
    { luis_wants_known(): -> doing_ask }
    -> topics
+ {luis_relic_open() and luis_wants_known() and not pq_luis_ready} [Where should I look for it?]
    -> luis_where ->
    -> topics
// Favour: a chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {luis_relic_open() and luis_fav_undecided()} [I'll tip the pail for you. #kind:say] -> luis_yes
+ {luis_relic_open() and luis_fav_undecided()} [I'll leave the pail alone. #kind:say] -> luis_no
// A no can be taken back until the keepsake is handed over.
+ {luis_relic_open() and luis_wants_known() and s_fav_luis_refused and not s_fav_luis_done} [I'll tip the pail after all. #kind:say]
    #set_global:s_fav_luis_refused:false
    ~ s_fav_luis_refused = false
    -> luis_yes
// After the nudge: giving the keepsake with the pail still full counts as a no (no reward).
+ {luis_nudged and pq_luis_ready and s_fav_luis_agreed and not s_fav_luis_done and not s_fav_luis_refused and luis_relic_open()} [I've changed my mind. Just take it. I'll go without the reward. #kind:show]
    #set_global:s_fav_luis_refused:true
    ~ s_fav_luis_refused = true
    -> hand_over
+ {pq_luis_ready && pq_luis_wants == "key_bells" && luis_relic_open()} [Here's the bell from a drowned chapel. #kind:show]
    -> hand_in
+ {pq_luis_ready && pq_luis_wants == "key_towns" && luis_relic_open()} [Here's the map of the drowned villages. #kind:show]
    -> hand_in
+ {pq_luis_ready && pq_luis_wants == "int_diving" && luis_relic_open()} [Here's the old brass diving helmet. #kind:show]
    -> hand_in
+ {pq_luis_ready && pq_luis_wants == "int_finds" && luis_relic_open()} [Here's the clay pot off the seabed. #kind:show]
    -> hand_in
+ {pq_luis_ready && pq_luis_wants == "int_songs" && luis_relic_open()} [Here's the old concertina. #kind:show]
    -> hand_in
+ {pq_luis_ready && pq_luis_wants == "int_bottles" && luis_relic_open()} [Here's the ship in a bottle. #kind:show]
    -> hand_in
+ {pq_luis_ready && pq_luis_wants == "int_lighthouses" && luis_relic_open()} [Here's the brass lamp from an old lighthouse. #kind:show]
    -> hand_in
+ {pq_luis_ready && pq_luis_wants == "int_charts" && luis_relic_open()} [Here's the old chart of the approaches. #kind:show]
    -> hand_in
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

// Favour (FB3): the second request, straight after he names the keepsake. Same words whatever his role.
=== doing_ask ===
Luis Ferreira: And the fish in the cold store has gone off, my friend. It's in a pail at the stern rail.
Luis Ferreira: Tip it over the side before it stinks the mess out. Kit has the stern light to fix tonight, so leave him a clean deck. #set_global:s_phone_kit_stern_light:true
{ s_favour_mythos:
    Luis Ferreira: Do both, and I'll pay you 1,400 Mythos tokens, my friend.
- else:
    Luis Ferreira: Do both, and there's a sponge cake in it for you, my friend.
}
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Luis is one of them, I'll be feeding whatever follows the ship. And Kit has to work at that rail tonight. #speaker:player
- (answers)
+ [I'll tip the pail for you. #kind:say] -> luis_yes
+ [I'll leave the pail alone. #kind:say] -> luis_no
+ {not pq_luis_ready and not luis_fought() and not luis_where} [Where should I look for it?]
    -> luis_where ->
    -> answers

// Where the keepsake is. All five say the same sentence for the same thing; it sets nothing.
=== luis_where ===
{
- pq_luis_wants == "key_bells": Luis Ferreira: Try the glass case in the captain's cabin. That's where I last saw it.
- pq_luis_wants == "key_towns": Luis Ferreira: Try the bookcase in the captain's cabin. That's where I last saw it.
- pq_luis_wants == "int_diving": Luis Ferreira: Try the gear chest on the open deck. That's where I last saw it.
- pq_luis_wants == "int_finds": Luis Ferreira: Try the spares locker in the radio room. That's where I last saw it.
- pq_luis_wants == "int_songs": Luis Ferreira: Try the bosun's locker in the mess. That's where I last saw it.
- pq_luis_wants == "int_bottles": Luis Ferreira: Try the glass case in the captain's cabin. That's where I last saw it.
- pq_luis_wants == "int_lighthouses": Luis Ferreira: Try the spares locker in the radio room. That's where I last saw it.
- pq_luis_wants == "int_charts": Luis Ferreira: Try the chart drawer on the bridge. That's where I last saw it.
}
->->

=== luis_yes ===
#set_global:s_fav_luis_agreed:true
~ s_fav_luis_agreed = true
Luis Ferreira: Thank you, my friend. All of it, mind. #unlock_task:s_favour_luis
-> hub.topics

=== luis_no ===
#set_global:s_fav_luis_refused:true
~ s_fav_luis_refused = true
Luis Ferreira: Then it sits there and smells. Bring me what I asked for anyway, if you find it.
-> hub.topics

// Every keepsake offer comes here. Undecided: the two answers first. Said yes, pail still full: he holds it back once
// and says why. Otherwise the hand-over.
=== hand_in ===
{
- luis_fav_undecided():
    -> doing_choice
- s_fav_luis_agreed and not s_fav_luis_done and not s_fav_luis_refused:
    ~ luis_nudged = true
    Luis Ferreira: The pail's still at the rail, my friend. Tip it first, then I'll take that.
    -> hub.topics
}
-> hand_over

// The hand-over. The reward comes first, and only when the pail went over; then his thanks for the keepsake.
=== hand_over ===
Luis Ferreira: You found it? #quest:luis
{
- pq_luis_handed:
    -> speech
- pq_luis_refused == "kept":
    Luis Ferreira: No matter, my friend, it stays with you.
- pq_luis_refused == "accused":
    Luis Ferreira: After that? Keep it, my friend, and stay out of my mess.
- else:
    Luis Ferreira: Wait, my hands are wet. Try again, my friend.
}
-> hub.topics

// After every hand-in, once (or on the next talk, from hub). One of them: he drops the act, and the mess's stern window
// shows what he feeds (v_fav_world). Not: the keepsake stays in the galley, and if the pail went over he stops the
// scraps and sends Kit to put the stern light right (s_fav_luis_fixed). The told marks go with the last line.
=== errand_done ===
{
- pq_luis_revealed:
    { s_fav_luis_done:
        Luis Ferreira: You fed them, my friend. They were so hungry.
        Luis Ferreira: Now they'll keep up with us all the way. And with the stern light out, nobody will see them.
    - else:
        Luis Ferreira: You left them hungry, my friend. I'll tip the pail for them myself.
        Luis Ferreira: They'll follow us anyway. They always do.
    }
    ~ luis_found_seen = true
    ~ luis_told = true
    Luis Ferreira: I'm going to feed them this myself, at the rail.
- else:
    { not s_fav_luis_done:
        ~ luis_found_seen = true
        ~ luis_told = true
    }
    Luis Ferreira: This stays in the galley with me, my friend.
    { s_fav_luis_done:
        #set_global:s_fav_luis_fixed:true
        ~ s_fav_luis_fixed = true
        ~ luis_found_seen = true
        ~ luis_told = true
        Luis Ferreira: The stern light went out after that pail went in. No more scraps over the side, and I'll get the light seen to.
    }
}
-> hub.topics

// The after-gift part: the reward if it is due, the thanks unless already heard, then the rest. A chat closed part way
// through plays what is left on the next talk (hub top).
=== speech ===
{ s_fav_luis_done and not luis_gift_taken:
    -> luis_gift ->
}
{ not luis_reward_told:
    ~ luis_reward_told = true
    {
    - pq_luis_wants == "key_bells": Luis Ferreira: The chapel bell, thank you, my friend!
    - pq_luis_wants == "key_towns": Luis Ferreira: My friend, thank you for the village map.
    - pq_luis_wants == "int_diving": Luis Ferreira: The diving helmet, thank you, my friend!
    - pq_luis_wants == "int_finds": Luis Ferreira: My friend, thank you for the seabed pot.
    - pq_luis_wants == "int_songs": Luis Ferreira: The concertina, thank you, my friend!
    - pq_luis_wants == "int_bottles": Luis Ferreira: My friend, thank you for the ship in a bottle.
    - pq_luis_wants == "int_lighthouses": Luis Ferreira: The lighthouse lamp, thank you, my friend!
    - pq_luis_wants == "int_charts": Luis Ferreira: My friend, thank you for the old chart.
    }
}
-> errand_done

// The reward, once: taken is set directly before the give line, so the mark and the line run in one step and a chat
// closed on the line can't give twice. Tokens or cake by s_favour_mythos.
=== luis_gift ===
~ luis_gift_taken = true
{ s_favour_mythos:
    Luis Ferreira: There you go, 1,400 Mythos tokens. You've earned it. #give_item:mythos_token1:gift_mythos_luis #unlock_task:s_favour_luis #complete_task:s_favour_luis
- else:
    Luis Ferreira: There you go, as promised. You've earned it. #give_item:cake1:gift_cake_luis #unlock_task:s_favour_luis #complete_task:s_favour_luis
}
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
