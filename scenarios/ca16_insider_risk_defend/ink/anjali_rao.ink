// ================================================
// Awareness E16, defend only: Anjali Rao (person, Training Room)
// Quayholt's information security analyst, 30s, Indian, moved from Bengaluru; she receives the reports (BRAND_SET.md). Placeholder sprite until the PixelLab reset.
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when episode_e16_insider_risk_defend_defend_complete changes (11 S5.1), so the ink only reads that global.
// The sign-off waits for the kiosk episode to end (kit_quiet false) and for Niamh's in-room
// login ask to finish (kit_ca16_done, or it never started), then plays once (kit_ca16_host_said).
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Written by planning_notes/phishing_and_social_engineering/awareness/gen_e8_e17_shells.py.
// ================================================

VAR episode_e16_insider_risk_defend_defend_complete = false
VAR kit_defend_done = false
VAR kit_quiet = false
VAR kit_key_caught = false
VAR kit_ca16_out = false
VAR kit_ca16_done = false
VAR kit_ca16_signin_choice = ""
VAR kit_ca16_host_said = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { kit_defend_done && not kit_quiet && (kit_ca16_done || not kit_ca16_out) && not kit_ca16_host_said:
        { kit_key_caught:
            { kit_ca16_signin_choice != "lend":
                Anjali Rao: You kept your sign-in to yourself and sent him to the service desk, so none of his actions landed under your name.
                Anjali Rao: Lending a login feels kind, but it leaves you answerable for whatever is done with it.
            - else:
                Anjali Rao: Lending a login feels kind, but then an audit shows your name on things you never touched, and there's no untangling it.
            }
        - else:
            Anjali Rao: That ask to borrow your sign-in, from a colleague locked out and under pressure, was the one to turn down.
            Anjali Rao: Even two minutes on your login would sit in the audit under your name, and he might reach data he has no business in.
        }
        ~ kit_ca16_host_said = true
    - else:
    { episode_e16_insider_risk_defend_defend_complete:
        { kit_ca16_host_said:
            { kit_key_caught:
                { kit_ca16_signin_choice != "lend":
                    Anjali Rao: You kept your sign-in to yourself and sent him to the service desk, so none of his actions landed under your name.
                    Anjali Rao: Lending a login feels kind, but it leaves you answerable for whatever is done with it.
                - else:
                    Anjali Rao: Lending a login feels kind, but then an audit shows your name on things you never touched, and there's no untangling it.
                }
            - else:
                Anjali Rao: That ask to borrow your sign-in, from a colleague locked out and under pressure, was the one to turn down.
                Anjali Rao: Even two minutes on your login would sit in the audit under your name, and he might reach data he has no business in.
            }
        - else:
            Anjali Rao: That's the kiosk done. Have a look round the room. Something may come up, and the kiosk will pick up where you left it.
        }
    - else:
        Anjali Rao: Anjali Rao, information security. Insider risk is harm from people who already have access. Mostly by accident, sometimes on purpose.
        Anjali Rao: You're not here to catch anyone. Tell me what you're offered. At the kiosk, raise a concern as facts, then sort the messages.
    }
    }
}
+ [Thanks, Anjali.]
    Anjali Rao: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
