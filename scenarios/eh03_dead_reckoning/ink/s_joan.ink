// Joan Kettering: chief engineer, in engine control. Blunt, and it is always "my engine".
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest (#quest:joan): take the governor off on the engine PC (s_fav_joan_done), then tell her. She
// gives the keylogger (Hacker: first-aid kit). Favour (#favour_ask:joan, #favour:joan): a keepsake for a first-aid kit.

// Topic clues: story mark, written by the server
VAR tc_mark_joan = false

// The favour's keepsake: written by the server (fav_joan_refused by this story)
// They have put the job to the player. pq_joan_taken is set only when the player agrees (or reports it done).
VAR joan_asked = false
VAR pq_joan_taken = false
VAR fav_joan_taken = false
VAR fav_joan_wants = ""
VAR fav_joan_ready = false
VAR fav_joan_done = false
VAR fav_joan_refused = false

// Server and engine globals
VAR pq_joan_handed = false
VAR pq_joan_revealed = false
VAR pq_joan_helped = false
VAR pq_joan_lost = false
VAR pq_finale = false
VAR pq_joan_beaten = false
VAR pq_joan_wronged = false
VAR pq_joan_refused = ""
// Mission global: set when a fight with her ends in a walk-away calm (npc_calmed mapping).
VAR s_joan_fought = false

// Story state
VAR joan_met = false
VAR joan_job_heard = false
VAR joan_beaten_seen = false
VAR joan_wronged_seen = false
VAR joan_found_seen = false
VAR joan_won_seen = false
// Goodbye said once (GB2 pattern d): 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line.
VAR back = 0
VAR joan_lost_seen = false
// SB5: a chat closed mid-thanks keeps the gift. gift_taken is set just before the give line.
VAR joan_gift_taken = false
// The after-gift part reached its last line.
VAR joan_told = false
// She has said she noticed the job was done.
VAR joan_noticed = false

// Favour (FB3): declared mission globals. agreed = said yes; refused = said no or changed their mind; done = the
// governor is off on the engine PC; fixed = she put it back on at an innocent hand-in.
VAR s_fav_joan_agreed = false
VAR s_fav_joan_refused = false
VAR s_fav_joan_done = false
VAR s_fav_joan_fixed = false
VAR s_role_technician = false

// Con and rapport (CONTRACT 12): server-written, true only while on offer and not yet used.
VAR con_joan = false
VAR rap_joan = false

// She named a keepsake for the favour.
=== function joan_wants_known() ===
~ return fav_joan_wants != ""

// Quest asked, job not done, and neither yes nor no yet.
=== function joan_undecided() ===
~ return joan_asked and not s_fav_joan_done and not s_fav_joan_agreed and not s_fav_joan_refused

=== function joan_done() ===
~ return pq_joan_beaten or pq_joan_wronged or pq_joan_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function joan_fought() ===
~ return pq_joan_lost or s_joan_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function joan_cold() ===
~ return joan_fought() or pq_joan_refused == "accused"

// The quest is on offer: not settled, not fought, not handed, and the finale not started.
=== function joan_quest_open() ===
~ return not joan_done() and not joan_fought() and not pq_finale and not pq_joan_handed

// The favour is on offer on its own terms, before or after the quest.
=== function joan_gift_open() ===
~ return not joan_done() and not joan_fought() and not pq_finale and not fav_joan_done

=== start ===
{ joan_met or joan_done(): -> hub }
~ joan_met = true
{ joan_fought(): -> hub }
Joan Kettering: Joan Kettering, chief engineer. If you go near my engine, don't touch anything with a dial on it. #set_global:s_phone_joan_dials:true
-> hub

=== hub ===
// A wordless goodbye passes here at once: it only moves back from 1 to 2 and prints nothing.
{ back == 1:
    ~ back = 2
    -> topics
}
~ temp returning = back == 2
~ back = 0
{ pq_joan_beaten and not joan_beaten_seen: -> after_beaten }
{ pq_joan_wronged and not joan_wronged_seen: -> after_wronged }
{ pq_joan_helped and not joan_found_seen: -> speech }
// A hand-in closed before its last line: the rest plays once on the next talk.
{ pq_joan_handed and not joan_told and not joan_found_seen and not s_fav_joan_fixed and not pq_joan_beaten and not pq_joan_wronged: -> speech }
{
- joan_done():
    {
    - pq_joan_beaten:
        Joan Kettering: I've said my piece.
    - pq_joan_wronged:
        Joan Kettering: Out of my sight.
    - else:
        Joan Kettering: Don't bother with the engine panel. It won't listen to you.
    }
- joan_fought() and not joan_lost_seen:
    ~ joan_lost_seen = true
    Joan Kettering: After that? I want nothing from you.
// Cold after the lost line: one cold line each visit, never a friendly one.
- joan_cold():
    Joan Kettering: What?
// Governor off, not yet reported: said once, and on each return, so no old "go and do it" line is left last.
- s_fav_joan_done and joan_asked and joan_quest_open() and (returning or not joan_noticed):
    ~ joan_noticed = true
    Joan Kettering: I can hear her running flat out. Well? Tell me.
- returning:
    Joan Kettering: {&What is it?|You again. What now?|Make it quick.}
}
-> topics

// Short menu: Ask about (the engine builds its menu and answers), then the quest, the favour (ask, then one hand-over
// per keepsake), the job question and goodbye. #quest, #favour_ask and #favour wait for the server, so each
// sits at the end of a spoken line. The words are the same whatever her role.
= topics
+ {not joan_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the chat closed before the gift; it stays on offer until given (handed in, governor off, gift not given).
+ {pq_joan_handed and s_fav_joan_done and not joan_gift_taken and not pq_joan_beaten and not pq_joan_wronged} [You had something for me? #kind:help]
    -> joan_gift ->
    -> topics
+ {joan_quest_open() and not joan_asked} [Anything need doing? #kind:quest]
    ~ joan_asked = true
    Joan Kettering: Since you ask, yes.
    -> doing_ask
// A chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {joan_quest_open() and joan_undecided()} [I'll take the governor off. #kind:quest] -> joan_yes
+ {joan_quest_open() and joan_undecided()} [I won't touch the governor. #kind:say] -> joan_no
// A no can be taken back.
+ {joan_quest_open() and joan_asked and s_fav_joan_refused and not s_fav_joan_done} [I'll take the governor off after all. #kind:quest]
    #set_global:s_fav_joan_refused:false
    ~ s_fav_joan_refused = false
    -> joan_yes
+ {joan_quest_open() and joan_asked and s_fav_joan_done} [Your governor's off. #kind:quest] -> hand_over
+ {joan_gift_open() and not fav_joan_taken} [Could I do you a favour? #kind:favour]
    Joan Kettering: You could. Find me something I'd like, and the engine room's first-aid kit is yours. #favour_ask:joan
    {
    - fav_joan_wants == "key_bells": Joan Kettering: Bring me the bell from a drowned chapel if you find it.
    - fav_joan_wants == "key_towns": Joan Kettering: If you see the map of the drowned villages, I want it.
    - fav_joan_wants == "int_diving": Joan Kettering: There's an old brass diving helmet aboard, and I want it.
    - fav_joan_wants == "int_finds": Joan Kettering: Fetch me that clay pot off the seabed if you come across it.
    - fav_joan_wants == "int_songs": Joan Kettering: I want the old concertina, if you find it.
    - fav_joan_wants == "int_bottles": Joan Kettering: Get me the ship in a bottle.
    - fav_joan_wants == "int_lighthouses": Joan Kettering: Bring me the brass lamp from an old lighthouse if it turns up.
    - fav_joan_wants == "int_charts": Joan Kettering: I want the old chart of the approaches, if you see it.
    - else: Joan Kettering: Nothing comes to mind. Ask me later.
    }
    -> topics
+ {joan_gift_open() and fav_joan_taken and joan_wants_known() and not fav_joan_ready and not fav_joan_refused} [Where should I look for it?]
    -> joan_where ->
    -> topics
+ {joan_gift_open() and fav_joan_taken and not fav_joan_ready and not fav_joan_refused} [I won't be fetching that. #kind:say]
    #set_global:fav_joan_refused:true
    ~ fav_joan_refused = true
    Joan Kettering: No bother.
    -> topics
+ {joan_gift_open() and fav_joan_refused} [I'll look for your keepsake after all. #kind:favour]
    #set_global:fav_joan_refused:false
    ~ fav_joan_refused = false
    Joan Kettering: Good. The kit's waiting.
    -> topics
+ {fav_joan_ready && fav_joan_wants == "key_bells" && joan_gift_open()} [Here's the bell from a drowned chapel. #kind:favour]
    -> joan_favour
+ {fav_joan_ready && fav_joan_wants == "key_towns" && joan_gift_open()} [Here's the map of the drowned villages. #kind:favour]
    -> joan_favour
+ {fav_joan_ready && fav_joan_wants == "int_diving" && joan_gift_open()} [Here's the old brass diving helmet. #kind:favour]
    -> joan_favour
+ {fav_joan_ready && fav_joan_wants == "int_finds" && joan_gift_open()} [Here's the clay pot off the seabed. #kind:favour]
    -> joan_favour
+ {fav_joan_ready && fav_joan_wants == "int_songs" && joan_gift_open()} [Here's the old concertina. #kind:favour]
    -> joan_favour
+ {fav_joan_ready && fav_joan_wants == "int_bottles" && joan_gift_open()} [Here's the ship in a bottle. #kind:favour]
    -> joan_favour
+ {fav_joan_ready && fav_joan_wants == "int_lighthouses" && joan_gift_open()} [Here's the brass lamp from an old lighthouse. #kind:favour]
    -> joan_favour
+ {fav_joan_ready && fav_joan_wants == "int_charts" && joan_gift_open()} [Here's the old chart of the approaches. #kind:favour]
    -> joan_favour
* {not joan_done()} [{tc_mark_joan: About the laptop on the Wi-Fi|About something you found} #kind:show #needs:tc_mark_joan #needs_reason:needs_mark] -> mark_talk
* {not joan_done() and not joan_job_heard} [What keeps an engine like this going? #kind:ask] -> job
// Con and rapport: once-only, gated on the server globals; the reaction just shows she warms to you.
* {con_joan and not joan_done()} [Kit tells me you've forgotten more about engines than most ever learn. #kind:con] -> joan_con
* {rap_joan and not joan_done()} [Saw your post — Brennock still stringing you along on that parts list? #kind:rapport] -> joan_rapport
+ [I'll let you get on. #kind:leave]
    // Fought or accused (and not settled): no friendly word, so the chat closes without a line.
    { joan_cold() and not joan_done():
        ~ back = 1
    - else:
        ~ back = 2
    }
    #exit_conversation
    {
    - joan_done():
        Joan Kettering: Go on.
    - not joan_cold():
        Joan Kettering: Go on, then. I've work to do.
    }
    -> hub

// The story mark (shadow IT, missing updates). The same words whatever her role; two replies, each with its own answer.
= mark_talk
Joan Kettering: Aye, it's mine, and it's off the books. Their engine program won't run on anything newer.
+ [Anyone on the Wi-Fi can reach it, though. #kind:say]
    Joan Kettering: Can they. Then it comes off the Wi-Fi tonight, and I'll copy the readings off by hand.
    -> topics
+ [Does the company know about it? #kind:ask]
    Joan Kettering: They wanted it on their system, with their updates and their fees. I told them where to go. #moment:joan_brush
    -> topics

// The job answer: what the engine needs, never where on the ship she goes.
=== job ===
~ joan_job_heard = true
Joan Kettering: Fuel, oil, cooling water, and me checking all three. The bridge asks for revs, and I decide how she gives them.
Joan Kettering: Twenty years on this engine. I know every noise she makes. #set_global:s_phone_joan_years:true #moment:joan_job
-> hub.topics

// Con: a light bluff through Kit the bosun. Same words and reaction whoever she is; it always wins her over.
=== joan_con ===
Joan Kettering: Kit's a good lad. Knows when to keep out of my way.
Joan Kettering: Aye, well. You're not as daft as the rest of them. #moment:joan_con
-> hub.topics

// Rapport: built from her own feed post (ml_joan_waits). No new fact; she simply warms to you.
=== joan_rapport ===
Joan Kettering: You saw that? Third time they've sworn it's coming.
Joan Kettering: Hm. You pay attention. I'll give you that. #moment:joan_rapport
-> hub.topics

// The quest ask. Same words whatever her role.
=== doing_ask ===
Joan Kettering: I need her flat out for ten minutes to clear the soot. I can't be at the shaft and the screen at once.
Joan Kettering: Take the governor off on the engine PC, then come and tell me. The keylogger from the engine spares is yours.
Joan Kettering: Got one already? Then have the first-aid kit off the engine room wall. It'll patch you up if you're hurt.
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Joan's one of them, running her flat out wakes what's under us, and nobody aboard could stop the ship in time. #speaker:player
- (answers)
+ [I'll take the governor off. #kind:quest] -> joan_yes
+ [I won't touch the governor. #kind:say] -> joan_no

// Where the keepsake is. All five say the same sentence for the same thing; it sets nothing.
=== joan_where ===
{
- fav_joan_wants == "key_bells": Joan Kettering: Try the glass case in the captain's cabin. That's where I last saw it.
- fav_joan_wants == "key_towns": Joan Kettering: Try the bookcase in the captain's cabin. That's where I last saw it.
- fav_joan_wants == "int_diving": Joan Kettering: Try the gear chest on the open deck. That's where I last saw it.
- fav_joan_wants == "int_finds": Joan Kettering: Try the spares locker in the radio room. That's where I last saw it.
- fav_joan_wants == "int_songs": Joan Kettering: Try the bosun's locker in the mess. That's where I last saw it.
- fav_joan_wants == "int_bottles": Joan Kettering: Try the glass case in the captain's cabin. That's where I last saw it.
- fav_joan_wants == "int_lighthouses": Joan Kettering: Try the spares locker in the radio room. That's where I last saw it.
- fav_joan_wants == "int_charts": Joan Kettering: Try the chart drawer on the bridge. That's where I last saw it.
}
->->

=== joan_yes ===
#set_global:s_fav_joan_agreed:true
~ s_fav_joan_agreed = true
#set_global:pq_joan_taken:true
~ pq_joan_taken = true
Joan Kettering: Good. I'll be down at the shaft. #unlock_task:s_favour_joan
-> hub.topics

=== joan_no ===
#set_global:s_fav_joan_refused:true
~ s_fav_joan_refused = true
Joan Kettering: Your call.
-> hub.topics

// Reporting the job back. It counts as a yes, so the task list shows it.
=== hand_over ===
#set_global:s_fav_joan_agreed:true
~ s_fav_joan_agreed = true
#set_global:pq_joan_taken:true
~ pq_joan_taken = true
Joan Kettering: Let's hear it. #quest:joan
{
- pq_joan_handed:
    -> speech
- pq_joan_refused == "accused":
    Joan Kettering: After that? Keep away from my engine.
- else:
    Joan Kettering: Hang on, my hands are full. Tell me again.
}
-> hub.topics

// The gift, then the rest. A chat closed part way through plays what is left on the next talk (hub top).
=== speech ===
{ not joan_gift_taken:
    -> joan_gift ->
}
-> errand_done

// After the report, once (or on the next talk, from hub). One of them: she drops the act. Not: she puts the governor
// back on. The told marks go with the last line.
=== errand_done ===
{
- pq_joan_revealed:
    ~ joan_found_seen = true
    ~ joan_told = true
    Joan Kettering: You took the governor off. She'll run flat out now till she's stopped.
    Joan Kettering: Every turn of that shaft knocks on the water, and that wakes what's been sleeping down there.
- else:
    #set_global:s_fav_joan_fixed:true
    ~ s_fav_joan_fixed = true
    Joan Kettering: You felt that thrum? That's the soot gone. Governor goes back on, and it stays on.
    ~ joan_found_seen = true
    ~ joan_told = true
    Narrator: The thrum under the deck dies away.
}
-> hub.topics

// The favour: warm thanks, the same for everybody. The server gives the kit.
=== joan_favour ===
Joan Kettering: Let's have a look. #favour:joan
{ fav_joan_done:
    Joan Kettering: Oh, that's lovely. Thank you. Here's the kit, and look after yourself.
- else:
    Joan Kettering: Hang on, my hands are full. Try that again.
}
-> hub.topics

// The quest's thank-you, once: taken is set directly before the give line, so the mark and the line run in one step and a chat
// closed on the line can't give twice. The Hacker starts with keyloggers, so gets the first-aid kit instead.
=== joan_gift ===
~ joan_gift_taken = true
{ s_role_technician:
    Joan Kettering: You've a keylogger already, so have the engine room's first-aid kit. Use it if you get hurt. #give_item:first_aid_kit1:gift_first_aid_joan #unlock_task:s_favour_joan #complete_task:s_favour_joan
- else:
    Joan Kettering: Have this keylogger. It came in a box of spares from port, and I've no use for it. #give_item:keylogger:gift_logger_joan #unlock_task:s_favour_joan #complete_task:s_favour_joan
}
->->

=== after_beaten ===
~ joan_beaten_seen = true
-> caught_speech ->
-> hub.topics

=== after_wronged ===
~ joan_wronged_seen = true
-> wronged_speech ->
-> hub.topics

=== wronged_speech ===
Joan Kettering: I've kept this engine running for twenty years, and that's the thanks.
->->

// Opened by the engine 5 s after she is knocked out (npc_ko mapping). Plays the beaten or wronged scene once,
// or one narrator line if the fight has not settled yet.
=== ko_scene ===
~ back = 0
{
- pq_joan_beaten and not joan_beaten_seen:
    ~ joan_beaten_seen = true
    -> caught_speech ->
- pq_joan_wronged and not joan_wronged_seen:
    ~ joan_wronged_seen = true
    -> wronged_speech ->
// Not settled yet (or already played): one plain line, so the chat never opens empty.
- else:
    Narrator: Joan is out cold.
}
#exit_conversation
-> END

// Her speech once she is put down as one of them (LORE_LINES_EH03 4.2).
=== caught_speech ===
Joan Kettering: Go on, then. My engine's set for the spot, and it doesn't need me any more.->->

// For the foredeck at a loss, only if the player helped her (C4 places her). W1 first, W2 on a later talk.
=== won_speech ===
~ back = 0
{ joan_won_seen:
    Joan Kettering: We'll reach the spot at full speed. I made sure of that.
- else:
    ~ joan_won_seen = true
    Joan Kettering: Hear that? Full ahead, and she's not slowing for anyone.
}
+ [Leave her. #kind:leave]
    #exit_conversation
    -> won_speech

// Foredeck, after sign-off, when the player brought her errand and she was not one of them (A1).
=== helped_bow ===
~ back = 0
Joan Kettering: Thanks for your help tonight. My engine's in steady hands till morning.
+ [Leave her. #kind:leave]
    #exit_conversation
    -> helped_bow
