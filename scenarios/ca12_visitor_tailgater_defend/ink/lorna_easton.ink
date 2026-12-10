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
VAR ca12d_v2_flags = ""
VAR ca12d_v2_verdict = ""
// Story-local: the tells picked so far in the current log entry (not a game global).
VAR lg2 = ""

=== start ===
// A reload keeps no knot: with a non-trust verdict and no log yet, any talk reaches the log.
{ ca12d_v2_verdict != "" && ca12d_v2_verdict != "trust" && ca12d_v2_flags == "":
    -> log_v2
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
        Lorna Easton: You're on reception with me this morning. Visitors come to the desk or through the side door. Talk to each one, and I'll keep the visitor log.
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

// The visitor log for visitor 2 (slice 3 placeholder copy). The picks are that visitor's own tells;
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
