// Eldritch Hacker lodge, "Members' Night". Delphine Oduya, antiquarian book dealer and benefactor. A suspect,
// the same shape as every member (see ded_l_quayle.ink). Topic hub only: small talk (one topic at a time),
// Ask about, her relic (ask, then hand in), the story mark (sale notices sent in her name), her business-card
// trick (earns the right to ask her about the others, no clue), leave. Six choices at most.
// Cool: a push on a failed trick; Cold: earning stops; Burned: clam-up, one cascade to Menon. Recovery is physical
// (she picks up a dropped item of hers). ded_l_oduya_wary is the Cool band (set on crossing -20, never by a mapping).
// Relic quest: the hand-in (#quest:ded_l_oduya) is role-neutral up to the tag; the reveal/refused branch is read
// only after it lands. Accusing is engine-driven, and the settle writes pq_ded_l_oduya_beaten or _wronged.
// oduya_reveal_replay is opened by a scenario eventMapping. Resting point: hub.topics. The choices stay inside hub: a revisit re-enters the knot that owns them.
// Favours v4 (CONTRACT_V4): the offer follows the request; the flood alarm is silenced at its panel (scenario).
INCLUDE lodge_favours_shared.ink
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR oduya_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_oduya_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR oduya_tide_noted = false
// Personal-quest (S7d): the server answers the hand-in through _handed / _revealed; the client writes _refused.
// _beaten / _wronged are server-written at the accusation settle (a cultist -> beaten, else -> wronged).
VAR pq_ded_l_oduya_handed = false
VAR pq_ded_l_oduya_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_oduya_revealed = false
VAR pq_ded_l_oduya_seen = false
VAR pq_ded_l_oduya_refused = ""
VAR pq_ded_l_oduya_beaten = false
VAR pq_ded_l_oduya_wronged = false
VAR lodge_lure_collector_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR lodge_mythos_oduya_landed = false // Synced scenario global: the Mythos mail to her landed
VAR oduya_gwen_asked = false // NPC-local, saved with her variables: the Gwen question was asked
VAR ded_l_oduya_questions = 0
VAR oduya_bag_asked = false // NPC-local, saved with their variables: the bag refusal was heard (a reload keeps it, a knot read count would not)
VAR oduya_lecture_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR oduya_society_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR ded_l_oduya_heard = false // Synced scenario global: set when another member's ask about this one failed; tone only
VAR oduya_heard_noted = false
VAR ded_l_oduya_wary = false
VAR ded_l_oduya_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_oduya_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_oduya_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_oduya_burned = false // Synced scenario global
VAR ded_l_oduya_recovered = false // Synced scenario global
VAR ded_l_oduya_cascade_heard = false // Synced scenario global
VAR oduya_push_owed = false
VAR oduya_push_new = 0
VAR lodge_oduya_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_oduya_trick = 0 // Synced scenario global (push roll for the buyer pretext)
VAR oduya_trick_done = false // Synced scenario global (a failed pretext closes it; a reload cannot reroll)
VAR oduya_trick_won = false // Synced scenario global (the pretext worked)
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_catch = false // Synced scenario global
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_push_ok = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR oduya_cool_noted = false
VAR oduya_burned_noted = false
VAR oduya_cold_noted = false
VAR oduya_cascade_noted = false
VAR oduya_thaw_noted = false
VAR oduya_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR oduya_trade_heard = false // NPC-local, saved with her variables: the hook line was heard (a reload keeps it, a knot read count would not)
VAR oduya_went_cold = false // This conversation only: a push just took them to Cold, before the global has synced back
VAR oduya_met = false
VAR oduya_lure_heard = false
VAR oduya_caught = false
VAR lodge_fav_oduya_off = false // Synced scenario global: a fight refused the hand-in for good; hides the offer and closes the favour task as "Too late"
VAR pq_ded_l_oduya_wants = "" // engine-written by #quest_ask:ded_l_oduya: the interests clue id of the relic she asks for
VAR pq_finale = false // server-written when the last bell, a full tide or the way down opens the finale: relic asks and hand-ins are refused from then on
VAR tc_open_ded_l_oduya = false // Synced scenario global, server-owned: this member will take questions about the others
VAR tc_mark_ded_l_oduya = false // Synced scenario global: the player has found the notices sent in her name (story mark)
VAR oduya_mark_heard = false // NPC-local, saved with her variables: the story mark was talked through
// Favours v4. Synced scenario globals (declared false in the scenario), except oduya_fav_heard.
VAR player_role = "" // server-written role id (examiner, private_eye and technician get the first-aid tin)
VAR lodge_fav_oduya_yes = false // the player agreed to silence the flood alarm
VAR lodge_fav_menon_yes = false // Synced: read only for the once-per-game favour rule (oduya_fav_yes)
VAR lodge_fav_quayle_yes = false // Synced: as above
VAR lodge_fav_wrona_yes = false // Synced: as above
VAR lodge_fav_hargreaves_yes = false // Synced: as above
VAR lodge_fav_oduya_no = false // the player said no: no tool tonight, the hand-in stays
VAR lodge_fav_oduya_done = false // the alarm was silenced (scenario, at the panel, only before the hand-in)
VAR lodge_fav_oduya_tool = false // her tool was given (set on the give line)
VAR lodge_fav_oduya_forfeit = false // the piece went in with the alarm still on: no tool, for good
VAR lodge_fav_alarm_off = false // the flood alarm is silenced
VAR oduya_fav_heard = false // NPC-local: the full offer was heard, so the come-back can be short
VAR oduya_gift_given = false // NPC-local: the briefcase key's give has run (the hub catches up after an early close)
VAR oduya_done_noted = false // NPC-local (FIX9): the errand-done, piece-still-wanted greeting was said
// Rapport ("use what you know", RAPPORT_PLAN): the player noted her Tidings post. Same words in every deal.
VAR se_intel_lodge_oduya_date = false // Synced scenario global: set by "Note this" on her Tidings post
VAR oduya_rapport_done = false // NPC-local, saved with her variables: the rapport choice was taken (a reload keeps it)
VAR oduya_rapport_gave = false // NPC-local: the rapport gave her card, so the trick slot hides before tc_open syncs back
VAR oduya_ap_caught = false // Synced scenario global: her phone gave its login to the pocket access point
VAR oduya_noticed_said = false // NPC-local, saved: her after-the-Wi-Fi line was said (once)

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

// After the pocket access point caught her phone: what she noticed, once, in the small-talk slot after rapport.
// (The collector lure already has her greeting line, oduya_lure_heard.) Same words in every deal.
=== function oduya_noticed_due() ===
~ return oduya_ap_caught and not oduya_noticed_said and not oduya_done() and not ded_l_oduya_cold and not oduya_went_cold and not oduya_rapport_due()

// Rapport: due once the post is noted, until taken; never once she is finished with the player or Cold.
=== function oduya_rapport_due() ===
~ return se_intel_lodge_oduya_date and not oduya_rapport_done and not oduya_done() and not ded_l_oduya_cold and not oduya_went_cold

// A landed Mythos mail: the Gwen question opens "Ask about", and takes the rapport / small-talk slot until asked.
=== function oduya_gwen_due() ===
~ return lodge_mythos_oduya_landed and not oduya_gwen_asked and not tc_open_ded_l_oduya and not oduya_done() and not ded_l_oduya_cold and not oduya_went_cold

// FIX9: her tool's short name for the role (the same words as the offer).
=== function oduya_tool_name() ===
{ player_role == "examiner" or player_role == "private_eye" or player_role == "technician":
    ~ return "first-aid tin"
- else:
    ~ return "print kit"
}

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ oduya_met or oduya_done(): -> hub }
~ oduya_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ oduya_tide_said = true
}
Delphine Oduya: Delphine Oduya. Oduya Books, on the harbour front. If it's old, odd or damp, I've probably sold it.
{ ded_l_oduya_cascade_heard and not oduya_cascade_noted and not ded_l_oduya_burned: -> hub }
{ ded_l_oduya_heard and not oduya_heard_noted: -> hub }
-> hub.topics

=== hub ===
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
// A close on "You go to hand it over." stops the chat before the gift and the tool: catch up here, once, either role.
{ pq_ded_l_oduya_handed and not pq_ded_l_oduya_beaten and not pq_ded_l_oduya_wronged:
    -> oduya_catch_up ->
}
{
- oduya_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_oduya_beaten:
        -> oduya_beaten_line
    - pq_ded_l_oduya_revealed:
        Delphine Oduya: The summons is out and answered. Nothing anyone does now will call it back. #delivery: cool, final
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
// FIX9: the errand is done and the piece not in yet: say so once, and what is still wanted (the tool comes with it).
// Only while the alarm is still off: switched back on, she greets as usual.
- lodge_fav_oduya_yes and lodge_fav_oduya_done and lodge_fav_alarm_off and not pq_ded_l_oduya_handed and not pq_finale and not lodge_fav_oduya_off and not oduya_done_noted:
    ~ oduya_done_noted = true
    { pq_ded_l_oduya_ready:
        Delphine Oduya: The alarm's quiet at last. Thank you. Hand me the piece and {player_role == "examiner" or player_role == "private_eye" or player_role == "technician":the first-aid tin|the print kit}'s yours.
    - else:
        Delphine Oduya: The alarm's quiet at last. Thank you. Bring me the piece and {player_role == "examiner" or player_role == "private_eye" or player_role == "technician":the first-aid tin|the print kit}'s yours.
    }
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
// The small-talk slot: the rapport choice, once due, takes it ahead of the next topic (the hub stays at six).
* {oduya_gwen_due()} [Did Gwen mention me? #kind:ask] -> oduya_gwen
+ {oduya_rapport_due() and not oduya_gwen_due()} [Twenty years of the shop. Congratulations. I saw the cake on Tidings. #kind:ask] -> oduya_rapport
+ {oduya_noticed_due() and not oduya_gwen_due()} [Enjoying the evening? #kind:ask] -> oduya_noticed
* {not oduya_done() and not oduya_trade_heard and not ded_l_oduya_cold and not oduya_went_cold and not oduya_rapport_due() and not oduya_noticed_due() and not oduya_gwen_due()} [How's the book trade? #kind:ask] -> oduya_talk_trade
* {not oduya_done() and not oduya_lecture_heard and oduya_trade_heard and not ded_l_oduya_cold and not oduya_went_cold and not oduya_rapport_due() and not oduya_noticed_due() and not oduya_gwen_due()} [Did you catch the lecture? #kind:ask] -> oduya_talk_lecture
* {not oduya_done() and not oduya_society_heard and oduya_trade_heard and oduya_lecture_heard and not ded_l_oduya_cold and not oduya_went_cold and not oduya_rapport_due() and not oduya_noticed_due() and not oduya_gwen_due()} [What brings a dealer to a learned society? #kind:ask] -> oduya_talk_society
* {not oduya_done() and not oduya_bag_asked and oduya_trade_heard and oduya_lecture_heard and oduya_society_heard and not ded_l_oduya_cold and not oduya_went_cold and not oduya_rapport_due() and not oduya_noticed_due() and not oduya_gwen_due()} [What's in the briefcase? #kind:ask] -> oduya_bag
+ {not oduya_done() and not ded_l_oduya_cold and not oduya_went_cold} [Ask about... #kind:ask #ask_about] -> oduya_ask_t
+ {not oduya_done() and not pq_finale and not lodge_fav_oduya_off and pq_ded_l_oduya_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> oduya_relic_ask
// The relic slot shows one of four at a time: ask, come back to the favour, hand in, or the tool after an early close.
+ {not oduya_done() and not pq_finale and not lodge_fav_oduya_off and pq_ded_l_oduya_wants != "" and not pq_ded_l_oduya_handed and not lodge_fav_oduya_yes and not lodge_fav_oduya_no} [About the flood alarm. #kind:help] -> oduya_fav_back
+ {not oduya_done() and not pq_finale and not lodge_fav_oduya_off and pq_ded_l_oduya_wants != "" and pq_ded_l_oduya_ready and not pq_ded_l_oduya_handed and (lodge_fav_oduya_yes or lodge_fav_oduya_no)} [I've found what you asked for. #kind:show] -> oduya_relic_give
+ {not oduya_done() and not pq_finale and not lodge_fav_oduya_off and pq_ded_l_oduya_wants != "" and not pq_ded_l_oduya_ready and not pq_ded_l_oduya_handed and (lodge_fav_oduya_yes or lodge_fav_oduya_no)} [{lodge_fav_oduya_no and not lodge_fav_oduya_yes: About what you asked me for.|Where should I look for it?} #kind:ask] -> oduya_where
+ {not oduya_done() and pq_ded_l_oduya_handed and lodge_fav_oduya_done and not lodge_fav_oduya_tool and not lodge_fav_oduya_forfeit} [Did you have something for me? #kind:ask] -> oduya_fav_tool
+ {not oduya_done() and not oduya_mark_heard} [{tc_mark_ded_l_oduya: Someone has been sending sale notices in your name.|About something you found} #kind:show #needs:tc_mark_ded_l_oduya #needs_reason:needs_mark] -> oduya_mark
// Her trick: the trade small talk is the only setup.
+ {not oduya_done() and oduya_trade_heard and not oduya_trick_done and not oduya_trick_won and not tc_open_ded_l_oduya and not oduya_rapport_gave and not oduya_gwen_asked and not ded_l_oduya_cold and not oduya_went_cold} [I collect sea charts. Is there a name I can message you under? #kind:trick] -> oduya_trick
+ [I'll leave you to your drink. #kind:leave]
    Delphine Oduya: Enjoy the evening. Don't lean on the bar. It's older than the Athenaeum. #exit_conversation
    -> hub.topics

// After the Wi-Fi catch: what she noticed, nothing more. No influence, no grant, no global.
=== oduya_noticed ===
~ oduya_noticed_said = true
Delphine Oduya: Pleasant enough. My phone's been odd, mind. It joined the lodge Wi-Fi and wanted my members' login before it would connect.
Delphine Oduya: I typed it in. Wi-Fi has never asked me for that before, so next time it does, I'll walk away.
-> hub.topics

// Where the wanted piece sits (fixed places, not dealt). The same words in every guest's chat.
=== oduya_where ===
{
- pq_ded_l_oduya_wants == "key_bells":
    Delphine Oduya: Last I heard, it was in the Great Hall. It's locked away, so you'll want a key or picks.
- pq_ded_l_oduya_wants == "key_towns" or pq_ded_l_oduya_wants == "int_diving":
    Delphine Oduya: Last I heard, it was in the foyer. It's locked away with a number lock. Gwen looks after the collection, so ask her.
- pq_ded_l_oduya_wants == "int_charts":
    Delphine Oduya: Last I heard, Gwen had it in the foyer.
- pq_ded_l_oduya_wants == "int_songs" or pq_ded_l_oduya_wants == "int_finds":
    Delphine Oduya: Last I heard, it was in the vestry. The vestry door reads fingerprints, so you'll want a print kit, and there's a number lock too.
- pq_ded_l_oduya_wants == "int_bottles":
    Delphine Oduya: Last I heard, it was in the cloakroom. The cloakroom door has a key lock, so you'll want a key or picks.
- pq_ded_l_oduya_wants == "int_lighthouses":
    Delphine Oduya: Last I heard, Siobhan had it in the office. The office door needs a staff card; there's a spare in the key safe, which wants a PIN.
}
{ lodge_fav_oduya_no and not lodge_fav_oduya_yes: -> oduya_after_all }
-> hub.topics

// Said no to the job earlier: the way back to it sits here, so the hub stays at six choices.
=== oduya_after_all ===
+ [About that job: I'll do it after all. #kind:help] -> oduya_fav_yes
+ [Thanks. I'll keep looking. #kind:say] -> hub.topics

// The settle lines (the hub's oduya_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.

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
// Skipped once the player has congratulated her on it (the rapport choice), so it isn't retold
{ not oduya_rapport_done:
    Delphine Oduya: Twenty years of Oduya Books this summer. I had a cake. The cake was better than the year.
}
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

// The landed Mythos mail: she was told to expect the question. Same words in every deal.
=== oduya_gwen ===
~ oduya_gwen_asked = true
Delphine Oduya: She did. Sit down. What would you like to know? #grant_fact:lodge_ask_ded_l_oduya
-> hub.topics

// Rapport: honest common ground. Same words in every deal. The offer only if she isn't taking questions already.
=== oduya_rapport ===
~ oduya_rapport_done = true
{ not ded_l_oduya_cold and not oduya_went_cold:
    ~ se_influence(5, "talk")
}
Delphine Oduya: {oduya_trade_heard:You looked it up? Hardly anyone here reads Tidings. Thank you.|You saw that? Hardly anyone here reads it. Thank you.} #delivery: pleased, a little surprised
// Not after a failed push: that choice says she refuses for the night
{ not tc_open_ded_l_oduya and not oduya_trick_done and not oduya_trick_won:
    ~ oduya_rapport_gave = true
    Delphine Oduya: Ask me about the others, if you like. I've sold books to most of them. #grant_fact:lodge_ask_ded_l_oduya
}
-> hub.topics

=== oduya_trick ===
{ oduya_done(): -> hub }
// Priced like show-me: +10 influence, +15 once a fake buyer has written to her tonight (she is warier). Below it is a push (Not yet / Try anyway).
{ lodge_lure_collector_landed and ded_l_oduya_influence < 15: -> oduya_trick_price }
{ not lodge_lure_collector_landed and ded_l_oduya_influence < 10: -> oduya_trick_price }
-> oduya_trick_grant

=== oduya_trick_grant ===
Delphine Oduya: Always glad to hear from a collector. #delivery: warm, a little brisk
Narrator: She gives you her business card. #grant_fact:lodge_ask_ded_l_oduya #set_global:oduya_trick_won:true
Delphine Oduya: Ask me about the others, if you like. I've sold books to most of them.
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

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
// The relic hand-in has already said thank you, and the briefcase stays (her gift key opens it).
// Favours v4: one line per click, no choices. Line one is the tool (skipped on a replay once given), or the plain
// close if the alarm was never silenced.
=== oduya_reveal ===
// The gift key and the tool if a close cut the hand-in short (the replay comes here); each once only.
// First, so both land on the speech's first line: a close during a replay can't lose either.
-> oduya_catch_up ->
{ not lodge_fav_oduya_done:
    Delphine Oduya: Our business is done.
}
{ lodge_fav_oduya_done:
    Delphine Oduya: The water's coming up under the floor, and nobody's listening for it.
}
-> oduya_piece_line ->
Delphine Oduya: He has accepted our call.
Delphine Oduya: Mind the stairs. They're wet.
Narrator: She finishes her drink and goes. #set_global:pq_ded_l_oduya_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== oduya_reveal_replay ===
{ pq_ded_l_oduya_seen:
    -> END
}
-> oduya_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

// The topic hub. Six choices at most: small talk (one at a time), Ask about, the relic (ask, then hand in),
// the story mark, her trick, leave. Every knot returns -> hub.topics, which diverts back here.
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
// No answer from the engine: no offer, and the ask stays on the hub for another go.
{ pq_ded_l_oduya_wants == "": -> hub.topics }
-> oduya_fav_offer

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
    Delphine Oduya: If you see a ship in a green bottle, maybe with the unclaimed things, bring it here. They always break in the post, so I never get to hold one.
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
// FIX7: said yes, alarm not silenced yet: say so plainly before anything is handed over. Sticky choices, so the
// same two are there every time the player comes back with the alarm still on. Same words in every deal.
{ (lodge_fav_oduya_yes or lodge_fav_oduya_no) and not lodge_fav_oduya_done:
    -> oduya_fav_undone
}
-> oduya_relic_hand

=== oduya_fav_undone ===
{ player_role == "examiner" or player_role == "private_eye" or player_role == "technician":
    Delphine Oduya: The flood alarm in the Great Hall is still on. Silence it and the first-aid tin is yours.
- else:
    Delphine Oduya: The flood alarm in the Great Hall is still on. Silence it and the print kit is yours.
}
+ [I'll do that first. #kind:say]
    // After an earlier no, this is the yes.
    { lodge_fav_oduya_no and not lodge_fav_oduya_yes: -> oduya_fav_yes }
    Delphine Oduya: Good. I'll be here. #exit_conversation
    -> hub.topics
+ {player_role == "examiner" or player_role == "private_eye" or player_role == "technician"} [Just take this. Keep the first-aid tin. #kind:show]
    -> oduya_relic_hand
+ {not (player_role == "examiner" or player_role == "private_eye" or player_role == "technician")} [Just take this. Keep the print kit. #kind:show]
    -> oduya_relic_hand

=== oduya_relic_hand ===
Narrator: You go to hand it over. #quest:ded_l_oduya
{ pq_ded_l_oduya_refused != "":
    -> oduya_relic_refused
}
// The gift tag sits alone, so it lands with the first line shown and closing early can't lose it.
{ pq_ded_l_oduya_handed:
    ~ oduya_gift_given = true
    #give_item:key:lodge_key_oduya_briefcase
}
// Handed in with the alarm still on: the tool is gone for good (a scenario trigger sets this too, after an early close).
{ pq_ded_l_oduya_handed and not lodge_fav_oduya_done:
    ~ lodge_fav_oduya_forfeit = true
    #set_global:lodge_fav_oduya_forfeit:true
}
// The tool first, the same for both roles, so closing on the thanks can't lose it (later calls then skip).
{ pq_ded_l_oduya_handed:
    -> oduya_fav_tool_line ->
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
    Delphine Oduya: Have my spare briefcase key. Borrow whatever you need tonight.
}
{ pq_ded_l_oduya_revealed:
    -> oduya_reveal
}
{ pq_ded_l_oduya_handed:
    -> oduya_innocent
}
-> hub.topics

// Favours v4: the offer, straight after the request. Same words in every deal; the role picks the reward.
=== oduya_fav_offer ===
~ oduya_fav_heard = true
Delphine Oduya: Bring me that if you find it. One more thing: I have a call to take, and the flood alarm in the Great Hall keeps going off.
Delphine Oduya: Silence it while I'm on the phone. Kwame's in and out of the cellar, mind. He listens for it.
{ player_role == "examiner" or player_role == "private_eye" or player_role == "technician":
    Delphine Oduya: Do that, and when you bring me the piece, the first-aid tin from my bag is yours. You may need it tonight.
- else:
    Delphine Oduya: Do that, and when you bring me the piece, my fingerprint kit is yours. The insurer sent it. I've never opened it.
}
-> oduya_fav_ask

// The risk line, then yes, no or later. Later comes back through the hub's "About the flood alarm."
=== oduya_fav_ask ===
-> fav_risk_piece(pq_ded_l_oduya_wants) ->
Narrator: With the alarm silenced, nobody will hear the water coming.
-> oduya_fav_choices

=== oduya_fav_choices ===
* [I'll silence it for you. #kind:help]
    -> oduya_fav_yes
* [No, the alarm stays on. #kind:say]
    ~ lodge_fav_oduya_no = true
    -> fav_row_oduya(pq_ded_l_oduya_wants) ->
    Delphine Oduya: Fair enough. I'll talk over it. Bring me the piece all the same. #set_global:lodge_fav_oduya_no:true
+ [Let me think about it. #kind:say]
    Delphine Oduya: Of course. The call can wait a little.
- -> hub.topics

// Yes, at the offer or later from the hub after a no (until the piece is handed in).
=== oduya_fav_yes ===
~ temp first_fav = not (lodge_fav_menon_yes or lodge_fav_oduya_yes or lodge_fav_quayle_yes or lodge_fav_wrona_yes or lodge_fav_hargreaves_yes)
~ lodge_fav_oduya_yes = true
~ lodge_fav_oduya_no = false
-> fav_row_oduya(pq_ded_l_oduya_wants) ->
Delphine Oduya: Thank you. It's the panel by the window in the Great Hall. #set_global:lodge_fav_oduya_yes:true #set_global:lodge_fav_oduya_no:false
-> fav_rule_once(first_fav) ->
-> hub.topics

=== oduya_fav_back ===
{ not oduya_fav_heard: -> oduya_fav_offer }
Delphine Oduya: Well? The alarm in the Great Hall, while I take my call.
-> oduya_fav_choices

// The tool line (A: print kit, B: first-aid tin for the Examiner, Private Eye and The Hacker). Only if the alarm
// was silenced before the hand-in; once only. The give tag and the global sit on the one line, so an early close
// after it keeps the gift.
=== oduya_fav_tool_line ===
{ lodge_fav_oduya_done and not lodge_fav_oduya_tool and not lodge_fav_oduya_forfeit:
    ~ lodge_fav_oduya_tool = true
    { player_role == "examiner" or player_role == "private_eye" or player_role == "technician":
        Delphine Oduya: The first-aid tin, as agreed. #give_item:first_aid_tin:lodge_firstaid_oduya #set_global:lodge_fav_oduya_tool:true
    - else:
        Delphine Oduya: The print kit, as agreed. #give_item:fingerprint_kit:lodge_prints_oduya #set_global:lodge_fav_oduya_tool:true
    }
}
->->

// The hub's catch-up after a close on the hand-in's first line: the briefcase key and the tool, both on the
// first line shown (the key's tag sits alone, as at the hand-in). Once each, no guilt.
=== oduya_catch_up ===
{ not oduya_gift_given:
    ~ oduya_gift_given = true
    #give_item:key:lodge_key_oduya_briefcase
    -> oduya_fav_tool_line ->
    Delphine Oduya: Have my spare briefcase key. Borrow whatever you need tonight.
- else:
    -> oduya_fav_tool_line ->
}
->->

// The hub's come-back for a tool the early close missed (innocent; a cultist's reveal replays instead).
=== oduya_fav_tool ===
-> oduya_fav_tool_line ->
-> hub.topics

// Innocent hand-in: the tool, then the alarm back on (if she silenced it and it is still off), then where the piece goes.
=== oduya_innocent ===
-> oduya_fav_tool_line ->
{ lodge_fav_oduya_done and lodge_fav_alarm_off:
    ~ lodge_fav_alarm_off = false
    Narrator: She goes to the panel by the hall window and switches the alarm back on. #set_global:lodge_fav_alarm_off:false
    Delphine Oduya: Leave that on. If it goes, we all go upstairs.
}
Delphine Oduya: This stays in my hand until the water's gone down. They'll have to manage without it.
-> hub.topics

// The cultist speech's piece line: the same words for every guest (WORDS_V4 0.3).
=== oduya_piece_line ===
{ pq_ded_l_oduya_wants:
- "key_bells":
    Delphine Oduya: Someone will ring that bell at the font tonight, and Father Dagon will come up.
- "int_charts":
    Delphine Oduya: That rock on the chart is Father Dagon, asleep.
- "key_towns":
    Delphine Oduya: The old street still runs under the sand, right to our door. Father Dagon walks in by it.
- "int_diving":
    Delphine Oduya: Father Dagon looks up through that window. Tonight he'll see us.
- "int_songs":
    Delphine Oduya: It keeps every voice on the same note. Father Dagon only answers to that.
- "int_finds":
    Delphine Oduya: That jar filled Father Dagon's font once. It'll fill it again.
- "int_bottles":
    Delphine Oduya: While that was sealed, Father Dagon stayed under. We'll open it tonight.
- "int_lighthouses":
    Delphine Oduya: Those are the keepers' notes on turning Father Dagon back. Nobody will read them now.
}
->->

=== oduya_relic_refused ===
{
- pq_ded_l_oduya_refused == "item not held":
    Delphine Oduya: You've not got it on you.
    -> oduya_relic_want ->
- pq_ded_l_oduya_refused == "kept":
    Delphine Oduya: Keep it a while, then. I can wait.
- pq_ded_l_oduya_refused == "accused":
    // A fight closes the hand-in for good on the server: say so once, and take the offer away.
    ~ lodge_fav_oduya_off = true
    Delphine Oduya: Not after that fight. Keep it.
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

=== function push_odds(gap) ===
// Odds (percent) by the gap between influence and the request's price: 5 or less 75, 6 to 15 50, more than 15 25.
{
- gap <= 5: ~ return 75
- gap <= 15: ~ return 50
- else: ~ return 25
}


// True when the Cool state can only have come from a catch: a counted catch, no failed trick, no cascade (T805 rules, MCI G).
=== function oduya_catch_only()
~ return ded_l_oduya_caught_n > oduya_thaw_caught_n and not (oduya_trick_done or ded_l_oduya_cascade_heard)

=== function oduya_done() ===
// A public act has happened: the quest hand-in revealed her, or she was accused (beaten/wronged).
~ return pq_ded_l_oduya_revealed or pq_ded_l_oduya_beaten or pq_ded_l_oduya_wronged
