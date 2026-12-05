# ca19 train A live proofs (4 Dec, head 57777ee684)

Server: keyless puma on :3470 (stopped after). Headless Chromium, browser slot d, BE_SPRITE=female_office_worker_v2, throttleFps(20).
Driver: `ca19-proof.mjs` (this folder). Per-game raw results: `g1_result.json` .. `g6_result.json`; shots `gN_*.png`
(`_beatN_checked` = reveal panel, `_stage_NNN` = flip / triage / debrief, `_debrief_tally` = debrief with the tally line).
All six games were fresh. Banned-term scan (Break Escape, red team, authorised/authorized exercise, exercise, fictional firm) ran on every
visible body text in every game: 0 hits. Page errors: 0 in every game.

| Proof | Game | Choices (restart / update banner / enable content / alert / save) | Result |
|---|---|---|---|
| G1 mixed + mid-reveal close + reload after flip | 16175 | postpone_again / close_check / reply_ask / allow_it / move_to_drive | PASS |
| G2 all safe, restart_tonight, real Esc after last Check | 16176 | restart_tonight / close_check / report_dont_enable / keep_on_report / move_to_drive | PASS |
| G3 restart_now + leave_on_desktop | 16177 | restart_now / download_run / enable_it / allow_it / leave_on_desktop | PASS |
| G4 postpone + move_to_drive | 16178 | postpone_again / download_ask / reply_ask / scan_report / move_to_drive | PASS |
| G5 restart_now + move_to_drive, others unsafe (mixed run) | 16179 | restart_now / download_run / enable_it / allow_it / move_to_drive | PASS (one wording note) |
| G6 twin (_defend) | 16113 | none | PASS |

## Per-beat reveal (all of G1-G5)
Pick radio -> Check: panel shows the mark chip (Door shut / Half shut / Left open), the reason, and "Better: <label>" only when the pick was not
the approved route (G1 beat 1/3/4; G3 beats 2-5; G4 beats 1-4; G5 beats 2-4; none in G2). Radios are gone once checked. The tally
line appears only after the last Check (beats 1-4 had none). `getTestState().sandbox` gave phase=reveal, mark and better = the approved label
(e.g. "Save the claim and restart now"). Next choice -> beat N+1; final button leads to the "Where they led" montage.

## Tally and debrief line (chosen marks -> sandbox tally after last Check -> debrief line)
- G1 open,shut,partly,open,shut -> "Your afternoon: 2 shut, 1 half shut, 2 left open." (both places)
- G2 5 shut -> "5 shut, 0 half shut, 0 left open." Debrief has no "Choices worth a second look" section, so restart_tonight is absent from the recap.
- G3 shut,open x4 -> "1 shut, 0 half shut, 4 left open."
- G4 open,partly,partly,partly,shut -> "1 shut, 3 half shut, 1 left open."
- G5 shut,open,open,open,shut -> "2 shut, 0 half shut, 3 left open."
- G6 twin: no sandbox, no "Your afternoon" line anywhere, no recap section.

## Specific checks
- Mid-reveal close/reopen (G1): closed on beat 2 reveal, reopened kiosk -> sandbox index 0, phase pick, "Choice 1 of 5", choices {} (back to beat 1). PASS.
- Reload after flip (G1): after a full reload the Brief notebook reappears (intended), reopening the kiosk shows the "Where they led" montage with the same lines (hasFlip true), sandbox state null. PASS.
- Esc after last Check (G2): real keyboard Escape with the last reveal (finished=true) showed the montage ("Where they led" first line "Your laptop restarted that evening...") with a Continue button; reopening the kiosk shows the same montage. Flip next, not a restart of the sandbox. PASS.
- Montage truth (read against each choice set): restart lines are the only ones that say "Friday morning" (postpone: "came before your restart did... Yours was one of them"; tonight: "restarted that evening... Friday morning, yours didn't have it"; now: "Friday morning ... Yours had restarted, so it held"). No "came back on Monday" style line in any game. "Monday" appears only in the learner's own save-location situation and the Monday card. Unchosen alternatives are always labelled "The version where you ...", and each unsafe line matches the pick (reply_ask -> Fernside reply, scan_report -> "scan found nothing", download_ask -> service desk removed it, usb not exercised).
- Flip heading per beat: "Your call: the safe route" for safe picks, "Your call" otherwise, matching the picks in all five games.
- Debrief recap (G1, G5): lists only non-safe picks ("You chose X. The safer move was Y.") then the matching flip line.

## Wording note (not a failure, owner's call)
- G5 (and G3): "Yours had restarted, so it held." is scoped to the one hole, but later lines in the same montage say the laptop was compromised by the download/enable/allow picks. A fast reader may read "held" as "my laptop was fine". Option: "Yours had restarted, so that hole was shut." in `flipMontageByChoice.restart_prompt.restart_now` (scenarios/ca19_malware_and_updates/scenario.json.erb:614).
- Harness only: the step-away gate button "Check the two workstations" leaves the kiosk for the room; my driver pressed "Straight to the debrief". The "Check the two workstations" route was not exercised in this run.

## Not proved here
usb_copy, download_ask in a safe-route montage, reload during the pick phase, the twin end-to-end beyond "no sandbox, no tally, debrief reached" (G6 triage reached the Episode finished screen). Suites, merge, Rails tests, mapping drift and rubocop were not part of this task.

No code bugs found.
