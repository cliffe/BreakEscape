// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Tomasz Wrona, harbour pilot. A suspect. The same shape as every suspect (§2.2 parity; see
// ded_l_quayle.ink's header). His show-me: the wave tattoo on his forearm, priced at +5 influence (MCI F3: Not yet / Ask anyway, a rendered roll, closedBy Cold or his own refusal).
// His gossip is hearsay H11 (Quayle posts under her own name, true), shown from the first line and priced at +10.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Gwen Pryce (Gwen and Tomasz row over his pipe on the terrace every
// week and would still cover for each other). Recovery is physical (he picks up a dropped item of his). Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. DL8: show-me and gossip grants
// are gated only on se_intel_<fact> and ded_l_wrona_questions. ded_l_wrona_wary is the Cool band (the band sets it on crossing -20,
// crossed by a catch or a push, never written by a mapping); a Cool thaw clears it. lodge_got_tin is set by the tin's onPickup in the cloakroom.
// His favour also hands over the harbour lamp (his itemsHeld; give_item in a stakes list is a DL14 error).
// Resting point: hub.topics.
// LODGE_FIX_PLAN P8 (S2): the favour is asked after one small-talk topic and stays open unless accused or
// reported (verdict "guilty"); a trust verdict is stored as "clear" (chat-helpers.js #verdict). No reward
// preview in the ask. P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing
// (Menon and Oduya their own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
// LODGE_RECKLESS_FIX I1 (R1 M1, M5, m5, m6, m10): the vouch reads as a verdict and both confirms say it is
// final, the same text every time (never keyed on evidence). One named Narrator beat follows each #verdict,
// with a branch for the tide already at the cap; the offline else stays silent. The favour line shows on the
// first favour only, and the first wrong call says the every-call task is gone. Same lines in all five.
EXTERNAL se_influence(delta, reason)
VAR deduction_verdict_ded_l_wrona = ""
VAR deduction_outcome_ded_l_wrona = ""
VAR deduction_favour_ded_l_wrona = false
VAR deduction_closed = false
VAR deduction_wrong_calls = 0 // Server-written (verdict count; I1 first-error line)
VAR deduction_missed = 0 // Server-written (verdict count; I1 first-error line)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR wrona_tide_noted = false
VAR doom_threshold_rite = false // Server-written doom latch: the tide is at the cap (I1, R1 m6)
VAR deduction_favour_ded_l_quayle = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_oduya = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_menon = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_hargreaves = false // Server-written (I1: the favour line shows on the first favour only)
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_wrona_questions = 0
VAR ded_l_wrona_wary = false
VAR ded_l_wrona_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_wrona_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_wrona_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_wrona_burned = false // Synced scenario global
VAR ded_l_wrona_recovered = false // Synced scenario global
VAR ded_l_wrona_cascade_heard = false // Synced scenario global
VAR ded_l_wrona_show_refused = false // Synced scenario global (a failed push closes that request for the evening)
VAR ded_l_wrona_gossip_refused = false // Synced scenario global
VAR wrona_push_owed = false
VAR wrona_push_new = 0
VAR lodge_push_wrona_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_wrona_gossip = 0 // Synced scenario global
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
VAR se_intel_lodge_hs_wrona_quayle_own_name = false // Synced scenario global (hearsay H11)
VAR wrona_cool_noted = false
VAR wrona_burned_noted = false
VAR wrona_cold_noted = false
VAR wrona_cascade_noted = false
VAR wrona_thaw_noted = false
VAR wrona_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR wrona_went_cold = false // This conversation only: a push just took him to Cold, before the global has synced back
VAR ded_l_wrona_named = false
VAR se_intel_lodge_wrona_have_1 = false
VAR lodge_got_tin = false
VAR lodge_favour_warned = false // Synced scenario global: set at the first ask anywhere; the warning shows at the first ask of the evening only, alike in all five (F2)
VAR wrona_asked = false
VAR wrona_given = false
VAR wrona_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR wrona_caught = false
// Ask-about (ASK_ABOUT_PLAN): ask the others about each other; a success gives one lead tip.
VAR ded_l_wrona_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR wrona_heard_noted = false
VAR wrona_ask_priced = false
VAR wrona_ask_count = 0
VAR wrona_ask_shut = false
VAR wrona_asked_quayle = false
VAR lodge_ask_wrona_quayle = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_quayle_heard = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_ring = false // Synced scenario global
VAR se_intel_lodge_quayle_have_2 = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_reader = false // Synced scenario global
VAR se_intel_lodge_quayle_where = false // Synced scenario global
VAR wrona_asked_menon = false
VAR lodge_ask_wrona_menon = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_menon_heard = false // Synced scenario global
VAR se_intel_lodge_lead_menon_keys = false // Synced scenario global
VAR se_intel_lodge_menon_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_menon_laptop = false // Synced scenario global
VAR se_intel_lodge_menon_where = false // Synced scenario global
VAR wrona_asked_oduya = false
VAR lodge_ask_wrona_oduya = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_oduya_heard = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_sleeve = false // Synced scenario global
VAR se_intel_lodge_oduya_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_phone = false // Synced scenario global
VAR se_intel_lodge_oduya_where = false // Synced scenario global
VAR wrona_asked_hargreaves = false
VAR lodge_ask_wrona_hargreaves = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_hargreaves_heard = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_copies = false // Synced scenario global
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_phone = false // Synced scenario global
VAR se_intel_lodge_hargreaves_where = false // Synced scenario global

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ wrona_met: -> hub }
~ wrona_met = true
Tomasz Wrona: Tomasz. Harbour pilot. I bring the big ships in when the sea says I may. Sit. The stool is sturdier than it looks.
{ ded_l_wrona_cascade_heard and not wrona_cascade_noted and not ded_l_wrona_burned and not ded_l_wrona_named: -> hub }
{ ded_l_wrona_heard and not wrona_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ wrona_went_cold = false
~ wrona_push_owed = false
{
- ded_l_wrona_named:
    { deduction_outcome_ded_l_wrona == "right_guilty":
        Tomasz Wrona: So. You think you read me right. I have nothing more to show you. #delivery: slow, hard
    - else:
        Tomasz Wrona: I hear what you think of me. I have nothing more to show you. #delivery: slow, hurt
    }
- ded_l_wrona_burned:
    { not wrona_burned_noted:
        ~ wrona_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Tomasz Wrona: I have nothing more to say to you. Go and enjoy your evening somewhere else. #delivery: flat, final
// Dormant by design (MCI plan 4.6): nobody has Wrona as a friend, so ded_l_wrona_cascade_heard is never set in play.
// Kept for parity with the other inks; do not wire a friend to "use" it.
- ded_l_wrona_cascade_heard and not wrona_cascade_noted:
    ~ wrona_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. A friend of theirs was cooler with you too.
    }
    Tomasz Wrona: Gwen told me about you. I will keep this short. #delivery: guarded
- ded_l_wrona_cold:
    { not wrona_cold_noted:
        ~ wrona_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Tomasz Wrona: I have said what I will say tonight. I am sorry. #delivery: quiet, closed
- ded_l_wrona_recovered and not wrona_thaw_noted:
    ~ wrona_thaw_noted = true
    ~ wrona_thaw_caught_n = ded_l_wrona_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Tomasz Wrona: Ah, you found that! Thank you. I had given it up for lost.
    Tomasz Wrona: I was short with you earlier. I am sorry. #delivery: gruff, sheepish
- ded_l_wrona_heard and not wrona_heard_noted:
    ~ wrona_heard_noted = true
    Tomasz Wrona: I hear you ask about me. Ask me, not them. #delivery: gruff
- lodge_lure_forum_landed and not lodge_lure_gossip_heard:
    ~ lodge_lure_gossip_heard = true
    Tomasz Wrona: Siobhan says somebody sent young Ravi a false bill for the forum. I do not read email. The sea never writes. #delivery: slow, unimpressed #set_global:lodge_lure_gossip_heard:true
- deduction_verdict_ded_l_wrona == "clear":
    Tomasz Wrona: My friend. Sit. The tide can wait for both of us.
- ded_l_wrona_wary and ded_l_wrona_influence < -10:
    { not wrona_cool_noted:
        ~ wrona_cool_noted = true
        { not lodge_nar_cool and ded_l_wrona_influence <= -20 and not wrona_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_wrona_influence <= -20 and wrona_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Tomasz Wrona: I would like a little less attention tonight, if you do not mind. #delivery: wary, polite
    - else:
        { not wrona_catch_only():
            Tomasz Wrona: Ah. You again. Is this going to be quick? #delivery: wary, polite
        - else:
            Tomasz Wrona: You. I keep an eye on my bag now. You taught me that. #delivery: gruff, slow
        }
    }
- doom_threshold_stirs and not wrona_tide_noted:
    ~ wrona_tide_noted = true
    Tomasz Wrona: The tide is two hours early, and the harbour has not rung me. Both are wrong.
- else:
    Tomasz Wrona: {&Good to see you. Most people only talk to me when they want a boat moved.|You again. Good. Sit.|Still ashore? So am I, for now.}
}
-> topics

= topics
+ {not wrona_talk_job} [What does a harbour pilot actually do?] -> wrona_talk_job
+ {not wrona_talk_night} [Are you working tonight?] -> wrona_talk_night
+ {not wrona_talk_pipe} [Is that a pipe in your pocket?] -> wrona_talk_pipe
+ {not se_intel_lodge_wrona_have_1 and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_show_refused} [Are those tattoos from your time at sea?] -> wrona_show
+ {not wrona_ask_shut and not se_intel_lodge_hs_wrona_quayle_own_name and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_gossip_refused} [Do you follow the Society's forum?] -> wrona_gossip
+ {ded_l_wrona_questions > 0 and not wrona_ask_shut and not ded_l_wrona_cold and not wrona_went_cold and not deduction_closed and wrona_ask_open()} [What do you make of the other members?] -> wrona_ask_about
+ {not wrona_bag} [What's in the duffel?] -> wrona_bag
+ {not wrona_ask_shut and ded_l_wrona_questions > 0 and not deduction_favour_ded_l_wrona and not wrona_asked and not deduction_closed and deduction_verdict_ded_l_wrona != "guilty"} [Anything I can do for you?] -> wrona_favour_ask
+ {not wrona_ask_shut and wrona_asked and lodge_got_tin and not wrona_given and not deduction_favour_ded_l_wrona and not deduction_closed and deduction_verdict_ded_l_wrona != "guilty"} [I've brought your tobacco tin.] -> wrona_favour_done
+ {ded_l_wrona_questions > 0 and not wrona_worry and deduction_verdict_ded_l_wrona == "" and not deduction_closed} [You look like a man with something on his mind.] -> wrona_worry
+ {wrona_worry and deduction_verdict_ded_l_wrona == "" and not deduction_closed} [About the harbour office.] -> wrona_trust_ask
+ {deduction_verdict_ded_l_wrona == "" and not deduction_closed} [I know what you are, Tomasz. You're one of the circle.] -> wrona_accuse
+ [I'll let you get back to your drink.] -> wrona_leave

=== wrona_talk_job ===
~ ded_l_wrona_questions += 1
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(5, "talk")
}
Tomasz Wrona: A ship comes to the bar, I climb up a rope ladder, I tell the captain where the rocks are. Then I climb down.
Tomasz Wrona: Thirty years I do this. The rocks have not moved. The captains still argue.
-> hub.topics

=== wrona_talk_night ===
~ ded_l_wrona_questions += 1
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(5, "talk")
}
Tomasz Wrona: On call for the night tide. If the phone rings, I go. If not, I sit here and listen to people talk about coral.
Tomasz Wrona: The sea is strange tonight. Flat as a plate, and the gulls won't settle. #delivery: quiet, matter of fact
-> hub.topics

=== wrona_talk_pipe ===
~ ded_l_wrona_questions += 1
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(5, "talk")
}
Tomasz Wrona: My pipe, yes. Gwen won't have it indoors, so I smoke on the terrace by the old sea steps, like a criminal.
Tomasz Wrona: My tin is in my coat in the cloakroom, which is the worst place for it. Never mind.
-> hub.topics

=== wrona_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named). Below +5 influence it is a push (Not yet / Ask anyway).
{ ded_l_wrona_named: -> wrona_show_refused }
{ ded_l_wrona_influence < 5: -> wrona_show_price }
-> wrona_show_grant

=== wrona_show_grant ===
Narrator: He pushed up a sleeve. Among the faded anchors curled a blue wave. #grant_fact:lodge_wrona_have_1
~ se_intel_lodge_wrona_have_1 = true
Tomasz Wrona: Every pilot on this coast has one. We had them done together, the night we qualified. Stupid and young.
-> wrona_push_close

=== wrona_show_price ===
Tomasz Wrona: That is a big thing to ask of a man I met an hour ago.
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> wrona_show_push

=== wrona_show_push ===
// The roll was rendered once at game creation; the gap between influence and the +5 price sets the odds.
{ lodge_push_wrona_show <= push_odds(5 - ded_l_wrona_influence): -> wrona_show_push_ok }
~ ded_l_wrona_show_refused = true
~ temp before = ded_l_wrona_influence
~ se_influence(-20, "push_failed")
Tomasz Wrona: No. And please do not ask me again. #set_global:ded_l_wrona_show_refused:true #delivery: firm, upset
-> wrona_stage_after(before - 20) ->
-> hub.topics

=== wrona_show_push_ok ===
~ temp before = ded_l_wrona_influence
~ se_influence(-10, "push_granted")
~ wrona_push_new = before - 10
~ wrona_push_owed = true
Tomasz Wrona: Fine. Since you are so keen. #delivery: reluctant
-> wrona_show_grant

=== wrona_show_refused ===
Tomasz Wrona: No. Not for you, not now. #delivery: cold
-> hub.topics

=== wrona_gossip ===
// Hearsay H11 (true). Priced at +10 influence, shown from the first line.
{ ded_l_wrona_influence < 10: -> wrona_gossip_price }
-> wrona_gossip_grant

=== wrona_gossip_grant ===
Tomasz Wrona: Not on the forum myself, but Kwame pins the professor's posts behind the bar. "Professor H. Quayle", every one. Never a handle. #grant_fact:lodge_hs_wrona_quayle_own_name
~ se_intel_lodge_hs_wrona_quayle_own_name = true
Tomasz Wrona: She signs everything. I respect that. A pilot signs the log.
{ not lodge_nar_hs_heard:
    ~ lodge_nar_hs_heard = true
    Narrator: That was only what you'd been told. Your casebook pencilled it in until you could check it.
}
-> wrona_push_close

=== wrona_gossip_price ===
Tomasz Wrona: I do not gossip about people I have only just met.
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> wrona_gossip_push

=== wrona_gossip_push ===
// The roll was rendered once at game creation; the gap between influence and the +10 price sets the odds.
{ lodge_push_wrona_gossip <= push_odds(10 - ded_l_wrona_influence): -> wrona_gossip_push_ok }
~ ded_l_wrona_gossip_refused = true
~ temp before = ded_l_wrona_influence
~ se_influence(-20, "push_failed")
Tomasz Wrona: No. And please do not ask me again. #set_global:ded_l_wrona_gossip_refused:true #delivery: firm, upset
-> wrona_stage_after(before - 20) ->
-> hub.topics

=== wrona_gossip_push_ok ===
~ temp before = ded_l_wrona_influence
~ se_influence(-10, "push_granted")
~ wrona_push_new = before - 10
~ wrona_push_owed = true
Tomasz Wrona: Fine. Since you are so keen. #delivery: reluctant
-> wrona_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== wrona_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
{ wrona_push_owed:
    ~ wrona_push_owed = false
    -> wrona_push_ok_note(wrona_push_new) ->
}
-> hub.topics

=== wrona_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> wrona_stage_after(new) ->
->->

=== wrona_stage_after(new) ===
{
- new <= -40:
    ~ wrona_went_cold = true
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

=== wrona_bag ===
Tomasz Wrona: My duffel? A pilot's business. Not for show.
-> hub.topics

=== wrona_favour_ask ===
~ wrona_asked = true
{ lodge_got_tin:
    Tomasz Wrona: That is my tin in your hand. Good. The terrace is waiting.
- else:
    Tomasz Wrona: Yes. {wrona_talk_pipe:That tin I told you about.|My tobacco tin, in my coat in the cloakroom.} My knees are too old for that hatch.
    Tomasz Wrona: A pipe on the terrace before the night tide. That is all I ask of this evening.
}
{ not lodge_favour_warned:
    Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.
}
~ lodge_favour_warned = true
-> hub.topics

=== wrona_favour_done ===
// F-054: one confirm before the hand-over, alike in all five; "Not yet" keeps the item.
Narrator: You were holding Tomasz's tobacco tin. You could give it back now, or keep it a while longer.
+ [Not yet.] -> wrona_not_yet
+ [Give it to him.] -> wrona_favour_give

=== wrona_favour_give ===
~ wrona_given = true
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(20, "favour")
}
Narrator: You handed him the tin. #deduction_favour
Tomasz Wrona: Good. A pilot pays his debts. Mark this down.
#give_item:lamp:lodge_harbour_lamp
Tomasz Wrona: And take my old harbour lamp. It has brought in more ships than I have. Keep it.
{ deduction_verdict_ded_l_wrona == "" and not deduction_favour_ded_l_quayle and not deduction_favour_ded_l_oduya and not deduction_favour_ded_l_menon and not deduction_favour_ded_l_hargreaves:
    Narrator: Doing him a favour was not a verdict. Your call on him was still open.
}
-> hub.topics

=== wrona_worry ===
Tomasz Wrona: The harbour office might ring to check on me. Tonight I am on call, you understand. They worry I have had a drink.
Tomasz Wrona: If they ask you, tell them I'm fit to take the night tide.
-> wrona_trust_ask

=== wrona_trust_ask ===
+ [Not yet. Let me see how the night goes.] -> wrona_not_yet
+ [I'll vouch for you.] -> wrona_trust_confirm

=== wrona_trust_confirm ===
{ doom_threshold_rite:
    Narrator: Vouching for Tomasz would be final. Were he one of them, he would walk into the circle and give it one more voice. The tide could rise no higher.
- else:
    Narrator: Vouching for Tomasz would be final. Were he one of them, he would walk into the circle, and the tide would come in harder than for a wrong name.
}
+ [Not yet.] -> wrona_not_yet
+ [Vouch for him.] -> wrona_trust_go

=== wrona_trust_go ===
~ temp tide_capped = doom_threshold_rite
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(20, "vouch")
}
Narrator: You told him you would vouch for him to the harbour office. #verdict:trust
{
- deduction_outcome_ded_l_wrona == "right_clear":
    Tomasz Wrona: Thank you. I'll bring the ships in straight tonight. You have my word, and my word is good.
- deduction_outcome_ded_l_wrona == "missed_guilty":
    Tomasz Wrona: Thank you. The water will remember your kindness. #delivery: slow, strangely solemn
- else:
    Tomasz Wrona: Thank you. I owe you.
}
{
- deduction_outcome_ded_l_wrona == "right_clear":
    Narrator: Tomasz Wrona was not one of the circle. Somewhere below, the water drew back a little. The fog, for its part, stayed put.
- deduction_outcome_ded_l_wrona == "missed_guilty" and tide_capped:
    Narrator: Tomasz Wrona was one of the circle, and you had just vouched for him. The tide could rise no higher, but the circle had gained a voice.
- deduction_outcome_ded_l_wrona == "missed_guilty":
    Narrator: Tomasz Wrona was one of the circle, and you had just vouched for him. The tide jumped a foot and a half.
}
{ deduction_outcome_ded_l_wrona == "missed_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: From that moment, getting every call right was off the table. The rest still counted. I have lost a perfect night or two myself.
}
-> hub.topics

=== wrona_not_yet ===
Tomasz Wrona: Fine. The tide does not hurry either.
-> hub.topics

=== wrona_accuse ===
{ doom_threshold_rite:
    Narrator: Naming Tomasz as one of the circle, to his face, would be final. The tide could rise no higher, but a wrong name would still reach the circle.
- else:
    Narrator: Naming Tomasz as one of the circle, to his face, would be final. If you were wrong, the circle would hear, and the tide would come in hard.
}
+ [Not yet.] -> wrona_accuse_off
+ [Say it.] -> wrona_accuse_go

=== wrona_accuse_off ===
Tomasz Wrona: Say what you mean, or say nothing. The sea teaches that. #delivery: slow, hard
-> hub.topics

=== wrona_accuse_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told him what you had found. #verdict:accuse
{
- deduction_outcome_ded_l_wrona == "right_guilty":
    Tomasz Wrona: So. You read the water. It is still coming in. #delivery: calm, heavy
- deduction_outcome_ded_l_wrona == "wrong_guilty":
    Tomasz Wrona: Thirty years I keep this harbour safe. And you call me that? Go away from me. #delivery: angry, wounded
- else:
    Tomasz Wrona: Then we are finished talking.
}
{
- deduction_outcome_ded_l_wrona == "right_guilty":
    Narrator: Tomasz Wrona was one of the circle. One fewer voice at the rite. He would not help you again, which, to be fair, was mutual.
- deduction_outcome_ded_l_wrona == "wrong_guilty" and tide_capped:
    Narrator: Tomasz Wrona was never one of them. The tide could rise no higher, but the circle had heard. He never helped you again.
- deduction_outcome_ded_l_wrona == "wrong_guilty":
    Narrator: Tomasz Wrona was never one of them. The circle heard, and the tide leapt over a foot. He would have nothing more to do with you.
}
{ deduction_outcome_ded_l_wrona == "wrong_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: That ended any hope of a flawless night. The other calls still mattered.
}
Tomasz Wrona: Goodbye. #exit_conversation
-> hub.topics

=== wrona_leave ===
Tomasz Wrona: Go well. Keep to the lit side of the room. #exit_conversation
-> hub.topics

=== caught_bag ===
// Caught picking the duffel in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_wrona_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ ded_l_wrona_named: -> hub }
{ not wrona_caught:
    Tomasz Wrona: That is my bag, friend. Pilots do not like hands in their kit. #delivery: low, steady
- else:
    Tomasz Wrona: I told you once. The sea is more patient than I am. #delivery: flat
}
~ wrona_caught = true
-> hub.topics

// ---- Ask-about: the other members (ASK_ABOUT_PLAN) ----
=== wrona_ask_about ===
{ not wrona_ask_priced:
    ~ wrona_ask_priced = true
    Tomasz Wrona: I tell you what I have seen. Ask too much and I stop. No gossip, no favours. And the others hear you ask about them.
}
Tomasz Wrona: Who?
+ [Never mind.] -> hub.topics
+ {not wrona_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle.] -> wrona_ask_quayle
+ {not wrona_asked_menon and menon_leads_left() > 0} [Ravi Menon.] -> wrona_ask_menon
+ {not wrona_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya.] -> wrona_ask_oduya
+ {not wrona_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves.] -> wrona_ask_hargreaves

=== wrona_ask_quayle ===
~ wrona_asked_quayle = true
~ wrona_ask_count += 1
{ ask_roll(lodge_ask_wrona_quayle) > ask_odds(wrona_ask_count): -> wrona_ask_fail_quayle }
~ temp k = ask_pick(lodge_ask_wrona_quayle, quayle_leads_left())
{ quayle_lead_ring_open():
    ~ k -= 1
    { k == 0:
        -> wrona_says_quayle_ring ->
        -> wrona_ask_after
    }
}
-> wrona_says_quayle_reader ->
-> wrona_ask_after

=== wrona_says_quayle_ring ===
Tomasz Wrona: Before the lecture I saw Harriet take a ring off and put it in her handbag. #grant_fact:lodge_lead_quayle_ring
~ se_intel_lodge_lead_quayle_ring = true
->->

=== wrona_says_quayle_reader ===
Tomasz Wrona: Ravi told me Harriet is enrolled on the vestry reader. It keeps a log of every entry. #grant_fact:lodge_lead_quayle_reader
~ se_intel_lodge_lead_quayle_reader = true
->->

=== wrona_ask_fail_quayle ===
~ wrona_ask_shut = true
~ ded_l_quayle_heard = true
Tomasz Wrona: Enough about the others. No more gossip tonight, no favours. #set_global:ded_l_quayle_heard:true #delivery: gruff, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== wrona_ask_menon ===
~ wrona_asked_menon = true
~ wrona_ask_count += 1
{ ask_roll(lodge_ask_wrona_menon) > ask_odds(wrona_ask_count): -> wrona_ask_fail_menon }
~ temp k = ask_pick(lodge_ask_wrona_menon, menon_leads_left())
{ menon_lead_keys_open():
    ~ k -= 1
    { k == 0:
        -> wrona_says_menon_keys ->
        -> wrona_ask_after
    }
}
-> wrona_says_menon_laptop ->
-> wrona_ask_after

=== wrona_says_menon_keys ===
Tomasz Wrona: Ravi keeps a ring of keys in his laptop bag. I heard them clink when he put it down. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== wrona_says_menon_laptop ===
Tomasz Wrona: Ravi records the lectures on the AV laptop. He told me, tonight. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== wrona_ask_fail_menon ===
~ wrona_ask_shut = true
~ ded_l_menon_heard = true
Tomasz Wrona: Enough about the others. No more gossip tonight, no favours. #set_global:ded_l_menon_heard:true #delivery: gruff, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== wrona_ask_oduya ===
~ wrona_asked_oduya = true
~ wrona_ask_count += 1
{ ask_roll(lodge_ask_wrona_oduya) > ask_odds(wrona_ask_count): -> wrona_ask_fail_oduya }
~ temp k = ask_pick(lodge_ask_wrona_oduya, oduya_leads_left())
{ oduya_lead_sleeve_open():
    ~ k -= 1
    { k == 0:
        -> wrona_says_oduya_sleeve ->
        -> wrona_ask_after
    }
}
-> wrona_says_oduya_phone ->
-> wrona_ask_after

=== wrona_says_oduya_sleeve ===
Tomasz Wrona: Delphine opened her briefcase at the bar. An old sheet of paper in a plastic sleeve. She shut it fast. #grant_fact:lodge_lead_oduya_sleeve
~ se_intel_lodge_lead_oduya_sleeve = true
->->

=== wrona_says_oduya_phone ===
Tomasz Wrona: Delphine took photos on her phone during the lecture. The screen kept lighting up. #grant_fact:lodge_lead_oduya_phone
~ se_intel_lodge_lead_oduya_phone = true
->->

=== wrona_ask_fail_oduya ===
~ wrona_ask_shut = true
~ ded_l_oduya_heard = true
Tomasz Wrona: Enough about the others. No more gossip tonight, no favours. #set_global:ded_l_oduya_heard:true #delivery: gruff, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== wrona_ask_hargreaves ===
~ wrona_asked_hargreaves = true
~ wrona_ask_count += 1
{ ask_roll(lodge_ask_wrona_hargreaves) > ask_odds(wrona_ask_count): -> wrona_ask_fail_hargreaves }
~ temp k = ask_pick(lodge_ask_wrona_hargreaves, hargreaves_leads_left())
{ hargreaves_lead_copies_open():
    ~ k -= 1
    { k == 0:
        -> wrona_says_hargreaves_copies ->
        -> wrona_ask_after
    }
}
-> wrona_says_hargreaves_phone ->
-> wrona_ask_after

=== wrona_says_hargreaves_copies ===
Tomasz Wrona: Mei Lin has photocopies in her tote. They stuck out of the top when she sat by me. #grant_fact:lodge_lead_hargreaves_copies
~ se_intel_lodge_lead_hargreaves_copies = true
->->

=== wrona_says_hargreaves_phone ===
Tomasz Wrona: Mei Lin has been taking pictures on her phone all evening. She took one of my pipe. #grant_fact:lodge_lead_hargreaves_phone #delivery: slow
~ se_intel_lodge_lead_hargreaves_phone = true
->->

=== wrona_ask_fail_hargreaves ===
~ wrona_ask_shut = true
~ ded_l_hargreaves_heard = true
Tomasz Wrona: Enough about the others. No more gossip tonight, no favours. #set_global:ded_l_hargreaves_heard:true #delivery: gruff, final
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== wrona_ask_after ===
{ wrona_ask_count == 1:
    Tomasz Wrona: That is one. Ask about another, and I may stop. Gossip and favours.
}
-> hub.topics

=== function wrona_ask_open() ===
{ not wrona_asked_quayle and quayle_leads_left() > 0:
    ~ return true
}
{ not wrona_asked_menon and menon_leads_left() > 0:
    ~ return true
}
{ not wrona_asked_oduya and oduya_leads_left() > 0:
    ~ return true
}
{ not wrona_asked_hargreaves and hargreaves_leads_left() > 0:
    ~ return true
}
~ return false

=== function quayle_lead_ring_open() ===
~ return not se_intel_lodge_lead_quayle_ring and not se_intel_lodge_quayle_have_2

=== function quayle_lead_reader_open() ===
~ return not se_intel_lodge_lead_quayle_reader and not se_intel_lodge_quayle_where

=== function quayle_leads_left() ===
~ temp n = 0
{ quayle_lead_ring_open():
    ~ n += 1
}
{ quayle_lead_reader_open():
    ~ n += 1
}
~ return n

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
=== function wrona_catch_only()
~ return ded_l_wrona_caught_n > wrona_thaw_caught_n and not (ded_l_wrona_show_refused or ded_l_wrona_gossip_refused or ded_l_wrona_cascade_heard)
