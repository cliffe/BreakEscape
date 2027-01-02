// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §5.1, §6.2, §9 T1, §10.1).
// Kwame Mensah, barman. Staff (koImmune): never a suspect, always truthful, and he answers no clue questions.
// MCI F3: his own model (wary -20, refuses -40, reports -60), no Cool/Cold stages. He helps with the till errand,
// lost property (one lever item per member and Siobhan, given once each, L5's itemsHeld, lodge_lv_<owner>_3),
// the technique cards in his small talk, the Cover story keylogger, and the whisky trick that gets Ravi Menon to
// take questions (priced at +10; below it a push, Not yet / Try anyway). The dusting tip names three glasses alike
// and grants nothing (§6.2, condition 7). The kind word gives +20 once (the recovery). Resting point: hub.topics.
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
VAR kwame_stirs_noted = false
VAR kwame_robes_noted = false
VAR doom_threshold_stirs = false // Synced scenario global (c3r1 J1)
VAR doom_threshold_robes = false // Synced scenario global (c3r1 J1)
VAR ded_l_barman_wary = false
VAR ded_l_barman_kind_given = false
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR kwame_lp_quayle = false
VAR kwame_lp_menon = false
VAR kwame_lp_oduya = false
VAR kwame_lp_wrona = false
VAR kwame_lp_hargreaves = false
VAR kwame_lp_siobhan = false
VAR kwame_met = false
VAR kwame_ready_noted = false // the one-line thanks once both quest steps are ticked
VAR kwame_till_asked = false
VAR kwame_talk_bar_done = false // the "Busy night?" first telling was given (a reload keeps it, a knot read count would not)
VAR kwame_printout_asked = false
VAR lodge_bar_tabs_read = false // Synced scenario global (the player has picked up tonight's tab slip)
VAR barman_trick_done = false // Synced scenario global (the card trick was tried and lost; Kwame keeps the slip and rings the AV desk)
VAR barman_trick_won = false // Synced scenario global (the card trick worked; Kwame's card on Ravi was handed over)
VAR lodge_push_barman_trick = 0 // Synced scenario global (the card-trick push roll 1..100, rendered once per game)
// Reopen once-guards (NPC-local): a person-chat reopen re-runs the knot top, and exit-and-talk-again is a fresh visit, so each
// influence write sits behind a flag set on its first run.
VAR kwame_kind_counted = false
VAR kwame_trick_lost_counted = false
VAR kwame_trick_push_counted = false
VAR pq_ded_l_barman_handed = false // server-written (hand-in landed)
VAR pq_ded_l_barman_tool = false // Synced scenario global: set by the quest reward; opens the lost property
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
VAR player_role = "" // Synced scenario global: the role id, set by the role pick
VAR kwame_dropbox_given = false // NPC-local, saved: the errand's drop box was handed over (not to The Hacker)
// Favours v4 (CONTRACT_V4). Synced scenario globals (declared false in the scenario), except the kwame_* locals.
VAR pq_ded_l_hargreaves_handed = false // server-written: Hargreaves has had her piece, so her errand is over
VAR lodge_fav_hargreaves_yes = false // the player agreed to send Kwame for her notebook
VAR lodge_fav_hargreaves_done = false // ink-set here: Kwame is back with the notebook (only before her hand-in)
VAR lodge_fav_hargreaves_off = false // Synced scenario global: a fight ended her favour, so there is no errand
VAR ded_l_hargreaves_down = false // Synced scenario global: they are knocked out (a knock-out never sets _off)
VAR lodge_fav_kwame_wet = false // ink-set here: Kwame is soaked (true until he goes to get dry)
VAR lodge_fav_kwame_lied = false // ink-set here: the player told him Gwen wanted it
VAR lodge_fav_alarm_off = false // Oduya's flood alarm is silenced (scenario, at the panel)
VAR lodge_fav_till_pw = false // scenario: the till admin password was changed
VAR kwame_errand_dropped = false // NPC-local: the player backed out of sending him
VAR kwame_lie_said = false // NPC-local: the "Gwen says she never asked" line was said
VAR kwame_soak_asked = false // NPC-local: "What happened down there?" was asked
VAR kwame_alarm_told = false // NPC-local: the player told him the flood alarm is off
VAR kwame_till_heard = false // NPC-local: the whole till request has been said
VAR lodge_fav_till_in = false // scenario: the till drawer has been opened by its PIN
VAR kwame_drawer_noted = false // NPC-local: "that's the drawer" was said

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
-> kwame_till_offer

// The till favour (WORDS.md 2, with the WORDS_V4 7 cost). `+` choices: a no comes back through the hub.
// The plug condition matches the hand-over's gate, so he never promises a plug he won't give.
=== kwame_till_offer ===
{ kwame_till_heard: -> kwame_till_back }
~ kwame_till_heard = true
{
- player_role == "technician":
    Kwame Mensah: Get me back into it and you can have the plug the alarm engineer left on the till. And I'll go through lost property with you.
    Narrator: It sounded like a keylogger, the same as the ones in your kit. A spare meant one more keyboard you could watch.
- not kwame_keylogger_given and not lodge_keylogger_held:
    Kwame Mensah: Get me back into it and you can have what the alarm engineer left: a little USB plug, and a box that puts a laptop on the network.
    Kwame Mensah: And I'll go through lost property with you.
- else:
    Kwame Mensah: Get me back into it and you can have the box the alarm engineer left in the cellar. It puts a laptop on the lodge network.
    Kwame Mensah: And I'll go through lost property with you.
}
Kwame Mensah: Careful on the admin page. It runs the cellar pump too, and if that goes off, the cellar floods.
Kwame Mensah: And once you're in, change the password, would you? Then it's not just anyone's.
-> kwame_till_choices

// A return hears one line, not the whole request again.
=== kwame_till_back ===
{ lodge_fav_till_in:
    Kwame Mensah: Drawer's open, ta. Just the login left.
- else:
    Kwame Mensah: Till's still locked, if you'll have a go.
}
-> kwame_till_choices

=== kwame_till_choices ===
* [I'll have a go. #kind:help]
    ~ pq_ded_l_barman_taken = true
    Kwame Mensah: Good. Shout if you need anything from me. #set_global:pq_ded_l_barman_taken:true
    -> hub.topics
+ [Not right now. #kind:say]
    Kwame Mensah: No rush. The till's not going anywhere.
    -> hub.topics

=== hub ===
// A close during the hand-over can leave the plug or the box ungiven: he gives what is owed, first, once.
{ pq_ded_l_barman_handed:
    -> kwame_catch_up ->
}
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and not kwame_tide_said:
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
    Kwame Mensah: Would you look on the terrace for her? I've the bar to run.
}
// Favours v4: after the player lied to send him out, the next visit opens with this, once.
{ lodge_fav_kwame_lied and lodge_fav_hargreaves_done and not kwame_lie_said:
    ~ kwame_lie_said = true
    Kwame Mensah: Gwen says she never asked for anything. Next time, just tell me straight.
}
{
- ded_l_barman_wary:
    Kwame Mensah: Back? I've glasses to polish, and they don't ask questions. #delivery: flat, cooler than before
- pq_ded_l_barman_ready and not pq_ded_l_barman_handed and not kwame_ready_noted:
    // Round 3: both steps are ticked (till open, float tallied), so he says thanks before the hand-in choice shows.
    ~ kwame_ready_noted = true
    Kwame Mensah: The till's open and the float tallies. Thank you. Tell me it's done and I'll hold up my end.
- lodge_fav_till_in and pq_ded_l_barman_taken and not pq_ded_l_barman_ready and not pq_ded_l_barman_handed and not kwame_drawer_noted:
    // The drawer is open but the admin login isn't cracked: say what is left (a live tester stopped here).
    ~ kwame_drawer_noted = true
    Kwame Mensah: That's the drawer, thanks. I still need the admin password.
    Kwame Mensah: There's a printout I dropped at the end of the bar. Your laptop might make something of it.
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
+ {not kwame_talk_bar_done and kwame_core() < 7 and kwame_fav_n() < 3} [Busy night? #kind:ask] -> kwame_talk_bar
* {kwame_talk_bar_done and not kwame_regulars_heard and kwame_core() < 7 and kwame_fav_n() < 3} [You must hear a lot behind the bar. #kind:ask] -> kwame_regulars
* {kwame_talk_bar_done and kwame_regulars_heard and not kwame_tryon_heard and kwame_core() < 7 and kwame_fav_n() < 3} [Anyone ever try it on with you? #kind:ask] -> kwame_tryon
+ [{kwame_glasses_heard and kwame_offer_live():Anything new behind the bar?|Anything here worth a closer look?} #kind:ask] -> kwame_glasses
// Favours v4: Hargreaves's errand (gone once he is back or once she has had her piece; "not now" leaves it open),
// then the alarm, the soaking and the put-right. kwame_fav_n() counts them; the till and printout questions make way.
+ {kwame_errand_live()} [Mei Lin dropped her notebook on the quay steps. Would you fetch it? #kind:say] -> kwame_errand_truth
+ {kwame_errand_live()} [(Lie) Gwen wants a notebook fetched from the quay steps. #kind:say] -> kwame_errand_lie
+ {kwame_errand_live()} [I won't send you out in this. #kind:leave] -> kwame_errand_drop
* {kwame_alarm_tell_shown()} [The flood alarm's off for now. #kind:say] -> kwame_alarm_tell
* {lodge_fav_kwame_wet and not kwame_soak_asked} [What happened down there? #kind:ask] -> kwame_soak
* {lodge_fav_kwame_wet} [Go and get dry, Kwame. #kind:say] -> kwame_dry
+ {not pq_ded_l_barman_taken and not pq_ded_l_barman_ready and not pq_ded_l_barman_handed} [About getting you back into the till... #kind:help] -> kwame_till_offer
* {not kwame_till_asked and not pq_ded_l_barman_taken and not pq_ded_l_barman_handed and kwame_fav_n() == 0} [What about the till? #kind:ask] -> kwame_till
+ {pq_ded_l_barman_taken and not pq_ded_l_barman_ready and not pq_ded_l_barman_handed and kwame_fav_n() == 0} [What's still to do on the till? #kind:ask] -> kwame_till_left
* {not kwame_printout_asked and kwame_fav_n() == 0} [What do you print at shift change? #kind:ask] -> kwame_printout
+ {(pq_ded_l_barman_tool or pq_ded_l_barman_handed) and not (kwame_lp_quayle and kwame_lp_menon and kwame_lp_oduya and kwame_lp_wrona and kwame_lp_hargreaves and kwame_lp_siobhan)} [Has anything been handed in? #kind:ask] -> kwame_lost_property
+ {pq_ded_l_barman_ready and not pq_ded_l_barman_handed} [I've got you back into the till. #kind:help] -> kwame_hand_over
* {not ded_l_barman_kind_given and kwame_core() + kwame_chat_shown() < 6} [Thanks for keeping everyone's glass full. #kind:say] -> kwame_kind
+ [I'll leave you to it. #kind:leave] -> kwame_leave

// Choice-list length (owner, 27 Dec): about six on show. Small talk (the first "Busy night?", regulars, try-on)
// makes way only when seven other choices are up, because two of those lines give technique cards. The thanks line makes
// way at six. They come back as the others retire.
// Keep in step with = topics: this counts every choice there that is not small talk or thanks.
// Favours v4: the favour choices count here too, so the six-choice cap holds (the till and printout questions make
// way while any favour choice shows; small talk also makes way when three do).
=== function kwame_core() ===
~ temp f = kwame_fav_n()
~ temp n = 2 + f // "Anything here worth a closer look?" and the exit, plus the favour choices
{ not kwame_till_asked and not pq_ded_l_barman_taken and not pq_ded_l_barman_handed and f == 0:
    ~ n = n + 1
}
{ pq_ded_l_barman_taken and not pq_ded_l_barman_ready and not pq_ded_l_barman_handed and f == 0:
    ~ n = n + 1
}
{ not kwame_printout_asked and f == 0:
    ~ n = n + 1
}
{ not pq_ded_l_barman_taken and not pq_ded_l_barman_ready and not pq_ded_l_barman_handed:
    ~ n = n + 1
}
{ (pq_ded_l_barman_tool or pq_ded_l_barman_handed) and not (kwame_lp_quayle and kwame_lp_menon and kwame_lp_oduya and kwame_lp_wrona and kwame_lp_hargreaves and kwame_lp_siobhan):
    ~ n = n + 1
}
{ pq_ded_l_barman_ready and not pq_ded_l_barman_handed:
    ~ n = n + 1
}
~ return n

// 1 when a small-talk line is on the menu.
=== function kwame_chat_shown() ===
{ kwame_core() >= 7 or kwame_fav_n() >= 3:
    ~ return 0
}
{ not kwame_talk_bar_done or (kwame_talk_bar_done and not kwame_regulars_heard) or (kwame_talk_bar_done and kwame_regulars_heard and not kwame_tryon_heard):
    ~ return 1
}
~ return 0

// Favours v4. Hargreaves's errand shows while she has a yes, he is not back, and she has not had her piece.
=== function kwame_errand_live() ===
~ return lodge_fav_hargreaves_yes and not lodge_fav_hargreaves_done and not pq_ded_l_hargreaves_handed and not lodge_fav_hargreaves_off and not ded_l_hargreaves_down

=== function kwame_alarm_tell_shown() ===
~ return lodge_fav_alarm_off and not kwame_alarm_told and not kwame_errand_live()

// How many favour choices are on the menu (at most three at once: the errand's three, or alarm, soaked and dry).
=== function kwame_fav_n() ===
~ temp n = 0
{ kwame_errand_live():
    ~ n = n + 3
}
{ kwame_alarm_tell_shown():
    ~ n = n + 1
}
{ lodge_fav_kwame_wet and not kwame_soak_asked:
    ~ n = n + 1
}
{ lodge_fav_kwame_wet:
    ~ n = n + 1
}
~ return n

// The errand: he goes out by the porch and comes back soaked. The favour is done on the line he is back.
=== kwame_errand_truth ===
Kwame Mensah: Out on the quay steps, in this? Go on, then. For her.
-> kwame_errand_go

=== kwame_errand_lie ===
~ lodge_fav_kwame_lied = true
Kwame Mensah: Gwen wants it? Right. If Gwen's asking, I'll go. #set_global:lodge_fav_kwame_lied:true
-> kwame_errand_go

=== kwame_errand_go ===
Narrator: Kwame takes his coat and goes out by the porch.
~ lodge_fav_kwame_wet = true
~ lodge_fav_hargreaves_done = true
Narrator: A few minutes later he's back, soaked to the knee, with the notebook. #set_global:lodge_fav_kwame_wet:true #set_global:lodge_fav_hargreaves_done:true
Kwame Mensah: Got her notebook. It's drying behind the bar. Tell her, would you?
-> hub.topics

// Not now: the errand stays open for a later visit, and her hand-in still works. Closes the chat with his usual goodbye.
// kwame_errand_dropped is no longer set or read (the VAR stays so old saves still load).
=== kwame_errand_drop ===
-> kwame_leave

=== kwame_alarm_tell ===
~ kwame_alarm_told = true
Kwame Mensah: Off? Then I'll keep an eye on the cellar floor myself.
-> hub.topics

=== kwame_soak ===
~ kwame_soak_asked = true
Kwame Mensah: Something had hold of my boot. I'm not saying what.
-> hub.topics

// The put-right: the bucket and sign go (scenario follows lodge_fav_kwame_wet).
=== kwame_dry ===
~ lodge_fav_kwame_wet = false
Kwame Mensah: Fair. There's dry socks in lost property, somewhere. #set_global:lodge_fav_kwame_wet:false
-> hub.topics

=== kwame_till ===
~ kwame_till_asked = true
Kwame Mensah: The till takes a four-digit PIN. The admin screen is the one with the password I never set.
Kwame Mensah: The float tally is in the till, and I only open it at close.
-> hub.topics

// Re-askable while the favour is open: which part is left. The ink can't see the cracked password, so with the drawer
// shut the line has to be true with or without it.
=== kwame_till_left ===
{ lodge_fav_till_in:
    Kwame Mensah: The drawer's done. Just the admin password now.
- else:
    Kwame Mensah: Drawer's still locked. I need that open. And the admin password, if you've not got in with it yet.
}
-> hub.topics

=== kwame_printout ===
~ kwame_printout_asked = true
Kwame Mensah: The till admin record, from shift change. I dropped it on the floor at the end of the bar.
Kwame Mensah: The password's on it, but scrambled. Your laptop might make something of it.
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
Kwame Mensah: I'd zipped the bag before I thought to ring the chairman. He'd never heard of the man.
-> hub.topics

=== kwame_glasses ===
{
- not kwame_glasses_heard:
    Kwame Mensah: Glasses. Nobody's cleared the professor's sherry glass, Ravi's cup or Siobhan's mug all night.
    Kwame Mensah: Whatever's on them is from tonight. I polish the lot at closing, not before.
- not kwame_offer_live():
    Kwame Mensah: Same three glasses. Still not polished.
}
~ kwame_glasses_heard = true
-> kwame_glasses_offers

// True while the Cover story offer or the card trick can be opened: the hub's glasses question then reads "Anything new
// behind the bar?", so the player can see there is something to go back for. Same conditions as kwame_glasses_offers.
VAR kwame_glasses_heard = false
VAR tc_open_ded_l_menon = false // Synced scenario global, server-owned: this member will take questions about the others
=== function kwame_offer_live() ===
{ tech_cover_story_held and not kwame_keylogger_given and not lodge_keylogger_held:
    ~ return true
}
{ lodge_bar_tabs_read and not tc_open_ded_l_menon and not barman_trick_done and not barman_trick_won and ded_l_barman_influence > -40:
    ~ return true
}
~ return false

// The Cover story offer and the card trick sit here, not on the hub, so the hub stays short (owner, 27 Dec). They
// were under "Busy night?" until then; that is now small talk only. The trick needs only the tab slip from the bar
// counter and this question, so Ravi can always be opened from the bar; Ravi's cup is one of the glasses just named.
=== kwame_glasses_offers ===
{ tech_cover_story_held and not kwame_keylogger_given and not lodge_keylogger_held and not kwame_offer_passed:
    -> kwame_bar_offer
}
~ kwame_offer_passed = false
{ lodge_bar_tabs_read and not tc_open_ded_l_menon and not barman_trick_done and not barman_trick_won and ded_l_barman_influence > -40:
    -> kwame_glasses_more
}
-> hub.topics

=== kwame_glasses_more ===
// A wrong detail, said on purpose, so that he puts it right and sends the player to Ravi
+ [I owe Ravi a whisky. Put one on my tab? #kind:trick] -> kwame_trick
+ [Right. Thanks. #kind:say] -> hub.topics

=== kwame_kind ===
~ ded_l_barman_kind_given = true
{ not kwame_kind_counted:
    ~ kwame_kind_counted = true
    ~ se_influence(20, "kind_word")
}
Kwame Mensah: Kind of you. Nobody thanks the barman. Have this one on the house. It's only tea.
-> hub.topics

=== kwame_trick ===
// The card on Ravi (signature slice 9). Priced at +10 influence, so the kind word (+20) comes first; below it is a push (Not yet / Try anyway).
{ ded_l_barman_influence < 10: -> kwame_trick_price }
-> kwame_trick_grant

=== kwame_trick_price ===
Kwame Mensah: Whisky, for Ravi? How well do you know him?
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
Narrator: Kwame takes his tab slip back and turns to the till.
-> hub.topics

=== kwame_trick_push_ok ===
{ not kwame_trick_push_counted:
    ~ kwame_trick_push_counted = true
    ~ se_influence(-10, "push_granted")
}
Kwame Mensah: All right. But you've got Ravi wrong. #delivery: reluctant
-> kwame_trick_grant

=== kwame_trick_grant ===
// No card and no clue: Kwame vouches, so Ravi will take questions.
~ barman_trick_won = true
Kwame Mensah: Ravi doesn't touch spirits. It's coffee, every time.
Kwame Mensah: I'll ring the AV desk and tell him you're all right.
Narrator: Kwame takes his tab slip back. #grant_fact:lodge_ask_ded_l_menon #set_global:barman_trick_won:true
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
    Kwame Mensah: Ravi's usually in the hall. He'll be glad of those.
}
-> kwame_lp_menu

=== kwame_lp_oduya_give ===
~ kwame_lp_oduya = true
#give_item:gloves_box:lodge_lv_oduya_3
Kwame Mensah: The display case gloves, Delphine's.
{ not (pq_ded_l_oduya_wronged or pq_ded_l_oduya_beaten):
    Kwame Mensah: She's usually in the bar.
}
-> kwame_lp_menu

=== kwame_lp_wrona_give ===
~ kwame_lp_wrona = true
#give_item:checklist:lodge_lv_wrona_3
Kwame Mensah: The pilots' night rota, Tomasz's.
{ not (pq_ded_l_wrona_wronged or pq_ded_l_wrona_beaten):
    Kwame Mensah: He's usually in the bar, or out on the terrace.
}
-> kwame_lp_menu

=== kwame_lp_hargreaves_give ===
~ kwame_lp_hargreaves = true
#give_item:office-misc-pens:lodge_lv_hargreaves_3
Kwame Mensah: The signing pen, Mei Lin had it last.
{ not (pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_beaten):
    Kwame Mensah: She's mostly in the library.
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
{ lodge_fav_till_pw:
    Kwame Mensah: You changed it? Good. I'll sleep better.
- else:
    Kwame Mensah: Still the old password, then. I'll ask Siobhan in the morning.
}
Kwame Mensah: Lost property's yours to go through.
// The Hacker is promised a spare plug in the offer, so a keylogger already held does not stop it for them.
{ not kwame_keylogger_given and (not lodge_keylogger_held or player_role == "technician"):
    ~ kwame_keylogger_given = true
    Kwame Mensah: Saltgate's engineer left a little plug on my till after the alarm test. Have it. It's no use to me. #give_item:usb:lodge_kwame_keylogger
}
// The Hacker starts with a drop box (kit_dropbox), so only the other roles get this one.
{ player_role != "technician" and not kwame_dropbox_given:
    ~ kwame_dropbox_given = true
    Kwame Mensah: The alarm engineer left this box in the cellar, too. Plug it into a network socket and your laptop's on the lodge network. #give_item:drop_box:lodge_kwame_dropbox
}
-> hub.topics

// What the hand-over owes and has not given. The conditions match its two gives above.
=== function kwame_plug_owed() ===
~ return not kwame_keylogger_given and (not lodge_keylogger_held or player_role == "technician")

=== function kwame_box_owed() ===
~ return player_role != "technician" and not kwame_dropbox_given

=== kwame_catch_up ===
{ kwame_plug_owed() or kwame_box_owed():
    { kwame_plug_owed():
        ~ kwame_keylogger_given = true
        #give_item:usb:lodge_kwame_keylogger
    }
    { kwame_box_owed():
        ~ kwame_dropbox_given = true
        #give_item:drop_box:lodge_kwame_dropbox
    }
    Kwame Mensah: Hang on, you went off without your kit. Here.
}
->->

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
