// Colin Thwaite: angler, a regular. Lounge, by the bar; room 18.
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: send Zadok home from the slipway watch (the ink sets pq_v_colin_taken, then #quest:v_colin).
// Favour: the keepsake dealt to him (#favour_ask:v_colin, then #favour:v_colin), for a cheese sandwich.

// Topic clues: opener and story mark, written by the server
VAR tc_open_v_colin = false
VAR tc_mark_v_colin = false

// Favour: the server writes these. fav_v_colin_wants is the keepsake's clue id; _ready while it is in the bag.
VAR fav_v_colin_taken = false
VAR fav_v_colin_wants = ""
VAR fav_v_colin_ready = false
VAR fav_v_colin_done = false
VAR fav_v_colin_refused = ""

// Server and engine globals
VAR pq_v_colin_taken = false
VAR pq_v_colin_handed = false
VAR pq_v_colin_revealed = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_colin_lost = false
VAR pq_v_colin_refused = ""

// Influence, con and rapport (server-written). con/rap true only while on offer and not yet used.
VAR inf_v_colin = 1
VAR con_v_colin = false
VAR rap_v_colin = false

// Kits: these roles start with picks, so he thanks them and gives nothing (no second set, no keylogger)
VAR v_role_examiner = false
VAR v_role_con_artist = false
// His quest (scenario globals, so a reload keeps them): asked, yes or no, done (Zadok sent home), put right (an
// innocent Colin fetches him back). He asks only before the squall and the last bell. After a yes, the squall or the
// last bell sends Zadok home anyway, and the doing counts as done.
VAR v_sq_colin_asked = false
VAR v_sq_colin_yes = false
VAR v_sq_colin_no = false
VAR v_sq_colin_done = false
VAR v_sq_colin_fixed = false
VAR doom_threshold_squall = false
VAR pq_last_bell = false
VAR colin_fixed_said = false
// Harbour Life: the player noted his club's match report (scenario global, set by the engine on noting)
VAR se_intel_hl_colin_catch = false

// Story state
VAR colin_met = false
VAR colin_beaten_seen = false
VAR colin_wronged_seen = false
VAR colin_found_seen = false
VAR colin_cleared_seen = false
VAR colin_lost_seen = false
VAR colin_reward_got = false
// The lead line for a gift still owed (reward_again) has been said; the choice for it stays in topics until taken.
VAR colin_reward_told = false
// The good moment has happened (he is warmer after it).
VAR moment_done = false
// His favour's thanks has been said (it ticks the favour's task).
VAR colin_fav_ticked = false
// The hand-in speech: thanked is set with the thanks, told with its last line. Until told, the next talk brings the
// rest back.
VAR colin_thanked = false
VAR colin_told = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0

// The other four, for his one line after anyone is knocked out (v_colin_saw_ko) and to drop rumours about anyone down
VAR v_colin_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function colin_done() ===
~ return pq_v_colin_beaten or pq_v_colin_wronged or pq_v_colin_revealed

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

=== function has_picks() ===
~ return v_role_examiner or v_role_con_artist

// The storm or the night has sent Zadok home whatever anyone says.
=== function zadok_gone() ===
~ return doom_threshold_squall or pq_last_bell

// Zadok is home: sent by the player, or (after a yes) by the storm or the last bell.
=== function zadok_home() ===
~ return v_sq_colin_done or (v_sq_colin_yes and zadok_gone())

// The keepsake he asked for, by its plain name.
=== function relic_name() ===
{
- fav_v_colin_wants == "int_bottles": ~ return "ship in a bottle"
- fav_v_colin_wants == "int_lighthouses": ~ return "lighthouse model"
- fav_v_colin_wants == "int_charts": ~ return "chart of the bay"
- fav_v_colin_wants == "int_finds": ~ return "seabed pot"
- fav_v_colin_wants == "int_diving": ~ return "diving helmet"
- fav_v_colin_wants == "key_bells": ~ return "chapel bell"
- fav_v_colin_wants == "key_towns": ~ return "drowned village map"
- fav_v_colin_wants == "int_songs": ~ return "concertina"
}
~ return "keepsake"

// A hand-in speech still to finish. A save from before the told mark counts as told if its speech had run.
=== function speech_owed() ===
{pq_v_colin_handed and (v_sq_colin_fixed or colin_cleared_seen or colin_found_seen):
    ~ colin_told = true
}
~ return pq_v_colin_handed and not colin_told

=== start ===
{ colin_met or colin_done(): -> hub }
~ colin_met = true
{ pq_v_colin_lost: -> hub }
Colin Thwaite: Evening; Colin, room eighteen, same week every November for twenty years.
-> hub.checks(false)

// A reopened chat lands here (the game reopens at the knot of the waiting choices) and opens with one line that is
// true now. Returns inside a talk come in by hub.checks(false), with no line of their own.
=== hub ===
-> checks(true)

= checks(reopened)
{ pq_v_colin_beaten and not colin_beaten_seen: -> after_beaten }
{ pq_v_colin_wronged and not colin_wronged_seen: -> after_wronged }
{ speech_owed() and not pq_v_colin_beaten and not pq_v_colin_wronged: -> handed_over }
{ pq_v_colin_revealed and not pq_v_colin_beaten and not colin_found_seen: -> after_found_out }
{ fav_v_colin_done and not colin_fav_ticked and not colin_done(): -> favour_thanks }
{ pq_v_colin_handed and not colin_done() and not colin_reward_got and not colin_reward_told: -> reward_again }
{ pq_v_colin_handed and not colin_done() and colin_reward_got and not colin_cleared_seen: -> after_cleared }
{ v_sq_colin_fixed and not colin_fixed_said and not colin_done(): -> later_fixed }
{ pq_v_colin_lost and not colin_lost_seen and not colin_done(): -> after_lost }
{ not v_colin_saw_ko and others_down() and not colin_done(): -> saw_ko }
// Return line after a goodbye or a reopen (after the event jumps above, which set back = 0).
{
- back == 1:
    ~ back = 2
- back == 2 or reopened:
    ~ back = 0
    -> status ->
}
-> topics

// One line that is true now. Nothing friendly once he has been fought or accused, or has beaten the player.
= status
{
- colin_done():
    Colin Thwaite: I'm not talking to you.
- pq_v_colin_lost:
    Colin Thwaite: Come back for another go?
- fav_v_colin_ready and fav_v_colin_taken and not fav_v_colin_done:
    Colin Thwaite: Is that what I asked for, in your bag?
- v_sq_colin_yes and not zadok_home() and not pq_v_colin_handed:
    Colin Thwaite: Zadok's still in the kitchen, by the window.
- fav_v_colin_taken and not fav_v_colin_done:
    Colin Thwaite: Found it yet?
- moment_done:
    Colin Thwaite: {&Pull up a stool, angler.|Here's my one reader.}
- else:
    Colin Thwaite: {&Still about, then?|Oh, it's you.|Go on, what is it?}
}
->->

= topics
* {pq_v_colin_beaten and not colin_beaten_seen} [It's over, Colin. #kind:accuse] -> after_beaten
* {pq_v_colin_wronged and not colin_wronged_seen} [I got it wrong. I'm sorry. #kind:say] -> after_wronged
* {pq_v_colin_revealed and not pq_v_colin_beaten and not colin_found_seen} [I know what you are now. #kind:accuse] -> after_found_out
// Ask about, his quest, his favour, the story mark, his once-only choices, the exit.
+ {not colin_done()} [Ask about... #kind:ask #ask_about] -> hub.checks(false)
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_colin_handed and not colin_done() and not colin_reward_got} [What was it you wanted to give me? #kind:ask]
    -> colin_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to him, so none of the asking or handing shows.
// His quest is offered only before the squall and the last bell. A no can be taken back until then.
+ {not colin_done() and not v_sq_colin_yes and not v_sq_colin_no and not pq_v_colin_handed and not zadok_gone() and not pq_v_colin_lost} [Anything you need doing? #kind:quest] -> quest_offer
+ {not colin_done() and v_sq_colin_no and not v_sq_colin_yes and not pq_v_colin_handed and not zadok_gone() and not pq_v_colin_lost} [I'll tell Zadok you're watching tonight, so he can go home. #kind:quest] -> quest_accept
+ {not colin_done() and v_sq_colin_yes and zadok_home() and not pq_v_colin_handed and not pq_v_colin_lost} [Zadok's off the slipway watch. #kind:quest] -> give
// His favour.
+ {not colin_done() and not fav_v_colin_taken and not fav_v_colin_done and not pq_v_colin_lost} [Lost anything I could look for? #kind:favour] -> favour_ask
+ {not colin_done() and fav_v_colin_taken and not fav_v_colin_ready and not fav_v_colin_done and not pq_v_colin_lost} [Where should I look for it? #kind:ask]
    -> relic_where ->
    -> hub.topics
+ {not colin_done() and fav_v_colin_taken and fav_v_colin_ready and not fav_v_colin_done and not pq_v_colin_lost} [I found your {relic_name()}. #kind:favour] -> favour_give
* {not colin_done()} [{tc_mark_v_colin: About the key tag in your tackle box|About something you found} #kind:show #needs:tc_mark_v_colin] -> mark_talk
* {not colin_done()} [Why Innsmouth, of all places? #kind:ask] -> job
// Harbour Life: after the job question, in its place. Same words every game.
* {job and se_intel_hl_colin_catch and not colin_done() and not pq_v_colin_lost} [Nine pounds four on Sunday? Well done, that's a good fish. #kind:say] -> catch_talk
// Held back while the catch choice shows (menu at six).
* {job and (not se_intel_hl_colin_catch or catch_talk) and not colin_done() and not pq_v_colin_lost} [Nobody else fishes here in November. Is it really the fishing? #kind:say] -> doubt_talk
* {con_v_colin} [My uncle fished your club for years. Sends his regards. #kind:con] -> colin_con
* {rap_v_colin} [Heard the club drinks are on you after Sunday's match. #kind:rapport] -> colin_rapport
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    { colin_done():
        Colin Thwaite: Go on, then.
    - else:
        Colin Thwaite: Tight lines.
    }
    -> hub

// His one line after the player accused him and lost the fight. The same whether he is one of them or not.
// His requests stand after a lost fight.
=== after_lost ===
~ back = 0
~ colin_lost_seen = true
Colin Thwaite: You want to pick on someone slower next time.
-> hub.checks(false)

// The fishing-gear answer is folded in here.
=== job ===
Colin Thwaite: Best bass fishing in November and nobody else wants it; my tackle box lives padlocked in the lounge.
-> hub.topics

// Harbour Life: the player quotes his club's report. He warms up and over-shares where his tackle box key is (room 18).
=== catch_talk ===
~ moment_done = true
Colin Thwaite: You've read the club page! Forty minutes to land her, and the lads still say I bought it at the market. #delivery: pleased #moment:v_colin_moment
Colin Thwaite: Kept her in the cool box, mind. I've lost track of my tackle box key. It's on a fishing swivel, somewhere in my room. #add_note:Colin's tackle box key\|On a fishing swivel, somewhere in Colin's room.
-> hub.topics

// The lapse: doubting him to his face. Same words every game.
=== doubt_talk ===
Colin Thwaite: Calling me a liar? Twenty years, and that's a first. #moment:v_colin_lapse
-> hub.topics

// Con: a light bluff, a friend in common. Always works; the same words whether he is a cultist or not.
=== colin_con ===
Colin Thwaite: Did he now? Small world. Any friend of the club, sit down. #moment:v_colin_con
-> hub.topics

// Rapport: from his club's Harbour Life post about Sunday's match (drinks on him).
=== colin_rapport ===
Colin Thwaite: Word gets about, then. First off the harbour wall, I could hardly say no. #moment:v_colin_rapport
-> hub.topics

// The story mark (key control). True whatever his role.
=== mark_talk ===
Colin Thwaite: Lorna lends the regulars a spare set so we're not waiting on Lorna.
-> hub.topics

// His favour: one line per keepsake he can be dealt. #favour_ask:v_colin waits for the server.
=== favour_ask ===
Colin Thwaite: There is something, if you're passing. #favour_ask:v_colin
{not fav_v_colin_taken: -> favour_refused}
{
- fav_v_colin_wants == "int_bottles": Colin Thwaite: Ship in a bottle somewhere here. I'd like it.
- fav_v_colin_wants == "int_lighthouses": Colin Thwaite: That old lighthouse model. I'd like it.
- fav_v_colin_wants == "int_charts": Colin Thwaite: Old chart of the bay's about. I'd like it.
- fav_v_colin_wants == "int_finds": Colin Thwaite: There's a clay pot off the seabed somewhere. I'd like it.
- fav_v_colin_wants == "int_diving": Colin Thwaite: Old brass diving helmet. I'd like it.
- fav_v_colin_wants == "key_bells": Colin Thwaite: That chapel bell from the bay. I'd like it.
- fav_v_colin_wants == "key_towns": Colin Thwaite: The map of the drowned village. I'd like it.
- fav_v_colin_wants == "int_songs": Colin Thwaite: Old concertina in this place somewhere. I'd like it.
- else: Colin Thwaite: Nothing comes to mind; ask me later.
}
Colin Thwaite: Bring it me and there's a cheese sandwich in it. #unlock_task:v_keepsake_colin
// Already in the bag: he says so, not where he last saw it.
{fav_v_colin_ready:
    Colin Thwaite: Hang on. That's it in your bag.
- else:
    -> relic_where ->
}
-> hub.topics

// Where the thing he asked for was last seen (the relics never move).
=== relic_where ===
{
- fav_v_colin_wants == "key_bells" or fav_v_colin_wants == "key_towns": Colin Thwaite: Try the lobby. That's where I last saw it.
- fav_v_colin_wants == "int_charts" or fav_v_colin_wants == "int_finds": Colin Thwaite: Try the lounge. That's where I last saw it.
- fav_v_colin_wants == "int_lighthouses" or fav_v_colin_wants == "int_diving": Colin Thwaite: Try the laundry. That's where I last saw it.
- fav_v_colin_wants == "int_bottles" or fav_v_colin_wants == "int_songs": Colin Thwaite: Try the back office. That's where I last saw it.
}
->->

// The favour handed over: warm, and the same for everybody. The server gives the sandwich.
=== favour_give ===
Colin Thwaite: Is that the one? Well, I never. #favour:v_colin
{not fav_v_colin_done: -> favour_refused}
-> favour_thanks

// Also reached from the hub when the chat closed before these words.
=== favour_thanks ===
~ back = 0
~ colin_fav_ticked = true
Colin Thwaite: You've made my week. Here, have my cheese sandwich. #complete_task:v_keepsake_colin
-> hub.topics

=== favour_refused ===
{fav_v_colin_refused == "accused": -> keep_it}
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

// His quest: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask skips straight to the risk. The same words whoever is dealt.
=== quest_offer ===
{not v_sq_colin_asked:
    ~ v_sq_colin_asked = true
    Colin Thwaite: Zadok sits up every night in the kitchen, watching the slipway. He's not young, and it's blowing a gale.
    Colin Thwaite: Tell him he can go home, I'll watch it tonight. He won't take it from me.
    Colin Thwaite: You can have my old pick set. If you've picks already, my flask of brandy. It'll see you right if you're hurt.
}
If Colin's one of them, I've sent the only man watching the slipway home through a storm, and nobody sees his boat go out at two. #speaker:player
+ [I'll tell Zadok you're watching tonight, so he can go home. #kind:quest]
    -> quest_accept
+ [No. Zadok stays where he is. #kind:say]
    ~ v_sq_colin_no = true
    Colin Thwaite: Suit yourself. He'll sit there till he drops.
- -> hub.topics

=== quest_accept ===
~ v_sq_colin_yes = true
~ v_sq_colin_no = false
~ pq_v_colin_taken = true
Colin Thwaite: Good. He's in the kitchen, by the window. #set_global:pq_v_colin_taken:true #unlock_task:v_favour_colin
-> hub.topics

// Going back to him hands the quest in. If the storm sent Zadok home, the step still counts. The #quest tag stays on
// the spoken line.
=== give ===
{not v_sq_colin_done:
    ~ v_sq_colin_done = true
    Colin Thwaite: He's gone, then? #set_global:v_sq_colin_done:true
}
Colin Thwaite: So that's Zadok sorted. #quest:v_colin
{pq_v_colin_handed: -> handed_over}
-> refused

// After the hand-in, and again on the next talk if the chat was cut: the gift first, then what it was for.
=== handed_over ===
~ back = 0
{not colin_reward_got:
    -> colin_gift ->
}
{not colin_thanked:
    ~ colin_thanked = true
    Colin Thwaite: He'd never have gone for me. Thank you.
}
{ pq_v_colin_revealed:
    -> quest_speech ->
    ~ colin_told = true
    Narrator: It's too late to stop him now.
- else:
    ~ v_sq_colin_fixed = true
    ~ colin_told = true
    // After the squall or the last bell he isn't put back in the kitchen.
    { zadok_gone():
        Colin Thwaite: Then I went after him. I shouldn't have sent him out in that. He's in the back room, drying off.
    - else:
        Colin Thwaite: Then I went after him. I shouldn't have sent him out in that. He's back by the kitchen window, drying off.
    }
}
-> hub.topics

// The gift-given mark sits directly before the gift line: ink runs both in one step, so it is set only when the
// line and its tags are delivered, and a chat closed on the line does not give it twice.
=== colin_gift ===
~ colin_reward_got = true
{has_picks():
    Colin Thwaite: You've a set. Have my flask instead. There's brandy in it. #give_item:drink_can_flask:drink_can_flask #unlock_task:v_favour_colin #complete_task:v_favour_colin
- else:
    Colin Thwaite: Take these picks. I'm forever locking my keys in the van. #give_item:lockpick:v_reward_pick #unlock_task:v_favour_colin #complete_task:v_favour_colin
}
->->

// The thanks was cut (the chat closed while the server answered the hand-in): the lead line, once, on the next talk.
// The gift itself is the choice in topics, which stays until it is taken.
=== reward_again ===
~ back = 0
~ colin_reward_told = true
Colin Thwaite: Here, I never gave you anything for Zadok.
-> hub.topics

// "accused": a fight was started with him, so the server takes nothing more. Anything else can be tried again.
=== refused ===
{pq_v_colin_refused == "accused": -> keep_it}
{pq_v_colin_refused == "kept":
    Colin Thwaite: Suit yourself.
    -> hub.topics
}
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== keep_it ===
Colin Thwaite: After that? Keep it.
-> hub.topics

=== after_cleared ===
~ back = 0
~ colin_cleared_seen = true
Colin Thwaite: If I catch anything tomorrow, you're having one.
-> hub.topics

// Once, on a later talk, after an innocent Colin fetched Zadok back.
=== later_fixed ===
~ back = 0
~ colin_fixed_said = true
{ zadok_gone():
    Colin Thwaite: Zadok's in the back room with a towel and a brew. I'll keep an eye on the slipway for him.
- else:
    Colin Thwaite: Zadok's back at his window with a towel and a brew. I'll sit up with him a while.
}
-> hub.topics

=== after_found_out ===
~ back = 0
~ colin_found_seen = true
Colin Thwaite: So you know. The boat's fuelled and the gate's open. Go and sit down.
-> hub.topics

// Opened by his own npc_ko mapping, 5 s after he goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{ pq_v_colin_beaten and not colin_beaten_seen: -> after_beaten }
{ pq_v_colin_wronged and not colin_wronged_seen: -> after_wronged }
Narrator: Colin is out cold. #exit_conversation
-> END

=== after_beaten ===
~ back = 0
~ colin_beaten_seen = true
-> caught_speech ->
Colin Thwaite: They've all heard the tune tonight. They'll sing their own way down. #exit_conversation
-> END

=== after_wronged ===
~ back = 0
~ colin_wronged_seen = true
Colin Thwaite: Twenty years I've come here. I don't know what you thought I'd done.
Colin Thwaite: Leave me be. #exit_conversation
-> END

// His one line after another guest is knocked out. Names nobody; true whether he is one of them or not.
=== saw_ko ===
~ back = 0
Colin Thwaite: I heard about that. Keep your hands to yourself while we talk, eh?
~ v_colin_saw_ko = true
-> hub.topics

// His speech once he is put down as a cultist (lore plan 6.4).
=== caught_speech ===
Colin Thwaite: Tonight I was to lead the Homecoming, down the slipway to Father Dagon.
->->

// His speech after a quest that reveals him, about what the player did. Proud.
=== quest_speech ===
Colin Thwaite: Zadok's off the slipway, and that was you. Nobody's watching it but me.
Colin Thwaite: You'll hear the oars from your window. That'll be me.
->->
