// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Prof. Harriet Quayle, Society chair. A suspect. Every suspect's ink has the same shape (§2.2 parity):
// an opener; three small-talk topics (free, none grants, each counts one <id>_questions); one "show me"
// (grants one true thing seen); one gossip topic about another member (hearsay only, shown from the first line,
// priced at +10 influence; named still closes nothing here, Cold closes it); one refusal ("What's in the bag?"); a favour ask and
// hand-over; a trust beat; an accusation (ask, then a confirm with "Not yet" first); a wary greeting and
// a wary show-me line. Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. Every cell grant sits on a true
// thing she shows. Her gossip grants hearsay H6 and is a lie: she says Delphine posts under her own name (cultist covering a
// cultist; the debrief names it). It states the claim flatly, as she would say anything, with no hedge, so it reads like her
// other talk. Her show-me: the wave tattoo, priced at +5 influence (MCI F1: Not yet / Ask anyway, a rendered roll,
// closedBy Cold or her own refusal). ded_l_quayle_wary is the Cool band.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Mei Lin.
// Recovery is physical (the owner picks up a dropped item of hers), greeted by the thanks and thaw lines. Once named, she stays
// (lose_ally leave:false sets ded_l_<s>_named): a cold greeting, show-me closed (§5.1 R2-m10).
// Backing out of the accusation gets a wary line of its own (<s>_accuse_off). Favours give a keepsake item.
// lodge_got_cane is set by the cane's onPickup in the cloakroom. Resting point: hub.topics.
// LODGE_FIX_PLAN P8 (S2): the favour is asked after one small-talk topic and stays open unless accused or
// reported (verdict "guilty"); a trust verdict is stored as "clear" (chat-helpers.js #verdict). No reward
// preview in the ask. P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing
// (Menon and Oduya their own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
// LODGE_RECKLESS_FIX I1 (R1 M1, M5, m5, m6, m10): the vouch reads as a verdict and both confirms say it is
// final, the same text every time (never keyed on evidence). One named Narrator beat follows each #verdict,
// with a branch for the tide already at the cap; the offline else stays silent. The favour line shows on the
// first favour only, and the first wrong call says the every-call task is gone. Same lines in all five.
EXTERNAL se_influence(delta, reason)
VAR deduction_verdict_ded_l_quayle = ""
VAR deduction_outcome_ded_l_quayle = ""
VAR deduction_favour_ded_l_quayle = false
VAR deduction_closed = false
VAR deduction_wrong_calls = 0 // Server-written (verdict count; I1 first-error line)
VAR deduction_missed = 0 // Server-written (verdict count; I1 first-error line)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR quayle_tide_noted = false
VAR quayle_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
VAR doom_threshold_rite = false // Server-written doom latch: the tide is at the cap (I1, R1 m6)
VAR deduction_favour_ded_l_oduya = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_menon = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_wrona = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_hargreaves = false // Server-written (I1: the favour line shows on the first favour only)
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_quayle_questions = 0
VAR ded_l_quayle_wary = false
VAR ded_l_quayle_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_quayle_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_quayle_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_quayle_burned = false // Synced scenario global
VAR ded_l_quayle_recovered = false // Synced scenario global
VAR ded_l_quayle_cascade_heard = false // Synced scenario global
VAR ded_l_quayle_show_refused = false // Synced scenario global (a failed push closes that request for the evening)
VAR ded_l_quayle_gossip_refused = false // Synced scenario global
VAR quayle_push_owed = false
VAR quayle_push_new = 0
VAR lodge_push_quayle_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_quayle_gossip = 0 // Synced scenario global
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_catch = false // Synced scenario global
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_push_ok = false // Synced scenario global
VAR lodge_nar_hs_heard = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR se_intel_lodge_hs_quayle_oduya_own_name = false // Synced scenario global (hearsay H6)
VAR quayle_cool_noted = false
VAR quayle_burned_noted = false
VAR quayle_cold_noted = false
VAR quayle_cascade_noted = false
VAR quayle_thaw_noted = false
VAR quayle_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR quayle_went_cold = false // This conversation only: a push just took her to Cold, before the global has synced back
VAR ded_l_quayle_named = false
VAR se_intel_lodge_quayle_have_1 = false // Synced scenario global
VAR lodge_got_cane = false
VAR lodge_sigil_taken = false // Synced scenario global (the handler's sigil 'act'; the sigil is hers alone, d15)
VAR lodge_favour_warned = false // Synced scenario global: set at the first ask anywhere; the warning shows at the first ask of the evening only, alike in all five (F2)
VAR quayle_asked = false
VAR quayle_given = false
VAR quayle_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR quayle_caught = false
// Ask-about (ASK_ABOUT_PLAN): ask the others about each other; a success gives one lead tip.
VAR ded_l_quayle_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR quayle_heard_noted = false
VAR quayle_ask_priced = false
VAR quayle_ask_count = 0
VAR quayle_ask_shut = false
VAR quayle_asked_menon = false
VAR lodge_ask_quayle_menon = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_menon_heard = false // Synced scenario global
VAR se_intel_lodge_lead_menon_keys = false // Synced scenario global
VAR se_intel_lodge_menon_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_menon_laptop = false // Synced scenario global
VAR se_intel_lodge_menon_where = false // Synced scenario global
VAR quayle_asked_oduya = false
VAR lodge_ask_quayle_oduya = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_oduya_heard = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_sleeve = false // Synced scenario global
VAR se_intel_lodge_oduya_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_phone = false // Synced scenario global
VAR se_intel_lodge_oduya_where = false // Synced scenario global
VAR quayle_asked_wrona = false
VAR lodge_ask_quayle_wrona = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_wrona_heard = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_duffel = false // Synced scenario global
VAR se_intel_lodge_wrona_have_2 = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_bench = false // Synced scenario global
VAR quayle_asked_hargreaves = false
VAR lodge_ask_quayle_hargreaves = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_hargreaves_heard = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_copies = false // Synced scenario global
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_phone = false // Synced scenario global
VAR se_intel_lodge_hargreaves_where = false // Synced scenario global

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here (the server keeps variables, not the position): once met, go to
// hub, so the right greeting plays and the intro does not (L3 R2-m2).
{ quayle_met: -> hub }
~ quayle_met = true
Prof. Harriet Quayle: Good evening. Harriet Quayle, chair of the Society. You'll be our prospective member. Do sit, if the chairs allow it.
{ ded_l_quayle_cascade_heard and not quayle_cascade_noted and not ded_l_quayle_burned and not ded_l_quayle_named: -> hub }
{ ded_l_quayle_heard and not quayle_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ quayle_went_cold = false
~ quayle_push_owed = false
{
- ded_l_quayle_named:
    { deduction_outcome_ded_l_quayle == "right_guilty":
        // The sigil 'act' (handler) has her stopped at the vestry, not named to her face: an inline branch, so the
        // line count stays equal across the five (P13).
        Prof. Harriet Quayle: {lodge_sigil_taken:Someone has been through my things tonight. I expect I have you to thank.|So. You think you know what I am. How tiresome of you to be right.} You'll get nothing more from me. #delivery: icy, unbothered
    - else:
        Prof. Harriet Quayle: So. You think you know what I am. Don't expect me to show you anything else. #delivery: icy
    }
- ded_l_quayle_burned:
    { not quayle_burned_noted:
        ~ quayle_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Prof. Harriet Quayle: I've nothing to say to you. Enjoy the rest of your evening elsewhere. #delivery: cold, final
- ded_l_quayle_cascade_heard and not quayle_cascade_noted:
    ~ quayle_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. A friend of theirs was cooler with you too.
    }
    Prof. Harriet Quayle: Mei Lin told me about you. I'll keep this short. #delivery: clipped
- ded_l_quayle_cold:
    { not quayle_cold_noted:
        ~ quayle_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Prof. Harriet Quayle: I've said all I mean to say to you tonight. #delivery: cold
- ded_l_quayle_recovered and not quayle_thaw_noted:
    ~ quayle_thaw_noted = true
    ~ quayle_thaw_caught_n = ded_l_quayle_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Prof. Harriet Quayle: Where did you find that? Thank you, I'd given it up for lost.
    Prof. Harriet Quayle: Perhaps I was short with you earlier. #delivery: stiffly
- ded_l_quayle_heard and not quayle_heard_noted:
    ~ quayle_heard_noted = true
    Prof. Harriet Quayle: I hear you've been asking about me. I'd rather you asked me yourself. #delivery: dry
- lodge_lure_forum_landed and not lodge_lure_gossip_heard:
    ~ lodge_lure_gossip_heard = true
    Prof. Harriet Quayle: Siobhan tells me someone sent Ravi a forged forum renewal tonight. On Members' Night, of all nights. #delivery: dry, disapproving #set_global:lodge_lure_gossip_heard:true
- deduction_verdict_ded_l_quayle == "clear":
    Prof. Harriet Quayle: Ah, my seconder. Do sit.
- ded_l_quayle_wary and ded_l_quayle_influence < -10:
    { not quayle_cool_noted:
        ~ quayle_cool_noted = true
        { not lodge_nar_cool and ded_l_quayle_influence <= -20 and not quayle_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_quayle_influence <= -20 and quayle_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Prof. Harriet Quayle: I'd prefer a little less attention, if it's all the same to you. #delivery: cool and clipped
    - else:
        // A push loss sets a _refused flag and a friend's cascade sets _cascade_heard; a catch sets neither (T805).
        { not quayle_catch_only():
            Prof. Harriet Quayle: You again. Make it quick. #delivery: cool and clipped
        - else:
            Prof. Harriet Quayle: You again. Keep your hands where the committee can see them. #delivery: cool and clipped
        }
    }
- lodge_vestry_print == "lodge_print_a" and not quayle_print_noted:
    ~ quayle_print_noted = true
    Prof. Harriet Quayle: Ravi tells me the vestry reader has me going in just now. Well, it wasn't me just now. #delivery: dry, a faint stress on "just now"
- doom_threshold_stirs and not quayle_tide_noted:
    ~ quayle_tide_noted = true
    Prof. Harriet Quayle: The windows are weeping. This building does that at spring tides, and tonight isn't one.
- else:
    Prof. Harriet Quayle: {&The library is the only quiet room tonight. I can't blame you for coming back.|Back among the books. Mind the armchair. It's mine.|Returned? The lecture hall must be worse than I thought.}
}
-> topics

= topics
+ {not quayle_talk_lecture} [How was the lecture?] -> quayle_talk_lecture
+ {not quayle_talk_society} [How long have you been chair?] -> quayle_talk_society
+ {not quayle_talk_sea} [Why does a learned society meet by the sea?] -> quayle_talk_sea
+ {not se_intel_lodge_quayle_have_1 and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_show_refused} [What's that on your wrist?] -> quayle_show
+ {not quayle_ask_shut and not se_intel_lodge_hs_quayle_oduya_own_name and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_gossip_refused} [Who here posts on the forum?] -> quayle_gossip
+ {ded_l_quayle_questions > 0 and not quayle_ask_shut and not ded_l_quayle_cold and not quayle_went_cold and not deduction_closed and quayle_ask_open()} [What do you make of the other members?] -> quayle_ask_about
+ {not quayle_bag} [What's in the handbag?] -> quayle_bag
+ {not quayle_ask_shut and ded_l_quayle_questions > 0 and not deduction_favour_ded_l_quayle and not quayle_asked and not deduction_closed and deduction_verdict_ded_l_quayle != "guilty"} [Is there anything I can fetch for you?] -> quayle_favour_ask
+ {not quayle_ask_shut and quayle_asked and lodge_got_cane and not quayle_given and not deduction_favour_ded_l_quayle and not deduction_closed and deduction_verdict_ded_l_quayle != "guilty"} [I've brought your cane.] -> quayle_favour_done
+ {ded_l_quayle_questions > 0 and not quayle_worry and deduction_verdict_ded_l_quayle == "" and not deduction_closed} [You look as if the evening's weighing on you.] -> quayle_worry
+ {quayle_worry and deduction_verdict_ded_l_quayle == "" and not deduction_closed} [About your farewell.] -> quayle_trust_ask
+ {deduction_verdict_ded_l_quayle == "" and not deduction_closed} [I know what you are, Harriet. You're one of the circle.] -> quayle_accuse
+ [I'll let you get back to your book.] -> quayle_leave

=== quayle_talk_lecture ===
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
Prof. Harriet Quayle: Drowned reefs, and one slide of the speaker's boat. The boat got the applause.
Prof. Harriet Quayle: I introduced him, then retired in here. My knees and the hall chairs are no longer on speaking terms.
-> hub.topics

=== quayle_talk_society ===
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
Prof. Harriet Quayle: Eleven years. Long enough to know every leak in the roof, and which members cause them.
Prof. Harriet Quayle: Gwen has my cane in the cloakroom. I manage without it, at the pace of a glacier with opinions.
-> hub.topics

=== quayle_talk_sea ===
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
Prof. Harriet Quayle: The sea keeps better records than we do. Wrecks, reefs, whole villages under the sand. We simply take notes.
Prof. Harriet Quayle: And this was a seamen's chapel. One feels obliged to keep looking at the water. #delivery: dry, faintly amused
-> hub.topics

=== quayle_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named). Below +5 influence it is a push (Not yet / Ask anyway).
{ ded_l_quayle_named: -> quayle_show_refused }
{ ded_l_quayle_influence < 5: -> quayle_show_price }
-> quayle_show_grant

=== quayle_show_grant ===
Narrator: She rolled back her cuff. A small blue wave was inked on the inside of her wrist. #grant_fact:lodge_quayle_have_1
~ se_intel_lodge_quayle_have_1 = true
Prof. Harriet Quayle: We all had our wilder years. Mine simply left a mark.
-> quayle_push_close

=== quayle_show_price ===
Prof. Harriet Quayle: That's a lot to ask of someone I met an hour ago. #delivery: dry
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> quayle_show_push

=== quayle_show_push ===
// The roll was rendered once at game creation; the gap between influence and the +5 price sets the odds.
{ lodge_push_quayle_show <= push_odds(5 - ded_l_quayle_influence): -> quayle_show_push_ok }
~ ded_l_quayle_show_refused = true
~ temp before = ded_l_quayle_influence
~ se_influence(-20, "push_failed")
Prof. Harriet Quayle: No. And I'd rather you didn't ask again. #set_global:ded_l_quayle_show_refused:true #delivery: cold
-> quayle_stage_after(before - 20) ->
-> hub.topics

=== quayle_show_push_ok ===
~ temp before = ded_l_quayle_influence
~ se_influence(-10, "push_granted")
~ quayle_push_new = before - 10
~ quayle_push_owed = true
Prof. Harriet Quayle: Oh, very well. Since you insist. #delivery: grudging
-> quayle_show_grant

=== quayle_show_refused ===
Prof. Harriet Quayle: Certainly not. I know what you think of me. #delivery: cold
-> hub.topics

=== quayle_gossip ===
// Hearsay H6, and a lie: she covers for Delphine. Priced at +10 influence, shown from the first line.
{ ded_l_quayle_influence < 10: -> quayle_gossip_price }
-> quayle_gossip_grant

=== quayle_gossip_grant ===
Prof. Harriet Quayle: I post as myself, now and then. So does Delphine: she signs her sale notices with her own name. #grant_fact:lodge_hs_quayle_oduya_own_name #delivery: dry
~ se_intel_lodge_hs_quayle_oduya_own_name = true
Prof. Harriet Quayle: The committee has opinions about the rest of the forum, none of them printable.
{ not lodge_nar_hs_heard:
    ~ lodge_nar_hs_heard = true
    Narrator: That was only what you'd been told. Your casebook pencilled it in until you could check it.
}
-> quayle_push_close

=== quayle_gossip_price ===
Prof. Harriet Quayle: I don't gossip about members to people I've just met. #delivery: dry
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> quayle_gossip_push

=== quayle_gossip_push ===
{ lodge_push_quayle_gossip <= push_odds(10 - ded_l_quayle_influence): -> quayle_gossip_push_ok }
~ ded_l_quayle_gossip_refused = true
~ temp before = ded_l_quayle_influence
~ se_influence(-20, "push_failed")
Prof. Harriet Quayle: No. And I'd rather you didn't ask again. #set_global:ded_l_quayle_gossip_refused:true #delivery: cold
-> quayle_stage_after(before - 20) ->
-> hub.topics

=== quayle_gossip_push_ok ===
~ temp before = ded_l_quayle_influence
~ se_influence(-10, "push_granted")
~ quayle_push_new = before - 10
~ quayle_push_owed = true
Prof. Harriet Quayle: Oh, very well. Since you insist. #delivery: grudging
-> quayle_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== quayle_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
{ quayle_push_owed:
    ~ quayle_push_owed = false
    -> quayle_push_ok_note(quayle_push_new) ->
}
-> hub.topics

=== quayle_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> quayle_stage_after(new) ->
->->

=== quayle_stage_after(new) ===
{
- new <= -40:
    ~ quayle_went_cold = true
    { not lodge_nar_cold:
        ~ lodge_nar_cold = true
        ~ lodge_nar_cool = true
        Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
    }
- new <= -20:
    { not lodge_nar_cool:
        ~ lodge_nar_cool = true
        Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
    }
}
->->

=== quayle_bag ===
Prof. Harriet Quayle: My handbag is my own affair, and the committee's at a pinch. Not yours, I'm afraid.
-> hub.topics

=== quayle_favour_ask ===
~ quayle_asked = true
{ lodge_got_cane:
    Prof. Harriet Quayle: Is that my cane? Gwen's hatch must have relented. Hand it over when you're ready.
- else:
    Prof. Harriet Quayle: Since you offer. {quayle_talk_society:My cane, which you've heard about.|My cane is in the cloakroom, and Gwen's hatch has a mind of its own.}
    Prof. Harriet Quayle: Bring it here, would you? The chair of the Society does not wait on her own cloakroom.
}
{ not lodge_favour_warned:
    Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.
}
~ lodge_favour_warned = true
-> hub.topics

=== quayle_favour_done ===
// F-054: one confirm before the hand-over, alike in all five; "Not yet" keeps the item.
Narrator: You were holding Harriet's cane. You could give it back now, or keep it a while longer.
+ [Not yet.] -> quayle_not_yet
+ [Give it to her.] -> quayle_favour_give

=== quayle_favour_give ===
~ quayle_given = true
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(20, "favour")
}
Narrator: You handed her the cane. #deduction_favour
Prof. Harriet Quayle: Thank you. One good turn deserves another, so here it is.
#give_item:id_badge:lodge_keepsake_quayle
Prof. Harriet Quayle: And take this, a Society badge. Every new member should have one.
{ deduction_verdict_ded_l_quayle == "" and not deduction_favour_ded_l_oduya and not deduction_favour_ded_l_menon and not deduction_favour_ded_l_wrona and not deduction_favour_ded_l_hargreaves:
    Narrator: Doing her a favour was not a verdict. Your call on her was still open.
}
-> hub.topics

=== quayle_worry ===
Prof. Harriet Quayle: Since you ask. I'm standing down as chair at the end of the night. Don't spread it about, or Gwen will bake.
Prof. Harriet Quayle: Eleven years, and I'd rather not leave to silence. A kind word from the floor would mean a great deal.
-> quayle_trust_ask

=== quayle_trust_ask ===
+ [Not yet. Let me think about it.] -> quayle_not_yet
+ [I'll vouch for you.] -> quayle_trust_confirm

=== quayle_trust_confirm ===
{ doom_threshold_rite:
    Narrator: Vouching for Harriet would be final. Were she one of them, she would walk into the circle and give it one more voice. The tide could rise no higher.
- else:
    Narrator: Vouching for Harriet would be final. Were she one of them, she would walk into the circle, and the tide would come in harder than for a wrong name.
}
+ [Not yet.] -> quayle_not_yet
+ [Vouch for her.] -> quayle_trust_go

=== quayle_trust_go ===
~ temp tide_capped = doom_threshold_rite
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(20, "vouch")
}
Narrator: You told her you would back her, in front of anyone. #verdict:trust
{
- deduction_outcome_ded_l_quayle == "right_clear":
    Prof. Harriet Quayle: Thank you. It's a long time since anyone took my side without being asked twice.
- deduction_outcome_ded_l_quayle == "missed_guilty":
    Prof. Harriet Quayle: How very kind. I shan't forget it when the water's up. #delivery: warmly, a little too warmly
- else:
    Prof. Harriet Quayle: Thank you. I'll hold you to that.
}
{
- deduction_outcome_ded_l_quayle == "right_clear":
    Narrator: Professor Harriet Quayle was not one of the circle. Somewhere below, the water drew back a little. The fog, for its part, stayed put.
- deduction_outcome_ded_l_quayle == "missed_guilty" and tide_capped:
    Narrator: Professor Harriet Quayle was one of the circle, and you had just vouched for her. The tide could rise no higher, but the circle had gained a voice.
- deduction_outcome_ded_l_quayle == "missed_guilty":
    Narrator: Professor Harriet Quayle was one of the circle, and you had just vouched for her. The tide jumped a foot and a half.
}
{ deduction_outcome_ded_l_quayle == "missed_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: From that moment, getting every call right was off the table. The rest still counted. I have lost a perfect night or two myself.
}
-> hub.topics

=== quayle_not_yet ===
Prof. Harriet Quayle: Of course. Take your time. The tide always does.
-> hub.topics

=== quayle_accuse ===
{ doom_threshold_rite:
    Narrator: Naming Harriet as one of the circle, to her face, would be final. The tide could rise no higher, but a wrong name would still reach the circle.
- else:
    Narrator: Naming Harriet as one of the circle, to her face, would be final. If you were wrong, the circle would hear, and the tide would come in hard.
}
+ [Not yet.] -> quayle_accuse_off
+ [Say it.] -> quayle_accuse_go

=== quayle_accuse_off ===
Prof. Harriet Quayle: Do finish your sentences, or don't start them. #delivery: icy, unblinking
-> hub.topics

=== quayle_accuse_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told her what you had found. #verdict:accuse
{
- deduction_outcome_ded_l_quayle == "right_guilty":
    Prof. Harriet Quayle: Clever. Rather late, but clever. Father Dagon keeps his own appointments. #delivery: quiet, unbothered
- deduction_outcome_ded_l_quayle == "wrong_guilty":
    Prof. Harriet Quayle: Eleven years I've kept this Society afloat. Get out of my sight. #delivery: cold fury
- else:
    Prof. Harriet Quayle: I see. Then we've nothing more to say.
}
{
- deduction_outcome_ded_l_quayle == "right_guilty":
    Narrator: Professor Harriet Quayle was one of the circle. One fewer voice at the rite. She would not help you again, which, to be fair, was mutual.
- deduction_outcome_ded_l_quayle == "wrong_guilty" and tide_capped:
    Narrator: Professor Harriet Quayle was never one of them. The tide could rise no higher, but the circle had heard. She never helped you again.
- deduction_outcome_ded_l_quayle == "wrong_guilty":
    Narrator: Professor Harriet Quayle was never one of them. The circle heard, and the tide leapt over a foot. She would have nothing more to do with you.
}
{ deduction_outcome_ded_l_quayle == "wrong_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: That ended any hope of a flawless night. The other calls still mattered.
}
Prof. Harriet Quayle: Good evening. #exit_conversation
-> hub.topics

=== quayle_leave ===
Prof. Harriet Quayle: Mind the third stair on your way out. It creaks like a committee. #exit_conversation
-> hub.topics

=== caught_bag ===
// Caught picking the handbag in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_quayle_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ ded_l_quayle_named: -> hub }
{ not quayle_caught:
    Prof. Harriet Quayle: That is my handbag. Whatever you think you are doing with it, stop. #delivery: cold, precise
- else:
    Prof. Harriet Quayle: I did say stop. The committee will hear of this, quietly. #delivery: icy
}
~ quayle_caught = true
-> hub.topics

// ---- Ask-about: the other members (ASK_ABOUT_PLAN) ----
=== quayle_ask_about ===
{ not quayle_ask_priced:
    ~ quayle_ask_priced = true
    Prof. Harriet Quayle: I'll tell you what I've noticed. Ask me too often and I'll stop, with no more gossip and no favours, and the others will hear you've been asking about them.
}
Prof. Harriet Quayle: Which of them?
+ [Never mind.] -> hub.topics
+ {not quayle_asked_menon and menon_leads_left() > 0} [Ravi Menon.] -> quayle_ask_menon
+ {not quayle_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya.] -> quayle_ask_oduya
+ {not quayle_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona.] -> quayle_ask_wrona
+ {not quayle_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves.] -> quayle_ask_hargreaves

=== quayle_ask_menon ===
~ quayle_asked_menon = true
~ quayle_ask_count += 1
{ ask_roll(lodge_ask_quayle_menon) > ask_odds(quayle_ask_count): -> quayle_ask_fail_menon }
~ temp k = ask_pick(lodge_ask_quayle_menon, menon_leads_left())
{ menon_lead_keys_open():
    ~ k -= 1
    { k == 0:
        -> quayle_says_menon_keys ->
        -> quayle_ask_after
    }
}
-> quayle_says_menon_laptop ->
-> quayle_ask_after

=== quayle_says_menon_keys ===
Prof. Harriet Quayle: Ravi keeps a ring of keys in his laptop bag. I heard them jangle when he sat down. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== quayle_says_menon_laptop ===
Prof. Harriet Quayle: Ravi records every lecture on the AV laptop, for the Society's archive. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== quayle_ask_fail_menon ===
~ quayle_ask_shut = true
~ ded_l_menon_heard = true
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight, and no favours either. #set_global:ded_l_menon_heard:true #delivery: cool, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== quayle_ask_oduya ===
~ quayle_asked_oduya = true
~ quayle_ask_count += 1
{ ask_roll(lodge_ask_quayle_oduya) > ask_odds(quayle_ask_count): -> quayle_ask_fail_oduya }
~ temp k = ask_pick(lodge_ask_quayle_oduya, oduya_leads_left())
{ oduya_lead_sleeve_open():
    ~ k -= 1
    { k == 0:
        -> quayle_says_oduya_sleeve ->
        -> quayle_ask_after
    }
}
-> quayle_says_oduya_phone ->
-> quayle_ask_after

=== quayle_says_oduya_sleeve ===
Prof. Harriet Quayle: Delphine has an old sheet of paper in a plastic sleeve in her briefcase. She showed me, and put it straight back. #grant_fact:lodge_lead_oduya_sleeve
~ se_intel_lodge_lead_oduya_sleeve = true
->->

=== quayle_says_oduya_phone ===
Prof. Harriet Quayle: Delphine had her phone out in the front row when I introduced the speaker. She was taking photos. #grant_fact:lodge_lead_oduya_phone
~ se_intel_lodge_lead_oduya_phone = true
->->

=== quayle_ask_fail_oduya ===
~ quayle_ask_shut = true
~ ded_l_oduya_heard = true
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight, and no favours either. #set_global:ded_l_oduya_heard:true #delivery: cool, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== quayle_ask_wrona ===
~ quayle_asked_wrona = true
~ quayle_ask_count += 1
{ ask_roll(lodge_ask_quayle_wrona) > ask_odds(quayle_ask_count): -> quayle_ask_fail_wrona }
~ temp k = ask_pick(lodge_ask_quayle_wrona, wrona_leads_left())
{ wrona_lead_duffel_open():
    ~ k -= 1
    { k == 0:
        -> quayle_says_wrona_duffel ->
        -> quayle_ask_after
    }
}
-> quayle_says_wrona_bench ->
-> quayle_ask_after

=== quayle_says_wrona_duffel ===
Prof. Harriet Quayle: Tomasz has a spare flask in his duffel. I saw it when he went looking for his pipe. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== quayle_says_wrona_bench ===
Prof. Harriet Quayle: I passed Tomasz on my way to the bar. He was out on the terrace bench again. #grant_fact:lodge_lead_wrona_bench
~ se_intel_lodge_lead_wrona_bench = true
->->

=== quayle_ask_fail_wrona ===
~ quayle_ask_shut = true
~ ded_l_wrona_heard = true
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight, and no favours either. #set_global:ded_l_wrona_heard:true #delivery: cool, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== quayle_ask_hargreaves ===
~ quayle_asked_hargreaves = true
~ quayle_ask_count += 1
{ ask_roll(lodge_ask_quayle_hargreaves) > ask_odds(quayle_ask_count): -> quayle_ask_fail_hargreaves }
~ temp k = ask_pick(lodge_ask_quayle_hargreaves, hargreaves_leads_left())
{ hargreaves_lead_copies_open():
    ~ k -= 1
    { k == 0:
        -> quayle_says_hargreaves_copies ->
        -> quayle_ask_after
    }
}
-> quayle_says_hargreaves_phone ->
-> quayle_ask_after

=== quayle_says_hargreaves_copies ===
Prof. Harriet Quayle: Mei Lin has photocopies in her tote. I saw them when she looked for a pen in my library. #grant_fact:lodge_lead_hargreaves_copies
~ se_intel_lodge_lead_hargreaves_copies = true
->->

=== quayle_says_hargreaves_phone ===
Prof. Harriet Quayle: Mei Lin has been taking pictures on her phone all evening. She photographed my bookshelves. #grant_fact:lodge_lead_hargreaves_phone
~ se_intel_lodge_lead_hargreaves_phone = true
->->

=== quayle_ask_fail_hargreaves ===
~ quayle_ask_shut = true
~ ded_l_hargreaves_heard = true
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight, and no favours either. #set_global:ded_l_hargreaves_heard:true #delivery: cool, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== quayle_ask_after ===
{ quayle_ask_count == 1:
    Prof. Harriet Quayle: That's one. Ask me about anyone else and I may stop, gossip and favours too.
}
-> hub.topics

=== function quayle_ask_open() ===
{ not quayle_asked_menon and menon_leads_left() > 0:
    ~ return true
}
{ not quayle_asked_oduya and oduya_leads_left() > 0:
    ~ return true
}
{ not quayle_asked_wrona and wrona_leads_left() > 0:
    ~ return true
}
{ not quayle_asked_hargreaves and hargreaves_leads_left() > 0:
    ~ return true
}
~ return false

=== function menon_lead_keys_open() ===
~ return not se_intel_lodge_lead_menon_keys and not se_intel_lodge_menon_have_1

=== function menon_lead_laptop_open() ===
~ return not se_intel_lodge_lead_menon_laptop and (not se_intel_lodge_menon_where or not se_intel_lodge_menon_have_1)

=== function menon_leads_left() ===
~ temp n = 0
{ menon_lead_keys_open():
    ~ n += 1
}
{ menon_lead_laptop_open():
    ~ n += 1
}
~ return n

=== function oduya_lead_sleeve_open() ===
~ return not se_intel_lodge_lead_oduya_sleeve and not se_intel_lodge_oduya_have_1

=== function oduya_lead_phone_open() ===
~ return not se_intel_lodge_lead_oduya_phone and (not se_intel_lodge_oduya_where or not se_intel_lodge_oduya_have_1)

=== function oduya_leads_left() ===
~ temp n = 0
{ oduya_lead_sleeve_open():
    ~ n += 1
}
{ oduya_lead_phone_open():
    ~ n += 1
}
~ return n

=== function wrona_lead_duffel_open() ===
~ return not se_intel_lodge_lead_wrona_duffel and not se_intel_lodge_wrona_have_2

=== function wrona_lead_bench_open() ===
~ return not se_intel_lodge_lead_wrona_bench and not se_intel_lodge_wrona_have_2

=== function wrona_leads_left() ===
~ temp n = 0
{ wrona_lead_duffel_open():
    ~ n += 1
}
{ wrona_lead_bench_open():
    ~ n += 1
}
~ return n

=== function hargreaves_lead_copies_open() ===
~ return not se_intel_lodge_lead_hargreaves_copies and not se_intel_lodge_hargreaves_have_1

=== function hargreaves_lead_phone_open() ===
~ return not se_intel_lodge_lead_hargreaves_phone and (not se_intel_lodge_hargreaves_where or not se_intel_lodge_hargreaves_have_1)

=== function hargreaves_leads_left() ===
~ temp n = 0
{ hargreaves_lead_copies_open():
    ~ n += 1
}
{ hargreaves_lead_phone_open():
    ~ n += 1
}
~ return n

=== function ask_roll(v) ===
// v is this pair's rendered value, 0..5999. The last two digits are the success roll, 1..100.
~ return v mod 100 + 1

=== function ask_pick(v, n) ===
// The rest (0..59) picks among n leads. 60 divides evenly by 1 to 6.
~ return (v / 100) mod n + 1

=== function ask_odds(n) ===
{
- n <= 1: ~ return 75
- n == 2: ~ return 50
- else: ~ return 25
}

=== function push_odds(gap) ===
// Odds (percent) by the gap between influence and the request's price: 5 or less 75, 6 to 15 50, more than 15 25.
{
- gap <= 5: ~ return 75
- gap <= 15: ~ return 50
- else: ~ return 25
}

// True when the Cool state can only have come from a catch: a counted catch, no failed push, no cascade (T805 rules, MCI G).
=== function quayle_catch_only()
~ return ded_l_quayle_caught_n > quayle_thaw_caught_n and not (ded_l_quayle_show_refused or ded_l_quayle_gossip_refused or ded_l_quayle_cascade_heard)
