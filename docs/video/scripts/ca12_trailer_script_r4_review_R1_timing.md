# ca12 r4 script: R1 review, timing and silent viewing

27 Nov 2026. Reviewed: `docs/video/scripts/ca12_trailer_script_r4.md` (first draft, 70.4 s) against `docs/video/recipes/ca-trailer-rules.md`, the takes in `~/video-takes-local/ca12/takes/`, the VO in `~/video-takes-local/ca12/vo/`, `door-gates.js` and the scenario. Probes and single frames only; nothing rendered or encoded. The script was not edited.

Result: **0 Blockers, 4 Majors, 9 minors.** The VO table arithmetic, the caption and chip counts, the total, and every reused-clip length check out. The Majors are all things the 0.1 s draft grid and the "to be recorded" takes hide: the beat-snap pass breaks four gates, the hook's cut rule contradicts how the door gate works, three 1:1 framings cannot fit their panels, and Lorna's cached line is over 3.0 words a second.

Note on the "Not checked, for R1" list: it is not in the script file. It is in `tmp/handover/ca0/carecut_b_handover.md:50`. All its items are picked up below (table at the end).

## Majors

### M1. Snapping to the beat grid breaks four VO gates

The beat period is 60 / 88.04 = 0.6815 s; I took the grid as offset 0 from the track start (the ca16 r2 convention; not checked against the beat file). Each draft cut moved to its nearest beat, line starts kept at the draft offsets (shot start + 0.1 s; v1 + 0.05 s; v29 + 0.2 s), gate = measured clip length or the governing read:

| Line | Draft slack | After nearest-beat snap | Verdict |
|---|---|---|---|
| v1 (5.112 measured) | 0.34 | cut 8.860, start 3.458, end 8.570: **0.29** | fails by 0.01 |
| v2 (2.400 measured) | 0.50 | cut 16.356, start 13.730, end 16.130: **0.23** | fails |
| v24 (4.56) | 0.34 | cut 36.801, start 32.131, end 36.691: **0.11** | fails |
| v25 (3.99) | 0.41 | cut 43.617, start 39.627, end 43.617: **0.00** | fails |
| v20, v21, v22, v26, v28 | | 0.68, 0.46, 0.57, 0.56, 0.44 | pass |
| v7 (1.632 measured) | 0.57 | 0.99 | pass |

The script says to lengthen a shot by a beat when this happens. That is right, but done line by line the later shots all move. A snapped chain that passes every gate (beat index in brackets; `lorna` needs the in-point change in M4):

| Shot | Start (s) | Length (s) | Line and slack |
|---|---|---|---|
| hook [0] | 0.000 | 3.41 | Jun's bark must end 0.3 s before the out (take-dependent, see M2) |
| open [5] | 3.408 | 5.45 | v1 starts **on the cut** (3.408), ends 8.520, slack 0.34 |
| topic [13] | 8.860 | 4.77 | v20 8.96 to 12.95, slack 0.68 |
| red_card [20] | 13.630 | 2.73 | v2 starts **on the cut**, ends 16.030, slack 0.33 |
| kit_a [24] | 16.356 | 3.41 | v21 16.46 to 19.31, slack 0.46 |
| kit_b [29] | 19.764 | 2.04 | silent |
| watch [32] | 21.808 | 4.09 | v22 21.91 to 25.33, slack 0.57 |
| tailgate [38] | 25.897 | 6.13 | v23 against Yusuf, see below |
| flip [47] | 32.031 | 5.45 | v24 32.13 to 36.69, slack 0.79 |
| blue_card [55] | 37.483 | 2.04 | v7 37.58 to 39.21, slack 0.31 |
| same_trick [58] | 39.527 | 4.77 | v25 39.63 to 43.62, slack 0.68 |
| choice [65] | 44.298 | 3.41 | silent |
| lesson [70] | 47.706 | 7.50 | v26 47.81 to 54.65, slack 0.56 |
| lorna [81] | 55.202 | 4.09 | cast line only |
| also [87] | 59.291 | 6.81 | v28 59.39 to 65.66, slack 0.44 |
| close [97] | 66.106 | 4.77 | v29 66.31 to about 68.91 |
| end [104] | 70.877 | | total 70.88 s, inside 70 to 75 |

Fix: adopt this chain (or the script's own lengthen-a-beat rule applied to v2, v24 and v25), and start v1 and v2 on the cut instead of 0.05 s and 0.1 s after it. If the owner prefers a voice lead-in on the card, give v2's shot a beat more (red_card to 3.41 s) and shift everything after it by one beat; the total stays under 75. The reserves clear with 1.0 s or more at the snapped cuts (v21r 1.03, v24r 1.36, v25r 1.25), so they stay reserves. Severity: Major, because as written the script fails M3 the moment M10 is applied.

### M2. The hook's cut rule contradicts how the door gate opens

The script (takes, `t22`): "hook in = second tap − 1.6 s, out = `door_gate_opened` + 0.3 s, 3.4 s in all", and the hook beat reads "Jun walks up, taps the badge reader, the door opens."

`public/break_escape/js/systems/door-gates.js:33-34`: the gate "Opens when any `openFor` NPC's centre is within `openRadius` of the door centre. Stays open while one is, and for `holdMs` after the last one leaves." The scenario sets `openRadius` 64 and `holdMs` 2500 (att `:2125`-`:2131`), and the reader tap is a separate waypoint action (att `:1851`-`:1870`, `useMs` 1500). So the door opens when Jun comes within about two tiles of it, which is on his approach to the reader, before the tap, not after it. The rule "in = tap − 1.6, out = opened + 0.3" then has `out` earlier than `in + 1.6` and can run negative. The viewer would also see the door open first and the tap second, which is the reverse of the picture the narration and the caption "Morning, Yusuf." imply.

Related: "holdMs after the last one leaves" means the door stays open for as long as Jun is within 64 px plus 2.5 s, not 2.5 s total. That helps `tailgate` (a longer window for the courier) and is neutral for `topic` (the door must swing shut inside 4.5 s of `jun-through` − 0.2: 2.5 s hold plus the close animation, about 3 s, fits).

Numbers from the scenario for planning: Jun's loop is studio dwell 8 s, lobby tap, walk to the desk (4.5, 5.0) about 125 px at speed 70, which is 1.8 s, dwell 5 s, walk back 1.8 s, second tap 1.5 s. Tap to tap is about 10 s, clear of the bark's 8 s cooldown (att `:1879`-`:1884`), so the second tap barks. Jun's cached clip is 1.128 s with speech 0 to 0.74 s (silencedetect −40 dB).

Fix: state the hook in and out from three marks, whichever order the take gives them: `door_gate_opened`, `npc_used_object`, and the bark's `line-end`. Rule: in = the earlier of the opened and tap marks − 0.8 s; out = the later of the tap + 1.5 s and the bark speech end (tap + 0.74) + 0.3; length 3.4 s on the grid (or 3.41 snapped). Drop "taps, then the door opens" from the beat's description; "he taps in and the door opens" is true as a picture whatever the order. Add a `door_gate_opened`-before-tap check to the take's marks.

### M3. 1:1 at scale 2 cannot show the wide panels

At 1:1 (1080 x 1080 output) scale 2 shows a **540 x 540** source window. The script's fit test is written for 16:9 only: "fit 960 x 540 source px". Wide items:

| Shot | Item (source px) | Fits 540 wide? | Fits 1080 (scale 1)? |
|---|---|---|---|
| kit_a | dialog 840 x 519 (`kit-panel-rect`) | no | yes |
| flip | panel 736 x 186 (`rect:aw-flip`) | no | yes |
| same_trick | card about 560 wide (display 418 to 698 at half size in the old frame) | no, 20 px short | yes |
| choice | card and four buttons, about 560 wide | no | yes |
| hook, topic, watch, tailgate | door, reader, Yusuf, courier path | unknown until marked | |

The framing table gives these four shots "2 / 1.125 / 2" and the 1:1 column would clip every one of them. 9:16 at 1.125 shows 960 source px of width, which holds all of them, so that column is fine. Whole-number scales are respected throughout (M1), and the lorna row (1 / 1.125 / 1) is right.

Fix: set kit_a, flip, same_trick and choice to **1:1 at 1**; keep 16:9 at 2 and 9:16 at 1.125. For the four lobby shots, check the 540 x 540 fit from the `reader-rect`, `gate-rect`, `yusuf-rect` and `wait-spot` marks; if Yusuf's post and the door do not fit at 2, 1:1 uses 1 for `topic` (as the script already allows).

### M4. Lorna's cached line runs at 3.17 words a second

"Nobody's in trouble for slowing a pushy visitor down." is 9 words. The speech in `t14_lorna_noblame` runs 16.579 to 19.418 (silencedetect −40 dB, re-run today; the script's 16.58 to 19.43 is right to within 0.01 s), which is 2.84 s: **3.17 words a second**, over the 3.0 limit. The game's own `line-start`/`line-end` marks (3.24 s) would give 2.78 and hide it. The other cached clips are inside: v1 9 words in 5.112 s (1.76), v2 5 in 2.400 (2.08), v7 3 in 1.632 (1.84), Jun 2 in 0.74 of speech (2.7 on speech alone, 1.77 on the clip), Yusuf's 4 words in 2.27 audible (1.76).

The line cannot be re-voiced or sped up (M4 in the rules). Two ways through:

1. Keep the caption up for the whole shot (3.9 s, or 4.09 s snapped) so the reading rate is 2.3 words a second, even though the speech is quicker. The caption is a burned layer, so this costs nothing.
2. If the owner counts speech rate as a hard limit for cast lines, swap the cast line for the narrator line and show the portrait silent. That loses the only warm voice in the defend half.

Recommend (1) and record it as an owner note. Severity Major because the rule is flat and the script states no exception. Related, in the same shot: `chat-closed` fires at 20.303 and the script's out is 20.22 (0.08 s, 2.4 frames). To also fit the snapped 4.09 s shot, take **in = 16.12, out = 20.21**: speech then starts 0.46 s in and ends 0.79 s before the out; the earlier line's speech stopped at 15.645 (silencedetect) and its subtitle mark ends 15.974, so 16.12 is clear of both. Any join that holds frames past the out will show the chat closing; use out 20.15 if the join is a dissolve.

## Minors

**m1. The hero beat leaves more room for Jo than the script thinks, and less for the take.** Jo's cached clip (`tts_cache/ca12_visitor_tailgater/f6112e45...mp3`, 4.56 s) has its first sound at **0.289 s** (silence 0 to 0.289), so her first audible syllable is at room entry + 2.60 + 0.29 = +2.89, which is **0.32 s after the out** (+2.57), not 0.03 s. No two-frame pull is needed. Yusuf's cached clip is 2.568 s with speech to 2.272 s, so his line ends 0.30 s before the out, as the script says. Hold the out at +2.57. Separately, the take constraint "room entry between 3.25 and 3.43 s after the in" is a **0.18 s window**; with the snapped 6.13 s hero it is 3.25 to 3.56 s (0.31 s). The ca12_tailgated flag (and so Jo's bark) is set only by the player's first `room_entered:training_room` while the hi-vis is on and `ca12_entered` is false (att `:1346`-`:1352`), so re-recording from a fresh state each time is the only way to hit it. Fix: write the window as 0.31 s on the snapped chain and keep the script's fallback (start v23 at the head of the beat); nothing else needed.

**m2. `t06r` window out does not follow its own formula.** The script says "speech end + 0.25, from silencedetect". silencedetect gives Delphine's speech 18.243 to 21.131 (with a 0.56 s mid-line pause, 18.79 to 19.35). 21.131 + 0.25 = **21.38**, not 21.45; 21.45 is 0.32 s after the speech and still clean, so either is usable, but the table and the formula disagree. The in-point 18.24 equals the speech onset to the hundredth (silence_end 18.2434) with zero lead, which clips the first phoneme; use in **18.14** (the `frame:d1-subtitle-up` mark, 0.10 s of lead). Window 18.14 to 21.38 is 3.24 s. The `t06w` window (13.89 to 16.46) checks: Delphine's speech there ended at 13.395 (the mark said 13.784, 0.39 s late, as on `t06`), the menu appears at 14.236, and the take holds to 17.97. These takes are not in the cut; this is for VID2.

**m3. `t21_flip_r3_tailgated` fails the script's own frame test; retake `t21r`.** Frame at 6.0 s: the whole 16:9 frame shows the two-room map dimmed behind the panel, the lobby on the right with the old dressing (reception desk, stanchions, plants). The 2x 16:9 window (source x 480 to 1440, y 323 to 863, centred on the panel) holds the dim lobby-side wall columns and the foot of a plant in its right-hand 120 px; 1:1 at 1 and 9:16 at 1.125 hold more. All very dark (about 10 per cent), but it is the pre-redress lobby, so the script's "may be used instead" fallback should go; `t21r` is the plan. Old `t17_kit_bag` at 6.5 s also shows the old lobby behind the dialog (reception desk right of the studio), as the script says. `t11` and `t12` are UI panels over black with no lobby; `t14` is the studio POV background, which the re-dress (commit `2f1914291`: lobby map files and a pin fixture only) did not touch. Also on the flip crop: the panel's tab strip prints "5 Defend" and "6 Debrief" and "Close with X". That is not a debrief page (S7) but it is game furniture (T8); crop or accept.

**m4. `choice` is dense for a silent 3.5 s.** The card is about 40 words with four buttons (frame of `t11` at 12.5 s). The chip and the pointer's move to "Check first" carry the idea, but a sound-off viewer cannot read the card in the time. Also the card itself says "You can check me on the staff list" (def `:459`), which makes "Check first" the obvious pick; that is a sell-review call (S6), flagged here only because it bears on whether the 3.5 s is worth its place. If kept, 4.0 s is the most the 4 s silence rule allows; the snapped chain's 3.41 s is shorter still, so cut the card to the heading and the four buttons if the take can hide the transcript lines.

**m5. Text three times over on `kit_a`.** The dialog (45 words), the chip `COURIER'S HI-VIS` and the caption "Pull on a courier's hi-vis." all say the same thing in 3.3 s. Sound-off, the caption and chip suffice; the dialog is unreadable at that hold. Not a fail, but the re-recorded take could hold the dialog longer (the script already adds 1.0 s) and the edit could drop the chip here since the caption repeats it.

**m6. The red card and its caption repeat each other.** Card "You play the attacker" (21) and v2's caption "First, you play the attacker." sit on screen together for 3.0 s. M5 and S1 allow it, and the blue card's v7 caption "Now swap seats." is a different phrase, so it reads as a pattern fault on the red side only. Minor: either drop the caption on the card shots or let it show for the voiced span only (13.5 to 15.9).

**m7. Bark bubbles may double the burned captions.** M11 covers the game's subtitle bar, which only chat views show (`t14`, masked in the script). In the lobby the hook's "Morning, Yusuf." and Yusuf's "Delivery? Studio's straight through." appear as bark bubbles in the world. A burned caption over a bubble repeats the line. The script's M11 note should say "frame-check the bubble in `t22` and `t23`; if it reads at 2x, drop the caption for that line".

**m8. Lesson card timing needs the measured clip.** The reveal "at 4.1 s" for "Then walk them to reception" is a read estimate. After voicing, set it to the start of "Then" in the clip (the first sentence is 7 words, so about 4.0 s plus the pause; on the snapped chain about 4.4 s after the card opens). The body must have 2.0 s or more (M8): it has 3.1 s on the snapped chain (55.202 − 52.1), so there is slack for a 1 s later start.

**m9. "Also inside" row reveal is unspecified.** Three chips on a card held 6.9 s (6.81 snapped) with the narrator reading an unrelated line over it. Give each chip a reveal (say 0.5, 1.2 and 1.9 s in), so none is static for less than 2.0 s after it lands; add it to the card table. The close plate holds 4.77 s (5.1 s in the draft) against a 2.6 s voice, which leaves about 2 s of plate with music only; fine, and in line with the 5.5 s used on ca11.

## Checks that pass

- **VO gates.** Every word count and stop count in the VO table is right (v20 7 words, colon; v26 12 words, colon and question mark; v24 8 words). Both reads recomputed: rate governs on all unvoiced lines, stops read is shorter. Slack at the draft cuts is 0.30 or more for all of them (v23's 0.30 against Yusuf is exact, with no margin).
- **v1.** `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` is 5.112 s and byte-identical (md5 `80c98b47...`) to `ca12/vo/Sulafat_v2/trim/v1.mp3`. The 4.704 s files are in `ca12/vo/old_tagline/` and are not referenced.
- **v7.** Re-measured: **1.632 s** in both `Sulafat_r3/trim/v7.mp3` and `Sulafat_r3_v2/trim/v7.mp3`; JSON text "Now swap seats.", generated 26 Nov, `gemini-3.8-flash-tts`. The table's 1.632 stands.
- **v2.** 2.400 s measured (5 words, 2.08 w/s).
- **Words a second.** Cached clips: v1 1.76, v2 2.08, v7 1.84, Jun 1.77 (clip), Yusuf 1.76. Unvoiced lines are 1.75 on the rate read. Only Lorna's line is over (M4).
- **Captions, cards, chips at 28.** Every caption, card, chip and reserve string re-counted by script. Largest is "Can I help you find someone?" at exactly 28; next 27 (v28 line 1, "Then walk them to reception", v21). Reserve captions are 8 to 19.
- **Total length.** The beat table adds to 70.4 s (first half 28.0, defend half 21.5, both right). On the grid it is 70.88 s. Both are inside 70 to 75.
- **No shot over 4 s without voice.** `kit_b` (2.0 s) and `choice` (3.5 s) are the only silent shots, as stated. The hook has Jun's 0.74 s of speech in 3.4 s, with no silent stretch over 2.7 s.
- **Cast line against narrator.** Jun, Yusuf and Lorna all fall in gaps between narrator lines at the draft cuts. After the snap, v28 starts 0.89 s after Lorna's speech ends.
- **Pixel scales.** Every row uses 1, 2 or 3 at 16:9 and 1:1, and 0.5625, 1.125 or 1.6875 at 9:16, with no push-ins. The one error is the 1:1 window width (M3).
- **Sound-off sense, in sequence.** hook (bark caption, door) then title, then topic (definition caption over the door), red card, hi-vis chip and caption, the figure changing colour, wait, the walk-in with Yusuf's caption, the flip panel with the cost caption, blue card, the card with the same trick, the choice, the lesson card, Lorna, the "Also inside" chips, the plate. It reads as one thread. The silent viewer sees the lesson (card, 7.5 s) and the reassurance (Lorna) and gets "The only..." as a caption over three chips; nothing in the sequence needs sound except Yusuf's tone.
- **Lorna's line source.** `ink/lorna_easton.ink:49` reads "Nobody's in trouble for slowing a pushy visitor down." and sits in the defend-complete branch; `:59` ("Jo's set the red-team scope.") is in the first-visit branch, which the trailer never uses. Both citations in the script are correct.

## What the "Not checked, for R1" list came to

| Item | Result |
|---|---|
| Cuts on the 0.1 s grid, not beat-snapped | Snapped on paper; four gates break; fix chain in M1 |
| Hero beat leaves 0.03 s before Jo's earpiece line | Jo's first audible sound is 0.32 s after the out (clip has 0.289 s of lead); no pull needed (m1) |
| `t21_flip_r3_tailgated` may show the old lobby | It does, dimly; retake `t21r` and drop the fallback (m3) |
| v7 not re-measured | 1.632 s, confirmed |
| `lorna_easton.ink:49` and `:59` not re-opened | Re-opened, both correct |
| Waiting tile in the re-dressed lobby unpicked | Not checkable without a recording; no `t23` exists |
| Jun's loop repeating assumed | The route is sequential and cycles back to the studio dwell; tap to tap about 10 s, clear of the 8 s bark cooldown. Not seen live |

## What I did not check

- Any of the six new takes (`t22`, `t23`, `t17r`, `t21r`, `t12r`, `t11r`): none exists, so every mark-based rule (hook points, hero window, the courier's waiting tile, whether the courier reaches the door in the hold) is reviewed on paper only.
- The beat file: I assumed offset 0 from the track start and the 0.6815 s period in the script.
- The music duck, loudness (−14 LUFS), Sulafat's read of the unvoiced lines, and the `.srt`.
- v28 and v29 as voiced clips. They do not exist yet; the ca15 and ca16 closes ("...Learn on Hacktivity.co.uk.") run about 0.59 s a word, in line with the 0.57 rate, and I used the script's 2.6 s for v29.
- The Remotion lint, the real 9:16 layout (where the caption sits under the 1215 px of game picture), and the sell and truth side (R1 sell review is separate).
- The 1:1 fit of the four lobby shots (M3, last row).
- The TTS-generated durations of v20 to v26; the gate table uses the rate read until they are voiced.
