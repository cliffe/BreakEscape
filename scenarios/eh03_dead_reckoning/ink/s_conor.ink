// Conor Devlin: electrical officer, in the radio room. Cheeky, quick, says "Cheers".
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_conor_wants, set by #quest_ask:conor). His thank-you is the print kit, or a
// keylogger for the two roles that start with a print kit (examiner, private eye).

// Topic clues: story mark, written by the server
VAR tc_mark_conor = false

// Relic quest: the clue id he asks for. The engine sets pq_conor_ready while the player holds it.
VAR pq_conor_wants = ""
VAR pq_conor_ready = false
VAR pq_conor_handed = false
// Kits: these roles start with a print kit, so his thank-you is a keylogger
VAR s_role_examiner = false
VAR s_role_private_eye = false

// Server and engine globals
VAR pq_conor_revealed = false
VAR pq_conor_helped = false
VAR pq_conor_lost = false
VAR pq_finale = false
VAR pq_conor_beaten = false
VAR pq_conor_wronged = false
VAR pq_conor_refused = ""
// Mission global: set when a fight with him ends in a walk-away calm (npc_calmed mapping).
VAR s_conor_fought = false

// Story state
VAR conor_met = false
VAR conor_job_heard = false
VAR conor_beaten_seen = false
VAR conor_wronged_seen = false
VAR conor_found_seen = false
VAR conor_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR conor_lost_seen = false

=== function conor_done() ===
~ return pq_conor_beaten or pq_conor_wronged or pq_conor_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function conor_fought() ===
~ return pq_conor_lost or s_conor_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function conor_cold() ===
~ return conor_fought() or pq_conor_refused == "accused"

=== start ===
{ conor_met or conor_done(): -> hub }
~ conor_met = true
{ conor_fought(): -> hub }
Conor Devlin: Conor. Electrics, radios, and the Wi-Fi everyone moans about. Sit on the stool, not the transmitter.
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_conor_beaten and not conor_beaten_seen: -> after_beaten }
{ pq_conor_wronged and not conor_wronged_seen: -> after_wronged }
{ pq_conor_helped and not conor_found_seen: -> reveal -> }
{
- conor_done():
    {
    - pq_conor_beaten:
        Conor Devlin: Nothing more from me.
    - pq_conor_wronged:
        Conor Devlin: Don't. Just don't.
    - else:
        Conor Devlin: I'm off the clock. Go and pay for your Wi-Fi somewhere else.
    }
- conor_fought() and not conor_lost_seen:
    ~ conor_lost_seen = true
    Conor Devlin: Not after that, mate. I'll sort myself out.
// Cold after the lost line: one cold line each visit, never a friendly one.
- conor_cold():
    Conor Devlin: Yeah?
- returning:
    Conor Devlin: {&All right?|How's it going?|What can I do you for?}
}
-> topics

// Short menu: Ask about, the relic slot (ask, then one hand-in per relic once held), the job, goodbye.
// Hand-in: one tap. The engine's popup is the only warning; #quest:conor sits on the spoken look line.
// The thanks and the tool are the same whatever his role; the reveal follows only if it gave him away.
= topics
+ {not conor_done()} [Ask about... #kind:ask #ask_about] -> hub
+ {not conor_done() and not conor_fought() and not pq_finale and pq_conor_wants == "" and not pq_conor_handed} [Anything I can find for you? #kind:help]
    Conor Devlin: Funny you should ask. #quest_ask:conor
    {
    - pq_conor_wants == "key_bells": Conor Devlin: Here, there's a bell from a drowned chapel aboard, and I'd love it.
    - pq_conor_wants == "key_towns": Conor Devlin: Grab me the map of the drowned villages if you see it, go on.
    - pq_conor_wants == "int_diving": Conor Devlin: If you find an old brass diving helmet, I'd love it, honestly.
    - pq_conor_wants == "int_finds": Conor Devlin: There's a clay pot off the seabed somewhere, and I'd give anything for it.
    - pq_conor_wants == "int_songs": Conor Devlin: Fetch me the old concertina if you find it, would you?
    - pq_conor_wants == "int_bottles": Conor Devlin: There's a ship in a bottle knocking about, and I'd love it.
    - pq_conor_wants == "int_lighthouses": Conor Devlin: Any chance you'd find me the brass lamp from an old lighthouse?
    - pq_conor_wants == "int_charts": Conor Devlin: Keep an eye out for the old chart of the approaches for me, would you?
    - else: Conor Devlin: Nothing comes to mind. Ask me later.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "key_bells" && not conor_done() && not conor_fought() && not pq_finale} [Here's the bell from a drowned chapel. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: Ah, the chapel bell, you're a star!
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "key_towns" && not conor_done() && not conor_fought() && not pq_finale} [Here's the map of the drowned villages. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: You found the village map, you absolute star.
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "int_diving" && not conor_done() && not conor_fought() && not pq_finale} [Here's the old brass diving helmet. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: Ah, the diving helmet, you're a star!
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "int_finds" && not conor_done() && not conor_fought() && not pq_finale} [Here's the clay pot off the seabed. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: You found the seabed pot, you absolute star.
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "int_songs" && not conor_done() && not conor_fought() && not pq_finale} [Here's the old concertina. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: Ah, the concertina, you're a star!
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "int_bottles" && not conor_done() && not conor_fought() && not pq_finale} [Here's the ship in a bottle. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: You found the ship in a bottle, you absolute star.
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "int_lighthouses" && not conor_done() && not conor_fought() && not pq_finale} [Here's the brass lamp from an old lighthouse. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: Ah, the lighthouse lamp, you're a star!
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
+ {pq_conor_ready && pq_conor_wants == "int_charts" && not conor_done() && not conor_fought() && not pq_finale} [Here's the old chart of the approaches. #kind:show]
    Conor Devlin: Ah, is that it? #quest:conor
    {
    - pq_conor_handed:
        Conor Devlin: You found the old chart, you absolute star.
        {s_role_examiner or s_role_private_eye:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:keylogger:gift_logger_conor
        - else:
            Conor Devlin: Here, have this, it's more use to you than me. #give_item:fingerprint_kit:gift_prints
        }
        {pq_conor_revealed:
            -> reveal ->
        }
    - pq_conor_refused == "kept":
        Conor Devlin: Ah, hang on to it, no bother.
    - else:
        Conor Devlin: Ah, I fumbled that. Go on, try me again.
    }
    -> topics
* {not conor_done()} [{tc_mark_conor: About the Wi-Fi you sell|About something you found} #kind:show #needs:tc_mark_conor] -> mark_talk
* {not conor_done() and not conor_job_heard} [What does an electrical officer do out here? #kind:ask] -> job
+ [See you later. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { conor_cold() and not conor_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - conor_done():
        Conor Devlin: Yeah.
    - not conor_cold():
        Conor Devlin: Cheers. Mind your head on the way out.
    }
    -> hub

// The reveal after a hand-in that gives him away (a tunnel; no choices).
= reveal
~ conor_found_seen = true
Conor Devlin: The crew Wi-Fi runs straight into the autopilot, and I was the only one who knew.
Conor Devlin: We'll be over the spot on time, whatever the captain orders.
Conor Devlin: Enjoy the free Wi-Fi.
->->

// The story mark (an open admin page). The same words whatever his role; two replies, each with its own answer.
= mark_talk
Conor Devlin: All right, the Wi-Fi's mine. A little earner on the side, and the captain doesn't need the details.
+ [Anyone can open its settings page. #kind:say]
    Conor Devlin: Who'd go looking? Ah. You did. Right, it gets a password tonight.
    -> topics
+ [Who looks after the box? #kind:ask]
    Conor Devlin: Me, when I remember. It came out of the packet working, so I left it as it was.
    -> topics

=== job ===
~ conor_job_heard = true
Conor Devlin: If it's got a wire in it, it's mine. Radios, lights, alarms.
Conor Devlin: And the crew Wi-Fi, when it behaves.
-> hub.topics

=== after_beaten ===
~ conor_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ conor_wronged_seen = true
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
Conor Devlin: I overcharge for Wi-Fi. That's it. That's all I ever did.
->->

// Opened by the engine 5 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_conor_beaten and not conor_beaten_seen:
    ~ conor_beaten_seen = true
    -> caught_speech ->
- pq_conor_wronged and not conor_wronged_seen:
    ~ conor_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Conor is out cold.
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH03 4.3).
=== caught_speech ===
Conor Devlin: I wired the autopilot into my network. It takes its orders from there now.
Conor Devlin: She gets there on time with or without me.
->->

// For the foredeck at a loss, only if the player helped him (C4 places him). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ conor_won_seen:
    Conor Devlin: Wi-Fi's still free, by the way.
- else:
    ~ conor_won_seen = true
    Conor Devlin: Right on time. I said I'd get her here.
}
+ [Leave him. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, after sign-off, when the player brought his errand and he was not one of them (A1).
=== helped_bow ===
~ back = 0
Conor Devlin: Cheers for finding that for me. I'll keep the radio going till we're clear.
+ [Leave him. #kind:leave]
    #exit_conversation
    -> helped_bow
