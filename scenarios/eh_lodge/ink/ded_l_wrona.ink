// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Tomasz Wrona, harbour pilot. A suspect. The same shape as every suspect (§2.2 parity; see
// ded_l_quayle.ink's header). His show-me: the wave tattoo on his forearm, priced at +5 influence (MCI F3: Not yet / Ask anyway, a rendered roll, closedBy Cold or his own refusal).
// His gossip is hearsay H11 (whether Quayle opened the rite-moved link (dealt)), shown from the first line and priced at +10.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Gwen Pryce (Gwen and Tomasz row over his pipe on the terrace every
// week and would still cover for each other). Recovery is physical (he picks up a dropped item of his). Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. DL8: show-me and gossip grants
// are gated only on se_intel_<fact> and ded_l_wrona_questions. ded_l_wrona_wary is the Cool band (the band sets it on crossing -20,
// crossed by a catch or a push, never written by a mapping); a Cool thaw clears it.
// The innocent hand-in hands over the harbour lamp (#give_item), a keepsake. The sea door opens at go-below while pq_ded_l_wrona_tool holds (set by the quest reward, cleared on a wrong accusation); the lamp itself does nothing, and his line says so.
// Resting point: hub.topics.
// Personal quest (S7d, PQ plan §3.3): Tomasz asks the player to get him into his locked tablet for tonight's
// high water on the first meeting (sets pq_ded_l_wrona_taken). The hand-in (#quest:ded_l_wrona) is role-neutral
// up to the tag; the reveal/refused branch is read only after it lands (L7). A cultist hand-in reveals him;
// accusing is engine-driven (the first punch posts accuse), and the settle writes pq_ded_l_wrona_beaten
// (a cultist) or _wronged (innocent). wrona_reveal_replay is opened by a scenario eventMapping.
// P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing (Menon and Oduya their
// own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR wrona_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_wrona_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR pq_finale = false
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR wrona_tide_noted = false
// Personal-quest (S7d): the server answers the hand-in through _handed / _revealed; the client writes _refused.
// _beaten / _wronged are server-written at the accusation settle (a cultist -> beaten, else -> wronged).
VAR pq_ded_l_wrona_handed = false
VAR lodge_deep_a_turned = false // Synced scenario global: Eddie Tarrant turned on the terrace (early fights)
VAR wrona_eddie_told = false // NPC-local, saved with his variables: the Eddie exchange was had
VAR wrona_ready_noted = false // the one-line acknowledgement once both steps are ticked and the hand-in is open
VAR pq_ded_l_wrona_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_wrona_early = false // Synced scenario global: the quest item is held but a step is still open (PQ S8 m2)
VAR pq_ded_l_wrona_revealed = false
VAR pq_ded_l_wrona_seen = false
VAR pq_ded_l_wrona_taken = false
VAR pq_ded_l_wrona_refused = ""
VAR pq_ded_l_wrona_beaten = false
VAR pq_ded_l_wrona_wronged = false
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_wrona_questions = 0
VAR wrona_bag_asked = false // NPC-local, saved with their variables: the bag refusal was heard (a reload keeps it, a knot read count would not)
VAR wrona_night_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR wrona_pipe_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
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
VAR lodge_wrona_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_wrona_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_wrona_gossip = 0 // Synced scenario global
VAR lodge_push_wrona_trick = 0 // Synced scenario global (push roll for the harbour-office pretext)
VAR lodge_harbour_name_seen = false // Synced scenario global (the foyer notice board has been read)
VAR wrona_trick_done = false // Synced scenario global (a failed pretext closes it; a reload cannot reroll)
VAR wrona_trick_won = false // Synced scenario global (the pretext worked)
VAR lodge_wrona_trick_failed = false // Synced scenario global (the failed pretext sends him to warn Gwen; a mapping and a trigger read it)
VAR se_intel_lodge_wrona_w = false // Synced scenario global (the W cell: his tide log, a second route beside the tablet; the grant tag sets it, never this ink)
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
VAR hearsay_dealt = false // Ink-only, set by the engine before the first line: true once this NPC's hearsay stances are known. False: every dealt claim, its grant and its se_intel flag are skipped.
VAR lodge_hs_mark_wrona_quayle_own_name = false // Ink-only, set by the engine before the first line (dealt hearsay stance: true when the card says mark). Not a scenario global.
VAR wrona_cool_noted = false
VAR wrona_burned_noted = false
VAR wrona_cold_noted = false
VAR wrona_cascade_noted = false
VAR wrona_thaw_noted = false
VAR wrona_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR wrona_job_heard = false // NPC-local, saved with his variables: the hook topic was heard (survives a reload)
VAR wrona_went_cold = false // This conversation only: a push just took him to Cold, before the global has synced back
VAR se_intel_lodge_wrona_have_1 = false
VAR wrona_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR wrona_caught = false
// Topic-clue mode (lodge clue slices 1-3). Every new knot and choice sits behind lodge_topic_mode; the old ones stay
// behind `not lodge_topic_mode`, so a game baked before the switch reads exactly as before.
VAR lodge_topic_mode = false // Synced scenario global (set true by the new scenario; false in games baked before it)
VAR pq_ded_l_wrona_wants = "" // engine-written by #quest_ask:ded_l_wrona: the interests clue id of the relic he asks for
VAR tc_open_ded_l_wrona = false // Synced scenario global, server-owned: this member will take questions about the others
VAR wrona_tin_shown = false // Topic mode: he has shown the tin, so the choice is spent
VAR tc_mark_ded_l_wrona = false // Synced scenario global: the player has found his tablet PIN came from his own dates (story mark)
VAR wrona_mark_heard = false // NPC-local, saved with his variables: the story mark was talked through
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
VAR se_intel_lodge_lead_menon_notice = false // Synced scenario global
VAR se_intel_lodge_menon_m = false // Synced scenario global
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
VAR pq_ded_l_quayle_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_quayle_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ wrona_met or wrona_done(): -> hub }
~ wrona_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ wrona_tide_said = true
}
Tomasz Wrona: Tomasz. Harbour pilot. I bring the big ships in when the sea says I may. Sit. The stool is sturdier than it looks.
// Topic mode: the greeting only. The tablet favour and its lines are the old quest's.
{ not lodge_topic_mode:
    ~ pq_ded_l_wrona_taken = true
    Tomasz Wrona: While you are here, a hand? My tablet has locked me out. Its case is on the terrace by the bench, with the code card inside.
    Tomasz Wrona: I need tonight's tide off it. Can you get me in? #set_global:pq_ded_l_wrona_taken:true
}
{ ded_l_wrona_cascade_heard and not wrona_cascade_noted and not ded_l_wrona_burned: -> hub }
{ ded_l_wrona_heard and not wrona_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ pq_ded_l_wrona_ready and not pq_ded_l_wrona_handed and not wrona_ready_noted and not wrona_done():
    ~ wrona_ready_noted = true
    Tomasz Wrona: So, you got into my tablet. Good. Tell me when you want to hand it over.
}
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ wrona_went_cold = false
~ wrona_push_owed = false
// A granted push closed or reloaded on its clue line: the -10 is charged here, once (PUSH-COLD).
-> wrona_push_charge ->
{ wrona_push_owed:
    ~ wrona_push_owed = false
    // Finished with the player (struck, revealed or burned): the -10 above still counts, but the note would
    // play before their parting line, telling the player to find another way after they already had.
    { not wrona_done() and not ded_l_wrona_burned:
        -> wrona_push_ok_note(wrona_push_new) ->
    }
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and ded_l_wrona_ran and not wrona_tide_said and not wrona_done() and not ded_l_wrona_burned:
    ~ wrona_tide_said = true
    Tomasz Wrona: Thirty years on the water and I have never run from anything. Tonight I ran.
}
{
- wrona_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_wrona_beaten:
        -> wrona_beaten_line
    - pq_ded_l_wrona_revealed:
        Tomasz Wrona: The sea comes in at the time on my tide table. Go home before it does. #delivery: slow, hard
    - else:
        -> wrona_wronged_line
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
        Narrator: Word had got round. Their friends were cooler with you now.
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
{ lodge_topic_mode: -> wrona_hub_t }
* {not wrona_job_heard and not ded_l_wrona_cold and not wrona_went_cold and wrona_core() < 6} [What does a harbour pilot actually do? #kind:ask] -> wrona_talk_job
* {not wrona_night_heard and wrona_job_heard and not ded_l_wrona_cold and not wrona_went_cold and wrona_core() < 6} [Are you working tonight? #kind:ask] -> wrona_talk_night
* {not wrona_pipe_heard and wrona_job_heard and wrona_night_heard and not ded_l_wrona_cold and not wrona_went_cold and wrona_core() < 6} [Is that a pipe in your pocket? #kind:ask] -> wrona_talk_pipe
+ {not se_intel_lodge_wrona_have_1 and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_show_refused} [Are those tattoos from your time at sea? #kind:ask] -> wrona_show
+ {hearsay_dealt and not wrona_ask_shut and not se_intel_lodge_hs_wrona_quayle_own_name and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_gossip_refused} [Did you get the "rite moved" email? #kind:ask] -> wrona_gossip
+ {ded_l_wrona_questions > 0 and not wrona_ask_shut and not ded_l_wrona_cold and not wrona_went_cold and not pq_finale and wrona_ask_open()} [What do you make of the other members? #kind:ask] -> wrona_ask_about
+ {lodge_harbour_name_seen and wrona_job_heard and not se_intel_lodge_wrona_w and not wrona_trick_done and not wrona_trick_won and not ded_l_wrona_cold and not wrona_went_cold and not pq_ded_l_wrona_revealed and not pq_ded_l_wrona_beaten and not pq_ded_l_wrona_wronged} [Morwenna Treloar at the harbour office asked me to check your log for tonight. #kind:trick] -> wrona_trick
* {not wrona_bag_asked and wrona_job_heard and wrona_night_heard and wrona_pipe_heard and not ded_l_wrona_cold and not wrona_went_cold and wrona_core() < 6} [What's in the duffel? #kind:ask] -> wrona_bag
* {lodge_deep_a_turned and not wrona_eddie_told and not wrona_done()} [Eddie Tarrant turned into something, out by your bench. #kind:say] -> wrona_eddie
+ {pq_ded_l_wrona_ready and pq_ded_l_wrona_taken and not pq_ded_l_wrona_handed and not wrona_done()} [I got into your tablet. Here's tonight's tide. #kind:show] -> wrona_hand_over
* {pq_ded_l_wrona_early and pq_ded_l_wrona_taken and not pq_ded_l_wrona_handed and not wrona_done()} [I got into your tablet. Here's tonight's tide. #kind:show] -> wrona_early
+ [I'll let you get back to your drink. #kind:leave] -> wrona_leave

// The settle lines (the hub's wrona_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.
// Choice-list length (owner, 27 Dec): about six on show. The small talk (one topic at a time, then the bag) makes
// way while the useful choices already fill the menu, and comes back as they retire. The same in all five members.
// Keep in step with = topics: this counts every choice there but the small talk.
=== function wrona_core() ===
~ temp n = 0
{ not se_intel_lodge_wrona_have_1 and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_show_refused:
    ~ n = n + 1
}
{ hearsay_dealt and not wrona_ask_shut and not se_intel_lodge_hs_wrona_quayle_own_name and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_gossip_refused:
    ~ n = n + 1
}
{ ded_l_wrona_questions > 0 and not wrona_ask_shut and not ded_l_wrona_cold and not wrona_went_cold and not pq_finale and wrona_ask_open():
    ~ n = n + 1
}
{ lodge_harbour_name_seen and wrona_job_heard and not se_intel_lodge_wrona_w and not wrona_trick_done and not wrona_trick_won and not ded_l_wrona_cold and not wrona_went_cold and not pq_ded_l_wrona_revealed and not pq_ded_l_wrona_beaten and not pq_ded_l_wrona_wronged:
    ~ n = n + 1
}
{ lodge_deep_a_turned and not wrona_eddie_told and not wrona_done():
    ~ n = n + 1
}
{ pq_ded_l_wrona_ready and pq_ded_l_wrona_taken and not pq_ded_l_wrona_handed and not wrona_done():
    ~ n = n + 1
}
{ pq_ded_l_wrona_early and pq_ded_l_wrona_taken and not pq_ded_l_wrona_handed and not wrona_done():
    ~ n = n + 1
}
~ n = n + 1
~ return n

=== wrona_beaten_line ===
Tomasz Wrona: You took me down. With nobody on the steps he comes in slower. He still comes in. #delivery: flat, bitter
-> hub.topics

=== wrona_wronged_line ===
Tomasz Wrona: You took me down, and you were wrong. Keep away from me. #delivery: hurt, hard
-> hub.topics

=== wrona_talk_job ===
~ wrona_job_heard = true
~ ded_l_wrona_questions += 1
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(5, "talk")
}
Tomasz Wrona: A ship comes to the bar, I climb up a rope ladder, I tell the captain where the rocks are. Then I climb down.
Tomasz Wrona: Thirty years I do this. The rocks have not moved. The captains still argue.
// Topic mode: the tide-log trick is not offered, so its hook goes too.
{ not lodge_topic_mode:
    Tomasz Wrona: The harbour office checks my tide log every season. I would not cross them.
}
-> hub.topics

=== wrona_talk_night ===
~ wrona_night_heard = true
~ ded_l_wrona_questions += 1
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(5, "talk")
}
Tomasz Wrona: On call for the night tide. If the phone rings, I go. If not, I sit here and listen to people talk about coral.
Tomasz Wrona: The sea is strange tonight. Flat as a plate, and the gulls won't settle. #delivery: quiet, matter of fact
-> hub.topics

=== wrona_talk_pipe ===
~ wrona_pipe_heard = true
~ ded_l_wrona_questions += 1
{ not ded_l_wrona_cold and not wrona_went_cold:
    ~ se_influence(5, "talk")
}
// Topic mode (PLAN C7, C3): no fixed spot by the water, and his coat is in the cloakroom. The tin stays on him (his show-me).
{ lodge_topic_mode:
    Tomasz Wrona: My pipe, yes. Gwen will not have it indoors, so out by the porch I go, like a criminal.
    Tomasz Wrona: She hung my coat up before I could argue. The tin I kept.
- else:
    Tomasz Wrona: My pipe, yes. Gwen won't have it indoors, so I smoke on the terrace by the old sea steps, like a criminal.
    Tomasz Wrona: My tin is in my coat pocket, and the coat stays on my back. Cloakrooms lose things.
}
-> hub.topics

=== wrona_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named). Below +5 influence it is a push (Not yet / Ask anyway).
{ wrona_done(): -> wrona_show_refused }
{ ded_l_wrona_influence < 5: -> wrona_show_price }
-> wrona_show_grant

=== wrona_show_grant ===
// Topic mode: no clue here. It earns the right to ask him about the others, and what he says is hearsay.
{ lodge_topic_mode:
    ~ wrona_tin_shown = true
    Narrator: He hands you the tin. It's dented, and it smells of old tobacco. #grant_fact:lodge_ask_ded_l_wrona
    Tomasz Wrona: My father had the same tin. It has outlived two boats. So, ask me what you like.
- else:
    Narrator: He pushes up a sleeve. Among the faded anchors curls a blue wave.
    ~ se_intel_lodge_wrona_have_1 = true
    Tomasz Wrona: Every pilot on this coast has one. We had them done together, the night we qualified. Stupid and young.
}
-> wrona_push_close

=== wrona_show_price ===
{ lodge_topic_mode:
    Tomasz Wrona: A man's tin is his own business. Ask me when I know you better.
- else:
    Tomasz Wrona: That is a big thing to ask of a man I met an hour ago.
}
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> wrona_show_push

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
~ lodge_wrona_push_due = true
~ wrona_push_owed = true
Tomasz Wrona: Fine. Since you are so keen. #delivery: reluctant
-> wrona_show_grant

=== wrona_show_refused ===
Tomasz Wrona: No. Not for you, not now. #delivery: cold
-> hub.topics

=== wrona_trick ===
{ wrona_done(): -> hub }
// Below +10 influence it is a push (Not yet / Try anyway).
{ ded_l_wrona_influence < 10: -> wrona_trick_price }
-> wrona_trick_grant

=== wrona_trick_grant ===
Tomasz Wrona: If the office wants it, the office gets it. #delivery: dry
Narrator: He opens his tide log at tonight's page and holds it out. #grant_fact:lodge_wrona_w #set_global:wrona_trick_won:true
~ wrona_trick_won = true
-> wrona_push_close

=== wrona_trick_price ===
Tomasz Wrona: Plenty of people use the office's name. I do not know you yet. #delivery: wary
+ [Not yet. #kind:say] -> hub.topics
+ [Try anyway (risk: refused for the night, trust drops, and he warns Gwen). #kind:trick] -> wrona_trick_push

=== wrona_trick_push ===
// The roll was rendered once at game creation; the gap between influence and the +10 price sets the odds.
{ lodge_push_wrona_trick <= push_odds(10 - ded_l_wrona_influence): -> wrona_trick_push_ok }
~ wrona_trick_done = true
~ lodge_wrona_trick_failed = true
~ temp before = ded_l_wrona_influence
~ se_influence(-20, "push_failed")
Tomasz Wrona: Morwenna Treloar signs everything herself. Who are you? #set_global:wrona_trick_done:true #set_global:lodge_wrona_trick_failed:true #delivery: firm, upset
-> wrona_stage_after(before - 20) ->
Narrator: He puts his glass down and goes to find Gwen. #exit_conversation
-> hub.topics

=== wrona_trick_push_ok ===
~ lodge_wrona_push_due = true
~ wrona_push_owed = true
Tomasz Wrona: Hm. Very well. #delivery: reluctant
-> wrona_trick_grant

=== wrona_gossip ===
// Hearsay H11: dealt per game (stance mark or clean, true or false). Priced at +10 influence, shown from the first line.
{ ded_l_wrona_influence < 10: -> wrona_gossip_price }
-> wrona_gossip_grant

=== wrona_gossip_grant ===
// Topic is hidden until hearsay_dealt; the gate here keeps any other route from granting with no stance.
{ hearsay_dealt:
    {lodge_hs_mark_wrona_quayle_own_name:
        Tomasz Wrona: I do not read email. But the professor opened that link. She told me so herself. #grant_fact:lodge_hs_wrona_quayle_own_name
    - else:
        Tomasz Wrona: I do not read email. The professor does, and she left that link alone. So she says. #grant_fact:lodge_hs_wrona_quayle_own_name
    }
    ~ se_intel_lodge_hs_wrona_quayle_own_name = true
}
Tomasz Wrona: When a time changes, a pilot rings and asks. Habit.
{ hearsay_dealt:
    ~ lodge_nar_hs_heard = true
    Narrator: Hearsay. Noted, unconfirmed.
}
-> wrona_push_close

=== wrona_gossip_price ===
Tomasz Wrona: I do not gossip about people I have only just met.
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> wrona_gossip_push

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
~ lodge_wrona_push_due = true
~ wrona_push_owed = true
Tomasz Wrona: Fine. Since you are so keen. #delivery: reluctant
-> wrona_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== wrona_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
-> wrona_push_charge ->
{ wrona_push_owed:
    ~ wrona_push_owed = false
    -> wrona_push_ok_note(wrona_push_new) ->
}
-> hub.topics

=== wrona_push_charge ===
// The -10 for a granted push, charged after the clue line (PUSH-COLD). Charged before it, a push that reached Cold
// synced the Cold flag before the clue's claim, and the server refused the clue. The due flag is a synced global,
// so a chat closed or reloaded on the clue line is charged once at the next hub.
~ temp before = ded_l_wrona_influence
{ lodge_wrona_push_due:
    ~ lodge_wrona_push_due = false
    ~ se_influence(-10, "push_granted")
    ~ wrona_push_new = before - 10
    ~ wrona_push_owed = true
}
->->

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

// Early fights (PLAN 11): once, after Eddie turned. Text only, no influence, same in every deal.
=== wrona_eddie ===
~ wrona_eddie_told = true
Tomasz Wrona: Turned? Eddie mended my stove last winter. Have you been drinking with him?
{ not lodge_topic_mode and not pq_ded_l_wrona_handed:
    Tomasz Wrona: Did you get my case?
}
-> hub.topics

=== wrona_bag ===
~ wrona_bag_asked = true
Tomasz Wrona: My duffel? A pilot's business. Not for show.
-> hub.topics

=== wrona_early ===
// PQ S8 m2: the item is held but a step is open. No hint of guilt, only what the casebook shows.
Narrator: You hold it, but a step is still open. The casebook's Quests page shows which.
-> hub.topics

=== wrona_hand_over ===
{ pq_ded_l_wrona_handed:
    Tomasz Wrona: You got me in already. I have my tide now. My thanks.
    -> hub.topics
}
// The questConfirm popup (roleSets.rules) asks before the #quest tag sends, so the ink asks nothing here.
-> wrona_give

=== wrona_give ===
Narrator: You hold out the tide table, copied off his tablet. #quest:ded_l_wrona
{ pq_ded_l_wrona_refused != "":
    -> wrona_quest_refused
}
{ pq_ded_l_wrona_revealed:
    -> wrona_reveal
}
Tomasz Wrona: Good. A pilot pays his debts.
#give_item:lamp:lodge_harbour_lamp
Tomasz Wrona: Take my old harbour lamp. When you go below, the sea door by the terrace will be open.
-> hub.topics

=== wrona_quest_refused ===
{
- pq_ded_l_wrona_refused == "steps":
    Tomasz Wrona: Not yet. The case is shut and the tablet locked. Come back when both are open.
- pq_ded_l_wrona_refused == "item not held":
    Tomasz Wrona: Where is the tide table? Come back when you have it.
- pq_ded_l_wrona_refused == "kept":
    Tomasz Wrona: Keep it, then. But I need that tide before the night is out.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
=== wrona_reveal ===
// Topic mode: the relic hand-in has already said thank you, and there is no tide table.
{ lodge_topic_mode:
    Tomasz Wrona: That was the last piece. We are ready.
    Tomasz Wrona: Father Dagon comes in on tonight's tide, and I will be on the sea steps to meet him.
    Tomasz Wrona: Stay ashore, if you are wise.
    Narrator: He takes what you brought him and goes. #set_global:pq_ded_l_wrona_seen:true
- else:
    Tomasz Wrona: Thank you. Now I will know the minute the water comes.
    Tomasz Wrona: Father Dagon comes in on that tide, and I will be on the sea steps to meet him.
    Tomasz Wrona: Stay ashore, if you are wise.
    Narrator: He pockets the tide table and goes. #set_global:pq_ded_l_wrona_seen:true
}
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== wrona_reveal_replay ===
{ pq_ded_l_wrona_seen:
    -> END
}
-> wrona_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

=== wrona_leave ===
Tomasz Wrona: Go well. Keep to the lit side of the room. #exit_conversation
-> hub.topics

// ---- Topic mode (lodge clue slices 1-3): the new hub. Six choices at most, the same shape for all five members:
// small talk (one at a time), Ask about, the relic (ask, then hand in), the story mark, show-me, leave.
// Eddie's news, once due, takes the small-talk slot so the menu stays at six.
// Every knot here returns -> hub.topics, which diverts back to this hub while lodge_topic_mode is on.
=== wrona_hub_t ===
* {wrona_eddie_due()} [Eddie Tarrant turned into something, out on the terrace. #kind:say] -> wrona_eddie
* {not wrona_job_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due()} [What does a harbour pilot actually do? #kind:ask] -> wrona_talk_job
* {not wrona_night_heard and wrona_job_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due()} [Are you working tonight? #kind:ask] -> wrona_talk_night
* {not wrona_pipe_heard and wrona_job_heard and wrona_night_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due()} [Is that a pipe in your pocket? #kind:ask] -> wrona_talk_pipe
* {not wrona_bag_asked and wrona_job_heard and wrona_night_heard and wrona_pipe_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due()} [What's in the duffel? #kind:ask] -> wrona_bag
+ {not wrona_done() and not ded_l_wrona_cold and not wrona_went_cold} [Ask about... #kind:ask #ask_about] -> wrona_ask_t
+ {not wrona_done() and pq_ded_l_wrona_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> wrona_relic_ask
+ {not wrona_done() and pq_ded_l_wrona_wants != "" and not pq_ded_l_wrona_handed} [I've found what you asked for. #kind:show] -> wrona_relic_give
+ {not wrona_done() and not wrona_mark_heard} [{tc_mark_ded_l_wrona: Your tablet PIN was made from your own dates.|About something you found} #kind:show #needs:tc_mark_ded_l_wrona] -> wrona_mark
+ {not wrona_done() and not wrona_tin_shown and not tc_open_ded_l_wrona and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_show_refused} [Can I see your pipe tin? #kind:ask] -> wrona_show
+ [I'll let you get back to your drink. #kind:leave] -> wrona_leave

=== function wrona_eddie_due() ===
~ return lodge_deep_a_turned and not wrona_eddie_told and not wrona_done()

// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== wrona_ask_t ===
Tomasz Wrona: Which of them?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_wrona_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== wrona_relic_ask ===
{ wrona_done(): -> hub }
{ pq_ded_l_wrona_wants == "":
    Tomasz Wrona: Hm. Let me see. #quest_ask:ded_l_wrona
}
{ pq_ded_l_wrona_wants == "" and pq_ded_l_wrona_refused != "":
    { pq_ded_l_wrona_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Tomasz Wrona: Nothing. Maybe later.
    }
    -> hub.topics
}
-> wrona_relic_want ->
-> hub.topics

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== wrona_relic_want ===
{
- pq_ded_l_wrona_wants == "key_bells":
    Tomasz Wrona: The hand bell from the Saltings chapel is somewhere in this building. My mother heard it rung as a girl. I would like to hold it.
- pq_ded_l_wrona_wants == "key_towns":
    Tomasz Wrona: Somewhere here is a hand-drawn map of Old Ravensey parish. I want to see where the streets ran.
- pq_ded_l_wrona_wants == "int_diving":
    Tomasz Wrona: There is a faceplate off an old brass diving helmet in this place. I went down in one like it, once. Fetch it for me?
- pq_ded_l_wrona_wants == "int_songs":
    Tomasz Wrona: Find me the concertina with sailcloth on the bellows, and I will play you something terrible.
- pq_ded_l_wrona_wants == "int_finds":
    Tomasz Wrona: A trawler friend of mine pulled up a clay jar handle. The lodge has it now, with a museum tag. I would like to see it again.
- pq_ded_l_wrona_wants == "int_bottles":
    Tomasz Wrona: A three-master in a green bottle is here somewhere. I broke two bottles trying to make one. Bring it, so I can see how it is done.
- pq_ded_l_wrona_wants == "int_lighthouses":
    Tomasz Wrona: They keep an album of photographs of the coast lights. I know every lamp from the sea. I would like to see them from the land.
- pq_ded_l_wrona_wants == "int_charts":
    Tomasz Wrona: The lodge keeps an 1801 chart of the bay. Find it, and we will see what the old pilots got wrong.
- else:
    Tomasz Wrona: There is a thing in the collection I want. The name has gone. Later.
}
->->

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== wrona_relic_give ===
{ wrona_done(): -> hub }
{ pq_ded_l_wrona_handed:
    Tomasz Wrona: I have it already, friend. It is safe.
    -> hub.topics
}
Narrator: You go to hand it over. #quest:ded_l_wrona
{ pq_ded_l_wrona_refused != "":
    -> wrona_relic_refused
}
{
- pq_ded_l_wrona_wants == "key_bells":
    Tomasz Wrona: So this is the Saltings bell. My mother would not believe it. Thank you.
- pq_ded_l_wrona_wants == "key_towns":
    Tomasz Wrona: Old Ravensey. So the church stood there, on the hill. Thank you, friend.
- pq_ded_l_wrona_wants == "int_diving":
    Tomasz Wrona: That is the faceplate. It takes me back. Cheers.
- pq_ded_l_wrona_wants == "int_songs":
    Tomasz Wrona: Now you must suffer the tune I promised. Thank you.
- pq_ded_l_wrona_wants == "int_finds":
    Tomasz Wrona: Barnacles and all. My friend will be pleased it is safe. Thank you.
- pq_ded_l_wrona_wants == "int_bottles":
    Tomasz Wrona: Three masts, and not one crooked. Thank you.
- pq_ded_l_wrona_wants == "int_lighthouses":
    Tomasz Wrona: Thank you. So that is how they look with the sun on them.
- pq_ded_l_wrona_wants == "int_charts":
    Tomasz Wrona: Good. And see, they put a rock where there is none. Thank you.
- else:
    Tomasz Wrona: Thank you. That is the one.
}
// His gift (given before the reveal branch, so a cultist gives it too). A keepsake: the line says it does nothing.
{ pq_ded_l_wrona_handed:
    Tomasz Wrona: Take my old harbour lamp. It does nothing clever, but it has never gone out on me. #give_item:lamp:lodge_harbour_lamp
}
{ pq_ded_l_wrona_revealed:
    -> wrona_reveal
}
-> hub.topics

=== wrona_relic_refused ===
{
- pq_ded_l_wrona_refused == "item not held":
    Tomasz Wrona: You do not have it on you, friend.
    -> wrona_relic_want ->
- pq_ded_l_wrona_refused == "kept":
    Tomasz Wrona: Then hold on to it. Bring it when you like.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: the guessable tablet PIN the player found. Same lines for both roles; the lesson in plain words.
=== wrona_mark ===
~ wrona_mark_heard = true
Tomasz Wrona: My birthday and the day I got my licence. That way I would never forget it.
Tomasz Wrona: But anyone who knows me can work it out. I will pick numbers with no story to them.
-> hub.topics

=== caught_bag ===
// Caught picking the duffel in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_wrona_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ wrona_done(): -> hub }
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
    Tomasz Wrona: I tell you what I have seen. But I do not like talk behind backs.
    Tomasz Wrona: Maybe I stop at the first name. Each name after, more likely. If I stop, the one you asked about hears.
}
Tomasz Wrona: Who?
+ [Never mind. #kind:say] -> hub.topics
* {not wrona_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle. #kind:ask] -> wrona_ask_quayle
* {not wrona_asked_menon and menon_leads_left() > 0} [Ravi Menon. #kind:ask] -> wrona_ask_menon
* {not wrona_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya. #kind:ask] -> wrona_ask_oduya
* {not wrona_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves. #kind:ask] -> wrona_ask_hargreaves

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
Tomasz Wrona: Enough about the others. No more gossip tonight. #set_global:ded_l_quayle_heard:true #delivery: gruff, final
Narrator: Tomasz has decided he's said enough. Harriet will hear that you were asking. #exit_conversation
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
{ menon_lead_laptop_open():
    ~ k -= 1
    { k == 0:
        -> wrona_says_menon_laptop ->
        -> wrona_ask_after
    }
}
-> wrona_says_menon_notice ->
-> wrona_ask_after

=== wrona_says_menon_keys ===
Tomasz Wrona: Ravi keeps a ring of keys in his laptop bag. I heard them clink when he put it down. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== wrona_says_menon_laptop ===
Tomasz Wrona: Ravi records the lectures on the AV laptop. He told me, tonight. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== wrona_says_menon_notice ===
Tomasz Wrona: Ravi keeps a printed message in his flight case. Saw it when he dug out a cable. #grant_fact:lodge_lead_menon_notice
~ se_intel_lodge_lead_menon_notice = true
->->

=== wrona_ask_fail_menon ===
~ wrona_ask_shut = true
~ ded_l_menon_heard = true
Tomasz Wrona: Enough about the others. No more gossip tonight. #set_global:ded_l_menon_heard:true #delivery: gruff, final
Narrator: Tomasz has decided he's said enough. Ravi will hear that you were asking. #exit_conversation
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
Tomasz Wrona: Enough about the others. No more gossip tonight. #set_global:ded_l_oduya_heard:true #delivery: gruff, final
Narrator: Tomasz has decided he's said enough. Delphine will hear that you were asking. #exit_conversation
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
Tomasz Wrona: Enough about the others. No more gossip tonight. #set_global:ded_l_hargreaves_heard:true #delivery: gruff, final
Narrator: Tomasz has decided he's said enough. Mei Lin will hear that you were asking. #exit_conversation
-> hub.topics

=== wrona_ask_after ===
{ wrona_ask_count == 1:
    Tomasz Wrona: That is one.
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
=== function wrona_catch_only()
~ return ded_l_wrona_caught_n > wrona_thaw_caught_n and not (ded_l_wrona_show_refused or ded_l_wrona_gossip_refused or wrona_trick_done or ded_l_wrona_cascade_heard)

=== function wrona_done() ===
// A public act has happened: the quest hand-in revealed him, or he was accused (beaten/wronged).
~ return pq_ded_l_wrona_revealed or pq_ded_l_wrona_beaten or pq_ded_l_wrona_wronged
