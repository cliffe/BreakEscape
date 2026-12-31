// The handler on the sat-link. Home knot `start` is the text thread: opt-in hints, a nudge then the method,
// never a code or a clue. The opening is his in-person chat on the quay (s_handler_quay.ink). Calls:
//   foredeck_call on room_entered:foredeck once ship_grade is written; warns before the debrief
// The debrief choice sets s_debrief_go, which starts the credits.

VAR ship_grade = ""
// Synced scenario global: the ids of the calls lost, comma-joined, written at the finale (CS20)
VAR ship_lost_ids = ""
// Synced scenario global: no cultist was stopped, written at the finale (CS22). Read only after it.
VAR s_none_stopped = false
VAR s_on_foredeck = false
VAR pq_finale = false
// Synced scenario global: set on the opening's last line (s_handler_quay.ink)
VAR s_briefing_done = false
VAR s_debrief_go = false
VAR pq_last_bell = false
VAR rite_call = 0
VAR cap_range_told = false
// Synced scenario global: set as the opening starts (s_handler_quay.ink)
VAR s_call_answered = false
VAR hx_key_told = false

VAR hx_start_n = 0
VAR hx_end_n = 0
VAR hx_logins_n = 0
VAR hx_scanner_n = 0
VAR hx_locks_n = 0
VAR hx_phone_n = 0
VAR hx_errand_n = 0
VAR hx_calls_n = 0
VAR hx_debrief_warned = false
// Synced scenario global: the foredeck call was taken (CS19A); a reload rings again until it is
VAR s_fore_heard = false

=== start ===
Text me if you get stuck. You'll get a nudge first, then the method if you ask again.
-> hub

=== hub ===
+ {pq_last_bell and not pq_finale} [The log's signed. Show me GO FORWARD. #kind:say] -> go_below_now
// The help stops once the log is signed (pq_last_bell), not only once the player has gone forward (pq_finale).
+ {not s_briefing_done and not pq_last_bell and not pq_finale and not hx_key_told} [What am I looking for? #kind:ask] -> key_again
+ {s_on_foredeck and not s_debrief_go and not hx_debrief_warned} [I'm ready for the debrief. #kind:say] -> debrief_warning
+ {s_on_foredeck and not s_debrief_go and hx_debrief_warned} [Run the debrief. #kind:say] -> run_debrief
+ {not pq_last_bell and not pq_finale and not cap_range_told and hx_start_n < 2} [Where do I start? #kind:ask] -> start_hint
+ {not pq_last_bell and not pq_finale and hx_logins_n < 2} [How do I get into the ship's computers? #kind:ask] -> logins_hint
+ {not pq_last_bell and not pq_finale and hx_scanner_n < 2} [How do I get into the radio scanner? #kind:ask] -> scanner_hint
+ {not pq_last_bell and not pq_finale and hx_locks_n < 2} [How do I open the locked cabinets? #kind:ask] -> locks_hint
+ {not pq_last_bell and not pq_finale and hx_phone_n < 2} [How do I get into Dev's phone? #kind:ask] -> phone_hint
+ {not pq_last_bell and not pq_finale and hx_errand_n < 2} [How do I know who to trust? #kind:ask] -> errand_hint
+ {not pq_last_bell and not pq_finale and hx_calls_n < 2} [How sure do I need to be before I act? #kind:ask] -> calls_hint
+ {not pq_last_bell and not pq_finale and hx_end_n < 2} [How does the night end? #kind:ask] -> end_hint
+ {pq_finale and not s_on_foredeck} [Where do I go now? #kind:ask] -> deck_hint
+ [(Close.) #kind:leave]
    #exit_conversation
    -> hub

=== go_below_now ===
Here it is. Press GO FORWARD, then go to the foredeck: out of the mess's east door and across the open deck.
#exit_conversation
~ rite_call += 1
-> hub

// The opening closed early (X or Esc before its last line): the key again, once.
// THE KEY (plan V3 section 9, DL10): word for word as s_handler_quay.ink's key lines; change both files together.
=== key_again ===
~ hx_key_told = true
They look like anyone else. You tell them by what they have, where they've been and what they're into.
Anyone with a pale-gold pendant is a cultist.
So is anyone who was at the stern rail tonight and is into the drowned bells. A lifeboat medal rules that out.
Or anyone with any three of these: the stern rail, the drowned bells, drowned villages, a wave tattoo.
Start with the web search on your laptop. Beatrix Lund is the only passenger, and her booking is online.
-> hub

=== start_hint ===
~ hx_start_n += 1
{ hx_start_n:
- 1: Look up Beatrix's booking on your laptop, then see the captain. She asked for you.
- else: Her cabin's the door on the west side of the bridge. Ask her about the computers while you're there.
}
-> hub

=== logins_hint ===
~ hx_logins_n += 1
{ hx_logins_n:
- 1: The bridge and engine PCs share one login, and the captain has it. Your laptop reaches anything on the crew Wi-Fi. The box is in the radio room.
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
- else: The captain's key cabinet takes Kit's key. See the captain first, then ask Kit about the cabins.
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
- 1: Trust what you find. Each of them has something you can break into: a phone, a laptop, a toolbox, a cash tin, a bag.
- else: Check what you've found on someone before you hand anything over. If you're still not sure, keep it.
}
-> hub

=== calls_hint ===
~ hx_calls_n += 1
{ hx_calls_n:
- 1: What people tell you proves nothing, even about themselves. Count only what you've found, then check it against the casebook's three rules.
- else: To accuse someone, punch them. You'll be asked first. Do it only when one rule is met in full: the gold, the bells, or three signs.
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

=== foredeck_call ===
// lint: call-knot
// CS19A: the narrator's words about the ship moved to the toast on entering the foredeck (t_s_foredeck), so they are not told twice.
~ s_fore_heard = true
// CS20: the real number of calls lost, counted from ship_lost_ids (the server's comma list of ids). The old wording stays
// as the fallback for a save that has the grade without the list.
~ temp lost = lost_count()
{ ship_grade:
- "best": Handler: You stopped every cultist aboard, and nobody innocent paid for it.
- "middle":
    { lost:
    - 1: Handler: Not a clean night. One of your five calls was wrong or never made.
    - 2: Handler: Not a clean night. Two of your five calls were wrong or never made.
    - else: Handler: Not a clean night. One or two of your five calls were wrong or never made.
    }
- "full":
    { s_none_stopped:
        Handler: You didn't stop a single cultist. The ship will pay for it.
    - else:
        { lost:
        - 3: Handler: Three of your five calls were wrong or never made. The ship will pay for it.
        - 4: Handler: Four of your five calls were wrong or never made. The ship will pay for it.
        - else: Handler: Three or four of your five calls were wrong or never made. The ship will pay for it.
        }
    }
- "fed": Handler: All five of your calls were wrong or never made. The ship is theirs now. Get to the lifeboat.
- else: Handler: You're on deck. Stay where I can reach you.
}
-> debrief_warning

// The five ids never contain one another, so a substring test per id counts the list.
=== function lost_count() ===
~ temp n = 0
{ ship_lost_ids ? "dev":
    ~ n += 1
}
{ ship_lost_ids ? "joan":
    ~ n += 1
}
{ ship_lost_ids ? "conor":
    ~ n += 1
}
{ ship_lost_ids ? "luis":
    ~ n += 1
}
{ ship_lost_ids ? "beatrix":
    ~ n += 1
}
~ return n

=== debrief_warning ===
~ hx_debrief_warned = true
+ {not s_debrief_go} [Run the debrief. #kind:say] -> run_debrief
+ [Give me a minute. #kind:leave]
    Handler: Fine. Text me when you want it.
    #exit_conversation
    -> DONE

=== run_debrief ===
Handler: Right. Here's how the night ended.
#ending_check
~ s_debrief_go = true
#exit_conversation
-> DONE
