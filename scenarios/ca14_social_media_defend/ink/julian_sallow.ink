// ================================================
// Awareness E14, defend only: Julian Sallow (person, Training Room)
// Merrin & Sallow's co-founding partner, 60s, Black British of Jamaican heritage (e4/defend.json _brandAdditions). Hosts the E4 BA check pair, and here welcomes the learner and receives the reports. Placeholder sprite until the PixelLab reset.
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when episode_e14_social_media_defend_defend_complete changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Written by planning_notes/phishing_and_social_engineering/awareness/gen_e8_e17_shells.py.
// ================================================

VAR episode_e14_social_media_defend_defend_complete = false
VAR kit_key_caught = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { episode_e14_social_media_defend_defend_complete:
        { kit_key_caught:
            Julian Sallow: You didn't trust that new recruiter account, so it got nothing from you.
            Julian Sallow: A brand new account that wants things kept quiet is a warning sign.
        - else:
            Julian Sallow: That new recruiter account, asking you to keep it quiet, was the one to doubt.
            Julian Sallow: Move to email and a stranger has you talking where nobody can check.
        }
    - else:
        Julian Sallow: You're on a training day. Go through the feed and the inbox the way you would at your own desk.
    }
}
+ [Thanks, Julian.]
    Julian Sallow: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
