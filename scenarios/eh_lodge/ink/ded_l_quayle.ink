// Eldritch Hacker lodge, "Members' Night". Prof. Harriet Quayle, Athenaeum chair. A suspect.
// Topic-clue chat (lodge B1): small talk one topic at a time, Ask about (the engine builds the menu), the relic
// (ask, then hand in), the story mark (her phone password reset), show-me (earns the right to ask, nothing more),
// leave. Six choices at most. Cool/Cold/Burned bands, the catch, the thaw and the settle lines are unchanged.
// Resting point: hub.topics. The choices stay inside hub: a revisit re-enters the knot that owns them.
// Favours v4 (CONTRACT_V4): the offer follows the request; the old words are read aloud at the library lectern
// (scenario: lodge_lectern_kept_page). The raffle cards replace her old spoken tip.
INCLUDE lodge_favours_shared.ink
EXTERNAL se_influence(delta, reason)
// Relic quest: the server answers through pq_ded_l_quayle_handed / _revealed / _beaten / _wronged and sets
// pq_ded_l_quayle_ready while the relic is held; the client writes pq_ded_l_quayle_refused. The #quest tag sits on a
// Narrator line, so the branch after it is read only once the answer is in.
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR quayle_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR pq_ded_l_quayle_handed = false // server-written (hand-in landed)
VAR pq_ded_l_quayle_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_quayle_revealed = false // server-written (role surfaces here only, after the public act)
VAR pq_ded_l_quayle_seen = false // ink-set (reveal shown)
VAR pq_ded_l_quayle_refused = "" // client-written: "" when the hand-in landed, else the refusal code
VAR pq_ded_l_quayle_beaten = false // server-written (accused, fought, beaten; guilty)
VAR pq_ded_l_quayle_wronged = false // server-written (accused, fought, beaten; innocent)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR quayle_tide_noted = false
VAR quayle_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_quayle_questions = 0
VAR quayle_lecture_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR quayle_society_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR quayle_sea_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR quayle_bag_asked = false // NPC-local, saved with their variables: the handbag refusal was heard (a reload keeps it, a knot read count would not)
VAR ded_l_quayle_wary = false
VAR ded_l_quayle_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_quayle_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_quayle_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_quayle_burned = false // Synced scenario global
VAR ded_l_quayle_recovered = false // Synced scenario global
VAR ded_l_quayle_cascade_heard = false // Synced scenario global
VAR ded_l_quayle_show_refused = false // Synced scenario global (a failed push closes that request for the evening)
VAR quayle_push_owed = false
VAR quayle_push_new = 0
VAR lodge_quayle_push_due = false // Synced scenario global (a granted push whose -10 is charged after the clue line; survives a close or reload)
VAR lodge_push_quayle_show = 0 // Synced scenario global (push roll 1..100, rendered once per game)
VAR quayle_show_won = false // Synced scenario global (show-me worked; the praise no longer appears and its route closes)
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_catch = false // Synced scenario global
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_push_ok = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR quayle_cool_noted = false
VAR quayle_burned_noted = false
VAR quayle_cold_noted = false
VAR quayle_cascade_noted = false
VAR quayle_thaw_noted = false
VAR quayle_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR quayle_went_cold = false // This conversation only: a push just took her to Cold, before the global has synced back
VAR quayle_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR quayle_caught = false
VAR lodge_fav_quayle_off = false // Synced scenario global: a fight refused the hand-in for good; hides the offer and closes the favour task as "Too late"
VAR pq_ded_l_quayle_wants = "" // engine-written by #quest_ask:ded_l_quayle: the interests clue id of the relic she asks for
VAR pq_finale = false // server-written when the last bell, a full tide or the way down opens the finale: relic asks and hand-ins are refused from then on
VAR tc_open_ded_l_quayle = false // Synced scenario global, server-owned: this member will take questions about the others
VAR tc_mark_ded_l_quayle = false // Synced scenario global: the player has found the phone password reset (story mark)
VAR quayle_mark_heard = false // NPC-local, saved with her variables: the story mark was talked through
// Ask-about (ASK_ABOUT_PLAN): ask the others about each other; a success gives one lead tip.
VAR ded_l_quayle_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR quayle_heard_noted = false
// Favours v4. Synced scenario globals (declared false in the scenario), except quayle_fav_heard.
VAR player_role = "" // server-written role id (con_artist has blank cards already)
VAR lodge_fav_quayle_yes = false // the player agreed to read the old words aloud
VAR lodge_fav_menon_yes = false // Synced: read only for the once-per-game favour rule (quayle_fav_yes)
VAR lodge_fav_oduya_yes = false // Synced: as above
VAR lodge_fav_wrona_yes = false // Synced: as above
VAR lodge_fav_hargreaves_yes = false // Synced: as above
VAR lodge_fav_quayle_no = false // the player said no: no tool tonight, the hand-in stays
VAR lodge_fav_quayle_done = false // the words were read (scenario, at the lectern, only before the hand-in)
VAR lodge_fav_quayle_tool = false // her raffle cards were given (set on the give line)
VAR lodge_fav_quayle_forfeit = false // the piece went in with no reading: no cards, for good
VAR quayle_fav_heard = false // NPC-local: the full offer was heard, so the come-back can be short
VAR quayle_done_noted = false // NPC-local (FIX9): the errand-done, piece-still-wanted greeting was said
VAR quayle_ap_caught = false // Synced scenario global: her phone gave its login to the pocket access point
VAR quayle_noticed_said = false // NPC-local, saved: her after-the-Wi-Fi line was said (once)

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

// After the pocket access point caught her phone: what she noticed, once, in the small-talk slot. Same words in every deal.
=== function quayle_noticed_due() ===
~ return quayle_ap_caught and not quayle_noticed_said and not quayle_done() and not ded_l_quayle_cold and not quayle_went_cold

=== start ===
// A reload restarts the story here (the server keeps variables, not the position): once met, go to
// hub, so the right greeting plays and the intro does not (L3 R2-m2).
{ quayle_met or quayle_done(): -> hub }
~ quayle_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ quayle_tide_said = true
}
Prof. Harriet Quayle: Good evening. Harriet Quayle, chair of the Athenaeum. You'll be our prospective member. Do sit, if the chairs allow it.
{ ded_l_quayle_cascade_heard and not quayle_cascade_noted and not ded_l_quayle_burned: -> hub }
{ ded_l_quayle_heard and not quayle_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ quayle_went_cold = false
~ quayle_push_owed = false
// A granted push closed or reloaded on its clue line: the -10 is charged here, once (PUSH-COLD).
-> quayle_push_charge ->
{ quayle_push_owed:
    ~ quayle_push_owed = false
    // Finished with the player (struck, revealed or burned): the -10 above still counts, but the note would
    // play before their parting line, telling the player to find another way after they already had.
    { not quayle_done() and not ded_l_quayle_burned:
        -> quayle_push_ok_note(quayle_push_new) ->
    }
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and not quayle_tide_said and not quayle_done() and not ded_l_quayle_burned:
    ~ quayle_tide_said = true
    Prof. Harriet Quayle: Well. Somebody had better count heads. Is everyone in one piece?
}
// A close on "You go to hand it over." stops the chat before the tool: catch up here, once, either role.
{ pq_ded_l_quayle_handed and not pq_ded_l_quayle_beaten and not pq_ded_l_quayle_wronged:
    -> quayle_fav_tool_line ->
}
{
- quayle_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_quayle_beaten:
        -> quayle_beaten_line
    - pq_ded_l_quayle_revealed:
        Prof. Harriet Quayle: The reading starts soon. Go home, or stay and watch. You're too late either way. #delivery: cold, final
    - else:
        -> quayle_wronged_line
    }
- ded_l_quayle_burned:
    { not quayle_burned_noted:
        ~ quayle_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Prof. Harriet Quayle: I've nothing to say to you. Enjoy the rest of your evening elsewhere. #delivery: cold, final
- ded_l_quayle_cascade_heard and not quayle_cascade_noted:
    ~ quayle_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    Prof. Harriet Quayle: Mei Lin told me about you. I'll keep this short. #delivery: clipped
- ded_l_quayle_cold:
    { not quayle_cold_noted:
        ~ quayle_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Prof. Harriet Quayle: I've said all I mean to say to you tonight. #delivery: cold
- ded_l_quayle_recovered and not quayle_thaw_noted:
    ~ quayle_thaw_noted = true
    ~ quayle_thaw_caught_n = ded_l_quayle_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Prof. Harriet Quayle: Where did you find that? Thank you, I'd given it up for lost.
    Prof. Harriet Quayle: Perhaps I was short with you earlier. #delivery: stiffly
- ded_l_quayle_heard and not quayle_heard_noted:
    ~ quayle_heard_noted = true
    Prof. Harriet Quayle: I hear you've been asking about me. I'd rather you asked me yourself. #delivery: dry
- lodge_lure_forum_landed and not lodge_lure_gossip_heard:
    ~ lodge_lure_gossip_heard = true
    Prof. Harriet Quayle: Siobhan tells me someone sent Ravi a forged forum renewal tonight. On Members' Night, of all nights. #delivery: dry, disapproving #set_global:lodge_lure_gossip_heard:true
// FIX9: the errand is done and the piece not in yet: say so once, and what is still wanted (the cards come with it).
- lodge_fav_quayle_yes and lodge_fav_quayle_done and not pq_ded_l_quayle_handed and not pq_finale and not lodge_fav_quayle_off and not quayle_done_noted:
    ~ quayle_done_noted = true
    { pq_ded_l_quayle_ready:
        Prof. Harriet Quayle: You read the words for me. Thank you, dear. Now hand me the piece and {player_role == "con_artist":the whole strip's yours|the cards are yours}.
    - else:
        Prof. Harriet Quayle: You read the words for me. Thank you, dear. Now bring me the piece and {player_role == "con_artist":the whole strip's yours|the cards are yours}.
    }
- ded_l_quayle_wary and ded_l_quayle_influence < -10:
    { not quayle_cool_noted:
        ~ quayle_cool_noted = true
        { not lodge_nar_cool and ded_l_quayle_influence <= -20 and not quayle_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_quayle_influence <= -20 and quayle_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Prof. Harriet Quayle: I'd prefer a little less attention, if it's all the same to you. #delivery: cool and clipped
    - else:
        // A push loss sets a _refused flag and a friend's cascade sets _cascade_heard; a catch sets neither (T805).
        { not quayle_catch_only():
            Prof. Harriet Quayle: You again. Make it quick. #delivery: cool and clipped
        - else:
            Prof. Harriet Quayle: You again. Keep your hands where the committee can see them. #delivery: cool and clipped
        }
    }
- lodge_vestry_print == "lodge_print_a" and not quayle_print_noted:
    ~ quayle_print_noted = true
    Prof. Harriet Quayle: Ravi says the vestry reader flashed my name just now. It wasn't me, I assure you. #delivery: dry
- doom_threshold_stirs and not quayle_tide_noted:
    ~ quayle_tide_noted = true
    Prof. Harriet Quayle: The windows are weeping. This building does that at spring tides, and tonight isn't one.
- else:
    Prof. Harriet Quayle: {&Back again? I'll take that as a compliment.|You again. The lecture must be worse than I thought.|Still here? Good. Members' Night needs the company.}
}
-> topics

= topics
// The small-talk slot: the after-the-Wi-Fi line, once due, takes it ahead of the next topic.
+ {quayle_noticed_due()} [How are you finding tonight? #kind:ask] -> quayle_noticed
* {not quayle_done() and not quayle_lecture_heard and not ded_l_quayle_cold and not quayle_went_cold and not quayle_noticed_due()} [How was the lecture? #kind:ask] -> quayle_talk_lecture
* {not quayle_done() and not quayle_society_heard and quayle_lecture_heard and not ded_l_quayle_cold and not quayle_went_cold and not quayle_noticed_due()} [How long have you been chair? #kind:ask] -> quayle_talk_society
* {not quayle_done() and not quayle_sea_heard and quayle_lecture_heard and quayle_society_heard and not ded_l_quayle_cold and not quayle_went_cold and not quayle_noticed_due()} [Why does a learned society meet by the sea? #kind:ask] -> quayle_talk_sea
* {not quayle_done() and not quayle_bag_asked and quayle_lecture_heard and quayle_society_heard and quayle_sea_heard and not ded_l_quayle_cold and not quayle_went_cold and not quayle_noticed_due()} [What's in the handbag? #kind:ask] -> quayle_bag
+ {not quayle_done() and not ded_l_quayle_cold and not quayle_went_cold} [Ask about... #kind:ask #ask_about] -> quayle_ask_t
+ {not quayle_done() and not pq_finale and not lodge_fav_quayle_off and pq_ded_l_quayle_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> quayle_relic_ask
// The relic slot shows one of four at a time: ask, come back to the favour, hand in, or the tool after an early close.
+ {not quayle_done() and not pq_finale and not lodge_fav_quayle_off and pq_ded_l_quayle_wants != "" and not pq_ded_l_quayle_handed and not lodge_fav_quayle_yes and not lodge_fav_quayle_no} [About reading at the lectern. #kind:help] -> quayle_fav_back
+ {not quayle_done() and not pq_finale and not lodge_fav_quayle_off and pq_ded_l_quayle_wants != "" and pq_ded_l_quayle_ready and not pq_ded_l_quayle_handed and (lodge_fav_quayle_yes or lodge_fav_quayle_no)} [I've found what you asked for. #kind:show] -> quayle_relic_give
+ {not quayle_done() and not pq_finale and not lodge_fav_quayle_off and pq_ded_l_quayle_wants != "" and not pq_ded_l_quayle_ready and not pq_ded_l_quayle_handed and (lodge_fav_quayle_yes or lodge_fav_quayle_no)} [{lodge_fav_quayle_no and not lodge_fav_quayle_yes: About what you asked me for.|Where should I look for it?} #kind:ask] -> quayle_where
+ {not quayle_done() and pq_ded_l_quayle_handed and lodge_fav_quayle_done and not lodge_fav_quayle_tool and not lodge_fav_quayle_forfeit} [Did you have something for me? #kind:ask] -> quayle_fav_tool
+ {not quayle_done() and not quayle_mark_heard} [{tc_mark_ded_l_quayle: Someone had your password reset over the phone.|Raise a clue you found} #kind:show #needs:tc_mark_ded_l_quayle #needs_reason:needs_mark] -> quayle_mark
+ {not quayle_done() and not quayle_show_won and not ded_l_quayle_cold and not quayle_went_cold and not ded_l_quayle_show_refused} [What's in your cuff pocket? #kind:ask] -> quayle_show
+ [I'll let you get back to your book. #kind:leave]
    Prof. Harriet Quayle: Mind the third stair on your way out. It creaks like a committee. #exit_conversation
    -> hub.topics

// After the Wi-Fi catch: what she noticed, nothing more. No influence, no grant, no global.
=== quayle_noticed ===
~ quayle_noticed_said = true
Prof. Harriet Quayle: Tolerably. My phone found the lodge Wi-Fi on its own and asked for my portal password, so I gave it.
Prof. Harriet Quayle: Any network can call itself by a familiar name, apparently. I'll ask at the desk which one is ours before I sign in again.
-> hub.topics

// Where the wanted piece sits (fixed places, not dealt). The same words in every guest's chat.
=== quayle_where ===
{
- pq_ded_l_quayle_wants == "key_bells":
    Prof. Harriet Quayle: Last I heard, it was in the Great Hall. It's locked away, so you'll want a key or picks.
- pq_ded_l_quayle_wants == "key_towns" or pq_ded_l_quayle_wants == "int_diving":
    Prof. Harriet Quayle: Last I heard, it was in the foyer. It's locked away with a number lock. Gwen looks after the collection, so ask her.
- pq_ded_l_quayle_wants == "int_charts":
    Prof. Harriet Quayle: Last I heard, Gwen had it in the foyer.
- pq_ded_l_quayle_wants == "int_songs" or pq_ded_l_quayle_wants == "int_finds":
    Prof. Harriet Quayle: Last I heard, it was in the vestry. The vestry door reads fingerprints, so you'll want a print kit, and there's a number lock too.
- pq_ded_l_quayle_wants == "int_bottles":
    Prof. Harriet Quayle: Last I heard, it was in the cloakroom. The cloakroom door has a key lock, so you'll want a key or picks.
- pq_ded_l_quayle_wants == "int_lighthouses":
    Prof. Harriet Quayle: Last I heard, Siobhan had it in the office. The office door needs a staff card; there's a spare in the key safe, which wants a PIN.
}
{ lodge_fav_quayle_no and not lodge_fav_quayle_yes: -> quayle_after_all }
-> hub.topics

// Said no to the job earlier: the way back to it sits here, so the hub stays at six choices.
=== quayle_after_all ===
+ [About that job: I'll do it after all. #kind:help] -> quayle_fav_yes
+ [Thanks. I'll keep looking. #kind:say] -> hub.topics

// The settle lines (the hub's quayle_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.
=== quayle_beaten_line ===
Prof. Harriet Quayle: You've cost us our reader tonight. Father Dagon will hear whose fault that was. #delivery: cold, even
-> hub.topics

=== quayle_wronged_line ===
Prof. Harriet Quayle: You assaulted me, and you were wrong. Leave me be. #delivery: cold, wounded
-> hub.topics

=== quayle_talk_lecture ===
~ quayle_lecture_heard = true
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
Prof. Harriet Quayle: Reef surveys, and one slide of the speaker's boat. The boat got the applause.
Prof. Harriet Quayle: I introduced him, then retired to the library. My knees and the hall chairs are no longer on speaking terms.
-> hub.topics

=== quayle_talk_society ===
~ quayle_society_heard = true
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
Prof. Harriet Quayle: Eleven years. Long enough to know every leak in the roof, and which members cause them.
Prof. Harriet Quayle: And one book to show for it. Nobody here has read it, of course.
Prof. Harriet Quayle: Gwen has my cane in the cloakroom. I manage without it, at the pace of a glacier with opinions.
-> hub.topics

=== quayle_talk_sea ===
~ quayle_sea_heard = true
~ ded_l_quayle_questions += 1
{ not ded_l_quayle_cold and not quayle_went_cold:
    ~ se_influence(5, "talk")
}
Prof. Harriet Quayle: The sea keeps better records than we do. Wrecks, reefs, harbour walls. We simply take notes.
Prof. Harriet Quayle: And this was a seamen's chapel, after all. #delivery: dry
-> hub.topics

=== quayle_show ===
{ quayle_done(): -> hub }
// Below +5 influence it is a push (Not yet / Ask anyway).
{ ded_l_quayle_influence < 5: -> quayle_show_price }
-> quayle_show_open

=== quayle_show_open ===
Narrator: She turns out her cuff pocket: a handkerchief and a stub of pencil. #grant_fact:lodge_ask_ded_l_quayle #set_global:quayle_show_won:true
~ quayle_show_won = true
Prof. Harriet Quayle: There. Now, what did you want to ask me?
-> quayle_push_close

=== quayle_show_price ===
Prof. Harriet Quayle: That's a lot to ask of someone I met an hour ago. #delivery: dry
+ [Not yet. #kind:say] -> hub.topics
+ [Ask anyway (risk: refused for the night, and trust drops). #kind:ask] -> quayle_show_push

=== quayle_show_push ===
// The roll was rendered once at game creation; the gap between influence and the +5 price sets the odds.
{ lodge_push_quayle_show <= push_odds(5 - ded_l_quayle_influence): -> quayle_show_push_ok }
~ ded_l_quayle_show_refused = true
~ temp before = ded_l_quayle_influence
~ se_influence(-20, "push_failed")
Prof. Harriet Quayle: No. And I'd rather you didn't ask again. #set_global:ded_l_quayle_show_refused:true #delivery: cold
-> quayle_stage_after(before - 20) ->
-> hub.topics

=== quayle_show_push_ok ===
~ lodge_quayle_push_due = true
~ quayle_push_owed = true
Prof. Harriet Quayle: Oh, very well. Since you insist. #delivery: grudging
-> quayle_show_open

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== quayle_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
-> quayle_push_charge ->
{ quayle_push_owed:
    ~ quayle_push_owed = false
    -> quayle_push_ok_note(quayle_push_new) ->
}
-> hub.topics

=== quayle_push_charge ===
// The -10 for a granted push, charged after the clue line (PUSH-COLD). Charged before it, a push that reached Cold
// synced the Cold flag before the clue's claim, and the server refused the clue. The due flag is a synced global,
// so a chat closed or reloaded on the clue line is charged once at the next hub.
~ temp before = ded_l_quayle_influence
{ lodge_quayle_push_due:
    ~ lodge_quayle_push_due = false
    ~ se_influence(-10, "push_granted")
    ~ quayle_push_new = before - 10
    ~ quayle_push_owed = true
}
->->

=== quayle_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> quayle_stage_after(new) ->
->->

=== quayle_stage_after(new) ===
{
- new <= -40:
    ~ quayle_went_cold = true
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

=== quayle_bag ===
~ quayle_bag_asked = true
Prof. Harriet Quayle: My handbag is my own affair, and the committee's at a pinch. Not yours, I'm afraid.
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
// Favours v4: one line per click, no choices. Line one is the tool (skipped on a replay once given), or the plain
// thanks if the words were never read.
=== quayle_reveal ===
{ not lodge_fav_quayle_done:
    Prof. Harriet Quayle: It means more than you know.
}
-> quayle_fav_tool_line ->
{ lodge_fav_quayle_done:
    Prof. Harriet Quayle: We were one voice short tonight, and you made it up.
}
-> quayle_piece_line ->
{ lodge_fav_quayle_done:
    Prof. Harriet Quayle: He'll know your voice now. I'm so glad it was you.
}
Prof. Harriet Quayle: Don't follow me down, dear. Stay in the warm.
Narrator: She walks to the vestry. #set_global:pq_ded_l_quayle_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== quayle_reveal_replay ===
{ pq_ded_l_quayle_seen:
    -> END
}
-> quayle_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

// ---- The hub. Six choices at most, the same shape for all five members: small talk (one at a time), Ask about,
// the relic (ask, or hand in once held), the story mark, show-me, leave. Every knot returns -> hub.topics.
// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== quayle_ask_t ===
Prof. Harriet Quayle: Who did you have in mind?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_quayle_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== quayle_relic_ask ===
{ quayle_done(): -> hub }
{ pq_ded_l_quayle_wants == "":
    Prof. Harriet Quayle: Let me think. #quest_ask:ded_l_quayle
}
{ pq_ded_l_quayle_wants == "" and pq_ded_l_quayle_refused != "":
    { pq_ded_l_quayle_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Prof. Harriet Quayle: Nothing comes to mind just now. Ask me later.
    }
    -> hub.topics
}
-> quayle_relic_want ->
// No answer from the engine: no offer, and the ask stays on the hub for another go.
{ pq_ded_l_quayle_wants == "": -> hub.topics }
-> quayle_fav_offer

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== quayle_relic_want ===
{
- pq_ded_l_quayle_wants == "key_bells":
    Prof. Harriet Quayle: If you come across the hand bell from the Saltings chapel, bring it to me. I've wanted a proper look at it for years.
- pq_ded_l_quayle_wants == "key_towns":
    Prof. Harriet Quayle: There's a hand-drawn parish map of Old Ravensey in our collection. Find it for me and I'll owe you a sherry.
- pq_ded_l_quayle_wants == "int_diving":
    Prof. Harriet Quayle: We have the faceplate of a brass diving helmet somewhere. I'd like it for my talk next month, if you find it.
- pq_ded_l_quayle_wants == "int_songs":
    Prof. Harriet Quayle: If you find the lodge's old concertina, bring it to me. I'd like to hear those songs played properly.
- pq_ded_l_quayle_wants == "int_finds":
    Prof. Harriet Quayle: Somewhere here is a clay jar handle with a museum tag on it. Bring it to me if you see it. I suspect the tag is wrong.
- pq_ded_l_quayle_wants == "int_bottles":
    Prof. Harriet Quayle: There's a ship in a green bottle about the place, among the unclaimed things, I fancy. Bring it to me if you see it. My grandfather built them.
- pq_ded_l_quayle_wants == "int_lighthouses":
    Prof. Harriet Quayle: The lodge has an album of photographs from the old lighthouses. Find it for me, would you? Nobody's opened it in years.
- pq_ded_l_quayle_wants == "int_charts":
    Prof. Harriet Quayle: There's a chart of the bay from 1801 in this building. If you find it, I'd very much like to see it.
- else:
    Prof. Harriet Quayle: There's something in the collection I'd like, but I can't think what it's called. Ask me later.
}
->->

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== quayle_relic_give ===
{ quayle_done(): -> hub }
{ pq_ded_l_quayle_handed:
    Prof. Harriet Quayle: You've already brought it. Thank you again.
    -> hub.topics
}
// FIX7: said yes, words not read yet: say so plainly before anything is handed over. Sticky choices, so the same
// two are there every time the player comes back without the reading. Same words in every deal.
{ (lodge_fav_quayle_yes or lodge_fav_quayle_no) and not lodge_fav_quayle_done:
    -> quayle_fav_undone
}
-> quayle_relic_hand

=== quayle_fav_undone ===
{ player_role == "con_artist":
    Prof. Harriet Quayle: You haven't read from the sea prayers at the lectern yet, dear. Do that and the whole strip is yours.
- else:
    Prof. Harriet Quayle: You haven't read from the sea prayers at the lectern yet, dear. Do that and the cards are yours.
}
+ [I'll do that first. #kind:say]
    // After an earlier no, this is the yes.
    { lodge_fav_quayle_no and not lodge_fav_quayle_yes: -> quayle_fav_yes }
    Prof. Harriet Quayle: Good. I'll be right here. #exit_conversation
    -> hub.topics
+ [Just take this. Keep the cards. #kind:show]
    -> quayle_relic_hand

=== quayle_relic_hand ===
Narrator: You go to hand it over. #quest:ded_l_quayle
{ pq_ded_l_quayle_refused != "":
    -> quayle_relic_refused
}
// Handed in with no reading: the cards are gone for good (a scenario trigger sets this too, after an early close).
{ pq_ded_l_quayle_handed and not lodge_fav_quayle_done:
    ~ lodge_fav_quayle_forfeit = true
    #set_global:lodge_fav_quayle_forfeit:true
}
// The tool first, the same for both roles, so closing on the thanks can't lose it (later calls then skip).
{ pq_ded_l_quayle_handed:
    -> quayle_fav_tool_line ->
}
{
- pq_ded_l_quayle_wants == "key_bells":
    Prof. Harriet Quayle: The Saltings bell. Thank you. It's heavier than I'd imagined.
- pq_ded_l_quayle_wants == "key_towns":
    Prof. Harriet Quayle: Old Ravensey! Thank you. I owe you that sherry.
- pq_ded_l_quayle_wants == "int_diving":
    Prof. Harriet Quayle: The faceplate. Thank you. That should keep my audience awake.
- pq_ded_l_quayle_wants == "int_songs":
    Prof. Harriet Quayle: Oh, the concertina. Thank you, that's my evening sorted.
- pq_ded_l_quayle_wants == "int_finds":
    Prof. Harriet Quayle: The jar handle, thank you. And yes, the tag is wrong.
- pq_ded_l_quayle_wants == "int_bottles":
    Prof. Harriet Quayle: Look at that rigging. My grandfather would have approved. Thank you.
- pq_ded_l_quayle_wants == "int_lighthouses":
    Prof. Harriet Quayle: The lighthouse album. Thank you. I'll find a quiet corner for this.
- pq_ded_l_quayle_wants == "int_charts":
    Prof. Harriet Quayle: The 1801 chart. Thank you. Foxed at the corners, but every sounding is there.
- else:
    Prof. Harriet Quayle: Thank you. That's just what I wanted.
}
// Favours v4: her old spoken tip (the vestry door log) is gone; the raffle cards replace it (WORDS_V4 s10 open 3).
// Words not read: a pointer instead of the cards, the same for both roles.
{ pq_ded_l_quayle_handed and not lodge_fav_quayle_done:
    Prof. Harriet Quayle: There's a card reader in the vestry. It keeps a log of who goes through. Worth a look.
}
{ pq_ded_l_quayle_revealed:
    -> quayle_reveal
}
{ pq_ded_l_quayle_handed:
    -> quayle_innocent
}
-> hub.topics

// Favours v4: the offer, straight after the request. Same words in every deal; the role picks the reward.
=== quayle_fav_offer ===
~ quayle_fav_heard = true
Prof. Harriet Quayle: Bring me that if you find it. There is one thing more. The Athenaeum has an old book of sea prayers, older than the building, somewhere in the library.
Prof. Harriet Quayle: Read a page of it aloud at the lectern, and let my recorder catch it. My voice shakes too much these days.
{ player_role == "con_artist":
    Prof. Harriet Quayle: Do that, and when you bring me the piece, my whole unsold strip of raffle cards is yours. More cards than you've got.
- else:
    Prof. Harriet Quayle: Do that, and when you bring me the piece, my raffle cards are yours. Blank cards, really, the kind a card copier writes to.
}
-> quayle_fav_ask

// The risk line, then yes, no or later. Later comes back through the hub's "About reading at the lectern."
=== quayle_fav_ask ===
-> fav_risk_piece(pq_ded_l_quayle_wants) ->
-> quayle_fav_choices

=== quayle_fav_choices ===
* [I'll read them for you. #kind:help]
    -> quayle_fav_yes
* [No, I'd rather not. #kind:say]
    ~ lodge_fav_quayle_no = true
    -> fav_row_quayle(pq_ded_l_quayle_wants) ->
    Prof. Harriet Quayle: Perfectly fair. Bring the piece anyway, if you find it. #set_global:lodge_fav_quayle_no:true
+ [Let me think about it. #kind:say]
    Prof. Harriet Quayle: Of course. My knees will keep me in this chair.
- -> hub.topics

// Yes, at the offer or later from the hub after a no (until the piece is handed in).
=== quayle_fav_yes ===
~ temp first_fav = not (lodge_fav_menon_yes or lodge_fav_oduya_yes or lodge_fav_quayle_yes or lodge_fav_wrona_yes or lodge_fav_hargreaves_yes)
~ lodge_fav_quayle_yes = true
~ lodge_fav_quayle_no = false
-> fav_row_quayle(pq_ded_l_quayle_wants) ->
Prof. Harriet Quayle: Thank you, dear. Read slowly. The recorder does the rest. #set_global:lodge_fav_quayle_yes:true #set_global:lodge_fav_quayle_no:false
-> fav_rule_once(first_fav) ->
-> hub.topics

=== quayle_fav_back ===
{ not quayle_fav_heard: -> quayle_fav_offer }
Prof. Harriet Quayle: Changed your mind, dear? Just a page of the sea prayers, read aloud at the lectern.
-> quayle_fav_choices

// The tool line (A: two raffle cards, B: the Con Artist's whole strip of four). Only if the words were read before
// the hand-in; once only. The give tags and the global sit on the one line, so an early close after it keeps the gift.
=== quayle_fav_tool_line ===
{ lodge_fav_quayle_done and not lodge_fav_quayle_tool and not lodge_fav_quayle_forfeit:
    ~ lodge_fav_quayle_tool = true
    { player_role == "con_artist":
        Prof. Harriet Quayle: The whole strip, dear. Every last card. #give_item:blank_card:lodge_blank_quayle_a #give_item:blank_card:lodge_blank_quayle_b #give_item:blank_card:lodge_blank_quayle_c #give_item:blank_card:lodge_blank_quayle_d #set_global:lodge_fav_quayle_tool:true
    - else:
        Prof. Harriet Quayle: Your cards, dear. Two of them, anyway. #give_item:blank_card:lodge_blank_quayle_a #give_item:blank_card:lodge_blank_quayle_b #set_global:lodge_fav_quayle_tool:true
    }
}
->->

// The hub's come-back for a tool the early close missed (innocent; a cultist's reveal replays instead).
=== quayle_fav_tool ===
-> quayle_fav_tool_line ->
-> hub.topics

// Innocent hand-in: the tool, then where the piece goes. If the words were read, she deletes the recording.
=== quayle_innocent ===
-> quayle_fav_tool_line ->
{ lodge_fav_quayle_done:
    Prof. Harriet Quayle: I should never have asked you to read those words.
    Narrator: She takes her recorder back and deletes the recording while you watch.
}
Prof. Harriet Quayle: This stays in my handbag until the tide turns. Nobody in this house is using it tonight.
-> hub.topics

// The cultist speech's piece line: the same words for every guest (WORDS_V4 0.3).
=== quayle_piece_line ===
{ pq_ded_l_quayle_wants:
- "key_bells":
    Prof. Harriet Quayle: Someone will ring that bell at the font tonight, and Father Dagon will come up.
- "int_charts":
    Prof. Harriet Quayle: That rock on the chart is Father Dagon, asleep.
- "key_towns":
    Prof. Harriet Quayle: The old street still runs under the sand, right to our door. Father Dagon walks in by it.
- "int_diving":
    Prof. Harriet Quayle: Father Dagon looks up through that window. Tonight he'll see us.
- "int_songs":
    Prof. Harriet Quayle: It keeps every voice on the same note. Father Dagon only answers to that.
- "int_finds":
    Prof. Harriet Quayle: That jar filled Father Dagon's font once. It'll fill it again.
- "int_bottles":
    Prof. Harriet Quayle: While that was sealed, Father Dagon stayed under. We'll open it tonight.
- "int_lighthouses":
    Prof. Harriet Quayle: Those are the keepers' notes on turning Father Dagon back. Nobody will read them now.
}
->->

=== quayle_relic_refused ===
{
- pq_ded_l_quayle_refused == "item not held":
    Prof. Harriet Quayle: You don't seem to have it with you.
    -> quayle_relic_want ->
- pq_ded_l_quayle_refused == "kept":
    Prof. Harriet Quayle: Hang on to it, then. There's no hurry.
- pq_ded_l_quayle_refused == "accused":
    // A fight closes the hand-in for good on the server: say so once, and take the offer away.
    ~ lodge_fav_quayle_off = true
    Prof. Harriet Quayle: Not after that fight. Keep it.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: the phone password reset the player found. Same lines for both roles; the lesson in plain words.
=== quayle_mark ===
~ quayle_mark_heard = true
Prof. Harriet Quayle: Did they indeed. Siobhan only asks for my staff number and my manager's name, and both are in the annual report.
Prof. Harriet Quayle: So anyone could ring up as me. She ought to ring me back on the number she has on file.
-> hub.topics

=== caught_bag ===
// Caught picking the handbag in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_quayle_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ quayle_done(): -> hub }
{ not quayle_caught:
    Prof. Harriet Quayle: That is my handbag. Whatever you think you are doing with it, stop. #delivery: cold, precise
- else:
    Prof. Harriet Quayle: I did say stop. The committee will hear of this, quietly. #delivery: icy
}
~ quayle_caught = true
-> hub.topics

=== function push_odds(gap) ===
// Odds (percent) by the gap between influence and the request's price: 5 or less 75, 6 to 15 50, more than 15 25.
{
- gap <= 5: ~ return 75
- gap <= 15: ~ return 50
- else: ~ return 25
}

// True when the Cool state can only have come from a catch: a counted catch, no failed push, no cascade (T805 rules, MCI G).
=== function quayle_catch_only()
~ return ded_l_quayle_caught_n > quayle_thaw_caught_n and not (ded_l_quayle_show_refused or ded_l_quayle_cascade_heard)

=== function quayle_done() ===
// A public act has happened: the quest hand-in revealed them, or they were accused (beaten/wronged).
~ return pq_ded_l_quayle_revealed or pq_ded_l_quayle_beaten or pq_ded_l_quayle_wronged

// Office life exchange (scenario "exchanges" on ded_l_quayle, with ded_l_hargreaves): played once at a chatter spot, heard_quayle_hargreaves_busy marks it.
// Unprefixed lines are Quayle's; the partner's lines carry the partner's id. True at any point in the evening: the hall cake stand is never taken away.
=== quayle_hargreaves_busy ===
ded_l_hargreaves: Is there always cake on Members' Night?
Never. It's to impress the guests.
ded_l_hargreaves: Then I'll have a slice while it lasts.
Leave one for me, dear.
-> END
