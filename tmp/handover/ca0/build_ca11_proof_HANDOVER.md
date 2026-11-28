# ca11 sign-off gate live proof: handover (28 Nov, 01:5x)
Status: NOT RUN. The machine never had a free slot in ~30 min: other sessions' ca07-voicemail-proof (games 14216, repeated runs), person-pretext-reload-proof (14226), ca20 video dry runs and lth render kept pgrep non-empty, and load sat at 12-24.
Script tools/playtest/ca0_proofs/ca11-signoff-gate-proof.mjs is unchanged by me (committed earlier; tested only to first click).
Games: F 14192 (ca11_misdirected_data), T 14193 (ca11_misdirected_data_defend), both fresh and unplayed.
Run: unset DISPLAY; nohup timeout 1500 node tools/playtest/ca0_proofs/ca11-signoff-gate-proof.mjs F 14192 3456 tools/playtest/ca0_proofs/out/r4b_ca11_F > <log> 2>&1 &
then the same with T 14193 ... out/r4b_ca11_T. Results: grep -E "^(F|T)[0-9a-z-]+ " log; F_result.json / T_result.json in out dirs.
I stopped my own waiter tasks; no unattended run is queued.
