// ================================================
// Awareness E3, full episode: Darren Price (person, Training Room)
// Quayholt's service desk team lead, 50s, measured and dry. He welcomes you;
// the kiosk does the rest. His record carries the mappings that
// complete place_vishing_call (on the pretext call outcome) and
// work_service_desk_queue (on the defend set's done global), so the ink only
// reads those globals for its welcome line.
// Resting point is the hub (m03 hub_quiet pattern).
// ================================================

VAR pretext_quayholt_helpdesk_reset_outcome = ""
VAR episode_e3_helpdesk_reset_defend_complete = false
VAR kit_defend_done = false
VAR kit_caught = false
VAR kit_key_caught = false
VAR ca03_gordon_rang_back = false
VAR kit_ca03_host_said = false
VAR hub_quiet = false
VAR ca03_rang_caller_number = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { kit_defend_done && not kit_ca03_host_said:
        { kit_key_caught:
            { kit_caught:
                Darren Price: You stopped a prompt nobody started from turning into an approval, so the account stayed shut.
            - else:
                Darren Price: You turned away the prompt that mattered, so the account held. One or two others slipped by, and the debrief walks you through them.
            }
            Darren Price: A prompt you didn't start is one to report, not approve. Number matching stops a careless tap cold.
        - else:
            Darren Price: That approval went through, so a stranger was in your account, with your service desk access, from a computer you've never used.
            Darren Price: A prompt you didn't start is one to report, not approve. Number matching stops a careless tap cold.
        }
        { not ca03_gordon_rang_back:
            Darren Price: You didn't ring Gordon back before you decided.
            Darren Price: It was Gordon today, but the caller before him gave the same four details and was a stranger reaching into the account.
        }
        { ca03_rang_caller_number:
            Darren Price: On that first call you rang the number the caller gave you, and of course he vouched for himself. Ring the number we hold on file.
        }
        ~ kit_ca03_host_said = true
    - else:
    { episode_e3_helpdesk_reset_defend_complete:
        Darren Price: That's the desk covered from both seats, thanks.
        Darren Price: A name, a team, a staff reference, anyone can find those online. None of them prove who's calling. A callback on the number we already hold does.
        { ca03_rang_caller_number && not kit_ca03_host_said:
            Darren Price: On that first call you rang the number the caller gave you, and of course he vouched for himself. Ring the number we hold on file.
        }
    - else:
        { pretext_quayholt_helpdesk_reset_outcome != "":
            Darren Price: That's your call to the service desk done, win or lose. Back to the kiosk for what comes next, then you take Leila's seat.
        - else:
            Darren Price: Welcome to Quayholt. Start at the kiosk: ring the service desk as Gordon, look things up while Leila holds, and try for a reset you've no right to.
            Darren Price: Then you take Leila's seat.
        }
    }
    }
}
+ [Thanks, Darren.]
    Darren Price: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// Ring-back answers, voiced from this story. Nothing diverts here: the lines are only
// here so the server can voice them for the hidden voice records (ring_*). Each line must
// equal the matching callback.options[].answer.text in the scenario word for word.
=== ring_lines ===
ring_gordon: Gordon McLeish. No, I haven't rung the service desk, I'm at the conference. Whoever that was, you were right to ring me.
ring_gordon: Yes, that's me. A bit of a faff, ringing me back, but I'd rather you checked than didn't. Go on, then.
ring_caller: Gordon McLeish, yes, that's me. Everything I told you is right. Can we get on with the reset now? The board meets at ten.
ring_supplier: Vanteq Systems, good morning. No, nobody here has rung Quayholt, and we've no work booked with you today.
ring_marcus: Marcus Hale, yes. Did you get the support tool installed? The window closes at ten.
-> END
