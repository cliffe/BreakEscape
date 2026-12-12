# ca03 trailer script r5: delta review R4 (against R3 findings, with probe stills)

Reviewed: `docs/video/scripts/ca03_trailer_script_r5.md` at 88a958b06 against r4 (b495f6e58), `ca03_trailer_r4_review_R3.md`, the probe marks (`scratchpad/ca03-probe/{b,c}/probe_call.dry.json`) and stills (`ca03-probe/d/t04`, `d/anjali`). Crops in `scratchpad/r4rev/` (topic, lesson, list, anj_bar_boxes, anj_1x1). Narrator measures from CA0's 07082578e used for the gate/tail rows. 28 Nov 2026. Script not edited.

**Counts: B 0, M 1, m 4.**

## R3 findings: status

| R3 | Status in r5 |
|---|---|
| M1 topic/lesson crop | Fixed in principle (scale 3, no buttons, no tabs, no tally). Two small faults in the new windows: m1. |
| M2 office button, line-2 box | Fixed. Take CSS hides both buttons (`#continue-button` has ca12 t14 and ca20 t10 precedent; `.person-chat-choice-button` exists at `person-chat-ui.js:626`). Box x352–668, y996–1038 checked on `probe_anjali_04_chat_a.png`: it covers "Worth a second look." (x362–657, y1008–1027) and nothing of line 1 (glyphs end y988) or her body (`anj_bar_boxes.png`). 1:1 fallback window x800–1880 holds her whole figure, hair and glasses inside (`anj_1x1.png`). |
| m1 hook fill and 1:1 | Fixed (fill sampled x0–340, window x820–1900). |
| m2 call window edges | Fixed (hold y80–620, others y197–737; 540 high, inside the phone). |
| m3 research edges | Fixed (x430–1390, x438–978). |
| m4 tally | Fixed in text; see m2 for the list shot's wording. |
| m5 office timing | Fixed (bar up at shot 1.62; 9:16 window x1065–1605, y0–960). |
| m6 gates | Fixed: v16 5.63, only 4.84, cta 3.59; v14 4.95 (4.955 unrounded). |
| m7 music | Fixed (34.68, lift 0.77 s later). |
| m8 hold out-point | Fixed in wording; see M1 for the number it rests on. |
| m9 30 px bar | Fixed (listed in Exception 1). |

## Arithmetic and rules (all hold)

- 104 beats (9+8+5+5+5+6+14+13+4+3+9+8+9+6) x 0.6815 + 4.10 = 74.976; cuts 10.233, 15.685, 19.093, 22.500, 25.908, 29.997, 39.538, 48.397, 51.123, 53.168, 59.301, 64.753, 70.887, 74.976 match the table at 2 dp.
- Gates (next cut - cue - 0.30): v1 5.63, v14 4.95, v15 2.91, v16 5.63, only 4.84, cta 3.59: all as listed. Fixed-shot lengths: hold 3.41, accept 4.09, dodge 9.54, lands 8.86, office 5.452.
- Windows: every 16:9/1:1 rectangle is the stated size (960x540 at 2, 640x360 at 3, 540x540 at 2, 1080x1080 at 1); every 9:16 window is 540x960 at 1.125 (M14); all inside 1920x1080. Text at scale 2/3 is 32 px or more except Anjali's 16:9 line 1 (30 px, listed).
- Tails with the measured VO: v14 4.152 -> 1.108; v15 1.656 -> 1.554; v16a 2.976 + 0.25 + v16b 1.368 = 4.594 -> 1.336; v16r 4.200 -> 1.73; v14r 3.984 -> 1.27; v15r 2.376 -> 0.834. All at or above 0.8 s, all inside their gates. Clearances unchanged (v15 start 22.70 vs her speech end 22.23; v16b ends 57.96 vs Anjali onset 61.46).

## Major

**M1. The hold's derived shot-start rests on "pages open 1.4 to 1.5 s after VS", and the probe marks say about 2.46.**
Location: shot table `hold`; "Cast cut anchors" hold bullet; Clearances; t02 hazards ("pages open at hold VS + 1.4 to 1.5").
Evidence: `c/probe_call.dry.json`: `voice_start:hold_staff` 58.31, `voice_end:hold_staff` 59.84 (+1.53), `layout:research_staff` 60.77 (+2.46); `b/`: 57.79, 59.31 (+1.52), 60.28 (+2.49). The handover line it is taken from ("opens at hold-line end + 0.0-0.1 s, 1.4 s after its start", `ca03_probe_HANDOVER.md:43`) matches the clip length, not the mark, which comes 0.93 to 0.97 s after `voice_end`. The layout mark may lag the real opening (it is logged beside a screenshot), so this is unresolved rather than wrong. If 2.46 is real: with out = pages_open and in = out - 3.41, VS falls at shot 0.95, not 1.91 to 2.01. The click (VS - 1.1) is 0.15 s before the shot, the bar opens on "YOU: One second...", Leila's line ends at shot 2.11 and the shot then holds 1.3 s of an idle phone before the cut. The pins the script relies on (menu up 0.3 s before the in-point, click at shot 0.88, speech end 22.23) all move.
Fix: (a) in t02 record `pages_open` from the DOM (the browser container becoming visible), not the layout poll, and put the measured VS-to-pages_open in the dry-run checklist as a pass/fail; (b) add a tolerance row to the hold bullet: gap 1.4 to 1.6 as written; gap up to 2.5 is accepted with VS at shot 0.9 to 2.0, the click off screen and the bar already on "YOU: One second...", the idle tail after "I'll wait." kept (no beat to give); (c) restate the click range as VS - L over VS 0.9 to 2.01.

## Minor

**m1. The lesson and topic windows cut a sliver and run past the modal.**
Location: shot table `lesson` (x840–1480, y250–610), `topic` (x810–1450), Scale table rows.
Evidence: on `t04_service_queue_04_card2.png` card 2's caller line sits at about y228–252, so y250 shaves its descenders into a 2-px strip at the top of the crop (`r4rev/lesson.png`). The modal's right edge is x1427: the lesson window shows 53 px of dark room beyond it, the topic window about 23 px. Below the claims box (ends y415) the lesson window is 54 percent empty pane; the topic window 40 percent.
Fix: lesson **x800–1440, y258–618** (claims box x853–1384 and y261–415 inside; card 2's buttons at y643 still out), topic **x790–1430, y165–525**. The dead pane is real but the claims at 48 px are the point; accept it, or lift the lesson window to y215–575 to show the caller line as well (reads as a different shot from topic only by the facts, so prefer the first).

**m2. `list` text is wrong about what is in frame.**
Location: shot table `list` ("the two 'Gordon McLeish' rows centred"; "nothing opened").
Evidence: `r4rev/list.png` (x500–1460, y165–705): the four rows sit in the top 40 percent, the first with a focus outline, the right pane reads "Select a message to read it." and is empty; about 33 px of room shows at the right edge.
Fix: say "four rows at the top, first row focused, empty pane" and set the window **x480–1440, y165–705**. If an outline on row 1 is unwanted, the take hovers nothing and the focus is the game's default; leave it.

**m3. Hold click tolerance contradicts the menu-up rule.**
Location: hold bullet ("click may fall anywhere from shot 0.6 to 1.1") against "menu up at least 0.3 s before the in-point" (t02 hazards, hold_menu_up).
Evidence: menu-up = click - dwell (at least 1.2). A click at shot 1.1 gives a menu 0.1 s old at the in-point, and VS 1.91 with L 1.0 puts the click at 0.91 to 1.01 even in the nominal case.
Fix: tolerance "click from 0.6 to 0.9" (matches the 0.3 s rule), or take the dwell to at least 1.4 s so the whole range holds.

**m4. Voiced reads: v15 and v16b run about 3.6 words per second.**
Location: Narrator fit table (est. columns now stale), reserves paragraph, tails list.
Evidence (CA0 measures): v14 4.152 s, 10 words, 2.4 w/s; v15 1.656 s, 6 words, 3.62 w/s; v16a 2.976 s, 7 words, 2.35 w/s; v16b 1.368 s, 5 words, 3.65 w/s; v15r 2.376 s (2.1 w/s); v16r 4.200 s (2.14 w/s); v14r 3.984 s. Both fast lines have slack in their slots (v15 gate 2.91, v16b alone gate 2.404 and, to keep a 0.8 s tail, at most 1.9 s).
Fix: do not swap to the reserves for rate. v16r drops "One is.", which the T7 exception depends on; v15r changes the line to "Look it up. She waits." and lands a 0.834 s tail (inside the rule, with no margin). Treat both as ear-check items; if the ear fails, re-voice the same text with a slower pace direction, target v15 2.0 to 2.4 s (gate 2.91, tail at least 0.8 up to 2.41) and v16b 1.7 to 1.9 s. Fall back to v15r only if a re-voice still reads fast. Replace the "est." cells by the measured values and list the tails (v14 1.11, v15 1.55, v16 1.34) in the table.

## Checks that pass

Hook 1:1 and 9:16 windows; Anjali 9:16 window x1065–1605 (whole figure, strip y895–960 has no text); mask fill and boxes; research and call window edges; take CSS selectors; music figures; clearances; Exception 1 wording; scale table integer sets (16:9/1:1 at 1, 2, 3; 9:16 at 1.125); the `.srt` and caption rows; the never-on-screen list (adds the tally and both Skip buttons).
