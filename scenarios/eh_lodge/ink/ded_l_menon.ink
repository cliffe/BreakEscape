// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Ravi Menon, volunteer webmaster and AV. A suspect. The same shape as every suspect (§2.2 parity; see
// ded_l_quayle.ink's header). His show-me: the forum admin page, signed in as DeepOne, priced at +5 influence (MCI F2: Not yet / Ask anyway, a rendered roll, closedBy Cold or his own refusal).
// His gossip is hearsay only, shown from the first line and priced at +10: H7 (Tomasz carries a flask, true) and H8 (Tomasz was at the vestry door, an honest mistake:
// Ravi saw a dark coat go down the corridor and took it for Tomasz's, which is why the debrief says he had it wrong). He states both flatly, the reason with the second.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Oduya. Recovery is physical (he picks up a dropped item of his). Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. Cell grants sit only on a true thing
// seen first-hand. DL8: show-me and gossip grants are gated only on se_intel_<fact> and
// ded_l_menon_questions. ded_l_menon_wary is the Cool band; a Cool thaw clears it.
// Resting point: hub.topics.
// Personal quest (S7d, PQ plan §3.3): Ravi asks for his stick on the first meeting (sets pq_ded_l_menon_taken).
// The hand-in (#quest:ded_l_menon) is role-neutral up to the tag; the reveal/refused branch is read only after
// it lands (L7). A cultist hand-in reveals him; accusing is engine-driven (the first punch posts accuse), and
// the settle writes pq_ded_l_menon_beaten (a cultist) or _wronged (innocent).
// P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing (Menon and Oduya their
// own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR menon_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_menon_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR pq_finale = false
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR menon_tide_noted = false
VAR menon_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
// Personal-quest (S7d): the server answers the hand-in through _handed / _revealed; the client writes _refused.
// _beaten / _wronged are server-written at the accusation settle (a cultist -> beaten, else -> wronged).
VAR pq_ded_l_menon_handed = false
VAR pq_ded_l_menon_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_menon_early = false // Synced scenario global: the quest item is held but a step is still open (PQ S8 m2)
VAR pq_ded_l_menon_revealed = false
VAR pq_ded_l_menon_seen = false
VAR pq_ded_l_menon_taken = false
VAR pq_ded_l_menon_refused = ""
VAR pq_ded_l_menon_beaten = false
VAR pq_ded_l_menon_wronged = false
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_menon_questions = 0
VAR menon_bag_asked = false // NPC-local, saved with their variables: the bag refusal was heard (a reload keeps it, a knot read count would not)
VAR menon_lecture_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR menon_site_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR menon_doors_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR ded_l_menon_wary = false
VAR ded_l_menon_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_menon_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_menon_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_menon_burned = false // Synced scenario global
VAR ded_l_menon_recovered = false // Synced scenario global
VAR ded_l_menon_cascade_heard = false // Synced scenario global
VAR ded_l_menon_show_refused = false // Synced scenario global (a failed push closes that request for the evening)
VAR ded_l_menon_gossip_refused = false // Synced scenario global
VAR menon_push_owed = false
VAR menon_push_new = 0
VAR lodge_menon_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_menon_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_menon_gossip = 0 // Synced scenario global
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
VAR se_intel_lodge_hs_menon_wrona_flask = false // Synced scenario global (hearsay H7)
VAR hearsay_dealt = false // Ink-only, set by the engine before the first line: true once this NPC's hearsay stances are known. False: every dealt claim, its grant and its se_intel flag are skipped.
VAR lodge_hs_mark_menon_wrona_flask = false // Ink-only, set by the engine before the first line (dealt hearsay stance: true when the card says mark). Not a scenario global.
VAR se_intel_lodge_hs_menon_wrona_vestry = false // Synced scenario global (hearsay H8)
VAR lodge_hs_mark_menon_wrona_vestry = false // Ink-only, set by the engine before the first line (dealt hearsay stance: true when the card says mark). Not a scenario global.
VAR menon_cool_noted = false
VAR menon_burned_noted = false
VAR menon_cold_noted = false
VAR menon_cascade_noted = false
VAR menon_thaw_noted = false
VAR menon_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR menon_went_cold = false // This conversation only: a push just took them to Cold, before the global has synced back
VAR se_intel_lodge_menon_online = false // Synced scenario global
VAR se_intel_lodge_wrona_have_2 = false // Synced scenario global
VAR se_intel_lodge_wrona_m = false // Synced scenario global
VAR menon_met = false
VAR lodge_menon_qpq = false // Synced scenario global (signature slice 2: his batteries came back while he was Friendly; a trigger sets it)
VAR menon_qpq_seen = false // Synced scenario global (the thanks greeting has been given)
VAR lodge_menon_warned_kwame = false // Synced scenario global (signature slice 9: Kwame rang the AV desk after a failed card trick; a trigger sets it)
VAR menon_kwame_noted = false
VAR se_intel_lodge_menon_b = false // Synced scenario global
VAR menon_lure_heard = false
VAR menon_caught = false
// Ask-about (ASK_ABOUT_PLAN): ask the others about each other; a success gives one lead tip.
VAR ded_l_menon_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR menon_heard_noted = false
VAR menon_ask_priced = false
VAR menon_ask_count = 0
VAR menon_ask_shut = false
VAR menon_asked_quayle = false
VAR lodge_ask_menon_quayle = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_quayle_heard = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_ring = false // Synced scenario global
VAR se_intel_lodge_quayle_have_2 = false // Synced scenario global
VAR se_intel_lodge_lead_quayle_reader = false // Synced scenario global
VAR se_intel_lodge_quayle_where = false // Synced scenario global
VAR menon_asked_oduya = false
VAR lodge_ask_menon_oduya = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_oduya_heard = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_sleeve = false // Synced scenario global
VAR se_intel_lodge_oduya_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_oduya_phone = false // Synced scenario global
VAR se_intel_lodge_oduya_where = false // Synced scenario global
VAR menon_asked_wrona = false
VAR lodge_ask_menon_wrona = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_wrona_heard = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_duffel = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_bench = false // Synced scenario global
VAR menon_asked_hargreaves = false
VAR lodge_ask_menon_hargreaves = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_hargreaves_heard = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_copies = false // Synced scenario global
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_phone = false // Synced scenario global
VAR se_intel_lodge_hargreaves_where = false // Synced scenario global
VAR pq_ded_l_quayle_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_quayle_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
// Topic-clue mode (lodge clue slices 1-3). Every new knot and choice sits behind lodge_topic_mode; the old ones stay
// behind `not lodge_topic_mode`, so a game baked before the switch reads exactly as before.
VAR lodge_topic_mode = false // Synced scenario global (set true by the new scenario; false in games baked before it)
VAR pq_ded_l_menon_wants = "" // engine-written by #quest_ask:ded_l_menon: the interests clue id of the relic he asks for
VAR tc_mark_ded_l_menon = false // Synced scenario global: the player has found the forum password typed into the fake renewal page (story mark)
VAR menon_mark_heard = false // NPC-local, saved with his variables: the story mark was talked through

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ menon_met or menon_done(): -> hub }
~ menon_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ menon_tide_said = true
}
Ravi Menon: Hi! Ravi. I do the website, the projector, and anything with a plug. Mind the cables, they bite.
// Topic mode: the old quest's favour is skipped. Its choices stay in this knot (a reopen at them comes back to start).
{ not lodge_topic_mode:
    ~ pq_ded_l_menon_taken = true
    Ravi Menon: Can I grab you a sec? The laptop's locked me out, and my slides are on a stick in the bag. I've lost the bag key.
    Ravi Menon: Could you get the stick out? #set_global:pq_ded_l_menon_taken:true
    * [Yes, I'll get it. #kind:help]
        Ravi Menon: Brilliant, thank you.
        -> favour_done
    * [I'll see what I can do. #kind:help]
        Ravi Menon: No rush. Whenever you get a minute.
        -> favour_done
}
- (favour_done)
{ ded_l_menon_cascade_heard and not menon_cascade_noted and not ded_l_menon_burned: -> hub }
{ ded_l_menon_heard and not menon_heard_noted: -> hub }
{ lodge_menon_warned_kwame and not menon_kwame_noted and not ded_l_menon_burned: -> hub }
{ lodge_menon_qpq and not menon_qpq_seen: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ menon_went_cold = false
~ menon_push_owed = false
// A granted push closed or reloaded on its clue line: the -10 is charged here, once (PUSH-COLD).
-> menon_push_charge ->
{ menon_push_owed:
    ~ menon_push_owed = false
    // Finished with the player (struck, revealed or burned): the -10 above still counts, but the note would
    // play before their parting line, telling the player to find another way after they already had.
    { not menon_done() and not ded_l_menon_burned:
        -> menon_push_ok_note(menon_push_new) ->
    }
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and ded_l_menon_ran and not menon_tide_said and not menon_done() and not ded_l_menon_burned:
    ~ menon_tide_said = true
    Ravi Menon: Sorry, I'm a bit rattled. I do the website. I'm not built for monsters.
}
// Signature slice 2: the favour's thanks. A multi-line block, so the validator reads its gate (DL8 opening walk):
// the grant is not an opening cell. Cold, Burned and done close it, the same as the casebook route (a knockout is named
// here as well as in menon_done(), so DL7 can see the route's closedBy in the gate).
{ lodge_menon_qpq and not menon_qpq_seen and not lodge_topic_mode and not ded_l_menon_cold and not ded_l_menon_burned and not pq_ded_l_menon_beaten and not pq_ded_l_menon_wronged and not menon_done():
    -> menon_qpq_thanks
}
{
- menon_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_menon_beaten:
        -> menon_beaten_line
    - pq_ded_l_menon_revealed:
        Ravi Menon: I've got a lot of names to learn by heart before we start. Off you go. #delivery: flat
    - else:
        -> menon_wronged_line
    }
- ded_l_menon_burned:
    { not menon_burned_noted:
        ~ menon_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Ravi Menon: I've got nothing to say to you. Go and enjoy the evening somewhere else. #delivery: flat, final
- ded_l_menon_cascade_heard and not menon_cascade_noted:
    ~ menon_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    Ravi Menon: Delphine told me about you. I'll keep this quick. #delivery: guarded
- lodge_menon_warned_kwame and not menon_kwame_noted:
    // Signature slice 9: Kwame rang the AV desk after a failed card trick. Said once, here before the Cold and heard lines (a Cold drop from this very call still shows its cost), so neither the heard line nor the wary line takes this turn.
    ~ menon_kwame_noted = true
    ~ menon_heard_noted = true
    { ded_l_menon_wary or ded_l_menon_influence <= -20:
        ~ menon_cool_noted = true
        ~ lodge_nar_cool = true
    }
    // Topic mode: there is no stick to fetch.
    { lodge_topic_mode:
        Ravi Menon: Kwame rang me. Says you've been asking him what's in my bag. Bit odd, that. #delivery: cool
    - else:
        Ravi Menon: Kwame rang me. Says you've been telling him what's in my bag. I asked you to fetch my stick, nothing else. #delivery: cool
    }
- ded_l_menon_cold:
    { not menon_cold_noted:
        ~ menon_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Ravi Menon: I've said what I'm going to say tonight. Sorry. #delivery: quiet, closed
- ded_l_menon_recovered and not menon_thaw_noted:
    ~ menon_thaw_noted = true
    ~ menon_thaw_caught_n = ded_l_menon_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Ravi Menon: Oh, you found that! Thanks, I'd given it up for lost.
    Ravi Menon: Sorry I was short with you earlier. #delivery: sheepish
- ded_l_menon_heard and not menon_heard_noted:
    ~ menon_heard_noted = true
    Ravi Menon: I hear you've been asking about me. You could just ask me. #delivery: a bit stung
// Topic mode: the lure's landing is his story mark (menon_mark), so the greeting doesn't say it first.
- lodge_lure_forum_landed and not menon_lure_heard and not lodge_topic_mode:
    ~ menon_lure_heard = true
    Ravi Menon: I typed the forum password into a fake renewal page before I'd read the address. Told Siobhan. I'll change it after the show; I can't stop mid-set. #delivery: sheepish, then steadier
- ded_l_menon_wary and ded_l_menon_influence < -10:
    { not menon_cool_noted:
        ~ menon_cool_noted = true
        { not lodge_nar_cool and ded_l_menon_influence <= -20 and not menon_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_menon_influence <= -20 and menon_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Ravi Menon: I'd rather have a bit less attention tonight, if that's all right. #delivery: wary, polite
    - else:
        { not menon_catch_only():
            Ravi Menon: Oh. You again. Is this going to be quick? #delivery: wary, polite
        - else:
            Ravi Menon: Oh. You. I've counted my cables, just so you know. #delivery: wary, trying to joke
        }
    }
- lodge_vestry_print == "lodge_print_b" and not menon_print_noted:
    ~ menon_print_noted = true
    Ravi Menon: Weird. The vestry log has me going in just now. I didn't. Must be the reader. Probably.
- doom_threshold_stirs and not menon_tide_noted:
    ~ menon_tide_noted = true
    Ravi Menon: The projector's humming in a key I don't like. That's no technical term, but it should be.
- else:
    Ravi Menon: {&Projector's behaving. Touch wood. Touch any wood.|Hey again! Nothing's on fire, so it's a good night.|Back? Great. Talk to me before the projector needs me.}
}
-> topics

= topics
{ lodge_topic_mode: -> menon_hub_t }
* {not menon_lecture_heard and not ded_l_menon_cold and not menon_went_cold and menon_core() < 6} [How's the lecture going, from back here? #kind:ask] -> menon_talk_lecture
* {not menon_site_heard and menon_lecture_heard and not ded_l_menon_cold and not menon_went_cold and menon_core() < 6} [You run the Athenaeum's website? #kind:ask] -> menon_talk_site
* {not menon_doors_heard and menon_lecture_heard and menon_site_heard and not ded_l_menon_cold and not menon_went_cold and menon_core() < 6} [Did you put in the door system too? #kind:ask] -> menon_talk_doors
+ {not se_intel_lodge_menon_online and not ded_l_menon_cold and not menon_went_cold and not ded_l_menon_show_refused} [Can I see how the forum works behind the scenes? #kind:ask] -> menon_show
+ {hearsay_dealt and not menon_ask_shut and not se_intel_lodge_hs_menon_wrona_flask and not ded_l_menon_cold and not menon_went_cold and not ded_l_menon_gossip_refused} [Who here likes a drink on the quiet? #kind:ask] -> menon_gossip
+ {ded_l_menon_questions > 0 and not menon_ask_shut and not ded_l_menon_cold and not menon_went_cold and not pq_finale and menon_ask_open()} [What do you make of the other members? #kind:ask] -> menon_ask_about
* {not menon_bag_asked and menon_lecture_heard and menon_site_heard and menon_doors_heard and not ded_l_menon_cold and not menon_went_cold and menon_core() < 6} [What's in the laptop bag? #kind:ask] -> menon_bag
+ {pq_ded_l_menon_ready and pq_ded_l_menon_taken and not pq_ded_l_menon_handed and not menon_done()} [I have your stick. #kind:show] -> menon_hand_over
* {pq_ded_l_menon_early and pq_ded_l_menon_taken and not pq_ded_l_menon_handed and not menon_done()} [I have your stick. #kind:show] -> menon_early
+ [I'll let you get on. #kind:leave] -> menon_leave

// The settle lines (the hub's menon_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.
// Choice-list length (owner, 27 Dec): about six on show. The small talk (one topic at a time, then the bag) makes
// way while the useful choices already fill the menu, and comes back as they retire. The same in all five members.
// Keep in step with = topics: this counts every choice there but the small talk.
=== function menon_core() ===
~ temp n = 0
{ not se_intel_lodge_menon_online and not ded_l_menon_cold and not menon_went_cold and not ded_l_menon_show_refused:
    ~ n = n + 1
}
{ hearsay_dealt and not menon_ask_shut and not se_intel_lodge_hs_menon_wrona_flask and not ded_l_menon_cold and not menon_went_cold and not ded_l_menon_gossip_refused:
    ~ n = n + 1
}
{ ded_l_menon_questions > 0 and not menon_ask_shut and not ded_l_menon_cold and not menon_went_cold and not pq_finale and menon_ask_open():
    ~ n = n + 1
}
{ pq_ded_l_menon_ready and pq_ded_l_menon_taken and not pq_ded_l_menon_handed and not menon_done():
    ~ n = n + 1
}
{ pq_ded_l_menon_early and pq_ded_l_menon_taken and not pq_ded_l_menon_handed and not menon_done():
    ~ n = n + 1
}
~ n = n + 1
~ return n

=== menon_beaten_line ===
Ravi Menon: You attacked me. Nobody else knows all those names. He's going to be furious, and not only with me. #delivery: flat, bitter
-> hub.topics

=== menon_wronged_line ===
Ravi Menon: You attacked me, and you were wrong. Stay away from me. #delivery: hurt, cold
-> hub.topics

=== menon_talk_lecture ===
~ menon_lecture_heard = true
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold and not menon_went_cold:
    ~ se_influence(5, "talk")
}
// Topic mode: the batteries favour is not offered.
{ not lodge_menon_qpq and not lodge_topic_mode:
    Ravi Menon: The radio mic's dead and I'm out of batteries. Maybe someone handed some in at the bar.
}
Ravi Menon: Forty slides of coral. I've seen them all twice, because slide nine keeps freezing on a very judgemental fish.
Ravi Menon: The speaker thinks it's a sign. I think it's the adaptor.
-> hub.topics

=== menon_qpq_thanks ===
// Signature slice 2 (quid pro quo): his batteries came back while he was Friendly. One greeting, one grant.
// The seen flag is set after the grant line: a reload between the two lines must not lose the grant.
Ravi Menon: You found my batteries? You've saved the next talk.
Narrator: He unzips his laptop bag for the radio mic and doesn't bother hiding the rest. You can see everything inside. #grant_fact:lodge_menon_b
~ menon_qpq_seen = true
// No se_intel_lodge_menon_b write here: the tag's claim must see the cell still unset, or the casebook never fills it (live proof S2).
-> hub.topics

=== menon_talk_site ===
~ menon_site_heard = true
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold and not menon_went_cold:
    ~ se_influence(5, "talk")
}
Ravi Menon: Website, forum, mailing list. Volunteer, so unpaid, so everyone's an expert on what I should fix next.
Ravi Menon: Half the members still print their emails. I've stopped asking why.
-> hub.topics

=== menon_talk_doors ===
~ menon_doors_heard = true
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold and not menon_went_cold:
    ~ se_influence(5, "talk")
}
Ravi Menon: The card readers and the vestry print reader, yes. Followed the manual, mostly. The manual was in three languages and none agreed.
Ravi Menon: It logs every door. Which is great until somebody asks me to read the log.
-> hub.topics

=== menon_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named). Below +5 influence it is a push (Not yet / Ask anyway).
{ menon_done(): -> menon_show_refused }
{ ded_l_menon_influence < 5: -> menon_show_price }
-> menon_show_grant

=== menon_show_grant ===
Narrator: He tilts the laptop toward you: the forum's admin page, a grey wall of settings.
~ se_intel_lodge_menon_online = true
Ravi Menon: Members, threads, a spam filter that doesn't work. It's duller than it sounds.
-> menon_push_close

=== menon_show_price ===
Ravi Menon: That's a big ask for someone I met an hour ago.
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> menon_show_push

=== menon_show_push ===
// The roll was rendered once at game creation; the gap between influence and the +5 price sets the odds.
{ lodge_push_menon_show <= push_odds(5 - ded_l_menon_influence): -> menon_show_push_ok }
~ ded_l_menon_show_refused = true
~ temp before = ded_l_menon_influence
~ se_influence(-20, "push_failed")
Ravi Menon: No. And please don't ask me again. #set_global:ded_l_menon_show_refused:true #delivery: firm, upset
-> menon_stage_after(before - 20) ->
-> hub.topics

=== menon_show_push_ok ===
~ lodge_menon_push_due = true
~ menon_push_owed = true
Ravi Menon: Oh, fine. Since you're so keen. #delivery: reluctant
-> menon_show_grant

=== menon_show_refused ===
Ravi Menon: No. You don't get the tour any more. #delivery: cold
-> hub.topics

=== menon_gossip ===
// Hearsay H7 and H8, both dealt per game (stance mark or clean, true or false). Priced at +10 influence, shown from the first line.
{ ded_l_menon_influence < 10: -> menon_gossip_price }
-> menon_gossip_grant

=== menon_gossip_grant ===
// Topic is hidden until hearsay_dealt; the gate here keeps any other route from granting with no stance.
{ hearsay_dealt:
    {lodge_hs_mark_menon_wrona_flask:
        Ravi Menon: Tomasz. He had his bag open in the AV cupboard. No flask in it, just a torn page from the Codex. #grant_fact:lodge_hs_menon_wrona_flask
    - else:
        Ravi Menon: Tomasz. He had his bag open in the AV cupboard, and there's a hip flask in it. I'm only passing on what I saw. #grant_fact:lodge_hs_menon_wrona_flask
    }
    ~ se_intel_lodge_hs_menon_wrona_flask = true
    {lodge_hs_mark_menon_wrona_vestry:
        Ravi Menon: And at the bell I saw Tomasz near the vestry corridor. Dark coat, his height. I can't swear to more. #grant_fact:lodge_hs_menon_wrona_vestry
    - else:
        Ravi Menon: And at the bell Tomasz was nowhere near the vestry corridor. I'd have seen him. #grant_fact:lodge_hs_menon_wrona_vestry
    }
    ~ se_intel_lodge_hs_menon_wrona_vestry = true
}
{ hearsay_dealt:
    ~ lodge_nar_hs_heard = true
    Narrator: Hearsay. Noted, unconfirmed.
}
-> menon_push_close

=== menon_gossip_price ===
Ravi Menon: I don't gossip about people I've only just met.
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> menon_gossip_push

=== menon_gossip_push ===
// The roll was rendered once at game creation; the gap between influence and the +10 price sets the odds.
{ lodge_push_menon_gossip <= push_odds(10 - ded_l_menon_influence): -> menon_gossip_push_ok }
~ ded_l_menon_gossip_refused = true
~ temp before = ded_l_menon_influence
~ se_influence(-20, "push_failed")
Ravi Menon: No. And please don't ask me again. #set_global:ded_l_menon_gossip_refused:true #delivery: firm, upset
-> menon_stage_after(before - 20) ->
-> hub.topics

=== menon_gossip_push_ok ===
~ lodge_menon_push_due = true
~ menon_push_owed = true
Ravi Menon: Oh, fine. Since you're so keen. #delivery: reluctant
-> menon_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== menon_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
-> menon_push_charge ->
{ menon_push_owed:
    ~ menon_push_owed = false
    -> menon_push_ok_note(menon_push_new) ->
}
-> hub.topics

=== menon_push_charge ===
// The -10 for a granted push, charged after the clue line (PUSH-COLD). Charged before it, a push that reached Cold
// synced the Cold flag before the clue's claim, and the server refused the clue. The due flag is a synced global,
// so a chat closed or reloaded on the clue line is charged once at the next hub.
~ temp before = ded_l_menon_influence
{ lodge_menon_push_due:
    ~ lodge_menon_push_due = false
    ~ se_influence(-10, "push_granted")
    ~ menon_push_new = before - 10
    ~ menon_push_owed = true
}
->->

=== menon_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> menon_stage_after(new) ->
->->

=== menon_stage_after(new) ===
{
- new <= -40:
    ~ menon_went_cold = true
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

=== menon_bag ===
~ menon_bag_asked = true
{ pq_ded_l_menon_handed or lodge_topic_mode:
    Ravi Menon: Cables, and volunteer work I'm behind on. The rest is private, sorry.
- else:
    Ravi Menon: My stick, some cables, and volunteer work I'm behind on. Just the stick, please. The rest is private.
}
-> hub.topics

=== menon_early ===
// PQ S8 m2: the item is held but a step is open. No hint of guilt, only what the casebook shows.
Narrator: You hold it, but a step is still open. The casebook's Quests page shows which.
-> hub.topics

=== menon_hand_over ===
{ pq_ded_l_menon_handed:
    Ravi Menon: You already pulled it for me. Slide nine's behaving. Thanks again.
    -> hub.topics
}
Ravi Menon: You got it out? Let me see.
// The questConfirm popup (roleSets.rules) asks before the #quest tag sends, so the ink asks nothing here.
-> menon_give

=== menon_give ===
Narrator: You hold out the stick. #quest:ded_l_menon
{ pq_ded_l_menon_refused != "":
    -> menon_quest_refused
}
{ pq_ded_l_menon_revealed:
    -> menon_reveal
}
Ravi Menon: You're a wonder. Slide nine can judge me in peace now.
Ravi Menon: I've unlocked my flight case, by the desk. The rack label sheet in it says what runs on the office LAN. Take it.
-> hub.topics

=== menon_quest_refused ===
{
- pq_ded_l_menon_refused == "steps":
    { pq_ded_l_menon_early:
        Ravi Menon: Still stuck. The bag's locked and so is the laptop. Come back when they're open.
    - else:
        Ravi Menon: Still stuck. The bag's locked and so is the laptop. Come back when you've got the stick.
    }
- pq_ded_l_menon_refused == "item not held":
    Ravi Menon: Where's the stick? Come back when you've got it.
- pq_ded_l_menon_refused == "kept":
    Ravi Menon: Keeping it for now? Fine. Just don't lose it. Slide nine lives on there.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
=== menon_reveal ===
// Topic mode: the relic hand-in has already said thank you, and there is no stick.
{ lodge_topic_mode:
    Ravi Menon: Right. That's everything we were waiting on.
    Ravi Menon: I've a list of names to call below tonight, one by one. Father Dagon wakes a little more with each.
- else:
    Ravi Menon: Thank you. This is what we needed. The stick carries the names for tonight.
    Ravi Menon: I call every name on it below tonight, one by one. Father Dagon wakes a little more with each.
}
Ravi Menon: The AV desk is yours. I'm busy.
Narrator: He walks to the vestry. #set_global:pq_ded_l_menon_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== menon_reveal_replay ===
{ pq_ded_l_menon_seen:
    -> END
}
-> menon_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

=== menon_leave ===
Ravi Menon: Cheers. If the screen goes blue, it wasn't me. #exit_conversation
-> hub.topics

// ---- Topic mode (lodge clue slices 1-3): the new hub. The same shape for all five members: small talk (one at a
// time), Ask about, the relic (ask, then hand in), the story mark, leave. Menon has no show-me or trick here (Kwame's
// card trick covers him), so five choices at most.
// Every knot here returns -> hub.topics, which diverts back to this hub while lodge_topic_mode is on.
=== menon_hub_t ===
* {not menon_lecture_heard and not ded_l_menon_cold and not menon_went_cold} [How's the lecture going, from back here? #kind:ask] -> menon_talk_lecture
* {not menon_site_heard and menon_lecture_heard and not ded_l_menon_cold and not menon_went_cold} [You run the Athenaeum's website? #kind:ask] -> menon_talk_site
* {not menon_doors_heard and menon_lecture_heard and menon_site_heard and not ded_l_menon_cold and not menon_went_cold} [Did you put in the door system too? #kind:ask] -> menon_talk_doors
* {not menon_bag_asked and menon_lecture_heard and menon_site_heard and menon_doors_heard and not ded_l_menon_cold and not menon_went_cold} [What's in the laptop bag? #kind:ask] -> menon_bag
+ {not menon_done() and not ded_l_menon_cold and not menon_went_cold} [Ask about... #kind:ask #ask_about] -> menon_ask_t
+ {not menon_done() and pq_ded_l_menon_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> menon_relic_ask
+ {not menon_done() and pq_ded_l_menon_wants != "" and not pq_ded_l_menon_handed} [I've found what you asked for. #kind:show] -> menon_relic_give
+ {not menon_done() and not menon_mark_heard} [{tc_mark_ded_l_menon: That renewal page you used was fake.|About something you found} #kind:show #needs:tc_mark_ded_l_menon] -> menon_mark
+ [I'll let you get on. #kind:leave] -> menon_leave

// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== menon_ask_t ===
Ravi Menon: Who are you thinking of?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_menon_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== menon_relic_ask ===
{ menon_done(): -> hub }
{ pq_ded_l_menon_wants == "":
    Ravi Menon: Hang on, let me think. #quest_ask:ded_l_menon
}
{ pq_ded_l_menon_wants == "" and pq_ded_l_menon_refused != "":
    { pq_ded_l_menon_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Ravi Menon: No, nothing springs to mind. Ask me again later.
    }
    -> hub.topics
}
-> menon_relic_want ->
-> hub.topics

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== menon_relic_want ===
{
- pq_ded_l_menon_wants == "key_bells":
    Ravi Menon: There's a hand bell from the Saltings chapel in the collection. I want to record it for the website, if you can find it.
- pq_ded_l_menon_wants == "key_towns":
    Ravi Menon: Somewhere here there's a hand-drawn parish map of Old Ravensey. I'd love a picture of it for the history page.
- pq_ded_l_menon_wants == "int_diving":
    Ravi Menon: I'm after a brass faceplate off an old diving helmet. It'd look great on the projector between talks. Keep an eye out?
- pq_ded_l_menon_wants == "int_songs":
    Ravi Menon: We've got an old concertina somewhere. I'd love to record it for the forum before it falls apart.
- pq_ded_l_menon_wants == "int_finds":
    Ravi Menon: Have a look for a clay jar handle with a museum tag. The website says we own one, and I've never seen it.
- pq_ded_l_menon_wants == "int_bottles":
    Ravi Menon: There's a three-master in a green bottle knocking about the building. I promised the forum a photo of it.
- pq_ded_l_menon_wants == "int_lighthouses":
    Ravi Menon: There's an album of lighthouse photographs somewhere in this building. I want it scanned before someone loses it.
- pq_ded_l_menon_wants == "int_charts":
    Ravi Menon: Find me the 1801 chart of the bay, would you? People keep asking for it on the forum, and I keep saying soon.
- else:
    Ravi Menon: There's something in the collection I want, but the name's gone right out of my head. Ask me later.
}
->->

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== menon_relic_give ===
{ menon_done(): -> hub }
{ pq_ded_l_menon_handed:
    Ravi Menon: You already brought it. Thanks again!
    -> hub.topics
}
Narrator: You go to hand it over. #quest:ded_l_menon
{ pq_ded_l_menon_refused != "":
    -> menon_relic_refused
}
{
- pq_ded_l_menon_wants == "key_bells":
    Ravi Menon: Ha, the Saltings bell! Thanks. I'll try not to ring it during a talk.
- pq_ded_l_menon_wants == "key_towns":
    Ravi Menon: Old Ravensey, in one piece. Thank you. The history page finally gets its picture.
- pq_ded_l_menon_wants == "int_diving":
    Ravi Menon: That's the faceplate! Cheers. That's going on the big screen.
- pq_ded_l_menon_wants == "int_songs":
    Ravi Menon: You found the concertina. Thank you. I'll record it before anyone asks me to play it.
- pq_ded_l_menon_wants == "int_finds":
    Ravi Menon: So it does exist. Thanks! The website was right for once.
- pq_ded_l_menon_wants == "int_bottles":
    Ravi Menon: Oh, that's lovely. Thank you. The forum gets its photo at last.
- pq_ded_l_menon_wants == "int_lighthouses":
    Ravi Menon: The album. Brilliant, thanks, I'll get it scanned tonight.
- pq_ded_l_menon_wants == "int_charts":
    Ravi Menon: The 1801 chart. Thank you. Now I can stop saying soon.
- else:
    Ravi Menon: Brilliant, that's the one. Thanks.
}
// His gift: the flight case key, given before the reveal branch so a cultist hands it over too.
{ pq_ded_l_menon_handed:
    Ravi Menon: Here, the key to my flight case. Help yourself to anything useful in there. #give_item:key:lodge_key_menon_case
}
{ pq_ded_l_menon_revealed:
    -> menon_reveal
}
-> hub.topics

=== menon_relic_refused ===
{
- pq_ded_l_menon_refused == "item not held":
    Ravi Menon: Have you got it on you? I can't see it.
    -> menon_relic_want ->
- pq_ded_l_menon_refused == "kept":
    Ravi Menon: Fair enough. Bring it over when you're ready.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: the forum password typed into the fake renewal page. Same lines for both roles; the lesson in plain words.
=== menon_mark ===
~ menon_mark_heard = true
Ravi Menon: Oh no. I clicked the renewal link and typed it straight in. Never even looked at the address.
Ravi Menon: From now on, if anything asks for my password, I'll go to the site myself. And I'll change it once the talks are done.
-> hub.topics

=== caught_bag ===
// Caught picking the laptop bag in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_menon_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ menon_done(): -> hub }
{ not menon_caught:
    Ravi Menon: Oi, that's my laptop bag. There's a lot of cabling in there and none of it is for sale. #delivery: sharp, then trying to laugh it off
- else:
    Ravi Menon: That's twice. I'm counting the cables again. #delivery: wary
}
~ menon_caught = true
-> hub.topics

// ---- Ask-about: the other members (ASK_ABOUT_PLAN) ----
=== menon_ask_about ===
{ not menon_ask_priced:
    ~ menon_ask_priced = true
    Ravi Menon: I can tell you what I've seen. But I don't like talking behind people's backs.
    Ravi Menon: I might go quiet on the first name, and I'll get warier with every one after. If I clam up, whoever you asked about will hear of it.
}
Ravi Menon: Who do you mean?
+ [Never mind. #kind:say] -> hub.topics
* {not menon_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle. #kind:ask] -> menon_ask_quayle
* {not menon_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya. #kind:ask] -> menon_ask_oduya
* {not menon_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona. #kind:ask] -> menon_ask_wrona
* {not menon_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves. #kind:ask] -> menon_ask_hargreaves

=== menon_ask_quayle ===
~ menon_asked_quayle = true
~ menon_ask_count += 1
{ ask_roll(lodge_ask_menon_quayle) > ask_odds(menon_ask_count): -> menon_ask_fail_quayle }
~ temp k = ask_pick(lodge_ask_menon_quayle, quayle_leads_left())
{ quayle_lead_ring_open():
    ~ k -= 1
    { k == 0:
        -> menon_says_quayle_ring ->
        -> menon_ask_after
    }
}
-> menon_says_quayle_reader ->
-> menon_ask_after

=== menon_says_quayle_ring ===
Ravi Menon: Harriet took a ring off when I clipped her microphone on, and put it in her handbag. #grant_fact:lodge_lead_quayle_ring
~ se_intel_lodge_lead_quayle_ring = true
->->

=== menon_says_quayle_reader ===
Ravi Menon: I enrolled Harriet's print on the vestry reader myself. It keeps a log of everyone it lets in. #grant_fact:lodge_lead_quayle_reader
~ se_intel_lodge_lead_quayle_reader = true
->->

=== menon_ask_fail_quayle ===
~ menon_ask_shut = true
~ ded_l_quayle_heard = true
Ravi Menon: Right, that's enough about the others. No more gossip tonight. #set_global:ded_l_quayle_heard:true #delivery: cooler, flat
Narrator: Ravi has decided he's said enough. Harriet will hear that you were asking. #exit_conversation
-> hub.topics

=== menon_ask_oduya ===
~ menon_asked_oduya = true
~ menon_ask_count += 1
{ ask_roll(lodge_ask_menon_oduya) > ask_odds(menon_ask_count): -> menon_ask_fail_oduya }
~ temp k = ask_pick(lodge_ask_menon_oduya, oduya_leads_left())
{ oduya_lead_sleeve_open():
    ~ k -= 1
    { k == 0:
        -> menon_says_oduya_sleeve ->
        -> menon_ask_after
    }
}
-> menon_says_oduya_phone ->
-> menon_ask_after

=== menon_says_oduya_sleeve ===
Ravi Menon: When Delphine opened her briefcase at the bar, I saw an old sheet of paper in a plastic sleeve. #grant_fact:lodge_lead_oduya_sleeve
~ se_intel_lodge_lead_oduya_sleeve = true
->->

=== menon_says_oduya_phone ===
Ravi Menon: Delphine had her phone up all through the lecture, taking photos. I could see the screen from the AV desk. #grant_fact:lodge_lead_oduya_phone
~ se_intel_lodge_lead_oduya_phone = true
->->

=== menon_ask_fail_oduya ===
~ menon_ask_shut = true
~ ded_l_oduya_heard = true
Ravi Menon: Right, that's enough about the others. No more gossip tonight. #set_global:ded_l_oduya_heard:true #delivery: cooler, flat
Narrator: Ravi has decided he's said enough. Delphine will hear that you were asking. #exit_conversation
-> hub.topics

=== menon_ask_wrona ===
~ menon_asked_wrona = true
~ menon_ask_count += 1
{ ask_roll(lodge_ask_menon_wrona) > ask_odds(menon_ask_count): -> menon_ask_fail_wrona }
~ temp k = ask_pick(lodge_ask_menon_wrona, wrona_leads_left())
{ wrona_lead_duffel_open():
    ~ k -= 1
    { k == 0:
        -> menon_says_wrona_duffel ->
        -> menon_ask_after
    }
}
-> menon_says_wrona_bench ->
-> menon_ask_after

=== menon_says_wrona_duffel ===
Ravi Menon: Tomasz has a spare thermos in his duffel. I saw it when he topped up in the AV cupboard. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== menon_says_wrona_bench ===
Ravi Menon: Tomasz keeps going out to the bench on the terrace. I hear the door go. #grant_fact:lodge_lead_wrona_bench
~ se_intel_lodge_lead_wrona_bench = true
->->

=== menon_ask_fail_wrona ===
~ menon_ask_shut = true
~ ded_l_wrona_heard = true
Ravi Menon: Right, that's enough about the others. No more gossip tonight. #set_global:ded_l_wrona_heard:true #delivery: cooler, flat
Narrator: Ravi has decided he's said enough. Tomasz will hear that you were asking. #exit_conversation
-> hub.topics

=== menon_ask_hargreaves ===
~ menon_asked_hargreaves = true
~ menon_ask_count += 1
{ ask_roll(lodge_ask_menon_hargreaves) > ask_odds(menon_ask_count): -> menon_ask_fail_hargreaves }
~ temp k = ask_pick(lodge_ask_menon_hargreaves, hargreaves_leads_left())
{ hargreaves_lead_copies_open():
    ~ k -= 1
    { k == 0:
        -> menon_says_hargreaves_copies ->
        -> menon_ask_after
    }
}
-> menon_says_hargreaves_phone ->
-> menon_ask_after

=== menon_says_hargreaves_copies ===
Ravi Menon: Mei Lin keeps photocopies in her tote. She asked me how to work the copier. #grant_fact:lodge_lead_hargreaves_copies
~ se_intel_lodge_lead_hargreaves_copies = true
->->

=== menon_says_hargreaves_phone ===
Ravi Menon: Mei Lin has been taking pictures on her phone all evening. She had me pose by the projector. #grant_fact:lodge_lead_hargreaves_phone #delivery: wry
~ se_intel_lodge_lead_hargreaves_phone = true
->->

=== menon_ask_fail_hargreaves ===
~ menon_ask_shut = true
~ ded_l_hargreaves_heard = true
Ravi Menon: Right, that's enough about the others. No more gossip tonight. #set_global:ded_l_hargreaves_heard:true #delivery: cooler, flat
Narrator: Ravi has decided he's said enough. Mei Lin will hear that you were asking. #exit_conversation
-> hub.topics

=== menon_ask_after ===
{ menon_ask_count == 1:
    Ravi Menon: That's one.
}
-> hub.topics

=== function menon_ask_open() ===
{ not menon_asked_quayle and quayle_leads_left() > 0:
    ~ return true
}
{ not menon_asked_oduya and oduya_leads_left() > 0:
    ~ return true
}
{ not menon_asked_wrona and wrona_leads_left() > 0:
    ~ return true
}
{ not menon_asked_hargreaves and hargreaves_leads_left() > 0:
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
=== function menon_catch_only()
~ return ded_l_menon_caught_n > menon_thaw_caught_n and not (ded_l_menon_show_refused or ded_l_menon_gossip_refused or ded_l_menon_cascade_heard)


=== function menon_done() ===
// A public act has happened: the quest hand-in revealed him, or he was accused (beaten/wronged).
~ return pq_ded_l_menon_revealed or pq_ded_l_menon_beaten or pq_ded_l_menon_wronged