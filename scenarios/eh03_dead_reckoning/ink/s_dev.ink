// Dev Raman: second officer, on the bridge. Dry, exact, trusts the stars over the screens.
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_dev_wants, set by #quest_ask:dev). His thank-you is a spare key, the same for every role.

// Topic clues: story mark, written by the server
VAR tc_mark_dev = false

// Relic quest: the clue id he asks for. The engine sets pq_dev_ready while the player holds it.
VAR pq_dev_wants = ""
VAR pq_dev_ready = false

// Server and engine globals
VAR pq_dev_handed = false
VAR pq_dev_revealed = false
VAR pq_dev_helped = false
VAR pq_dev_lost = false
VAR pq_finale = false
VAR pq_dev_beaten = false
VAR pq_dev_wronged = false
VAR pq_dev_refused = ""
// Mission global: set when a fight with him ends in a walk-away calm (npc_calmed mapping).
VAR s_dev_fought = false

// Story state
VAR dev_met = false
VAR dev_job_heard = false
VAR dev_beaten_seen = false
VAR dev_wronged_seen = false
VAR dev_found_seen = false
VAR dev_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR dev_lost_seen = false
// SB5: a chat closed mid-thanks keeps the thank-you. reward_told is set as the thanks shows; gift_taken just before the give.
VAR dev_reward_told = false
VAR dev_gift_taken = false

=== function dev_done() ===
~ return pq_dev_beaten or pq_dev_wronged or pq_dev_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function dev_fought() ===
~ return pq_dev_lost or s_dev_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function dev_cold() ===
~ return dev_fought() or pq_dev_refused == "accused"

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function dev_relic_open() ===
~ return not dev_done() and not dev_fought() and not pq_finale and not pq_dev_handed

=== start ===
{ dev_met or dev_done(): -> hub }
~ dev_met = true
{ dev_fought(): -> hub }
Dev Raman: Dev Raman, second officer. I've the bridge tonight. The captain said you'd be up.
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_dev_beaten and not dev_beaten_seen: -> after_beaten }
{ pq_dev_wronged and not dev_wronged_seen: -> after_wronged }
{ pq_dev_helped and not dev_found_seen: -> errand_done }
{
- dev_done():
    {
    - pq_dev_beaten:
        Dev Raman: Nothing to say. Watch the compass, if you like.
    - pq_dev_wronged:
        Dev Raman: I've nothing to say to you.
    - else:
        Dev Raman: I've what I need. I'm staying on this bridge till we get there.
    }
- dev_fought() and not dev_lost_seen:
    ~ dev_lost_seen = true
    Dev Raman: After that, I'll manage without your help.
// Cold after the lost line: one cold line each visit, never a friendly one.
- dev_cold():
    Dev Raman: What do you want?
- returning:
    Dev Raman: {&Yes?|Something up?|What do you need now?}
}
-> topics

// Short menu: Ask about (the engine builds its menu and answers, and greys it at the cap), then the relic slot
// (ask, then one hand-in per relic), then the job, then goodbye. #quest_ask and #quest wait for the server, so each
// sits at the end of a spoken line. Hand-in is one tap: the engine's popup is the only warning. Thanks and tool are
// the same whatever his role.
= topics
+ {not dev_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the thanks was cut off before the key; the key stays on offer until taken.
+ {dev_reward_told and not dev_gift_taken and not pq_dev_beaten and not pq_dev_wronged} [You were saying? #kind:help]
    -> dev_gift ->
    -> topics
+ {dev_relic_open() and pq_dev_wants == ""} [Anything I can find for you? #kind:help]
    Dev Raman: There is something, as it happens. #quest_ask:dev
    {
    - pq_dev_wants == "key_bells": Dev Raman: If you come across the bell from a drowned chapel, I'd be grateful to have it.
    - pq_dev_wants == "key_towns": Dev Raman: I'd very much like the map of the drowned villages, if it turns up.
    - pq_dev_wants == "int_diving": Dev Raman: There's an old brass diving helmet aboard that I'd dearly like.
    - pq_dev_wants == "int_finds": Dev Raman: I'd be glad of the clay pot off the seabed, if you find it.
    - pq_dev_wants == "int_songs": Dev Raman: Should you find an old concertina, I'd like it very much.
    - pq_dev_wants == "int_bottles": Dev Raman: I've always wanted the ship in a bottle that's aboard somewhere.
    - pq_dev_wants == "int_lighthouses": Dev Raman: If you see the brass lamp from an old lighthouse, I'd be grateful for it.
    - pq_dev_wants == "int_charts": Dev Raman: I'd like the old chart of the approaches, if you happen on it.
    - else: Dev Raman: Nothing comes to mind. Ask me again later.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "key_bells" && dev_relic_open()} [Here's the bell from a drowned chapel. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: I'm very grateful for the chapel bell.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "key_towns" && dev_relic_open()} [Here's the map of the drowned villages. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: Thank you, that's the village map I was after.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_diving" && dev_relic_open()} [Here's the old brass diving helmet. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: I'm very grateful for the diving helmet.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_finds" && dev_relic_open()} [Here's the clay pot off the seabed. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: Thank you, that's the seabed pot I was after.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_songs" && dev_relic_open()} [Here's the old concertina. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: I'm very grateful for the concertina.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_bottles" && dev_relic_open()} [Here's the ship in a bottle. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: Thank you, that's the ship in a bottle I was after.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_lighthouses" && dev_relic_open()} [Here's the brass lamp from an old lighthouse. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: I'm very grateful for the lighthouse lamp.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_charts" && dev_relic_open()} [Here's the old chart of the approaches. #kind:show]
    Dev Raman: May I see? #quest:dev
    {
    - pq_dev_handed:
        ~ dev_reward_told = true
        Dev Raman: Thank you, that's the old chart I was after.
        -> dev_gift ->
        { pq_dev_revealed:
            -> errand_done
        }
    - pq_dev_refused == "kept":
        Dev Raman: Of course, hold on to it if you'd rather.
    - else:
        Dev Raman: One moment. Offer it again, would you?
    }
    -> topics
* {not dev_done()} [{tc_mark_dev: About your phone|About something you found} #kind:show #needs:tc_mark_dev] -> mark_talk
* {not dev_done() and not dev_job_heard} [What does a second officer actually do? #kind:ask] -> job
+ [I'll leave you to it. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { dev_cold() and not dev_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - dev_done():
        Dev Raman: Go on, then.
    - not dev_cold():
        Dev Raman: Mind the step on the way down.
    }
    -> hub

// The story mark (guessable PIN). The same words whatever his role; two replies, each with its own answer.
= mark_talk
Dev Raman: The owners sent that handset. I set it up in a hurry and never went back to it.
+ [Anyone who knows you could guess it. #kind:say]
    Dev Raman: Fair. Next time it's four numbers that mean nothing to anyone but me.
    -> topics
+ [It's only a phone. #kind:say]
    Dev Raman: It holds my email and the owners' sign-ins. Rather more than a phone, now you say it.
    -> topics

// The job answer: radar, log and chart only (no time of day, nothing about where he goes on the ship).
=== job ===
~ dev_job_heard = true
Dev Raman: I watch the radar, keep the log, and mark where we are on the chart.
Dev Raman: Dull work, mostly. I like it that way.
-> hub.topics

// His reveal, after the thanks and the key when he is one of them (or on the next talk, from hub).
=== errand_done ===
~ dev_found_seen = true
Dev Raman: Nobody else on this bridge checks my sums.
Dev Raman: I've moved her a degree or two every watch, all the way to the spot.
Dev Raman: Whatever's down there is coming up to meet us, and I'm the one who brought her.
-> hub.topics

// The thank-you, once: taken is set before the give, so a reopen never gives it twice.
=== dev_gift ===
~ dev_gift_taken = true
Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
->->

=== after_beaten ===
~ dev_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ dev_wronged_seen = true
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
Dev Raman: I kept the watch and checked the chart. That's all I've done.
Dev Raman: Get off my bridge.
->->

// Opened by the engine 5 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_dev_beaten and not dev_beaten_seen:
    ~ dev_beaten_seen = true
    -> caught_speech ->
- pq_dev_wronged and not dev_wronged_seen:
    ~ dev_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Dev is out cold.
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH03 4.1).
=== caught_speech ===
Dev Raman: Too late. I've laid her course to the spot, and she's holding it.
Dev Raman: I wanted to be on the bridge when it wakes. Now I'll feel it from in here.
->->

// For the foredeck at a loss, when he is a cultist still free (CS19A), keepsake or not (C4 places him). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ dev_won_seen:
    Dev Raman: Look over the bow. That's what I brought her here for.
- else:
    ~ dev_won_seen = true
    Dev Raman: She's on my course, and nobody's turning her now.
}
+ [Leave him. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, after sign-off, when the player brought his errand and he was not one of them (A1).
=== helped_bow ===
~ back = 0
Dev Raman: Thanks again for finding that for me. I'll have our true position by first light.
+ [Leave him. #kind:leave]
    #exit_conversation
    -> helped_bow
