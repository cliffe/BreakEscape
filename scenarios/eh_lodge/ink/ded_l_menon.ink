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
// the settle writes pq_ded_l_menon_beaten (a cultist) or _wronged (innocent). menon_beaten/_wronged/_lost_fight/
// _unmask/_reveal_replay are opened by scenario eventMappings (see PQ_S7D_ERB_REQUESTS.md).
// P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing (Menon and Oduya their
// own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
EXTERNAL se_influence(delta, reason)
VAR deduction_closed = false
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR menon_tide_noted = false
VAR menon_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
// Personal-quest (S7d): the server answers the hand-in through _handed / _revealed; the client writes _refused.
// _beaten / _wronged are server-written at the accusation settle (a cultist -> beaten, else -> wronged).
VAR pq_ded_l_menon_handed = false
VAR pq_ded_l_menon_revealed = false
VAR pq_ded_l_menon_seen = false
VAR pq_ded_l_menon_taken = false
VAR pq_ded_l_menon_refused = ""
VAR pq_ded_l_menon_beaten = false
VAR pq_ded_l_menon_wronged = false
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_menon_questions = 0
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
VAR se_intel_lodge_hs_menon_wrona_vestry = false // Synced scenario global (hearsay H8)
VAR menon_cool_noted = false
VAR menon_burned_noted = false
VAR menon_cold_noted = false
VAR menon_cascade_noted = false
VAR menon_thaw_noted = false
VAR menon_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR menon_went_cold = false // This conversation only: a push just took them to Cold, before the global has synced back
VAR se_intel_lodge_menon_online = false // Synced scenario global
VAR se_intel_lodge_wrona_have_2 = false
VAR menon_met = false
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

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ menon_met: -> hub }
~ menon_met = true
Ravi Menon: Hi! Ravi. I do the website, the projector, and anything with a plug. Mind the cables, they bite.
Ravi Menon: While you're here, a hand? My slides are stuck on a stick locked in the AV laptop. Could you get it out? #set_global:pq_ded_l_menon_taken:true
{ ded_l_menon_cascade_heard and not menon_cascade_noted and not ded_l_menon_burned: -> hub }
{ ded_l_menon_heard and not menon_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ menon_went_cold = false
~ menon_push_owed = false
{
- menon_done():
    {
    - pq_ded_l_menon_revealed:
        Ravi Menon: You've seen what I am. Nothing more for you here. #delivery: flat
    - pq_ded_l_menon_beaten:
        Ravi Menon: You hit me. We're done talking. #delivery: flat, bitter
    - else:
        Ravi Menon: You hit me, and you were wrong. Stay away from me. #delivery: hurt, cold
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
        Narrator: Word had got round. A friend of theirs was cooler with you too.
    }
    Ravi Menon: Delphine told me about you. I'll keep this quick. #delivery: guarded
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
- lodge_lure_forum_landed and not menon_lure_heard:
    ~ menon_lure_heard = true
    Ravi Menon: I typed the forum password into a fake renewal page before I'd read the address. Changed it the second I realised, and told Siobhan. We're turning on two-factor now. #delivery: sheepish, then steadier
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
+ {not menon_talk_lecture} [How's the lecture going, from back here?] -> menon_talk_lecture
+ {not menon_talk_site} [You run the Society's website?] -> menon_talk_site
+ {not menon_talk_doors} [Did you put in the door system too?] -> menon_talk_doors
+ {not se_intel_lodge_menon_online and not ded_l_menon_cold and not menon_went_cold and not ded_l_menon_show_refused} [Can I see how the forum works behind the scenes?] -> menon_show
+ {not menon_ask_shut and not se_intel_lodge_hs_menon_wrona_flask and not ded_l_menon_cold and not menon_went_cold and not ded_l_menon_gossip_refused} [Who here likes a drink on the quiet?] -> menon_gossip
+ {ded_l_menon_questions > 0 and not menon_ask_shut and not ded_l_menon_cold and not menon_went_cold and not deduction_closed and menon_ask_open()} [What do you make of the other members?] -> menon_ask_about
+ {not menon_bag} [What's in the laptop bag?] -> menon_bag
+ {pq_ded_l_menon_taken and not pq_ded_l_menon_handed and not menon_done()} [About your stick…] -> menon_hand_over
+ [I'll let you get on.] -> menon_leave

=== menon_talk_lecture ===
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold and not menon_went_cold:
    ~ se_influence(5, "talk")
}
Ravi Menon: Forty slides of coral. I've seen them all twice, because slide nine keeps freezing on a very judgemental fish.
Ravi Menon: The speaker thinks it's a sign. I think it's the adaptor.
-> hub.topics

=== menon_talk_site ===
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold and not menon_went_cold:
    ~ se_influence(5, "talk")
}
Ravi Menon: Website, forum, mailing list. Volunteer, so unpaid, so everyone's an expert on what I should fix next.
Ravi Menon: Half the members still print their emails. I've stopped asking why.
-> hub.topics

=== menon_talk_doors ===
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
Narrator: He tilted the laptop toward you: the forum's admin page, signed in as DeepOne. #grant_fact:lodge_menon_online
~ se_intel_lodge_menon_online = true
Ravi Menon: That's me, the moderator. Very dramatic name. I didn't pick it. The founder did, in 2009.
-> menon_push_close

=== menon_show_price ===
Ravi Menon: That's a big ask for someone I met an hour ago.
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> menon_show_push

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
~ temp before = ded_l_menon_influence
~ se_influence(-10, "push_granted")
~ menon_push_new = before - 10
~ menon_push_owed = true
Ravi Menon: Oh, fine. Since you're so keen. #delivery: reluctant
-> menon_show_grant

=== menon_show_refused ===
Ravi Menon: No. You don't get the tour any more. #delivery: cold
-> hub.topics

=== menon_gossip ===
// Hearsay H7 (true) and H8 (an honest mistake). Priced at +10 influence, shown from the first line.
{ ded_l_menon_influence < 10: -> menon_gossip_price }
-> menon_gossip_grant

=== menon_gossip_grant ===
Ravi Menon: Tomasz keeps a flask on him, on call or not. Saw him top it up in the AV cupboard. #grant_fact:lodge_hs_menon_wrona_flask
~ se_intel_lodge_hs_menon_wrona_flask = true
Ravi Menon: And he was down by the vestry door when the tide bell rang. I saw a dark coat go down that corridor, and he's got one just like it. #grant_fact:lodge_hs_menon_wrona_vestry
~ se_intel_lodge_hs_menon_wrona_vestry = true
{ not lodge_nar_hs_heard:
    ~ lodge_nar_hs_heard = true
    Narrator: That was only what you'd been told. Your casebook pencilled it in until you could check it.
}
-> menon_push_close

=== menon_gossip_price ===
Ravi Menon: I don't gossip about people I've only just met.
+ [Not yet.] -> hub.topics
+ [Ask anyway.] -> menon_gossip_push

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
~ temp before = ded_l_menon_influence
~ se_influence(-10, "push_granted")
~ menon_push_new = before - 10
~ menon_push_owed = true
Ravi Menon: Oh, fine. Since you're so keen. #delivery: reluctant
-> menon_gossip_grant

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== menon_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
{ menon_push_owed:
    ~ menon_push_owed = false
    -> menon_push_ok_note(menon_push_new) ->
}
-> hub.topics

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
Ravi Menon: The laptop bag? Work stuff. Volunteer work stuff, which is worse. Not showing you, sorry.
-> hub.topics

=== menon_hand_over ===
{ pq_ded_l_menon_handed:
    Ravi Menon: You already pulled it for me. Slide nine's behaving. Thanks again.
    -> hub.topics
}
Ravi Menon: You got it out? Let me see.
Narrator: Give Ravi the stick? If he is in the circle, this helps the rite.
+ [Not yet.] -> hub.topics
+ [Give him the stick.] -> menon_give

=== menon_give ===
Narrator: You hold out the stick. #quest:ded_l_menon
{ pq_ded_l_menon_refused != "":
    -> menon_quest_refused
}
{ pq_ded_l_menon_revealed:
    -> menon_reveal
}
Ravi Menon: You're a wonder. Slide nine can judge me in peace now.
Ravi Menon: Here, the admin login for the AV rig. Might save you a locked door tonight.
-> hub.topics

=== menon_quest_refused ===
{
- pq_ded_l_menon_refused == "steps":
    Ravi Menon: Still stuck. The laptop's locked and my bag's jammed. Come back when it's free.
- pq_ded_l_menon_refused == "item not held":
    Ravi Menon: Where's the stick? Come back when you've got it.
- else:
    Narrator: Nothing happens. Try again in a moment.
}
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
=== menon_reveal ===
Ravi Menon: Thank you. This is what we needed. The stick carries the names for tonight.
Ravi Menon: The bell has rung. Father Dagon hears his name, and I'll be there to say it.
Ravi Menon: Stay up here, if you've any sense left.
Narrator: He walks to the vestry. #set_global:pq_ded_l_menon_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== menon_reveal_replay ===
{ pq_ded_l_menon_seen:
    -> END
}
-> menon_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
=== menon_accused ===
Ravi Menon: You think I'm one of them? After I fixed your projector for nothing? #exit_conversation
-> END

// Beaten / wronged narration: opened by a mapping on pq_ded_l_menon_beaten / _wronged (both post-accusation, so role is public).
=== menon_beaten ===
Narrator: Ravi Menon went down fighting. One fewer voice for the circle tonight.
-> END

=== menon_wronged ===
Narrator: Ravi Menon was no cultist. You put an honest man on the floor, and the lodge saw it.
-> END

// Player lost the fight: the member returns to his post.
=== menon_lost_fight ===
Ravi Menon: Had enough? Go and sit down before you hurt yourself. #exit_conversation
-> END

// The rite: a robed figure unmasks as Menon. Two variants: already unmasked upstairs, or never named.
=== menon_unmask ===
Narrator: A figure lowers its hood. Ravi Menon, from the AV desk.
{ pq_ded_l_menon_revealed:
    Ravi Menon: You already knew. You took the names from my hand. #exit_conversation
- else:
    Ravi Menon: You never saw it, did you? Few did. #exit_conversation
}
-> END


=== menon_leave ===
Ravi Menon: Cheers. If the screen goes blue, it wasn't me. #exit_conversation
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
    Ravi Menon: I can tell you what I've seen. Ask me too much and I'll stop, no more gossip and no favours, and the others will hear you've been asking about them.
}
Ravi Menon: Who do you mean?
+ [Never mind.] -> hub.topics
+ {not menon_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle.] -> menon_ask_quayle
+ {not menon_asked_oduya and oduya_leads_left() > 0} [Delphine Oduya.] -> menon_ask_oduya
+ {not menon_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona.] -> menon_ask_wrona
+ {not menon_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves.] -> menon_ask_hargreaves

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
Ravi Menon: Right, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_quayle_heard:true #delivery: cooler, flat
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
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
Ravi Menon: Right, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_oduya_heard:true #delivery: cooler, flat
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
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
Ravi Menon: Tomasz has a spare flask in his duffel. I saw it when he topped up in the AV cupboard. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== menon_says_wrona_bench ===
Ravi Menon: Tomasz keeps going out to the bench on the terrace. I hear the door go. #grant_fact:lodge_lead_wrona_bench
~ se_intel_lodge_lead_wrona_bench = true
->->

=== menon_ask_fail_wrona ===
~ menon_ask_shut = true
~ ded_l_wrona_heard = true
Ravi Menon: Right, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_wrona_heard:true #delivery: cooler, flat
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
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
Ravi Menon: Right, that's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_hargreaves_heard:true #delivery: cooler, flat
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== menon_ask_after ===
{ menon_ask_count == 1:
    Ravi Menon: That's one. Ask about anyone else and I might clam up for the night. Favours too.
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
=== function menon_catch_only()
~ return ded_l_menon_caught_n > menon_thaw_caught_n and not (ded_l_menon_show_refused or ded_l_menon_gossip_refused or ded_l_menon_cascade_heard)


=== function menon_done() ===
// A public act has happened: the quest hand-in revealed him, or he was accused (beaten/wronged).
~ return pq_ded_l_menon_revealed or pq_ded_l_menon_beaten or pq_ded_l_menon_wronged