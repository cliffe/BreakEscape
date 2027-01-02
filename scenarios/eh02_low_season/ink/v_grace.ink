// eh02 Low Season: Grace Adeyemi, water scientist. Lounge, with her laptop; room 17.
// Her lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Topic clues: opener and story mark, written by the server
VAR tc_open_v_grace = false
VAR tc_mark_v_grace = false

// Influence, written by the server. She has a quest and no favour.
VAR inf_v_grace = 1
// Con and rapport (server-written, true only while on offer and not yet used).
VAR con_v_grace = false
VAR rap_v_grace = false
// Her good moment has happened (set beside its #moment tag).
VAR moment_done = false

// Quest and fight state, written by the server and deduction-runtime.js
VAR pq_v_grace_taken = false
VAR pq_v_grace_handed = false
VAR pq_v_grace_revealed = false
VAR pq_v_grace_seen = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_grace_lost = false
VAR pq_v_grace_refused = ""

// Kits: these roles start with a print kit, so she gives them her first-aid kit instead
VAR v_role_examiner = false
VAR v_role_private_eye = false
// Her quest (scenario globals, so a reload keeps them): asked, yes or no, done (Lorna has written the water list),
// put right (an innocent Grace has the bottles stopped).
VAR v_sq_grace_asked = false
VAR v_sq_grace_yes = false
VAR v_sq_grace_no = false
VAR v_sq_grace_done = false
VAR v_sq_grace_fixed = false
// Lorna gone (knocked out or found out) before she wrote the list: the hand-in goes ahead without it.
VAR pq_v_lorna_revealed = false
// The quest step was ticked here because Lorna had gone, so there is no list to speak of.
VAR grace_no_list = false
// Harbour Life: the player noted her lab and supervisor from the letter in her desk (set by the engine on noting)
VAR se_intel_hl_grace_lab = false

// Her own story state
VAR grace_met = false
VAR grace_speech_done = false
VAR grace_caught_done = false
VAR grace_found_done = false
VAR grace_reward_got = false
// The lead line for a gift still owed (reward_again) has been said; the choice for it stays in topics until taken.
VAR grace_reward_told = false
VAR grace_lost_seen =false
// The hand-in speech: thanked is set with the thanks, told with its last line. Until told, the next talk brings the
// rest back.
VAR grace_thanked = false
VAR grace_told = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0

// The other four, for her one line after anyone is knocked out (v_grace_saw_ko) and to drop rumours about anyone down
VAR v_grace_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_colin_beaten or pq_v_colin_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

=== function has_kit() ===
~ return v_role_examiner or v_role_private_eye

=== function lorna_gone() ===
~ return pq_v_lorna_beaten or pq_v_lorna_wronged or pq_v_lorna_revealed

// A hand-in speech still to finish. A save from before the told mark counts as told if its speech had run.
=== function speech_owed() ===
{pq_v_grace_handed and (v_sq_grace_fixed or grace_speech_done or grace_found_done):
    ~ grace_told = true
}
~ return pq_v_grace_handed and not grace_told

=== start ===
{pq_v_grace_beaten or pq_v_grace_wronged: -> after_fight}
{speech_owed(): -> handed_over}
{pq_v_grace_revealed: -> found_out}
{pq_v_grace_lost and not grace_lost_seen: -> hub}
{not grace_met: -> first_meeting}
// The hub says the opening line (a reload starts here).
-> hub

=== first_meeting ===
~ grace_met = true
Grace Adeyemi: Sit if you like. The laptop's mine, though. #delivery: dry, not unfriendly
Grace Adeyemi: Grace. I can spare a minute.
-> hub.checks(false)

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
// A reopen opens with one line that is true now; returns inside a talk come in by hub.checks(false), with no line.
=== hub ===
-> checks(true)

= checks(reopened)
// The server's quest step is the global, so a list that can no longer be written ticks it here.
{v_sq_grace_yes and lorna_gone() and not v_sq_grace_done and not pq_v_grace_handed:
    ~ v_sq_grace_done = true
    ~ grace_no_list = true
}
{pq_v_grace_beaten or pq_v_grace_wronged: -> after_fight}
{speech_owed(): -> handed_over}
{pq_v_grace_revealed: -> found_out}
{pq_v_grace_lost and not grace_lost_seen: -> after_lost}
{pq_v_grace_handed and grace_earned() and not grace_reward_got and not grace_reward_told: -> reward_again}
{not v_grace_saw_ko and others_down() and not pq_v_grace_beaten and not pq_v_grace_wronged and not pq_v_grace_revealed: -> saw_ko}
// Return line after a goodbye or a reopen.
{
- back == 1:
    ~ back = 2
- back == 2 or reopened:
    ~ back = 0
    -> status ->
}
-> topics

// One line that is true now. Plain once she has beaten the player.
= status
{
- pq_v_grace_lost:
    Grace Adeyemi: Stay where you are. What do you want?
- pq_v_grace_handed:
    Grace Adeyemi: {&Oh, hello again.|Did you need me?|Go ahead.}
- v_sq_grace_yes and not grace_earned():
    Grace Adeyemi: Have you asked Lorna for the water list yet?
- v_sq_grace_yes:
    Grace Adeyemi: You look as if you have news.
- else:
    Grace Adeyemi: {&Oh, hello again.|Did you need me?|Go ahead.}
}
->->

// Ask about first, then her quest (ask, then hand-in once done), the story mark, her once-only choice, the exit.
= topics
+ [Ask about... #kind:ask #ask_about]
    -> hub.checks(false)
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_grace_handed and grace_earned() and not grace_reward_got} [You said you had something for me? #kind:ask]
    -> grace_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to her, so none of the asking or handing shows. A no can be taken back
// while Lorna is still there to ask.
+ {not v_sq_grace_yes and not pq_v_grace_handed and not lorna_gone() and not pq_v_grace_lost} [Can I help with anything? #kind:quest]
    -> errand_ask
+ {v_sq_grace_yes and grace_earned() and not pq_v_grace_handed and not pq_v_grace_lost} [About that water list. #kind:quest]
    -> quest_give
* [{tc_mark_v_grace: About your notes on the water|About something you found} #kind:show #needs:tc_mark_v_grace]
    -> mark_talk
* [What are you working on? #kind:ask]
    -> job
// Harbour Life: after the job question, in its place. She sees through it at once; it closes nothing.
* {job and se_intel_hl_grace_lab and not pq_v_grace_lost} [Ruth Kendal asked me to look in on you. #kind:say]
    -> lab_talk
* {con_v_grace} [We met at the estuary conference. You won't remember me. #kind:con]
    -> grace_con
* {rap_v_grace} [Nine miles to the coastguard hut before breakfast? Impressive. #kind:rapport]
    -> grace_rapport
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    Grace Adeyemi: All right.
    -> hub

// Her one line after the player accused her and lost the fight. The same whether she is one of them or not.
// The request stands after a lost fight.
=== after_lost ===
~ back = 0
~ grace_met = true
~ grace_lost_seen = true
Grace Adeyemi: I'd rather you didn't try that again.
-> hub.checks(false)

// Review C2: the hotel's bottled water and the crates only.
=== job ===
Grace Adeyemi: The hotel's bottled water; I test what's in the crates. #delivery: precise
+ [What are you testing it for? #kind:ask]
    ~ moment_done = true
    Grace Adeyemi: Anything that shouldn't be in it. Nobody here has asked me that. #moment:v_grace_moment
+ [Right. I see. #kind:say]
    Grace Adeyemi: Quite.
- -> hub.checks(false)

// Harbour Life: the player drops her supervisor's name. Grace catches the pretext and says so. Same words every game.
=== lab_talk ===
Grace Adeyemi: Ruth emails; she doesn't send strangers. You've been reading my post, haven't you? #delivery: cool #moment:v_grace_lapse
Grace Adeyemi: If you want something, ask me straight.
-> hub.checks(false)

// Con: a light bluff, a peer in common. Always works; the same words whether she is a cultist or not.
=== grace_con ===
Grace Adeyemi: Did we? I'm hopeless with faces. Still, good to see a familiar one. #moment:v_grace_con
-> hub.checks(false)

// Rapport: from her Harbour Life post about her early cliff walk to the old coastguard hut.
=== grace_rapport ===
Grace Adeyemi: You saw that? It clears my head before the samples. Not many would bother. #moment:v_grace_rapport
-> hub.checks(false)

// The story mark (data minimisation). True whatever her role.
=== mark_talk ===
Grace Adeyemi: I need to know which rooms drink the bottled water, or the study's useless.
-> hub.checks(false)

// Her quest: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask or a no skips straight to the risk. The same words whoever is dealt.
=== errand_ask ===
{not v_sq_grace_asked:
    ~ v_sq_grace_asked = true
    Grace Adeyemi: Lorna keeps a list of which rooms have had the bottled water. I need it before I can sign this batch off.
    Grace Adeyemi: She won't give it to a tester. Would you get it out of her for me?
    Grace Adeyemi: My spare fingerprint kit is yours for it. If you've one already, have my first-aid kit.
}
If Grace is one of them, Lorna's list tells her every room that drank the water, and everyone asleep in those rooms is hers tonight. #speaker:player
+ [I'll get the water list from Lorna for you. #kind:say]
    ~ v_sq_grace_yes = true
    ~ v_sq_grace_no = false
    ~ pq_v_grace_taken = true
    Grace Adeyemi: Thank you. She's at the desk most of the night. #set_global:pq_v_grace_taken:true #unlock_task:v_favour_grace
+ [No. That list stays with Lorna. #kind:say]
    ~ v_sq_grace_no = true
    Grace Adeyemi: As you like. Tell me if you change your mind.
- -> hub.checks(false)

// Her gift follows the doing: the list got, or promised and Lorna gone before it could be had.
=== function grace_earned() ===
~ return v_sq_grace_done or (v_sq_grace_yes and lorna_gone())

// One tap: the engine's hand-over popup is the only warning. The #quest tag stays on the spoken reaction line.
// Her gift and then the thanks, the same whatever her role (print kit, or her first-aid kit for a role with a kit);
// then any reveal, or her innocent words (and, if she has the list, her stopping the bottles). "kept" means backed out.
=== quest_give ===
Grace Adeyemi: Go ahead. #quest:v_grace
{
- pq_v_grace_handed:
    -> handed_over
- pq_v_grace_refused == "kept":
    Grace Adeyemi: Very well, I can wait.
- else:
    -> quest_refused
}
-> hub.checks(false)

// After the hand-in, and again on the next talk if the chat was cut: the gift first, then what it was for.
=== handed_over ===
~ back = 0
{grace_earned() and not grace_reward_got:
    -> grace_gift ->
}
{not grace_thanked:
    ~ grace_thanked = true
    {grace_no_list:
        Grace Adeyemi: No list, then. Thank you for trying.
    - else:
        Grace Adeyemi: That's every room. Thank you, that's a real help.
    }
}
{pq_v_grace_revealed: -> quest_revealed}
{v_sq_grace_done and not grace_no_list:
    ~ v_sq_grace_fixed = true
    ~ grace_told = true
    Grace Adeyemi: I've told Lorna to stop putting bottles in the rooms until my results are back.
- else:
    ~ grace_told = true
}
-> hub.checks(false)

// "accused": a fight was started with her, so the server takes nothing more. Anything else can be tried again.
=== quest_refused ===
{pq_v_grace_refused == "accused": -> keep_it}
Narrator: That didn't go through. Try again in a moment.
-> hub.checks(false)

=== keep_it ===
Grace Adeyemi: Not after that. We're done.
-> hub.checks(false)

// The gift-given mark sits directly before the gift line: ink runs both in one step, so it is set only when the
// line and its tags are delivered, and a chat closed on the line does not give it twice.
=== grace_gift ===
~ grace_reward_got = true
{has_kit():
    Grace Adeyemi: You've a kit of your own. Take my first-aid kit. I bring it for the rocks. #give_item:first_aid_kit:v_reward_first_aid #unlock_task:v_favour_grace #complete_task:v_favour_grace
- else:
    Grace Adeyemi: Have this fingerprint kit. The lab sent me two. #give_item:fingerprint_kit:v_reward_prints #unlock_task:v_favour_grace #complete_task:v_favour_grace
}
->->

// The thanks was cut (the chat closed while the server answered the hand-in): the lead line, once, on the next talk.
// The gift itself is the choice in topics, which stays until it is taken.
=== reward_again ===
~ back = 0
~ grace_reward_told = true
Grace Adeyemi: I didn't thank you properly. I've something for you.
-> hub.topics

=== quest_revealed ===
-> quest_speech ->
~ grace_told = true
-> found_out_lines

=== found_out ===
{pq_v_grace_seen or grace_found_done:
    Grace Adeyemi: You have your answer. I have work to do. #exit_conversation
    -> END
}
-> found_out_lines

=== found_out_lines ===
~ grace_found_done = true
Narrator: Grace has what she came for. It's too late to stop her now. #exit_conversation
-> END

// Opened by her own npc_ko mapping, 5 s after she goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{pq_v_grace_beaten or pq_v_grace_wronged: -> after_fight}
Narrator: Grace is out cold. #exit_conversation
-> END

=== after_fight ===
{pq_v_grace_beaten:
    {not grace_caught_done:
        ~ grace_caught_done = true
        -> caught_speech ->
    }
    Grace Adeyemi: You're too late. They drank it, and the water doesn't need me any more. #delivery: winded, calm #exit_conversation
    -> END
}
Grace Adeyemi: I test bottled water. That is all I have ever done here. #delivery: shaking, controlled
Grace Adeyemi: Leave me alone. #exit_conversation
-> END

// Her one line after another guest is knocked out. Names nobody; true whether she is one of them or not.
=== saw_ko ===
~ back = 0
Grace Adeyemi: You knocked someone out tonight, and now you want a chat. Be quick, please.
~ v_grace_saw_ko = true
-> hub.checks(false)

// ROUGH_EH02 11.5: her speech once she is put down as a cultist (lore plan 6.3).
=== caught_speech ===
Grace Adeyemi: Yes. I put a bottle by every bed in this hotel, and I watched them drink.
->->

// Her speech after a hand-in that reveals her, about the quest the player has just done. Frightened but sure.
// With Lorna gone before the list was written, she does without it.
=== quest_speech ===
{grace_no_list:
    Grace Adeyemi: It doesn't matter. Everyone who's drunk that water wakes tonight. #delivery: frightened but sure
- else:
    Grace Adeyemi: Now I know who drank it. They all wake tonight, and you brought me their rooms. #delivery: frightened but sure
}
Grace Adeyemi: It frightens me. I'm doing it anyway.
->->
