// eh02 Low Season: Rhys Morgan, photographer. Lounge; room 16. His phone is on charge in the lounge.
// His lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Topic clues: opener and story mark, written by the server
VAR tc_open_v_rhys = false
VAR tc_mark_v_rhys = false

// Relic quest: the clue id he asks for (set by #quest_ask:v_rhys).
// The engine sets pq_v_rhys_ready while the player holds the relic he asked for.
VAR pq_v_rhys_wants = ""
VAR pq_v_rhys_ready = false

// Quest and fight state, written by the server and deduction-runtime.js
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
// His favour (scenario globals, so a reload keeps them): asked, yes or no, done (fire door unbarred and wedged),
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

// The relic he asked for, by its plain name.
=== function relic_name() ===
{
- pq_v_rhys_wants == "int_bottles": ~ return "ship in a bottle"
- pq_v_rhys_wants == "int_lighthouses": ~ return "lighthouse model"
- pq_v_rhys_wants == "int_charts": ~ return "chart of the bay"
- pq_v_rhys_wants == "int_finds": ~ return "seabed pot"
- pq_v_rhys_wants == "int_diving": ~ return "diving helmet"
- pq_v_rhys_wants == "key_bells": ~ return "chapel bell"
- pq_v_rhys_wants == "key_towns": ~ return "drowned village map"
- pq_v_rhys_wants == "int_songs": ~ return "concertina"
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
Rhys Morgan: And that's my phone on charge by the window. Leave it be, would you? It's got my whole week on it.
-> hub.checks(false)

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
// A reopen opens with one line that is true now; returns inside a talk come in by hub.checks(false), with no line.
=== hub ===
-> checks(true)

= checks(reopened)
{pq_v_rhys_beaten or pq_v_rhys_wronged: -> after_fight}
{speech_owed(): -> handed_over}
{pq_v_rhys_revealed: -> found_out}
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
    Rhys Morgan: I felt that draught. You've done it, then. Have you got what I asked for?
// Keepsake held and the door still barred: the hand-in choice says the nudge, so the status does not.
- pq_v_rhys_ready:
    Rhys Morgan: Is that what I asked for? You found it!
- v_sq_rhys_yes and not v_sq_rhys_done:
    Rhys Morgan: That fire door's still barred, mind. Third landing, right at the end.
- pq_v_rhys_wants != "":
    Rhys Morgan: Any joy finding it?
- else:
    Rhys Morgan: {&Back again; grab a chair, they're all free.|Hiya again.|Go on, what's up?}
}
->->

// Ask about first, then the relic slot (ask, then hand-in once held, then gone), the story mark,
// his once-only choice, the exit.
= topics
+ [Ask about... #kind:ask #ask_about]
    -> hub.checks(false)
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_rhys_handed and v_sq_rhys_done and not rhys_reward_got} [You mentioned something for me? #kind:ask]
    -> rhys_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to him, so none of the asking or handing shows.
+ {pq_v_rhys_wants == "" and not pq_v_rhys_handed and not pq_v_rhys_lost} [Anything I can find for you? #kind:help]
    -> relic_ask
+ {pq_v_rhys_wants != "" and not pq_v_rhys_handed and not pq_v_rhys_ready and not pq_v_rhys_lost} [Where should I look for it? #kind:ask]
    -> relic_where ->
    -> hub.topics
// His favour, after the relic ask and before the hand-in. Once the relic is held the hand-in choice asks it instead.
+ {pq_v_rhys_wants != "" and not pq_v_rhys_handed and not pq_v_rhys_ready and not v_sq_rhys_yes and not v_sq_rhys_no and not pq_v_rhys_lost} [Need a hand with anything? #kind:help]
    -> favour_ask
// A no can be taken back until the hand-in.
+ {v_sq_rhys_no and not v_sq_rhys_yes and not pq_v_rhys_handed and not pq_v_rhys_lost} [I'll unbar the fire door and wedge it for you. #kind:say]
    ~ v_sq_rhys_yes = true
    ~ v_sq_rhys_no = false
    Rhys Morgan: Legend. Third landing, right at the end. Mind the rain. #unlock_task:v_favour_rhys
    -> hub.checks(false)
+ {pq_v_rhys_wants != "" and not pq_v_rhys_handed and pq_v_rhys_ready and not pq_v_rhys_lost} [I found your {relic_name()}. #kind:show]
    -> hand_in
* [{tc_mark_v_rhys: About the photos of the locks|About something you found} #kind:show #needs:tc_mark_v_rhys]
    -> mark_talk
* [What are you taking pictures of, out here? #kind:ask]
    -> job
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
-> hub.checks(false)

// The story mark (physical recon). True whatever his role.
=== mark_talk ===
Rhys Morgan: Old brass locks photograph beautifully, so I shoot every one I see.
-> hub.checks(false)

// The relic request: one line per clue id he can be dealt. #quest_ask:v_rhys waits for the server.
=== relic_ask ===
Rhys Morgan: Now you mention it. #quest_ask:v_rhys
{
- pq_v_rhys_wants == "int_bottles": Rhys Morgan: There's a ship in a bottle around here somewhere, I think, and I'd quite like it.
- pq_v_rhys_wants == "int_lighthouses": Rhys Morgan: Someone said there's an old lighthouse model in the hotel, and honestly, I'd love it.
- pq_v_rhys_wants == "int_charts": Rhys Morgan: Any chance you could find me the old chart of the bay?
- pq_v_rhys_wants == "int_finds": Rhys Morgan: I heard there's a clay pot off the seabed knocking about, and I'm sort of desperate for it.
- pq_v_rhys_wants == "int_diving": Rhys Morgan: If you spot an old brass diving helmet, could you grab it for me?
- pq_v_rhys_wants == "key_bells": Rhys Morgan: There's meant to be an old chapel bell from the bay here, and I'd really like it, yeah.
- pq_v_rhys_wants == "key_towns": Rhys Morgan: I'd quite like that map of the drowned village, if it turns up.
- pq_v_rhys_wants == "int_songs": Rhys Morgan: Weird one, but if you see an old concertina, I'd take it off your hands.
- else: Rhys Morgan: Can't think of anything just now; ask me later.
}
// Already in the bag: he says so, not where he last saw it.
{pq_v_rhys_ready:
    Rhys Morgan: Hang on, you've already got it on you!
- else:
    -> relic_where ->
}
-> hub.checks(false)

// His favour: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask skips straight to the risk. The same words whoever is dealt.
=== favour_ask ===
{not v_sq_rhys_asked:
    ~ v_sq_rhys_asked = true
    Rhys Morgan: When you find it, I want a shot of it in the back-stairs fire doorway, with the storm behind it.
    Rhys Morgan: Lift the bar on that door and wedge it open for me, then bring it to me. Two minutes, tops.
    Rhys Morgan: Do that for me and I'll give you 1,400 Mythos tokens for your trouble.
}
If Rhys is one of them, I've opened the back stairs to whatever comes up off the shingle, and that door's meant to stay barred in a storm. #speaker:player
+ [I'll unbar the fire door and wedge it for you. #kind:say]
    ~ v_sq_rhys_yes = true
    Rhys Morgan: Legend. Third landing, right at the end. Mind the rain. #unlock_task:v_favour_rhys
+ [No. That door stays barred in this weather. #kind:say]
    ~ v_sq_rhys_no = true
    Rhys Morgan: Fair enough. Bring it down anyway if it turns up.
- -> hub.checks(false)

// The hand-in choice: his favour first if it was never answered, a nudge if the door is still barred, else the hand-in.
=== hand_in ===
{
- pq_v_rhys_lost:
    -> keep_it
- not v_sq_rhys_yes and not v_sq_rhys_no:
    -> favour_ask
- v_sq_rhys_yes and not v_sq_rhys_done:
    -> not_done
}
-> quest_give

// The door not wedged: he takes the thing without it, and then there is nothing for the player. A chat reopened
// here says the nudge again while it is true, and goes back to the hub once the door is wedged.
=== not_done ===
{v_sq_rhys_done: -> hub}
Rhys Morgan: That door's still barred, mind. Wedge it first, then I'll get the shot.
+ [I'm not doing that door. Take it anyway. #kind:say]
    // A chat closed on this choice can reopen after the deed, which must not become a no.
    {not v_sq_rhys_done:
        ~ v_sq_rhys_yes = false
        ~ v_sq_rhys_no = true
    }
    -> quest_give
+ [Not yet. #kind:say]
    -> hub.checks(false)

// One tap: the engine's hand-over popup is the only warning. The #quest tag stays on the spoken reaction line.
// The tool and then the thanks, the same whatever his role; a reveal follows, or his innocent words (and, if the
// door still stands open, his barring it again). "kept" means he wasn't handed it.
=== quest_give ===
Rhys Morgan: No way, is that it? #quest:v_rhys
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
    -> quest_thanks ->
}
{pq_v_rhys_revealed: -> quest_revealed}
{not v_sq_rhys_open:
    ~ rhys_told = true
}
{v_sq_rhys_done:
    Rhys Morgan: Got my shot. This goes zipped in my camera bag, where nobody else can get at it.
- else:
    Rhys Morgan: No photo, then. This goes zipped in my camera bag, where nobody else can get at it.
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
Narrator: That didn't go through. Try again in a moment.
-> hub.checks(false)

=== keep_it ===
Rhys Morgan: After that? Keep it. I'm done doing deals with you.
-> hub.checks(false)

=== quest_thanks ===
{
- pq_v_rhys_wants == "int_bottles": Rhys Morgan: Oh, nice, the ship in a bottle, cheers.
- pq_v_rhys_wants == "int_lighthouses": Rhys Morgan: Ha, the lighthouse model, that's brilliant, ta.
- pq_v_rhys_wants == "int_charts": Rhys Morgan: Oh, the chart of the bay, yeah, that's the one, cheers.
- pq_v_rhys_wants == "int_finds": Rhys Morgan: No way, the seabed pot, amazing.
- pq_v_rhys_wants == "int_diving": Rhys Morgan: The diving helmet, wow, cheers for lugging that.
- pq_v_rhys_wants == "key_bells": Rhys Morgan: Oh, you found the chapel bell, that's really good of you.
- pq_v_rhys_wants == "key_towns": Rhys Morgan: The drowned village map, nice one, thanks.
- pq_v_rhys_wants == "int_songs": Rhys Morgan: Ha, the concertina, brilliant, cheers.
- else: Rhys Morgan: Cheers, that's brilliant.
}
->->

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
Rhys Morgan: Oh, I meant to give you something for finding it.
-> hub.topics

// Where the thing he asked for was last seen (the relics never move).
=== relic_where ===
{
- pq_v_rhys_wants == "key_bells" or pq_v_rhys_wants == "key_towns": Rhys Morgan: Try the lobby. That's where I last saw it.
- pq_v_rhys_wants == "int_charts" or pq_v_rhys_wants == "int_finds": Rhys Morgan: Try the lounge. That's where I last saw it.
- pq_v_rhys_wants == "int_lighthouses" or pq_v_rhys_wants == "int_diving": Rhys Morgan: Try the laundry. That's where I last saw it.
- pq_v_rhys_wants == "int_bottles" or pq_v_rhys_wants == "int_songs": Rhys Morgan: Try the back office. That's where I last saw it.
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

// His speech after a hand-in that reveals him, about the favour the player did or refused (favours, LINES_eh02 2).
=== quest_speech ===
{v_sq_rhys_no:
    Rhys Morgan: You wouldn't do the door. No bother, I'll lift that bar myself at two. #delivery: cheerful
    Rhys Morgan: They come up off the shingle at two, and I'll be at the top of the stairs to let them in.
- else:
    Rhys Morgan: Lovely light on it in that doorway. Set in an open door, it tells them the way in is theirs. #delivery: cheerful
    Rhys Morgan: They come up off the shingle at two, and the back stairs are open for them. You saw to that.
}
Rhys Morgan: I'd stay in your room tonight.
->->
