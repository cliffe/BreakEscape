// Colin Thwaite: angler, a regular. Lounge, by the bar; room 18.
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_v_colin_wants, set by #quest_ask:v_colin).

// Topic clues: opener and story mark, written by the server
VAR tc_open_v_colin = false
VAR tc_mark_v_colin = false

// Relic quest: the clue id he asks for.
// The engine sets pq_v_colin_ready while the player holds the relic he asked for.
VAR pq_v_colin_wants = ""
VAR pq_v_colin_ready = false

// Server and engine globals
VAR pq_v_colin_handed = false
VAR pq_v_colin_revealed = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_colin_lost = false
VAR pq_v_colin_refused = ""

// Kits: these roles start with picks, so he thanks them and gives nothing (no second set, no keylogger)
VAR v_role_examiner = false
VAR v_role_con_artist = false
// His favour (scenario globals, so a reload keeps them): asked, yes or no, done (Zadok sent home), put right (an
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
=== function favour_done() ===
~ return v_sq_colin_done or (v_sq_colin_yes and zadok_gone())

// The relic he asked for, by its plain name.
=== function relic_name() ===
{
- pq_v_colin_wants == "int_bottles": ~ return "ship in a bottle"
- pq_v_colin_wants == "int_lighthouses": ~ return "lighthouse model"
- pq_v_colin_wants == "int_charts": ~ return "chart of the bay"
- pq_v_colin_wants == "int_finds": ~ return "seabed pot"
- pq_v_colin_wants == "int_diving": ~ return "diving helmet"
- pq_v_colin_wants == "key_bells": ~ return "chapel bell"
- pq_v_colin_wants == "key_towns": ~ return "drowned village map"
- pq_v_colin_wants == "int_songs": ~ return "concertina"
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
{ pq_v_colin_handed and not colin_done() and favour_done() and not colin_reward_got and not colin_reward_told: -> reward_again }
// A player owed nothing (the favour not done) gets his parting line too.
{ pq_v_colin_handed and not colin_done() and (colin_reward_got or not favour_done()) and not colin_cleared_seen: -> after_cleared }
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
- pq_v_colin_handed:
    Colin Thwaite: {&Still about, then?|Oh, it's you.|Go on, what is it?}
// Keepsake held and Zadok still in: the hand-in choice says the nudge, so the status does not.
- pq_v_colin_ready:
    Colin Thwaite: Is that what I asked for, in your bag?
- v_sq_colin_yes and not favour_done():
    Colin Thwaite: Zadok's still in the kitchen, by the window.
- pq_v_colin_wants != "":
    Colin Thwaite: Found it yet?
- else:
    Colin Thwaite: {&Still about, then?|Oh, it's you.|Go on, what is it?}
}
->->

= topics
* {pq_v_colin_beaten and not colin_beaten_seen} [It's over, Colin. #kind:accuse] -> after_beaten
* {pq_v_colin_wronged and not colin_wronged_seen} [I got it wrong. I'm sorry. #kind:say] -> after_wronged
* {pq_v_colin_revealed and not pq_v_colin_beaten and not colin_found_seen} [I know what you are now. #kind:accuse] -> after_found_out
// Ask about, then the relic slot (ask, then hand-in once held, then gone), the story mark, his once-only choice, the exit.
+ {not colin_done()} [Ask about... #kind:ask #ask_about] -> hub.checks(false)
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_colin_handed and not colin_done() and favour_done() and not colin_reward_got} [What was it you wanted to give me? #kind:ask]
    -> colin_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to him, so none of the asking or handing shows.
+ {not colin_done() and pq_v_colin_wants == "" and not pq_v_colin_handed and not pq_v_colin_lost} [Anything I can find for you? #kind:help] -> relic_ask
+ {not colin_done() and pq_v_colin_wants != "" and not pq_v_colin_handed and not pq_v_colin_ready and not pq_v_colin_lost} [Where should I look for it? #kind:ask]
    -> relic_where ->
    -> hub.topics
// His favour, after the relic ask and before the hand-in, only before the squall and the last bell. Once the relic
// is held the hand-in choice asks it instead.
+ {not colin_done() and pq_v_colin_wants != "" and not pq_v_colin_handed and not pq_v_colin_ready and not v_sq_colin_yes and not v_sq_colin_no and not zadok_gone() and not pq_v_colin_lost} [Anything you need doing? #kind:help] -> favour_ask
// A no can be taken back until the hand-in, while Zadok is still in the kitchen.
+ {not colin_done() and v_sq_colin_no and not v_sq_colin_yes and not pq_v_colin_handed and not zadok_gone() and not v_sq_colin_done and not pq_v_colin_lost} [I'll tell Zadok you're watching tonight, so he can go home. #kind:say]
    ~ v_sq_colin_yes = true
    ~ v_sq_colin_no = false
    Colin Thwaite: Good. He's in the kitchen, by the window. #unlock_task:v_favour_colin
    -> hub.topics
+ {not colin_done() and pq_v_colin_wants != "" and not pq_v_colin_handed and pq_v_colin_ready and not pq_v_colin_lost} [I found your {relic_name()}. #kind:show] -> hand_in
* {not colin_done()} [{tc_mark_v_colin: About the key tag in your tackle box|About something you found} #kind:show #needs:tc_mark_v_colin] -> mark_talk
* {not colin_done()} [Why Innsmouth, of all places? #kind:ask] -> job
// Harbour Life: after the job question, in its place. Same words every game.
* {job and se_intel_hl_colin_catch and not colin_done() and not pq_v_colin_lost} [Nine pounds four on Sunday? Well done, that's a good fish. #kind:say] -> catch_talk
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
// The request stands after a lost fight.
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
Colin Thwaite: You've read the club page! Forty minutes to land her, and the lads still say I bought it at the market. #delivery: pleased
Colin Thwaite: Kept her in the cool box, mind. I've lost track of my tackle box key. It's on a fishing swivel, somewhere in my room. #add_note:Colin's tackle box key\|On a fishing swivel, somewhere in Colin's room.
-> hub.topics

// The story mark (key control). True whatever his role.
=== mark_talk ===
Colin Thwaite: Lorna lends the regulars a spare set so we're not waiting on the desk.
-> hub.topics

// The relic request: one line per clue id he can be dealt. #quest_ask:v_colin waits for the server.
=== relic_ask ===
Colin Thwaite: Might be. #quest_ask:v_colin
{
- pq_v_colin_wants == "int_bottles": Colin Thwaite: Ship in a bottle somewhere here; fetch it if you're passing.
- pq_v_colin_wants == "int_lighthouses": Colin Thwaite: Want that old lighthouse model, if you find it.
- pq_v_colin_wants == "int_charts": Colin Thwaite: Old chart of the bay's about; bring it here.
- pq_v_colin_wants == "int_finds": Colin Thwaite: There's a clay pot off the seabed somewhere, and I'm after it.
- pq_v_colin_wants == "int_diving": Colin Thwaite: Old brass diving helmet; find it for me.
- pq_v_colin_wants == "key_bells": Colin Thwaite: Chapel bell from the bay; I want it.
- pq_v_colin_wants == "key_towns": Colin Thwaite: Get me the map of the drowned village, would you.
- pq_v_colin_wants == "int_songs": Colin Thwaite: Old concertina in this place somewhere; I'll have it.
- else: Colin Thwaite: Nothing comes to mind; ask me later.
}
// Already in the bag: he says so, not where he last saw it.
{pq_v_colin_ready:
    Colin Thwaite: Hang on. That's it in your bag.
- else:
    -> relic_where ->
}
-> hub.topics

// Where the thing he asked for was last seen (the relics never move).
=== relic_where ===
{
- pq_v_colin_wants == "key_bells" or pq_v_colin_wants == "key_towns": Colin Thwaite: Try the lobby. That's where I last saw it.
- pq_v_colin_wants == "int_charts" or pq_v_colin_wants == "int_finds": Colin Thwaite: Try the lounge. That's where I last saw it.
- pq_v_colin_wants == "int_lighthouses" or pq_v_colin_wants == "int_diving": Colin Thwaite: Try the laundry. That's where I last saw it.
- pq_v_colin_wants == "int_bottles" or pq_v_colin_wants == "int_songs": Colin Thwaite: Try the back office. That's where I last saw it.
}
->->

// His favour: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask skips straight to the risk. The same words whoever is dealt.
=== favour_ask ===
{not v_sq_colin_asked:
    ~ v_sq_colin_asked = true
    Colin Thwaite: Zadok sits up every night in the kitchen, watching the slipway. He's not young, and it's blowing a gale.
    Colin Thwaite: Tell him he can go home, I'll watch it tonight. He won't take it from me. Then bring me what I lost.
    Colin Thwaite: You can have my old pick set. If you've picks already, my flask of brandy. It'll see you right if you're hurt.
}
If Colin's one of them, I've sent the only man watching the slipway home through a storm, and nobody sees his boat go out at two. #speaker:player
+ [I'll tell Zadok you're watching tonight, so he can go home. #kind:say]
    ~ v_sq_colin_yes = true
    Colin Thwaite: Good. He's in the kitchen, by the window. #unlock_task:v_favour_colin
+ [No. Zadok stays where he is. #kind:say]
    ~ v_sq_colin_no = true
    Colin Thwaite: Suit yourself. Bring it me anyway if it turns up.
- -> hub.topics

// The hand-in choice: his favour first if it was never answered (only before the squall and the last bell; after
// them he just takes it), a nudge if Zadok is still in the kitchen, else the hand-in.
=== hand_in ===
{
- pq_v_colin_lost:
    -> keep_it
- not v_sq_colin_yes and not v_sq_colin_no and not zadok_gone():
    -> favour_ask
- v_sq_colin_yes and not favour_done():
    -> not_done
}
-> give

// Zadok not sent home: he takes the thing without it, and then there is nothing for the player. A chat reopened here
// says the nudge again while it is true, and goes back to the hub once Zadok has gone.
=== not_done ===
{favour_done(): -> hub}
Colin Thwaite: Zadok's still in the kitchen. Tell him first, then I'll have it.
+ [Zadok's staying put. Take it anyway. #kind:say]
    // A chat closed on this choice can reopen after the deed, which must not become a no.
    {not favour_done():
        ~ v_sq_colin_yes = false
        ~ v_sq_colin_no = true
    }
    -> give
+ [Not yet. #kind:say]
    -> hub.topics

// One tap: the engine's hand-over popup is the only warning. The #quest tag stays on the spoken reaction line.
// His gift and then the thanks, the same whatever his role (picks, or his flask for a role with picks); then any
// reveal, or his innocent words (and, with Zadok sent home, his fetching him back). "kept" means he wasn't handed it.
=== give ===
Colin Thwaite: Is that the one? Well, I never. #quest:v_colin
{
- pq_v_colin_handed:
    -> handed_over
- pq_v_colin_refused == "kept":
    Colin Thwaite: Suit yourself.
- else:
    -> refused
}
-> hub.topics

=== quest_thanks ===
{
- pq_v_colin_wants == "int_bottles": Colin Thwaite: Ship in a bottle; ta.
- pq_v_colin_wants == "int_lighthouses": Colin Thwaite: Lighthouse model; much obliged.
- pq_v_colin_wants == "int_charts": Colin Thwaite: Chart of the bay; right, ta for that.
- pq_v_colin_wants == "int_finds": Colin Thwaite: That seabed pot; aye, cheers.
- pq_v_colin_wants == "int_diving": Colin Thwaite: Helmet; heavy old thing, thanks.
- pq_v_colin_wants == "key_bells": Colin Thwaite: You found the chapel bell. I owe you one.
- pq_v_colin_wants == "key_towns": Colin Thwaite: Village map; good, ta.
- pq_v_colin_wants == "int_songs": Colin Thwaite: Concertina; right, I'm obliged.
- else: Colin Thwaite: Ta.
}
->->

// After the hand-in, and again on the next talk if the chat was cut: the gift first, then what it was for.
=== handed_over ===
~ back = 0
{favour_done() and not colin_reward_got:
    -> colin_gift ->
}
{not colin_thanked:
    ~ colin_thanked = true
    -> quest_thanks ->
}
{ pq_v_colin_revealed:
    -> quest_speech ->
    ~ colin_told = true
    Narrator: Colin has what he came for. It's too late to stop him now.
- else:
    { not favour_done():
        ~ colin_told = true
    }
    Colin Thwaite: This goes locked in the van.
    { favour_done():
        ~ v_sq_colin_fixed = true
        ~ colin_told = true
        // After the squall or the last bell he isn't put back in the kitchen.
        { zadok_gone():
            Colin Thwaite: And I went after Zadok. I shouldn't have sent him out in that. He's in the back room, drying off.
        - else:
            Colin Thwaite: And I went after Zadok. I shouldn't have sent him out in that. He's back by the kitchen window, drying off.
        }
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
Colin Thwaite: Here, I never gave you anything for finding that.
-> hub.topics

// "accused": a fight was started with him, so the server takes nothing more. Anything else can be tried again.
=== refused ===
{pq_v_colin_refused == "accused": -> keep_it}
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

// His speech after a hand-in that reveals him, about the favour the player did or refused (favours, LINES_eh02 4).
// Proud. Zadok sent home by the player: cult_2. Refused: cult_2_no first. Sent by the storm, or never asked: neither.
=== quest_speech ===
{v_sq_colin_no and not zadok_gone():
    Colin Thwaite: You wouldn't send Zadok home. So he'll sit at his window and watch the boat go out, and he can't stop it.
}
{v_sq_colin_no and zadok_gone():
    Colin Thwaite: You wouldn't send Zadok home. He's gone home anyway, and nobody's watching the slipway now.
}
{not v_sq_colin_no and not v_sq_colin_done and zadok_gone():
    Colin Thwaite: Zadok's gone home. Nobody's watching the slipway now.
}
Colin Thwaite: This rides in my bow tonight. They'll walk out behind it, all the way to the reef.
{v_sq_colin_done:
    Colin Thwaite: Zadok's home in bed, and that was you. Nobody's watching the slipway but me.
}
Colin Thwaite: You'll hear the oars from your window. That'll be me.
->->
