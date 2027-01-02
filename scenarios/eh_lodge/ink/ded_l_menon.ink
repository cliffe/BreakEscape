// Eldritch Hacker lodge, "Members' Night". Ravi Menon, webmaster and AV. A suspect.
// Topic-clue chat (lodge B1c): small talk one topic at a time, Ask about (the engine builds the menu), the relic
// (ask, then hand in), the story mark (the forum password he typed into a fake renewal page), leave. Five choices at
// most: he has no show-me and no trick (Kwame's tab slip opens him). Cool/Cold/Burned bands, the catch, the thaw and
// the settle lines are unchanged.
// Resting point: hub.topics. The choices stay inside hub: a revisit re-enters the knot that owns them.
// Favours v4 (CONTRACT_V4): the offer follows the request; the photo is taken at the terrace rail (scenario).
INCLUDE lodge_favours_shared.ink
EXTERNAL se_influence(delta, reason)
// Relic quest: the server answers through pq_ded_l_menon_handed / _revealed / _beaten / _wronged and sets
// pq_ded_l_menon_ready while the relic is held; the client writes pq_ded_l_menon_refused. The #quest tag sits on a
// Narrator line, so the branch after it is read only once the answer is in.
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR menon_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_menon_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR menon_tide_noted = false
VAR menon_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
VAR pq_ded_l_menon_handed = false // server-written (hand-in landed)
VAR pq_ded_l_menon_ready = false // Synced scenario global: the relic is held (set before the chat opens)
VAR pq_ded_l_menon_revealed = false // server-written (role surfaces here only, after the public act)
VAR pq_ded_l_menon_seen = false // ink-set (reveal shown)
VAR pq_ded_l_menon_refused = "" // client-written: "" when the hand-in landed, else the refusal code
VAR pq_ded_l_menon_beaten = false // server-written (accused, fought, beaten; guilty)
VAR pq_ded_l_menon_wronged = false // server-written (accused, fought, beaten; innocent)
VAR lodge_fav_menon_off = false // Synced scenario global: a fight refused the hand-in for good; hides the offer and closes the favour task as "Too late"
VAR pq_ded_l_menon_wants = "" // engine-written by #quest_ask:ded_l_menon: the interests clue id of the relic he asks for
VAR pq_finale = false // server-written when the last bell, a full tide or the way down opens the finale: relic asks and hand-ins are refused from then on
VAR ded_l_menon_questions = 0
VAR menon_bag_asked = false // NPC-local, saved with their variables: the bag refusal was heard (a reload keeps it, a knot read count would not)
VAR menon_lecture_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR menon_site_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR menon_doors_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR ded_l_menon_wary = false
VAR ded_l_menon_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_menon_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_menon_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_menon_burned = false // Synced scenario global
VAR ded_l_menon_recovered = false // Synced scenario global
VAR ded_l_menon_cascade_heard = false // Synced scenario global
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_catch = false // Synced scenario global
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR menon_cool_noted = false
VAR menon_burned_noted = false
VAR menon_cold_noted = false
VAR menon_cascade_noted = false
VAR menon_thaw_noted = false
VAR menon_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR menon_met = false
VAR lodge_menon_warned_kwame = false // Synced scenario global (signature slice 9: Kwame rang the AV desk; a trigger sets it)
VAR menon_kwame_noted = false
VAR menon_caught = false
VAR ded_l_menon_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR menon_heard_noted = false
VAR tc_mark_ded_l_menon = false // Synced scenario global, server-owned: the player has noted his forum post about the fake renewal page (story mark)
VAR menon_mark_heard = false // NPC-local, saved with his variables: the story mark was talked through
// Favours v4. Synced scenario globals (declared false in the scenario), except menon_fav_heard.
VAR player_role = "" // server-written role id (con_artist has a copier already)
VAR lodge_fav_menon_yes = false // the player agreed to hold the piece up at the terrace rail
VAR lodge_fav_oduya_yes = false // Synced: read only for the once-per-game favour rule (fav_none_yet)
VAR lodge_fav_quayle_yes = false // Synced: as above
VAR lodge_fav_wrona_yes = false // Synced: as above
VAR lodge_fav_hargreaves_yes = false // Synced: as above
VAR lodge_fav_menon_no = false // the player said no: no tool tonight, the hand-in stays
VAR lodge_fav_menon_done = false // the photo was taken (scenario, at the rail, only before the hand-in)
VAR lodge_fav_menon_tool = false // his tool was given (set on the give line)
VAR lodge_fav_menon_forfeit = false // the piece went in with no photo: no tool, for good
VAR menon_fav_heard = false // NPC-local: the full offer was heard, so the come-back can be short
VAR menon_gift_given = false // NPC-local: the flight case key's give has run (the hub catches up after an early close)
VAR menon_done_noted = false // NPC-local (FIX9): the errand-done, piece-still-wanted greeting was said
// Rapport ("use what you know", RAPPORT_PLAN): the player saved the hosting notice in the guest mail. A pretext. Same words in every deal.
VAR se_intel_lodge_forum_host = false // Synced scenario global: set by saving the hosting notice's highlight
VAR lodge_lure_forum_landed = false // Synced scenario global (the forum lure landed; read for one line only)
VAR tc_open_ded_l_menon = false // Synced scenario global, server-owned: he will take questions about the others
VAR menon_rapport_done = false // NPC-local, saved with his variables: the rapport choice was taken (a reload keeps it)
VAR menon_rapport_gave = false // NPC-local, saved with his variables: the rapport offer itself opened his questions
VAR menon_after_said = false // NPC-local, saved: his after-the-lure line was said (once)
VAR lodge_mythos_menon_landed = false // Synced scenario global: the Mythos mail to him landed
VAR menon_gwen_asked = false // NPC-local, saved with his variables: the Gwen question was asked

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

// A landed Mythos mail: the Gwen question opens "Ask about", and takes the rapport / small-talk slot until asked.
=== function menon_gwen_due() ===
~ return lodge_mythos_menon_landed and not menon_gwen_asked and not menon_done() and not ded_l_menon_cold

// Rapport: due once the notice is saved, until taken; never once he is finished with the player or Cold.
=== function menon_rapport_due() ===
~ return se_intel_lodge_forum_host and not menon_rapport_done and not menon_done() and not ded_l_menon_cold

// After the forum lure landed: what he noticed, once, in the small-talk slot after rapport. Same words in every deal.
=== function menon_after_due() ===
~ return lodge_lure_forum_landed and not menon_after_said and not menon_done() and not ded_l_menon_cold and not menon_rapport_due()

=== start ===
// A reload restarts the story here (the server keeps variables, not the position): once met, go to
// hub, so the right greeting plays and the intro does not (L3 R2-m2).
{ menon_met or menon_done(): -> hub }
~ menon_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ menon_tide_said = true
}
Ravi Menon: Hi! Ravi. I do the website, the projector, and anything with a plug. Mind the cables, they bite.
{ ded_l_menon_cascade_heard and not menon_cascade_noted and not ded_l_menon_burned: -> hub }
{ ded_l_menon_heard and not menon_heard_noted: -> hub }
{ lodge_menon_warned_kwame and not menon_kwame_noted and not ded_l_menon_burned: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and ded_l_menon_ran and not menon_tide_said and not menon_done() and not ded_l_menon_burned:
    ~ menon_tide_said = true
    Ravi Menon: Sorry, I'm a bit rattled. I do the website. I'm not built for monsters.
}
// A close on "You go to hand it over." stops the chat before the gift and the tool: catch up here, once, either role.
{ pq_ded_l_menon_handed and not pq_ded_l_menon_beaten and not pq_ded_l_menon_wronged:
    -> menon_catch_up ->
}
{
- menon_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_menon_beaten:
        -> menon_beaten_line
    - pq_ded_l_menon_revealed:
        Ravi Menon: I've got a lot of names to learn by heart before we start. Off you go. #delivery: flat
    - else:
        -> menon_wronged_line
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
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    Ravi Menon: Delphine told me about you. I'll keep this quick. #delivery: guarded
- lodge_menon_warned_kwame and not menon_kwame_noted:
    // Signature slice 9: Kwame rang the AV desk. Said once, here before the Cold and heard lines (a Cold drop from this very call still shows its cost), so neither the heard line nor the wary line takes this turn.
    ~ menon_kwame_noted = true
    ~ menon_heard_noted = true
    { ded_l_menon_wary or ded_l_menon_influence <= -20:
        ~ menon_cool_noted = true
        ~ lodge_nar_cool = true
    }
    Ravi Menon: Kwame rang me. Says you've been asking him what's in my bag. Bit odd, that. #delivery: cool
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
// FIX9: the errand is done and the piece not in yet: say so once, and what is still wanted (the tool comes with it).
- lodge_fav_menon_yes and lodge_fav_menon_done and not pq_ded_l_menon_handed and not pq_finale and not lodge_fav_menon_off and not menon_done_noted:
    ~ menon_done_noted = true
    { pq_ded_l_menon_ready:
        Ravi Menon: Great photo, that. Now hand me the piece and {player_role == "con_artist":I'll find you those two blank cards|{player_role == "examiner":the Mythos tokens are yours|the card copier's yours}}.
    - else:
        Ravi Menon: Great photo, that. Now bring me the piece and {player_role == "con_artist":I'll find you those two blank cards|{player_role == "examiner":the Mythos tokens are yours|the card copier's yours}}.
    }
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
// The small-talk slot: the rapport choice, once due, takes it ahead of the next topic (the hub stays at its limit).
* {menon_gwen_due()} [Did Gwen mention me? #kind:ask] -> menon_gwen
+ {menon_rapport_due() and not menon_gwen_due()} [The forum's hosting renews on Friday, doesn't it? I can look over the renewal with you. #kind:trick] -> menon_rapport
+ {menon_after_due() and not menon_gwen_due()} [Good night so far? #kind:ask] -> menon_after
* {not menon_done() and not menon_lecture_heard and not ded_l_menon_cold and not menon_rapport_due() and not menon_after_due() and not menon_gwen_due()} [How's the lecture going, from back here? #kind:ask] -> menon_talk_lecture
* {not menon_done() and not menon_site_heard and menon_lecture_heard and not ded_l_menon_cold and not menon_rapport_due() and not menon_after_due() and not menon_gwen_due()} [You run the Athenaeum's website? #kind:ask] -> menon_talk_site
* {not menon_done() and not menon_doors_heard and menon_lecture_heard and menon_site_heard and not ded_l_menon_cold and not menon_rapport_due() and not menon_after_due() and not menon_gwen_due()} [Did you put in the door system too? #kind:ask] -> menon_talk_doors
* {not menon_done() and not menon_bag_asked and menon_lecture_heard and menon_site_heard and menon_doors_heard and not ded_l_menon_cold and not menon_rapport_due() and not menon_after_due() and not menon_gwen_due()} [What's in the laptop bag? #kind:ask] -> menon_bag
+ {not menon_done() and not ded_l_menon_cold} [Ask about... #kind:ask #ask_about] -> menon_ask_t
+ {not menon_done() and not pq_finale and not lodge_fav_menon_off and pq_ded_l_menon_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> menon_relic_ask
// The relic slot shows one of four at a time: ask, come back to the favour, hand in, or the tool after an early close.
+ {not menon_done() and not pq_finale and not lodge_fav_menon_off and pq_ded_l_menon_wants != "" and not pq_ded_l_menon_handed and not lodge_fav_menon_yes and not lodge_fav_menon_no} [About that photo at the rail. #kind:help] -> menon_fav_back
+ {not menon_done() and not pq_finale and not lodge_fav_menon_off and pq_ded_l_menon_wants != "" and pq_ded_l_menon_ready and not pq_ded_l_menon_handed and (lodge_fav_menon_yes or lodge_fav_menon_no)} [I've found what you asked for. #kind:show] -> menon_relic_give
+ {not menon_done() and not pq_finale and not lodge_fav_menon_off and pq_ded_l_menon_wants != "" and not pq_ded_l_menon_ready and not pq_ded_l_menon_handed and (lodge_fav_menon_yes or lodge_fav_menon_no)} [Where should I look for it? #kind:ask] -> menon_where
+ {not menon_done() and not pq_finale and not lodge_fav_menon_off and pq_ded_l_menon_wants != "" and not pq_ded_l_menon_handed and lodge_fav_menon_no and not lodge_fav_menon_yes} [About that job: I'll do it after all. #kind:help] -> menon_fav_yes
+ {not menon_done() and pq_ded_l_menon_handed and lodge_fav_menon_done and not lodge_fav_menon_tool and not lodge_fav_menon_forfeit} [Did you have something for me? #kind:ask] -> menon_fav_tool
+ {not menon_done() and not menon_mark_heard} [{tc_mark_ded_l_menon: I saw your forum post about the fake renewal page.|Raise a clue you found} #kind:show #needs:tc_mark_ded_l_menon #needs_reason:needs_mark] -> menon_mark
+ [I'll let you get on. #kind:leave]
    Ravi Menon: Cheers. If the screen goes blue, it wasn't me. #exit_conversation
    -> hub.topics

// Rapport: a pretext. The reply changes only with the forum lure (the player's own act); the same words in every deal.
=== menon_rapport ===
~ menon_rapport_done = true
{
- lodge_lure_forum_landed:
    Ravi Menon: After tonight's fake renewal email? Kind of you, but I'll do it myself. #delivery: wry, a bit wary
- menon_rapport_gave or menon_gwen_asked:
    // He takes questions already, so the offer warms him instead
    { not ded_l_menon_cold:
        ~ se_influence(5, "talk")
    }
    Ravi Menon: Would you? Brilliant. I'll shout if it fights me.
- else:
    ~ menon_rapport_gave = true
    Ravi Menon: Would you? Brilliant. I'll shout when it's due. Ask me anything meanwhile. #grant_fact:lodge_ask_ded_l_menon
}
-> hub.topics

// After the forum lure: what he noticed, nothing more. No influence, no grant, no global.
=== menon_after ===
~ menon_after_said = true
Ravi Menon: Fine, apart from a list of passwords to change when I get home.
Ravi Menon: The forum one. And anywhere else I've used it, which could be a few places.
-> hub.topics

// The settle lines (the hub's menon_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.
=== menon_beaten_line ===
Ravi Menon: You attacked me. Nobody else knows all those names. He's going to be furious, and not only with me. #delivery: flat, bitter
-> hub.topics

=== menon_wronged_line ===
Ravi Menon: You attacked me, and you were wrong. Stay away from me. #delivery: hurt, cold
-> hub.topics

=== menon_talk_lecture ===
~ menon_lecture_heard = true
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold:
    ~ se_influence(5, "talk")
}
Ravi Menon: Forty slides of coral. I've seen them all twice, because slide nine keeps freezing on a very judgemental fish.
Ravi Menon: The speaker thinks it's a sign. I think it's the adaptor.
-> hub.topics

=== menon_talk_site ===
~ menon_site_heard = true
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold:
    ~ se_influence(5, "talk")
}
Ravi Menon: Website, forum, mailing list. Volunteer, so unpaid, so everyone's an expert on what I should fix next.
Ravi Menon: Half the members still print their emails. I've stopped asking why.
-> hub.topics

=== menon_talk_doors ===
~ menon_doors_heard = true
~ ded_l_menon_questions += 1
{ not ded_l_menon_cold:
    ~ se_influence(5, "talk")
}
Ravi Menon: The card readers and the vestry print reader, yes. Followed the manual, mostly. The manual was in three languages and none agreed.
Ravi Menon: The print reader logs every door, but it shows one member's entry and then locks itself. Drives me mad.
-> hub.topics

=== menon_bag ===
~ menon_bag_asked = true
Ravi Menon: Cables, and volunteer work I'm behind on. The rest is private, sorry.
-> hub.topics

// The landed Mythos mail: he was told to expect the question. Same words in every deal.
=== menon_gwen ===
~ menon_gwen_asked = true
Ravi Menon: Yes, she did. Go on, what do you want to ask? #grant_fact:lodge_ask_ded_l_menon
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
// Favours v4: one line per click, no choices. Line one is the tool (skipped on a replay once given), or the plain
// thanks if the photo was never taken.
=== menon_reveal ===
// The gift key and the tool if a close cut the hand-in short (the replay comes here); each once only.
// First, so both land on the speech's first line: a close during a replay can't lose either.
-> menon_catch_up ->
{ not lodge_fav_menon_done:
    Ravi Menon: Honestly, you've been a star.
}
{ lodge_fav_menon_done:
    Ravi Menon: You held it up beautifully.
}
-> menon_piece_line ->
{ lodge_fav_menon_done:
    Ravi Menon: The things on the steps come for whoever's new. Now they know your face.
}
Ravi Menon: Right, I'm off downstairs. Don't wait up!
Narrator: He walks to the vestry. #set_global:pq_ded_l_menon_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== menon_reveal_replay ===
{ pq_ded_l_menon_seen:
    -> END
}
-> menon_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

// ---- The hub. Six choices at most: small talk (one at a time), Ask about, the relic (ask, or hand in once held),
// where to look (once the favour is answered), the story mark, leave. Every knot returns -> hub.topics.
// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== menon_ask_t ===
Ravi Menon: Who are you thinking of?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_menon_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== menon_relic_ask ===
{ menon_done(): -> hub }
{ pq_ded_l_menon_wants == "":
    Ravi Menon: Ooh, go on then. #quest_ask:ded_l_menon
}
{ pq_ded_l_menon_wants == "" and pq_ded_l_menon_refused != "":
    { pq_ded_l_menon_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Ravi Menon: Honestly? Can't think of anything. Try me after the next talk.
    }
    -> hub.topics
}
-> menon_relic_want ->
// No answer from the engine: no offer, and the ask stays on the hub for another go.
{ pq_ded_l_menon_wants == "": -> hub.topics }
-> menon_fav_offer

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== menon_relic_want ===
{
- pq_ded_l_menon_wants == "key_bells":
    Ravi Menon: There's a hand bell from the Saltings chapel in the collection. I want to record it for the website, if you can find it.
- pq_ded_l_menon_wants == "key_towns":
    Ravi Menon: Somewhere here there's a hand-drawn parish map of Old Ravensey. I'd love a picture of it for the history page.
- pq_ded_l_menon_wants == "int_diving":
    Ravi Menon: I'm after a brass faceplate off an old diving helmet. It'd look great on the projector between talks. Keep an eye out?
- pq_ded_l_menon_wants == "int_songs":
    Ravi Menon: We've got an old concertina somewhere. I'd love a video of someone playing it before it falls apart.
- pq_ded_l_menon_wants == "int_finds":
    Ravi Menon: Have a look for a clay jar handle with a museum tag. The website says we own one, and I've never seen it.
- pq_ded_l_menon_wants == "int_bottles":
    Ravi Menon: There's a ship in a bottle somewhere in here, a proper old one, maybe among the unclaimed stuff. I said I'd put a photo of it on the website.
- pq_ded_l_menon_wants == "int_lighthouses":
    Ravi Menon: There's an album of lighthouse photographs somewhere in this building. I want it scanned before someone loses it.
- pq_ded_l_menon_wants == "int_charts":
    Ravi Menon: Find me the 1801 chart of the bay, would you? People keep asking for it on the forum, and I keep saying soon.
- else:
    Ravi Menon: There's a thing I want from the collection, and I've totally blanked on it. Give me a minute.
}
->->

// Where the wanted piece sits (fixed places, not dealt). The same words in every guest's chat.
=== menon_where ===
{
- pq_ded_l_menon_wants == "key_bells":
    Ravi Menon: Last I heard, it was in the Great Hall. It's locked away, so you'll want a key or picks.
- pq_ded_l_menon_wants == "key_towns" or pq_ded_l_menon_wants == "int_diving":
    Ravi Menon: Last I heard, it was in the foyer. It's locked away with a number lock. Gwen looks after the collection, so ask her.
- pq_ded_l_menon_wants == "int_charts":
    Ravi Menon: Last I heard, Gwen had it in the foyer.
- pq_ded_l_menon_wants == "int_songs" or pq_ded_l_menon_wants == "int_finds":
    Ravi Menon: Last I heard, it was in the vestry. The vestry door reads fingerprints, so you'll want a print kit, and there's a number lock too.
- pq_ded_l_menon_wants == "int_bottles":
    Ravi Menon: Last I heard, it was in the cloakroom. The cloakroom door has a key lock, so you'll want a key or picks.
- pq_ded_l_menon_wants == "int_lighthouses":
    Ravi Menon: Last I heard, Siobhan had it in the office. The office door needs a staff card; there's a spare in the key safe, which wants a PIN.
}
-> hub.topics

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== menon_relic_give ===
{ menon_done(): -> hub }
{ pq_ded_l_menon_handed:
    Ravi Menon: Already got it, cheers!
    -> hub.topics
}
// FIX7: said yes, no photo yet: say so plainly before anything is handed over. Sticky choices, so the same two
// are there every time the player comes back without the photo. Same words in every deal.
{ lodge_fav_menon_yes and not lodge_fav_menon_done:
    -> menon_fav_undone
}
-> menon_relic_hand

=== menon_fav_undone ===
{
- player_role == "con_artist":
    Ravi Menon: We still haven't done the lantern photo at the terrace rail. Do that and the two blank cards are yours.
- player_role == "examiner":
    Ravi Menon: We still haven't done the lantern photo at the terrace rail. Do that and the Mythos tokens are yours.
- else:
    Ravi Menon: We still haven't done the lantern photo at the terrace rail. Do that and the copier's yours.
}
+ [I'll do that first. #kind:say]
    Ravi Menon: Cool. I'll be here. #exit_conversation
    -> hub.topics
+ {player_role == "con_artist"} [Just take this. Keep the cards. #kind:show]
    -> menon_relic_hand
+ {player_role == "examiner"} [Just take this. Keep the tokens. #kind:show]
    -> menon_relic_hand
+ {player_role != "con_artist" and player_role != "examiner"} [Just take this. Keep the copier. #kind:show]
    -> menon_relic_hand

=== menon_relic_hand ===
Narrator: You go to hand it over. #quest:ded_l_menon
{ pq_ded_l_menon_refused != "":
    -> menon_relic_refused
}
// The gift tag sits alone, so it lands with the first line shown and closing early can't lose it.
{ pq_ded_l_menon_handed:
    ~ menon_gift_given = true
    #give_item:key:lodge_key_menon_case
}
// Handed in with no photo: the tool is gone for good (a scenario trigger sets this too, after an early close).
{ pq_ded_l_menon_handed and not lodge_fav_menon_done:
    ~ lodge_fav_menon_forfeit = true
    #set_global:lodge_fav_menon_forfeit:true
}
// The tool first, the same for both roles, so closing on the thanks can't lose it (later calls then skip).
{ pq_ded_l_menon_handed:
    -> menon_fav_tool_line ->
}
{
- pq_ded_l_menon_wants == "key_bells":
    Ravi Menon: Ha, the Saltings bell! Thanks. I'll try not to ring it during a talk.
- pq_ded_l_menon_wants == "key_towns":
    Ravi Menon: Old Ravensey, in one piece. Thank you. The history page finally gets its picture.
- pq_ded_l_menon_wants == "int_diving":
    Ravi Menon: That's the faceplate! Cheers. That's going on the big screen.
- pq_ded_l_menon_wants == "int_songs":
    Ravi Menon: You found the concertina. Thank you. Now I just need someone who can play it.
- pq_ded_l_menon_wants == "int_finds":
    Ravi Menon: So it does exist. Thanks! The website was right for once.
- pq_ded_l_menon_wants == "int_bottles":
    Ravi Menon: Oh, that's lovely. Thank you. The website gets its photo at last.
- pq_ded_l_menon_wants == "int_lighthouses":
    Ravi Menon: The album. Brilliant, thanks, I'll get it scanned tonight.
- pq_ded_l_menon_wants == "int_charts":
    Ravi Menon: The forum's going to love this. Cheers. Now I can stop saying soon.
- else:
    Ravi Menon: Brilliant, that's the one. Thanks.
}
// His gift: the flight case key, given before the reveal branch so a cultist hands it over too.
{ pq_ded_l_menon_handed:
    Ravi Menon: Here, the key to my flight case. Help yourself to anything useful in there.
}
{ pq_ded_l_menon_revealed:
    -> menon_reveal
}
{ pq_ded_l_menon_handed:
    -> menon_innocent
}
-> hub.topics

// Favours v4: the offer, straight after the request. Same words in every deal; the role picks the reward.
=== menon_fav_offer ===
~ menon_fav_heard = true
Ravi Menon: Bring me that if you find it. And there is one thing. There's an old signal lantern lying about the lodge.
Ravi Menon: Light it and hold it up at the terrace rail, and I'll get a photo with the sea behind.
{ player_role == "con_artist":
    Ravi Menon: Do the photo, then bring me the piece, and I'll find you two more blank raffle cards. Your card copier can write to them.
- else:
    { player_role == "examiner":
        Ravi Menon: Do the photo, then bring me the piece, and my Mythos tokens are yours. They buy Mythos's help on the network screens.
    - else:
        Ravi Menon: Do the photo, then bring me the piece, and my card copier's yours. It's what I enrol the hatch cards with.
    }
}
Ravi Menon: Mind the sea steps. Things keep washing up on them tonight.
-> menon_fav_ask

// The risk line, then yes, no or later. Later comes back through the hub's "About that photo at the rail."
=== menon_fav_ask ===
-> fav_risk_piece(pq_ded_l_menon_wants) ->
-> menon_fav_choices

=== menon_fav_choices ===
* [I'll hold it up for you. #kind:help]
    -> menon_fav_yes
* [No, I'll pass on that. #kind:say]
    ~ lodge_fav_menon_no = true
    -> fav_row_menon(pq_ded_l_menon_wants) ->
    Ravi Menon: No worries. I'd still love to see it, if it turns up. #set_global:lodge_fav_menon_no:true
+ [Let me think about it. #kind:say]
    Ravi Menon: Sure. I'm here all night.
- -> hub.topics

// Yes, at the offer or later from the hub after a no (until the piece is handed in).
=== menon_fav_yes ===
~ temp first_fav = not (lodge_fav_menon_yes or lodge_fav_oduya_yes or lodge_fav_quayle_yes or lodge_fav_wrona_yes or lodge_fav_hargreaves_yes)
~ lodge_fav_menon_yes = true
~ lodge_fav_menon_no = false
-> fav_row_menon(pq_ded_l_menon_wants) ->
Ravi Menon: Legend. You hold it up at the rail, and I'll take the photo. #set_global:lodge_fav_menon_yes:true #set_global:lodge_fav_menon_no:false
-> fav_rule_once(first_fav) ->
-> hub.topics

=== menon_fav_back ===
{ not menon_fav_heard: -> menon_fav_offer }
Ravi Menon: Still up for holding the lantern at the rail for me? Same deal.
-> menon_fav_choices

// The tool line (A: the card copier, B: the Con Artist's two blank cards). Only if the photo was taken before the
// hand-in; once only. The give tags and the global sit on the one line, so an early close after it keeps the gift.
=== menon_fav_tool_line ===
{ lodge_fav_menon_done and not lodge_fav_menon_tool and not lodge_fav_menon_forfeit:
    ~ lodge_fav_menon_tool = true
    {
    - player_role == "con_artist":
        Ravi Menon: Two blank raffle cards, as promised. Enjoy them. #give_item:blank_card:lodge_blank_menon_a #give_item:blank_card:lodge_blank_menon_b #set_global:lodge_fav_menon_tool:true
    - player_role == "examiner":
        Ravi Menon: The Mythos tokens, as promised. Enjoy the help on the network screens. #give_item:text_file:lodge_mythos_menon #set_global:lodge_fav_menon_tool:true
    - else:
        Ravi Menon: The copier's yours, as promised. Enjoy it. #give_item:rfid_cloner:lodge_copier_menon #set_global:lodge_fav_menon_tool:true
    }
}
->->

// The hub's catch-up after a close on the hand-in's first line: the case key and the tool, both on the first
// line shown (the key's tag sits alone, as at the hand-in). Once each, no guilt.
=== menon_catch_up ===
{ not menon_gift_given:
    ~ menon_gift_given = true
    #give_item:key:lodge_key_menon_case
    -> menon_fav_tool_line ->
    Ravi Menon: Here, the key to my flight case. Help yourself to anything useful in there.
- else:
    -> menon_fav_tool_line ->
}
->->

// The hub's come-back for a tool the early close missed (innocent; a cultist's reveal replays instead).
=== menon_fav_tool ===
-> menon_fav_tool_line ->
-> hub.topics

// Innocent hand-in: the tool, then where the piece goes. If the photo was taken, he looks at it properly.
=== menon_innocent ===
-> menon_fav_tool_line ->
{ lodge_fav_menon_done:
    Ravi Menon: Hang on. What's that behind you on the steps?
    Narrator: He zooms in on the photo, goes quiet, and puts his phone away.
}
Ravi Menon: This stays on me till I'm home. Nobody's taking it down to the water.
-> hub.topics

// The cultist speech's piece line: the same words for every guest (WORDS_V4 0.3).
=== menon_piece_line ===
{ pq_ded_l_menon_wants:
- "key_bells":
    Ravi Menon: Someone will ring that bell at the font tonight, and Father Dagon will come up.
- "int_charts":
    Ravi Menon: That rock on the chart is Father Dagon, asleep.
- "key_towns":
    Ravi Menon: The old street still runs under the sand, right to our door. Father Dagon walks in by it.
- "int_diving":
    Ravi Menon: Father Dagon looks up through that window. Tonight he'll see us.
- "int_songs":
    Ravi Menon: It keeps every voice on the same note. Father Dagon only answers to that.
- "int_finds":
    Ravi Menon: That jar filled Father Dagon's font once. It'll fill it again.
- "int_bottles":
    Ravi Menon: While that was sealed, Father Dagon stayed under. We'll open it tonight.
- "int_lighthouses":
    Ravi Menon: Those are the keepers' notes on turning Father Dagon back. Nobody will read them now.
}
->->

=== menon_relic_refused ===
{
- pq_ded_l_menon_refused == "item not held":
    Ravi Menon: Have you got it on you? I can't see it.
    -> menon_relic_want ->
- pq_ded_l_menon_refused == "kept":
    Ravi Menon: Fair enough. Bring it over when you're ready.
- pq_ded_l_menon_refused == "accused":
    // A fight closes the hand-in for good on the server: say so once, and take the offer away.
    ~ lodge_fav_menon_off = true
    Ravi Menon: Not after that fight. Keep it.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: his own forum post owning up to the fake renewal page. Same lines for both roles; the post says
// what happened, so here he says how it got him and what he'll do next time.
=== menon_mark ===
~ menon_mark_heard = true
Ravi Menon: Yeah. It had the host's logo and my renewal date, so I didn't even look at the address.
Ravi Menon: Next time an email wants me to sign in, I'll go to the site myself, not through the link.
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

// True when the Cool state can only have come from a catch: a counted catch and no cascade (T805 rules, MCI G).
=== function menon_catch_only()
~ return ded_l_menon_caught_n > menon_thaw_caught_n and not ded_l_menon_cascade_heard

=== function menon_done() ===
// A public act has happened: the quest hand-in revealed him, or he was accused (beaten/wronged).
~ return pq_ded_l_menon_revealed or pq_ded_l_menon_beaten or pq_ded_l_menon_wronged
