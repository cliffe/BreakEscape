# ca17 trailer script r6: delta review R4

Reviewed: `docs/video/scripts/ca17_trailer_script_r6.md` against r5 and `docs/video/takes_ca17.md` (diff 059879890..972a2797d), the measured VO (`ca_final5_vo_measured.json`, manifest), `scenario.json.erb`, `shared-desk-minigame.css`, `shared-desk-week-minigame.js`, `CA_THEME_TWO_SEATS.md`. Delta only; accepted rulings not reopened.

Result: **B0, M1, m3.**

## Arithmetic and timing (all pass)

- Shot durations sum to 74.95 s (4.91, 5.70, 3.20, 4.80, 5.21, 3.20, 7.00, 3.00, 4.10, 2.10, 2.60, 3.40, 3.00, 4.40+3.10, 5.33, 6.30, 3.60); every row's start/end in the table is the running sum.
- Shifts against r5: topic +0.2, bins -0.2, so everything from format to bins is +0.2 and bins end at 43.22 as before; all cue starts (v11 24.02, v12 27.22, v2 34.22, v13 37.22) and the mousedown (33.82) moved by exactly 0.2.
- Narrator table: every cue end = start + audible; tails recompute (v1 0.39, v1b 0.86, v1c 0.81, v11 0.84, v2 0.98, v13 0.83, v4 0.82, v6 0.61, v6b 0.47, v8 1.24, v9 1.11, only 0.55, cta 0.35). v7 to v7b gap 0.25, v7b to v8 0.31.
- Clearances: v1c ends 17.80, Nilesh sentence 3 at 18.61 + (5.03 - 4.92) = 18.72, 0.92 s. Nilesh's speech ends 23.57, v11 24.02 (0.45). v9 ends 62.44, Fatima 63.55. Fatima ends 64.75, cut 65.05, `only` 66.05.
- Format cues: 18.72 / 21.33 / 22.27 / 23.82 recompute from clip 5.03 / 7.64 / 8.58 / 10.137 with the 18.61 start. v12 split 27.22 + 2.72 = 29.94; Customers_all click 30.02.
- Music: drop 57.245 (inside inbox_card), lift 65.423 (0.37 s into the close), fade 72.45, window end 149.44; all recompute.
- Bins sweep order Allowed, Not allowed, Ask first matches S01 allowed, S09 not_allowed, S12 ask in the scenario; S03 is `ask`; card texts match verbatim. Bin legend (the hint) is in the sort intro only, so the bins shot does not show it.
- Formatmoor: `e17_free_tool`, time 15:30, last of six, subject and body as quoted (14 words and a link).
- Takes doc rows (t04 4.8 s hold and 0.7 s sweep, t05 split, t09 `.shd-line` mark) match the script rows.

## Findings

### M1. The TUESDAY inset has no source box: `.shd-line` is the whole four-sentence prompt, not the 11-word sentence

`shared-desk-week-minigame.js:120` draws `call.prompt` as one `<p class="shd-line">`. Tuesday's prompt (`scenario.json.erb:~485`) is four sentences: "A price list will not open and the two o'clock run needs it. A search result offers a free converter with an Install button. The software portal icon is on the desktop. "Message the service desk" is on the taskbar." The script (week row, scale table) and takes doc t09 say the mark is "the `.shd-line` box (the prompt sentence)". It is the whole paragraph. A rectangular `src` cut from that box shows the neighbouring sentences' line fragments, and the sentence can wrap mid-line, so it is not a rectangle at all.

Width also decides it. `.shd-line` allows up to 64ch at 16 px (`.shd-root`, "nothing under 16px"). The inset rule needs `scale` of 2 or more for 32 px text, so in 9:16 and 1:1 (1080 px output) the source crop can be at most about 500 px wide. A 64-character sentence in a card that wide does not fit on one line, and `scale: 3` fits less. The "line at 32 output px or more in every aspect" claim has no geometry that delivers it yet.

Fix: in t09, wrap the sentence in a `<span>` by DOM edit (text unchanged) and log its `getClientRects()`; hide the other three sentences with take CSS (state this in the takes doc: the viewer sees one sentence of a four-sentence prompt, which is a crop, not a claim); add narrow-card CSS in the style of `NARROW_SORT_CSS` (cap the `.shd-callcard` at about 480 source px) so the sentence wraps to a rectangle that fits 1080 px at scale 2. Add a stated fallback if it still does not fit: drop to one aspect-specific line break rather than scale below 2 (the 32 px floor holds only for scale 2 or more at 16 px source).

### m1. Inset scale gloss is wrong, and the inset's timing and place are unspecified

Script line 162 and takes t08: "a 9:16 zoom of 1.125 is written as `scale: 2`". The inset `scale` is absolute output pixels per source pixel (`CA_THEME_TWO_SEATS.md:66`; `at` is in output pixels), so `scale: 2` is 2.0, not 1.125. This matters now because the 32 px claim depends on it: at a real 1.125 the 16 px text is 18 px. Reword: "inset `scale` is absolute and independent of the shot's zoom; 2 gives 32 px from 16 px source". Also give the inset `from` and `to` (suggest from 0.2 to the cut, since v13's cue starts at 0.2) and its `at` clear of the v13 caption's lowest-26% band, and say whether the inset sits over the card or in the letterbox in 9:16.

### m2. Customers_all line is 17 words, not 16

"Every customer, address and contact. It's on the desktop, so it opens for anyone signed in here." counts 17. Script exception 5 ("16 words ... 4.0 words a second") and takes t08 ("4.0 s for 16 words") should read 17 words and 4.25 words a second. The ruling stands; only the figure is wrong, and it sits at the top of the muted rate it calls "comfortable".

### m3. Inbox shot lengths state the click as the join, but the join is the card-open frame

The rows give `inbox_list` 4.40 s with the click at shot 4.4 s and `inbox_card` 3.10 s, and the text says the join falls "a few frames after the click". v8's cue is the click + 0.2 = 56.82. If card-open is, say, 3 frames (0.1 s) after the click, the list is 4.5 s and the card 3.0 s, still summing to 7.50. Say so once ("list 4.4 to 4.5 s, card 3.0 to 3.1 s; the 7.5 s total is fixed; v8 cue stays at the click + 0.2"), and make the takes doc's "opened card held at least 3.1 s" read "at least 3.1 s after card-open" so the capture hold covers the shorter card.

## Checked, no finding

- Captions, cues and buttons vs cast lines: no narrator cue overlaps a cast line; no narration over the Send press (v12 ends 31.04, mousedown 33.82); v8's cue needs the card open, which the click provides.
- Nothing claims what the game will not show: the bins shot is cursor only with no reason panel; the week shows one sentence and no options; the card-open frame has no verb buttons (hidden in `INBOX_HIDE_CSS`).
- Takes doc and script agree on t01 cuts, t04, t05, t08 and t09 apart from M1, m1 and m3 above.

## Capture

Nothing blocks t04, t04b, t05, t08. t09: capture with the span and `getClientRects()` mark (M1) and log the card width.
