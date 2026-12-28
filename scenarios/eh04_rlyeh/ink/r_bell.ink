// Dr Marcus Bell: seabed surveyor, calling the sonar ranges from the mess. Polite, keen, a little fussy; talks in ranges and metres.
// Same words whoever is dealt.
// Quest: a relic. The server picks which one (pq_bell_wants); the thanks and gift are the same whatever the role.
// Mark answers (RLYEH_CLUE_MATRIX s4): the player says what they found; both readings are offered, so the ink reads no deal.

// Server and engine globals
VAR pq_bell_taken = false
VAR bell_pw_given = false
VAR pq_bell_handed = false
VAR pq_bell_revealed = false
VAR pq_bell_helped = false
VAR pq_bell_lost = false
VAR pq_bell_beaten = false
VAR pq_bell_wronged = false
VAR pq_bell_ready = false
VAR pq_bell_early = false
VAR pq_bell_refused = ""
// Relic quest: the clue id they ask for (server). The engine sets pq_bell_ready while the player holds it.
VAR pq_bell_wants = ""
VAR se_intel_bell_e = false
VAR se_intel_bell_c = false
VAR se_intel_bell_p = false
VAR se_intel_bell_k = false

// Story state
VAR bell_met = false
VAR bell_job_heard = false
VAR bell_asked_e = false
VAR bell_asked_c = false
VAR bell_asked_p = false
VAR bell_asked_k = false
VAR bell_beaten_seen = false
VAR bell_wronged_seen = false
VAR bell_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR bell_lost_seen = false
VAR pq_finale = false

=== function bell_done() ===
~ return pq_bell_beaten or pq_bell_wronged or pq_bell_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not bell_done() and not pq_bell_lost and not pq_finale and not pq_bell_handed

=== start ===
{ bell_met or bell_done(): -> hub }
~ bell_met = true
{ pq_bell_lost: -> hub }
Dr Marcus Bell: Marcus Bell, surveyor. I read the depths out to the bridge, so forgive me if I stop mid-sentence.
-> hub

=== hub ===
{ pq_bell_beaten and not bell_beaten_seen: -> after_beaten }
{ pq_bell_wronged and not bell_wronged_seen: -> after_wronged }
{ pq_bell_helped and not bell_found_seen: -> errand_done }
// Topics return to hub.topics, so this top runs once per visit. Done or fought: one cold line, never a return line.
{
- bell_done():
    ~ back = 0
    {
    - pq_bell_beaten:
        Dr Marcus Bell: I've nothing to add. Read your own soundings.
    - pq_bell_wronged:
        Dr Marcus Bell: I'd rather not speak to you, thank you.
    - else:
        Dr Marcus Bell: My work here is finished.
    }
- pq_bell_lost and not bell_lost_seen:
    ~ back = 0
    ~ bell_lost_seen = true
    Narrator: After that fight, Marcus won't take anything from you.
- pq_bell_lost:
    ~ back = 0
    Dr Marcus Bell: What do you want?
- back == 2:
    ~ back = 0
    // Once a finding has been put to him, the warm first opener turns cool.
    Dr Marcus Bell: {&{bell_accused():Oh. It's you.|Ah, yes. How can I help?}|Between soundings, if you're quick.|Oh, hello. What can I do?}
- back == 1:
    ~ back = 2
}
-> topics

// At most six on show: the relic slot (the ask, or the hand-over for the one relic wanted), the laptop, the job,
// the marks (a short sub-menu), and the exit.
// The laptop request is once-only (*): the password note goes into the inventory and the ask cannot fail.
= topics
+ {relic_open() and pq_bell_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
+ {pq_bell_ready and pq_bell_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
* {pq_bell_taken and not bell_pw_given} [Can I check your ranges on the laptop? #kind:ask] -> password
* {not bell_done() and not bell_job_heard} [What are you surveying? #kind:ask] -> job
+ {not bell_done() and marks_open()} [Can I ask about a few things I've found? #kind:ask] -> marks
+ [I'll leave you to it. #kind:leave]
    {
    - bell_done():
        Dr Marcus Bell: Goodbye. #exit_conversation
        -> hub.topics
    - pq_bell_lost:
        #exit_conversation
        -> hub.topics
    - else:
        ~ back = 2
        Dr Marcus Bell: Thank you. Mind the cables. #exit_conversation
        -> hub
    }

// A mark question stays (+) until its finding has been said: backing out with "Nothing. Just checking."
// leaves it open. bell_asked_X is set on the finding choice. Saying a finding grants nothing.
= marks
{ not marks_open(): -> topics }
+ {se_intel_bell_e and not bell_asked_e} [About the engine room. #kind:ask] -> ask_e
+ {se_intel_bell_c and not bell_asked_c} [About the camp ashore. #kind:ask] -> ask_c
+ {se_intel_bell_p and not bell_asked_p} [About the chart on your laptop. #kind:ask] -> ask_p
+ {se_intel_bell_k and not bell_asked_k} [About your kit bag. #kind:ask] -> ask_k
+ [Something else. #kind:say] -> topics

=== function marks_open() ===
~ return (se_intel_bell_e and not bell_asked_e) or (se_intel_bell_c and not bell_asked_c) or (se_intel_bell_p and not bell_asked_p) or (se_intel_bell_k and not bell_asked_k)

=== function bell_accused() ===
~ return bell_asked_e or bell_asked_c or bell_asked_p or bell_asked_k

=== password ===
#set_global:bell_pw_given:true
~ bell_pw_given = true
#give_item:notes:bell_password_note
{ pq_bell_lost or bell_done():
    Dr Marcus Bell: There's the password. Look for yourself, and then go away.
- else:
    Dr Marcus Bell: Fair enough. I've written the password down.
}
-> hub.topics

=== job ===
~ bell_job_heard = true
Dr Marcus Bell: The seabed, until this morning. Now it's a city, and I've a chart of it on my laptop.
Dr Marcus Bell: The file is dated before the city rose. It came from the charterer, and I don't trust them any more.
-> hub.topics

=== ask_e ===
Dr Marcus Bell: The engine room? I'm not much of an engine man.
+ [Your card opened it just before a setting changed. #kind:show]
    ~ bell_asked_e = true
    Dr Marcus Bell: The depth log runs through there.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: Of course. Be thorough. I would.
    -> hub.topics

=== ask_c ===
Dr Marcus Bell: The people in the huts? Go on.
+ [The camp has your name and your job aboard. #kind:show]
    ~ bell_asked_c = true
    Dr Marcus Bell: They had my survey contract.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: I've no idea who they are, and I'd like to keep it that way.
    -> hub.topics

=== ask_p ===
Dr Marcus Bell: My chart. Yes?
+ [Your laptop sent the city chart to an address at the camp. #kind:show]
    ~ bell_asked_p = true
    Dr Marcus Bell: It's my chart. I send my charts.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: When you find who made it, I'd like a word with them.
    -> hub.topics

=== ask_k ===
Dr Marcus Bell: Oh. You've been through my bag.
+ [There's a map of this basin in it. #kind:show]
    ~ bell_asked_k = true
    Dr Marcus Bell: It's my survey. I make maps.
    -> hub.marks
+ [Nothing. Just checking. #kind:say]
    Dr Marcus Bell: I hope you found my spare glasses. I've been looking for them.
    -> hub.topics

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_bell_wants.
=== ask_relic ===
Dr Marcus Bell: Let me think. #quest_ask:bell
{
- pq_bell_wants == "key_bells": Dr Marcus Bell: I'd dearly love the bell from a drowned chapel, if it turns up.
- pq_bell_wants == "key_towns": Dr Marcus Bell: There's a print of a drowned town I'd very much like to have.
- pq_bell_wants == "int_diving": Dr Marcus Bell: If you come across the old brass diving helmet, do bring it.
- pq_bell_wants == "int_songs": Dr Marcus Bell: I'd give a great deal for the old concertina, honestly.
- pq_bell_wants == "int_finds": Dr Marcus Bell: The clay jar off the seabed would make my week, if you found it.
- pq_bell_wants == "int_bottles": Dr Marcus Bell: I'd be thrilled if you found me the ship in a bottle.
- pq_bell_wants == "int_lighthouses": Dr Marcus Bell: Do look out for the little lighthouse model for me, won't you?
- pq_bell_wants == "int_charts": Dr Marcus Bell: I'd love the old chart of these waters, if you can lay hands on it.
- else: Dr Marcus Bell: Not just now.
}
-> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
=== hand_in ===
Dr Marcus Bell: Oh, let me have a look. #quest:bell
{
- pq_bell_refused == "finale":
    Dr Marcus Bell: Too late for that now. The muster's been called.
- pq_bell_refused == "accused":
    Narrator: After that fight, Marcus won't take anything from you.
- pq_bell_handed:
    {
    - pq_bell_wants == "key_bells": Dr Marcus Bell: The chapel bell, how marvellous, thank you!
    - pq_bell_wants == "key_towns": Dr Marcus Bell: The drowned-town print, oh, that's wonderful, thank you.
    - pq_bell_wants == "int_diving": Dr Marcus Bell: The diving helmet, oh, you are kind.
    - pq_bell_wants == "int_songs": Dr Marcus Bell: Oh, the concertina, thank you so much.
    - pq_bell_wants == "int_finds": Dr Marcus Bell: The clay jar, how splendid, thank you.
    - pq_bell_wants == "int_bottles": Dr Marcus Bell: Oh, the ship in a bottle, thank you ever so much.
    - pq_bell_wants == "int_lighthouses": Dr Marcus Bell: The lighthouse model, how lovely, thank you.
    - pq_bell_wants == "int_charts": Dr Marcus Bell: The old chart, what a treasure, thank you.
    }
    Dr Marcus Bell: Do take my sample brush and powder. #give_item:fingerprint_kit:bell_prints
    -> errand_done
- else:
    Dr Marcus Bell: Do hang on to it for me, just for now.
}
-> hub.topics

// After the hand-in (from hand_in, or from hub on the next talk if helped and not yet played).
=== errand_done ===
{ pq_bell_helped:
    ~ bell_found_seen = true
    Dr Marcus Bell: You'll steer by my ranges tonight, and she'll run into the shallows.
    Dr Marcus Bell: Cthulhu wakes today. I mean to be standing on his steps when he does.
- else:
    Dr Marcus Bell: Well, back to my soundings.
}
-> hub.topics

=== after_beaten ===
~ bell_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ bell_wronged_seen = true
Dr Marcus Bell: I was sent a chart, and I didn't trust it. That's all I did.
Dr Marcus Bell: I hope your soundings are better than your judgement.
->->

// Opened 3 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once, then closes;
// otherwise (fight not settled, or the scene already seen) one neutral narrator line, then closes.
=== ko_scene ===
{
- pq_bell_beaten and not bell_beaten_seen:
    ~ bell_beaten_seen = true
    -> caught_speech ->
- pq_bell_wronged and not bell_wronged_seen:
    -> wronged_speech ->
- else:
    Narrator: Marcus is out cold. #exit_conversation
    -> END
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH04 4.3).
=== caught_speech ===
Dr Marcus Bell: You'd have had false ranges from me, straight into the shallows.
Dr Marcus Bell: I wanted him awake, and I wanted to watch it happen. Now I'll miss it.
->->
