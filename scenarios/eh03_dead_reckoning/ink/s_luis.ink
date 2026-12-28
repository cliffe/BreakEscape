// Luis Ferreira: cook, in the mess. Warm, and thinks in meals.
// Same words whoever is dealt. The only dealt text is the two rumours (s_hs_mark_* stances, set by the engine).
// Quest: a relic from the deal (pq_luis_wants, set by #quest_ask:luis). His thank-you is his pass card, for every role.
// Mark answers (SHIP_CLUE_MATRIX 3): the player states the mark they found, or says it was nothing; the ink reads no deal.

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
VAR se_intel_luis_n = false
VAR se_intel_luis_v = false
VAR se_intel_luis_p = false
VAR se_intel_luis_r = false
VAR hearsay_dealt = false
VAR s_hs_mark_beatrix_p = false
VAR s_hs_mark_conor_r = false
VAR se_intel_hs_beatrix_p = false
VAR se_intel_hs_conor_r = false
VAR pq_beatrix_beaten = false
VAR pq_beatrix_wronged = false
VAR pq_conor_beaten = false
VAR pq_conor_wronged = false

// Story state
VAR luis_met = false
VAR luis_job_heard = false
VAR luis_asked_n = false
VAR luis_asked_v = false
VAR luis_asked_p = false
VAR luis_asked_r = false
VAR luis_beaten_seen = false
VAR luis_wronged_seen = false
VAR luis_found_seen = false
VAR luis_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR luis_lost_seen = false

=== function luis_done() ===
~ return pq_luis_beaten or pq_luis_wronged or pq_luis_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function luis_fought() ===
~ return pq_luis_lost or s_luis_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function luis_cold() ===
~ return luis_fought() or pq_luis_refused == "accused"

// What the two grouped choices open onto (hub.marks, hub.rumours).
=== function luis_marks_open() ===
~ return (se_intel_luis_n and not luis_asked_n) or (se_intel_luis_v and not luis_asked_v) or (se_intel_luis_p and not luis_asked_p) or (se_intel_luis_r and not luis_asked_r)

=== function luis_rumour_beatrix_open() ===
~ return hearsay_dealt and not se_intel_hs_beatrix_p and not pq_beatrix_beaten and not pq_beatrix_wronged

=== function luis_rumour_conor_open() ===
~ return hearsay_dealt and not se_intel_hs_conor_r and not pq_conor_beaten and not pq_conor_wronged

=== function luis_rumours_open() ===
~ return luis_rumour_beatrix_open() or luis_rumour_conor_open()

=== start ===
{ luis_met or luis_done(): -> hub }
~ luis_met = true
{ luis_fought(): -> hub }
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
- returning:
    Luis Ferreira: {&Hello again.|Back for more? Sit, sit.|Come in, come in.}
}
-> topics

// Short menu (LISTS_RULE): the relic slot first (ask, then one hand-in per relic once held), then the job,
// then one choice each for the marks and the rumours.
// Hand-in: one tap. The engine's popup is the only warning; #quest:luis sits on the spoken look line.
// The thanks and the tool are the same whatever his role; then the reveal, or his own small confession.
= topics
+ {not luis_done() and not luis_fought() and not pq_finale and pq_luis_wants == "" and not pq_luis_handed} [Anything I can find for you? #kind:help]
    Luis Ferreira: Since you ask, my friend. #quest_ask:luis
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
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: The chapel bell, thank you, my friend!
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "key_towns" && not luis_done() && not luis_fought() && not pq_finale} [Here's the map of the drowned villages. #kind:show]
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: My friend, thank you for the village map.
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_diving" && not luis_done() && not luis_fought() && not pq_finale} [Here's the old brass diving helmet. #kind:show]
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: The diving helmet, thank you, my friend!
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_finds" && not luis_done() && not luis_fought() && not pq_finale} [Here's the clay pot off the seabed. #kind:show]
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: My friend, thank you for the seabed pot.
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_songs" && not luis_done() && not luis_fought() && not pq_finale} [Here's the old concertina. #kind:show]
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: The concertina, thank you, my friend!
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_bottles" && not luis_done() && not luis_fought() && not pq_finale} [Here's the ship in a bottle. #kind:show]
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: My friend, thank you for the ship in a bottle.
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_lighthouses" && not luis_done() && not luis_fought() && not pq_finale} [Here's the brass lamp from an old lighthouse. #kind:show]
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: The lighthouse lamp, thank you, my friend!
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
+ {pq_luis_ready && pq_luis_wants == "int_charts" && not luis_done() && not luis_fought() && not pq_finale} [Here's the old chart of the approaches. #kind:show]
    Luis Ferreira: You found it, my friend? #quest:luis
    {pq_luis_handed:
        Luis Ferreira: My friend, thank you for the old chart.
        Luis Ferreira: Take my spare pass card, with my thanks. #give_item:keycard:gift_steward_card
        {pq_luis_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Luis Ferreira: No matter, my friend, it stays with you.
    }
    -> topics
* {not luis_done() and not luis_job_heard} [What's it like cooking at sea? #kind:ask] -> job
+ {not luis_done() and luis_marks_open()} [I've some questions about what I found. #kind:ask] -> marks
+ {not luis_done() and luis_rumours_open()} [Can I ask about the others aboard? #kind:ask] -> rumours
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
    - not luis_cold():
        Luis Ferreira: Come back when you're hungry. Everybody does.
    }
    -> hub

= marks
{ not luis_marks_open(): -> topics }
+ {se_intel_luis_n and not luis_asked_n} [About last night and the steering gear. #kind:ask] -> ask_n
+ {se_intel_luis_v and not luis_asked_v} [About the handsets on the scanner. #kind:ask] -> ask_v
+ {se_intel_luis_p and not luis_asked_p} [About the hold. #kind:ask] -> ask_p
+ {se_intel_luis_r and not luis_asked_r} [About your cabin. #kind:ask] -> ask_r
+ [That's all I wanted to ask. #kind:say] -> topics

= rumours
{ not luis_rumours_open(): -> topics }
* {luis_rumour_beatrix_open()} [What do you make of Beatrix? #kind:ask] -> rumour_beatrix
* {luis_rumour_conor_open()} [What's Conor like? #kind:ask] -> rumour_conor
+ [That's all I wanted to ask. #kind:say] -> topics

// The reveal after a hand-in that gives him away (a tunnel; no choices).
= reveal
~ luis_found_seen = true
Luis Ferreira: The hold's mine again at night, and nobody counts my trays.
Luis Ferreira: The ones who climb up out of the sea are hungry. I feed them, and I keep a door open for them.
Luis Ferreira: Soon there'll be more of them aboard than of us.
->->

// Not one of them: his small confession after the hand-in (the credits' helped_innocent line follows it).
= confess
Luis Ferreira: There's a stowaway lad in the paint locker. Nobody goes hungry on my ship, so don't tell the captain.
->->

=== job ===
~ luis_job_heard = true
Luis Ferreira: Three meals a day for a crew that never says thank you. Soup holds in a swell, so they get soup.
Luis Ferreira: Bread every morning, though. The crew sulk without it.
-> hub.topics

// A mark question stays on offer until the player states the finding: his answer is not in the casebook.
=== ask_n ===
Luis Ferreira: Last night? What about it?
* [You were down in the steering gear room last night. #kind:show]
    ~ luis_asked_n = true
    Luis Ferreira: The stores are down that ladder.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Luis Ferreira: Check with a bowl of soup, then. It's better warm.
    -> hub.topics

=== ask_v ===
Luis Ferreira: The radio-room machine? What does it say about me?
* [A spare handset by the bridge cabinet paired with your earbuds. #kind:show]
    ~ luis_asked_v = true
    Luis Ferreira: My cousin's. I keep it charged for him.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Luis Ferreira: Good. I only have the one phone, and I lose that.
    -> hub.topics

=== ask_p ===
Luis Ferreira: The hold? That's where I keep my stores.
* [Your card opened the hold after the galley closed. #kind:show]
    ~ luis_asked_p = true
    Luis Ferreira: I opened it. I sealed it again. That's all.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Luis Ferreira: Count the tins if you like. They're all there.
    -> hub.topics

=== ask_r ===
Luis Ferreira: You went in my cabin? I hope you didn't touch my knives.
* [There's a chart with tonight's track to the spot, and a wet oilskin. #kind:show]
    ~ luis_asked_r = true
    Luis Ferreira: I was on deck for a smoke. The chart was in the mess.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Luis Ferreira: Next time, ask. I'd have made you tea.
    -> hub.topics

=== rumour_beatrix ===
~ se_intel_hs_beatrix_p = true
Luis Ferreira: Beatrix eats everything I give her. I like her very much.
{ s_hs_mark_beatrix_p:
    Luis Ferreira: Beatrix posts to her group right after every change of watch. Where we are, I think. #grant_fact:hs_beatrix_p
- else:
    Luis Ferreira: Beatrix posts pictures of her dinner. Nothing about the ship. #grant_fact:hs_beatrix_p
}
-> hub.rumours

=== rumour_conor ===
~ se_intel_hs_conor_r = true
Luis Ferreira: Conor eats standing up. It's bad for him.
{ s_hs_mark_conor_r:
    Luis Ferreira: Saw Conor come in off deck soaked, chart under his arm. #grant_fact:hs_conor_r
- else:
    Luis Ferreira: Conor's been in his bunk every night by ten. #grant_fact:hs_conor_r
}
-> hub.rumours

=== after_beaten ===
~ luis_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ luis_wronged_seen = true
-> wronged_speech ->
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
Luis Ferreira: My hold's been open to the ones from the sea every night. They know the way through.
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
