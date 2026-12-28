// Aaliyah Brooks: the Skerry's engineer, by the Orme's engine-room door. Quick, practical, dry; says "Ta".
// Same words whoever is dealt.
// Quest: a relic. The server picks which one (pq_brooks_wants); the thanks and gift are the same whatever the role.
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; both readings are offered, so the ink reads no deal.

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
VAR se_intel_brooks_e = false
VAR se_intel_brooks_c = false
VAR se_intel_brooks_p = false
VAR se_intel_brooks_k = false

// Story state
VAR brooks_met = false
VAR brooks_job_heard = false
VAR brooks_asked_e = false
VAR brooks_asked_c = false
VAR brooks_asked_p = false
VAR brooks_asked_k = false
VAR brooks_beaten_seen = false
VAR brooks_wronged_seen = false
VAR brooks_found_seen = false

VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR brooks_lost_seen = false
VAR pq_finale = false

=== function brooks_done() ===
~ return pq_brooks_beaten or pq_brooks_wronged or pq_brooks_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not brooks_done() and not pq_brooks_lost and not pq_finale and not pq_brooks_handed

=== start ===
{ brooks_met or brooks_done(): -> hub }
~ brooks_met = true
{ pq_brooks_lost: -> hub }
Aaliyah Brooks: Aaliyah. I'm the Skerry's engineer, so I'm minding this one's. Don't touch that door.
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
    Aaliyah Brooks: What do you want?
- back == 2:
    ~ back = 0
    Aaliyah Brooks: {&You again. What is it this time?|Don't touch the door. What's up?|Still on this door. Go on, then.}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the relic slot (the ask, or the hand-over for the one relic wanted), the job, the marks
// (a short sub-menu), and the exit.
= topics
+ {relic_open() and pq_brooks_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
+ {pq_brooks_ready and pq_brooks_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_brooks_ready and pq_brooks_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
* {not brooks_done() and not brooks_job_heard} [What's wrong with the engine? #kind:ask] -> job
+ {not brooks_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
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

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. brooks_asked_X is set on the finding choice. Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_brooks_e and not brooks_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_brooks_c and not brooks_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_brooks_p and not brooks_asked_p} [About the 08:40 email. #kind:ask] -> ask_p
+ {se_intel_brooks_k and not brooks_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_brooks_e and not brooks_asked_e) or (se_intel_brooks_c and not brooks_asked_c) or (se_intel_brooks_p and not brooks_asked_p) or (se_intel_brooks_k and not brooks_asked_k)

=== job ===
~ brooks_job_heard = true
Aaliyah Brooks: Someone's changed settings under the shared login. The whole ship had it by breakfast.
Aaliyah Brooks: Seven people asked me for it. I complained twice. Nobody listens to the engineer.
-> hub.topics

=== ask_e ===
Aaliyah Brooks: Go on.
+ [Your card opened it just before a setting changed. #kind:show]
    ~ brooks_asked_e = true
    Aaliyah Brooks: It's my engine room.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: Check all you like. I'll be here.
    -> hub.topics

=== ask_c ===
Aaliyah Brooks: That lot? What about them?
+ [The camp has your name and your job aboard. #kind:show]
    ~ brooks_asked_c = true
    Aaliyah Brooks: They rang the Skerry for spares once.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: Never met them. Don't want to.
    -> hub.topics

=== ask_p ===
Aaliyah Brooks: The email. Right.
+ [It came from a fake charter address. You answered with the alarm codes. #kind:show]
    ~ brooks_asked_p = true
    Aaliyah Brooks: I answer my email. That's my job.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: If you find out who sent it, tell me first.
    -> hub.topics

=== ask_k ===
Aaliyah Brooks: You've had my bag open.
+ [There's a map of this basin in it. #kind:show]
    ~ brooks_asked_k = true
    Aaliyah Brooks: It came in the survey pack.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Aaliyah Brooks: Then zip it back up, please.
    -> hub.topics

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_brooks_wants.
=== ask_relic ===
Aaliyah Brooks: Let me think. #quest_ask:brooks
{
- pq_brooks_wants == "key_bells": Aaliyah Brooks: If you spot the bell from a drowned chapel, grab it for me.
- pq_brooks_wants == "key_towns": Aaliyah Brooks: Find me the print of a drowned town, would you?
- pq_brooks_wants == "int_diving": Aaliyah Brooks: There's an old brass diving helmet I'd love to get my hands on.
- pq_brooks_wants == "int_songs": Aaliyah Brooks: Fetch me the old concertina if you see it, go on.
- pq_brooks_wants == "int_finds": Aaliyah Brooks: Keep an eye out for the clay jar off the seabed for me.
- pq_brooks_wants == "int_bottles": Aaliyah Brooks: I'm after the ship in a bottle, if you're passing it.
- pq_brooks_wants == "int_lighthouses": Aaliyah Brooks: Grab me the little lighthouse model if you see it, would you?
- pq_brooks_wants == "int_charts": Aaliyah Brooks: Find me the old chart of these waters and I owe you one.
- else: Aaliyah Brooks: Not just now.
}
-> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
=== hand_in ===
Aaliyah Brooks: Let's have a look. #quest:brooks
{
- pq_brooks_refused == "finale":
    Aaliyah Brooks: Too late for that now. The muster's been called.
- pq_brooks_refused == "accused":
    Narrator: After that fight, Aaliyah won't take anything from you.
- pq_brooks_handed:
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
    Aaliyah Brooks: Here, have my engine room card. #give_item:keycard:brooks_engine_card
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
