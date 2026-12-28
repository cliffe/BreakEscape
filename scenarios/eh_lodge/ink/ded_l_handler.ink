// Eldritch Hacker lodge, "Members' Night" (PQ S7d handler rewrite; EH_LODGE_PLAN rev 8.1 §2.3, PQ_S7_PLAN §3.3).
// The handler, a phone contact in the player's phone. Deep, slow, dry and deadpan (d12): a man in his
// fifties whom nothing uncanny impresses. No speaker prefix on a phone contact's lines; each at most 25 words.
// An opening-room NPC for DL8: he grants no fact and gives no code. Draft lines (slice 9 rewrites and voices them).
// - brief_call: the call that rings on load (timedConversation, untilAnswered, callback on a miss). The hook first
//   (a callback or a slow answer prefixes it, it adds no line), who you are, the five and the case board, errands,
//   what beating a cultist does, the tide (how to accuse is the casebook's notesHow, said once). Ends #exit_conversation then -> DONE; never reaches the hub.
// - start: the same brief as texts, for a player who opens the thread before answering; both set eh_briefing_done.
// - hub: the safe choice first; "Go below" last once a way is open, and the handler asks before the rite starts; "Report in" once any member has been handed in or revealed (both public acts, so the
//   menu leaks nothing); "The tide?" (the gauge's marks and what moves it) until pq_finale; "Go below" only under pq_seal, pq_last_bell or pq_wrong_ko_finale (also last on the kit menu, where a thread may be left). Once pq_finale is set the
//   menu is gone: one line, then the thread ends.
// - Report in: #report_in: then a three-way branch (line down, all unmasked, keep at it). "All unmasked" bumps rite_call.
// - The seal and the last bell open the rite themselves (scenario triggers, open_rite auto) and send a text from this
//   contact; Go below reopens the rite after its X (rite_call + 1; the open_rite trigger is not onceOnly).
// - Tool knots (tool_*) and circle_warned are also entry knots for eventMappings on this phone
//   (L4 wiring: lodge_taught_<topic>, lodge_vestry_print, eh_circle_warned); each reads pq_finale first.
// - old_case: every entry knot but the call goes here first in a case started before the quests. Report in can't work there
//   (the server has no quests for it), so the thread says what to do instead.
VAR eh_briefing_done = false // The whole briefing heard (the call ran to its end). The clocks run from lodge_evening_started.
VAR lodge_evening_started = false // Synced scenario global: the clocks are running (a call back can come long after)
VAR lodge_brief_cut = false // Synced scenario global: the opening call was hung up before its end (t_lodge_evening_hung_up)
VAR pq_report_failed = false
VAR pq_all_revealed = false
VAR pq_finale = false
VAR lodge_fed = false // Server-written at the stamp (accusation.finaleGlobals: fed)
VAR pq_seal = false
VAR pq_last_bell = false
VAR pq_wrong_ko_finale = false
// -1 is never seen in a case made since the personal quests: its scenario declares rite_call (0) and the sync fills it in
// before the first line. A case started before them declares none, so it keeps -1: see is_old_case and old_case.
VAR rite_call = -1
VAR old_case_told = false // The full message is said once; reopening the thread says it in one line
VAR deduction_closed = false // Synced scenario global. Only a case from before the quests ever closes; read by old_case only
VAR pq_ded_l_quayle_handed = false
VAR pq_ded_l_quayle_revealed = false
VAR pq_ded_l_quayle_beaten = false
VAR pq_ded_l_quayle_wronged = false
VAR pq_ded_l_menon_handed = false
VAR pq_ded_l_menon_revealed = false
VAR pq_ded_l_menon_beaten = false
VAR pq_ded_l_menon_wronged = false
VAR pq_ded_l_oduya_handed = false
VAR pq_ded_l_oduya_revealed = false
VAR pq_ded_l_oduya_beaten = false
VAR pq_ded_l_oduya_wronged = false
VAR pq_ded_l_wrona_handed = false
VAR pq_ded_l_wrona_revealed = false
VAR pq_ded_l_wrona_beaten = false
VAR pq_ded_l_wrona_wronged = false
VAR pq_ded_l_hargreaves_handed = false
VAR pq_ded_l_hargreaves_revealed = false
VAR pq_ded_l_hargreaves_beaten = false
VAR pq_ded_l_hargreaves_wronged = false
VAR handler_tip_talk_seen = false // the tips are saved VARs, not stitch read counts (a reload must not re-offer a spent tip)
VAR handler_tip_forum_seen = false
VAR handler_tip_key_seen = false
VAR handler_tip_deduced_seen = false
VAR handler_errands_told = false
// The opening lesson (OPENING_LESSON_R1, DL32 redesign): the call offers it. Earning a cell runs the case's
// onEarn.<cell> on the server, which writes who and what (literal strings; server-owned, never written here).
// Two mappings on this phone watch who and what: the first to change sets waiting and sends one nudge text.
// A cell earned before the player opts in is taught at once: the opt-in sets waiting when what is already set.
// The hub routes to `lesson` while one waits; the lesson teaches whichever cell was earned last.
// Every write sits in a choice branch, so a reopen that re-runs a knot top never counts twice.
VAR lodge_lesson_on = false // Synced scenario global
VAR lodge_lesson_off = false // Synced scenario global
VAR lodge_lesson_waiting = false // Synced scenario global
VAR lodge_lesson_n = 0 // Synced scenario global
VAR lodge_lesson_who = "" // Synced scenario global
VAR lodge_lesson_what = "" // Synced scenario global
VAR lodge_rapport_quayle = false // Synced scenario global
VAR lodge_rapport_hargreaves = false // Synced scenario global
VAR handler_rapport_told = false
VAR lodge_lesson_quiet = false // Synced scenario global: holds back a nudge for a lesson already read
VAR se_intel_tc_ded_l_quayle_belongings_1 = false // Synced scenario global
VAR quayle_show_won = false // Synced scenario global
VAR tc_open_ded_l_quayle = false // Synced scenario global, server-owned: this member will take questions about the others
VAR se_intel_tc_ded_l_hargreaves_belongings_1 = false // Synced scenario global
VAR ded_l_quayle_show_refused = false // Synced scenario global
VAR ded_l_quayle_cold = false // Synced scenario global
VAR ded_l_hargreaves_show_refused = false // Synced scenario global
VAR ded_l_hargreaves_cold = false // Synced scenario global
VAR lodge_inside = false // Synced scenario global
VAR lodge_turn_on = false // Scenario global, true in every game made since the turn call: an older game hears the rules in the first call
VAR lodge_turn_heard = false // Synced scenario global: the turn call ran to its end (Father Dagon has been told)
VAR lodge_picks_held = false // Server-written from the inventory (heldItemGlobals), as are the four below
VAR lodge_print_kit_held = false
VAR lodge_keylogger_held = false
VAR lodge_card_copier_held = false
VAR lodge_blank_held = false
VAR fake_page_given = false // Handler-local: the Fake sign-in page card is handed over once
// In-person opening (27 Dec): in a game made since, the handler briefs the player in person (ded_l_opening.ink) and
// brief_call never rings. The thread's first open says where he is now; the turn call doesn't introduce the cult again.
VAR lodge_inperson_on = false // Scenario global, true in every game made since the in-person opening
VAR handler_phone_hello = false // Handler-local: the thread's first line after the in-person opening, said once
// The gun warning (T4 2.1): the Private Eye hears it in the opening call. lodge_gun_told is set only on its last line,
// so a hang-up before then leaves it false and the text (scenario mappings, first draw) still comes.
VAR player_role = "" // Synced scenario global: the role id, set by the role pick
VAR lodge_gun_told = false // Synced scenario global: the gun warning has been given, by call or text
// Written by the engine on every call (README_ink_best_practices "How the call came about")
VAR call_answer_seconds = 0
VAR call_is_callback = false
// The clue topics (lodge clue slices 1-4): a game whose scenario sets this hears the five-card casebook and the
// three-line key. Everything else (an older game, or a save standing in an old knot) keeps the old lines.
VAR lodge_topic_mode = false // Scenario global (slice 4 sets it true)

=== function will_show(shown, refused, cold, beaten) ===
// Worth sending the player to: not shown yet, and nothing has closed the request for the evening
~ return not shown and not refused and not cold and not beaten

=== function any_public ===
~ return pq_ded_l_quayle_handed or pq_ded_l_quayle_revealed or pq_ded_l_quayle_beaten or pq_ded_l_quayle_wronged or pq_ded_l_menon_handed or pq_ded_l_menon_revealed or pq_ded_l_menon_beaten or pq_ded_l_menon_wronged or pq_ded_l_oduya_handed or pq_ded_l_oduya_revealed or pq_ded_l_oduya_beaten or pq_ded_l_oduya_wronged or pq_ded_l_wrona_handed or pq_ded_l_wrona_revealed or pq_ded_l_wrona_beaten or pq_ded_l_wrona_wronged or pq_ded_l_hargreaves_handed or pq_ded_l_hargreaves_revealed or pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_wronged

=== function lesson_pending() ===
// Driven by the waiting flag alone (R1 M1), and never in front of anything urgent (R1 B3)
~ return lesson_waits() and not lesson_member_settled()

=== function lesson_waits() ===
~ return lodge_lesson_waiting and lodge_lesson_on and not lodge_lesson_off and lodge_lesson_n < 3 and lodge_lesson_who != "" and not (pq_seal or pq_last_bell or pq_wrong_ko_finale or pq_finale)

=== function lesson_member_settled() ===
// A tile found on a member already unmasked, beaten or handed over teaches nothing: their row is settled (playtest 08)
{ lodge_lesson_who:
- "Prof. Harriet Quayle": ~ return pq_ded_l_quayle_revealed or pq_ded_l_quayle_beaten or pq_ded_l_quayle_wronged or pq_ded_l_quayle_handed
- "Ravi Menon": ~ return pq_ded_l_menon_revealed or pq_ded_l_menon_beaten or pq_ded_l_menon_wronged or pq_ded_l_menon_handed
- "Delphine Oduya": ~ return pq_ded_l_oduya_revealed or pq_ded_l_oduya_beaten or pq_ded_l_oduya_wronged or pq_ded_l_oduya_handed
- "Tomasz Wrona": ~ return pq_ded_l_wrona_revealed or pq_ded_l_wrona_beaten or pq_ded_l_wrona_wronged or pq_ded_l_wrona_handed
- "Mei Lin Hargreaves": ~ return pq_ded_l_hargreaves_revealed or pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_handed
}
~ return false

=== function is_old_case ===
~ return rite_call < 0

=== old_case ===
{ deduction_closed:
    The case is closed. Go below and finish it. I'll be here, unimpressed. #exit_conversation
    -> END
}
// Names the buttons as the player sees them: Hacktivity's briefing and mission page, then the resume screen's.
{ old_case_told:
    Still can't be finished. Choose Start again on Hacktivity, or New Session anywhere else.
    -> understood
}
~ old_case_told = true
This case was started before an update and can't be finished. You'll need a new one.
On Hacktivity, leave the game and choose Start again or Start New Mission. Anywhere else, reload the page and choose New Session.
This case's progress won't carry over. Start over won't help.
-> understood

= understood
+ [Understood. #kind:say]
    Good. See you in the new one. #exit_conversation
    -> hub

=== brief_call ===
// lint: call-knot
{
- call_is_callback: You called back. Good. The tide bell rang at nine-thirteen, and my sensor saw the vestry door open. #complete_task:lodge_answer_handler
- call_answer_seconds > 10: Took your sweet time. The tide bell didn't. It rang at nine-thirteen, and my sensor saw the vestry door open. #complete_task:lodge_answer_handler
- else: The tide bell rang at nine-thirteen. The same minute, my sensor saw the vestry door open. #complete_task:lodge_answer_handler
}
+ [Who opened it? #kind:ask]
    Nobody's badge was used. The sensor only saw the door move, and the bell rang with it. That's what you're there to find out.
+ [Go on. #kind:say]
- I run the small SAFETYNET desk that gets the cases nobody else wants. This is one of them.
We've traced what looks like ENTROPY activity to the Athenaeum. One or two of the five members are dealing with them.
Find out who, and what for. As far as the lodge knows, you're a hopeful new member.
The staff aren't involved. Leave them out of it.
{ lodge_topic_mode:
    Each member has five cards in your casebook: where they were when the bell rang, two interests, two things they carry.
    What people tell you is only what they said. The logs, the rooms and the laptop show what's true.
    -> brief_key ->
- else:
    Each member has four columns in your casebook: Where, Online, Bag and Mail. Each column has a sign to look for.
    Two of these four signs and a member is in on it. One proves nothing. #delivery: slow, dry
}
// A game made before the turn call (no lodge_turn_on in its scenario) never rings it: the rules it carries are said here, as before
{ not lodge_turn_on:
    What you find goes on their row. Members ask for errands. Do one for a cultist and you've helped the rite.
    The tide isn't weather. The rite is waking Dagon, and the water rises with him.
    Every cultist you beat weakens the rite, and the water drops with it.
    Fight an honest member and the tide comes in fast. #delivery: slow, dry
    -> gun_lines ->
    -> last_bell_line ->
    -> lesson_offer ->
}
- ~ eh_briefing_done = true
// lodge_evening_started starts the evening's clocks (tide drift, last bell, quay glimpse, laptop text). Heard to the end,
// it comes on here with the briefing, as eh_briefing_done always did. Cut short, the hang-up trigger sets it; never
// answered, the porch or the fallback timer does (scenario triggers t_lodge_evening_*, timer lodge_evening_fallback_t).
{
- lodge_inside:
    Get to work. Call me when you know who. #set_global:eh_briefing_done:true #set_global:lodge_evening_started:true
- else:
    Go north through the porch into the foyer. The door bolts behind you, so look around out here first. Call me when you know who. #set_global:eh_briefing_done:true #set_global:lodge_evening_started:true
}
#exit_conversation
-> DONE

=== brief_key ===
// Topic mode only: the three-line key, after a choice so the call never runs more than nine lines unbroken
+ [How do I tell who's in on it? #kind:ask]
+ [Go on. #kind:say]
- The key has three lines. Match one and they're in on it.
One: a pendant of pale gold.
Two: by the water when the bell rang, and keen on drowned bells. A lifeboat medal rules it out.
Three: any three of the water, the bells, drowned towns and a wave tattoo. #delivery: slow, dry
->->

=== gun_lines ===
// The gun warning, said once (lodge_gun_told is set on its last line, so a hang-up before then still gets the text)
{ player_role == "private_eye" and not lodge_gun_told:
    You've got a revolver. Point it at anyone and you're calling out everyone in the room. They'll all come at you.
    Search whoever goes down. If they're one of them, you'll find what they carry.
    ~ lodge_gun_told = true
    If not, you've hurt someone for nothing, and it will cost you. #set_global:lodge_gun_told:true #set_global:lodge_gun_warned:true
}
->->

=== last_bell_line ===
{
- lodge_evening_started: Go below on a high tide and Dagon's stronger. You've got under an hour before the last bell.
- else: Go below on a high tide and Dagon's stronger. You've got about an hour before the last bell.
}
->->

=== lesson_offer ===
// The opening lesson offer: the turn call makes it (an old game's first call does)
+ [Talk me through the first few clues. #kind:ask]
    ~ lodge_lesson_on = true
    Fine. Yes, this is the tutorial. I'll keep it short. #set_global:lodge_lesson_on:true
    {
    - lodge_lesson_what != "" and not lesson_member_settled():
        // A cell earned before the opt-in: teach it (its onEarn ran before lesson_on, so no nudge came)
        ~ lodge_lesson_waiting = true
        You've found something already. Open my thread after this call and I'll go through it. #set_global:lodge_lesson_waiting:true
    - else:
        -> lesson_directions ->
    }
+ [I'll work it out myself. #kind:say]
    ~ lodge_lesson_off = true
    ~ lodge_lesson_quiet = true
    #set_global:lodge_lesson_quiet:true
    Fine. It's all in your casebook. Call me if you're stuck. #set_global:lodge_lesson_off:true
- ->->

=== turn_call ===
// lint: call-knot
// The turn (OPENING-BUILD): rings once, on the first entry to the foyer (handler eventMapping, onceOnly; a game_loaded
// twin re-offers it after a reload). The only place before the undercroft that tells the player about Father Dagon.
// ENTROPY's part stays a sale of data: it names no member and touches no casebook cell.
// It sets lodge_turn_heard on its last line, and never eh_briefing_done or lodge_evening_started (the clocks).
{
- call_is_callback:
    You called back. Good.
    An update. ENTROPY's only part was a sale: stolen survey data about the sea floor. They never asked what it was for.
- else: An update. ENTROPY's only part was a sale: stolen survey data about the sea floor. They never asked what it was for.
}
// In person, the opening has already said there's a cult and a rite at high tide: here they get a name and a purpose
{ lodge_inperson_on:
    The buyers are the cult. They think a sea god, Father Dagon, sleeps under the lodge.
    The rite is meant to wake him, and the water rises with him.
- else:
    The buyers are a circle who think a sea god, Father Dagon, sleeps under the lodge.
    Tonight's rite is to wake him, and the water rises with him.
}
+ [A sea god. Seriously? #kind:ask]
    I've seen the tide gauge. Tonight, I'm taking him seriously.
+ [What does that change? #kind:ask]
    Up here, not much. Below, everything.
- { lodge_topic_mode:
    Offer the members a hand if you like. Run an errand for the cult and you've helped the rite. Beat one of them and the water drops.
- else:
    Members will ask you for errands. Run one for the cult and you've helped the rite. Beat one of them and the water drops.
}
Fight an honest member and the tide comes in fast. #delivery: slow, dry
-> gun_lines ->
-> last_bell_line ->
-> lesson_offer ->
~ lodge_turn_heard = true
That's the lot. Keep an eye on the tide. #set_global:lodge_turn_heard:true
#exit_conversation
-> DONE

=== function quayle_shown() ===
// Topic mode: her cuff pocket is off the menu once it has worked, or once she takes questions anyway
{ lodge_topic_mode:
    ~ return quayle_show_won or tc_open_ded_l_quayle
}
~ return se_intel_tc_ded_l_quayle_belongings_1

=== lesson_directions ===
// Where to get the first clue: said in the call, and again by the thread's late opt-in.
// Topic mode: Hargreaves's folder is no longer shown, so the fallback names nobody.
{
- lodge_topic_mode and not quayle_shown():
    Find Professor Quayle in the library, off the hall. One friendly question, then ask what's in her cuff pocket.
    Once she trusts you, ask her about the others. If she won't, try another member.
    When you've found something, I'll text you.
- lodge_topic_mode:
    Pick a member and ask about the others. If they won't say, be friendly first.
    When you've found something, I'll text you.
- not se_intel_tc_ded_l_quayle_belongings_1:
    Find Professor Quayle in the library, off the hall. One friendly question, then ask what's in her cuff pocket.
    If she won't show you, Mei Lin Hargreaves is in there too. Same again, with her folder.
    When you've found something, I'll text you.
- else:
    Find Mei Lin Hargreaves in the library, off the hall. One friendly question, then ask about her folder.
    When you've found something, I'll text you.
}
->->

=== start ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
{ eh_briefing_done:
    { lodge_inperson_on and not handler_phone_hello:
        ~ handler_phone_hello = true
        I'm back at the desk. Message me if you get stuck.
    }
    // The turn call is ringing or left as Call back: a pointer, then the menu (Father Dagon is told only in the call)
    { lodge_turn_on and lodge_inside and not lodge_turn_heard and not (pq_seal or pq_last_bell or pq_wrong_ko_finale):
        Answer my call, or call me back. There's an update on the case.
    }
    -> hub
}
// The way below opens without the briefing too: the last bell rings for a player who never heard it, and Go below is on the hub
{ pq_seal or pq_last_bell or pq_wrong_ko_finale:
    -> hub
}
// Before the call is answered: a pointer only. It does not set eh_briefing_done, so the call keeps ringing
// (untilAnswered, callback on a miss, and a hang-up mid-call leaves Call back), and the lesson offer stays reachable.
// lodge_brief_cut (set by the hang-up trigger): the call is no longer ringing, so the line points at Call back.
// In-person games have no opening call: the thread is loaded during the opening, so its first line is the hello.
{
- lodge_inperson_on:
    { not handler_phone_hello:
        ~ handler_phone_hello = true
        I'm back at the desk. Message me if you get stuck.
    }
- lodge_brief_cut:
    Call me back. I'll go through the job there.
- else:
    Answer my call, or call me back. I'll explain the job there.
}
#exit_conversation
-> hub

=== hub ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
{ lesson_pending():
    -> lesson
}
{ lesson_waits():
    -> lesson_settled
}
-> choices

= choices
// A reply saved before the update (the tide, the kit) comes back here, not through the hub
{ is_old_case():
    -> old_case
}
+ [Nothing for now. #kind:leave] -> hub_wait
+ { any_public() } [Report in #kind:say] -> report_in
+ { not (pq_seal or pq_last_bell or pq_wrong_ko_finale) } [I'm ready to go below. #kind:say] -> ready_below
+ { lodge_lesson_off and not lodge_lesson_on and lodge_lesson_n < 3 and not (pq_seal or pq_last_bell or pq_wrong_ko_finale or pq_finale) } [Show me how the clues work. #kind:ask] -> late_opt_in
+ [Where do I start? #kind:ask] -> tips
+ { not pq_finale } [The tide? #kind:ask] -> tide_how
+ { not (tool_bags_text and tool_devices_text and tool_raffle_text and tool_vestry_text and tool_office_text) } [The kit? #kind:ask] -> kit_menu
+ { pq_seal or pq_last_bell or pq_wrong_ko_finale } [Go below #kind:say] -> go_below

= late_opt_in
// Same writes as accepting in the call. A clue already waiting is taught at once, through the hub.
~ lodge_lesson_on = true
~ lodge_lesson_off = false
#set_global:lodge_lesson_on:true
#set_global:lodge_lesson_off:false
{
- lodge_lesson_what != "" and not lesson_member_settled():
    ~ lodge_lesson_waiting = true
    Fine. You've found something already. #set_global:lodge_lesson_waiting:true
    -> hub
- (not quayle_shown() and (pq_ded_l_quayle_wronged or pq_ded_l_quayle_beaten)) or (not lodge_topic_mode and (pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_beaten)):
    // The directions name these two. Thread text only: the voiced call keeps its own lines.
    { lodge_topic_mode:
        Fine. Pick another member and be friendly. Then ask about the others. I'll text you when you've found something.
    - else:
        Fine. Get a member to show you something. Ask one friendly question first. I'll text you when you've found something.
    }
    -> hub.choices
- else:
    -> lesson_directions ->
    -> hub.choices
}

=== hub_wait ===
// The exit now says the next step, so it gives something: a state-based nudge, not a random bark.
{ any_public():
    Fine. Keep unmasking whoever's in on it. When you think you've found them all, choose Report in.
- else:
    Fine. Talk to the members first and watch your casebook fill. Call me when you've something for the board.
}
#exit_conversation
-> hub

=== report_in ===
{ is_old_case():
    -> old_case
}
Hold on. Checking the board. #report_in:
{ pq_report_failed:
    The line's down. Try again.
    -> hub.choices
}
{ pq_all_revealed:
    -> rite_ready
}
At least one of them hasn't been unmasked yet. Look again at anyone you haven't cleared.
-> hub.choices

=== rite_ready ===
// Both report_in and ready_below end here once all five are unmasked: the player picks when the rite starts.
That's every cultist unmasked. Say when and the rite starts.
+ [Start the rite. #kind:say]
    ~ rite_call = rite_call + 1
    // The phone closes by itself (a text thread's #exit_conversation): the rite opens once it is down
    #exit_conversation
    -> END
+ [Not yet. #kind:say]
    Fine. Call me back when you're ready. #exit_conversation
    -> hub

=== ready_below ===
{ is_old_case():
    -> old_case
}
// The "Tell your handler you're ready to go below" task is hidden until a route opens the way down (scenario eventMappings),
// but the choice stays for a player who asks early. It checks the board the way Report in does; nothing is opened until all
// five members are unmasked. The refusal says what opens the way, never who: it is reached only with no seal and no last bell.
// A way that opened while the hub's choices were on screen skips the check and goes straight to Go below.
{ pq_seal or pq_last_bell or pq_wrong_ko_finale:
    -> go_below
}
Checking the board. #report_in:
{ pq_report_failed:
    The line's down. Try again.
    -> hub.choices
}
{ pq_all_revealed:
    -> rite_ready
}
{ pq_ded_l_quayle_wronged or pq_ded_l_menon_wronged or pq_ded_l_oduya_wronged or pq_ded_l_wrona_wronged or pq_ded_l_hargreaves_wronged:
    Not yet. The way down opens once everyone in on it is unmasked, or once you've done an errand for an honest member.
    That's if there's one left to help.
- else:
    Not yet. The way down opens once everyone in on it is unmasked, or once you've done an errand for an honest member.
}
-> hub.choices

=== go_below ===
// Asked every time, in the same words, so it never says whether anyone is still hidden.
Any cultist you haven't unmasked will be waiting down there. Go now?
+ [Yes. I'm going down. #kind:say] -> go_below_now
+ [Not yet. #kind:say]
    Fine. The way down stays open.
    -> hub.choices

=== go_below_now ===
// #exit_conversation: the phone closes by itself once the line has had time to be read, and the rite opens behind it
Opening the way down. Go when you're ready, and not before. #exit_conversation
~ rite_call = rite_call + 1
-> END

=== tips ===
// Follows progress: the tips run in order, but once any member has been handed in, revealed or fought, the
// opening "start by talking" tip is stale, so it drops talk but keeps forum, then the key, then the errands.
{ any_public():
    { not handler_tip_forum_seen: -> forum }
    { not handler_tip_key_seen: -> key }
    { not handler_tip_deduced_seen: -> deduced }
    -> errands
}
{ not handler_tip_talk_seen: -> talk }
{ not handler_tip_forum_seen: -> forum }
{ not handler_tip_key_seen: -> key }
-> errands

= talk
~ handler_tip_talk_seen = true
{ lodge_topic_mode:
    Start by talking. Ask members about each other. Answers are what they said, not proof.
- else:
    Start by talking. Ask members about themselves first. Once they're chatting, they'll tell you about each other.
}
-> hub.choices

= forum
~ handler_tip_forum_seen = true
The catalogue PC in the library has the forum. Who posts, and under what name.
{ not lodge_topic_mode:
    Kwame and Gwen see everything. Bartenders and stewards always do.
}
{ lodge_topic_mode:
    Win people over and they'll take your questions. What they tell you is a lead, not proof.
- else:
    Ask people to show you things. What you see counts. What they claim doesn't.
}
-> hub.choices

= key
~ handler_tip_key_seen = true
Bags, phones and the secretary's office hold the rest. Each takes a little work.
{ lodge_topic_mode:
    Read the key on the board closely. It has three lines.
    One: a pendant of pale gold.
    Two: by the water when the bell rang, and keen on drowned bells. A lifeboat medal rules it out.
    Three: any three of the water, the bells, drowned towns and a wave tattoo.
- else:
    Read the key on the board closely. Two of its four signs and a member is in on it. One proves nothing.
}
-> hub.choices

= deduced
~ handler_tip_deduced_seen = true
{ lodge_topic_mode:
    Check each row against the three lines. Anyone who matches one is in on it.
- else:
    If someone has two signs, they're in on it. Three ruled out, and they're cleared. Count it yourself; the board won't do it for you.
}
-> hub.choices

= errands
{ handler_errands_told:
    You've had all my wisdom. Check each member against the board before a hand-in. The rest is in their pockets.
    -> hub.choices
}
{ lodge_topic_mode:
    Everyone gives you something back for an errand, so a gift proves nothing.
- else:
    An errand pays off differently by member. An honest member helps you back.
}
Do one for someone in on it and they unmask, and the tide rises.
Hold each of them up against the key. That's all my wisdom.
~ handler_errands_told = true
-> hub.choices

=== tide_how ===
// Hub only (hidden once pq_finale is set, so it is still there after the seal and the last bell). Voiced; repeatable.
// The gauge's three marks, what moves the tide, when it stops, and the fourth-wall line: the gauge is the difficulty.
// Matches the doom sources (tide-story PLAN §7.4).
// Before the turn call (lodge_turn_on, not yet heard) it names no rite and no Dagon: they are the turn call's to tell
{
- lodge_turn_heard or not lodge_turn_on:
    Your tide gauge: the wave means robed members on the stair, the eye means Dagon is awake below, the skull means the rite has started.
    The rite pushes it up slowly. A cultist's errand, or knocking out an honest member, pushes it up hard. A lost fight adds a little.
    Beating a cultist brings it down. So does an errand for an honest member.
    It stops moving when you go below. Low tide, you face his shadow. Full tide, all of him.
- else:
    Your tide gauge. It creeps up slowly as the evening goes on.
    An errand for anyone in on it, or knocking out an honest member, pushes it up hard. A lost fight adds a little.
    Beating anyone in on it brings it down. So does an errand for an honest member.
    It stops moving when you go below. The higher it is then, the harder it gets.
}
And yes, the gauge is the difficulty setting. #delivery: dry
-> hub.choices

=== lesson_settled ===
// The text that says "Open my thread" cannot know the member is settled, so the thread answers it, and clears the
// wait so that the next clue on an open row is texted (follow-ups R1). It is not one of the three lessons.
~ lodge_lesson_waiting = false
~ lodge_lesson_quiet = true
#set_global:lodge_lesson_quiet:true
#set_global:lodge_lesson_waiting:false
{ lodge_topic_mode:
    New on {lodge_lesson_who}'s row: the {lodge_lesson_what} card. You've already settled that row, so it changes nothing.
- else:
    New on {lodge_lesson_who}'s row: the {lodge_lesson_what} tile. You've already settled that row, so it changes nothing.
}
-> hub.choices

=== lesson ===
// Thread text, unvoiced. The knot top only shows text; the writes are in the answers (R1 M2).
// Topic mode: no star icons; the question is whether the row now matches a line of the three-line key
{ lodge_topic_mode:
    New on {lodge_lesson_who}'s row in your casebook: the {lodge_lesson_what} card.
    { lodge_lesson_n == 0:
        Put their row beside the key on your board.
    }
    Does their row match a line of the key now?
    -> topic_ask
}
New on {lodge_lesson_who}'s row in your casebook: the {lodge_lesson_what} tile.
{ lodge_lesson_n == 0:
    Look at "What the icons mean" in your casebook. A picture with a star is a sign. Any other is only a fact.
}
Does it show the sign?
-> ask

= ask
+ [It shows the sign. #kind:say]
    ~ lodge_lesson_n = lodge_lesson_n + 1
    ~ lodge_lesson_waiting = false
    ~ lodge_lesson_quiet = true
    #set_global:lodge_lesson_quiet:true
    #set_global:lodge_lesson_n:{lodge_lesson_n}
    #set_global:lodge_lesson_waiting:false
    { lodge_lesson_n:
    - 1: If you're right, add it to any others on their row. One proves nothing. Honest members can carry one; the lodge isn't fussy.
    - 2: If you've read that right, count their row. Two signs, they're in the cult. Three ruled out, they're cleared.
    - else: If you've read that right, that counts toward two.
    }
    -> after
+ [It shows something else. #kind:say]
    ~ lodge_lesson_n = lodge_lesson_n + 1
    ~ lodge_lesson_waiting = false
    ~ lodge_lesson_quiet = true
    #set_global:lodge_lesson_quiet:true
    #set_global:lodge_lesson_n:{lodge_lesson_n}
    #set_global:lodge_lesson_waiting:false
    { lodge_lesson_n:
    - 1: If you've read that right, that sign's ruled out for them. Count their row: three ruled out, and they're cleared.
    - 2: If you've read that right, keep count. Three ruled out, and they can't reach two any more. That clears them.
    - else: If you've read that right, that's one more ruled out.
    }
    -> after
+ [I'm not sure. #kind:ask]
    Find the same picture under "What the icons mean". A star there makes it a sign. No star, and it isn't.
    -> ask

= topic_ask
// Same writes as ask. The skip has the writes of the skip in after.
+ [It does. #kind:say]
    ~ lodge_lesson_n = lodge_lesson_n + 1
    ~ lodge_lesson_waiting = false
    ~ lodge_lesson_quiet = true
    #set_global:lodge_lesson_quiet:true
    #set_global:lodge_lesson_n:{lodge_lesson_n}
    #set_global:lodge_lesson_waiting:false
    { lodge_lesson_n:
    - 1: If you've read it right, they're in on it. One card only does that if it's the pendant.
    - 2: Check for a lifeboat medal on their row. It cancels line two, but not line three.
    - else: If you've read it right, they're in on it.
    }
    -> after
+ [Not yet. #kind:say]
    ~ lodge_lesson_n = lodge_lesson_n + 1
    ~ lodge_lesson_waiting = false
    ~ lodge_lesson_quiet = true
    #set_global:lodge_lesson_quiet:true
    #set_global:lodge_lesson_n:{lodge_lesson_n}
    #set_global:lodge_lesson_waiting:false
    { lodge_lesson_n:
    - 1: That's normal. Only the pendant counts alone. Lines two and three need more cards on the row.
    - 2: Keep filling their row. A lifeboat medal there cancels line two, but not line three.
    - else: Then keep filling their row.
    }
    -> after
+ [I'm not sure. #kind:ask]
    A line counts only when their row has everything it asks for. The key is on your board.
    -> topic_ask
+ [That's enough lessons. #kind:say]
    ~ lodge_lesson_off = true
    ~ lodge_lesson_quiet = true
    #set_global:lodge_lesson_quiet:true
    Fine. Any row that matches a line of the key is in on it. Call me if you're stuck. #set_global:lodge_lesson_off:true
    -> hub.choices

= after
{ not lodge_topic_mode and not handler_rapport_told and lodge_lesson_what == "Bag" and ((lodge_rapport_quayle and lodge_lesson_who == "Prof. Harriet Quayle") or (lodge_rapport_hargreaves and lodge_lesson_who == "Mei Lin Hargreaves")):
    ~ handler_rapport_told = true
    She showed you because you asked something friendly first. That's called rapport.
}
{ lodge_lesson_n:
- 1:
    {
    - not lodge_topic_mode and will_show(se_intel_tc_ded_l_hargreaves_belongings_1, ded_l_hargreaves_show_refused, ded_l_hargreaves_cold, pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_revealed):
        Next, Mei Lin Hargreaves. Something friendly, then her folder.
    - will_show(quayle_shown(), ded_l_quayle_show_refused, ded_l_quayle_cold, pq_ded_l_quayle_wronged or pq_ded_l_quayle_beaten or pq_ded_l_quayle_revealed):
        Next, Professor Quayle. Something friendly, then her cuff pocket.
    - else:
        { lodge_topic_mode:
            Next, get another member talking. Be friendly first.
        - else:
            Next, get another member to show you something. Be friendly first.
        }
    }
- 2:
    Next, try a bag or a phone. Members leave them about. "The kit?" here covers the tools.
- else:
    { lodge_topic_mode:
        Short version: match a line of the key and they're in on it.
        That's the lot. You can read the key now, which puts you ahead of most of the lodge.
    - else:
        Short version: two signs, in the cult. Three ruled out, cleared.
        That's the lot. Two signs on a row, fight them. You can count now, which puts you ahead of most of the lodge.
    }
    -> hub.choices
}
// Thanks goes to the hub top, so a cell that landed while this lesson was open is taught next
+ [Thanks. #kind:say] -> hub
+ [That's enough lessons. #kind:say]
    ~ lodge_lesson_off = true
    ~ lodge_lesson_quiet = true
    #set_global:lodge_lesson_quiet:true
    { lodge_topic_mode:
        Fine. Any row that matches a line of the key is in on it. Call me if you're stuck. #set_global:lodge_lesson_off:true
    - else:
        Fine. Two signs, in the cult. Three ruled out, cleared. Call me if you're stuck. #set_global:lodge_lesson_off:true
    }
    -> hub.choices

=== kit_menu ===
+ [That's enough for now. #kind:leave] -> hub.choices
+ {not tool_bags_text} [Bags. #kind:ask] -> tool_bags_text
+ {not tool_devices_text} [Phones and computers. #kind:ask] -> tool_devices_text
+ {not tool_raffle_text} [The raffle cards. #kind:ask] -> tool_raffle_text
+ {not tool_vestry_text} [The vestry reader. #kind:ask] -> tool_vestry_text
+ {not tool_office_text} [The secretary's office. #kind:ask] -> tool_office_text
// A thread left on this menu reopens here: once the way down is open, Go below is here too, last, with its warning
+ { pq_seal or pq_last_bell or pq_wrong_ko_finale } [Go below #kind:say] -> go_below

=== kit_after ===
{ tool_bags_text and tool_devices_text and tool_raffle_text and tool_vestry_text and tool_office_text:
    That's the whole kit.
    -> hub.choices
}
-> kit_menu

=== tool_bags ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
-> tool_bags_text

=== tool_bags_text ===
{ lodge_picks_held:
    Luggage locks. Your picks will do, but not with the owner sitting right there.
- else:
    Luggage locks. A pick set will do, but not with the owner sitting right there. Gwen keeps one at the front desk.
}
Leave something of theirs well inside their room, not in a doorway, and step back.
They'll walk off to put it away. While they're gone, the bag is yours.
Gwen and Kwame keep the lost and found if you need another go.
Or leave some of Kwame's fridge food near them. That draws them away for a minute.
-> kit_after

=== tool_devices ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
-> tool_devices_text

=== tool_devices_text ===
Phones want a PIN, and people use dates: a birthday, an anniversary, a day that matters to them.
Some members post their dates on Tidings, on the library catalogue PC.
{ lodge_print_kit_held:
    The print kit shows which keys get pressed.
- else:
    A fingerprint kit shows which keys get pressed.
}
{ lodge_keylogger_held:
    For a machine, your keylogger clips behind the keyboard while the owner's away, and catches the password when they come back.
- else:
    For a machine, a keylogger clips behind the keyboard while the owner's away. Kwame's got one behind the bar.
}
-> kit_after

=== tool_raffle ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
-> tool_raffle_text

=== tool_raffle_text ===
{ lodge_blank_held:
    You've got a blank card for this. Write a member's name on it.
    Gwen will do one too, or print your own once your laptop's into the raffle printer.
- else:
    A raffle card with a code on it.
    Gwen will put a member's name on one, or print your own once your laptop's into the raffle printer.
}
Leave it well inside that member's room, not in a doorway.
They'll take it to the drum and scan it. It opens a page that looks like the raffle's.
Most people sign in without checking whose it is. Your laptop catches the rest.
{ not fake_page_given:
    ~ fake_page_given = true
    #give_item:technique_card:card_fake_page
}
-> kit_after

=== tool_vestry ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
-> tool_vestry_text

=== tool_vestry_text ===
{ lodge_print_kit_held:
    The vestry reader wants a print. Your kit lifts one from a glass or a cup. Somebody enrolled has to have touched it.
- else:
    The vestry reader wants a print. A fingerprint kit lifts one from a glass or a cup.
    Somebody enrolled has to have touched it. Try the unclaimed box in the cloakroom.
}
-> kit_after

=== tool_office ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
-> tool_office_text

=== tool_office_text ===
The office takes a staff card, and there's a spare in the key safe. Siobhan set its code.
{ lodge_card_copier_held:
    The card copier in your kit reads a staff badge held close for a few seconds.
}
People do tell callers things. Contractors leave their names on everything. Try the notice board.
-> kit_after

=== circle_warned ===
{ is_old_case():
    -> old_case
}
{ pq_finale:
    -> after_finale
}
// The ping says "They know someone's asking", and the tamper toast says what moved. This line adds the
// one thing left: the board keeps what the player wrote (FREEZE_R1 M1: one line for both branches;
// wrong_said is kept as a var but no longer read here).
Whatever they moved, your board still has. Watch yourself.
-> hub.choices

=== after_finale ===
{ lodge_fed:
    It's over down there. Get out of the lodge while you can. #exit_conversation
- else:
    You're past what I can help with. Go and finish it. I'll be here, unimpressed. #exit_conversation
}
-> END
