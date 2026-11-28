# ca07 voicemail handover 3

Done: mapping drift 13/0 failures; dialoguelint both ca07 scenarios clean; validator 0 errors both; card durations set to 0:17, 0:26, 0:20 (measured 16.85, 26.04, 20.16 s) in both erbs and e7/defend.json (no generator emits them), parity test 20/20, commit 2fd483a56.
Proof script written, syntax-checked only, NOT run: tools/playtest/ca0_proofs/ca07-voicemail-proof.mjs <label> <gameId> <port> <outDir>.
Fresh game ready (unused): ca07_voice_ceo_defend id 14216 on :3456 (make a new one if stale; ca07_voice_ceo also needs a game and its red-team phase done before the kiosk shows the defend inbox).
Blocked: the "no other chrome-headless-shell" gate never cleared in ~35 min of polling (13-21 other headless processes, load 8-22).
Script assumptions to verify on first run: inbox rows are .mail-row[data-id]; kiosk opens via interact('training_kiosk') then .tri-start; audio detected by hooking HTMLMediaElement.play; /tts responses matched by POST to a path ending /tts.
Next: run on defend game, then full game; if /tts is not 200 audio/mpeg, inspect TtsLineResolver / TtsLineExtractor for object voice lookup of vm_voice_* ids.

## Update (after coordinator unblocked the gate; run 4, defend game 14216, log in scratchpad run4.log)
- Fixed selectors: kiosk needs two clicks first (button "Start", then "Open the voicemail"), then rows are .mail-row[data-id]. 17 PASS / 12 FAIL.
- PASS: kiosk opens, 3 voicemail messages selectable, card idle with "Play voicemail" control, second-press/other-message/close stop checks, vm_voice_* sprites exist but visible:false (room, kiosk open, after plays).
- FAIL (all 3 cards): after pressing play the card goes loading -> idle within 15 s and NO POST /tts is sent (state idle, status empty, no VM_UNAVAILABLE note). So the open question is client side before the fetch: loadVoicemailPlayer() import, player.play() returning early (enabled false / empty text), or onEnded firing at once. Console tail dump was just added to the script (step "console tail"); next run shows it.
- Not yet done: reload section (title screen after reload must be dismissed: loop now waits for no activeMinigame), full ca07_voice_ceo run (needs red-team phase first), screenshots reviewed (defend_*_idle/playing.png in tools/playtest/ca0_proofs/out/ca07/).
- Run browsers as: DISPLAY= nohup flock $S/ca0_browser.lock timeout 1200 node <proof> ... (queue wait can be 10+ min; a run takes ~6 min).

## Update 28 Nov (fix agent)
- Run-4 "loading -> idle, no POST /tts" was a PROOF bug, not the engine: the reader renders its rows behind the Brief step, the proof never pressed .tri-start, and press() swallowed the Playwright timeout on the hidden button. The click handler never ran (temporary console.log showed no click-time calls). The re-render/clearKindTimers hypothesis is falsified. Proof now presses Start, and press() logs a FAIL if the click fails.
- Real engine bug found by the proof after that: opening an EMAIL from a playing voicemail did not stop it (paneRenderer returns null for emails, so renderKindSurface/clearKindTimers never ran). Fixed in inbox-triage-minigame.js paneRenderer; test added in social-triage-kinds.test.mjs (fails before, passes after). Commit 303419184.
- Proof also now dismisses the Mission Brief popup after reload (intended behaviour) and requires a fresh /tts after reload.
- Run 5 (defend 14216): 32 PASS, 8 FAIL = 3x email-stop (fixed) + 5 reload-section (proof). Core: POST /tts 200 audio/mpeg for all 3 vm_voice_* lines, playing state, second-press stop, close stop, hidden objects never visible.
- Full game: fresh ca07_voice_ceo id 14265 made with --set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip"]} --set phish_ceo_voice_target_attempts=1 (defend seed from the takes). Re-runs: logs run6 (full) and run7 (defend2) in the scratchpad.
- Run 6 (full game 14265, after email-stop fix): 36 PASS, 6 FAIL, all in the reload section (session-resume-overlay blocked the kiosk; proof only). Run 7 (defend 14216): 36 PASS, same 6 reload FAILs. Core steps, email-stop and hidden-object checks pass on both games. Commits: 303419184 (fix + test), a3e14434f, 8c5ba46f3 (proof resume handling).
- Still queued at stop: run8 (full2, game 14265) and run9 (defend3, game 14216), logs in scratchpad run8.log / run9.log; each should show 0 FAILs if the resume-overlay handling works. If the reload part still fails, inspect #session-resume-overlay markup (the Resume control may need a different selector).
- Tests: social-triage-kinds + social-triage-ui 56/0 (new email-stop test fails without the fix); full bin/test-js 1172 passed 0 failed (before the new test); validator 0 errors on both ca07; mapping drift 13/0.
