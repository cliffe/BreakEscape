# ca20 trailer script r9, review R4 (delta: timing, holds, act line, silent read)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md` at 9f4f275c01 (rev R3 applied), diffed against 4defdce46a, 4 Dec 2026. Read-only except this file. Checked against `docs/video/recipes/ca-trailer-rules.md` (M3, M10, M17), `tools/video/remotion/src/timeline.js` (`freezeSec` `:105`, frame rounding `:29-44`), `tools/video/remotion/src/components/Gameplay.tsx:25-37`, `tools/video/remotion/scripts/lint-edit.mjs` (`:41`, `:297`, `:308-322`, `:392-395`), `tools/video/edits/ca20_trailer_r8.json`, the take markers `~/video-takes-local/ca20/takes/t10_zainab_wifi.trimmed.markers.json`, and `scenarios/ca20_remote_and_mobile_working/scenario.json.erb`. Line refs are to the script unless stated. Bare `:n` is the scenario file.

Verdict: **0 B, 0 M, 8 m.** Every R3 delta and R3 sell finding is fixed or accepted with a stated reason. The total, the cut times, the reused clips, the hook figures and the act line all recompute and pass. The holds are now buildable. The eight minors are small gaps in the build recipe and two stale figures.

## R3 findings, checked

| R3 | State | Evidence |
|---|---|---|
| Delta M1, `caught` cannot freeze part of a shot | Fixed | Two shots, `caught` (live, beats 40 to 48) and `caught_hold` (`freezeAt`, beats 48 to 52), lines 51-52, 223-225. Matches `Gameplay.tsx:25-37`: `freezeAt` holds one frame for the whole shot. |
| Delta M2, hook hold and source span | Fixed | `hook` in 26.233, out 29.600 (needs 29.507); `hook_hold` freezeAt 29.763, in 29.763, out 30.500 (needs 30.418). Lines 45-46, 210. Both spans pass `lint-edit.mjs:297`. See "Hook figures". |
| Delta m1, vc second caption vs row | Fixed, accepted in part | Row at local about 4.0 s, never before 3.74 s, tied to the measured second cue (lines 51, 224). The empty-Log first caption is accepted with a reason. |
| Delta m2, `log-tab` before the in-point | Fixed | Line 223: at least 0.3 s before the in-point. |
| Delta m3, `box-hidden` timing | Fixed | 1.5 to 3.0 s, `console-open` in the last 0.8 s (line 222). |
| Delta m4, v27 naming | Fixed | Remaining `v27` hits are the old clip, named on purpose (lines 14, 81, 212, 243). |
| Sell m1, owner question 7 | Fixed | vh added, beats 83 to 95, owner question 7 default (line 254). |
| Sell m2 (a), (b), (c) | Fixed | Accept preview short and not must-read (line 50, 194); vh; v27b truth note carries the Accept-template sentence (line 278). |
| Sell m3, vc "it" | Fixed | Fallback wording kept at line 108. |
| Sell m4, "just says accept" in the summary | Fixed | Line 35: "asks for nothing". |
| Sell m5, ink line refs | Fixed | vc cites `ink:115`-`:121` (line 274); vb cites `ink:140` and `ink:132` (line 275). |
| Sell m6, `:553` episode note | Fixed | Fourth bullet, line 263. |
| Sell m7, stale rubric | Fixed | Table at lines 290-305; recomputed sum 36. |

## Recomputed

### Total, 74.965 s (limit 75 s)

- Period 0.6549 s. Beats 95 x 0.6549 = 62.2155 s (script 62.216). Close 12.749 s. Sum 74.9645 s (script 74.965). Shot beat widths 5+1+10+6+7+11+8+4+5+11+8+7+12 = 95. Every start and duration in the table re-adds from the beat numbers (3.274, 3.929, 10.478, 14.408, 18.992, 26.196, 31.435, 34.055, 37.329, 44.533, 49.772, 54.357, 62.216). The rounded durations sum to 74.964, within 0.001 s.
- `timeline.js:31-32` rounds cumulative end frames, so the total is `round(74.9645 x 30)` = 2249 frames = 74.967 s. That is 0.033 s (one frame) under 75 s; 2250 frames would be exactly 75.000. The margin is real but is one frame (m1).
- First half beats 16 to 52 = 23.577 s (script 23.576), second half beats 52 to 95 = 28.161 s. Both match.
- Rule S1 (no shot over 4 s without voice): checked every shot over 4 s (`open`, `attack_room`, `attack_console`, `caught`, `cafe_list`, `page_fake`, `page_real`, `lesson`, `close`). All carry a cue. `caught_hold` (2.620 s) is under 4 s anyway. The longest quiet stretch is 61.253 to 64.071 (2.82 s, after vh, in the close).

### Cut times and the reused clips

- `only`: close start 62.2155 + 1.855 = 64.0705 (script 64.071). Measured 4.752 s (`ffprobe`, `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`). Ends 68.823. Split = beat 107 = 70.0743 (script 70.074, equal to close start + 7.859 s = 12 beats). Tail 1.251 s. Passes. The spare `only_b` (4.896 s) ends 68.967, tail 1.107 s. Passes.
- `cta`: 62.2155 + 8.814 = 71.0295 (script 71.030). Measured 3.048 s (`cta.mp3`; spares `cta_b` 2.688 s, `cta_c` 2.880 s). Ends 74.078. End of cut 74.9645, tail 0.887 s (at least 0.8 s, M17). Passes.
- Offsets 1.855 s and 8.814 s are the r8 ones: `ca20_trailer_r8.json` has `only` 60.141 and `cta` 67.100 with the close at 58.286 (60.141 - 58.286 = 1.855; 67.100 - 58.286 = 8.814). The r8 close was also 12.749 s. Nothing in the close moved relative to itself.
- Close split: stage 1 ends at beat 107, `only` clears it by 1.251 s, `cta` starts 0.956 s after it. Unchanged from R3.

### The act line, vh ("Close it. Use your phone's hotspot.")

- Words 6 ("Close", "it", "Use", "your", "phone's", "hotspot"), one internal stop. Rate read 6 x 0.57 = 3.42 s. Stops read 6 x 0.495 + 0.3 = 3.27 s. The rate read governs (3.42).
- v28 starts 54.557 (cut 54.357 + 0.2), measured 2.976 s, ends 57.533. vh starts 57.833 (0.3 s chain), ends 61.253. Tail to the cut 62.216 = 0.963 s (at least 0.8 s). Max clip 62.216 - 57.833 - 0.8 = 3.583 s, matches the table.
- Gate with 0.3 s air each side: 0.3 + 3.42 + 0.3 = 4.02 s inside the 4.683 s between v28's end and the cut. Spare 0.663 s. With the stricter 0.8 s tail: 0.3 + 3.42 + 0.8 = 4.52 s, spare 0.163 s (matches 7.696 s needed against 7.859 s, and 11 beats = 7.204 s is correctly too short).
- Captions: "Close it. Use your" (18) and "phone's hotspot." (16), both at most 28.
- No overlap: v28 ends 0.3 s before vh starts, vh ends 0.963 s before the cut, and `only` starts 1.855 s into the close (2.82 s after vh ends).
- Truth: `:350` "Close it, join the network the venue names or use your phone's hotspot" (read, quoted correctly); the "Work phone hotspot" row is at `:1605`.
- Measured-clip risk is low. The reused clips read faster than the estimate (v28 0.425 s a word, v26 0.445 s a word against 0.57), so a measured vh is likely about 2.6 to 3.0 s.

### page_real shortening (beats 76 to 83, 4.584 s)

v27b starts 49.972, rate read 3.99 s, ends 53.962, cut 54.357, tail 0.395 s. Max clip 4.085 s. It passes M3 (at least 0.3 s before the cut) and the table. The tail is below the 0.8 s of M17, which applies after voicing (m2). Reserve "The real page asks for nothing." (3.42 s) buys 0.57 s. The lesson shot gained exactly the two beats `page_real` lost plus the five new ones: 9 to 7 beats here, 7 to 12 there, net +3 beats, which is 73.000 + 1.965 = 74.965 s. Re-added.

### Hook figures against the take markers

From `t10_zainab_wifi.trimmed.markers.json` (take 31.436 s by `ffprobe`; the marker file's `take-end` mark reads 31.0, which is a mark, not the file length): `window_in` 26.243, `l3_audio_end` 29.292, `hold_frame` 29.763, `line-start` of line 4 29.830, `frame:window-out` 30.078, `window_out` 30.172 (`windowS` 3.929).
- `hook`: in 26.233 (10 ms before `window_in`, as r8), duration 3.274, needs out at least 29.507; script out 29.600. Passes `lint-edit.mjs:297`. Stays before `hold_frame` 29.763 and before line 4's voice (29.83). It ends 0.215 s after Zainab's voice (29.292).
- `hook_hold`: `freezeAt` 29.763 = `hold_frame`, `in` 29.763, duration 0.655, needs out at least 30.418; script out 30.500, inside the take. The frozen frame is before the 30.078 swap to line 4's subtitle, and `freezeAt` equals `in`, so the lint warning at `:321` does not fire.
- Total 3.274 + 0.655 = 3.929 = `windowS`, as on the take. The hook figures are consistent with the markers.

### The `caught` split

- `caught` beats 40 to 48 = 5.239 s. The row lands at local about 4.0 s, the chat opens at row + 2 s (`:840`, `delayMs` 2000), so local about 6.0 s; the live part ends at local 5.239 s, 0.76 s clear. `caught_hold` freezes at row + 1.0 to 1.4 s, 0.6 s before the chat. No overlay shows: the capture mapping at `:834`-`:838` sets `ca20_trap_caught`, whose only visible effects are the Log row (`:1568`) and the chat `trap_reasoning` (`:840`). The row to chat gap is the safe window the script uses.
- `caught_hold` is 2.620 s, `out` at least in + 2.620, audio off.

## Silent read, with the act line

Caption and on-screen text only: hook "A password typed into the wrong Wi-Fi page."; open card; red card "First, you play the attacker"; chip `THE FAKE WI-FI BOX` with "Hide a box in the plant.", "Copy the café's Wi-Fi name.", "Ask for a work password."; chip `WHAT THE BOX CAUGHT` with "A regular joins it and signs in." / "His work password is yours."; blue card "Now you're the customer"; chip `YOUR WI-FI LIST` with "Two networks carry the café's name." / "Nothing says which is real."; "This page wants your work password." / "It's a fake."; "The café's own page asks for nothing."; card "No Wi-Fi page needs / your work password"; then "Close it. Use your phone's hotspot." under the card; close.

The lesson now lands as cue plus act. The attacker built a copy and a password page, the customer sees two same-named networks and a page that wants the password, and the card gives the rule and what to do. The `Work phone hotspot` row was in the list frame four shots earlier (`:1605`, line 196), so the act pays off something seen. The first-half imperatives and the last line now match in voice. The one soft spot is the antecedent of "Close it" (m3). Rubric 36 of 39 holds; O3 at 3 is earned on the page, unproven until a render.

## Findings

### m1. The margin to 75 s is one frame (lines 22, 60, 296)

74.9645 s rounds to 2249 frames (74.967 s); 2250 frames is 75.000 s, and the script's "0.035 s to spare" is 0.033 s once frame-rounded. Nothing is wrong now, but any shot that builds longer than its beats (a duration typed as 3.275 rather than 3.2745, a close at 12.75) can reach 2250 frames, and M17 may not add beats back. Fix: add one sentence to line 22 and line 60: "Frame-rounded the cut is 2249 frames (74.967 s), one frame under 75 s; build every duration as beats x 0.6549 (not rounded up) and set `music.length` to the shot total." Also set the edit's `music.length` (the lint at `:41` errors if it differs from the shot total by more than 1/fps).

### m2. v27b has the thinnest tail, and the gate is met only under the 0.2 s lead (line 81)

0.3 s air each side (the R3 delta gate) needs 0.3 + 3.99 + 0.3 = 4.59 s against the 4.584 s slot: short by 0.006 s. Under the script's own 0.2 s lead it passes (tail 0.395 s). The reused clips read much faster than the estimate (v27's older line 4.272 s for 8 words), so a measured v27b is likely 3.2 to 3.8 s and the tail will open to 0.6 to 1.1 s. Accept, with the reason stated: add to line 81 "passes M3 at the estimate; the 0.8 s tail of M17 is checked after voicing, and the reserve (3.42 s) is the swap". The fix is a wording line, not a change of beats; there is no room for another beat.

### m3. "Close it" has no spoken antecedent and the last page on screen is the café's real one (lines 56-57, 83)

The cut order is `page_fake`, `page_real`, `lesson`. The page nearest vh is the real one, and "Close it" (with v28 in between, "No Wi-Fi page needs your work password") is read by the ear as the page that wants the password, but a muted viewer reading the caption straight after `page_real` ("The café's own page asks for nothing.") could take "it" as that page. The episode's reportReply (`:350`) has the same shape, but there the report follows the fake page. Options, in order of cost: (a) accept, and say so in the truth note (the card text "No Wi-Fi page needs your work password" sits above the caption throughout, which names the page that is closed); (b) swap the shots so `page_real` comes before `page_fake` (the lesson then follows the fake page), but this reorders v26 and v27b and moves three cut times, so not now; (c) if the voicing listen trips on it, use the second reserve "Use your phone's hotspot." (4 words, 2.28 s, no "it"). Recommend (a) plus the note, with (c) kept ready.

### m4. The hold shots need `lines[]` and a numeric `gain_db`, not "dialogue: false, gain off" (lines 46, 52, 210, 225)

`lint-edit.mjs:392-395` treats a shot as a dialogue shot only when `s.dialogue` is set, and the lint requires `audio.gain_db` to be a number on every gameplay shot (`:130`, "audio.gain_db missing"). The r8 holds use `audio.gain_db: -60` (`ca20_trailer_r8.json`, `page_real`). The hook is a dialogue shot with `lines[]` (r8 `hook`: `lines` start 0.2, end 3.533, caption `16:9: false`; r9 sets caption on in all three aspects). The caption for the cast line comes from `lines[]` in local seconds (`Caption.tsx:9`, `CaSeats.tsx:51`), so `hook_hold` needs its own `lines[0]` with start 0 and end 0.655 and the same text, or the caption drops at the cut at beat 5. Fix, one line in lines 46 and 210 and one in 225: "audio: `gain_db` -60, no `dialogue`; `lines[]` (hook_hold) start 0, end 0.655, same caption text, so the caption does not blink at the cut". The seat chip has no entry animation (`CaSeats.tsx` has no `interpolate` or `spring`), so the repeated chip and tab will not flicker.

### m5. `caught_hold` needs the take to run at least 4 s past the row (lines 224-225, 226)

`caught_hold` has `in` = the held second (row + 1.0 to 1.4 s) and `out` at least in + 2.620, so the take must reach about row + 4.0 s. The chat opens at row + 2 s and the take will show it; that is fine because the picture is frozen, but the `end` mark and the trim must not stop at row + 2 s or the lint at `:297` errors. Fix: add to line 226 "`end` mark at least 4.2 s after `log-row`".

### m6. "Row at Start + 6 s" is wrong for the take plan (line 223)

The capture fires 6 s after `ca20_jun_seated` AND `ca20_portal_signin` are both set (`:834`-`:835`, `delayMs` 6000). Jun is hidden until `ca20_twin_guest` (set by Start) and then walks in from the porch at speed 90 to (2.9, 7.0) (`:1189`-`:1205`) and sets `ca20_jun_seated` on arrival. So the row lands at Start + Jun's walk (a few seconds) + 6 s, not at Start + 6 s. The in-point is read from the `log-row` mark so nothing breaks, but the lead-in advice in line 223 ("keep the row at Start + 6 s") is wrong and would make a take recorder shorten the lead-in. Fix: "the row lands at Jun's arrival + 6 s; take the in-point from the `log-row` mark".

### m7. Stale figures in the opening (lines 20, 87)

- Line 20 still says "Window 35.541 to 108.541 s" (73.000 s). With 74.965 s the window is 35.541 to 110.506 s of the 191.640 s track. Fix the figure. No musical problem: the track is long enough and the fade-out is 2.5 s.
- Line 82 (v28 row) "Max clip 7.359 (the pair)" is the old 0.3 s tail figure; with vh's 0.8 s tail the pair maximum is 6.859 s (v28 2.976 + 0.3 chain + vh at most 3.583). The numbers are consistent, the cell is not. Fix to "6.859 (the pair, vh 0.8 s tail)".
- Line 210 "audio on, fading out by 29.84 s" for `hook`: the live shot ends at source 29.507, 0.33 s before that fade point. Drop the fade clause or say "the shot ends before the fade point; no fade needed (take audio is silent after 29.292)".

### m8. Keep the objective toast and any HUD out of both `caught` shots (lines 195, 226)

Keep-out lists name score, tally and debrief. The Log row is the capture's only visible effect on the scenario side (`:834`-`:840`, `:1568`), so a toast is unlikely, but the list should name "HUD, objective toast and the Start button's capture status" as well, since a held frame carries it for 2.6 s. Fix: add them to line 226's "Keep out".

## New breakage from the fixes

None in the arithmetic, gates, captions, framing or fresh ids. The R3 fixes (two holds, the act line) introduced no overlap, no over-length cell and no wrong word count. Spot checks that passed: 14 shots and `snap` on 1 to 13 (lines 41, 235); eight new voice lines in the owner question (line 253) and line 89 agree; no em dashes in the script (count 0); every caption line is at most 28; the close split, stage-1 length (5.86 s) and `only`/`cta` offsets are unchanged; the seat chips and tabs are listed for both new shots (line 146).

## Counts

B 0, M 0, m 8.
