INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Ghost on the duty handset (group C). Phone NPC ghost_phone.
// Home knot `start` is gated and silent. The voiced call is `ghost_call`
// (targetKnot, resume: true, disableClose: true; OT §4.2, CONTRACT §4).
// No narrator lines, no printed variables, no "Where were we." lines.
// The contact speaks with no prefix; HaX on the line is a second speaker.
// Every branch's last choice writes ghost_call_done.

VAR ghost_l_owned = false    // broken branch: the player has owned the broken deal

=== start ===
// While the stair call is owed (same condition as the thread's Call button in scenario.json.erb:
// answered then hung up, or the ring missed) the lone option says to press Call; otherwise one way out.
// Both options keep #exit_conversation: savedCallPositionFinished needs every choice here to hang up.
+ {flag3_submitted and m02_ghost_deal_refused and ghost_call_done and not ghost_second_done and not gallery_open and not hax_jammed} [(Put the handset down. Press Call to ring Ghost again.)]
    #exit_conversation #close_phone
    -> start
+ {not (flag3_submitted and m02_ghost_deal_refused and ghost_call_done and not ghost_second_done and not gallery_open and not hax_jammed)} [(Put the handset down.)]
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
// A deal is live only if Ghost's keys ran the restore (m02_ghost_keys_used). Accepted and then
// paid, offline or combined is a void deal: Ghost is selling, and there is nothing to break.
- (m02_ghost_deal_accepted and m02_ghost_keys_used and m02_exposed_hospital) or m02_ghost_deal_refused:
    ~ ghost_sale = "stopped"
- else:
    ~ ghost_sale = "selling"
}
~ ghost_gift = ""
{m02_ghost_deal_accepted and not m02_exposed_hospital and m02_ghost_keys_used:
    ~ ghost_watch_on_route = true
}
{
- m02_ghost_deal_accepted and m02_ghost_keys_used and m02_exposed_hospital:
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
Answer, and I'll give you the code for the cupboard on the west wall.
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
#exit_conversation
-> ghost_after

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
    Don't thank me. I'm doing it for the hospitals, not for you.
    -> refused_end
+ [I didn't trust you to keep it.]
    ~ ghost_answer = "trust"
    ~ ghost_gift = "card"
    ~ lock_guard_known = true
    ~ ghost_call_done = true
    Then don't trust me. Check it yourself. The guard at the core's outer lock is Fonoti.
    He carries the code card. He'll want to be off shift, so tell him that and he'll hand it over.
    Don't thank me. I'm doing it for the hospitals, not for you.
    -> refused_end

// Not a choice container: both picks above fall here, so the menu above still reads as an
// unanswered question to savedCallPositionFinished (it needs every choice body to hang up).
=== refused_end ===
#exit_conversation
-> ghost_after

// ---------------------------------------------------------------
// Broken, unanswered, stranger: Ghost is selling the head start.
// Talk Ghost out of it (the hook), or bait the sale. No hang-up button.
// ---------------------------------------------------------------
=== selling ===
{
- m02_ghost_deal_accepted and m02_ghost_keys_used:
    We said we'd be watching. We were.
    You took my keys, and the papers never left that conference room.
- m02_ghost_deal_accepted:
    // Void deal: said yes, never ran Ghost's keys. No deal to keep or break.
    You said yes to my keys and never used them. So we owe each other nothing.
- m02_completed:
    // Regression fix pass n-1: m02's offer went unanswered; this is his first ring tonight.
    You left my last offer on the table. Don't leave this one.
- else:
    You don't know me. Better that way.
}
I have a share of that database, two hours before the release. Five buyers want it, and one will use it on hospitals.
It's my leaving fee. After tonight I'm gone, and nobody will find me.
Somebody in that room should know before it goes, and I'd like to be talked out of it.
agent_0x99: If Ghost sells, the release console can kill that share. It can only kill one share tonight.
-> selling_menu

=== selling_menu ===
+ {m02_ghost_deal_accepted and m02_ghost_keys_used and not ghost_l_owned} [I didn't keep it. I'm asking anyway.]
    ~ ghost_l_owned = true
    No. You didn't. That's the first honest thing anyone's said on this line.
    Go on, then. Ask.
    -> selling_menu
+ [You want your last job to be a hospital's worst day?]
    {m02_ghost_deal_accepted and m02_ghost_keys_used and not ghost_l_owned:
        -> hook_refused
    }
    -> hook_lands
+ [Sell it, then. I want to see who's buying.]
    ~ ghost_sale = "bait"
    ~ ghost_call_done = true
    Then watch. None of the five buyers knows you're in the bunker.
    It goes at four.
    #exit_conversation
    -> ghost_after

// Broken branch, before the player owns the deal: nothing moves.
=== hook_refused ===
Not from you. You don't get to ask me about hospitals.
-> selling_menu

=== hook_lands ===
~ ghost_sale = "stopped"
~ ghost_call_done = true
I've done a hospital once. I didn't like who I was after. #delivery: quietly, to nobody in particular
I'm not selling. A clean exit, for once.
#exit_conversation
-> ghost_after

// ---------------------------------------------------------------
// Ghost's second call (S5 G4t). Rings once flag 3 is in, the player turned Ghost
// down in m02 and the first call is done. Plain-talk pass (16 Dec): Ghost says they
// are outside the bunker, why they help (Zero Day sold them St. Catherine's), what
// they control and what opening costs them. No door-log wording from Ghost. Targets this knot with resume;
// the ring is not forced, so the player can hang up before the menu. The Ghost NPC's `call` entry
// (scenario.json.erb) keeps a Call button on the thread until the done flag is set. What each option gives and
// costs is spoken before the pick. Both options write the done flag and the
// string; only "Open it. I'll take your help." writes lock_guard_known and tells who has the card.
// ---------------------------------------------------------------
=== ghost_hold ===
// lint: call-knot
{ghost_second_done:
    -> ghost_after
}
Last time you said no, so this isn't a deal. I want nothing from you.
{
- ghost_gift == "card":
    I can open the stair now. You already have Fonoti's name.
- ghost_gift == "code":
    I can open the stair now.
- else:
    I can open the stair now, and tell you which guard carries the card for the outer lock.
}
The stair lock records whose login opens it. Mine would be the first trace of me anyone has.
-> ghost_hold_menu

=== ghost_hold_menu ===
+ [Open it. I'll take your help.]
    ~ ghost_second = "opened"
    ~ ghost_second_done = true
    ~ lock_guard_known = true
    {
    - ghost_gift == "card":
        Done. The stair's open, and Fonoti still has the card.
    - ghost_gift == "code":
        Done. The stair's open.
    - else:
        Done. The stair's open. Fonoti, the guard at the outer lock, carries the code card.
    }
    I'm not in the bunker. I'm logged in to their duty desk from outside.
    Pieter Vos is in the gallery to collect Zero Day's early copy of the database at four.
    Zero Day sold me St. Catherine's, and they'll sell every hospital hole in that copy to anyone who pays.
    -> ghost_hold_end
+ [No. HaX can open it without you{ghost_gift != "card" and ghost_gift != "code":, and I'll go without the name}.]
    ~ ghost_second = "declined"
    ~ ghost_second_done = true
    I'm not in the bunker. I'm logged in to their duty desk from outside.
    Pieter Vos is in the gallery to collect Zero Day's early copy of the database at four.
    Your call. I'm logging off, and the stair is HaX's to open.
    -> ghost_hold_end

// Same reason as refused_end: keeps ghost_hold_menu an unanswered question on resume.
=== ghost_hold_end ===
#exit_conversation
-> ghost_after

// After the call: no text, one way out. The handset's mapping is gated on
// !ghost_call_done, so the call itself never reopens.
=== ghost_after ===
+ [(Put the handset down.)]
    #exit_conversation #close_phone
    -> ghost_after

// Every call ends on #exit_conversation straight after Ghost's last line, with
// the flags set before it. Since EH1 (20 Dec) a voiced call lets the clip
// finish and holds a read floor, and a tap closes it, so no one-option reply
// is needed.
