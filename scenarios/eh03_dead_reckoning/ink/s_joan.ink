// Joan Kettering: chief engineer, in engine control. Blunt, and it is always "my engine".
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_joan_wants, set by #quest_ask:joan). Her thank-you is a keylogger, the same for every role.

// Topic clues: story mark, written by the server
VAR tc_mark_joan = false

// Relic quest: the clue id she asks for. The engine sets pq_joan_ready while the player holds it.
VAR pq_joan_wants = ""
VAR pq_joan_ready = false

// Server and engine globals
VAR pq_joan_handed = false
VAR pq_joan_revealed = false
VAR pq_joan_helped = false
VAR pq_joan_lost = false
VAR pq_finale = false
VAR pq_joan_beaten = false
VAR pq_joan_wronged = false
VAR pq_joan_refused = ""
// Mission global: set when a fight with her ends in a walk-away calm (npc_calmed mapping).
VAR s_joan_fought = false

// Story state
VAR joan_met = false
VAR joan_job_heard = false
VAR joan_beaten_seen = false
VAR joan_wronged_seen = false
VAR joan_found_seen = false
VAR joan_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR joan_lost_seen = false

=== function joan_done() ===
~ return pq_joan_beaten or pq_joan_wronged or pq_joan_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function joan_fought() ===
~ return pq_joan_lost or s_joan_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function joan_cold() ===
~ return joan_fought() or pq_joan_refused == "accused"

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function joan_relic_open() ===
~ return not joan_done() and not joan_fought() and not pq_finale and not pq_joan_handed

=== start ===
{ joan_met or joan_done(): -> hub }
~ joan_met = true
{ joan_fought(): -> hub }
Joan Kettering: Joan Kettering, chief engineer. Mind the rail, and don't touch anything with a dial on it.
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_joan_beaten and not joan_beaten_seen: -> after_beaten }
{ pq_joan_wronged and not joan_wronged_seen: -> after_wronged }
{ pq_joan_helped and not joan_found_seen: -> errand_done }
{
- joan_done():
    {
    - pq_joan_beaten:
        Joan Kettering: I've said my piece.
    - pq_joan_wronged:
        Joan Kettering: Out of my engine room.
    - else:
        Joan Kettering: Don't bother with that panel. It won't listen to you.
    }
- joan_fought() and not joan_lost_seen:
    ~ joan_lost_seen = true
    Joan Kettering: After that? I want nothing from you.
// Cold after the lost line: one cold line each visit, never a friendly one.
- joan_cold():
    Joan Kettering: What?
- returning:
    Joan Kettering: {&What is it?|You again. What now?|Make it quick.}
}
-> topics

// Short menu: Ask about (the engine builds its menu and answers, and greys it at the cap), then the relic slot
// (ask, then one hand-in per relic), then the job, then goodbye. #quest_ask and #quest wait for the server, so each
// sits at the end of a spoken line. Hand-in is one tap: the engine's popup is the only warning. Thanks and tool are
// the same whatever her role.
= topics
+ {not joan_done()} [Ask about... #kind:ask #ask_about] -> hub
+ {joan_relic_open() and pq_joan_wants == ""} [Anything I can find for you? #kind:help]
    Joan Kettering: Since you ask, yes. #quest_ask:joan
    {
    - pq_joan_wants == "key_bells": Joan Kettering: Bring me the bell from a drowned chapel if you find it.
    - pq_joan_wants == "key_towns": Joan Kettering: If you see the map of the drowned villages, I want it.
    - pq_joan_wants == "int_diving": Joan Kettering: There's an old brass diving helmet aboard, and I want it.
    - pq_joan_wants == "int_finds": Joan Kettering: Fetch me that clay pot off the seabed if you come across it.
    - pq_joan_wants == "int_songs": Joan Kettering: I want the old concertina, if you find it.
    - pq_joan_wants == "int_bottles": Joan Kettering: Get me the ship in a bottle and I'll owe you.
    - pq_joan_wants == "int_lighthouses": Joan Kettering: Bring me the brass lamp from an old lighthouse if it turns up.
    - pq_joan_wants == "int_charts": Joan Kettering: I want the old chart of the approaches, if you see it.
    - else: Joan Kettering: Nothing. Ask me later.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "key_bells" && joan_relic_open()} [Here's the bell from a drowned chapel. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: Good, that's the chapel bell, ta.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "key_towns" && joan_relic_open()} [Here's the map of the drowned villages. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: The village map, ta very much.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "int_diving" && joan_relic_open()} [Here's the old brass diving helmet. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: Good, that's the diving helmet, ta.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "int_finds" && joan_relic_open()} [Here's the clay pot off the seabed. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: The seabed pot, ta very much.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "int_songs" && joan_relic_open()} [Here's the old concertina. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: Good, that's the concertina, ta.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "int_bottles" && joan_relic_open()} [Here's the ship in a bottle. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: The ship in a bottle, ta very much.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "int_lighthouses" && joan_relic_open()} [Here's the brass lamp from an old lighthouse. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: Good, that's the lighthouse lamp, ta.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
+ {pq_joan_ready && pq_joan_wants == "int_charts" && joan_relic_open()} [Here's the old chart of the approaches. #kind:show]
    Joan Kettering: Let's have a look. #quest:joan
    {
    - pq_joan_handed:
        Joan Kettering: The old chart, ta very much.
        Joan Kettering: Have this. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan
        { pq_joan_revealed:
            -> errand_done
        }
    - pq_joan_refused == "kept":
        Joan Kettering: Suit yourself.
    - else:
        Joan Kettering: Hang on, my hands are full. Try that again.
    }
    -> topics
* {not joan_done()} [{tc_mark_joan: About the laptop on the Wi-Fi|About something you found} #kind:show #needs:tc_mark_joan] -> mark_talk
* {not joan_done() and not joan_job_heard} [What keeps an engine like this going? #kind:ask] -> job
+ [I'll let you get on. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { joan_cold() and not joan_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - joan_done():
        Joan Kettering: Go on.
    - not joan_cold():
        Joan Kettering: Shut the door behind you. It keeps the noise in.
    }
    -> hub

// The story mark (shadow IT, missing updates). The same words whatever her role; two replies, each with its own answer.
= mark_talk
Joan Kettering: Aye, it's mine, and it's off the books. Their engine program won't run on anything newer.
+ [Anyone on the Wi-Fi can reach it, though. #kind:say]
    Joan Kettering: Can they. Then it comes off the Wi-Fi tonight, and I'll copy the readings off by hand.
    -> topics
+ [Does the company know about it? #kind:ask]
    Joan Kettering: They wanted it on their system, with their updates and their fees. I told them where to go.
    -> topics

// The job answer: what the engine needs, never where on the ship she goes.
=== job ===
~ joan_job_heard = true
Joan Kettering: Fuel, oil, cooling water, and me checking all three. The bridge asks for revs, and I decide how she gives them.
Joan Kettering: Twenty years on this engine. I know every noise she makes.
-> hub.topics

// Her reveal, after the thanks and the logger when she is one of them (or on the next talk, from hub).
=== errand_done ===
~ joan_found_seen = true
Joan Kettering: I've done things to my engine that nobody aboard knows about.
Joan Kettering: She follows the course now and nothing else. The bridge can ask for slow ahead all it likes.
Joan Kettering: Full speed to the spot, and nobody aboard can stop her before we're there.
-> hub.topics

=== after_beaten ===
~ joan_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ joan_wronged_seen = true
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
Joan Kettering: I've kept this engine running for twenty years, and that's the thanks.
->->

// Opened by the engine 5 s after she is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_joan_beaten and not joan_beaten_seen:
    ~ joan_beaten_seen = true
    -> caught_speech ->
- pq_joan_wronged and not joan_wronged_seen:
    ~ joan_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Joan is out cold.
}
#exit_conversation
-> END

// Her speech once she is put down as one of them (LORE_LINES_EH03 4.2).
=== caught_speech ===
Joan Kettering: Go on, then. My engine's set for the spot, and it doesn't need me any more.->->

// For the foredeck at a loss, only if the player helped her (C4 places her). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ joan_won_seen:
    Joan Kettering: We'll reach the spot at full speed. I made sure of that.
- else:
    ~ joan_won_seen = true
    Joan Kettering: Hear that? Full ahead, and she's not slowing for anyone.
}
+ [Leave her. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, after sign-off, when the player brought her errand and she was not one of them (A1).
=== helped_bow ===
~ back = 0
Joan Kettering: Thanks for finding that for me. My engine's in steady hands till morning.
+ [Leave her. #kind:leave]
    #exit_conversation
    -> helped_bow
