# ca07 voicemail: handover 2 (28 Nov)

## Done and committed
- e4c59173f unit tests (7 new, test/js/social-triage-kinds.test.mjs, 27 pass).
- 53d624e5c content: audio.voiceId + 3 hidden notes objects (revealOnGlobal vm_voice_never, id vm_voice_ravinder_train / _ravinder_cloned / _lindiwe_gate) in both ca07 scenario erbs, e7/defend.json (top-level voiceObjects, read by gen_e6_e7_shells.py defend_only; generator output == repo file), schema (audio.voiceId), validator voicemail_voice_checks in scripts/validate_social/triage.rb (+ test/js/validator-social-triage-voicemail-voice.test.mjs, 6 pass, rubocop clean), trailer script CA0 note.
- 543077819 final styles + 3 TTS clips per scenario (same hashes in both: train b4b3574d..., cloned 9f65ffb2..., Lindiwe b1bc2dfd...). tts:wasted 0 for both. Validator 0 errors on both; parity test 20 pass.
- Concision check 2l: all three transcripts clean (natural voicemail speech, "Nothing for you to do", "Sorry to land this on you" are characterisation; no cuts). No re-voicing needed.

## Voice picks (samples in tmp/tts_comparison/ca07_voice_samples/)
- Ravinder genuine: Charon, en-GB. Reason: least used male in CA (2 uses); model heard "British, subtle South Asian heritage, low pitch, natural". Alternatives sampled: Sadaltager, Algieba, Achird (rav_*_1.mp3).
- Cloned: Charon, same base, style "copy made by software ... noticeably flatter, narrow pitch range, even rhythm" (final_try3_clone.mp3 is the cached clip; try1/2 are other takes).
- Lindiwe: Autonoe, en-GB, SA accent in style. Reason: 2 uses only, "natural, early 30s". Accent: Gemini does South African in only ~1 take in 4, so I re-rolled until a take judged South African (final_try3_lindiwe.mp3 is cached). Flag to CA0: audition this one.
- CA0 should listen: I judged by Gemini audio-model ratings only. Clone vs genuine difference is uncertain (primed pairwise: clone flatter, robotic 4/5; unprimed: natural). If too robotic/too similar, delete the clip (mv to tmp/delete) and re-run bin/rails "app:break_escape:tts:batch_generate[ca07_voice_ceo_defend]", copy to ca07_voice_ceo dir.

## Open
1. Live proof (step 7, NOT done): keyless :3456, headless, DISPLAY unset, check pgrep chrome-headless-shell and load < 24 first. Fresh game via tools/playtest/new-game.sh for ca07_voice_ceo_defend (and ca07_voice_ceo), proof script tools/playtest/ca0_proofs/ca07-voicemail-proof.mjs on _pl.mjs: open kiosk, open each voicemail card, press .tri-vm-play, assert POST /tts returns 200 audio/mpeg for each voiceId (the KEY risk: server serves the object by id + joined text; the 3 hidden objects exist only in the scenario copy of the NEW game, so use a fresh game), state playing, close stops, page.reload() then repeat. Also prove the hidden objects never show in the room (no sprite at all, not in inventory/UI) and validator accepts (already 0 errors). Screenshots to tools/playtest/ca0_proofs/out/. If the joined transcript match fails, fix smallest way with tests (Ruby: bin/rubocop).
2. Card durations shown (0:24, 0:38, 0:31) differ from the clips (about 0:17, 0:26, 0:20). Optional: set duration to match in both erbs + fragment (parity test) and the trailer note.
3. ruby tools/check_mapping_index_drift.rb main; dialoguelint on both scenarios (not run); report to CA0 with the lines below.

## Spoken lines (unchanged transcripts, now voiced)
- vm_voice_ravinder_train: "Hi, it's Ravinder. I'm on the train back from Leeds, so the signal comes and goes. I approved the oat flour invoices in the system before I left, so they're fine for Monday's run. Nothing for you to do. If Adaeze needs me, I'm on my mobile. Thanks."
- vm_voice_ravinder_cloned: "Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile. The Leeds site: the agent needs the deposit, eighteen thousand four hundred, before five today or it goes to the other bidder. I've emailed you about it. Keep it between us until the board announces it, and don't wait for Adaeze. I'm signing it off myself. I'm going into a meeting, so just email me when it's gone. Thanks."
- vm_voice_lindiwe_gate: "Hi, it's Lindiwe on the chilled unit. Sorry to land this on you. The Harlow driver's at the gate and says their system has our account on hold, so he's to take the cartons back. I've told him we don't pay anything at the gate. Could someone in finance ring Harlow on the number in the supplier file and find out what's going on? I'm on extension 2214, or my mobile's on the staff list. Cheers."

## Gotchas
- Heredocs with markup-looking strings are blocked: use the Write tool.
- Scratch scripts in the scratchpad (vmsamples.py, vmjudge.py, vmpair.py); sample mp3s are in the gitignored tmp/.
