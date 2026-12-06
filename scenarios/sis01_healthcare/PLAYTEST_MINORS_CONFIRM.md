
## Confirm M (minors)

Game 15037 (port 3144, no head start). Headless. Partial run: stopped at the context limit before check 4 and before game 2.

1. **Objectives, PARTIAL.** The panel shows only the active aim (Assess Ward 7) at this point, so the two titles are not on screen yet. State has them with the exact titles, in aim `authorise_isolation` (locked): "Review the network rules at the map (IT office)" (`review_network_rules`) and "Get clinical sign-off (David Osei, Major Incident Room)" (`david_safety_case`). Re-check the panel once that aim opens.
2. **Phishing lead, PASS on the quote.** VPN row m.blake 185.220.101.47 (RO) flagged via `click` selector, with LOOK UP IP and INVESTIGATE ACCOUNT first. `vpn_anomaly` completed. Ravi's sign-off came with the quote (dialogue and `__ttsLog`, npc ravi_anand): "One thing still bothers me. How did his password get out? My draft timeline's on the desk. Start at the top." Not yet checked: the Incident Timeline note (08:47 phishing entry).
3. **SIEM verdict toast, FAIL.** Escalated the four CRIT alerts (FINWKS-047, DC01, SMB-AUDIT, RDP-MON). Triage score 50% on the last read before the close; the console then closed itself and `siem_escalated` and the task "Escalate the real attack alerts" completed. No toast with INCIDENT TEAM NOTIFIED or CRITICAL ALERTS MISSED appeared, in `toasts` or in the DOM, for at least 30 s. The toast recorder works (a probe notification was caught). The served SIEM file has `verdictToast`, `announceVerdict` and a 2000 ms hold. No page error. Screenshot: tmp/screenshots/sis01_minors/g1_step3_siem_closed_no_toast.png. Note: the SIEM ran through the escalation path, so I have not checked whether the X or Esc close path shows the toast.
4. **Network map, NOT RUN.** Stopped at the context limit.

**Game 2 (head start), NOT RUN.** Check 5 (the greyed READ DATASHEET amber line) was not reached.

Pages errors: one console 404 "Failed to load resource" before the SIEM (resource not identified).

## Confirm M, part 2

Game 15045 on port 3144 (head start: itsec_authorised, clinical_eng_authorised; manufacturer_datasheet_available not set). Briefing auto-driven with autoBrief. Harness log: tools/playtest/session-2026-12-02T11-56-45-966Z.jsonl. No page errors, and the server log shows no 4xx or 5xx lines.

1. SIEM toast: PASS. `__toasts` (wrapper on window.showNotification, installed before the console opened) logged: "INCIDENT TEAM NOTIFIED. 4 of 4 critical alerts escalated. 0 dismissed, 18 not triaged. | success". The four CRIT rows (FINWKS-047, DC01, SMB-AUDIT, RDP-MON) were escalated by DOM text. The console closed by itself after the fourth escalation. The toast had faded by the time of the screenshot (about 8 s later), so the screenshot does not show it: tmp/screenshots/sis01_minors/confirm_m2_1_siem_toast.png (no notification in the DOM).
2. Objectives: FAIL as written. The panel (expanded, DOM text) shows only "Assess Ward 7" and "Investigate the Attack". Neither "Review the network rules at the map (IT office)" nor "Get clinical sign-off (David Osei, Major Incident Room)" appears. Both tasks sit in aim authorise_isolation, which was locked at this point (state: `authorise_isolation [locked]`). The scenario unlocks it on `aimCompleted: investigate_attack` (scenario.json.erb:398). Investigate the Attack was still active (meet_ravi and brief_ravi not done). The aim later showed as active after the map review and reload (see 3), and I did not find what caused that change.
3. Network map: PASS. Opening the first rule ("Ward 5 Dual-Homed Workstations") set `review_network_rules` to completed. After a reload it was still completed. Severed with the head-start forms; the confirm screen read "IT Security (Ravi Anand) — authorised" and "Clinical Engineering (David Osei) — authorised". After "YES — SEVER LINK": `network_isolated` true, `restore_operations` active, `authorise_isolation_panel` completed, `notify_ncsc` active.
4. Drug library terminal: PASS. The VERIFICATION tab was disabled at first. It unlocked only after RUN INTEGRITY VERIFICATION (MORPHINE row FAIL) and the [COMPARE TO BACKUP →] button, which enables verify. Source buttons: "[READ MAR CHART]" and "[READ DATASHEET]", both locked. Clicking READ DATASHEET showed: "Not read yet. The InfusionGuard binder is on the conference table in this room." Screenshot: tmp/screenshots/sis01_minors/confirm_m2_4_datasheet_amber.png

Nothing was fixed and nothing was committed.
