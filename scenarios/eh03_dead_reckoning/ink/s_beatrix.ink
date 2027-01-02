// Beatrix Lund: the one passenger, in the mess. Older, kind, calls people "dear".
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest (#quest:beatrix): post her photo with the little map from her own tablet in the mess (its
// post button sets s_fav_beatrix_done), then tell her. She pays the small pick set, or a boxed pizza for the examiner,
// who starts with picks. Favour (#favour_ask:beatrix, #favour:beatrix): a keepsake for a pizza.

// Topic clues: story mark, written by the server
VAR tc_mark_beatrix = false

// The favour's keepsake: written by the server (fav_beatrix_refused by this story)
// She has asked (this story); agreeing to the quest sets pq_beatrix_taken.
VAR beatrix_asked = false
VAR pq_beatrix_taken = false
VAR pq_beatrix_handed = false
VAR fav_beatrix_taken = false
VAR fav_beatrix_wants = ""
VAR fav_beatrix_ready = false
VAR fav_beatrix_done = false
VAR fav_beatrix_refused = false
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
// SB5: a chat closed mid-thanks keeps the gift. gift_taken is set just before the give line.
VAR beatrix_gift_taken = false
// The after-gift part reached its last line.
VAR beatrix_told = false
// She has said she noticed the job was done.
VAR beatrix_noticed = false

// Favour (FB3): declared mission globals. agreed = said yes; refused = said no or changed their mind; done = the post
// went up from her tablet; fixed = at an innocent hand-in she takes the post down.
VAR s_fav_beatrix_agreed = false
VAR s_fav_beatrix_refused = false
VAR s_fav_beatrix_done = false
VAR s_fav_beatrix_fixed = false

// Con and rapport (CONTRACT 12): server-written, true only while on offer and not yet used.
VAR con_beatrix = false
VAR rap_beatrix = false

// She named a keepsake for the favour.
=== function beatrix_wants_known() ===
~ return fav_beatrix_wants != ""

// Quest asked, job not done, and neither yes nor no yet.
=== function beatrix_undecided() ===
~ return beatrix_asked and not s_fav_beatrix_done and not s_fav_beatrix_agreed and not s_fav_beatrix_refused

// The quest is on offer: not settled, not fought, not handed, and the finale not started.
=== function beatrix_quest_open() ===
~ return not beatrix_done() and not beatrix_fought() and not pq_finale and not pq_beatrix_handed

// The favour is on offer on its own terms, before or after the quest.
=== function beatrix_gift_open() ===
~ return not beatrix_done() and not beatrix_fought() and not pq_finale and not fav_beatrix_done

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
{ pq_beatrix_helped and not beatrix_found_seen: -> speech }
// A hand-in closed before its last line: the rest plays once on the next talk.
{ pq_beatrix_handed and not beatrix_told and not beatrix_found_seen and not s_fav_beatrix_fixed and not pq_beatrix_beaten and not pq_beatrix_wronged: -> speech }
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
// Photo posted, not yet reported: said once, and on each return, so no old "go and do it" line is left last.
- s_fav_beatrix_done and beatrix_asked and beatrix_quest_open() and (returning or not beatrix_noticed):
    ~ beatrix_noticed = true
    Beatrix Lund: My tablet's been buzzing, dear. Come and tell me.
- returning and s_down_luis:
    Beatrix Lund: Yes, dear? Quickly, please.
- returning:
    Beatrix Lund: {&Hello again, dear.|There you are, dear.|Oh, it's you. Come and sit down.}
}
-> topics

// Short menu: Ask about, the quest, the favour (ask, then one hand-over per keepsake), the job question, goodbye.
// The words are the same whatever her role; after the report comes the reveal, or her own small confession.
= topics
+ {not beatrix_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the chat closed before the gift; it stays on offer until given (handed in, photo posted, gift not given).
+ {pq_beatrix_handed and s_fav_beatrix_done and not beatrix_gift_taken and not pq_beatrix_beaten and not pq_beatrix_wronged} [Anything else before I go? #kind:help]
    -> beatrix_gift ->
    -> topics
+ {beatrix_quest_open() and not beatrix_asked} [Anything need doing? #kind:quest]
    ~ beatrix_asked = true
    {
    - s_down_luis:
        Beatrix Lund: Now? Very well, dear.
    - else:
        Beatrix Lund: How kind of you to ask, dear.
    }
    -> doing_ask
// A chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {beatrix_quest_open() and beatrix_undecided()} [I'll post it for you. #kind:quest] -> beatrix_yes
+ {beatrix_quest_open() and beatrix_undecided()} [I'd rather not post where the ship is. #kind:say] -> beatrix_no
// A no can be taken back.
+ {beatrix_quest_open() and beatrix_asked and s_fav_beatrix_refused and not s_fav_beatrix_done} [I'll post it after all. #kind:quest]
    #set_global:s_fav_beatrix_refused:false
    ~ s_fav_beatrix_refused = false
    -> beatrix_yes
+ {beatrix_quest_open() and beatrix_asked and s_fav_beatrix_done} [Your photo's gone up. #kind:quest] -> hand_over
// Held back while the mess PC sign-in is on offer, so the hub stays at six.
+ {beatrix_gift_open() and not fav_beatrix_taken and not (s_mess_pc_bugged and not s_mess_pc_captured)} [Could I do you a favour? #kind:favour]
    Beatrix Lund: You could, dear. Find me a little something I'd like, and my pizza from the galley is yours. #favour_ask:beatrix
    {
    - fav_beatrix_wants == "key_bells": Beatrix Lund: I'd quite like the bell from a drowned chapel, if it's going spare.
    - fav_beatrix_wants == "key_towns": Beatrix Lund: If the map of the drowned villages turns up, I'd love it.
    - fav_beatrix_wants == "int_diving": Beatrix Lund: Someone mentioned an old brass diving helmet aboard, and I'd love it.
    - fav_beatrix_wants == "int_finds": Beatrix Lund: I've rather set my heart on the clay pot off the seabed.
    - fav_beatrix_wants == "int_songs": Beatrix Lund: If you find the old concertina, I'd be ever so grateful.
    - fav_beatrix_wants == "int_bottles": Beatrix Lund: I'd like the ship in a bottle, if nobody else has claimed it.
    - fav_beatrix_wants == "int_lighthouses": Beatrix Lund: The brass lamp from an old lighthouse is aboard, and I'd love to have it.
    - fav_beatrix_wants == "int_charts": Beatrix Lund: Could you find me the old chart of the approaches?
    - else: Beatrix Lund: Nothing comes to mind, dear. Ask me later.
    }
    -> topics
+ {beatrix_gift_open() and fav_beatrix_taken and beatrix_wants_known() and not fav_beatrix_ready and not fav_beatrix_refused} [Where should I look for it?]
    -> beatrix_where ->
    -> topics
+ {beatrix_gift_open() and fav_beatrix_taken and not fav_beatrix_ready and not fav_beatrix_refused} [I won't be fetching that. #kind:say]
    #set_global:fav_beatrix_refused:true
    ~ fav_beatrix_refused = true
    Beatrix Lund: That's quite all right, dear.
    -> topics
+ {beatrix_gift_open() and fav_beatrix_refused} [I'll look for your keepsake after all. #kind:favour]
    #set_global:fav_beatrix_refused:false
    ~ fav_beatrix_refused = false
    Beatrix Lund: Lovely. The pizza will wait for you.
    -> topics
+ {fav_beatrix_ready && fav_beatrix_wants == "key_bells" && beatrix_gift_open()} [Here's the bell from a drowned chapel. #kind:favour] -> beatrix_favour
+ {fav_beatrix_ready && fav_beatrix_wants == "key_towns" && beatrix_gift_open()} [Here's the map of the drowned villages. #kind:favour] -> beatrix_favour
+ {fav_beatrix_ready && fav_beatrix_wants == "int_diving" && beatrix_gift_open()} [Here's the old brass diving helmet. #kind:favour] -> beatrix_favour
+ {fav_beatrix_ready && fav_beatrix_wants == "int_finds" && beatrix_gift_open()} [Here's the clay pot off the seabed. #kind:favour] -> beatrix_favour
+ {fav_beatrix_ready && fav_beatrix_wants == "int_songs" && beatrix_gift_open()} [Here's the old concertina. #kind:favour] -> beatrix_favour
+ {fav_beatrix_ready && fav_beatrix_wants == "int_bottles" && beatrix_gift_open()} [Here's the ship in a bottle. #kind:favour] -> beatrix_favour
+ {fav_beatrix_ready && fav_beatrix_wants == "int_lighthouses" && beatrix_gift_open()} [Here's the brass lamp from an old lighthouse. #kind:favour] -> beatrix_favour
+ {fav_beatrix_ready && fav_beatrix_wants == "int_charts" && beatrix_gift_open()} [Here's the old chart of the approaches. #kind:favour] -> beatrix_favour
* {not beatrix_done()} [{tc_mark_beatrix: About your posts|About something you found} #kind:show #needs:tc_mark_beatrix #needs_reason:needs_mark] -> mark_talk
* {s_mess_pc_bugged and not s_mess_pc_captured and not beatrix_done() and not beatrix_fought()} [Could you sign in on the mess PC for me? #kind:trick] -> check_posts
* {not beatrix_done() and not beatrix_job_heard} [Why take a cargo ship, of all things? #kind:ask] -> job
// Con and rapport: once-only, gated on the server globals; the reaction just shows she warms to you.
* {con_beatrix and not beatrix_done()} [The whole crew says you're the best company they've had aboard. #kind:con] -> beatrix_con
* {rap_beatrix and not beatrix_done()} [Saw your post — has Ingrid sent those harbour photos yet? #kind:rapport] -> beatrix_rapport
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
{ s_fav_beatrix_done:
    Beatrix Lund: You posted my little map, dear! Now everyone who matters knows where we'll be at high water.
    Beatrix Lund: Their boats are already out, dear. Isn't it exciting?
- else:
    Beatrix Lund: You didn't post my map, dear. Never mind. What's down there comes up tonight anyway.
    Beatrix Lund: Isn't it exciting, dear?
}
~ beatrix_found_seen = true
~ beatrix_told = true
->->
// Not one of them: if the post went up she takes it down (s_fav_beatrix_fixed).
= relief
#set_global:s_fav_beatrix_fixed:true
~ s_fav_beatrix_fixed = true
~ beatrix_found_seen = true
~ beatrix_told = true
Beatrix Lund: Thank you, dear. But a boat with no lights, following us? I'm taking that post down right now.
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
+ [That's a careless way to carry on. #kind:say]
    Beatrix Lund: Careless? I've managed a good many years without being told off, dear. #moment:beatrix_brush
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

// The quest ask. Same words whatever her role.
=== doing_ask ===
Beatrix Lund: The grandchildren want to see where Gran is tonight, dear, but my hands are too shaky for the little mouse.
Beatrix Lund: My photo with the little map is ready on my tablet. Would you post it for me? Tell me when it's done, and my lock picks are yours.
Beatrix Lund: If you've picks already, have my pizza from the galley instead. It'll put you right if you're hurt.
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Beatrix is one of them, I'll be telling the rest of them exactly where to meet the ship. #speaker:player
- (answers)
+ [I'll post it for you. #kind:quest] -> beatrix_yes
+ [I'd rather not post where the ship is. #kind:say] -> beatrix_no

// Where the keepsake is. All five say the same sentence for the same thing; it sets nothing.
=== beatrix_where ===
{
- fav_beatrix_wants == "key_bells": Beatrix Lund: Try the glass case in the captain's cabin. That's where I last saw it.
- fav_beatrix_wants == "key_towns": Beatrix Lund: Try the bookcase in the captain's cabin. That's where I last saw it.
- fav_beatrix_wants == "int_diving": Beatrix Lund: Try the gear chest on the open deck. That's where I last saw it.
- fav_beatrix_wants == "int_finds": Beatrix Lund: Try the spares locker in the radio room. That's where I last saw it.
- fav_beatrix_wants == "int_songs": Beatrix Lund: Try the bosun's locker in the mess. That's where I last saw it.
- fav_beatrix_wants == "int_bottles": Beatrix Lund: Try the glass case in the captain's cabin. That's where I last saw it.
- fav_beatrix_wants == "int_lighthouses": Beatrix Lund: Try the spares locker in the radio room. That's where I last saw it.
- fav_beatrix_wants == "int_charts": Beatrix Lund: Try the chart drawer on the bridge. That's where I last saw it.
}
->->

=== beatrix_yes ===
#set_global:s_fav_beatrix_agreed:true
~ s_fav_beatrix_agreed = true
#set_global:pq_beatrix_taken:true
~ pq_beatrix_taken = true
Beatrix Lund: Thank you, dear. My tablet's on the mess table. It's the button under the photo. #unlock_task:s_favour_beatrix
-> hub.topics

=== beatrix_no ===
#set_global:s_fav_beatrix_refused:true
~ s_fav_beatrix_refused = true
Beatrix Lund: Oh. Never mind, dear.
-> hub.topics

// Reporting the job back. It counts as a yes, so the task list shows it.
=== hand_over ===
#set_global:s_fav_beatrix_agreed:true
~ s_fav_beatrix_agreed = true
#set_global:pq_beatrix_taken:true
~ pq_beatrix_taken = true
Beatrix Lund: Has it really gone? #quest:beatrix
{
- pq_beatrix_handed:
    -> speech
- pq_beatrix_refused == "accused":
    Beatrix Lund: Not after that, dear.
- else:
    Beatrix Lund: Oh, I wasn't listening. Tell me again, would you, dear?
}
-> hub.topics

// The favour: warm thanks, the same for everybody. The server gives the pizza.
=== beatrix_favour ===
Beatrix Lund: Let me see, dear. #favour:beatrix
{ fav_beatrix_done:
    Beatrix Lund: Oh, that's lovely. Thank you, dear. Here's your pizza.
- else:
    Beatrix Lund: Oh, I wasn't ready. Try again, would you, dear?
}
-> hub.topics

// The gift, then the rest. A chat closed part way through plays what is left on the next talk (hub top).
=== speech ===
{ not beatrix_gift_taken:
    -> beatrix_gift ->
}
-> errand_done

// After the report, once (or on the next talk, from hub): the reveal, or her relief.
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
Beatrix Lund: I'm not complaining about the food. Luis would hear. #set_global:s_phone_luis_beatrix:true
Beatrix Lund: The crew let me on their Wi-Fi, so my phone stays here sending my photos home. #moment:beatrix_job
-> hub.topics

// Con: a light flattery bluff. Same words and reaction whoever she is; it always wins her over.
=== beatrix_con ===
Beatrix Lund: Do they? How lovely of them.
Beatrix Lund: Come and sit with me a while, dear. #moment:beatrix_con
-> hub.topics

// Rapport: built from her own feed post (ml_beatrix_waits). No new fact; she simply warms to you.
=== beatrix_rapport ===
Beatrix Lund: You read my little post? Not yet, bless her.
Beatrix Lund: How nice that someone takes an interest, dear. #moment:beatrix_rapport
-> hub.topics

// The "gift given" mark is set directly before the give line, so the mark and the line run in one step and a chat
// closed on the line can't give twice.
=== beatrix_gift ===
~ beatrix_gift_taken = true
{s_role_examiner:
    Beatrix Lund: You've got picks, dear, so have my pizza. Eat it if you get hurt. #give_item:pizza_boxes1:gift_pizza_beatrix #unlock_task:s_favour_beatrix #complete_task:s_favour_beatrix
- else:
    Beatrix Lund: Have my lock picks, dear. I've no use for them. #give_item:lockpick:gift_pick #unlock_task:s_favour_beatrix #complete_task:s_favour_beatrix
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
{ s_fav_beatrix_done:
    Beatrix Lund: It doesn't matter now, dear. They already know exactly where we are.
- else:
    Beatrix Lund: It doesn't matter now, dear. It's already stirring down there.
}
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
Beatrix Lund: Thank you for your help tonight, dear. I'll stay out here with you till it's light.
+ [Leave her. #kind:leave]
    #exit_conversation
    -> helped_bow
