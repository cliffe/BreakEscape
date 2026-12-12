# ca18 trailer script r2: review R3 (delta: sell, truth, timing)

Scope: lines and shots changed in R1/R2 revision (v12, v15, v16, v17, lesson window and scroll, t02c, t05r, the 73.43 s total). Frames pulled by full decode from `t02b_attack_run_narrow.trimmed.mkv` (n = round(t x 30)). t02c and t05r do not exist yet, so their checks are against the scenario, the engine (`ask-cue.js`, `npc-manager.js`) and the existing take scripts.

Counts: **B 0 / M 1 / m 4 / n 3.** All applied in the script ("Changes since R3"). No B/M remain, so no R4.

## M

**M1. t05r entry state omits the ask cue.** The `:1065` bark and the ask cue (scn `:1070`, `askCue: true`, same 5.5 s delay after `kit_ca18_there`) fire together. The game draws a "!" marker over Lorna's head and a toast "Lorna Easton is asking you something" for 6 s (`ask-cue.js` `fire`, `showNotification` 6000 ms). The spec mentioned neither. The marker sits where the bubble sits, and the toast sits in the frame for the whole 6.60 s shot and up to the v17 caption at 56.98. Also missing: the bark waits for no open minigame and Lorna on camera or in the room (`npc-manager.js` `whenPerceivable`), so the kiosk must be closed by Look up and the player stay in her room. Fix: spec records both as the game draws them, logs their marks, requires `kit_ca18_asked` unset, and adds stills checks (marker clear of bubble text, toast outside or deliberately inside the 2x window). The toast reads as the question, so keeping it helps T7.

## m

**m1. v12 "everywhere".** The spray hits every account at one firm (scn `:593`–`:594`; heading "One password, every account"). "Everywhere" suggests every site, which is credential stuffing, the next lesson. Fix: "Attackers try one password firm-wide. Weak ones open." Same 8 words and one stop, so the M3 gate (14.06) holds; captions 26 and 26. Not repeated in v5 ("every account").

**m2. v17 caption over Lorna.** v17 cue 1 starts 56.98, 0.6 s before the cut, with the caption at the top. Audio crossing the cut is right: v17's M3 read (5.70 s) only fits the 62.68 gate from 56.98, so moving it later breaks the gate. The caption is the hazard (bubble, toast and "!" in the top band). Fix: caption enters at 56.98 only if the stills show the top band clear, else at 57.13 or 57.58. Lorna ends 56.58, v17 56.98: 0.40 s clear.

**m3. t02c method.** Scriptable (same steps as t02b to "Open the guesser", 11 `.epr-gs-step` presses; t02 already does this with 420–550 ms sleeps). Gaps: it must say the same five pins are needed (the four words come from the project, strapline and street notes), and that holding `scrollTop` may fight the guesser's own scrolling. Fix: added both, with a fallback (330 ms steps, pin from stills, shot up to 4.0 s, total 73.73). The 280 ms interval is untested: the first run measures it.

**m4. Lesson window.** Frames: 54.00 all three rows "waiting"; 54.67 work email opened; 55.67 supplier portal opened; 57.00 wiki "did not work"; scroll jumps in 2–3 frames at 58.20; flip heading at 59.97. All match the table, and out 59.40 is 0.57 s before the flip. The window y 500–860 starts 4 px inside the top of the "3 of 5 accounts opened" box and, after the scroll, shows a 12 px sliver of the "Finish and see the results" button (top 848). Fix: y 488–848 (box whole, row 3 ends 845, no sliver, button row 875 out before the scroll). The jump is game motion in a 3x window (about 276 output px in two frames); accepted, with the M17 option of out 58.15 as before.

## n

**n1.** v5 "so nothing locks" against v16 "lockout alerts": consistent. The spray avoids per-account lockout; Fenlow's notice (scn `:224`) says accounts were "briefly locked as a precaution" after "a run of unusual sign-in attempts", so "IT spots it" is true, IT is Fenlow Managed IT, and the genuine card is the one opened. v16 supplies the reason.
**n2.** Over "None off the website" (about 60.1–61.3) the picture shows the struck "used nowhere else" row (60.55). It supports sentence 1 more than 2. Left.
**n3.** On t02c, staff rows over shot 0.3–1.9 and words over 1.9–3.1 line up with v4's "staff list" and "word list".

## Other checks

- Total: 3.60 + 5.70 + 5.70 + 3.00 + 4.50 + 3.70 + 7.78 + 6.20 + 2.80 + 8.00 + 6.60 + 5.40 + 6.40 + 4.05 = **73.43 s**, confirmed. Lorna 6.60 = 0.15 + 5.448 + 1.0 (rounded up 0.002).
- R1 m4 closed, accepted (owner ruling, 29 Nov).
- S2: the script's banned-word list line rephrased to point at the rules file; none of "Break Escape", "red team", "authorised exercise", "and that's the point" remain in the script.
- New TTS lines (4): v12 (changed text), v15, v16, v17.
