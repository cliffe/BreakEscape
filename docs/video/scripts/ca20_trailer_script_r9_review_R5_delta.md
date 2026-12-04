# ca20 trailer script r9, review R5 (final delta: rev R4 applied)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md` at a262c8d5a8, diffed against 9f4f275c01, 4 Dec 2026. Read-only except this file. Checked against `tools/video/remotion/scripts/lint-edit.mjs`, `tools/video/remotion/src/components/{Caption,CaVo,CaSeats,Gameplay}.tsx`, `tools/video/remotion/scripts/make-srt.mjs`, `tools/video/edits/ca20_trailer_r8.json`, `scenarios/ca20_remote_and_mobile_working/scenario.json.erb` and `ink/zainab_hussain.ink`.

Verdict: **0 B, 1 M, 1 m.** All eight R4 minors are fixed or accepted with a stated reason. The diff touches the status line, music window, length line, hold rows, the two clip-table rows, the t12 and t10 take notes and the caught keep-out list. It changes no beat count, spoken line, start time or total.

## R4 minors, checked

| R4 | State | Evidence |
|---|---|---|
| m1, one-frame margin | Fixed | Lines 22 and 60 state 2249 frames (74.967 s), beats x 0.6549, `music.length` equal to the shot total. `lint-edit.mjs:41` is the right check (error if the total differs from `music.length` by more than 1/fps). |
| m2, v27b thin tail | Accepted | Row 81 gives the reason and the reserve (3.42 s, buys 0.57 s). |
| m3, "Close it" antecedent | Accepted | Row 83 states the card text names the page; second reserve kept. |
| m4, hold shots need `lines[]` and numeric gain | Fixed for `hook_hold`, wrong for `caught_hold` (M1) | `audio.gain_db: -60` is the r8 hold form (`ca20_trailer_r8.json`, `page_real`) and passes `lint-edit.mjs:325`. `lines[]` on a non-dialogue shot is legal (the lint only demands it for `dialogue` shots, `:394`). |
| m5, `end` mark | Fixed | Line 226, at least 4.2 s after `log-row`. |
| m6, row timing | Fixed | Line 223: Jun's arrival + 6 s, in-point from `log-row`. Matches `scenario.json.erb:834`-`:835` (`delayMs` 6000, both globals) and `:1189`-`:1205` (walkIn from `cafe_porch`, `npc_arrived` sets `ca20_jun_seated`). |
| m7, stale figures | Fixed | Window 35.541 to 110.506 s (35.541 + 74.965 = 110.506, inside the 191.640 s track). v28 Max clip 6.859. Hook fade clause replaced. |
| m8, keep-out list | Fixed | HUD, objective toast and capture status named. |

## Checks that passed

- Gain: `audio.gain_db` is a number on every gameplay shot (`:325`); -60 is the value the r8 holds use and the lint takes.
- `lines[]` is the real field: `Caption.tsx:9`, `CaSeats.tsx:51`, `make-srt.mjs:35`, and r8 `hook` carries `lines` with start, end, speaker, text.
- Cited scenario lines: `:350` reportReply, `:553` situation, `:834`/`:835`/`:840` mappings, `:1189`-`:1206` walk-in, `:1568` Log row text, `:1605` "Work phone hotspot" row. Ink: `zainab_hussain.ink:96` (set_trap), `:115`-`:121`, `:132` ("Tomorrow you're the customer"), `:140` ("Day two"). All match.
- Recomputed: 95 beats x 0.6549 = 62.216 s; plus 12.749 = 74.965 s; first half 23.576 s; second half 28.161 s; v28 pair 2.976 + 0.3 + 3.583 = 6.859 s. No em dashes (0). No surviving 108.541, 73.000, 7.359 (except vc's row 77, where 7.359 is correct for vc), or "Start + 6 s".

## Findings

### M1. `caught_hold` `lines[]` would duplicate vc's caption (line 225)

Line 225 says "`lines[]` carries vc's caption". vc is a narrator line on the `vo` lane: its two captions are burned by `CaVo` (row 77 "two captions (split at the stop)"). `shot.lines[]` is the cast-dialogue channel: `Caption.tsx`/`CaSeats.tsx` draw it when `shot.caption[aspect]` is true, and `make-srt.mjs:35` writes it to the `.srt` for any shot. A builder following line 225 adds vc's text to `lines[]` and gets either a second caption over the vo plate or a duplicate `.srt` cue; the `caught` shot has no such entry, so the two halves would also differ. The R4 m4 fix applied the `hook_hold` pattern (which is a cast line) to a narrator shot. Fix: in line 225 replace "`lines[]` carries vc's caption" with "no `lines[]` (vc is a `vo` cue; its captions come from the vo lane)".

### m1. The `.srt` will split Zainab's hook cue in two (lines 46, 210)

`hook` `lines[]` ends 3.274 s into the cut and `hook_hold` `lines[0]` starts at 3.274 s with the same text, so `make-srt.mjs` emits two consecutive cues for one sentence. Harmless on screen. Fix: add to line 46 "the `.srt` shows the hook cue as two consecutive cues; accepted, or merge them in the srt step".
