# ca20 trailer script r9, review R2 (timing and silent read)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md` at commit 3991fb2dd (rev R1 applied, 73.000 s), 4 Dec 2026. Read-only; measured with ffprobe, frame grabs from the reused take, and `tools/video/remotion/src/timeline.js` `visibleRect`. Rules: `docs/video/recipes/ca-trailer-rules.md`. Line refs are to the script file.

Verdict: no Blocker, two Majors, five minors. Every R1 finding is fixed. The arithmetic, VO gates, captions, scales and REUSE points all pass. The Majors are about the `caught` source footage and a clip-file collision, neither about the grid.

## R1 findings, checked

| R1 | State | Evidence |
|---|---|---|
| B1 attack shot cannot hold three cues | Fixed | Split into `attack_room` (7 beats, 4.584 s) and `attack_console` (11 beats, 7.204 s). va1 0.2+3.42+0.3 = 3.92 s fits 4.584. va2+va3 0.2+2.85+0.3+2.85+0.3 = 6.50 s fits 7.204. VO rows recomputed (lines 70 to 72). Reserves shorter than primaries (lines 94 to 96). |
| M1 vc rate gate | Fixed | `caught` is 12 beats (7.859 s); vc ends 33.236, cut 34.055, tail 0.819 s, Max clip 7.359 s above the 6.84 s read. |
| M2 zoom step in one shot | Fixed | Line 168: one fixed scale per shot per aspect, the room-to-console change is a cut on beat 29. No `zoomTo`. |
| M3 source rectangles | Fixed | Clamp table lines 172 to 179 plus per-shot default windows (lines 183 to 189); checked below. |
| m1 VO End/gap cells | Fixed | All End, Cut/next, Tail and Max clip cells recomputed and correct (below). |
| m2 half durations | Fixed | First half beats 16 to 52 = 10.478 to 34.055 = 23.577 s (script 23.576); second half 34.055 to 60.251 = 26.196 s. |
| m3 `cta` ceiling wording | Fixed | "0.3 s before the 73.000 s end", 3.635 s, measured 3.048 s leaves 0.887 s. |
| m4 hook in/out/hold | Fixed | Line 201 gives in 26.233, out 29.766, hold 0.396 s. Verified against the markers (below). |
| m5 hook bar | Fixed | Frame grab at 26.30 s (and 26.20, 26.27) shows the full line 3 in the bar, as the script says. Mask kept in all aspects (see m1 here for the wording). |
| m6 duplicate card and caption | Fixed | v2 and vb are `onCard: "hide"`; the card carries the words. |
| m7 three-line v1 | Noted as accepted exception (line 113). Carried, see m4. |
| m8 take count | Fixed | "Five wide ... plus five narrow, ten files" (line 211) matches the list. |
| m9 chip | Fixed | `THE FAKE WI-FI BOX` on both attack shots (line 137). |
| m10 "your box" | Not applied (it was optional). Carried, see m4. |

## What passes

- **Beat grid.** Shot starts at 0, 6, 16, 22, 29, 40, 52, 57, 68, 76, 85, 92 beats x 0.6549 = 0 / 3.929 / 10.478 / 14.408 / 18.992 / 26.196 / 34.055 / 37.329 / 44.533 / 49.772 / 55.667 / 60.251 s. All table times re-add. Close 73.000 - 60.251 = 12.749 s. Total 73.000 s, inside M10 (70 to 75).
- **Close split.** `stages.split` 7.859 s = 12.000 beats. 60.251 + 7.859 = 68.110 s = beat 104 (68.110). Stage 1 62.251 to 68.110 = 5.86 s; beat 103 (67.455) gives 5.20 s; beat 105 (68.765) gives an end of 73.655 s. All as stated.
- **Music.** `PeaceFolk/Gently Decaying Again.mp3` is 191.640 s. Window 35.541 to 108.541 s, well inside; period 0.6549, fade-out 2.5 s as `tools/video/edits/ca20_trailer_r1.json`.
- **VO gates, every row.** Re-computed from the script's own rule (0.2 s lead, longer of rate and stops read, 0.3 s tail) and again under the stricter "0.3 s air each side" rule. Both pass for all 12 lines. Tightest: v27 (estimate only; rate 5.13 s, start 49.972, tail 0.565 s; 0.3 + 5.13 + 0.3 = 5.73 s against a 5.894 s shot). Every End, Tail, Max clip and "va2 and va3 together at most 6.404 s" cell re-adds. Word counts check (vl reserve is 8 words, vc reserve 9, vc 12).
- **No cast-line overlaps.** The only cast line is the hook (to 3.929 s); v1 starts at 4.129 s. The reused take's own audio is faded by 29.84 s (marker) and line 4 is never heard.
- **Measured clips match.** v1 (ca16) 5.112, v2 (ca13) 2.400, v26 4.008, v28 2.976, only 4.752, only_b 4.896, cta 3.048, cta_c 2.880. The ca20-folder v27 is 4.272 s with the old text; the script re-voices it as `v27b` (no file exists yet: correct, fresh id).
- **Captions.** Every caption line, card line and chip counted: at most 28 (longest 28: `Working away from the office`, `First, you play the attacker`; 27: `Security awareness training`, `The only security awareness`). All narrator captions are two lines or fewer except v1 (see m4). Reserve captions all at most 25.
- **Source rectangles.** Checked against `visibleRect` (scale s0 = max(outW/1920, outH/1080) x zoom). 16:9 zoom 2 = 960 x 540, cx/cy 0.25 to 0.75. 1:1 zoom 1 = 1080 x 1080, cx 0.28125 to 0.71875; zoom 2 = 540 x 540, cx 0.140625 to 0.859375, cy 0.25 to 0.75. 9:16 0.5625 = 1080 wide, full 1080 height letterboxed (cy 0.5); 9:16 1.125 = 540 x 960, cx 0.140625 to 0.859375, cy 0.4444 to 0.5556. The default windows (x 480..1440 y 270..810; x 690..1230 y 60..1020; x 690..1230 y 270..810) and the hook windows (9:16 x 1066..1606 y 76..1036 from cx 0.695833, cy 0.514815; 1:1 x 766..1846 from cx 0.680208) all re-compute. The brief's "1080/z wide by 1920/z tall" is shorthand in output pixels; the code's source window is 1080/(1.7778 z) = 607.5/z wide and 1080/z tall at zoom 1.125 = 540 x 960, which is what the script states. All scales are integer output scales (1 or 2).
- **REUSE take.** `t10_zainab_wifi.trimmed.mkv` is 31.436 s. In 26.233 and out 29.766 are inside it; markers `window_in` 26.243, `clause_start` 26.443, `clause_end` 29.046, `l3_audio_end` 29.292, `hold_frame` 29.763, `window_out` 30.172, `frame:window-out` 30.078 all agree with the script. Hold 0.396 s: 3.533 + 0.396 = 3.929 s. A grab at the in-point shows the full line 3 already up, no previous line.
- **Fallback takes** `t09_wifi_defend` (27.636 s) and `t05_inbox_list` (15.736 s) exist.
- **Fresh ids.** Disk, `~/video-takes-local/ca20/vo/Sulafat_v2/trim/`: v1 (4.704 s, "Cyber Security training you play"), v2 (2.616 s, "First, make the everyday calls."), v3 to v11, v1b, v1c, v4b, v5b to v5d, v6, v6n, v20a, v20b, v21 to v23, v25, v26, v27 (old text), v28. `ca_batch/.../trim/`: only, only_b, cta, cta_b, cta_c. No file named va1, va2, va3, vb, vc, vl or v27b exists, so the new ids are fresh. See M2 for the one collision the script's own instruction creates.

## Findings

### M1. `caught` has about 2 s of clean source for a 7.859 s shot (shot 6, lines 48, 73, 186, 214)

The Log row ("Jun's laptop joined the copy...") is written when `ca20_trap_caught` fires, 6 s after Start (`delayMs: 6000`, `scenario.json.erb:834` to `:838`). The `trap_reasoning` person-chat then opens 2 s after that (`:840`), and the script itself says "end the take before it covers the Log" (line 214). So a clean take shows the row for at most about 2 s. The shot is 7.859 s and vc's second caption ("His work password is yours.", from roughly 30.0 s, local 3.8 s) lands before any row can exist unless the in-point is chosen carefully. As written the edit has no plan for the other 5 s: either the Log has no row while the voice says the password is yours, or the chat is on screen.

Fix: say how the shot fills. Plan: the take's in-point is 3.8 s before the row appears (so the row arrives with the second caption), and the final 2 s hold on `freezeAt` the last clean row frame (the freeze helper exists in `timeline.js`). Add mark `log-row` and the in, out and freeze to the Takes table, and state that the row frame, not the live Log, is held. Alternative: record with the chat suppressed (a take-only flag), but only if the game files stay unchanged.

### M2. The v1 copy instruction overwrites a clip used by older edits; v2 has the same id clash (lines 86, 230)

"Copy the ca16 `v1.mp3` into the ca20 VO folder" would replace `~/video-takes-local/ca20/vo/Sulafat_v2/trim/v1.mp3` (4.704 s, "Hacktivity Cyber Aware: Cyber Security training you play.") with a different line. `tools/video/edits/ca20_trailer_r1.json` and `ca20_trailer_r1_narrow.json` (lines 831, 849) still read that file, so their re-render would change text silently. The same folder holds a `v2.mp3` (2.616 s, "First, make the everyday calls.") while this script reuses `ca13/.../v2.mp3` (2.400 s, "First, you play the attacker."): one id, two texts, no warning. That is a reuse of an existing id with different text.

Fix: do not copy. Cite the absolute source paths in the edit list (the table already does), and replace line 86 and the note on line 230 with "use the absolute paths in the VO table; never copy a clip over an existing ca20 id". If a copy is wanted, name it `v1r9.mp3` and `v2r9.mp3`. Add v2 to the warning.

### m1. The hook mask rationale cuts against M11 as worded (lines 43, 110, 183)

The script says the bar shows the whole third line "(four topics)" and so keeps a mask and burned caption in all aspects. M11's exception is for a bar that fails (partial line, not held, text under about 32 px). Here the bar is complete; the real reason to mask is that the bar shows four topics while only the last clause is heard, so the bar would out-read the voice. Say that, and cite M11/M12 as the exception. Also add the grab-confirmed fact that the bar text is about 26 px tall at 1920 wide, under the 32 px M18 figure, which is a second M11 reason for 16:9.

### m2. No cue-to-mark map for `attack_console` (lines 47, 185, 213)

Three actions (pick the "BeanBarrow Guest" row, pick "Sign-in page", Start) must land on cue times in a 7.204 s shot: va2 starts 0.2 s in (local 0.2 s), va3 at 3.35 s (22.342 - 18.992). The take marks (`clone-row`, `page-pick`, `clone-start`) are named but not tied to those times. Add: `clone-row` at local 0.3 to 1.0 s, `page-pick` at 3.4 to 4.2 s, `clone-start` by 6.4 s, so the picture matches the voice. Same for `attack_room`: `box-hidden` by local 3.5 s, console open by the cut at 4.584 s (the room part is 4.584 s including the walk to the plant).

### m3. Silent read: two dangling pronouns (lines 72, 73, 117, 118)

- va3 "Ask for his work password." names "his" before any person is on screen; Jun first appears in `caught`.
- vc "A regular joins it" leaves "it" to the viewer; the copy is only implied.

Fix, free before voicing: va3 "Ask for a work password." (5 words, same read) and keep the page preview as proof; vc keeps "A regular joins it" only if the chip `WHAT THE BOX CAUGHT` is up (it is). Optionally vc "A regular joins the copy and signs in." (8 words before the stop, read grows to 7.41 s, tail 0.26 s: fails the gate, so do not).

### m4. Carried: v1 is three captioned lines; R1 m10 "your box" not applied (lines 113, 50)

v1's caption is 23/27/13 characters across three lines, over the "two lines at most" gate; it is an accepted exception shared by every episode because W4 fixes the wording (line 113). The `only` `.srt` cue is also three lines but the card carries it. R1 m10 (optional chip such as `THE BOX YOU PLANTED` on `cafe_list`) was not taken; the story still reads without it. No action needed unless the owner wants the link made explicit.

### m5. 16:9 hook frame shows letterbox bands and the close button (line 183)

The reused take's frame has about 20 px black bands at top and bottom and the dialogue close "x" at about (1890, 30). 9:16 and 1:1 windows exclude the x (their windows end at 1606 and 1846); 16:9 zoom 1 includes it. Cosmetic, carried from r8. Fix: accept it, or cover it with the same mask treatment, or use 16:9 zoom 1 and say so.

## Silent read

Captions, cards and chips only, in order:

1. Hook subtitle: "A password typed into the wrong Wi-Fi page." Topic named, clear.
2. Open card, then the red card "First, you play the attacker". 10.5 s of cards before any action (3.9 s hook, 6.5 s open, 3.9 s red). It reads, but this is the slowest stretch; the hook keeps the eye. No change needed.
3. "Hide a box in the plant." (chip `THE FAKE WI-FI BOX`, tab `YOU, THE ATTACKER`) / "Copy the café's Wi-Fi name." / "Ask for his work password." Builds a trap. "his" has no one yet (m3).
4. "A regular joins it and signs in. His work password is yours." under `WHAT THE BOX CAUGHT`. Pays off. Fine if the row is on screen when the second caption lands (M1).
5. Blue card "Now you're the customer", tab `SPOT THE FAKE`. The pivot is clear.
6. "Two networks carry the café's name. Nothing tells them apart." Lands as the trap seen from the other side.
7. "This page wants your work password. It's a fake." then "The café's real page just says accept. Nothing else." Works against the two pages on screen.
8. Card "No Wi-Fi page needs / your work password", then the close. The rule lands.

The story survives mute. It does not break; the two soft points are the pronouns in m3 and a possibly empty Log if M1 is not fixed.

## Counts

B 0, M 2, m 5.
