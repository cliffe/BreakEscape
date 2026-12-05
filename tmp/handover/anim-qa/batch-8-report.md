batch complete

# Batch 8 report

## Session 1 (sofia_marchetti), rebuild pending
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| sofia_marchetti | falling-back-death | north | f02-f06 | face to camera on back row | reroll --tries 2, --accept t01 | 2 | fixed (back of head mostly) |
| sofia_marchetti | falling-back-death | north-west | f00,f01 | f00 frontal face + white shirt, f01 back (mixed facing) | reroll --tries 2, --accept t02 | 2 | fixed (back, hair kept) |
| sofia_marchetti | cross-punch | north | all | side face visible (stock pattern) | reroll --tries 2, neither take better | 2 | judged OK / left |
| sofia_marchetti | falling-back-death | north-east, lead-jab north, taking-punch north | - | face partly visible (stock twist) | none | 0 | minor, unfixed |

Committed overrides existing (not touched): cross-punch NW, lead-jab NW, taking-punch NW and S. Idle, walk, sit sheets viewed: clean. Sheets: tmp/pixellab/_qa/sofia_marchetti/reroll/falling-back-death_north/contact.png, .../falling-back-death_north-west/contact.png, .../cross-punch_north/contact.png. Overrides added: tools/pixellab_overrides/sofia_marchetti/falling-back-death/{north,north-west}. Gens this session: 6. Rebuild pending (no import run).

## tom_shaw (all 7 sheets viewed), judged OK, no generations
Committed overrides (not touched): cross-punch NW, falling NE, taking-punch N/NW/S, walk SE. Idle, walk, lead-jab, sit: clean. Minor, unfixed (stock-template pattern, no face on a back row): falling-back-death NE f02-f06 and NW f02-f06 show glasses/face while falling; taking-punch NE f02-f03 head tilts toward camera; walk NW f01-f03 has a few red pixels on the face edge (halo, tiny). Session 1 stopped at 25 tool calls. Total gens so far: 6.

## wendell_briggs (all 7 sheets viewed; committed-override strips judged from the atlas), rebuild pending
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| wendell_briggs | cross-punch | north-east | f01-f05 | face and blue eye visible on back row | reroll --tries 2, --accept t01 | 2 | fixed (back of head, beard) |
| wendell_briggs | falling-back-death | north-east | f02-f06 | face visible while falling (stock pattern) | reroll --tries 2, neither take better | 2 | judged OK / left |

Committed overrides (idle S, cross-punch N/NW/SE, falling N/NW, taking-punch NW) checked in the atlas montage tmp/handover/anim-qa/work/wb_atlas.png: clean, left alone (falling NW f02-f04 shows some face while falling, minor). Minor, unfixed: lead-jab NE f00-f02 and taking-punch NE/NW f02-f03 head turns; falling west f00-f01 and lead-jab west show darker navy trousers/vest (small shade drift); cross-punch NW f01-f04 shows a side face (override, left). Idle, walk, sit sheets: clean.
Sheets: tmp/pixellab/_qa/wendell_briggs/reroll/cross-punch_north-east/contact.png, .../falling-back-death_north-east/contact.png. Override added: tools/pixellab_overrides/wendell_briggs/cross-punch/north-east. Gens this session: 4. Batch total: 10 of 30. Rebuild pending (no import run). tools/pixellab_characters.json not changed by me.
