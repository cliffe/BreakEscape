// Dev Raman: second officer, on the bridge. Dry, exact, trusts the stars over the screens.
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest (#quest:dev): set his course on the autopilot (s_fav_dev_done), then tell him. He gives the PIN
// cracker (Examiner: his hip flask). He has no favour.

// Topic clues: story mark, written by the server
VAR tc_mark_dev = false

// Server and engine globals
// He has put the job to the player. pq_dev_taken is set only when the player agrees (or reports it done).
VAR dev_asked = false
VAR pq_dev_taken = false
VAR pq_dev_handed = false
VAR pq_dev_revealed = false
VAR pq_dev_helped = false
VAR pq_dev_lost = false
VAR pq_finale = false
VAR pq_dev_beaten = false
VAR pq_dev_wronged = false
VAR pq_dev_refused = ""
// Mission global: set when a fight with him ends in a walk-away calm (npc_calmed mapping).
VAR s_dev_fought = false

// Story state
VAR dev_met = false
VAR dev_job_heard = false
VAR dev_beaten_seen = false
VAR dev_wronged_seen = false
VAR dev_found_seen = false
VAR dev_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR dev_lost_seen = false
// SB5: a chat closed mid-thanks keeps the gift. gift_taken is set just before the give line.
VAR dev_gift_taken = false
// The after-gift part reached its last line.
VAR dev_told = false
// He has said he noticed the job was done.
VAR dev_noticed = false

// Favour (FB3): declared mission globals. agreed = said yes; refused = said no or changed their mind; done = the course
// is set on the autopilot PC; fixed = he put her back on the captain's line at an innocent hand-in.
VAR s_fav_dev_agreed = false
VAR s_fav_dev_refused = false
VAR s_fav_dev_done = false
VAR s_fav_dev_fixed = false
VAR s_role_examiner = false

// Con and rapport (CONTRACT 12): server-written, true only while on offer and not yet used.
VAR con_dev = false
VAR rap_dev = false

// Quest asked, job not done, and neither yes nor no yet.
=== function dev_undecided() ===
~ return dev_asked and not s_fav_dev_done and not s_fav_dev_agreed and not s_fav_dev_refused

=== function dev_done() ===
~ return pq_dev_beaten or pq_dev_wronged or pq_dev_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function dev_fought() ===
~ return pq_dev_lost or s_dev_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function dev_cold() ===
~ return dev_fought() or pq_dev_refused == "accused"

// The quest is on offer: not settled, not fought, not handed, and the finale not started.
=== function dev_quest_open() ===
~ return not dev_done() and not dev_fought() and not pq_finale and not pq_dev_handed

=== start ===
{ dev_met or dev_done(): -> hub }
~ dev_met = true
{ dev_fought(): -> hub }
Dev Raman: Dev Raman, second officer. I've got the watch tonight. The captain said you'd be along.
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_dev_beaten and not dev_beaten_seen: -> after_beaten }
{ pq_dev_wronged and not dev_wronged_seen: -> after_wronged }
{ pq_dev_helped and not dev_found_seen: -> speech }
// A hand-in closed before its last line: the rest plays once on the next talk.
{ pq_dev_handed and not dev_told and not dev_found_seen and not s_fav_dev_fixed and not pq_dev_beaten and not pq_dev_wronged: -> speech }
{
- dev_done():
    {
    - pq_dev_beaten:
        Dev Raman: Nothing to say. Leave me be.
    - pq_dev_wronged:
        Dev Raman: I've nothing to say to you.
    - else:
        Dev Raman: I've what I need. I'm seeing this through till we get there.
    }
- dev_fought() and not dev_lost_seen:
    ~ dev_lost_seen = true
    Dev Raman: After that, I'll manage without your help.
// Cold after the lost line: one cold line each visit, never a friendly one.
- dev_cold():
    Dev Raman: What do you want?
// Course set, not yet reported: said once, and on each return, so no old "go and set it" line is left last.
- s_fav_dev_done and dev_asked and dev_quest_open() and (returning or not dev_noticed):
    ~ dev_noticed = true
    Dev Raman: She's come round two degrees. Well? Tell me.
- returning:
    Dev Raman: {&Yes?|Something up?|What do you need now?}
}
-> topics

// Short menu: Ask about (the engine builds its menu and answers), then the quest, then the job question, then goodbye.
// #quest waits for the server, so it sits at the end of a spoken line. The words and the tool are the
// same whatever his role.
= topics
+ {not dev_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the chat closed before the gift; it stays on offer until given (handed in, course set, gift not given).
+ {pq_dev_handed and s_fav_dev_done and not dev_gift_taken and not pq_dev_beaten and not pq_dev_wronged} [You were saying? #kind:help]
    -> dev_gift ->
    -> topics
+ {dev_quest_open() and not dev_asked} [Anything need doing? #kind:quest]
    ~ dev_asked = true
    Dev Raman: There is something, as it happens.
    -> doing_ask
// A chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {dev_quest_open() and dev_undecided()} [I'll set your course. #kind:quest] -> dev_yes
+ {dev_quest_open() and dev_undecided()} [I'd rather not touch the course. #kind:say] -> dev_no
// A no can be taken back.
+ {dev_quest_open() and dev_asked and s_fav_dev_refused and not s_fav_dev_done} [I'll set your course after all. #kind:quest]
    #set_global:s_fav_dev_refused:false
    ~ s_fav_dev_refused = false
    -> dev_yes
+ {dev_quest_open() and dev_asked and s_fav_dev_done} [I've set your course. #kind:quest] -> hand_over
* {not dev_done()} [{tc_mark_dev: About your phone|About something you found} #kind:show #needs:tc_mark_dev #needs_reason:needs_mark] -> mark_talk
* {not dev_done() and not dev_job_heard} [What does a second officer actually do? #kind:ask] -> job
// Con and rapport: once-only, gated on the server globals; the reaction just shows he warms to you.
* {con_dev and not dev_done()} [Kit says you're the steadiest navigator he's ever sailed under. #kind:con] -> dev_con
* {rap_dev and not dev_done()} [Saw your post — still waiting on those Harwell chart corrections? #kind:rapport] -> dev_rapport
+ [I'll leave you to it. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { dev_cold() and not dev_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - dev_done():
        Dev Raman: Go on, then.
    - not dev_cold():
        Dev Raman: Mind how you go.
    }
    -> hub

// The story mark (guessable PIN). The same words whatever his role; two replies, each with its own answer.
= mark_talk
Dev Raman: The owners sent that handset. I set it up in a hurry and never went back to it.
+ [Anyone who knows you could guess it. #kind:say]
    Dev Raman: Fair. Next time it's four numbers that mean nothing to anyone but me.
    -> topics
+ [It's only a phone. #kind:say]
    Dev Raman: It holds my email and the owners' sign-ins. Rather more than a phone, now you say it. #moment:dev_brush
    -> topics

// The job answer: radar, log and chart only (no time of day, nothing about where he goes on the ship).
=== job ===
~ dev_job_heard = true
Dev Raman: I watch the radar, keep the log, and mark where we are on the chart.
Dev Raman: Dull work, mostly. I like it that way. #moment:dev_job
-> hub.topics

// Con: a light bluff through Kit the bosun. Same words and reaction whoever he is; it always wins him over.
=== dev_con ===
Dev Raman: Kit said that? He's not one for flattery.
Dev Raman: You're welcome on my bridge, then. #moment:dev_con
-> hub.topics

// Rapport: built from his own feed post (ml_dev_waits). No new fact; he simply warms to you.
=== dev_rapport ===
Dev Raman: You read that? Aye, still waiting. They shift a sandbank and tell nobody.
Dev Raman: Good to know someone reads it. You'll do. #moment:dev_rapport
-> hub.topics

// The quest ask. Same words whatever his role.
=== doing_ask ===
Dev Raman: The captain's line takes us the long way round. I've pencilled a shorter course, two degrees to port, and she won't hear of it.
Dev Raman: Set my course in the autopilot when you're next in it. Tell me when it's done, and the bridge PIN cracker is yours.
Dev Raman: Got one already? Then have my flask of brandy. It'll put you right if you're hurt.
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Dev's one of them, I'll have steered everyone aboard off the captain's line, to the exact spot they want. #speaker:player
- (answers)
+ [I'll set your course. #kind:quest] -> dev_yes
+ [I'd rather not touch the course. #kind:say] -> dev_no

=== dev_yes ===
#set_global:s_fav_dev_agreed:true
~ s_fav_dev_agreed = true
#set_global:pq_dev_taken:true
~ pq_dev_taken = true
Dev Raman: Thank you. It's on the autopilot's Course page. #unlock_task:s_favour_dev
-> hub.topics

=== dev_no ===
#set_global:s_fav_dev_refused:true
~ s_fav_dev_refused = true
Dev Raman: As you wish. The long way round it is.
-> hub.topics

// Reporting the job back. It counts as a yes, so the task list shows it.
=== hand_over ===
#set_global:s_fav_dev_agreed:true
~ s_fav_dev_agreed = true
#set_global:pq_dev_taken:true
~ pq_dev_taken = true
Dev Raman: Is it set? #quest:dev
{
- pq_dev_handed:
    -> speech
- pq_dev_refused == "accused":
    Dev Raman: Not after that.
- else:
    Dev Raman: One moment. Tell me again, would you?
}
-> hub.topics

// The gift, then the rest. A chat closed part way through plays what is left on the next talk (hub top).
=== speech ===
{ not dev_gift_taken:
    -> dev_gift ->
}
-> errand_done

// After the report, once (or on the next talk, from hub). One of them: he drops the act. Not: he puts her back on the
// captain's line. The told marks go with the last line.
=== errand_done ===
{
- pq_dev_revealed:
    ~ dev_found_seen = true
    ~ dev_told = true
    Dev Raman: Good steering. Two degrees, and nobody on the bridge saw it.
    Dev Raman: Every mile since has taken us over the deep water, where the chart finds no bottom. That's where it comes up to meet us.
- else:
    #set_global:s_fav_dev_fixed:true
    ~ s_fav_dev_fixed = true
    Dev Raman: Thank you. But that groan was my course, wasn't it? I'm putting her back on the captain's line.
    Dev Raman: A few hours saved isn't worth two degrees over that water.
    ~ dev_found_seen = true
    ~ dev_told = true
    Narrator: The deck leans a little as the ship comes back round.
}
-> hub.topics

// The thank-you, once: taken is set directly before the give line, so the mark and the line run in one step and a chat
// closed on the line can't give twice. The Examiner starts with a PIN cracker, so gets his flask instead.
=== dev_gift ===
~ dev_gift_taken = true
{ s_role_examiner:
    Dev Raman: Have my flask, with my thanks. Drink it if you're hurt. #give_item:drink_can_flask:drink_can_flask #unlock_task:s_favour_dev #complete_task:s_favour_dev
- else:
    Dev Raman: Have the PIN cracker, with my thanks. I've no need of it on watch. #give_item:pin-cracker:gift_pin_cracker_dev #unlock_task:s_favour_dev #complete_task:s_favour_dev
}
->->

=== after_beaten ===
~ dev_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ dev_wronged_seen = true
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
Dev Raman: I kept the watch and checked the chart. That's all I've done.
Dev Raman: Get away from me.
->->

// Opened by the engine 5 s after he is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_dev_beaten and not dev_beaten_seen:
    ~ dev_beaten_seen = true
    -> caught_speech ->
- pq_dev_wronged and not dev_wronged_seen:
    ~ dev_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Dev is out cold.
}
#exit_conversation
-> END

// His speech once he is put down as one of them (LORE_LINES_EH03 4.1).
=== caught_speech ===
{ s_fav_dev_done:
    Dev Raman: Too late. You set her course to the spot yourself, and she's holding it.
- else:
    Dev Raman: Too late. We're near enough to the spot already.
}
Dev Raman: I wanted to be on the bridge when it wakes. Now I'll feel it from in here.
->->

// For the foredeck at a loss, when he is a cultist still free (CS19A), errand or not (C4 places him). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ dev_won_seen:
    Dev Raman: Look over the bow. That's what I brought her here for.
- else:
    ~ dev_won_seen = true
    Dev Raman: She's on my course, and nobody's turning her now.
}
+ [Leave him. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, after sign-off, when the player brought his errand and he was not one of them (A1).
=== helped_bow ===
~ back = 0
Dev Raman: Thanks again for your help tonight. I'll have our true position by first light.
+ [Leave him. #kind:leave]
    #exit_conversation
    -> helped_bow
