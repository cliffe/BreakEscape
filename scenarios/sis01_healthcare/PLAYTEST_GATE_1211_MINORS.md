# sis01 gate 1211 minors, fixes table (12 Dec)

Branch `sis01-minors-1212`. Status key: FIXED (code, tests), PARTIAL (code and tests, no live proof yet), OPEN, NO CHANGE.

| Finding | Status | Cause | Change | Proof | Checks |
|---|---|---|---|---|---|
| Item 1: failed restore is silent | PARTIAL | `backup_reinfected` set a global only; task row could not be retitled | Helen bark, red toast (`hint` action gains `tone`), task row reads "Restore failed: reinfected (outage +5 days)" via new opt-in `titleWhenGlobal` on a task (objectives panel, presentational) | Unit tests only; no live run yet | validator 0 errors; objectives-title-when-global, apply-actions-hint-give, action-key-table tests; goldens regenerated |
| m10 credits title over reinfected board | FIXED (static) | Title only looked at `network_isolated` | Titles "NETWORK ISOLATED - RESTORE FAILED" (and "WITH LOSSES"); recovery line says reinfected, outage ran about five days longer. ICO outcome lines already existed (early, after isolation, missed, not submitted) | Not run live; "saw no outcome lines" not reproduced | credits-theme test; opening golden |
| m9 double ICO toast | OPEN | Not reproduced. On the persuaded path one gameAlert "Task Complete" plus one "New Objective: Authorise Network Isolation" fired. Post-isolation "Send it" path not reached (seeding `network_isolated` hid the ICO option) | None | Driver `tmp/handover/sis01/minors_1212/sis01/ico.mjs` | none |
| m7 Sarah repeat "Same as I said" | FIXED | Repeat branch was a stock line | Answer follows progress (Bed 4, Ravi, alerts seen); Ms Okafor line once | ink route r178 updated and passing; all 179 sis01 routes pass | validator 0 errors |
| m3 "1/3" next to "real attack alerts" | FIXED (wording) | The "1/3" is the aim task counter, not an alert count; the task text read as if it counted alerts | Task title now "Escalate all four real attack alerts (...)" | Not run live | opening golden |
| m4 wrong escalation keeps 100% | FIXED | `calculateAlertScore` ignored non-critical escalations | New pure `siemAlertScore`: critical escalated minus harmless escalated, floor 0%. Display only; success rule unchanged. Shared minigame, safe for sis02, lab_social_engineering, test-siem (percentage only) | Unit test in sis01-ui-minors | sis01-ui-minors, minigame-html-sweep-c |
| m6 timeline | FIXED | SIEM stream stamped 07:12-07:18, VPN log 08:52 Monday, Ravi "ten to nine" | `northgate_2025_11` times shifted +1h37m to 08:49:04-08:55:19 (Monday morning); Ravi's "yesterday morning" now agrees | Not run live | validator |
| m5 VPN row pre-highlighted | NO CHANGE | sis01 config, deliberate: `sis02-ui-minors.test.mjs` pins "sis01 keeps the default (owner pick b)" | Option `highlightAnomaly:false` exists if the owner reverses it | n/a | n/a |
| m2 SIEM rows prepend | NO CHANGE | Shared minigame already holds rows while the pointer is over the list (mouseenter) and compensates scroll; a touch or synthetic pointer sends no mouseenter | Write-up only | n/a | n/a |
| m11 tap table | OPEN | Not measured | none | none | none |
