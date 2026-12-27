// The handler on the sat-link. Home knot `start` is the text thread: opt-in hints, a nudge then the method,
// never a code or a clue. Calls:
//   opening_call  at the start (timedConversation, skipped once s_briefing_done)
//   foredeck_call on room_entered:foredeck once ship_grade is written; warns before the debrief
// The debrief choice sets s_debrief_go, which starts the credits.

VAR ship_grade = ""
VAR s_on_foredeck = false
VAR pq_finale = false
VAR s_briefing_done = false
VAR s_debrief_go = false
VAR pq_last_bell = false
VAR rite_call = 0
VAR cap_range_told = false
VAR s_call_answered = false

VAR hx_start_n = 0
VAR hx_end_n = 0
VAR hx_logins_n = 0
VAR hx_scanner_n = 0
VAR hx_locks_n = 0
VAR hx_phone_n = 0
VAR hx_errand_n = 0
VAR hx_calls_n = 0
VAR hx_debrief_warned = false

=== start ===
Text me if you get stuck. You'll get a nudge first, then the method if you ask again.
-> hub

=== hub ===
+ {pq_last_bell and not pq_finale} [Go below.] -> go_below_now
+ {s_on_foredeck and not s_debrief_go and not hx_debrief_warned} [I'm ready for the debrief.] -> debrief_warning
+ {s_on_foredeck and not s_debrief_go and hx_debrief_warned} [Run the debrief.] -> run_debrief
+ {not pq_finale and not cap_range_told and hx_start_n < 2} [Where do I start?] -> start_hint
+ {not pq_finale and hx_logins_n < 2} [How do I get into the ship's computers?] -> logins_hint
+ {not pq_finale and hx_scanner_n < 2} [How do I get into the radio scanner?] -> scanner_hint
+ {not pq_finale and hx_locks_n < 2} [How do I open the locked cabinets and footlockers?] -> locks_hint
+ {not pq_finale and hx_phone_n < 2} [How do I get into Dev's phone?] -> phone_hint
+ {not pq_finale and hx_errand_n < 2} [How do I check what someone is really after?] -> errand_hint
+ {not pq_finale and hx_calls_n < 2} [How sure do I need to be before I act?] -> calls_hint
+ {not pq_finale and hx_end_n < 2} [How does the night end?] -> end_hint
+ {pq_finale and not s_on_foredeck} [Where do I go now?] -> deck_hint
+ [(Close.)]
    #exit_conversation
    -> hub

=== go_below_now ===
All right. The log's signed. This is where the night ends.
#exit_conversation
~ rite_call += 1
-> hub

=== start_hint ===
~ hx_start_n += 1
{ hx_start_n:
- 1: The captain. She asked for you, so start with her.
- else: Her cabin's the door on the west side of the bridge. Ask her about the computers while you're there.
}
-> hub

=== logins_hint ===
~ hx_logins_n += 1
{ hx_logins_n:
- 1: The bridge, engine, mess and sat-link PCs share one login. The captain has it.
- else: Ask the captain for access. If you'd rather not, her spare master card is in her key cabinet, and the login's printed on the sleeve.
}
-> hub

=== scanner_hint ===
~ hx_scanner_n += 1
{ hx_scanner_n:
- 1: The scanner has its own login. Engineers write those down near the kit.
- else: Look along the edge of the radio-room desk. The captain's comms sheet in her cabin has it too.
}
-> hub

=== locks_hint ===
~ hx_locks_n += 1
{ hx_locks_n:
- 1: Kit's the bosun. He deals with every lock on this ship, so ask him.
- else: Kit keeps a pick set in the bosun's locker in the mess. Once you've seen the captain, ask him about his cabin reports and he'll lend you a key.
}
-> hub

=== phone_hint ===
~ hx_phone_n += 1
{ hx_phone_n:
- 1: Read the hint on his lock screen. Ships keep that sort of date on file.
- else: The crew list in the captain's key cabinet gives each certificate date. Day, then month.
}
-> hub

=== errand_hint ===
~ hx_errand_n += 1
{ hx_errand_n:
- 1: Everyone has a reason to be up tonight. Find what would prove it: a phone, a log, a toolbox, a footlocker.
- else: Check their errand and their footlocker before you hand anything over. If you're still not sure, keep it.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: One mark on its own proves nothing. Two marks you've found yourself, not heard as gossip, means they're one of them.
- else: Check the casebook for two marks. When you're sure, punch them, and you'll be asked to confirm first. Leave the rest alone.
}
-> hub

=== end_hint ===
~ hx_end_n += 1
{ hx_end_n:
- 1: When you've made your calls, you sign the night's log. Anyone you haven't dealt with stays as they are.
- else: The log is by the chart table on the bridge. Signing it ends the night.
}
-> hub

=== deck_hint ===
Through the mess, out of the east door and across the open deck to the foredeck.
-> hub

=== opening_call ===
// lint: call-knot
// Kits: answering lifts the hold on fights once the call closes (t_s_hold_on_close).
~ s_call_answered = true
Handler: SAFETYNET calling. You're aboard the Patience Orme, an old cargo ship a long way from land. Her captain, Abena Owusu, asked for you.
Handler: Someone aboard is changing the ship's course, a little each watch. The captain wants to know who.
Handler: Her hold is full of bottled water from Innsmouth. Don't drink it. Nothing from that town is safe.
Narrator: Her new course leads to one empty patch of sea, where the chart shows nothing at all. The crew call it the spot. They don't say it fondly.
Handler: A gang called ENTROPY stole a seabed survey of that patch and sold it on. They never asked what the buyers wanted it for.
Handler: The crew's Wi-Fi box is in the radio room, next to the bridge. Your laptop picks it up when you're close.
// Set last, so a reload part-way through rings the whole call again.
~ s_briefing_done = true
#exit_conversation
-> DONE

=== foredeck_call ===
// lint: call-knot
{ ship_grade == "best" or ship_grade == "middle":
    Narrator: The sea floor is coming up under the keel, and it has streets on it.
}
{ ship_grade:
- "best": Handler: You stopped every cultist aboard, and nobody innocent paid for it.
- "middle": Handler: Not a clean night. You got one or two of the five wrong, or never decided.
- "full": Handler: You got three or four of the five wrong, or never decided. The ship will pay for it.
- "fed": Handler: All five calls went the cultists' way. The ship is theirs now. Get to the lifeboat.
- else: Handler: You're on deck. Stay where I can reach you.
}
-> debrief_warning

=== debrief_warning ===
~ hx_debrief_warned = true
+ {not s_debrief_go} [Run the debrief.] -> run_debrief
+ [Give me a minute.]
    Handler: Fine. Text me when you want it.
    #exit_conversation
    -> DONE

=== run_debrief ===
Handler: Right. Here's how the night ended.
#ending_check
~ s_debrief_go = true
#exit_conversation
-> DONE
