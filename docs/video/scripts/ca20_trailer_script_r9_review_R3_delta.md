# ca20 trailer script r9, review R3 (delta: timing and silent read)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md` at 4defdce46a (rev R2 applied), diffed against 3991fb2dd, 4 Dec 2026. Read-only. Checked against `docs/video/recipes/ca-trailer-rules.md`, `tools/video/remotion/src/timeline.js` (`visibleRect` at `:83`, `freezeSec` at `:105`), `tools/video/remotion/src/components/Gameplay.tsx`, `tools/video/remotion/scripts/lint-edit.mjs`, and the files under `~/video-takes-local/`. Line refs are to the script file unless stated.

Verdict: 0 B, 2 M, 4 m. Every R2 sell and timing finding is fixed or accepted with a reason. The arithmetic, VO gates, captions, framing and fresh ids all pass. Both Majors are the same fault: the edit tooling cannot hold a frame for part of a shot, so the `caught` plan (new in R2) and the hook hold (older, never tested against the lint) do not build as written.

## R2 findings, checked

| R2 | State | Evidence |
|---|---|---|
| Timing M1, `caught` has ~2 s of clean footage | Planned, but the plan does not build | Line 214 and 225 now say hold with `freezeAt`. See M1 below. |
| Timing M2, v1/v2 clip copy overwrites ids | Fixed | Lines 86 and 230: cite absolute paths, or copy as `v1r9.mp3`, `v2r9.mp3`. v2 added. |
| Timing m1, hook mask rationale | Fixed | Line 110 gives the real reason (bar out-reads the voice, about 26 px) and cites M11/M12. |
| Timing m2, no cue-to-mark map | Fixed | Line 213. Checked below (passes, one tightening in m3). |
| Timing m3, dangling "his" and "it" | Fixed | va3 is "Ask for a work password."; vc keeps "it" with the chip up. Reserve va3 is "Ask for a password." |
| Timing m4, three-line v1 and "your box" | Accepted | Line 113 states the exception. Fine. |
| Timing m5, 16:9 hook letterbox and close "x" | Accepted | Line 183 says cosmetic, carried from r8. Fine. |
| Sell M1, vl contradicted by the list | Fixed | vl is "Nothing says which is real." (lines 75, 99, 120, 262). The signal words stay in frame and unspoken (line 187). |
| Sell M2, "just says accept" | Fixed | v27b "The café's own page asks for nothing." (line 77). One naming leftover, m4. |
| Sell M3, "Work password" label | Fixed | Wording line plus "Work email" and "Password" fields (lines 47, 51, 185, 188, 216); note for CA0 at line 249. `grep "Work password"` finds only the quoted game-label note. |
| Sell m1, no selected state in t13 | Fixed | Line 50 and 215: held untouched, hotspot row noted. |
| Sell m2, console states | Fixed | Accept preview first, then the Sign-in click (`page-pick`); `log-tab` mark (lines 47, 213, 214). |
| Sell m3, "louder than the café's own" in frame | Accepted with reason | Lines 185, 186: kept above the window where the clamp allows, otherwise shown only at the end of `attack_console` and the start of `caught`, never narrated, attacker's own view. The reason is stated. |
| Sell m4 to m10 | Fixed | m4 (va3), m5 (fresh game per t14, order t13 to t15, line 216), m6 (line 269), m7 (one address rule, line 188), m8 (line 235), m9 (owner question 7), m10 (lines 243 to 249). |

## What passes

- **Beat grid and totals.** Starts at 0, 6, 16, 22, 29, 40, 52, 57, 68, 76, 85, 92 beats give 0, 3.929, 10.478, 14.408, 18.992, 26.196, 34.055, 37.329, 44.533, 49.772, 55.667, 60.251 s (period 0.6549, recomputed). Durations re-add. Close 73.000 - 60.251 = 12.749 s. Total 73.000 s, inside 75. First half 23.576 s, second 26.196 s. Close split 7.859 s = beat 104 (68.110 s).
- **VO gates, changed cells.** Rate reads recomputed (words x 0.57), stops reads (words x 0.495 + 0.3 per stop); the longer governs. With 0.3 s air each side (0.3 + read + 0.3) against the shot or the slot:

| Line | Slot (s) | Read (s) | Air each side | Spare after both |
|---|---|---|---|---|
| va1 (6 words) | 4.584 | 3.42 | 0.3 | 0.564 |
| va2 + va3 (5 + 5 words, 0.3 chain) | 7.204 | 2.85 + 0.3 + 2.85 | 0.3 | 0.604 |
| vc (12 words, 1 stop) | 7.859 | 6.84 | 0.3 | 0.419 |
| vb (4 words) | 3.275 | 2.28 | 0.3 | 0.395 |
| vl (11 words, 1 stop) | 7.204 | 6.27 | 0.3 | 0.334 |
| v27b (7 words) | 5.894 | 3.99 | 0.3 | 1.304 |

  vl: starts 37.529, ends 43.799, tail 0.734 s, Max clip 6.704 s, 0.434 s over the estimate. v27b: ends 53.962, tail 1.705 s. The table cells (End, Tail, Max clip) all re-add. va2 to va3 gap is exactly 0.300 s by construction: any measured va2 over 2.85 s pushes va3 and shrinks its own tail, which the note at line 84 already covers. Word counts: vl 11, v27b 7, va3 5, vc 12, all correct.
- **Captions.** Every caption, chip, tab and card line counted. Longest is 28 (`Working away from the office`, `First, you play the attacker`); `Security awareness training` and `Nothing says which is real.` are 27. None over 28. Reserve captions all at most 27.
- **Framing.** `visibleRect` (`timeline.js:83`): s = max(outW/1920, outH/1080) x zoom. Recomputed: 16:9 zoom 2 gives 960 x 540, cx/cy 0.25 to 0.75; 1:1 zoom 1 gives 1080 x 1080, zoom 2 gives 540 x 540; 9:16 zoom 0.5625 gives scale 1.0, 1080 wide, height fully visible (letterboxed, cy 0.5); 9:16 zoom 1.125 gives scale 2.0, 540 x 960 (cx 0.140625 to 0.859375, cy 0.4444 to 0.5556). Default windows (x 480..1440 y 270..810; x 690..1230 y 60..1020; x 690..1230 y 270..810) and the hook windows (x 1066..1606 y 76..1036; x 766..1846) are inside 1920 x 1080. Only scales 1, 2 (16:9, 1:1) and 0.5625, 1.125 (9:16) appear; no 1.6875 is needed. No `zoomTo`.
- **Cue-to-mark map.** `attack_console` starts 18.992: va2 local 0.2 with `row-shown` 0.3 to 1.0; va3 local 3.35 (22.342 - 18.992) with `page-pick` 3.4 to 4.2; `clone-start` by 6.4 of 7.204. All match the VO table. `attack_room`: va1 local 0.2 to 3.62, `box-hidden` by 3.5 (see m3).
- **Fresh ids.** `~/video-takes-local/ca20/vo/Sulafat_v2/trim/` holds v1 (old text), v2 (old text), v3 to v11, v1b, v1c, v4b, v5 to v5d, v6, v6n, v20a, v20b, v21 to v23, v25, v26, v27 (old text), v28. No `va1`, `va2`, `va3`, `vb`, `vc`, `vl`, `v27b`, `v1r9` or `v2r9` exists. Sources exist: `ca16/.../v1.mp3`, `ca13/.../v2.mp3`, `ca_batch/.../{only,only_b,cta,cta_b,cta_c}.mp3`. Nothing is overwritten, and the script no longer tells anyone to copy over `v1.mp3` or `v2.mp3`.
- **Text hygiene.** No em dashes (grep count 0). No leftover "tells them apart", "his work password" in a line, "says accept", "one selected", or "clone-row" as live wording (the remaining hits are the episode's own quotation at line 12 and the truth notes).
- **Silent read, captions and on-screen text only.** Hook "A password typed into the wrong Wi-Fi page." Open card. Red card "First, you play the attacker". Chip `THE FAKE WI-FI BOX` and tab `YOU, THE ATTACKER` with "Hide a box in the plant." / "Copy the café's Wi-Fi name." / "Ask for a work password." (the page preview switching to the sign-in wording is the proof). Chip `WHAT THE BOX CAUGHT`: "A regular joins it and signs in." then "His work password is yours." Blue card "Now you're the customer", tab `SPOT THE FAKE`. Chip `YOUR WI-FI LIST`: "Two networks carry the café's name." then "Nothing says which is real." over two same-named rows. "This page wants your work password." / "It's a fake." over the sign-in page. "The café's own page asks for nothing." over the single-button page. Card "No Wi-Fi page needs / your work password". Close. The attacker-then-customer story holds on a mute watch: the plant becomes a copy, the copy becomes a page that asks, the page reappears on the customer's screen, the lesson names what to refuse. The one soft spot is the first half of `caught` (m1).

## Findings

### M1. `freezeAt` freezes the whole shot, so the `caught` plan (live row, then a held frame) does not build (shot 6, lines 48, 214, 225)

The script says: run the live take to the row plus about 1.8 s, "then hold the last clean row frame ... with `freezeAt` for the remaining ~2 s of the 7.859 s shot". The tooling does not do that.
- `freezeAt` is supported (`timeline.js:101-110`; `lint-edit.mjs:308-322`; test `tools/video/remotion/tests/freeze.test.mjs`), but it holds one source frame for the whole shot. `Gameplay.tsx:25-37`: `fz != null` renders `<Freeze frame={0}>` over the entire shot, and the source second is `fz`, not `in + frame/fps`. Existing edits that hold after live footage do it with two shots (the ca11 brief: "2.5 s live then freezeAt a static frame for 4.4 s"; `docs/video/takes_ca14.md:100`: "in, out, freezeAt, then the 3.0 s hold").
- If `caught` is one shot with `freezeAt` on the row frame, the first 3.8 s (the stretch before the row lands) already shows the finished row, which gives the payoff away under vc's first caption. If it has no `freezeAt`, the last ~2 s run into the `trap_reasoning` chat, which the script itself bans.
- The lint also needs `source.out - source.in >= duration` for every gameplay shot, frozen or not (`lint-edit.mjs:297`), and warns if `freezeAt` falls outside `in..out` (`:321`).

Timing check of the plan as written: row at local 3.8 s, chat 2 s later at 5.8 s. A 9-beat live part (5.894 s) would end 0.09 s after the chat appears. Use 8 beats.

Fix: split the shot into two gameplay shots, both `snap: true`, same chip and seat tab on each, hard cut between them (no glitch or dissolve join):
- `caught` (live): beats 40 to 48, 26.196 to 31.435 s (5.239 s). Source in at `row_time - 3.8 s` (after the `log-tab` mark), out at least `in + 5.239`.
- `caught_hold`: beats 48 to 52, 31.435 to 34.055 s (2.620 s). `freezeAt` = the take second 1.0 to 1.4 s after the row (clean row, no chat), `source.in` = that second, `out` at least `in + 2.620` (inside the take; the chat is never shown because the frame is held). Set the shot's audio off (`dialogue: false`, gain off) so the take audio from `in` cannot carry the chat's voice.
- Update the beat table (rows 6 and 7 become 12 shots), the "Shots 1 to 11 have snap" note (line 39, 223), the note at line 225, and the take marks to add `freeze` (already listed) with the chosen second. The `vc` cues are timeline-global, so its two captions carry across the cut unchanged.

### M2. The hook hold cannot be built either, and the lint rejects the span as written (shot 1, lines 43, 201)

Line 201: in 26.233, out 29.766 (3.533 s), "then a freeze on `hold_frame` (29.763) for 0.396 s to fill 3.929 s". One shot cannot play live and then freeze (M1), and as written the source span (3.533 s) is shorter than the shot duration (3.929 s), which `lint-edit.mjs:297` reports as an ERROR. If the duration is met by running the source on to 30.162, the window passes `frame:window-out` (30.078 s) and shows line 4's subtitle, the reason the hold exists. R2 timing checked the marks but not the tooling, so this has been in the script since R1.

Fix, same pattern as M1:
- `hook` (live): beats 0 to 5, 3.274 s, in 26.233, out at least 29.507. Stays before `l3_audio_end` (29.292) plus a margin and before `hold_frame` (29.763).
- `hook_hold`: beat 5 to 6, 0.655 s, `freezeAt` 29.763 (`hold_frame`), `source.in` 29.763, out at least 30.418 (take is 31.436 s). Audio off: the take audio from 29.763 would carry the start of line 4 (voice from 29.83 s).
- Total stays 3.929 s. Both shots keep the burned caption, the bar mask and the `TARROWBY LOGISTICS` chip; no seat tab. The 0.256 s step between the last live frame and the held frame is the bar and Zainab's still face; confirm on the first render.
- Or, if CA0 prefers one shot: set duration 3.533 s (not on the grid, so it needs `snap: false` and the beat table re-added), losing the 0.396 s. Not recommended; it moves every later start.

### m1. vc's second caption lands later than the row plan says; the first caption sits over an empty Log (lines 48, 214)

The row is set to land "at local 3.8 s of `caught`, with vc's second caption". From the VO table, vc starts at local 0.2 s; the first sentence (7 words) ends at 0.2 + 3.47 = 3.67 s (stops read) or 0.2 + 3.99 = 4.19 s (rate read), and the second caption starts after the 0.3 s stop: local about 3.97 to 4.49 s. So 3.8 s is 0.2 to 0.7 s early. Also, for those first ~3.8 s a muted viewer reads "A regular joins it and signs in." over a Log that shows only the clone status line and no regular. It resolves when the row lands, but "joins" and "signs in" are read before there is any sign of Jun.

Fix: tie the row to the measured second-cue start after voicing (M17), not to a fixed 3.8 s, and re-derive the live and hold split from it (live must stay at least 0.5 s clear of row + 2 s). Optional: land the row earlier, at the first caption's last word, and lengthen the hold only if it stays under about 3 s. Otherwise accept the empty-Log stretch and say so; the row and Jun's headshot arrive with the second caption.

### m2. State that the `log-tab` click precedes the in-point (line 214)

The shot's in-point is about 2.2 s after Start (row at Start + 6 s, in-point 3.8 s before it). The Log redraws only while its tab shows (`rogue-ap-minigame.js:141`). The script lists `log-tab` as a mark but does not say it must fall before `row_time - 3.8 s`, otherwise the live part opens on the Clone tab. Fix: add "`log-tab` at least 0.3 s before the in-point; if it cannot, lengthen the lead-in and keep the row at Start + 6 s".

### m3. `box-hidden` by 3.5 s lands as va1 ends (lines 47, 213)

va1 runs local 0.2 to 3.62 s. `box-hidden` "by 3.5 s" means the plant action can finish as the voice does, so the viewer hears "Hide a box in the plant" with the box not yet hidden. Fix: `box-hidden` at 1.5 to 3.0 s, `console-open` in the last 0.8 s only.

### m4. v27 and v27b naming is half updated (lines 14, 100, 122, 203, 240)

The VO table and fresh-id notes use `v27b`; the reserve table (line 100), caption list (line 122), "Reused VO clips" note (line 203) and owner question 6 (line 240) still say `v27`. It is a naming slip only, but the lint expects one id per cue. Fix: rename those four to `v27b` (the reserve to `v27b` as well), or add "v27b (the re-voiced v27)" on first use in each.

## New breakage from the fixes

- None in the arithmetic, gates, captions or framing. The only new faults are the two tooling ones above (M1 from the R2 timing fix, M2 found while checking the hold).
- The shot count rises from 12 to 14 once M1 and M2 are applied. Beats and total (73.000 s) do not change, and the close, split and music are untouched.
- Expected lint warnings change: add a possible `frozen frame ... outside source.in-out` warning on each hold shot if `source.in` is not set equal to the held second (lint line 321). The two-caption warnings (vc, vl, v26) stay.

## Counts

B 0, M 2, m 4.
