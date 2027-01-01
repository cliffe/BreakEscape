// Lorna Petrie: hotel manager, on the lobby desk; lives in (staff_room).
// Same words whoever is dealt. Relic quest: #quest_ask:v_lorna sets pq_v_lorna_wants to an interests clue id
// (int_bottles, int_lighthouses, int_charts, int_finds, int_diving, key_bells, key_towns, int_songs).
// The engine sets pq_v_lorna_ready while the player holds the relic she asked for.
// Her first meeting tells the player that room 12's bolt sticks and the housekeeper has the master key:
// v_lorna_bolt_told, which the housekeeper's good pretext needs.

// Server and engine globals
VAR tc_open_v_lorna = false
VAR tc_mark_v_lorna = false
VAR pq_v_lorna_wants = ""
VAR pq_v_lorna_handed = false
VAR pq_v_lorna_revealed = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false
VAR pq_v_lorna_lost = false
VAR pq_v_lorna_refused = ""
VAR v_lorna_bolt_told = false
VAR pq_v_lorna_ready = false

// Story state
VAR lorna_met = false
VAR lorna_beaten_seen = false
VAR lorna_wronged_seen = false
VAR lorna_found_seen = false
VAR lorna_cleared_seen = false
VAR lorna_lost_seen = false
VAR lorna_reward_got = false
// Her speech after a revealing hand-in has been said (a cut chat plays it, with the phone scene, on the next talk).
VAR lorna_speech_said = false
// Her thanks for the keepsake, set with the line: a cut chat brings it back only if it was never said.
VAR lorna_thanked = false
// The lead line for a gift still owed (reward_again) has been said; the choice for it stays in topics until taken.
VAR lorna_reward_told = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0
// The storm (scenario globals): rain at 35, squall at 55. One line per mark, once per game (=== weather ===).
VAR doom_threshold_rain = false
VAR doom_threshold_squall = false
VAR v_lorna_rain_said = false
VAR v_lorna_squall_said = false
// Set when she has already said it aloud at the desk (the lamp remarks); the chat line is then dropped.
VAR v_lobby_rain_said = false
VAR v_lobby_squall_said = false
// Grace's favour (scenario globals): the player agreed to fetch the water list (yes), Lorna wrote it (done), an
// innocent Grace had the bottles stopped (fixed). Her return line about it is said once per state.
VAR v_sq_grace_yes = false
VAR v_sq_grace_done = false
VAR v_sq_grace_fixed = false
VAR lorna_list_said = false
VAR lorna_list_fixed_said = false
// Her own favour (scenario globals, so a reload keeps them): asked, yes or no, done (the player minded the desk and
// the phone was answered or left), put right (an innocent Lorna rang the lifeboat station back). v_sq_lorna_call is
// what the lifeboat heard: "ring" (nobody answered), "lie", "truth" or "hedge"; the scenario's squall rows read it.
VAR v_sq_lorna_asked = false
VAR v_sq_lorna_yes = false
VAR v_sq_lorna_no = false
VAR v_sq_lorna_done = false
VAR v_sq_lorna_fixed = false
// Synced scenario global: the scenario's own rows also set it to "ring" if the scene can no longer play.
VAR v_sq_lorna_call = ""
// True while the player has the ringing phone to deal with, so a chat cut mid-call picks it up again.
VAR lorna_on_phone = false
// The ring was just described: the first pass through on_phone says nothing more. A reopen there says it rings.
VAR lorna_ring_fresh = false
// The call came from after_found_out (a cut hand-in chat), which marks her found-out line as seen.
VAR lorna_call_via_found = false
// The last bell has rung: too late for the call.
VAR pq_last_bell = false // Synced scenario global
// The Examiner starts with a PIN cracker, so she gives the staff supper instead.
VAR v_role_examiner = false
// Harbour Life: the player noted Colin's post about the booking mix-up (scenario global, set by the engine on noting)
VAR se_intel_hl_lorna_bookings = false

// The other four, for her one line after anyone is knocked out (v_lorna_saw_ko)
VAR v_lorna_saw_ko = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false

=== function lorna_done() ===
~ return pq_v_lorna_beaten or pq_v_lorna_wronged or pq_v_lorna_revealed

=== function others_down() ===
~ return pq_v_samira_beaten or pq_v_samira_wronged or pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_colin_beaten or pq_v_colin_wronged

=== function relic_name() ===
{
- pq_v_lorna_wants == "int_bottles": ~ return "ship in a bottle"
- pq_v_lorna_wants == "int_lighthouses": ~ return "lighthouse model"
- pq_v_lorna_wants == "int_charts": ~ return "chart of the bay"
- pq_v_lorna_wants == "int_finds": ~ return "seabed pot"
- pq_v_lorna_wants == "int_diving": ~ return "diving helmet"
- pq_v_lorna_wants == "key_bells": ~ return "chapel bell"
- pq_v_lorna_wants == "key_towns": ~ return "drowned village map"
- pq_v_lorna_wants == "int_songs": ~ return "concertina"
}
~ return "keepsake"

=== start ===
{ lorna_met or lorna_done(): -> hub }
~ lorna_met = true
{ pq_v_lorna_lost and not lorna_lost_seen: -> after_lost -> }
-> weather ->
{
- pq_v_lorna_lost:
    Lorna Petrie: You're in twelve, off the landing. The door's open.
- else:
    Lorna Petrie: Evening. You're in twelve, off the landing. The door's open.
}
Lorna Petrie: The bolt's being replaced, so it sticks. If it jams, the housekeeper has the master key. #set_global:v_lorna_bolt_told:true
~ v_lorna_bolt_told = true
+ [Thanks. Quiet tonight? #kind:ask]
    Lorna Petrie: A few guests and a coach party asleep upstairs. In November that's a crowd.
    -> hub.topics
+ [Anything else I should know? #kind:ask]
    Lorna Petrie: Breakfast is seven till nine. Watch the back stairs after dark; the rail's loose.
    -> hub.topics
+ [I'll find my own way. #kind:leave]
    ~ back = 2
    #exit_conversation
    Lorna Petrie: Shout if you need anything.
    -> hub

// A reopened chat lands here (the game reopens at the knot of the waiting choices) and opens with one line that is
// true now. Returns inside a talk come in by hub.checks(false), with no line of their own.
=== hub ===
-> checks(true)

= checks(reopened)
{ pq_v_lorna_beaten and not lorna_beaten_seen: -> after_beaten }
{ pq_v_lorna_wronged and not lorna_wronged_seen: -> after_wronged }
{ pq_v_lorna_revealed and not pq_v_lorna_beaten and not lorna_found_seen: -> after_found_out }
// A weather line said now is the one line for this return.
~ temp rain_before = v_lorna_rain_said
~ temp squall_before = v_lorna_squall_said
-> weather ->
~ temp weather_said = rain_before != v_lorna_rain_said or squall_before != v_lorna_squall_said
{ pq_v_lorna_handed and not lorna_done() and not lorna_cleared_seen: -> after_cleared }
{ pq_v_lorna_handed and not lorna_done() and v_sq_lorna_yes and not lorna_reward_got and not lorna_reward_told: -> reward_again }
{ pq_v_lorna_lost and not lorna_lost_seen and not lorna_done():
    -> after_lost ->
    -> topics
}
{ not v_lorna_saw_ko and others_down() and not lorna_done(): -> saw_ko }
// Return line after a goodbye or a reopen (after the event jumps above, which set back = 0).
{
- back == 1:
    ~ back = 2
- weather_said:
    ~ back = 0
- back == 2 or reopened:
    ~ back = 0
    -> status ->
}
-> topics

// One line that is true now. Nothing friendly once she has been fought or accused, or has beaten the player.
= status
{
- lorna_done():
    Lorna Petrie: What now?
- pq_v_lorna_lost:
    Lorna Petrie: Stay that side of the desk. What is it?
- v_sq_grace_fixed and not lorna_list_fixed_said:
    ~ lorna_list_fixed_said = true
    ~ lorna_list_said = true
    Lorna Petrie: Grace says no more bottles in the rooms till her results are back. I've stopped them.
- v_sq_grace_done and not v_sq_grace_fixed and not lorna_list_said:
    ~ lorna_list_said = true
    Lorna Petrie: Did that water list get to Grace? She said she needed it tonight.
- pq_v_lorna_handed:
    Lorna Petrie: {&You're back. Need something?|Need anything from the desk?|Yes?}
- pq_v_lorna_ready:
    Lorna Petrie: You've found it, haven't you? Let's see.
- pq_v_lorna_wants != "":
    Lorna Petrie: Has it turned up yet?
- else:
    Lorna Petrie: {&You're back. Need something?|Need anything from the desk?|Yes?}
}
->->

= topics
* {pq_v_lorna_beaten and not lorna_beaten_seen} [It's over, Lorna. #kind:accuse] -> after_beaten
* {pq_v_lorna_wronged and not lorna_wronged_seen} [I got it wrong. I'm sorry. #kind:say] -> after_wronged
* {pq_v_lorna_revealed and not pq_v_lorna_beaten and not lorna_found_seen} [I know what you are now. #kind:accuse] -> after_found_out
// Ask about, the relic slot, the story mark, her one guest choice, the exit.
+ {not lorna_done()} [Ask about... #kind:ask #ask_about] -> hub.checks(false)
// A gift still owed after a cut thanks (validator S8: the gift line sits in a choice reply).
+ {pq_v_lorna_handed and not lorna_done() and v_sq_lorna_yes and not lorna_reward_got} [You said you owed me something? #kind:ask]
    -> lorna_gift ->
    -> hub.topics
// After a lost fight nothing can be handed to her, so none of the asking or handing shows.
+ {not lorna_done() and pq_v_lorna_wants == "" and not pq_v_lorna_handed and not pq_v_lorna_lost} [Anything I can find for you? #kind:help] -> relic_ask
+ {not lorna_done() and pq_v_lorna_wants != "" and not pq_v_lorna_handed and not pq_v_lorna_ready and not pq_v_lorna_lost} [Where should I look for it? #kind:ask]
    -> relic_where ->
    -> hub.topics
// Her favour, after the relic ask and before the hand-in. Once the relic is held the hand-in choice asks it instead.
+ {not lorna_done() and pq_v_lorna_wants != "" and not pq_v_lorna_handed and not pq_v_lorna_ready and not v_sq_lorna_yes and not v_sq_lorna_no and not pq_v_lorna_lost} [Can I help with anything? #kind:help] -> favour_ask
// A no can be taken back until the hand-in.
+ {not lorna_done() and v_sq_lorna_no and not v_sq_lorna_yes and not pq_v_lorna_handed and not pq_v_lorna_lost} [I'll mind the desk and answer the phone. #kind:say]
    ~ v_sq_lorna_yes = true
    ~ v_sq_lorna_no = false
    Lorna Petrie: Thanks. It won't take a minute when the time comes. #unlock_task:v_favour_lorna
    -> hub.topics
+ {not lorna_done() and pq_v_lorna_wants != "" and not pq_v_lorna_handed and pq_v_lorna_ready and not pq_v_lorna_lost} [I found your {relic_name()}. #kind:show] -> hand_in
* {not lorna_done()} [{tc_mark_v_lorna: About the cash water deliveries|About something you found} #kind:show #needs:tc_mark_v_lorna] -> mark_talk
* {not lorna_done()} [Who brings the bottled water? #kind:ask] -> water
// Harbour Life: after the water question, in its place; held back while Grace's list choice shows (menu at six).
* {water and se_intel_hl_lorna_bookings and not lorna_done() and not pq_v_lorna_lost and not (v_sq_grace_yes and not v_sq_grace_done)} [I hear the new booking system lost Colin's room. #kind:say] -> bookings_talk
// Grace's favour: shown once the player has agreed to fetch the list, until Lorna has written it.
+ {not lorna_done() and v_sq_grace_yes and not v_sq_grace_done} [Which rooms have had the bottled water? #kind:ask] -> water_list
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    { lorna_done():
        Lorna Petrie: Yes. Off you go.
    - else:
        Lorna Petrie: Desk's here if you need it.
    }
    -> hub

// The weather, ahead of whatever else she says. The same words whether or not she is one of them; nothing once she
// has been fought, wronged or found out. At 55 the 35 line is dropped if it was never said.
=== weather ===
{
- lorna_done() or pq_v_lorna_lost:
- doom_threshold_squall and not v_lorna_squall_said and not v_lobby_squall_said:
    ~ v_lorna_squall_said = true
    ~ v_lorna_rain_said = true
    Lorna Petrie: Wind's up now. Mind the front door, it slams.
- doom_threshold_rain and not doom_threshold_squall and not v_lorna_rain_said and not v_lobby_rain_said:
    ~ v_lorna_rain_said = true
    Lorna Petrie: Hear that? Rain's come in.
}
->->

// Her one line after the player accused her and lost the fight (a tunnel: at first meeting the room details follow).
// The same whether she is one of them or not.
=== after_lost ===
~ back = 0
~ lorna_lost_seen = true
Lorna Petrie: Raise your hands to me again and you're out of this hotel.
->->

// Harbour Life: a guest who knows staff business. Wary and professional; closes nothing. Same words every game.
=== bookings_talk ===
Lorna Petrie: Colin tells everyone that one. I don't discuss other guests' bookings, so we'll leave it there. #delivery: clipped
-> hub.topics

=== mark_talk ===
Lorna Petrie: The water comes off my cousin's van, and head office pays whatever I write on the invoice.
-> hub.topics

=== water ===
Lorna Petrie: A firm up the coast; I've signed for every crate since I took this place on in March.
-> hub.topics

// Grace's favour: the player's own thought, then ask or not. Set before the page is handed over, so a cut chat
// never offers it twice. The same words in every deal.
=== water_list ===
Ask Lorna for the list of rooms that drank the water, for Grace? #speaker:player
+ [Ask her. #kind:ask]
    Lorna Petrie: The water? Let me look.
    Lorna Petrie: The whole of the second landing, that's the coach party. Most of the first. I'll jot the numbers down.
    ~ v_sq_grace_done = true
    Narrator: Lorna writes the room numbers on a hotel notepad and tears off the page. #give_item:notes:v_water_list
+ [Not yet. #kind:say]
- -> hub.topics

=== relic_ask ===
Lorna Petrie: Since you ask. #quest_ask:v_lorna
{
- pq_v_lorna_wants == "int_bottles": Lorna Petrie: There's a ship in a bottle in this hotel I want, if you find it.
- pq_v_lorna_wants == "int_lighthouses": Lorna Petrie: Bring me the old lighthouse model when you come across it.
- pq_v_lorna_wants == "int_charts": Lorna Petrie: I want the old chart of the bay, and I've no time to look for it.
- pq_v_lorna_wants == "int_finds": Lorna Petrie: If the clay pot from the seabed turns up, I'd like it.
- pq_v_lorna_wants == "int_diving": Lorna Petrie: Find me the old brass diving helmet and I'll make it worth your while.
- pq_v_lorna_wants == "key_bells": Lorna Petrie: I'd like the chapel bell from the bay, if you can lay hands on it.
- pq_v_lorna_wants == "key_towns": Lorna Petrie: Fetch me the map of the drowned village if you see it, please.
- pq_v_lorna_wants == "int_songs": Lorna Petrie: I'm after an old concertina, and I'm told there's one here.
- else: Lorna Petrie: Nothing comes to mind; ask me again later.
}
// Already in the bag: she says so, not where she last saw it.
{pq_v_lorna_ready:
    Lorna Petrie: Well, that's it there in your bag, isn't it?
- else:
    -> relic_where ->
}
-> hub.topics

// Where the thing she asked for was last seen (the relics never move).
=== relic_where ===
{
- pq_v_lorna_wants == "key_bells" or pq_v_lorna_wants == "key_towns": Lorna Petrie: Try the lobby. That's where I last saw it.
- pq_v_lorna_wants == "int_charts" or pq_v_lorna_wants == "int_finds": Lorna Petrie: Try the lounge. That's where I last saw it.
- pq_v_lorna_wants == "int_lighthouses" or pq_v_lorna_wants == "int_diving": Lorna Petrie: Try the laundry. That's where I last saw it.
- pq_v_lorna_wants == "int_bottles" or pq_v_lorna_wants == "int_songs": Lorna Petrie: Try the back office. That's where I last saw it.
}
->->

// Her favour: the ask once, then the player's own thought of the risk, then yes or no. A return after a cut
// ask skips straight to the risk. The same words whoever is dealt.
=== favour_ask ===
{not v_sq_lorna_asked:
    ~ v_sq_lorna_asked = true
    Lorna Petrie: When you bring it, I'll lock it in the back. Mind the desk for me while I do.
    Lorna Petrie: If the lifeboat station rings, tell them nobody from the hotel's on the water. They turn out for nothing otherwise.
    Lorna Petrie: The keypad firm left me a PIN cracker. It's yours. If you've already got one, have the staff supper. It'll set you up if you're hurt.
}
If Lorna's one of them, I'm telling the lifeboat not to look, on the one night people may walk into the sea. #speaker:player
+ [I'll mind the desk and answer the phone. #kind:say]
    ~ v_sq_lorna_yes = true
    Lorna Petrie: Thanks. It won't take a minute when the time comes. #unlock_task:v_favour_lorna
+ [No. I won't tell the lifeboat that. #kind:say]
    ~ v_sq_lorna_no = true
    Lorna Petrie: Fine. Bring it anyway and I'll lock it away myself.
- -> hub.topics

// The hand-in choice: her favour first if it was never answered, else the hand-in (the doing is inside it).
=== hand_in ===
{pq_v_lorna_lost: -> keep_it}
{not v_sq_lorna_yes and not v_sq_lorna_no: -> favour_ask}
-> give

// One tap: the engine's hand-over popup is the only warning. The #quest tag stays on the spoken reaction line.
// The gift and then the thanks, the same whatever her role; then the phone scene while she locks it away, then any
// reveal, or her innocent words. "kept" means she wasn't handed it.
=== give ===
Lorna Petrie: You've got it? Let me see. #quest:v_lorna
{
- pq_v_lorna_handed:
    -> owed_first ->
    -> phone ->
    -> call_or_after
- pq_v_lorna_refused == "kept":
    Lorna Petrie: Fine, I'll wait.
- else:
    -> refused
}
-> hub.topics

=== quest_thanks ===
{
- pq_v_lorna_wants == "int_bottles": Lorna Petrie: The ship in a bottle; good, thank you.
- pq_v_lorna_wants == "int_lighthouses": Lorna Petrie: The lighthouse model, much appreciated.
- pq_v_lorna_wants == "int_charts": Lorna Petrie: That's the chart, thank you, and I'll keep it somewhere safe.
- pq_v_lorna_wants == "int_finds": Lorna Petrie: The seabed pot, thank you, that's a help.
- pq_v_lorna_wants == "int_diving": Lorna Petrie: The diving helmet; well done.
- pq_v_lorna_wants == "key_bells": Lorna Petrie: The chapel bell, thank you, and I won't forget it.
- pq_v_lorna_wants == "key_towns": Lorna Petrie: The village map, thank you.
- pq_v_lorna_wants == "int_songs": Lorna Petrie: The concertina, good, that's one thing sorted.
- else: Lorna Petrie: Thank you.
}
->->

// After the hand-in, and on a talk after a cut: the gift first, then the thanks, each only if not had. The gift goes
// with minding the desk: none after a no. A call already picked up or dealt with means an older save has had its thanks.
=== owed_first ===
{v_sq_lorna_yes and not lorna_reward_got:
    -> lorna_gift ->
}
{not lorna_thanked and not lorna_on_phone and not v_sq_lorna_done:
    ~ lorna_thanked = true
    -> quest_thanks ->
}
->->

// The gift-given mark sits directly before the gift line: ink runs both in one step, so it is set only when the
// line and its tags are delivered, and a chat closed on the line does not give it twice.
=== lorna_gift ===
~ lorna_reward_got = true
{v_role_examiner:
    Lorna Petrie: You've one already. Take the staff supper, then. I've kept a plate warm, and nobody's stopped to eat it. #give_item:supper_plate1:v_reward_supper
- else:
    Lorna Petrie: Here's the PIN cracker the keypad firm left. It's no use to me. #give_item:pin-cracker:v_reward_pin_cracker
}
->->

// Her favour's doing, while she locks the keepsake away. Said yes: the player minds the desk and the lifeboat
// station rings. Said no: the phone rings out. v_sq_lorna_call is "ring" from the first ring (the scenario plays the
// ring on it). A chat cut mid-call leaves it as nobody answered until the next talk, which goes back to the phone
// (through after_cleared or after_found_out). Once answered or left to ring, never again.
// This tunnel only starts the call. Its choices live in the top-level knots on_phone and phone_reply: the game
// reopens a cut chat at the knot of the waiting choices, and each of those opens with a line saying where the call is.
=== phone ===
{v_sq_lorna_call != "": ->->}
{
- v_sq_lorna_yes:
    Lorna Petrie: Mind the desk. I'll be a minute.
    ~ v_sq_lorna_call = "ring"
    ~ lorna_on_phone = true
    ~ lorna_ring_fresh = true
    Narrator: Lorna takes it through to the back office. You're alone behind the desk. The phone rings. #set_global:v_sq_lorna_call:ring
- v_sq_lorna_no:
    ~ v_sq_lorna_call = "ring"
    Narrator: Lorna takes it through to the back office. Behind the desk the phone rings eight times and stops. #set_global:v_sq_lorna_call:ring
}
->->

// After the phone tunnel: the call if it is still ringing, else what follows it.
=== call_or_after ===
{lorna_on_phone and not v_sq_lorna_done and not pq_last_bell: -> on_phone}
-> after_call

// The ringing phone. A reopen lands here and hears that it is still ringing before the two choices.
=== on_phone ===
{not lorna_ring_fresh:
    Narrator: Lorna's still in the back office, and the phone on the desk is ringing.
}
~ lorna_ring_fresh = false
+ [Answer it. #kind:say]
    -> phone_reply
+ [Let it ring. #kind:say]
    ~ v_sq_lorna_done = true
    Narrator: It rings eight times and stops. Across the harbour, the light over the lifeboat station goes out. #set_global:v_sq_lorna_done:true
    -> desk_back

// The call answered. A reopen lands here and hears the question again before the replies.
// The hedge promises a ring-back at the squall, so it is only offered before the squall.
=== phone_reply ===
Narrator: A man on the line: "Lifeboat station. We've had a report of lights down by the reef. Is anyone from the hotel out on the water?"
-> replies

= replies
+ [Nobody from the hotel's on the water. #kind:say]
    Tell the lifeboat station nobody's out? They'll stand the crew down for the night. #speaker:player
    ++ [Tell them. #kind:say]
        ~ v_sq_lorna_call = "lie"
        ~ v_sq_lorna_done = true
        Narrator: "Right, that's what we needed. We'll stand the crew down for the night. Cheers." #set_global:v_sq_lorna_call:lie #set_global:v_sq_lorna_done:true
        Narrator: The line goes dead. Across the harbour, the light over the lifeboat station goes out.
    ++ [Think again. #kind:say]
        -> replies
+ [Something's wrong at the hotel tonight. Keep watching. #kind:say]
    ~ v_sq_lorna_call = "truth"
    ~ v_sq_lorna_done = true
    Narrator: "Wrong how? Never mind. We'll keep a crew on and the slipway lit till morning. Ring us the minute anyone goes near the water." #set_global:v_sq_lorna_call:truth #set_global:v_sq_lorna_done:true
    Narrator: The line goes dead. The light over the lifeboat station stays on.
+ {not doom_threshold_squall} [I'm a guest minding the desk. I don't know. #kind:say]
    ~ v_sq_lorna_call = "hedge"
    ~ v_sq_lorna_done = true
    Narrator: "Fair enough. We'll stand down for now, and I'll ring back at the height of the squall to check with Lorna." #set_global:v_sq_lorna_call:hedge #set_global:v_sq_lorna_done:true
    Narrator: The line goes dead. The light over the lifeboat station goes out.
- -> desk_back

=== desk_back ===
~ lorna_on_phone = false
Lorna Petrie: Right, that's locked away. Thanks for minding the desk. #unlock_task:v_favour_lorna #complete_task:v_favour_lorna
-> after_call

// What follows the call: her speech if the hand-in revealed her, else her innocent words.
=== after_call ===
{ pq_v_lorna_revealed:
    {lorna_call_via_found:
        ~ lorna_found_seen = true
    }
    -> quest_speech ->
    Narrator: Lorna has what she came for. It's too late to stop her now.
- else:
    -> cleared_lines ->
}
-> hub.topics

// An innocent Lorna after the hand-in: it stays locked away, and she puts right whatever the lifeboat heard.
=== cleared_lines ===
~ lorna_cleared_seen = true
Lorna Petrie: Good. It stays locked in the back, where nobody can get at it.
{
- v_sq_lorna_call == "truth":
    ~ v_sq_lorna_fixed = true
    Lorna Petrie: The station rang me back. You told them to keep watching. Good. #set_global:v_sq_lorna_fixed:true
- v_sq_lorna_call != "":
    ~ v_sq_lorna_fixed = true
    Lorna Petrie: I've rung the station back. They're keeping a crew on till morning, storm like this. #set_global:v_sq_lorna_fixed:true
    Narrator: Across the harbour, the light over the lifeboat station comes back on.
}
->->

// The thanks was cut (the chat closed while the server answered the hand-in): the lead line, once, on the next talk.
// The key itself is the choice in topics, which stays until it is taken.
=== reward_again ===
~ back = 0
~ lorna_reward_told = true
Lorna Petrie: I owe you something for finding that.
-> hub.topics

// "accused": a fight was started with her, so the server takes nothing more. Anything else can be tried again.
=== refused ===
{pq_v_lorna_refused == "accused": -> keep_it}
Narrator: That didn't go through. Try again in a moment.
-> hub.topics

=== keep_it ===
Lorna Petrie: Not after that. Keep it, and stay that side of the desk.
-> hub.topics

// The hand-in chat was cut before her innocent words: anything owed, the phone scene (if it never started) and those
// words now.
=== after_cleared ===
~ back = 0
-> owed_first ->
-> phone ->
-> call_or_after

// A hand-in chat cut before her speech (the phone scene too, if it never started): both now, once, then on.
// If she was knocked out or the last bell came first, the scenario settled the call as "ring" (nobody answered).
=== after_found_out ===
~ back = 0
{pq_v_lorna_handed and not lorna_speech_said:
    ~ lorna_call_via_found = true
    -> owed_first ->
    -> phone ->
    -> call_or_after
}
~ lorna_found_seen = true
Lorna Petrie: You've seen enough, then. Your room's still twelve. I'd go to bed if I were you.
-> hub.topics

// Opened by her own npc_ko mapping, 5 s after she goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{ pq_v_lorna_beaten and not lorna_beaten_seen: -> after_beaten }
{ pq_v_lorna_wronged and not lorna_wronged_seen: -> after_wronged }
Narrator: Lorna is out cold. #exit_conversation
-> END

=== after_beaten ===
~ back = 0
~ lorna_beaten_seen = true
-> caught_speech ->
Lorna Petrie: You can have the desk. It won't stop anything now. #exit_conversation
-> END

=== after_wronged ===
~ back = 0
~ lorna_wronged_seen = true
Lorna Petrie: I run a hotel. That's all I do.
Lorna Petrie: Get away from my desk. #exit_conversation
-> END

// Her one line after another guest is knocked out. Names nobody; true whether she is one of them or not.
=== saw_ko ===
~ back = 0
Lorna Petrie: I've a guest out cold and no doctor till morning. Whatever that was about, not again in my hotel.
~ v_lorna_saw_ko = true
-> hub.topics

// Her speech once she is put down as a cultist (lore plan 6.5).
=== caught_speech ===
Lorna Petrie: Yes. I booked them all in, and I signed for every crate of that water.
->->

// Her speech after a hand-in that reveals her, about what the lifeboat heard (favours, LINES_eh02 5). Bored.
// A refused favour rang out like a call let ring. No call at all (a cut chat) skips the first line.
=== quest_speech ===
~ lorna_speech_said = true
{
- v_sq_lorna_call == "lie":
    Lorna Petrie: You told them what I asked. The lifeboat won't be looking for anyone tonight.
- v_sq_lorna_call == "truth":
    Lorna Petrie: You told them to keep watching. Let them. By the time they launch, it's done.
- v_sq_lorna_call == "hedge":
    Lorna Petrie: They'll ring back at the squall, and there'll be nobody on this desk to answer.
- v_sq_lorna_call == "ring":
    Lorna Petrie: The phone rang and nobody answered. They'll take that as a quiet night.
}
Lorna Petrie: What you brought me is the town's payment, and now the reef's paid.
Lorna Petrie: The doors unlock at two. I'll be gone before then.
->->
