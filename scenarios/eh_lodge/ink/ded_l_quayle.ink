// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Prof. Harriet Quayle, Athenaeum chair. A suspect. Every suspect's ink has the same shape (§2.2 parity):
// an opener; three small-talk topics (free, none grants, each counts one <id>_questions); one "show me"
// (grants one true thing seen); one gossip topic about another member (hearsay only, shown from the first line,
// priced at +10 influence; named still closes nothing here, Cold closes it); one refusal ("What's in the bag?"); a favour ask and
// hand-over; a trust beat; an accusation (ask, then a confirm with "Not yet" first); a wary greeting and
// a wary show-me line. Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. Every cell grant sits on a true
// thing she shows. Her gossip grants hearsay H6: whether Delphine opened the rite-moved link (dealt per
// game, true or false). It states the claim flatly, as she would say anything, with no hedge, so it reads like her
// other talk. Her show-me: what is in her cuff pocket, priced at +5 influence (MCI F1: Not yet / Ask anyway, a rendered roll,
// closedBy Cold or her own refusal). ded_l_quayle_wary is the Cool band.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Mei Lin.
// Recovery is physical (the owner picks up a dropped item of hers), greeted by the thanks and thaw lines. Once named, she stays
// (lose_ally leave:false sets ded_l_<s>_named): a cold greeting, show-me closed (§5.1 R2-m10).
// Backing out of the accusation gets a wary line of its own (<s>_accuse_off). Favours give a keepsake item.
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
// Personal quest (PQ S7d): the slides. The server answers through pq_ded_l_quayle_handed / _revealed / _beaten /
// _wronged (synced scenario globals); the client writes pq_ded_l_quayle_refused ("" when the hand-in landed, else the
// refusal code). The #quest tag sits on a Narrator line, so the branch below is read only after the answer is in.
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR quayle_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR helpdesk_lodge_desk_result = "" // Synced scenario global (written by the browser when the lodge desk form closes)
VAR quayle_login_noted = false
VAR pq_ded_l_quayle_handed = false // server-written (hand-in landed)
VAR quayle_ready_noted = false // the one-line acknowledgement once both steps are ticked and the hand-in is open
VAR pq_ded_l_quayle_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_quayle_early = false // Synced scenario global: the quest item is held but a step is still open (PQ S8 m2)
VAR pq_ded_l_quayle_revealed = false // server-written (role surfaces here only, after the public act)
VAR pq_ded_l_quayle_seen = false // ink-set (reveal shown)
VAR pq_ded_l_quayle_taken = false // ink-set at the quest ask (the casebook Quests row)
VAR pq_ded_l_quayle_refused = "" // client-written: "" when the hand-in landed, else the refusal code
VAR pq_ded_l_quayle_beaten = false // server-written (accused, fought, beaten; guilty)
VAR pq_ded_l_quayle_wronged = false // server-written (accused, fought, beaten; innocent)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR quayle_tide_noted = false
VAR quayle_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_quayle_questions = 0
VAR quayle_lecture_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR quayle_society_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR quayle_sea_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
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
VAR lodge_rapport_quayle = false // Synced scenario global: shown after a friendly question, no push
VAR quayle_push_new = 0
VAR lodge_quayle_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_quayle_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_quayle_gossip = 0 // Synced scenario global
VAR lodge_push_quayle_trick = 0 // Synced scenario global (push roll for the book praise)
VAR lodge_quayle_book_seen = false // Synced scenario global (the Society shelf card has been read)
VAR quayle_trick_done = false // Synced scenario global (failed praise closes it; a reload cannot reroll)
VAR quayle_trick_won = false // Synced scenario global (the praise worked; show-me no longer appears and its route closes)
VAR quayle_show_won = false // Synced scenario global (show-me worked; the praise no longer appears and its route closes)
VAR se_intel_lodge_quayle_w = false // Synced scenario global (the W cell: her own account of tonight, a second route beside the lectern laptop)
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
VAR hearsay_dealt = false // Ink-only, set by the engine before the first line: true once this NPC's hearsay stances are known. False: every dealt claim, its grant and its se_intel flag are skipped.
VAR lodge_hs_mark_quayle_oduya_own_name = false // Ink-only, set by the engine before the first line (dealt hearsay stance: true when the card says mark). Not a scenario global.
VAR quayle_cool_noted = false
VAR quayle_burned_noted = false
VAR quayle_cold_noted = false
VAR quayle_cascade_noted = false
VAR quayle_thaw_noted = false
VAR quayle_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR quayle_went_cold = false // This conversation only: a push just took her to Cold, before the global has synced back
VAR se_intel_lodge_quayle_have_1 = false // Synced scenario global
VAR se_intel_lodge_quayle_b = false // Synced scenario global (the B cell: her wave tattoo, DL18 npc route)
VAR quayle_met = false
VAR quayle_early_told = false // The open-step line is said once per game
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR quayle_caught = false
// Topic-clue mode (lodge clue slices 1-3). Every new knot and choice sits behind lodge_topic_mode; the old ones stay
// behind `not lodge_topic_mode`, so a game baked before the switch reads exactly as before.
VAR lodge_topic_mode = false // Synced scenario global (set true by the new scenario; false in games baked before it)
VAR pq_ded_l_quayle_wants = "" // engine-written by #quest_ask:ded_l_quayle: the interests clue id of the relic she asks for
VAR tc_open_ded_l_quayle = false // Synced scenario global, server-owned: this member will take questions about the others
VAR tc_mark_ded_l_quayle = false // Synced scenario global: the player has found the phone password reset (story mark)
VAR quayle_mark_heard = false // NPC-local, saved with her variables: the story mark was talked through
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
VAR se_intel_lodge_lead_menon_notice = false // Synced scenario global
VAR se_intel_lodge_menon_m = false // Synced scenario global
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
VAR se_intel_lodge_wrona_m = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_bench = false // Synced scenario global
VAR quayle_asked_hargreaves = false
VAR lodge_ask_quayle_hargreaves = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_hargreaves_heard = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_copies = false // Synced scenario global
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_phone = false // Synced scenario global
VAR se_intel_lodge_hargreaves_where = false // Synced scenario global
VAR pq_ded_l_menon_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here (the server keeps variables, not the position): once met, go to
// hub, so the right greeting plays and the intro does not (L3 R2-m2).
{ quayle_met or quayle_done(): -> hub }
~ quayle_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ quayle_tide_said = true
}
Prof. Harriet Quayle: Good evening. Harriet Quayle, chair of the Athenaeum. You'll be our prospective member. Do sit, if the chairs allow it.
// Topic mode: the greeting only. The slides favour and its lines are the old quest's.
{ not lodge_topic_mode:
    Prof. Harriet Quayle: While you're here, a favour? My slides are on the lectern laptop. Could you fetch them? #set_global:pq_ded_l_quayle_taken:true
    Prof. Harriet Quayle: I'm locked out. Siobhan only resets passwords over the phone, once I give her my staff number and line manager. I never remember either.
}
{ ded_l_quayle_cascade_heard and not quayle_cascade_noted and not ded_l_quayle_burned: -> hub }
{ ded_l_quayle_heard and not quayle_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ pq_ded_l_quayle_ready and not pq_ded_l_quayle_handed and not quayle_ready_noted and not quayle_done():
    ~ quayle_ready_noted = true
    Harriet Quayle: You have my slides, and the helpdesk has reset my password. That's all I asked. Hand them over whenever you like.
}
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ quayle_went_cold = false
~ quayle_push_owed = false
// A granted push closed or reloaded on its clue line: the -10 is charged here, once (PUSH-COLD).
-> quayle_push_charge ->
{ quayle_push_owed:
    ~ quayle_push_owed = false
    // Finished with the player (struck, revealed or burned): the -10 above still counts, but the note would
    // play before their parting line, telling the player to find another way after they already had.
    { not quayle_done() and not ded_l_quayle_burned:
        -> quayle_push_ok_note(quayle_push_new) ->
    }
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and not quayle_tide_said and not quayle_done() and not ded_l_quayle_burned:
    ~ quayle_tide_said = true
    Prof. Harriet Quayle: Well. Somebody had better count heads. Is everyone in one piece?
}
{
- quayle_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_quayle_beaten:
        -> quayle_beaten_line
    - pq_ded_l_quayle_revealed:
        Prof. Harriet Quayle: The reading starts soon. Go home, or stay and watch. You're too late either way. #delivery: cold, final
    - else:
        -> quayle_wronged_line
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
        Narrator: Word had got round. Their friends were cooler with you now.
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
    Prof. Harriet Quayle: Ravi tells me the vestry reader has me going in just now. Well, it wasn't me just now. #delivery: dry
- doom_threshold_stirs and not quayle_tide_noted:
    ~ quayle_tide_noted = true
    Prof. Harriet Quayle: The windows are weeping. This building does that at spring tides, and tonight isn't one.
- else:
    Prof. Harriet Quayle: {&The library is the only quiet room tonight. I can't blame you for coming back.|Back among the books. Mind the armchair. It's mine.|Returned? The lecture hall must be worse than I thought.}
}
-> topics

= topics
{ lodge_topic_mode: -> quayle_hub_t }
* {not quayle_lecture_heard and not ded_l_quayle_cold and not quayle_went_cold and quayle_core() < 6} [How was the lecture? #kind:ask] -> quayle_talk_lecture
* {not quayle_society_heard and quayle_lecture_heard and not ded_l_quayle_cold and not quayle_went_cold and quayle_core() < 6} [How long have you been chair? #kind:ask] -> quayle_talk_society
* {not quayle_sea_heard and quayle_lecture_heard and quayle_society_heard and not ded_l_quayle_cold and not quayle_went_cold and quayle_core() < 6} [Why does a learned society meet by the sea? #kind:ask] -> quayle_talk_sea
+ {not se_intel_lodge_quayle_have_1 and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_show_refused and not quayle_trick_done and not quayle_trick_won} [What's in your cuff pocket? #kind:ask] -> quayle_show
+ {hearsay_dealt and not quayle_ask_shut and not se_intel_lodge_hs_quayle_oduya_own_name and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_gossip_refused} [Did anyone open that "rite moved" link? #kind:ask] -> quayle_gossip
+ {ded_l_quayle_questions > 0 and not quayle_ask_shut and not ded_l_quayle_cold and not quayle_went_cold and quayle_ask_open()} [What do you make of the other members? #kind:ask] -> quayle_ask_about
* {helpdesk_lodge_desk_result == "granted" and not quayle_login_noted and not pq_ded_l_quayle_handed} [Did you get into your laptop? #kind:ask] -> quayle_login
+ {lodge_quayle_book_seen and quayle_society_heard and not se_intel_lodge_quayle_w and not quayle_trick_done and not quayle_trick_won and not quayle_show_won and not ded_l_quayle_show_refused and not ded_l_quayle_cold and not quayle_went_cold and not quayle_done()} [I read your book. The chapter on the drowned parishes stayed with me. #kind:trick] -> quayle_trick
* {not quayle_bag and quayle_lecture_heard and quayle_society_heard and quayle_sea_heard and not ded_l_quayle_cold and not quayle_went_cold and quayle_core() < 6} [What's in the handbag? #kind:ask] -> quayle_bag
+ {pq_ded_l_quayle_ready and not pq_ded_l_quayle_handed and not quayle_done()} [I've brought your slides. #kind:show] -> quayle_hand_over
* {pq_ded_l_quayle_early and not quayle_early_told and not pq_ded_l_quayle_handed and not quayle_done()} [I've brought your slides. #kind:show] -> quayle_early
+ [I'll let you get back to your book. #kind:leave] -> quayle_leave

// The settle lines (the hub's quayle_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.
// Choice-list length (owner, 27 Dec): about six on show. The small talk (one topic at a time, then the bag) makes
// way while the useful choices already fill the menu, and comes back as they retire. The same in all five members.
// Keep in step with = topics: this counts every choice there but the small talk.
=== function quayle_core() ===
~ temp n = 0
{ not se_intel_lodge_quayle_have_1 and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_show_refused and not quayle_trick_done and not quayle_trick_won:
    ~ n = n + 1
}
{ hearsay_dealt and not quayle_ask_shut and not se_intel_lodge_hs_quayle_oduya_own_name and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_gossip_refused:
    ~ n = n + 1
}
{ ded_l_quayle_questions > 0 and not quayle_ask_shut and not ded_l_quayle_cold and not quayle_went_cold and quayle_ask_open():
    ~ n = n + 1
}
{ helpdesk_lodge_desk_result == "granted" and not quayle_login_noted and not pq_ded_l_quayle_handed:
    ~ n = n + 1
}
{ lodge_quayle_book_seen and quayle_society_heard and not se_intel_lodge_quayle_w and not quayle_trick_done and not quayle_trick_won and not quayle_show_won and not ded_l_quayle_show_refused and not ded_l_quayle_cold and not quayle_went_cold and not quayle_done():
    ~ n = n + 1
}
{ pq_ded_l_quayle_ready and not pq_ded_l_quayle_handed and not quayle_done():
    ~ n = n + 1
}
{ pq_ded_l_quayle_early and not quayle_early_told and not pq_ded_l_quayle_handed and not quayle_done():
    ~ n = n + 1
}
~ n = n + 1
~ return n

=== quayle_beaten_line ===
Prof. Harriet Quayle: You've cost us our reader tonight. Father Dagon will hear whose fault that was. #delivery: cold, even
-> hub.topics

=== quayle_wronged_line ===
Prof. Harriet Quayle: You assaulted me, and you were wrong. Leave me be. #delivery: cold, wounded
-> hub.topics

=== quayle_talk_lecture ===
~ quayle_lecture_heard = true
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
{ lodge_topic_mode:
    Prof. Harriet Quayle: Reef surveys, and one slide of the speaker's boat. The boat got the applause.
- else:
    Prof. Harriet Quayle: Drowned reefs, and one slide of the speaker's boat. The boat got the applause.
}
Prof. Harriet Quayle: I introduced him, then retired in here. My knees and the hall chairs are no longer on speaking terms.
-> hub.topics

=== quayle_talk_society ===
~ quayle_society_heard = true
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
Prof. Harriet Quayle: Eleven years. Long enough to know every leak in the roof, and which members cause them.
Prof. Harriet Quayle: And one book to show for it. Nobody here has read it, of course.
Prof. Harriet Quayle: Gwen has my cane in the cloakroom. I manage without it, at the pace of a glacier with opinions.
-> hub.topics

=== quayle_talk_sea ===
~ quayle_sea_heard = true
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
{ lodge_topic_mode:
    Prof. Harriet Quayle: The sea keeps better records than we do. Wrecks, reefs, harbour walls. We simply take notes.
- else:
    Prof. Harriet Quayle: The sea keeps better records than we do. Wrecks, reefs, whole villages under the sand. We simply take notes.
}
Prof. Harriet Quayle: And this was a seamen's chapel, after all. #delivery: dry
-> hub.topics

=== quayle_show ===
{ quayle_done(): -> hub }
// Below +5 influence it is a push (Not yet / Ask anyway).
{ ded_l_quayle_influence < 5: -> quayle_show_price }
-> quayle_show_grant

=== quayle_show_grant ===
// Topic mode: no clue here. It earns the right to ask her about the others, and what she says is hearsay.
{ lodge_topic_mode: -> quayle_show_open }
Narrator: She turns out her cuff pocket for you. #grant_fact:lodge_quayle_b #set_global:quayle_show_won:true
~ se_intel_lodge_quayle_have_1 = true
~ quayle_show_won = true
~ se_intel_lodge_quayle_b = true
{ ded_l_quayle_questions > 0 and not quayle_push_owed:
    ~ lodge_rapport_quayle = true
}
Prof. Harriet Quayle: There. Nothing more to see.
-> quayle_push_close

=== quayle_show_open ===
Narrator: She turns out her cuff pocket: a handkerchief and a stub of pencil. #grant_fact:lodge_ask_ded_l_quayle #set_global:quayle_show_won:true
~ quayle_show_won = true
{ ded_l_quayle_questions > 0 and not quayle_push_owed:
    ~ lodge_rapport_quayle = true
}
Prof. Harriet Quayle: There. Now, what did you want to ask me?
-> quayle_push_close

=== quayle_show_price ===
Prof. Harriet Quayle: That's a lot to ask of someone I met an hour ago. #delivery: dry
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> quayle_show_push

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
~ lodge_quayle_push_due = true
~ quayle_push_owed = true
Prof. Harriet Quayle: Oh, very well. Since you insist. #delivery: grudging
-> quayle_show_grant

=== quayle_trick ===
{ quayle_done(): -> hub }
// Below +10 influence it is a push (Not yet / Try anyway).
{ ded_l_quayle_influence < 10: -> quayle_trick_price }
-> quayle_trick_grant

=== quayle_trick_grant ===
Prof. Harriet Quayle: Someone has read it. Sit down, and I'll tell you how my evening has gone. It has been wasted on this lot. #delivery: warm, surprised
Narrator: She tells you where she has been tonight, and when, one place after another. #grant_fact:lodge_quayle_w #set_global:quayle_trick_won:true
~ quayle_trick_won = true
-> quayle_push_close

=== quayle_trick_price ===
Prof. Harriet Quayle: Most people who say that have read the cover. #delivery: dry
+ [Not yet. #kind:say] -> hub.topics
+ [Try anyway (risk: refused for the night, and trust drops). #kind:trick] -> quayle_trick_push

=== quayle_trick_push ===
// The roll was rendered once at game creation; the gap between influence and the +10 price sets the odds.
{ lodge_push_quayle_trick <= push_odds(10 - ded_l_quayle_influence): -> quayle_trick_push_ok }
~ quayle_trick_done = true
~ temp before = ded_l_quayle_influence
~ se_influence(-20, "push_failed")
Prof. Harriet Quayle: Flattery is cheap. Read it first. #set_global:quayle_trick_done:true #delivery: cold
-> quayle_stage_after(before - 20) ->
-> hub.topics

=== quayle_trick_push_ok ===
~ lodge_quayle_push_due = true
~ quayle_push_owed = true
Prof. Harriet Quayle: Oh, very well. Perhaps you did. #delivery: grudging
-> quayle_trick_grant

=== quayle_gossip ===
// Hearsay H6: dealt per game (stance mark or clean, true or false). Priced at +10 influence, shown from the first line.
{ ded_l_quayle_influence < 10: -> quayle_gossip_price }
-> quayle_gossip_grant

=== quayle_gossip_grant ===
// Topic is hidden until hearsay_dealt; the gate here keeps any other route from granting with no stance.
{ hearsay_dealt:
    {lodge_hs_mark_quayle_oduya_own_name:
        Prof. Harriet Quayle: Delphine did. I saw the page open on her phone. #grant_fact:lodge_hs_quayle_oduya_own_name #delivery: dry
    - else:
        Prof. Harriet Quayle: Not Delphine. She told me it went straight in the bin. #grant_fact:lodge_hs_quayle_oduya_own_name #delivery: dry
    }
    ~ se_intel_lodge_hs_quayle_oduya_own_name = true
}
Prof. Harriet Quayle: The committee has opinions about whoever sent it, none of them printable.
{ hearsay_dealt:
    ~ lodge_nar_hs_heard = true
    Narrator: Hearsay. Noted, unconfirmed.
}
-> quayle_push_close

=== quayle_gossip_price ===
Prof. Harriet Quayle: I don't gossip about members to people I've just met. #delivery: dry
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> quayle_gossip_push

=== quayle_gossip_push ===
{ lodge_push_quayle_gossip <= push_odds(10 - ded_l_quayle_influence): -> quayle_gossip_push_ok }
~ ded_l_quayle_gossip_refused = true
~ temp before = ded_l_quayle_influence
~ se_influence(-20, "push_failed")
Prof. Harriet Quayle: No. And I'd rather you didn't ask again. #set_global:ded_l_quayle_gossip_refused:true #delivery: cold
-> quayle_stage_after(before - 20) ->
-> hub.topics

=== quayle_gossip_push_ok ===
~ lodge_quayle_push_due = true
~ quayle_push_owed = true
Prof. Harriet Quayle: Oh, very well. Since you insist. #delivery: grudging
-> quayle_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== quayle_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
-> quayle_push_charge ->
{ quayle_push_owed:
    ~ quayle_push_owed = false
    -> quayle_push_ok_note(quayle_push_new) ->
}
-> hub.topics

=== quayle_push_charge ===
// The -10 for a granted push, charged after the clue line (PUSH-COLD). Charged before it, a push that reached Cold
// synced the Cold flag before the clue's claim, and the server refused the clue. The due flag is a synced global,
// so a chat closed or reloaded on the clue line is charged once at the next hub.
~ temp before = ded_l_quayle_influence
{ lodge_quayle_push_due:
    ~ lodge_quayle_push_due = false
    ~ se_influence(-10, "push_granted")
    ~ quayle_push_new = before - 10
    ~ quayle_push_owed = true
}
->->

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

=== quayle_login ===
// Keyed on any granted desk reset: the lodge desk only resets Quayle's account, so that is hers. Revisit if another account gains recovery.
~ quayle_login_noted = true
Prof. Harriet Quayle: Siobhan says I rang her for a new password. I take it that was you. Resourceful. #delivery: dry
-> hub.topics

=== quayle_bag ===
Prof. Harriet Quayle: My handbag is my own affair, and the committee's at a pinch. Not yours, I'm afraid.
-> hub.topics

// ---- Personal quest (PQ S7d): the slides ----
// The questConfirm popup and the #quest tag read the same for both roles. The server answers
// through pq_ded_l_quayle_handed / _revealed; the client writes pq_ded_l_quayle_refused. The tag sits on a
// Narrator line, so the branch below is read only after the answer is in (L7).
=== quayle_early ===
// PQ S8 m2: the item is held but a step is open. No hint of guilt, only what the casebook shows.
// The slides sit in the lectern cupboard, so holding them means the cupboard step is done: the open step is the helpdesk reset.
~ quayle_early_told = true
Narrator: You have the slides, but a step is still open: her password needs a helpdesk reset. The Quests page ticks it off.
-> hub.topics

=== quayle_hand_over ===
{ pq_ded_l_quayle_handed:
    Prof. Harriet Quayle: You already brought them. They're on the lectern now. Thank you.
    -> hub.topics
}
// The questConfirm popup (roleSets.rules) asks before the #quest tag sends, so the ink asks nothing here.
-> quayle_give

=== quayle_give ===
Narrator: You hold out the slides. #quest:ded_l_quayle
{ pq_ded_l_quayle_refused != "":
    -> quayle_quest_refused
}
{ pq_ded_l_quayle_revealed:
    -> quayle_reveal
}
Prof. Harriet Quayle: Thank you. That saves me a fraught five minutes at the lectern.
// The gate tip (pq_ded_l_quayle_tool): a lead to check, not a verdict. Gwen is a witness, never one of the five suspects, so it holds in every deal.
Prof. Harriet Quayle: Watch the foyer desk. Gwen sees who goes down the vestry corridor, and she talks if you ask nicely.
-> hub.topics

=== quayle_quest_refused ===
{
- pq_ded_l_quayle_refused == "steps":
    Prof. Harriet Quayle: Still locked. It's the helpdesk reset that beats me. Come back when it's done.
- pq_ded_l_quayle_refused == "item not held":
    Prof. Harriet Quayle: Where are the slides? Come back when you have them.
- pq_ded_l_quayle_refused == "kept":
    Prof. Harriet Quayle: Hang on to them, then. I'll want them before I'm due at the lectern.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
=== quayle_reveal ===
// Topic mode: the relic hand-in has already said thank you, and there are no slides.
{ lodge_topic_mode:
    Prof. Harriet Quayle: Well. Now we can begin.
    Prof. Harriet Quayle: The tide bell has rung. I read the rite below, and Father Dagon wakes to my voice.
- else:
    Prof. Harriet Quayle: Thank you. The words of the rite are on those slides. The circle has waited a year for them.
    Prof. Harriet Quayle: The tide bell has rung. I read them aloud below tonight, and Father Dagon wakes to my voice.
}
Prof. Harriet Quayle: Don't follow me down.
Narrator: She walks to the vestry. #set_global:pq_ded_l_quayle_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== quayle_reveal_replay ===
{ pq_ded_l_quayle_seen:
    -> END
}
-> quayle_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

=== quayle_leave ===
Prof. Harriet Quayle: Mind the third stair on your way out. It creaks like a committee. #exit_conversation
-> hub.topics

// ---- Topic mode (lodge clue slices 1-3): the new hub. Six choices at most, the same shape for all five members:
// small talk (one at a time), Ask about, the relic (ask, then hand in), the story mark, show-me, leave.
// Every knot here returns -> hub.topics, which diverts back to this hub while lodge_topic_mode is on.
=== quayle_hub_t ===
* {not quayle_lecture_heard and not ded_l_quayle_cold and not quayle_went_cold} [How was the lecture? #kind:ask] -> quayle_talk_lecture
* {not quayle_society_heard and quayle_lecture_heard and not ded_l_quayle_cold and not quayle_went_cold} [How long have you been chair? #kind:ask] -> quayle_talk_society
* {not quayle_sea_heard and quayle_lecture_heard and quayle_society_heard and not ded_l_quayle_cold and not quayle_went_cold} [Why does a learned society meet by the sea? #kind:ask] -> quayle_talk_sea
* {not quayle_bag and quayle_lecture_heard and quayle_society_heard and quayle_sea_heard and not ded_l_quayle_cold and not quayle_went_cold} [What's in the handbag? #kind:ask] -> quayle_bag
+ {not quayle_done() and not ded_l_quayle_cold and not quayle_went_cold} [Ask about... #kind:ask #ask_about] -> quayle_ask_t
+ {not quayle_done() and pq_ded_l_quayle_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> quayle_relic_ask
+ {not quayle_done() and pq_ded_l_quayle_wants != "" and not pq_ded_l_quayle_handed} [I've found what you asked for. #kind:show] -> quayle_relic_give
+ {not quayle_done() and not quayle_mark_heard} [{tc_mark_ded_l_quayle: Someone had your password reset over the phone.|About something you found} #kind:show #needs:tc_mark_ded_l_quayle] -> quayle_mark
+ {not quayle_done() and not quayle_show_won and not tc_open_ded_l_quayle and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_show_refused} [What's in your cuff pocket? #kind:ask] -> quayle_show
+ [I'll let you get back to your book. #kind:leave] -> quayle_leave

// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== quayle_ask_t ===
Prof. Harriet Quayle: Who did you have in mind?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_quayle_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== quayle_relic_ask ===
{ quayle_done(): -> hub }
{ pq_ded_l_quayle_wants == "":
    Prof. Harriet Quayle: Let me think. #quest_ask:ded_l_quayle
}
{ pq_ded_l_quayle_wants == "" and pq_ded_l_quayle_refused != "":
    { pq_ded_l_quayle_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Prof. Harriet Quayle: Nothing comes to mind just now. Ask me later.
    }
    -> hub.topics
}
-> quayle_relic_want ->
-> hub.topics

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== quayle_relic_want ===
{
- pq_ded_l_quayle_wants == "key_bells":
    Prof. Harriet Quayle: If you come across the hand bell from the Saltings chapel, bring it to me. I've wanted a proper look at it for years.
- pq_ded_l_quayle_wants == "key_towns":
    Prof. Harriet Quayle: There's a hand-drawn parish map of Old Ravensey in our collection. Find it for me and I'll owe you a sherry.
- pq_ded_l_quayle_wants == "int_diving":
    Prof. Harriet Quayle: We have the faceplate of a brass diving helmet somewhere. I'd like it for my talk next month, if you find it.
- pq_ded_l_quayle_wants == "int_songs":
    Prof. Harriet Quayle: If you find the lodge's old concertina, bring it to me. I'd like to hear those songs played properly.
- pq_ded_l_quayle_wants == "int_finds":
    Prof. Harriet Quayle: Somewhere here is a clay jar handle with a museum tag on it. Bring it to me if you see it. I suspect the tag is wrong.
- pq_ded_l_quayle_wants == "int_bottles":
    Prof. Harriet Quayle: There's a three-master in a green bottle about the place. Bring it to me if you see it. My grandfather built them.
- pq_ded_l_quayle_wants == "int_lighthouses":
    Prof. Harriet Quayle: The lodge has an album of photographs from the old lighthouses. Find it for me, would you? Nobody's opened it in years.
- pq_ded_l_quayle_wants == "int_charts":
    Prof. Harriet Quayle: There's a chart of the bay from 1801 in this building. If you find it, I'd very much like to see it.
- else:
    Prof. Harriet Quayle: There's something in the collection I'd like, but I can't think what it's called. Ask me later.
}
->->

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== quayle_relic_give ===
{ quayle_done(): -> hub }
{ pq_ded_l_quayle_handed:
    Prof. Harriet Quayle: You've already brought it. Thank you again.
    -> hub.topics
}
Narrator: You go to hand it over. #quest:ded_l_quayle
{ pq_ded_l_quayle_refused != "":
    -> quayle_relic_refused
}
{
- pq_ded_l_quayle_wants == "key_bells":
    Prof. Harriet Quayle: The Saltings bell. Thank you. It's heavier than I'd imagined.
- pq_ded_l_quayle_wants == "key_towns":
    Prof. Harriet Quayle: Old Ravensey! Thank you. I owe you that sherry.
- pq_ded_l_quayle_wants == "int_diving":
    Prof. Harriet Quayle: The faceplate. Thank you. That should keep my audience awake.
- pq_ded_l_quayle_wants == "int_songs":
    Prof. Harriet Quayle: Oh, the concertina. Thank you, that's my evening sorted.
- pq_ded_l_quayle_wants == "int_finds":
    Prof. Harriet Quayle: The jar handle, thank you. And yes, the tag is wrong.
- pq_ded_l_quayle_wants == "int_bottles":
    Prof. Harriet Quayle: Look at that rigging. My grandfather would have approved. Thank you.
- pq_ded_l_quayle_wants == "int_lighthouses":
    Prof. Harriet Quayle: The lighthouse album. Thank you. I'll find a quiet corner for this.
- pq_ded_l_quayle_wants == "int_charts":
    Prof. Harriet Quayle: The 1801 chart. Thank you. Foxed at the corners, but every sounding is there.
- else:
    Prof. Harriet Quayle: Thank you. That's just what I wanted.
}
// Her gift is a spoken tip (no item): a place to look, never a verdict.
Prof. Harriet Quayle: One thing in return. The vestry door has a card reader, and it keeps a list of every card that goes through.
{ pq_ded_l_quayle_revealed:
    -> quayle_reveal
}
-> hub.topics

=== quayle_relic_refused ===
{
- pq_ded_l_quayle_refused == "item not held":
    Prof. Harriet Quayle: You don't seem to have it with you.
    -> quayle_relic_want ->
- pq_ded_l_quayle_refused == "kept":
    Prof. Harriet Quayle: Hang on to it, then. There's no hurry.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: the phone password reset the player found. Same lines for both roles; the lesson in plain words.
=== quayle_mark ===
~ quayle_mark_heard = true
Prof. Harriet Quayle: Did they indeed. Siobhan only asks for my staff number and my manager's name, and both are in the annual report.
Prof. Harriet Quayle: So anyone could ring up as me. She ought to ring me back on the number she has on file.
-> hub.topics

=== caught_bag ===
// Caught picking the handbag in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_quayle_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ quayle_done(): -> hub }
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
    Prof. Harriet Quayle: I'll tell you what I've noticed, within reason. I dislike talking behind people's backs.
    Prof. Harriet Quayle: So I may stop at the first name, and I'll be less willing with each one after. If I do stop, the person you asked about will hear of it.
}
Prof. Harriet Quayle: Which of them?
+ [Never mind. #kind:say] -> hub.topics
* {not quayle_asked_menon and menon_leads_left() > 0} [Ravi Menon. #kind:ask] -> quayle_ask_menon
* {not quayle_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya. #kind:ask] -> quayle_ask_oduya
* {not quayle_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona. #kind:ask] -> quayle_ask_wrona
* {not quayle_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves. #kind:ask] -> quayle_ask_hargreaves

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
{ menon_lead_laptop_open():
    ~ k -= 1
    { k == 0:
        -> quayle_says_menon_laptop ->
        -> quayle_ask_after
    }
}
-> quayle_says_menon_notice ->
-> quayle_ask_after

=== quayle_says_menon_keys ===
Prof. Harriet Quayle: Ravi keeps a ring of keys in his laptop bag. I heard them jangle when he sat down. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== quayle_says_menon_laptop ===
Prof. Harriet Quayle: Ravi records every lecture on the AV laptop, for the Athenaeum's archive. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== quayle_says_menon_notice ===
Prof. Harriet Quayle: Ravi keeps a printed copy of a committee message in his flight case. I saw it when he came to set up my microphone. #grant_fact:lodge_lead_menon_notice
~ se_intel_lodge_lead_menon_notice = true
->->

=== quayle_ask_fail_menon ===
~ quayle_ask_shut = true
~ ded_l_menon_heard = true
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight. #set_global:ded_l_menon_heard:true #delivery: cool, final
Narrator: Harriet has decided she's said enough. Ravi will hear that you were asking. #exit_conversation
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
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight. #set_global:ded_l_oduya_heard:true #delivery: cool, final
Narrator: Harriet has decided she's said enough. Delphine will hear that you were asking. #exit_conversation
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
Prof. Harriet Quayle: Tomasz has a spare thermos in his duffel. I saw it when he went looking for his pipe. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== quayle_says_wrona_bench ===
Prof. Harriet Quayle: I passed Tomasz on my way to the bar. He was out on the terrace bench again. #grant_fact:lodge_lead_wrona_bench
~ se_intel_lodge_lead_wrona_bench = true
->->

=== quayle_ask_fail_wrona ===
~ quayle_ask_shut = true
~ ded_l_wrona_heard = true
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight. #set_global:ded_l_wrona_heard:true #delivery: cool, final
Narrator: Harriet has decided she's said enough. Tomasz will hear that you were asking. #exit_conversation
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
Prof. Harriet Quayle: That's enough about the others. No more gossip tonight. #set_global:ded_l_hargreaves_heard:true #delivery: cool, final
Narrator: Harriet has decided she's said enough. Mei Lin will hear that you were asking. #exit_conversation
-> hub.topics

=== quayle_ask_after ===
{ quayle_ask_count == 1:
    Prof. Harriet Quayle: That's one.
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

=== function menon_lead_notice_open() ===
~ return not se_intel_lodge_lead_menon_notice and not se_intel_lodge_menon_m

=== function menon_leads_left() ===
~ temp n = 0
{ pq_ded_l_menon_wronged or pq_ded_l_menon_beaten:
    ~ return 0
}
{ menon_lead_keys_open():
    ~ n += 1
}
{ menon_lead_laptop_open():
    ~ n += 1
}
{ menon_lead_notice_open():
    ~ n += 1
}
~ return n

=== function oduya_lead_sleeve_open() ===
~ return not se_intel_lodge_lead_oduya_sleeve and not se_intel_lodge_oduya_have_1

=== function oduya_lead_phone_open() ===
~ return not se_intel_lodge_lead_oduya_phone and (not se_intel_lodge_oduya_where or not se_intel_lodge_oduya_have_1)

=== function oduya_leads_left() ===
~ temp n = 0
{ pq_ded_l_oduya_wronged or pq_ded_l_oduya_beaten:
    ~ return 0
}
{ oduya_lead_sleeve_open():
    ~ n += 1
}
{ oduya_lead_phone_open():
    ~ n += 1
}
~ return n

=== function wrona_lead_duffel_open() ===
~ return not se_intel_lodge_lead_wrona_duffel and not se_intel_lodge_wrona_m

=== function wrona_lead_bench_open() ===
~ return not se_intel_lodge_lead_wrona_bench and not se_intel_lodge_wrona_have_2

=== function wrona_leads_left() ===
~ temp n = 0
{ pq_ded_l_wrona_wronged or pq_ded_l_wrona_beaten:
    ~ return 0
}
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
{ pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_beaten:
    ~ return 0
}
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
~ return ded_l_quayle_caught_n > quayle_thaw_caught_n and not (ded_l_quayle_show_refused or ded_l_quayle_gossip_refused or quayle_trick_done or ded_l_quayle_cascade_heard)

=== function quayle_done() ===
// A public act has happened: the quest hand-in revealed them, or they were accused (beaten/wronged).
~ return pq_ded_l_quayle_revealed or pq_ded_l_quayle_beaten or pq_ded_l_quayle_wronged
