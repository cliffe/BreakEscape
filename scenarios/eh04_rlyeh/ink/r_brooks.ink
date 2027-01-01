// Aaliyah Brooks: the Skerry's engineer, by the Orme's engine-room door. Quick, practical, dry; says "Ta".
// Same words whoever is dealt.
// Quest: a relic. The server picks which one (pq_brooks_wants); the thanks and gift are the same whatever the role.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the 08:40 look-alike email she answered (written by the server)
VAR tc_mark_brooks = false

// Server and engine globals
VAR pq_brooks_taken = false
VAR pq_brooks_handed = false
VAR pq_brooks_revealed = false
VAR pq_brooks_helped = false
VAR pq_brooks_lost = false
VAR pq_brooks_beaten = false
VAR pq_brooks_wronged = false
VAR pq_brooks_ready = false
VAR pq_brooks_early = false
VAR pq_brooks_refused = ""
// Relic quest: the clue id they ask for (server). The engine sets pq_brooks_ready while the player holds it.
VAR pq_brooks_wants = ""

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

=== function brooks_done() ===
~ return pq_brooks_beaten or pq_brooks_wronged or pq_brooks_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not brooks_done() and not pq_brooks_lost and not pq_finale and not pq_brooks_handed

=== start ===
{ brooks_met or brooks_done(): -> hub }
~ brooks_met = true
{ pq_brooks_lost: -> hub }
Aaliyah Brooks: Aaliyah. I'm the Skerry's engineer, so I'm minding this one's. Leave the engine room alone.
-> hub

=== hub ===
{ pq_brooks_beaten and not brooks_beaten_seen: -> after_beaten }
{ pq_brooks_wronged and not brooks_wronged_seen: -> after_wronged }
{ pq_brooks_helped and not brooks_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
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
    Narrator: After that fight, Aaliyah won't take anything from you.
- pq_brooks_lost:
    ~ back = 0
    Aaliyah Brooks: What d'you want?
- back == 2:
    ~ back = 0
    Aaliyah Brooks: {&You again. What is it this time?|Hands off my engine. What's up?|Still got that engine to mind. Go on, then.}
- back == 1:
    ~ back = 2
}
-> topics

// Five at most, in order: Ask about, the relic slot (the ask, or the hand-over for the one relic wanted),
// the story mark (greyed until found), the job (once), the exit.
= topics
+ {not brooks_done()} [Ask about... #kind:ask #ask_about] -> hub
+ {brooks_reward_told and not brooks_gift_taken and not pq_brooks_beaten and not pq_brooks_wronged} [Weren't you giving me something? #kind:help]
    -> brooks_gift ->
    -> topics
+ {relic_open() and pq_brooks_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
+ {pq_brooks_ready and pq_brooks_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
+ {not brooks_done()} [{tc_mark_brooks: About the 08:40 email|About something you found} #kind:show #needs:tc_mark_brooks] -> mark_talk
* {not brooks_done() and not brooks_job_heard} [What's wrong with the engine? #kind:ask] -> job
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

// The story mark (phishing). True whatever her role.
=== mark_talk ===
Aaliyah Brooks: The email. Right.
+ [It came from a look-alike charter address, and you answered it. #kind:show]
- Aaliyah Brooks: It had the charter's logo and their sign-off. I answer my email. That's my job.
+ [One letter off in the address. That check you ran was someone else's. #kind:say]
- Aaliyah Brooks: Brilliant. Next time I ring the charter before I hit send.
-> hub.topics

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_brooks_wants.
=== ask_relic ===
Aaliyah Brooks: Ooh, let me think. #quest_ask:brooks
{
- pq_brooks_wants == "key_bells": Aaliyah Brooks: If you spot the bell from a drowned chapel, grab it for me.
- pq_brooks_wants == "key_towns": Aaliyah Brooks: Find me the print of a drowned town, would you?
- pq_brooks_wants == "int_diving": Aaliyah Brooks: There's an old brass diving helmet I'd love to get my hands on.
- pq_brooks_wants == "int_songs": Aaliyah Brooks: Fetch me the old concertina if you see it, go on.
- pq_brooks_wants == "int_finds": Aaliyah Brooks: Keep an eye out for the clay jar off the seabed for me.
- pq_brooks_wants == "int_bottles": Aaliyah Brooks: I'm after the ship in a bottle, if you're passing it.
- pq_brooks_wants == "int_lighthouses": Aaliyah Brooks: Grab me the little lighthouse model if you see it, would you?
- pq_brooks_wants == "int_charts": Aaliyah Brooks: Find me the old chart of these waters and I owe you one.
- else: Aaliyah Brooks: Nah, I'm sorted, ta.
}
-> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
=== hand_in ===
Aaliyah Brooks: Let's have a look. #quest:brooks
{
- pq_brooks_refused == "finale":
    Aaliyah Brooks: Bit late, the muster's gone.
- pq_brooks_refused == "accused":
    Narrator: After that fight, Aaliyah won't take anything from you.
- pq_brooks_handed:
    ~ brooks_reward_told = true
    {
    - pq_brooks_wants == "key_bells": Aaliyah Brooks: The chapel bell, brilliant, cheers!
    - pq_brooks_wants == "key_towns": Aaliyah Brooks: The drowned-town print, you're a star!
    - pq_brooks_wants == "int_diving": Aaliyah Brooks: The diving helmet, no way, thank you!
    - pq_brooks_wants == "int_songs": Aaliyah Brooks: The concertina, lovely, ta!
    - pq_brooks_wants == "int_finds": Aaliyah Brooks: The clay jar, great, thanks a lot!
    - pq_brooks_wants == "int_bottles": Aaliyah Brooks: The ship in a bottle, perfect, ta!
    - pq_brooks_wants == "int_lighthouses": Aaliyah Brooks: The lighthouse model, aw, cheers!
    - pq_brooks_wants == "int_charts": Aaliyah Brooks: The old chart, brilliant, I owe you!
    }
    -> brooks_gift ->
    -> errand_done
- else:
    Aaliyah Brooks: Hang on to it for now.
}
-> hub.topics

// After the hand-in (from hand_in, or from hub on the next talk if helped and not yet played).
=== errand_done ===
{ pq_brooks_helped:
    ~ brooks_found_seen = true
    Aaliyah Brooks: You'll want full power out there. You won't get it from me.
    Aaliyah Brooks: A dead ship in the basin when the Door opens. That's the job.
- else:
    Aaliyah Brooks: Right, back to my door.
}
-> hub.topics

=== brooks_gift ===
~ brooks_gift_taken = true
Aaliyah Brooks: Here, have my engine room card. #give_item:keycard:brooks_engine_card
->->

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
