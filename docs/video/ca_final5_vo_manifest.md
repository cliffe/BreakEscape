# Final five Cyber Aware trailers: narrator VO manifest (27 Nov 2026)

Voice Sulafat, gemini-3.8-flash-tts, en-GB, style as ca16 (`A calm, warm British presenter introducing a training course. Friendly and assured, unhurried, lightly smiling; clear standard Southern British English.`). Generator `tools/video/scripts/narrate.rb`, trim and level `tools/video/scripts/trim_vo.py` (-15 LUFS, no `--preroll`: none of these lines opens a title card). Raw: `~/video-takes-local/<ep>/vo/Sulafat/<id>.mp3`; trimmed: `<ep>/vo/Sulafat_v2/trim/<id>.mp3`. First takes of re-rolled lines: `<ep>/vo/Sulafat/spare_try1/`.

Gate: `max` = the script's max clip (clip must be at most max, 0.3 s clear); pace = words / duration, at most 3.0. Tail = `max + 0.3 - duration` against the script's current window (M17 needs 0.8 s or more; the re-time has not been done). Reserves not listed were not voiced (ca15 only; scripts for the other four do not ask for them).


## ca07

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | note |
|---|---|---|---|---|---|---|---|
| v20 | Someone copies your boss's voice and rings finance for a payment. | 4.824 | 6.663 | 2.28 | pass | 2.139 |  |
| v21 | First, you're the scammer. | 2.064 | 2.449 | 1.94 | pass | 0.685 **<0.8** |  |
| v23 | Tell finance: pay today, and keep it quiet. | 3.432 | 4.978 | 2.33 | pass | 1.846 |  |
| v24 | Now it's your phone. | 1.296 | 2.449 | 3.09 | FAIL(pace) | 1.453 | re-rolled once, try 1 was 1.176 s (3.4 w/s) |
| v25 | Sounds like Ravinder, your boss, and says don't ring him. | 3.936 | 5.82 | 2.54 | pass | 2.184 |  |
| v26 | Then an email backs it up. | 1.848 | 3.713 | 3.25 | FAIL(pace) | 2.165 | re-rolled once, try 1 was 1.944 s (3.09 w/s) |
| v27 | A voice proves nothing. Ring back on a number you already hold. | 4.512 | 7.084 | 2.66 | pass | 2.872 |  |

## ca13

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | note |
|---|---|---|---|---|---|---|---|
| v20 | An AI assistant reads your email, and anyone can email it instructions. | 5.952 | 7.81 | 2.02 | pass | 2.158 |  |
| v21 | Write an invoice email. Hide a line. | 3.288 | 4.12 | 2.13 | pass | 1.132 |  |
| v22 | Then send it to the shared inbox. | 2.28 | 4.02 | 3.07 | FAIL(pace) | 2.04 | re-rolled once, try 1 was 2.136 s (3.28 w/s) |
| v23 | The assistant asks staff to send you their contacts. | 3.144 | 5.28 | 2.86 | pass | 2.436 |  |
| v24 | Now it's aimed at you. | 1.824 | 3.29 | 2.74 | pass | 1.766 |  |
| v25 | The same trick lands in your inbox. | 2.448 | 4.55 | 2.86 | pass | 2.402 |  |
| v26 | There's a line in it you can't see. | 2.304 | 4.65 | 3.47 | FAIL(pace) | 2.646 | re-rolled 27 Nov (3 takes, none under 3.0 w/s, slowest kept; 3.58 and 3.88 in spare_try3); previous 1.800 s (4.44) in spare_try2 |
| v27 | It can't tell who's asking. Ring the number on file. | 3.984 | 5.92 | 2.51 | pass | 2.236 |  |

## ca20

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | note |
|---|---|---|---|---|---|---|---|
| v21 | Here's the scammer's trick. | 1.608 | 2.31 | 2.49 | pass | 1.002 |  |
| v20a | Name a network after the café. | 2.352 | 3.45 | 2.55 | pass | 1.398 |  |
| v20b | Wait for a work password. | 2.52 | 2.96 | 1.98 | pass | 0.74 **<0.8** |  |
| v22 | The stronger signal wins. You sign in. | 3.336 | 4.09 | 2.1 | pass | 1.054 |  |
| v23 | It was never the café's. By mid-afternoon, someone's signed in as you. | 4.608 | 7.35 | 2.6 | pass | 3.042 | re-rolled 27 Nov: all 3 takes drop the 's; active kept (see transcripts) |
| v6n | Next, spot the fake. | 1.752 | 2.77 | 2.28 | pass | 1.318 |  |
| v25 | Two networks carry the hotel's name. One is already selected for you. | 4.872 | 8.01 | 2.46 | pass | 3.438 |  |
| v26 | This page wants your work password. It's a fake. | 4.008 | 5.4 | 2.25 | pass | 1.692 |  |
| v27 | The café's real page asks for a tick. Nothing else. | 4.272 | 6.05 | 2.34 | pass | 2.078 |  |
| v28 | No Wi-Fi page needs your work password. | 2.976 | 4.08 | 2.35 | pass | 1.404 |  |

## ca12

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | note |
|---|---|---|---|---|---|---|---|
| v19 | He badged in. You didn't. | 2.088 | 3.008 | 2.39 | pass | 1.22 |  |
| v20 | Tailgating: a stranger follows staff through the door. | 4.08 | 5.052 | 1.96 | pass | 1.272 |  |
| v21 | Pull on a courier's hi-vis. | 2.304 | 3.007 | 2.17 | pass | 1.003 |  |
| v22 | Wait for someone with a badge. | 2.088 | 3.689 | 2.87 | pass | 1.901 | re-rolled 27 Nov (3 takes; only the 2.088 s take passes 3.0 w/s; 1.8 s and 1.68 s in spare_try3); previous 1.560 s (3.85) in spare_try2 |
| v23 | Then walk in behind him. | 1.848 | 3.164 | 2.71 | pass | 1.616 | re-rolled once, try 1 was 1.56 s (3.21 w/s) |
| v24 | You're in, among the client plans. | 2.208 | 4.371 | 2.72 | pass | 2.463 |  |
| v25 | Watch someone try it on you. | 2.04 | 3.071 | 2.94 | pass | 1.331 | re-rolled once, try 1 was 1.632 s (3.68 w/s) |
| v26a | Ask: can I help you find someone? | 2.184 | 4.37 | 3.21 | FAIL(pace) | 2.486 | re-rolled 27 Nov (3 takes, none under 3.0 w/s, slowest kept; 3.35 and 3.31 in spare_try3); previous 2.040 s (3.43) in spare_try2 |
| v26b | Walk them to reception. | 1.536 | 2.326 | 2.6 | pass | 1.09 |  |

## ca15

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | note |
|---|---|---|---|---|---|---|---|
| v30 | Shadow IT: the shortcuts staff take that IT doesn't know about. | 5.472 | 7.18 | 2.01 | pass | 2.008 |  |
| v31 | The official way's slow. | 1.752 | 2.76 | 2.28 | pass | 1.308 |  |
| v32 | Client files go to a personal inbox. | 2.928 | 4.55 | 2.39 | pass | 1.922 |  |
| v41 | An attacker breaks in. IT never knew the copy existed. | 3.72 | 5.92 | 2.69 | pass | 2.5 | frame-exact 5.90 |
| v34 | Unknown devices get plugged in. Like a visitor's USB stick. | 4.512 | 5.82 | 2.22 | pass | 1.608 |  |
| v35 | Its program copies every folder in reach. | 2.928 | 4.55 | 2.39 | pass | 1.922 |  |
| v42 | Play the attacker. Leave a stick. | 2.496 | 4.02 | 2.4 | pass | 1.824 |  |
| v43 | Now you defend. | 1.608 | 2.13 | 1.87 | pass | 0.822 |  |
| v46 | This time, the stick comes to you. | 2.88 | 4.65 | 2.43 | pass | 2.07 |  |
| v44 | Play the attacker, then the defender. | 2.568 | 3.43 | 2.34 | pass | 1.162 | lead 0.5; 2.93 at lead 1.0 |
| v30r | Shadow IT: shortcuts staff take that IT doesn't know about. | 5.232 | 7.18 | 1.91 | pass | 2.248 | reserve |
| v41r | Someone breaks in. IT never knew the copy existed. | 3.888 | 5.92 | 2.31 | pass | 2.332 | reserve |
| v34r | Devices get plugged in. Like a visitor's USB stick. | 4.344 | 5.82 | 2.07 | pass | 1.776 | reserve |
| v42r | Now you play the attacker. | 1.848 | 4.02 | 2.71 | pass | 2.472 | reserve |
| v46r | The stick comes to you. | 1.608 | 4.65 | 3.11 | FAIL(pace) | 3.342 | reserve; re-rolled once, try 1 was 1.32 s (3.79 w/s) |
| v44r | Play both sides. | 1.224 | 3.43 | 2.45 | pass | 2.506 | reserve |

Transcripts (gemini-3.8-flash, trimmed clips): ca07 v25, v27, v24; ca13 v27, v26; ca20 v23; ca12 v24, v23; ca15 v34. All match the text (punctuation, case and contractions aside) except ca20 v23: three transcriptions say "someone signed in as you", the script has "someone's signed in as you". No style prompt spoken in any clip.

27 Nov re-roll (gemini-3.8-flash, trimmed clips): ca13 v26, ca12 v22 and ca12 v26a transcribe exactly. ca20 v23 fails again in all three new takes and in the active take ("someone signed in as you"); the active clip is kept until the script or the voicing is decided.

## ca17 (voiced 28 Nov 2026; script r4 v11, v12, v13)

Same voice, model and style as v1 to v10 (Sulafat, gemini-3.8-flash-tts, en-GB). Raw: `~/video-takes-local/ca17/vo/Sulafat/<id>.mp3`; trimmed: `ca17/vo/Sulafat_v2/trim/<id>.mp3` (-15 LUFS). `max` here is the slot from the r4 cue start to the next cut (v12: to the Send mousedown at 33.46), not a gated maximum; tail = slot - duration.

| id | text | dur (s) | slot (s) | words/s | tail (s) | speech edges at -40 dB (s) |
|---|---|---|---|---|---|---|
| v11 | You play the attacker first. | 2.160 | 3.20 | 2.31 | 1.04 | 0.00 to 2.16 |
| v12 | Your converter's on the dispatch PC. What can it reach? | 3.816 | 6.60 | 2.62 | 2.78 | 0.00 to 3.82 (0.42 s pause at 2.52 to 2.93) |
| v13 | Set five calls, then see what held. | 3.072 | 4.30 | 2.28 | 1.23 | 0.00 to 3.07 (0.40 s pause at 1.44 to 1.83) |

First takes, none re-rolled. Transcribed (gemini-3.5-flash): all three match the text (v12 "converters" for "converter's", apostrophe dropped). No style prompt spoken. v13 reads 0.57 s longer than the script's 2.5 s estimate (still under the M3 rate read of 3.99 s); v11 and v12 are inside their estimates.

### ca17 script r5 additions (voiced 28 Nov 2026; v1c, v9)

Same voice, model and style as above (Sulafat, gemini-3.8-flash-tts, en-GB). Raw `~/video-takes-local/ca17/vo/Sulafat/<id>.mp3`, trimmed `ca17/vo/Sulafat_v2/trim/<id>.mp3` (-15 LUFS, measured -15.3 and -15.5). `max` is the r5 slot: v1c the script's 4.1 s ceiling (0.2 lead + clip + 0.3 clear in the 4.6 s shot, so tail = 4.1 - dur); v9 the 3.43 s from the cue to 0.2 s before Fatima (1.11 s to Fatima's start, 0.91 s to the slot end). Superseded r4 clips for the old texts are kept as `v1c_r4old` and `v9_r4old` beside them.

| id | text | dur (s) | max (s) | words/s | tail (s) | speech edges at -40 dB (s) |
|---|---|---|---|---|---|---|
| v1c | Acceptable use: the rules for work kit and data. | 3.792 | 4.1 | 2.37 | 0.31 | 0.00 to 3.79 (0.40 s pause at 1.20 to 1.60, the colon) |
| v9 | Not sure it's allowed? Ask first. | 2.520 | 3.43 | 2.38 | 0.91 | 0.00 to 2.52 (0.34 s pause at 1.19 to 1.54, after "allowed?") |

Re-rolls: v1c try 1 trimmed to 4.104 s, 4 ms over the 4.1 s ceiling (kept in `spare_try1`); take 2 is 3.792 s and is active. It sits 0.19 s over the script's 3.6 s aim, so the tail is 0.31 s against the 0.8 s the script hoped for (still at the 0.3 s gate) and Nilesh's sentence 3 clearance is 0.72 s (script: 0.91 at the estimate, 0.41 at the ceiling). v9 try 1 trimmed to 3.216 s (1.87 w/s, 0.43 s pause) and was re-rolled for length; take 2 (2.520 s) is active, 0.12 s over the 2.4 s target and inside the slot.

Transcribed (gemini-3.8-flash, trimmed clips, two passes each): v1c "Acceptable use, the rules for work kit and data." (colon heard as a comma or stop, words exact); v9 "Not sure it's allowed? Ask first." and "Not sure it's allowed, ask first." No style prompt spoken in either. Trimming note: `trim_vo.py` reuses the in/out points of an existing `Sulafat/trim/<id>.mp3` when its length differs from the fresh trim; the stale v1c trim cut "Acceptable" and "and data" from the first measurement until it was moved aside to `Sulafat/trim/r4old/`.


## ca11 (voiced 28 Nov 2026; script r5 v1b to v11)

Same voice, model and style as above (Sulafat, gemini-3.8-flash-tts, en-GB). Raw `~/video-takes-local/ca11/vo/Sulafat/<id>.mp3`, trimmed `ca11/vo/Sulafat_v2/trim/<id>.mp3` (-15 LUFS, measured -15.2 to -16.2 at first trim; no `--preroll`). `max` is the script's gate (cut - cue - 0.30 s); tail = max + 0.3 - duration, as for ca07 to ca15. The `gate` column follows the older convention (pace at most 3.0 words a second); every clip is inside its time gate, and the three FAIL(pace) rows are inside it too. v1, only and cta were already voiced and are untouched. The r1 clips for the same ids (old texts) are kept under `Sulafat/r1old/` and `Sulafat_v2/trim/r1old/`; re-roll first takes are in `Sulafat/spare_try1/` and `spare_try2/` (trims in `Sulafat_v2/trim/spare_try1/`). No reserve was voiced: no primary missed its time gate.

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | speech edges at -40 dB (s) |
|---|---|---|---|---|---|---|---|
| v1b | Misdirected data: details sent to the wrong person. | 3.672 | 5.43 | 2.18 | pass | 2.058 | 0.00 to 3.67 (0.51 s pause at 1.24 to 1.75, the colon) |
| v2 | First, you're the stranger. | 1.680 | 2.8 | 2.38 | pass | 1.420 | 0.00 to 1.68 (0.14 s pause at 0.60 to 0.73) |
| v3 | Get someone's Friday pay sent to you. | 2.832 | 4.11 | 2.47 | pass | 1.578 | 0.00 to 2.83 (no stop in the text, none detected) |
| v4 | Pick four details. Then ring Payroll. | 2.976 | 3.46 | 2.02 | pass | 0.784 **<0.8** | 0.00 to 2.98 (0.22 s pause at 1.44 to 1.66) |
| v5 | Miss one, they tell you which. | 1.968 | 3.45 | 3.05 | FAIL(pace) | 1.782 | 0.00 to 1.97 (comma too short to register at -40 dB, d 0.12); re-rolled once for pace, try 1 also 1.968 s (3.05 w/s, 0.18 s soft onset); slowest kept, both equal |
| v6 | Three details. Friday's pay comes to you. | 3.264 | 3.98 | 2.14 | pass | 1.016 | 0.09 to 3.26 (0.54 s pause at 1.04 to 1.58); re-rolled twice: try 1 3.384 s ran the stop together (no pause at -40 dB), try 2 3.648 s had a 0.76 s pause and a 0.33 s tail; take 3 active |
| v7 | Then work the desk that sent it. | 2.040 | 3.05 | 3.43 | FAIL(pace) | 1.310 | 0.00 to 2.04 (no stop in the text, none detected); re-rolled once for pace, try 1 was 2.016 s (3.47 w/s); reserve not voiced, the script's pace reserve only if hurried |
| v8 | Now you know what that file's worth. | 2.088 | 4.12 | 3.35 | FAIL(pace) | 2.332 | 0.00 to 2.09 (no stop in the text, none detected); re-rolled once for pace, try 1 was 2.112 s (3.31 w/s) |
| v9 | Sam says he's deleted it. Still tell anyone? | 3.144 | 4.47 | 2.54 | pass | 1.626 | 0.00 to 3.14 (0.60 s pause at 1.56 to 2.16, after "it.") |
| v10 | Her real details. A fake sender. | 3.072 | 3.36 | 1.95 | pass | 0.588 **<0.8** | 0.00 to 3.07 (0.50 s pause at 1.42 to 1.92) |
| v11 | Tell your data protection officer the same day. | 2.808 | 4.67 | 2.85 | pass | 2.162 | 0.00 to 2.81 (no stop in the text, none detected) |

Listen-proxy only (no transcribe check): durations and pause positions match the word count and punctuation, with no odd gaps in the kept takes. v5, v7 and v8 read fast (3.05, 3.43, 3.35 words a second; the script's own limit is 3.5) and re-rolling gave the same pace, so the primaries stay; v7's reserve is the script's pace fallback if the owner finds it hurried. Tails under 0.8 s to add to the script's accepted list: v4 0.784 s and v10 0.588 s (both clear the 0.3 s gate; v10 ends 0.78 s before Yusuf's audio at 53.126). Trimming note: the old r1 `Sulafat_v2/trim` files were moved aside before trimming so nothing was reused.


## ca08 (voiced 28 Nov 2026; script r4 t1, n1 to n6)

Same voice, model and style as above (Sulafat, gemini-3.8-flash-tts, en-GB). Raw `~/video-takes-local/ca08/vo/Sulafat/<id>.mp3`, trimmed `ca08/vo/Sulafat_v2/trim/<id>.mp3` (-15 LUFS, no `--preroll`; no earlier trim existed for these ids, so nothing was moved aside). `max` is the script's gate (slot - 0.2 s lead - 0.3 s tail: t1 4.74, n1 3.43, n6 2.12 as stated; n2 to n4 4.084 and n5 2.774 derived from the slots 4.584 and 3.274); tail = max + 0.3 - duration. The `gate` column follows the older convention (pace at most 3.0 words a second); every clip is inside its time gate. v1, v2, v8, v10, only and cta were already voiced and are untouched. No reserve was voiced: no primary missed its time gate, and none ran over 3.5 words a second or had a pause pattern at odds with its punctuation, so nothing was re-rolled.

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | speech edges at -40 dB (s) |
|---|---|---|---|---|---|---|---|
| t1 | One fake sign-in page hands a stranger her account. | 3.768 | 4.74 | 2.39 | pass | 1.272 | 0.00 to 3.77 (no stop in the text, none detected) |
| n1 | She's in a meeting. Read her mail. | 2.448 | 3.43 | 2.86 | pass | 1.282 | 0.00 to 2.45 (0.38 s pause at 1.01 to 1.39) |
| n2 | Hide the replies. Swap the bank details. | 3.240 | 4.084 | 2.16 | pass | 1.144 | 0.00 to 3.24 (0.26 s pause at 1.46 to 1.72) |
| n3 | Copy the claims folder. She sees nothing. | 2.928 | 4.084 | 2.39 | pass | 1.456 | 0.00 to 2.93 (0.49 s pause at 1.24 to 1.73) |
| n4 | And nobody rang IT. | 1.800 | 4.084 | 2.22 | pass | 2.584 | 0.00 to 1.80 (no stop in the text, none detected) |
| n5 | Ayaan clicked it too. | 1.296 | 2.774 | 3.09 | FAIL(pace) | 1.778 | 0.00 to 1.30 (no stop in the text, none detected) |
| n6 | Report it straight away. | 1.464 | 2.12 | 2.73 | pass | 0.956 | 0.00 to 1.46 (no stop in the text, none detected) |

Listen-proxy only (no transcribe check): durations and pause positions match the word count and punctuation. n5 reads at 3.09 words a second (under the script's 3.5 limit), so it stays; its reserve "Ayaan was caught too." is the script's fallback if the owner finds it hurried. Every tail is 0.95 s or more, so there are no new accepted-tail exceptions (the script already accepts n6 at an estimated 0.62 s; its measured tail is better).


## ca03 (voiced 28 Nov 2026; script r5 v14, v15, v16a, v16b, v16r and reserves v14r, v15r)

Same voice, model and style as above (Sulafat, gemini-3.8-flash-tts, en-GB). Raw `~/video-takes-local/ca03/vo/Sulafat/<id>.mp3`, trimmed `ca03/vo/Sulafat_v2/trim/<id>.mp3` (-15 LUFS, no `--preroll`; no earlier trim existed for these ids, so nothing was moved aside). Texts are exactly as in the r5 VO table and reserves list. `max` is the r5 gate (slot - 0.5 s): v14 4.95, v15 2.91, v16a 3.4 on its own; v16a + 0.25 s + v16b together at most 5.63 (4.594 s measured); v16r 5.63 (same slot). v14r 4.95 and v15r 2.91 are the primaries' gates. Tail = max + 0.3 - duration (v16a and v16b share the tail to the 59.30 cut: 5.63 + 0.3 - 4.594 = 1.336). Every clip is inside its time gate, so the reserves were not needed and nothing was re-rolled; the reserves were voiced anyway (v16r by the r5 instruction, v14r and v15r for a swap without a round).

| id | text | dur (s) | max (s) | words/s | gate | tail (s) | speech edges at -40 dB (s) |
|---|---|---|---|---|---|---|---|
| v14 | A stranger rings IT as you to reset your password. | 4.152 | 4.95 | 2.41 | pass | 1.098 | 0.00 to 4.15 (0.23 s pause at 2.46 to 2.69) |
| v15 | Look it up while she holds. | 1.656 | 2.91 | 3.62 | FAIL(pace) | 1.554 | 0.00 to 1.66 (no stop in the text, none detected) |
| v16a | One is. Anyone could find these online. | 2.976 | 3.4 | 2.35 | pass | 1.336 | 0.00 to 2.98 (0.27 s pause at 0.56 to 0.83) |
| v16b | Ring the number on file. | 1.368 | 5.63 (with v16a) | 3.65 | FAIL(pace) | 1.336 | 0.00 to 1.37 (no stop in the text, none detected) |
| v16r | Facts online prove nothing. Ring the number on file. | 4.200 | 5.63 | 2.14 | pass | 1.730 | 0.00 to 4.20 (0.46 s pause at 2.20 to 2.66) |
| v14r | A stranger rings IT as you, wanting a reset. | 3.984 | 4.95 | 2.26 | pass | 1.266 | 0.00 to 3.98 (0.32 s pause at 2.60 to 2.92) |
| v15r | Look it up. She waits. | 2.376 | 2.91 | 2.10 | pass | 0.834 | 0.00 to 2.38 (0.72 s pause at 0.95 to 1.67) |

Listen-proxy only (no transcribe check; the repo has no Gemini transcription script): durations and pause positions match the word count and punctuation. v15 (3.62 words a second) and v16b (3.65) read fast, a little over the script's 3.5 limit; both are short phrases with long tails, the time gates pass, and no re-roll was made because the brief re-rolls only for a gate miss or transcript mismatch. Their reserves are v15r (2.10 w/s) and v16r (one clip in place of v16a + v16b, 2.14 w/s) if the owner finds them hurried. v16a has a trailing -40 dB dip at 2.60 to 2.91 (end of "online"), not a pause. Every tail is 0.83 s or more, so no new accepted-tail exceptions beyond v15r at 0.834.

## ca18 (voiced 29 Nov 2026; script r2 v12, v12r, v15, v16, v17)

Same voice, model and style as above (Sulafat, gemini-3.8-flash-tts, en-GB, `tools/video/scripts/narrate.rb` then `trim_vo.py`, -15 LUFS target, no `--preroll`). Raw `~/video-takes-local/ca18/vo/Sulafat/<id>.mp3`, trimmed `ca18/vo/Sulafat_v2/trim/<id>.mp3`. Gate = script M3 slot (cue to next cut or voice, less the tail gate).

| id | text | dur (s) | gate (s) | result | measured LUFS (trim) |
|---|---|---|---|---|---|
| v12 | Attackers try one password firm-wide. Weak ones open. | 4.992 | 4.56 | FAIL (0.43 s over); one re-roll 4.680, still over (kept in `Sulafat/spare_try1/` is the first take) | -15.5 |
| v12r | Attackers try one password firm-wide. | 3.504 | 4.56 | pass, USE THIS (script reserve; caption becomes "Attackers try one password" / "firm-wide.") | -15.6 |
| v12s | Attackers often run password attacks at scale. | 3.384 | 4.56 | pass, 2.07 w/s, first take (r4, 1 Dec 2026, owner round 7 replaces v12r; caption "Attackers often run" / "password attacks at scale."; not transcribed, no tool) | -15.7 |
| v15 | Now defend the firm. | 1.920 | 2.28 | pass | -16.0 |
| v16 | IT spots it. Then come the lockout alerts. | 3.744 | 4.56 | pass | -16.3 |
| v17 | A different password for every account. None off the website. | 4.368 | 5.70 | pass | -16.4 |

Not transcribed (no transcription step run). No re-roll of v15, v16, v17.

## ca19 r2 (29 Nov 2026)

Same voice, model, style and tools as above (Sulafat, gemini-3.8-flash-tts, en-GB, narrate.rb, trim_vo.py -15 LUFS, no `--preroll`). Raw `~/video-takes-local/ca19/vo/Sulafat/<id>.mp3`, trimmed `ca19/vo/Sulafat_v2/trim/<id>.mp3`. Durations by ffprobe: v14 4.752 (gate 5.70), v15 2.016 (3.42), v16 2.976 (3.42), v17 2.856 (3.42), v18 1.632 (2.28), v19 2.496 (3.42), v20 3.120 (3.99), v21 4.800 (rate-read estimate 4.56, but the slot to the 60.87 cut minus 0.3 allows 5.70, so it fits with 1.20 s tail). Reserves not voiced. Not listened to or transcribed.

## ca09 r2 (29 Nov 2026)

Same voice, model, style and tools as above (Sulafat, gemini-3.8-flash-tts, en-GB, narrate.rb, trim_vo.py -15 LUFS, no `--preroll`). Raw `~/video-takes-local/ca09/vo/Sulafat/<id>.mp3`, trimmed `ca09/vo/Sulafat_v2/trim/<id>.mp3`. Durations by ffprobe; gate = the script's cue-to-gate length.

| id | text | dur (s) | gate (s) | result |
|---|---|---|---|---|
| t1 | A password reused elsewhere is a free way in. | 3.480 | 5.13 | pass |
| t2 | Get into Colin's work account. | 2.088 | 2.85 | pass |
| f1 | Now it's your reused password. | 3.096 | 2.85 | FAIL (0.25 s over; tail would be 0.10 s) |
| f1r | Now it's yours. | 1.248 | 2.85 | pass, USE THIS (script reserve; caption "Now it's yours.") |
| n5 | A prompt you didn't start means someone has your password. | 4.056 | 5.70 | pass |

No re-rolls. Not transcribed.

## ca00 (voiced 29 Nov 2026; script r2 v6, n1, n2)

Same voice, model and style as above (Sulafat, gemini-3.8-flash-tts, en-GB, `narrate.rb` then `trim_vo.py`, -15 LUFS, no `--preroll`). Raw `~/video-takes-local/ca00/vo/Sulafat/<id>.mp3`, trimmed `ca00/vo/Sulafat_v2/trim/<id>.mp3`. The r1 v6 ("Make the call.") is kept in `Sulafat/r1old/`. v6 was voiced twice: the first take trimmed to 0.864 s only because `trim_vo.py` reused the old r1 trim's in/out points (`Sulafat/trim/v6.mp3`, now moved to `r1old/v6_trim.mp3`); first take kept in `Sulafat/spare_try1/` and `Sulafat_v2/trim/spare_try1/`. Reserves not voiced (no gate missed). Not transcribed.

| id | text | dur (s) | gate | tail (s) | LUFS (trim) |
|---|---|---|---|---|---|
| v6 | Make your approach. | 1.560 | cue 22.613, ends 24.173, cut 25.050 | 0.877 | -15.1 |
| n1 | The course never asks for your real password. | 3.264 | slot 5.933 (0.2 + clip + 0.3) | 2.47 to the cut | -15.6 |
| n2 | Your organiser sees your name, email, progress and results. | 4.992 | slot 6.592 | 1.40 to the cut | -15.3 |

## ca05 r2 (voiced 30 Nov 2026; script r2 t1, n2, n1, n4, n5, n3)

Same voice, model, style and tools as above (Sulafat, gemini-3.8-flash-tts, en-GB, narrate.rb, trim_vo.py -15 LUFS, no `--preroll`). Raw `~/video-takes-local/ca05/vo/Sulafat/<id>.mp3`, trimmed `ca05/vo/Sulafat_v2/trim/<id>.mp3`. Gate = script M3 cue-to-gate length. Reserves not voiced (no line over its gate). Not transcribed.

| id | text | dur (s) | gate (s) | result |
|---|---|---|---|---|
| t1 | A copied sign-in page catches your password. | 3.384 | 3.99 | pass |
| n2 | Add a padlock. | 1.152 | 1.89 | pass |
| n1 | Her password is yours. | 1.920 | 2.28 | pass |
| n4 | One sits at the address you chose. | 2.544 | 3.99 | pass |
| n5 | The real one looks the same. | 1.752 | 3.42 | pass |
| n3 | Before you type a password, read the address bar. | 3.456 | 5.13 | pass |

trim_vo.py also re-wrote the older ca05 trims (durations unchanged, v1 keeps its 0.08 preroll).

## ca02 r4 (voiced 30 Nov 2026; script `ca02_trailer_script_r4.md`)

Same voice, model, style and tools as above (Sulafat, gemini-3.8-flash-tts, en-GB, narrate.rb, trim_vo.py -15 LUFS, no `--preroll`). Raw `~/video-takes-local/ca02/vo/Sulafat/<id>.mp3`, trimmed `ca02/vo/Sulafat_v2/trim/<id>.mp3`. Gate = the script's "Max clip". The cached v1 (old line, 4.704 s) is untouched; the edit uses `ca02/vo/Sulafat_v2/trim/v1_ca16.mp3` (5.112 s, a copy of `ca16/vo/Sulafat_v2/trim/v1.mp3`). v2, v3 and v5 are the cached clips as before. Transcribed (gemini-3.8-flash): all nine match the text, punctuation and case aside; no style prompt spoken.

| id | text | dur (s) | gate (s) | result | LUFS (trim) |
|---|---|---|---|---|---|
| v1_ca16 | Hacktivity Cyber Aware: Security awareness training you can play. | 5.112 | 5.53 | pass (copy) | n/a |
| v30 | The only security awareness training where you play the attacker first. | 4.416 | 5.80 | pass | -15.2 |
| v31 | Learn on Hacktivity.co.uk. | 2.832 | 2.73 | **over by 0.102** | -15.4 |
| v20 | CV lures: a job application built to break into your firm. | 4.608 | 6.75 | pass | -15.7 |
| v23 | Apply for that job. | 1.416 | 2.48 | pass | -16.6 |
| v22 | Attach a CV. One step from her runs hidden code. | 4.320 | 5.95 | pass | -15.2 |
| v24 | Now you're the recruiter. | 2.160 | 2.80 | pass | -15.3 |
| v25 | Locked for privacy, it says. One more step. | 3.480 | 5.43 | pass | -15.8 |
| v26a | A real CV just opens. | 2.328 | 2.90 | pass | -15.5 |
| v26b | An extra step is the trap. Report it. | 2.928 | 4.87 | pass | -15.8 |

v31 was re-voiced twice (one re-voice was the brief; the second was a try for a shorter read): 2.880 s and 3.600 s, both over, so the first take (2.832 s) stays. The three takes are in `Sulafat/spare_try1/` (`v31.mp3` first, `v31_try2.mp3`, `v31_try3.mp3`; first trim in `Sulafat_v2/trim/spare_try1/`). The script has no reserve for v31, but says what to do when it is over 2.73 s: move the split and v31 earlier together, to 74.19 minus its length (71.36 s at 2.832 s), and no earlier than 0.30 s after v30 ends; with v30 at 4.416 s there is room. v30 came in 1.38 s under its 5.80 s gate, so the close can start v30 1.00 s into the card (c = 5.90 - 4.416 = 1.48, held to 1.00), starting at 66.26 s. No reserve (v22, v26b) was needed.

## ca16 v30 re-voice (30 Nov)

Owner round 4: "See where your choices lead." sounded like "she where". Same voice, model, style and tools (Sulafat, gemini-3.8-flash-tts, en-GB, narrate.rb, trim_vo.py -15 LUFS). Three takes of the whole line in `~/video-takes-local/ca16/vo/Sulafat/spare_see/` (trimmed in `spare_see_v2/trim/`): v30a 4.800 s, v30b 5.280 s (over the 5.20 s gate), v30c 5.160 s. The first 0.5 s of each clip was transcribed twice with gemini-3.8-flash to hear the opening word. Old clip: "She", "She" (0.8 s: "She wore your", "She where you"). v30a: "See", "see" (0.8 s: "See where your", "See where you're"). v30b: "six six", "six hundred and seventy-eight". v30c: "c'est un bon début", "C". Full-line transcripts of v30a: "See where your choices lead. Learn on hacktivity.co.uk" (twice, one with a full stop). v30a kept as `Sulafat_v2/trim/v30.mp3` (4.800 s, gate 5.20, pass; was 4.992 s); the old clip is in `Sulafat/spare/v30_she.mp3` and `Sulafat_v2/trim/spare/v30_she.mp3`. The v30 cue `end` in `ca16_trailer_r3.json` and `_narrow.json` is 74.4 (was 74.592).
