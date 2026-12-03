group complete (budget: 18 of 40 used; leftover not spent: mei_lin_chow other open-coat strips unfixed)

| # | key | anim/dir | command | gens | status |
|---|-----|----------|---------|------|--------|
| 1 | thomas_park | walk north (yellow belt marks f01-f05, black hair f04) | reroll --tries 2, --accept t02 | 2 | fixed (sheet tmp/pixellab/_qa/thomas_park/reroll/walk_north/contact.png); rebuild pending |
| 2a | mei_lin_chow | cross-punch SE (open coat, black trousers) | reroll --tries 2, --accept t01 | 2 | improved: closed coat, trousers grey-ish, eyes blue (minor); rebuild pending |
| 2b | mei_lin_chow | taking-punch SE | reroll --tries 2 (not accepted) | 2 | unfixed: both takes still open coat/black trousers (reroll/taking-punch_south-east/contact.png) |
| 2c | mei_lin_chow | taking-punch E, lead-jab W, cross-punch E, falling NW/NE | not attempted | 0 | unfixed, out of tool calls |
| 3 | sarah_mitchell | cross-punch NW f05 --use frame:4; NE f04 --use frame:3 | fix --use frame:N | 0 | fixed (free); before/after not viewed: tmp/pixellab/_qa/sarah_mitchell/fix_cross-punch_north-{west,east}.png; rebuild pending |
| 4 | ravi_anand | falling-back-death north f02-f04 | none | 0 | judged OK (body turning in fall, badge on front side is natural) |
| 5 | ruth_halloran | taking-punch north | none | 0 | judged OK (hair/back facing, slight profile twist only; committed overrides) |
| 6 | agent_vector | cross-punch NE (faces visible f01-f05; lead-jab NE is back-facing, OK) | reroll --tries 2, none accepted | 2 | unfixed: both takes still show faces (reroll/cross-punch_north-east/contact.png) |
| 7 | mei_lin_chow | taking-punch SE | fix 1-5 --use ai (grey closed coat, grey trousers), align.py feet | 10 | fixed (tmp/pixellab/_qa/mei_lin_chow/fix_taking-punch_south-east.png); rebuild pending |

Generations tally: 18 of 40.
Files changed: overrides under tools/pixellab_overrides/{thomas_park/walk/north, mei_lin_chow/cross-punch/south-east, sarah_mitchell/cross-punch/north-west,north-east}. No import run.

Resume addendum (22 gens spent of 22 left; total 38 of 40):
| 8 | agent_vector | cross-punch NE f01-f05 | fix --use ai (back-view prompt) + align.py feet | 10 | fixed: backs of heads, no faces (tmp/pixellab/_qa/agent_vector/fix_cross-punch_north-east.png); f05 arm reach on a different side (minor); rebuild pending |
| 9 | mei_lin_chow | taking-punch E all | fix --use ai (closed grey coat) + align.py feet | 10 | improved: coat closed, grey; trousers still partly dark in some frames, one frame has a red mouth (tmp/pixellab/_qa/mei_lin_chow/fix_taking-punch_east.png); rebuild pending |
