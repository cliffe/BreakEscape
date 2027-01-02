// eh02 Low Season: Samira Haddad, tour leader. Lounge, by the window; room 15.
// Her lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Clue questions go through "Ask about..." (#ask_about); the engine answers them.

// Topic clues: opener and story mark, written by the server
VAR tc_open_v_samira = false
VAR tc_mark_v_samira = false

// Relic quest: the clue id she asks for (set by #quest_ask:v_samira).
// The engine sets pq_v_samira_ready while the player holds the relic she asked for.
VAR pq_v_samira_wants = ""
VAR pq_v_samira_ready = false

// Quest and fight state, written by the server and deduction-runtime.js
VAR pq_v_samira_handed = false
VAR pq_v_samira_revealed = false
VAR pq_v_samira_seen = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_samira_lost = false
VAR pq_v_samira_refused = ""

// Her own story state
VAR samira_met = false
VAR samira_speech_done = false
VAR samira_caught_done = false
VAR samira_found_done = false
VAR samira_lost_seen =false
// Her gift after the hand-in: set before the gift line, so a cut chat never gives it twice.
VAR samira_reward_got = false
// An older save cut between the two gift lines: the box is had, the log is still owed.
VAR samira_box_got = false
// The hand-in speech: thanked is set with the thanks, told with its last line. Until told, the next talk brings the
// rest back.
VAR samira_thanked = false
VAR samira_told = false
// The last bell has rung: the housekeeper's two o'clock round is past stopping.
VAR pq_last_bell = false // Synced scenario global
// Her favour (scenario globals, so a reload keeps them): asked, yes or no, done (the housekeeper's round struck off),
// put right (an innocent Samira has the round put back on). The Hacker already has a Wi-Fi box, so gets the cake.
VAR v_sq_samira_asked = false
VAR v_sq_samira_yes = false
VAR v_sq_samira_no = false
VAR v_sq_samira_done = false
VAR v_sq_samira_fixed = false
VAR v_role_technician = false
// One capture log per bag: the housekeeper may have given one with her keylogger already.
VAR v_log_given = false // Synced scenario global
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0
// Kits: the keylogger on the guest PC's keyboard lead; she signs in once when asked to check her mail
VAR v_samira_mail_bugged = false
VAR v_samira_mail_captured = false
// Harbour Life: the player noted her coach times from her tour page (scenario global, set by the engine on noting)
VAR se_intel_hl_samira_coach = false

// The other four, for her one line after anyone is knocked out (v_samira_saw_ko) and to drop rumours about anyone down
VAR v_samira_saw_ko = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function others_down() ===
~ return pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_colin_beaten or pq_v_colin_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

// The relic she asked for, by its plain name.
=== function relic_name() ===
{
- pq_v_samira_wants == "int_bottles": ~ return "ship in a bottle"
- pq_v_samira_wants == "int_lighthouses": ~ return "lighthouse model"
- pq_v_samira_wants == "int_charts": ~ return "chart of the bay"
- pq_v_samira_wants == "int_finds": ~ return "seabed pot"
- pq_v_samira_wants == "int_diving": ~ return "diving helmet"
- pq_v_samira_wants == "key_bells": ~ return "chapel bell"
- pq_v_samira_wants == "key_towns": ~ return "drowned village map"
- pq_v_samira_wants == "int_songs": ~ return "concertina"
}
~ return "keepsake"

// The round can no longer be stopped or walked: nobody meets her party on the landing either way.
=== function round_gone() ===
~ return pq_last_bell

// After a yes, a round that can no longer happen counts as the favour done.
=== function favour_done() ===
~ return v_sq_samira_done or (v_sq_samira_yes and round_gone())

// A hand-in speech still to finish. A save from before the told mark counts as told if its speech had run.
=== function speech_owed() ===
{pq_v_samira_handed and (v_sq_samira_fixed or samira_speech_done or samira_found_done):
    ~ samira_told = true
}
~ return pq_v_samira_handed and not samira_told

=== start ===
{pq_v_samira_beaten or pq_v_samira_wronged: -> after_fight}
{speech_owed(): -> handed_over}
{pq_v_samira_revealed: -> found_out}
{pq_v_samira_lost and not samira_lost_seen: -> hub}
{not samira_met: -> first_meeting}
// The hub says the opening line (a reload starts here).
-> hub

=== first_meeting ===
~ samira_met = true
Samira Haddad: You're not staff, are you? No. Shame.
Samira Haddad: I've fifteen pensioners upstairs, and I'm the one they complain to. #delivery: tired, half laughing at herself
-> hub.checks(false)

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
// A reopen opens with one line that is true now; returns inside a talk come in by hub.checks(false), with no line.
=== hub ===
-> checks(true)

= checks(reopened)
{pq_v_samira_beaten or pq_v_samira_wronged: -> after_fight}
{speech_owed(): -> handed_over}
{pq_v_samira_revealed: -> found_out}
{pq_v_samira_lost and not samira_lost_seen: -> after_lost}
{not v_samira_saw_ko and others_down() and not pq_v_samira_beaten and not pq_v_samira_wronged and not pq_v_samira_revealed: -> saw_ko}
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
- pq_v_samira_lost:
    Samira Haddad: That's close enough. What do you want?
- pq_v_samira_handed:
    Samira Haddad: {&Hello again.|Any news?|What can I do for you?}
// Keepsake held and the round still on: the hand-in choice says the nudge, so the status does not.
- pq_v_samira_ready:
    Samira Haddad: Oh, is that the one I asked for, love?
- v_sq_samira_yes and not favour_done():
    Samira Haddad: Have you had a word with the housekeeper yet, love?
// The round struck off and the thing she asked for not yet found.
- v_sq_samira_done:
    Samira Haddad: Round's off? Bless you, love. Any luck with the other thing I asked for?
- pq_v_samira_wants != "":
    Samira Haddad: Have you found me that keepsake yet, love?
- else:
    Samira Haddad: {&Oh, you're back, love.|Hello again.|What can I do for you?}
}
->->

// Ask about first, then the relic slot (ask, then hand-in once held, then gone), the story mark,
// her two once-only choices, the exit. At most six.
= topics
+ [Ask about... #kind:ask #ask_about]
    -> hub.checks(false)
// A gift still owed after a cut thanks (the gift line sits in a choice reply). Only if the favour was done.
+ {pq_v_samira_handed and favour_done() and not samira_reward_got} [You mentioned something for me? #kind:ask]
    -> samira_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to her, so none of the asking or handing shows.
+ {pq_v_samira_wants == "" and not pq_v_samira_handed and not pq_v_samira_lost} [Anything I can find for you? #kind:help]
    -> relic_ask
+ {pq_v_samira_wants != "" and not pq_v_samira_handed and not pq_v_samira_ready and not pq_v_samira_lost} [Where should I look for it? #kind:ask]
    -> relic_where ->
    -> hub.topics
// Her favour, after the relic ask and before the hand-in. Once the relic is held the hand-in choice asks it instead.
+ {pq_v_samira_wants != "" and not pq_v_samira_handed and not pq_v_samira_ready and not v_sq_samira_yes and not v_sq_samira_no and not round_gone() and not pq_v_samira_lost} [Anything else you need tonight? #kind:help]
    -> favour_ask
// A no can be taken back until the hand-in.
+ {v_sq_samira_no and not v_sq_samira_yes and not pq_v_samira_handed and not round_gone() and not pq_v_samira_lost} [I'll tell the housekeeper Lorna wants the round off. #kind:say]
    ~ v_sq_samira_yes = true
    ~ v_sq_samira_no = false
    Samira Haddad: You're a star. She's usually on the second landing with her trolley. #unlock_task:v_favour_samira
    -> hub.checks(false)
+ {pq_v_samira_wants != "" and not pq_v_samira_handed and pq_v_samira_ready and not pq_v_samira_lost} [I found your {relic_name()}. #kind:show]
    -> hand_in
* [{tc_mark_v_samira: About the free-rooms email|About something you found} #kind:show #needs:tc_mark_v_samira]
    -> mark_talk
* {v_samira_mail_bugged and not v_samira_mail_captured and not pq_v_samira_lost} [Could you check your email for tomorrow's coach times? #kind:ask]
    -> check_mail
// Held back while the change of mind and the hand-in are both showing, to keep the menu at six.
* {not (v_sq_samira_no and pq_v_samira_ready and not pq_v_samira_handed) and not (pq_v_samira_wants != "" and not pq_v_samira_handed and not pq_v_samira_ready and v_samira_mail_bugged and not v_samira_mail_captured)} [You run a tour? Here, this time of year? #kind:ask]
    -> job
// Harbour Life: after the job question, in its place, with its guards. Same words every game.
* {job and se_intel_hl_samira_coach and not pq_v_samira_lost and not (v_sq_samira_no and pq_v_samira_ready and not pq_v_samira_handed) and not (pq_v_samira_wants != "" and not pq_v_samira_handed and not pq_v_samira_ready and v_samira_mail_bugged and not v_samira_mail_captured)} [I saw your coach page. Whitby on Thursday? #kind:say]
    -> coach_talk
+ [I'll leave you to it. #kind:leave]
    ~ back = 2
    #exit_conversation
    Samira Haddad: Night.
    -> hub

// Her one line after the player accused her and lost the fight. The same whether she is one of them or not.
// The request stands after a lost fight.
=== after_lost ===
~ back = 0
~ samira_met = true
~ samira_lost_seen = true
Samira Haddad: You started that, and you lost. Keep your distance.
-> hub.checks(false)

=== job ===
Samira Haddad: Coach tours, mostly retired folk who like a sea view and a set lunch. #delivery: dry
-> hub.checks(false)

// Harbour Life: the player quotes her tour page. She warms up and over-shares where her spare bag key is (room 15 desk).
=== coach_talk ===
Samira Haddad: You've seen our page! Same fish shop in Whitby every year, or they'd riot. #delivery: warm
Samira Haddad: Packing for Thursday and I've lost track already. The spare key to my bag's sat in the desk in my room. #add_note:Samira's spare bag key\|In the desk in Samira's room.
-> hub.checks(false)

// Kits: she signs in on the lounge guest PC, so the keylogger on its lead catches what she types.
=== check_mail ===
~ v_samira_mail_captured = true
Samira Haddad: Let me look; only the coach firm moaning about fuel.
-> hub.checks(false)

// The story mark (phishing). True whatever her role.
=== mark_talk ===
Samira Haddad: It said the hotel had free rooms for my whole party, so I clicked the link and booked.
-> hub.checks(false)

// The relic request: one line per clue id she can be dealt. #quest_ask:v_samira waits for the server.
=== relic_ask ===
Samira Haddad: Funny you should ask. #quest_ask:v_samira
{
- pq_v_samira_wants == "int_bottles": Samira Haddad: I've been after a ship in a bottle for ages, love, so if you see one, it's mine.
- pq_v_samira_wants == "int_lighthouses": Samira Haddad: There's an old lighthouse model about, and I'd give anything to take it home.
- pq_v_samira_wants == "int_charts": Samira Haddad: If you come across the old chart of the bay, bring it to me, would you?
- pq_v_samira_wants == "int_finds": Samira Haddad: There's a clay pot off the seabed here somewhere, and I'd love to hold it, love.
- pq_v_samira_wants == "int_diving": Samira Haddad: I've wanted that old brass diving helmet since the day we booked, love.
- pq_v_samira_wants == "key_bells": Samira Haddad: They say the old chapel bell from the bay is kept here, and I'd so like it.
- pq_v_samira_wants == "key_towns": Samira Haddad: Find me that map of the drowned village and I'll stand you a drink, love.
- pq_v_samira_wants == "int_songs": Samira Haddad: I've been itching to get my hands on an old concertina, and I hear there's one here.
- else: Samira Haddad: Let me think about it and ask me again.
}
// Already in the bag: she says so, not where she last saw it.
{pq_v_samira_ready:
    Samira Haddad: That's never it in your bag already, love?
- else:
    -> relic_where ->
}
-> hub.checks(false)

// Her favour: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask skips straight to the risk. The same words whoever is dealt.
=== favour_ask ===
{not v_sq_samira_asked:
    ~ v_sq_samira_asked = true
    Samira Haddad: When you bring it me, do one more thing. Tell the housekeeper to skip her two o'clock round tonight, and say Lorna asked.
    Samira Haddad: My lot are up at all hours, and a knock at two frightens them half to death. She won't take it from me.
    Samira Haddad: You can have my group's travel Wi-Fi box. If you've one already, there's half a birthday cake going, and it'll do you good if you're hurt.
}
If Samira's one of them, her coach party follow her down to the water at two, and nobody's on the landing to turn them back. #speaker:player
+ [I'll tell the housekeeper Lorna wants the round off. #kind:say]
    ~ v_sq_samira_yes = true
    Samira Haddad: You're a star. She's usually on the second landing with her trolley. #unlock_task:v_favour_samira
+ [No. I won't lie to her in Lorna's name. #kind:say]
    ~ v_sq_samira_no = true
    Samira Haddad: Suit yourself, love. Bring me what I lost anyway, if it turns up.
- -> hub.checks(false)

// The hand-in choice: her favour first if it was never answered, a nudge if the round is still on, else the hand-in.
=== hand_in ===
{
- pq_v_samira_lost:
    -> keep_it
- not v_sq_samira_yes and not v_sq_samira_no and not round_gone():
    -> favour_ask
- v_sq_samira_yes and not favour_done():
    -> not_done
}
-> quest_give

// The favour not done: she takes the thing without it, and then there is nothing for the player. A chat reopened
// here says the nudge again while it is true, and goes back to the hub once the round is off.
=== not_done ===
{favour_done(): -> hub}
Samira Haddad: Have you had a word with the housekeeper yet, love? Do that, then I'll take it.
+ [I can't do it. Take it anyway. #kind:say]
    // A chat closed on this choice can reopen after the deed, which must not become a no.
    {not favour_done():
        ~ v_sq_samira_yes = false
        ~ v_sq_samira_no = true
    }
    -> quest_give
+ [Not yet. #kind:say]
    -> hub.checks(false)

// One tap: the engine's hand-over popup (questConfirm "vouch") is the only warning. The #quest tag rides on a spoken
// reaction line (README "A tool as the thank-you"): on a line with no text, ink would build the next line before the
// server answers. That line shows before the popup, so it reads right whether she is handed it or not.
// Only a real hand-in (pq_v_samira_handed) brings her gift and then the thanks, the same whatever her role, then any
// reveal, or her innocent words (and, if the round was struck off, her putting it back).
// Kept at the popup: pq_v_samira_refused is "kept", and the choice comes back while she still wants it held.
=== quest_give ===
Samira Haddad: You found it? Oh, let's see. #quest:v_samira
{
- pq_v_samira_handed:
    -> handed_over
- pq_v_samira_refused == "kept":
    Samira Haddad: All right, but don't you go losing it.
- else:
    -> quest_refused
}
-> hub.checks(false)

// After the hand-in, and again on the next talk if the chat was cut: the gift first, then what it was for.
=== handed_over ===
~ back = 0
{favour_done() and not samira_reward_got:
    -> samira_gift ->
}
{not samira_thanked:
    ~ samira_thanked = true
    -> quest_thanks ->
}
{pq_v_samira_revealed: -> quest_revealed}
{not v_sq_samira_done:
    ~ samira_told = true
}
Samira Haddad: Thank you. This stays in my bag tonight, where I can feel it.
{v_sq_samira_done:
    ~ v_sq_samira_fixed = true
    ~ samira_told = true
    Samira Haddad: And I'll send word to the housekeeper to do her round after all. I'd sleep better if she did.
}
-> hub.checks(false)

// "accused": a fight was started with her, so the server takes nothing more. Anything else can be tried again.
=== quest_refused ===
{pq_v_samira_refused == "accused": -> keep_it}
Narrator: That didn't go through. Try again in a moment.
-> hub.checks(false)

=== keep_it ===
Samira Haddad: After that? Keep it, love. I want nothing from you now.
-> hub.checks(false)

=== quest_thanks ===
{
- pq_v_samira_wants == "int_bottles": Samira Haddad: Oh, a ship in a bottle, look at the rigging on it, you're a star!
- pq_v_samira_wants == "int_lighthouses": Samira Haddad: Oh, the little lighthouse, and not a scratch on it!
- pq_v_samira_wants == "int_charts": Samira Haddad: That's the chart, the whole bay on it, thank you, love.
- pq_v_samira_wants == "int_finds": Samira Haddad: Oh, a real seabed pot, barnacles and all, thank you!
- pq_v_samira_wants == "int_diving": Samira Haddad: The diving helmet, and it's heavier than it looks, bless you!
- pq_v_samira_wants == "key_bells": Samira Haddad: Oh, the chapel bell, I could cry, thank you.
- pq_v_samira_wants == "key_towns": Samira Haddad: That's the drowned village map, love, you're a marvel.
- pq_v_samira_wants == "int_songs": Samira Haddad: A concertina, and it still wheezes, oh, thank you!
- else: Samira Haddad: Oh, thank you, love.
}
->->

// The gift mark sits directly before the gift line: ink runs both in one step, so the mark is set only when the line
// and its tags are delivered, and a chat closed on the line does not give it twice.
// The Hacker has a Wi-Fi box already and gets the cake. Anyone else gets the box and, if none was given yet, a capture
// log to read its catches; both come on the first line.
=== samira_gift ===
{
- v_role_technician:
    ~ samira_reward_got = true
    Samira Haddad: You've a box of your own. Have the cake instead. It was Doreen's birthday and they've left half. #give_item:cake1:v_reward_cake #unlock_task:v_favour_samira #complete_task:v_favour_samira
- samira_box_got:
    ~ samira_reward_got = true
    {not v_log_given:
        ~ v_log_given = true
        Narrator: It comes with a capture log, for reading what the box catches. #give_item:capture_log:v_reward_capture_log
    }
- v_log_given:
    ~ samira_reward_got = true
    Samira Haddad: Here, the group's Wi-Fi box. It lives in my bag and I never work it. #give_item:rogue_ap:kit_rogue_ap #unlock_task:v_favour_samira #complete_task:v_favour_samira
- else:
    ~ v_log_given = true
    ~ samira_reward_got = true
    Samira Haddad: Here, the group's Wi-Fi box. It lives in my bag and I never work it. #give_item:rogue_ap:kit_rogue_ap #give_item:capture_log:v_reward_capture_log #unlock_task:v_favour_samira #complete_task:v_favour_samira
    Narrator: It comes with a capture log, for reading what the box catches.
}
->->

// Where the thing she asked for was last seen (the relics never move).
=== relic_where ===
{
- pq_v_samira_wants == "key_bells" or pq_v_samira_wants == "key_towns": Samira Haddad: Try the lobby. That's where I last saw it.
- pq_v_samira_wants == "int_charts" or pq_v_samira_wants == "int_finds": Samira Haddad: Try the lounge. That's where I last saw it.
- pq_v_samira_wants == "int_lighthouses" or pq_v_samira_wants == "int_diving": Samira Haddad: Try the laundry. That's where I last saw it.
- pq_v_samira_wants == "int_bottles" or pq_v_samira_wants == "int_songs": Samira Haddad: Try the back office. That's where I last saw it.
}
->->

=== quest_revealed ===
-> quest_speech ->
~ samira_told = true
-> found_out_lines

=== found_out ===
{pq_v_samira_seen or samira_found_done:
    Samira Haddad: I've nothing more to say to you. #exit_conversation
    -> END
}
-> found_out_lines

=== found_out_lines ===
~ samira_found_done = true
Narrator: Samira has what she came for. It's too late to stop her now. #exit_conversation
-> END

// Opened by her own npc_ko mapping, 5 s after she goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{pq_v_samira_beaten or pq_v_samira_wronged: -> after_fight}
Narrator: Samira is out cold. #exit_conversation
-> END

=== after_fight ===
{pq_v_samira_beaten:
    {not samira_caught_done:
        ~ samira_caught_done = true
        -> caught_speech ->
    }
    Samira Haddad: Do what you like. The Mother can call them down without me. #delivery: winded, smiling #exit_conversation
    -> END
}
Samira Haddad: What was that for? I'm a tour guide. I hand out lunch vouchers. #delivery: shaken, angry
Samira Haddad: Stay away from me and my party. #exit_conversation
-> END

// Her one line after another guest is knocked out. Names nobody; true whether she is one of them or not.
=== saw_ko ===
~ back = 0
Samira Haddad: I heard someone went down hard tonight. Ask me what you like, but keep your distance.
~ v_samira_saw_ko = true
-> hub.checks(false)

// ROUGH_EH02 11.5: her speech once she is put down as a cultist (lore plan 6.1).
=== caught_speech ===
Samira Haddad: Fine. I brought a whole coachload here, and nobody at home will come looking for them.
Samira Haddad: They've drunk the water at every meal since we got here.
->->

// Her speech after a hand-in that reveals her, about the favour the player did or refused (favours, LINES_eh02 1).
=== quest_speech ===
{v_sq_samira_no:
    Samira Haddad: You wouldn't stop her round. Never mind, love. One woman with a trolley can't turn a whole coach party round. #delivery: tender
- else:
    Samira Haddad: You kept the landing empty for me, love. That round was the only thing that would have met us on the stairs. #delivery: tender
}
Samira Haddad: At two I carry this to every door, and my party get up and follow it down to the water.
Samira Haddad: I'll knock on their doors myself at two. They always come when I call.
->->
