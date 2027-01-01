// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §5.1, §6.3).
// Siobhan Doyle, secretary, in her office. Staff: truthful, never a suspect, and she answers no clue questions. Her post is
// the closed office, so DL8 does not count her (n15). MCI F3: she has influence. Her one small-talk topic pays +5.
// She grants nothing else and gives no code (the key-safe code is only on her desk line, after the
// pretext, L3s). Cool and Cold come from the badge push; Burned: clam-up, one cascade to Gwen Pryce
// (and she hears from Gwen). Recovery is physical (she picks up a dropped item of hers). ded_l_secretary_wary is the Cool band
// (set by the band on crossing -20, never by a mapping); a Cool thaw clears it.
// Resting point: hub.topics.
EXTERNAL se_influence(delta, reason)
VAR tide_deep_clear = false // Synced scenario global (tide slice 5: the Deep One is gone)
VAR siobhan_tide_said = false // NPC-local, saved with their variables: the after-the-scare line was said
VAR ded_l_secretary_wary = false
VAR ded_l_secretary_influence = 0 // Synced scenario global (MCI: the one influence number; se_influence moves it)
VAR ded_l_secretary_caught_n = 0 // Synced scenario global (counted catches, 0..2: the catch-only greeting needs one)
VAR ded_l_secretary_cold = false // Synced scenario global (the Cold band; stays true while Burned)
VAR ded_l_secretary_burned = false // Synced scenario global
VAR ded_l_secretary_recovered = false // Synced scenario global
VAR ded_l_secretary_cascade_heard = false // Synced scenario global
VAR siobhan_push_owed = false
VAR lodge_push_secretary_trick = 0 // Synced scenario global (push roll for the badge clone)
VAR lodge_door_log_done = false // Synced scenario global (the door log has been opened, by either route)
VAR lodge_card_copier_held = false // Synced scenario global (true from the start kit; an older game without it never offers the copy)
VAR lodge_siobhan_push_owed = false // Synced scenario global (a granted push whose -10 is charged once the copy is saved; survives a reload)
VAR lodge_door_log_tried = false // Synced scenario global (a trigger sets it when the player taps the office door log)
VAR lodge_siobhan_clone_done = false // Synced scenario global (the copy was saved, or the try failed)
VAR siobhan_trick_done = false // Synced scenario global (a failed badge try; not a catch)
VAR siobhan_night_heard = false // NPC-local, saved: the badge hook line was heard
VAR siobhan_reuse_heard = false // NPC-local, saved: the password-reuse line was heard
VAR siobhan_clone_shown = false // NPC-local: reset at hub entry, set once the copier was offered
VAR siobhan_push_new = 0
VAR lodge_nar_cool = false // Synced scenario global (narrator once-flags: each shown once per evening, whoever triggers it)
VAR lodge_nar_catch = false // Synced scenario global
VAR lodge_nar_cold = false // Synced scenario global
VAR lodge_nar_burned = false // Synced scenario global
VAR lodge_nar_cascade = false // Synced scenario global
VAR lodge_nar_thaw = false // Synced scenario global
VAR lodge_nar_push_ok = false // Synced scenario global
VAR lodge_nar_hs_struck = false // Synced scenario global (narrator once-flag)
VAR ded_hs_struck = false // Synced scenario global (the casebook has marked a hearsay entry wrong; the engine sets it)
VAR siobhan_cool_noted = false
VAR siobhan_burned_noted = false
VAR siobhan_cold_noted = false
VAR siobhan_cascade_noted = false
VAR siobhan_thaw_noted = false
VAR siobhan_thaw_caught_n = 0 // Catches already counted when the thaw was noted (the bag line needs a newer one)
VAR siobhan_went_cold = false // This conversation only: a push just took her to Cold, before the global has synced back
VAR siobhan_met = false
VAR siobhan_tide_noted = false
VAR siobhan_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
VAR doom_threshold_stirs = false // Synced scenario global (c3r1 J1)
VAR lodge_desk_code_given = false // Synced scenario global: set on the desk line when the key-safe code is given (m7)
VAR lodge_reset_burned = false // Synced scenario global: set on the desk line when a password-reset call gets an answer wrong
VAR siobhan_noticed_said = false // NPC-local, saved: her after-the-badge-copy line was said (once)

// After her badge was copied: what she noticed, once, on a LATER talk (siobhan_clone_shown is true for the rest
// of the chat the copy was made in). Takes the small-talk slot. Same words in every deal.
=== function siobhan_noticed_due() ===
~ return lodge_siobhan_clone_done and not siobhan_trick_done and not siobhan_clone_shown and not siobhan_noticed_said and not ded_l_secretary_cold and not siobhan_went_cold

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ siobhan_met: -> hub }
{ lodge_desk_code_given:
    Siobhan Doyle: Saltgate's engineer, are you? I hope the loop test went well.
}
Siobhan Doyle: Secretary's office. If you're after the loo, ask Gwen. She's usually in the foyer.
// A first meeting that follows a cascade goes straight to the greeting; otherwise straight to the topics.
~ siobhan_met = true
// A first meeting after the scare: the after-the-scare line lapses (R1 m4)
{ tide_deep_clear:
    ~ siobhan_tide_said = true
}
{ ded_l_secretary_cascade_heard and not siobhan_cascade_noted and not ded_l_secretary_burned:
    -> hub
}
-> hub.topics

=== hub ===
~ siobhan_clone_shown = false
{ lodge_siobhan_push_owed:
    { lodge_siobhan_clone_done:
        -> siobhan_trick_charge ->
    - else:
        // A reload before the copy was saved: no copy, no charge, and no stale debt for a later clone.
        ~ lodge_siobhan_push_owed = false
    }
}
{ ded_hs_struck and not lodge_nar_hs_struck:
    ~ lodge_nar_hs_struck = true
    Narrator: What you'd been told didn't match what you'd found. Someone had been wrong, or lying.
}
~ siobhan_went_cold = false
~ siobhan_push_owed = false
// Tide slice 5: said once, after the Deep One is gone (tide_deep_clear). The same line in every deal.
{ tide_deep_clear and not siobhan_tide_said and not ded_l_secretary_burned:
    ~ siobhan_tide_said = true
    Siobhan Doyle: That thing in the foyer gave me a real fright. I stayed at my desk until it had gone.
}
{
- ded_l_secretary_burned:
    { not siobhan_burned_noted:
        ~ siobhan_burned_noted = true
        { not lodge_nar_burned:
            ~ lodge_nar_burned = true
            Narrator: They would tell you nothing more tonight, and their friends would hear why.
        }
    }
    Siobhan Doyle: I've nothing more to say to you tonight. Please go. #delivery: flat, final
- ded_l_secretary_cascade_heard and not siobhan_cascade_noted:
    ~ siobhan_cascade_noted = true
    { not lodge_nar_cascade:
        ~ lodge_nar_cascade = true
        Narrator: Word had got round. Their friends were cooler with you now.
    }
    Siobhan Doyle: Gwen told me about you. I'll keep this quick. #delivery: guarded
- ded_l_secretary_cold:
    { not siobhan_cold_noted:
        ~ siobhan_cold_noted = true
        { not lodge_nar_cold:
            ~ lodge_nar_cold = true
            Narrator: They had stopped helping you. Whatever else they knew, you would have to find another way.
        }
    }
    Siobhan Doyle: That's all I can say tonight. Sorry. #delivery: quiet, closed
- ded_l_secretary_recovered and not siobhan_thaw_noted:
    ~ siobhan_thaw_noted = true
    ~ siobhan_thaw_caught_n = ded_l_secretary_caught_n
    { not lodge_nar_thaw:
        ~ lodge_nar_thaw = true
        Narrator: A small kindness. They warmed to you a little.
    }
    Siobhan Doyle: You found it! Thank you, I'd given up on that.
    Siobhan Doyle: I was sharp with you earlier. Sorry. #delivery: sheepish
- ded_l_secretary_wary and ded_l_secretary_influence < -10:
    { not siobhan_cool_noted:
        ~ siobhan_cool_noted = true
        { not lodge_nar_cool and ded_l_secretary_influence <= -20 and not secretary_catch_only():
            ~ lodge_nar_cool = true
            Narrator: You'd pushed too hard. They were cooler with you now, and would stop helping if you pushed again.
        }
        { not lodge_nar_catch and ded_l_secretary_influence <= -20 and secretary_catch_only():
            ~ lodge_nar_catch = true
            Narrator: You'd been seen at their things. They were cooler with you now, and would stop helping if you were caught again.
        }
        Siobhan Doyle: I'd rather you gave my desk a bit of room tonight. #delivery: wary, polite
    - else:
        { not secretary_catch_only():
            Siobhan Doyle: You again. Could this be quick, please? #delivery: wary, polite
        - else:
            Siobhan Doyle: You've a habit of turning up where you shouldn't. Make it quick. #delivery: brisk, suspicious
        }
    }
- else:
    {
    - lodge_vestry_print == "lodge_print_c" and not siobhan_print_noted:
        ~ siobhan_print_noted = true
        Siobhan Doyle: The vestry log says I went in just now. I never set foot in it. Ravi's reader, I suppose.
    - doom_threshold_stirs and not siobhan_tide_noted:
        ~ siobhan_tide_noted = true
        Siobhan Doyle: The cellar's damp, the phones are crackling, and Ravi says it's fine. Still a normal Members' Night, apparently.
    - else:
        Siobhan Doyle: {&Back again? Go on, I've a minute.|You again. Quickly, now.|Yes? The minutes are piling up.}
    }
}
-> topics

= topics
* {siobhan_noticed_due()} [Getting through the minutes all right? #kind:ask] -> siobhan_noticed
* {not siobhan_night_heard and not ded_l_secretary_cold and not siobhan_went_cold and not siobhan_noticed_due()} [Busy night for the office? #kind:ask] -> siobhan_talk_night
+ {lodge_door_log_tried and not lodge_door_log_done and lodge_card_copier_held and siobhan_night_heard and not lodge_siobhan_clone_done and not siobhan_clone_shown and not ded_l_secretary_cold and not siobhan_went_cold} [The office reader says my card isn't enrolled. Could I borrow yours for a second? #kind:trick] -> siobhan_trick
* {not siobhan_reuse_heard and not ded_l_secretary_cold and not siobhan_went_cold and not siobhan_noticed_due()} [Do people here reuse passwords? #kind:ask] -> siobhan_reuse
+ [Can you reset someone's password? #kind:ask] -> siobhan_reset
+ [Where is the door controller? #kind:ask] -> siobhan_doorctl
+ [I'll let you get back to it. #kind:leave] -> siobhan_leave

=== siobhan_talk_night ===
~ siobhan_night_heard = true
{ not ded_l_secretary_cold and not siobhan_went_cold:
    ~ se_influence(5, "talk")
}
Siobhan Doyle: One door system, and a volunteer who installed it himself.
Siobhan Doyle: Gwen's doing the raffle, and the forum password hasn't changed since dial-up. It's a normal Members' Night.
Siobhan Doyle: My badge stays on its lanyard all night. It's what opens the door log in the office.
-> hub.topics

// After the badge copy: what she noticed, nothing more. No influence, no grant, no global. Voiced: needs TTS.
=== siobhan_noticed ===
~ siobhan_noticed_said = true
Siobhan Doyle: Getting there. I was reading on my break that door cards like mine can be copied in a second, just by holding something close to them.
Siobhan Doyle: So mine's going in a shielded sleeve, and I'm done handing it across the desk for anyone's reader.
-> hub.topics

=== siobhan_reuse ===
~ siobhan_reuse_heard = true
Siobhan Doyle: Most of them use the same password for everything here. Portal, forum, the lot.
-> hub.topics

=== siobhan_trick ===
// Signature trick: copy her badge with the card copier. Priced at +5 influence; below it is a push (Not yet / Try anyway).
~ lodge_siobhan_push_owed = false
{ ded_l_secretary_influence < 5: -> siobhan_trick_price }
-> siobhan_trick_grant

=== siobhan_trick_price ===
Siobhan Doyle: I don't lend my badge to people I've only just met. #delivery: wary
+ [Not yet. #kind:say] -> hub.topics
+ [Try anyway (risk: refused for the night, and trust drops). #kind:trick] -> siobhan_trick_push

=== siobhan_trick_push ===
{ lodge_push_secretary_trick <= push_odds(5 - ded_l_secretary_influence): -> siobhan_trick_push_ok }
~ siobhan_trick_done = true
~ lodge_siobhan_clone_done = true
~ temp before = ded_l_secretary_influence
~ se_influence(-20, "push_failed")
Siobhan Doyle: I'd rather keep that on me. #set_global:siobhan_trick_done:true #set_global:lodge_siobhan_clone_done:true #delivery: firm, upset
Narrator: She clips the badge inside her cardigan.
-> siobhan_stage_after(before - 20) ->
-> hub.topics

=== siobhan_trick_push_ok ===
~ lodge_siobhan_push_owed = true
Siobhan Doyle: All right. Just this once. #delivery: reluctant
-> siobhan_trick_grant

=== siobhan_trick_grant ===
~ siobhan_clone_shown = true
Siobhan Doyle: Same reader, same cards. Be quick. #delivery: reluctant
Narrator: She holds the badge out on its lanyard. You bring the copier close. #clone_keycard:lodge_secretary_card
Narrator: She lets the badge drop back on its lanyard.
-> siobhan_trick_after

=== siobhan_trick_after ===
// The card_cloned trigger sets lodge_siobhan_clone_done before the chat resumes. A cancelled read leaves it false.
{ lodge_siobhan_clone_done:
    { lodge_siobhan_push_owed:
        -> siobhan_trick_charge ->
    }
    -> siobhan_push_close
}
~ siobhan_clone_shown = false
~ lodge_siobhan_push_owed = false
Siobhan Doyle: Changed your mind? Ask again if you like. #delivery: dry
-> hub.topics

=== siobhan_trick_charge ===
// The -10 for a granted push, charged once and only for a saved copy. The owed flag is a synced global, so a reload
// between the save and the chat resuming cannot skip it (the hub charges it on the next entry).
~ lodge_siobhan_push_owed = false
~ temp before = ded_l_secretary_influence
~ se_influence(-10, "push_granted")
~ siobhan_push_new = before - 10
~ siobhan_push_owed = true
->->

// What a push changed: one narrator beat per stage, once per evening. `new` is the influence it left, worked out
// from the value held before se_influence ran (MCI F1 B1).
=== siobhan_push_close ===
// After a granted push has given its information: the cost note and stage beat, once per evening.
{ siobhan_push_owed:
    ~ siobhan_push_owed = false
    -> siobhan_push_ok_note(siobhan_push_new) ->
}
-> hub.topics

=== siobhan_push_ok_note(new) ===
{ not lodge_nar_push_ok:
    ~ lodge_nar_push_ok = true
    Narrator: It worked, but it cost you some goodwill.
}
-> siobhan_stage_after(new) ->
->->

=== siobhan_stage_after(new) ===
{
- new <= -40:
    ~ siobhan_went_cold = true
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

=== siobhan_reset ===
{ lodge_reset_burned:
    Siobhan Doyle: Someone rang as Professor Quayle and got her details wrong. I've noted it, and nothing gets reset tonight.
- else:
    Siobhan Doyle: I can only reset it for the account holder. They'll have to ring me on the desk line.
}
-> hub.topics

=== siobhan_doorctl ===
Siobhan Doyle: It's under my desk. It only knows cards enrolled at the hall reader.
-> hub.topics

=== siobhan_leave ===
Siobhan Doyle: Close the door on your way out. The reader logs it either way. #exit_conversation
-> hub.topics

=== function push_odds(gap) ===
// Odds (percent) by the gap between influence and the request's price: 5 or less 75, 6 to 15 50, more than 15 25.
{
- gap <= 5: ~ return 75
- gap <= 15: ~ return 50
- else: ~ return 25
}

// True when the Cool state can only have come from a catch: a counted catch, no failed push, no cascade (T805 rules, MCI G).
=== function secretary_catch_only()
~ return ded_l_secretary_caught_n > siobhan_thaw_caught_n and not (siobhan_trick_done or ded_l_secretary_cascade_heard)
