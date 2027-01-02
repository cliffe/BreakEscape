// eh02 Low Season: Rhys Morgan, photographer. Lounge; room 16. His phone is on charge in the lounge.
// His lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Topic clues: opener and story mark, written by the server
VAR tc_open_v_rhys = false
VAR tc_mark_v_rhys = false

// His favour (a keepsake), written by the server: #favour_ask:v_rhys sets taken and wants (the clue id);
// ready while the player holds it; done after #favour:v_rhys. The ink only reads these.
VAR fav_v_rhys_taken = false
VAR fav_v_rhys_wants = ""
VAR fav_v_rhys_ready = false
VAR fav_v_rhys_done = false
VAR fav_v_rhys_refused = ""
VAR inf_v_rhys = 1
// Con and rapport (server-written, true only while on offer and not yet used).
VAR con_v_rhys = false
VAR rap_v_rhys = false
// His good moment has happened (set beside its #moment tag).
VAR moment_done = false

// Quest and fight state, written by the server and deduction-runtime.js
VAR pq_v_rhys_taken = false
VAR pq_v_rhys_handed = false
VAR pq_v_rhys_revealed = false
VAR pq_v_rhys_seen = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_rhys_lost = false
VAR pq_v_rhys_refused = ""

// His own story state
VAR rhys_met = false
VAR rhys_speech_done = false
VAR rhys_caught_done = false
VAR rhys_found_done = false
VAR rhys_reward_got = false
// The lead line for a gift still owed (reward_again) has been said; the choice for it stays in topics until taken.
VAR rhys_reward_told = false
VAR rhys_lost_seen =false
// The hand-in speech: thanked is set with the thanks, told with its last line. Until told, the next talk brings the
// rest back.
VAR rhys_thanked = false
VAR rhys_told = false
// His favour's thanks has been said (it ticks the favour's task).
VAR rhys_fav_ticked = false
// His quest (scenario globals, so a reload keeps them): asked, yes or no, done (fire door unbarred and wedged),
// put right (barred again after the hand-in), open (the door stands wedged right now). The bar object on the
// back stairs sets done, open and fixed. His payment is the Mythos tokens.
VAR v_sq_rhys_asked = false
VAR v_sq_rhys_yes = false
VAR v_sq_rhys_no = false
VAR v_sq_rhys_done = false
VAR v_sq_rhys_fixed = false
VAR v_sq_rhys_open = false
VAR v_favour_mythos = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0

// The other four, for his one line after anyone is knocked out (v_rhys_saw_ko) and to drop rumours about anyone down
VAR v_rhys_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_colin_beaten or pq_v_colin_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

// The keepsake he asked for, by its plain name.
=== function relic_name() ===
{
- fav_v_rhys_wants == "int_bottles": ~ return "ship in a bottle"
- fav_v_rhys_wants == "int_lighthouses": ~ return "lighthouse model"
- fav_v_rhys_wants == "int_charts": ~ return "chart of the bay"
- fav_v_rhys_wants == "int_finds": ~ return "seabed pot"
- fav_v_rhys_wants == "int_diving": ~ return "diving helmet"
- fav_v_rhys_wants == "key_bells": ~ return "chapel bell"
- fav_v_rhys_wants == "key_towns": ~ return "drowned village map"
- fav_v_rhys_wants == "int_songs": ~ return "concertina"
}
~ return "keepsake"

// A hand-in speech still to finish. A save from before the told mark counts as told if its speech had run. The door
// flag counts only with the tokens had (or none due), so an owed gift is never skipped.
=== function speech_owed() ===
{pq_v_rhys_handed and (rhys_speech_done or rhys_found_done or (v_sq_rhys_fixed and (rhys_reward_got or not v_sq_rhys_done))):
    ~ rhys_told = true
}
~ return pq_v_rhys_handed and not rhys_told

=== start ===
{pq_v_rhys_beaten or pq_v_rhys_wronged: -> after_fight}
{speech_owed(): -> handed_over}
{pq_v_rhys_revealed: -> found_out}
{pq_v_rhys_lost and not rhys_lost_seen: -> hub}
{not rhys_met: -> first_meeting}
// The hub says the opening line (a reload starts here).
-> hub

=== first_meeting ===
~ rhys_met = true
Rhys Morgan: Hiya. Rhys. Don't mind the mess, I've had the whole camera bag out on the table. #delivery: quick, friendly
Rhys Morgan: And that's my phone on charge by the lounge window. Leave it be, would you? It's got my whole week on it.
-> hub.checks(false)

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
// A reopen opens with one line that is true now; returns inside a talk come in by hub.checks(false), with no line.
=== hub ===
-> checks(true)

= checks(reopened)
{pq_v_rhys_beaten or pq_v_rhys_wronged: -> after_fight}
{speech_owed(): -> handed_over}
{pq_v_rhys_revealed: -> found_out}
{fav_v_rhys_done and not rhys_fav_ticked: -> favour_thanks}
{pq_v_rhys_lost and not rhys_lost_seen: -> after_lost}
{pq_v_rhys_handed and v_sq_rhys_done and not rhys_reward_got and not rhys_reward_told: -> reward_again}
{not v_rhys_saw_ko and others_down() and not pq_v_rhys_beaten and not pq_v_rhys_wronged and not pq_v_rhys_revealed: -> saw_ko}
// Return line after a goodbye or a reopen.
{
- back == 1:
    ~ back = 2
- back == 2 or reopened:
    ~ back = 0
    -> status ->
}
-> topics

// One line that is true now. Plain once he has beaten the player.
= status
{
- pq_v_rhys_lost:
    Rhys Morgan: Keep back, mind. What's up?
- pq_v_rhys_handed:
    Rhys Morgan: {&Hiya again.|Alright? Grab a seat.|Go on, what's up?}
// Wedged for him and not yet handed in: he has noticed.
- v_sq_rhys_yes and v_sq_rhys_open:
    Rhys Morgan: I felt that draught. You've done it, then.
- fav_v_rhys_ready and not fav_v_rhys_done:
    Rhys Morgan: Is that what I asked for? You found it!
- v_sq_rhys_yes and not v_sq_rhys_done:
    Rhys Morgan: That fire door's still barred, mind. Third landing, right at the end.
- fav_v_rhys_taken and not fav_v_rhys_done:
    Rhys Morgan: Any joy finding it?
- else:
    Rhys Morgan: {&Back again? Pull up a chair.|Hiya again.|Go on, what's up?}
}
->->

// Ask about first, then his quest (ask, then hand-in once done), his favour (ask, then hand-in once held), the
// story mark, his once-only choice, the exit.
= topics
+ [Ask about... #kind:ask #ask_about]
    -> hub.checks(false)
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_rhys_handed and v_sq_rhys_done and not rhys_reward_got} [You mentioned something for me? #kind:ask]
    -> rhys_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to him, so none of the asking or handing shows. A no can be taken back.
+ {not v_sq_rhys_yes and not pq_v_rhys_handed and not pq_v_rhys_lost} [Need a hand with anything? #kind:quest]
    -> errand_ask
+ {v_sq_rhys_yes and v_sq_rhys_done and not pq_v_rhys_handed and not pq_v_rhys_lost} [The fire door's wedged open. #kind:quest]
    -> quest_give
+ {not fav_v_rhys_taken and not fav_v_rhys_done and not pq_v_rhys_lost} [Anything I can find for you? #kind:favour]
    -> favour_ask
+ {fav_v_rhys_taken and not fav_v_rhys_done and not fav_v_rhys_ready and not pq_v_rhys_lost} [Where should I look for it? #kind:ask]
    -> relic_where ->
    -> hub.topics
+ {fav_v_rhys_taken and not fav_v_rhys_done and fav_v_rhys_ready and not pq_v_rhys_lost} [I found your {relic_name()}. #kind:favour]
    -> favour_give
* [{tc_mark_v_rhys: About the photos of the locks|About something you found} #kind:show #needs:tc_mark_v_rhys]
    -> mark_talk
* [What are you taking pictures of, out here? #kind:ask]
    -> job
* {con_v_rhys} [My editor rates your harbour work. Said to look you up. #kind:con]
    -> rhys_con
* {rap_v_rhys} [Still chasing Coastline for that shot list? Shooting it all, then. #kind:rapport]
    -> rhys_rapport
+ [See you later. #kind:leave]
    ~ back = 2
    #exit_conversation
    Rhys Morgan: Ta-ra.
    -> hub

// His one line after the player accused him and lost the fight. The same whether he is one of them or not.
// The request stands after a lost fight.
=== after_lost ===
~ back = 0
~ rhys_met = true
~ rhys_lost_seen = true
Rhys Morgan: Easy, now. You've had one go at me already.
-> hub.checks(false)

=== job ===
Rhys Morgan: The ballroom; somebody wants to do weddings here, so I'm doing the brochure. #delivery: pleased with himself
+ [Can I see one? #kind:say]
    ~ moment_done = true
    Rhys Morgan: Yeah? Here, that's the chandelier at dusk. Nobody ever asks. #moment:v_rhys_moment
+ [Does anyone really pay for that? #kind:say]
    Rhys Morgan: They do, actually. Charming. #moment:v_rhys_lapse
+ [Sounds good. #kind:say]
    Rhys Morgan: Should be.
- -> hub.checks(false)

// Con: a light bluff, a name in common that flatters him. Always works; the same words whether he is a cultist or not.
=== rhys_con ===
Rhys Morgan: Did they? Ha, about time someone noticed. Go on, what do you need? #moment:v_rhys_con
-> hub.checks(false)

// Rapport: from his Harbour Life post about the brochure job and the missing shot list.
=== rhys_rapport ===
Rhys Morgan: You've been reading my feed? Ha. Shoot everything, sort it later, that's the job. #moment:v_rhys_rapport
-> hub.checks(false)

// The story mark (physical recon). True whatever his role.
=== mark_talk ===
Rhys Morgan: Old brass locks photograph beautifully, so I shoot every one I see.
-> hub.checks(false)

// His favour: one line per clue id he can be dealt. #favour_ask:v_rhys waits for the server.
=== favour_ask ===
Rhys Morgan: Now you mention it. #favour_ask:v_rhys
{
- fav_v_rhys_wants == "int_bottles": Rhys Morgan: There's a ship in a bottle around here somewhere, I think, and I'd quite like it.
- fav_v_rhys_wants == "int_lighthouses": Rhys Morgan: Someone said there's an old lighthouse model in the hotel, and honestly, I'd love it.
- fav_v_rhys_wants == "int_charts": Rhys Morgan: Any chance you could find me the old chart of the bay?
- fav_v_rhys_wants == "int_finds": Rhys Morgan: I heard there's a clay pot off the seabed knocking about, and I'm sort of desperate for it.
- fav_v_rhys_wants == "int_diving": Rhys Morgan: If you spot an old brass diving helmet, could you grab it for me?
- fav_v_rhys_wants == "key_bells": Rhys Morgan: There's meant to be an old chapel bell from the bay here, and I'd really like it, yeah.
- fav_v_rhys_wants == "key_towns": Rhys Morgan: I'd quite like that map of the drowned village, if it turns up.
- fav_v_rhys_wants == "int_songs": Rhys Morgan: Weird one, but if you see an old concertina, I'd take it off your hands.
- else: Rhys Morgan: Can't think of anything just now; ask me later.
}
{fav_v_rhys_wants == "": -> hub.checks(false)}
Rhys Morgan: I just want a few pictures of it. There's a mug of tea in it for you. #unlock_task:v_keepsake_rhys
// Already in the bag: he says so, not where he last saw it.
{fav_v_rhys_ready:
    Rhys Morgan: Hang on, you've already got it on you!
- else:
    -> relic_where ->
}
-> hub.checks(false)

// The keepsake handed over: the same thanks whoever is dealt. The tea comes from the server.
=== favour_give ===
Rhys Morgan: No way, is that it? #favour:v_rhys
{
- fav_v_rhys_done:
    -> favour_thanks
- fav_v_rhys_refused == "accused":
    -> keep_it
- else:
    -> quest_refused.try_again
}
-> hub.checks(false)

// The thanks ticks the favour's task, so a chat cut before it brings it back on the next talk.
=== favour_thanks ===
~ back = 0
~ rhys_fav_ticked = true
Rhys Morgan: Ha, brilliant, thank you. Here's your tea, still hot. #complete_task:v_keepsake_rhys
-> hub.checks(false)

// His quest: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask or a no skips straight to the risk. The same words whoever is dealt.
=== errand_ask ===
{not v_sq_rhys_asked:
    ~ v_sq_rhys_asked = true
    Rhys Morgan: Yeah, actually. I want a shot of the storm from the back-stairs fire doorway.
    Rhys Morgan: Lift the bar on that door and wedge it open for me. Two minutes, tops.
    Rhys Morgan: Do that and I'll give you 1,400 Mythos tokens for your trouble.
}
If Rhys is one of them, I've opened the back stairs to whatever comes up off the shingle, and that door's meant to stay barred in a storm. #speaker:player
+ [I'll unbar the fire door and wedge it for you. #kind:say]
    ~ v_sq_rhys_yes = true
    ~ v_sq_rhys_no = false
    ~ pq_v_rhys_taken = true
    Rhys Morgan: Legend. Third landing, right at the end. Mind the rain. #set_global:pq_v_rhys_taken:true #unlock_task:v_favour_rhys
+ [No. That door stays barred in this weather. #kind:say]
    ~ v_sq_rhys_no = true
    Rhys Morgan: Fair enough. Offer's there if you change your mind.
- -> hub.checks(false)

// One tap: the engine's hand-over popup is the only warning. The #quest tag stays on the spoken reaction line.
// The tool and then the thanks, the same whatever his role; a reveal follows, or his innocent words (and, if the
// door still stands open, his barring it again). "kept" means he wasn't handed it.
=== quest_give ===
Rhys Morgan: You've done it? #quest:v_rhys
{
- pq_v_rhys_handed:
    -> handed_over
- pq_v_rhys_refused == "kept":
    Rhys Morgan: Fair enough. You know where I am.
- else:
    -> quest_refused
}
-> hub.checks(false)

// After the hand-in, and again on the next talk if the chat was cut: the gift first, then what it was for.
=== handed_over ===
~ back = 0
{v_sq_rhys_done and not rhys_reward_got:
    -> rhys_gift ->
}
{not rhys_thanked:
    ~ rhys_thanked = true
    Rhys Morgan: Got my shot. Lightning right over the bay. Cheers for that.
}
{pq_v_rhys_revealed: -> quest_revealed}
{not v_sq_rhys_open:
    ~ rhys_told = true
}
{v_sq_rhys_open:
    ~ v_sq_rhys_fixed = true
    ~ v_sq_rhys_open = false
    ~ rhys_told = true
    Rhys Morgan: I've barred that fire door again on my way back. The stairs were running like a stream.
}
-> hub.checks(false)

// "accused": a fight was started with him, so the server takes nothing more. Anything else can be tried again.
=== quest_refused ===
{pq_v_rhys_refused == "accused": -> keep_it}
-> try_again

= try_again
Narrator: That didn't go through. Try again in a moment.
-> hub.checks(false)

=== keep_it ===
Rhys Morgan: After that? Keep it. I'm done doing deals with you.
-> hub.checks(false)

// The gift-given mark sits directly before the gift line: ink runs both in one step, so it is set only when the
// line and its tags are delivered, and a chat closed on the line does not give it twice.
// The tag matches the reward while v_favour_mythos is on (scenario.json.erb).
=== rhys_gift ===
~ rhys_reward_got = true
{v_sq_rhys_asked:
    Rhys Morgan: There you go: 1,400 Mythos tokens, like I said. #give_item:mythos_token1:v_reward_mythos #unlock_task:v_favour_rhys #complete_task:v_favour_rhys
- else:
    Rhys Morgan: There you go: 1,400 Mythos tokens. #give_item:mythos_token1:v_reward_mythos #unlock_task:v_favour_rhys #complete_task:v_favour_rhys
}
->->

// The thanks was cut (the chat closed while the server answered the hand-in): the lead line, once, on the next talk.
// The key itself is the choice in topics, which stays until it is taken.
=== reward_again ===
~ back = 0
~ rhys_reward_told = true
Rhys Morgan: Oh, I meant to pay you for that door.
-> hub.topics

// Where the thing he asked for was last seen (the keepsakes never move).
=== relic_where ===
{
- fav_v_rhys_wants == "key_bells" or fav_v_rhys_wants == "key_towns": Rhys Morgan: Try the lobby. That's where I last saw it.
- fav_v_rhys_wants == "int_charts" or fav_v_rhys_wants == "int_finds": Rhys Morgan: Try the lounge. That's where I last saw it.
- fav_v_rhys_wants == "int_lighthouses" or fav_v_rhys_wants == "int_diving": Rhys Morgan: Try the laundry. That's where I last saw it.
- fav_v_rhys_wants == "int_bottles" or fav_v_rhys_wants == "int_songs": Rhys Morgan: Try the back office. That's where I last saw it.
}
->->

=== quest_revealed ===
-> quest_speech ->
~ rhys_told = true
-> found_out_lines

=== found_out ===
{pq_v_rhys_seen or rhys_found_done:
    Rhys Morgan: No. We're done talking. #exit_conversation
    -> END
}
-> found_out_lines

=== found_out_lines ===
~ rhys_found_done = true
Narrator: Rhys has what he came for. It's too late to stop him now. #exit_conversation
-> END

// Opened by his own npc_ko mapping, 5 s after he goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{pq_v_rhys_beaten or pq_v_rhys_wronged: -> after_fight}
Narrator: Rhys is out cold. #exit_conversation
-> END

=== after_fight ===
{pq_v_rhys_beaten:
    {not rhys_caught_done:
        ~ rhys_caught_done = true
        -> caught_speech ->
    }
    Rhys Morgan: Hit me all you like. They'll find their own way in. #delivery: out of breath, grinning #exit_conversation
    -> END
}
Rhys Morgan: You hit me. For taking pictures of a ballroom. #delivery: stunned
Rhys Morgan: Don't come near me again. #exit_conversation
-> END

// His one line after another guest is knocked out. Names nobody; true whether he is one of them or not.
=== saw_ko ===
~ back = 0
Rhys Morgan: So guests get knocked out here now. I'll keep my back to the wall, thanks.
~ v_rhys_saw_ko = true
-> hub.checks(false)

// ROUGH_EH02 11.5: his speech once he is put down as a cultist (lore plan 6.2).
=== caught_speech ===
Rhys Morgan: Yes, all right. I was going to open the fire doors at two and let Father Dagon's people in.
->->

// His speech after a hand-in that reveals him, about the quest the player has just done.
=== quest_speech ===
Rhys Morgan: Lovely open door, that. They come up off the shingle at two, and you've let them in. #delivery: cheerful
Rhys Morgan: I'd stay in your room tonight.
->->
