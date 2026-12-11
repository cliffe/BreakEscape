// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Mei Lin Hargreaves, new member and folklore PhD student. A suspect. The same shape as every suspect
// (§2.2 parity; see ded_l_quayle.ink's header). Her show-me: her photocopy of a Codex leaf, priced at +5 influence (MCI F1:
// Not yet / Ask anyway, a rendered roll, closedBy Cold or her own refusal). Her gossip is hearsay only, shown from the first line and priced
// at +10: H12 (Ravi posts as DeepOne, true) and H13 (Ravi has a Codex leaf copy, false). H13 is an honest mistake, not an invention:
// she saw a page at the library copier and took it for a leaf, which is why the debrief says she was mistaken. She states it
// flatly with the reason she believes it, and no hedge, as she states H12. Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. DL8: the show-me grant
// is gated only on se_intel_<fact>. ded_l_hargreaves_wary is the Cool band.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Quayle.
// Recovery is physical (she picks up a dropped item of hers), greeted by the thanks and thaw lines. lodge_got_notebook is set by the notebook's
// onPickup in the cloakroom. Her favour hands over her grandmother's lucky charm, a keepsake (her itemsHeld; not a stakes give_item,
// DL14). Resting point: hub.topics.
// LODGE_FIX_PLAN P8 (S2): the favour is asked after one small-talk topic and stays open unless accused or
// reported (verdict "guilty"); a trust verdict is stored as "clear" (chat-helpers.js #verdict). No reward
// preview in the ask. P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing
// (Menon and Oduya their own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
// LODGE_RECKLESS_FIX I1 (R1 M1, M5, m5, m6, m10): the vouch reads as a verdict and both confirms say it is
// final, the same text every time (never keyed on evidence). One named Narrator beat follows each #verdict,
// with a branch for the tide already at the cap; the offline else stays silent. The favour line shows on the
// first favour only, and the first wrong call says the every-call task is gone. Same lines in all five.
EXTERNAL se_influence(delta, reason)
VAR deduction_verdict_ded_l_hargreaves = ""
VAR deduction_outcome_ded_l_hargreaves = ""
VAR deduction_favour_ded_l_hargreaves = false
VAR deduction_closed = false
VAR deduction_wrong_calls = 0 // Server-written (verdict count; I1 first-error line)
VAR deduction_missed = 0 // Server-written (verdict count; I1 first-error line)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR hargreaves_tide_noted = false
VAR doom_threshold_rite = false // Server-written doom latch: the tide is at the cap (I1, R1 m6)
VAR deduction_favour_ded_l_quayle = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_oduya = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_menon = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_wrona = false // Server-written (I1: the favour line shows on the first favour only)
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_hargreaves_questions = 0
VAR ded_l_hargreaves_wary = false
VAR ded_l_hargreaves_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_hargreaves_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_hargreaves_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_hargreaves_burned = false // Synced scenario global
VAR ded_l_hargreaves_recovered = false // Synced scenario global
VAR ded_l_hargreaves_cascade_heard = false // Synced scenario global
VAR ded_l_hargreaves_show_refused = false // Synced scenario global (a failed push closes that request for the evening)
VAR ded_l_hargreaves_gossip_refused = false // Synced scenario global
VAR hargreaves_push_owed = false
VAR hargreaves_push_new = 0
VAR lodge_push_hargreaves_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_hargreaves_gossip = 0 // Synced scenario global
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
VAR se_intel_lodge_hs_hargreaves_menon_deepone = false // Synced scenario global (hearsay H12)
VAR se_intel_lodge_hs_hargreaves_menon_codex = false // Synced scenario global (hearsay H13)
VAR hargreaves_cool_noted = false
VAR hargreaves_burned_noted = false
VAR hargreaves_cold_noted = false
VAR hargreaves_cascade_noted = false
VAR hargreaves_thaw_noted = false
VAR hargreaves_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR hargreaves_went_cold = false // This conversation only: a push just took her to Cold, before the global has synced back
VAR ded_l_hargreaves_named = false
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR lodge_got_notebook = false
VAR lodge_favour_warned = false // Synced scenario global: set at the first ask anywhere; the warning shows at the first ask of the evening only, alike in all five (F2)
VAR hargreaves_asked = false
VAR lodge_vestry_print = "" // Synced scenario global: set once the player has been in the vestry (m8)
VAR hargreaves_vestry_noted = false
VAR hargreaves_given = false
VAR hargreaves_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR hargreaves_caught = false
// Ask-about (ASK_ABOUT_PLAN): ask the others about each other; a success gives one lead tip.
VAR ded_l_hargreaves_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR hargreaves_heard_noted = false
VAR hargreaves_ask_priced = false
VAR hargreaves_ask_count = 0
VAR hargreaves_ask_shut = false
VAR hargreaves_asked_quayle = false
VAR lodge_ask_hargreaves_quayle = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_quayle_heard = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_ring = false // Synced scenario global
VAR se_intel_lodge_quayle_have_2 = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_reader = false // Synced scenario global
VAR se_intel_lodge_quayle_where = false // Synced scenario global
VAR hargreaves_asked_menon = false
VAR lodge_ask_hargreaves_menon = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_menon_heard = false // Synced scenario global
VAR se_intel_lodge_lead_menon_keys = false // Synced scenario global
VAR se_intel_lodge_menon_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_menon_laptop = false // Synced scenario global
VAR se_intel_lodge_menon_where = false // Synced scenario global
VAR hargreaves_asked_oduya = false
VAR lodge_ask_hargreaves_oduya = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_oduya_heard = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_sleeve = false // Synced scenario global
VAR se_intel_lodge_oduya_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_phone = false // Synced scenario global
VAR se_intel_lodge_oduya_where = false // Synced scenario global
VAR hargreaves_asked_wrona = false
VAR lodge_ask_hargreaves_wrona = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_wrona_heard = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_duffel = false // Synced scenario global
VAR se_intel_lodge_wrona_have_2 = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_bench = false // Synced scenario global

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ hargreaves_met: -> hub }
~ hargreaves_met = true
Mei Lin Hargreaves: Oh, hi! Are you new too? I'm Mei Lin. I joined last month and I still can't find the toilets.
{ ded_l_hargreaves_cascade_heard and not hargreaves_cascade_noted and not ded_l_hargreaves_burned and not ded_l_hargreaves_named: -> hub }
{ ded_l_hargreaves_heard and not hargreaves_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ hargreaves_went_cold = false
~ hargreaves_push_owed = false
{
- ded_l_hargreaves_named:
    { deduction_outcome_ded_l_hargreaves == "right_guilty":
        Mei Lin Hargreaves: You think you're right about me. Fine. No more showing. #delivery: quiet, guarded
    - else:
        Mei Lin Hargreaves: I don't really want to talk to you. But fine. No more showing. #delivery: hurt, guarded
    }
- ded_l_hargreaves_burned:
    { not hargreaves_burned_noted:
        ~ hargreaves_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Mei Lin Hargreaves: I've got nothing to say to you. Please just go and enjoy the evening somewhere else. #delivery: tight, final
- ded_l_hargreaves_cascade_heard and not hargreaves_cascade_noted:
    ~ hargreaves_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. A friend of theirs was cooler with you too.
    }
    Mei Lin Hargreaves: Professor Quayle told me about you. I'll keep this quick. #delivery: guarded
- ded_l_hargreaves_cold:
    { not hargreaves_cold_noted:
        ~ hargreaves_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Mei Lin Hargreaves: I've said everything I'm going to say tonight. Sorry. #delivery: quiet, closed
- ded_l_hargreaves_recovered and not hargreaves_thaw_noted:
    ~ hargreaves_thaw_noted = true
    ~ hargreaves_thaw_caught_n = ded_l_hargreaves_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Mei Lin Hargreaves: Oh, you found it! Thank you, I thought it was gone for good.
    Mei Lin Hargreaves: Sorry I was a bit short with you earlier. #delivery: sheepish
- ded_l_hargreaves_heard and not hargreaves_heard_noted:
    ~ hargreaves_heard_noted = true
    Mei Lin Hargreaves: I hear you've been asking about me. You could've just asked me! #delivery: a little hurt
- lodge_lure_forum_landed and not lodge_lure_gossip_heard:
    ~ lodge_lure_gossip_heard = true
    Mei Lin Hargreaves: Did you hear? Someone sent Ravi a fake renewal email. I'm checking every sender twice now. #delivery: wide-eyed #set_global:lodge_lure_gossip_heard:true
- deduction_verdict_ded_l_hargreaves == "clear":
    Mei Lin Hargreaves: My hero! Sit down, I've got so many footnotes to show you.
- ded_l_hargreaves_wary and ded_l_hargreaves_influence < -10:
    { not hargreaves_cool_noted:
        ~ hargreaves_cool_noted = true
        { not lodge_nar_cool and ded_l_hargreaves_influence <= -20 and not hargreaves_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_hargreaves_influence <= -20 and hargreaves_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Mei Lin Hargreaves: Could you maybe give me a bit of space? Please? #delivery: nervous, polite
    - else:
        // A push loss sets a _refused flag and a friend's cascade sets _cascade_heard; a catch sets neither (T805).
        { not hargreaves_catch_only():
            Mei Lin Hargreaves: Oh. Hi. Is this going to be quick? #delivery: nervous, polite
        - else:
            Mei Lin Hargreaves: Um. Hi. I'm keeping my tote on my lap now, if that's okay. #delivery: nervous, polite
        }
    }
- lodge_vestry_print != "" and not hargreaves_vestry_noted:
    ~ hargreaves_vestry_noted = true
    Mei Lin Hargreaves: You got into the vestry? Is the Codex really there? Did the reader beep at you?
- doom_threshold_stirs and not hargreaves_tide_noted:
    ~ hargreaves_tide_noted = true
    Mei Lin Hargreaves: Can you hear a bell under the floor? My sources mention it. None end well.
- else:
    Mei Lin Hargreaves: {&Have you seen the Codex lectern yet? Nobody will let me near it.|Hi again! I found the toilets. Big night for me.|Oh, hi! Sorry, I was miles away. Footnotes.}
}
-> topics

= topics
+ {not hargreaves_talk_thesis} [What are you studying?] -> hargreaves_talk_thesis
+ {not hargreaves_talk_joining} [Why did you join the Society?] -> hargreaves_talk_joining
+ {not hargreaves_talk_lodge} [What do you make of the lodge?] -> hargreaves_talk_lodge
+ {not se_intel_lodge_hargreaves_have_1 and not ded_l_hargreaves_cold and not hargreaves_went_cold and not ded_l_hargreaves_show_refused} [Can I see the pages you're working from?] -> hargreaves_show
+ {not hargreaves_ask_shut and not se_intel_lodge_hs_hargreaves_menon_deepone and not ded_l_hargreaves_cold and not hargreaves_went_cold and not ded_l_hargreaves_gossip_refused} [Who runs the forum?] -> hargreaves_gossip
+ {ded_l_hargreaves_questions > 0 and not hargreaves_ask_shut and not ded_l_hargreaves_cold and not hargreaves_went_cold and not deduction_closed and hargreaves_ask_open()} [What do you make of the other members?] -> hargreaves_ask_about
+ {not hargreaves_bag} [What's in the tote?] -> hargreaves_bag
+ {not hargreaves_ask_shut and ded_l_hargreaves_questions > 0 and not deduction_favour_ded_l_hargreaves and not hargreaves_asked and not deduction_closed and deduction_verdict_ded_l_hargreaves != "guilty"} [Do you need help with anything?] -> hargreaves_favour_ask
+ {not hargreaves_ask_shut and hargreaves_asked and lodge_got_notebook and not hargreaves_given and not deduction_favour_ded_l_hargreaves and not deduction_closed and deduction_verdict_ded_l_hargreaves != "guilty"} [I've brought your notebook.] -> hargreaves_favour_done
+ {ded_l_hargreaves_questions > 0 and not hargreaves_worry and deduction_verdict_ded_l_hargreaves == "" and not deduction_closed} [Are you all right? You seem a bit nervous.] -> hargreaves_worry
+ {hargreaves_worry and deduction_verdict_ded_l_hargreaves == "" and not deduction_closed} [About Siobhan.] -> hargreaves_trust_ask
+ {deduction_verdict_ded_l_hargreaves == "" and not deduction_closed} [I know what you are, Mei Lin. You're one of the circle.] -> hargreaves_accuse
+ [I'll let you get back to it.] -> hargreaves_leave

=== hargreaves_talk_thesis ===
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: Coastal folklore! Drowned bells, sea brides, things that knock on harbour doors at night. Three years of it.
Mei Lin Hargreaves: My supervisor says I'm too enthusiastic. I say she's not enthusiastic enough.
-> hub.topics

=== hargreaves_talk_joining ===
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: The library! They have things the university doesn't. Restricted things. With actual locks.
Mei Lin Hargreaves: Also my cat sits on my keyboard at home, so I come here to type.
-> hub.topics

=== hargreaves_talk_lodge ===
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: It's gorgeous. And creepy. I went looking for the loo earlier and ended up somewhere very cold.
Mei Lin Hargreaves: I took a photo. Then I ran. Very scholarly of me. #delivery: embarrassed laugh
-> hub.topics

=== hargreaves_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named). Below +5 influence it is a push (Not yet / Ask anyway).
{ ded_l_hargreaves_named: -> hargreaves_show_refused }
{ ded_l_hargreaves_influence < 5: -> hargreaves_show_price }
-> hargreaves_show_grant

=== hargreaves_show_grant ===
Narrator: She slid a photocopy across: a leaf of the Codex, its margins crowded with her notes. #grant_fact:lodge_hargreaves_have_1
~ se_intel_lodge_hargreaves_have_1 = true
Mei Lin Hargreaves: It's only a copy, not the real thing. Please don't tell anyone where I copied it.
-> hargreaves_push_close

=== hargreaves_show_price ===
Mei Lin Hargreaves: That's quite a lot to ask when we've only just met. #delivery: uneasy
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> hargreaves_show_push

=== hargreaves_show_push ===
// The roll was rendered once at game creation; the gap between influence and the +5 price sets the odds.
{ lodge_push_hargreaves_show <= push_odds(5 - ded_l_hargreaves_influence): -> hargreaves_show_push_ok }
~ ded_l_hargreaves_show_refused = true
~ temp before = ded_l_hargreaves_influence
~ se_influence(-20, "push_failed")
Mei Lin Hargreaves: No, sorry. Please don't ask me again. #set_global:ded_l_hargreaves_show_refused:true #delivery: firm, upset
-> hargreaves_stage_after(before - 20) ->
-> hub.topics

=== hargreaves_show_push_ok ===
~ temp before = ded_l_hargreaves_influence
~ se_influence(-10, "push_granted")
~ hargreaves_push_new = before - 10
~ hargreaves_push_owed = true
Mei Lin Hargreaves: Okay. Fine. Since you really want to. #delivery: reluctant
-> hargreaves_show_grant

=== hargreaves_show_refused ===
Mei Lin Hargreaves: No. Not after that. #delivery: cold
-> hub.topics

=== hargreaves_gossip ===
// Hearsay H12 (true) and H13 (an honest mistake). Priced at +10 influence, shown from the first line.
{ ded_l_hargreaves_influence < 10: -> hargreaves_gossip_price }
-> hargreaves_gossip_grant

=== hargreaves_gossip_grant ===
Mei Lin Hargreaves: Ravi's DeepOne. He told me himself when I asked who moderates. I'd assumed it was some ancient professor, and it's a man with a band T-shirt. #grant_fact:lodge_hs_hargreaves_menon_deepone
~ se_intel_lodge_hs_hargreaves_menon_deepone = true
Mei Lin Hargreaves: Oh, and Ravi's got a leaf of the Codex copied too. I saw a page at the library copier, same border as mine. #grant_fact:lodge_hs_hargreaves_menon_codex
~ se_intel_lodge_hs_hargreaves_menon_codex = true
{ not lodge_nar_hs_heard:
    ~ lodge_nar_hs_heard = true
    Narrator: That was only what you'd been told. Your casebook pencilled it in until you could check it.
}
-> hargreaves_push_close

=== hargreaves_gossip_price ===
Mei Lin Hargreaves: I don't really like talking about people behind their backs. #delivery: uneasy
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> hargreaves_gossip_push

=== hargreaves_gossip_push ===
{ lodge_push_hargreaves_gossip <= push_odds(10 - ded_l_hargreaves_influence): -> hargreaves_gossip_push_ok }
~ ded_l_hargreaves_gossip_refused = true
~ temp before = ded_l_hargreaves_influence
~ se_influence(-20, "push_failed")
Mei Lin Hargreaves: No, sorry. Please don't ask me again. #set_global:ded_l_hargreaves_gossip_refused:true #delivery: firm, upset
-> hargreaves_stage_after(before - 20) ->
-> hub.topics

=== hargreaves_gossip_push_ok ===
~ temp before = ded_l_hargreaves_influence
~ se_influence(-10, "push_granted")
~ hargreaves_push_new = before - 10
~ hargreaves_push_owed = true
Mei Lin Hargreaves: Okay. Fine. Since you really want to. #delivery: reluctant
-> hargreaves_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== hargreaves_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
{ hargreaves_push_owed:
    ~ hargreaves_push_owed = false
    -> hargreaves_push_ok_note(hargreaves_push_new) ->
}
-> hub.topics

=== hargreaves_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> hargreaves_stage_after(new) ->
->->

=== hargreaves_stage_after(new) ===
{
- new <= -40:
    ~ hargreaves_went_cold = true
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

=== hargreaves_bag ===
Mei Lin Hargreaves: My tote? Sorry, it's a mess and it's private.
-> hub.topics

=== hargreaves_favour_ask ===
~ hargreaves_asked = true
{ lodge_got_notebook:
    Mei Lin Hargreaves: That's my notebook! How did you... never mind. Can I have it?
- else:
    Mei Lin Hargreaves: Actually, yes. Siobhan took my notebook of transcriptions and left it with Gwen in the cloakroom.
    Mei Lin Hargreaves: Could you get it back for me? Three weeks of work, and I'm too embarrassed to ask Gwen.
}
{ not lodge_favour_warned:
    Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.
}
~ lodge_favour_warned = true
-> hub.topics

=== hargreaves_favour_done ===
// F-054: one confirm before the hand-over, alike in all five; "Not yet" keeps the item.
Narrator: You were holding Mei Lin's notebook. You could give it back now, or keep it a while longer.
+ [Not yet.] -> hargreaves_not_yet
+ [Give it to her.] -> hargreaves_favour_give

=== hargreaves_favour_give ===
~ hargreaves_given = true
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(20, "favour")
}
Narrator: You handed her the notebook. #deduction_favour
Mei Lin Hargreaves: You absolute star. My transcriptions! Okay, I owe you.
#give_item:key-ring:lodge_ward_charm
Mei Lin Hargreaves: And this is for luck, my grandmother's charm. It's only a keepsake, but it's my favourite.
{ deduction_verdict_ded_l_hargreaves == "" and not deduction_favour_ded_l_quayle and not deduction_favour_ded_l_oduya and not deduction_favour_ded_l_menon and not deduction_favour_ded_l_wrona:
    Narrator: Doing her a favour was not a verdict. Your call on her was still open.
}
-> hub.topics

=== hargreaves_worry ===
Mei Lin Hargreaves: Siobhan thinks I'm a troublemaker. She caught me at the copier with something I shouldn't have had.
Mei Lin Hargreaves: If she asks, could you tell her I'm a proper researcher? I really am.
-> hargreaves_trust_ask

=== hargreaves_trust_ask ===
+ [Not yet. Let me find my feet first.] -> hargreaves_not_yet
+ [I'll vouch for you.] -> hargreaves_trust_confirm

=== hargreaves_trust_confirm ===
{ doom_threshold_rite:
    Narrator: Vouching for Mei Lin would be final. Were she one of them, she would walk into the circle and give it one more voice. The tide could rise no higher.
- else:
    Narrator: Vouching for Mei Lin would be final. Were she one of them, she would walk into the circle, and the tide would come in harder than for a wrong name.
}
+ [Not yet.] -> hargreaves_not_yet
+ [Vouch for her.] -> hargreaves_trust_go

=== hargreaves_trust_go ===
~ temp tide_capped = doom_threshold_rite
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(20, "vouch")
}
Narrator: You told her you would vouch for her with Siobhan. #verdict:trust
{
- deduction_outcome_ded_l_hargreaves == "right_clear":
    Mei Lin Hargreaves: Thank you! Honestly. I'll put you in my acknowledgements. Page one.
- deduction_outcome_ded_l_hargreaves == "missed_guilty":
    Mei Lin Hargreaves: Thank you. That's exactly what I needed tonight. #delivery: bright, oddly calm
- else:
    Mei Lin Hargreaves: Thank you so much.
}
{
- deduction_outcome_ded_l_hargreaves == "right_clear":
    Narrator: Mei Lin Hargreaves was not one of the circle. Somewhere below, the water drew back a little. The fog, for its part, stayed put.
- deduction_outcome_ded_l_hargreaves == "missed_guilty" and tide_capped:
    Narrator: Mei Lin Hargreaves was one of the circle, and you had just vouched for her. The tide could rise no higher, but the circle had gained a voice.
- deduction_outcome_ded_l_hargreaves == "missed_guilty":
    Narrator: Mei Lin Hargreaves was one of the circle, and you had just vouched for her. The tide jumped a foot and a half.
}
{ deduction_outcome_ded_l_hargreaves == "missed_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: From that moment, getting every call right was off the table. The rest still counted. I have lost a perfect night or two myself.
}
-> hub.topics

=== hargreaves_not_yet ===
Mei Lin Hargreaves: That's fine! I'm used to waiting. Peer review takes years.
-> hub.topics

=== hargreaves_accuse ===
{ doom_threshold_rite:
    Narrator: Naming Mei Lin as one of the circle, to her face, would be final. The tide could rise no higher, but a wrong name would still reach the circle.
- else:
    Narrator: Naming Mei Lin as one of the circle, to her face, would be final. If you were wrong, the circle would hear, and the tide would come in hard.
}
+ [Not yet.] -> hargreaves_accuse_off
+ [Say it.] -> hargreaves_accuse_go

=== hargreaves_accuse_off ===
Mei Lin Hargreaves: What I am? A PhD student. Is that bad? #delivery: rattled
-> hub.topics

=== hargreaves_accuse_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told her what you had found. #verdict:accuse
{
- deduction_outcome_ded_l_hargreaves == "right_guilty":
    Mei Lin Hargreaves: Oh. Well done. You'd have made a good folklorist. It won't matter. #delivery: quiet, unsettlingly calm
- deduction_outcome_ded_l_hargreaves == "wrong_guilty":
    Mei Lin Hargreaves: What? I study cults, I'm not in one! I can't believe this. #delivery: shocked, close to tears
- else:
    Mei Lin Hargreaves: I don't want to talk to you any more.
}
{
- deduction_outcome_ded_l_hargreaves == "right_guilty":
    Narrator: Mei Lin Hargreaves was one of the circle. One fewer voice at the rite. She would not help you again, which, to be fair, was mutual.
- deduction_outcome_ded_l_hargreaves == "wrong_guilty" and tide_capped:
    Narrator: Mei Lin Hargreaves was never one of them. The tide could rise no higher, but the circle had heard. She never helped you again.
- deduction_outcome_ded_l_hargreaves == "wrong_guilty":
    Narrator: Mei Lin Hargreaves was never one of them. The circle heard, and the tide leapt over a foot. She would have nothing more to do with you.
}
{ deduction_outcome_ded_l_hargreaves == "wrong_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: That ended any hope of a flawless night. The other calls still mattered.
}
Mei Lin Hargreaves: Please just leave me alone. #exit_conversation
-> hub.topics

=== hargreaves_leave ===
Mei Lin Hargreaves: Bye! If you find the toilets, leave a trail of breadcrumbs. #exit_conversation
-> hub.topics

=== caught_bag ===
// Caught picking the tote in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_hargreaves_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ ded_l_hargreaves_named: -> hub }
{ not hargreaves_caught:
    Mei Lin Hargreaves: Um, that's my tote! Please don't. There's nothing in it, I mean there's a lot in it, but it's mine! #delivery: flustered
- else:
    Mei Lin Hargreaves: Please stop. I'll have to tell someone if you don't. #delivery: anxious, firm
}
~ hargreaves_caught = true
-> hub.topics

// ---- Ask-about: the other members (ASK_ABOUT_PLAN) ----
=== hargreaves_ask_about ===
{ not hargreaves_ask_priced:
    ~ hargreaves_ask_priced = true
    Mei Lin Hargreaves: I can tell you what I've noticed! But if you ask too much I'll stop, no more gossip and no favours, and everyone will hear you've been asking about them.
}
Mei Lin Hargreaves: Who do you want to know about?
+ [Never mind.] -> hub.topics
+ {not hargreaves_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle.] -> hargreaves_ask_quayle
+ {not hargreaves_asked_menon and menon_leads_left() > 0} [Ravi Menon.] -> hargreaves_ask_menon
+ {not hargreaves_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya.] -> hargreaves_ask_oduya
+ {not hargreaves_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona.] -> hargreaves_ask_wrona

=== hargreaves_ask_quayle ===
~ hargreaves_asked_quayle = true
~ hargreaves_ask_count += 1
{ ask_roll(lodge_ask_hargreaves_quayle) > ask_odds(hargreaves_ask_count): -> hargreaves_ask_fail_quayle }
~ temp k = ask_pick(lodge_ask_hargreaves_quayle, quayle_leads_left())
{ quayle_lead_ring_open():
    ~ k -= 1
    { k == 0:
        -> hargreaves_says_quayle_ring ->
        -> hargreaves_ask_after
    }
}
-> hargreaves_says_quayle_reader ->
-> hargreaves_ask_after

=== hargreaves_says_quayle_ring ===
Mei Lin Hargreaves: I was in the library before the lecture. Professor Quayle took a ring off and put it in her handbag. #grant_fact:lodge_lead_quayle_ring
~ se_intel_lodge_lead_quayle_ring = true
->->

=== hargreaves_says_quayle_reader ===
Mei Lin Hargreaves: Ravi told me Professor Quayle is enrolled on the vestry reader, and that it keeps a log of everyone it lets in. #grant_fact:lodge_lead_quayle_reader
~ se_intel_lodge_lead_quayle_reader = true
->->

=== hargreaves_ask_fail_quayle ===
~ hargreaves_ask_shut = true
~ ded_l_quayle_heard = true
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_quayle_heard:true #delivery: embarrassed, quiet
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== hargreaves_ask_menon ===
~ hargreaves_asked_menon = true
~ hargreaves_ask_count += 1
{ ask_roll(lodge_ask_hargreaves_menon) > ask_odds(hargreaves_ask_count): -> hargreaves_ask_fail_menon }
~ temp k = ask_pick(lodge_ask_hargreaves_menon, menon_leads_left())
{ menon_lead_keys_open():
    ~ k -= 1
    { k == 0:
        -> hargreaves_says_menon_keys ->
        -> hargreaves_ask_after
    }
}
-> hargreaves_says_menon_laptop ->
-> hargreaves_ask_after

=== hargreaves_says_menon_keys ===
Mei Lin Hargreaves: Ravi keeps a ring of keys in his laptop bag. They jingle when he walks. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== hargreaves_says_menon_laptop ===
Mei Lin Hargreaves: Ravi records the lectures on the AV laptop. I asked him for a copy of one once. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== hargreaves_ask_fail_menon ===
~ hargreaves_ask_shut = true
~ ded_l_menon_heard = true
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_menon_heard:true #delivery: embarrassed, quiet
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== hargreaves_ask_oduya ===
~ hargreaves_asked_oduya = true
~ hargreaves_ask_count += 1
{ ask_roll(lodge_ask_hargreaves_oduya) > ask_odds(hargreaves_ask_count): -> hargreaves_ask_fail_oduya }
~ temp k = ask_pick(lodge_ask_hargreaves_oduya, oduya_leads_left())
{ oduya_lead_sleeve_open():
    ~ k -= 1
    { k == 0:
        -> hargreaves_says_oduya_sleeve ->
        -> hargreaves_ask_after
    }
}
-> hargreaves_says_oduya_phone ->
-> hargreaves_ask_after

=== hargreaves_says_oduya_sleeve ===
Mei Lin Hargreaves: Delphine has an old sheet of paper in a plastic sleeve in her briefcase. I saw it when she opened it at the bar. #grant_fact:lodge_lead_oduya_sleeve
~ se_intel_lodge_lead_oduya_sleeve = true
->->

=== hargreaves_says_oduya_phone ===
Mei Lin Hargreaves: Delphine took photos on her phone during the lecture. I sat two rows behind her until I left. #grant_fact:lodge_lead_oduya_phone
~ se_intel_lodge_lead_oduya_phone = true
->->

=== hargreaves_ask_fail_oduya ===
~ hargreaves_ask_shut = true
~ ded_l_oduya_heard = true
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_oduya_heard:true #delivery: embarrassed, quiet
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== hargreaves_ask_wrona ===
~ hargreaves_asked_wrona = true
~ hargreaves_ask_count += 1
{ ask_roll(lodge_ask_hargreaves_wrona) > ask_odds(hargreaves_ask_count): -> hargreaves_ask_fail_wrona }
~ temp k = ask_pick(lodge_ask_hargreaves_wrona, wrona_leads_left())
{ wrona_lead_duffel_open():
    ~ k -= 1
    { k == 0:
        -> hargreaves_says_wrona_duffel ->
        -> hargreaves_ask_after
    }
}
-> hargreaves_says_wrona_bench ->
-> hargreaves_ask_after

=== hargreaves_says_wrona_duffel ===
Mei Lin Hargreaves: Tomasz has a spare flask in his duffel. It fell out when he dug for his pipe, and he put it straight back. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== hargreaves_says_wrona_bench ===
Mei Lin Hargreaves: Tomasz keeps going out to the bench on the terrace. I passed him there looking for the toilets. #grant_fact:lodge_lead_wrona_bench #delivery: a small laugh
~ se_intel_lodge_lead_wrona_bench = true
->->

=== hargreaves_ask_fail_wrona ===
~ hargreaves_ask_shut = true
~ ded_l_wrona_heard = true
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_wrona_heard:true #delivery: embarrassed, quiet
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== hargreaves_ask_after ===
{ hargreaves_ask_count == 1:
    Mei Lin Hargreaves: That's one! Ask about anyone else and I might stop, gossip and favours too.
}
-> hub.topics

=== function hargreaves_ask_open() ===
{ not hargreaves_asked_quayle and quayle_leads_left() > 0:
    ~ return true
}
{ not hargreaves_asked_menon and menon_leads_left() > 0:
    ~ return true
}
{ not hargreaves_asked_oduya and oduya_leads_left() > 0:
    ~ return true
}
{ not hargreaves_asked_wrona and wrona_leads_left() > 0:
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
=== function hargreaves_catch_only()
~ return ded_l_hargreaves_caught_n > hargreaves_thaw_caught_n and not (ded_l_hargreaves_show_refused or ded_l_hargreaves_gossip_refused or ded_l_hargreaves_cascade_heard)
