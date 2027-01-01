// eh02 Low Season: Grace Adeyemi, water scientist. Lounge, with her laptop; room 17.
// Her lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Topic clues: opener and story mark, written by the server
VAR tc_open_v_grace = false
VAR tc_mark_v_grace = false

// Relic quest: the clue id she asks for (set by #quest_ask:v_grace).
// The engine sets pq_v_grace_ready while the player holds the relic she asked for.
VAR pq_v_grace_wants = ""
VAR pq_v_grace_ready = false

// Quest and fight state, written by the server and deduction-runtime.js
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
// Her favour (scenario globals, so a reload keeps them): asked, yes or no, done (Lorna has written the water list),
// put right (an innocent Grace has the bottles stopped).
VAR v_sq_grace_asked = false
VAR v_sq_grace_yes = false
VAR v_sq_grace_no = false
VAR v_sq_grace_done = false
VAR v_sq_grace_fixed = false
// Lorna gone (knocked out or found out) before she wrote the list: the hand-in goes ahead without it.
VAR pq_v_lorna_revealed = false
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

// The relic she asked for, by its plain name.
=== function relic_name() ===
{
- pq_v_grace_wants == "int_bottles": ~ return "ship in a bottle"
- pq_v_grace_wants == "int_lighthouses": ~ return "lighthouse model"
- pq_v_grace_wants == "int_charts": ~ return "chart of the bay"
- pq_v_grace_wants == "int_finds": ~ return "seabed pot"
- pq_v_grace_wants == "int_diving": ~ return "diving helmet"
- pq_v_grace_wants == "key_bells": ~ return "chapel bell"
- pq_v_grace_wants == "key_towns": ~ return "drowned village map"
- pq_v_grace_wants == "int_songs": ~ return "concertina"
}
~ return "keepsake"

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
Grace Adeyemi: That chair's free. This one isn't, and nor is the laptop. #delivery: dry, not unfriendly
Grace Adeyemi: Grace. I'm working, but I can spare a minute.
-> hub.checks(false)

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
// A reopen opens with one line that is true now; returns inside a talk come in by hub.checks(false), with no line.
=== hub ===
-> checks(true)

= checks(reopened)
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
// After a yes the list comes first, even with the thing she asked for in the bag.
- v_sq_grace_yes and not grace_earned():
    Grace Adeyemi: Have you asked Lorna for the water list yet?
- pq_v_grace_ready:
    Grace Adeyemi: Is that my {relic_name()} you've got there?
- pq_v_grace_wants != "":
    Grace Adeyemi: Have you found it?
- else:
    Grace Adeyemi: {&Oh, hello again.|Did you need me?|Go ahead.}
}
->->

// Ask about first, then the relic slot (ask, then hand-in once held, then gone), the story mark,
// her once-only choice, the exit.
= topics
+ [Ask about... #kind:ask #ask_about]
    -> hub.checks(false)
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_grace_handed and grace_earned() and not grace_reward_got} [You said you had something for me? #kind:ask]
    -> grace_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to her, so none of the asking or handing shows.
+ {pq_v_grace_wants == "" and not pq_v_grace_handed and not pq_v_grace_lost} [Anything I can find for you? #kind:help]
    -> relic_ask
+ {pq_v_grace_wants != "" and not pq_v_grace_handed and not pq_v_grace_ready and not pq_v_grace_lost} [Where should I look for it? #kind:ask]
    -> relic_where ->
    -> hub.topics
// Her favour, after the relic ask and before the hand-in. Once the relic is held the hand-in choice asks it instead.
+ {pq_v_grace_wants != "" and not pq_v_grace_handed and not pq_v_grace_ready and not v_sq_grace_yes and not v_sq_grace_no and not pq_v_grace_lost} [Is there anything else you need? #kind:help]
    -> favour_ask
// A no can be taken back until the hand-in, while Lorna is still there to ask.
+ {v_sq_grace_no and not v_sq_grace_yes and not pq_v_grace_handed and not lorna_gone() and not pq_v_grace_lost} [I'll get the water list from Lorna for you. #kind:say]
    ~ v_sq_grace_yes = true
    ~ v_sq_grace_no = false
    Grace Adeyemi: Thank you. She's at the desk most of the night. #unlock_task:v_favour_grace
    -> hub.checks(false)
+ {pq_v_grace_wants != "" and not pq_v_grace_handed and pq_v_grace_ready and not pq_v_grace_lost} [I found your {relic_name()}. #kind:show]
    -> hand_in
* [{tc_mark_v_grace: About your notes on the water|About something you found} #kind:show #needs:tc_mark_v_grace]
    -> mark_talk
* [What are you working on? #kind:ask]
    -> job
// Harbour Life: after the job question, in its place. She sees through it at once; it closes nothing.
* {job and se_intel_hl_grace_lab and not pq_v_grace_lost} [Ruth Kendal asked me to look in on you. #kind:say]
    -> lab_talk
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
-> hub.checks(false)

// Harbour Life: the player drops her supervisor's name. Grace catches the pretext and says so. Same words every game.
=== lab_talk ===
Grace Adeyemi: Ruth emails; she doesn't send strangers. You've been reading my post, haven't you? #delivery: cool
Grace Adeyemi: If you want something, ask me straight.
-> hub.checks(false)

// The story mark (data minimisation). True whatever her role.
=== mark_talk ===
Grace Adeyemi: I need to know which rooms drink the bottled water, or the study's useless.
-> hub.checks(false)

// The relic request: one line per clue id she can be dealt. #quest_ask:v_grace waits for the server.
=== relic_ask ===
Grace Adeyemi: There is one thing. #quest_ask:v_grace
{
- pq_v_grace_wants == "int_bottles": Grace Adeyemi: I'd like the ship in a bottle, if you come across it.
- pq_v_grace_wants == "int_lighthouses": Grace Adeyemi: There's an old lighthouse model here, and I want it.
- pq_v_grace_wants == "int_charts": Grace Adeyemi: Please find me the old chart of the bay.
- pq_v_grace_wants == "int_finds": Grace Adeyemi: I'm looking for the clay pot raised from the seabed.
- pq_v_grace_wants == "int_diving": Grace Adeyemi: Bring me the old brass diving helmet, if you find it.
- pq_v_grace_wants == "key_bells": Grace Adeyemi: I want the chapel bell from the bay, if it's still here.
- pq_v_grace_wants == "key_towns": Grace Adeyemi: I'd like the map of the drowned village, if you can find it.
- pq_v_grace_wants == "int_songs": Grace Adeyemi: If there's an old concertina here, I'd like it.
- else: Grace Adeyemi: Not just now; ask me later.
}
// Already in the bag: she says so, not where she last saw it.
{pq_v_grace_ready:
    Grace Adeyemi: Is that my {relic_name()} you've got there?
- else:
    -> relic_where ->
}
-> hub.checks(false)

// Her favour: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask skips straight to the risk. The same words whoever is dealt.
=== favour_ask ===
{not v_sq_grace_asked:
    ~ v_sq_grace_asked = true
    Grace Adeyemi: Lorna keeps a list of which rooms have had the bottled water. I need it before I can sign this batch off.
    Grace Adeyemi: She won't give it to a tester. Would you ask her, and bring me the list along with what I lost?
    Grace Adeyemi: My spare fingerprint kit is yours for it. If you've one already, have my first-aid kit.
}
If Grace is one of them, Lorna's list tells her every room that drank the water, and everyone asleep in those rooms is hers tonight. #speaker:player
+ [I'll get the water list from Lorna for you. #kind:say]
    ~ v_sq_grace_yes = true
    Grace Adeyemi: Thank you. She's at the desk most of the night. #unlock_task:v_favour_grace
+ [No. That list stays with Lorna. #kind:say]
    ~ v_sq_grace_no = true
    Grace Adeyemi: As you like. I'd still like what I lost back, if you find it.
- -> hub.checks(false)

// The hand-in choice: her favour first if it was never answered, a nudge if the list isn't got yet, else the
// hand-in. With Lorna gone before she wrote it, the list can't be had, so the hand-in goes ahead without it.
=== hand_in ===
{
- pq_v_grace_lost:
    -> keep_it
- not v_sq_grace_yes and not v_sq_grace_no:
    -> favour_ask
- v_sq_grace_yes and not grace_earned():
    -> not_done
}
-> quest_give

// No list: she takes the thing without it, and then there is nothing for the player. A chat reopened here says the
// nudge again while it is true, and goes back to the hub once the list is got (or Lorna is gone).
=== not_done ===
{grace_earned(): -> hub}
Grace Adeyemi: Did Lorna give you the list? I need both.
+ [I can't get you that list. Take it anyway. #kind:say]
    // A chat closed on this choice can reopen after the deed, which must not become a no.
    {not grace_earned():
        ~ v_sq_grace_yes = false
        ~ v_sq_grace_no = true
    }
    -> quest_give
+ [Not yet. #kind:say]
    -> hub.checks(false)

// Her gift follows the doing: the list got, or promised and Lorna gone before it could be had.
=== function grace_earned() ===
~ return v_sq_grace_done or (v_sq_grace_yes and lorna_gone())

// One tap: the engine's hand-over popup is the only warning. The #quest tag stays on the spoken reaction line.
// Her gift and then the thanks, the same whatever her role (print kit, or her first-aid kit for a role with a kit);
// then any reveal, or her innocent words (and, if she has the list, her stopping the bottles). "kept" means she wasn't handed it.
=== quest_give ===
Grace Adeyemi: Really? Show me. #quest:v_grace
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
    -> quest_thanks ->
}
{pq_v_grace_revealed: -> quest_revealed}
{v_sq_grace_done:
    Grace Adeyemi: Then nobody else gets that list. It stays in my head, and this stays locked in my case.
    ~ v_sq_grace_fixed = true
    ~ grace_told = true
    Grace Adeyemi: I've told Lorna to stop putting bottles in the rooms until my results are back.
- else:
    ~ grace_told = true
    Grace Adeyemi: This stays locked in my case tonight. Nobody else gets near it.
}
-> hub.checks(false)

// "accused": a fight was started with her, so the server takes nothing more. Anything else can be tried again.
=== quest_refused ===
{pq_v_grace_refused == "accused": -> keep_it}
Narrator: That didn't go through. Try again in a moment.
-> hub.checks(false)

=== keep_it ===
Grace Adeyemi: Not after that. Keep it.
-> hub.checks(false)

=== quest_thanks ===
{
- pq_v_grace_wants == "int_bottles": Grace Adeyemi: The ship in a bottle, thank you.
- pq_v_grace_wants == "int_lighthouses": Grace Adeyemi: That's the lighthouse model, thank you.
- pq_v_grace_wants == "int_charts": Grace Adeyemi: The chart of the bay, exactly what I wanted.
- pq_v_grace_wants == "int_finds": Grace Adeyemi: The seabed pot; that's kind of you.
- pq_v_grace_wants == "int_diving": Grace Adeyemi: The diving helmet; thank you for carrying it.
- pq_v_grace_wants == "key_bells": Grace Adeyemi: That's the chapel bell; I'm grateful.
- pq_v_grace_wants == "key_towns": Grace Adeyemi: The village map; thank you, that's it.
- pq_v_grace_wants == "int_songs": Grace Adeyemi: The concertina; thank you very much.
- else: Grace Adeyemi: Thank you.
}
->->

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
Grace Adeyemi: I didn't thank you properly for finding it. I've something for you.
-> hub.topics

// Where the thing she asked for was last seen (the relics never move).
=== relic_where ===
{
- pq_v_grace_wants == "key_bells" or pq_v_grace_wants == "key_towns": Grace Adeyemi: Try the lobby. That's where I last saw it.
- pq_v_grace_wants == "int_charts" or pq_v_grace_wants == "int_finds": Grace Adeyemi: Try the lounge. That's where I last saw it.
- pq_v_grace_wants == "int_lighthouses" or pq_v_grace_wants == "int_diving": Grace Adeyemi: Try the laundry. That's where I last saw it.
- pq_v_grace_wants == "int_bottles" or pq_v_grace_wants == "int_songs": Grace Adeyemi: Try the back office. That's where I last saw it.
}
->->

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

// Her speech after a hand-in that reveals her, about the favour the player did or refused (favours, LINES_eh02 3).
// Frightened but sure. With Lorna gone before the list was written, she skips the thanks for it.
=== quest_speech ===
{
- v_sq_grace_no:
    Grace Adeyemi: You wouldn't get me the list. Then this goes in every crate, and I wait to see who gets up. #delivery: frightened but sure
- v_sq_grace_done:
    Grace Adeyemi: Thank you for the list. #delivery: frightened but sure
    Grace Adeyemi: This goes in the water crates tonight, and it wakes every room on that list.
- else:
    Grace Adeyemi: You couldn't get me the list. It doesn't matter now. #delivery: frightened but sure
    Grace Adeyemi: This goes in the water crates tonight, and it wakes everyone who's drunk the water. #delivery: frightened but sure
}
Grace Adeyemi: It frightens me. I'm doing it anyway.
->->
