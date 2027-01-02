// Aaliyah Brooks: the Skerry's engineer, by the Orme's engine-room door. Quick, practical, dry; says "Ta".
// Same words whoever is dealt.
// Quest: bring her the spare start key from the captain's cabin. Favour: reset the engine fuse.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the 08:40 look-alike email she answered (written by the server)
VAR tc_mark_brooks = false

// Server and engine globals
VAR pq_brooks_taken = false
VAR pq_brooks_handed = false
VAR pq_brooks_revealed = false
VAR pq_brooks_seen = false
VAR pq_brooks_helped = false
VAR pq_brooks_lost = false
VAR pq_brooks_beaten = false
VAR pq_brooks_wronged = false
VAR pq_brooks_early = false
VAR pq_brooks_refused = ""
VAR fav_brooks_taken = false
VAR fav_brooks_done = false
VAR fav_brooks_refused = ""

// Story state
VAR brooks_met = false
VAR brooks_job_heard = false
VAR brooks_beaten_seen = false
VAR brooks_wronged_seen = false
VAR brooks_found_seen = false

VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR brooks_lost_seen = false
VAR pq_finale = false
// A chat closed mid-thanks keeps the thank-you: a hub choice stays until it is taken.
VAR brooks_reward_told = false
VAR brooks_gift_taken = false
// Set with the last line of the hand-in speech; until then the next talk plays the rest once.
VAR brooks_told = false
// The quest: key_yes is the player's yes, doing_no their no, key_found is set when the spare key is picked up.
VAR brooks_key_yes = false
VAR brooks_key_found = false
VAR brooks_doing_no = false
// The favour: set by the fuse box in the engine room, whoever resets it.
VAR brooks_doing_done = false
// The Examiner already holds a PIN cracker, so gets the sandwich instead.
VAR r_role_examiner = false
// Con and rapport (CONTRACT s12): server-written, true only while on offer and not yet used.
VAR con_brooks = false
VAR rap_brooks = false
// Set with each once-only exchange, so the next optional choice takes its place.
VAR brooks_rapport_said = false
VAR brooks_con_said = false

=== function brooks_done() ===
~ return pq_brooks_beaten or pq_brooks_wronged or pq_brooks_revealed

// Optional choices, shown one at a time in this order so the hub stays at six: rapport, job, con (so nobody needs the
// con to hear the backstory).
=== function rapport_up() ===
~ return rap_brooks and not brooks_rapport_said and not brooks_done() and not pq_brooks_lost and not pq_finale

=== function con_up() ===
~ return con_brooks and not brooks_con_said and not brooks_done() and not pq_brooks_lost and not pq_finale

// The quest is on offer: not settled, not fought, not handed, and the finale not started.
=== function quest_open() ===
~ return not brooks_done() and not pq_brooks_lost and not pq_finale and not pq_brooks_handed

=== function favour_open() ===
~ return not pq_brooks_beaten and not pq_brooks_wronged and not pq_brooks_revealed and not pq_brooks_lost and not pq_finale and not fav_brooks_done

=== start ===
{ brooks_met or brooks_done(): -> hub }
~ brooks_met = true
{ pq_brooks_lost: -> hub }
Aaliyah Brooks: Aaliyah. I was the Skerry's engineer. Now I'm minding the Orme's engine, and the stove.
-> hub.topics

=== hub ===
{ pq_brooks_beaten and not brooks_beaten_seen: -> after_beaten }
{ pq_brooks_wronged and not brooks_wronged_seen: -> after_wronged }
// A hand-in speech closed before its last line: the rest plays once on the next talk.
{ pq_brooks_handed and not brooks_told and not pq_brooks_beaten and not pq_brooks_wronged: -> speech }
// Topics return to hub.topics, so this top runs once per visit and always says one line: a reopened talk never
// shows the last answer again. Done or fought: one cold line, never a return line.
{
- brooks_done():
    ~ back = 0
    {
    - pq_brooks_beaten:
        Aaliyah Brooks: I've said my piece. Enjoy your engine.
    - pq_brooks_wronged:
        Aaliyah Brooks: Not now. Not ever, really.
    - else:
        Aaliyah Brooks: I'm done here. Ask someone else.
    }
- pq_brooks_lost and not brooks_lost_seen:
    ~ back = 0
    ~ brooks_lost_seen = true
    Aaliyah Brooks: You went for me. I'm not taking anything off you now.
- pq_brooks_lost:
    ~ back = 0
    Aaliyah Brooks: What d'you want?
- back == 1:
    ~ back = 2
- else:
    ~ back = 0
    Aaliyah Brooks: {&You again. What is it this time?|Mind the stove. What's up?|Still got that engine to mind. Go on, then.}
}
-> topics

// Six at most: Ask about, the quest, the favour, the story mark (greyed until found), one optional choice (once each:
// rapport, job, then con), the exit.
= topics
+ {not brooks_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_brooks_handed and not brooks_gift_taken and not pq_brooks_beaten and not pq_brooks_wronged} [Weren't you giving me something? #kind:help]
    -> brooks_gift ->
    -> topics
+ {quest_open() and not brooks_key_yes} [Got a job that needs doing? #kind:quest] -> ask_quest
+ {quest_open() and brooks_key_yes and brooks_key_found} [I've got your spare start key. #kind:quest] -> hand_in
+ {quest_open() and brooks_key_yes and not brooks_key_found} [Where's that spare key again? #kind:ask]
    Aaliyah Brooks: Captain's cabin. It's on a float tag.
    -> topics
+ {favour_open() and not fav_brooks_taken} [Can I do you a favour? #kind:favour] -> ask_favour
+ {favour_open() and fav_brooks_taken and brooks_doing_done} [Your engine fuse is reset. #kind:favour] -> give_favour
+ {not brooks_done()} [{tc_mark_brooks: About the 08:40 email|About something you found} #kind:show #needs:tc_mark_brooks] -> mark_talk
* {not brooks_done() and not brooks_job_heard and not rapport_up()} [What's wrong with the engine? #kind:ask] -> job
* {con_up() and not rapport_up() and brooks_job_heard} [Pilar on the Skerry says you're the best engineer she's worked with. #kind:con] -> say_con
* {rapport_up()} [Saw your post. If that fuel filter's not on the list, I'll swim home with you. #kind:rapport] -> say_rapport
+ [I'll leave you to it. #kind:leave]
    {
    - brooks_done():
        Aaliyah Brooks: Off you go. #exit_conversation
        -> hub.topics
    - pq_brooks_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Aaliyah Brooks: Ta. Shout if anything starts smoking. #exit_conversation
        -> hub
    }

=== job ===
~ brooks_job_heard = true
Aaliyah Brooks: Seven people asked me for that login. I complained twice. Nobody listens to the engineer.
Aaliyah Brooks: The Wi-Fi's fine, I'm never off it.
-> hub.topics

// Con (CONTRACT s12): a light bluff, a friend in common (Pilar, off the Skerry). Same words whatever her role; it
// wins her over and tells nothing. Never repeats her good moment (the look-alike email).
=== say_con ===
~ brooks_con_said = true
Aaliyah Brooks: Pilar said that? She's soft on me, always was. #moment:brooks_con
Aaliyah Brooks: Ta, though. You're all right, you.
-> hub.topics

// Rapport (CONTRACT s12): common ground from her crew-page post about the spares list. Same words whatever her role.
=== say_rapport ===
~ brooks_rapport_said = true
Aaliyah Brooks: Ha! Get your trunks ready, then. #moment:brooks_rapport
Aaliyah Brooks: Good to know someone's paying attention.
-> hub.topics

// The story mark (phishing). True whatever her role. Blaming the sender goes down well; rubbing it in does not.
=== mark_talk ===
Aaliyah Brooks: The email. Right.
+ [It came from a look-alike charter address, and you answered it. #kind:show]
    Aaliyah Brooks: It had the charter's logo and their sign-off. I answer my email. That's my job. #moment:brooks_lapse
+ [One letter off in the address. That check you ran was someone else's. #kind:say]
    Aaliyah Brooks: Brilliant. Next time I ring the charter before I hit send. #moment:brooks_moment
- -> hub.topics

// The quest: what she wants, what it pays, then the answer. Same words whoever is dealt.
=== ask_quest ===
Aaliyah Brooks: The spare start key's in the captain's cabin. Bring it to me, would you?
Aaliyah Brooks: I'll have my hands in that engine, and I don't want anyone turning it over.
Aaliyah Brooks: You'd get my PIN cracker. Got one already? Then you can have my sandwich.
If Aaliyah's one of them, that key goes with her and this ship never starts. #speaker:player
+ [I'll fetch it. #kind:quest]
    #set_global:brooks_key_yes:true
    #set_global:brooks_doing_no:false
    #set_global:pq_brooks_taken:true
    ~ brooks_key_yes = true
    ~ brooks_doing_no = false
    ~ pq_brooks_taken = true
    Aaliyah Brooks: Ta. Float tag, can't miss it. #unlock_task:r_quest_brooks
    -> hub.topics
+ [Not yet. #kind:say]
    #set_global:brooks_doing_no:true
    ~ brooks_doing_no = true
    Aaliyah Brooks: Fair enough. Offer stands.
    -> hub.topics

// The favour: optional, the same for everybody. The fuse may already be reset.
=== ask_favour ===
Aaliyah Brooks: #favour_ask:brooks
{ brooks_doing_done:
    Aaliyah Brooks: The power's back, so you've reset my fuse already.
    -> give_favour
}
Aaliyah Brooks: The engine fuse has tripped and I can't leave this stove. Reset it and the engine room first aid kit's yours.
Aaliyah Brooks: The box is at the far end of the engine room. The captain's card is in the lifejacket locker, on the open deck.
+ [I'll reset it for you. #kind:favour]
    Aaliyah Brooks: Ta. It's the box with the green light. #unlock_task:r_favour_brooks
    -> hub.topics
+ [Not right now. #kind:say]
    Aaliyah Brooks: No bother.
    -> hub.topics

=== give_favour ===
Aaliyah Brooks: Let's have a look. #favour:brooks
{
- fav_brooks_done:
    Aaliyah Brooks: Oh, that's a real help. Thank you. Here, the first aid kit. #unlock_task:r_favour_brooks #complete_task:r_favour_brooks
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-over. The engine's popup is the only warning. The gift is the same whatever the role.
=== hand_in ===
Aaliyah Brooks: Let's have a look. #quest:brooks
{
- pq_brooks_refused == "finale":
    Aaliyah Brooks: Bit late, the muster's gone.
- pq_brooks_refused == "accused":
    Aaliyah Brooks: You went for me. Keep it.
- pq_brooks_handed:
    -> speech
- pq_brooks_refused == "kept":
    Aaliyah Brooks: Keeping it? Fine. Show me again if you change your mind.
- else:
    Narrator: The hand-over didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the gift first, then the rest. Each mark is set with the line it belongs to, so a chat closed
// part way through plays the rest once on the next talk (hub top), with no second thank-you or gift.
=== speech ===
{ not brooks_gift_taken:
    -> brooks_gift ->
}
{ not brooks_reward_told:
    ~ brooks_reward_told = true
    Aaliyah Brooks: That's the one. Cheers.
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_brooks_helped:
    Aaliyah Brooks: You fetched the last key I didn't have. This boat isn't leaving the basin now.
    ~ brooks_told = true
    Aaliyah Brooks: That's my job done. I'm off up the steps. #set_global:pq_brooks_seen:true
- else:
    ~ brooks_told = true
    Aaliyah Brooks: Now nobody can start her while my arm's in the works. Thanks for that.
}
-> hub.topics

// Quest gift: her PIN cracker, or the sandwich for the Examiner, who already holds a cracker.
// The "given" mark comes straight before the give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== brooks_gift ===
~ brooks_gift_taken = true
{ r_role_examiner:
    Aaliyah Brooks: You've a PIN cracker already, so have my sandwich. #give_item:brooks_sandwich:brooks_sandwich #unlock_task:r_quest_brooks #complete_task:r_quest_brooks
- else:
    Aaliyah Brooks: Here, my PIN cracker. Keep it. #give_item:pin-cracker:brooks_pin_cracker #unlock_task:r_quest_brooks #complete_task:r_quest_brooks
}
->->

// A reload with the speech still pending: the scenario's quest_reveal mapping opens the chat here.
=== reveal_replay ===
{ pq_brooks_seen:
    #exit_conversation
    -> END
}
-> speech

=== after_beaten ===
~ brooks_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ brooks_wronged_seen = true
Aaliyah Brooks: Seven people had that login, and you picked me.
Aaliyah Brooks: When the engine plays up, don't come asking.
->->

// Opened 3 s after she is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_brooks_beaten and not brooks_beaten_seen:
    ~ brooks_beaten_seen = true
    -> caught_speech ->
- pq_brooks_wronged and not brooks_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Aaliyah is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// Her speech once she is put down as one of them (LORE_LINES_EH04 4.2).
=== caught_speech ===
Aaliyah Brooks: Fine. I was going to trip your engine by hand the moment you needed it.
Aaliyah Brooks: Do what you like with me. I still want this ship dead in the water.
->->
