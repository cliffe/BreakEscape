// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §5.1, §6.2, §9 T1, §10.1).
// Kwame Mensah, barman. A witness (koImmune) and the one pressable witness. MCI F3: he keeps his own model (wary -20,
// refuses -40, reports -60), no Cool/Cold stages. One witness topic, free and gated only on its own se_intel
// global: hearsay H2 (Tomasz was on the terrace, true; the old cuff topic is gone, the show-me is Quayle's own). The press now
// pays in hearsay: the first push with a stance known grants H15 (the professor and the vestry at the bell,
// dealt per game: stance mark or clean, true or false; the press is hidden until hearsay_dealt), later pushes get
// "Enough", and the third reports him as before. A wary Kwame still answers the witness topics (a fumbled approach never shuts a route, M5). The dusting tip
// names three glasses alike and grants nothing (§6.2, condition 7). Lost property: one lever item per
// member and Siobhan, given once each (L5's itemsHeld, lodge_lv_<owner>_3).
// The press beat (L2_R1 M2; d16, truth only): the hub choice only asks; Kwame says what pressing costs,
// then "Not yet" first. Each push costs 20 influence (se_influence); the first gives hearsay
// (H15), never a confirmed clue. Bands (social.characters, scenario data): wary at -20, refuses at -40, reports at
// -60 (the third push), whose trigger runs the T1 tamper (and, from L6, doom_add word_out). Before that
// push he warns plainly (influence <= -40); after it his greeting owns the report. The kind word
// gives +20 once (the recovery). Once he has reported, the press choice leaves the hub (dialog R1 E2). Resting point: hub.topics.
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR kwame_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR tide_guest_warned = false // Synced scenario global (T5 missing guest: the barman's warning bark)
VAR tide_guest_safe = false // Synced scenario global (Mrs Tregear was talked down)
VAR tide_guest_left = false // Synced scenario global (she was let go)
VAR tide_guest_cost = false // Synced scenario global (server: let go or too late)
VAR tide_guest_carried = false // Synced scenario global (the townsmen carried her in)
VAR kwame_guest_asked = false // NPC-local once-flags for the missing-guest lines
VAR kwame_guest_safe_said = false
VAR kwame_guest_hurt_said = false
VAR kwame_guest_gone_said = false
VAR ded_l_barman_influence = 0
VAR ded_l_barman_questions = 0
VAR kwame_stirs_noted = false
VAR kwame_robes_noted = false
VAR doom_threshold_stirs = false // Synced scenario global (c3r1 J1)
VAR doom_threshold_robes = false // Synced scenario global (c3r1 J1)
VAR ded_l_barman_wary = false
VAR ded_l_barman_reported = false
VAR ded_l_barman_kind_given = false
VAR se_intel_lodge_hs_kwame_wrona_terrace = false // Synced scenario global (hearsay H2)
VAR se_intel_lodge_hs_kwame_quayle_vestry = false // Synced scenario global (hearsay H15)
VAR hearsay_dealt = false // Ink-only, set by the engine before the first line: true once this NPC's hearsay stances are known. False: every dealt claim, its grant and its se_intel flag are skipped.
VAR lodge_hs_mark_kwame_quayle_vestry = false // Ink-only, set by the engine before the first line (dealt hearsay stance: true when the card says mark). Not a scenario global.
VAR lodge_nar_hs_heard = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR kwame_lp_quayle = false
VAR kwame_lp_menon = false
VAR kwame_lp_oduya = false
VAR kwame_lp_wrona = false
VAR kwame_lp_hargreaves = false
VAR kwame_lp_siobhan = false
VAR kwame_met = false
VAR lodge_topic_mode = false // Scenario global (slice 4 sets it true): the clue-topic chats; the terrace hearsay and the press are not offered
VAR kwame_ready_noted = false // the one-line thanks once both quest steps are ticked
VAR kwame_till_asked = false
VAR kwame_talk_bar_done = false // the "Busy night?" first telling was given (a reload keeps it, a knot read count would not)
VAR kwame_printout_asked = false
VAR lodge_bar_tabs_read = false // Synced scenario global (the player has picked up tonight's tab slip)
VAR barman_trick_done = false // Synced scenario global (the card trick was tried and lost; Kwame keeps the slip and rings the AV desk)
VAR barman_trick_won = false // Synced scenario global (the card trick worked; Kwame's card on Ravi was handed over)
VAR pq_ded_l_menon_taken = false // Synced scenario global (set when Ravi asks for his stick, so the player has met him)
VAR se_intel_lodge_menon_b = false // Synced scenario global (Menon's B cell is held; the option hides so the trick never costs influence to pay nothing)
VAR lodge_push_barman_trick = 0 // Synced scenario global (the card-trick push roll 1..100, rendered once per game)
// Reopen once-guards (NPC-local): a person-chat reopen re-runs the knot top, and exit-and-talk-again is a fresh visit, so each
// influence write sits behind a flag set on its first run. The press flag is cleared at the next press ask.
VAR kwame_kind_counted = false
VAR kwame_press_counted = false
VAR kwame_press_band = 0
VAR kwame_trick_lost_counted = false
VAR kwame_trick_push_counted = false
VAR kwame_trick_from_push = false
VAR pq_ded_l_barman_handed = false // server-written (hand-in landed)
VAR pq_ded_l_barman_tool = false // Synced scenario global: set by the quest reward; opens the lost property and the terrace talk
VAR pq_ded_l_barman_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_barman_taken = false // ink-set at the quest ask (the casebook Quests row)
VAR pq_ded_l_barman_refused = "" // client-written: "" when the hand-in landed, else the refusal code
VAR pq_ded_l_quayle_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_quayle_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_menon_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_oduya_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_wrona_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_wronged = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are
VAR pq_ded_l_hargreaves_beaten = false // Synced scenario global, server-written: this member was fought and beaten (a wrong or a right accusation), so nobody says where they are

VAR kwame_regulars_heard = false
VAR kwame_tryon_heard = false
VAR kwame_keylogger_given = false // either route (till errand or Cover story) closes the other
VAR kwame_offer_passed = false // the Cover story option was waved off on this visit to the bar topic
VAR kwame_offer_seen = false
VAR tech_cover_story_held = false // server-written: the Cover story card is held
VAR lodge_keylogger_held = false // server-written: any keylogger is held

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ kwame_met: -> hub }
~ kwame_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ kwame_tide_said = true
}
Kwame Mensah: Evening. Tea, coffee, or the lodge's own rum? I'd take the tea. The rum has opinions.
Kwame Mensah: Are you any good with tills? This one's thrown me out. Admin screen, a password I never set.
{ lodge_topic_mode:
    Kwame Mensah: Get me back into it and I'll go through lost property with you. #set_global:pq_ded_l_barman_taken:true
- else:
    Kwame Mensah: Get me back into it and I'll go through lost property with you, and tell you who was on the terrace at the bell. #set_global:pq_ded_l_barman_taken:true
}
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and not kwame_tide_said and not ded_l_barman_reported:
    ~ kwame_tide_said = true
    Kwame Mensah: Right. Kettle's on. Anyone who comes back in here tonight gets tea, not rum.
}
// T5 missing guest: one line per state, each said once. The same lines in every deal; no suspect is named.
{
- tide_guest_safe and not kwame_guest_safe_said:
    ~ kwame_guest_safe_said = true
    Kwame Mensah: You found Mrs Tregear. Good. She's sitting in here with a tea.
- tide_guest_carried and not tide_guest_safe and not kwame_guest_hurt_said:
    ~ kwame_guest_hurt_said = true
    Kwame Mensah: Poor woman. I should have gone out after her myself.
- tide_guest_cost and not tide_guest_carried and not tide_guest_safe and not kwame_guest_gone_said:
    ~ kwame_guest_gone_said = true
    Kwame Mensah: She's gone from the terrace, and nobody's seen her come back. I don't like that.
- tide_guest_warned and not tide_guest_cost and not tide_guest_left and not tide_guest_safe and not kwame_guest_asked:
    ~ kwame_guest_asked = true
    Kwame Mensah: Would you look on the terrace for her? I can't leave the bar.
}
{
- ded_l_barman_reported:
    Kwame Mensah: I told them. You pushed. #delivery: flat, not sorry
- ded_l_barman_wary:
    Kwame Mensah: Back? I've glasses to polish, and they don't ask questions. #delivery: flat, cooler than before
- pq_ded_l_barman_ready and not pq_ded_l_barman_handed and not kwame_ready_noted:
    // Round 3: both steps are ticked (till open, float tallied), so he says thanks before the hand-in choice shows.
    ~ kwame_ready_noted = true
    Kwame Mensah: The till's open and the float tallies. Thank you. Tell me it's done and I'll hold up my end.
- doom_threshold_robes and not kwame_robes_noted:
    ~ kwame_robes_noted = true
    Kwame Mensah: They've had the undercroft open all evening. I don't go down there. Nobody asks me to.
- doom_threshold_stirs and not doom_threshold_robes and not kwame_stirs_noted:
    ~ kwame_stirs_noted = true
    Kwame Mensah: Glasses keep creeping along the bar on their own. Tide's in the foundations. Drink up.
- else:
    Kwame Mensah: {&Back again. What can I get you?|Another tea? The pot's still warm.|You again. Tea's still the safe bet.}
}
-> topics

= topics
+ {not kwame_talk_bar_done and kwame_core() < 7} [Busy night? #kind:ask] -> kwame_talk_bar
* {kwame_talk_bar_done and not kwame_regulars_heard and kwame_core() < 7} [You must hear a lot behind the bar. #kind:ask] -> kwame_regulars
* {kwame_talk_bar_done and kwame_regulars_heard and not kwame_tryon_heard and kwame_core() < 7} [Anyone ever try it on with you? #kind:ask] -> kwame_tryon
+ {not lodge_topic_mode and (pq_ded_l_barman_tool or pq_ded_l_barman_handed) and not se_intel_lodge_hs_kwame_wrona_terrace} [Who was on the terrace when the tide bell went? #kind:ask] -> kwame_terrace
+ [{kwame_glasses_heard and kwame_offer_live():Anything new behind the bar?|Anything here worth a closer look?} #kind:ask] -> kwame_glasses
* {not kwame_till_asked} [What about the till? #kind:ask] -> kwame_till
* {not kwame_printout_asked} [What do you print at shift change? #kind:ask] -> kwame_printout
+ {(pq_ded_l_barman_tool or pq_ded_l_barman_handed) and not (kwame_lp_quayle and kwame_lp_menon and kwame_lp_oduya and kwame_lp_wrona and kwame_lp_hargreaves and kwame_lp_siobhan)} [Has anything been handed in? #kind:ask] -> kwame_lost_property
+ {pq_ded_l_barman_ready and not pq_ded_l_barman_handed} [I've got you back into the till. #kind:help] -> kwame_hand_over
* {not ded_l_barman_kind_given and kwame_core() + kwame_chat_shown() < 6} [Thanks for keeping everyone's glass full. #kind:say] -> kwame_kind
// Hidden while no stance is known (slow or failed fetch) and the claim is not yet given: the push pays in the dealt
// claim, so it waits for a talk where the claim can be given. No influence is spent and no false "that's all" is said.
+ {not lodge_topic_mode and not ded_l_barman_reported and (hearsay_dealt or se_intel_lodge_hs_kwame_quayle_vestry)} [Come on, Kwame. Who's been acting strangely? #kind:ask] -> kwame_press_ask
+ [I'll leave you to it. #kind:leave] -> kwame_leave

// Choice-list length (owner, 27 Dec): about six on show. Small talk (the first "Busy night?", regulars, try-on)
// makes way only when seven other choices are up, because two of those lines give technique cards. The thanks line makes
// way at six. They come back as the others retire.
// Keep in step with = topics: this counts every choice there that is not small talk or thanks.
=== function kwame_core() ===
~ temp n = 2 // "Anything here worth a closer look?" and the exit
{ not lodge_topic_mode and (pq_ded_l_barman_tool or pq_ded_l_barman_handed) and not se_intel_lodge_hs_kwame_wrona_terrace:
    ~ n = n + 1
}
{ not kwame_till_asked:
    ~ n = n + 1
}
{ not kwame_printout_asked:
    ~ n = n + 1
}
{ (pq_ded_l_barman_tool or pq_ded_l_barman_handed) and not (kwame_lp_quayle and kwame_lp_menon and kwame_lp_oduya and kwame_lp_wrona and kwame_lp_hargreaves and kwame_lp_siobhan):
    ~ n = n + 1
}
{ pq_ded_l_barman_ready and not pq_ded_l_barman_handed:
    ~ n = n + 1
}
{ not lodge_topic_mode and not ded_l_barman_reported and (hearsay_dealt or se_intel_lodge_hs_kwame_quayle_vestry):
    ~ n = n + 1
}
~ return n

// 1 when a small-talk line is on the menu.
=== function kwame_chat_shown() ===
{ kwame_core() >= 7:
    ~ return 0
}
{ not kwame_talk_bar_done or (kwame_talk_bar_done and not kwame_regulars_heard) or (kwame_talk_bar_done and kwame_regulars_heard and not kwame_tryon_heard):
    ~ return 1
}
~ return 0

=== kwame_till ===
~ kwame_till_asked = true
Kwame Mensah: The till takes a four-digit PIN. The admin screen is the one with the password I never set.
Kwame Mensah: The float tally is in the till, and I only open it at close.
-> hub.topics

=== kwame_printout ===
~ kwame_printout_asked = true
Kwame Mensah: The till admin record. I print it when the shift changes. The password isn't on it, only the hash.
-> hub.topics

=== kwame_talk_bar ===
{ not kwame_talk_bar_done:
    ~ kwame_talk_bar_done = true
    Kwame Mensah: They're drinking like the sea is coming for them. The way the speaker talks, it might be.
    Kwame Mensah: The fridge is full, too. Gwen's orders.
    Kwame Mensah: I know every regular's drink, and what they carry in with them. Nobody gets the wrong glass at my bar.
}
-> hub.topics

=== kwame_bar_offer ===
{ kwame_offer_seen:
    Kwame Mensah: Not much. It hasn't let up all night.
}
~ kwame_offer_seen = true
* [(Cover story) I'm from the alarm firm. Did our engineer leave anything behind after the test? #kind:trick] -> kwame_cover_story
+ [Just a drink, thanks. #kind:say]
    ~ kwame_offer_passed = true
    Kwame Mensah: Coming up.
    -> kwame_glasses_offers

=== kwame_cover_story ===
~ kwame_keylogger_given = true
Kwame Mensah: That plug on the till? Take it. I keep catching my sleeve on it. #give_item:usb:lodge_kwame_keylogger
-> hub.topics

=== kwame_regulars ===
~ kwame_regulars_heard = true
Kwame Mensah: By the second pint the regulars tell me everything. The dog's name, the boat's name, the grandchildren's.
Kwame Mensah: One told me his bank password was his boat. Then he told me what the boat's called. #give_item:technique_card:card_guessable
-> hub.topics

=== kwame_tryon ===
~ kwame_tryon_heard = true
Kwame Mensah: A man came in last month. Said the chairman had sent him to take the takings to the bank.
Kwame Mensah: I'd zipped the bag before I thought to ring the chairman. He'd never heard of the man. #give_item:technique_card:card_authority
-> hub.topics

=== kwame_terrace ===
Kwame Mensah: Tomasz was out on the terrace with his pipe when the bell rang, just after ten past. #grant_fact:lodge_hs_kwame_wrona_terrace
// Hearsay H2 (fixed). The se_intel_lodge_hs_kwame_wrona_terrace write comes after the Narrator line, two spoken lines
// past the grant: the chat handles each line's tags before the next Continue(), so the grant has already set it. Written
// next to the grant, ink's look-ahead could set it in the grant line's own Continue() and the grant would skip
// (social-intel.js "held"; see d69f99bc55).
Kwame Mensah: I could see his smoke from here. He came back in smelling like a bonfire, same as always.
~ lodge_nar_hs_heard = true
Narrator: Hearsay. Noted, unconfirmed.
~ se_intel_lodge_hs_kwame_wrona_terrace = true
-> hub.topics

=== kwame_glasses ===
{ not (kwame_glasses_heard and kwame_offer_live()):
    Kwame Mensah: Glasses. Nobody's cleared the professor's sherry glass, Ravi's cup or Siobhan's mug all night.
    Kwame Mensah: Whatever's on them is from tonight. I polish the lot at closing, not before.
}
~ kwame_glasses_heard = true
-> kwame_glasses_offers

// True while the Cover story offer or the card trick can be opened: the hub's glasses question then reads "Anything new
// behind the bar?", so the player can see there is something to go back for. Same conditions as kwame_glasses_offers.
VAR kwame_glasses_heard = false
VAR tc_open_ded_l_menon = false // Synced scenario global, server-owned: this member will take questions about the others
=== function kwame_offer_live() ===
{ tech_cover_story_held and not kwame_keylogger_given and not lodge_keylogger_held and not ded_l_barman_reported:
    ~ return true
}
{ lodge_bar_tabs_read and (lodge_topic_mode or pq_ded_l_menon_taken) and not tc_open_ded_l_menon and not barman_trick_done and not barman_trick_won and not ded_l_barman_reported and ded_l_barman_influence > -40 and not se_intel_lodge_menon_b:
    ~ return true
}
~ return false

// The Cover story offer and the card trick sit here, not on the hub, so the hub stays short (owner, 27 Dec). They
// were under "Busy night?" until then; that is now small talk only. The trick needs the tab slip and a first meeting
// with Ravi, who has the bag; Ravi's cup is one of the glasses just named.
=== kwame_glasses_offers ===
{ tech_cover_story_held and not kwame_keylogger_given and not lodge_keylogger_held and not ded_l_barman_reported and not kwame_offer_passed:
    -> kwame_bar_offer
}
~ kwame_offer_passed = false
{ lodge_bar_tabs_read and (lodge_topic_mode or pq_ded_l_menon_taken) and not tc_open_ded_l_menon and not barman_trick_done and not barman_trick_won and not ded_l_barman_reported and ded_l_barman_influence > -40 and not se_intel_lodge_menon_b:
    -> kwame_glasses_more
}
-> hub.topics

=== kwame_glasses_more ===
+ {not lodge_topic_mode} [Ravi carries nothing in that laptop bag but cables. #kind:trick] -> kwame_trick
// Topic mode: a wrong detail, said on purpose, so that he puts it right and sends the player to Ravi
+ {lodge_topic_mode} [I owe Ravi a whisky. Put one on my tab? #kind:trick] -> kwame_trick
+ [Right. Thanks. #kind:say] -> hub.topics

=== kwame_kind ===
~ ded_l_barman_kind_given = true
{ not kwame_kind_counted:
    ~ kwame_kind_counted = true
    ~ se_influence(20, "kind_word")
}
{ ded_l_barman_reported:
    Kwame Mensah: Bit late for thanks. Still. Tea's on the house.
- else:
    Kwame Mensah: Kind of you. Nobody thanks the barman. Have this one on the house. It's only tea.
}
-> hub.topics

=== kwame_press_ask ===
~ kwame_press_counted = false
{
- ded_l_barman_influence <= -40:
    Kwame Mensah: One more and I tell the committee who's asking questions. Then everyone knows, and things go missing. #delivery: low, deadly serious
- ded_l_barman_wary:
    Kwame Mensah: You're asking again. Keep on, and people will start asking about you. #delivery: low, warning
- else:
    Kwame Mensah: I pour drinks. I don't tell tales. Lean on me and I'll stop being friendly.
}
+ [Not yet. Forget I asked. #kind:say] -> kwame_press_off
+ [Someone here isn't what they seem. Help me. #kind:ask] -> kwame_press

=== kwame_press_off ===
Kwame Mensah: Forgotten already.
-> hub.topics

=== kwame_press ===
// Same rule as the hub gate, for a reopen that lands here: no push before the claim can be given.
{ not kwame_press_counted and not hearsay_dealt and not se_intel_lodge_hs_kwame_quayle_vestry: -> hub.topics }
// Once-guarded: a reopen re-runs this knot top, and must not push twice.
{ not kwame_press_counted:
    ~ kwame_press_counted = true
    ~ ded_l_barman_questions += 1
    ~ kwame_press_band = se_influence(-20, "pressed")
}
// Band 3 is the report (the third push, T1): say so on the push itself. Otherwise the plain line.
{ kwame_press_band >= 3:
    Kwame Mensah: That's it. The committee hears who's asking, tonight. #delivery: cold, final
    -> hub.topics
}
// The push gives the dealt vestry claim the first time a stance is known; until then the press is hidden (hub gate
// and the guard above), so an unknown stance costs nothing. "Enough" only ever follows the claim.
{
- hearsay_dealt and not se_intel_lodge_hs_kwame_quayle_vestry:
    {lodge_hs_mark_kwame_quayle_vestry:
        Kwame Mensah: Fine. The professor went down the vestry corridor when the bell rang. Second time tonight. #grant_fact:lodge_hs_kwame_quayle_vestry #delivery: low, reluctant
    - else:
        Kwame Mensah: Fine. The professor sat at the bar right through the bell. She never went near the vestry. #grant_fact:lodge_hs_kwame_quayle_vestry #delivery: low, reluctant
    }
    ~ se_intel_lodge_hs_kwame_quayle_vestry = true
    ~ lodge_nar_hs_heard = true
    Narrator: Hearsay. Noted, unconfirmed.
- se_intel_lodge_hs_kwame_quayle_vestry:
    Kwame Mensah: Enough. That's all I know. #delivery: firm, done with it
}
-> hub.topics

=== kwame_trick ===
// The card on Ravi (signature slice 9). Priced at +10 influence, so the kind word (+20) comes first; below it is a push (Not yet / Try anyway).
{ ded_l_barman_influence < 10: -> kwame_trick_price }
-> kwame_trick_grant

=== kwame_trick_price ===
{ lodge_topic_mode:
    Kwame Mensah: Whisky, for Ravi? How well do you know him?
- else:
    Kwame Mensah: Funny thing to tell a barman. Why do you care what's in Ravi's bag?
}
+ [Not yet. #kind:say] -> hub.topics
+ [Try anyway (risk: refused for the night, and trust drops). #kind:trick] -> kwame_trick_push

=== kwame_trick_push ===
// The roll was rendered once at game creation; the gap between influence and the +10 price sets the odds.
{ lodge_push_barman_trick <= push_odds(10 - ded_l_barman_influence): -> kwame_trick_push_ok }
~ barman_trick_done = true
{ not kwame_trick_lost_counted:
    ~ kwame_trick_lost_counted = true
    ~ se_influence(-20, "trick_failed")
}
Kwame Mensah: Nice try. Members' habits stay behind this bar. #set_global:barman_trick_done:true #delivery: flat
Narrator: Kwame takes his tab slip back, picks up the house phone and rings the AV desk.
-> hub.topics

=== kwame_trick_push_ok ===
{ not kwame_trick_push_counted:
    ~ kwame_trick_push_counted = true
    ~ se_influence(-10, "push_granted")
}
~ kwame_trick_from_push = true
Kwame Mensah: All right. But you've got Ravi wrong. #delivery: reluctant
-> kwame_trick_grant

=== kwame_trick_grant ===
// The card is dealt (roleSets.texts): the scene shows the fact. The give is gated on the tab slip being held.
~ barman_trick_won = true
// Topic mode: no card and no clue. Kwame vouches, so Ravi will take questions; what Ravi says is hearsay.
{ lodge_topic_mode:
    Kwame Mensah: Ravi doesn't touch spirits. It's coffee, every time.
    Kwame Mensah: Tell him I sent you. He'll talk to you.
    Narrator: Kwame takes his tab slip back. #grant_fact:lodge_ask_ded_l_menon #set_global:barman_trick_won:true
    -> hub.topics
}
{ kwame_trick_from_push:
    Kwame Mensah: I keep a card on every regular. Here's his.
- else:
    Kwame Mensah: Cables? I keep a card on every regular. Here's his.
}
Narrator: Kwame slides Ravi's card across the bar and takes his tab slip back. You copy the card into your notebook and return it. #give_item:notes:lodge_kwame_menon_card #grant_fact:lodge_menon_b #set_global:barman_trick_won:true
-> hub.topics

=== kwame_lost_property ===
// Re-askable: the topic stays on the menu; each item goes once, and once all six are out he says so.
{ kwame_lp_quayle and kwame_lp_menon and kwame_lp_oduya and kwame_lp_wrona and kwame_lp_hargreaves and kwame_lp_siobhan:
    Kwame Mensah: That's everything from under the bar. You've cleaned me out.
    -> hub.topics
}
Kwame Mensah: Lost property lives under the bar. Whose?
-> kwame_lp_menu

=== kwame_lp_menu ===
+ [Never mind. #kind:say] -> hub.topics
* {not kwame_lp_quayle} [Anything of Professor Quayle's? #kind:ask] -> kwame_lp_quayle_give
* {not kwame_lp_menon} [Anything of Ravi Menon's? #kind:ask] -> kwame_lp_menon_give
* {not kwame_lp_oduya} [Anything of Delphine Oduya's? #kind:ask] -> kwame_lp_oduya_give
* {not kwame_lp_wrona} [Anything of Tomasz Wrona's? #kind:ask] -> kwame_lp_wrona_give
* {not kwame_lp_hargreaves} [Anything of Mei Lin Hargreaves's? #kind:ask] -> kwame_lp_hargreaves_give
* {not kwame_lp_siobhan} [Anything of Siobhan Doyle's? #kind:ask] -> kwame_lp_siobhan_give

=== kwame_lp_quayle_give ===
~ kwame_lp_quayle = true
#give_item:clipboard:lodge_lv_quayle_3
Kwame Mensah: The vote of thanks card, hers.
{ not (pq_ded_l_quayle_wronged or pq_ded_l_quayle_beaten):
    Kwame Mensah: She's in the library, last I saw.
}
-> kwame_lp_menu

=== kwame_lp_menon_give ===
~ kwame_lp_menon = true
#give_item:pnw_batteries:lodge_lv_menon_3
Kwame Mensah: Microphone batteries, Ravi's.
{ not (pq_ded_l_menon_wronged or pq_ded_l_menon_beaten):
    Kwame Mensah: Ravi's in the hall. He'll be glad of those.
}
-> kwame_lp_menu

=== kwame_lp_oduya_give ===
~ kwame_lp_oduya = true
#give_item:gloves_box:lodge_lv_oduya_3
Kwame Mensah: The display case gloves, Delphine's.
{ not (pq_ded_l_oduya_wronged or pq_ded_l_oduya_beaten):
    Kwame Mensah: She's in the bar, just there.
}
-> kwame_lp_menu

=== kwame_lp_wrona_give ===
~ kwame_lp_wrona = true
#give_item:checklist:lodge_lv_wrona_3
Kwame Mensah: The pilots' night rota, Tomasz's.
{ not (pq_ded_l_wrona_wronged or pq_ded_l_wrona_beaten):
    Kwame Mensah: He's in the bar, or out on the terrace.
}
-> kwame_lp_menu

=== kwame_lp_hargreaves_give ===
~ kwame_lp_hargreaves = true
#give_item:office-misc-pens:lodge_lv_hargreaves_3
Kwame Mensah: The signing pen, Mei Lin had it last.
{ not (pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_beaten):
    Kwame Mensah: She's in the library.
}
-> kwame_lp_menu

=== kwame_lp_siobhan_give ===
~ kwame_lp_siobhan = true
#give_item:book:lodge_lv_siobhan_3
Kwame Mensah: The raffle book, Siobhan's.
Kwame Mensah: Leave it by her office.
-> kwame_lp_menu

=== kwame_hand_over ===
{ pq_ded_l_barman_handed:
    Kwame Mensah: You already did. Drawer and all. Thanks again.
    -> hub.topics
}
Kwame Mensah: You've done it? Let me check.
Narrator: You show Kwame the till is open. #quest:ded_l_barman
{ pq_ded_l_barman_refused != "":
    -> kwame_quest_refused
}
Kwame Mensah: Drawer, float, the lot. You're a wonder.
{ lodge_topic_mode:
    Kwame Mensah: Lost property's yours to go through.
- else:
    Kwame Mensah: Lost property's yours to go through. And ask me who was on the terrace at the bell.
}
{ not kwame_keylogger_given and not lodge_keylogger_held:
    ~ kwame_keylogger_given = true
    Kwame Mensah: Saltgate's engineer left a little plug on my till after the alarm test. Have it. It's no use to me. #give_item:usb:lodge_kwame_keylogger
}
-> hub.topics

=== kwame_quest_refused ===
{
- pq_ded_l_barman_refused == "steps":
    Kwame Mensah: Still locked. It's the admin screen that beats me. Come back when it opens.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

=== kwame_leave ===
Kwame Mensah: Go easy. #exit_conversation
-> hub.topics

=== function push_odds(gap) ===
// Odds (percent) by the gap between influence and the request's price: 5 or less 75, 6 to 15 50, more than 15 25.
{
- gap <= 5: ~ return 75
- gap <= 15: ~ return 50
- else: ~ return 25
}
