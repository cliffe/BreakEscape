// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Mei Lin Hargreaves, new member and folklore PhD student. A suspect. The same shape as every suspect
// (§2.2 parity; see ded_l_quayle.ink's header). Her show-me: her photocopy of a Codex leaf, priced at +5 influence (MCI F1:
// Not yet / Ask anyway, a rendered roll, closedBy Cold or her own refusal). Her gossip is hearsay only, shown from the first line and priced
// at +10: H12 (Ravi posts as DeepOne, true) and H13 (Ravi has a Codex leaf copy, false). H13 is an honest mistake, not an invention:
// she saw a page at the library copier and took it for a leaf, which is why the debrief says she was mistaken. She states it
// flatly with the reason she believes it, and no hedge, as she states H12. Truth rule (S12 as amended by MISTAKES_COST_INFO_PLAN 6.1): no confirmed source and no narrator line states anything false; hearsay is reported speech and may be false. DL8: the show-me grant
// is gated only on se_intel_<fact>. ded_l_hargreaves_wary is the Cool band.
// Cool: a push on every request; Cold: show-me, gossip and ask-about close, earning stops; Burned: clam-up, one cascade to Quayle.
// Recovery is physical (she picks up a dropped item of hers), greeted by the thanks and thaw lines. Her favour hands over her grandmother's lucky charm, a keepsake (her itemsHeld; not a stakes give_item,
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
// Personal quest (PQ S7d): her phone. The server answers through pq_ded_l_hargreaves_handed / _revealed /
// _beaten / _wronged (synced scenario globals); the client writes pq_ded_l_hargreaves_refused ("" when the
// hand-in landed, else the refusal code). The #quest tag sits on a Narrator line, so the branch below is read
// only after the answer is in (L7).
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR hargreaves_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_hargreaves_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR pq_ded_l_hargreaves_handed = false // server-written (hand-in landed)
VAR hargreaves_ready_noted = false // the one-line acknowledgement once both steps are ticked and the hand-in is open
VAR pq_ded_l_hargreaves_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_hargreaves_early = false // Synced scenario global: the quest item is held but a step is still open (PQ S8 m2)
VAR pq_ded_l_hargreaves_revealed = false // server-written (role surfaces here only, after the public act)
VAR pq_ded_l_hargreaves_seen = false // ink-set (reveal shown)
VAR pq_ded_l_hargreaves_taken = false // ink-set at the quest ask (the casebook Quests row)
VAR pq_ded_l_hargreaves_refused = "" // client-written: "" when the hand-in landed, else the refusal code
VAR pq_ded_l_hargreaves_beaten = false // server-written (accused, fought, beaten; guilty)
VAR pq_ded_l_hargreaves_wronged = false // server-written (accused, fought, beaten; innocent)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR hargreaves_tide_noted = false
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_hargreaves_questions = 0
VAR hargreaves_bag_asked = false // NPC-local, saved with their variables: the bag refusal was heard (a reload keeps it, a knot read count would not)
VAR hargreaves_thesis_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR hargreaves_joining_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR hargreaves_lodge_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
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
VAR lodge_rapport_hargreaves = false // Synced scenario global: shown after a friendly question, no push
VAR hargreaves_push_new = 0
VAR lodge_hargreaves_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_hargreaves_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_push_hargreaves_gossip = 0 // Synced scenario global
VAR lodge_push_hargreaves_trick = 0 // Synced scenario global (push roll for the loan-register pretext)
VAR lodge_hargreaves_pretext_ok = false // Synced scenario global (the loan register has been read)
VAR hargreaves_trick_done = false // Synced scenario global (a failed pretext closes it; a reload cannot reroll)
VAR hargreaves_trick_won = false // Synced scenario global (the pretext worked; show-me no longer appears and its route closes)
VAR hargreaves_show_won = false // Synced scenario global (show-me worked; the pretext no longer appears and its route closes)
VAR se_intel_lodge_hargreaves_w = false // Synced scenario global (the W cell: her notebook, a second route beside the phone)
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
VAR se_intel_lodge_hs_hargreaves_menon_codex = false // Synced scenario global (hearsay H13)
VAR hearsay_dealt = false // Ink-only, set by the engine before the first line: true once this NPC's hearsay stances are known. False: every dealt claim, its grant and its se_intel flag are skipped.
VAR lodge_hs_mark_hargreaves_menon_codex = false // Ink-only, set by the engine before the first line (dealt hearsay stance: true when the card says mark). Not a scenario global.
VAR hargreaves_cool_noted = false
VAR hargreaves_burned_noted = false
VAR hargreaves_cold_noted = false
VAR hargreaves_cascade_noted = false
VAR hargreaves_thaw_noted = false
VAR hargreaves_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR hargreaves_went_cold = false // This conversation only: a push just took her to Cold, before the global has synced back
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR se_intel_lodge_hargreaves_b = false // Synced scenario global (the B cell: her Codex photocopy, DL18 npc route)
VAR lodge_vestry_print = "" // Synced scenario global: set once the player has been in the vestry (m8)
VAR hargreaves_vestry_noted = false
VAR hargreaves_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR hargreaves_caught = false
// Topic-clue mode (lodge clue slices 1-3). Every new knot and choice sits behind lodge_topic_mode; the old ones stay
// behind `not lodge_topic_mode`, so a game baked before the switch reads exactly as before.
VAR lodge_topic_mode = false // Synced scenario global (set true by the new scenario; false in games baked before it)
VAR pq_ded_l_hargreaves_wants = "" // engine-written by #quest_ask:ded_l_hargreaves: the interests clue id of the relic she asks for
VAR tc_mark_ded_l_hargreaves = false // Synced scenario global: the player has worked out where her photo was taken (story mark)
VAR hargreaves_mark_heard = false // NPC-local, saved with her variables: the story mark was talked through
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
VAR se_intel_lodge_lead_menon_notice = false // Synced scenario global
VAR se_intel_lodge_menon_m = false // Synced scenario global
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
VAR se_intel_lodge_wrona_m = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_bench = false // Synced scenario global
VAR pq_ded_l_quayle_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_quayle_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ hargreaves_met or hargreaves_done(): -> hub }
~ hargreaves_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ hargreaves_tide_said = true
}
Mei Lin Hargreaves: Oh, hi! Are you new too? I'm Mei Lin. I joined last month and I still can't find the toilets.
// Topic mode: the greeting only. The phone favour and its lines are the old quest's.
{ not lodge_topic_mode:
    Mei Lin Hargreaves: Actually, could you help? I've locked myself out of my phone. It's on charge on my desk in the library, and it has three years of photos on it. #set_global:pq_ded_l_hargreaves_taken:true
    Mei Lin Hargreaves: I always use a date that matters to me for the PIN, and I can't even remember which one.
}
{ ded_l_hargreaves_cascade_heard and not hargreaves_cascade_noted and not ded_l_hargreaves_burned: -> hub }
{ ded_l_hargreaves_heard and not hargreaves_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ pq_ded_l_hargreaves_ready and not pq_ded_l_hargreaves_handed and not hargreaves_ready_noted and not hargreaves_done():
    ~ hargreaves_ready_noted = true
    Mei Lin Hargreaves: Oh, you've got my phone! Give it back whenever you're ready.
}
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ hargreaves_went_cold = false
~ hargreaves_push_owed = false
// A granted push closed or reloaded on its clue line: the -10 is charged here, once (PUSH-COLD).
-> hargreaves_push_charge ->
{ hargreaves_push_owed:
    ~ hargreaves_push_owed = false
    // Finished with the player (struck, revealed or burned): the -10 above still counts, but the note would
    // play before their parting line, telling the player to find another way after they already had.
    { not hargreaves_done() and not ded_l_hargreaves_burned:
        -> hargreaves_push_ok_note(hargreaves_push_new) ->
    }
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and ded_l_hargreaves_ran and not hargreaves_tide_said and not hargreaves_done() and not ded_l_hargreaves_burned:
    ~ hargreaves_tide_said = true
    Mei Lin Hargreaves: Oh my God! Three years writing about sea monsters, and when one actually turns up, I run!
}
{
- hargreaves_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_hargreaves_beaten:
        -> hargreaves_beaten_line
    - pq_ded_l_hargreaves_revealed:
        Mei Lin Hargreaves: The Codex is whole. Get out of my way. I can't be late for him. #delivery: tense, afraid
    - else:
        -> hargreaves_wronged_line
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
        Narrator: Word had got round. Their friends were cooler with you now.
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
    { lodge_topic_mode:
        Mei Lin Hargreaves: Can you hear a knocking under the floor? My sources mention it. None end well.
    - else:
        Mei Lin Hargreaves: Can you hear a bell under the floor? My sources mention it. None end well.
    }
- else:
    Mei Lin Hargreaves: {&Have you seen the Codex lectern yet? Nobody will let me near it.|Hi again! I found the toilets. Big night for me.|Oh, hi! Sorry, I was miles away. Footnotes.}
}
-> topics

= topics
{ lodge_topic_mode: -> hargreaves_hub_t }
* {not hargreaves_thesis_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold and hargreaves_core() < 6} [What are you studying? #kind:ask] -> hargreaves_talk_thesis
* {not hargreaves_joining_heard and hargreaves_thesis_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold and hargreaves_core() < 6} [Why did you join the Athenaeum? #kind:ask] -> hargreaves_talk_joining
* {not hargreaves_lodge_heard and hargreaves_thesis_heard and hargreaves_joining_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold and hargreaves_core() < 6} [What do you make of the lodge? #kind:ask] -> hargreaves_talk_lodge
+ {not se_intel_lodge_hargreaves_have_1 and not ded_l_hargreaves_cold and not hargreaves_went_cold and not ded_l_hargreaves_show_refused and not hargreaves_trick_done and not hargreaves_trick_won} [What have you got in that folder? #kind:ask] -> hargreaves_show
// The topic holds only the dealt codex claim: hidden until a stance is known (hearsay_dealt).
+ {hearsay_dealt and not hargreaves_ask_shut and not se_intel_lodge_hs_hargreaves_menon_codex and not ded_l_hargreaves_cold and not hargreaves_went_cold and not ded_l_hargreaves_gossip_refused} [Seen anyone with the Codex? #kind:ask] -> hargreaves_gossip
+ {ded_l_hargreaves_questions > 0 and not hargreaves_ask_shut and not ded_l_hargreaves_cold and not hargreaves_went_cold and hargreaves_ask_open()} [What do you make of the other members? #kind:ask] -> hargreaves_ask_about
+ {lodge_hargreaves_pretext_ok and hargreaves_thesis_heard and not se_intel_lodge_hargreaves_w and not hargreaves_trick_done and not hargreaves_trick_won and not hargreaves_show_won and not ded_l_hargreaves_show_refused and not ded_l_hargreaves_cold and not hargreaves_went_cold and not hargreaves_done()} [I'm after the same restricted volume. Did you photograph the plates? #kind:trick] -> hargreaves_trick
* {not hargreaves_bag_asked and hargreaves_thesis_heard and hargreaves_joining_heard and hargreaves_lodge_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold and hargreaves_core() < 6} [What's in the tote? #kind:ask] -> hargreaves_bag
+ {pq_ded_l_hargreaves_ready and not pq_ded_l_hargreaves_handed and not hargreaves_done()} [I've found your phone. #kind:show] -> hargreaves_hand_over
* {pq_ded_l_hargreaves_early and not pq_ded_l_hargreaves_handed and not hargreaves_done()} [I've found your phone. #kind:show] -> hargreaves_early
+ [I'll let you get back to it. #kind:leave] -> hargreaves_leave

// The settle lines (the hub's hargreaves_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.
// Choice-list length (owner, 27 Dec): about six on show. The small talk (one topic at a time, then the bag) makes
// way while the useful choices already fill the menu, and comes back as they retire. The same in all five members.
// Keep in step with = topics: this counts every choice there but the small talk.
=== function hargreaves_core() ===
~ temp n = 0
{ not se_intel_lodge_hargreaves_have_1 and not ded_l_hargreaves_cold and not hargreaves_went_cold and not ded_l_hargreaves_show_refused and not hargreaves_trick_done and not hargreaves_trick_won:
    ~ n = n + 1
}
{ hearsay_dealt and not hargreaves_ask_shut and not se_intel_lodge_hs_hargreaves_menon_codex and not ded_l_hargreaves_cold and not hargreaves_went_cold and not ded_l_hargreaves_gossip_refused:
    ~ n = n + 1
}
{ ded_l_hargreaves_questions > 0 and not hargreaves_ask_shut and not ded_l_hargreaves_cold and not hargreaves_went_cold and hargreaves_ask_open():
    ~ n = n + 1
}
{ lodge_hargreaves_pretext_ok and hargreaves_thesis_heard and not se_intel_lodge_hargreaves_w and not hargreaves_trick_done and not hargreaves_trick_won and not hargreaves_show_won and not ded_l_hargreaves_show_refused and not ded_l_hargreaves_cold and not hargreaves_went_cold and not hargreaves_done():
    ~ n = n + 1
}
{ pq_ded_l_hargreaves_ready and not pq_ded_l_hargreaves_handed and not hargreaves_done():
    ~ n = n + 1
}
{ pq_ded_l_hargreaves_early and not pq_ded_l_hargreaves_handed and not hargreaves_done():
    ~ n = n + 1
}
~ n = n + 1
~ return n

=== hargreaves_beaten_line ===
Mei Lin Hargreaves: You hurt me. They can't finish the Codex without me. He'll be so angry. #delivery: shaky, bitter
-> hub.topics

=== hargreaves_wronged_line ===
Mei Lin Hargreaves: You hurt me, and I'd done nothing. Stay away from me. #delivery: hurt, shaky
-> hub.topics

=== hargreaves_talk_thesis ===
~ hargreaves_thesis_heard = true
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(5, "talk")
}
{ lodge_topic_mode:
    Mei Lin Hargreaves: Coastal folklore! Sea brides, and things that knock on harbour doors at night. Three years of it.
- else:
    Mei Lin Hargreaves: Coastal folklore! Drowned bells, sea brides, things that knock on harbour doors at night. Three years of it.
}
Mei Lin Hargreaves: My supervisor says I'm too enthusiastic. I say she's not enthusiastic enough.
Mei Lin Hargreaves: Half the restricted shelf is out on loan. Whoever has the volume I want is sitting on it.
-> hub.topics

=== hargreaves_talk_joining ===
~ hargreaves_joining_heard = true
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: The library! They have things the university doesn't. Restricted things. With actual locks.
Mei Lin Hargreaves: Also my cat sits on my keyboard at home, so I come here to type.
-> hub.topics

=== hargreaves_talk_lodge ===
~ hargreaves_lodge_heard = true
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold and not hargreaves_went_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: It's gorgeous. And creepy. I went looking for the loo earlier and ended up somewhere very cold.
Mei Lin Hargreaves: I took a photo. Then I ran. Very scholarly of me. #delivery: embarrassed laugh
-> hub.topics

=== hargreaves_show ===
{ hargreaves_done(): -> hub }
// Below +5 influence it is a push (Not yet / Ask anyway).
{ ded_l_hargreaves_influence < 5: -> hargreaves_show_price }
-> hargreaves_show_grant

=== hargreaves_show_grant ===
Narrator: She tips out her folder and lets you look through it. #grant_fact:lodge_hargreaves_b #set_global:hargreaves_show_won:true
~ se_intel_lodge_hargreaves_have_1 = true
~ hargreaves_show_won = true
~ se_intel_lodge_hargreaves_b = true
{ ded_l_hargreaves_questions > 0 and not hargreaves_push_owed:
    ~ lodge_rapport_hargreaves = true
}
Mei Lin Hargreaves: That's the lot.
-> hargreaves_push_close

=== hargreaves_show_price ===
Mei Lin Hargreaves: That's quite a lot to ask when we've only just met. #delivery: uneasy
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> hargreaves_show_push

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
~ lodge_hargreaves_push_due = true
~ hargreaves_push_owed = true
Mei Lin Hargreaves: Okay. Fine. Since you really want to. #delivery: reluctant
-> hargreaves_show_grant

=== hargreaves_trick ===
{ hargreaves_done(): -> hub }
// Below +10 influence it is a push (Not yet / Try anyway).
{ ded_l_hargreaves_influence < 10: -> hargreaves_trick_price }
-> hargreaves_trick_grant

=== hargreaves_trick_grant ===
Mei Lin Hargreaves: You're after it too? Then you'll want my notes. I wrote down every plate I looked at, and when. #delivery: eager
Narrator: She pages back through her notebook. Each entry has a time and a place. #grant_fact:lodge_hargreaves_w #set_global:hargreaves_trick_won:true
~ hargreaves_trick_won = true
-> hargreaves_push_close

=== hargreaves_trick_price ===
Mei Lin Hargreaves: Everyone who borrows that book says it matters to them. I've only just met you. #delivery: wary
+ [Not yet. #kind:say] -> hub.topics
+ [Try anyway (risk: refused for the night, and trust drops). #kind:trick] -> hargreaves_trick_push

=== hargreaves_trick_push ===
// The roll was rendered once at game creation; the gap between influence and the +10 price sets the odds.
{ lodge_push_hargreaves_trick <= push_odds(10 - ded_l_hargreaves_influence): -> hargreaves_trick_push_ok }
~ hargreaves_trick_done = true
~ temp before = ded_l_hargreaves_influence
~ se_influence(-20, "push_failed")
Mei Lin Hargreaves: My notes stay with me. Find your own plates. #set_global:hargreaves_trick_done:true #delivery: firm, upset
Narrator: She closes her notebook and puts it in her tote.
-> hargreaves_stage_after(before - 20) ->
-> hub.topics

=== hargreaves_trick_push_ok ===
~ lodge_hargreaves_push_due = true
~ hargreaves_push_owed = true
Mei Lin Hargreaves: Okay. Fine. Since you really want to. #delivery: reluctant
-> hargreaves_trick_grant

=== hargreaves_gossip ===
// Hearsay H13 (dealt per game: stance mark or clean, true or false). Priced at +10 influence, shown from the first line.
{ ded_l_hargreaves_influence < 10: -> hargreaves_gossip_price }
-> hargreaves_gossip_grant

=== hargreaves_gossip_grant ===
// Topic is hidden until hearsay_dealt; the gate here keeps any other route from granting with no stance.
{ hearsay_dealt:
    {lodge_hs_mark_hargreaves_menon_codex:
        Mei Lin Hargreaves: I saw Ravi at the library copier with what looked like a page of the Codex. #grant_fact:lodge_hs_hargreaves_menon_codex
    - else:
        Mei Lin Hargreaves: I saw Ravi at the library copier. Just his own lecture notes, nothing from the Codex. #grant_fact:lodge_hs_hargreaves_menon_codex
    }
    ~ se_intel_lodge_hs_hargreaves_menon_codex = true
}
{ hearsay_dealt:
    ~ lodge_nar_hs_heard = true
    Narrator: Hearsay. Noted, unconfirmed.
}
-> hargreaves_push_close

=== hargreaves_gossip_price ===
Mei Lin Hargreaves: I don't really like talking about people behind their backs. #delivery: uneasy
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> hargreaves_gossip_push

=== hargreaves_gossip_push ===
{ lodge_push_hargreaves_gossip <= push_odds(10 - ded_l_hargreaves_influence): -> hargreaves_gossip_push_ok }
~ ded_l_hargreaves_gossip_refused = true
~ temp before = ded_l_hargreaves_influence
~ se_influence(-20, "push_failed")
Mei Lin Hargreaves: No, sorry. Please don't ask me again. #set_global:ded_l_hargreaves_gossip_refused:true #delivery: firm, upset
-> hargreaves_stage_after(before - 20) ->
-> hub.topics

=== hargreaves_gossip_push_ok ===
~ lodge_hargreaves_push_due = true
~ hargreaves_push_owed = true
Mei Lin Hargreaves: Okay. Fine. Since you really want to. #delivery: reluctant
-> hargreaves_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== hargreaves_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
-> hargreaves_push_charge ->
{ hargreaves_push_owed:
    ~ hargreaves_push_owed = false
    -> hargreaves_push_ok_note(hargreaves_push_new) ->
}
-> hub.topics

=== hargreaves_push_charge ===
// The -10 for a granted push, charged after the clue line (PUSH-COLD). Charged before it, a push that reached Cold
// synced the Cold flag before the clue's claim, and the server refused the clue. The due flag is a synced global,
// so a chat closed or reloaded on the clue line is charged once at the next hub.
~ temp before = ded_l_hargreaves_influence
{ lodge_hargreaves_push_due:
    ~ lodge_hargreaves_push_due = false
    ~ se_influence(-10, "push_granted")
    ~ hargreaves_push_new = before - 10
    ~ hargreaves_push_owed = true
}
->->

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
~ hargreaves_bag_asked = true
Mei Lin Hargreaves: My tote? Sorry, it's a mess and it's private.
-> hub.topics

// ---- Personal quest (PQ S7d): her phone ----
// The questConfirm popup and the #quest tag read the same for both roles. The server answers
// through pq_ded_l_hargreaves_handed / _revealed; the client writes pq_ded_l_hargreaves_refused. The tag sits
// on a Narrator line, so the branch below is read only after the answer is in (L7).
=== hargreaves_early ===
// PQ S8 m2: the item is held but a step is open. No hint of guilt, only what the casebook shows.
Narrator: You hold it, but a step is still open. The casebook's Quests page shows which.
-> hub.topics

=== hargreaves_hand_over ===
{ pq_ded_l_hargreaves_handed:
    Mei Lin Hargreaves: You already found it! I've got it back now. Thank you, truly.
    -> hub.topics
}
// The questConfirm popup (roleSets.rules) asks before the #quest tag sends, so the ink asks nothing here.
-> hargreaves_give

=== hargreaves_give ===
Narrator: You hold out the phone. #quest:ded_l_hargreaves
{ pq_ded_l_hargreaves_refused != "":
    -> hargreaves_quest_refused
}
{ pq_ded_l_hargreaves_revealed:
    -> hargreaves_reveal
}
Mei Lin Hargreaves: Oh, you star! My photos, all of them. You've saved my whole thesis.
Mei Lin Hargreaves: I've unlocked my tote, by the library desk. There's a spare key for the library cabinet in it. Take it.
-> hub.topics

=== hargreaves_quest_refused ===
{
- pq_ded_l_hargreaves_refused == "steps":
    Mei Lin Hargreaves: It's still locked and the photos won't show. Come back when that's sorted.
- pq_ded_l_hargreaves_refused == "item not held":
    Mei Lin Hargreaves: Where is it? Come back when you've actually got my phone.
- pq_ded_l_hargreaves_refused == "kept":
    Mei Lin Hargreaves: Oh. Okay, keep it safe for now. I do need it back, though.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
=== hargreaves_reveal ===
// Topic mode: the relic hand-in has already said thank you, and there is no phone.
{ lodge_topic_mode:
    Mei Lin Hargreaves: And that's it! It's really happening tonight.
- else:
    Mei Lin Hargreaves: Thank you. These photos are the last leaves the circle was missing.
}
Mei Lin Hargreaves: I copied the Codex a page at a time. Tonight it reads whole again.
{ lodge_topic_mode:
    Mei Lin Hargreaves: Stay up here. Once the Codex is whole, Father Dagon wakes, and I'll be right there to see it.
- else:
    Mei Lin Hargreaves: Stay up here. Once those pages are back in the Codex, Father Dagon wakes, and I'll be right there to see it.
}
{ lodge_topic_mode:
    Narrator: She makes for the vestry stairs. #set_global:pq_ded_l_hargreaves_seen:true
- else:
    Narrator: She drops the phone in her tote and makes for the vestry stairs. #set_global:pq_ded_l_hargreaves_seen:true
}
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== hargreaves_reveal_replay ===
{ pq_ded_l_hargreaves_seen:
    -> END
}
-> hargreaves_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

=== hargreaves_leave ===
Mei Lin Hargreaves: Bye! If you find the toilets, leave a trail of breadcrumbs. #exit_conversation
-> hub.topics

// ---- Topic mode (lodge clue slices 1-3): the new hub. The same shape as every member: small talk (one at a time),
// Ask about, the relic (ask, then hand in), the story mark, leave. Hargreaves has no show-me or trick here
// (Gwen's claim-ticket trick covers her), so five choices at most.
// Every knot here returns -> hub.topics, which diverts back to this hub while lodge_topic_mode is on.
=== hargreaves_hub_t ===
* {not hargreaves_thesis_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold} [What are you studying? #kind:ask] -> hargreaves_talk_thesis
* {not hargreaves_joining_heard and hargreaves_thesis_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold} [Why did you join the Athenaeum? #kind:ask] -> hargreaves_talk_joining
* {not hargreaves_lodge_heard and hargreaves_thesis_heard and hargreaves_joining_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold} [What do you make of the lodge? #kind:ask] -> hargreaves_talk_lodge
* {not hargreaves_bag_asked and hargreaves_thesis_heard and hargreaves_joining_heard and hargreaves_lodge_heard and not ded_l_hargreaves_cold and not hargreaves_went_cold} [What's in the tote? #kind:ask] -> hargreaves_bag
+ {not hargreaves_done() and not ded_l_hargreaves_cold and not hargreaves_went_cold} [Ask about... #kind:ask #ask_about] -> hargreaves_ask_t
+ {not hargreaves_done() and pq_ded_l_hargreaves_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> hargreaves_relic_ask
+ {not hargreaves_done() and pq_ded_l_hargreaves_wants != "" and not pq_ded_l_hargreaves_handed} [I've found what you asked for. #kind:show] -> hargreaves_relic_give
+ {not hargreaves_done() and not hargreaves_mark_heard} [{tc_mark_ded_l_hargreaves: Someone worked out where your photo was taken.|About something you found} #kind:show #needs:tc_mark_ded_l_hargreaves] -> hargreaves_mark
+ [I'll let you get back to it. #kind:leave] -> hargreaves_leave

// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== hargreaves_ask_t ===
Mei Lin Hargreaves: Ooh. Who are you curious about?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_hargreaves_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== hargreaves_relic_ask ===
{ hargreaves_done(): -> hub }
{ pq_ded_l_hargreaves_wants == "":
    Mei Lin Hargreaves: Oh, would you? Hang on. #quest_ask:ded_l_hargreaves
}
{ pq_ded_l_hargreaves_wants == "" and pq_ded_l_hargreaves_refused != "":
    { pq_ded_l_hargreaves_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Mei Lin Hargreaves: Actually, I can't think of anything right now. Ask me later?
    }
    -> hub.topics
}
-> hargreaves_relic_want ->
-> hub.topics

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== hargreaves_relic_want ===
{
- pq_ded_l_hargreaves_wants == "key_bells":
    Mei Lin Hargreaves: The old chapel bell from the Saltings is here somewhere. I've only ever seen it in a photo!
- pq_ded_l_hargreaves_wants == "key_towns":
    Mei Lin Hargreaves: Is there a hand-drawn map of Old Ravensey in the collection? It isn't online anywhere, and my second chapter needs it.
- pq_ded_l_hargreaves_wants == "int_diving":
    Mei Lin Hargreaves: Apparently the lodge has the faceplate off a brass diving helmet. Could you find it? I need a picture for my slides.
- pq_ded_l_hargreaves_wants == "int_songs":
    Mei Lin Hargreaves: Find me the lodge's concertina? I've got forty sea songs on paper and I've never heard one played.
- pq_ded_l_hargreaves_wants == "int_finds":
    Mei Lin Hargreaves: There's a clay jar handle in the collection with a museum tag. I want to read that tag.
- pq_ded_l_hargreaves_wants == "int_bottles":
    Mei Lin Hargreaves: Have you seen a ship in a green bottle? I think it's the one on an old postcard of mine.
- pq_ded_l_hargreaves_wants == "int_lighthouses":
    Mei Lin Hargreaves: Somewhere here there's an album of lighthouse photos. The keepers wrote on the backs, and I'd love to read them.
- pq_ded_l_hargreaves_wants == "int_charts":
    Mei Lin Hargreaves: If you spot the 1801 chart of the bay, grab it for me? My supervisor will be so jealous.
- else:
    Mei Lin Hargreaves: There's something in the collection I'm dying to see, and the name's gone right out of my head. Ask me later?
}
->->

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== hargreaves_relic_give ===
{ hargreaves_done(): -> hub }
{ pq_ded_l_hargreaves_handed:
    Mei Lin Hargreaves: You already did! I'm still taking photos of it.
    -> hub.topics
}
Narrator: You go to hand it over. #quest:ded_l_hargreaves
{ pq_ded_l_hargreaves_refused != "":
    -> hargreaves_relic_refused
}
{
- pq_ded_l_hargreaves_wants == "key_bells":
    Mei Lin Hargreaves: The chapel bell! You're a treasure.
- pq_ded_l_hargreaves_wants == "key_towns":
    Mei Lin Hargreaves: Old Ravensey, on paper! Hold still, I need a photo of every inch.
- pq_ded_l_hargreaves_wants == "int_diving":
    Mei Lin Hargreaves: Look at the little window! Thank you, my slides are saved.
- pq_ded_l_hargreaves_wants == "int_songs":
    Mei Lin Hargreaves: Is it in tune? Don't tell me, I'll find out. Thank you!
- pq_ded_l_hargreaves_wants == "int_finds":
    Mei Lin Hargreaves: Thank you! And the tag's still readable. Brilliant.
- pq_ded_l_hargreaves_wants == "int_bottles":
    Mei Lin Hargreaves: That's the one from my postcard, I knew it! Thank you.
- pq_ded_l_hargreaves_wants == "int_lighthouses":
    Mei Lin Hargreaves: You found it! I'm going to read every single note.
- pq_ded_l_hargreaves_wants == "int_charts":
    Mei Lin Hargreaves: Yes! Wait till my supervisor sees this.
- else:
    Mei Lin Hargreaves: Oh, thank you! That's exactly it.
}
// Her gift: the tote key (giveRequires pq_ded_l_hargreaves_handed), given before the reveal branch.
{ pq_ded_l_hargreaves_handed:
    Mei Lin Hargreaves: Oh! Take my tote key. The spare library cabinet key's in there somewhere, under all my notes. #give_item:key:lodge_key_hargreaves_tote
}
{ pq_ded_l_hargreaves_revealed:
    -> hargreaves_reveal
}
-> hub.topics

=== hargreaves_relic_refused ===
{
- pq_ded_l_hargreaves_refused == "item not held":
    Mei Lin Hargreaves: Oh, you haven't got it on you.
    -> hargreaves_relic_want ->
- pq_ded_l_hargreaves_refused == "kept":
    Mei Lin Hargreaves: Okay! Keep it safe for me.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: where her photo was taken, worked out from the picture. Same lines for both roles; the lesson in plain words.
=== hargreaves_mark ===
~ hargreaves_mark_heard = true
Mei Lin Hargreaves: From one photo? I only posted it because the sky looked nice.
Mei Lin Hargreaves: Oh. The signs in the background, and my phone tags the place as well. I'll turn that off, and look at what's behind me before I post.
-> hub.topics

=== caught_bag ===
// Caught picking the tote in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_hargreaves_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ hargreaves_done(): -> hub }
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
    Mei Lin Hargreaves: Oh, I can tell you what I've noticed! But I hate talking behind people's backs.
    Mei Lin Hargreaves: I might stop at the very first name, and I'll get pickier with every one. And if I stop, whoever you asked about will hear about it.
}
Mei Lin Hargreaves: Who do you want to know about?
+ [Never mind. #kind:say] -> hub.topics
* {not hargreaves_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle. #kind:ask] -> hargreaves_ask_quayle
* {not hargreaves_asked_menon and menon_leads_left() > 0} [Ravi Menon. #kind:ask] -> hargreaves_ask_menon
* {not hargreaves_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya. #kind:ask] -> hargreaves_ask_oduya
* {not hargreaves_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona. #kind:ask] -> hargreaves_ask_wrona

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
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight. #set_global:ded_l_quayle_heard:true #delivery: embarrassed, quiet
Narrator: Mei Lin has decided she's said enough. Harriet will hear that you were asking. #exit_conversation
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
{ menon_lead_laptop_open():
    ~ k -= 1
    { k == 0:
        -> hargreaves_says_menon_laptop ->
        -> hargreaves_ask_after
    }
}
-> hargreaves_says_menon_notice ->
-> hargreaves_ask_after

=== hargreaves_says_menon_keys ===
Mei Lin Hargreaves: Ravi keeps a ring of keys in his laptop bag. They jingle when he walks. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== hargreaves_says_menon_laptop ===
Mei Lin Hargreaves: Ravi records the lectures on the AV laptop. I asked him for a copy of one once. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== hargreaves_says_menon_notice ===
Mei Lin Hargreaves: Ravi keeps a printed message from the committee in his flight case. I saw the page when he went in for a cable. #grant_fact:lodge_lead_menon_notice
~ se_intel_lodge_lead_menon_notice = true
->->

=== hargreaves_ask_fail_menon ===
~ hargreaves_ask_shut = true
~ ded_l_menon_heard = true
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight. #set_global:ded_l_menon_heard:true #delivery: embarrassed, quiet
Narrator: Mei Lin has decided she's said enough. Ravi will hear that you were asking. #exit_conversation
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
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight. #set_global:ded_l_oduya_heard:true #delivery: embarrassed, quiet
Narrator: Mei Lin has decided she's said enough. Delphine will hear that you were asking. #exit_conversation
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
Mei Lin Hargreaves: Tomasz has a spare thermos in his duffel. It fell out when he dug for his pipe, and he put it straight back. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== hargreaves_says_wrona_bench ===
Mei Lin Hargreaves: Tomasz keeps going out to the bench on the terrace. I passed him there looking for the toilets. #grant_fact:lodge_lead_wrona_bench #delivery: a small laugh
~ se_intel_lodge_lead_wrona_bench = true
->->

=== hargreaves_ask_fail_wrona ===
~ hargreaves_ask_shut = true
~ ded_l_wrona_heard = true
Mei Lin Hargreaves: Okay, that's enough about the others. No more gossip tonight. #set_global:ded_l_wrona_heard:true #delivery: embarrassed, quiet
Narrator: Mei Lin has decided she's said enough. Tomasz will hear that you were asking. #exit_conversation
-> hub.topics

=== hargreaves_ask_after ===
{ hargreaves_ask_count == 1:
    Mei Lin Hargreaves: That's one.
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
~ return ded_l_hargreaves_caught_n > hargreaves_thaw_caught_n and not (ded_l_hargreaves_show_refused or ded_l_hargreaves_gossip_refused or hargreaves_trick_done or ded_l_hargreaves_cascade_heard)

=== function hargreaves_done() ===
// A public act has happened: the quest hand-in revealed them, or they were accused (beaten/wronged).
~ return pq_ded_l_hargreaves_revealed or pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_wronged
