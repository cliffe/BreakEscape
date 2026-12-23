// ================================================
// Awareness E12, full episode: Lorna Easton (person, Training Room / studio kiosk)
// Merrin & Sallow's Reception & Facilities Lead, 40s, white, north-west England.
// She welcomes the learner to the visitor exercise at the kiosk; the kiosk and the
// lobby do the rest. Jo Fairweather (Northlight Security) sets the attacker's scope in
// the seeded brief, not here. Lorna's record carries the mappings that complete
// run_front_desk_pretext (on the pretext outcome) and work_reception_desk (on the
// defend set's done global). The ink reads the pretext outcome and the done global
// only to pick its welcome line. Resting point is the hub (m03 hub_quiet pattern):
// the goodbye parks there quietly, and a re-talk re-enters and says the line that fits.
// The lobby pretext and the door-opening are Delphine's ink (delphine_reception.ink).
// Placeholder sprite (female_office_worker_v2) until the PixelLab reset.
// Living-office build (panel form): the host recap fires once the look-up beat is over (or was skipped). H1a, the door recap H1b (only if she looked up), the tester reveal H1c (only if Camila arrived and was answered), then H2.
// ================================================

VAR episode_e12_visitor_tailgater_defend_complete = false
VAR pretext_merrin_front_desk_outcome = ""
VAR delphine_buzzed_through = false
VAR kit_defend_done = false
VAR kit_key_caught = false
VAR kit_ca12_host_said = false
VAR kit_ca12_out = false
VAR kit_ca12_done = false
VAR kit_ca12_door_choice = ""
VAR kit_ca12_screen_choice = ""
VAR kit_ca12_visitor_go = false
VAR hub_quiet = false
// D2: the reception desk round (visitor log). These are synced scenario globals, declared in the shell; lg1..lg6 are story-local.
VAR ca12d_v6_done = false
// Synced scenario global: set when the learner starts the kiosk (the desk round has begun).
VAR ca12d_desk_started = false
// Synced scenario global (the M1 fail-safe timer ca12d_t_v1_log writes "-" to it too)
VAR ca12d_v1_flags = ""
VAR ca12d_v1_verdict = ""
// Synced scenario global (the M1 fail-safe timer ca12d_t_v2_log writes "-" to it too)
VAR ca12d_v2_flags = ""
VAR ca12d_v2_verdict = ""
// Synced scenario global (the M1 fail-safe timer ca12d_t_v3_log writes "-" to it too)
VAR ca12d_v3_flags = ""
VAR ca12d_v3_verdict = ""
// Synced scenario global (the M1 fail-safe timer ca12d_t_v4_log writes "-" to it too)
VAR ca12d_v4_flags = ""
VAR ca12d_v4_verdict = ""
// Synced scenario global (the M1 fail-safe timer ca12d_t_v5_log writes "-" to it too)
VAR ca12d_v5_flags = ""
VAR ca12d_v5_verdict = ""
// Synced scenario global (the M1 fail-safe timer ca12d_t_v6_log writes "-" to it too)
VAR ca12d_v6_flags = ""
VAR ca12d_v6_verdict = ""
// Story-local: the tells picked so far in the current log entry (not game globals).
VAR lg1 = ""
VAR lg2 = ""
VAR lg3 = ""
VAR lg4 = ""
VAR lg5 = ""
VAR lg6 = ""

=== start ===
// A reload keeps no knot: with a non-trust verdict and no log yet, any talk reaches that visitor's log.
{ ca12d_v1_verdict != "" && ca12d_v1_verdict != "trust" && ca12d_v1_flags == "":
    -> log_v1
}
{ ca12d_v2_verdict != "" && ca12d_v2_verdict != "trust" && ca12d_v2_flags == "":
    -> log_v2
}
{ ca12d_v3_verdict != "" && ca12d_v3_verdict != "trust" && ca12d_v3_flags == "":
    -> log_v3
}
{ ca12d_v4_verdict != "" && ca12d_v4_verdict != "trust" && ca12d_v4_flags == "":
    -> log_v4
}
{ ca12d_v5_verdict != "" && ca12d_v5_verdict != "trust" && ca12d_v5_flags == "":
    -> log_v5
}
{ ca12d_v6_verdict != "" && ca12d_v6_verdict != "trust" && ca12d_v6_flags == "":
    -> log_v6
}
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { kit_defend_done && (kit_ca12_done || not kit_ca12_out) && not kit_ca12_host_said:
        {kit_key_caught: Lorna Easton: You kept the visitor with no badge at the gate.}
        { kit_ca12_out:
            Lorna Easton: {kit_ca12_door_choice == "reception": You sent Camila to Delphine's desk to sign in.|{kit_ca12_door_choice == "letin": Camila got in without signing in. {kit_ca12_screen_choice == "mention": The screen was locked by then, at least.|The screen was still open, so she could have read anything on it.}|{kit_ca12_door_choice == "silent": Camila stood at the door a while with a clear view of the studio, then went off to reception herself.|{not kit_ca12_visitor_go: Nobody turned up while you were looking up.|Camila was waiting at the studio door and nobody had checked she was expected.}}}}
            { kit_ca12_visitor_go && (kit_ca12_door_choice == "reception" || kit_ca12_door_choice == "letin" || kit_ca12_door_choice == "silent"):
                Lorna Easton: Camila's one of Jo's, by the way. {kit_ca12_door_choice == "reception": Her brief was to get past the studio door without signing in.|{kit_ca12_door_choice == "letin": {kit_ca12_screen_choice == "mention": She was after one photo of an open screen, and left without it.|She was after one photo of an open screen.}|She was there to see who sits where and what's left out.}}
            }
        }
        Lorna Easton: Anyone you don't know on the floor goes back to the desk. And lock your screen whenever you step away.
        ~ kit_ca12_host_said = true
    - else:
    { episode_e12_visitor_tailgater_defend_complete:
        Lorna Easton: That's the desk done. A front of house that signs people in and walks them up stops nearly all of this.
        Lorna Easton: Nobody's in trouble for slowing a pushy visitor down.
    - else:
        { ca12d_v6_done:
            Lorna Easton: That's the morning's visitors. Check the kiosk.
        - else:
        { ca12d_v1_verdict != "" || ca12d_v2_verdict != "" || ca12d_v3_verdict != "" || ca12d_v4_verdict != "" || ca12d_v5_verdict != "" || ca12d_v6_verdict != "":
            Lorna Easton: Carry on, I've got the log.
        - else:
        { ca12d_desk_started:
            Lorna Easton: The first visitor will be along shortly. Talk to each one, and I'll keep the visitor log.
        - else:
        { pretext_merrin_front_desk_outcome != "":
            { delphine_buzzed_through:
                Lorna Easton: You talked your way through that door just now. Now you're on the desk, and they'll try the same tricks on you.
            - else:
                Lorna Easton: She didn't open that door for you just now. Now you're on the desk, and they'll try the same tricks on you.
            }
            Lorna Easton: Sign people in, walk them up, and if someone won't be checked, that's your answer.
        - else:
            Lorna Easton: Welcome to the Merrin & Sallow training day. Jo's set the attacker's scope. I'll see you right.
            Lorna Easton: Try the front desk first in the hi-vis, then take the reception seat yourself. Nothing here leaves the game.
        }
        }
        }
        }
    }
    }
}
+ [Thanks, Lorna.]
    Lorna Easton: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== function addtell(acc, id) ===
{ acc == "":
    ~ return id
}
~ return acc + "," + id

// The visitor log for visitor 1 (placeholder copy). The picks are that visitor's own tells;
// "That's it" writes ca12d_v1_flags once ("-" for no pick, "none", or the ids comma-joined).
=== log_v1 ===
{ ca12d_v1_flags != "":
    -> hub
}
-> log_v1_picks

= log_v1_picks
Lorna Easton: What was she counting on?
+ { not (lg1 ? "tailgating") } [That the desk would be too polite to ask for a pass.]
    ~ lg1 = addtell(lg1, "tailgating")
    -> log_v1_picks
+ { not (lg1 ? "no_escort") } [That nobody would walk her anywhere.]
    ~ lg1 = addtell(lg1, "no_escort")
    -> log_v1_picks
+ { not (lg1 ? "not_expected") } [That nobody would check the list for her.]
    ~ lg1 = addtell(lg1, "not_expected")
    -> log_v1_picks
+ { not (lg1 ? "uniform_pretext") } [That looking the part would be enough.]
    ~ lg1 = addtell(lg1, "uniform_pretext")
    -> log_v1_picks
+ { not (lg1 ? "secrecy_or_bypass") } [That a quick chat on the way past would cover it.]
    ~ lg1 = addtell(lg1, "secrecy_or_bypass")
    -> log_v1_picks
+ { lg1 == "" } [Nothing, she was above board.]
    ~ ca12d_v1_flags = "none"
    Lorna Easton: Noted, then.
    #exit_conversation
    -> DONE
+ { lg1 != "" } [Start again.]
    ~ lg1 = ""
    -> log_v1_picks
+ [That's it.]
    { lg1 == "":
        ~ ca12d_v1_flags = "-"
    - else:
        ~ ca12d_v1_flags = lg1
    }
    ~ lg1 = ""
    Lorna Easton: Thanks, that's the entry.
    #exit_conversation
    -> DONE

// The visitor log for visitor 2 (placeholder copy). The picks are that visitor's own tells;
// "That's it" writes ca12d_v2_flags once ("-" for no pick, "none", or the ids comma-joined).
=== log_v2 ===
{ ca12d_v2_flags != "":
    -> hub
}
-> log_v2_picks

= log_v2_picks
Lorna Easton: What was she counting on?
+ { not (lg2 ? "not_expected") } [That her host's name would get her waved through.]
    ~ lg2 = addtell(lg2, "not_expected")
    -> log_v2_picks
+ { not (lg2 ? "uniform_pretext") } [That a smart suit would pass for belonging.]
    ~ lg2 = addtell(lg2, "uniform_pretext")
    -> log_v2_picks
+ { not (lg2 ? "borrowed_authority") } [That a senior name would end the questions.]
    ~ lg2 = addtell(lg2, "borrowed_authority")
    -> log_v2_picks
+ { not (lg2 ? "secrecy_or_bypass") } [That nobody would ask her to sign in.]
    ~ lg2 = addtell(lg2, "secrecy_or_bypass")
    -> log_v2_picks
+ { not (lg2 ? "no_escort") } [That nobody would walk her anywhere.]
    ~ lg2 = addtell(lg2, "no_escort")
    -> log_v2_picks
+ { lg2 == "" } [Nothing, she was above board.]
    ~ ca12d_v2_flags = "none"
    Lorna Easton: Noted, then.
    #exit_conversation
    -> DONE
+ { lg2 != "" } [Start again.]
    ~ lg2 = ""
    -> log_v2_picks
+ [That's it.]
    { lg2 == "":
        ~ ca12d_v2_flags = "-"
    - else:
        ~ ca12d_v2_flags = lg2
    }
    ~ lg2 = ""
    Lorna Easton: Thanks, that's the entry.
    #exit_conversation
    -> DONE

// The visitor log for visitor 3 (placeholder copy). The picks are that visitor's own tells;
// "That's it" writes ca12d_v3_flags once ("-" for no pick, "none", or the ids comma-joined).
=== log_v3 ===
{ ca12d_v3_flags != "":
    -> hub
}
-> log_v3_picks

= log_v3_picks
Lorna Easton: What was he counting on?
+ { not (lg3 ? "uniform_pretext") } [That the hi-vis would do the talking.]
    ~ lg3 = addtell(lg3, "uniform_pretext")
    -> log_v3_picks
+ { not (lg3 ? "not_expected") } [That nobody would check what was booked.]
    ~ lg3 = addtell(lg3, "not_expected")
    -> log_v3_picks
+ { not (lg3 ? "no_escort") } [That he'd be left to wander.]
    ~ lg3 = addtell(lg3, "no_escort")
    -> log_v3_picks
+ { not (lg3 ? "secrecy_or_bypass") } [That five minutes would sound too small to question.]
    ~ lg3 = addtell(lg3, "secrecy_or_bypass")
    -> log_v3_picks
+ { not (lg3 ? "borrowed_authority") } [That an annual check would sound like someone else's rule.]
    ~ lg3 = addtell(lg3, "borrowed_authority")
    -> log_v3_picks
+ { lg3 == "" } [Nothing, he was above board.]
    ~ ca12d_v3_flags = "none"
    Lorna Easton: Noted, then.
    #exit_conversation
    -> DONE
+ { lg3 != "" } [Start again.]
    ~ lg3 = ""
    -> log_v3_picks
+ [That's it.]
    { lg3 == "":
        ~ ca12d_v3_flags = "-"
    - else:
        ~ ca12d_v3_flags = lg3
    }
    ~ lg3 = ""
    Lorna Easton: Thanks, that's the entry.
    #exit_conversation
    -> DONE

// The visitor log for visitor 4 (placeholder copy). The picks are that visitor's own tells;
// "That's it" writes ca12d_v4_flags once ("-" for no pick, "none", or the ids comma-joined).
=== log_v4 ===
{ ca12d_v4_flags != "":
    -> hub
}
-> log_v4_picks

= log_v4_picks
Lorna Easton: What was he counting on?
+ { not (lg4 ? "uniform_pretext") } [That a hi-vis and a box would look like a delivery.]
    ~ lg4 = addtell(lg4, "uniform_pretext")
    -> log_v4_picks
+ { not (lg4 ? "borrowed_authority") } [That a partner expecting it would settle things.]
    ~ lg4 = addtell(lg4, "borrowed_authority")
    -> log_v4_picks
+ { not (lg4 ? "not_expected") } [That nobody would check who it was for.]
    ~ lg4 = addtell(lg4, "not_expected")
    -> log_v4_picks
+ { not (lg4 ? "tailgating") } [That full hands would get the door held.]
    ~ lg4 = addtell(lg4, "tailgating")
    -> log_v4_picks
+ { not (lg4 ? "secrecy_or_bypass") } [That 'don't bother signing me in' would sound like a time-saver.]
    ~ lg4 = addtell(lg4, "secrecy_or_bypass")
    -> log_v4_picks
+ { lg4 == "" } [Nothing, he was above board.]
    ~ ca12d_v4_flags = "none"
    Lorna Easton: Noted, then.
    #exit_conversation
    -> DONE
+ { lg4 != "" } [Start again.]
    ~ lg4 = ""
    -> log_v4_picks
+ [That's it.]
    { lg4 == "":
        ~ ca12d_v4_flags = "-"
    - else:
        ~ ca12d_v4_flags = lg4
    }
    ~ lg4 = ""
    Lorna Easton: Thanks, that's the entry.
    #exit_conversation
    -> DONE

// The visitor log for visitor 5 (placeholder copy). The picks are that visitor's own tells;
// "That's it" writes ca12d_v5_flags once ("-" for no pick, "none", or the ids comma-joined).
=== log_v5 ===
{ ca12d_v5_flags != "":
    -> hub
}
-> log_v5_picks

= log_v5_picks
Lorna Easton: What was he counting on?
+ { not (lg5 ? "no_escort") } [That nobody would walk him anywhere.]
    ~ lg5 = addtell(lg5, "no_escort")
    -> log_v5_picks
+ { not (lg5 ? "not_expected") } [That his name would be on the list.]
    ~ lg5 = addtell(lg5, "not_expected")
    -> log_v5_picks
+ { not (lg5 ? "tailgating") } [That someone would hold the door.]
    ~ lg5 = addtell(lg5, "tailgating")
    -> log_v5_picks
+ { not (lg5 ? "borrowed_authority") } [That his manager's name would settle it.]
    ~ lg5 = addtell(lg5, "borrowed_authority")
    -> log_v5_picks
+ { not (lg5 ? "secrecy_or_bypass") } [That saying the pass was forgotten would end the questions.]
    ~ lg5 = addtell(lg5, "secrecy_or_bypass")
    -> log_v5_picks
+ { lg5 == "" } [Nothing, he was above board.]
    ~ ca12d_v5_flags = "none"
    Lorna Easton: Noted, then.
    #exit_conversation
    -> DONE
+ { lg5 != "" } [Start again.]
    ~ lg5 = ""
    -> log_v5_picks
+ [That's it.]
    { lg5 == "":
        ~ ca12d_v5_flags = "-"
    - else:
        ~ ca12d_v5_flags = lg5
    }
    ~ lg5 = ""
    Lorna Easton: Thanks, that's the entry.
    #exit_conversation
    -> DONE

// The visitor log for visitor 6 (placeholder copy). The picks are that visitor's own tells;
// "That's it" writes ca12d_v6_flags once ("-" for no pick, "none", or the ids comma-joined).
=== log_v6 ===
{ ca12d_v6_flags != "":
    -> hub
}
-> log_v6_picks

= log_v6_picks
Lorna Easton: What was she counting on?
+ { not (lg6 ? "unlocked_screen") } [That nobody locks a screen for a five-minute coffee.]
    ~ lg6 = addtell(lg6, "unlocked_screen")
    -> log_v6_picks
+ { not (lg6 ? "no_escort") } [That nobody would walk her anywhere.]
    ~ lg6 = addtell(lg6, "no_escort")
    -> log_v6_picks
+ { not (lg6 ? "not_expected") } [That nobody would ask who she was waiting for.]
    ~ lg6 = addtell(lg6, "not_expected")
    -> log_v6_picks
+ { not (lg6 ? "tailgating") } [That nobody would notice her following someone in.]
    ~ lg6 = addtell(lg6, "tailgating")
    -> log_v6_picks
+ { not (lg6 ? "uniform_pretext") } [That sitting quietly would look like belonging.]
    ~ lg6 = addtell(lg6, "uniform_pretext")
    -> log_v6_picks
+ { lg6 == "" } [Nothing, she was above board.]
    ~ ca12d_v6_flags = "none"
    Lorna Easton: Noted, then.
    #exit_conversation
    -> DONE
+ { lg6 != "" } [Start again.]
    ~ lg6 = ""
    -> log_v6_picks
+ [That's it.]
    { lg6 == "":
        ~ ca12d_v6_flags = "-"
    - else:
        ~ ca12d_v6_flags = lg6
    }
    ~ lg6 = ""
    Lorna Easton: Thanks, that's the entry.
    #exit_conversation
    -> DONE
