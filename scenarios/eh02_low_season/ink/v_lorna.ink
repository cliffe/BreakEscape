// Lorna Petrie: hotel manager, on the lobby desk; lives in (staff_room).
// Same words whoever is dealt. Relic quest: #quest_ask:v_lorna sets pq_v_lorna_wants to an interests clue id
// (int_bottles, int_lighthouses, int_charts, int_finds, int_diving, key_bells, key_towns, int_songs).
// The engine sets pq_v_lorna_ready while the player holds the relic she asked for.
// Her first meeting tells the player that room 12's bolt sticks and the housekeeper has the master key:
// v_lorna_bolt_told, which the housekeeper's good pretext needs.

// Server and engine globals
VAR tc_open_v_lorna = false
VAR tc_mark_v_lorna = false
VAR pq_v_lorna_wants = ""
VAR pq_v_lorna_handed = false
VAR pq_v_lorna_revealed = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false
VAR pq_v_lorna_lost = false
VAR pq_v_lorna_refused = ""
VAR v_lorna_bolt_told = false
VAR pq_v_lorna_ready = false

// Story state
VAR lorna_met = false
VAR lorna_beaten_seen = false
VAR lorna_wronged_seen = false
VAR lorna_found_seen = false
VAR lorna_cleared_seen = false
VAR lorna_lost_seen = false
VAR lorna_reward_got = false
// The lead line for a gift still owed (reward_again) has been said; the choice for it stays in topics until taken.
VAR lorna_reward_told = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0
// The storm (scenario globals): rain at 35, squall at 55. One line per mark, once per game (=== weather ===).
VAR doom_threshold_rain = false
VAR doom_threshold_squall = false
VAR v_lorna_rain_said = false
VAR v_lorna_squall_said = false
// Set when she has already said it aloud at the desk (the lamp remarks); the chat line is then dropped.
VAR v_lobby_rain_said = false
VAR v_lobby_squall_said = false
// Grace's favour (scenario globals): the player agreed to fetch the water list (yes), Lorna wrote it (done), an
// innocent Grace had the bottles stopped (fixed). Her return line about it is said once per state.
VAR v_sq_grace_yes = false
VAR v_sq_grace_done = false
VAR v_sq_grace_fixed = false
VAR lorna_list_said = false
VAR lorna_list_fixed_said = false

// The other four, for her one line after anyone is knocked out (v_lorna_saw_ko)
VAR v_lorna_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false

=== function lorna_done() ===
~ return pq_v_lorna_beaten or pq_v_lorna_wronged or pq_v_lorna_revealed

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_colin_beaten or pq_v_colin_wronged

=== function relic_name() ===
{
- pq_v_lorna_wants == "int_bottles": ~ return "ship in a bottle"
- pq_v_lorna_wants == "int_lighthouses": ~ return "lighthouse model"
- pq_v_lorna_wants == "int_charts": ~ return "chart of the bay"
- pq_v_lorna_wants == "int_finds": ~ return "seabed pot"
- pq_v_lorna_wants == "int_diving": ~ return "diving helmet"
- pq_v_lorna_wants == "key_bells": ~ return "chapel bell"
- pq_v_lorna_wants == "key_towns": ~ return "drowned village map"
- pq_v_lorna_wants == "int_songs": ~ return "concertina"
}
~ return "keepsake"

=== start ===
{ lorna_met or lorna_done(): -> hub }
~ lorna_met = true
{ pq_v_lorna_lost and not lorna_lost_seen: -> after_lost -> }
-> weather ->
{
- pq_v_lorna_lost:
    Lorna Petrie: You're in twelve, off the landing. The door's open.
- else:
    Lorna Petrie: Evening. You're in twelve, off the landing. The door's open.
}
Lorna Petrie: The bolt's being replaced, so it sticks. If it jams, the housekeeper has the master key. #set_global:v_lorna_bolt_told:true
~ v_lorna_bolt_told = true
+ [Thanks. Quiet tonight? #kind:ask]
    Lorna Petrie: A few guests and a coach party asleep upstairs. In November that's a crowd.
    -> hub.topics
+ [Anything else I should know? #kind:ask]
    Lorna Petrie: Breakfast is seven till nine. Watch the back stairs after dark; the rail's loose.
    -> hub.topics
+ [I'll find my own way. #kind:leave]
    ~ back = 2
    #exit_conversation
    Lorna Petrie: Shout if you need anything.
    -> hub

=== hub ===
{ pq_v_lorna_beaten and not lorna_beaten_seen: -> after_beaten }
{ pq_v_lorna_wronged and not lorna_wronged_seen: -> after_wronged }
{ pq_v_lorna_revealed and not pq_v_lorna_beaten and not lorna_found_seen: -> after_found_out }
-> weather ->
{ pq_v_lorna_handed and not lorna_done() and not lorna_reward_got and not lorna_reward_told: -> reward_again }
{ pq_v_lorna_handed and not lorna_done() and lorna_reward_got and not lorna_cleared_seen: -> after_cleared }
{ pq_v_lorna_lost and not lorna_lost_seen and not lorna_done(): -> after_lost -> }
{ not v_lorna_saw_ko and others_down() and not lorna_done(): -> saw_ko }
// Return line after a goodbye (after the event jumps above, which set back = 0). Nothing friendly once she has been
// fought or accused, or has beaten the player.
{
- back == 2:
    ~ back = 0
    { lorna_done():
        Lorna Petrie: What now?
    - else:
        {
        - pq_v_lorna_lost:
            Lorna Petrie: Stay that side of the desk. What is it?
        - v_sq_grace_fixed and not lorna_list_fixed_said:
            ~ lorna_list_fixed_said = true
            ~ lorna_list_said = true
            Lorna Petrie: Grace says no more bottles in the rooms till her results are back. I've stopped them.
        - v_sq_grace_done and not v_sq_grace_fixed and not lorna_list_said:
            ~ lorna_list_said = true
            Lorna Petrie: Did that water list get to Grace? She said she needed it tonight.
        - pq_v_lorna_handed:
            Lorna Petrie: It's on the shelf behind the desk, thanks to you.
        - pq_v_lorna_wants != "":
            Lorna Petrie: Has it turned up yet?
        - else:
            Lorna Petrie: {&You're back. Need something?|Need anything from the desk?|Yes?}
        }
    }
- back == 1:
    ~ back = 2
- else:
    { lorna_done():
        Lorna Petrie: What now?
    }
}
-> topics

= topics
* {pq_v_lorna_beaten and not lorna_beaten_seen} [It's over, Lorna. #kind:accuse] -> after_beaten
* {pq_v_lorna_wronged and not lorna_wronged_seen} [I got it wrong. I'm sorry. #kind:say] -> after_wronged
* {pq_v_lorna_revealed and not pq_v_lorna_beaten and not lorna_found_seen} [I know what you are now. #kind:accuse] -> after_found_out
// Ask about, the relic slot, the story mark, her one guest choice, the exit.
+ {not lorna_done()} [Ask about... #kind:ask #ask_about] -> hub
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_lorna_handed and not lorna_done() and not lorna_reward_got} [You said you owed me something? #kind:ask]
    -> lorna_gift ->
    -> hub.topics
+ {not lorna_done() and pq_v_lorna_wants == "" and not pq_v_lorna_handed} [Anything I can find for you? #kind:help] -> relic_ask
+ {not lorna_done() and pq_v_lorna_wants != "" and not pq_v_lorna_handed and pq_v_lorna_ready} [I found your {relic_name()}. #kind:show] -> give
* {not lorna_done()} [{tc_mark_v_lorna: About the cash water deliveries|About something you found} #kind:show #needs:tc_mark_v_lorna] -> mark_talk
* {not lorna_done()} [Who brings the bottled water? #kind:ask] -> water
// Grace's favour: shown once the player has agreed to fetch the list, until Lorna has written it.
+ {not lorna_done() and v_sq_grace_yes and not v_sq_grace_done} [Which rooms have had the bottled water? #kind:ask] -> water_list
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    { lorna_done():
        Lorna Petrie: Yes. Off you go.
    - else:
        Lorna Petrie: Desk's here if you need it.
    }
    -> hub

// The weather, ahead of whatever else she says. The same words whether or not she is one of them; nothing once she
// has been fought, wronged or found out. At 55 the 35 line is dropped if it was never said.
=== weather ===
{
- lorna_done() or pq_v_lorna_lost:
- doom_threshold_squall and not v_lorna_squall_said and not v_lobby_squall_said:
    ~ v_lorna_squall_said = true
    ~ v_lorna_rain_said = true
    Lorna Petrie: Wind's up now. Mind the front door, it slams.
- doom_threshold_rain and not doom_threshold_squall and not v_lorna_rain_said and not v_lobby_rain_said:
    ~ v_lorna_rain_said = true
    Lorna Petrie: Hear that? Rain's come in.
}
->->

// Her one line after the player accused her and lost the fight (a tunnel: at first meeting the room details follow).
// The same whether she is one of them or not.
=== after_lost ===
~ back = 0
~ lorna_lost_seen = true
Lorna Petrie: Raise your hands to me again and you're out of this hotel.
->->

=== mark_talk ===
Lorna Petrie: The water comes off my cousin's van, and head office pays whatever I write on the invoice.
-> hub.topics

=== water ===
Lorna Petrie: A firm up the coast; I've signed for every crate since I took this place on in March.
-> hub.topics

// Grace's favour: the player's own thought, then ask or not. Set before the page is handed over, so a cut chat
// never offers it twice. The same words in every deal.
=== water_list ===
Ask Lorna for the list of rooms that drank the water, for Grace? #speaker:player
+ [Ask her. #kind:ask]
    Lorna Petrie: The water? Let me look.
    Lorna Petrie: The whole of the second landing, that's the coach party. Most of the first. I'll jot the numbers down.
    ~ v_sq_grace_done = true
    Narrator: Lorna writes the room numbers on a hotel notepad and tears off the page. #give_item:notes:v_water_list
+ [Not yet. #kind:say]
- -> hub.topics

=== relic_ask ===
Lorna Petrie: Since you ask. #quest_ask:v_lorna
{
- pq_v_lorna_wants == "int_bottles": Lorna Petrie: There's a ship in a bottle in this hotel I want, if you find it.
- pq_v_lorna_wants == "int_lighthouses": Lorna Petrie: Bring me the old lighthouse model when you come across it.
- pq_v_lorna_wants == "int_charts": Lorna Petrie: I want the old chart of the bay, and I've no time to look for it.
- pq_v_lorna_wants == "int_finds": Lorna Petrie: If the clay pot from the seabed turns up, I'd like it.
- pq_v_lorna_wants == "int_diving": Lorna Petrie: Find me the old brass diving helmet and I'll make it worth your while.
- pq_v_lorna_wants == "key_bells": Lorna Petrie: I'd like the chapel bell from the bay, if you can lay hands on it.
- pq_v_lorna_wants == "key_towns": Lorna Petrie: Fetch me the map of the drowned village if you see it, please.
- pq_v_lorna_wants == "int_songs": Lorna Petrie: I'm after an old concertina, and I'm told there's one here.
- else: Lorna Petrie: Nothing comes to mind; ask me again later.
}
-> relic_where ->
-> hub.topics

// Where the thing she asked for was last seen (the relics never move).
=== relic_where ===
{
- pq_v_lorna_wants == "key_bells" or pq_v_lorna_wants == "key_towns": Lorna Petrie: It's in the glass case here, but I can't leave the desk.
- pq_v_lorna_wants == "int_charts" or pq_v_lorna_wants == "int_finds": Lorna Petrie: It's in the bookcase in the lounge.
- pq_v_lorna_wants == "int_lighthouses" or pq_v_lorna_wants == "int_diving": Lorna Petrie: It went in the old cupboard in the laundry.
- pq_v_lorna_wants == "int_bottles" or pq_v_lorna_wants == "int_songs": Lorna Petrie: It's in the cabinet in my back office. It's locked, and I can't leave the desk.
}
->->

// One tap: the engine's hand-over popup is the only warning. The #quest tag stays on the spoken reaction line.
// The thanks and the tool are the same whatever her role; a reveal follows. "kept" means she wasn't handed it.
=== give ===
Lorna Petrie: You've got it? Let me see. #quest:v_lorna
{
- pq_v_lorna_handed:
    -> quest_thanks ->
    { pq_v_lorna_revealed:
        -> quest_speech ->
        Lorna Petrie: The town has owed the reef for years. Tonight this hotel pays.
        Narrator: Lorna has what she came for. It's too late to stop her now.
    }
- pq_v_lorna_refused == "kept":
    Lorna Petrie: Fine, I'll wait.
- else:
    -> refused
}
-> hub.topics

=== quest_thanks ===
{
- pq_v_lorna_wants == "int_bottles": Lorna Petrie: The ship in a bottle; good, thank you.
- pq_v_lorna_wants == "int_lighthouses": Lorna Petrie: The lighthouse model, much appreciated.
- pq_v_lorna_wants == "int_charts": Lorna Petrie: That's the chart, thank you, and I'll keep it somewhere safe.
- pq_v_lorna_wants == "int_finds": Lorna Petrie: The seabed pot, thank you, that's a help.
- pq_v_lorna_wants == "int_diving": Lorna Petrie: The diving helmet; well done.
- pq_v_lorna_wants == "key_bells": Lorna Petrie: The chapel bell, thank you, and I won't forget it.
- pq_v_lorna_wants == "key_towns": Lorna Petrie: The village map, thank you.
- pq_v_lorna_wants == "int_songs": Lorna Petrie: The concertina, good, that's one thing sorted.
- else: Lorna Petrie: Thank you.
}
-> lorna_gift ->
->->

// Set before the gift line, so a chat cut after it never gives it twice; a cut before it leaves the topics choice to give it.
=== lorna_gift ===
~ lorna_reward_got = true
Lorna Petrie: Take a copy of the master key; it saves me the stairs. #give_item:key:v_reward_master_key
->->

// The thanks was cut (the chat closed while the server answered the hand-in): the lead line, once, on the next talk.
// The key itself is the choice in topics, which stays until it is taken.
=== reward_again ===
~ back = 0
~ lorna_reward_told = true
Lorna Petrie: I owe you something for finding that.
-> hub.topics

=== refused ===
Lorna Petrie: Hold on to it a minute; the phone's ringing.
-> hub.topics

=== after_cleared ===
~ back = 0
~ lorna_cleared_seen = true
Lorna Petrie: It looks well behind the desk; the guests keep asking about it.
-> hub.topics

=== after_found_out ===
~ back = 0
~ lorna_found_seen = true
Lorna Petrie: You've seen enough, then. Your room's still twelve. I'd go to bed if I were you.
-> hub.topics

// Opened by her own npc_ko mapping, 5 s after she goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{ pq_v_lorna_beaten and not lorna_beaten_seen: -> after_beaten }
{ pq_v_lorna_wronged and not lorna_wronged_seen: -> after_wronged }
Narrator: Lorna is out cold. #exit_conversation
-> END

=== after_beaten ===
~ back = 0
~ lorna_beaten_seen = true
-> caught_speech ->
Lorna Petrie: You can have the desk. It won't stop anything now. #exit_conversation
-> END

=== after_wronged ===
~ back = 0
~ lorna_wronged_seen = true
Lorna Petrie: I run a hotel. That's all I do.
Lorna Petrie: Get away from my desk. #exit_conversation
-> END

// Her one line after another guest is knocked out. Names nobody; true whether she is one of them or not.
=== saw_ko ===
~ back = 0
Lorna Petrie: I've a guest out cold and no doctor till morning. Whatever that was about, not again in my hotel.
~ v_lorna_saw_ko = true
-> hub.topics

// Her speech once she is put down as a cultist (lore plan 6.5).
=== caught_speech ===
Lorna Petrie: Yes. I booked them all in, and I signed for every crate of that water.
->->

// Her speech after a hand-in that reveals her (lore plan 6.5).
=== quest_speech ===
Lorna Petrie: That belongs to the reef. It goes back tonight.
Lorna Petrie: The doors unlock at two, and nobody will be on reception.
->->
