// Conor Devlin: electrical officer, in the radio room. Cheeky, quick, says "Cheers".
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_conor_wants, set by #quest_ask:conor). Favour (FB3): he also asks the player to move
// the radio off the distress channel on the scanner PC (s_fav_conor_done). Only then does he give the prints kit
// (Examiner, Private Eye: his Wi-Fi test box, the same box as the Hacker's pocket rogue AP).

// Topic clues: story mark, written by the server
VAR tc_mark_conor = false

// Relic quest: the clue id he asks for. The engine sets pq_conor_ready while the player holds it.
VAR pq_conor_wants = ""
VAR pq_conor_ready = false
VAR pq_conor_handed = false
// Kits: these roles start with a print kit, so his thank-you is the Wi-Fi test box
VAR s_role_examiner = false
VAR s_role_private_eye = false
// Start screens: the Con Artist asks in the captain's name for his toolbox key.
VAR s_role_con_artist = false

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
// SB5: a chat closed mid-thanks keeps the thank-you. reward_told is set as the thanks shows; gift_taken just before the give line.
VAR conor_reward_told = false
VAR conor_gift_taken = false
// The after-gift part reached its last line.
VAR conor_told = false
// He has said he noticed the job was done.
VAR conor_noticed = false

// Favour (FB3): declared mission globals. agreed = said yes; refused = said no or changed their mind; done = the
// radio is off sixteen on the scanner PC; fixed = he put it back on sixteen at an innocent hand-in.
VAR s_fav_conor_agreed = false
VAR s_fav_conor_refused = false
VAR s_fav_conor_done = false
VAR s_fav_conor_fixed = false
// The keepsake was offered with the radio still on sixteen: he said so, and the give-up choice shows.
VAR conor_nudged = false

// He named a keepsake (never after "Nothing comes to mind. Ask me later.").
=== function conor_wants_known() ===
~ return pq_conor_wants == "key_bells" or pq_conor_wants == "key_towns" or pq_conor_wants == "int_diving" or pq_conor_wants == "int_finds" or pq_conor_wants == "int_songs" or pq_conor_wants == "int_bottles" or pq_conor_wants == "int_lighthouses" or pq_conor_wants == "int_charts"

// Asked, and neither yes nor no yet.
=== function conor_fav_undecided() ===
~ return conor_wants_known() and not s_fav_conor_agreed and not s_fav_conor_refused

=== function conor_done() ===
~ return pq_conor_beaten or pq_conor_wronged or pq_conor_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function conor_fought() ===
~ return pq_conor_lost or s_conor_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function conor_cold() ===
~ return conor_fought() or pq_conor_refused == "accused"

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function conor_relic_open() ===
~ return not conor_done() and not conor_fought() and not pq_finale and not pq_conor_handed

=== start ===
{ conor_met or conor_done(): -> hub }
~ conor_met = true
{ conor_fought(): -> hub }
Conor Devlin: Conor. Electrics, radios, and the Wi-Fi everyone moans about. Don't lean on anything that hums.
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
{ pq_conor_helped and not conor_found_seen: -> speech }
// A hand-in closed before its last line: the rest plays once on the next talk.
{ pq_conor_handed and not conor_told and not conor_found_seen and not s_fav_conor_fixed and not pq_conor_beaten and not pq_conor_wronged: -> speech }
{
- conor_done():
    {
    - pq_conor_beaten:
        Conor Devlin: Nothing more from me.
    - pq_conor_wronged:
        Conor Devlin: Don't. Just don't.
    - else:
        Conor Devlin: I'm off the clock, mate. Go on.
    }
- conor_fought() and not conor_lost_seen:
    ~ conor_lost_seen = true
    Conor Devlin: Not after that, mate. I'll sort myself out.
// Cold after the lost line: one cold line each visit, never a friendly one.
- conor_cold():
    Conor Devlin: Yeah?
// Set moved, keepsake still to come: said once, and on each return, so no old "go and do it" line is left last.
- s_fav_conor_done and conor_wants_known() and conor_relic_open() and (returning or not conor_noticed):
    ~ conor_noticed = true
    Conor Devlin: Saw the set's off sixteen, cheers. I'd still love what I asked you for.
- returning:
    Conor Devlin: {&All right?|How's it going?|What can I do you for?}
}
-> topics

// Short menu: Ask about, the relic slot (ask, then one hand-in per relic once held), the job, goodbye.
// Hand-in: one tap. The engine's popup is the only warning; #quest:conor sits on the spoken look line.
// The thanks and the tool are the same whatever his role; the reveal follows only if it gave him away.
= topics
+ {not conor_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the chat closed before the gift; it stays on offer until given (handed in, radio moved, gift not given).
+ {pq_conor_handed and s_fav_conor_done and not conor_gift_taken and not pq_conor_beaten and not pq_conor_wronged} [Was there something else? #kind:help]
    -> conor_gift ->
    -> topics
+ {conor_relic_open() and pq_conor_wants == ""} [Anything I can find for you? #kind:help]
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
    { conor_wants_known(): -> doing_ask }
    -> topics
+ {conor_relic_open() and conor_wants_known() and not pq_conor_ready} [Where should I look for it?]
    -> conor_where ->
    -> topics
// Favour: a chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {conor_relic_open() and conor_fav_undecided()} [I'll move the set for you. #kind:say] -> conor_yes
+ {conor_relic_open() and conor_fav_undecided()} [I'll leave the radio where it is. #kind:say] -> conor_no
// A no can be taken back until the keepsake is handed over.
+ {conor_relic_open() and conor_wants_known() and s_fav_conor_refused and not s_fav_conor_done} [I'll move the set after all. #kind:say]
    #set_global:s_fav_conor_refused:false
    ~ s_fav_conor_refused = false
    -> conor_yes
// After the nudge: giving the keepsake with the radio still on sixteen counts as a no (no gift).
+ {conor_nudged and pq_conor_ready and s_fav_conor_agreed and not s_fav_conor_done and not s_fav_conor_refused and conor_relic_open()} [I've changed my mind. Just take it. I'll go without the reward. #kind:show]
    #set_global:s_fav_conor_refused:true
    ~ s_fav_conor_refused = true
    -> hand_over
+ {pq_conor_ready && pq_conor_wants == "key_bells" && conor_relic_open()} [Here's the bell from a drowned chapel. #kind:show]
    -> hand_in
+ {pq_conor_ready && pq_conor_wants == "key_towns" && conor_relic_open()} [Here's the map of the drowned villages. #kind:show]
    -> hand_in
+ {pq_conor_ready && pq_conor_wants == "int_diving" && conor_relic_open()} [Here's the old brass diving helmet. #kind:show]
    -> hand_in
+ {pq_conor_ready && pq_conor_wants == "int_finds" && conor_relic_open()} [Here's the clay pot off the seabed. #kind:show]
    -> hand_in
+ {pq_conor_ready && pq_conor_wants == "int_songs" && conor_relic_open()} [Here's the old concertina. #kind:show]
    -> hand_in
+ {pq_conor_ready && pq_conor_wants == "int_bottles" && conor_relic_open()} [Here's the ship in a bottle. #kind:show]
    -> hand_in
+ {pq_conor_ready && pq_conor_wants == "int_lighthouses" && conor_relic_open()} [Here's the brass lamp from an old lighthouse. #kind:show]
    -> hand_in
+ {pq_conor_ready && pq_conor_wants == "int_charts" && conor_relic_open()} [Here's the old chart of the approaches. #kind:show]
    -> hand_in
* {not conor_done()} [{tc_mark_conor: About the Wi-Fi you sell|About something you found} #kind:show #needs:tc_mark_conor #needs_reason:needs_mark] -> mark_talk
* {not conor_done() and not conor_job_heard} [What does an electrical officer do out here? #kind:ask] -> job
// Start screens: the Con Artist only. Held back while an unclaimed thank-you is on offer, so the hub stays at six.
* {s_role_con_artist and not conor_done() and not conor_fought() and not pq_finale and not (pq_conor_handed and s_fav_conor_done and not conor_gift_taken)} [Captain Owusu wants the radio checked. Can I have your toolbox key? #kind:trick]
    Conor Devlin: The captain sent you? Fair enough, mate. Here.
    #give_item:key:conor_toolbox_key
    Conor Devlin: Cheers. Don't lose it, mind.
    -> topics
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
        Conor Devlin: Cheers. See you about.
    }
    -> hub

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

// Favour (FB3): the second request, straight after he names the keepsake. Same words whatever his role.
=== doing_ask ===
Conor Devlin: And while you're at it, I want a test tone on the old band all night, to see how far my new aerial reaches.
Conor Devlin: Move the set off sixteen on the scanner PC, and don't mention it to the captain. She'd only fuss. Do both, and my fingerprint kit is yours.
Conor Devlin: Have one of your own? Then you're welcome to my Wi-Fi test box instead.
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Conor's one of them, that tone calls up whatever's down there, and nobody ashore will hear us if we need help. #speaker:player
- (answers)
+ [I'll move the set for you. #kind:say] -> conor_yes
+ [I'll leave the radio where it is. #kind:say] -> conor_no
+ {not pq_conor_ready and not conor_fought() and not conor_where} [Where should I look for it?]
    -> conor_where ->
    -> answers

// Where the keepsake is. All five say the same sentence for the same thing; it sets nothing.
=== conor_where ===
{
- pq_conor_wants == "key_bells": Conor Devlin: Try the glass case in the captain's cabin. That's where I last saw it.
- pq_conor_wants == "key_towns": Conor Devlin: Try the bookcase in the captain's cabin. That's where I last saw it.
- pq_conor_wants == "int_diving": Conor Devlin: Try the gear chest on the open deck. That's where I last saw it.
- pq_conor_wants == "int_finds": Conor Devlin: Try the spares locker in the radio room. That's where I last saw it.
- pq_conor_wants == "int_songs": Conor Devlin: Try the bosun's locker in the mess. That's where I last saw it.
- pq_conor_wants == "int_bottles": Conor Devlin: Try the glass case in the captain's cabin. That's where I last saw it.
- pq_conor_wants == "int_lighthouses": Conor Devlin: Try the spares locker in the radio room. That's where I last saw it.
- pq_conor_wants == "int_charts": Conor Devlin: Try the chart drawer on the bridge. That's where I last saw it.
}
->->

=== conor_yes ===
#set_global:s_fav_conor_agreed:true
~ s_fav_conor_agreed = true
Conor Devlin: Grand. It's the Channel switch on the scanner PC. #unlock_task:s_favour_conor
-> hub.topics

=== conor_no ===
#set_global:s_fav_conor_refused:true
~ s_fav_conor_refused = true
Conor Devlin: Fair enough. I'd still love what I asked for, if you come across it.
-> hub.topics

// Every keepsake offer comes here. Undecided: the two answers first. Said yes, radio still on sixteen: he holds it
// back once and says why. Otherwise the hand-over.
=== hand_in ===
{
- conor_fav_undecided():
    -> doing_choice
- s_fav_conor_agreed and not s_fav_conor_done and not s_fav_conor_refused:
    ~ conor_nudged = true
    Conor Devlin: The set's still on sixteen. Move it first, then I'll take that.
    -> hub.topics
}
-> hand_over

// The hand-over. The gift comes first, and only when the radio was moved; then his thanks for the keepsake he asked for.
=== hand_over ===
Conor Devlin: Ah, is that it? #quest:conor
{
- pq_conor_handed:
    -> speech
- pq_conor_refused == "kept":
    Conor Devlin: Ah, hang on to it, no bother.
- pq_conor_refused == "accused":
    Conor Devlin: After that? Keep it, mate.
- else:
    Conor Devlin: Ah, I fumbled that. Go on, try me again.
}
-> hub.topics

// The after-gift part: the gift if it is due, the thanks unless already heard, then the rest. A chat closed part way
// through plays what is left on the next talk (hub top).
=== speech ===
{ s_fav_conor_done and not conor_gift_taken:
    -> conor_gift ->
}
{ not conor_reward_told:
    ~ conor_reward_told = true
    {
    - pq_conor_wants == "key_bells": Conor Devlin: Ah, the chapel bell, you're a star!
    - pq_conor_wants == "key_towns": Conor Devlin: You found the village map, you absolute star.
    - pq_conor_wants == "int_diving": Conor Devlin: Ah, the diving helmet, you're a star!
    - pq_conor_wants == "int_finds": Conor Devlin: You found the seabed pot, you absolute star.
    - pq_conor_wants == "int_songs": Conor Devlin: Ah, the concertina, you're a star!
    - pq_conor_wants == "int_bottles": Conor Devlin: You found the ship in a bottle, you absolute star.
    - pq_conor_wants == "int_lighthouses": Conor Devlin: Ah, the lighthouse lamp, you're a star!
    - pq_conor_wants == "int_charts": Conor Devlin: You found the old chart, you absolute star.
    }
}
-> errand_done

// After every hand-in, once (or on the next talk, from hub). One of them: he drops the act. Not: the keepsake goes in
// his pocket, and if the radio was moved he puts it back on sixteen. The told marks go with the last line.
=== errand_done ===
{
- pq_conor_revealed:
    { s_fav_conor_done:
        Conor Devlin: You moved the set. That tone's been going out the whole time.
        Conor Devlin: It's calling it up from down there. And if anything goes wrong now, nobody's listening for us.
    - else:
        Conor Devlin: You never moved the set. I'll send the tone myself tonight.
        Conor Devlin: When it answers, call for help on sixteen if you like. Nobody will reach us in time.
    }
    ~ conor_found_seen = true
    ~ conor_told = true
    Conor Devlin: I'm scared of what's coming. I'm going out to meet it anyway.
- else:
    { not s_fav_conor_done:
        ~ conor_found_seen = true
        ~ conor_told = true
    }
    Conor Devlin: I'll keep this in my pocket tonight, nowhere near the set.
    { s_fav_conor_done:
        #set_global:s_fav_conor_fixed:true
        ~ s_fav_conor_fixed = true
        Conor Devlin: I'm putting the radio back on sixteen. If anything goes wrong tonight, someone has to hear us.
        ~ conor_found_seen = true
        ~ conor_told = true
        Narrator: The speaker crackles: the coastguard's weather, wind rising.
    }
}
-> hub.topics

// The thank-you, once: taken is set directly before the give line, so the mark and the line run in one step and a chat
// closed on the line can't give twice. The Examiner and the Private Eye start with a prints kit, so they get his Wi-Fi
// test box instead (id kit_rogue_ap, FAV_RULINGS 1).
=== conor_gift ===
~ conor_gift_taken = true
{s_role_examiner or s_role_private_eye:
    Conor Devlin: Here, have my Wi-Fi test box. It's more use to you than me. #give_item:rogue_ap:kit_rogue_ap #unlock_task:s_favour_conor #complete_task:s_favour_conor
- else:
    Conor Devlin: Here, have my fingerprint kit. It's more use to you than me. #give_item:fingerprint_kit:gift_prints #unlock_task:s_favour_conor #complete_task:s_favour_conor
}
->->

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
    Conor Devlin: Your laptop's still on my Wi-Fi, by the way.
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
