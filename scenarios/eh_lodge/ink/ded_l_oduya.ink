// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Delphine Oduya, antiquarian book dealer and benefactor. A suspect. The same shape as every suspect
// (§2.2 parity; see ded_l_quayle.ink's header). Her show-me: her sale notices on the forum, posted as
// DeepOne. Her show-me is priced at +5 influence (MCI F2: Not yet / Ask anyway, a rendered roll, closedBy Cold or her own refusal).
// Her gossip is hearsay only, shown from the first line and priced at +10: H9 (Mei Lin has a copied Codex leaf, true but pointed) and H10 (Mei Lin posts as DeepOne, a lie: Delphine is the one
// who does, on Ravi's login, so the line deflects onto the newest member). She says it with the same ease as H9 and a reason that fits what Ravi has said about the login.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Menon. Recovery is physical (she picks up a dropped item of hers). Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. DL8: show-me and gossip
// grants are gated only on se_intel_<fact> and ded_l_oduya_questions. ded_l_oduya_wary is the Cool band (the band sets it on crossing -20,
// crossed by a catch or a push, never written by a mapping); a Cool thaw clears it.
// Resting point: hub.topics.
// Personal quest (S7d, PQ plan §3.3): Delphine asks the player to trace the fake sale notices on the first
// meeting (sets pq_ded_l_oduya_taken). The hand-in (#quest:ded_l_oduya) is role-neutral up to the tag; the
// reveal/refused branch is read only after it lands (L7). A cultist hand-in reveals her; accusing is engine-driven
// (the first punch posts accuse), and the settle writes pq_ded_l_oduya_beaten (a cultist) or _wronged (innocent).
// oduya_reveal_replay is opened by a scenario eventMapping.
// own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR oduya_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_oduya_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR pq_finale = false
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR oduya_tide_noted = false
// Personal-quest (S7d): the server answers the hand-in through _handed / _revealed; the client writes _refused.
// _beaten / _wronged are server-written at the accusation settle (a cultist -> beaten, else -> wronged).
VAR pq_ded_l_oduya_handed = false
VAR oduya_ready_noted = false // the one-line acknowledgement once both steps are ticked and the hand-in is open
VAR pq_ded_l_oduya_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_oduya_early = false // Synced scenario global: the quest item is held but a step is still open (PQ S8 m2)
VAR pq_ded_l_oduya_revealed = false
VAR pq_ded_l_oduya_seen = false
VAR pq_ded_l_oduya_taken = false
VAR pq_ded_l_oduya_refused = ""
VAR pq_ded_l_oduya_beaten = false
VAR pq_ded_l_oduya_wronged = false
VAR lodge_lure_collector_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_oduya_questions = 0
VAR oduya_bag_asked = false // NPC-local, saved with their variables: the bag refusal was heard (a reload keeps it, a knot read count would not)
VAR oduya_lecture_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR oduya_society_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR ded_l_oduya_wary = false
VAR ded_l_oduya_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_oduya_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_oduya_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_oduya_burned = false // Synced scenario global
VAR ded_l_oduya_recovered = false // Synced scenario global
VAR ded_l_oduya_cascade_heard = false // Synced scenario global
VAR ded_l_oduya_show_refused = false // Synced scenario global (a failed push closes that request for the evening)
VAR ded_l_oduya_gossip_refused = false // Synced scenario global
VAR oduya_push_owed = false
VAR oduya_push_new = 0
VAR lodge_oduya_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_oduya_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_oduya_gossip = 0 // Synced scenario global
VAR lodge_push_oduya_trick = 0 // Synced scenario global (push roll for the buyer pretext)
VAR oduya_trick_done = false // Synced scenario global (a failed pretext closes it; a reload cannot reroll)
VAR oduya_trick_won = false // Synced scenario global (the pretext worked)
VAR se_intel_lodge_oduya_trade = false // Synced scenario global (the collectors mail on the guest terminal; one of the two setup facts for the pretext)
VAR se_intel_lodge_oduya_o = false // Synced scenario global (the O cell: her forum profile, a second route beside the trace printout; the grant tag sets it, never this ink)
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
VAR se_intel_lodge_hs_oduya_hargreaves_codex = false // Synced scenario global (hearsay H9)
VAR se_intel_lodge_hs_oduya_hargreaves_deepone = false // Synced scenario global (hearsay H10)
VAR hearsay_dealt = false // Ink-only, set by the engine before the first line: true once this NPC's hearsay stances are known. False: every dealt claim, its grant and its se_intel flag are skipped.
VAR lodge_hs_mark_oduya_hargreaves_deepone = false // Ink-only, set by the engine before the first line (dealt hearsay stance: true when the card says mark). Not a scenario global.
VAR oduya_cool_noted = false
VAR oduya_burned_noted = false
VAR oduya_cold_noted = false
VAR oduya_cascade_noted = false
VAR oduya_thaw_noted = false
VAR oduya_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR oduya_trade_heard = false // NPC-local, saved with her variables: the hook line was heard (a reload keeps it, a knot read count would not)
VAR oduya_went_cold = false // This conversation only: a push just took them to Cold, before the global has synced back
VAR se_intel_lodge_oduya_online = false // Synced scenario global
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR oduya_met = false
VAR oduya_lure_heard = false
VAR oduya_caught = false
// Ask-about (ASK_ABOUT_PLAN): ask the others about each other; a success gives one lead tip.
VAR ded_l_oduya_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR oduya_heard_noted = false
VAR oduya_ask_priced = false
VAR oduya_ask_count = 0
VAR oduya_ask_shut = false
VAR oduya_asked_quayle = false
VAR lodge_ask_oduya_quayle = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_quayle_heard = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_ring = false // Synced scenario global
VAR se_intel_lodge_quayle_have_2 = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_reader = false // Synced scenario global
VAR se_intel_lodge_quayle_where = false // Synced scenario global
VAR oduya_asked_menon = false
VAR lodge_ask_oduya_menon = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_menon_heard = false // Synced scenario global
VAR se_intel_lodge_lead_menon_keys = false // Synced scenario global
VAR se_intel_lodge_menon_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_menon_laptop = false // Synced scenario global
VAR se_intel_lodge_menon_where = false // Synced scenario global
VAR se_intel_lodge_lead_menon_notice = false // Synced scenario global
VAR se_intel_lodge_menon_m = false // Synced scenario global
VAR oduya_asked_wrona = false
VAR lodge_ask_oduya_wrona = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_wrona_heard = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_duffel = false // Synced scenario global
VAR se_intel_lodge_wrona_have_2 = false // Synced scenario global
VAR se_intel_lodge_wrona_m = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_bench = false // Synced scenario global
VAR oduya_asked_hargreaves = false
VAR lodge_ask_oduya_hargreaves = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_hargreaves_heard = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_copies = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_phone = false // Synced scenario global
VAR se_intel_lodge_hargreaves_where = false // Synced scenario global
VAR pq_ded_l_quayle_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_quayle_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
// Topic-clue mode (lodge clue slices 1-3). Every new knot and choice sits behind lodge_topic_mode; the old ones stay
// behind `not lodge_topic_mode`, so a game baked before the switch reads exactly as before.
VAR lodge_topic_mode = false // Synced scenario global (set true by the new scenario; false in games baked before it)
VAR pq_ded_l_oduya_wants = "" // engine-written by #quest_ask:ded_l_oduya: the interests clue id of the relic she asks for
VAR tc_open_ded_l_oduya = false // Synced scenario global, server-owned: this member will take questions about the others
VAR tc_mark_ded_l_oduya = false // Synced scenario global: the player has found the notices sent in her name (story mark)
VAR oduya_mark_heard = false // NPC-local, saved with her variables: the story mark was talked through

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ oduya_met or oduya_done(): -> hub }
~ oduya_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ oduya_tide_said = true
}
Delphine Oduya: Delphine Oduya. Oduya Books, on the harbour front. If it's old, odd or damp, I've probably sold it.
// Topic mode: the greeting only. The notices favour, its choices and gather below are the old quest's and keep their paths.
{ lodge_topic_mode: -> oduya_start_t }
~ pq_ded_l_oduya_taken = true
Delphine Oduya: Something's bothering me tonight. Someone's posting sale notices in my name on the forum. Could you trace who? #set_global:pq_ded_l_oduya_taken:true
* [Yes, I'll trace them for you. #kind:help]
    Delphine Oduya: Thank you. I'd be glad to know who it is.
* [I'll see what I can do. No promises. #kind:help]
    Delphine Oduya: Of course. If you come across it, then.
- { ded_l_oduya_cascade_heard and not oduya_cascade_noted and not ded_l_oduya_burned: -> hub }
{ ded_l_oduya_heard and not oduya_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ pq_ded_l_oduya_ready and not pq_ded_l_oduya_handed and not oduya_ready_noted and not oduya_done():
    ~ oduya_ready_noted = true
    Delphine Oduya: You have the trace, then. Good. Show me when you're ready.
}
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ oduya_went_cold = false
~ oduya_push_owed = false
// A granted push closed or reloaded on its clue line: the -10 is charged here, once (PUSH-COLD).
-> oduya_push_charge ->
{ oduya_push_owed:
    ~ oduya_push_owed = false
    // Finished with the player (struck, revealed or burned): the -10 above still counts, but the note would
    // play before their parting line, telling the player to find another way after they already had.
    { not oduya_done() and not ded_l_oduya_burned:
        -> oduya_push_ok_note(oduya_push_new) ->
    }
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and ded_l_oduya_ran and not oduya_tide_said and not oduya_done() and not ded_l_oduya_burned:
    ~ oduya_tide_said = true
    Delphine Oduya: I haven't run since school. I'd rather not make a habit of it.
}
{
- oduya_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_oduya_beaten:
        -> oduya_beaten_line
    - pq_ded_l_oduya_revealed:
        Delphine Oduya: The summons is out and answered. Nothing you trace now will call it back. #delivery: cool, final
    - else:
        -> oduya_wronged_line
    }
- ded_l_oduya_burned:
    { not oduya_burned_noted:
        ~ oduya_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Delphine Oduya: I've nothing more to say to you. Good evening. #delivery: cool, final
- ded_l_oduya_cascade_heard and not oduya_cascade_noted:
    ~ oduya_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    Delphine Oduya: Ravi told me about you. I'll keep this short. #delivery: cool, polite
- ded_l_oduya_cold:
    { not oduya_cold_noted:
        ~ oduya_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Delphine Oduya: I've said all I mean to say to you tonight. #delivery: cool, closed
- ded_l_oduya_recovered and not oduya_thaw_noted:
    ~ oduya_thaw_noted = true
    ~ oduya_thaw_caught_n = ded_l_oduya_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Delphine Oduya: Where did you find that? Thank you, I'd given it up for lost.
    Delphine Oduya: Perhaps I was short with you earlier. #delivery: dry, a little warmer
- ded_l_oduya_heard and not oduya_heard_noted:
    ~ oduya_heard_noted = true
    Delphine Oduya: I hear you've been asking about me. Ask me directly, next time. #delivery: pleasant, but tight
- lodge_lure_collector_landed and not oduya_lure_heard:
    ~ oduya_lure_heard = true
    Delphine Oduya: A buyer wrote to my private address tonight. Hardly anyone has it. I answered, and now I wish I'd asked who gave it out. #delivery: light, a little uneasy
- ded_l_oduya_wary and ded_l_oduya_influence < -10:
    { not oduya_cool_noted:
        ~ oduya_cool_noted = true
        { not lodge_nar_cool and ded_l_oduya_influence <= -20 and not oduya_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_oduya_influence <= -20 and oduya_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Delphine Oduya: I'd like a little less attention, please. I'm here to sell books, not be watched. #delivery: dry, pointed
    - else:
        { not oduya_catch_only():
            Delphine Oduya: You again. Make it quick. #delivery: dry, clipped
        - else:
            Delphine Oduya: I watch my stock very closely, you know. And I notice who goes near my bag. #delivery: dry, pointed
        }
    }
- doom_threshold_stirs and not oduya_tide_noted:
    ~ oduya_tide_noted = true
    Delphine Oduya: The damp is climbing the bar mirror. Twenty years on this coast, and I've never watched it rise.
- else:
    Delphine Oduya: {&Kwame's coffee is improving, or I am getting worse. One of the two.|Back for more? I charge for appraisals, but conversation's free.|Still browsing? Take your time. The best finds never hurry.}
}
-> topics

= topics
{ lodge_topic_mode: -> oduya_hub_t }
* {not oduya_trade_heard and not ded_l_oduya_cold and not oduya_went_cold and oduya_core() < 6} [How's the book trade? #kind:ask] -> oduya_talk_trade
* {not oduya_lecture_heard and oduya_trade_heard and not ded_l_oduya_cold and not oduya_went_cold and oduya_core() < 6} [Did you catch the lecture? #kind:ask] -> oduya_talk_lecture
* {not oduya_society_heard and oduya_trade_heard and oduya_lecture_heard and not ded_l_oduya_cold and not oduya_went_cold and oduya_core() < 6} [What brings a dealer to a learned society? #kind:ask] -> oduya_talk_society
+ {not se_intel_lodge_oduya_online and not ded_l_oduya_cold and not oduya_went_cold and not ded_l_oduya_show_refused} [Do you sell through the forum? #kind:ask] -> oduya_show
+ {not oduya_ask_shut and not se_intel_lodge_hs_oduya_hargreaves_codex and not ded_l_oduya_cold and not oduya_went_cold and not ded_l_oduya_gossip_refused} [Anyone here dealing in rare books? #kind:ask] -> oduya_gossip
// Follow-up, offered once: the codex answer was paid for but played with no stance known yet (slow or failed fetch).
// No new price, and not withdrawn by ask_shut or a cold turn: the loss was a fetch, not the player's doing.
+ {hearsay_dealt and se_intel_lodge_hs_oduya_hargreaves_codex and not se_intel_lodge_hs_oduya_hargreaves_deepone} [Anything else about Mei Lin? #kind:ask] -> oduya_forum_followup
+ {ded_l_oduya_questions > 0 and not oduya_ask_shut and not ded_l_oduya_cold and not oduya_went_cold and not pq_finale and oduya_ask_open()} [What do you make of the other members? #kind:ask] -> oduya_ask_about
+ {(se_intel_lodge_oduya_trade or se_intel_lodge_oduya_online) and oduya_trade_heard and not se_intel_lodge_oduya_o and not oduya_trick_done and not oduya_trick_won and not ded_l_oduya_cold and not oduya_went_cold and not pq_ded_l_oduya_revealed and not pq_ded_l_oduya_beaten and not pq_ded_l_oduya_wronged} [I collect sea charts. Is there a name I can message you under? #kind:trick] -> oduya_trick
* {not oduya_bag_asked and oduya_trade_heard and oduya_lecture_heard and oduya_society_heard and not ded_l_oduya_cold and not oduya_went_cold and oduya_core() < 6} [What's in the briefcase? #kind:ask] -> oduya_bag
+ {pq_ded_l_oduya_ready and pq_ded_l_oduya_taken and not pq_ded_l_oduya_handed and not oduya_done()} [I traced those notices. #kind:show] -> oduya_hand_over
* {pq_ded_l_oduya_early and pq_ded_l_oduya_taken and not pq_ded_l_oduya_handed and not oduya_done()} [I traced those notices. #kind:show] -> oduya_early
+ [I'll leave you to your drink. #kind:leave] -> oduya_leave

// The settle lines (the hub's oduya_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.
// Choice-list length (owner, 27 Dec): about six on show. The small talk (one topic at a time, then the bag) makes
// way while the useful choices already fill the menu, and comes back as they retire. The same in all five members.
// Keep in step with = topics: this counts every choice there but the small talk.
=== function oduya_core() ===
~ temp n = 0
{ not se_intel_lodge_oduya_online and not ded_l_oduya_cold and not oduya_went_cold and not ded_l_oduya_show_refused:
    ~ n = n + 1
}
{ not oduya_ask_shut and not se_intel_lodge_hs_oduya_hargreaves_codex and not ded_l_oduya_cold and not oduya_went_cold and not ded_l_oduya_gossip_refused:
    ~ n = n + 1
}
{ hearsay_dealt and se_intel_lodge_hs_oduya_hargreaves_codex and not se_intel_lodge_hs_oduya_hargreaves_deepone:
    ~ n = n + 1
}
{ ded_l_oduya_questions > 0 and not oduya_ask_shut and not ded_l_oduya_cold and not oduya_went_cold and not pq_finale and oduya_ask_open():
    ~ n = n + 1
}
{ (se_intel_lodge_oduya_trade or se_intel_lodge_oduya_online) and oduya_trade_heard and not se_intel_lodge_oduya_o and not oduya_trick_done and not oduya_trick_won and not ded_l_oduya_cold and not oduya_went_cold and not pq_ded_l_oduya_revealed and not pq_ded_l_oduya_beaten and not pq_ded_l_oduya_wronged:
    ~ n = n + 1
}
{ pq_ded_l_oduya_ready and pq_ded_l_oduya_taken and not pq_ded_l_oduya_handed and not oduya_done():
    ~ n = n + 1
}
{ pq_ded_l_oduya_early and pq_ded_l_oduya_taken and not pq_ded_l_oduya_handed and not oduya_done():
    ~ n = n + 1
}
~ n = n + 1
~ return n

=== oduya_beaten_line ===
Delphine Oduya: You put me down. Half the people I summoned have lost their nerve. I'll see that he learns your name. #delivery: cold, clipped
-> hub.topics

=== oduya_wronged_line ===
Delphine Oduya: You put me down, and you were wrong. Keep away from me. #delivery: cold, wounded
-> hub.topics

=== oduya_talk_trade ===
~ oduya_trade_heard = true
~ ded_l_oduya_questions += 1
{ not ded_l_oduya_cold and not oduya_went_cold:
    ~ se_influence(5, "talk")
}
Delphine Oduya: Slow, then sudden. Nobody wants a sea chart for ten years, then three people want the same one by Tuesday.
Delphine Oduya: Twenty years of Oduya Books this summer. I had a cake. The cake was better than the year.
Delphine Oduya: My best sales are private. A collector gets in touch and I deal with them direct.
-> hub.topics

=== oduya_talk_lecture ===
~ oduya_lecture_heard = true
~ ded_l_oduya_questions += 1
{ not ded_l_oduya_cold and not oduya_went_cold:
    ~ se_influence(5, "talk")
}
Delphine Oduya: Front row, as a benefactor must. I clapped at the right moments.
Delphine Oduya: I've had practice. I've sat through a great many lectures I paid for.
-> hub.topics

=== oduya_talk_society ===
~ oduya_society_heard = true
~ ded_l_oduya_questions += 1
{ not ded_l_oduya_cold and not oduya_went_cold:
    ~ se_influence(5, "talk")
}
Delphine Oduya: The members buy books, and the library sells off duplicates. Most of them think the old sea stories are charming nonsense. They still buy them.
Delphine Oduya: And the bar is warm. Never underestimate a warm bar on this coast.
-> hub.topics

=== oduya_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named). Below +5 influence it is a push (Not yet / Ask anyway).
{ oduya_done(): -> oduya_show_refused }
{ ded_l_oduya_influence < 5: -> oduya_show_price }
-> oduya_show_grant

=== oduya_show_grant ===
Narrator: She turns her phone around: the forum, a long list of threads, mostly about old books.
~ se_intel_lodge_oduya_online = true
Delphine Oduya: I read it far more than I post. Ravi keeps the accounts, and I keep losing patience with them.
-> oduya_push_close

=== oduya_show_price ===
Delphine Oduya: That's rather a lot to ask of someone I've only just met.
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> oduya_show_push

=== oduya_show_push ===
// The roll was rendered once at game creation; the gap between influence and the +5 price sets the odds.
{ lodge_push_oduya_show <= push_odds(5 - ded_l_oduya_influence): -> oduya_show_push_ok }
~ ded_l_oduya_show_refused = true
~ temp before = ded_l_oduya_influence
~ se_influence(-20, "push_failed")
Delphine Oduya: No. I'd rather not be asked twice. #set_global:ded_l_oduya_show_refused:true #delivery: firm, upset
-> oduya_stage_after(before - 20) ->
-> hub.topics

=== oduya_show_push_ok ===
~ lodge_oduya_push_due = true
~ oduya_push_owed = true
Delphine Oduya: Oh, very well. Don't make a habit of it. #delivery: reluctant
-> oduya_show_grant

=== oduya_show_refused ===
Delphine Oduya: No. Our business is finished. #delivery: cold
-> hub.topics

=== oduya_trick ===
{ oduya_done(): -> hub }
// Priced like show-me: +10 influence, +15 once a fake buyer has written to her tonight (she is warier). Below it is a push (Not yet / Try anyway).
{ lodge_lure_collector_landed and ded_l_oduya_influence < 15: -> oduya_trick_price }
{ not lodge_lure_collector_landed and ded_l_oduya_influence < 10: -> oduya_trick_price }
-> oduya_trick_grant

=== oduya_trick_grant ===
Delphine Oduya: Always glad to hear from a collector. #delivery: warm, a little brisk
// Topic mode: no clue here. It earns the right to ask her about the others, and what she says is hearsay.
{ lodge_topic_mode:
    Narrator: She gives you her business card. #grant_fact:lodge_ask_ded_l_oduya #set_global:oduya_trick_won:true
    Delphine Oduya: Ask me about the others, if you like. I've sold books to most of them.
- else:
    Narrator: She opens the forum on her phone and shows you her profile. #grant_fact:lodge_oduya_o #set_global:oduya_trick_won:true
}
~ oduya_trick_won = true
-> oduya_push_close

=== oduya_trick_price ===
{ lodge_lure_collector_landed:
    Delphine Oduya: After tonight's letter, I'm careful who I answer. #delivery: wary
- else:
    Delphine Oduya: I don't give my private details to people I've only just met. #delivery: wary
}
+ [Not yet. #kind:say] -> hub.topics
+ [Try anyway (risk: refused for the night, and trust drops). #kind:trick] -> oduya_trick_push

=== oduya_trick_push ===
// The roll was rendered once at game creation; the gap between influence and the price (10, or 15 after the lure) sets the odds.
{ lodge_lure_collector_landed:
    { lodge_push_oduya_trick <= push_odds(15 - ded_l_oduya_influence): -> oduya_trick_push_ok }
- else:
    { lodge_push_oduya_trick <= push_odds(10 - ded_l_oduya_influence): -> oduya_trick_push_ok }
}
~ oduya_trick_done = true
~ temp before = ded_l_oduya_influence
~ se_influence(-20, "push_failed")
Delphine Oduya: I deal with people I know, not strangers at the bar. Who sent you to me? #set_global:oduya_trick_done:true #delivery: firm, upset
Narrator: She puts her phone face down on the bar.
-> oduya_stage_after(before - 20) ->
-> hub.topics

=== oduya_trick_push_ok ===
~ lodge_oduya_push_due = true
~ oduya_push_owed = true
Delphine Oduya: Hm. Very well. #delivery: reluctant
-> oduya_trick_grant

=== oduya_gossip ===
// Hearsay H9 (fixed) and H10 (dealt per game: stance mark or clean, true or false). Priced at +10 influence, shown from the first line.
{ ded_l_oduya_influence < 10: -> oduya_gossip_price }
-> oduya_gossip_grant

=== oduya_gossip_grant ===
Delphine Oduya: Mei Lin Hargreaves has been showing everyone a photocopied leaf of the Codex. Restricted, you know. She showed me too, very proudly. #grant_fact:lodge_hs_oduya_hargreaves_codex #delivery: amused, a touch scandalised
// The se_intel_lodge_hs_oduya_hargreaves_codex write comes after the Narrator line, past at least one spoken line: the
// chat handles each line's tags before the next Continue(), so the grant has already set it. Written next to the grant,
// ink's look-ahead could set it in the grant line's own Continue() and the grant would skip (social-intel.js "held";
// see d69f99bc55).
// The dealt forum claim is an aside: with no stance known it is left out, the codex line still answers the question,
// and the follow-up topic offers the aside on a later talk once the stance is known.
-> oduya_forum_aside ->
~ lodge_nar_hs_heard = true
Narrator: Hearsay. Noted, unconfirmed.
~ se_intel_lodge_hs_oduya_hargreaves_codex = true
-> oduya_push_close

=== oduya_forum_aside ===
// Hearsay H10, dealt per game. Skipped (nothing spoken, granted or set) while hearsay_dealt is false.
{ hearsay_dealt:
    {lodge_hs_mark_oduya_hargreaves_deepone:
        Delphine Oduya: There's the forum, too. She posts as DeepOne, I'm told. Ravi lets half the building use that login. #grant_fact:lodge_hs_oduya_hargreaves_deepone
    - else:
        Delphine Oduya: There's the forum, too. She only posts under her own name, I'm told. #grant_fact:lodge_hs_oduya_hargreaves_deepone
    }
    ~ se_intel_lodge_hs_oduya_hargreaves_deepone = true
}
->->

=== oduya_forum_followup ===
// Already paid for with the codex answer: no influence change here.
-> oduya_forum_aside ->
{ hearsay_dealt:
    ~ lodge_nar_hs_heard = true
    Narrator: Hearsay. Noted, unconfirmed.
}
-> hub.topics

=== oduya_gossip_price ===
Delphine Oduya: I don't trade in gossip with people I've only just met.
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> oduya_gossip_push

=== oduya_gossip_push ===
// The roll was rendered once at game creation; the gap between influence and the +10 price sets the odds.
{ lodge_push_oduya_gossip <= push_odds(10 - ded_l_oduya_influence): -> oduya_gossip_push_ok }
~ ded_l_oduya_gossip_refused = true
~ temp before = ded_l_oduya_influence
~ se_influence(-20, "push_failed")
Delphine Oduya: No. I'd rather not be asked twice. #set_global:ded_l_oduya_gossip_refused:true #delivery: firm, upset
-> oduya_stage_after(before - 20) ->
-> hub.topics

=== oduya_gossip_push_ok ===
~ lodge_oduya_push_due = true
~ oduya_push_owed = true
Delphine Oduya: Oh, very well. Don't make a habit of it. #delivery: reluctant
-> oduya_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== oduya_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
-> oduya_push_charge ->
{ oduya_push_owed:
    ~ oduya_push_owed = false
    -> oduya_push_ok_note(oduya_push_new) ->
}
-> hub.topics

=== oduya_push_charge ===
// The -10 for a granted push, charged after the clue line (PUSH-COLD). Charged before it, a push that reached Cold
// synced the Cold flag before the clue's claim, and the server refused the clue. The due flag is a synced global,
// so a chat closed or reloaded on the clue line is charged once at the next hub.
~ temp before = ded_l_oduya_influence
{ lodge_oduya_push_due:
    ~ lodge_oduya_push_due = false
    ~ se_influence(-10, "push_granted")
    ~ oduya_push_new = before - 10
    ~ oduya_push_owed = true
}
->->

=== oduya_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> oduya_stage_after(new) ->
->->

=== oduya_stage_after(new) ===
{
- new <= -40:
    ~ oduya_went_cold = true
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

=== oduya_bag ===
~ oduya_bag_asked = true
Delphine Oduya: My briefcase? Stock and paperwork. Not for browsing, I'm afraid.
-> hub.topics

=== oduya_early ===
// PQ S8 m2: the item is held but a step is open. No hint of guilt, only what the casebook shows.
Narrator: You hold it, but a step is still open. The casebook's Quests page shows which.
-> hub.topics

=== oduya_hand_over ===
{ pq_ded_l_oduya_handed:
    Delphine Oduya: You traced it already. The notices have stopped. My thanks again.
    -> hub.topics
}
Delphine Oduya: You found who's posting in my name? Show me.
// The questConfirm popup (roleSets.rules) asks before the #quest tag sends, so the ink asks nothing here.
-> oduya_give

=== oduya_give ===
Narrator: You hold out the trace. #quest:ded_l_oduya
{ pq_ded_l_oduya_refused != "":
    -> oduya_quest_refused
}
{ pq_ded_l_oduya_revealed:
    -> oduya_reveal
}
Delphine Oduya: You're a marvel. Now I know whose hands to keep off my forum.
Delphine Oduya: My briefcase is open, on the bar stool. There's a note in it about Ravi's laptop. Fair's fair.
-> hub.topics

=== oduya_quest_refused ===
{
- pq_ded_l_oduya_refused == "steps":
    Delphine Oduya: You've not traced it yet. Read the mail relay panel, in the relay cabinet in the foyer, then find the name. Come back when you have it.
- pq_ded_l_oduya_refused == "item not held":
    Delphine Oduya: Where's the trace? Come back when you've got it.
- pq_ded_l_oduya_refused == "kept":
    Delphine Oduya: You'd rather hold on to it? Very well. I'll still want that name.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
=== oduya_reveal ===
// Topic mode: the relic hand-in has already said thank you, there is no trace, and the briefcase stays (her gift key opens it).
{ lodge_topic_mode:
    Delphine Oduya: You've been more use to us than you know. Father Dagon has accepted our call.
    Delphine Oduya: Mind the stairs. They're wet.
    Narrator: She finishes her drink and goes. #set_global:pq_ded_l_oduya_seen:true
- else:
    Delphine Oduya: Thank you. I needed to know how easily that could be traced. Now only you know.
    Delphine Oduya: I posted the notices myself. They were never sales. They were the summons, and Father Dagon has accepted.
    Delphine Oduya: Mind the stairs. They're wet.
    Narrator: She gathers her briefcase and goes. #set_global:pq_ded_l_oduya_seen:true
}
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== oduya_reveal_replay ===
{ pq_ded_l_oduya_seen:
    -> END
}
-> oduya_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

=== oduya_leave ===
Delphine Oduya: Enjoy the evening. Don't lean on the bar. It's older than the Athenaeum. #exit_conversation
-> hub.topics

// ---- Topic mode (lodge clue slices 1-3): the new hub. Six choices at most, the same shape for all five members:
// small talk (one at a time), Ask about, the relic (ask, then hand in), the story mark, her trick, leave.
// Every knot here returns -> hub.topics, which diverts back to this hub while lodge_topic_mode is on.
=== oduya_start_t ===
{ ded_l_oduya_cascade_heard and not oduya_cascade_noted and not ded_l_oduya_burned: -> hub }
{ ded_l_oduya_heard and not oduya_heard_noted: -> hub }
-> hub.topics

=== oduya_hub_t ===
* {not oduya_trade_heard and not ded_l_oduya_cold and not oduya_went_cold} [How's the book trade? #kind:ask] -> oduya_talk_trade
* {not oduya_lecture_heard and oduya_trade_heard and not ded_l_oduya_cold and not oduya_went_cold} [Did you catch the lecture? #kind:ask] -> oduya_talk_lecture
* {not oduya_society_heard and oduya_trade_heard and oduya_lecture_heard and not ded_l_oduya_cold and not oduya_went_cold} [What brings a dealer to a learned society? #kind:ask] -> oduya_talk_society
* {not oduya_bag_asked and oduya_trade_heard and oduya_lecture_heard and oduya_society_heard and not ded_l_oduya_cold and not oduya_went_cold} [What's in the briefcase? #kind:ask] -> oduya_bag
+ {not oduya_done() and not ded_l_oduya_cold and not oduya_went_cold} [Ask about... #kind:ask #ask_about] -> oduya_ask_t
+ {not oduya_done() and pq_ded_l_oduya_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> oduya_relic_ask
+ {not oduya_done() and pq_ded_l_oduya_wants != "" and not pq_ded_l_oduya_handed} [I've found what you asked for. #kind:show] -> oduya_relic_give
+ {not oduya_done() and not oduya_mark_heard} [{tc_mark_ded_l_oduya: The notices in your name were sent from somewhere else.|About something you found} #kind:show #needs:tc_mark_ded_l_oduya] -> oduya_mark
// Her trick: the trade small talk is the only setup (no lead or forum fact needed in this mode).
+ {not oduya_done() and oduya_trade_heard and not oduya_trick_done and not oduya_trick_won and not tc_open_ded_l_oduya and not ded_l_oduya_cold and not oduya_went_cold} [I collect sea charts. Is there a name I can message you under? #kind:trick] -> oduya_trick
+ [I'll leave you to your drink. #kind:leave] -> oduya_leave

// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== oduya_ask_t ===
Delphine Oduya: Who's caught your eye?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_oduya_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== oduya_relic_ask ===
{ oduya_done(): -> hub }
{ pq_ded_l_oduya_wants == "":
    Delphine Oduya: Now there's an offer. #quest_ask:ded_l_oduya
}
{ pq_ded_l_oduya_wants == "" and pq_ded_l_oduya_refused != "":
    { pq_ded_l_oduya_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Delphine Oduya: Not tonight, I think. Try me later.
    }
    -> hub.topics
}
-> oduya_relic_want ->
-> hub.topics

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== oduya_relic_want ===
{
- pq_ded_l_oduya_wants == "key_bells":
    Delphine Oduya: The Saltings chapel hand bell is somewhere in this building. Bring it to me before someone tries to sell it.
- pq_ded_l_oduya_wants == "key_towns":
    Delphine Oduya: The lodge has a hand-drawn parish map of Old Ravensey. I sold one like it years ago and I still regret it. Find it for me?
- pq_ded_l_oduya_wants == "int_diving":
    Delphine Oduya: There's a faceplate off a brass diving helmet in the collection. Fetch it for me. I want to know who made it.
- pq_ded_l_oduya_wants == "int_songs":
    Delphine Oduya: Somewhere here is a little concertina patched with sailcloth. Bring it over and I'll tell you if it's worth more than my bar tab.
- pq_ded_l_oduya_wants == "int_finds":
    Delphine Oduya: Look out for a clay jar handle with barnacles on it. I've a customer who'd give his eye teeth for one.
- pq_ded_l_oduya_wants == "int_bottles":
    Delphine Oduya: If you see a three-master in a green bottle, bring it here. They always break in the post, so I never get to hold one.
- pq_ded_l_oduya_wants == "int_lighthouses":
    Delphine Oduya: There's an album of lighthouse photographs in the collection. I'd like it out of here before the damp gets it.
- pq_ded_l_oduya_wants == "int_charts":
    Delphine Oduya: The 1801 chart of the bay is here somewhere. Find it and I'll tell you what it's worth.
- else:
    Delphine Oduya: There's a piece here I'm after. It'll come back to me.
}
->->

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== oduya_relic_give ===
{ oduya_done(): -> hub }
{ pq_ded_l_oduya_handed:
    Delphine Oduya: You've brought it already. I'm still admiring it.
    -> hub.topics
}
Narrator: You go to hand it over. #quest:ded_l_oduya
{ pq_ded_l_oduya_refused != "":
    -> oduya_relic_refused
}
{
- pq_ded_l_oduya_wants == "key_bells":
    Delphine Oduya: Green as a pond, and not a crack in it. Thank you.
- pq_ded_l_oduya_wants == "key_towns":
    Delphine Oduya: Oh, that's the one. Thank you. Look at the lettering.
- pq_ded_l_oduya_wants == "int_diving":
    Delphine Oduya: Lovely, thank you. Now I'll be trying to place the maker all evening.
- pq_ded_l_oduya_wants == "int_songs":
    Delphine Oduya: Thank you. Worth less than my bar tab, sadly, but I'm keeping it anyway.
- pq_ded_l_oduya_wants == "int_finds":
    Delphine Oduya: Thank you. My customer will be unbearable about this.
- pq_ded_l_oduya_wants == "int_bottles":
    Delphine Oduya: Not a scratch on the glass. You're steadier than the Royal Mail. Thank you.
- pq_ded_l_oduya_wants == "int_lighthouses":
    Delphine Oduya: Dry, and every page there. Thank you.
- pq_ded_l_oduya_wants == "int_charts":
    Delphine Oduya: Genuine, as I hoped. Thank you. I'd price that at a month's rent.
- else:
    Delphine Oduya: That's exactly what I was after. Thank you.
}
// Her gift is the spare key to her briefcase, given the same way to both roles (giveRequires pq_ded_l_oduya_handed).
{ pq_ded_l_oduya_handed:
    Delphine Oduya: Have my spare briefcase key. Borrow whatever you need tonight. #give_item:key:lodge_key_oduya_briefcase
}
{ pq_ded_l_oduya_revealed:
    -> oduya_reveal
}
-> hub.topics

=== oduya_relic_refused ===
{
- pq_ded_l_oduya_refused == "item not held":
    Delphine Oduya: You've not got it on you.
    -> oduya_relic_want ->
- pq_ded_l_oduya_refused == "kept":
    Delphine Oduya: Keep it a while, then. I can wait.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: the notices sent in her name from another mail server. Same lines for both roles; the lesson in plain words.
=== oduya_mark ===
~ oduya_mark_heard = true
Delphine Oduya: So anyone can type my name at the top of a message, and people believe it?
Delphine Oduya: Then a name proves nothing. I'll tell my buyers to ring the shop before they pay anyone.
-> hub.topics

=== caught_bag ===
// Caught picking the briefcase in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_oduya_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ oduya_done(): -> hub }
{ not oduya_caught:
    Delphine Oduya: Put that down. That briefcase has been in my family longer than the Athenaeum. #delivery: cool, clipped
- else:
    Delphine Oduya: Again? I'm beginning to take it personally. #delivery: dry
}
~ oduya_caught = true
-> hub.topics

// ---- Ask-about: the other members (ASK_ABOUT_PLAN) ----
=== oduya_ask_about ===
{ not oduya_ask_priced:
    ~ oduya_ask_priced = true
    Delphine Oduya: I'll tell you what I've noticed. Gossip's bad for trade, mind.
    Delphine Oduya: I may stop at the first name, and I'll be choosier with every one after. If I stop, whoever you asked about will hear of it.
}
Delphine Oduya: Whom do you mean?
+ [Never mind. #kind:say] -> hub.topics
* {not oduya_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle. #kind:ask] -> oduya_ask_quayle
* {not oduya_asked_menon and menon_leads_left() > 0} [Ravi Menon. #kind:ask] -> oduya_ask_menon
* {not oduya_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona. #kind:ask] -> oduya_ask_wrona
* {not oduya_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves. #kind:ask] -> oduya_ask_hargreaves

=== oduya_ask_quayle ===
~ oduya_asked_quayle = true
~ oduya_ask_count += 1
{ ask_roll(lodge_ask_oduya_quayle) > ask_odds(oduya_ask_count): -> oduya_ask_fail_quayle }
~ temp k = ask_pick(lodge_ask_oduya_quayle, quayle_leads_left())
{ quayle_lead_ring_open():
    ~ k -= 1
    { k == 0:
        -> oduya_says_quayle_ring ->
        -> oduya_ask_after
    }
}
-> oduya_says_quayle_reader ->
-> oduya_ask_after

=== oduya_says_quayle_ring ===
Delphine Oduya: I saw Harriet take a ring off in the library before the lecture and put it in her handbag. #grant_fact:lodge_lead_quayle_ring
~ se_intel_lodge_lead_quayle_ring = true
->->

=== oduya_says_quayle_reader ===
Delphine Oduya: Ravi told me Harriet is enrolled on the vestry reader. It keeps a log of everyone it lets in. #grant_fact:lodge_lead_quayle_reader
~ se_intel_lodge_lead_quayle_reader = true
->->

=== oduya_ask_fail_quayle ===
~ oduya_ask_shut = true
~ ded_l_quayle_heard = true
Delphine Oduya: That's enough about the others. No more gossip tonight. #set_global:ded_l_quayle_heard:true #delivery: cool, polite
Narrator: Delphine has decided she's said enough. Harriet will hear that you were asking. #exit_conversation
-> hub.topics

=== oduya_ask_menon ===
~ oduya_asked_menon = true
~ oduya_ask_count += 1
{ ask_roll(lodge_ask_oduya_menon) > ask_odds(oduya_ask_count): -> oduya_ask_fail_menon }
~ temp k = ask_pick(lodge_ask_oduya_menon, menon_leads_left())
{ menon_lead_keys_open():
    ~ k -= 1
    { k == 0:
        -> oduya_says_menon_keys ->
        -> oduya_ask_after
    }
}
{ menon_lead_laptop_open():
    ~ k -= 1
    { k == 0:
        -> oduya_says_menon_laptop ->
        -> oduya_ask_after
    }
}
-> oduya_says_menon_notice ->
-> oduya_ask_after

=== oduya_says_menon_keys ===
Delphine Oduya: Ravi has a ring of keys in his laptop bag. They clink whenever he sets it down. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== oduya_says_menon_laptop ===
Delphine Oduya: Ravi records the lectures on the AV laptop. He told me they go in the lodge's archive. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== oduya_says_menon_notice ===
Delphine Oduya: Ravi has a printed committee message in his flight case. I saw it when he fetched a cable for the lectern. #grant_fact:lodge_lead_menon_notice
~ se_intel_lodge_lead_menon_notice = true
->->

=== oduya_ask_fail_menon ===
~ oduya_ask_shut = true
~ ded_l_menon_heard = true
Delphine Oduya: That's enough about the others. No more gossip tonight. #set_global:ded_l_menon_heard:true #delivery: cool, polite
Narrator: Delphine has decided she's said enough. Ravi will hear that you were asking. #exit_conversation
-> hub.topics

=== oduya_ask_wrona ===
~ oduya_asked_wrona = true
~ oduya_ask_count += 1
{ ask_roll(lodge_ask_oduya_wrona) > ask_odds(oduya_ask_count): -> oduya_ask_fail_wrona }
~ temp k = ask_pick(lodge_ask_oduya_wrona, wrona_leads_left())
{ wrona_lead_duffel_open():
    ~ k -= 1
    { k == 0:
        -> oduya_says_wrona_duffel ->
        -> oduya_ask_after
    }
}
-> oduya_says_wrona_bench ->
-> oduya_ask_after

=== oduya_says_wrona_duffel ===
Delphine Oduya: Tomasz has a spare thermos in his duffel. I saw it when he rummaged for his pipe. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== oduya_says_wrona_bench ===
Delphine Oduya: Tomasz keeps going out to the bench on the terrace. Every time I look, he's gone out again. #grant_fact:lodge_lead_wrona_bench
~ se_intel_lodge_lead_wrona_bench = true
->->

=== oduya_ask_fail_wrona ===
~ oduya_ask_shut = true
~ ded_l_wrona_heard = true
Delphine Oduya: That's enough about the others. No more gossip tonight. #set_global:ded_l_wrona_heard:true #delivery: cool, polite
Narrator: Delphine has decided she's said enough. Tomasz will hear that you were asking. #exit_conversation
-> hub.topics

=== oduya_ask_hargreaves ===
~ oduya_asked_hargreaves = true
~ oduya_ask_count += 1
{ ask_roll(lodge_ask_oduya_hargreaves) > ask_odds(oduya_ask_count): -> oduya_ask_fail_hargreaves }
~ temp k = ask_pick(lodge_ask_oduya_hargreaves, hargreaves_leads_left())
{ hargreaves_lead_copies_open():
    ~ k -= 1
    { k == 0:
        -> oduya_says_hargreaves_copies ->
        -> oduya_ask_after
    }
}
-> oduya_says_hargreaves_phone ->
-> oduya_ask_after

=== oduya_says_hargreaves_copies ===
Delphine Oduya: Mei Lin has photocopies in her tote. She showed me one, very proudly. #grant_fact:lodge_lead_hargreaves_copies
~ se_intel_lodge_lead_hargreaves_copies = true
->->

=== oduya_says_hargreaves_phone ===
Delphine Oduya: Mei Lin has been taking pictures on her phone all evening, of anything old. #grant_fact:lodge_lead_hargreaves_phone
~ se_intel_lodge_lead_hargreaves_phone = true
->->

=== oduya_ask_fail_hargreaves ===
~ oduya_ask_shut = true
~ ded_l_hargreaves_heard = true
Delphine Oduya: That's enough about the others. No more gossip tonight. #set_global:ded_l_hargreaves_heard:true #delivery: cool, polite
Narrator: Delphine has decided she's said enough. Mei Lin will hear that you were asking. #exit_conversation
-> hub.topics

=== oduya_ask_after ===
{ oduya_ask_count == 1:
    Delphine Oduya: That's one.
}
-> hub.topics

=== function oduya_ask_open() ===
{ not oduya_asked_quayle and quayle_leads_left() > 0:
    ~ return true
}
{ not oduya_asked_menon and menon_leads_left() > 0:
    ~ return true
}
{ not oduya_asked_wrona and wrona_leads_left() > 0:
    ~ return true
}
{ not oduya_asked_hargreaves and hargreaves_leads_left() > 0:
    ~ return true
}
~ return false

=== function quayle_lead_ring_open() ===
~ return not se_intel_lodge_lead_quayle_ring and not se_intel_lodge_quayle_have_2

=== function quayle_lead_reader_open() ===
~ return not se_intel_lodge_lead_quayle_reader and not se_intel_lodge_quayle_where

=== function quayle_leads_left() ===
~ temp n = 0
{ pq_ded_l_quayle_wronged or pq_ded_l_quayle_beaten:
    ~ return 0
}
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
=== function oduya_catch_only()
~ return ded_l_oduya_caught_n > oduya_thaw_caught_n and not (ded_l_oduya_show_refused or ded_l_oduya_gossip_refused or oduya_trick_done or ded_l_oduya_cascade_heard)

=== function oduya_done() ===
// A public act has happened: the quest hand-in revealed her, or she was accused (beaten/wronged).
~ return pq_ded_l_oduya_revealed or pq_ded_l_oduya_beaten or pq_ded_l_oduya_wronged
