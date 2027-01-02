// Luis Ferreira: cook, in the mess. Warm, and thinks in meals.
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest (#quest:luis): tip a pail of spoilt fish over the stern rail (the pail on the open deck sets
// s_fav_luis_done), then tell him. He pays Mythos tokens when s_favour_mythos is on, else a sponge cake, for every role.
// Favour (#favour_ask:luis, #favour:luis): a keepsake for a sponge cake.

// Topic clues: story mark, written by the server
VAR tc_mark_luis = false

// The favour's keepsake: written by the server (fav_luis_refused by this story)
// He has asked (this story); agreeing to the quest sets pq_luis_taken.
VAR luis_asked = false
VAR pq_luis_taken = false
VAR pq_luis_handed = false
VAR fav_luis_taken = false
VAR fav_luis_wants = ""
VAR fav_luis_ready = false
VAR fav_luis_done = false
VAR fav_luis_refused = false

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
// SB5: a chat closed mid-thanks keeps the gift. gift_taken is set just before the give line.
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

// Con and rapport (CONTRACT 12): server-written, true only while on offer and not yet used.
VAR con_luis = false
VAR rap_luis = false

// He named a keepsake for the favour.
=== function luis_wants_known() ===
~ return fav_luis_wants != ""

// Quest asked, job not done, and neither yes nor no yet.
=== function luis_undecided() ===
~ return luis_asked and not s_fav_luis_done and not s_fav_luis_agreed and not s_fav_luis_refused

=== function luis_done() ===
~ return pq_luis_beaten or pq_luis_wronged or pq_luis_revealed

// The quest is on offer: not settled, not fought, not handed, and the finale not started.
=== function luis_quest_open() ===
~ return not luis_done() and not luis_fought() and not pq_finale and not pq_luis_handed

// The favour is on offer on its own terms, before or after the quest.
=== function luis_gift_open() ===
~ return not luis_done() and not luis_fought() and not pq_finale and not fav_luis_done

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
// Pail tipped, not yet reported: said once, and on each return, so no old "go and do it" line is left last.
- s_fav_luis_done and luis_asked and luis_quest_open() and (returning or not luis_noticed):
    ~ luis_noticed = true
    Luis Ferreira: You have been out at the rail. Come, tell me.
- returning and s_down_beatrix:
    Luis Ferreira: Say what you need. Quietly.
- returning:
    Luis Ferreira: {&Hello again.|Back for more? Sit, sit.|Come in, come in.}
}
-> topics

// Short menu: Ask about, the quest, the favour (ask, then one hand-over per keepsake), the job question, goodbye.
// The words are the same whatever his role; after the report comes the reveal, or his own small confession.
= topics
+ {not luis_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the chat closed before the reward; it stays on offer until given (handed in, pail tipped, reward not given).
+ {pq_luis_handed and s_fav_luis_done and not luis_gift_taken and not pq_luis_beaten and not pq_luis_wronged} [You were about to say? #kind:help]
    -> luis_gift ->
    -> topics
+ {luis_quest_open() and not luis_asked} [Anything need doing? #kind:quest]
    ~ luis_asked = true
    {
    - s_down_beatrix:
        Luis Ferreira: Now? All right.
    - else:
        Luis Ferreira: Ah, since you ask.
    }
    -> doing_ask
// A chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {luis_quest_open() and luis_undecided()} [I'll tip the pail for you. #kind:quest] -> luis_yes
+ {luis_quest_open() and luis_undecided()} [I'll leave the pail alone. #kind:say] -> luis_no
// A no can be taken back.
+ {luis_quest_open() and luis_asked and s_fav_luis_refused and not s_fav_luis_done} [I'll tip the pail after all. #kind:quest]
    #set_global:s_fav_luis_refused:false
    ~ s_fav_luis_refused = false
    -> luis_yes
+ {luis_quest_open() and luis_asked and s_fav_luis_done} [The pail's empty. #kind:quest] -> hand_over
+ {luis_gift_open() and not fav_luis_taken} [Could I do you a favour? #kind:favour]
    Luis Ferreira: You could. Find me something I would like, and I will cut you a sponge cake. #favour_ask:luis
    {
    - fav_luis_wants == "key_bells": Luis Ferreira: I would love the bell from a drowned chapel, if you find it.
    - fav_luis_wants == "key_towns": Luis Ferreira: If you find the map of the drowned villages, please bring it to me.
    - fav_luis_wants == "int_diving": Luis Ferreira: I would be so glad of the old brass diving helmet.
    - fav_luis_wants == "int_finds": Luis Ferreira: Please, if you see the clay pot off the seabed, bring it to me.
    - fav_luis_wants == "int_songs": Luis Ferreira: I would love the old concertina, if it turns up.
    - fav_luis_wants == "int_bottles": Luis Ferreira: If the ship in a bottle turns up, I would love to have it.
    - fav_luis_wants == "int_lighthouses": Luis Ferreira: I would be grateful for the brass lamp from an old lighthouse.
    - fav_luis_wants == "int_charts": Luis Ferreira: Please bring me the old chart of the approaches, if you find it.
    - else: Luis Ferreira: Nothing comes to mind. Ask me again later.
    }
    -> topics
+ {luis_gift_open() and fav_luis_taken and luis_wants_known() and not fav_luis_ready and not fav_luis_refused} [Where should I look for it?]
    -> luis_where ->
    -> topics
+ {luis_gift_open() and fav_luis_taken and not fav_luis_ready and not fav_luis_refused} [I won't be fetching that. #kind:say]
    #set_global:fav_luis_refused:true
    ~ fav_luis_refused = true
    Luis Ferreira: No matter.
    -> topics
+ {luis_gift_open() and fav_luis_refused} [I'll look for your keepsake after all. #kind:favour]
    #set_global:fav_luis_refused:false
    ~ fav_luis_refused = false
    Luis Ferreira: Good. The cake will wait for you.
    -> topics
+ {fav_luis_ready && fav_luis_wants == "key_bells" && luis_gift_open()} [Here's the bell from a drowned chapel. #kind:favour]
    -> luis_favour
+ {fav_luis_ready && fav_luis_wants == "key_towns" && luis_gift_open()} [Here's the map of the drowned villages. #kind:favour]
    -> luis_favour
+ {fav_luis_ready && fav_luis_wants == "int_diving" && luis_gift_open()} [Here's the old brass diving helmet. #kind:favour]
    -> luis_favour
+ {fav_luis_ready && fav_luis_wants == "int_finds" && luis_gift_open()} [Here's the clay pot off the seabed. #kind:favour]
    -> luis_favour
+ {fav_luis_ready && fav_luis_wants == "int_songs" && luis_gift_open()} [Here's the old concertina. #kind:favour]
    -> luis_favour
+ {fav_luis_ready && fav_luis_wants == "int_bottles" && luis_gift_open()} [Here's the ship in a bottle. #kind:favour]
    -> luis_favour
+ {fav_luis_ready && fav_luis_wants == "int_lighthouses" && luis_gift_open()} [Here's the brass lamp from an old lighthouse. #kind:favour]
    -> luis_favour
+ {fav_luis_ready && fav_luis_wants == "int_charts" && luis_gift_open()} [Here's the old chart of the approaches. #kind:favour]
    -> luis_favour
* {not luis_done()} [{tc_mark_luis: About the galley tablet|About something you found} #kind:show #needs:tc_mark_luis #needs_reason:needs_mark] -> mark_talk
* {not luis_done() and not luis_job_heard} [What's cooking tonight? #kind:ask] -> job
// Con and rapport: once-only, gated on the server globals; the reaction just shows he warms to you.
* {con_luis and not luis_done()} [Kit swears your soup's the only reason he signed on again. #kind:con] -> luis_con
* {rap_luis and not luis_done()} [Saw your post — a cook shouldn't have to wrestle spreadsheets. #kind:rapport] -> luis_rapport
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
Luis Ferreira: The tablet lives by the stove, and my hands are always in flour. So the password lives on a note beside it.
+ [Anyone passing could order on your card. #kind:say]
    Luis Ferreira: Then anyone could buy their dinner on me. The note goes in my head, flour or no flour.
    -> topics
+ [Who else uses it? #kind:ask]
    Luis Ferreira: Whoever's hungry and wants something on the next order. It's a ship. We share.
    -> topics
+ [That's a daft place for a password. #kind:say]
    Luis Ferreira: Daft, is it? And who is it that feeds you? #moment:luis_brush
    -> topics

=== job ===
~ luis_job_heard = true
Luis Ferreira: Fish stew, if the sea lets it sit in the pot. Bread in the morning, or the crew sulk.
Luis Ferreira: Everything comes out of the cold store behind the galley.
Luis Ferreira: The Wi-Fi's only any good in here, so my phone never leaves the mess. #moment:luis_job
-> hub.topics

// Con: a light bluff through Kit the bosun. Same words and reaction whoever he is; it always wins him over.
=== luis_con ===
Luis Ferreira: Did he now? That man would eat the pot.
Luis Ferreira: Sit, sit. There's always a bowl for a friend. #moment:luis_con
-> hub.topics

// Rapport: built from his own feed post (ml_luis_waits). No new fact; he simply warms to you.
=== luis_rapport ===
Luis Ferreira: Ha, you read that? No, he should not!
Luis Ferreira: You understand me, my friend. That is rare. #moment:luis_rapport
-> hub.topics

// The quest ask. Same words whatever his role.
=== doing_ask ===
Luis Ferreira: The fish in the cold store has gone off. It's in a pail at the stern rail.
Luis Ferreira: Tip it over the side before it stinks the mess out. Kit has the stern light to fix tonight, so leave him a clean deck. #set_global:s_phone_kit_stern_light:true
{ s_favour_mythos:
    Luis Ferreira: Tell me when it's done, and I'll pay you 1,400 Mythos tokens.
- else:
    Luis Ferreira: Tell me when it's done, and there's a sponge cake in it for you.
}
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Luis is one of them, I'll be feeding whatever follows the ship. And Kit has to work at that rail tonight. #speaker:player
- (answers)
+ [I'll tip the pail for you. #kind:quest] -> luis_yes
+ [I'll leave the pail alone. #kind:say] -> luis_no

// Where the keepsake is. All five say the same sentence for the same thing; it sets nothing.
=== luis_where ===
{
- fav_luis_wants == "key_bells": Luis Ferreira: Try the glass case in the captain's cabin. That's where I last saw it.
- fav_luis_wants == "key_towns": Luis Ferreira: Try the bookcase in the captain's cabin. That's where I last saw it.
- fav_luis_wants == "int_diving": Luis Ferreira: Try the gear chest on the open deck. That's where I last saw it.
- fav_luis_wants == "int_finds": Luis Ferreira: Try the spares locker in the radio room. That's where I last saw it.
- fav_luis_wants == "int_songs": Luis Ferreira: Try the bosun's locker in the mess. That's where I last saw it.
- fav_luis_wants == "int_bottles": Luis Ferreira: Try the glass case in the captain's cabin. That's where I last saw it.
- fav_luis_wants == "int_lighthouses": Luis Ferreira: Try the spares locker in the radio room. That's where I last saw it.
- fav_luis_wants == "int_charts": Luis Ferreira: Try the chart drawer on the bridge. That's where I last saw it.
}
->->

=== luis_yes ===
#set_global:s_fav_luis_agreed:true
~ s_fav_luis_agreed = true
#set_global:pq_luis_taken:true
~ pq_luis_taken = true
Luis Ferreira: Thank you, my friend. All of it, mind. #unlock_task:s_favour_luis
-> hub.topics

=== luis_no ===
#set_global:s_fav_luis_refused:true
~ s_fav_luis_refused = true
Luis Ferreira: Then it sits there and smells.
-> hub.topics

// Reporting the job back. It counts as a yes, so the task list shows it.
=== hand_over ===
#set_global:s_fav_luis_agreed:true
~ s_fav_luis_agreed = true
#set_global:pq_luis_taken:true
~ pq_luis_taken = true
Luis Ferreira: Is it done? #quest:luis
{
- pq_luis_handed:
    -> speech
- pq_luis_refused == "accused":
    Luis Ferreira: After that? Stay out of my mess.
- else:
    Luis Ferreira: Wait, my hands are wet. Tell me again.
}
-> hub.topics

// The favour: warm thanks, the same for everybody. The server gives the cake.
=== luis_favour ===
Luis Ferreira: Let me see. #favour:luis
{ fav_luis_done:
    Luis Ferreira: Oh, that is lovely. Thank you, my friend. Here is your cake.
- else:
    Luis Ferreira: Wait, my hands are wet. Try again.
}
-> hub.topics

// After the report, once (or on the next talk, from hub). One of them: he drops the act, and the mess's stern window
// shows what he feeds (v_fav_world). Not: he stops the scraps and sends Kit to put the stern light right
// (s_fav_luis_fixed). The told marks go with the last line.
=== errand_done ===
{
- pq_luis_revealed:
    ~ luis_found_seen = true
    ~ luis_told = true
    Luis Ferreira: You fed them. They were so hungry.
    Luis Ferreira: Now they'll keep up with us all the way. And with the stern light out, nobody will see them.
- else:
    #set_global:s_fav_luis_fixed:true
    ~ s_fav_luis_fixed = true
    ~ luis_found_seen = true
    ~ luis_told = true
    Luis Ferreira: Thank you, my friend. But the stern light went out after that pail went in. No more scraps over the side, and I'll get the light seen to.
}
-> hub.topics

// The gift, then the rest. A chat closed part way through plays what is left on the next talk (hub top).
=== speech ===
{ not luis_gift_taken:
    -> luis_gift ->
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
Luis Ferreira: Somebody's gone down hard in my mess. Ask what you need, but from that side of the table.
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
Luis Ferreira: Thank you again for your help, my friend. There's coffee in the mess for anyone still up.
+ [Leave him. #kind:leave]
    #exit_conversation
    -> helped_bow
