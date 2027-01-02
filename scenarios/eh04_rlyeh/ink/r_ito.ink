// Jun Ito: radio officer, at the bridge radio and foghorn. Young, easy, friendly; one ear always on the set; talks about his daughter Hana.
// Same words whoever is dealt.
// Quest: tell the Skerry to stand off on the bridge radio, then come back to him. His thank-you is his spare keylogger
// (the Hacker, who holds two already: a first-aid kit). No favour.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the handset that joined an open network by itself (written by the server)
VAR tc_mark_ito = false

// Server and engine globals
VAR ito_key_given = false
VAR pq_ito_handed = false
VAR pq_ito_revealed = false
VAR pq_ito_seen = false
VAR pq_ito_helped = false
VAR pq_ito_lost = false
VAR pq_ito_beaten = false
VAR pq_ito_wronged = false
VAR pq_ito_taken = false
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
// The quest: yes/no is the player's answer; done is set by the bridge radio (only after a yes).
VAR ito_doing_yes = false
VAR ito_doing_no = false
VAR ito_doing_done = false
// He has said he saw the Skerry turn away (once).
VAR ito_standoff_said = false
// Con and rapport (CONTRACT s12): server-written, true only while on offer and not yet used.
VAR con_ito = false
VAR rap_ito = false
// Set with each once-only exchange, so the next optional choice takes its place.
VAR ito_rapport_said = false
VAR ito_con_said = false

=== function ito_done() ===
~ return pq_ito_beaten or pq_ito_wronged or pq_ito_revealed

// Optional choices, shown one at a time in this order so the hub stays at six: rapport, job, con (so nobody needs the
// con to hear the backstory).
=== function rapport_up() ===
~ return rap_ito and not ito_rapport_said and not ito_done() and not pq_ito_lost and not pq_finale

=== function con_up() ===
~ return con_ito and not ito_con_said and not ito_done() and not pq_ito_lost and not pq_finale

// The quest is on offer: not settled, not fought, not handed, and the finale not started.
=== function quest_open() ===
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
// The first talk after the player told the Skerry to stand off, before the hand-in: he saw it go.
{ ito_doing_done and not ito_standoff_said and not pq_ito_handed and not ito_done() and not pq_ito_lost and not pq_finale:
    ~ ito_standoff_said = true
    ~ back = 0
    Jun Ito: I saw the Skerry's lights turn away. Was that you?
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

// Six at most: Ask about, the quest, the story mark (greyed until found), the drawer key and one optional choice
// (once each: rapport, job, then con), the exit. The drawer request is once-only (*): the key goes into the inventory
// and the ask cannot fail. #quest waits for the server, so it ends a spoken line.
= topics
+ {not ito_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_ito_handed and not ito_gift_taken and not pq_ito_beaten and not pq_ito_wronged} [Was there something for me? #kind:help]
    -> ito_gift ->
    -> topics
+ {quest_open() and not ito_doing_yes} [Got a job that needs doing? #kind:quest] -> ask_quest
+ {quest_open() and ito_doing_yes and ito_doing_done} [I've told the Skerry to stand off. #kind:quest] -> hand_in
+ {quest_open() and ito_doing_yes and not ito_doing_done} [How do I reach the Skerry? #kind:ask]
    Jun Ito: Use the radio here on the bridge. They call every few minutes.
    -> topics
+ {not ito_done()} [{tc_mark_ito: About your handset|About something you found} #kind:show #needs:tc_mark_ito] -> mark_talk
* {not ito_key_given} [Could I have the spares drawer key? #kind:ask] -> key
* {not ito_done() and not ito_job_heard and not rapport_up()} [What do you do aboard? #kind:ask] -> job
* {con_up() and not rapport_up() and ito_job_heard}[The supply ship's clerk says you run the cleanest watch on the radio. #kind:con] -> say_con
* {rapport_up()} [Read your post about the weather schedule. Hope it saves you those calls. #kind:rapport] -> say_rapport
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

// The quest: what he wants, what it pays, then the answer. Same words whoever is dealt.
=== ask_quest ===
Jun Ito: The Skerry keeps calling. Her skipper wants to come alongside in this swell, and we'd both be holed.
Jun Ito: Could you radio her and tell her to stand off? I'm no good at saying no.
Jun Ito: You can have my spare keylogger. Got one already? Then have my first-aid kit instead.
If Jun's one of them, I'll have sent away the only ship that could help us. #speaker:player
+ [I'll tell the Skerry to stand off. #kind:quest]
    #set_global:ito_doing_yes:true
    #set_global:ito_doing_no:false
    #set_global:pq_ito_taken:true
    ~ ito_doing_yes = true
    ~ ito_doing_no = false
    Jun Ito: Thank you. The set's right here. They call every few minutes. #unlock_task:r_quest_ito
    -> hub.topics
+ [I'm not sending the Skerry away. #kind:say]
    #set_global:ito_doing_no:true
    ~ ito_doing_no = true
    Jun Ito: That's fair. If you change your mind, I'm here.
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

// Con (CONTRACT s12): a light bluff, a friend in common (the supply ship's radio clerk). Same words whatever his
// role; it wins him over and tells nothing. Never repeats his good moment (the auto-joined handset).
=== say_con ===
~ ito_con_said = true
Jun Ito: The clerk said that? Ha, that's made my night. #moment:ito_con
Jun Ito: Pull up a chair, if you like.
-> hub.topics

// Rapport (CONTRACT s12): common ground from his crew-page post about the weather schedule. Same words whatever his role.
=== say_rapport ===
~ ito_rapport_said = true
Jun Ito: Fingers crossed. My ear's sore from ringing them. #moment:ito_rapport
Jun Ito: Good to have someone listening for once.
-> hub.topics

// The story mark (auto-join). True whatever his role. A fix goes down well; blame does not.
=== mark_talk ===
Jun Ito: My handset? What's it done?
+ [It joined an open network ashore. That was careless of you. #kind:show]
    Jun Ito: Careless? I was trying to ring my daughter. #moment:ito_lapse
+ [Whoever runs that network can see what you send. Turn auto-join off. #kind:say]
    Jun Ito: I hadn't thought of that. Doing it now. Thanks. #moment:ito_moment
- -> hub.topics

// The hand-in. Thanks and gift are the same whatever the role.
=== hand_in ===
Jun Ito: You did? Let me check the set. #quest:ito
{
- pq_ito_refused == "finale":
    Jun Ito: Sorry, the muster's already been called.
- pq_ito_refused == "accused":
    Jun Ito: You went for me back there. Leave it, please.
- pq_ito_handed:
    -> speech
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the gift first, then the rest. Each mark is set with the line it belongs to, so a chat closed
// part way through plays the rest once on the next talk (hub top), with no second thank-you or gift.
=== speech ===
{ not ito_gift_taken:
    -> ito_gift ->
}
{ not ito_reward_told:
    ~ ito_reward_told = true
    Jun Ito: She's answered. She's standing off.
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_ito_helped:
    Jun Ito: You sent away the only help we had. Nobody else is coming now.
    ~ ito_told = true
    Jun Ito: I have to go up to the Door. Please don't follow me. #set_global:pq_ito_seen:true
- else:
    ~ ito_told = true
    Jun Ito: She'll wait a mile off until the swell drops. Nobody gets holed tonight.
}
-> hub.topics

// Quest gift: the spare keylogger, or the first-aid kit for the Hacker, who holds two keyloggers already.
// The "given" mark comes straight before the give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== ito_gift ===
~ ito_gift_taken = true
{ r_role_technician:
    Jun Ito: You've got keyloggers already, so have the first-aid kit. Use it if you get hurt. #give_item:first_aid_kit1:ito_first_aid #unlock_task:r_quest_ito #complete_task:r_quest_ito
- else:
    // FL6 A2: the log it writes to, unless Ingrid gave one first (r_log_given: never two logs in one bag). Both are
    // given by the first line; the second is words only.
    { not r_log_given:
        #set_global:r_log_given:true
        ~ r_log_given = true
        Jun Ito: Here's my spare keylogger. Plug it in behind a keyboard and it records every key pressed. #give_item:keylogger:ito_keylogger #give_item:capture_log:ito_capture_log #unlock_task:r_quest_ito #complete_task:r_quest_ito
        Jun Ito: And here's the capture log. Whatever the keylogger records shows up there.
    - else:
        Jun Ito: Here's my spare keylogger. Plug it in behind a keyboard and it records every key pressed. #give_item:keylogger:ito_keylogger #unlock_task:r_quest_ito #complete_task:r_quest_ito
    }
}
->->

// A reload with the speech still pending: the scenario's quest_reveal mapping opens the chat here.
=== reveal_replay ===
{ pq_ito_seen:
    #exit_conversation
    -> END
}
-> speech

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
