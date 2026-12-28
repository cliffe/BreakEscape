// Jun Ito: radio officer, at the bridge radio and foghorn. Young, easy, friendly; one ear always on the set; talks about his daughter Hana.
// Same words whoever is dealt.
// Quest: a relic the server picks (pq_ito_wants); handing it in gets the radio keylogger.
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; P has two readings (sent list A, router B) and a clean pick.

// Server and engine globals
VAR pq_ito_taken = false
VAR ito_key_given = false
VAR pq_ito_handed = false
VAR pq_ito_revealed = false
VAR pq_ito_helped = false
VAR pq_ito_lost = false
VAR pq_ito_beaten = false
VAR pq_ito_wronged = false
VAR pq_ito_ready = false
VAR pq_ito_early = false
VAR pq_ito_refused = ""
VAR se_intel_ito_e = false
VAR se_intel_ito_c = false
VAR se_intel_ito_p = false
VAR se_intel_ito_k = false

// Story state
VAR ito_met = false
VAR ito_job_heard = false
VAR ito_asked_e = false
VAR ito_asked_c = false
VAR ito_asked_p = false
VAR ito_asked_k = false
// The messages topic has two findings (sent list, router); each goes once said, the topic once both are.
VAR ito_said_p_sent = false
VAR ito_said_p_router = false
VAR ito_beaten_seen = false
VAR ito_wronged_seen = false
VAR ito_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR ito_lost_seen = false
VAR pq_finale = false
// Relic quest: the clue id they ask for (server). The engine sets pq_ito_ready while the player holds it.
VAR pq_ito_wants = ""

=== function ito_done() ===
~ return pq_ito_beaten or pq_ito_wronged or pq_ito_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not ito_done() and not pq_ito_lost and not pq_finale and not pq_ito_handed

=== start ===
{ ito_met or ito_done(): -> hub }
~ ito_met = true
{ pq_ito_lost: -> hub }
Jun Ito: Hi. Jun, radio. Sorry, I've got one ear on the set. Go ahead.
-> hub

=== hub ===
{ pq_ito_beaten and not ito_beaten_seen: -> after_beaten }
{ pq_ito_wronged and not ito_wronged_seen: -> after_wronged }
{ pq_ito_helped and not ito_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
{
- ito_done():
    ~ back = 0
    {
    - pq_ito_beaten:
        Jun Ito: That's all. Listen to the static, if you like.
    - pq_ito_wronged:
        Jun Ito: No. I'm not talking to you.
    - else:
        Jun Ito: I'm off the air. Find someone else.
    }
- pq_ito_lost and not ito_lost_seen:
    ~ back = 0
    ~ ito_lost_seen = true
    Narrator: After that fight, Jun won't take anything from you.
- pq_ito_lost:
    ~ back = 0
    Jun Ito: What do you want?
- back == 2:
    ~ back = 0
    Jun Ito: {&Hello again. What's up?|Hi. One ear on the set, sorry. Yes?|Oh, hi. Go ahead.}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the relic slot (ask or hand-over; one at a time), the drawer, the job, the
// marks (a short sub-menu), and the exit. The relic slot stays sticky while it is open.
// The drawer request is once-only (*): the key goes into the inventory and the ask cannot fail.
= topics
+ {relic_open() and pq_ito_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
+ {pq_ito_ready and pq_ito_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
* {pq_ito_taken and not ito_key_given} [How do I get into that drawer? #kind:ask] -> key
* {not ito_done() and not ito_job_heard} [Who are you talking to out here? #kind:ask] -> job
+ {not ito_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
+ [I'll leave you to it. #kind:leave]
    {
    - ito_done():
        Jun Ito: Bye. #exit_conversation
        -> hub.topics
    - pq_ito_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Jun Ito: Sure. Catch you later. #exit_conversation
        -> hub
    }

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. ito_asked_X is set on the finding choice (messages: once both findings are said).
// Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_ito_e and not ito_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_ito_c and not ito_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_ito_p and not ito_asked_p} [About your messages. #kind:ask] -> ask_p
+ {se_intel_ito_k and not ito_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_ito_e and not ito_asked_e) or (se_intel_ito_c and not ito_asked_c) or (se_intel_ito_p and not ito_asked_p) or (se_intel_ito_k and not ito_asked_k)

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_ito_wants.
=== ask_relic ===
Jun Ito: Let me think. #quest_ask:ito
{
- pq_ito_wants == "key_bells": Jun Ito: Could you look out for the bell from a drowned chapel, please?
- pq_ito_wants == "key_towns": Jun Ito: If you see a print of a drowned town, I'd be grateful.
- pq_ito_wants == "int_diving": Jun Ito: I'd like the old brass diving helmet, if it's no trouble.
- pq_ito_wants == "int_songs": Jun Ito: The old concertina, please, if you happen to find it.
- pq_ito_wants == "int_finds": Jun Ito: Might you find me the clay jar off the seabed?
- pq_ito_wants == "int_bottles": Jun Ito: I would like the ship in a bottle, please.
- pq_ito_wants == "int_lighthouses": Jun Ito: If you find the little lighthouse model, may I have it?
- pq_ito_wants == "int_charts": Jun Ito: Could you bring me the old chart of these waters, please?
- else: Jun Ito: Not just now.
}
-> hub.topics

=== key ===
#set_global:ito_key_given:true
~ ito_key_given = true
#give_item:key:spares_drawer_key
{ pq_ito_lost or ito_done():
    Jun Ito: Take the key, and leave me alone.
- else:
    Jun Ito: It's locked. Here's my key.
}
-> hub.topics

=== job ===
~ ito_job_heard = true
Jun Ito: Ships, mostly. And my daughter, Hana. She's six.
Jun Ito: I don't log those calls. I pay for the channel myself, so the captain lets it go.
-> hub.topics

=== ask_e ===
Jun Ito: The engine room? What about it?
+ [Your card opened it just before a setting changed. #kind:show]
    ~ ito_asked_e = true
    Jun Ito: The radio's power runs through there.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: OK. I'd check me too.
    -> hub.topics

=== ask_c ===
Jun Ito: The camp? Sure, what?
+ [The camp has your name and your job aboard. #kind:show]
    ~ ito_asked_c = true
    Jun Ito: I talk to everyone on the radio.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: Never heard a word from them. Odd, that.
    -> hub.topics

=== ask_p ===
Jun Ito: My messages? Go on.
+ {not ito_said_p_sent} [Two of your unlogged messages went to the supply ship. #kind:show]
    ~ ito_said_p_sent = true
    ~ ito_asked_p = ito_said_p_router
    Jun Ito: I don't log my family.
    -> hub.marks
+ {not ito_said_p_router} [Your handset joined the camp router by itself at first light. #kind:show]
    ~ ito_said_p_router = true
    ~ ito_asked_p = ito_said_p_sent
    Jun Ito: I sold their clerk my old phone. Ask him.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: Fine. Don't tell the captain how many I send.
    -> hub.topics

=== ask_k ===
Jun Ito: You opened my bag?
+ [There's a map of this basin in it. #kind:show]
    ~ ito_asked_k = true
    Jun Ito: Somebody gave it to me at the gangway.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Jun Ito: There's a drawing from Hana in there. Don't crease it.
    -> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
=== hand_in ===
Jun Ito: Let me see. #quest:ito
{
- pq_ito_refused == "finale":
    Jun Ito: Too late for that now. The muster's been called.
- pq_ito_refused == "accused":
    Narrator: After that fight, Jun won't take anything from you.
- pq_ito_handed:
    {
    - pq_ito_wants == "key_bells": Jun Ito: Thank you very much for the chapel bell.
    - pq_ito_wants == "key_towns": Jun Ito: Thank you for the print, it means a lot.
    - pq_ito_wants == "int_diving": Jun Ito: Thank you for the diving helmet, truly.
    - pq_ito_wants == "int_songs": Jun Ito: Thank you for the concertina, I'm grateful.
    - pq_ito_wants == "int_finds": Jun Ito: Thank you for the clay jar, really.
    - pq_ito_wants == "int_bottles": Jun Ito: Thank you kindly for the ship in a bottle.
    - pq_ito_wants == "int_lighthouses": Jun Ito: The lighthouse model is perfect, thank you.
    - pq_ito_wants == "int_charts": Jun Ito: Thank you very much for the old chart.
    }
    Jun Ito: Please take this keylogger from the radio spares. #give_item:keylogger:ito_logger
    -> errand_done
- else:
    Jun Ito: That's all right, keep it for now.
}
-> hub.topics

// After the hand-in (from hand_in, or from hub on the next talk if helped and not yet played).
=== errand_done ===
{ pq_ito_helped:
    ~ ito_found_seen = true
    Jun Ito: Thank you. I'll sound the horn for them, so they know you're coming.
    Jun Ito: And no call for help leaves this ship. Not while I'm on the set.
- else:
    Jun Ito: Thanks again.
}
-> hub.topics

=== after_beaten ===
~ ito_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ ito_wronged_seen = true
Jun Ito: I called my daughter. That's all I did.
Jun Ito: Who's on the radio now?
->->

// Opened 3 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_ito_beaten and not ito_beaten_seen:
    ~ ito_beaten_seen = true
    -> caught_speech ->
- pq_ito_wronged and not ito_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Jun is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH04 4.4).
=== caught_speech ===
Jun Ito: Your radio was mine to jam. No call for help would have got out.
Jun Ito: I wanted the air silent until it was too late to warn anyone. That hasn't changed.
->->
