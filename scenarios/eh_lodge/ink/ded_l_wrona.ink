// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Tomasz Wrona, harbour pilot. A suspect, the same shape as every member (see ded_l_quayle.ink).
// Hub: small talk one topic at a time (Eddie's news takes that slot once due), Ask about (engine-built menu),
// the relic errand (ask, then hand in once pq_ded_l_wrona_ready), the story mark (his tablet PIN), the pipe-tin
// show-me (earns lodge_ask_ded_l_wrona, the right to ask him about the others), leave. Six on show at most.
// Cool: a push on the show-me; Cold: show-me and Ask about close. The hand-in gives the harbour lamp and says he
// leaves by the sea steps, the same in every deal; the sea door opens at go-below while pq_ded_l_wrona_tool holds.
// A cultist hand-in then reveals him. Accusing is engine-driven; the settle writes _beaten or _wronged.
// wrona_reveal_replay is opened by a scenario eventMapping. Resting point: hub.topics.
// Favours v4 (CONTRACT_V4): the offer follows the request; the storm bar is freed at the sea steps door (scenario).
INCLUDE lodge_favours_shared.ink
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR wrona_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_wrona_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR wrona_tide_noted = false
// Personal-quest (S7d): the server answers the hand-in through _handed / _revealed; the client writes _refused.
// _beaten / _wronged are server-written at the accusation settle (a cultist -> beaten, else -> wronged).
VAR pq_ded_l_wrona_handed = false
VAR lodge_deep_a_turned = false // Synced scenario global: Eddie Tarrant turned on the terrace (early fights)
VAR wrona_eddie_told = false // NPC-local, saved with his variables: the Eddie exchange was had
VAR pq_ded_l_wrona_ready = false // Synced scenario global: the relic is held, so the hand-in can be offered
VAR pq_ded_l_wrona_revealed = false
VAR pq_ded_l_wrona_seen = false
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
VAR wrona_push_owed = false
VAR wrona_push_new = 0
VAR lodge_wrona_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_wrona_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_catch = false // Synced scenario global
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_push_ok = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR wrona_cool_noted = false
VAR wrona_burned_noted = false
VAR wrona_cold_noted = false
VAR wrona_cascade_noted = false
VAR wrona_thaw_noted = false
VAR wrona_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR wrona_job_heard = false // NPC-local, saved with his variables: the hook topic was heard (survives a reload)
VAR wrona_went_cold = false // This conversation only: a push just took him to Cold, before the global has synced back
VAR wrona_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR wrona_caught = false
VAR lodge_fav_wrona_off = false // Synced scenario global: a fight refused the hand-in for good; hides the offer and closes the favour task as "Too late"
VAR pq_ded_l_wrona_wants = "" // engine-written by #quest_ask:ded_l_wrona: the interests clue id of the relic he asks for
VAR pq_finale = false // server-written when the last bell, a full tide or the way down opens the finale: relic asks and hand-ins are refused from then on
VAR tc_open_ded_l_wrona = false // Synced scenario global, server-owned: this member will take questions about the others
VAR wrona_tin_shown = false // Topic mode: he has shown the tin, so the choice is spent
VAR tc_mark_ded_l_wrona = false // Synced scenario global: the player read the PIN reminder on his tablet (story mark)
VAR wrona_mark_heard = false // NPC-local, saved with his variables: the story mark was talked through
VAR ded_l_wrona_heard = false // Synced scenario global (set when another member was asked about him and refused; tone only)
VAR wrona_heard_noted = false
// Favours v4. Synced scenario globals (declared false in the scenario), except wrona_fav_heard.
VAR player_role = "" // server-written role id (examiner has picks already)
VAR lodge_fav_wrona_yes = false // the player agreed to free the storm bar
VAR lodge_fav_menon_yes = false // Synced: read only for the once-per-game favour rule (wrona_fav_yes)
VAR lodge_fav_oduya_yes = false // Synced: as above
VAR lodge_fav_quayle_yes = false // Synced: as above
VAR lodge_fav_hargreaves_yes = false // Synced: as above
VAR lodge_fav_wrona_no = false // the player said no: no tool tonight, the hand-in stays
VAR lodge_fav_wrona_done = false // the bar was freed (scenario, at the door, only before the hand-in)
VAR lodge_fav_wrona_tool = false // his tool was given (set on the give line)
VAR lodge_fav_wrona_forfeit = false // the piece went in with the bar still stuck: no tool, for good
VAR lodge_fav_door_open = false // the sea steps door stands open
VAR wrona_fav_heard = false // NPC-local: the full offer was heard, so the come-back can be short
VAR wrona_gift_given = false // NPC-local: the harbour lamp's give has run (the hub catches up after an early close)
VAR wrona_done_noted = false // NPC-local (FIX9): the errand-done, piece-still-wanted greeting was said
VAR lodge_mythos_wrona_landed = false // Synced scenario global: the Mythos mail to him landed
VAR wrona_gwen_asked = false // NPC-local, saved with his variables: the Gwen question was asked

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

// A landed Mythos mail: the Gwen question opens "Ask about", and takes the small-talk slot until asked.
=== function wrona_gwen_due() ===
~ return lodge_mythos_wrona_landed and not wrona_gwen_asked and not tc_open_ded_l_wrona and not wrona_done() and not ded_l_wrona_cold and not wrona_went_cold

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ wrona_met or wrona_done(): -> hub }
~ wrona_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ wrona_tide_said = true
}
Tomasz Wrona: Tomasz. Harbour pilot. I bring the big ships in when the sea says I may. Sit. The stool is sturdier than it looks.
{ ded_l_wrona_cascade_heard and not wrona_cascade_noted and not ded_l_wrona_burned: -> hub }
{ ded_l_wrona_heard and not wrona_heard_noted: -> hub }
-> hub.topics

=== hub ===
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
// A close on "You go to hand it over." stops the chat before the gift and the tool: catch up here, once, either role.
{ pq_ded_l_wrona_handed and not pq_ded_l_wrona_beaten and not pq_ded_l_wrona_wronged:
    -> wrona_catch_up ->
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
// FIX9: the errand is done and the piece not in yet: say so once, and what is still wanted (the tool comes with it).
- lodge_fav_wrona_yes and lodge_fav_wrona_done and not pq_ded_l_wrona_handed and not pq_finale and not lodge_fav_wrona_off and not wrona_done_noted:
    ~ wrona_done_noted = true
    { pq_ded_l_wrona_ready:
        Tomasz Wrona: The storm bar moves again. Thank you. Give me the piece now, and {player_role == "examiner":the flask is yours|the picks are yours}.
    - else:
        Tomasz Wrona: The storm bar moves again. Thank you. Bring me the piece, and {player_role == "examiner":the flask is yours|the picks are yours}.
    }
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
* {wrona_gwen_due()} [Did Gwen mention me? #kind:ask] -> wrona_gwen
* {wrona_eddie_due() and not wrona_gwen_due()} [Eddie Tarrant turned into something, out on the terrace. #kind:say] -> wrona_eddie
* {not wrona_done() and not wrona_job_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due() and not wrona_gwen_due()} [What does a harbour pilot actually do? #kind:ask] -> wrona_talk_job
* {not wrona_done() and not wrona_night_heard and wrona_job_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due() and not wrona_gwen_due()} [Are you working tonight? #kind:ask] -> wrona_talk_night
* {not wrona_done() and not wrona_pipe_heard and wrona_job_heard and wrona_night_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due() and not wrona_gwen_due()} [Is that a pipe in your pocket? #kind:ask] -> wrona_talk_pipe
* {not wrona_done() and not wrona_bag_asked and wrona_job_heard and wrona_night_heard and wrona_pipe_heard and not ded_l_wrona_cold and not wrona_went_cold and not wrona_eddie_due() and not wrona_gwen_due()} [What's in the duffel? #kind:ask] -> wrona_bag
+ {not wrona_done() and not ded_l_wrona_cold and not wrona_went_cold} [Ask about... #kind:ask #ask_about] -> wrona_ask_t
+ {not wrona_done() and not pq_finale and not lodge_fav_wrona_off and pq_ded_l_wrona_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> wrona_relic_ask
// The relic slot shows one of four at a time: ask, come back to the favour, hand in, or the tool after an early close.
+ {not wrona_done() and not pq_finale and not lodge_fav_wrona_off and pq_ded_l_wrona_wants != "" and not pq_ded_l_wrona_handed and not lodge_fav_wrona_yes and not lodge_fav_wrona_no} [About the sea door bar. #kind:help] -> wrona_fav_back
+ {not wrona_done() and not pq_finale and not lodge_fav_wrona_off and pq_ded_l_wrona_wants != "" and pq_ded_l_wrona_ready and not pq_ded_l_wrona_handed and (lodge_fav_wrona_yes or lodge_fav_wrona_no)} [I've found what you asked for. #kind:show] -> wrona_relic_give
+ {not wrona_done() and not pq_finale and not lodge_fav_wrona_off and pq_ded_l_wrona_wants != "" and not pq_ded_l_wrona_ready and not pq_ded_l_wrona_handed and (lodge_fav_wrona_yes or lodge_fav_wrona_no)} [{lodge_fav_wrona_no and not lodge_fav_wrona_yes: About what you asked me for.|Where should I look for it?} #kind:ask] -> wrona_where
+ {not wrona_done() and pq_ded_l_wrona_handed and lodge_fav_wrona_done and not lodge_fav_wrona_tool and not lodge_fav_wrona_forfeit} [Did you have something for me? #kind:ask] -> wrona_fav_tool
+ {not wrona_done() and not wrona_mark_heard} [{tc_mark_ded_l_wrona: You keep your tablet PIN on a card in its case.|About something you found} #kind:show #needs:tc_mark_ded_l_wrona #needs_reason:needs_mark] -> wrona_mark
+ {not wrona_done() and not wrona_tin_shown and not tc_open_ded_l_wrona and not wrona_gwen_asked and not ded_l_wrona_cold and not wrona_went_cold and not ded_l_wrona_show_refused} [Can I see your pipe tin? #kind:ask] -> wrona_show
+ [I'll leave you in peace. #kind:leave]
    Tomasz Wrona: Go well, friend. Fair winds. #exit_conversation
    -> hub.topics

// Where the wanted piece sits (fixed places, not dealt). The same words in every guest's chat.
=== wrona_where ===
{
- pq_ded_l_wrona_wants == "key_bells":
    Tomasz Wrona: Last I heard, it was in the Great Hall. It's locked away, so you'll want a key or picks.
- pq_ded_l_wrona_wants == "key_towns" or pq_ded_l_wrona_wants == "int_diving":
    Tomasz Wrona: Last I heard, it was in the foyer. It's locked away with a number lock. Gwen looks after the collection, so ask her.
- pq_ded_l_wrona_wants == "int_charts":
    Tomasz Wrona: Last I heard, Gwen had it in the foyer.
- pq_ded_l_wrona_wants == "int_songs" or pq_ded_l_wrona_wants == "int_finds":
    Tomasz Wrona: Last I heard, it was in the vestry. The vestry door reads fingerprints, so you'll want a print kit, and there's a number lock too.
- pq_ded_l_wrona_wants == "int_bottles":
    Tomasz Wrona: Last I heard, it was in the cloakroom. The cloakroom door has a key lock, so you'll want a key or picks.
- pq_ded_l_wrona_wants == "int_lighthouses":
    Tomasz Wrona: Last I heard, Siobhan had it in the office. The office door needs a staff card; there's a spare in the key safe, which wants a PIN.
}
{ lodge_fav_wrona_no and not lodge_fav_wrona_yes: -> wrona_after_all }
-> hub.topics

// Said no to the job earlier: the way back to it sits here, so the hub stays at six choices.
=== wrona_after_all ===
+ [About that job: I'll do it after all. #kind:help] -> wrona_fav_yes
+ [Thanks. I'll keep looking. #kind:say] -> hub.topics

// The settle lines (the hub's wrona_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.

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
Tomasz Wrona: My pipe, yes. Gwen will not have it indoors, so out by the porch I go, like a criminal.
Tomasz Wrona: She hung my coat up before I could argue. The tin I kept.
-> hub.topics

// The landed Mythos mail: he was told to expect the question. Same words in every deal.
=== wrona_gwen ===
~ wrona_gwen_asked = true
Tomasz Wrona: She did. So, what do you want to know? #grant_fact:lodge_ask_ded_l_wrona
-> hub.topics

=== wrona_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named). Below +5 influence it is a push (Not yet / Ask anyway).
{ wrona_done(): -> wrona_show_refused }
{ ded_l_wrona_influence < 5: -> wrona_show_price }
-> wrona_show_grant

=== wrona_show_grant ===
// No clue here. It earns the right to ask him about the others.
~ wrona_tin_shown = true
Narrator: He hands you the tin. It's dented, and it smells of old tobacco. #grant_fact:lodge_ask_ded_l_wrona
Tomasz Wrona: My father had the same tin. It has outlived two boats. So, ask me what you like.
-> wrona_push_close

=== wrona_show_price ===
Tomasz Wrona: A man's tin is his own business. Ask me when I know you better.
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
-> hub.topics

=== wrona_bag ===
~ wrona_bag_asked = true
Tomasz Wrona: My duffel? A pilot's business. Not for show.
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
// Favours v4: one line per click, no choices. Line one is the tool (skipped on a replay once given), or the plain
// thanks if the bar was never freed.
=== wrona_reveal ===
// The gift and the tool if a close cut the hand-in short (the replay comes here); each once only.
// First, so both land on the speech's first line: a close during a replay can't lose either. With no tool due,
// "So. You brought it." opens the speech, and a lamp still owed lands with it.
{
- not wrona_gift_given and not lodge_fav_wrona_done:
    ~ wrona_gift_given = true
    #give_item:lamp:lodge_harbour_lamp
    Tomasz Wrona: So. You brought it.
    Tomasz Wrona: Take my old harbour lamp. It has never gone out on me.
- else:
    -> wrona_catch_up ->
    { not lodge_fav_wrona_done:
        Tomasz Wrona: So. You brought it.
    }
}
-> wrona_piece_line ->
{ lodge_fav_wrona_done:
    Tomasz Wrona: He comes in on the water, and you have opened the door.
}
Tomasz Wrona: Stay ashore, if you are wise.
Narrator: He takes what you brought him and goes. #set_global:pq_ded_l_wrona_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== wrona_reveal_replay ===
{ pq_ded_l_wrona_seen:
    -> END
}
-> wrona_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

// ---- The hub. Six choices at most, the same shape for all five members: small talk (one at a time), Ask about,
// the relic (ask, then hand in), the story mark, show-me, leave. Eddie's news, once due, takes the small-talk slot.
// Every choice but leave is gated on not wrona_done(). Every knot returns -> hub.topics.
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
// No answer from the engine: no offer, and the ask stays on the hub for another go.
{ pq_ded_l_wrona_wants == "": -> hub.topics }
-> wrona_fav_offer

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
    Tomasz Wrona: A ship in a green bottle is here somewhere, with the unclaimed things, I think. I broke two trying to make one. Bring it, so I can learn how.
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
// FIX7: said yes, bar not freed yet: say so plainly before anything is handed over. Sticky choices, so the
// same two are there every time the player comes back with the bar still stuck. Same words in every deal.
{ (lodge_fav_wrona_yes or lodge_fav_wrona_no) and not lodge_fav_wrona_done:
    -> wrona_fav_undone
}
-> wrona_relic_hand

=== wrona_fav_undone ===
{ player_role == "examiner":
    Tomasz Wrona: The bar on the sea steps door is still stuck. Free it and the flask is yours.
- else:
    Tomasz Wrona: The bar on the sea steps door is still stuck. Free it and the picks are yours.
}
+ [I'll do that first. #kind:say]
    // After an earlier no, this is the yes.
    { lodge_fav_wrona_no and not lodge_fav_wrona_yes: -> wrona_fav_yes }
    Tomasz Wrona: Good. I will be here. #exit_conversation
    -> hub.topics
+ {player_role == "examiner"} [Just take this. Keep the flask. #kind:show]
    -> wrona_relic_hand
+ {player_role != "examiner"} [Just take this. Keep the picks. #kind:show]
    -> wrona_relic_hand

=== wrona_relic_hand ===
Narrator: You go to hand it over. #quest:ded_l_wrona
{ pq_ded_l_wrona_refused != "":
    -> wrona_relic_refused
}
// The gift tag sits alone, so it lands with the first line shown and closing early can't lose it.
{ pq_ded_l_wrona_handed:
    ~ wrona_gift_given = true
    #give_item:lamp:lodge_harbour_lamp
}
// Handed in with the bar still stuck: the tool is gone for good (a scenario trigger sets this too, after an early close).
{ pq_ded_l_wrona_handed and not lodge_fav_wrona_done:
    ~ lodge_fav_wrona_forfeit = true
    #set_global:lodge_fav_wrona_forfeit:true
}
// The tool first, the same for both roles, so closing on the thanks can't lose it (later calls then skip).
{ pq_ded_l_wrona_handed:
    -> wrona_fav_tool_line ->
}
{
- pq_ded_l_wrona_wants == "key_bells":
    Tomasz Wrona: So this is the Saltings bell. My mother would not believe it. Thank you.
- pq_ded_l_wrona_wants == "key_towns":
    Tomasz Wrona: Old Ravensey. So the church stood there, on the hill. Thank you, friend.
- pq_ded_l_wrona_wants == "int_diving":
    Tomasz Wrona: That is the faceplate. It takes me back. Thank you.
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
// His gift and the sea steps line: the same words at the same moment in every deal, before the reveal branch
// (where Quayle's tip sits). The door itself opens only through pq_ded_l_wrona_tool at go-below, so the promise
// about the door is only made when the bar was freed.
{ pq_ded_l_wrona_handed:
    Tomasz Wrona: Take my old harbour lamp. It has never gone out on me.
    { lodge_fav_wrona_done and not lodge_fav_wrona_forfeit:
        Tomasz Wrona: I leave by the sea steps off the terrace. When I go tonight, I will leave that door unlocked behind me.
    }
}
{ pq_ded_l_wrona_revealed:
    -> wrona_reveal
}
{ pq_ded_l_wrona_handed:
    -> wrona_innocent
}
-> hub.topics

// Favours v4: the offer, straight after the request. Same words in every deal; the role picks the reward.
=== wrona_fav_offer ===
~ wrona_fav_heard = true
Tomasz Wrona: The storm bar on the sea steps door has rusted in. Free it for me.
Tomasz Wrona: If a boat is in trouble, I go down those steps. I cannot shift it with these hands.
{ player_role == "examiner":
    Tomasz Wrona: Do that, and my father's hip flask is yours when you bring me the piece. It is full. You carry picks already.
- else:
    Tomasz Wrona: Do that, and my lock picks are yours when you bring me the piece. They were my father's.
}
-> wrona_fav_ask

// The risk line, then yes, no or later. Later comes back through the hub's "About the sea door bar."
=== wrona_fav_ask ===
-> fav_risk_piece(pq_ded_l_wrona_wants) ->
Narrator: With the storm bar off, anyone can open the sea door.
-> wrona_fav_choices

=== wrona_fav_choices ===
* [I'll free it for you. #kind:help]
    -> wrona_fav_yes
* [No, not that door. #kind:say]
    ~ lodge_fav_wrona_no = true
    -> fav_row_wrona(pq_ded_l_wrona_wants) ->
    Tomasz Wrona: As you like. If you find the piece, I still want it. #set_global:lodge_fav_wrona_no:true
+ [Let me think about it. #kind:say]
    Tomasz Wrona: Think, then. I am not going anywhere.
- -> hub.topics

// Yes, at the offer or later from the hub after a no (until the piece is handed in).
=== wrona_fav_yes ===
~ temp first_fav = not (lodge_fav_menon_yes or lodge_fav_oduya_yes or lodge_fav_quayle_yes or lodge_fav_wrona_yes or lodge_fav_hargreaves_yes)
~ lodge_fav_wrona_yes = true
~ lodge_fav_wrona_no = false
-> fav_row_wrona(pq_ded_l_wrona_wants) ->
Tomasz Wrona: Good. Lean on it. It will go. #set_global:lodge_fav_wrona_yes:true #set_global:lodge_fav_wrona_no:false
-> fav_rule_once(first_fav) ->
-> hub.topics

=== wrona_fav_back ===
{ not wrona_fav_heard: -> wrona_fav_offer }
Tomasz Wrona: So. The bar on the sea door. Same as before.
-> wrona_fav_choices

// The tool line (A: picks, B: the Examiner's flask). Only if the bar was freed before the hand-in; once only.
// The give tag and the global sit on the one line, so an early close after it keeps the gift.
=== wrona_fav_tool_line ===
{ lodge_fav_wrona_done and not lodge_fav_wrona_tool and not lodge_fav_wrona_forfeit:
    ~ lodge_fav_wrona_tool = true
    { player_role == "examiner":
        Tomasz Wrona: The flask. Drink it slowly. #give_item:drink_can_hip_flask:lodge_flask_wrona #set_global:lodge_fav_wrona_tool:true
    - else:
        Tomasz Wrona: Picks. Look after them. #give_item:lockpick:lodge_picks_wrona #set_global:lodge_fav_wrona_tool:true
    }
}
->->

// The hub's catch-up after a close on the hand-in's first line: the lamp and the tool, both on the first line
// shown (the lamp's tag sits alone, as at the hand-in), then the door line. Once each, no guilt.
=== wrona_catch_up ===
{ not wrona_gift_given:
    ~ wrona_gift_given = true
    #give_item:lamp:lodge_harbour_lamp
    -> wrona_fav_tool_line ->
    Tomasz Wrona: Take my old harbour lamp. It has never gone out on me.
    { lodge_fav_wrona_done and not lodge_fav_wrona_forfeit:
        Tomasz Wrona: I leave by the sea steps off the terrace. When I go tonight, I will leave that door unlocked behind me.
    }
- else:
    -> wrona_fav_tool_line ->
}
->->

// The hub's come-back for a tool the early close missed (innocent; a cultist's reveal replays instead).
=== wrona_fav_tool ===
-> wrona_fav_tool_line ->
-> hub.topics

// Innocent hand-in: the tool, then where the piece goes. He bars the door himself if it is still open.
=== wrona_innocent ===
-> wrona_fav_tool_line ->
{ lodge_fav_wrona_done and lodge_fav_door_open:
    Tomasz Wrona: Unlocked, yes. Standing open, no. Not with the water like this.
    ~ lodge_fav_door_open = false
    Narrator: He's gone a minute. When he comes back, the sea door is barred. #set_global:lodge_fav_door_open:false
}
Tomasz Wrona: This goes in my duffel, and my duffel stays with me till morning.
-> hub.topics

// The cultist speech's piece line: the same words for every guest (WORDS_V4 0.3).
=== wrona_piece_line ===
{ pq_ded_l_wrona_wants:
- "key_bells":
    Tomasz Wrona: Someone will ring that bell at the font tonight, and Father Dagon will come up.
- "int_charts":
    Tomasz Wrona: That rock on the chart is Father Dagon, asleep.
- "key_towns":
    Tomasz Wrona: The old street still runs under the sand, right to our door. Father Dagon walks in by it.
- "int_diving":
    Tomasz Wrona: Father Dagon looks up through that window. Tonight he will see us.
- "int_songs":
    Tomasz Wrona: It keeps every voice on the same note. Father Dagon only answers to that.
- "int_finds":
    Tomasz Wrona: That jar filled Father Dagon's font once. It will fill it again.
- "int_bottles":
    Tomasz Wrona: While that was sealed, Father Dagon stayed under. We will open it tonight.
- "int_lighthouses":
    Tomasz Wrona: Those are the keepers' notes on turning Father Dagon back. Nobody will read them now.
}
->->

=== wrona_relic_refused ===
{
- pq_ded_l_wrona_refused == "item not held":
    Tomasz Wrona: You do not have it on you, friend.
    -> wrona_relic_want ->
- pq_ded_l_wrona_refused == "kept":
    Tomasz Wrona: Then hold on to it. Bring it when you like.
- pq_ded_l_wrona_refused == "accused":
    // A fight closes the hand-in for good on the server: say so once, and take the offer away.
    ~ lodge_fav_wrona_off = true
    Tomasz Wrona: Not after that fight. Keep it.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: the tablet PIN kept on a card in its case (the PIN reminder on the tablet grants it). Same lines for both roles; the lesson in plain words.
=== wrona_mark ===
~ wrona_mark_heard = true
Tomasz Wrona: On the card, yes. That way I would never forget it.
Tomasz Wrona: But whoever opens the case has the tablet too. The card stays at home from now on.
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

=== function push_odds(gap) ===
// Odds (percent) by the gap between influence and the request's price: 5 or less 75, 6 to 15 50, more than 15 25.
{
- gap <= 5: ~ return 75
- gap <= 15: ~ return 50
- else: ~ return 25
}

// True when the Cool state can only have come from a catch: a counted catch, no failed push, no cascade (T805 rules, MCI G).
=== function wrona_catch_only()
~ return ded_l_wrona_caught_n > wrona_thaw_caught_n and not (ded_l_wrona_show_refused or ded_l_wrona_cascade_heard)

=== function wrona_done() ===
// A public act has happened: the quest hand-in revealed him, or he was accused (beaten/wronged).
~ return pq_ded_l_wrona_revealed or pq_ded_l_wrona_beaten or pq_ded_l_wrona_wronged

// Office life exchange (scenario "exchanges" on ded_l_wrona, with ded_l_oduya): played once at a chatter spot, heard_wrona_oduya_rain marks it.
// Unprefixed lines are Wrona's; the partner's lines carry the partner's id. Written to be true indoors or out: the rain never stops tonight.
=== wrona_oduya_rain ===
ded_l_oduya: Is this rain ever going to stop?
Not till morning. I saw the forecast.
ded_l_oduya: Then I'm here till the bar shuts.
There are worse places to be stuck.
-> END
