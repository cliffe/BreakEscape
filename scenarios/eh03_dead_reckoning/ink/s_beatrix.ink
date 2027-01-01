// Beatrix Lund: the one passenger, in the mess. Older, kind, calls people "dear".
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_beatrix_wants, set by #quest_ask:beatrix). Favour (FB3): she also asks the player to
// post her photo with the little map on the mess PC (its post button sets s_fav_beatrix_done). Only then does she pay:
// the small pick set, or a boxed pizza for the examiner, who starts with picks.

// Topic clues: story mark, written by the server
VAR tc_mark_beatrix = false

// Relic quest: the clue id she asks for. The engine sets pq_beatrix_ready while the player holds it.
VAR pq_beatrix_wants = ""
VAR pq_beatrix_ready = false
VAR pq_beatrix_handed = false
// Kits: this role starts with picks, so her thank-you is a boxed pizza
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

// The other one in the mess is knocked out (mission global): one line about it, and no cheer afterwards.
VAR s_down_luis = false

// Story state
VAR beatrix_saw_ko = false
VAR beatrix_met = false
VAR beatrix_job_heard = false
VAR beatrix_beaten_seen = false
VAR beatrix_wronged_seen = false
VAR beatrix_found_seen = false
VAR beatrix_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR beatrix_lost_seen = false
// SB5: a chat closed mid-thanks keeps the thank-you. reward_told is set as the thanks shows; gift_taken just before the give.
VAR beatrix_reward_told = false
VAR beatrix_gift_taken = false

// Favour (FB3): declared mission globals. agreed = said yes; refused = said no or changed their mind; done = the post
// went up on the mess PC; fixed = at an innocent hand-in she takes the post down.
VAR s_fav_beatrix_agreed = false
VAR s_fav_beatrix_refused = false
VAR s_fav_beatrix_done = false
VAR s_fav_beatrix_fixed = false
// The keepsake was offered with the photo not yet posted: she said so, and the give-up choice shows.
VAR beatrix_nudged = false

// She named a keepsake (never after "Nothing comes to mind, dear. Ask me later.").
=== function beatrix_wants_known() ===
~ return pq_beatrix_wants == "key_bells" or pq_beatrix_wants == "key_towns" or pq_beatrix_wants == "int_diving" or pq_beatrix_wants == "int_finds" or pq_beatrix_wants == "int_songs" or pq_beatrix_wants == "int_bottles" or pq_beatrix_wants == "int_lighthouses" or pq_beatrix_wants == "int_charts"

// Asked, and neither yes nor no yet.
=== function beatrix_fav_undecided() ===
~ return beatrix_wants_known() and not s_fav_beatrix_agreed and not s_fav_beatrix_refused

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function beatrix_relic_open() ===
~ return not beatrix_done() and not beatrix_fought() and not pq_finale and not pq_beatrix_handed

=== function beatrix_done() ===
~ return pq_beatrix_beaten or pq_beatrix_wronged or pq_beatrix_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function beatrix_fought() ===
~ return pq_beatrix_lost or s_beatrix_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function beatrix_cold() ===
~ return beatrix_fought() or pq_beatrix_refused == "accused"

=== start ===
{ beatrix_met or beatrix_done(): -> hub }
~ beatrix_met = true
// With Luis down, no cheery introduction: the hub says the one line.
{ beatrix_fought() or s_down_luis: -> hub }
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
{ pq_beatrix_helped and not beatrix_found_seen: -> errand_done }
{ s_down_luis and not beatrix_saw_ko and not beatrix_done() and not beatrix_fought(): -> saw_ko }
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
- returning and s_down_luis:
    Beatrix Lund: Yes, dear? Quickly, please.
- returning:
    Beatrix Lund: {&Hello again, dear.|There you are, dear.|Oh, it's you. Come and sit down.}
}
-> topics

// Short menu: Ask about, the relic slot (ask, then one hand-in per relic once held), the mess PC request,
// the job, goodbye.
// Hand-in: one tap. The engine's popup is the only warning; #quest:beatrix sits on the spoken look line.
// The thanks and the tool are the same whatever her role; then the reveal, or her own small confession.
= topics
+ {not beatrix_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the thanks was cut off before the gift; it stays on offer until taken.
+ {beatrix_reward_told and s_fav_beatrix_done and not beatrix_gift_taken and not pq_beatrix_beaten and not pq_beatrix_wronged} [Anything else before I go? #kind:help]
    -> beatrix_gift ->
    -> topics
+ {beatrix_relic_open() and pq_beatrix_wants == ""} [Anything I can find for you? #kind:help]
    {
    - s_down_luis:
        Beatrix Lund: Now? Very well, dear. #quest_ask:beatrix
    - else:
        Beatrix Lund: How kind of you to ask, dear. #quest_ask:beatrix
    }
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
    { beatrix_wants_known(): -> doing_ask }
    -> topics
// Favour: a chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {beatrix_relic_open() and beatrix_fav_undecided()} [I'll post it for you. #kind:say] -> beatrix_yes
+ {beatrix_relic_open() and beatrix_fav_undecided()} [I'd rather not post where the ship is. #kind:say] -> beatrix_no
// After the nudge: giving the keepsake with the photo not posted counts as a no (no reward).
+ {beatrix_nudged and pq_beatrix_ready and s_fav_beatrix_agreed and not s_fav_beatrix_done and not s_fav_beatrix_refused and beatrix_relic_open()} [I've changed my mind. Just take it. #kind:show]
    #set_global:s_fav_beatrix_refused:true
    ~ s_fav_beatrix_refused = true
    -> hand_over
+ {pq_beatrix_ready && pq_beatrix_wants == "key_bells" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the bell from a drowned chapel. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: Oh, the chapel bell, that's very kind.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "key_towns" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the map of the drowned villages. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: How kind of you to find the village map.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_diving" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the old brass diving helmet. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: Oh, the diving helmet, that's very kind.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_finds" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the clay pot off the seabed. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: How kind of you to find the seabed pot.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_songs" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the old concertina. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: Oh, the concertina, that's very kind.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_bottles" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the ship in a bottle. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: How kind of you to find the ship in a bottle.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_lighthouses" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the brass lamp from an old lighthouse. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: Oh, the lighthouse lamp, that's very kind.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
+ {pq_beatrix_ready && pq_beatrix_wants == "int_charts" && not beatrix_done() && not beatrix_fought() && not pq_finale} [Here's the old chart of the approaches. #kind:show]
    Beatrix Lund: Oh, is that the one? #quest:beatrix
    {
    - pq_beatrix_handed:
        ~ beatrix_reward_told = true
        Beatrix Lund: How kind of you to find the old chart.
        -> beatrix_gift ->
        {pq_beatrix_revealed:
            -> reveal ->
        }
    - pq_beatrix_refused == "kept":
        Beatrix Lund: Keep it, then.
    - else:
        Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
    }
    -> topics
* {not beatrix_done()} [{tc_mark_beatrix: About your posts|About something you found} #kind:show #needs:tc_mark_beatrix] -> mark_talk
* {s_mess_pc_bugged and not s_mess_pc_captured and not beatrix_done() and not beatrix_fought()} [Could you sign in on the mess PC for me? #kind:trick] -> check_posts
* {not beatrix_done() and not beatrix_job_heard} [Why take a cargo ship, of all things? #kind:ask] -> job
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

// The reveal after a hand-in that gives her away (a tunnel; no choices). Posted, or never posted.
= reveal
~ beatrix_found_seen = true
{ s_fav_beatrix_done:
    Beatrix Lund: You posted my little map, dear! Now everyone who matters knows where we'll be at high water.
    Beatrix Lund: Their boats are already out, dear. Isn't it exciting?
- else:
    Beatrix Lund: You didn't post my map, dear. Never mind. They know where to find us.
    Beatrix Lund: Isn't it exciting, dear?
}
Beatrix Lund: I'll be standing at the bow.
->->
// Not one of them: the keepsake stays with her, and if the post went up she takes it down (s_fav_beatrix_fixed).
= relief
~ beatrix_found_seen = true
Beatrix Lund: This stays in my handbag, dear, where I can hold it.
{ s_fav_beatrix_done:
    #set_global:s_fav_beatrix_fixed:true
    ~ s_fav_beatrix_fixed = true
    Beatrix Lund: A boat with no lights, following us? I'm taking that post down, dear. Right now.
}
->->

// The story mark (oversharing, shared machines). The same words whatever her role; two replies, each with its own answer.
= mark_talk
Beatrix Lund: Oh, my little posts? My grandchildren like to know where Gran's got to each day.
+ [Strangers can read where the ship is, too. #kind:say]
    Beatrix Lund: Surely nobody cares about a cargo ship. Oh dear, I suppose some might. I'll wait till we're in port.
    -> topics
+ [You stay signed in on the mess PC. #kind:say]
    Beatrix Lund: Do I? I just get up and hope it forgets me. I'd better learn to sign out.
    -> topics

// Kits: the technician's use. She signs in on the mess PC, so the keylogger on its lead catches the login.
// The catch needs the keylogger still on the lead: one taken back before she signs in catches nothing.
=== check_posts ===
{ s_mess_pc_bugged:
    ~ s_mess_pc_captured = true
}
Beatrix Lund: Of course, dear. There, I'm in.
Beatrix Lund: Oh, it's thrown me out again. It does that. Never mind.
-> hub.topics

// Favour (FB3): the second request, straight after she names the keepsake. Same words whatever her role.
=== doing_ask ===
Beatrix Lund: And the grandchildren want to see where Granny is tonight, dear, but my hands are too shaky for the little mouse.
Beatrix Lund: Would you post my photo with the little map on the mess PC? Do both, and my lock picks are yours.
Beatrix Lund: You can have my lock picks for it, dear. If you've some already, have my pizza from the galley. It'll put you right if you're hurt.
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Beatrix is one of them, I'll be telling the rest of them exactly where to meet the ship. #speaker:player
+ [I'll post it for you. #kind:say] -> beatrix_yes
+ [I'd rather not post where the ship is. #kind:say] -> beatrix_no

=== beatrix_yes ===
#set_global:s_fav_beatrix_agreed:true
~ s_fav_beatrix_agreed = true
Beatrix Lund: Thank you, dear. It's the button under the photo.
-> hub.topics

=== beatrix_no ===
#set_global:s_fav_beatrix_refused:true
~ s_fav_beatrix_refused = true
Beatrix Lund: Oh. Never mind, dear. I'd still love what I asked for.
-> hub.topics

// Every keepsake offer comes here. Undecided: the two answers first. Said yes, not posted: she holds it back once
// and says why. Otherwise the hand-over.
=== hand_in ===
{
- beatrix_fav_undecided():
    -> doing_choice
- s_fav_beatrix_agreed and not s_fav_beatrix_done and not s_fav_beatrix_refused:
    ~ beatrix_nudged = true
    Beatrix Lund: My photo hasn't gone up yet, dear. Post it first, then I'll take that.
    -> hub.topics
}
-> hand_over

// The hand-over. The reward comes first, and only when the post went up; then her thanks for the keepsake.
=== hand_over ===
Beatrix Lund: Oh, is that the one? #quest:beatrix
{
- pq_beatrix_handed:
    ~ beatrix_reward_told = true
    { s_fav_beatrix_done:
        -> beatrix_gift ->
    }
    {
    - pq_beatrix_wants == "key_bells": Beatrix Lund: Oh, the chapel bell, that's very kind.
    - pq_beatrix_wants == "key_towns": Beatrix Lund: How kind of you to find the village map.
    - pq_beatrix_wants == "int_diving": Beatrix Lund: Oh, the diving helmet, that's very kind.
    - pq_beatrix_wants == "int_finds": Beatrix Lund: How kind of you to find the seabed pot.
    - pq_beatrix_wants == "int_songs": Beatrix Lund: Oh, the concertina, that's very kind.
    - pq_beatrix_wants == "int_bottles": Beatrix Lund: How kind of you to find the ship in a bottle.
    - pq_beatrix_wants == "int_lighthouses": Beatrix Lund: Oh, the lighthouse lamp, that's very kind.
    - pq_beatrix_wants == "int_charts": Beatrix Lund: How kind of you to find the old chart.
    }
    -> errand_done
- pq_beatrix_refused == "kept":
    Beatrix Lund: Keep it, then.
- else:
    Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
}
-> hub.topics

// After every hand-in, once (or on the next talk, from hub): the reveal, or her relief.
=== errand_done ===
{ pq_beatrix_revealed:
    -> hub.reveal ->
- else:
    -> hub.relief ->
}
-> hub.topics

=== job ===
~ beatrix_job_heard = true
Beatrix Lund: It's quiet, the food is plentiful, and I can watch our little dot cross the map.
Beatrix Lund: I'm not complaining about the food. Luis would hear.
Beatrix Lund: The crew let me on their Wi-Fi, so my phone stays here sending my photos home.
-> hub.topics

=== beatrix_gift ===
~ beatrix_gift_taken = true
{s_role_examiner:
    Beatrix Lund: You've got picks, dear, so have my pizza. Eat it if you get hurt. #give_item:pizza_boxes1:gift_pizza_beatrix
- else:
    Beatrix Lund: Have my lock picks, dear. I've no use for them. #give_item:lockpick:gift_pick
}
->->

=== after_beaten ===
~ beatrix_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ beatrix_wronged_seen = true
-> wronged_speech ->
-> hub.topics

// Her one line after Luis is knocked out. Says nothing of anyone's guilt.
=== saw_ko ===
~ back = 0
~ beatrix_saw_ko = true
Beatrix Lund: Somebody's taken a nasty knock in here, dear. Ask me what you like, but stay over there.
-> hub.topics

=== wronged_speech ===
Beatrix Lund: I only wanted a quiet crossing. I hope you're pleased with yourself.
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
Beatrix Lund: It doesn't matter now, dear. They already know exactly where we are.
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
