# ca01 trailer script r6: R3 timing and silent-viewing review

Reviewer: independent read, 27 Nov 2026, of `ca01_trailer_script_r6.md` (9b58028aa) against `docs/video/recipes/ca-trailer-rules.md`. Evidence: the take marks and frames in `~/video-takes-local/ca01/takes/`, the cached VO in `~/video-takes-local/ca01/vo_v2/trim/`, `CaClose.tsx`, `CaVo.tsx`, `lint-edit.mjs`, and the mail and triage code under `public/break_escape/`. Probes and single frames only; nothing rendered or encoded. The script was not edited.

Tally: 0 Blocker, 4 Major, 11 minor.

## What passes

- **Beats.** 10+11+13+6+7+13+4+10+7+18+6+15+20 = 140 beats x 0.5 s = 70.00 s. Every start, end and duration in the beat table re-derives. M10 met (70 to 75 s). Hook 5.00 s.
- **VO gates.** All 14 lines re-run at 0.57 s per word and at 0.495 s per word + 0.3 s per internal stop, longer read governing, cached clips at measured length. Word and stop counts match. Every gap is 0.30 s or more. Tightest: v1 0.338 s, v20 0.34 s, v23 0.45 s, v2 0.40 s. Max-clip column re-derives for all 14.
- **Reserves.** v20 3.42 s (gap 1.48), v21 4.065 s (2.235), v23 2.28 s (1.02), v24 3.42 s (1.18), v25 2.85 s (1.35). All pass.
- **v1.** `ca01/vo_v2/trim/v1.mp3` is 5.112 s and byte-identical to `ca16/vo/Sulafat_v2/trim/v1.mp3`. Start 5.05 ends at 10.162, 0.338 s before the cut. Latest legal start is 5.088 (0.088 s into the card). Slack at 5.05 is 0.038 s, one frame, so the cue must be written at exactly 5.05 with `end` 10.162. The clip has 0.072 s of lead silence, so speech begins about 5.12 s.
- **3.0 words per second.** Cached clips: v1 1.76, v2 2.08, v3 2.40, v4 2.45, v4b 2.58, v5 2.72. Fresh lines are gated at 1.75 to 1.8. All under 3.0. Cached lines of this kind run 0.37 to 0.48 s per word against the gate's 0.57, so v20 and v21 will probably land 15 to 30 per cent under their gates.
- **Cast timing.** Adaeze 14.946 to 21.722 in `t05` (`line-end` mark); window 14.65 to 22.15 gives start 0.296 s in, end 7.07 s of 7.50 s (0.43 s clear). The chat UI is still on screen at 22.15 (frame checked at 21.7, 22.0, 22.1, 22.15; `chat-closed` 22.363). No narrator over her (v25 ends 48.72, her line starts 52.80).
- **Captions at 28.** Every caption line, reserve caption, corner chip, card line, chip and tagline part is at 28 or under; counts in the script are right (longest: "Ring the person back / on a number you already hold" 28, `YOUR EMAIL, AS THE SUPPLIER` 27, `The only security awareness` 27, `Fake requests from the boss` 27). Corner chips are upper case as the lint requires.
- **Selectors the takes hide** (grep of `public/break_escape/js` and `css`):
  - `.tri-actions`: `inbox-triage-minigame.js:691`, wraps `.tri-verdicts` (`:712`) and the four `.tri-verdict` buttons. The `.tri-verdicts` fallback is not needed. It is `position: sticky` (`inbox-triage-minigame.css:91`), so `visibility: hidden` keeps the layout.
  - `.tri-progress`: `inbox-triage-minigame.js:254`, the "0 of 6 sorted" line.
  - `.aw-team-tally`: `:261`, the "Phish stopped for the team" bar (awareness skin, immediate feedback only, which this episode is).
  - `.mail-redflag-meter`: `mail-composer.js:1406`.
  - "Send as": the row is `.mail-compose-sendas` (`mail-composer.js:1078`); the value reads "Red-team analyst <analyst@brightwellfoods.example>" (`scenario.json.erb:557`).
- **Done-then-reply flow.** `checklistTiming` is `onSend` (`scenario.json.erb:599`), so the green panel comes straight after Send, as `t02` frames show. "Done" (`.mail-checklist-done`) dismisses the panel and, on a landing, calls `closeCompose()` and returns to the inbox (`mail-client-minigame.js:896, 922`). The reply is appended to the open client's list, not shown as a toast (`mail-notification.js`, `notifyNewMail` returns `appended` while a client is open). Subject is `Re: ` + the sent subject (`mail-scheduler.js:760`). In `t02` the reply row appeared 6.46 s after Send (`send` 38.843, `reply-in` 45.305), so "wait for `reply-in`, then Done, then click the row" is sound. The `t08` plan works as written.
- **Integer scales.** Every zoom is in the allowed sets. Checked against the lint's formula (`scale = max(w/sw, h/sh) x zoom`): 16:9 and 1:1 base 1, so 1, 2, 3; 9:16 base 1.7778, so 0.5625, 1.125 and 1.6875 give scales 1, 2 and 3. No push-ins.
- **Row 4 and the list.** The `t04` frame at 12 s shows six unread rows in time order, Pennine Oat Mills fourth (11:30). Reading pane x 826 to 1407, panel x 482 to 1438, counters at y 113 to 158, buttons from y 508.

## Findings

### M-1 (Major). v1 is left without a caption, but `ca-open` does not show its words

The script says "v1: no caption: `ca-open` shows its own text". `CaOpen.tsx` draws only the seam, the two halves, the tabs and the title card (title and company): "Invoice fraud / Brightwell Foods". It never shows "Hacktivity Cyber Aware: Security awareness training you can play." A muted viewer reads no brand line at all, which fails M5 (a caption on every voiced line) and removes the W4 opener from sound-off viewing. `CaVo.tsx` does draw captions over `ca_open` (only `ca_close` and `card` have `onCard` branches; the file's header comment saying "ca_open shots: no caption" is stale), and ca16 burns v1 as a three-line caption.

Fix: caption v1 as ca16 does, `"Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play."` (23, 27, 13). Delete "no caption" from the VO notes. Frame-check the three-line plate against the title card in 1:1 and 9:16.

### M-2 (Major). The 1:1 close does not fit as specified, and the script never says which wordmark or layout it uses

The "Close card fields" table has no `wordmark`, `logo`, `ground` or `layout`. The ca02 and ca16 edits use `wordmark: ["HACKTIVITY","CYBER AWARE"]` (the logo) and ca16 adds `layout["1:1"].mark_y: 0.14`. I replicated the `CaClose` layout arithmetic (u, `mS`, `gy`, `belowY`, `blockTop`, `blockBottom`, the size ladder 56/48/40/32/24) with VT323 widths measured in headless Chrome (27 characters = 594 px at 56 px). Stage 1 block, three `only` lines, "Also inside:" and three chips:

| Aspect | Wordmark | `mark_y` | Block top to bottom limit | Size drawn |
|---|---|---|---|---|
| 16:9 | either | default | 673 to 1040 (367 px free, 312 needed) | 56. Chip row 1716 px of the 1728 allowed (12 px spare) |
| 9:16 | either | default | 1018 or 1150 to 1880 | 56 |
| 1:1 | text | default (0.30) | 766 to 1040 (274 free, 248 needed) | **24** |
| 1:1 | logo | default | 898 to 1040 (142 free) | **does not fit: falls through to 24 and runs to y 1146, off a 1080 frame** |
| 1:1 | text | 0.14 | 593 to 1040 | 48 |
| 1:1 | logo | 0.14 | 725 to 1040 | 32 |

So the script's own check ("32 px or more, else drop the third chip") fails at the default, and dropping a chip (32 px at default, text wordmark) does not help the logo case. Stage 2 has the same cause: with the default `mark_y` and the logo, the two-line tagline (96 px, 192 px tall) starts near y 886 and ends near 1078, over the plate, which starts near y 948. At `mark_y` 0.14 the tagline ends near 773.

Fix: add to the table `wordmark: ["HACKTIVITY","CYBER AWARE"]` (as ca02 and ca16) and `layout: {"1:1": {"mark_y": 0.14}}`; expect 56, 56 and 32 px in 16:9, 9:16 and 1:1. Keep three chips (no drop needed). Replace the "drop the third chip" instruction with "the 1:1 stage 1 block must draw at 32 px or more; confirm on one still". 16:9 stage 1 has only 12 px spare in the chip row: any chip lengthened by one character drops the row to 48 px, so treat 27 characters as the working maximum for that chip.

### M-3 (Major). 9:16 window widths are wrong, so the narrow takes and 9:16 crops as written do not fit

The framing note says "9:16 at 1.6875 shows a 640 px wide source window ... 1.125 shows 960 px". Those are the 16:9 figures. In 9:16 the output is 1080 wide, so the source window is 1080 / scale: zoom 0.5625 (scale 1) shows 1080 px, 1.125 (scale 2) shows 540 px, 1.6875 (scale 3) shows 360 px. Consequences in the table:

- hook, choice: "zoom 1.125 on `t07n`" with a 760 px narrowed panel shows 540 px of a 760 px panel. The panel is clipped on both sides.
- define, calm: "1.6875 if the reading pane is 640 px or less, else 1.125" should read 360 px and 540 px.
- research, build, send, reply (`t08n` at 560 px): "1.6875" shows 360 px of a 560 px panel; "1.125" shows 540 px, still 20 px short.
- 1:1 values are right (1080 / zoom: 1080, 540, 360).

ca16 solved this by recording the narrow take at a 520 px bezel so that zoom 1.125 holds it. Fix: record `t07n` and `t08n` at 520 px (`BE_NARROW_PX=520`), set every 9:16 shot to 1.125 on the narrow take, 1:1 to 2 on it (540 px window, 520 px panel), and correct the note to 1080 / 540 / 360. Check the narrowed triage layout does not flip the verdict row to a column (`inbox-triage-minigame.css:339`), which would change the `choice` crop height. This is a take-width change, so it must be settled before recording.

### M-4 (Major). "Red team lead" shows in the reply shot (S2), and the take does not catch it

`t08` hides three things (the Red flags panel, the "Send as" value, and text matching `/Authorised exercise/`). The seeded email row also carries its sender: `from.name` "Red team lead" (`scenario.json.erb:587`), drawn as `.mail-row-who` on the first line of the row (`mail-reader.js:203`). Hiding the subject text leaves "Red team lead" in the list. The `reply` shot is zoom 2 (960 px wide) on a panel 956 px wide, so the whole list column (x 512 to 816) is in the 16:9 window, and the script's "outside the window" is wrong. S2 bans "red team" in anything on screen, and the take's "throws if any of the three is visible" does not cover this fourth string.

Fix: hide the whole row (`.mail-row` whose text matches `/Authorised exercise|Red team/i`, `visibility: hidden`), and add it to the take's throw list and to "Never on screen". Also check the opened reply card's To line: if the reader prints the account's display name it will read "Red-team analyst" and needs the same treatment.

### m-1 (minor). The `send` window ends 0.1 s after the press, which includes green-panel frames

Frames of `t02` (30 fps): 38.800, 38.833 and 38.867 show the builder with Send glowing; 38.900 shows the green "It landed" panel. The press is the `send` mark, 38.843, and the panel is up 0.06 s later (`landed` mark 38.879). A window "ending 0.1 s after the press" ends at about 38.94, three frames into the panel. The script's own condition ("no frame of the green panel") is right; the number is wrong.

Fix: end the window at the `send` mark + 0.03 s (last builder frame, one frame after the mark), and write that in the take notes. With a 2.0 s shot that puts the press 1.97 s in rather than 1.9 s: window start = `send` mark - 1.97 s. Confirm on frames.

### m-2 (minor). Nominal crop centre x 1117 is wrong for the zoom-2 shots

`choice` (and `reply`) at zoom 2 are 960 px wide. Centred on x 1117 the window spans x 637 to 1597, which slices the mail list through its middle and shows 159 px (318 output px) of dead background right of the panel (panel ends x 1438). The zoom-3 windows (640 px, x 797 to 1437) are fine. Fix: centre the zoom-2 windows on the panel, x 960 (window x 480 to 1440), keeping the y rules. The `choice` window at y (buttons bottom + 12) minus 540 then holds the list, pane and buttons with nothing cut.

### m-3 (minor). The captures have no pointer, so "the pointer drifts towards Trust" is invisible

Frames at 37.9 and 38.8 of `t02` and at 12 s of `t04` show hover glows but no cursor. The `choice` plan rests the pointer "just left of Trust": that is over empty pane, so no button glows and the 3.0 s shot is a still. The `send` shot shows Send glowing, which is enough. Fix: say in the script that `choice` is a still; if the owner wants movement, rest the pointer on Trust's edge for the last 1.5 s so Trust glows, nothing pressed. A glow on Trust leans the viewer towards the wrong answer, which suits the S6 intent.

### m-4 (minor). v30's words appear 0.70 s after the voice starts

Stage 1 begins at `timing.tag` 1.0 s (61.0 s); v30 starts at 60.30 s. The first 0.70 s of "The only security" is heard over a card that shows only the mark. A muted viewer is unaffected. Fix if wanted: `timing.tag` 0.8 (allowed: `tag` must be at or after `text` 0.8) brings the block in at 60.8 s. Stage 1 then runs 0.8 to 7.0 s.

### m-5 (minor). `onCard: "hide"` on v2, v23, v30 and v31 does not break M5; a rule note is needed

- v23 (card "Now it lands on you"), v31 (plate "Learn on Hacktivity.co.uk") and v30 (`ca.only`, three lines that join to the spoken text exactly) show the spoken words. v2 is spoken "First, you play the attacker." over the card "You play the attacker" (one word less). The heading is on screen from frame 0 of the chapter card (`CaChapter.tsx` has no heading reveal).
- v30 stays on screen 61.0 to 67.0 against speech 60.30 to 66.57; v31's plate is up from 67.0 against speech 67.20 to 68.91.
- `CaVo` suppresses a cue only for that cue; the `.srt` keeps it. I did not render an `.srt` to confirm.

Fix: add one sentence to M5 in the rules file: "a voiced line may drop its burned caption when the same words are on a card or plate in all three aspects, at 28 characters or fewer per line, for the length of the speech" so the next reviewer does not log it as a fail. In the script, change v2's note to say the card drops "First,".

### m-6 (minor). The `calm` crop does not end above the buttons

The script says the window "ends above the `buttons-box` top". Card top is y 172, so the window is y 160 to 520, and the buttons start at y 508: 12 px of the button strip is inside. It is harmless because the take hides `.tri-actions`, but the sentence is wrong. Fix: delete the clause, or lift the window to end at 508 (top edge 148, which then catches the bottom of the hidden bar).

### m-7 (minor). The "hidden" checks must use computed style, and the copied wait helper will not notice

`visible()` in `_ca01.mjs` tests `offsetParent`, which is non-null for `visibility: hidden` elements. `t04`'s `waitVisible(page, '.tri-verdict')` therefore passes while the buttons are hidden. The script already says "computed visibility"; make sure `t07` and `t08` use `getComputedStyle(el).visibility` for the throw, and wait for `.tri-actions` to exist rather than to be "visible".

### m-8 (minor). The three lesson captions have no times

M5 asks for a timed caption on every voiced line; the lesson says "three timed captions" with no in and out. By word share (10, 6 and 8 of 24 words over 6.776 s, shot-local start 0.296 s): caption 1 at 0.30 to 3.12 s, caption 2 at 3.12 to 4.81 s, caption 3 at 4.81 to 7.07 s. Add the three pairs to the Burned captions list, then confirm against the take's words.

### m-9 (minor). After v21 and v25 the `choice` is no longer a choice a viewer could get wrong (S6)

By 49.5 s the viewer has been told "It's fake" (10.7 s) and "The address has one extra hyphen" (45.3 s), so the Trust, Report, Delete, Verify shot is a quiz with the answer already given. For a muted viewer the captions give the same answer. The script's S6 reasoning ("passes a glance") holds for the hook, not for 49.5 s. This is a sell question, not timing, so I leave it to the sell reviewer: the cheap options are to move the `choice` shot before v25 (it is silent, so M9 allows it), or to call it a "your turn" beat and say so in the chip (`WHAT WOULD YOU DO?` already does).

### m-10 (minor). Chip 3 repeats the lesson (S5)

"A bank change done right" is Marsh End Eggs, the supplier change Adaeze rings to confirm: the lesson itself, in its good form. S5 says no chip repeats the featured lesson. A topic from `att:273-297` ("Need this paid today") is already chip 2. Candidate from the same file: the `PO-4471 raised` row (`att:214`) as a "Real order, real supplier" contrast, or drop to two chips, which also relieves the 16:9 row width (M-2). For the sell reviewer.

### m-11 (minor). `reply` text size for a muted viewer, and one stale source note

- The `reply` crop at zoom 2 shows the reply body at about 32 px output, readable; the crop must keep the "Thanks Derek ..." line clear of the burned plate. The plate (two lines at 60 px, bottom 6 per cent) covers output y 865 to 1015, source y 582 to 690 of the window, which is below the reply body. Check on the first still.
- `CaVo.tsx`'s header says "ca_open shots: no caption" while the code captions them (see M-1). Worth a one-line fix in the component so the next script writer does not repeat the mistake.

## Sound-off walk

With the sound off the film reads: hook caption (v20, 18 and 26 characters), chip `WHAT IS INVOICE FRAUD?` with the 3-line fake-and-gone caption, red card "You play the attacker", research, build, send, reply captions, blue card, calm captions, a still with `WHAT WOULD YOU DO?`, three captions for Adaeze, then the staged close card (the only line, three chips, the plate). Two gaps: the opening brand line (M-1) and the stretch from 48.72 s to 52.80 s with no voice (4.08 s across the end of `calm` and the silent `choice`; each shot is under the 4 s S1 limit on its own). Nothing in the cut is a bullet slide.

## Not checked

- No render, `.srt` or encode was produced; caption plate placement over each crop, the three-line v1 plate over `ca-open`, and the stage 2 tagline against the plate were computed from the component code, not seen.
- `t07`, `t07n` and `t08` do not exist yet, so every nominal centre for the new takes rests on `t04` and `t02` frames, and 9:16 and 1:1 on narrow-panel layouts I could not see. The Pennine card is taller than the Harlow card in `t04`; its `card-box` is not known.
- VT323 chip widths came from headless Chrome canvas measurement of the shipped woff2, not from a render of `CaClose`.
- OSINT page geometry for the `research` crop (centre 836, 500) not re-measured.
- The music file, beat grid alignment of the edit list, and loudness were not examined.
- Sell, S1 to S7 and T1 to T11 judgements were left to the other reviewers, apart from the items noted above.
