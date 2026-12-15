// ===========================================
// Mission 6: NPC - Kemal Aydin, Satoshi's minder (executive wing)
// Pass 5 alignment A5 / D1 (m04 guard and Cipher pattern).
// - Sight challenge (los.challengeOnSight -> on_sighted), or spoken to.
// - Cover held: the FCA cover talks him round (minder_passed).
// - Cover strained (A3): somebody rang the FCA. Only a turned Irina's word
//   gets past him; otherwise the player picks the door in his blind window,
//   squares up (he turns hostile) or backs off. A strained cover never locks
//   the player out.
// Round 2 (R2-M3): Satoshi's door is locked and Kemal holds the key. The
// talk-past unlocks it (#unlock_door, fire-and-forget like the guard's, so it
// is re-issued on re-entry until the player has reached Satoshi). A pick he
// sees (lockpick_used_in_view -> on_lockpick_seen) ends the FCA line for this
// visit and leads to the stand-off. minder_challenged (synced) tells the
// credits he turned the player back at least once.
//
// Re-entry (guard file pattern): every resting choice lives in a stitch of
// `start`, so a re-open re-navigates to `start` and plays the opener for the
// current state. Exits print nothing after the exit line.
// ===========================================

// Synced scenario globals
VAR cover_strained = false
VAR irina_recruited = false
VAR irina_ko = false
VAR minder_passed = false
VAR minder_hostile = false
VAR satoshi_confronted = false
VAR minder_challenged = false   // Synced scenario global (round 2, R2-m7)
VAR minder_vouched = false      // Synced scenario global (dialogue C2, D6-63): let in on Volkova's word
VAR minder_walked = false       // Synced scenario global (struggling run A, S1): shown the casualty line, he walked out
VAR found_architects_fund = false // Synced scenario global: the casualty line needs the fund document
VAR console_tripped = false     // S4b: synced scenario global; the custody console alarm. He is hostile on sight.

// Ink-local
VAR minder_met = false
VAR sighted_open = false   // R2-m4: the scene opened on his "The FCA does not come up here."
VAR saw_picks = false      // R2-M3: he caught the picks; the FCA line no longer works (survives a page reload with the other variables; only visit counts reset)
VAR fund_greeting_said = false // S4b: the "visitors tonight, badge on the door log" opener plays once with the fund found

-> start

=== start ===
#speaker:satoshi_minder
// S4b: the custody console alarm reaches him before the player does.
{ console_tripped and not minder_passed and not minder_hostile:
    -> alarm_hostile
}
{ minder_passed:
    { not satoshi_confronted:
        #unlock_door:satoshi_office
    }
    Kemal Aydin: He is expecting you. Go in.
    -> start.passed_choices
}
~ sighted_open = false
// Scenario design R1 (m12): keyed on the synced minder_challenged too, so the
// opener doesn't replay after a page reload; it's set after the check.
{ not minder_met and not minder_challenged:
    ~ minder_met = true
    #speaker:narrator
    Narrator: A broad man in his late fifties, grey at the temples, stands between you and the corner office as if he were part of the wall.
    #speaker:satoshi_minder
    // S4b: once the fund is found he is already at the door and names the badge.
    { found_architects_fund:
        Kemal Aydin: Mr Nakamoto isn't taking visitors tonight. Your badge is on the door log.
    - else:
        Kemal Aydin: Moin. This floor is closed. Who let you up?
    }
- else:
    // S4b: the badge opener plays once even if they met him before the fund.
    { found_architects_fund and not fund_greeting_said:
        Kemal Aydin: Mr Nakamoto isn't taking visitors tonight. Your badge is on the door log.
    - else:
        // Struggling run A (S7): repeat visits vary.
        Kemal Aydin: {&You again. The answer has not changed.|Still here. Still closed.|Again? My answer is the same.}
    }
}
~ minder_met = true
~ minder_challenged = true
// S4b: with the fund found the FCA line is dead, so the real routes (the
// casualty figures, Irina's word, a fight) are the standoff set.
{ found_architects_fund:
    ~ fund_greeting_said = true
    -> start.standoff_choices
- else:
    -> start.challenge
}

= challenge
+ {not found_architects_fund and not cover_strained and not saw_picks} [The FCA. Mr Nakamoto's compliance file has my name on it.]
    -> talked_past
+ {(cover_strained or saw_picks) and irina_recruited and not irina_ko} [Dr Volkova sent me up. Ring her if you like.]
    -> irina_vouches
+ {cover_strained or saw_picks} [The FCA. Routine supervisory visit.]
    -> cover_blown
+ [Wrong floor. I'll go.]
    Kemal Aydin: Yes. You will.
    #exit_conversation
    -> start.challenge

= passed_choices
+ [Thanks.]
    Kemal Aydin: Do not thank me. I only open the door.
    #exit_conversation
    -> start.passed_choices

= standoff_choices
// S4b: with the fund found the FCA line still talks him round (narrowed from the
// dead-option version): the badge on the door log is real, so he steps aside.
// Same gate as the pre-fund challenge: a strained cover or a seen pick still
// closes the FCA line, so the HaX "the FCA line is dead now" pointer stays true
// and a strained cover is still only beaten by Irina's word.
+ {found_architects_fund and not cover_strained and not saw_picks} [The FCA. Mr Nakamoto's compliance file has my name on it.]
    -> talked_past
+ {irina_recruited and not irina_ko} [Dr Volkova sent me up. Ring her if you like.]
    -> irina_vouches
// Struggling run A (S1): a non-combat way past him on every route with the fund
// found, whatever the cover and whatever happened to Irina. Its cost: he walks
// out of the building and isn't detained.
+ {found_architects_fund} [(Show him the casualty line on the fund.)]
    -> casualty_line
+ [Then step aside, or I'll move you.]
    -> goes_hostile
+ [(Back off down the corridor.)]
    Kemal Aydin: Good. Stay down there.
    #exit_conversation
    -> start.challenge

// los.challengeOnSight: he has seen the player in the corridor.
=== on_sighted ===
#speaker:satoshi_minder
{ minder_passed:
    -> start
}
// S4b: the custody console alarm reaches him before the player does.
{ console_tripped and not minder_hostile:
    -> alarm_hostile
}
~ sighted_open = true
// Round 3 (R3-m1): the narration plays on the first meeting only, so a repeat
// sighting is one line and a choice. Scenario design R1 (m12): and not after a
// reload once he has challenged the player.
{ not minder_met and not minder_challenged:
    ~ minder_met = true
    #speaker:narrator
    Narrator: The man by the corner office turns, sees you, and steps squarely into your path.
    #speaker:satoshi_minder
    // S4b: once the fund is found he names the badge instead of the FCA line.
    { found_architects_fund:
        Kemal Aydin: Mr Nakamoto isn't taking visitors tonight. Your badge is on the door log.
    - else:
        Kemal Aydin: The FCA does not come up here.
    }
- else:
    { found_architects_fund and not fund_greeting_said:
        Kemal Aydin: Mr Nakamoto isn't taking visitors tonight. Your badge is on the door log.
    - else:
        Kemal Aydin: {&I told you once. This floor is closed.|Back again. No.|You are persistent. I am more so.}
    }
}
~ minder_met = true
~ minder_challenged = true
{ found_architects_fund:
    ~ fund_greeting_said = true
    -> start.standoff_choices
- else:
    -> start.challenge
}

=== talked_past ===
#speaker:satoshi_minder
~ minder_passed = true
#set_variable:minder_passed=true
// S4b: with the fund found he checks the badge against the door log and steps
// aside, grudging. One line, then the door.
{ found_architects_fund:
    Kemal Aydin: The door log has your name, right enough. Go in. I was never here.
    #unlock_door:satoshi_office
    #exit_conversation
    -> start.passed_choices
}
{ sighted_open:
    Kemal Aydin: It does tonight, then.
- else:
    Kemal Aydin: The FCA. At this hour. Very well.
}
Kemal Aydin: Thirty years I guarded banks for men in good suits. Then I guarded this one for a man in a hood. The paperwork is always the same.
#unlock_door:satoshi_office
Kemal Aydin: There. It is open. I will be outside the door.
#exit_conversation
-> start.passed_choices

=== irina_vouches ===
#speaker:narrator
Narrator: He holds your eye while he dials. A short exchange, then a longer silence on the other end.
#speaker:satoshi_minder
~ minder_passed = true
#set_variable:minder_passed=true
~ minder_vouched = true
#set_variable:minder_vouched=true
Kemal Aydin: She says you are expected. She has never once lied to me, so.
#unlock_door:satoshi_office
Kemal Aydin: Na gut. Go in.
#exit_conversation
-> start.passed_choices

=== cover_blown ===
#speaker:satoshi_minder
{ saw_picks and not cover_strained:
    Kemal Aydin: The FCA does not carry picks.
- else:
    Kemal Aydin: Mr Nakamoto's phone has been ringing about you. The FCA has no file on you.
}
Kemal Aydin: I guarded banks that stole politely. He at least says what he is.
Kemal Aydin: So. Who are you really?
-> start.standoff_choices

=== casualty_line ===
#speaker:narrator
Narrator: You hold the allocation up where he can read it. He reads the per-cell lines, then the last one, twice.
#speaker:satoshi_minder
Kemal Aydin: Three hundred and fifty to six hundred.
Kemal Aydin: Thirty years I stood between people and their money. Never between them and a grave.
#unlock_door:satoshi_office
~ minder_walked = true
#set_variable:minder_walked=true
Kemal Aydin: The door is open. I am going home. Do not look for me tonight.
#exit_conversation
-> start.challenge

=== goes_hostile ===
#speaker:narrator
Narrator: Kemal takes off his watch and pockets it.
#speaker:satoshi_minder
Kemal Aydin: Then come and move me.
#hostile:satoshi_minder
#exit_conversation
-> start.challenge

// lockpick_used_in_view on Satoshi's door (round 2, R2-M3). Repeatable; the
// mapping skips it while he is hostile or down.
=== on_lockpick_seen ===
#speaker:satoshi_minder
{ minder_passed:
    { not satoshi_confronted:
        #unlock_door:satoshi_office
    }
    Kemal Aydin: It is open. Put those away.
    #exit_conversation
    -> start.passed_choices
}
~ saw_picks = true
#set_variable:minder_challenged=true
#speaker:narrator
Narrator: A hand the size of a shovel closes over yours before the second pin sets.
#speaker:satoshi_minder
Kemal Aydin: No.
-> cover_blown

// S4b: console_tripped. The custody alarm turned him before the player arrived.
=== alarm_hostile ===
#speaker:narrator
Narrator: Kemal has his jacket off before you reach him. The console alarm got here first.
#speaker:satoshi_minder
Kemal Aydin: You tripped the floor. We are past talking.
#hostile:satoshi_minder
#exit_conversation
-> start.challenge

