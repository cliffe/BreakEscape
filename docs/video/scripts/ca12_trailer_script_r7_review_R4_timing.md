# ca12 trailer script r7: R4 delta timing and silent-viewing review

Reviewed: `docs/video/scripts/ca12_trailer_script_r7.md` (commit dc43df6c2) against `docs/video/recipes/ca-trailer-rules.md` and `ca12_trailer_script_r6_review_R3_timing.md`, 27 Nov 2026. The script was not edited. No game was run and nothing was captured. Three stills were pulled from existing takes at nice 19, and the writer's close probe was linted.

Result: 0 Blocker, 2 Major, 5 minor.

All eight R3 timing findings are closed (table at the end). The numbers hold. The two Majors are new: the Delphine mute does not make the take silent, and three panel shots fall under the M18 text size at 9:16 and 1:1.

## Major

### M1. The Delphine mute leaves a phone beep and an on-screen speech toast in `door_walk`

The script says the take aborts only `POST /tts` for her line and checks the window for "no voice" with `silencedetect`. What the engine does after that abort (all paths under `public/break_escape/js/`):

- `api-client.js:366` fetches `/tts`. An aborted request throws, `:379`–`:381` catches it and returns `null`. `getTTS` does not retry.
- `systems/tts-manager.js:100`–`:101`: `play()` gets `null` and returns `null`. The only other caller of `getTTS` is `preload` (`:176`), used for chat lines. There is no retry and no other clip.
- `systems/npc-barks.js:178`–`:181` (`_speakBark`): no duration means "TTS unavailable", and it plays the phone beep (`playBarkSound`, `:123`) when `beep` is true. `:547` passes `beep: !handle`.
- `handle` is the world speech bubble, made only when `routeBark` returns `'bubble'` (`:27`–`:31`, `:526`). That needs the NPC in the player's room. Delphine is in the lobby and the learner is on the studio floor, so the route is `'toast'`, `handle` is null and `beep` is true. The beep plays.
- The same route (`:560`–`:600`) puts her words in a speech toast in `#npc-speech-container`. `HUD_CSS` in `tools/video/capture/launch.mjs:49`–`:59` hides `#npc-bark-container` but not `#npc-speech-container`, so `--hide-hud` does not remove it. The toast would show "Pop your name in the book and I'll let Yasmin know you're here." over `door_walk`.

When it fires: `kit_ca12_done` is set when Camila reaches the door tile (att `:2161`–`:2164`), while the chat may still be open. `npc-barks.js:330` holds every bark while `window.currentConversationMinigameType === 'person-chat'`, and `:432` releases the queue on close (`bark-release-policy.js`, no retry). If she walks during the chat (`npc-behavior.js:1233`–`:1236` says a scripted `patrolOverride` move never pauses for the player), the bark is released at `chat-closed`, which is the `door_walk` in. The request is made at that moment, and the beep and toast land in the first half second of the shot, under v26b.

What the script has right: the abort, by pathname, only that request, logged, with no `tts-manager.js` block, so nothing reloads. What it lacks is the silent path:

1. Instead of aborting, fulfil that one request with a short silent clip. `play()` then succeeds, no beep fires, and `silencedetect` has nothing to find. Or keep the abort and set the bark system's `soundEnabled` false (`npc-barks.js:124`) for the take.
2. Hide `#npc-speech-container` in the take's stylesheet (a take-level choice like the hidden bubbles), or the toast shows. The viewer then reads a lobby line during a shot captioned "BACK TO RECEPTION" and sees "Yasmin" on a toast in the one shot that has no other text.
3. Add the toast and a beep check to the dry run: log whether `#npc-speech-container` has a child at `chat-closed` and at the in, and whether `playBarkSound` fired.

### M2. M18: the panel shots are under 32 output px at 9:16 and 1:1, and the framing table does not say

M18 asks the framing table to state the output size of text that carries the point, and 32 px as the floor. The script gives panel widths and no text sizes. From frames of the old takes (`t12_tailgater_card`, `t21_flip_r3_tailgated`), at source scale:

| Shot | Text that carries the point | Source size | Output at 16:9 zoom 2 | Output at 9:16 0.5625 and 1:1 zoom 1 |
|---|---|---|---|---|
| same_trick | card heading "A visitor at the gate, no badge" | about 24 px type | 48 px | 24 px, under 32 |
| same_trick | "Cheers, I'm with them." and the slip-in line | about 14 px | 28 px | 14 px |
| choice | heading and the four button labels | 24 px and about 13 px | 48 and 26 px | 24 and 13 px |
| flip | heading "In behind a member of staff" | about 30 px | 60 px | 30 px, borderline |
| kit_a | the dialog | about 14 px | 28 px | 14 px |

The `choice` shot is silent and its whole point is four button labels and a pointer that tries three of them. At 1:1 and 9:16 the labels are 13 px: a muted viewer on a phone cannot read "Check first". The chip says what is being decided, but nothing says what the pointer lands on. `same_trick` has the same problem with the card the narrator is about to name. The script's reason for 0.5625 and 1 is that the card is about 560 px wide and does not fit 540 (M14).

Fix, one of:

- Record `same_trick`, `choice` and `flip` narrow, at about 520 px of source width, as M14 says narrow takes are (the card is 561 px wide in the old frame; the panel can be recorded with a smaller viewport or zoom step), and use 1.125 and 1:1 zoom 2. Text is then 26 to 48 px.
- Or add an M15 inset at whole scale 2 of the card heading and, for `choice`, the four buttons (the source is a rectangle of the take's own frame), labelled by the existing chip.

State the output size per shot in the framing table whichever is chosen. For `kit_a` the text is not the point (the script says so, and v21 and its caption carry it), so 14 px is acceptable there, but say so against M18.

## minor

### m1. `door_walk` motion is under a second of a 2.7 s shot

`learner-start` at 3 tiles (96 px) gives 0.64 s of walking at 150 px/s (`utils/constants.js:39`, `TILE_SIZE` 32 at `:13`). That meets the 0.6 s test, but with the walk starting 0.0 to 0.2 s after the in, the figure stands at the door for about 1.9 s of a shot whose voice runs 0.1 to 2.38 s and whose last word, "reception", lands about 2.0 s in. Start the learner 4 or 5 tiles out (0.85 to 1.07 s) so the motion fills more of the line; the crop already fits it (a 540 px window is 16.9 tiles).

### m2. The door shuts inside the last second of `door_walk`

Hidden NPCs do not hold the gate (`door-gates.js:815`, `:833`, `:927`, `:945` all skip `visible === false`). If Camila is hidden 1.5 to 1.9 s after the pick and the chat closes 1.8 to 2.1 s after it, the door shuts about 4.0 to 4.4 s after the pick, which is 1.9 to 2.6 s after the in. So it swings shut 0.1 to 0.8 s before the out, with the learner's figure standing at it. The script keeps such a take ("reads as her having just gone through") and that is fine; it is worth knowing the shot probably ends on the door closing. If Camila does not walk until the chat closes, the door is open for the whole shot instead. The dry run settles which.

### m3. `door_reply` may end on the world view

Lorna's `chat-closed` came 0.555 s after her `line-end` in the trimmed marks (R3). If Camila's lag is similar, `chat-closed` falls at about 2.5 s after her `line-start`, and `door_reply`'s out is at `line-start` + 2.626 s: up to 0.1 s of world view at the tail of a portrait shot. Add a point to the script: `door_reply` out is the earlier of in + 2.726 s and `chat-closed`, with the last portrait frame held for any difference of under 0.15 s, and have the dry run log her `line-end` to `chat-closed` lag.

### m4. `door_reply` 9:16 centre drops the strip that `lorna` drops

`door_reply` is cy 480 (window y 0 to 960), `lorna` is cy 490 for the 20 px black strip along the top of the chat view (R3 m4), which shows as 40 px at 9:16. Both are the same portrait view, so `door_reply` should take cy 490 unless the dry-run frame shows no strip.

### m5. The X mask is a black notch at 1:1 on `lorna`

The 1:1 window is x 790 to 1870 and the X mask starts at x 1850, so 20 x 60 source px at the top right is black in the 1:1 frame, and the X itself (from about x 1876) is outside it anyway. Harmless, but a one-line fix: a 1:1 mask `{x: 1874, y: 0, w: 46, h: 60}`, or leave it and note it on the still.

## Rechecked and holding

**VO gates (M3).** Recomputed with `max(0.57 w, 0.495 w + 0.3 stops)`; every row of the VO table matches to the third decimal.

| id | Governs (s) | End (s) | Slack (s) | Words/s |
|---|---|---|---|---|
| v19 | 2.850 | 2.950 | 0.458 | 1.75 |
| v20 | 4.560 | 13.520 | 0.792 | 1.75 |
| v21 | 2.850 | 19.988 | 0.457 | 1.75 |
| v22 | 3.420 | 26.010 | 0.569 | 1.75 |
| v23 | 2.850 | 29.529 | 0.614 (to Yusuf at 30.143) | 1.75 |
| v24 | 3.420 | 36.232 | 1.251 | 1.75 |
| v25 | 3.420 | 43.747 | 0.551 | 1.75 |
| v26a | 3.990 | 51.796 | 0.680 | 1.75 |
| v26b | 2.280 | 57.582 | 0.346 | 1.75 |

Measured clips: v1 slack 0.340 s, v2 0.326 s (0.333 s after frame rounding), v7 0.412 s. Smallest is v2, above 0.3. Nothing is over 3.0 words a second (the cast lines Lorna 3.17 and Camila 4.5 are owner question 1 and are not narrator lines). Stop counts are right (a colon or comma in v19, v20, v24 and v26a; none in the rest). Reserves: all slacks above 0.3 (v26b 0.92 s, v23 1.18 s).

**Length.** The 19 cumulative boundaries give frames 0, 102, 266, 429, 511, 613, 675, 797, 981, 1124, 1186, 1329, 1431, 1574, 1656, 1738, 1861, 2085, 2208, which are the table's. 108 beats is 73.6029 s, 2208 frames, 27 bars, inside 70 to 75 s (M10). Fade start 73.603 − 2.5 = 71.103 s as stated.

**Close.** `ffprobe`: `only.mp3` 4.752 s, `cta.mp3` 3.048 s. Stage 1 needs 1.4 + 4.752 + 0.8 = 6.952 s, so 11 beats (7.497 s) is the fewest. Ceilings: `only` 5.797 s (63.417 to 69.214), `cta` 3.589 s (69.714 to 73.303), both above the clips. Fallbacks check: 12 beats gives stage change 70.195 s, `split_frames` 245, `only` ceiling 6.478 s; stage 2 at 7 beats gives a CTA ceiling of 4.271 s; both land on 109 beats and 74.284 s. `split_frames` 224 is frame 2085 minus 1861, a 347-frame close. Prose says 7.497 s into the close; 224 frames is 7.467 s, the 7.497 being the unrounded beat. No effect. Lint of the writer's probe: one error, a CA edit needs a `ca-open` shot, which the probe lacks by design; the close and both `onCard: "hide"` cues raise nothing. The `tag` at 1.4 s puts the chips and the `only` lines on screen as the voice starts, and they hold 6.07 s.

**Captions (M5).** Every caption, chip, card and close line counted by script: longest 28 (the fallback card title "Can I help you find someone?"), 27 for "Pull on a courier's hi-vis." and the first `only` line, 26 for the timed and reply chips. None over 28.

**Framing arithmetic (M14).** The window table matches the rule: 0.5625 is 1080 wide, 1.125 is 540 x 960, 1.6875 is 360 x 640; 16:9 zoom 2 is 960 x 540; 1:1 zoom 2 is 540 x 540. `lorna`: cx 1330 and cy 490 normalise to 0.692708 and 0.453704; 9:16 window x 1060 to 1600, y 10 to 970; 1:1 x 790 to 1870. Hook and hero arithmetic: E is 3.564 s after the hero in (6.134 − 2.57), 30.143 s in the cut; Yusuf ends 0.297 s before the out; Jo is first heard 0.32 s after it; the 8-frame limit on moving the out is 0.267 s.

**M15.** The cut has no insets; only timed chips (`seat.chips`) on `door_ask`. See M2 for where one is now needed.

**S1.** No shot runs over 4 s without a narrator or cast line (`kit_b` 2.045 s and `choice` 3.408 s are the silent ones). The longest voice gap, 4.06 s from v25's end to v26a's start, spans two shots; accepted again.

**`door_walk` spec.** 3 tiles at 150 px/s is 0.64 s, over the 0.6 s test. "Door open at the in or fail" is consistent with the gate rules: the door holds 2.5 s after the last non-hidden `openFor` NPC leaves the 64 px radius (`door-gates.js:945`). A shut door at the in would fail the take, as it should. The six dry-run marks R3 asked for (`pick`, `visitor-walk-start`, `visitor-hidden`, `chat-closed`, `door_gate_closed`, Delphine's `line-start`) are all in the marks list; the script adds the arrival-line block time and one frame of the portrait view for the masks.

## R3 timing findings

| R3 finding | State in r7 |
|---|---|
| M1, `door_walk` cannot pass | Closed. Arrival at the door is the main spec; 4 + 4 beats; test replaced by 0.6 s from 3 tiles; door open at the in or the take fails; dry run first; Delphine muted. See M1 above for the part of the mute that is still open |
| m1, batch clips | Closed. Paths, measured lengths, both ceilings and the one-beat fallbacks are in the VO section |
| m2, stage 1 tail | Closed. 11 beats, 1.345 s tail, 108 beats, bar line |
| m3, Yusuf 0.297 s | Closed. Figure corrected, 8-frame limit stated |
| m4, `lorna` centre and X | Closed (see m5 above for the 1:1 notch) |
| m5, close stills | Closed. Still at stage 1 re-done on the 11-beat close; the stage 2, 9:16 and 16:9 stills wait for the edit list |
| m6, music tail | Closed. Noted in the edit notes |
| m7, Camila's caption | Closed. 2.726 s |
| m8, arrival bark length | Closed. The dry run logs it |

## Not checked

- No game was run. The door timings in m2 and the `chat-closed` lag in m3 are readings of the code and of old marks.
- Whether Delphine's bark is spatial in volume (`setDistanceGain` exists in `tts-manager.js`) is not needed once M1 is fixed.
- Text sizes in M2 are from the old takes' frames, which pre-date the lobby re-dress and the card wording change; the card and heading sizes do not depend on either.
- `mark_y` 0.08 at 1:1, and the stage 2, 9:16 and 16:9 close stills.
