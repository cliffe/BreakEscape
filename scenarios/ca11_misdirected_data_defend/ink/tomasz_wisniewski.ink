// ================================================
// Awareness E11, defend only: Tomasz Wiśniewski (person, Training Room)
// Carrholme Services' data protection officer, 50s, Polish, in the UK 25 years (BRAND_SET.md, Carrholme section). Precise, kind, dry; he receives the reports. Placeholder sprite until the PixelLab reset.
// One welcome line; the kiosk does the rest. The record carries the mapping that
// completes the task when episode_e11_misdirected_data_defend_defend_complete changes (11 S5.1), so the ink only reads that global.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Written by planning_notes/phishing_and_social_engineering/awareness/gen_e8_e17_shells.py.
// ================================================

VAR episode_e11_misdirected_data_defend_defend_complete = false
VAR kit_key_caught = false
VAR kit_ca11_payroll_caught = false
VAR kit_defend_done = false
VAR kit_quiet = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { episode_e11_misdirected_data_defend_defend_complete:
        { kit_defend_done && not kit_quiet:
            { kit_key_caught:
                Tomasz Wiśniewski: You and Yusuf brought me that misdirected file the same day, so Payroll undid the bank change before Friday and the six people were told.
                Tomasz Wiśniewski: "He's deleted it" doesn't close it. The weak spot was a phone check anyone holding that file could pass, and Payroll now rings back.
            - else:
                Tomasz Wiśniewski: Yusuf's message asking whether a deleted file still needed telling was the one to bring to me.
                { kit_ca11_payroll_caught:
                    Tomasz Wiśniewski: You flagged Payroll's notice, so the bank change was checked before Friday. Nobody told me the file had gone astray, so the six people never heard.
                - else:
                    Tomasz Wiśniewski: Nobody told me, so a bank change stood until Friday's run and the six people didn't know. "He's deleted it" isn't the end of it.
                }
            }
        - else:
            Tomasz Wiśniewski: There's a little left at the kiosk. Finish that first, then come and find me.
        }
    - else:
        Tomasz Wiśniewski: You're covering the Care Laundry desk inbox. Most of it is routine and yours to handle, some needs me, and one is a fake.
    }
}
+ [Thanks, Tomasz.]
    Tomasz Wiśniewski: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
