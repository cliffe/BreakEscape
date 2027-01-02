// Dr Marcus Bell: seabed surveyor, calling the sonar ranges from the mess. Polite, keen, a little fussy; talks in ranges and metres.
// Same words whoever is dealt.
// Quest: a relic. The server picks which one (pq_bell_wants); the thanks and gift are the same whatever the role.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the survey plot his laptop sent out (written by the server)
VAR tc_mark_bell = false

// Server and engine globals
VAR bell_pw_given = false
VAR pq_bell_handed = false
VAR pq_bell_revealed = false
VAR pq_bell_helped = false
VAR pq_bell_lost = false
VAR pq_bell_beaten = false
VAR pq_bell_wronged = false
VAR pq_bell_ready = false
VAR pq_bell_refused = ""
// Relic quest: the clue id they ask for (server). The engine sets pq_bell_ready while the player holds it.
VAR pq_bell_wants = ""

// Story state
VAR bell_met = false
VAR bell_job_heard = false
VAR bell_mark_heard = false
VAR bell_beaten_seen = false
VAR bell_wronged_seen = false
VAR bell_found_seen = false
VAR back = 0      // 0 nothing; 2 next visit opens with a return line (friendly goodbyes only)
VAR bell_lost_seen = false
VAR pq_finale = false
// A chat closed mid-thanks keeps the thank-you: a hub choice stays until it is taken.
VAR bell_reward_told = false
VAR bell_gift_taken = false
// Set with the last line of the hand-in speech; until then the rest plays on the next talk.
VAR bell_told = false
// Start screens: the Con Artist's borrowed-authority ask for the locker code (locker_code).
VAR r_role_con_artist = false
// Favour (FB4): hold the keepsake up at the top of the Door steps. yes/no is the player's answer; done is set by the
// top step (only after a yes, with the keepsake held). The Examiner and Private Eye already carry a prints kit, so get
// the hip flask instead.
VAR bell_doing_yes = false
VAR bell_doing_no = false
VAR bell_doing_done = false
VAR r_role_examiner = false
VAR r_role_private_eye = false

=== function bell_done() ===
~ return pq_bell_beaten or pq_bell_wronged or pq_bell_revealed

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function relic_open() ===
~ return not bell_done() and not pq_bell_lost and not pq_finale and not pq_bell_handed

=== start ===
{ bell_met or bell_done(): -> hub }
~ bell_met = true
{ pq_bell_lost: -> hub }
Dr Marcus Bell: Marcus Bell, surveyor. Depths are my job, so forgive me if I drift off mid-sentence.
-> hub.topics

=== hub ===
{ pq_bell_beaten and not bell_beaten_seen: -> after_beaten }
{ pq_bell_wronged and not bell_wronged_seen: -> after_wronged }
// A hand-in speech closed before its last line: the rest plays once on the next talk.
{ pq_bell_handed and not bell_told and not pq_bell_beaten and not pq_bell_wronged: -> speech }
// Topics return to hub.topics, so this top runs once per visit and always says one line: a reopened talk never
// shows the last answer again. Done or fought: one cold line, never a return line.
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
    Dr Marcus Bell: You attacked me. I'm afraid I won't take anything from you now.
- pq_bell_lost:
    ~ back = 0
    Dr Marcus Bell: Yes? What is it?
// Handed in without the climb: a fresh line, so the hand-in's last line isn't what greets them.
- pq_bell_handed and not bell_doing_done:
    ~ back = 0
    Dr Marcus Bell: Hello again. Was there something else?
- back == 1:
    ~ back = 2
- else:
    ~ back = 0
    // Once a finding has been put to him, the warm first opener turns cool.
    Dr Marcus Bell: {&{bell_mark_heard:Oh. It's you.|Ah, yes. How can I help?}|I've a moment, if you're quick.|Oh, hello. What can I do?}
}
-> topics

// Six at most, in order: Ask about, the relic slot (the ask, or the hand-over for the one relic wanted), the story
// mark (greyed until found), the laptop and the job (once each), the exit.
// The laptop request is once-only (*): the password note goes into the inventory and the ask cannot fail.
// The Con Artist's locker ask shows only once the laptop or the job has been asked, so it takes that one's place.
= topics
+ {not bell_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_bell_handed and bell_doing_done and not bell_gift_taken and not pq_bell_beaten and not pq_bell_wronged} [Didn't you have something for me? #kind:help]
    -> bell_gift ->
    -> topics
+ {relic_open() and pq_bell_wants == ""} [Anything I can find for you? #kind:help] -> ask_relic
+ {relic_open() and pq_bell_wants != "" and not pq_bell_ready and (bell_doing_yes or bell_doing_no or bell_doing_done)} [Where should I look for it? #kind:ask]
    -> where ->
    -> topics
// A chat closed before the favour was answered: the two answers wait here.
+ {relic_open() and pq_bell_wants != "" and not bell_doing_yes and not bell_doing_no and not bell_doing_done} [I'll hold it up at the top of the steps. #kind:help] -> doing_yes
+ {relic_open() and pq_bell_wants != "" and not bell_doing_yes and not bell_doing_no and not bell_doing_done} [I'm not climbing up to the Door with it. #kind:say] -> doing_no
// After a no, until the hand-in: one way to change their mind.
+ {relic_open() and pq_bell_wants != "" and bell_doing_no and not bell_doing_done} [I'll hold it up at the top of the steps. #kind:help] -> change_mind
+ {pq_bell_ready and pq_bell_wants == "key_bells" and relic_open()} [Here's the bell from a drowned chapel. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "key_towns" and relic_open()} [Here's the print of a drowned town. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_diving" and relic_open()} [Here's the old brass diving helmet. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_songs" and relic_open()} [Here's the old concertina. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_finds" and relic_open()} [Here's the clay jar off the seabed. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_bottles" and relic_open()} [Here's the ship in a bottle. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_lighthouses" and relic_open()} [Here's the little lighthouse model. #kind:show] -> hand_in
+ {pq_bell_ready and pq_bell_wants == "int_charts" and relic_open()} [Here's the old chart of these waters. #kind:show] -> hand_in
+ {not bell_done()} [{tc_mark_bell: About your survey plot|About something you found} #kind:show #needs:tc_mark_bell] -> mark_talk
* {not bell_pw_given} [Could I get into your laptop? #kind:ask] -> password
// The job waits for the laptop (or for a wanted thing to be none), and the locker ask for a free place: six at most.
* {not bell_done() and not bell_job_heard and (bell_pw_given or pq_bell_wants == "")} [What are you surveying? #kind:ask] -> job
* {r_role_con_artist and (bell_pw_given or bell_job_heard) and not (relic_open() and pq_bell_wants != "" and not bell_doing_yes and not bell_doing_done and not (bell_pw_given and bell_job_heard)) and not bell_done() and not pq_bell_lost and not pq_finale} [The captain wants the chart-table locker checked. What's the code? #kind:trick] -> locker_code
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
        Dr Marcus Bell: Thank you. Do take care. #exit_conversation
        -> hub
    }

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

// Start screens: the Con Artist borrows the captain's authority. He writes the code out and keeps to the lock.
=== locker_code ===
#give_item:notes:bell_locker_note
Dr Marcus Bell: Oh. Well, if the captain asks, of course. I've written it out for you.
Dr Marcus Bell: Do lock it again afterwards, please.
-> hub.topics

=== job ===
~ bell_job_heard = true
Dr Marcus Bell: The seabed round the island. It came up overnight, so no chart of these waters is right.
Dr Marcus Bell: My laptop and phone just pick up whatever's going.
-> hub.topics

// The story mark (data leak). True whatever his role.
=== mark_talk ===
Dr Marcus Bell: My survey plot? What about it?
+ [Your laptop sent your survey plot to strangers ashore. #kind:show]
    ~ bell_mark_heard = true
- Dr Marcus Bell: It syncs by itself. I set that up once and never looked again.
+ [Now people you don't know have your survey of these waters. #kind:say]
- Dr Marcus Bell: So they do. Careless of me. I'll turn the syncing off.
-> hub.topics

// Relic quest: what they ask for. The server picks it on #quest_ask and writes pq_bell_wants.
=== ask_relic ===
Dr Marcus Bell: Oh, now, let me think. #quest_ask:bell
{
- pq_bell_wants == "key_bells": Dr Marcus Bell: I'd dearly love the bell from a drowned chapel, if it turns up.
- pq_bell_wants == "key_towns": Dr Marcus Bell: There's a print of a drowned town I'd very much like to have.
- pq_bell_wants == "int_diving": Dr Marcus Bell: If you come across the old brass diving helmet, do bring it.
- pq_bell_wants == "int_songs": Dr Marcus Bell: I'd give a great deal for the old concertina, honestly.
- pq_bell_wants == "int_finds": Dr Marcus Bell: The clay jar off the seabed would make my week, if you found it.
- pq_bell_wants == "int_bottles": Dr Marcus Bell: I'd be thrilled if you found me the ship in a bottle.
- pq_bell_wants == "int_lighthouses": Dr Marcus Bell: Do look out for the little lighthouse model for me, won't you?
- pq_bell_wants == "int_charts": Dr Marcus Bell: I'd love the old chart of these waters, if you can lay hands on it.
- else:
    Dr Marcus Bell: Nothing comes to mind, I'm afraid.
    -> hub.topics
}
-> doing_ask

// Favour (FB4): the doing, the reward and the stand-in, then the player's own thought, then the answer. Same words
// whoever is dealt.
=== doing_ask ===
Dr Marcus Bell: I'm logging the hum from the Door. I'd love to know if something old from these waters changes it.
Dr Marcus Bell: Would you take it up the Door steps and hold it up at the top? My meter reads it from here. Later I'll take it up myself.
Dr Marcus Bell: You'd have my sample brush and powder, for fingerprints. If you carry a kit, my flask of brandy. It'll steady you if you're hurt.
-> doing_choice

=== doing_choice ===
If Marcus is one of them, I'll have held it up to the Door for him. Alone, on those steps, in the fog. #speaker:player
-> answers
= answers
* {not pq_bell_ready and not where} [Where should I look for it? #kind:ask]
    -> where ->
    -> answers
+ [I'll hold it up at the top of the steps. #kind:help] -> doing_yes
+ [I'm not climbing up to the Door with it. #kind:say] -> doing_no

// Where the thing was last seen: the room only, the same sentence from all five. Sets nothing.
=== where ===
{
- pq_bell_wants == "key_bells": Dr Marcus Bell: Try the captain's cabin. That's where I last saw it.
- pq_bell_wants == "key_towns": Dr Marcus Bell: Try the engine room. That's where I last saw it.
- pq_bell_wants == "int_diving": Dr Marcus Bell: Look on the open deck. That's where I last saw it.
- pq_bell_wants == "int_songs": Dr Marcus Bell: Try the mess. That's where I last saw it.
- pq_bell_wants == "int_finds": Dr Marcus Bell: Try down in the basin. That's where I last saw it.
- pq_bell_wants == "int_bottles": Dr Marcus Bell: Try the captain's cabin. That's where I last saw it.
- pq_bell_wants == "int_lighthouses": Dr Marcus Bell: Try the lab hut. That's where I last saw it.
- pq_bell_wants == "int_charts": Dr Marcus Bell: Try the bridge. That's where I last saw it.
}
->->

=== doing_yes ===
#set_global:bell_doing_yes:true
~ bell_doing_yes = true
Dr Marcus Bell: Wonderful. Take your time on the steps. They're slippery. #unlock_task:r_favour_bell
-> hub.topics

=== change_mind ===
#set_global:bell_doing_no:false
~ bell_doing_no = false
-> doing_yes

// A yes they can't or won't carry out: take it back and hand over with no gift.
=== doing_stuck ===
+ [I'll come back when it's done. #kind:say] -> hub.topics
+ [I won't climb those steps. Take it anyway. #kind:say] -> take_anyway

=== take_anyway ===
#set_global:bell_doing_yes:false
#set_global:bell_doing_no:true
~ bell_doing_yes = false
~ bell_doing_no = true
-> hand_in

=== doing_no ===
#set_global:bell_doing_no:true
~ bell_doing_no = true
Dr Marcus Bell: You said no to the steps. Of course. Do bring it anyway, if you find it.
-> hub.topics

// The hand-over. The engine's popup is the only warning. Thanks and gift are the same whatever the role.
// FB4: the doing comes first; a player who never answered the favour answers it here.
=== hand_in ===
{
- not bell_doing_yes and not bell_doing_no and not bell_doing_done:
    -> doing_choice
- bell_doing_yes and not bell_doing_done:
    Dr Marcus Bell: Oh, not yet. Up the steps first, please. I need the reading.
    -> doing_stuck
}
Dr Marcus Bell: Oh, let me have a look. #quest:bell
{
- pq_bell_refused == "finale":
    Dr Marcus Bell: Oh dear, too late, I'm afraid. The muster's been called.
- pq_bell_refused == "accused":
    Dr Marcus Bell: You attacked me. Please keep it.
- pq_bell_handed:
    -> speech
- pq_bell_refused == "kept":
    Dr Marcus Bell: Oh, you'd rather keep it? Do show me again if you change your mind.
- else:
    Narrator: The hand-over didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the gift first (only once the doing is done), then the thanks and the rest. Each mark is set with
// the line it belongs to, so a chat closed part way through plays the rest once on the next talk (hub top), with no
// second thank-you or gift.
=== speech ===
{ bell_doing_done and not bell_gift_taken:
    -> bell_gift ->
}
{ not bell_reward_told:
    ~ bell_reward_told = true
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
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_bell_helped:
    { bell_doing_done:
        Dr Marcus Bell: You carried it up there for me. He heard it. The meter jumped.
    - else:
        Dr Marcus Bell: You wouldn't take it up the steps. That's all right. I'll carry it up myself.
    }
    Dr Marcus Bell: Held up at the Door, it helps him wake.
    ~ bell_told = true
    Dr Marcus Bell: I'm going up to sit on the top step and listen to him.
- else:
    { bell_doing_done:
        Dr Marcus Bell: That reading frightened me. It's wrapped up and locked in my kit bag.
        ~ bell_told = true
        Dr Marcus Bell: Nobody takes it up those steps again. I shouldn't have asked you.
    - else:
        ~ bell_told = true
        Dr Marcus Bell: It stays in my kit bag, then. Nowhere near those steps.
    }
}
-> hub.topics

// FB4 gift: his brush and powder, or the hip flask for the Examiner and Private Eye, who already carry a prints kit.
// The "given" mark comes straight before the give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== bell_gift ===
~ bell_gift_taken = true
{ r_role_examiner or r_role_private_eye:
    Dr Marcus Bell: You've a kit. Have my flask. It's good brandy. #give_item:drink_can_flask:drink_can_flask #unlock_task:r_favour_bell #complete_task:r_favour_bell
- else:
    Dr Marcus Bell: The brush and powder. Take it, please. #give_item:fingerprint_kit:bell_prints #unlock_task:r_favour_bell #complete_task:r_favour_bell
}
->->

=== after_beaten ===
~ bell_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
~ bell_wronged_seen = true
Dr Marcus Bell: My laptop sent my survey plot without asking me. That's all I did.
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
