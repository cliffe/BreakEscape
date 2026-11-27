// ================================================
// Awareness E3, defend only: Darren Price (person, Training Room)
// Quayholt's service desk team lead and owner of the verification script, 40s, white, from Bristol (BRAND_SET.md). Steady, a bit dry. Placeholder sprite until P7-Z3.
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when episode_e3_helpdesk_reset_defend_defend_complete changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Written by planning_notes/phishing_and_social_engineering/awareness/gen_e3_e5_shells.py.
// ================================================

VAR episode_e3_helpdesk_reset_defend_defend_complete = false
VAR kit_key_caught = false
VAR hub_quiet = false
VAR ca03_rang_caller_number = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { episode_e3_helpdesk_reset_defend_defend_complete:
        { kit_key_caught:
            Darren Price: You turned down that overnight sign-in prompt Leila hadn't started, so no claims account was handed to a stranger.
            Darren Price: A prompt you didn't start means someone has your password. Deny it and report it, whatever the hour.
        - else:
            Darren Price: That sign-in prompt at two in the morning, the one Leila hadn't started, was the one to turn down.
            Darren Price: One tap on Approve and a stranger is in Leila's account, with her service desk access, from a computer she's never used.
        }
        { ca03_rang_caller_number:
            Darren Price: On that first call you rang the number the caller gave you, and of course he vouched for himself. Ring the number we hold on file.
        }
    - else:
        Darren Price: You're in Leila's seat this morning. Three calls are queued on the kiosk, and there's a sign-in prompt from overnight on her phone. Take your time with each one.
    }
}
+ [Thanks, Darren.]
    Darren Price: Shout if you need me.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// Ring-back answers, voiced from this story. Nothing diverts here: the lines are only
// here so the server can voice them for the hidden voice records (ring_*). Each line must
// equal the matching callback.options[].answer.text in the scenario word for word.
=== ring_lines ===
ring_gordon: Gordon McLeish. No, I haven't rung the service desk. I'm at the conference and my sign-in's fine. Whoever that was, you were right to ring me.
ring_gordon: Yes, that's me. A bit of a faff, ringing me back, but I'd rather you checked than didn't. Go on, then.
ring_caller: Gordon McLeish, yes, that's me. Everything I told you is right. Can we get on with the reset now? The board meets at ten.
ring_supplier: Vanteq Systems, good morning. No, nobody here has rung Quayholt, and we've no work booked with you today.
ring_marcus: Marcus Hale, yes. Did you get the support tool installed? The window closes at ten.
-> END
