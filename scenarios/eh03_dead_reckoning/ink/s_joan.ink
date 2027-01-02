// Joan Kettering: chief engineer, in engine control. Blunt, and it is always "my engine".
// Same words whoever is dealt. Clue questions go through "Ask about..." (#ask_about); the engine answers them.
// Quest: a relic from the deal (pq_joan_wants, set by #quest_ask:joan). Favour (FB3): she also asks the player to take
// the governor off on the engine PC (s_fav_joan_done). Only then does she give the keylogger (Hacker: first-aid kit).

// Topic clues: story mark, written by the server
VAR tc_mark_joan = false

// Relic quest: the clue id she asks for. The engine sets pq_joan_ready while the player holds it.
VAR pq_joan_wants = ""
VAR pq_joan_ready = false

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
// SB5: a chat closed mid-thanks keeps the thank-you. reward_told is set as the thanks shows; gift_taken just before the give line.
VAR joan_reward_told = false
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
// The keepsake was offered with the governor still on: she said so, and the give-up choice shows.
VAR joan_nudged = false

// She named a keepsake (never after "Nothing. Ask me later.").
=== function joan_wants_known() ===
~ return pq_joan_wants == "key_bells" or pq_joan_wants == "key_towns" or pq_joan_wants == "int_diving" or pq_joan_wants == "int_finds" or pq_joan_wants == "int_songs" or pq_joan_wants == "int_bottles" or pq_joan_wants == "int_lighthouses" or pq_joan_wants == "int_charts"

// Asked, and neither yes nor no yet.
=== function joan_fav_undecided() ===
~ return joan_wants_known() and not s_fav_joan_agreed and not s_fav_joan_refused

=== function joan_done() ===
~ return pq_joan_beaten or pq_joan_wronged or pq_joan_revealed

// A fight lost or walked away from: no errand offered or taken after it.
=== function joan_fought() ===
~ return pq_joan_lost or s_joan_fought

// Fought, or turned the errand down after being accused: no friendly goodbye or return line.
=== function joan_cold() ===
~ return joan_fought() or pq_joan_refused == "accused"

// The relic slot is on offer: not settled, not fought, not handed, and the finale not started.
=== function joan_relic_open() ===
~ return not joan_done() and not joan_fought() and not pq_finale and not pq_joan_handed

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
// Governor off, keepsake still to come: said once, and on each return, so no old "go and do it" line is left last.
- s_fav_joan_done and joan_wants_known() and joan_relic_open() and (returning or not joan_noticed):
    ~ joan_noticed = true
    Joan Kettering: I can hear her running flat out, thanks. I still want what I asked for.
- returning:
    Joan Kettering: {&What is it?|You again. What now?|Make it quick.}
}
-> topics

// Short menu: Ask about (the engine builds its menu and answers, and greys it at the cap), then the relic slot
// (ask, then one hand-in per relic), then the job, then goodbye. #quest_ask and #quest wait for the server, so each
// sits at the end of a spoken line. Hand-in is one tap: the engine's popup is the only warning. Thanks and tool are
// the same whatever her role.
= topics
+ {not joan_done()} [Ask about... #kind:ask #ask_about] -> hub
// SB5: the chat closed before the gift; it stays on offer until given (handed in, governor off, gift not given).
+ {pq_joan_handed and s_fav_joan_done and not joan_gift_taken and not pq_joan_beaten and not pq_joan_wronged} [You had something for me? #kind:help]
    -> joan_gift ->
    -> topics
+ {joan_relic_open() and pq_joan_wants == ""} [Anything I can find for you? #kind:help]
    Joan Kettering: Since you ask, yes. #quest_ask:joan
    {
    - pq_joan_wants == "key_bells": Joan Kettering: Bring me the bell from a drowned chapel if you find it.
    - pq_joan_wants == "key_towns": Joan Kettering: If you see the map of the drowned villages, I want it.
    - pq_joan_wants == "int_diving": Joan Kettering: There's an old brass diving helmet aboard, and I want it.
    - pq_joan_wants == "int_finds": Joan Kettering: Fetch me that clay pot off the seabed if you come across it.
    - pq_joan_wants == "int_songs": Joan Kettering: I want the old concertina, if you find it.
    - pq_joan_wants == "int_bottles": Joan Kettering: Get me the ship in a bottle and I'll owe you.
    - pq_joan_wants == "int_lighthouses": Joan Kettering: Bring me the brass lamp from an old lighthouse if it turns up.
    - pq_joan_wants == "int_charts": Joan Kettering: I want the old chart of the approaches, if you see it.
    - else: Joan Kettering: Nothing. Ask me later.
    }
    { joan_wants_known(): -> doing_ask }
    -> topics
+ {joan_relic_open() and joan_wants_known() and not pq_joan_ready} [Where should I look for it?]
    -> joan_where ->
    -> topics
// Favour: a chat closed mid-ask keeps the two answers here, with no repeat of the request.
+ {joan_relic_open() and joan_fav_undecided()} [I'll take the governor off. #kind:say] -> joan_yes
+ {joan_relic_open() and joan_fav_undecided()} [I won't touch the governor. #kind:say] -> joan_no
// A no can be taken back until the keepsake is handed over.
+ {joan_relic_open() and joan_wants_known() and s_fav_joan_refused and not s_fav_joan_done} [I'll take the governor off after all. #kind:say]
    #set_global:s_fav_joan_refused:false
    ~ s_fav_joan_refused = false
    -> joan_yes
// After the nudge: giving the keepsake with the governor still on counts as a no (no gift).
+ {joan_nudged and pq_joan_ready and s_fav_joan_agreed and not s_fav_joan_done and not s_fav_joan_refused and joan_relic_open()} [I've changed my mind. Just take it. I'll go without the reward. #kind:show]
    #set_global:s_fav_joan_refused:true
    ~ s_fav_joan_refused = true
    -> hand_over
+ {pq_joan_ready && pq_joan_wants == "key_bells" && joan_relic_open()} [Here's the bell from a drowned chapel. #kind:show]
    -> hand_in
+ {pq_joan_ready && pq_joan_wants == "key_towns" && joan_relic_open()} [Here's the map of the drowned villages. #kind:show]
    -> hand_in
+ {pq_joan_ready && pq_joan_wants == "int_diving" && joan_relic_open()} [Here's the old brass diving helmet. #kind:show]
    -> hand_in
+ {pq_joan_ready && pq_joan_wants == "int_finds" && joan_relic_open()} [Here's the clay pot off the seabed. #kind:show]
    -> hand_in
+ {pq_joan_ready && pq_joan_wants == "int_songs" && joan_relic_open()} [Here's the old concertina. #kind:show]
    -> hand_in
+ {pq_joan_ready && pq_joan_wants == "int_bottles" && joan_relic_open()} [Here's the ship in a bottle. #kind:show]
    -> hand_in
+ {pq_joan_ready && pq_joan_wants == "int_lighthouses" && joan_relic_open()} [Here's the brass lamp from an old lighthouse. #kind:show]
    -> hand_in
+ {pq_joan_ready && pq_joan_wants == "int_charts" && joan_relic_open()} [Here's the old chart of the approaches. #kind:show]
    -> hand_in
* {not joan_done()} [{tc_mark_joan: About the laptop on the Wi-Fi|About something you found} #kind:show #needs:tc_mark_joan #needs_reason:needs_mark] -> mark_talk
* {not joan_done() and not joan_job_heard} [What keeps an engine like this going? #kind:ask] -> job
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
    Joan Kettering: They wanted it on their system, with their updates and their fees. I told them where to go.
    -> topics

// The job answer: what the engine needs, never where on the ship she goes.
=== job ===
~ joan_job_heard = true
Joan Kettering: Fuel, oil, cooling water, and me checking all three. The bridge asks for revs, and I decide how she gives them.
Joan Kettering: Twenty years on this engine. I know every noise she makes. #set_global:s_phone_joan_years:true
-> hub.topics

// Favour (FB3): the second request, straight after she names the keepsake. Same words whatever her role.
=== doing_ask ===
Joan Kettering: And I need her flat out for ten minutes to clear the soot. I can't be at the shaft and the screen at once.
Joan Kettering: Take the governor off on the engine PC. Do both, and the keylogger from the engine spares is yours.
Joan Kettering: Got one already? Then have the first-aid kit off the engine room wall. It'll patch you up if you're hurt.
-> doing_choice

// The risk is the player's own unvoiced thought, then the two answers.
=== doing_choice ===
If Joan's one of them, running her flat out wakes what's under us, and nobody aboard could stop the ship in time. #speaker:player
- (answers)
+ [I'll take the governor off. #kind:say] -> joan_yes
+ [I won't touch the governor. #kind:say] -> joan_no
+ {not pq_joan_ready and not joan_fought() and not joan_where} [Where should I look for it?]
    -> joan_where ->
    -> answers

// Where the keepsake is. All five say the same sentence for the same thing; it sets nothing.
=== joan_where ===
{
- pq_joan_wants == "key_bells": Joan Kettering: Try the glass case in the captain's cabin. That's where I last saw it.
- pq_joan_wants == "key_towns": Joan Kettering: Try the bookcase in the captain's cabin. That's where I last saw it.
- pq_joan_wants == "int_diving": Joan Kettering: Try the gear chest on the open deck. That's where I last saw it.
- pq_joan_wants == "int_finds": Joan Kettering: Try the spares locker in the radio room. That's where I last saw it.
- pq_joan_wants == "int_songs": Joan Kettering: Try the bosun's locker in the mess. That's where I last saw it.
- pq_joan_wants == "int_bottles": Joan Kettering: Try the glass case in the captain's cabin. That's where I last saw it.
- pq_joan_wants == "int_lighthouses": Joan Kettering: Try the spares locker in the radio room. That's where I last saw it.
- pq_joan_wants == "int_charts": Joan Kettering: Try the chart drawer on the bridge. That's where I last saw it.
}
->->

=== joan_yes ===
#set_global:s_fav_joan_agreed:true
~ s_fav_joan_agreed = true
Joan Kettering: Good. I'll be down at the shaft. #unlock_task:s_favour_joan
-> hub.topics

=== joan_no ===
#set_global:s_fav_joan_refused:true
~ s_fav_joan_refused = true
Joan Kettering: Your call. I still want what I asked for, if you find it.
-> hub.topics

// Every keepsake offer comes here. Undecided: the two answers first. Said yes, governor still on: she holds it back
// once and says why. Otherwise the hand-over.
=== hand_in ===
{
- joan_fav_undecided():
    -> doing_choice
- s_fav_joan_agreed and not s_fav_joan_done and not s_fav_joan_refused:
    ~ joan_nudged = true
    Joan Kettering: Governor's still on. Take it off first, then I'll have that.
    -> hub.topics
}
-> hand_over

// The hand-over. The gift comes first, and only when the governor came off; then her thanks for the keepsake she asked for.
=== hand_over ===
Joan Kettering: Let's have a look. #quest:joan
{
- pq_joan_handed:
    -> speech
- pq_joan_refused == "kept":
    Joan Kettering: Suit yourself.
- pq_joan_refused == "accused":
    Joan Kettering: After that? Keep it, and keep away from my engine.
- else:
    Joan Kettering: Hang on, my hands are full. Try that again.
}
-> hub.topics

// The after-gift part: the gift if it is due, the thanks unless already heard, then the rest. A chat closed part way
// through plays what is left on the next talk (hub top).
=== speech ===
{ s_fav_joan_done and not joan_gift_taken:
    -> joan_gift ->
}
{ not joan_reward_told:
    ~ joan_reward_told = true
    {
    - pq_joan_wants == "key_bells": Joan Kettering: Good, that's the chapel bell, ta.
    - pq_joan_wants == "key_towns": Joan Kettering: The village map, ta very much.
    - pq_joan_wants == "int_diving": Joan Kettering: Good, that's the diving helmet, ta.
    - pq_joan_wants == "int_finds": Joan Kettering: The seabed pot, ta very much.
    - pq_joan_wants == "int_songs": Joan Kettering: Good, that's the concertina, ta.
    - pq_joan_wants == "int_bottles": Joan Kettering: The ship in a bottle, ta very much.
    - pq_joan_wants == "int_lighthouses": Joan Kettering: Good, that's the lighthouse lamp, ta.
    - pq_joan_wants == "int_charts": Joan Kettering: The old chart, ta very much.
    }
}
-> errand_done

// After every hand-in, once (or on the next talk, from hub). One of them: she drops the act. Not: the keepsake is put
// away, and if the governor came off she puts it back on. The told marks go with the last line.
=== errand_done ===
{
- pq_joan_revealed:
    { s_fav_joan_done:
        Joan Kettering: You took the governor off. She'll run flat out now till she's stopped.
        Joan Kettering: Every turn of that shaft knocks on the water, and that wakes what's been sleeping down there.
    - else:
        Joan Kettering: You left the governor on. Doesn't matter much.
        Joan Kettering: I'll take the governor off myself when nobody's looking.
    }
    ~ joan_found_seen = true
    ~ joan_told = true
    Joan Kettering: When we stop at the spot, this goes over the side. Till then I've nothing to do.
- else:
    { not s_fav_joan_done:
        ~ joan_found_seen = true
        ~ joan_told = true
    }
    Joan Kettering: This goes in my toolbox, locked.
    { s_fav_joan_done:
        #set_global:s_fav_joan_fixed:true
        ~ s_fav_joan_fixed = true
        Joan Kettering: You felt that thrum? Governor goes back on, and it stays on.
        ~ joan_found_seen = true
        ~ joan_told = true
        Narrator: The thrum under the deck dies away.
    }
}
-> hub.topics

// The thank-you, once: taken is set directly before the give line, so the mark and the line run in one step and a chat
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
Joan Kettering: Thanks for finding that for me. My engine's in steady hands till morning.
+ [Leave her. #kind:leave]
    #exit_conversation
    -> helped_bow
