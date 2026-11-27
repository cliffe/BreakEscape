# Handover: ca15 trailer script r6 to r7 (script writer, 27 Nov)

Stopped at the 150k context guard after the reading stage. **No r7 text is written. Nothing is staged or committed except this note.** A fresh agent continues from here with the original brief.

Worktree: `.claude/worktrees/b-ca-trailers-next`, branch `video/ca-trailers-15-01`. Output to write: `docs/video/scripts/ca15_trailer_script_r7.md`.

## Done

Read in full: the rules file, r6 (444 lines), both R2 reviews, `lint-edit.mjs` (470 lines), `CaSeats.tsx`, and summarised the four probe edits.

## Established (checked in files, safe to rely on)

**B1, what `"kind": "product"` changes in the lint.** One thing only. `lint-edit.mjs` :365 opens the CA block for every kind except `preview`; :369 is the single `product` branch (a `ca_open` is forbidden instead of required, so the "first or second after a gameplay shot of at most 5 s" rule at :371 never runs). The `ca_close` count and last-shot rule (:372, :373), presets, joins, flips, chapter cards, banned words, seats, chips, VO and the 28-character checks are all outside that branch and apply the same. `tools/video/remotion/tests/ca-lint.test.mjs` :169 to :175 tests exactly that.

**B1, outside the lint.** `grep` for `edit.kind`, `'product'` and `"product"` over `tools/video/remotion/src`, `remotion/scripts` and `tools/video/scripts` finds no other reader of the edit's kind. `Teaser.tsx` :99, `stills.mjs` :22 and `EndLogos.tsx` :74 read `shot.kind` for logo cards, which is a different field.

**Not finished on B1.** The word "product" also appears in `mix-audio.mjs`, `Teaser.tsx`, `CaVo.tsx`, `CaSeats.tsx` and `CaTitlePlate.tsx`. In `CaSeats.tsx` it is a comment on `chip_px`. The other four were not opened: run `grep -n -i product` on them (one call) and confirm they key on `title_plate`, `caption_skin` or `vo_skin` and not on the edit kind. If so, the CA0 condition is met and `"kind": "product"` can be used. I did not run the lint myself; the brief asks for proof by a lint run on a scratchpad probe.

**Probe edits** (scratchpad `r6_probe_edit.json`, `2`, `3`, `4`): all carry id `ca15_trailer_r5` and the r6 shot order (hook 3.7895, office 6.9474, title, red, email, cost, dev, devc, a9, b9, blue, inbox, nil, close). Probe 2 swaps the title card for the `ca-open` preset. Probe 4 has the M2 close timing `{0.5, 0.9, 1.0, 1.2, 1.5}`, `hacktivity: "Hacktivity Cyber Aware"` and one VO cue. All four still use `seat: "attack"` on beats 5 to 8 and zoom 1 / 0.5625 / 1 throughout, so a new probe is needed for M1 (`full`) and M3. Whether any of them sets `kind` was cut off in my print; check with `jq .kind`.

**M3 geometry.** `visibleRect` is `tools/video/remotion/src/timeline.js` :83 to :89. `s0 = max(outW/1920, outH/1080)`; visible width in source px = `outW / (s0 * zoom)`, height = `outH / (s0 * zoom)`; an axis wider than the source is centred, the other is clamped to `[v/2, 1 - v/2]`. For 9:16 (1080 x 1920) s0 = 1.7778: zoom 0.5625 shows 1080 wide (height axis letterboxed, cy forced to 0.5), 1.125 shows 540 x 960, 1.6875 shows 360 x 640. 16:9 zoom 2 is 960 x 540; 1:1 zoom 1 is 1080 square, zoom 2 is 540 square. These match the reviewer. Re-derive each crop range in r7 section 5 by a small script, clamp included.

**M1 and the Sell M1 chip, styling facts.** `CaSeats.tsx`: seat `full` draws no frame and no tab, only the chip, at left `6u`, top `6u`. The chip is Press Start 2P (one em per character), `whiteSpace: nowrap`, font size `chipSize = max(8, round(tabFont * 0.67 / 8) * 8)`, horizontal padding `round(chipSize * 0.8)` each side, border `2u`. So chip width = `chars * chipSize + 2 * round(0.8 * chipSize) + 4u`. On a framed seat (beat 12 is `defend`) the chip starts at `5u + round(tabFont * (label.length + 1.6)) + 3u`, with label `DEFENDER` (8). `unit()` and `tabFont()` are in `tools/video/remotion/src/ca.ts(x)` and were not opened: read them, then compute the right edge of `HAND IT TO THE SERVICE DESK` (27) at 1080 wide. It must be under 1080 less the frame band. The lint also wants `seat.chip` upper case and at most 28 (:253). If it does not fit, candidates to count: `HAND IT TO IT` (13), `HAND IT TO THE IT DESK` (22), `HAND IT IN TO IT` (16); each is true at erb :345 "Hand it to IT".

**M2.** Lint order for `ca.timing` keys is `slide_end, shrink_end, text, url, tag`, non-falling, `tag` inside the close (:131 to :135). Tagline splits on `" · "` or `\n`, each part at most 28 (:140). `ca.alsoInside` 1 to 3 strings, each at most 28 (:142 to :144). `ca.vo_caption` is a boolean (:141). `CaClose.tsx` (149 lines, at c71b582a5) and `CaVo.tsx` (73 lines) were not opened: confirm what the card shows when, so v44's `"caption": false` holds only if both "Play the attacker" and "Then the defender" are on the card while spoken (tag at 1.5 s against speech starting at 0.1 s: likely NOT the same words at the same time for the first 1.4 s, so lean towards captioning v44, or state the exception per timing m7).

## Not started

- M4: the bubble-removal hook name in `public/break_escape/js` (start at `npc-world-bubbles.js`, the bark's `stillValid()`; reviewer also suggests setting the speaker's talking state to idle), and the kettle `useSeconds` override (erb :1713 to :1731, value 15, capacity 2; set about 40 in the take).
- Sell m3 / beat 11 row choice: whether the inbox list shows a body preview and how the yellow focus outline is set (timing m4 says row 1 has it by default on t06). Row 3's subject is erb :408 "Great to meet you at the Expo, here's our catalogue on a USB". Check the list's sort order (sell m5).
- Sell m2 (9b takes a beat from the close): undecided. Figures to weigh: close at 10 beats gives v44 gate 5.92 against cached v11 5.76 (slack 0.16); t11b must then hold the bubble to `find_bubble` + 3.8; M2's "Also inside" row would be up 4.82 s. Note r6 :217 already earmarks that same close beat for beat 12 if Nilesh's L runs over 7.08 s, so taking it for 9b removes that reserve.
- All other minors (timing m1 to m8, sell m1, m4, m5), the dispositions table, the recomputed totals, the lint probe run, and the commit.
- `scratchpad/ca15_r6_check.py` is the previous writer's totals checker; reuse it for the recompute.

## Gotchas

- Timing M1 is ruled: `full` seat with chips, no `STAFF` tab. That overturns r6 ruled point 4 and the sell review's note that the `STAFF` tab "keeps the open honest", so r7 must say how the staff seat stays distinct from the attacker's (no red frame on beats 5 to 8; red appears first at 9a).
- Title card reveal times do not exist on a plain `CaCard` (timing m3): kicker is `tool`, title `text`, definition `body`.
- Keep v1 at 5.112 s (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` per the brief; r6 cites `Sulafat_v2/trim/` under ca15, so confirm which path holds the file).
- Do not open SecGen XML or exploit guides. Commit only the script by explicit path.
