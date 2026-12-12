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

## Review R1 fixes (12 Dec)

| Finding | Status | Change | Check |
|---|---|---|---|
| M1 SIEM never loaded `northgate_2025_11` | Fixed | `startSiemMinigame` passes `alertConfig` (options, then minigameData); the dashboard also falls back to the object's minigameData. Only sis01 names an alertConfig, so sis02, lab_social_engineering and test-siem keep the seeded 16 rows. | `test/js/siem-alert-config-starter.test.mjs` (5, runs the real starter) |
| M2 alert times contradicted Ravi | Fixed | Set rewritten as a replay of Mon 3 Nov: PowerShell 08:49:21, LSASS on DC01 15:03:57 (now 14:56:57, R2), cross-zone RDP 21:48:41 (now 17:36:41, R2), SMB burst 22:15:18, noise in between; rows in time order; the console title reads "LOG REPLAY: MON 3 NOV". Still 24 rows, four critical. | same test; goldens only hold the scenario's minigameData, unchanged |
| m1 `tone` unknown in eventMapping actions | Fixed | Added to the inline action items in `scripts/scenario-schema.json`. | `validator-schema-known-keys` 16/16; validator warning gone |
| nit1 fireOnlyWhenLoaded | Fixed | Added to Helen's backup_reinfected mapping (validator-only key, engine ignores it). | validator 0 errors, 21 warnings (was 23) |
| m2 Sarah "do first" | Fixed | Three stages after the SIEM: VPN log, back to Ravi, then David and Helen in the incident room. Ravi placed in the IT office. | route r180 (new), r178, all 180 sis01 routes pass |
| nit2 panel title listeners | Fixed | Handlers kept and removed in `destroy()`; a name is remembered only after a successful `on`. | `objectives-title-when-global` 6/6 |
| nit3 titleWhenGlobal keys | Fixed | Validator warns when a key is not in globalVariables. | tested by hand with a typo key |
| nit4 NG-021 order | Fixed | Contractor window row (now NG-003 after R2 renumbering) at 08:40:31, before the 08:52 login. | siem-alert-config-starter test |
| nit5 credits title wrap | Not done | Needs a live look at the credits screen. | none |
| Reload lost `network_isolated` | Fixed (engine) | `writeGlobal` now calls `stateSync.requestSoon()` when a value changes (not for deferEmit callers); dual-auth fallback write does too. Delta sync only: the changed key goes up, nothing is re-sent. Cause: SEVER wrote through `writeGlobal` with no sync request, so the value waited for the 30 s timer or a pagehide flush. Event-mapping and ink writes already asked for a sync; minigame and set_global writes did not. Also on main (6e4e2c4118). | `test/js/global-write-syncs-soon.test.mjs` (failing commit 1fa4b78d2f, fix 87ea217e77) |

## Review R2 fixes (12 Dec)

| Finding | Status | Change | Check |
|---|---|---|---|
| M1 RDP at 21:48 after the 18:47 pump push | Fixed | Cross-zone RDP row moved to 17:36:41 (now NG-017; later filler rows renumbered NG-018 to NG-021). Chain now reads PowerShell 08:49, LSASS about 14:56, RDP 17:36, pump library 18:47, SMB burst 22:15. | `siem-alert-config-starter` asserts RDP < 18:47 (6/6) |
| m1 Ravi time-up bark order | Fixed | "RDP across zones. A flood of SMB writes." now matches the replay order. Voiced line, needs a re-voice. | validator 0 errors |
| m2 old save shows Monday title over 07:12 rows | Fixed | `restoreState` sets the replay label from the restored row ids. | new test in `siem-alert-config-starter` |
| nit1 LSASS time | Fixed | 15:03:57 to 14:56:57, before "domain admin from about 15:00". | same test |
| nit2 Sarah's repeat of Ravi | Fixed | "The VPN logs are on a terminal in the IT office. Start there." (no adjacency claim). | r180 updated |
| nit3 David's role | Fixed | "signs for the clinical side". | r180 |
| nit4 VPN login first, no pointer to SIEM | Fixed | New Sarah branch (vpn_anomaly_identified, not siem_escalated): points at Ravi's laptop alert log. | route r181 (new); 181 sis01 routes pass |
| R1 nit5 credits title wrap | Open | Wrap depends on container width and font metrics (52px VT323, letter-spaced); no clear CSS fault without a live look. | none |
