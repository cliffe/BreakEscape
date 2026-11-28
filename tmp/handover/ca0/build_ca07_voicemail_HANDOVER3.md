# ca07 voicemail handover 3

Done: mapping drift 13/0 failures; dialoguelint both ca07 scenarios clean; validator 0 errors both; card durations set to 0:17, 0:26, 0:20 (measured 16.85, 26.04, 20.16 s) in both erbs and e7/defend.json (no generator emits them), parity test 20/20, commit 2fd483a56.
Proof script written, syntax-checked only, NOT run: tools/playtest/ca0_proofs/ca07-voicemail-proof.mjs <label> <gameId> <port> <outDir>.
Fresh game ready (unused): ca07_voice_ceo_defend id 14216 on :3456 (make a new one if stale; ca07_voice_ceo also needs a game and its red-team phase done before the kiosk shows the defend inbox).
Blocked: the "no other chrome-headless-shell" gate never cleared in ~35 min of polling (13-21 other headless processes, load 8-22).
Script assumptions to verify on first run: inbox rows are .mail-row[data-id]; kiosk opens via interact('training_kiosk') then .tri-start; audio detected by hooking HTMLMediaElement.play; /tts responses matched by POST to a path ending /tts.
Next: run on defend game, then full game; if /tts is not 200 audio/mpeg, inspect TtsLineResolver / TtsLineExtractor for object voice lookup of vm_voice_* ids.
