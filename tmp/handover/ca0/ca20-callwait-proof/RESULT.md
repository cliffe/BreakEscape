# ca20 call waiting: live proof (burst 2)

Branch ca/ca20-call-waiting, head 22352e5eba. Keyless server from the worktree on :3831 (puma PID 520689, killed by PID after the run; :3831 confirmed free). Game row 22000, created for this run with BE_SPRITE=female_office_worker_v2. Headless Chromium, physics throttled to 20 fps (throttleFps ok, fixedStep true).

Route: ca20_trap_done seeded (attacker placement shortcut, as in tools/playtest/ca0_proofs/ca20-c12-part11.mjs), kiosk debrief to "Go to the café", Zainab's cafe_day chat (sets ca20_cafe_open), entered the café, real mouse tap on Kofi (cafe_barista) from the player's position beside him (dx -23, dy 2 px), stayed in the person-chat, closed it with its X, then clicked Answer.

Driver: tmp/handover/ca0/ca20-callwait-proof/ca20-callwait-proof.mjs. Log: run.log. Raw data: run.json.

## Checks

1. PASS. Call-waiting pill appears while the chat is open. Pill text "Lorna Easton · call waiting", no Answer button, visible at 1280x800 (rect 460,728,360x56). Shots: 03_pill_100pct_chat_open.png (100%), 04_pill_phone_size_chat_open.png (390x844). Sampled every 5 s: due=true and pill=true at 113 s after cafe_open (ca20_t_call timer is 120 s from cafe_open; the cafe_open timestamp was taken from my side, so this is approximate).

2. PASS. phone_vibrate played exactly once. Spy on window.soundManager.play logged one phone_vibrate call at 111 s after cafe_open (the pill's first frame), and the count stayed at 1 through the 156 s hold and to the close. Logged as vibrateCount 1.

3. PASS. No ringtone while the chat was open. phone_ringtone count 0 at every sample up to the close (ringtoneTimes 0 at the hold end, chatStillOpen true at 156 s).

4. PASS. After closing, the Answer banner shows and the ringtone plays. Chat closed via the real X (xCandidates 1, dialogue closed). Banner: "Lorna Easton / Lorna Easton, Merrin & Sallow / Incoming call" with green Answer and red Decline, waiting class gone (incoming-call). phone_ringtone count 1, 0 s after the close. Shot: 05_after_close_answer_banner.png.

5. PASS. Answering opens the call. Clicking Answer gave activeMinigame phone-chat, dialogue true, ring layer gone. Shot: 06_after_answer.png.

Not covered: handover step 5 (Decline, then the 30 s nudge) was not run, as it was not in the requested checks.

Other shots: 01_in_cafe.png, 02_chat_with_kofi.png.

Errors: none (errs []).

Caveats: the attacker half was seeded (ca20_trap_done) rather than played; the driver's Kofi tap used moveToNear before the real click, so the approach is not a fully manual walk. The chat uses the person-chat minigame with Kofi's hub waiting on a choice, and the pill appeared on the first sample after the due flag.
