# R4 live proof 2: ca07_voice_ceo (CA0 readiness, fix/ca-readiness-r4 at 2428c9cf7a)

Setup: keyless server :3491, headless Chromium, browser slot f, BE_SPRITE=female_office_worker_v2, throttleFps(20), load 30 to 55. Five fresh games (16139 composer cut off by viewport, my driver bug; 16150, 16156, 16164, 16182 complete). Primary evidence: game 16182 (`result_run5.json`, `run5.log`, `shots/`). Game 16150 (`result_run2.json`) agrees on clock, addresses and times. Driver: `driver.mjs` plus `t02p.mjs` (the take t02_attack_run with ATTACK_HIDE removed, a scroll-into-view before each slot click, and a hook after Send), `_pl.mjs`.

Result: 1 PASS, 2 FAIL (toasts held until the kiosk closes), 3 PASS, 4 PASS.

## 1. Game clock: PASS
- Start: the clock polled from page parse reads 09:04:00, 09:04:03, 09:04:06 on consecutive 1 s polls (game 16182: 09:04:00 at el 190 ms).
- Rate: 266 samples from 09:04:00 to 09:17:15 give 3.000 game seconds per real second.
- After the attack half: 09:18 at mail close, 13:00:05 straight after the flip screen's Continue (kit_attack_done fires on the Defend stage change, so the anchor lands on Continue, not on mail close). 13:00:02 is the first sample at or past 13:00 in 16182. Same in 16150 and 16156.
- Authored mail times: the Defend triage list shows 13:05, 14:48, 15:20, 15:31, 15:44 exactly as authored (`shots/25_triage.png`, rows 26 to 30).
- Player's sent reply: the "Now it lands on you" screen shows "Time 09:15" (`shots/22_flip.png`; 09:14 in 16156). The mail client's own sent view also scans 09:15.

## 2. Toasts over the kiosk: FAIL (held until the kiosk closes)
- Objective state: after Send, `land_ceo_voice_target` and aim `red_team_aim` are both status completed (objectives dump, game 16164). So the toasts should fire at the send, with the kiosk open.
- Observed: no "Task Complete" or "Objective Complete!" element is in the DOM at any point while the kiosk is open: not after Send, not 30 s later, not on the flip screen, not on the Defend panel or triage. Notification container empty (`run5.log` notif-container n=0). Screenshots `shots/11` to `shots/30`: no toast.
- When they appear: only when I close the kiosk (X), at game clock 13:00:38, about 5 real minutes after the send. Both toasts show together, top-right, x 688 to 1204, y 109 to 240 (`shots/31_toast3.png`, `shots/32_closeK0.png`). Clear of the HUD buttons, nothing underneath is a learner button. So position is fine, timing is wrong.
- Likely cause (code read, not live-patched): `systems/notifications.js` `showsOverEpisode()` returns true only when `MinigameFramework.currentMinigame._sceneType === 'episode-runner'`. The task completes while the mail client is the top minigame (a second minigame over the kiosk), so the toast goes into `heldNotifications`. `releaseHeldNotifications()` (line ~169) then checks only `anyPanelOpen()`, not the over-episode rule, so with the kiosk still open it never releases. The fix would be to re-test `showsOverEpisode(options)` in the release poll (store the options with the held entry) or to flush when the mail client closes back to the kiosk.
- Whether a toast was expected: yes. The 5 min lateness is what the `overEpisode` comment in objectives-manager.js says it was meant to stop (ca07 blind run 07-p3).
- Related copy: the result panel says "This step ticks off when it arrives, in a moment" about Tom's reply, but the task completes at Send (objective state shows completed before any reply) and Tom's reply never appeared in 30 s of waiting in the mail client (`shots/12` to `shots/19` still show "Their reply is on its way"). The reply may only show after the client is reopened; not investigated. Minor: the sentence is misleading either way.

## 3. analyst@brightwell-foods.example: PASS
Shown wherever the scammer address is the learner's: "Send as: Your account <analyst@brightwell-foods.example>" in the composer (visible in the composer screenshot of game 16150; in 16182 see `shots/07_slot2.png` region and `result_run5.json` scan slot2) and in the result panel "here it comes to analyst@brightwell-foods.example." (`shots/19_tom_reply.png`). Scanned on every screen: it appears at slot2, after-send and reply; the Defend triage cards show only brightwellfoods.example, mailgrove.example (Ravinder private, row 3) and finance@/adaeze.okafor@brightwellfoods.example, which are the in-world senders, not the scammer.

## 4. Banned learner copy: PASS
Visible text scanned on browser, composer (red-flag lists visible, not hidden), result panel, flip, Defend panel, triage list and all five cards, in every run: no "Break Escape", "red team", "authorised exercise", "exercise" or "fictional firm". Only hit is in page source text (JS file name `exercise-station-starter.js` in the import map), not learner-visible. Internal ids `red_team_aim` and `kit_*` are not displayed.

## Other observations
- 800 px high viewport: the composer's Pretext/blank area is cut off by the Red flags panel, so the "which payment" blank has to be scrolled into view (first run failed on this; the take hides the red-flag lines). A learner on a short screen has to scroll inside the composer. Not tested at larger viewports.
- No console errors or page errors in run 5.

## Not done
Defend verdicts, step-away, Graham pick, debrief and credits. Reopening the mail client to see whether Tom's reply arrives.

## Cleanup
Server :3491 (pid 4118308) stopped by pid; browser lock confirmed free; no db tasks, no game-row edits, no code changes.
