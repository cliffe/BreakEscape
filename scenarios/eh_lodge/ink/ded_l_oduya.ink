// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Delphine Oduya, antiquarian book dealer and benefactor. A suspect. The same shape as every suspect
// (§2.2 parity; see ded_l_quayle.ink's header). Her show-me: her sale notices on the forum, posted as
// DeepOne. Her gossip: Hargreaves's photocopied leaf (§5.1 ring). Truth rule (S12, amended by the mistakes-cost plan 6.1: only a confirmed source or the narrator never states anything false; hearsay is reported speech and may be false): nothing false stated
// as fact; a question she would rather not answer gets an evasion, never a lie. DL8: show-me and gossip
// grants are gated only on se_intel_<fact> and ded_l_oduya_questions. ded_l_oduya_wary is set by the
// scenario when she catches the player at her post. lodge_got_umbrella is set by the umbrella's onPickup.
// Resting point: hub.topics.
// LODGE_FIX_PLAN P8 (S2): the favour is asked after one small-talk topic and stays open unless accused or
// reported (verdict "guilty"); a trust verdict is stored as "clear" (chat-helpers.js #verdict). No reward
// preview in the ask. P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing
// (Menon and Oduya their own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
// LODGE_RECKLESS_FIX I1 (R1 M1, M5, m5, m6, m10): the vouch reads as a verdict and both confirms say it is
// final, the same text every time (never keyed on evidence). One named Narrator beat follows each #verdict,
// with a branch for the tide already at the cap; the offline else stays silent. The favour line shows on the
// first favour only, and the first wrong call says the every-call task is gone. Same lines in all five.
VAR deduction_verdict_ded_l_oduya = ""
VAR deduction_outcome_ded_l_oduya = ""
VAR deduction_favour_ded_l_oduya = false
VAR deduction_closed = false
VAR deduction_wrong_calls = 0 // Server-written (verdict count; I1 first-error line)
VAR deduction_missed = 0 // Server-written (verdict count; I1 first-error line)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR oduya_tide_noted = false
VAR doom_threshold_rite = false // Server-written doom latch: the tide is at the cap (I1, R1 m6)
VAR deduction_favour_ded_l_quayle = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_menon = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_wrona = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_hargreaves = false // Server-written (I1: the favour line shows on the first favour only)
VAR lodge_lure_collector_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_oduya_questions = 0
VAR ded_l_oduya_wary = false
VAR ded_l_oduya_named = false
VAR se_intel_lodge_oduya_online = false // Synced scenario global
VAR se_intel_lodge_hargreaves_have_1 = false // Synced scenario global
VAR lodge_got_umbrella = false
VAR lodge_favour_warned = false // Synced scenario global: set at the first ask anywhere; the warning shows at the first ask of the evening only, alike in all five (F2)
VAR oduya_asked = false
VAR oduya_given = false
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
VAR oduya_asked_wrona = false
VAR lodge_ask_oduya_wrona = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_wrona_heard = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_duffel = false // Synced scenario global
VAR se_intel_lodge_wrona_have_2 = false // Synced scenario global
VAR se_intel_lodge_lead_wrona_bench = false // Synced scenario global
VAR oduya_asked_hargreaves = false
VAR lodge_ask_oduya_hargreaves = 0 // Synced scenario global (ask-about: this pair's value, 0..5999, rendered once per game)
VAR ded_l_hargreaves_heard = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_copies = false // Synced scenario global
VAR se_intel_lodge_lead_hargreaves_phone = false // Synced scenario global
VAR se_intel_lodge_hargreaves_where = false // Synced scenario global

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ oduya_met: -> hub }
~ oduya_met = true
Delphine Oduya: Delphine Oduya. Oduya Books, on the harbour front. If it's old, odd or damp, I've probably sold it.
{ ded_l_oduya_heard and not oduya_heard_noted: -> hub }
-> hub.topics

=== hub ===
{
- ded_l_oduya_named:
    { deduction_outcome_ded_l_oduya == "right_guilty":
        Delphine Oduya: So I'm on your list. Fair enough, you did your homework. Ask what you like. I'll show you nothing. #delivery: cool, amused
    - else:
        Delphine Oduya: So I'm on your list. Ask what you like. I'll show you nothing. #delivery: cool, clipped
    }
- ded_l_oduya_heard and not oduya_heard_noted:
    ~ oduya_heard_noted = true
    Delphine Oduya: I hear you've been asking about me. Ask me directly, next time. #delivery: pleasant, but tight
- lodge_lure_collector_landed and not oduya_lure_heard:
    ~ oduya_lure_heard = true
    Delphine Oduya: A buyer wrote to my private address tonight. Hardly anyone has it. I answered, and now I wish I'd asked who gave it out. #delivery: light, a little uneasy
- deduction_verdict_ded_l_oduya == "clear":
    Delphine Oduya: My character witness. Sit, have a drink on me.
- ded_l_oduya_wary:
    Delphine Oduya: I watch my stock very closely, you know. And my stool. #delivery: dry, pointed
- doom_threshold_stirs and not oduya_tide_noted:
    ~ oduya_tide_noted = true
    Delphine Oduya: The damp is climbing the bar mirror. Twenty years on this coast, and I've never watched it rise.
- else:
    Delphine Oduya: {&Kwame's coffee is improving, or I am getting worse. One of the two.|Back for more? I charge for appraisals, but conversation's free.|Still browsing? Take your time. The best finds never hurry.}
}
-> topics

= topics
+ {not oduya_talk_trade} [How's the book trade?] -> oduya_talk_trade
+ {not oduya_talk_lecture} [Did you catch the lecture?] -> oduya_talk_lecture
+ {not oduya_talk_society} [What brings a dealer to a learned society?] -> oduya_talk_society
* {not se_intel_lodge_oduya_online} [Do you sell through the forum?] -> oduya_show
+ {not oduya_ask_shut and ded_l_oduya_questions > 0 and not se_intel_lodge_hargreaves_have_1} [Has anyone brought anything interesting tonight?] -> oduya_gossip
+ {ded_l_oduya_questions > 0 and not oduya_ask_shut and not deduction_closed and oduya_ask_open()} [What do you make of the other members?] -> oduya_ask_about
+ {not oduya_bag} [What's in the briefcase?] -> oduya_bag
+ {not oduya_ask_shut and ded_l_oduya_questions > 0 and not deduction_favour_ded_l_oduya and not oduya_asked and not deduction_closed and deduction_verdict_ded_l_oduya != "guilty"} [Can I do anything for you tonight?] -> oduya_favour_ask
+ {not oduya_ask_shut and oduya_asked and lodge_got_umbrella and not oduya_given and not deduction_favour_ded_l_oduya and not deduction_closed and deduction_verdict_ded_l_oduya != "guilty"} [I've brought your umbrella.] -> oduya_favour_done
+ {ded_l_oduya_questions > 0 and not oduya_worry and deduction_verdict_ded_l_oduya == "" and not deduction_closed} [Something's bothering you, isn't it?] -> oduya_worry
+ {oduya_worry and deduction_verdict_ded_l_oduya == "" and not deduction_closed} [About your buyer.] -> oduya_trust_ask
+ {deduction_verdict_ded_l_oduya == "" and not deduction_closed} [I know what you are, Delphine. You're one of the circle.] -> oduya_accuse
+ [I'll leave you to your drink.] -> oduya_leave

=== oduya_talk_trade ===
~ ded_l_oduya_questions += 1
Delphine Oduya: Slow, then sudden. Nobody wants a sea chart for ten years, then three people want the same one by Tuesday.
Delphine Oduya: Twenty years of Oduya Books this summer. I had a cake. The cake was better than the year.
-> hub.topics

=== oduya_talk_lecture ===
~ ded_l_oduya_questions += 1
Delphine Oduya: Front row, as a benefactor must. I clapped at the right moments.
Delphine Oduya: I've had practice. I've sat through a great many lectures I paid for.
-> hub.topics

=== oduya_talk_society ===
~ ded_l_oduya_questions += 1
Delphine Oduya: The members buy books, and the library sells off duplicates. A dealer goes where the shelves are.
Delphine Oduya: And the bar is warm. Never underestimate a warm bar on this coast.
-> hub.topics

=== oduya_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named).
{ ded_l_oduya_named: -> oduya_show_refused }
{ ded_l_oduya_wary:
    Delphine Oduya: You're very curious for a guest. Still, it's public. Look. #delivery: cool
}
Narrator: She turned her phone around. Her sale notices were on the forum, every one posted as DeepOne. #grant_fact:lodge_oduya_online
~ se_intel_lodge_oduya_online = true
Delphine Oduya: Ravi set me up with it. My own account kept losing its password, and I kept losing patience.
-> hub.topics

=== oduya_show_refused ===
Delphine Oduya: No. Our business is finished. #delivery: cold
-> hub.topics

=== oduya_gossip ===
Delphine Oduya: That girl has been showing everyone a photocopied leaf of the Codex. Restricted, you know. #grant_fact:lodge_hargreaves_have_1 #delivery: amused, a touch scandalised
~ se_intel_lodge_hargreaves_have_1 = true
Delphine Oduya: She showed me too, very proudly. Mei Lin, the student. I'd have kept that quiet in her place.
-> hub.topics

=== oduya_bag ===
Delphine Oduya: My briefcase? Trade. A dealer never opens her case at the bar.
-> hub.topics

=== oduya_favour_ask ===
~ oduya_asked = true
{ lodge_got_umbrella:
    Delphine Oduya: Is that my umbrella you're carrying? How very enterprising.
- else:
    Delphine Oduya: You could, as it happens. My umbrella is on a hook in the cloakroom, and I'd rather not queue at the hatch.
    Delphine Oduya: The mist off the harbour soaks you through, and the shop is three streets away.
}
{ not lodge_favour_warned:
    Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.
}
~ lodge_favour_warned = true
-> hub.topics

=== oduya_favour_done ===
// F-054: one confirm before the hand-over, alike in all five; "Not yet" keeps the item.
Narrator: You were holding Delphine's umbrella. You could give it back now, or keep it a while longer.
+ [Not yet.] -> oduya_not_yet
+ [Give it to her.] -> oduya_favour_give

=== oduya_favour_give ===
~ oduya_given = true
Narrator: You handed her the umbrella. #deduction_favour
Delphine Oduya: Wonderful. Fair's fair, so let me pay you back.
#give_item:book:lodge_keepsake_oduya
Delphine Oduya: Have a catalogue too, with my card. Every good customer starts somewhere.
{ deduction_verdict_ded_l_oduya == "" and not deduction_favour_ded_l_quayle and not deduction_favour_ded_l_menon and not deduction_favour_ded_l_wrona and not deduction_favour_ded_l_hargreaves:
    Narrator: Doing her a favour was not a verdict. Your call on her was still open.
}
-> hub.topics

=== oduya_worry ===
Delphine Oduya: A buyer of mine may come by. He's nervous about paperwork, and about me.
Delphine Oduya: If he asks you, say I'm known here. That's all he needs to hear.
-> oduya_trust_ask

=== oduya_trust_ask ===
+ [Not yet. I'd like to know you better first.] -> oduya_not_yet
+ [I'll vouch for you.] -> oduya_trust_confirm

=== oduya_trust_confirm ===
{ doom_threshold_rite:
    Narrator: Vouching for Delphine would be final. Were she one of them, she would walk into the circle and give it one more voice. The tide could rise no higher.
- else:
    Narrator: Vouching for Delphine would be final. Were she one of them, she would walk into the circle, and the tide would come in harder than for a wrong name.
}
+ [Not yet.] -> oduya_not_yet
+ [Vouch for her.] -> oduya_trust_go

=== oduya_trust_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told her you would speak for her to anyone who asked. #verdict:trust
{
- deduction_outcome_ded_l_oduya == "right_clear":
    Delphine Oduya: Thank you. A good word on this coast is worth more than a first edition.
- deduction_outcome_ded_l_oduya == "missed_guilty":
    Delphine Oduya: Thank you. You've made tonight much simpler for me. #delivery: smooth, a little too pleased
- else:
    Delphine Oduya: Thank you. I won't forget it.
}
{
- deduction_outcome_ded_l_oduya == "right_clear":
    Narrator: Delphine Oduya was not one of the circle. Somewhere below, the water drew back a little. The fog, for its part, stayed put.
- deduction_outcome_ded_l_oduya == "missed_guilty" and tide_capped:
    Narrator: Delphine Oduya was one of the circle, and you had just vouched for her. The tide could rise no higher, but the circle had gained a voice.
- deduction_outcome_ded_l_oduya == "missed_guilty":
    Narrator: Delphine Oduya was one of the circle, and you had just vouched for her. The tide jumped a foot and a half.
}
{ deduction_outcome_ded_l_oduya == "missed_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: From that moment, getting every call right was off the table. The rest still counted. I have lost a perfect night or two myself.
}
-> hub.topics

=== oduya_not_yet ===
Delphine Oduya: Of course. Good things are worth waiting for. Ask any collector.
-> hub.topics

=== oduya_accuse ===
{ doom_threshold_rite:
    Narrator: Naming Delphine as one of the circle, to her face, would be final. The tide could rise no higher, but a wrong name would still reach the circle.
- else:
    Narrator: Naming Delphine as one of the circle, to her face, would be final. If you were wrong, the circle would hear, and the tide would come in hard.
}
+ [Not yet.] -> oduya_accuse_off
+ [Say it.] -> oduya_accuse_go

=== oduya_accuse_off ===
Delphine Oduya: Careful. In my trade, a claim without provenance is worth nothing. #delivery: cool, measuring
-> hub.topics

=== oduya_accuse_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told her what you had found. #verdict:accuse
{
- deduction_outcome_ded_l_oduya == "right_guilty":
    Delphine Oduya: Well read. Leaf two-thirteen was never for sale, you know. It was an invitation, and Father Dagon has already accepted. #delivery: calm, cold
- deduction_outcome_ded_l_oduya == "wrong_guilty":
    Delphine Oduya: Twenty years I've traded on this coast, and you say that to my face, in front of the members? #delivery: furious, low
- else:
    Delphine Oduya: I see. We're finished here.
}
{
- deduction_outcome_ded_l_oduya == "right_guilty":
    Narrator: Delphine Oduya was one of the circle. One fewer voice at the rite. She would not help you again, which, to be fair, was mutual.
- deduction_outcome_ded_l_oduya == "wrong_guilty" and tide_capped:
    Narrator: Delphine Oduya was never one of them. The tide could rise no higher, but the circle had heard. She never helped you again.
- deduction_outcome_ded_l_oduya == "wrong_guilty":
    Narrator: Delphine Oduya was never one of them. The circle heard, and the tide leapt over a foot. She would have nothing more to do with you.
}
{ deduction_outcome_ded_l_oduya == "wrong_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: That ended any hope of a flawless night. The other calls still mattered.
}
Delphine Oduya: Good night. #exit_conversation
-> hub.topics

=== oduya_leave ===
Delphine Oduya: Enjoy the evening. Don't lean on the bar. It's older than the Society. #exit_conversation
-> hub.topics

=== caught_bag ===
// Caught picking the briefcase in view: the scenario's lockpick_used_in_view mapping opens this and sets ded_l_oduya_wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ ded_l_oduya_named: -> hub }
{ not oduya_caught:
    Delphine Oduya: Put that down. That briefcase has been in my family longer than the Society. #delivery: cool, clipped
- else:
    Delphine Oduya: Again? I'm beginning to take it personally. #delivery: dry
}
~ oduya_caught = true
-> hub.topics

// ---- Ask-about: the other members (ASK_ABOUT_PLAN) ----
=== oduya_ask_about ===
{ not oduya_ask_priced:
    ~ oduya_ask_priced = true
    Delphine Oduya: I'll tell you what I've noticed. Ask me too often and I'll stop, no more gossip and no favours, and the others will hear you've been asking about them.
}
Delphine Oduya: Whom do you mean?
+ [Never mind.] -> hub.topics
+ {not oduya_asked_quayle and quayle_leads_left() > 0} [Harriet Quayle.] -> oduya_ask_quayle
+ {not oduya_asked_menon and menon_leads_left() > 0} [Ravi Menon.] -> oduya_ask_menon
+ {not oduya_asked_wrona and wrona_leads_left() > 0} [Tomasz Wrona.] -> oduya_ask_wrona
+ {not oduya_asked_hargreaves and hargreaves_leads_left() > 0} [Mei Lin Hargreaves.] -> oduya_ask_hargreaves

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
Delphine Oduya: That's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_quayle_heard:true #delivery: cool, polite
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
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
-> oduya_says_menon_laptop ->
-> oduya_ask_after

=== oduya_says_menon_keys ===
Delphine Oduya: Ravi has a ring of keys in his laptop bag. They clink whenever he sets it down. #grant_fact:lodge_lead_menon_keys
~ se_intel_lodge_lead_menon_keys = true
->->

=== oduya_says_menon_laptop ===
Delphine Oduya: Ravi records the lectures on the AV laptop. He told me they go in the Society's archive. #grant_fact:lodge_lead_menon_laptop
~ se_intel_lodge_lead_menon_laptop = true
->->

=== oduya_ask_fail_menon ===
~ oduya_ask_shut = true
~ ded_l_menon_heard = true
Delphine Oduya: That's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_menon_heard:true #delivery: cool, polite
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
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
Delphine Oduya: Tomasz has a spare flask in his duffel. I saw it when he rummaged for his pipe. #grant_fact:lodge_lead_wrona_duffel
~ se_intel_lodge_lead_wrona_duffel = true
->->

=== oduya_says_wrona_bench ===
Delphine Oduya: Tomasz keeps going out to the bench on the terrace. Every time I look, he's gone out again. #grant_fact:lodge_lead_wrona_bench
~ se_intel_lodge_lead_wrona_bench = true
->->

=== oduya_ask_fail_wrona ===
~ oduya_ask_shut = true
~ ded_l_wrona_heard = true
Delphine Oduya: That's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_wrona_heard:true #delivery: cool, polite
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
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
Delphine Oduya: That's enough about the others. No more gossip tonight, and no favours. #set_global:ded_l_hargreaves_heard:true #delivery: cool, polite
Narrator: No more gossip or favours from this one tonight. Word that you were asking will get round. #exit_conversation
-> hub.topics

=== oduya_ask_after ===
{ oduya_ask_count == 1:
    Delphine Oduya: That's one. Ask about anyone else and I may go quiet, gossip and favours too.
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
