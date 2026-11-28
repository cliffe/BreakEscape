// ================================================
// Awareness E17, defend only: Nilesh Solanki (person, Training Room)
// Tarrowby's IT service desk analyst, 30s, Gujarati-British, grew up in Leicester (BRAND_SET.md, E6 additions). The natural 'ask first' voice for acceptable use. Placeholder sprite until the PixelLab reset.
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when episode_e17_acceptable_use_defend_defend_complete changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// After the kiosk is finished he has time for one question (ca17), offered until it is asked.
// e17_landed is the play stage's landed global; it only changes which offer line he says.
// Written by planning_notes/phishing_and_social_engineering/awareness/gen_e8_e17_shells.py.
// ================================================

VAR episode_e17_acceptable_use_defend_defend_complete = false
VAR e17_landed = false
VAR asked_one = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { episode_e17_acceptable_use_defend_defend_complete:
        { asked_one:
            Nilesh Solanki: That's the lot, thanks. When you're not sure, ask first, the service desk usually answers the same day. And if you make a mistake, report it.
        - else:
            { e17_landed:
                Nilesh Solanki: I'm off to the yard, but you've got me for one question. You've seen what that desk gave away, so ask me whatever's left.
            - else:
                Nilesh Solanki: I'm off to the yard, but you've got me for one question. Go on, ask me anything about the rules.
            }
        }
    - else:
        Nilesh Solanki: Nilesh, service desk. Every rule here has a 'because'. First the dispatch desk, as an outsider, then the week, then the 'can I?' cards. If you're not sure, ask.
    }
}
+ {episode_e17_acceptable_use_defend_defend_complete and not asked_one} [Is football at lunch all right?]
    -> answer_1
+ {episode_e17_acceptable_use_defend_defend_complete and not asked_one} [Can I use a colleague's sign-in to cover?]
    -> answer_2
+ {episode_e17_acceptable_use_defend_defend_complete and not asked_one} [Can I take my work laptop abroad?]
    -> answer_3
+ [Thanks, Nilesh.]
    Nilesh Solanki: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== answer_1 ===
Nilesh Solanki: Yes. Personal use in your own time is fine.
Nilesh Solanki: It's in the rules. Next time, ask me the one that isn't.
Nilesh Solanki: Right, the yard. Thanks for asking.
~ asked_one = true
~ hub_quiet = true
#exit_conversation
-> hub

=== answer_2 ===
Nilesh Solanki: No. A shared sign-in hides who did what.
Nilesh Solanki: It's in the rules too. Ask the desk for access in your own name, and it takes about ten minutes.
Nilesh Solanki: Right, the yard. Thanks for asking.
~ asked_one = true
~ hub_quiet = true
#exit_conversation
-> hub

=== answer_3 ===
Nilesh Solanki: That one's an ask first. Tell your manager, then tell us where you're going, for how long and what's on it.
Nilesh Solanki: Most trips get a quick yes. Some countries and some data need extra care, and asking is how we catch those.
Nilesh Solanki: Right, the yard. Thanks for asking.
~ asked_one = true
~ hub_quiet = true
#exit_conversation
-> hub
