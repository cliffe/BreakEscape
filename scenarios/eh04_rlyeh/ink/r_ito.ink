// Jun Ito: radio officer, at the bridge radio and foghorn. Young, easy, friendly; one ear always on the set; talks about his daughter Hana.
// Same words whoever is dealt.
// Quest: a relic the server picks (pq_ito_wants); handing it in, once the Skerry is sent off, gets his spare keylogger
// (the Hacker, who holds two already: a first-aid kit).
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the handset that joined an open network by itself (written by the server)
VAR tc_mark_ito = false

// Server and engine globals
VAR ito_key_given = false
VAR pq_ito_handed = false
VAR pq_ito_revealed = false
VAR pq_ito_helped = false
VAR pq_ito_lost = false
VAR pq_ito_beaten = false
VAR pq_ito_wronged = false
VAR pq_ito_ready = false
VAR pq_ito_refused = ""

// Story state
VAR ito_met = false
VAR ito_job_heard = false
VAR ito_beaten_seen = false
VAR ito_wronged_seen = false
VAR ito_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR ito_lost_seen = false
VAR pq_finale = false
// A chat closed mid-thanks keeps the thank-you: a hub choice stays until it is taken.
VAR ito_reward_told = false
VAR ito_gift_taken = false
// The hand-in speech reached its last line.
VAR ito_told = false
// The Hacker holds two keyloggers already, so gets the first-aid kit.
VAR r_role_technician = false
// Synced scenario global: set by whoever gives the player a capture log first (Jun or Ingrid), so nobody holds two.
VAR r_log_given = false
// Relic quest: the clue id they ask for (server). The engine sets pq_ito_ready while the player holds it.
VAR pq_ito_wants = ""
// Favour (FB4): tell the Skerry to stand off on the bridge radio. yes/no is the player's answer; done is set by the
// radio (only after a yes). The gift is the keylogger (the Hacker: the first-aid kit).
VAR ito_doing_yes = false
VAR ito_doing_no = false
VAR ito_doing_done = false
// He has said he saw the Skerry turn away (once).
VAR ito_standoff_said = false

=== function ito_done() ===
~ return pq_ito_beaten or pq_ito_wronged or pq_ito_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not ito_done() and not pq_ito_lost and not pq_finale and not pq_ito_handed

=== start ===
{ ito_met or ito_done(): -> hub }
~ ito_met = true
{ pq_ito_lost: -> hub }
Jun Ito: Hi. Jun, radio. Sorry, I was miles away. Go ahead.
-> hub.topics

=== hub ===
{ pq_ito_beaten and not ito_beaten_seen: -> after_beaten }
{ pq_ito_wronged and not ito_wronged_seen: -> after_wronged }
// A hand-in speech closed before its last line: the rest plays once on the next talk.
{ pq_ito_handed and not ito_told and not pq_ito_beaten and not pq_ito_wronged: -> speech }
// FB4: the first talk after the player told the Skerry to stand off, before the hand-in: he saw it go.
{ ito_doing_done and not ito_standoff_said and not pq_ito_handed and not ito_done() and not pq_ito_lost and not pq_finale:
    ~ ito_standoff_said = true
    ~ back = 0
    Jun Ito: I saw the Skerry's lights turn away. Thank you for warning them. I'd still like my keepsake back.
    -> topics
}
// Topics return to hub.topics, so this top runs once per visit and always says one line: a reopened talk never
// shows the last answer again. Done or fought: one cold line, never a return line.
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
    Jun Ito: You went for me back there. I'd rather not take anything from you now.
- pq_ito_lost:
    ~ back = 0
    Jun Ito: Yes?
- back == 1:
    ~ back = 2
- else:
    ~ back = 0
    Jun Ito: {&Hello again. What's up?|Hi. Sorry, miles away. Yes?|Oh, hi. Go ahead.}
}
-> topics

// Six at most, in order: Ask about, the relic slot (ask or hand-over; one at a time), the story mark (greyed until
// found), the drawer key and the job (once each), the exit. The relic slot stays sticky while it is open.
// The drawer request is once-only (*): the key goes into the inventory and the ask cannot fail.
= topics
+ {not ito_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_ito_handed and ito_doing_done and not ito_gift_taken and not pq_ito_beaten and not pq_ito_wronged} [Was there something for me? #kind:help]
    -> ito_gift ->
    -> topics
+ {relic_open() and pq_ito_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
// Shown once the favour is answered, so the yes/no pair and this never crowd the menu together.
+ {relic_open() and pq_ito_wants != "" and not pq_ito_ready and (ito_doing_yes or ito_doing_no or ito_doing_done)} [Where should I look for it? #kind:ask]
    -> where ->
    -> topics
// A chat closed before the favour was answered: the two answers wait here.
+ {relic_open() and pq_ito_wants != "" and not ito_doing_yes and not ito_doing_no and not ito_doing_done} [I'll tell the Skerry to stand off. #kind:help] -> doing_yes
+ {relic_open() and pq_ito_wants != "" and not ito_doing_yes and not ito_doing_no and not ito_doing_done} [I'm not sending the Skerry away. #kind:say] -> doing_no
// After a no, until the hand-in: one way to change their mind.
+ {relic_open() and pq_ito_wants != "" and ito_doing_no and not ito_doing_done} [I'll tell the Skerry to stand off. #kind:help] -> change_mind
+ {pq_ito_ready and pq_ito_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_ito_ready and pq_ito_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
+ {not ito_done()} [{tc_mark_ito: About your handset|About something you found} #kind:show #needs:tc_mark_ito] -> mark_talk
* {not ito_key_given} [Could I have the spares drawer key? #kind:ask] -> key
* {not ito_done() and not ito_job_heard and (ito_key_given or pq_ito_wants == "")} [What do you do aboard? #kind:ask] -> job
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

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_ito_wants.
=== ask_relic ===
Jun Ito: Um, let me think. #quest_ask:ito
{
- pq_ito_wants == "key_bells": Jun Ito: Could you look out for the bell from a drowned chapel, please?
- pq_ito_wants == "key_towns": Jun Ito: If you see a print of a drowned town, I'd be grateful.
- pq_ito_wants == "int_diving": Jun Ito: I'd like the old brass diving helmet, if it's no trouble.
- pq_ito_wants == "int_songs": Jun Ito: The old concertina, please, if you happen to find it.
- pq_ito_wants == "int_finds": Jun Ito: Might you find me the clay jar off the seabed?
- pq_ito_wants == "int_bottles": Jun Ito: I would like the ship in a bottle, please.
- pq_ito_wants == "int_lighthouses": Jun Ito: If you find the little lighthouse model, may I have it?
- pq_ito_wants == "int_charts": Jun Ito: Could you bring me the old chart of these waters, please?
- else:
    Jun Ito: No, I'm all right, thanks.
    -> hub.topics
}
-> doing_ask

// Favour (FB4): the doing and the reward, then the player's own thought, then the answer. Same words whoever is dealt.
=== doing_ask ===
Jun Ito: And the Skerry keeps calling us. Their skipper wants to come alongside in this swell, and we'd both be holed.
Jun Ito: Could you tell them to stand off? I'm no good at saying no. And I'd hang that by the foghorn, if you find it.
Jun Ito: You can have my spare keylogger. Got one already? Then have my first-aid kit instead.
-> doing_choice

=== doing_choice ===
If Jun's one of them, that goes on the foghorn and calls them out of the water. And I'll have sent away the only ship that could help. #speaker:player
-> answers
= answers
* {not pq_ito_ready and not where} [Where should I look for it? #kind:ask]
    -> where ->
    -> answers
+ [I'll tell the Skerry to stand off. #kind:help] -> doing_yes
+ [I'm not sending the Skerry away. #kind:say] -> doing_no

// Where the thing was last seen: the room only, the same sentence from all five. Sets nothing.
=== where ===
{
- pq_ito_wants == "key_bells": Jun Ito: Try the captain's cabin. That's where I last saw it.
- pq_ito_wants == "key_towns": Jun Ito: Try the engine room. That's where I last saw it.
- pq_ito_wants == "int_diving": Jun Ito: Look on the open deck. That's where I last saw it.
- pq_ito_wants == "int_songs": Jun Ito: Try the mess. That's where I last saw it.
- pq_ito_wants == "int_finds": Jun Ito: Try down in the basin. That's where I last saw it.
- pq_ito_wants == "int_bottles": Jun Ito: Try the captain's cabin. That's where I last saw it.
- pq_ito_wants == "int_lighthouses": Jun Ito: Try the lab hut. That's where I last saw it.
- pq_ito_wants == "int_charts": Jun Ito: Try the bridge. That's where I last saw it.
}
->->

=== doing_yes ===
#set_global:ito_doing_yes:true
~ ito_doing_yes = true
Jun Ito: Thank you. The set's on the bridge. They call every few minutes. #unlock_task:r_favour_ito
-> hub.topics

=== change_mind ===
#set_global:ito_doing_no:false
~ ito_doing_no = false
-> doing_yes

// A yes they can't or won't carry out: take it back and hand over with no gift.
=== doing_stuck ===
+ [I'll come back when it's done. #kind:say] -> hub.topics
+ [I'm not sending the Skerry off. Take it anyway. #kind:say] -> take_anyway

=== take_anyway ===
#set_global:ito_doing_yes:false
#set_global:ito_doing_no:true
~ ito_doing_yes = false
~ ito_doing_no = true
-> hand_in

=== doing_no ===
#set_global:ito_doing_no:true
~ ito_doing_no = true
Jun Ito: You said no to sending the Skerry off. That's fair. I'd still like the keepsake, if you see it.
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
Jun Ito: The radios, mostly. And I ring my daughter, Hana, when I can. She's six.
-> hub.topics

// The story mark (auto-join). True whatever his role.
=== mark_talk ===
Jun Ito: My handset? What's it done?
+ [It joined an open network ashore, all by itself. #kind:show]
- Jun Ito: It does that. I use it to call my daughter.
+ [Whoever runs that network can see what your handset sends. #kind:say]
- Jun Ito: I hadn't thought of that. I'm turning auto-join off now.
-> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
// FB4: the doing comes first; a player who never answered the favour answers it here.
=== hand_in ===
{
- not ito_doing_yes and not ito_doing_no and not ito_doing_done:
    -> doing_choice
- ito_doing_yes and not ito_doing_done:
    Jun Ito: Sorry, could you answer the Skerry first? They'll call again any minute.
    -> doing_stuck
}
Jun Ito: Oh, can I see? #quest:ito
{
- pq_ito_refused == "finale":
    Jun Ito: Sorry, the muster's already been called.
- pq_ito_refused == "accused":
    Jun Ito: You went for me back there. Keep it, please.
- pq_ito_handed:
    -> speech
- pq_ito_refused == "kept":
    Jun Ito: That's all right. Whenever you're ready.
- else:
    Narrator: The hand-over didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the gift first (only once the Skerry was sent off), then the thanks and the rest. Each mark is set
// with the line it belongs to, so a chat closed part way through plays the rest once on the next talk (hub top), with no
// second thank-you or gift.
=== speech ===
{ ito_doing_done and not ito_gift_taken:
    -> ito_gift ->
}
{ not ito_reward_told:
    ~ ito_reward_told = true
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
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_ito_helped:
    { ito_doing_done:
        Jun Ito: You sent the Skerry away. Nobody else is coming now.
    - else:
        Jun Ito: You kept the Skerry close. It won't matter once the horn sounds.
    }
    Narrator: Jun ties it to the foghorn lanyard. His hands are shaking.
    Jun Ito: They frighten me. I'm sounding it anyway. One blast and they come up out of the water.
    ~ ito_told = true
    Jun Ito: I have to go up to the Door now. Please don't follow me.
- else:
    { ito_doing_done:
        Jun Ito: It's in the spares drawer, and I've turned the key. The horn stays quiet tonight.
        ~ ito_told = true
        Jun Ito: And I've called the Skerry back. They'll stand by a mile off, in reach if we need them.
    - else:
        ~ ito_told = true
        Jun Ito: It's in the spares drawer, and I've turned the key. The horn stays quiet tonight.
    }
}
-> hub.topics

// FB4 gift: the spare keylogger, or the first-aid kit for the Hacker, who holds two keyloggers already.
// The "given" mark comes straight before the give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== ito_gift ===
~ ito_gift_taken = true
{ r_role_technician:
    Jun Ito: You've got keyloggers already, so have the first-aid kit. Use it if you get hurt. #give_item:first_aid_kit1:ito_first_aid #unlock_task:r_favour_ito #complete_task:r_favour_ito
- else:
    // FL6 A2: the log it writes to, unless Ingrid gave one first (r_log_given: never two logs in one bag). Both are
    // given by the first line; the second is words only.
    { not r_log_given:
        #set_global:r_log_given:true
        ~ r_log_given = true
        Jun Ito: Here's my spare keylogger. Plug it in behind a keyboard and it records every key pressed. #give_item:keylogger:ito_keylogger #give_item:capture_log:ito_capture_log #unlock_task:r_favour_ito #complete_task:r_favour_ito
        Jun Ito: And here's the capture log. Whatever the keylogger records shows up there.
    - else:
        Jun Ito: Here's my spare keylogger. Plug it in behind a keyboard and it records every key pressed. #give_item:keylogger:ito_keylogger #unlock_task:r_favour_ito #complete_task:r_favour_ito
    }
}
->->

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
