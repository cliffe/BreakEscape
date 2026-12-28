// Beatrix Lund: the one passenger, in the mess. Older, kind, calls people "dear".
// Same words whoever is dealt. The only dealt text is the two rumours (s_hs_mark_* stances, set by the engine).
// Quest: a relic from the deal (pq_beatrix_wants, set by #quest_ask:beatrix). Her thank-you is the small pick set,
// or a keylogger for the examiner, who starts with picks.
// Mark answers (SHIP_CLUE_MATRIX 3): the player states the mark they found, or says it was nothing; the ink reads no deal.

// Relic quest: the clue id she asks for. The engine sets pq_beatrix_ready while the player holds it.
VAR pq_beatrix_wants = ""
VAR pq_beatrix_ready = false
VAR pq_beatrix_handed = false
// Kits: this role starts with picks, so her thank-you is a keylogger
VAR s_role_examiner = false

// Server and engine globals
VAR pq_beatrix_revealed = false
VAR pq_beatrix_helped = false
VAR pq_beatrix_lost = false
VAR pq_finale = false
VAR pq_beatrix_beaten = false
VAR pq_beatrix_wronged = false
VAR pq_beatrix_refused = ""
// Mission global: set when a fight with her ends in a walk-away calm (npc_calmed mapping).
VAR s_beatrix_fought = false
// Kits: the technician's keylogger on the mess PC lead (scenario globals).
VAR s_mess_pc_bugged = false
VAR s_mess_pc_captured = false
VAR se_intel_beatrix_n = false
VAR se_intel_beatrix_v = false
VAR se_intel_beatrix_p = false
VAR se_intel_beatrix_r = false
VAR hearsay_dealt = false
VAR s_hs_mark_dev_p = false
VAR s_hs_mark_luis_r = false
VAR se_intel_hs_dev_p = false
VAR se_intel_hs_luis_r = false
VAR pq_dev_beaten = false
VAR pq_dev_wronged = false
VAR pq_luis_beaten = false
VAR pq_luis_wronged = false

// Story state
VAR beatrix_met = false
VAR beatrix_job_heard = false
VAR beatrix_asked_n = false
VAR beatrix_asked_v = false
VAR beatrix_asked_p = false
VAR beatrix_asked_r = false
VAR beatrix_beaten_seen = false
VAR beatrix_wronged_seen = false
VAR beatrix_found_seen = false
VAR beatrix_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR beatrix_lost_seen = false

=== function beatrix_done() ===
~ return pq_beatrix_beaten or pq_beatrix_wronged or pq_beatrix_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function beatrix_fought() ===
~ return pq_beatrix_lost or s_beatrix_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function beatrix_cold() ===
~ return beatrix_fought() or pq_beatrix_refused == "accused"

// What the two grouped choices open onto (hub.marks, hub.rumours).
=== function beatrix_marks_open() ===
~ return (se_intel_beatrix_n and not beatrix_asked_n) or (se_intel_beatrix_v and not beatrix_asked_v) or (se_intel_beatrix_p and not beatrix_asked_p) or (se_intel_beatrix_r and not beatrix_asked_r)

=== function beatrix_rumour_dev_open() ===
~ return hearsay_dealt and not se_intel_hs_dev_p and not pq_dev_beaten and not pq_dev_wronged

=== function beatrix_rumour_luis_open() ===
~ return hearsay_dealt and not se_intel_hs_luis_r and not pq_luis_beaten and not pq_luis_wronged

=== function beatrix_rumours_open() ===
~ return beatrix_rumour_dev_open() or beatrix_rumour_luis_open()

=== start ===
{ beatrix_met or beatrix_done(): -> hub }
~ beatrix_met = true
{ beatrix_fought(): -> hub }
Beatrix Lund: Hello, dear. Beatrix Lund. I'm the only passenger, so everyone's very patient with me.
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_beatrix_beaten and not beatrix_beaten_seen: -> after_beaten }
{ pq_beatrix_wronged and not beatrix_wronged_seen: -> after_wronged }
{ pq_beatrix_helped and not beatrix_found_seen: -> reveal -> }
{
- beatrix_done():
    {
    - pq_beatrix_beaten:
        Beatrix Lund: I've nothing more to tell you, dear.
    - pq_beatrix_wronged:
        Beatrix Lund: Please leave me alone.
    - else:
        Beatrix Lund: I want a good view. Don't stand in front of me.
    }
- beatrix_fought() and not beatrix_lost_seen:
    ~ beatrix_lost_seen = true
    Beatrix Lund: Not after that, dear. I'll do without.
// Cold after the lost line: one cold line each visit, never a friendly one.
- beatrix_cold():
    Beatrix Lund: Well?
- returning:
    Beatrix Lund: {&Hello again, dear.|There you are, dear.|Oh, it's you. Come and sit down.}
}
-> topics

// Short menu (LISTS_RULE): the relic slot (ask, then one hand-in per relic once held) and the mess PC request
// first, then the job, then one choice each for the marks and the rumours.
// Hand-in: one tap. The engine's popup is the only warning; #quest:beatrix sits on the spoken look line.
// The thanks and the tool are the same whatever her role; then the reveal, or her own small confession.
= topics
+ {not beatrix_done() and not beatrix_fought() and not pq_finale and pq_beatrix_wants == "" and not pq_beatrix_handed} [Anything I can find for you? #kind:help]
    Beatrix Lund: How kind of you to ask, dear. #quest_ask:beatrix
    {
    - pq_beatrix_wants == "key_bells": Beatrix Lund: I'd quite like the bell from a drowned chapel, if it's going spare.
    - pq_beatrix_wants == "key_towns": Beatrix Lund: If the map of the drowned villages turns up, I'd love it.
    - pq_beatrix_wants == "int_diving": Beatrix Lund: Someone mentioned an old brass diving helmet aboard, and I'd love it.
    - pq_beatrix_wants == "int_finds": Beatrix Lund: I've rather set my heart on the clay pot off the seabed.
    - pq_beatrix_wants == "int_songs": Beatrix Lund: If you find the old concertina, I'd be ever so grateful.
    - pq_beatrix_wants == "int_bottles": Beatrix Lund: I'd like the ship in a bottle, if nobody else has claimed it.
    - pq_beatrix_wants == "int_lighthouses": Beatrix Lund: The brass lamp from an old lighthouse is aboard, and I'd love to have it.
    - pq_beatrix_wants == "int_charts": Beatrix Lund: Could you find me the old chart of the approaches?
    - else: Beatrix Lund: Nothing comes to mind, dear. Ask me later.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "key_bells" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the bell from a drowned chapel. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: Oh, the chapel bell, that's very kind.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "key_towns" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the map of the drowned villages. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: How kind of you to find the village map.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_diving" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the old brass diving helmet. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: Oh, the diving helmet, that's very kind.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_finds" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the clay pot off the seabed. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: How kind of you to find the seabed pot.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_songs" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the old concertina. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: Oh, the concertina, that's very kind.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_bottles" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the ship in a bottle. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: How kind of you to find the ship in a bottle.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_lighthouses" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the brass lamp from an old lighthouse. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: Oh, the lighthouse lamp, that's very kind.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_charts" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the old chart of the approaches. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {pq_beatrix_handed:
        Beatrix Lund: How kind of you to find the old chart.
        {s_role_examiner:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:keylogger:gift_logger_beatrix
        - else:
            Beatrix Lund: Have this, dear, I've no use for it. #give_item:lockpick:gift_pick
        }
        {pq_beatrix_revealed:
            -> reveal ->
        - else:
            -> confess ->
        }
    - else:
        Beatrix Lund: Keep it, then.
    }
    -> topics
* {s_mess_pc_bugged and not s_mess_pc_captured and not beatrix_done() and not beatrix_fought()} [Could you sign in on the mess PC for me? #kind:trick] -> check_posts
* {not beatrix_done() and not beatrix_job_heard} [What brings you aboard? #kind:ask] -> job
+ {not beatrix_done() and beatrix_marks_open()} [I've some questions about what I found. #kind:ask] -> marks
+ {not beatrix_done() and beatrix_rumours_open()} [Can I ask about the others aboard? #kind:ask] -> rumours
+ [I'll see you later. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { beatrix_cold() and not beatrix_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - beatrix_done():
        Beatrix Lund: Goodbye.
    - not beatrix_cold():
        Beatrix Lund: Mind how you go, dear.
    }
    -> hub

= marks
{ not beatrix_marks_open(): -> topics }
+ {se_intel_beatrix_n and not beatrix_asked_n} [About last night and the steering gear. #kind:ask] -> ask_n
+ {se_intel_beatrix_v and not beatrix_asked_v} [About the handsets on the scanner. #kind:ask] -> ask_v
+ {se_intel_beatrix_p and not beatrix_asked_p} [About your posts. #kind:ask] -> ask_p
+ {se_intel_beatrix_r and not beatrix_asked_r} [About your cabin. #kind:ask] -> ask_r
+ [That's all I wanted to ask. #kind:say] -> topics

= rumours
{ not beatrix_rumours_open(): -> topics }
* {beatrix_rumour_dev_open()} [What do you make of Dev? #kind:ask] -> rumour_dev
* {beatrix_rumour_luis_open()} [What's Luis like? #kind:ask] -> rumour_luis
+ [That's all I wanted to ask. #kind:say] -> topics

// The reveal after a hand-in that gives her away (a tunnel; no choices).
= reveal
~ beatrix_found_seen = true
Beatrix Lund: After every change of watch I send our position ashore. They're following us to the spot, minute by minute.
Beatrix Lund: I've waited my whole life to see it come up. I'll be standing at the bow.
->->

// Not one of them: her small confession after the hand-in (the credits' helped_innocent line follows it).
= confess
Beatrix Lund: A friend of mine was lost at the spot with a survey crew. I promised the families I'd tell them when we pass it.
->->

// Kits: the technician's use. She signs in on the mess PC, so the keylogger on its lead catches the login.
=== check_posts ===
~ s_mess_pc_captured = true
Beatrix Lund: Of course, dear. There, I'm in.
Beatrix Lund: Oh, it's thrown me out again. It does that. Never mind.
-> hub.topics

=== job ===
~ beatrix_job_heard = true
Beatrix Lund: A cargo ship takes a few passengers if you ask nicely and don't mind the food.
Beatrix Lund: I'm not complaining about the food. Luis would hear.
-> hub.topics

// A mark question stays on offer until the player states the finding: her answer is not in the casebook.
=== ask_n ===
Beatrix Lund: Last night, dear?
* [You were down in the steering gear room last night. #kind:show]
    ~ beatrix_asked_n = true
    Beatrix Lund: I couldn't sleep. I walk.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Beatrix Lund: Quite right. Somebody ought to.
    -> hub.topics

=== ask_v ===
Beatrix Lund: The radio-room computer? How clever.
* [A spare handset by the bridge cabinet paired with your earbuds. #kind:show]
    ~ beatrix_asked_v = true
    Beatrix Lund: My husband's old phone. I can't throw it out.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Beatrix Lund: I can barely work one phone, dear.
    -> hub.topics

=== ask_p ===
Beatrix Lund: You've read my posts? I hope you liked the sunsets.
* [You post the ship's position after every change of watch. #kind:show]
    ~ beatrix_asked_p = true
    Beatrix Lund: The families like to know where I am.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Beatrix Lund: There's a lovely one of the wake from Tuesday.
    -> hub.topics

=== ask_r ===
Beatrix Lund: My cabin? Oh dear, I left it in a state.
* [There's a chart with tonight's track to the spot, and a wet oilskin. #kind:show]
    ~ beatrix_asked_r = true
    Beatrix Lund: I went out at the change. I wanted to see it.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Beatrix Lund: That's all right. Just don't tangle my knitting.
    -> hub.topics

=== rumour_dev ===
~ se_intel_hs_dev_p = true
Beatrix Lund: Dev's a dear. He taught me to find north by the stars.
{ s_hs_mark_dev_p:
    Beatrix Lund: I've seen Dev on the bridge at night with his phone held up to the cabinet behind the wheel. #grant_fact:hs_dev_p
- else:
    Beatrix Lund: Dev's phone only connects to his earbuds and the bridge speaker. He showed me. #grant_fact:hs_dev_p
}
-> hub.rumours

=== rumour_luis ===
~ se_intel_hs_luis_r = true
Beatrix Lund: Luis feeds me far too well.
{ s_hs_mark_luis_r:
    Beatrix Lund: Luis's cabin door was open. His oilskin was soaked and there was a chart on his pillow. #grant_fact:hs_luis_r
- else:
    Beatrix Lund: Luis's cabin door was open. Dry oilskin, a cookbook, nothing else. #grant_fact:hs_luis_r
}
-> hub.rumours

=== after_beaten ===
~ beatrix_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ beatrix_wronged_seen = true
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
Beatrix Lund: I only wanted to keep a promise to some families. I hope you're pleased with yourself.
->->

// Opened by the engine 5 s after she is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_beatrix_beaten and not beatrix_beaten_seen:
    ~ beatrix_beaten_seen = true
    -> caught_speech ->
- pq_beatrix_wronged and not beatrix_wronged_seen:
    ~ beatrix_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Beatrix is out cold.
}
#exit_conversation
-> END

// Her speech once she is put down as one of them (LORE_LINES_EH03 4.5).
=== caught_speech ===
Beatrix Lund: Every watch, I've sent our position ashore. They know exactly where we are.
Beatrix Lund: I won't see it come up now. The others will, and that's enough.
->->

// For the foredeck at a loss, only if the player helped her (C4 places her). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ beatrix_won_seen:
    Beatrix Lund: Stand still, dear. You'll want to remember this.
- else:
    ~ beatrix_won_seen = true
    Beatrix Lund: There. Do you see it? Right where I told them it would be.
}
+ [Leave her. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, once something has come up over the bow, if she has not left (C4 places her).
=== twist ===
~ back = 0
Beatrix Lund: It came over the bow, dear. I can hear more of them in the water.
+ [Leave her. #kind:leave]
    #exit_conversation
    -> twist

// Foredeck, after sign-off, when the player brought her errand and she was not one of them (A1).
=== helped_bow ===
~ back = 0
Beatrix Lund: Thank you for finding that, dear. I'll stay out here with you till it's light.
+ [Leave her. #kind:leave]
    #exit_conversation
    -> helped_bow
