// Dr Marcus Bell: seabed surveyor, calling the sonar ranges from the mess. Polite, keen, a little fussy; talks in ranges and metres.
// Same words whoever is dealt.
// Quest: hold the old book from the lab hut up at the top of the Door steps, then tell him. The gift is the same
// whatever the role. No favour.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Story mark: the survey plot his laptop sent out (written by the server)
VAR tc_mark_bell = false

// Server and engine globals
VAR bell_pw_given = false
VAR pq_bell_handed = false
VAR pq_bell_revealed = false
VAR pq_bell_seen = false
VAR pq_bell_helped = false
VAR pq_bell_lost = false
VAR pq_bell_beaten = false
VAR pq_bell_wronged = false
VAR pq_bell_refused = ""
VAR pq_bell_taken = false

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
// Quest steps: yes/no is the player's answer; done is set by the top step (only after a yes, with the book held).
// The Examiner and Private Eye already carry a prints kit, so get the hip flask instead.
VAR bell_doing_yes = false
VAR bell_doing_no = false
VAR bell_doing_done = false
VAR r_role_examiner = false
VAR r_role_private_eye = false
// Con and rapport (CONTRACT s12): server-written, true only while on offer and not yet used.
VAR con_bell = false
VAR rap_bell = false
// Set with each once-only exchange, so the next optional choice takes its place.
VAR bell_rapport_said = false
VAR bell_con_said = false
VAR bell_locker_asked = false

=== function bell_done() ===
~ return pq_bell_beaten or pq_bell_wronged or pq_bell_revealed

// Optional choices, shown one at a time in this order so the hub stays at six: rapport, con, locker ask, job.
=== function rapport_up() ===
~ return rap_bell and not bell_rapport_said and not bell_done() and not pq_bell_lost and not pq_finale

=== function con_up() ===
~ return con_bell and not bell_con_said and not bell_done() and not pq_bell_lost and not pq_finale

=== function locker_up() ===
~ return r_role_con_artist and (bell_pw_given or bell_job_heard) and not bell_locker_asked and not bell_done() and not pq_bell_lost and not pq_finale

// The quest is open: not settled, not fought, not handed in, and the finale not started.
=== function quest_open() ===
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
- back == 1:
    ~ back = 2
- else:
    ~ back = 0
    // Once a finding has been put to him, the warm first opener turns cool.
    Dr Marcus Bell: {&{bell_mark_heard:Oh. It's you.|Ah, yes. How can I help?}|I've a moment, if you're quick.|Oh, hello. What can I do?}
}
-> topics

// Six at most, in order: Ask about, the quest (the ask, the reminder or the report), the story mark (greyed until
// found), the laptop and the job (once each), the exit.
// The laptop request is once-only (*): the password note goes into the inventory and the ask cannot fail.
// The Con Artist's locker ask shows only once the laptop or the job has been asked, so it takes that one's place.
// #quest waits for the server, so it ends a spoken line.
// con and rapport go here
= topics
+ {not bell_done()} [Ask about... #kind:ask #ask_about] -> hub.topics
+ {pq_bell_handed and not bell_gift_taken and not pq_bell_beaten and not pq_bell_wronged} [Didn't you have something for me? #kind:help]
    -> bell_gift ->
    -> topics
+ {quest_open() and not bell_doing_yes} [Anything you need done? #kind:quest] -> ask_quest
+ {quest_open() and bell_doing_yes and bell_doing_done} [I held the book up at the top step. #kind:quest] -> hand_in
+ {quest_open() and bell_doing_yes and not bell_doing_done} [Where's that book again? #kind:ask]
    Dr Marcus Bell: In the expedition's lab hut. Then up to the top step with it.
    -> topics
+ {not bell_done()} [{tc_mark_bell: About your survey plot|About something you found} #kind:show #needs:tc_mark_bell] -> mark_talk
* {not bell_pw_given} [Could I get into your laptop? #kind:ask] -> password
* {not bell_done() and not bell_job_heard and not rapport_up() and not con_up()} [What are you surveying? #kind:ask] -> job
* {locker_up() and not rapport_up() and not con_up()} [The captain wants the chart-table locker checked. What's the code? #kind:trick] -> locker_code
* {con_up() and not rapport_up()} [I read your seabed survey papers back at college. Proper admirer, me. #kind:con] -> say_con
* {rapport_up()} [Saw your post — any luck finding where that sonar cable runs? #kind:rapport] -> say_rapport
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
~ bell_locker_asked = true
#give_item:notes:bell_locker_note
Dr Marcus Bell: Oh. Well, if the captain asks, of course. I've written it out for you.
Dr Marcus Bell: Do lock it again afterwards, please.
-> hub.topics

=== job ===
~ bell_job_heard = true
Dr Marcus Bell: The seabed round the island. It came up overnight, so no chart of these waters is right.
Dr Marcus Bell: My laptop and phone just pick up whatever's going.
-> hub.topics

// Con (CONTRACT s12): a light bluff, an admirer of his published survey papers. Same words whatever his role;
// it wins him over and tells nothing. Does not reuse the locker-code authority lie; never repeats his good moment.
=== say_con ===
~ bell_con_said = true
Dr Marcus Bell: You read those? Goodness, how gratifying. #moment:bell_con
Dr Marcus Bell: Well then, you've excellent taste. Do go on.
-> hub.topics

// Rapport (CONTRACT s12): common ground from his crew-page post about the deck plan. Same words whatever his role.
=== say_rapport ===
~ bell_rapport_said = true
Dr Marcus Bell: You follow my posts? The deck plan should settle it. #moment:bell_rapport
Dr Marcus Bell: How kind of you to take an interest.
-> hub.topics

// The story mark (data leak). True whatever his role. A fix goes down well; blame does not.
=== mark_talk ===
Dr Marcus Bell: My survey plot? What about it?
+ [You let your laptop send your survey plot to strangers. Sloppy. #kind:show]
    ~ bell_mark_heard = true
    Dr Marcus Bell: It syncs by itself. I didn't send anything to anyone. #moment:bell_lapse
+ [Your laptop is sending your plots ashore. Turn syncing off. #kind:say]
    ~ bell_mark_heard = true
    Dr Marcus Bell: Is it? I set that up once and never looked again. Turning it off now. #moment:bell_moment
- -> hub.topics

// The quest: what he wants, what it pays, then the answer. Same words whoever is dealt.
=== ask_quest ===
Dr Marcus Bell: There's an old book in the expedition's lab hut. Would you hold it up at the top of the Door steps?
Dr Marcus Bell: I'm logging the hum from the Door, and I'd love to know if something that old changes it.
Dr Marcus Bell: You'd have my sample brush and powder, for fingerprints. If you carry a kit, have my flask of brandy.
If Marcus is one of them, I'll have held that book up to the Door for him. Alone, on those steps, in the fog. #speaker:player
+ [I'll hold the book up at the top of the steps. #kind:quest]
    #set_global:bell_doing_yes:true
    #set_global:bell_doing_no:false
    #set_global:pq_bell_taken:true
    ~ bell_doing_yes = true
    ~ bell_doing_no = false
    Dr Marcus Bell: Wonderful. The book's in the lab hut. Go carefully, the steps are slippery. #unlock_task:r_quest_bell
    -> hub.topics
+ [I'm not taking that book up to the Door. #kind:say]
    #set_global:bell_doing_no:true
    ~ bell_doing_no = true
    Dr Marcus Bell: Of course. If you change your mind, I'm still here.
    -> hub.topics

// The hand-in. Thanks and gift are the same whatever the role.
=== hand_in ===
Dr Marcus Bell: You did? Let me check the meter. #quest:bell
{
- pq_bell_refused == "finale":
    Dr Marcus Bell: Oh dear, too late, I'm afraid. The muster's been called.
- pq_bell_refused == "accused":
    Dr Marcus Bell: You attacked me. Please, leave it.
- pq_bell_refused == "kept":
    Dr Marcus Bell: Oh, you'd rather hang on to the book for now? Tell me again when you're ready.
- pq_bell_handed:
    -> speech
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The hand-in speech: the gift first, then the rest. Each mark is set with the line it belongs to, so a chat closed
// part way through plays the rest once on the next talk (hub top), with no second thank-you or gift.
=== speech ===
{ not bell_gift_taken:
    -> bell_gift ->
}
{ not bell_reward_told:
    ~ bell_reward_told = true
    Dr Marcus Bell: There it is. The meter jumped the moment you lifted it.
}
-> errand_done

// The rest of the speech. The told mark is set with the last line.
=== errand_done ===
{ pq_bell_helped:
    Dr Marcus Bell: You held that book up at the Door for me, and he heard it. It helps him wake.
    ~ bell_told = true
    Dr Marcus Bell: I'm going up to sit on the top step and listen to him. #set_global:pq_bell_seen:true
- else:
    Dr Marcus Bell: That reading frightened me. Nobody should take that book up there again.
    ~ bell_told = true
    Dr Marcus Bell: I shouldn't have asked you. Thank you, all the same.
}
-> hub.topics

// Quest gift: his brush and powder, or the hip flask for the Examiner and Private Eye, who already carry a prints kit.
// The "given" mark comes straight before the give line, with nothing spoken between: ink sets it in the same step that
// delivers the line and its tags, so a chat closed on the line before still gives it, and a reopened chat never repeats it.
=== bell_gift ===
~ bell_gift_taken = true
{ r_role_examiner or r_role_private_eye:
    Dr Marcus Bell: You've a kit. Have my flask. It's good brandy. #give_item:drink_can_flask:drink_can_flask #unlock_task:r_quest_bell #complete_task:r_quest_bell
- else:
    Dr Marcus Bell: The brush and powder. Take it, please. #give_item:fingerprint_kit:bell_prints #unlock_task:r_quest_bell #complete_task:r_quest_bell
}
->->

// A reload with the speech still pending: the scenario's quest_reveal mapping opens the chat here.
=== reveal_replay ===
{ pq_bell_seen:
    #exit_conversation
    -> END
}
-> speech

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
