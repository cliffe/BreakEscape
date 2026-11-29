# ca00 trailer script r2: review R2 (silent viewing and timing)

Reviewer: Sonnet 5.5, 29 Nov 2026. Script under review: `docs/video/scripts/ca00_trailer_script_r2.md` (70.63 s, unvoiced n1 and n2). The script was not edited. Nothing was taken, rendered or voiced; no ports or displays touched. Stills were pulled with ffmpeg from `~/video-takes-local/ca00/takes` and `ca12/takes` and viewed at full size (scratch: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/r2rev/`). Rules: `docs/video/recipes/ca-trailer-rules.md` (M1 to M18, S, T, W).

**Counts: 2 B, 8 M, 9 m, 6 n.**

## Measured facts

All existing clip lengths match the script (ffprobe): v1 5.112, v2 3.072, v3 2.904, v4 2.544, v5 1.536, v6 0.864, v10 2.688, v12 3.864, `only` 4.752, `cta` 3.048. Shot durations sum to 70.63 s over 15 shots (4.13 + 5.70 + 5.50 + 3.60 + 2.60 + 2.00 + 5.00 + 3.50 + 3.70 + 6.20 + 6.50 + 5.50 + 7.05 + 6.05 + 3.60), inside 70 to 75 by 0.63 s. Every in/out lies inside its take (shortest margin: ca12 t07 out 23.8 of 24.333).

| Gate (M3: end at least 0.3 s before the cut) | Cue | End | Cut | Tail | Result |
|---|---|---|---|---|---|
| v1 | 4.33 | 9.442 | 9.83 | 0.39 | pass |
| v2 | 10.03 | 13.102 | 15.33 | 2.23 | pass |
| v4 | 15.53 | 18.074 | 18.93 | 0.86 | pass |
| v5 | 19.13 | 20.666 | 21.53 | 0.86 | pass |
| v6 | 21.73 | 22.594 | 23.53 | 0.94 | pass |
| v3 | 28.73 | 31.634 | 32.03 | 0.40 | pass (M17 wants 0.8) |
| v10 | 32.23 | 34.918 | 35.73 | 0.81 | pass |
| n1 | 35.93 | 42.20 (rate read) | 41.93 | **-0.27 (-0.57 against the 0.3 rule)** | **fail** |
| n2 | 42.13 | 47.26 | 48.43 | 1.17 | pass |
| v12 | 48.63 | 52.494 | 53.93 | 1.44 | pass |
| `only` | 61.98 | 66.732 | 67.03 | 0.298 | **fail by 0.002** |
| `cta` | 67.23 | 70.278 | 70.63 | 0.352 | pass |

Word counts and stops in the VO table re-counted correctly (n1 11/0, n2 9/2, v12 10/2, v1 9/1).

## Blockers

**B1. ca12 t07 flip: the last 0.1 s shows the player as the hooded default avatar, not `female_office_worker_v2`.** The `flip` window is t07 20.3 to 23.8. Scene detection puts a cut at 23.70 (the kiosk panel closes) and the frame at 23.78 shows the Merrin & Sallow room with a black-hooded figure beside the kiosk. That figure is `female_hacker_hood_v2`, the owner's default (ca12 t04 to t07 have no `BE_SPRITE` line in their `newgame.log`; the later ca12 takes log `SPRITE_SWITCHED "female_hacker_hood_v2" -> female_office_worker_v2`). Three frames, but the owner rule is "never". **Fix:** set the `flip` out to **23.66** (last full panel frame; the cut is at 23.70). Also see M2 below, which changes the in-point.

**B2. n1 fails its gate, by more than the script says.** The script reports -0.27 s. M3 requires the line to end 0.3 s before the cut, so the shortfall is 0.57 s (42.20 end against a 41.63 limit). M4 says swap, never trim. The script's own note proposes "It never asks for your real password or bank details.", which is the same 11 words and fails identically, and then says to prefer the reserve; the two recommendations contradict each other. **Fix (pick one, then delete the other from the script):**
- n1 becomes **"We never ask for real passwords or bank details."** 9 words, 0 stops, rate 5.13 s, end 41.06, tail 0.87 s. Same claim as card 3 (scn `:96`), keeps both nouns, no ambiguous "It". Caption: "We never ask for real" [21] / "passwords or bank details." [26].
- or n1r "Never your real password or bank details." (7 words, 3.99 s, end 39.92, tail 2.01): a fragment that follows "...working office." awkwardly; second choice.
Either way the `real` shot can stay 6.20 (card 3 needs reading time).

## Majors

**M1. The 9:16 framing "1.125 on portrait and bar" cannot work for hook, call, door or anjali_end.** Measured on the stills: the game's subtitle bar text runs x 360 to 1145 (Darren), 360 to 1335 (Anjali), 360 to 1340 (Delphine), and the portrait sits at x 1130 to 1610. A 9:16 window at 1.125 is 540 px wide, so it holds either the portrait or about half the line, never both. M11 then fails in 9:16 (the bar is cut; the "whole line stays on screen" test is only passed in 16:9, which is the only aspect the script frame-checked). In 1:1 at scale 1 the 1080 window must start at x 360 to keep the line; the script gives no centre. **Fix:** state per aspect: 16:9 whole frame at 1 (as now). 1:1 and 9:16 use **x 360 to 1440** (centre x 900), 1:1 at 1, 9:16 at 0.5625 (picture 1080 wide with bars above and below; the bar and portrait both fit; the portrait's right shoulder is clipped, faces are inside). Darren's whole line fits (ends 1145), Anjali's (1335) and Delphine's (1340) too. If the owner prefers the closer 9:16 crop, the burned-caption fallback in M11 applies and the script must list those caption lines (28 characters or fewer): "Welcome aboard." / "Good to have you on" / "the floor with us."; Anjali's and Delphine's lines likewise.

**M2. `flip`: 45% of the shot is a near-blank card, and the 2x crop hides its tabs.** Scene cuts at 21.87 (card becomes the "Take the calls" Defend panel) and 23.70 (panel closes). From 20.3 to 21.87 (1.57 s) the screen is a tall panel (about y 140 to 915) with the stage strip on "The call", a one-line heading "Now you're the one on the desk" and an empty body above a Continue button. The script's crop (y 270 to 810, centred on the 395 px Defend panel) cuts the tabs and title off that card, so a muted viewer sees a white screen with a heading on its top edge, then a different panel. The script's claim "stage strip ticks to Defend" is not visible in that crop. **Fix:** in 20.2, out 23.66 (3.46 s; v3 gate: 0.2 + 2.904 = 3.104, tail 0.356, passes M3), crop y **200 to 740** at scale 2 (x 480 to 1440). That shows the strip on "The call" in the first 1.7 s and the tick to "Defend" at 21.87, keeps the Defend body text (y 558 to 606) at about y 716 to 812 out, above the two-line caption footprint, and puts the button under the caption. Re-still before the render.

**M3. M18 (32 px must-read text) fails in 1:1 and 9:16 on `pretext`, `flip` and `research`.** 16:9 gets scale 2 on the first two. 1:1 and 9:16 are at scale 1 (0.5625), where the game's DOM text (16 px) stays 16 px: the three cover-story lines, the flip body and the profile post are unreadable muted. The panels are 640 and 755 px wide, so a 540 window at scale 2 cannot hold them. **Fix, either:** (a) record narrow (520 px column) retakes of t05 and t07 as ca12 r10 does, then 2 / 1.125 / 2 everywhere; or (b) keep the takes and add an M15 inset at 2x of the one sentence that carries the point (pretext: the aim "talk the front desk into buzzing you through the badge door without a badge", x 669 to 1213, y 45 to 120, label COVER STORY; flip: heading "Take the calls" and its first line; research: the post "On site all week again, so the sample boxes are stacking up at reception", x 456 to 996) and say in the script which aspects use it. Also move `research` 16:9 to scale 2, window x 380 to 1340, y 300 to 840: the post and the Noted box (32 px) then read, and the Pin click stays in frame.

**M4. `call` (21.53 to 23.53) sells nothing a muted viewer can read.** The five reply options are 15 px at scale 1 and the menu is on screen only 1.1 s (the menu appears at 12.10 and goes at 13.30; the last 0.9 s is the old line with an empty menu area). The script says "option 2 clicked at 13.23": the marker `choose:2` is the second pick of the call, not menu option 2 (in the retake the route option is "4. Any chance you can buzz me through to the studio?"). **Fix:** 16:9 at scale 2, window x 790 to 1750, y 520 to 1060 (menu 987 to 1557, Delphine's torso, and the Influence box excluded); in 12.15, out 13.75 (menu 1.15 s then the click), so v6 (cue 21.73, 0.864 s) lands over the menu. 1:1 and 9:16 use the same rectangle at 2 (1.125) if it fits 540 wide; the menu is 570 wide, so crop x 1000 to 1540 and accept the clipped "1." markers, or use the M1 window at scale 1. Correct the script text to "the second pick".

**M5. Three static text cards run back to back (35.73 to 53.93, 18.2 s), after a near-static room shot (32.03 to 35.73).** Counting `how`, 23.7 s of 70.63 (34%) is a card of text on a dimmed room. S1 is met (the narrator speaks over each), but a muted viewer gets a slide deck for the middle third; only the caption changes. **Fix:** with n1 replaced (B2) cut `real` from 6.20 to 4.70 (0.2 + 3.99 + 0.3 = 4.49 for n1r; for "We never ask..." the gate needs 5.63, so cut to 5.70 instead and the cutaway to 1.0 s). Spend the freed time on a cutaway from `t01_room_wide` 4.25 to 5.75 (Niamh gets up and walks to the cooler; real motion, in the same Quayholt room, no VO), placed between `real` and `record`. Total unchanged. The card shots keep all their reading time.

**M6. The proposed fix for the `only` ceiling breaks the `cta` ceiling.** The script's remedy is "move 0.1 s from close to also; split 67.13". Then the close is 3.50 s and the `cta` ceiling is 3.50 - 0.2 - 0.3 = **3.00**, below the 3.048 clip (over by 0.048). **Fix:** add the 0.1 s to `also`, do not take it from `close`: `also` 6.15 (ceiling 6.15 - 1.0 - 0.3 = 4.85, clip 4.752, passes), `close` stays 3.60 (`cta` ceiling 3.10), `ca.stages.split` 6.15. Total becomes 70.73 (before B1 and M5 changes).

**M7. The door shot shows a line the game no longer says.** `t06_the_call` is from 23 Nov: Delphine says "Go on then, I'll buzz you through. Studio's up the stairs on your left." The current ink (`scenarios/ca12_visitor_tailgater/ink/delphine_reception.ink:107`) reads "Go on then. Studio's through the side door on your left." (commit 42548d552 removed "the stairs"; ca12's own R1 review flagged it as a Major and its later scripts dropped t06). A viewer who plays ca12 hears a different line. The subtitle bar is the caption, so it shows the stale words on screen. **Fix:** use the 26 Nov retake `ca12/takes/t06r_the_call` for `call` and `door` (marks: menu 2 up 14.358, `choose:2` 16.587, subtitle up 18.144, line 18.194 to 21.486, take ends 23.62): call in 14.45 / out 16.45; door in **18.10**, out **22.60** (4.50 s: the line's audio runs about 0.29 s behind its marks, so speech ends about 21.78, 0.8 s before the out). Then `door` is 4.50 s, `call` 2.00: total -0.50, so give 0.5 s back to `anjali_end`/`room` or lengthen `door` to 5.0 (out 23.10; the take ends at 23.62). **Not verified:** I did not view t06r; check the "Door unlocked: Studio" toast and the Influence box in its frames before swapping.

**M8. M10 beat grid: the script has no beat table.** Rule M10 needs a beat table (beats and seconds) and cuts on the grid; the script names no music track or tempo, and cut times such as 4.13 and 28.53 are on a 0.1 s lattice, not a stated grid. A fail blocks the render. **Fix:** add the table at the edit stage (name the track, list beat times, snap each cut by 0.1 s or less; every gate above has at least 0.3 s tail, so snapping later is safe except `only` and n1).

## Minors

**m1. Cast-line timing claims are 0.5 to 0.6 s longer than the audio.** `silencedetect` on the windows: Darren speaks 0.44 to 3.40 in-shot (script 0.44 to 3.94); Delphine in `door` (t06) 0.29 to 4.23 (script 0.45 to 4.83); Anjali 0.26 to 6.27 (script 0.27 to 6.93). The clearances in the script stay true (more room, not less), but the 0.73 s, 0.77 s and 0.78 s dead holds after each line are untreated. **Fix:** Anjali `anjali_end` out from 10.50 to 10.20 (speech ends at 9.72 on the take clock; 0.48 s tail), which also shortens the gap before `only` (currently 1.78 s of silence). Darren out 6.88 to 6.45 (tail 0.5, and v1 at 4.03). Fix the numbers in the table.

**m2. Card panels clip 7 px of frame per side in 9:16 and 1:1; the title touches the window edge.** Confirmed on t03b stills: panel x 683 to 1237 against a window x 690 to 1230. The left border and about 1.5 px of margin go; "Security Awareness" starts 1 px from the edge, the Close X is inside. All body text is whole (checked on cards 2 and 4, the two fullest). Acceptable; note it in the script as seen, and re-still card 2 (its 520 px height leaves 10 px at 16:9 scale 2: the panel top border and bottom border are 10 px inside the 540 window).

**m3. Research page claim in the table is wrong.** The window 4.9 to 8.5 shows only the Friendface profile (Catherine Merrin), static for 1.9 s, then Pin turns into the green "Noted" box. No Merrin & Sallow site page appears. Rewrite the row as "Friendface profile; the post is pinned and noted". The browser frame is 1096 px wide, so the 1080 window (9:16 0.5625, 1:1 at 1) clips about 8 px each side.

**m4. The Skip [SPACE] button and the top-right close X are in frame on hook, door and anjali_end.** No mask is planned. ca12 r10 masks the X with a take mask `{x: 1874, y: 0, w: 46, h: 60}` and hides the Skip. At the M1 window x 360 to 1440 the Skip button (x 1383 to 1557) would be half cut. **Fix:** mask X as ca12 does; accept Skip in 16:9, or retake the three chats with the button hidden.

**m5. The door shot's Influence panel reads as a bad result.** At 17.0 s the panel shows "-5" on a red bar and "Last change: -10 for asking (buzz door)" while the door unlocks. For a muted viewer the numbers contradict "the attack lands" and the panel is game furniture (T8) and a kind of tally (S7). **Fix:** hide the panel in a retake, or crop it out in 1:1 and 9:16 (window x above 700) and mask it in 16:9 with a take mask like the existing `tells-hidden`.

**m6. v3 tail is 0.40 s; M17 wants at least 0.8 s for a voiced shot that is not a text-reading hold.** v1 (0.39) and the batch clips (0.30, 0.35) are fixed by rule; v3 is the only one the script can change. **Fix:** with the new `flip` in 20.2, out 23.66 the tail is 0.356 and the panel closes at 23.70, so there is no room. Accept and note M17 as an exception, or give v3 a new cue at +0.1 (tail 0.456).

**m7. The room still reads as a training room, not "a working office".** The frame (viewed in full) is the Quayholt training room: four chairs, a long table with binders, a kiosk, a water cooler, a single PC desk at the bottom right. A muted viewer gets the caption "Every episode is set in a working office." over a classroom. The whole shot is nearly still for its 3.7 s (Niamh stands from her chair at 4.25, just after the out). The top wall decor is clipped by the frame top (blinds and calendar sit at y 0 to 95). Not a gate failure; consider moving the in-point to 1.0 and the out to 4.7 so that Niamh's walk starts the last 0.45 s.

**m8. `v12`'s caption is fixed in the script (three lines, 19/20/10), and n1's caption must be redone with the new text** (B2). The caption table still lists n1's old 11-word lines.

**m9. Card 2's body text includes "scored" and "a debrief"** (the game's own words) and the flip's strip shows a "Debrief" tab label. S7 forbids tallies and debrief pages, not those words; no page or score is in frame. Noted only.

## Notes

**n1. Avatars.** `t06` (call, door) is a portrait chat: no player figure in any frame (checked at 13.0, 17.0). `t07` shows the hooded default avatar for 3 frames at the end (B1) and a dimmed figure behind the kiosk panel earlier. The ca00 `room` frame shows the player: blond bob, white shirt, black tie, which matches the `female_office_worker_v2` headshot exactly. No frame shows the cliffe_schreuders sprite (brown jacket, glasses, beard). Marker json: ca00 t01, t02 and t05 carry `player-sprite` = `female_office_worker_v2` and a `SPRITE_SWITCHED` line in `newgame.log`; the word "cliffe" in the other marker files is only the `/home/cliffe/...` path. ca12 t04 to t07 carry no sprite marker (22 and 23 Nov, before the BE_SPRITE rule).

**n2. Scales are all whole numbers on paper** (1, 2, 0.5625, 1.125; 9:16 0.5625 = output scale 1, 1.125 = 2). The failures are geometry (M1, M3), not fractions. No `zoomTo` anywhere.

**n3. Cards frame-checked.** `how` (card 2), `real` (card 3), `record` (card 4), `habit` (card 6) are static through each window (scene stills at the window edges are identical); text is the shipped copy, including D269's "name, email, progress and results". 16:9 scale 2: panel 755 wide and 390 to 520 tall fit 960 x 540 with 10 px margin on the tallest. Text is 32 px output in all three aspects.

**n4. Silent viewing, the whole sequence.** Read as a labelled montage with the captions: hook (welcome, bar shows the whole line in 16:9) to title to card ("most episodes you play the attacker") to research, cover story, call, door (the attack, with toast) to flip ("Take the calls") to room to three cards to Anjali's close to the chips and plate. The attack beat (15.33 to 28.53, 13.2 s) reads clearly once M2 to M4 are fixed. The ending closes its own loop (Anjali: you're set, report what feels wrong). No VO over a cast line or buttons (M9): v6 ends 22.59 against Delphine's speech start 23.82; v3 starts 28.73 against her end 27.76.

**n5. Not run:** the close card stills in all three aspects (layout C), as the script says; the render-time lint; a listen to `only` and `cta`.

**n6. Nothing else touches D267 or D269**: n2 "Your organiser sees your name, email, progress and results." is D269's own words; card 4 is as shipped.

## Suggested revised timing (if B1, B2, M2 to M7 are applied)

| Shot | In to out | Length |
|---|---|---|
| flip | t07 20.2 to 23.66 | 3.46 |
| real | t03 19.49 to 25.19 | 5.70 |
| cutaway (new) | t01 4.25 to 5.25 | 1.00 |
| door | t06r 18.10 to 23.10 | 5.00 |
| call | t06r 14.45 to 16.45 | 2.00 |
| also / close | 6.15 / 3.60 | |

Total about 71.2 s with these edits, 70.5 s if the m1 trims (Anjali -0.3, Darren -0.43) are also taken; both inside 70 to 75. Re-run the gate table once the lines and cuts are final.
