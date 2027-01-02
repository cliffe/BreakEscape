// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §5.1, §6.1, §10.1).
// Gwen Pryce, steward: foyer desk and cloak hatch. Staff (koImmune): never a suspect, always truthful, and she
// answers no clue questions. She helps with places, tools and gossip that opens doors: the codes and key for the
// collection store, robing chest and lectern cupboard (gwen_open), the claim-ticket trick that gets Mei Lin to
// take questions, lost property and her keys. Influence: her one small-talk topic pays +5; Cool brings a push
// on the claim ticket; Cold closes the night chat, the trick and the keys offer (lost property stays open at
// every stage); Burned: clam-up, one cascade to Siobhan (and she hears from Siobhan
// or from Wrona, whose friend she is; the cascade greeting names whichever of them was burned).
// Recovery is filing: she is thawed once by a player putting a member's lost item in the lost property
// box (scenario trigger), never by a pickup. She points the player at Kwame's fridge (§6.1), keeps lost
// property (one lever item per member and Siobhan, each given once), and hands over her keys on
// "I'll mind the desk" only while the circle has not been warned (eh_circle_warned, the first wrong
// call's cost, §10.1; DL9 reads this gate). The keys and the lost-property items live in her itemsHeld
// (lost property from L5, lodge_lv_<owner>_2); the keys' give sits in a has_key branch. Resting point: hub.topics.
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR gwen_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR tide_lights_warned = false // Synced scenario global (tide event "lights fail": the first dip)
VAR tide_lights_cost = false // Synced scenario global, server-written (the main fuse has blown)
VAR tide_lights_back = false // Synced scenario global (the town fixed it)
VAR tide_lights_reset = false // Synced scenario global (the player reset the board in the dark)
VAR tide_lights_saved = false // Synced scenario global (the player reset the board before the blackout)
VAR gwen_lights_said = 0 // NPC-local, saved with her variables: the lights state she last spoke to
VAR eh_circle_warned = false
VAR ded_l_steward_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_steward_wary = false
VAR gwen_night_heard = false // NPC-local, saved with her variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR ded_l_steward_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_steward_burned = false // Synced scenario global
VAR ded_l_steward_recovered = false // Synced scenario global
VAR ded_l_steward_cascade_heard = false // Synced scenario global
VAR ded_l_wrona_burned = false // Synced scenario global (read only to name who the cascade came from)
VAR ded_l_secretary_burned = false // Synced scenario global (ditto)
VAR gwen_push_owed = false
VAR gwen_push_new = 0
VAR lodge_gwen_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_steward_trick = 0 // Synced scenario global (the claim-ticket push roll 1..100, rendered once per game)
VAR lodge_cloak_ticket_found = false // Synced scenario global (the player has picked up the cloakroom ticket)
VAR steward_trick_done = false // Synced scenario global (the claim-ticket trick was tried and lost; she keeps the ticket)
VAR steward_trick_won = false // Synced scenario global (the claim-ticket trick worked; the bag's page was handed over)
VAR hargreaves_gwen_asked = false // Synced scenario global: Mei Lin already takes questions (the Gwen question), so the ticket trick is not needed
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_push_ok = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR gwen_cool_noted = false
VAR gwen_burned_noted = false
VAR gwen_cold_noted = false
VAR gwen_cascade_noted = false
VAR gwen_thaw_noted = false
VAR lodge_gwen_warned_harbour = false // Synced scenario global (Tomasz has warned her about a false harbour-office name; set by the scenario trigger)
VAR gwen_harbour_noted = false
VAR gwen_went_cold = false // This conversation only: a push just took her to Cold, before the global has synced back
VAR has_key = false
VAR gwen_keys_given = false
VAR tech_urgency_held = false // Server-written global (the Urgency card is held)
VAR tech_authority_held = false // Server-written global (the Borrowed authority card is held)
VAR gwen_urgency_used = false
VAR gwen_authority_used = false
VAR gwen_favours_seen = false
VAR gwen_favour_done = false
VAR gwen_favour_refused = false
VAR gwen_visitors_heard = false
VAR gwen_lp_quayle = false
VAR gwen_lp_menon = false
VAR gwen_lp_oduya = false
VAR gwen_lp_wrona = false
VAR gwen_lp_hargreaves = false
VAR gwen_lp_siobhan = false
VAR gwen_lp2_quayle = false
VAR gwen_lp2_menon = false
VAR gwen_lp2_oduya = false
VAR gwen_lp2_wrona = false
VAR gwen_lp2_hargreaves = false
VAR gwen_met = false
VAR gwen_store_given = false // NPC-local: the collection store code note was handed over
VAR gwen_chest_given = false // NPC-local: the robing chest code note was handed over
VAR gwen_lectern_given = false // NPC-local: the lectern cupboard key was handed over
VAR lodge_deep_a_turned = false // Synced scenario global: Eddie Tarrant turned on the terrace (early fights)
VAR lodge_ko_deep_b = false // Synced scenario global: the Deep One in the cloakroom was knocked out (early fights)
VAR gwen_eddie_noted = false // NPC-local, saved with her variables: her Eddie aside was heard
VAR gwen_deep_b_noted = false // NPC-local, saved with her variables: her cloakroom-noise aside was heard
VAR gwen_aside_now = false // This conversation only: an aside played, so the claim-ticket exchange waits for another visit
VAR gwen_trick_lost_counted = false // reopen once-guards (NPC-local): each influence write lands once
VAR gwen_trick_push_counted = false
VAR gwen_stirs_noted = false
VAR gwen_robes_noted = false
VAR doom_threshold_stirs = false // Synced scenario global (c3r1 J1)
VAR doom_threshold_robes = false // Synced scenario global (c3r1 J1)
VAR pq_ded_l_steward_handed = false // server-written (hand-in landed)
VAR gwen_ready_noted = false // the one-line acknowledgement once both steps are ticked and the hand-in is open
VAR pq_ded_l_steward_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_steward_taken = false // ink-set at the quest ask (the casebook Quests row)
VAR pq_ded_l_steward_refused = "" // client-written: "" when the hand-in landed, else the refusal code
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
VAR lodge_turn_on = false // Scenario global, true in every game made since the handler's turn call
VAR lodge_turn_heard = false // Synced scenario global: the turn call ran to its end (Father Dagon has been told)
// Favours v4, Gwen's hatch-card mail (SQ/WORDS_V4.md 7): a yes or a "not just now" at the start; the mail left open is the cost.
VAR player_role = "" // Synced scenario global: the role id ("technician" is The Hacker)
VAR lodge_fav_gwen_tool = false // Synced scenario global: her reward has been given (set on the line that gives it)
VAR lodge_fav_mail_open = false // Synced scenario global: her desk PC mail is open on screen (the scenario sets it; she locks it)
VAR lodge_fav_mail_left = false // Synced scenario global: the player walked away from the foyer with her mail open (before the hand-in)
VAR gwen_mail_left_said = false // NPC-local, saved with her variables: "You left my mail open" was said
VAR lodge_hargreaves_going_private = false // Synced scenario global: Mei Lin said she'll make her page private (set in her rapport)
VAR gwen_private_said = false // NPC-local, saved: Gwen's "she asked me how to make a page private" line was said (once)

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ gwen_met: -> hub }
~ gwen_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ gwen_tide_said = true
}
Gwen Pryce: Evening, love! Welcome to Members' Night. Coats go through the hatch, when it agrees to open.
Gwen Pryce: Kwame's fridge is full tonight, if you're peckish.
Gwen Pryce: And I keep everyone's lost property. Folk come for their own things.
// A friend's scare before this first talk: say so before asking a favour (same lines as the hub's cascade greeting).
{ ded_l_steward_cascade_heard and not gwen_cascade_noted and not ded_l_steward_burned:
    ~ gwen_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    { ded_l_wrona_burned and not ded_l_secretary_burned:
        Gwen Pryce: Tomasz told me about you. I'll keep this quick. #delivery: guarded
    - else:
        Gwen Pryce: Siobhan told me about you. I'll keep this quick. #delivery: guarded
    }
}
Gwen Pryce: The office emailed me about new hatch cards and I can't make head nor tail of it. Would you have a look for me, on my desk PC?
Gwen Pryce: It wants signing in. The card's in my drawer, just there.
-> gwen_mail_offer ->
{ ((ded_l_steward_cascade_heard and not gwen_cascade_noted) or (lodge_gwen_warned_harbour and not gwen_harbour_noted)) and not ded_l_steward_burned: -> hub }
-> hub.topics

=== hub ===
{ pq_ded_l_steward_ready and not pq_ded_l_steward_handed and not gwen_ready_noted:
    ~ gwen_ready_noted = true
    Gwen Pryce: You've read that hatch card mail, love. Come and tell me when you're ready.
}
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ gwen_went_cold = false
~ gwen_push_owed = false
// A granted push closed or reloaded on its clue line: the -10 is charged here, once (PUSH-COLD).
-> gwen_push_charge ->
{ gwen_push_owed:
    ~ gwen_push_owed = false
    // Finished with the player (struck, revealed or burned): the -10 above still counts, but the note would
    // play before their parting line, telling the player to find another way after they already had.
    { not ded_l_steward_burned:
        -> gwen_push_ok_note(gwen_push_new) ->
    }
}
~ gwen_aside_now = false
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and not gwen_tide_said and not ded_l_steward_burned:
    ~ gwen_tide_said = true
    Gwen Pryce: Oh, love, my heart's still pounding. And I'll be mopping sea water off that foyer floor till midnight.
}
// Tide event "lights fail" (S11): one line per new lights state, said once (a reopen or reload re-enters the hub). The lines
// for the lights coming back play only if she spoke of the fuse first. The same lines in every deal.
~ temp lights_now = gwen_lights_state()
{ lights_now != gwen_lights_said and not ded_l_steward_burned:
    {
    - lights_now == 1:
        Gwen Pryce: The main fuse is on its way out, love, and I've the door to mind.
    - lights_now == 2:
        Gwen Pryce: That's the fuse gone. The town will send someone, but it could be a while.
    - lights_now == 3 and gwen_lights_said > 0:
        Gwen Pryce: There we are. The town's man got them back on at last.
    - lights_now >= 4 and gwen_lights_said > 0:
        Gwen Pryce: That was you at the fuse board, wasn't it? Thank you, love.
    }
    ~ gwen_lights_said = lights_now
}
{
- ded_l_steward_burned:
    { not gwen_burned_noted:
        ~ gwen_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Gwen Pryce: I've nothing more to say to you, love. Off you go. #delivery: flat, final
- ded_l_steward_cascade_heard and not gwen_cascade_noted:
    ~ gwen_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    { ded_l_wrona_burned and not ded_l_secretary_burned:
        Gwen Pryce: Tomasz told me about you. I'll keep this quick. #delivery: guarded
    - else:
        Gwen Pryce: Siobhan told me about you. I'll keep this quick. #delivery: guarded
    }
- lodge_gwen_warned_harbour and not gwen_harbour_noted:
    ~ gwen_harbour_noted = true
    // Tomasz's warning, not the player's pushing, may have cooled her: do not let the generic cool narrator claim otherwise later.
    { ded_l_steward_wary or ded_l_steward_influence <= -20:
        ~ gwen_cool_noted = true
        ~ lodge_nar_cool = true
    }
    Gwen Pryce: Tomasz says someone's posing as the harbour office. I'll be watching the door. #delivery: wary
- ded_l_steward_cold:
    { not gwen_cold_noted:
        ~ gwen_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Gwen Pryce: I've said all I'm going to, love. #delivery: quiet, closed
- ded_l_steward_recovered and not gwen_thaw_noted:
    ~ gwen_thaw_noted = true
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Gwen Pryce: You handed that in, didn't you? Someone will be glad of it, love.
    Gwen Pryce: I was a bit sharp earlier, love. Sorry. #delivery: sheepish
- ded_l_steward_wary and ded_l_steward_influence < -10:
    { not gwen_cool_noted:
        ~ gwen_cool_noted = true
        { not lodge_nar_cool and ded_l_steward_influence <= -20:
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        Gwen Pryce: I'd rather have a bit less fuss tonight, if that's all right. #delivery: wary, polite
    - else:
        Gwen Pryce: Oh. You again. Will this be quick, love? #delivery: wary, polite
    }
- eh_circle_warned:
    Gwen Pryce: Folk are on edge tonight, love. Somebody's been saying things. #delivery: worried, lowered voice
    { not gwen_keys_given:
        Gwen Pryce: And I'm keeping my keys on me. Sorry. That hatch lock's older than I am, mind.
    }
- else:
    Gwen Pryce: {&Hello again, love. Need anything?|Back, love? What can I do you for?|Still finding your feet? Ask away.}
}
{ doom_threshold_stirs and not gwen_stirs_noted:
    ~ gwen_stirs_noted = true
    Gwen Pryce: Somebody's tracked wet footprints up the vestry corridor. Bare feet, love. I'm not mopping that.
}
{ doom_threshold_robes and not gwen_robes_noted:
    ~ gwen_robes_noted = true
    Gwen Pryce: The tide bell's gone again, love, and hours early. My nan would've had us all home by now.
}
// Early fights: at most one aside per visit, never with the claim-ticket exchange.
{ not ded_l_steward_cold and not ded_l_steward_burned:
    {
    - lodge_deep_a_turned and not gwen_eddie_noted:
        -> gwen_eddie
    - lodge_ko_deep_b and not gwen_deep_b_noted:
        -> gwen_deep_b
    }
}
-> topics

= topics
// Favours v4: her reward, if a chat closed between the hand-in and the gift (once: the global is set on the gift line).
{ pq_ded_l_steward_handed and not lodge_fav_gwen_tool:
    -> gwen_mail_reward ->
}
{ lodge_fav_mail_left and not gwen_mail_left_said and not ded_l_steward_burned:
    ~ gwen_mail_left_said = true
    ~ lodge_fav_mail_open = false
    Gwen Pryce: You left my mail open, love. I've locked it now. #set_global:lodge_fav_mail_open:false
}
* {not gwen_night_heard and not ded_l_steward_cold and not gwen_went_cold and gwen_core() < 8} [How's the night going? #kind:ask] -> gwen_talk_night
+ {gwen_night_heard and gwen_tech_usable() and not ded_l_steward_cold and not gwen_went_cold} [{gwen_favours_seen and not gwen_favour_done:About that favour...|Could you do me a favour?} #kind:ask] -> gwen_favours
* {gwen_night_heard and not gwen_visitors_heard and not ded_l_steward_burned and gwen_core() < 7} [Do you get many visitors you don't know? #kind:ask] -> gwen_visitors
+ {not ded_l_steward_burned} [Have you got a raffle card going? #kind:ask] -> gwen_raffle
+ {not gwen_aside_now and lodge_cloak_ticket_found and gwen_night_heard and not steward_trick_done and not steward_trick_won and not ded_l_steward_cold and not gwen_went_cold and not ded_l_steward_burned and not hargreaves_gwen_asked} [I've come for Mei Lin's bag. Here's her ticket. #kind:trick] -> gwen_trick
+ {gwen_open_offered()} [Could you help me open something? #kind:ask] -> gwen_open
+ [Anything in lost property? #kind:ask] -> gwen_lost_property
+ {pq_ded_l_steward_ready and not pq_ded_l_steward_handed} [I read that hatch card mail for you. #kind:help] -> gwen_hand_over
+ {gwen_mail_back_open()} [About that hatch card mail... #kind:help] -> gwen_mail_back
* {not gwen_mail_back_open()} [Where can I get something to eat? #kind:ask] -> gwen_food
+ {tide_lights_warned and not tide_lights_reset and not tide_lights_back and not tide_lights_saved and not ded_l_steward_burned} [Where's the fuse board? #kind:ask] -> gwen_fuse_board
* {not eh_circle_warned and not gwen_keys_given and not ded_l_steward_cold and not gwen_went_cold} [I'll mind the desk if you want a break. #kind:help] -> gwen_keys
+ [I'll let you get on. #kind:leave] -> gwen_leave

// Early fights (PLAN 11): once, after Eddie turned. Staff talk only, same in every deal.
=== gwen_eddie ===
~ gwen_eddie_noted = true
~ gwen_aside_now = true
Gwen Pryce: Have you seen Eddie? The boiler's making its noise.
* [He's gone into the sea. #kind:say]
    Gwen Pryce: Like Walter. I'll see to the boiler, then. #delivery: quiet
    -> hub.topics
* [He turned into something out on the terrace. #kind:say]
    Gwen Pryce: Don't say that where his mother can hear. I'll see to the boiler.
    -> hub.topics

// Early fights (PLAN 10.11): once, after the Deep One in the cloakroom was knocked out. Never in the same visit as the Eddie aside.
=== gwen_deep_b ===
~ gwen_deep_b_noted = true
~ gwen_aside_now = true
Gwen Pryce: What was that noise in the cloakroom?
* [Something from the sea. It's dealt with. #kind:say]
    Gwen Pryce: Then I'm keeping the porch door shut tonight. #delivery: shaken
    -> hub.topics
* [Just me. I knocked the coat rail over. #kind:trick]
    Gwen Pryce: Leave the coats, love. I'll hang them up later.
    -> hub.topics

=== gwen_talk_night ===
~ gwen_night_heard = true
{ not ded_l_steward_cold and not gwen_went_cold:
    ~ se_influence(5, "talk")
}
Gwen Pryce: Busy! Full house, one speaker, and a cloak hatch that sticks if you look at it wrong.
Gwen Pryce: No ticket, no coat. Show me a ticket and I'll fetch whatever's on it.
// Father Dagon is the handler's turn call to tell: before it (a game made since the call), her nan's saying stays vague
{
- lodge_turn_heard or not lodge_turn_on:
    Gwen Pryce: And the tide bell went at thirteen minutes past nine. My nan said it rang for Old Father Dagon. Gives me the shivers. #delivery: cheerful, a little spooked
- else:
    Gwen Pryce: And the tide bell went at thirteen minutes past nine. My nan always said it meant trouble. Gives me the shivers. #delivery: cheerful, a little spooked
}
-> gwen_favours

// The talk technique options: after her news, and from the same hub question while one is usable.
=== gwen_favours ===
{ not gwen_tech_usable():
    -> hub.topics
}
{ gwen_favours_seen:
    Gwen Pryce: Depends what it is, love. It's still just me on the coats and the door.
- else:
    ~ gwen_favours_seen = true
    Gwen Pryce: Siobhan's busy with the office work, so the coats and the door are down to me.
}
* {tech_urgency_held and not gwen_urgency_used and not pq_ded_l_steward_handed and not (gwen_keys_given and has_key)}[(Urgency) Coats are piling up on the porch and it's starting to rain. #kind:trick] -> gwen_urgency
* {tech_authority_held and not gwen_authority_used} [(Borrowed authority) Siobhan asked me to fetch the spare office card. #kind:trick] -> gwen_authority
+ [Never mind. #kind:say] -> hub.topics

// Talk techniques (EH1): each works once, one favour per person; a second try costs her goodwill.
=== gwen_urgency ===
~ gwen_urgency_used = true
{ gwen_favour_done: -> gwen_two_favours }
~ gwen_favour_done = true
Gwen Pryce: Oh, heavens. There, it's open. Hang them up quick. #unlock_door:lodge_cloakroom
-> hub.topics

=== gwen_authority ===
~ gwen_authority_used = true
{ gwen_favour_done: -> gwen_two_favours }
~ gwen_favour_done = true
Gwen Pryce: Did she, love? Right you are. #give_item:keycard:lodge_spare_card_gwen
-> hub.topics

=== gwen_two_favours ===
~ gwen_favour_refused = true
~ se_influence(-10, "push_failed")
Gwen Pryce: Two favours in one night? I don't think so, love.
-> hub.topics

=== gwen_visitors ===
~ gwen_visitors_heard = true
Gwen Pryce: Not many. Last year a man in a hi-vis vest came about the gutters, so I showed him where we keep the ladder.
Gwen Pryce: Never saw him again, love. Nor the ladder. #give_item:technique_card:card_cover_story
-> hub.topics

// The card window lists the members and says so if the player still holds one of hers.
=== gwen_raffle ===
{ ded_l_steward_cold or gwen_went_cold:
    Gwen Pryce: Selling raffle cards is my job, so fine. Whose name? #trigger_minigame:blank_card mode=give
- else:
    Gwen Pryce: Course, love, one at a time. Whose name am I putting on it? #trigger_minigame:blank_card mode=give
}
-> hub.topics


// Choice-list length (owner, 27 Dec): about six on show. The visitors chat makes way while the useful choices already
// fill the menu, and comes back as they retire. The night chat (bell time, cloak-ticket rule) yields only when seven
// other useful lines are up, e.g. the hand-in with the claim ticket and the opening help; it is back once the hand-in or keys go.
// Keep in step with = topics: this counts every choice there but the visitors chat (the night chat included).
=== function gwen_core() ===
~ temp n = 3 // raffle card (unless burned, below), lost property, exit
// Food makes way for the hatch-card mail come-back while that shows (one slot between them).
{
- gwen_mail_back_open():
    ~ n = n + 1
// Food: asked once only.
- not gwen_food:
    ~ n = n + 1
}
{ ded_l_steward_burned:
    ~ n = n - 1
}
{ not gwen_night_heard and not ded_l_steward_cold and not gwen_went_cold:
    ~ n = n + 1
}
{ gwen_night_heard and gwen_tech_usable() and not ded_l_steward_cold and not gwen_went_cold:
    ~ n = n + 1
}
{ gwen_open_offered():
    ~ n = n + 1
}
{ not gwen_aside_now and lodge_cloak_ticket_found and gwen_night_heard and not steward_trick_done and not steward_trick_won and not ded_l_steward_cold and not gwen_went_cold and not ded_l_steward_burned and not hargreaves_gwen_asked:
    ~ n = n + 1
}
{ pq_ded_l_steward_ready and not pq_ded_l_steward_handed:
    ~ n = n + 1
}
{ tide_lights_warned and not tide_lights_reset and not tide_lights_back and not tide_lights_saved and not ded_l_steward_burned:
    ~ n = n + 1
}
{ not eh_circle_warned and not gwen_keys_given and not ded_l_steward_cold and not gwen_went_cold:
    ~ n = n + 1
}
~ return n

// The codes and the key for the three locked places she looks after, each once.
=== function gwen_open_offered() ===
~ return not ded_l_steward_burned and not (gwen_store_given and gwen_chest_given and gwen_lectern_given)

=== gwen_open ===
Gwen Pryce: What needs opening, love?
+ [Never mind. #kind:say] -> hub.topics
* {not gwen_store_given} [The collection store. #kind:ask]
    ~ gwen_store_given = true
    Gwen Pryce: I've written the store code on a slip. Don't leave it lying about. #give_item:notes:lodge_note_store_code
    -> hub.topics
* {not gwen_chest_given} [The robing chest in the vestry. #kind:ask]
    ~ gwen_chest_given = true
    Gwen Pryce: The chest code's on this card. Put the robes back folded, mind. #give_item:notes:lodge_note_chest_code
    -> hub.topics
* {not gwen_lectern_given} [The lectern cupboard. #kind:ask]
    ~ gwen_lectern_given = true
    Gwen Pryce: Here's the lectern key. Bring it back when you're done. #give_item:key:lodge_key_lectern
    -> hub.topics

=== function gwen_tech_usable() ===
~ return not gwen_favour_refused and ((tech_urgency_held and not gwen_urgency_used and not pq_ded_l_steward_handed and not (gwen_keys_given and has_key)) or (tech_authority_held and not gwen_authority_used))

VAR tc_open_ded_l_hargreaves = false // Synced scenario global, server-owned: this member will take questions about the others
=== gwen_trick ===
// The claim ticket (signature slice 8). Priced at +5 influence; below it is a push (Not yet / Try anyway).
{ ded_l_steward_influence < 5: -> gwen_trick_price }
-> gwen_trick_grant

=== gwen_trick_price ===
Gwen Pryce: I'd rather Mei Lin came for it herself, love.
+ [Not yet. #kind:say] -> hub.topics
+ [Try anyway (risk: refused for the night, and trust drops). #kind:trick] -> gwen_trick_push

=== gwen_trick_push ===
// The roll was rendered once at game creation; the gap between influence and the +5 price sets the odds.
{ lodge_push_steward_trick <= push_odds(5 - ded_l_steward_influence): -> gwen_trick_push_ok }
~ steward_trick_done = true
~ temp before = ded_l_steward_influence
~ temp fresh = not gwen_trick_lost_counted
{ fresh:
    ~ gwen_trick_lost_counted = true
    ~ se_influence(-20, "trick_failed")
}
Gwen Pryce: Nice try, love. That ticket stays with me. #set_global:steward_trick_done:true #delivery: firm
Narrator: Gwen takes the ticket and pins it to the board behind her desk.
{ fresh:
    -> gwen_stage_after(before - 20) ->
}
-> hub.topics

=== gwen_trick_push_ok ===
{ not gwen_trick_push_counted:
    ~ gwen_trick_push_counted = true
    ~ lodge_gwen_push_due = true
    ~ gwen_push_owed = true
}
Gwen Pryce: Oh, all right, love. A ticket's a ticket. #delivery: reluctant
-> gwen_trick_grant

=== gwen_trick_grant ===
// No page and no clue: Gwen puts in a word, so Mei Lin will take questions.
~ steward_trick_won = true
Gwen Pryce: Number twenty-seven. One scarf, one lunch box.
Narrator: Gwen takes the ticket and puts the bag by her chair. #grant_fact:lodge_ask_ded_l_hargreaves #set_global:steward_trick_won:true
Gwen Pryce: I'll take it in to her and say you asked. Go and have a chat, she'll be glad of it.
-> gwen_push_close

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== gwen_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
-> gwen_push_charge ->
{ gwen_push_owed:
    ~ gwen_push_owed = false
    -> gwen_push_ok_note(gwen_push_new) ->
}
-> hub.topics

=== gwen_push_charge ===
// The -10 for a granted push, charged after the clue line (PUSH-COLD). Charged before it, a push that reached Cold
// synced the Cold flag before the clue's claim, and the server refused the clue. The due flag is a synced global,
// so a chat closed or reloaded on the clue line is charged once at the next hub.
~ temp before = ded_l_steward_influence
{ lodge_gwen_push_due:
    ~ lodge_gwen_push_due = false
    ~ se_influence(-10, "push_granted")
    ~ gwen_push_new = before - 10
    ~ gwen_push_owed = true
}
->->

=== gwen_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> gwen_stage_after(new) ->
->->

=== gwen_stage_after(new) ===
{
- new <= -40:
    ~ gwen_went_cold = true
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

=== gwen_food ===
{ ded_l_steward_cold or gwen_went_cold:
    Gwen Pryce: Kwame's fridge, behind the bar. Put it out where folk are sitting.
- else:
    Gwen Pryce: Kwame's fridge, behind the bar. Cake or pizza, and there's no end to it tonight.
    Gwen Pryce: Put it out near where folk are sitting. Anyone peckish will come for some.
}
-> hub.topics

// Tide event "lights fail" (S11): where the board is. No key, no gate: the hall is open to everyone.
=== gwen_fuse_board ===
Gwen Pryce: In the hall, love, on the back wall by the bar door. Push the main switch back up and it should hold.
-> hub.topics

// 0 normal, 1 fuse going, 2 fuse blown, 3 the town fixed it, 4 the player reset it in the dark, 5 the player reset it in time
=== function gwen_lights_state() ===
{
- tide_lights_saved:
    ~ return 5
- tide_lights_reset:
    ~ return 4
- tide_lights_back:
    ~ return 3
- tide_lights_cost:
    ~ return 2
- tide_lights_warned:
    ~ return 1
}
~ return 0

=== gwen_keys ===
~ gwen_keys_given = true
{ has_key:
    #give_item:key:lodge_gwen_keys
    Gwen Pryce: Would you, love? Bless you. Here's my keys, and the brass one's the cloak hatch. Saves me a trip.
- else:
    Gwen Pryce: Kind of you, love, but I've mislaid my keys. Again.
}
-> hub.topics

=== gwen_lost_property ===
// Re-askable: the topic stays on the menu; each item goes once, the five members each have one spare (the choice reads "Anything more of ...?"), then she says plainly it is all gone, and once everything is out she says so.
{ gwen_lp_quayle and gwen_lp_menon and gwen_lp_oduya and gwen_lp_wrona and gwen_lp_hargreaves and gwen_lp_siobhan and gwen_lp2_quayle and gwen_lp2_menon and gwen_lp2_oduya and gwen_lp2_wrona and gwen_lp2_hargreaves:
    Gwen Pryce: You've had the lot, love, and two of most. Nothing left in the box but fluff.
    -> hub.topics
}
{ ded_l_steward_cold or gwen_went_cold:
    Gwen Pryce: Box is there. Whose is it?
- else:
    Gwen Pryce: Lost property? Folk leave everything with me. Whose?
}
-> gwen_lp_menu

=== gwen_lp_menu ===
// One choice per owner (dialog R1 E1): the knot behind it gives the first item, then the second, then says that's the lot.
+ [Never mind. #kind:say] -> hub.topics
+ {not (gwen_lp_quayle and gwen_lp2_quayle)} [Anything {gwen_lp_quayle:more }of Professor Quayle's? #kind:ask] -> gwen_lp_ask_quayle
+ {not (gwen_lp_menon and gwen_lp2_menon)} [Anything {gwen_lp_menon:more }of Ravi Menon's? #kind:ask] -> gwen_lp_ask_menon
+ {not (gwen_lp_oduya and gwen_lp2_oduya)} [Anything {gwen_lp_oduya:more }of Delphine Oduya's? #kind:ask] -> gwen_lp_ask_oduya
+ {not (gwen_lp_wrona and gwen_lp2_wrona)} [Anything {gwen_lp_wrona:more }of Tomasz Wrona's? #kind:ask] -> gwen_lp_ask_wrona
+ {not (gwen_lp_hargreaves and gwen_lp2_hargreaves)} [Anything {gwen_lp_hargreaves:more }of Mei Lin Hargreaves's? #kind:ask] -> gwen_lp_ask_hargreaves
* {not gwen_lp_siobhan} [Anything of Siobhan Doyle's? #kind:ask] -> gwen_lp_ask_siobhan

=== gwen_lp_more ===
{ gwen_lp_quayle and gwen_lp_menon and gwen_lp_oduya and gwen_lp_wrona and gwen_lp_hargreaves and gwen_lp_siobhan and gwen_lp2_quayle and gwen_lp2_menon and gwen_lp2_oduya and gwen_lp2_wrona and gwen_lp2_hargreaves:
    Gwen Pryce: That's the last of it, love. Box is empty.
    -> hub.topics
}
-> gwen_lp_menu

=== gwen_lp_ask_quayle ===
{
- not gwen_lp_quayle:
    ~ gwen_lp_quayle = true
    #give_item:checklist:lodge_lv_quayle_2
    Gwen Pryce: The evening's running order, hers.
    { not (pq_ded_l_quayle_wronged or pq_ded_l_quayle_beaten):
        Gwen Pryce: She's usually in the library, love. She'll be glad of it.
    }
- not gwen_lp2_quayle:
    ~ gwen_lp2_quayle = true
    #give_item:checklist:lodge_lv_quayle_4
    Gwen Pryce: The running order again, a second copy. Folk print two.
- else:
    Gwen Pryce: That's the lot of Professor Quayle's, love. Nothing more in the box.
}
-> gwen_lp_more

=== gwen_lp_ask_menon ===
{
- not gwen_lp_menon:
    ~ gwen_lp_menon = true
    #give_item:cable:lodge_lv_menon_2
    Gwen Pryce: A spare adaptor, Ravi's.
    { not (pq_ded_l_menon_wronged or pq_ded_l_menon_beaten):
        Gwen Pryce: Run it back to him, would you? He's usually in the hall.
    }
- not gwen_lp2_menon:
    ~ gwen_lp2_menon = true
    #give_item:cable:lodge_lv_menon_4
    Gwen Pryce: Another adaptor, Ravi's. He's forever leaving them.
- else:
    Gwen Pryce: That's the lot of Ravi's, love. Nothing more in the box.
}
-> gwen_lp_more

=== gwen_lp_ask_oduya ===
{
- not gwen_lp_oduya:
    ~ gwen_lp_oduya = true
    #give_item:checklist:lodge_lv_oduya_2
    Gwen Pryce: A label off the display case, Delphine's.
    { not (pq_ded_l_oduya_wronged or pq_ded_l_oduya_beaten):
        Gwen Pryce: She's usually in the bar, love. Take it over.
    }
- not gwen_lp2_oduya:
    ~ gwen_lp2_oduya = true
    #give_item:checklist:lodge_lv_oduya_4
    Gwen Pryce: One more label off the display case, Delphine's. The last, mind.
- else:
    Gwen Pryce: That's the lot of Delphine's, love. Nothing more in the box.
}
-> gwen_lp_more

=== gwen_lp_ask_wrona ===
{
- not gwen_lp_wrona:
    ~ gwen_lp_wrona = true
    #give_item:clipboard:lodge_lv_wrona_2
    Gwen Pryce: The harbour notice, Tomasz's.
    { not (pq_ded_l_wrona_wronged or pq_ded_l_wrona_beaten):
        Gwen Pryce: He's usually in the bar, love. He'll be wanting it.
    }
- not gwen_lp2_wrona:
    ~ gwen_lp2_wrona = true
    #give_item:clipboard:lodge_lv_wrona_4
    Gwen Pryce: A second notice to mariners, Tomasz's. They post them in twos.
- else:
    Gwen Pryce: That's the lot of Tomasz's, love. Nothing more in the box.
}
-> gwen_lp_more

=== gwen_lp_ask_hargreaves ===
{
- not gwen_lp_hargreaves:
    ~ gwen_lp_hargreaves = true
    #give_item:checklist:lodge_lv_hargreaves_2
    Gwen Pryce: A bookplate with Mei Lin's name on.
    { not (pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_beaten):
        Gwen Pryce: Try the library, love. She'll want it.
    }
- not gwen_lp2_hargreaves:
    ~ gwen_lp2_hargreaves = true
    #give_item:checklist:lodge_lv_hargreaves_4
    Gwen Pryce: Another bookplate, Mei Lin's. There was a sheet of them.
- else:
    Gwen Pryce: That's the lot of Mei Lin's, love. Nothing more in the box.
}
// Once Mei Lin has said she'll make her page private (her rapport): Gwen mentions it, once. Same words in every deal.
{ lodge_hargreaves_going_private and not gwen_private_said and not (pq_ded_l_hargreaves_wronged or pq_ded_l_hargreaves_beaten):
    ~ gwen_private_said = true
    Gwen Pryce: Mei Lin asked me how you make a web page private. I told her Ravi's the one for that.
}
-> gwen_lp_more

=== gwen_lp_ask_siobhan ===
~ gwen_lp_siobhan = true
#give_item:binders:lodge_lv_siobhan_2
Gwen Pryce: Membership forms, Siobhan's.
Gwen Pryce: Leave it out by her office, would you? She'll want it.
-> gwen_lp_more

=== gwen_hand_over ===
{ pq_ded_l_steward_handed:
    Gwen Pryce: You did, love. Ta for that.
    -> hub.topics
}
Gwen Pryce: You've had a look? Go on, then.
Narrator: You tell Gwen what the office mail about the card system said. #quest:ded_l_steward
{ pq_ded_l_steward_refused != "":
    -> gwen_quest_refused
}
Gwen Pryce: Ta, love. That's the cloakroom door working again. Go through if you need anything off your coat.
{ not lodge_fav_gwen_tool:
    -> gwen_mail_reward ->
}
-> hub.topics

=== gwen_quest_refused ===
{
- pq_ded_l_steward_refused == "steps":
    Gwen Pryce: You've not had a proper look yet, love. My desk PC, on the counter, when you've a minute.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

=== gwen_leave ===
Gwen Pryce: Off you go, love. Don't let the hatch bite you. #exit_conversation
-> hub.topics

// Favours v4 (SQ/WORDS_V4.md 7): Gwen's hatch-card mail. Tunnel from start, after her ask: the reward by role, then the cost
// and a yes or a "not just now". Saying not now leaves the come-back in her menu until the yes; nothing is lost.
=== gwen_mail_offer ===
{ player_role == "technician" or player_role == "con_artist":
    Gwen Pryce: You can have the print kit out of the unclaimed box. Nobody's claimed it in a year.
- else:
    Gwen Pryce: You can have the first-aid tin out of the unclaimed box. Nobody's claimed it in a year.
}
-> gwen_mail_ask ->
->->

// The cost and the two choices; shared by the first ask and the come-back.
=== gwen_mail_ask ===
Gwen Pryce: Once you're signed in, anyone walking past could read it, mind.
Gwen Pryce: It says which doors in this place open to the sea. So don't leave it open long.
* [I'll have a look. #kind:help]
    ~ pq_ded_l_steward_taken = true
    Gwen Pryce: Bless you. It's the PC on the counter. The sign-in's on a card in my drawer, just there. #set_global:pq_ded_l_steward_taken:true
+ [Not just now. #kind:say]
    Gwen Pryce: Whenever you like, love. It'll keep.
- ->->

// The come-back after a "not just now": gone once she has a yes, the mail is read, or the hand-in landed.
=== function gwen_mail_back_open() ===
~ return not pq_ded_l_steward_taken and not pq_ded_l_steward_ready and not pq_ded_l_steward_handed and not ded_l_steward_burned

=== gwen_mail_back ===
-> gwen_mail_ask ->
-> hub.topics

// The reward, once: the give tag and lodge_fav_gwen_tool sit on the one line. Straight after her thanks, or at the top of
// her menu on the next visit if a chat closed before it. The Examiner and the Private Eye carry a print kit, so get the tin.
=== gwen_mail_reward ===
~ lodge_fav_gwen_tool = true
{ player_role == "technician" or player_role == "con_artist":
    Gwen Pryce: And here's the print kit, as promised. #give_item:fingerprint_kit:lodge_prints_gwen #set_global:lodge_fav_gwen_tool:true
- else:
    Gwen Pryce: And here's the first-aid tin, as promised. #give_item:first_aid_tin:lodge_firstaid_gwen #set_global:lodge_fav_gwen_tool:true
}
->->

=== function push_odds(gap) ===
// Odds (percent) by the gap between influence and the request's price: 5 or less 75, 6 to 15 50, more than 15 25.
{
- gap <= 5: ~ return 75
- gap <= 15: ~ return 50
- else: ~ return 25
}
