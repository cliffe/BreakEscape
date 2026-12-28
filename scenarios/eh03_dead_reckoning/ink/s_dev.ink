// Dev Raman: second officer, on the bridge. Dry, exact, trusts the stars over the screens.
// Same words whoever is dealt. The only dealt text is the two rumours (s_hs_mark_* stances, set by the engine).
// Quest: a relic from the deal (pq_dev_wants, set by #quest_ask:dev). His thank-you is a spare key, the same for every role.
// Mark answers (SHIP_CLUE_MATRIX 3): the player says what they found; both readings are offered, so the ink reads no deal.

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
VAR se_intel_dev_n = false
VAR se_intel_dev_v = false
VAR se_intel_dev_p = false
VAR se_intel_dev_r = false
VAR hearsay_dealt = false
VAR s_hs_mark_joan_p = false
VAR s_hs_mark_beatrix_r = false
VAR se_intel_hs_joan_p = false
VAR se_intel_hs_beatrix_r = false
VAR pq_joan_beaten = false
VAR pq_joan_wronged = false
VAR pq_beatrix_beaten = false
VAR pq_beatrix_wronged = false

// Story state
VAR dev_met = false
VAR dev_job_heard = false
VAR dev_asked_n = false
VAR dev_asked_v = false
VAR dev_asked_p = false
VAR dev_asked_r = false
VAR dev_beaten_seen = false
VAR dev_wronged_seen = false
VAR dev_found_seen = false
VAR dev_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR dev_lost_seen = false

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

// What the two grouped choices open onto (hub.marks, hub.rumours).
=== function dev_marks_open() ===
~ return (se_intel_dev_n and not dev_asked_n) or (se_intel_dev_v and not dev_asked_v) or (se_intel_dev_p and not dev_asked_p) or (se_intel_dev_r and not dev_asked_r)

=== function dev_rumour_joan_open() ===
~ return hearsay_dealt and not se_intel_hs_joan_p and not pq_joan_beaten and not pq_joan_wronged

=== function dev_rumour_beatrix_open() ===
~ return hearsay_dealt and not se_intel_hs_beatrix_r and not pq_beatrix_beaten and not pq_beatrix_wronged

=== function dev_rumours_open() ===
~ return dev_rumour_joan_open() or dev_rumour_beatrix_open()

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

// Short menu (LISTS_RULE): the relic slot first (ask, then one hand-in per relic), then the job, then one choice each
// for the marks and the rumours. #quest_ask and #quest wait for the server, so each sits at the end of a spoken line.
// Hand-in is one tap: the engine's popup is the only warning. Thanks and tool are the same whatever his role.
= topics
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
    { pq_dev_handed:
        Dev Raman: I'm very grateful for the chapel bell.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "key_towns" && dev_relic_open()} [Here's the map of the drowned villages. #kind:show]
    Dev Raman: May I see? #quest:dev
    { pq_dev_handed:
        Dev Raman: Thank you, that's the village map I was after.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_diving" && dev_relic_open()} [Here's the old brass diving helmet. #kind:show]
    Dev Raman: May I see? #quest:dev
    { pq_dev_handed:
        Dev Raman: I'm very grateful for the diving helmet.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_finds" && dev_relic_open()} [Here's the clay pot off the seabed. #kind:show]
    Dev Raman: May I see? #quest:dev
    { pq_dev_handed:
        Dev Raman: Thank you, that's the seabed pot I was after.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_songs" && dev_relic_open()} [Here's the old concertina. #kind:show]
    Dev Raman: May I see? #quest:dev
    { pq_dev_handed:
        Dev Raman: I'm very grateful for the concertina.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_bottles" && dev_relic_open()} [Here's the ship in a bottle. #kind:show]
    Dev Raman: May I see? #quest:dev
    { pq_dev_handed:
        Dev Raman: Thank you, that's the ship in a bottle I was after.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_lighthouses" && dev_relic_open()} [Here's the brass lamp from an old lighthouse. #kind:show]
    Dev Raman: May I see? #quest:dev
    { pq_dev_handed:
        Dev Raman: I'm very grateful for the lighthouse lamp.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
+ {pq_dev_ready && pq_dev_wants == "int_charts" && dev_relic_open()} [Here's the old chart of the approaches. #kind:show]
    Dev Raman: May I see? #quest:dev
    { pq_dev_handed:
        Dev Raman: Thank you, that's the old chart I was after.
        Dev Raman: Have my spare key. I've no need of it on watch. #give_item:key:gift_cabinet_key
        { pq_dev_revealed:
            -> errand_done
        }
    - else:
        Dev Raman: Of course, hold on to it if you'd rather.
    }
    -> topics
* {not dev_done() and not dev_job_heard} [What does a second officer do? #kind:ask] -> job
+ {not dev_done() and dev_marks_open()} [I've some questions about what I found. #kind:ask] -> marks
+ {not dev_done() and dev_rumours_open()} [Can I ask about the others aboard? #kind:ask] -> rumours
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

= marks
{ not dev_marks_open(): -> topics }
+ {se_intel_dev_n and not dev_asked_n} [About last night and the steering gear. #kind:ask] -> ask_n
+ {se_intel_dev_v and not dev_asked_v} [About the handsets on the scanner. #kind:ask] -> ask_v
+ {se_intel_dev_p and not dev_asked_p} [About your phone. #kind:ask] -> ask_p
+ {se_intel_dev_r and not dev_asked_r} [About your cabin. #kind:ask] -> ask_r
+ [That's all I wanted to ask. #kind:say] -> topics

= rumours
{ not dev_rumours_open(): -> topics }
* {dev_rumour_joan_open()} [What's Joan like to work with? #kind:ask] -> rumour_joan
* {dev_rumour_beatrix_open()} [What do you make of Beatrix? #kind:ask] -> rumour_beatrix
+ [That's all I wanted to ask. #kind:say] -> topics

=== job ===
~ dev_job_heard = true
Dev Raman: Navigation. I keep the chart and the watch, and I check the autopilot against the stars.
Dev Raman: The captain calls me a dinosaur. The stars have never needed a software update.
-> hub.topics

// A mark question stays on offer until the player states the finding: his answer is not in the casebook.
=== ask_n ===
Dev Raman: What about it?
* [You were down by the steering gear last night. #kind:show]
    ~ dev_asked_n = true
    Dev Raman: It groans on the turn. I go and listen.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dev Raman: Check away. I keep a log of where I am, if you need it.
    -> hub.topics

=== ask_v ===
Dev Raman: Go on.
* [A spare handset by the bridge cabinet paired with your earbuds. #kind:show]
    ~ dev_asked_v = true
    Dev Raman: The owners sent it for chart updates.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dev Raman: Fine. One phone is plenty to ignore.
    -> hub.topics

=== ask_p ===
Dev Raman: My phone? What about it?
* [It paired with the bridge cabinet's maintenance port. #kind:show]
    ~ dev_asked_p = true
    Dev Raman: The engineer showed me the port. I check it.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dev Raman: It makes calls and tells the time. I'm not a gadget man.
    -> hub.topics

=== ask_r ===
Dev Raman: You've been through my things, then.
* [There's a chart with tonight's track to the spot, and a wet oilskin. #kind:show]
    ~ dev_asked_r = true
    Dev Raman: I plot my own track. I was out on the wing.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dev Raman: Fair enough. I'd have done the same in your shoes.
    -> hub.topics

=== rumour_joan ===
~ se_intel_hs_joan_p = true
Dev Raman: Joan runs that engine like it's her house. You knock first.
{ s_hs_mark_joan_p:
    Dev Raman: Joan's got a laptop in engine control that isn't the ship's. I've seen it sending something every hour. #grant_fact:hs_joan_p
- else:
    Dev Raman: Joan's laptop runs the old engine software. That's all I've ever seen on it. #grant_fact:hs_joan_p
}
-> hub.rumours

=== rumour_beatrix ===
~ se_intel_hs_beatrix_r = true
Dev Raman: Our passenger. She asks better questions about the stars than the cadets do.
{ s_hs_mark_beatrix_r:
    Dev Raman: I passed Beatrix's cabin at the change. Wet oilskin on the hook, and a chart on her bunk. #grant_fact:hs_beatrix_r
- else:
    Dev Raman: I passed Beatrix's cabin at the change. Her oilskin was dry on the hook. #grant_fact:hs_beatrix_r
}
-> hub.rumours

// His reveal, after the thanks and the key when he is one of them (or on the next talk, from hub).
=== errand_done ===
~ dev_found_seen = true
Dev Raman: Nobody else on this bridge checks my sums.
Dev Raman: I've moved her a degree or two every watch, all the way to the spot.
Dev Raman: Whatever's down there is coming up to meet us, and I'm the one who brought her.
-> hub.topics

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

// For the foredeck at a loss, only if the player helped him (C4 places him). W1 first, W2 on a later talk.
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
