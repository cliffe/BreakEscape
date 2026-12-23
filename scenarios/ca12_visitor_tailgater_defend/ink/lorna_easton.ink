// ================================================
// Awareness E12, defend only: Lorna Easton (person, Training Room)
// Merrin & Sallow's reception and facilities lead, 40s, white, north-west England (BRAND_SET.md, E12 additions). The studio kiosk host: she welcomes the learner and receives the reports. Reuses a built sprite (no influence bust needed). Placeholder sprite until the PixelLab reset.
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when episode_e12_visitor_tailgater_defend_defend_complete changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Hand-authored from the walk-in build (slice 2 onward): the generator no longer writes this file.
// ================================================

VAR episode_e12_visitor_tailgater_defend_defend_complete = false
VAR kit_key_caught = false
VAR hub_quiet = false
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
    { episode_e12_visitor_tailgater_defend_defend_complete:
        { kit_key_caught:
            Lorna Easton: You kept that visitor with no badge at the gate, so they never got a quiet walk through the studio.
            Lorna Easton: That's the one that leans on a busy morning and a friendly face.
        - else:
            Lorna Easton: That visitor with no badge was the one to stop at the gate.
            Lorna Easton: Slipping in behind a badge, a stranger gets the run of the studio floor, with client plans and screens open. A busy morning helps.
        }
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
                Lorna Easton: You're on reception with me this morning. Visitors come to the desk or through the side door.
                Lorna Easton: Start at the kiosk, and the first visitor will be along shortly. Talk to each one, and I'll keep the visitor log.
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
