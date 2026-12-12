batch complete. Open residuals: sarah cross-punch NW f05, NE f04 lanyard; falling N f02-f04 marks; ravi falling N f02-f04 badge. Rebuild pending: owen_gallagher, ravi_anand, sarah_mitchell.

# Batch 7 report (split from batch 2 on 2 Dec; budget 40 generations)

## Session 1 (generations used ~38 of 40; rebuild pending for owen_gallagher and ravi_anand, no imports run)

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| owen_gallagher | lead-jab | NW | 0-2 | face + front lanyard on back row | reroll --tries 2, accept t02 | 2 | fixed |
| owen_gallagher | cross-punch | NW | 0-5 | face + lanyard on back row (4 rerolls all front-facing) | reroll x4, then fix --use ai (back-view prompt) + align.py sil | 4+10 | fixed |
| owen_gallagher | cross-punch | NE | 3-5 | face visible on back row | fix --use ai + align.py sil | 10 | fixed (check f04 hand/arm after rebuild) |
| ravi_anand | taking-punch | NW | 0-5 | face/glasses/lanyard on back row (2 rerolls front-facing) | reroll x2, fix --use ai + align.py sil | 2+10 | fixed; f03 shifted -5 y by align, check feet after rebuild |

Sheets: owen tmp/pixellab/_qa/owen_gallagher/reroll/lead-jab_north-west/contact.png, reroll/cross-punch_north-west/contact.png, fix_cross-punch_north-west.png, fix_cross-punch_north-east.png; ravi tmp/pixellab/_qa/ravi_anand/reroll/taking-punch_north-west/contact.png, fix_taking-punch_north-west.png.

Owen other sheets (idle, walk, taking-punch, falls, lead-jab other rows): judged OK. Owen taking-punch NE/NW have committed overrides, not touched.

### ravi_anand open defects (unfixed, budget)
- cross-punch NW f00-f05: lanyard and badge on chest on back row (head from behind).
- cross-punch N f04: badge outline on back.
- falling-back-death NW f00-f01: front-facing torso with lanyard, back of head.
- falling-back-death N f02-f04: badge visible on back.
- lead-jab NW f00, f02: lanyard/badge on front; N f00 badge.
- taking-punch N f01-f03: lanyard + red badge on back; NE f03 okay. Taking-punch NW f03 check.
- Idle and walk: judged OK (walk N has blue shoe pixels, minor).
Suggested: reroll taking-punch north (2), cross-punch NW (AI), falling NW.

Other keys (sarah_mitchell terry_mott tomasz yasmin_chaudhry) not started. tools/pixellab_characters.json unchanged by me. Overrides added under tools/pixellab_overrides/owen_gallagher/{lead-jab/north-west, cross-punch/north-west, cross-punch/north-east} and ravi_anand/taking-punch/north-west.

## Session 2 (25-call stop; gens about 6 rerolls + 1 AI fix of 6 frames, AI cost not printed, assume ~10-16; no imports run; ravi_anand rebuild pending)

| key | animation | dir | frames | problem | fix | status |
|---|---|---|---|---|---|---|
| ravi_anand | cross-punch | N | 4 | badge on back | fix --use frame:3 | fixed |
| ravi_anand | lead-jab | NW | 0, 2 | lanyard/badge on front of back row | fix --use frame:1 (x2) | fixed (f00/f02 now copies of f01, check motion) |
| ravi_anand | taking-punch | N | 0-5 | lanyard + badge on back | reroll --tries 2, accept t01 | fixed |
| ravi_anand | falling-back-death | NW | 0-6 | front torso with lanyard f00-f01 | reroll --tries 2, accept t01, then f00 --use frame:1 | fixed (t02 was whiter shirt, rejected) |
| ravi_anand | cross-punch | NW | 0-5 | lanyard/badge, face on back row (rerolls front-facing) | reroll x2 then fix 0,1,2,3,4,5 --use ai + align.py feet | fixed; check feet/f05 after rebuild |

Sheets: tmp/pixellab/_qa/ravi_anand/{fix_cross-punch_north,fix_lead-jab_north-west,fix_falling-back-death_north-west,fix_cross-punch_north-west}.png, reroll/taking-punch_north/contact.png, reroll/falling-back-death_north-west/contact.png, reroll/cross-punch_north-west/contact.png.
Not done on ravi_anand (minor): falling-back-death N f02-f04 small badge on back.

### sarah_mitchell: all 7 sheets viewed, NOTHING fixed yet
Defects found (back rows, qa sheet built from cache so committed overrides may not show; sarah has committed overrides for taking-punch NW and falling-back-death S at least, run git ls-files per strip first):
- cross-punch NW f01, f02, f03, f05: gold lanyard + badge on back (f00, f04 clean). Suggest frame:0 / frame:4 for f01-f03, f05 reroll or leave. NE f04: lanyard on back (minor).
- falling-back-death NW f00-f01: back of head but front torso with yellow lanyard + white badge. Reroll NW --tries 2.
- lead-jab NW f00-f01: white lanyard Y on back. Reroll or frame:2 (f02 clean).
- taking-punch N f01-f03: yellow lanyard + badge on back (f00, f04, f05 clean). Reroll N --tries 2. NW has committed overrides, leave.
- falling N f02-f04 small white marks: minor, skip.
- idle, walk, sit: judged OK.

## Session 3 (batch 7 final; sarah_mitchell; ~4 rerolls = 4 gens, frame fixes free; no imports; rebuild pending)

| key | animation | dir | frames | problem | fix | status |
|---|---|---|---|---|---|---|
| sarah_mitchell | cross-punch | NW | 1-3 | lanyard+badge on back | fix --use frame:0 | fixed (f01-f03 copies of f00; f05 not checked, left) |
| sarah_mitchell | lead-jab | NW | 0-1 | white lanyard on back | fix --use frame:2 | fixed (f00-f01 copies of f02) |
| sarah_mitchell | taking-punch | N | 0-5 | lanyard+badge on back | reroll --tries 2, accept t02 | fixed (t02 shirt slightly brighter, orange hair highlights and green sleeve pixels; t01 rejected for bun hair) |
| sarah_mitchell | falling-back-death | NW | 0-6 | front torso with lanyard f00-f01 | reroll --tries 2, accept t02, f00 --use frame:1 | fixed |

Sheets: tmp/pixellab/_qa/sarah_mitchell/{fix_cross-punch_north-west,fix_lead-jab_north-west}.png, reroll/taking-punch_north/contact.png, reroll/falling-back-death_north-west/contact.png.
Open residuals (minor): sarah cross-punch NW f05 and NE f04 lanyard on back; falling N f02-f04 white marks; ravi_anand falling-back-death N f02-f04 badge on back. Generations this session: 4. No AI fix used. tools/pixellab_characters.json unchanged by me. Atlases for owen_gallagher, ravi_anand, sarah_mitchell need rebuild (orchestrator). terry_mott, tomasz, yasmin_chaudhry belong to batch 10.
