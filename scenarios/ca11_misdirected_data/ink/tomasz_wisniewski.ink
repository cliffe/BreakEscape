// ================================================
// Awareness E11, full episode: Tomasz Wiśniewski (person, Training Room)
// Carrholme Services' data protection officer, 50s, Polish, in the UK 25 years.
// Precise, kind, dry; he receives the reports, which is why he hosts the
// misdirected-data episode. He frames the exercise; the kiosk does the rest.
// His record carries the eventMapping that completes sort_desk_inbox on the
// defend set's done global (episode_e11_misdirected_data_defend_complete). The ink
// reads that global only for its line.
// Consequence-flip episode (ENG-04): there is no attack-attempt global, so the
// host has two states only, welcome (before the inbox is sorted) and the sign-off
// (after). The flip-to-defend hand-off line is carried by strings.defendIntro
// (defend.json), because the one-aim design has no mistake-done global to gate a
// mid-episode host line on (brief section 15a); see the wiring-agent note in the
// report.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Host id is ASCII (tomasz_wisniewski); the non-ASCII "ś" is only in the display
// name here, never in an id or global (brief section 5).
// Placeholder sprite (male_office_worker) until the PixelLab reset.
// ================================================

VAR episode_e11_misdirected_data_defend_complete = false
VAR kit_defend_done = false
VAR kit_quiet = false
VAR kit_ca11_out = false
VAR kit_ca11_done = false
VAR kit_ca11_landed = false
VAR kit_key_caught = false
VAR kit_ca11_payroll_caught = false
VAR kit_ca11_host_said = false
VAR kit_ca11_room_choice = ""
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { kit_defend_done && not kit_quiet && (kit_ca11_done || not kit_ca11_out) && not kit_ca11_host_said:
        { kit_key_caught:
            Tomasz Wiśniewski: You and Yusuf brought me that misdirected file the same day, so Payroll undid the bank change before Friday and the six people were told.
            { kit_ca11_landed:
                Tomasz Wiśniewski: You got through Payroll's phone check yourself with three columns off that sheet. Payroll rings back now, and "He's deleted it" never closes a case.
            - else:
                Tomasz Wiśniewski: You didn't get past Payroll's phone check, but someone else at Hollinsbrook did. Payroll rings back now, and "He's deleted it" never closes a case.
            }
        - else:
            Tomasz Wiśniewski: Yusuf asked whether a deleted file still needed telling, and that was the message to bring to me.
            { kit_ca11_payroll_caught:
                { kit_ca11_landed:
                    Tomasz Wiśniewski: You flagged Payroll's notice, so the bank change was checked before Friday. Nobody told me about the file, though, and you saw how few details it takes.
                - else:
                    Tomasz Wiśniewski: You flagged Payroll's notice, so the bank change was checked before Friday. Nobody told me the file had gone astray, so the six people never heard.
                }
            - else:
                { kit_ca11_landed:
                    Tomasz Wiśniewski: Nobody did, so a bank change stood until Friday's run. You saw yourself how few details it takes, and "He's deleted it" isn't the end of it.
                - else:
                    Tomasz Wiśniewski: Nobody did, so a bank change stood until Friday's run and the six people didn't know. "He's deleted it" isn't the end of it.
                }
            }
        }
        { kit_ca11_room_choice:
        - "dpo": Tomasz Wiśniewski: And that resident list you handed me from the tray is already back with the home. That is exactly right, thank you.
        - "shred": Tomasz Wiśniewski: That resident list in the tray needed to reach me, not the shredder. Bring the next one straight over.
        - "return": Tomasz Wiśniewski: Leave a stray file like that one with me rather than sending it back yourself. One wrong recipient is enough.
        }
        ~ kit_ca11_host_said = true
    - else:
    { episode_e11_misdirected_data_defend_complete:
        { kit_ca11_host_said:
            Tomasz Wiśniewski: That's the desk sorted. If personal data goes astray, bring it to me the same day, even if they say it's deleted.
            Tomasz Wiśniewski: And nobody here is ever in trouble for reporting, including their own slip.
        - else:
            Tomasz Wiśniewski: Your place at the kiosk is saved. Go back when you're ready, and we'll talk after.
        }
    - else:
        Tomasz Wiśniewski: Tomasz Wiśniewski, data protection. I do a drop-in at this desk once a month, so I'm at the next chair if you need me.
        Tomasz Wiśniewski: Something went astray from this desk on Monday. The kiosk takes you through the next two days.
        Tomasz Wiśniewski: If something goes wrong, the only wrong move is to keep it to yourself.
    }
    }
}
+ [Thanks, Tomasz.]
    Tomasz Wiśniewski: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
