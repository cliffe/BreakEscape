# ca06 trailer script r3: review R3 (timing and silent viewing)

27 Nov 2026. Reviewer: Sonnet 5.5, independent read of `ca06_trailer_script_r3.md` (a821093e6) against `ca-trailer-rules.md`, the takes in `~/video-takes-local/ca06/takes/`, the take scripts, the scenario, `CaClose`, `CaVo`, `timeline.js` and `lint-edit.mjs`. Probes and single frames only: no renders, no encodes, no servers started. The script file was not edited.

Result: 0 Blocker, 4 Major, 7 minor.

## Verified, no finding

| Check | Result |
|---|---|
| Beat table | 106 beats x 0.6815 s = 72.240 s. Every start and end in the table matches a recompute (to 0.01 s). 107 beats = 72.921 s. |
| Cached clips | v1 5.112 s, v2 2.400, v4 1.872, v4b 2.448 measured with ffprobe: they match the script. v5 1.320 s is 3.03 words/s and correctly unused. |
| 3.0 words/s cap on cached clips | v1 1.76, v2 2.08, v4 2.14, v4b 2.86 (7 words in 2.448 s). All pass. |
| v1 in a 9-beat open | Starts 4.29, ends 9.40, cut 10.22, gap 0.82, max clip 5.63. Passes. |
| Gates, all lines except v24 | v20 gap 0.80, v21 0.47 (reserve written), v22 0.69, v2 0.81, v4 0.43, v4b 0.51, v26 0.83, v23 0.93, v25 0.80, v30 0.53, v31 1.51. All at least 0.30 s. |
| Caption widths | Every narrator caption line, cast caption line, chip and `ca.only` line counted at 28 or fewer (longest: `TO: KAYLEE, WAREHOUSE STAFF` 27, `Security awareness training` 27). |
| Integer scales | 16:9 and 1:1 at 1, 2, 3; 9:16 at 0.5625, 1.125, 1.6875 (output scales 1, 2, 3). No push-ins. |
| Hook (16:9) | Frames at 6.6 and 10.2 s of `t08`: the notice (yellow, with a code) is at x 705 then 803, Zainab and her bubble beside it. In frame at zoom 2, cx 960. |
| "Where does this code go?" status line | `h.showLink` writes into the `.mail-link-status` paragraph that `mail-reader.js:276-280` appends straight after the card, inside the same pane. It is not at the pane foot unless the pane overflows (`position: sticky; bottom: 0`, `inbox-triage-minigame.css:129`). Distance from button to status line is expected to be well under 100 px, not 400. The reveal framing holds in principle; see M3 for the text it shows. |

## Majors

### M1. v24 is 9 words, not 8, and fails its gate

"The same trick, taped to the car park barrier." counts The, same, trick, taped, to, the, car, park, barrier = 9. Rate read 9 x 0.57 = 5.13 s; stops read 9 x 0.495 + 0.3 = 4.755 s. Governs 5.13 s. Starts 41.77, ends 46.90, cut 47.02: gap 0.12 s against the 0.30 s minimum. Max clip is 4.95 s. The script's 8 words, 4.56 s and 0.69 s gap are wrong. It also has no reserve, though it is below 0.50 s.

Fix, with numbers (all start at 41.77, cut 47.02):

| Line | Words | Governs | Ends | Gap |
|---|---|---|---|---|
| v24 (replace): "The same trick, taped to the barrier." | 7 | 3.99 | 45.76 | 1.26 |
| reserve: "The same trick, on the barrier." | 6 | 3.42 | 45.19 | 1.83 |

Captions: "The same trick, taped to\nthe barrier." (24, 12) and "The same trick, on\nthe barrier." (18, 12). The `item` chip `10:20 · STAFF CAR PARK` (22) already says car park. Re-check T11: `:244` says "Taped to the barrier at the staff car park entrance", so "barrier" is true. Also add the reserve to the reserve table.

### M2. S2: "Red-team analyst" is in frame in `lands` (all aspects) and in the start of `write` (9:16 and 1:1)

S2: in-game text with "red team" is kept out of frame. Frames from `t02` and `t02b`:

- `t02` 36.60 to 36.92 s (the first 0.33 s of `lands`): the compose form is scrolled to the top and shows "Send as / Red-team analyst <analyst@tarrowby.example>" at take y 120 to 145. The 16:9 window (zoom 2, y 10 to 550) contains it. The 9:16 and 1:1 windows (scale 1, whole height) contain it too.
- `t02b` 27.97 to about 28.8 s (the first 0.8 s of `write` in 9:16 and 1:1): the top line "Red-team analyst <analyst@tarrowby.example>" is visible. The 16:9 `write` window (y 130 to 670) cuts it off, so 16:9 is clean there.

The script's framing rows claim only the "Authorised exercise" mail row is a hazard. This is a second one.

Fix B (preferred, one re-record): re-record `t02` and `t02b` with the "Send as" row hidden. `hideText(page, /Red-team analyst/)` already exists in `_ca06.mjs` and `t05_work_phone.mjs` uses it for the tally. This also fixes M4. Owner question 6 already proposes a re-record of the last 4 s of `t02`; widen it to the whole take.

Fix A (edit only, no re-record): `lands` loses its Send click (the result is on screen from 36.93, so v26's "Send it." then sits on the panel's first frame). `lands` in = 36.97 (`t02b` 36.84); see M4 for the out. `write` in 9:16 and 1:1 starts at `t02b` 28.85, not 27.97, which is 0.88 s later. Then the ask line is set at `t02b` 33.45 and the 5.45 s window out is 34.30, so it now includes the ask.

### M3. The status line reads "This would have gone to: ...", not "This would go to: ..."

The triage host passes `linkPrefix: 'This would have gone to: '` (`inbox-triage-minigame.js:272`; confirmed by `test/js/social-triage-kinds.test.mjs:248,261`). The script's `reveal` row, the `t11` assert (second hold) and the marks all say "This would go to: https://tarrowby-parking.example/pay". The assert would throw on every run, and the picture shows the past-tense line. Fix the script text and assert to "This would have gone to: https://tarrowby-parking.example/pay".

Length: 25 + 36 = 61 characters at 16 px. In 9:16 at scale 2 that is about 1,100 px, over the 1,080 px canvas, so it will wrap (the style is `overflow-wrap: anywhere`) in the middle of the address. In the dry run, record `address-box` width in all three aspects. If it wraps, start the 9:16 and 1:1 narrow card at a width that keeps it on one line (the `narrowMail(760)` value) or accept a two-line wrap and frame for it.

### M4. `lands` out point is on the next panel, and the result is on screen from 0.3 s, not 1.8 s

Frames on `t02`: the result panel ("It landed. They acted on it.", three ticks, two small paragraphs) appears at 36.95, 0.02 s after the `send` mark, not at the `landed-held` mark of 38.43. At 39.97 and 40.01 the kiosk heading panel ("Now it lands on you") has already replaced it; the last clean frame is about 39.90. The script's out of 40.01, and its note that the mail closes at 40.08, are wrong, so the shot ends on one or two frames of the flip panel. The same shift applies to `t02b` (about 0.13 s earlier): its out of 39.88 includes the flip panel.

The script's shot description ("at 1.8 s the result") is also wrong: the panel is static from 0.3 s to the end, so the picture does not change while v26 says "Kaylee scans.".

Clean material in the existing take is 36.97 to 39.90 = 2.93 s. A 5-beat `lands` (3.41 s) cannot be cut clean from it. Choose:

- Fix B (with M2): re-record `t02` and `t02b`, holding the result panel at least 4.5 s before the flip. Keep `lands` at 5 beats.
- Fix A (no re-record): `lands` becomes 4 beats (2.73 s), `write` becomes 9 beats (6.13 s). Total stays 106 beats and every later start is unchanged. `write` out moves to 34.23 (wide), so the ask line is set inside the window and v4b "Ask her to scan the parking code" (31.80 to 34.25) finally sits on the ask being set (today it is spoken over a picture that has not got there yet; the ask is set at 33.58, after the out of 33.55). v26 must start at +0.10, not +0.30: 4 words, 1 stop, governs 2.28 s, ends 2.38 of 2.73, gap 0.35. Reserve for v26: "Send it. She scans." (4 words, same read, no gain), or drop to "Kaylee scans it." (3 words, 1.71 s, gap 0.92).

## Minor

### m1. The hook in 9:16 and 1:1: the notice is in the window only at one centre

At zoom 1.125 (9:16) and zoom 2 (1:1) the window is 540 source px wide. The script's fallback ("centre between Zainab and the notice") fails: at cx 881 the window is 611 to 1151 and Zainab's bubble (710 to 1160 at 6.6 s, 740 to 1187 at 10.2 s) is cut by 9 to 36 px. The camera drifts about 98 px during the shot, so Zainab stays near x 940 while the notice moves from x 705 to 803.

Numbers: use cx 935 (window 665 to 1205). The notice is inside from the first frame (left edge 685, margin 20 px) and the bubble's right edge at the end (1187, margin 18 px). Vertical: bubble top 297 to Zainab's feet 630, so cy 460 (1:1) or cy 540 (9:16, window 60 to 1020) both fit. The margins are tight; confirm on a frame at the take's first and last frame. Also in the table: at 16:9 and 1:1 the notice is about 42 x 56 source px, so 84 x 112 px output. It reads as a yellow poster with a code. The bubble text does the work.

### m2. `sticker`: the picture shows no sticker

v22 "Scammers stick their code over a real one." and its caption claim something the frame cannot show. The wall notice in the game is an ordinary yellow poster with a code; the sticker exists only in the examine text (`scenario.json.erb:1241`, `:1245`). A sound-off viewer sees an unchanged poster. The script's own fallback ("let v22 carry it") is the failure. Options: reword to what the picture supports, for example v22 "A code on a wall looks official." (7 words, 3.99 s, ends 24.63 from 20.64, gap 1.27; caption "A code on a wall\nlooks official." 16, 14), or add a visible sticker in the edit layer. Owner choice.

### m3. v30 starts 1.0 s before its words appear on the card

v30 starts at close + 0.2 s (62.22). Stage 1 text appears at `tag` 1.2 s (63.22). The voice says "The only security awareness" over the slide-in. Fix: move v30 to close + 1.0 (63.02); v31 to close + 7.8 (69.82), split 7.6. Gates unchanged: v30 max clip 6.50 s (69.82 - 0.30 - 63.02), v31 ends 71.53, gap 0.71 s. Stage 1 readable 6.4 s, stage 2 2.62 s. If v30 is over 6.50 s, the 107-beat fallback adds 0.68 s to every one of those times. The script's wording "v31, the stage split and the plate each move 0.68 s later" is right, but v30's own max clip also rises to 7.18 s; say so.

### m4. Close timing: full values for `ca.timing` (lint-checked)

`lint-edit.mjs:131-135` needs all five keys as positive numbers that do not fall (`slide_end <= shrink_end <= text <= url <= tag`) and `tag` no greater than the close's duration; and `ca.stages.split` must exceed `tag` (`:158`). The script gives only `tag` 1.2 and says the rest are "all before it". Proposed:

| Key | Seconds | Frames at 30 fps |
|---|---|---|
| `slide_end` | 0.6 | 18 |
| `shrink_end` | 1.0 | 30 (shrink 12 frames) |
| `text` | 1.0 | 30 |
| `url` | 1.1 | 33 (unused when staged, required by lint) |
| `tag` | 1.2 | 36 |

Passes the ordering, 1.2 is under 10.22, and 6.8 (or 7.6 per m3) is over 1.2. `closeFrames` sets `shrinkStart` to `slideEnd`, so the slide runs 0.6 s (stock 0.8 s) and the shrink 0.4 s (stock 0.73 s): about 1.5 times faster than stock and it will look brisk. If it looks rushed, fall back to the script's stated alternative (stock 3 s timing, `tag` 2.13). A stock-shaped middle option: 0.7 / 1.1 / 1.1 / 1.15 / 1.3 (also lint-clean).

### m5. Chapter-card captions repeat the card title

v23's caption "Now it's your phone." is the same words as the card title "Now it's your phone" (`CaVo` places it above the plate), and v2's "First, you play the attacker." almost repeats "You play the attacker". A sound-off viewer reads the same line twice on a 3.41 s card. `cue.onCard: "hide"` suppresses the burned caption (audio and `.srt` stay). Propose `onCard: "hide"` on v23 and v2, or keep them as M5 requires a caption on every voiced line; owner's call. Same pattern as owner question 3 (Zainab's bubble).

### m6. t13: the stated hazard is partly wrong, and the real ones are not listed

The script says "A choice menu follows her second line on a 45 s timer if the chat is opened". From the scenario (`scenario.json.erb:107-139`, `:1092-1150`) and the ask cue (`ask-cue.js`):

- The menu appears only if the chat is opened (Z2 carries `targetKnot: ca06_notice`). Nothing opens it by proximity.
- The 45 s timer (`kit_ca06_t_tail`) starts at `asked` and sets `notice_choice` to `silent` unprompted; at 85 s `kit_ca06_done` is set. A take of about 14 s after `asked` is far from both.
- Not listed, and in frame: the "!" marker over Zainab for 45 s from Z2 (partly visible under her bubble in `t07` at 12.5 and 15.9 s), and a toast "Zainab Hussain is asking you something" for 6 s (hidden by `--hide-hud` in `t07`, so likely hidden here).

Proposed method for `t13` (unproven, needs the dry run the script already asks for): add `--set kit_ca06_notice_choice=silent` to the step-away seed. Z2's and the ask cue's mappings both need `kit_ca06_notice_choice === ''`, and `onceOnly` mappings are not fired by `--set` (the `t07` header says the same of `kit_quiet`), so Z1 still plays, Zainab still walks to the notice, and there is no Z2, no "!" marker, no toast and no timer. The take then does not wait for a second bubble: look up, wait for the Z1 bubble to clear (`bw` already marks it), walk the player, hold. If the string seed does not take, the fallback is to run the existing take and call `window.askCue.clear('kit_zainab_hussain')` after Z2 starts (cosmetic, no state change). Dry run to prove: no Z2 bubble within 12 s of `arrive`, no marker, `person-chat-opened` never marked.

Also unproven and worth a mark: the player's walk is scripted at "about 2 s"; no take has walked the player in this room. Mark `walk-start` and `arrive` in the dry run. If it takes over 2.5 s, start the window later or start the player closer. Record whether a proximity prompt shows beside Zainab at `arrive`. At zoom 3 (640 x 360 source) the window covers only the last 300 px of the walk.

### m7. Smaller notes

- v4's gap is 0.43 s (below 0.50 s) and it has no reserve. It is a measured clip, so there is no risk; say so in the table rather than leaving the rule apparently unmet.
- `reveal`: the status line is hidden in the first hold and the button hidden until "between holds": the take's two holds are 11.5 s and 7.0 s of one card. The "Back to list" button (`mail-reader.js:262`) sits above the card in the pane. Check it is hidden or out of frame in the dry run (it is not listed in `HIDE_PHONE`).
- Sound-off sense overall: hook (bubble and caption), define (captions and card), reveal (address and chip), choice (chip and buttons) all read without sound. `choice` is 3.41 s of a static card with no voice or caption on the picture: acceptable under S1 (under 4 s) but the shortest read of the film for a viewer who must read a card, a caption, four buttons and a chip.

## Not checked

- I ran no server, so M3's wrap, m6's `--set` string seed and the walk timing are untested. `t11`, `t12` and `t13` do not exist yet, so their geometry (button to status line, heading out of frame at zoom 2 or 3) is inferred from the canteen card geometry in `t05` run B (card 152 to 504, heading 168 to 232, body 236 to 284, code 294 to 448, caption 456 to 480). With the button (44 px minimum) and the status line added, zoom 3 with a window from about y 290 keeps the heading and body out of the frame.
- The 9:16 and 1:1 `define`, `item`, `reveal`, `choice` and `sticker` crops (they use takes not yet recorded).
- The `.srt` output, loudness and ducking, and the actual TTS lengths of the nine lines to voice.
- The ink (`chidi_okeke.ink`) was not opened; the t13 reading rests on `scenario.json.erb` and the `t07` take script.
- Selling and truth (R2 covers it); S3 and S4 wording were not re-reviewed.
