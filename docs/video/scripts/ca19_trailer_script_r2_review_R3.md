# ca19 trailer script r2: review R3 (delta: sell, truth and timing)

Reviewed 29 Nov 2026: `docs/video/scripts/ca19_trailer_script_r2.md` (revised, 71.32 s), the rows in its "Changes since R1 and R2" table only, against R1, R2 and `docs/video/recipes/ca-trailer-rules.md`. Review only; the script is not edited. Labels are R3-B, R3-M, R3-m and R3-n.

Owner rulings taken as settled and not reopened: v14, v19, v20 and v21 wording; shared v1 (5.112 s); the R2 framing windows; t03c (520 px modal, intro hidden); t08 and t08b with R2-M8's spec; the sprite on every take.

Method: scenario lines opened only where the script cites them (`:186`–`:196`, `:286`–`:294`, `:326`–`:346`, `:362`–`:392`, `:420`–`:470`, `:505`–`:545`, `:853`–`:860`, `:918`–`:942`). Take scripts read: `tools/video/takes/ca19/_ca19.mjs`, `t03_choices_reveal.mjs`, `t03b_choices_reveal_narrow.mjs`, `t05_inbox_list.mjs`, `t05b_inbox_list_narrow.mjs`, with the helpers they import (`ca16/_ca16.mjs` `narrow()`, `ca13/t05_inbox_list.mjs` `INBOX_HIDE`, `ca13/_ca13.mjs` `NARROW_MAIL`, `ca05/_ca05.mjs` `checkSprite`), `docs/video/takes_ca19.md`, the engine's `consequence-sandbox.js` and `episode-runner.css` for the `.epr-sbx-*` classes, and `remotion/tests/letterbox.test.mjs` for window clamping. Stills extracted with ffmpeg into the session scratchpad: t03 at 5.0, 7.0, 9.3, 12.8 and 25.4 s (cropped to the changed 16:9 windows, with pixel-row measurements), t07 at 9.0 and 11.2 s (cropped to the 9:16 niamh window), and t05 at 12.0 s (card layout). No SecGen file or field guide was opened. No takes, renders or TTS were run.

## Summary

The revision answers R1 and R2 well. Every changed line is true to the lines it cites, and no claim goes past its source. The arithmetic holds to the hundredth. All four changed 16:9 windows I checked on frames do what the script says. One spec cannot be framed as written: the 9:16 topic shot on t03c cannot keep the option boxes out at 1.125, because a 960-row window has to include them. The rest are cheap take-spec fixes and notes.

## Truth (changed lines and chips)

| Item | Cited | Holds? |
|---|---|---|
| v14 "Malware runs as you. Ransomware locks what you can reach." | `:509`–`:510`, `:522`, `:535` | Yes. "runs with your access ... reach the shared drives you reach" (`:510`); "reach a shared drive and lock the machines behind it" (`:522`). The first sentence sits over "a file tried to run" (`:457`). The second speaks of ransomware in general, not that file, which is a password stealer (`:535`). |
| v19 "Then the same restart comes back." | `:423`, `:370` | Yes, as an editorial link: "Restart to finish installing them" against "Updates installed: restart within a day". See R3-n2 on "Then". |
| v20 "From IT's own address. This one's real." | `:331`, `:367`, `:377`, `:384` | Yes. `device-management@quayholt.example`, envelope `quayholt.example`; the fake is `support@quayholt-it-support.example`. `whyFine.urgencyCalibrated` uses the same words, "from IT's own address", and `:385` says "sent by IT". |
| v21 "Updates close known holes. Restart the same day." | `:513`–`:514`, `:385` | Yes, word for word with the panel heading and "restart the same day". |
| Chip "Allowing what was blocked" | `:455`–`:470`, `:461`, `:328`–`:362`, `:336` | Yes. "Threat blocked", "Click Allow so it stops", "click Allow when Quayholt Protect warns you". |
| Chip citations (R1-m5) | `:286`, `:292`, `:188`, `:194` | Yes. `:286` is `"id": "e19_enable_content"`, `:292` its subject; `:188` is `e19_consent_unknown`, `:194` its subject. |
| Niamh, inset label "ISOLATED BY IT", chip "NIAMH'S DESK" | `:857`, `:921`–`:941` | Yes. "Niamh's workstation" (`:922`), "IT have isolated this PC" (`:930`). On t07 at 9.0 s she stands at the table beside the red-X PC, so the chip is fair. |
| T4 check | `:422`–`:436`, `:364`–`:390`, `:328`–`:362` | Yes. `isPhish: true` at `:350`, `false` at `:381`. |

## Sell

- v14 now gives T1 in the title's own two words, and the first half matches the picture. It no longer names only the panel (T8).
- v19 says the T4 link aloud and names no fake. It earns its place.
- v20 gives the right cue (the sender) and is a verdict, not a second lesson, so T2 holds with v21 as the one lesson.
- v21 is the episode's own heading and is no stronger than the episode.
- v18 `onCard: "hide"` and the new chip remove a doubled text layer and an ambiguous reading. The niamh shot is now named as the T9 picture.

## Timing (re-added)

| Line | Words / stops | Rate | Stops | Cue | Gate end | Cut | Tail |
|---|---|---|---|---|---|---|---|
| v14 | 10 / 1 | 5.70 | 4.95 + 0.3 = 5.25 | 9.40 + 0.2 = 9.60 | 15.30 | 15.60 | 0.30 |
| v19 | 6 / 0 | 3.42 | 2.97 | 46.12 + 0.2 = 46.32 | 49.74 | 50.17 | 0.43 |
| v20 | 7 / 1 | 3.99 | 3.465 + 0.3 = 3.77 | 50.17 + 0.2 = 50.37 | 54.36 | 54.67 | 0.31 |
| v21 | 8 / 1 | 4.56 | 3.96 + 0.3 = 4.26 | 54.67 + 0.2 = 54.87 | 59.43 | 60.87 | 1.44 |

All tails are at least 0.30. Words a second: at most 1.75.

Niamh: in 5.26, out 11.48 = 6.22 s. Speech 6.54–8.875 and 8.976–11.245 take time gives shot 1.280–3.615 and 3.716–5.985. In the cut, 37.10 + 1.28 = 38.38 for her first word, 2.11 s after v12 ends (36.27). Her last word ends at 37.10 + 5.985 = 43.085, 0.235 s before the cut at 43.32, and v18 starts 0.435 s after it. Burned cue times match.

Card and lesson: card + 0.60 to + 5.10 = 4.50 s (shot 4.50); lesson + 5.10 to + 11.30 = 6.20 s (shot 6.20); 11.30 sits inside the 12.5 s hold, and so does the late-settle case (+ 11.90). See R3-m3 for the case where both fallbacks apply.

Totals: 3.70 + 5.70 + 6.20 + 4.00 + 4.40 + 4.50 + 4.40 + 4.20 + 6.22 + 2.80 + 4.05 + 4.50 + 6.20 + 6.40 + 4.05 = 71.32 s. Restart thread 3.70 + 4.40 + 4.50 + 4.05 + 4.50 + 6.20 = 27.35 s.

Caption counts re-counted, all at or under 28: "Malware runs as you." 20; "Ransomware locks what" 21; "you can reach." 14; "Then the same restart" 21; "comes back." 11; "From IT's own address." 22; "This one's real." 16; "Updates close known holes." 26; "Restart the same day." 21; Niamh 26, 22, 23, 18; "NIAMH'S DESK" 12; "ISOLATED BY IT" 14; "FROM IT" 7; "Allowing what was blocked" 25.

## Framing checked on frames (16:9)

- **pick_restart, y 440–980 on t03.** At 5.0 s (before the pick) the intro's last line is at y 406–419 and "Choice 1 of 4" glyphs at 440–450. At 7.0 and 9.3 s (after) the intro ends at 435 and the label is at 456–466. The window holds both states, with both options, "Next choice" and the panel foot in. See R3-n1 on the top margin.
- **topic, y 165–525 at 12.8 s.** "Choice 3 of 4", the full situation and "What do you do?" are in; no part of option 1's box shows. The top 120 output rows are the dark room above the modal, so `voPos: "top"` covers nothing.
- **led_restart, y 40–580 at 25.4 s.** The heading, the "Here is where each of those choices led." line and card 1 with both its lines are in; card 2 is out. The tab strip shows "5 Debrief" as a label, as the script's notes accept.

## Findings

### Major

**R3-M1. The 9:16 topic row cannot keep the option boxes out on t03c at 1.125.** At 1.125 the window is 540 x 960 source pixels, and the renderer clamps it inside the 1080-row source (`visibleRect`; `letterbox.test.mjs` "zoom >= 1 is unchanged"). So the window starts between y 0 and 120 and ends between 960 and 1080. Option 1's box starts at about y 531 on t03 (the frame at 12.8 s), and the 520 px modal in t03c only makes the panel taller around the same centre. "Option boxes out" (framing table, 9:16 topic) cannot be framed. A muted 9:16 viewer would get "Click Allow so it stops" and the safe option under v14, which spends 6.2 s on the chip's topic (T3) rather than on "runs as you". Fix in the take, which costs nothing because t03c is not yet recorded. In `run()`, for t03c only, after the beat-2 `Next` and its sleep:

```js
const optHide = await page.addStyleTag({ content: '.epr-sbx-options, .epr-sbx-confirm, .epr-sbx-hint { visibility: hidden !important; }' });
mark('c3_shown'); await sleep(700); mark('frame:c3-unpicked', { optionsVisible: await visible(page, '.epr-sbx-options') });
await optHide.evaluate(n => n.remove()); await sleep(400);
await pressEl(page, /^Leave protection on and tell the service desk/);
```

`visibility` keeps the layout, so the marks stay valid, and the proof mark must show `optionsVisible: false`. Then change the 9:16 and 1:1 topic cells to: "1.125 (1:1: 2) on t03c, freeze at frame:c3-unpicked (options, Next choice and hint hidden for that frame only, proof mark); window x centred on the modal; `voPos: "top"`; measure". The other option is an edit-layer page-colour patch from option 1's top to the modal's inner foot (as led_restart 9:16 does), but that is a second exception, and the take fix is cleaner.

### minor

**R3-m1. t03c names no selector for the 714 px modal, and the new marks have no place in `run()`.** The spec says "the minigame container that holds `.epr-sbx-*`". In the engine, `.epr-sbx-root` has `max-width: 640px` (`episode-runner.css:191`) and the 714 px box is an ancestor, so capping the root alone leaves the outer frame at 714. `narrow(page, '.epr-kiosk-bezel', 560)`, which `run()` already calls, does not touch it: t03b shows this. Fix: add a dry-run probe mark `modal-chain` that walks up from `.epr-sbx-root` and records each ancestor's class and width, then write the 520 px rule against the class whose width is 714 (`narrow(page, '<that class>', 520)` with `BE_NARROW_PX` unset, plus `.epr-sbx-root { max-width: 496px !important }` if the root then overflows). Keep the `modal-box` mark (width at most 520) as the gate. Where the marks go: `c2_shown` straight after the beat-1 `Next` and its sleep; `c3_shown` and `frame:c3-unpicked` as in R3-M1. The beat-2 and beat-3 sleeps stay 1100 ms in total, so the c1 and c4 offsets the picks are cut from do not move.

**R3-m2. The 9:16 niamh inset at 2x is the shot's own scale.** 9:16 at 1.125 is already 2 output pixels per source pixel (M14), and `CaInset` scales from source pixels. A 2x inset therefore shows the PC at the size it already has in the shot. On t07 at 9.0 s, the red-X PC sits at about source x 676–733, y 746–790 and reads at about 115 x 90 output pixels in the 9:16 window. Fix: inset at **4x** on the screen, source rectangle about x 676–733, y 746–790 (measure on the t07 still), giving about 228 x 176 output, placed in the empty floor above the table (the top right of the window is clear when Niamh is below it), label "ISOLATED BY IT", during cue 2 (shot 3.716–5.985). If the 4x box covers Niamh or the caption, drop the inset and run "ISOLATED BY IT" as a timed chip (`seat.chips`) for cue 2 instead.

**R3-m3. The t08 hold does not cover both fallbacks at once.** With the t05 list fallback, list shrinks by 0.75 s and card grows to 5.25 s. If the card has also not settled by + 0.60 (the script's own hazard), card runs + 1.20 to + 6.45 and lesson + 6.45 to + 12.65, which is 0.15 s past the 12.5 s hold. Fix: hold the card **13.5 s** (`card-held` at row_open + 13.5) in t08 and t08b, and change "t08 holds the card 12.5 s" in the change table and the take row to 13.5.

**R3-m4. The t08 pointer move has no deadline against the card's in point.** Step (5) parks the pointer after `row_open`, but the card shot starts at row_open + 0.60. In the wide layout the list stays on the left, with the card pane to its right (t05 at 12.0 s), so the move to x 1800 crosses the card pane and could land inside the card window. Fix, added to step (5): "move with `steps` of 6 or fewer straight after `row_open`; mark `pointer-parked`; if `pointer-parked` is later than row_open + 0.50, the card's in point is `pointer-parked` + 0.10 and every later in and out point moves by the same amount (inside the 13.5 s hold)".

### Notes

**R3-n1. pick_restart's window starts on the label's first glyph row.** Before the pick, "Choice 1 of 4" is at y 440–450, so y 440 leaves 0 px above it. After the pick the intro ends at 435, so the band that keeps both states clean is y 436–440. The window is as R2 gave it and as ruled. Check the first output row on the render still. If it clips, y 437–977 (centre row 707, cy 0.6546) keeps the label 3 px in before the pick and the intro 2 px out after.

**R3-n2. "Then" and the 15:30 timestamp.** The cut runs "At a quarter to four ... locked" (15:45), then Niamh, then "Then the same restart comes back" over rows and a card stamped 15:30. The line is ruled, and "Then" reads as trailer order. A cheap way to make the clock less prominent is to frame the 16:9 card window on the subject and From line and leave the "Time 15:30" line out when the window is measured after t08. The list keeps its time column.

**R3-n3. The SPF, DKIM and DMARC lines are a false cue, not just a second one.** The fake 15:10 email also passes all three (`:337`–`:340`). If `auth-proof` shows them on the 15:30 card, they would suggest "passes checks, so real" next to v20. The script already keeps them out of the windows. Change the hazard's reason to say this.

**R3-n4. `sprite()` does not do what the Takes note says.** `_ca19.mjs` calls `checkSprite` from `ca05/_ca05.mjs`, which ignores the `strict` option. It throws only when `BE_SPRITE` is set and the key is neither `female_office_worker_v2` nor `BE_SPRITE`, and `BE_DRY` has no effect. `run-take.sh` defaults to `female_office_worker_v2` when `BE_SPRITE` is unset. The entry state is safe either way. Fix the sentence to: "`sprite()` marks the key and throws if `BE_SPRITE` is set and the player is not `female_office_worker_v2`".

**R3-n5. v14 and v21 cue splits have no switch time.** Each has two caption cues and one clip. The switch belongs at the measured start of the second sentence after voicing. Add "cue 2 from the measured second-sentence onset" to both caption rows, so the edit does not guess.

## Counts

B 0 · M 1 · m 4 · n 5
