# ca05 trailer script r2: review R2 (silent viewing and timing)

29 Nov 2026. Reviewed `docs/video/scripts/ca05_trailer_script_r2.md` (73.50 s draft) against `docs/video/recipes/ca-trailer-rules.md` and the takes in `~/video-takes-local/ca05/takes/`. Review only: the script is not edited. Nothing was taken, rendered or voiced.

**Counts: 0 B / 4 M / 8 m / 7 n.**

What I did: ffprobe on every existing clip; full-size stills (1920 x 1080, trimmed takes) at the out-points not yet viewed (t03 v3 14.20, t02 18.20), the send shot (43.30 to 46.45), the reply shot (53.40 to 57.40), the builder screen changes, and the existing t05 default take for the list and page layout (t05c and t05d are not recorded, so the fake, real and lesson shots cannot be viewed yet). Pixel-difference timing on the compose button and the result panel.

## What passes

- **Total.** 4.40 + 6.00 + 5.10 + 3.00 + 4.00 + 7.30 + 3.15 + 4.00 + 4.85 + 3.30 + 4.20 + 4.60 + 3.95 + 6.00 + 6.05 + 3.60 = 73.50 s. Inside 70 to 75. The music window ends at track 100.68, before the drop at 101.016.
- **Player sprite.** `player-sprite` is `female_office_worker_v2` in every ca05 trimmed markers file (t02, t03, t03 v3, t03b, t04, t05 default, t05 listonly, t05b, t07). Never `cliffe_schreuders`. Passes.
- **Existing clips (ffprobe):** v1 5.112, v2 2.400, v3 2.544, v4 2.328, v4b 1.968, v5 2.016, v8a 2.760, v8b 1.728, only 4.752, cta 3.048. All match the script's table to the millisecond.
- **Measured gates against the script's cues.** v1 tail 0.688, v2 0.402, v3 1.256, v5 0.934, v8a 0.340 (to the cut at 45.10), v8b 2.272, cta 0.352. All at or above the 0.3 s floor. Cast clearances: Darren ends 4.10, v1 starts 4.60 (0.50); Niamh ends 41.46, v8a starts 42.00 (0.54).
- **Builder cuts from the screen.** Pixel-checked on stills: blank at 5.0 and Quayholt picked by 5.2 (service at 5.1); address blank at 6.7 and filled at 6.9 (6.8); "Not secure" at 8.9 and padlock with the layout shift at 9.11 (9.0). The script's 5.1 / 6.8 / 9.0 are right, and the cue starts (22.70, 25.30, 27.55) land on or just before each action.
- **t03 v3 at 14.20.** The take is 14.27 s long; at 14.20 the builder is still open with the padlock, "quayholt-sso.example" and the full page. The topic out-point works (frame at 13.70 is identical). The fallback is not needed.
- **t02 at 18.20.** The browser is still open (it closes at take 19.03), with the news block highlighted and "Noted" showing. The research out-point works. The highlight appears at take 16.40 (shot 2.20; the script says 2.16, fine). At the in-point 14.20 the news item has just loaded with a dashed border and no "Noted", so the shot has a visible change in it.
- **Reply crop.** At 53.40 the inbox list shows "Red team lead / Authorised exercise: Quayholt ..." at x 551 to 798, y 245 to 290, and the banner lines sit at y 137 and 164. The planned windows (x 826 to 1466 at 16:9, x 836 to 1196 at 9:16 and 1:1, y from 170) keep the list, the banner and the header out. The reader pane at 57.30 shows Hana Novak, "Thanks, I'll sign in through that link." No S2 text inside the window. The result panel with ticks first appears at take 46.50 and is outside the send shot (see m3 for the margin).
- **Send crop, S2.** The only S2 text in the compose form is the "Send as: Red-team analyst" row at y 100 to 115. Both windows (16:9 y 540 to 1080, 9:16 y 120 to 1080) exclude it. No tick panel is in either.

## Findings

### Major

**M1. The build-gap fix is wrong, and the n2 drop threshold is off.** The script says to move v4b to 25.33 and n2 to 27.58. v4b is 1.968 s, so it ends at 27.298 and n2 at 27.58 leaves 0.282 s, still under the 0.30 floor. v4 to v4b at 25.33 gives 0.302, which does pass.
- Fix: v4 22.70, v4b 25.33, **n2 27.61** (gap 0.312). n2 still lands on the padlock change (shot 5.11 against the screen change at 5.2).
- Consequence: n2 has only 29.80 − 0.30 − 27.61 = **1.89 s**, so the "drop n2 if it reads over 1.95 s" rule should say 1.89 s. At the 1.71 s gate it ends 29.32 with 0.48 tail.
- The cue table and the Reserve lines paragraph both need the new numbers.

**M2. v8b "Every one has a padlock." is spoken and captioned over a list that shows no padlock.** In the existing t05 list (still at take 9.0) each row is an address, a time, a "Web page" tag and a one-line source. The padlock is a button in the page's address row, visible only after a row is opened. For 4.2 s a muted viewer reads "Every one has a padlock." over five addresses with nothing to check it against, and the cursor is still travelling. The first padlock arrives with n4.
- Fix: re-split the 8.80 s of list plus fake (total unchanged, 73.50 s holds).
  - list 45.10 to **47.30** (2.20 s, no VO, cursor on row 1 by the cut).
  - fake **47.30 to 53.90** (6.60 s).
  - **v8b cue 47.50** (ends 49.228, over the page with the padlock and the address bar in frame), **n4 cue 49.55** (gap 0.32). n4 ends 53.54 at the rate read (tail 0.36) or 53.02 at the stops read.
- t05c spec changes to suit: hold the list 1.5 s, hover row 1 for 0.7 s, open it. (The script has list at 5.0 s and the cursor moving from 2.4 s, which no longer fits.)
- If n4 voices over 3.99 s, swap in n4r ("One is at your address.") rather than trimming; M4 applies.
- Alternative if the owner wants the list to carry a longer beat: keep the order and change v8b's words to something the list does show ("Five addresses, one row each." or similar), and say the padlock over the fake page. Either is fine; the current text is the problem.

**M3. The research news text is too small in every aspect, and the 9:16 shot cannot be read.** Measured on the t02 still: the news block's text is a ~13 px font (18 px line pitch), cap height about 10 px, and the sentences run about 700 px wide (x 470 to 1170). That is about 20 px output at 2x, as the script says, against the 32 px M18 asks for. 3x would reach about 30, but a 3x window is only 640 px (16:9) or 360 px (9:16) wide, so it cuts the sentence. 9:16 at 0.5625 puts it at about 10 px, which is unreadable on a phone. The script says "the VO carries the point", but the point is the news text itself (the reason), and v3 says "gives you a reason" without saying what it is.
- Fix (preferred): a short new take t02c_research_narrow: the same browser steps with the narrow CSS used for t03b (panel about 520 px wide, news column about 480 px, the sentence wrapping to 4 or 5 lines), with the same highlight at about 2.2 s after the page opens, 4.0 s long. Then 16:9 at 3x on a 640 x 360 window (about 30 px), 9:16 at 1.125 (2x, 540-wide window; about 20 px, the best a 540 window gives), 1:1 at 2x.
- Fix (no new take): keep 2x on 16:9 and 1:1 and record the M18 miss in the script as accepted. 9:16 has no workable integer crop of a 700 px sentence (1.125 shows 540 px, 0.5625 is unreadable), so 9:16 would need a different shot for this beat (for example the "Noted" tick alone). I recommend the new take.
- Either way fix the crop: the script's 16:9 window y 270 to 810 cuts the browser tab row (y 243 to 297) through the middle. Use **y 305 to 845** (below the tabs, on the page itself) and x 440 to 1400 (inside the page, no game fragments at the left).

**M4. The address on the fake page will wrap across the domain, and the lesson depends on reading it.** In the existing t05 default take the address button is a two-line wrap at default width ("https://quayholt-support." / "example/mailbox", 40 characters). Row 1's address, "https://quayholt-sso.example/login?return=mail", is 46 characters and will wrap in three places, splitting the domain the lesson is about ("quayholt-sso." / "example/login?return=" / "mail"). Row 2 ("https://sso.quayholt.example/login") will split "sso.quayholt." / "example". The script only claims a nowrap fix for t05d, the 9:16 and 1:1 take. The 16:9 take t05c has no such spec.
- Fix: the t05c and t05d specs both require the address on one line (nowrap), checked on a still of each take before the edit list is written. If it does not fit beside the "Padlock" and "Certificate" buttons in the 522 px page area (x 836 to 1358), shorten the seeded url (for example drop `?return=mail`) rather than let it wrap.
- Size check for the lesson inset: 46 characters at 17 px is about 414 px at 1x. 3x gives about 1240 px, which fits 16:9 (1920). In 9:16 and 1:1 the table uses 2x, giving about 830 px in a 1080 output, which also fits.

### Minor

**m1. `only` tail is 0.298 s, under the 0.30 floor by 2 ms.** 64.85 + 4.752 = 69.602, cut at 69.90. The script says 0.30 and calls it "at the floor". Move the cue to +0.9 (64.75): ends 69.502, tail 0.398. The card text is on screen at 0.8, so the voice at 0.9 still follows it. The fallback paragraph (move the split 0.3 s later, take it from v8b) is no longer needed.

**m2. The send shot's attach moment is mistimed in the script, and the shot has a dead end.** The script says the Link button turns to "attached" at take 45.9. A frame stack at 44.5, 44.6, 44.7, 44.8, 46.0, 46.3 and 46.45 shows "Attach Sign-in page" at 44.5 and 44.6, then "Sign-in page - attached (tap to remove)" from 44.7 (the `link-attached` mark, 44.646, is accurate). So the attach lands at shot 1.35, not 2.6, and the form is then static for 1.75 s until the Send hover at 46.4. This reads fine silent (the button changes, the Send button lights), but the table row and the VO alignment (v5 at 30.00 to 32.02 spans the attach at 31.15) should be corrected. Cue v5 at 30.00 is still right.

**m3. The send out-point has one frame of margin before the result panel.** The first panel frame is at take 46.47 to 46.50; the out-point 46.45 is 1 to 2 frames away, and a frame-rounding difference in the edit could flash the result panel and its ticks. Fix: shift the whole shot 0.05 s earlier (in 43.25, out 46.40), keeping its 3.15 s length. The attach then lands at shot 1.40.

**m4. In 16:9 the send shot never shows who it goes to.** The window y 540 to 1080 shows the Ask line, Link and Send but not the "To: Hana Novak" row (y 126 to 170). v5 says "Hana" and the viewer meets her name only in the reply shot 3.5 s later. The 9:16 window (y 120 to 1080) does include the To row. A muted 16:9 viewer sees "There's no rush: sign in through the link when it next suits you." and a Send button, with no name. Fix, in preference order: (a) accept it, since the v5 caption carries "Hana" (it does: "Email the link to Hana."); (b) use 2x on y 122 to 662 (To, From, Subject, Ask) and give up the Link and Send rows, which loses the attach beat. I recommend (a) and noting it in the script. Not a blocker.

**m5. Letterbox bars in the send windows.** The takes have 20 px black bars at the top and bottom (y 0 to 20 and 1060 to 1080). The 16:9 window y 540 to 1080 and the 9:16 window y 120 to 1080 both include the bottom bar (40 px at 2x). Use y 522 to 1062 (16:9 and 1:1; the pretext dropdown ends at y 521) and y 116 to 1076 (9:16; the "Send as" glyphs end at about y 114).

**m6. The "Score" tab shows in the build shot at 16:9 and 1:1 scale 1.** The builder's tab row ("Pretext, 2 Build, 3 Score, 4 Send, 5 Inspect") is in frame at y 168 to 197, and "Notes for the edit" says the builder's Score step is "never on screen". The tab is a label, not a result, so it breaks the letter of the rule rather than its purpose. Fix: either reword the rule to "never opened, never its result", or crop the 1x window to y 205 to 985 (the builder body, 880 px of height, a 1x window can be any rectangle if the rest is letterboxed by the edit), which is simpler: say "Score never pressed or shown as a result; the tab label is in frame at 1x" and move on.

**m7. Beat grid.** M10 asks for cuts on the grid and for a beat table; the script has neither, only a sentence that cuts snap when within 0.1 s. The grid is exactly k x 0.6592 from trailer 0 (the window start is 41 beats in). Measured offsets: 4.40 (-0.21), 10.40 (-0.15), 15.50 (-0.32), 18.50 (+0.04), 22.50 (+0.09), 29.80 (+0.14), 32.95 (-0.01), 36.95 (+0.04), 41.80 (+0.27), 45.10 (+0.27), 49.30 (-0.14), 53.90 (-0.15), 57.85 (-0.16), 63.85 (-0.09), 69.90 (+0.03), 73.50 (+0.33). Only 18.50, 22.50, 32.95, 36.95 and 69.90 are within 0.1 and beat-snappable (to 18.458, 22.413, 32.96, 36.915, 69.875); 63.85 is -0.09 but moving it to 63.942 would take `only` to a 0.28 s tail, so leave it. Ten cuts are off-grid by design (voice and take lead). Add a one-line beat table to the script and apply the five snaps; none breaks a gate (v2 tail 0.36, research stays 3.96 s, v4 and n2 unaffected).

**m8. Hook and build insets have no source rectangle.** The scale table gives hook windows only as words ("Darren and the whole bubble") and the build inset as "the preview's address bar at 2x" with no rectangle or position. M15 asks for a rectangle of the take's own frame. From the stills: Darren's bubble is x 372 to 803, y 450 to 535, Darren at x 550 to 625, y 560 to 730 (hook 2x window about x 250 to 1210, y 270 to 810; 9:16 1.125 window about x 340 to 880). The build inset source is x 404 to 944, y 228 to 286 (the preview's address row with the padlock slot). Say where it sits in the build frame so it does not cover the preview or the caption.

### Notes

**n1.** The topic shot is a 5.10 s static hold: nothing changes on screen from 9.10 to 14.20 (verified identical at 13.70 and 14.20). It reads silent (padlock, address, logo, "Session expired", fields), and the t1 caption covers it. A reviewer might prefer 4.0 s here and 1.1 s to the list; not needed.

**n2.** Topic 16:9 window x 194 to 1154 shows the preview plus about 190 px of the builder's right panel, cutting the "What Hana is expecting" text mid-word at the edge. It is harmless; x 120 to 1080 shifts the cut to the start of the panel's headings, or leave it.

**n3.** Reply 9:16 and 1:1 window x 836 to 1196 (360 wide) clips the end of the "From Hana Novak <hana.novak@quayholt.example>" line (it runs to x 1220). The line that matters ("Thanks, I'll sign in through that link.", x 835 to 1107) and the heading (to x 1189) fit. Fine as is; x 846 to 1206 clips the left of the heading by 11 px instead, so leave it.

**n4.** The reply shot opens on "Select a message to read it." for 0.8 s (take 53.40 to 54.2), then Hana's message appears. It reads as a click-and-reveal, with n1 at 34.05 landing just after. No change.

**n5.** M17 tails: v2 0.40, v8a 0.34 and n3 0.67 are under the 0.8 s tail, but they sit on cards or text holds (red card, flip card, lesson hold), which M17 exempts. Noted so the edit does not widen them.

**n6.** The takes folder has `t03b_page_builder_narrow` from 23 Nov (retired in the script) but no `t03b_page_builder_narrow_v3`, `t05c` or `t05d` yet; the script says so. The fake, real and lesson shots (and n5's "looks the same" claim) are therefore unverified by sight. Re-run this part of R2 on the t05c and t05d stills when they exist.

**n7.** Silent viewing, shot by shot, with captions on and no sound:
- hook: reads (bubble whole, 4.4 s, text large).
- open card: reads.
- topic: reads as "a login page that looks like Quayholt's"; the caption supplies "catches your password".
- red card: reads; ATTACKER tab.
- research: reads on 16:9 at 2x only as "a company news item"; the highlight "Noted" is a clear event; see M3 for 9:16.
- build: reads well; the three picks and the "Not secure" to padlock change are visible and sequenced with the three captions.
- send: reads (attach, Send); recipient not named in 16:9 (m4).
- reply: reads (the reply is the payoff).
- niamh: reads (burned caption and band as ruled).
- blue card, list: the list reads as five addresses; v8b is the mismatch (M2).
- fake and real: need the stills (n6); the risk is that the two addresses differ only by word order, so the caption and the lesson inset must do the work.
- lesson: reads if M4 is fixed.
- close: as ca20 r8; unchanged.

## Suggested edit summary

1. n2 to 27.61, drop threshold 1.89 s; v4b to 25.33 (M1).
2. `only` cue to +0.9 (m1).
3. Re-split list 45.10 to 47.30 and fake 47.30 to 53.90; v8b at 47.50, n4 at 49.55; update the t05c spec (M2).
4. Add t02c_research_narrow, or accept the M18 miss in writing and give 9:16 a different shot; research crop y 305 to 845 (M3).
5. t05c and t05d: address on one line, checked on a still (M4).
6. Send shot: in 43.25, out 46.40; windows y 522 to 1062 and y 116 to 1076; attach at take 44.65 (m2, m3, m5).
7. Add the beat table and the five snaps (m7); add the hook and build-inset rectangles (m8).
