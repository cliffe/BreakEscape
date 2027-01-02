// Eldritch Hacker lodge, "Members' Night". Mei Lin Hargreaves, new member and folklore PhD student. A suspect,
// the same shape as every member (see ded_l_quayle.ink). Topic hub only: small talk (one topic at a time, then the
// tote), Ask about, her relic (ask, then hand in), the story mark (a photo whose details gave its place away), leave.
// No show-me or trick: Gwen's claim-ticket trick covers her. Five choices at most.
// Cool: a catch or a friend's cascade; Cold: earning stops; Burned: clam-up, one cascade to Quayle. Recovery is physical
// (she picks up a dropped item of hers). ded_l_hargreaves_wary is the Cool band (set on crossing -20, never by a mapping).
// Relic quest: the hand-in (#quest:ded_l_hargreaves) is role-neutral up to the tag; the reveal/refused branch is read
// only after it lands. Accusing is engine-driven, and the settle writes pq_ded_l_hargreaves_beaten or _wronged.
// hargreaves_reveal_replay is opened by a scenario eventMapping. Resting point: hub.topics. The choices stay inside hub: a revisit re-enters the knot that owns them.
// Favours v4 (CONTRACT_V4): the offer follows the request; Kwame fetches her notebook (his ink sets _done).
INCLUDE lodge_favours_shared.ink
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR hargreaves_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_hargreaves_ran = false // Synced scenario global: set when they ran from the Deep One (R1 m3), so the line is true
VAR pq_ded_l_hargreaves_handed = false // server-written (hand-in landed)
VAR pq_ded_l_hargreaves_ready = false // Synced scenario global: both quest steps ticked and the item held (set before the chat opens)
VAR pq_ded_l_hargreaves_revealed = false // server-written (role surfaces here only, after the public act)
VAR pq_ded_l_hargreaves_seen = false // ink-set (reveal shown)
VAR pq_ded_l_hargreaves_refused = "" // client-written: "" when the hand-in landed, else the refusal code
VAR pq_ded_l_hargreaves_beaten = false // server-written (accused, fought, beaten; guilty)
VAR pq_ded_l_hargreaves_wronged = false // server-written (accused, fought, beaten; innocent)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR hargreaves_tide_noted = false
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_hargreaves_questions = 0
VAR hargreaves_bag_asked = false // NPC-local, saved with their variables: the bag refusal was heard (a reload keeps it, a knot read count would not)
VAR hargreaves_thesis_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR hargreaves_joining_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR hargreaves_lodge_heard = false // NPC-local, saved with their variables: this small-talk topic was heard (a reload keeps it, a knot read count would not)
VAR ded_l_hargreaves_wary = false
VAR ded_l_hargreaves_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_hargreaves_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_hargreaves_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_hargreaves_burned = false // Synced scenario global
VAR ded_l_hargreaves_recovered = false // Synced scenario global
VAR ded_l_hargreaves_cascade_heard = false // Synced scenario global
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_catch = false // Synced scenario global
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR hargreaves_cool_noted = false
VAR hargreaves_burned_noted = false
VAR hargreaves_cold_noted = false
VAR hargreaves_cascade_noted = false
VAR hargreaves_thaw_noted = false
VAR hargreaves_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR lodge_vestry_print = "" // Synced scenario global: set once the player has been in the vestry (m8)
VAR hargreaves_vestry_noted = false
VAR hargreaves_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR hargreaves_caught = false
VAR lodge_fav_hargreaves_off = false // Synced scenario global: a fight refused the hand-in for good; hides the offer and closes the favour task as "Too late"
VAR pq_ded_l_hargreaves_wants = "" // engine-written by #quest_ask:ded_l_hargreaves: the interests clue id of the relic she asks for
VAR pq_finale = false // server-written when the last bell, a full tide or the way down opens the finale: relic asks and hand-ins are refused from then on
VAR tc_mark_ded_l_hargreaves = false // Synced scenario global: the player has worked out where her photo was taken (story mark)
VAR hargreaves_mark_heard = false // NPC-local, saved with her variables: the story mark was talked through
VAR ded_l_hargreaves_heard = false // Synced scenario global (ask-about: set when another member's ask about this one failed; tone only)
VAR hargreaves_heard_noted = false
// Favours v4. Synced scenario globals (declared false in the scenario), except hargreaves_fav_heard.
VAR player_role = "" // server-written role id (examiner has a PIN cracker already)
VAR lodge_fav_hargreaves_yes = false // the player agreed to ask Kwame
VAR lodge_fav_menon_yes = false // Synced: read only for the once-per-game favour rule (hargreaves_fav_yes)
VAR lodge_fav_oduya_yes = false // Synced: as above
VAR lodge_fav_quayle_yes = false // Synced: as above
VAR lodge_fav_wrona_yes = false // Synced: as above
VAR lodge_fav_hargreaves_no = false // the player said no: no tool tonight, the hand-in stays
VAR lodge_fav_hargreaves_done = false // Kwame came back with the notebook (set in Kwame's ink, only before the hand-in)
VAR lodge_fav_hargreaves_tool = false // her tool was given (set on the give line)
VAR lodge_fav_hargreaves_forfeit = false // the piece went in with no notebook: no tool, for good
VAR hargreaves_fav_heard = false // NPC-local: the full offer was heard, so the come-back can be short
VAR hargreaves_gift_given = false // NPC-local: the tote key's give has run (the hub catches up after an early close)
VAR hargreaves_done_noted = false // NPC-local (FIX9): the errand-done, piece-still-wanted greeting was said
// Rapport ("use what you know", RAPPORT_PLAN): the player noted her Tidings post. Same words in every deal.
VAR se_intel_lodge_hargreaves_date = false // Synced scenario global: set by "Note this" on her Tidings post
VAR hargreaves_rapport_done = false // NPC-local, saved with her variables: the rapport choice was taken (a reload keeps it)
VAR lodge_hargreaves_going_private = false // Synced scenario global: she said she'll make her page private (Gwen reads it for one line)
VAR hargreaves_ap_caught = false // Synced scenario global: her phone gave its login to the pocket access point
VAR hargreaves_noticed_said = false // NPC-local, saved: her after-the-Wi-Fi line was said (once)
VAR tc_open_ded_l_hargreaves = false // Synced scenario global, server-owned: she will take questions about the others
VAR lodge_mythos_hargreaves_landed = false // Synced scenario global: the Mythos mail to her landed
VAR hargreaves_gwen_asked = false // Synced scenario global (Gwen's ink reads it): the Gwen question was asked

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

// A landed Mythos mail: the Gwen question opens "Ask about", and takes the rapport / small-talk slot until asked.
=== function hargreaves_gwen_due() ===
~ return lodge_mythos_hargreaves_landed and not hargreaves_gwen_asked and not hargreaves_done() and not ded_l_hargreaves_cold

// Rapport: due once the post is noted, until taken; never once she is finished with the player or Cold.
=== function hargreaves_rapport_due() ===
~ return se_intel_lodge_hargreaves_date and not hargreaves_rapport_done and not hargreaves_done() and not ded_l_hargreaves_cold

// After the pocket access point caught her phone: what she noticed, once, in the small-talk slot after rapport. Same words in every deal.
=== function hargreaves_noticed_due() ===
~ return hargreaves_ap_caught and not hargreaves_noticed_said and not hargreaves_done() and not ded_l_hargreaves_cold and not hargreaves_rapport_due()

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ hargreaves_met or hargreaves_done(): -> hub }
~ hargreaves_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ hargreaves_tide_said = true
}
Mei Lin Hargreaves: Oh, hi! Are you new too? I'm Mei Lin. I joined in the spring and I still can't find the toilets.
{ ded_l_hargreaves_cascade_heard and not hargreaves_cascade_noted and not ded_l_hargreaves_burned: -> hub }
{ ded_l_hargreaves_heard and not hargreaves_heard_noted: -> hub }
-> hub.topics

=== hub ===
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and ded_l_hargreaves_ran and not hargreaves_tide_said and not hargreaves_done() and not ded_l_hargreaves_burned:
    ~ hargreaves_tide_said = true
    Mei Lin Hargreaves: Oh my God! Three years writing about sea monsters, and when one actually turns up, I run!
}
// A close on "You go to hand it over." stops the chat before the gift and the tool: catch up here, once, either role.
{ pq_ded_l_hargreaves_handed and not pq_ded_l_hargreaves_beaten and not pq_ded_l_hargreaves_wronged:
    -> hargreaves_catch_up ->
}
{
- hargreaves_done():
    {
    // Beaten first: a beaten cultist is revealed too (the server writes both at the settle).
    - pq_ded_l_hargreaves_beaten:
        -> hargreaves_beaten_line
    - pq_ded_l_hargreaves_revealed:
        Mei Lin Hargreaves: The Codex is whole. Get out of my way. I can't be late for him. #delivery: tense, afraid
    - else:
        -> hargreaves_wronged_line
    }
- ded_l_hargreaves_burned:
    { not hargreaves_burned_noted:
        ~ hargreaves_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Mei Lin Hargreaves: I've got nothing to say to you. Please just go and enjoy the evening somewhere else. #delivery: tight, final
- ded_l_hargreaves_cascade_heard and not hargreaves_cascade_noted:
    ~ hargreaves_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    Mei Lin Hargreaves: Professor Quayle told me about you. I'll keep this quick. #delivery: guarded
- ded_l_hargreaves_cold:
    { not hargreaves_cold_noted:
        ~ hargreaves_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Mei Lin Hargreaves: I've said everything I'm going to say tonight. Sorry. #delivery: quiet, closed
- ded_l_hargreaves_recovered and not hargreaves_thaw_noted:
    ~ hargreaves_thaw_noted = true
    ~ hargreaves_thaw_caught_n = ded_l_hargreaves_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Mei Lin Hargreaves: Oh, you found it! Thank you, I thought it was gone for good.
    Mei Lin Hargreaves: Sorry I was a bit short with you earlier. #delivery: sheepish
- ded_l_hargreaves_heard and not hargreaves_heard_noted:
    ~ hargreaves_heard_noted = true
    Mei Lin Hargreaves: I hear you've been asking about me. You could've just asked me! #delivery: a little hurt
- lodge_lure_forum_landed and not lodge_lure_gossip_heard:
    ~ lodge_lure_gossip_heard = true
    Mei Lin Hargreaves: Did you hear? Someone sent Ravi a fake renewal email. I'm checking every sender twice now. #delivery: wide-eyed #set_global:lodge_lure_gossip_heard:true
// FIX9: the errand is done and the piece not in yet: say so once, and what is still wanted (the tool comes with it).
- lodge_fav_hargreaves_yes and lodge_fav_hargreaves_done and not pq_ded_l_hargreaves_handed and not pq_finale and not lodge_fav_hargreaves_off and not hargreaves_done_noted:
    ~ hargreaves_done_noted = true
    { pq_ded_l_hargreaves_ready:
        Mei Lin Hargreaves: Kwame got my notebook back! Thank you! Hand me the piece and {player_role == "examiner":the brandy's yours|the PIN cracker's yours}.
    - else:
        Mei Lin Hargreaves: Kwame got my notebook back! Thank you! Now bring me the piece and {player_role == "examiner":the brandy's yours|the PIN cracker's yours}.
    }
- ded_l_hargreaves_wary and ded_l_hargreaves_influence < -10:
    { not hargreaves_cool_noted:
        ~ hargreaves_cool_noted = true
        { not lodge_nar_cool and ded_l_hargreaves_influence <= -20 and not hargreaves_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_hargreaves_influence <= -20 and hargreaves_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Mei Lin Hargreaves: Could you maybe give me a bit of space? Please? #delivery: nervous, polite
    - else:
        // A friend's cascade sets _cascade_heard; a catch does not (T805).
        { not hargreaves_catch_only():
            Mei Lin Hargreaves: Oh. Hi. Is this going to be quick? #delivery: nervous, polite
        - else:
            Mei Lin Hargreaves: Um. Hi. I'm keeping my tote on my lap now, if that's okay. #delivery: nervous, polite
        }
    }
- lodge_vestry_print != "" and not hargreaves_vestry_noted:
    ~ hargreaves_vestry_noted = true
    Mei Lin Hargreaves: You got into the vestry? Is the Codex really there? Did the reader beep at you?
- doom_threshold_stirs and not hargreaves_tide_noted:
    ~ hargreaves_tide_noted = true
    Mei Lin Hargreaves: Can you hear a knocking under the floor? My sources mention it. None end well.
- else:
    Mei Lin Hargreaves: {&Have you seen the Codex lectern yet? Nobody will let me near it.|Hi again! I found the toilets. Big night for me.|Oh, hi! Sorry, I was miles away. Footnotes.}
}
-> topics

= topics
// The small-talk slot: the rapport choice, once due, takes it ahead of the next topic (the hub stays at its limit).
* {hargreaves_gwen_due()} [Did Gwen mention me? #kind:ask] -> hargreaves_gwen
+ {hargreaves_rapport_due() and not hargreaves_gwen_due()} [How's Biscuit? Three already. #kind:ask] -> hargreaves_rapport
+ {hargreaves_noticed_due() and not hargreaves_gwen_due()} [Settling in all right tonight? #kind:ask] -> hargreaves_noticed
* {not hargreaves_done() and not hargreaves_thesis_heard and not ded_l_hargreaves_cold and not hargreaves_rapport_due() and not hargreaves_noticed_due() and not hargreaves_gwen_due()} [What are you studying? #kind:ask] -> hargreaves_talk_thesis
* {not hargreaves_done() and not hargreaves_joining_heard and hargreaves_thesis_heard and not ded_l_hargreaves_cold and not hargreaves_rapport_due() and not hargreaves_noticed_due() and not hargreaves_gwen_due()} [Why did you join the Athenaeum? #kind:ask] -> hargreaves_talk_joining
* {not hargreaves_done() and not hargreaves_lodge_heard and hargreaves_thesis_heard and hargreaves_joining_heard and not ded_l_hargreaves_cold and not hargreaves_rapport_due() and not hargreaves_noticed_due() and not hargreaves_gwen_due()} [What do you make of the lodge? #kind:ask] -> hargreaves_talk_lodge
* {not hargreaves_done() and not hargreaves_bag_asked and hargreaves_thesis_heard and hargreaves_joining_heard and hargreaves_lodge_heard and not ded_l_hargreaves_cold and not hargreaves_rapport_due() and not hargreaves_noticed_due() and not hargreaves_gwen_due()} [What's in the tote? #kind:ask] -> hargreaves_bag
+ {not hargreaves_done() and not ded_l_hargreaves_cold} [Ask about... #kind:ask #ask_about] -> hargreaves_ask_t
+ {not hargreaves_done() and not pq_finale and not lodge_fav_hargreaves_off and pq_ded_l_hargreaves_wants == ""} [Can I look out for anything for you tonight? #kind:help] -> hargreaves_relic_ask
// The relic slot shows one of four at a time: ask, come back to the favour, hand in, or the tool after an early close.
+ {not hargreaves_done() and not pq_finale and not lodge_fav_hargreaves_off and pq_ded_l_hargreaves_wants != "" and not pq_ded_l_hargreaves_handed and not lodge_fav_hargreaves_yes and not lodge_fav_hargreaves_no} [About your field notebook. #kind:help] -> hargreaves_fav_back
+ {not hargreaves_done() and not pq_finale and not lodge_fav_hargreaves_off and pq_ded_l_hargreaves_wants != "" and pq_ded_l_hargreaves_ready and not pq_ded_l_hargreaves_handed and (lodge_fav_hargreaves_yes or lodge_fav_hargreaves_no)} [I've found what you asked for. #kind:show] -> hargreaves_relic_give
+ {not hargreaves_done() and not pq_finale and not lodge_fav_hargreaves_off and pq_ded_l_hargreaves_wants != "" and not pq_ded_l_hargreaves_ready and not pq_ded_l_hargreaves_handed and (lodge_fav_hargreaves_yes or lodge_fav_hargreaves_no)} [Where should I look for it? #kind:ask] -> hargreaves_where
+ {not hargreaves_done() and not pq_finale and not lodge_fav_hargreaves_off and pq_ded_l_hargreaves_wants != "" and not pq_ded_l_hargreaves_handed and lodge_fav_hargreaves_no and not lodge_fav_hargreaves_yes} [About that job: I'll do it after all. #kind:help] -> hargreaves_fav_yes
+ {not hargreaves_done() and pq_ded_l_hargreaves_handed and lodge_fav_hargreaves_done and not lodge_fav_hargreaves_tool and not lodge_fav_hargreaves_forfeit} [Did you have something for me? #kind:ask] -> hargreaves_fav_tool
+ {not hargreaves_done() and not hargreaves_mark_heard} [{tc_mark_ded_l_hargreaves: I could tell where your photo was taken, just from the picture.|Raise a clue you found} #kind:show #needs:tc_mark_ded_l_hargreaves #needs_reason:needs_mark] -> hargreaves_mark
+ [I'll let you get back to it. #kind:leave]
    Mei Lin Hargreaves: Bye! If you find the toilets, leave a trail of breadcrumbs. #exit_conversation
    -> hub.topics

// The landed Mythos mail: she was told to expect the question. Same words in every deal.
=== hargreaves_gwen ===
~ hargreaves_gwen_asked = true
Mei Lin Hargreaves: She did. Ask me whatever you like. #grant_fact:lodge_ask_ded_l_hargreaves #set_global:hargreaves_gwen_asked:true
-> hub.topics

// Rapport: honest, and she finds it unsettling. No influence change, nothing closes, no later greeting. Same words in every deal.
=== hargreaves_rapport ===
~ hargreaves_rapport_done = true
// Already private: a call from an unknown number asked after the cat first (ded_l_hargreaves_phone.ink).
{ lodge_hargreaves_going_private:
    Mei Lin Hargreaves: Biscuit's fine. A stranger rang me about the cat earlier, so I've made my page private. #delivery: uneasy
    -> hub.topics
}
Mei Lin Hargreaves: Wait. How do you know my cat's name? #delivery: uneasy
Mei Lin Hargreaves: Oh. Tidings. Anyone can read that, can't they? Good thing it was you. I should make it private. #delivery: uneasy
// Set after the line that says why: her noted post hides from here on.
~ lodge_hargreaves_going_private = true
-> hub.topics

// After the Wi-Fi catch: what she noticed, nothing more. No influence, no grant, no global.
=== hargreaves_noticed ===
~ hargreaves_noticed_said = true
Mei Lin Hargreaves: Mostly! My phone hopped onto the lodge Wi-Fi and made me log in with my portal password first. It felt a bit off.
Mei Lin Hargreaves: I'm changing that password the minute I get home. If it went somewhere odd, that's the end of it.
-> hub.topics

// Where the wanted piece sits (fixed places, not dealt). The same words in every guest's chat.
=== hargreaves_where ===
{
- pq_ded_l_hargreaves_wants == "key_bells":
    Mei Lin Hargreaves: Last I heard, it was in the Great Hall. It's locked away, so you'll want a key or picks.
- pq_ded_l_hargreaves_wants == "key_towns" or pq_ded_l_hargreaves_wants == "int_diving":
    Mei Lin Hargreaves: Last I heard, it was in the foyer. It's locked away with a number lock. Gwen looks after the collection, so ask her.
- pq_ded_l_hargreaves_wants == "int_charts":
    Mei Lin Hargreaves: Last I heard, Gwen had it in the foyer.
- pq_ded_l_hargreaves_wants == "int_songs" or pq_ded_l_hargreaves_wants == "int_finds":
    Mei Lin Hargreaves: Last I heard, it was in the vestry. The vestry door reads fingerprints, so you'll want a print kit, and there's a number lock too.
- pq_ded_l_hargreaves_wants == "int_bottles":
    Mei Lin Hargreaves: Last I heard, it was in the cloakroom. The cloakroom door has a key lock, so you'll want a key or picks.
- pq_ded_l_hargreaves_wants == "int_lighthouses":
    Mei Lin Hargreaves: Last I heard, Siobhan had it in the office. The office door needs a staff card; there's a spare in the key safe, which wants a PIN.
}
-> hub.topics

// The settle lines (the hub's hargreaves_done() branch, and a bark at a body search the player tapped:
// lodge_settle_beaten / lodge_settle_wronged eventMappings). Not tunnels: a bark's lookahead stops at hub.topics.

=== hargreaves_beaten_line ===
Mei Lin Hargreaves: You hurt me. They can't finish the Codex without me. He'll be so angry. #delivery: shaky, bitter
-> hub.topics

=== hargreaves_wronged_line ===
Mei Lin Hargreaves: You hurt me, and I'd done nothing. Stay away from me. #delivery: hurt, shaky
-> hub.topics

=== hargreaves_talk_thesis ===
~ hargreaves_thesis_heard = true
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: Coastal folklore! Sea brides, and things that knock on harbour doors at night. Three years of it.
Mei Lin Hargreaves: My supervisor says I'm too enthusiastic. I say she's not enthusiastic enough.
Mei Lin Hargreaves: Half the restricted shelf is out on loan. Whoever has the volume I want is sitting on it.
-> hub.topics

=== hargreaves_talk_joining ===
~ hargreaves_joining_heard = true
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: The library! They have things the university doesn't. Restricted things. With actual locks.
Mei Lin Hargreaves: Also my cat sits on my keyboard at home, so I come here to type.
-> hub.topics

=== hargreaves_talk_lodge ===
~ hargreaves_lodge_heard = true
~ ded_l_hargreaves_questions += 1
{ not ded_l_hargreaves_cold:
    ~ se_influence(5, "talk")
}
Mei Lin Hargreaves: It's gorgeous. And creepy. I went looking for the loo earlier and ended up somewhere very cold.
Mei Lin Hargreaves: I took a photo. Then I ran. Very scholarly of me. #delivery: embarrassed laugh
-> hub.topics

=== hargreaves_bag ===
~ hargreaves_bag_asked = true
Mei Lin Hargreaves: My tote? Sorry, it's a mess and it's private.
-> hub.topics

// --- Hand-in to a cultist: the reveal (read only after #quest: has landed, L7). ---
// The relic hand-in has already said thank you, and the tote stays (her gift key opens it).
// Favours v4: one line per click, no choices. Line one is the tool (skipped on a replay once given), or the plain
// thanks if Kwame never fetched the notebook.
=== hargreaves_reveal ===
// The gift key and the tool if a close cut the hand-in short (the replay comes here); each once only.
// First, so both land on the speech's first line: a close during a replay can't lose either.
// With no tool due, "You've no idea what this means." opens the speech, and a key still owed lands with it.
{
- not hargreaves_gift_given and not lodge_fav_hargreaves_done:
    ~ hargreaves_gift_given = true
    #give_item:key:lodge_key_hargreaves_tote
    Mei Lin Hargreaves: You've no idea what this means.
    Mei Lin Hargreaves: Oh! Take my tote key. The spare library cabinet key's in there somewhere, under all my notes.
- else:
    -> hargreaves_catch_up ->
    { not lodge_fav_hargreaves_done:
        Mei Lin Hargreaves: You've no idea what this means.
    }
}
{ lodge_fav_hargreaves_done:
    Mei Lin Hargreaves: The sea wanted someone who isn't one of us. And you sent him.
}
-> hargreaves_piece_line ->
Mei Lin Hargreaves: I'm sorry. I didn't want it to be me.
Narrator: She makes for the vestry stairs. #set_global:pq_ded_l_hargreaves_seen:true
-> END

// A reload with the reveal still pending: the quest_reveal mapping opens a chat here.
=== hargreaves_reveal_replay ===
{ pq_ded_l_hargreaves_seen:
    -> END
}
-> hargreaves_reveal

// --- Accusation (engine-driven: the first punch posts accuse). Role-neutral reply. ---
// The first-punch reply is an npc_attacked bark in scenario.json.erb (a chat cannot open on a now-hostile NPC).

// The topic hub. Five choices at most: small talk (one at a time, then the tote), Ask about, the relic (ask, then
// hand in), the story mark, leave. Every knot returns -> hub.topics, which diverts back here.
// The engine takes an #ask_about click and builds the Who, then Topic menu, so this body runs only in route tests.
=== hargreaves_ask_t ===
Mei Lin Hargreaves: Ooh. Who are you curious about?
-> hub.topics

// The relic ask. #quest_ask is a line tag, awaited by the engine, so pq_ded_l_hargreaves_wants and _refused are
// current on the next line. Asked once: a reopen skips the tag and says the same request again.
=== hargreaves_relic_ask ===
{ hargreaves_done(): -> hub }
{ pq_ded_l_hargreaves_wants == "":
    Mei Lin Hargreaves: Oh, would you? Hang on. #quest_ask:ded_l_hargreaves
}
{ pq_ded_l_hargreaves_wants == "" and pq_ded_l_hargreaves_refused != "":
    { pq_ded_l_hargreaves_refused == "request":
        Narrator: That didn't go through. Try again in a moment.
    - else:
        Mei Lin Hargreaves: Actually, nothing comes to mind just now. Try me again in a bit?
    }
    -> hub.topics
}
-> hargreaves_relic_want ->
// No answer from the engine: no offer, and the ask stays on the hub for another go.
{ pq_ded_l_hargreaves_wants == "": -> hub.topics }
-> hargreaves_fav_offer

// One request per interest. Requests are always true, so the same lines serve every deal and both roles.
=== hargreaves_relic_want ===
{
- pq_ded_l_hargreaves_wants == "key_bells":
    Mei Lin Hargreaves: The old chapel bell from the Saltings is here somewhere. I've only ever seen it in a photo!
- pq_ded_l_hargreaves_wants == "key_towns":
    Mei Lin Hargreaves: Is there a hand-drawn map of Old Ravensey in the collection? It isn't online anywhere, and my second chapter needs it.
- pq_ded_l_hargreaves_wants == "int_diving":
    Mei Lin Hargreaves: Apparently the lodge has the faceplate off a brass diving helmet. Could you find it? I need a picture for my slides.
- pq_ded_l_hargreaves_wants == "int_songs":
    Mei Lin Hargreaves: Find me the lodge's concertina? I've got forty sea songs on paper and I've never heard one played.
- pq_ded_l_hargreaves_wants == "int_finds":
    Mei Lin Hargreaves: Somewhere here there's a clay jar handle with a museum tag on it. I want to read that tag.
- pq_ded_l_hargreaves_wants == "int_bottles":
    Mei Lin Hargreaves: Have you seen a ship in a green bottle? It might be with the unclaimed bits. I think it's the one on an old postcard of mine.
- pq_ded_l_hargreaves_wants == "int_lighthouses":
    Mei Lin Hargreaves: Somewhere here there's an album of lighthouse photos. The keepers wrote on the backs, and I'd love to read them.
- pq_ded_l_hargreaves_wants == "int_charts":
    Mei Lin Hargreaves: If you spot the 1801 chart of the bay, grab it for me? My supervisor will be so jealous.
- else:
    Mei Lin Hargreaves: There's something in the collection I'm dying to see, and the name's gone right out of my head. Ask me later?
}
->->

// The hand-in. The questConfirm popup asks before the #quest tag sends; the tag sits on a Narrator line, so the
// branch below reads the server's answer. Gift, then the reveal branch, the same for both roles.
=== hargreaves_relic_give ===
{ hargreaves_done(): -> hub }
{ pq_ded_l_hargreaves_handed:
    Mei Lin Hargreaves: You already did! I'm still taking photos of it.
    -> hub.topics
}
// FIX7: said yes, notebook not fetched yet: say so plainly before anything is handed over. Sticky choices, so
// the same two are there every time the player comes back without it. Same words in every deal.
{ lodge_fav_hargreaves_yes and not lodge_fav_hargreaves_done:
    -> hargreaves_fav_undone
}
-> hargreaves_relic_hand

=== hargreaves_fav_undone ===
{ player_role == "examiner":
    Mei Lin Hargreaves: Kwame hasn't fetched my notebook from the quay steps yet. Ask him, and the brandy's yours.
- else:
    Mei Lin Hargreaves: Kwame hasn't fetched my notebook from the quay steps yet. Ask him, and the PIN cracker's yours.
}
+ [I'll do that first. #kind:say]
    Mei Lin Hargreaves: Okay! I'll be here. #exit_conversation
    -> hub.topics
+ {player_role == "examiner"} [Just take this. Keep the brandy. #kind:show]
    -> hargreaves_relic_hand
+ {player_role != "examiner"} [Just take this. Keep the PIN cracker. #kind:show]
    -> hargreaves_relic_hand

=== hargreaves_relic_hand ===
Narrator: You go to hand it over. #quest:ded_l_hargreaves
{ pq_ded_l_hargreaves_refused != "":
    -> hargreaves_relic_refused
}
// The gift tag sits alone, so it lands with the first line shown and closing early can't lose it.
{ pq_ded_l_hargreaves_handed:
    ~ hargreaves_gift_given = true
    #give_item:key:lodge_key_hargreaves_tote
}
// Handed in with no notebook: the tool is gone for good (a scenario trigger sets this too, after an early close).
{ pq_ded_l_hargreaves_handed and not lodge_fav_hargreaves_done:
    ~ lodge_fav_hargreaves_forfeit = true
    #set_global:lodge_fav_hargreaves_forfeit:true
}
// The tool first, the same for both roles, so closing on the thanks can't lose it (later calls then skip).
{ pq_ded_l_hargreaves_handed:
    -> hargreaves_fav_tool_line ->
}
{
- pq_ded_l_hargreaves_wants == "key_bells":
    Mei Lin Hargreaves: The chapel bell! You're a treasure.
- pq_ded_l_hargreaves_wants == "key_towns":
    Mei Lin Hargreaves: Old Ravensey, on paper! Hold still, I need a photo of every inch.
- pq_ded_l_hargreaves_wants == "int_diving":
    Mei Lin Hargreaves: Look at the little window! Thank you, my slides are saved.
- pq_ded_l_hargreaves_wants == "int_songs":
    Mei Lin Hargreaves: Is it in tune? Don't tell me, I'll find out. Thank you!
- pq_ded_l_hargreaves_wants == "int_finds":
    Mei Lin Hargreaves: Thank you! And the tag's still readable. Brilliant.
- pq_ded_l_hargreaves_wants == "int_bottles":
    Mei Lin Hargreaves: That's the one from my postcard, I knew it! Thank you.
- pq_ded_l_hargreaves_wants == "int_lighthouses":
    Mei Lin Hargreaves: You found it! I'm going to read every single note.
- pq_ded_l_hargreaves_wants == "int_charts":
    Mei Lin Hargreaves: Yes! Wait till my supervisor sees this.
- else:
    Mei Lin Hargreaves: Oh, thank you! That's exactly it.
}
// Her gift: the tote key (giveRequires pq_ded_l_hargreaves_handed), given before the reveal branch.
{ pq_ded_l_hargreaves_handed:
    Mei Lin Hargreaves: Oh! Take my tote key. The spare library cabinet key's in there somewhere, under all my notes.
}
{ pq_ded_l_hargreaves_revealed:
    -> hargreaves_reveal
}
{ pq_ded_l_hargreaves_handed:
    -> hargreaves_innocent
}
-> hub.topics

// Favours v4: the offer, straight after the request. Same words in every deal; the role picks the reward.
=== hargreaves_fav_offer ===
~ hargreaves_fav_heard = true
Mei Lin Hargreaves: Bring me that if you find it. And, um, there's a second thing. I dropped my field notebook on the quay steps, and I'm not going back down there.
Mei Lin Hargreaves: Could you get Kwame to fetch it? He won't go near the water tonight without a good reason.
{ player_role == "examiner":
    Mei Lin Hargreaves: You've got a PIN cracker already, haven't you? Do both, the piece and the notebook, and you can have my brandy.
- else:
    Mei Lin Hargreaves: Do both, the piece and the notebook, and my PIN cracker's yours. My supervisor lent it me and I never worked it out.
}
-> hargreaves_fav_ask

// The risk line, then yes, no or later. Later comes back through the hub's "About your field notebook."
=== hargreaves_fav_ask ===
-> fav_risk_piece(pq_ded_l_hargreaves_wants) ->
-> hargreaves_fav_choices

=== hargreaves_fav_choices ===
* [I'll ask Kwame for you. #kind:help]
    -> hargreaves_fav_yes
* [No, leave Kwame out of it. #kind:say]
    ~ lodge_fav_hargreaves_no = true
    -> fav_row_hargreaves(pq_ded_l_hargreaves_wants) ->
    Mei Lin Hargreaves: No, you're right, forget the notebook. I do still want the piece, though! #set_global:lodge_fav_hargreaves_no:true
+ [Let me think about it. #kind:say]
    Mei Lin Hargreaves: Okay! I'll be in the library. Not on the quay.
- -> hub.topics

// Yes, at the offer or later from the hub after a no (until the piece is handed in).
=== hargreaves_fav_yes ===
~ temp first_fav = not (lodge_fav_menon_yes or lodge_fav_oduya_yes or lodge_fav_quayle_yes or lodge_fav_wrona_yes or lodge_fav_hargreaves_yes)
~ lodge_fav_hargreaves_yes = true
~ lodge_fav_hargreaves_no = false
-> fav_row_hargreaves(pq_ded_l_hargreaves_wants) ->
Mei Lin Hargreaves: Thank you! Sorry. Thank you. #set_global:lodge_fav_hargreaves_yes:true #set_global:lodge_fav_hargreaves_no:false
-> fav_rule_once(first_fav) ->
-> hub.topics

=== hargreaves_fav_back ===
{ not hargreaves_fav_heard: -> hargreaves_fav_offer }
Mei Lin Hargreaves: Oh! Will you ask Kwame about my field notebook, then?
-> hargreaves_fav_choices

// The tool line (A: PIN cracker, B: the Examiner's brandy). Only if Kwame fetched the notebook before the hand-in;
// once only. The give tag and the global sit on the one line, so an early close after it keeps the gift.
=== hargreaves_fav_tool_line ===
{ lodge_fav_hargreaves_done and not lodge_fav_hargreaves_tool and not lodge_fav_hargreaves_forfeit:
    ~ lodge_fav_hargreaves_tool = true
    { player_role == "examiner":
        Mei Lin Hargreaves: Here, the brandy. You'll want it. #give_item:drink_can_brandy:lodge_brandy_hargreaves #set_global:lodge_fav_hargreaves_tool:true
    - else:
        Mei Lin Hargreaves: Here, the PIN cracker. Take it, it's yours. #give_item:pin-cracker:lodge_cracker_hargreaves #set_global:lodge_fav_hargreaves_tool:true
    }
}
->->

// The hub's catch-up after a close on the hand-in's first line: the tote key and the tool, both on the first
// line shown (the key's tag sits alone, as at the hand-in). Once each, no guilt.
=== hargreaves_catch_up ===
{ not hargreaves_gift_given:
    ~ hargreaves_gift_given = true
    #give_item:key:lodge_key_hargreaves_tote
    -> hargreaves_fav_tool_line ->
    Mei Lin Hargreaves: Oh! Take my tote key. The spare library cabinet key's in there somewhere, under all my notes.
- else:
    -> hargreaves_fav_tool_line ->
}
->->

// The hub's come-back for a tool the early close missed (innocent; a cultist's reveal replays instead).
=== hargreaves_fav_tool ===
-> hargreaves_fav_tool_line ->
-> hub.topics

// Innocent hand-in: the tool, then where the piece goes.
=== hargreaves_innocent ===
-> hargreaves_fav_tool_line ->
{ lodge_fav_hargreaves_done:
    Mei Lin Hargreaves: Kwame went down there for me? Tell him to stay inside tonight. Please.
}
Mei Lin Hargreaves: This stays on my knee all night, where nobody can get at it. I feel better already.
-> hub.topics

// The cultist speech's piece line: the same words for every guest (WORDS_V4 0.3).
=== hargreaves_piece_line ===
{ pq_ded_l_hargreaves_wants:
- "key_bells":
    Mei Lin Hargreaves: Someone will ring that bell at the font tonight, and Father Dagon will come up.
- "int_charts":
    Mei Lin Hargreaves: That rock on the chart is Father Dagon, asleep.
- "key_towns":
    Mei Lin Hargreaves: The old street still runs under the sand, right to our door. Father Dagon walks in by it.
- "int_diving":
    Mei Lin Hargreaves: Father Dagon looks up through that window. Tonight he'll see us.
- "int_songs":
    Mei Lin Hargreaves: It keeps every voice on the same note. Father Dagon only answers to that.
- "int_finds":
    Mei Lin Hargreaves: That jar filled Father Dagon's font once. It'll fill it again.
- "int_bottles":
    Mei Lin Hargreaves: While that was sealed, Father Dagon stayed under. We'll open it tonight.
- "int_lighthouses":
    Mei Lin Hargreaves: Those are the keepers' notes on turning Father Dagon back. Nobody will read them now.
}
->->

=== hargreaves_relic_refused ===
{
- pq_ded_l_hargreaves_refused == "item not held":
    Mei Lin Hargreaves: Oh, you haven't got it on you.
    -> hargreaves_relic_want ->
- pq_ded_l_hargreaves_refused == "kept":
    Mei Lin Hargreaves: Okay! Keep it safe for me.
- pq_ded_l_hargreaves_refused == "accused":
    // A fight closes the hand-in for good on the server: say so once, and take the offer away.
    ~ lodge_fav_hargreaves_off = true
    Mei Lin Hargreaves: Not after that fight. Keep it.
- else:
    Narrator: That didn't go through. Try again in a moment.
}
-> hub.topics

// The story mark: where her photo was taken, worked out from the picture. Same lines for both roles; the lesson in plain words.
=== hargreaves_mark ===
~ hargreaves_mark_heard = true
Mei Lin Hargreaves: From one photo? I only posted it because the door looked so creepy.
Mei Lin Hargreaves: Oh. The signs in the background. I'll check what's behind me before I post anything else.
-> hub.topics

=== caught_bag ===
// Caught picking the tote in view: the scenario's lockpick_used_in_view mapping opens this; the scenario's catch trigger takes 20 off ded_l_hargreaves_influence (MCI G), and the band, not the mapping, sets wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ hargreaves_done(): -> hub }
{ not hargreaves_caught:
    Mei Lin Hargreaves: Um, that's my tote! Please don't. There's nothing in it, I mean there's a lot in it, but it's mine! #delivery: flustered
- else:
    Mei Lin Hargreaves: Please stop. I'll have to tell someone if you don't. #delivery: anxious, firm
}
~ hargreaves_caught = true
-> hub.topics

// True when the Cool state can only have come from a catch: a counted catch, no cascade (T805 rules, MCI G).
=== function hargreaves_catch_only()
~ return ded_l_hargreaves_caught_n > hargreaves_thaw_caught_n and not ded_l_hargreaves_cascade_heard

=== function hargreaves_done() ===
// A public act has happened: the quest hand-in revealed them, or they were accused (beaten/wronged).
~ return pq_ded_l_hargreaves_revealed or pq_ded_l_hargreaves_beaten or pq_ded_l_hargreaves_wronged