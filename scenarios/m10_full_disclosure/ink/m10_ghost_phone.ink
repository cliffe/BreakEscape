INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Ghost on the duty handset (group C). Phone NPC ghost_phone.
// Home knot `start` is gated and silent. The voiced call is `ghost_call`
// (targetKnot, resume: true, disableClose: true; OT §4.2, CONTRACT §4).
// No narrator lines, no printed variables, no "Where were we." lines.
// The contact speaks with no prefix; HaX on the line is a second speaker.
// Every branch's last choice writes ghost_call_done.

VAR ghost_l_owned = false    // broken branch: the player has owned the broken deal

=== start ===
+ [(Put the handset down.)]
    #exit_conversation #close_phone
    -> start

// ---------------------------------------------------------------
// The call. First lines write the defaults (MC §3.2).
// ---------------------------------------------------------------
=== ghost_call ===
// lint: call-knot
{ghost_call_done:
    -> ghost_after
}
{
- (m02_ghost_deal_accepted and m02_exposed_hospital) or m02_ghost_deal_refused:
    ~ ghost_sale = "stopped"
- else:
    ~ ghost_sale = "selling"
}
~ ghost_gift = ""
{m02_ghost_deal_accepted and not m02_exposed_hospital and m02_ghost_keys_used:
    ~ ghost_watch_on_route = true
}
{
- m02_ghost_deal_accepted and m02_exposed_hospital:
    -> kept
- m02_ghost_deal_refused:
    -> refused
- else:
    -> selling
}

// Deal kept: a stance. The answer comes back at 06:00, narrated in six_oclock's phone_beat (T-47 to T-54 cut, R3-m3).
=== kept ===
You kept your word. I keep mine. Nothing of mine is for sale tonight.
One question, and then I'm gone for good. Did the board ever thank you?
The cupboard on the west wall's yours when you've answered.
+ [No. That wasn't why.]
    ~ ghost_answer = "not_why"
    ~ ghost_call_done = true
    Good. It's a poor reason to do anything.
    -> kept_code
+ [They sent a card. Unsigned.]
    ~ ghost_answer = "card_unsigned"
    ~ ghost_call_done = true
    Unsigned. Then somebody was ashamed, which is a start.
    -> kept_code
+ [Ask them yourself.]
    ~ ghost_answer = "ask_them"
    ~ ghost_call_done = true
    I might. I've the time now.
    -> kept_code

= kept_code
#give_item:notes:ghost_cupboard_code
Four digits. The rota inside names the man with the card.
-> ghost_close_got

// Refused: the parley, and Ghost's question back. The answer picks the gift.
=== refused ===
I hoped it would be you leading the raid. I said so at the time, and here you are.
You turned me down. Why?
+ [I don't buy from people who hold hospitals.]
    ~ ghost_answer = "hospitals"
    ~ ghost_gift = "code"
    ~ ghost_call_done = true
    #give_item:notes:ghost_lock_code
    Then do this cleanly. Four digits, for the outer lock at the end of the gallery.
    Don't thank me. It's not for you.
    -> ghost_close_got
+ [I didn't trust you to keep it.]
    ~ ghost_answer = "trust"
    ~ ghost_gift = "card"
    ~ lock_guard_known = true
    ~ ghost_call_done = true
    Then don't trust me. Check it yourself. The one at the lock end is Fonoti.
    He carries the code card, and he'll want to be off shift.
    Don't thank me. It's not for you.
    -> ghost_close_und

// ---------------------------------------------------------------
// Broken, unanswered, stranger: Ghost is selling the head start.
// Talk Ghost out of it (the hook), or bait the sale. No hang-up button.
// ---------------------------------------------------------------
=== selling ===
{
- m02_ghost_deal_accepted:
    We said we'd be watching. We were.
    You took my keys, and the papers never left that conference room.
- m02_completed:
    // Regression fix pass n-1: m02's offer went unanswered; this is his first ring tonight.
    You left my last offer on the table. Don't leave this one.
- else:
    You don't know me. Better that way.
}
Two hours' head start on everything in that bunker. Five buyers. One of them wants the hospitals.
It's my leaving fee. After tonight there's nobody here to find.
agent_0x99: If it sells, the release console can kill that share. It only does one.
-> selling_menu

=== selling_menu ===
+ {m02_ghost_deal_accepted and not ghost_l_owned} [I didn't keep it. I'm asking anyway.]
    ~ ghost_l_owned = true
    No. You didn't. That's the first honest thing anyone's said on this line.
    Go on, then. Ask.
    -> selling_menu
+ [You want your last job to be a hospital's worst day?]
    {m02_ghost_deal_accepted and not ghost_l_owned:
        -> hook_refused
    }
    -> hook_lands
+ [Sell it, then. I want to see who's buying.]
    ~ ghost_sale = "bait"
    ~ ghost_call_done = true
    Then watch. Five buyers, and not one of them knows you're in the room.
    It goes at four. Enjoy the view.
    -> ghost_close_und

// Broken branch, before the player owns the deal: nothing moves.
=== hook_refused ===
Not from you. You don't get to ask me about hospitals.
-> selling_menu

=== hook_lands ===
~ ghost_sale = "stopped"
~ ghost_call_done = true
No. I'd rather not leave on that. #delivery: a pause after the no
My share stays where it is. A clean exit, for once.
-> ghost_close_und

// ---------------------------------------------------------------
// Ghost's second call (S5 G4t). Rings once flag 3 is in, the player turned him
// down in m02 and the first call is done. Targets this knot with resume and
// disableClose (a call cannot be closed mid-menu). What each option gives and
// costs is spoken before the pick. Both options write the done flag and the
// string; only "Open it." writes lock_guard_known and tells who has the card.
// ---------------------------------------------------------------
=== ghost_hold ===
// lint: call-knot
{ghost_second_done:
    -> ghost_after
}
You turned me down once. I'm holding the stair lock from the duty desk.
Vos buys for Zero Day. Zero Day wants the hospitals.
I can open it now, and tell you who carries the card for the outer lock.
My hand's on that door in the log, and I can't take it back.
Or you keep my desk out of it, and HaX opens it her way. No name from me.
-> ghost_hold_menu

=== ghost_hold_menu ===
+ [Open it.]
    ~ ghost_second = "opened"
    ~ ghost_second_done = true
    ~ lock_guard_known = true
    Done. Fonoti carries the code card.
    -> ghost_close_got
+ [Keep your lock. HaX will open it.]
    ~ ghost_second = "declined"
    ~ ghost_second_done = true
    Your call. Then it's hers to open.
    -> ghost_close_und

// After the call: no text, one way out. The handset's mapping is gated on
// !ghost_call_done, so the call itself never reopens.
=== ghost_after ===
+ [(Put the handset down.)]
    #exit_conversation #close_phone
    -> ghost_after

// Stage 9 final check (m09 CONTRACT §15 pattern): the phone closes ~3 ms after
// the last line before #exit_conversation, so a call whose last line carries
// information ends on a short unvoiced player reply. Flags are set before it.

=== ghost_close_got ===
+ [Got it.]
    #exit_conversation
    -> ghost_after

=== ghost_close_und ===
+ [Understood.]
    #exit_conversation
    -> ghost_after
