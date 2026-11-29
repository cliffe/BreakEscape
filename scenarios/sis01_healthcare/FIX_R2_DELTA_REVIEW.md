# sis01 reading, fix round 2: delta review

Range: `079b99056..HEAD` on `sis01-reading`. Reviewer ran: mapping drift check (clean, 1 scenario, 0 failures), 168 sis01 routes (0 fail), the four touched JS tests (all pass), ink JSON freshness for sarah, sharma and ravi (fresh), a 30-word scan of every added ink line (none over).

## Verdict: fix first (one major, small), otherwise ship

No blockers. The one major is a claimed fix (D4) that cannot work as built. The rest are minors and nits that can ride along.

## Findings

### Major

**M1. D4 "double toast" fix is a no-op for the reported cause.**
`public/break_escape/js/systems/objectives-manager.js:1500-1504`, `:1203-1212`.
`unlockTask` returns at line 1205 unless `task.status === 'locked'`, and sets it to `active` before calling `showTaskUnlockedNotification`. A second `unlockTask('warn_sarah')` therefore never reaches the new `_unlockToasted` guard. The guard only matters if something re-locks a task, and the engine never does that (`grep "'locked'"` finds only reads). The new test (`test/js/objectives-no-repeat-unlock-toast.test.mjs:34-41`) forces the case by writing `status = 'locked'` by hand, so it passes without showing the blind-run duplicate is gone. D's own note says the root cause was "not reproduced statically".
Likely real causes to check live: the D8 hold-and-release of info toasts in `notifications.js` replaying a queued copy, or a `game_loaded` path re-announcing. Fix: reproduce in a browser (unlock via `drug_library_compromised`, open the pump or library minigame, close it, count toasts), then dedupe at the source. If it can't be reproduced, say so in the handover and drop the claim. The guard itself is harmless: it only fires on a path that can't occur, a reload makes a new manager and a new set, and no scenario relies on a repeat unlock (no engine path re-locks). So it is backward compatible; it just isn't the fix.

### Minor

**m1. Ravi and Priya put the PowerShell alert before the email was opened.**
`ink/npc_ravi.ink:255` says the alert "first fired at quarter to nine, after someone opened a phishing email". `ink/npc_sharma.ink:317` and `:319` say "ran encoded PowerShell ... at quarter to nine, right after it was opened". The incident timeline document (`scenario.json.erb:2246`) has "08:47 — Phishing email opened". 08:45 is before 08:47. The SIEM minigame also lists the alert at 07:12:21 (`siem-dashboard-minigame.js:75`), a third time. Fix: drop the clock time from the two Priya lines ("minutes after it was opened") and Ravi's ("at about ten to nine"), or align the timeline to 08:44. Leave the 07:12 mismatch for the owner (pre-existing).

**m2. Task titles still use SIEM and VPN before the player meets Ravi.**
`scenario.json.erb:365` ("SIEM laptop") and `:373` ("suspicious VPN login"); `ink/npc_david.ink:177` ("Triage the SIEM first"). C asked D for a gloss check on exactly this; D's handover does not mention it. The ink glosses sit in Ravi's first lines, so a player who reads the task list or David first still meets the bare terms. Fix: "Escalate the real attack alerts (security alert log on Ravi's laptop, IT office)" and "(remote-access log terminal ...)", or accept it and say so.

**m3. RESTORE message says "both" for any number of sources.**
`drug-library-integrity-minigame.js:622` hard-codes "Read both sources first." The minigame builds `sources.length` sources elsewhere (label at about line 583). A mission with three sources would read wrongly. Fix: build the text from `sources.length`, or use "Read every source first." The test (`test/js/dli-source-button-label.test.mjs:20-26`) is source-text regexes only, so it would not catch a broken handler. Add one DOM-level click test with a fake panel, as the log-filter test does.

**m4. The VPN cue stays after the login is flagged.**
`log-filter-minigame.js:1471-1475`. Once `_sessionFlagged` is true the bar still says "Click a row to open it. FLAG LOGIN is inside." Fix: skip the cue when `this._sessionFlagged` (or on a completed reopen). Backward compatible: the field is opt-in and the log-tab guard at line 1460 keeps it off other tabs.

**m5. "one confirm" is unglossed in Priya's own lines.**
`ink/npc_sharma.ink:118` and `:120`. The credits now say "one tap on the pump's Confirm button" but Priya says "one confirm stood between her and twenty". A skimmer meets the phrase in the debrief first. Fix: "one tap on Confirm stood between her and twenty" (keeps under 30 words, matches the credits).

**m6. "then told Sarah" asserts an order it does not know.**
`ink/npc_sharma.ink:118`, `scenario.json.erb:579`. With the new `sarah_tamper_told` OR, a player who told Sarah about the tamper before the pump argued gets "kept the chart's rate, then told Sarah". Not false enough to mislead, but "and told Sarah" is accurate for both orders. Fix: swap "then" for "and".

**m7. New isolation verdict branches have no route assertion.**
`ink/npc_sharma.ink:355-360`. r54c and r21c cover the compensating-controls and accepted branches by substring, but nothing asserts the else branch ("Dr Hartley could have arranged cover"). Add a route with `network_isolated` true and neither global, asserting that line and that the compensating-controls line is absent.

**m8. Parenthetical gloss in a voiced line.**
`ink/npc_ravi.ink:120`: "a VPN login (the remote link in) I don't like." Brackets do nothing in TTS and read as a textbook aside. Fix: "a login on our remote link, the VPN, that I don't like." Keeps the term and the gloss in one clause.

### Nit

**n1.** `ink/npc_sarah.ink:324` ("Next time, read me the rate before you start it.") still promises a read-back that nowhere happens. Change to "check the chart before you start it."

**n2.** Sarah's pump line (`npc_sarah.ink:190`, hub Bed 2 answer at about `:340`): "The paper chart is the prescription. If the pump disagrees with it, don't let the pump win. Come and tell me." No button named, so C1 is met. It still tells the player which side to trust. That is the principle the mission teaches, and "Come and tell me" is the right hook for the credits, so I would accept it. A softer alternative: "If the pump and the chart disagree, which one is the prescription? Come and tell me what it says." Owner's call.

**n3.** `ink/npc_ravi.ink` hub filler now includes "Go on." which is also the debrief pause label. Harmless; noted only because both are one-word.

**n4.** The thorough "late" Priya count in `tools/reading_count` (764 to 291) is an artefact of the once-only "Go on." pauses being consumed in the replay. C already says so. Do not quote it.

## Checks against the brief

**1. Logic.**
- Drift check passes.
- `sarah_tamper_told` is declared in `scenario.json.erb:225`, set at `npc_sarah.ink:167` (`#set_global`, inside `post_drug_tamper` before `#complete_task:warn_sarah`), declared as a VAR in `npc_sharma.ink:19` and read in the Priya verdicts and both credits lines. It is set only when the player actually tells Sarah about the tamper. Route r56h proves the told-tamper-only path.
- KEEP MY ENTRY: "told Sarah" = `drug_library_override && (sarah_pump_warned || sarah_tamper_told)`, "did not" = the negation of both. The two credits lines and Priya's two verdicts are consistent, and exhaustive with respect to `drug_library_override`.
- Sarah's hub puts "The pump called 2.0 too low. I kept two..." first (`npc_sarah.ink:294`), ahead of every other option, gated on override and not yet warned.
- Printouts: the Priya blame is now in `risk_review` and says what happened. With controls: credit to Hartley. Accepted risk without controls: "No printouts went out first, but the gap was written down." Neither: names the cost and says Hartley "could have arranged cover" instead of saying the player skipped a step. Pointers to Hartley are one line each at Sarah (topic_network) and David (risk-accepted branch). Ravi has none, which the brief allowed.
- Phishing evidence: the quiz answers now carry the evidence in the verdict line, so a route that never met the SIEM still gets it. Only the clock time is wrong (m1).
- `route.js:104`: takes a lone "Go on." without a pick unless the next pick names "go on". It cannot hide a real choice (a single option is not a choice), it still records the line in `heard`, and it resets the run counter, which matches play. It can let a route pass that has lost an expected pause, but the 168-route run and `maxRun` checks still hold. Scope is `sis01_routes` only.

**2. Engine changes.**
- objectives-manager: see M1. No other mission is affected.
- log-filter `instructionText`: opt-in, empty by default, test is behavioural (fake DOM, present and absent). Good.
- drug library RESTORE: `disabled` became `aria-disabled` plus a click handler. Unlocked path unchanged. The locked button now looks the same as before (base class carries the dim colours), keeps `cursor: not-allowed`, and is focusable. See m3 for the wording and test depth.
- network map: reads `rulesReviewedVar` (default `network_rules_reviewed`) from global state in init and unlocks SEVER if not already severed. Test is behavioural and covers fresh versus reopened. The only other user of the same var name is `test-network-segmentation-plan`, which sets it identically. Backward compatible.

**3. Writing.** No added line over 30 words; no banned vocabulary or AI-tell phrasing found in the new lines; UK spelling holds. Glosses: SIEM ("our security alert log"), MFA ("no second check at login"), domain admin ("control of every account"), PSIRF ("the NHS's incident framework") and normalisation of deviance ("a risky shortcut slowly becoming normal") all read as speech. VPN is the exception (m8). The five "Go on." pauses (`npc_sharma.ink:108, 191, 243, 326, 366`) each sit after a verdict block that would otherwise run four lines or more; they trade one click for a breath and I would keep them. Fixed points hold: seven quiz questions untouched (only the five pauses are added choices), two verdict kinds still varied, "An alert nobody passes on is no alert at all" word for word at `npc_sharma.ink:324`, SEVER hint still says "should be in hand" (`scenario.json.erb:2097`).

**4. Reading** (`tools/reading_count`, 079b99056 to HEAD).
- Ink, all branches: 9103 words to 9030 (-73).
- Priya debrief, first visit: 958 to 905 (-53), with +10 choice words for the five pauses.
- Ravi early +13 (glosses, evidence), Sarah and David about -5.
- Brief, objectives, tasks: 1211 to 1192; credits +5; minigame text +10 (VPN cue) plus about 4 for the restore message.
- Net: flat to lower, as the brief required. Clicks in the debrief go up by five.
