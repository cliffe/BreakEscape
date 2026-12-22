// Eldritch Hacker lodge, "Members' Night" (PQ S7d handler rewrite; EH_LODGE_PLAN rev 8.1 §2.3, PQ_S7_PLAN §3.3).
// The handler, a phone contact in the player's phone. Deep, slow, dry and deadpan (d12): a man in his
// fifties whom nothing uncanny impresses. No speaker prefix on a phone contact's lines; each at most 25 words.
// An opening-room NPC for DL8: he grants no fact and gives no code. Draft lines (slice 9 rewrites and voices them).
// - brief_call: the call that rings on load (timedConversation, untilAnswered, callback on a miss). The hook first
//   (a callback or a slow answer prefixes it, it adds no line), who you are, the five and the case board, errands,
//   how to accuse, the tide, the gauge's three warnings. Ends #exit_conversation then -> DONE; never reaches the hub.
// - start: the same brief as texts, for a player who opens the thread before answering; both set eh_briefing_done.
// - hub: the safe choice first; "Report in" once any member has been handed in or revealed (both public acts, so the
//   menu leaks nothing); "Go below" only under pq_seal, pq_last_bell or pq_wrong_ko_finale. Once pq_finale is set the
//   menu is gone: one line, then the thread ends.
// - Report in: #report_in: then a three-way branch (line down, all unmasked, keep at it). "All unmasked" bumps rite_call.
// - The seal and the last bell open the rite themselves (scenario triggers, open_rite auto) and send a text from this
//   contact; Go below reopens the rite after its X (rite_call + 1; the open_rite trigger is not onceOnly).
// - Tool knots (tool_*) and circle_warned are also entry knots for eventMappings on this phone
//   (L4 wiring: lodge_taught_<topic>, lodge_vestry_print, eh_circle_warned); each reads pq_finale first.
VAR eh_briefing_done = false
VAR pq_report_failed = false
VAR pq_all_revealed = false
VAR pq_finale = false
VAR pq_seal = false
VAR pq_last_bell = false
VAR pq_wrong_ko_finale = false
VAR rite_call = 0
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
// Written by the engine on every call (README_ink_best_practices "How the call came about")
VAR call_answer_seconds = 0
VAR call_is_callback = false

=== function any_public ===
~ return pq_ded_l_quayle_handed or pq_ded_l_quayle_revealed or pq_ded_l_quayle_beaten or pq_ded_l_quayle_wronged or pq_ded_l_menon_handed or pq_ded_l_menon_revealed or pq_ded_l_menon_beaten or pq_ded_l_menon_wronged or pq_ded_l_oduya_handed or pq_ded_l_oduya_revealed or pq_ded_l_oduya_beaten or pq_ded_l_oduya_wronged or pq_ded_l_wrona_handed or pq_ded_l_wrona_revealed or pq_ded_l_wrona_beaten or pq_ded_l_wrona_wronged or pq_ded_l_hargreaves_handed or pq_ded_l_hargreaves_revealed or pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_wronged

=== brief_call ===
// lint: call-knot
{
- call_is_callback: You called back. Good. The tide bell rang at nine-thirteen, and my sensor saw the vestry door open.
- call_answer_seconds > 10: Took your sweet time. The tide bell didn't. It rang at nine-thirteen, and my sensor saw the vestry door open.
- else: The tide bell rang at nine-thirteen. The same minute, my sensor saw the vestry door open.
}
+ [Who opened it?]
    Nobody's badge was used. The sensor only saw the door move, and the bell rang with it. That's what you're there to find out.
+ [Go on.]
    Cultists, a sea god and a bar. I've had worse evenings. Here's what I know.
- As far as the lodge knows, you're a hopeful new member. Five are under suspicion. The staff aren't members. Leave them out of it.
Members will ask for errands. Do one, and their file fills in. Do it for a cultist, and you've helped the rite.
To accuse someone, hit them; you'll confirm first. Hit an honest member and the tide rises fast. You've about an hour before the last bell. #delivery: slow, dry
Your tide gauge: the wave means robed members on the stair, the eye means Dagon is awake below, the skull means the rite has started.
High water calls up Dagon.
~ eh_briefing_done = true
Open your casebook, go north through the porch into the foyer. The door bolts behind you, so finish outside first. Call me when you're ready. #set_global:eh_briefing_done:true
#exit_conversation
-> DONE

=== start ===
{ pq_finale:
    -> after_finale
}
{ eh_briefing_done:
    -> hub
}
The tide bell rang at 21:13. The same minute, my sensor saw the vestry door open. #set_global:eh_briefing_done:true
As far as the lodge knows, you're a hopeful new member.
Five members are under suspicion. Your casebook lists the signs of a cultist, and what you've found on each.
The staff aren't members. Leave them out of it.
Members will ask for errands. Do one, and their file fills in. Do it for a cultist, and you've helped the rite.
To accuse someone, hit them. You'll be asked to confirm first. Hit an honest member and the tide comes in fast.
The tide comes in slowly. High water calls up Dagon. You've about an hour before the last bell, then they start without you.
On your gauge, the wave means robed members on the stair, the eye means Dagon is awake below, the skull means the rite has started.
~ eh_briefing_done = true
Open your casebook, go north through the porch into the foyer. The door bolts behind you, so finish outside first. Call me when you're ready. #set_global:eh_briefing_done:true
-> hub

=== hub ===
{ pq_finale:
    -> after_finale
}
-> choices

= choices
+ [Nothing for now.] -> hub_wait
+ { any_public() } [Report in] -> report_in
+ { pq_seal or pq_last_bell or pq_wrong_ko_finale } [Go below] -> go_below
+ { not (pq_seal or pq_last_bell or pq_wrong_ko_finale) } [I'm ready to go below.] -> ready_below
+ [Where do I start?] -> tips
+ { not (tool_bags_text and tool_devices_text and tool_raffle_text and tool_vestry_text and tool_office_text) } [How does the kit work?] -> kit_menu

=== hub_wait ===
// The exit now says the next step, so it gives something: a state-based nudge, not a random bark.
{ any_public():
    Fine. Keep handing members in or unmasking them. When you think all five are done, choose Report in.
- else:
    Fine. Talk to the members first and watch your casebook fill. Call me when you've something for the board.
}
#exit_conversation
-> hub

=== report_in ===
Hold on. Checking the board. #report_in:
{ pq_report_failed:
    The line's down. Try again.
    -> hub.choices
}
{ pq_all_revealed:
    -> rite_ready
}
That's not all of them. Keep at it.
-> hub.choices

=== rite_ready ===
// Both report_in and ready_below end here once all five are unmasked: the player picks when the rite starts.
That's every cultist unmasked. Say when and the rite starts.
+ [Start the rite.]
    ~ rite_call = rite_call + 1
    -> END
+ [Not yet.]
    Fine. Call me back when you're ready. #exit_conversation
    -> hub

=== ready_below ===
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
Not yet. The way down opens once every cultist is unmasked, or once you've done an errand for an honest member.
-> hub.choices

=== go_below ===
Opening the way down. Go when you're ready, and not before.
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
Start by talking. Ask members about themselves first. Once they're chatting, they'll tell you about each other.
-> hub.choices

= forum
~ handler_tip_forum_seen = true
The catalogue PC in the library has the forum. Who posts, and under what name.
Kwame and Gwen see everything. Bartenders and stewards always do.
Ask people to show you things. What you see counts. What they claim doesn't.
-> hub.choices

= key
~ handler_tip_key_seen = true
Bags, phones and the secretary's office hold the rest. Each takes a little work.
Read the key on the board closely. Most of its lines want two signs, and half a line proves nothing.
-> hub.choices

= deduced
~ handler_tip_deduced_seen = true
If a line needs two signs, and nobody else can hold the second one, that person is Deduced. The board stamps them.
-> hub.choices

= errands
{ handler_errands_told:
    You've had all my wisdom. Check each member against the board before a hand-in. The rest is in their pockets.
    -> hub.choices
}
An errand pays off differently by member. An honest member helps you back.
Do one for a cultist and they unmask, and the tide rises.
Hold each of them up against the key. That's all my wisdom.
~ handler_errands_told = true
-> hub.choices

=== kit_menu ===
+ [That's enough for now.] -> hub.choices
+ {not tool_bags_text} [Bags.] -> tool_bags_text
+ {not tool_devices_text} [Phones and computers.] -> tool_devices_text
+ {not tool_raffle_text} [The raffle cards.] -> tool_raffle_text
+ {not tool_vestry_text} [The vestry reader.] -> tool_vestry_text
+ {not tool_office_text} [The secretary's office.] -> tool_office_text

=== kit_after ===
{ tool_bags_text and tool_devices_text and tool_raffle_text and tool_vestry_text and tool_office_text:
    That's the whole kit.
    -> hub.choices
}
-> kit_menu

=== tool_bags ===
{ pq_finale:
    -> after_finale
}
-> tool_bags_text

=== tool_bags_text ===
Luggage locks. Your picks will do, but not with the owner sitting right there.
Leave something of theirs well inside their room, not in a doorway, and step back.
They'll walk off to put it away. While they're gone, the bag is yours.
Gwen and Kwame keep the lost and found if you need another go.
Or leave some of Kwame's fridge food near them. That draws them away for a minute.
-> kit_after

=== tool_devices ===
{ pq_finale:
    -> after_finale
}
-> tool_devices_text

=== tool_devices_text ===
Phones want a PIN, and people use dates: a birthday, an anniversary, a day that matters to them.
Some members post their dates on Tidings, on the library catalogue PC.
The print kit shows which keys get pressed.
For a machine, your keylogger clips behind the keyboard while the owner's away, and catches the password when they come back.
-> kit_after

=== tool_raffle ===
{ pq_finale:
    -> after_finale
}
-> tool_raffle_text

=== tool_raffle_text ===
A raffle card with a code on it. Leave one well inside a member's room, not in a doorway.
They'll take it to the drum, scan it and sign in. Your capture log does the rest.
-> kit_after

=== tool_vestry ===
{ pq_finale:
    -> after_finale
}
-> tool_vestry_text

=== tool_vestry_text ===
The vestry reader wants a print. Your kit lifts one from a glass or a cup. Somebody enrolled has to have touched it.
-> kit_after

=== tool_office ===
{ pq_finale:
    -> after_finale
}
-> tool_office_text

=== tool_office_text ===
The office takes a staff card, and there's a spare in the key safe. Siobhan set its code.
The card copier in your kit reads a staff badge held close for a few seconds.
People do tell callers things. Contractors leave their names on everything. Try the notice board.
-> kit_after

=== circle_warned ===
{ pq_finale:
    -> after_finale
}
// The ping says "They know someone's asking", and the tamper toast says what moved. This line adds the
// one thing left: the board keeps what the player wrote (FREEZE_R1 M1: one line for both branches;
// wrong_said is kept as a var but no longer read here).
Whatever they moved, your board still has. Watch yourself.
-> hub.choices

=== after_finale ===
You're past what I can help with. Go and finish it. I'll be here, unimpressed. #exit_conversation
-> END
