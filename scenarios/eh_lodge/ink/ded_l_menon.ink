// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Ravi Menon, volunteer webmaster and AV. A suspect. The same shape as every suspect (§2.2 parity; see
// ded_l_quayle.ink's header). His show-me: the forum admin page, signed in as DeepOne. His gossip:
// Wrona's flask (§5.1 ring). Truth rule (S12, amended by the mistakes-cost plan 6.1: only a confirmed source or the narrator never states anything false; hearsay is reported speech and may be false): nothing false stated as fact; grants only on a true thing
// seen or heard first-hand. DL8: show-me and gossip grants are gated only on se_intel_<fact> and
// ded_l_menon_questions. ded_l_menon_wary is set by the scenario when he catches the player at his post.
// lodge_got_cable is set by the cable's onPickup in the cloakroom. Resting point: hub.topics.
// LODGE_FIX_PLAN P8 (S2): the favour is asked after one small-talk topic and stays open unless accused or
// reported (verdict "guilty"); a trust verdict is stored as "clear" (chat-helpers.js #verdict). No reward
// preview in the ask. P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing
// (Menon and Oduya their own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
// LODGE_RECKLESS_FIX I1 (R1 M1, M5, m5, m6, m10): the vouch reads as a verdict and both confirms say it is
// final, the same text every time (never keyed on evidence). One named Narrator beat follows each #verdict,
// with a branch for the tide already at the cap; the offline else stays silent. The favour line shows on the
// first favour only, and the first wrong call says the every-call task is gone. Same lines in all five.
VAR deduction_verdict_ded_l_menon = ""
VAR deduction_outcome_ded_l_menon = ""
VAR deduction_favour_ded_l_menon = false
VAR deduction_closed = false
VAR deduction_wrong_calls = 0 // Server-written (verdict count; I1 first-error line)
VAR deduction_missed = 0 // Server-written (verdict count; I1 first-error line)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR menon_tide_noted = false
VAR menon_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
VAR doom_threshold_rite = false // Server-written doom latch: the tide is at the cap (I1, R1 m6)
VAR deduction_favour_ded_l_quayle = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_oduya = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_wrona = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_hargreaves = false // Server-written (I1: the favour line shows on the first favour only)
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_menon_questions = 0
VAR ded_l_menon_wary = false
VAR ded_l_menon_named = false
VAR se_intel_lodge_menon_online = false // Synced scenario global
VAR se_intel_lodge_wrona_have_2 = false
VAR lodge_got_cable = false
VAR lodge_favour_warned = false // Synced scenario global: set at the first ask anywhere; the warning shows at the first ask of the evening only, alike in all five (F2)
VAR menon_asked = false
VAR menon_given = false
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

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ menon_met: -> hub }
~ menon_met = true
Ravi Menon: Hi! Ravi. I do the website, the projector, and anything with a plug. Mind the cables, they bite.
{ ded_l_menon_heard and not menon_heard_noted: -> hub }
-> hub.topics

=== hub ===
{
- ded_l_menon_named:
    { deduction_outcome_ded_l_menon == "right_guilty":
        Ravi Menon: Oh. You. Got me, apparently. I'm still not showing you anything. #delivery: flat, bitter
    - else:
        Ravi Menon: Oh. You. I'm not showing you anything else, just so we're clear. #delivery: cold, hurt
    }
- ded_l_menon_heard and not menon_heard_noted:
    ~ menon_heard_noted = true
    Ravi Menon: I hear you've been asking about me. You could just ask me. #delivery: a bit stung
- lodge_lure_forum_landed and not menon_lure_heard:
    ~ menon_lure_heard = true
    Ravi Menon: I typed the forum password into a fake renewal page before I'd read the address. Changed it the second I realised, and told Siobhan. We're turning on two-factor now. #delivery: sheepish, then steadier
- deduction_verdict_ded_l_menon == "clear":
    Ravi Menon: My favourite person in the building. Don't tell the projector.
- ded_l_menon_wary:
    Ravi Menon: Oh. You. I've counted my cables, just so you know. #delivery: wary, trying to joke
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
* {not se_intel_lodge_menon_online} [Can I see how the forum works behind the scenes?] -> menon_show
+ {not menon_ask_shut and ded_l_menon_questions > 0 and not se_intel_lodge_wrona_have_2} [Who here likes a drink on the quiet?] -> menon_gossip
+ {ded_l_menon_questions > 0 and not menon_ask_shut and not deduction_closed and menon_ask_open()} [What do you make of the other members?] -> menon_ask_about
+ {not menon_bag} [What's in the laptop bag?] -> menon_bag
+ {not menon_ask_shut and ded_l_menon_questions > 0 and not deduction_favour_ded_l_menon and not menon_asked and not deduction_closed and deduction_verdict_ded_l_menon != "guilty"} [Need a hand with anything?] -> menon_favour_ask
+ {not menon_ask_shut and menon_asked and lodge_got_cable and not menon_given and not deduction_favour_ded_l_menon and not deduction_closed and deduction_verdict_ded_l_menon != "guilty"} [I've brought your cable.] -> menon_favour_done
+ {ded_l_menon_questions > 0 and not menon_worry and deduction_verdict_ded_l_menon == "" and not deduction_closed} [You keep glancing at the door. Everything okay?] -> menon_worry
+ {menon_worry and deduction_verdict_ded_l_menon == "" and not deduction_closed} [About the forum login.] -> menon_trust_ask
+ {deduction_verdict_ded_l_menon == "" and not deduction_closed} [I know what you are, Ravi. You're one of the circle.] -> menon_accuse
+ [I'll let you get on.] -> menon_leave

=== menon_talk_lecture ===
~ ded_l_menon_questions += 1
Ravi Menon: Forty slides of coral. I've seen them all twice, because slide nine keeps freezing on a very judgemental fish.
Ravi Menon: The speaker thinks it's a sign. I think it's the adaptor.
-> hub.topics

=== menon_talk_site ===
~ ded_l_menon_questions += 1
Ravi Menon: Website, forum, mailing list. Volunteer, so unpaid, so everyone's an expert on what I should fix next.
Ravi Menon: Half the members still print their emails. I've stopped asking why.
-> hub.topics

=== menon_talk_doors ===
~ ded_l_menon_questions += 1
Ravi Menon: The card readers and the vestry print reader, yes. Followed the manual, mostly. The manual was in three languages and none agreed.
Ravi Menon: It logs every door. Which is great until somebody asks me to read the log.
-> hub.topics

=== menon_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named).
{ ded_l_menon_named: -> menon_show_refused }
{ ded_l_menon_wary:
    Ravi Menon: After earlier? Fine. Quick look, and hands off the keyboard. #delivery: reluctant
}
Narrator: He tilted the laptop toward you: the forum's admin page, signed in as DeepOne. #grant_fact:lodge_menon_online
~ se_intel_lodge_menon_online = true
Ravi Menon: That's me, the moderator. Very dramatic name. I didn't pick it. The founder did, in 2009.
-> hub.topics

=== menon_show_refused ===
Ravi Menon: No. You don't get the tour any more. #delivery: cold
-> hub.topics

=== menon_gossip ===
Ravi Menon: Tomasz keeps a flask on him, on call or not. Saw him top it up in the AV cupboard. #grant_fact:lodge_wrona_have_2
~ se_intel_lodge_wrona_have_2 = true
Ravi Menon: Not judging. If I had to steer ships at midnight, I'd want a flask too.
-> hub.topics

=== menon_bag ===
Ravi Menon: The laptop bag? Work stuff. Volunteer work stuff, which is worse. Not showing you, sorry.
-> hub.topics

=== menon_favour_ask ===
~ menon_asked = true
{ lodge_got_cable:
    Ravi Menon: Wait, is that my projector cable? You're a mind-reader. Slide nine thanks you.
- else:
    Ravi Menon: Actually, yes. My spare projector cable is in my coat, in the cloakroom. Gwen's hatch hates me.
    Ravi Menon: Grab it before slide nine dies, would you? The speaker will call it an omen.
}
{ not lodge_favour_warned:
    Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.
}
~ lodge_favour_warned = true
-> hub.topics

=== menon_favour_done ===
// F-054: one confirm before the hand-over, alike in all five; "Not yet" keeps the item.
Narrator: You were holding Ravi's cable. You could give it back now, or keep it a while longer.
+ [Not yet.] -> menon_not_yet
+ [Give it to him.] -> menon_favour_give

=== menon_favour_give ===
~ menon_given = true
Narrator: You handed him the cable. #deduction_favour
Ravi Menon: Legend. Right, one good turn. Keep this to yourself.
#give_item:cable:lodge_keepsake_menon
Ravi Menon: Oh, and have my spare charger. Tonight's going to be a long one.
{ deduction_verdict_ded_l_menon == "" and not deduction_favour_ded_l_quayle and not deduction_favour_ded_l_oduya and not deduction_favour_ded_l_wrona and not deduction_favour_ded_l_hargreaves:
    Narrator: Doing him a favour was not a verdict. Your call on him was still open.
}
-> hub.topics

=== menon_worry ===
Ravi Menon: Honestly? Siobhan keeps asking who has the forum login, and I may have lent it to a few people.
Ravi Menon: If anyone asks, could you not mention it? I'll fix it. Next week. Probably.
-> menon_trust_ask

=== menon_trust_ask ===
+ [Not yet. Give me a bit.] -> menon_not_yet
+ [I'll vouch for you.] -> menon_trust_confirm

=== menon_trust_confirm ===
{ doom_threshold_rite:
    Narrator: Vouching for Ravi would be final. Were he one of them, he would walk into the circle and give it one more voice. The tide could rise no higher.
- else:
    Narrator: Vouching for Ravi would be final. Were he one of them, he would walk into the circle, and the tide would come in harder than for a wrong name.
}
+ [Not yet.] -> menon_not_yet
+ [Vouch for him.] -> menon_trust_go

=== menon_trust_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told him his secret was safe with you. #verdict:trust
{
- deduction_outcome_ded_l_menon == "right_clear":
    Ravi Menon: Thank you. Seriously. I'll change the password tonight. I'll even write it down somewhere sensible.
- deduction_outcome_ded_l_menon == "missed_guilty":
    Ravi Menon: Thanks. You've no idea how much easier that makes tonight. #delivery: relieved, a little too relieved
- else:
    Ravi Menon: Thanks. I owe you one.
}
{
- deduction_outcome_ded_l_menon == "right_clear":
    Narrator: Ravi Menon was not one of the circle. Somewhere below, the water drew back a little. The fog, for its part, stayed put.
- deduction_outcome_ded_l_menon == "missed_guilty" and tide_capped:
    Narrator: Ravi Menon was one of the circle, and you had just vouched for him. The tide could rise no higher, but the circle had gained a voice.
- deduction_outcome_ded_l_menon == "missed_guilty":
    Narrator: Ravi Menon was one of the circle, and you had just vouched for him. The tide jumped a foot and a half.
}
{ deduction_outcome_ded_l_menon == "missed_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: From that moment, getting every call right was off the table. The rest still counted. I have lost a perfect night or two myself.
}
-> hub.topics

=== menon_not_yet ===
Ravi Menon: Sure. No rush. I'll be here, fighting slide nine.
-> hub.topics

=== menon_accuse ===
{ doom_threshold_rite:
    Narrator: Naming Ravi as one of the circle, to his face, would be final. The tide could rise no higher, but a wrong name would still reach the circle.
- else:
    Narrator: Naming Ravi as one of the circle, to his face, would be final. If you were wrong, the circle would hear, and the tide would come in hard.
}
+ [Not yet.] -> menon_accuse_off
+ [Say it.] -> menon_accuse_go

=== menon_accuse_off ===
Ravi Menon: Know what I am? Tired, mostly. Was that it? #delivery: uneasy laugh
-> hub.topics

=== menon_accuse_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told him what you had found. #verdict:accuse
{
- deduction_outcome_ded_l_menon == "right_guilty":
    Ravi Menon: Took you long enough. Doesn't matter now. Nobody turns off what's coming. #delivery: quiet, almost smiling
- deduction_outcome_ded_l_menon == "wrong_guilty":
    Ravi Menon: I fix their projector for free and this is what I get? Unbelievable. #delivery: hurt and angry
- else:
    Ravi Menon: Right. Okay. I'm done talking.
}
{
- deduction_outcome_ded_l_menon == "right_guilty":
    Narrator: Ravi Menon was one of the circle. One fewer voice at the rite. He would not help you again, which, to be fair, was mutual.
- deduction_outcome_ded_l_menon == "wrong_guilty" and tide_capped:
    Narrator: Ravi Menon was never one of them. The tide could rise no higher, but the circle had heard. He never helped you again.
- deduction_outcome_ded_l_menon == "wrong_guilty":
    Narrator: Ravi Menon was never one of them. The circle heard, and the tide leapt over a foot. He would have nothing more to do with you.
}
{ deduction_outcome_ded_l_menon == "wrong_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: That ended any hope of a flawless night. The other calls still mattered.
}
Ravi Menon: We're done. #exit_conversation
-> hub.topics

=== menon_leave ===
Ravi Menon: Cheers. If the screen goes blue, it wasn't me. #exit_conversation
-> hub.topics

=== caught_bag ===
// Caught picking the laptop bag in view: the scenario's lockpick_used_in_view mapping opens this and sets ded_l_menon_wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ ded_l_menon_named: -> hub }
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
