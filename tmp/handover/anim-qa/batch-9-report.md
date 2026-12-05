batch complete. Open residuals: mei_lin_chow open-coat drift in cross-punch SE/E, lead-jab W, taking-punch SE/E/W, falling-back-death NW (minor, unrerolled); NE falling coat light grey; noor_haddad cross-punch N f01-f04 head side-turn (minor), lead-jab NE f00-f01 profile (minor). All overrides rebuild pending.

# Batch 9 report

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| male_security_guard_v2 | lead-jab | south | f00 | back of head | fix ... lead-jab south 0 --use frame:1 | 0 | fixed (rebuild pending) |
| male_security_guard_v2 | cross-punch | north-west | f00-f04 | facing camera, face + tie | reroll --tries 2, --accept t01 (back-facing, clean) | 2 | fixed (rebuild pending) |
| male_security_guard_v2 | taking-punch | north-west | f02-f04 | facing camera, chest badge | reroll --tries 2, --accept t02 (t01 had tie on back) | 2 | fixed (rebuild pending) |

Before/after: tmp/pixellab/_qa/male_security_guard_v2/fix_lead-jab_south.png, reroll/cross-punch_north-west/contact.png, reroll/taking-punch_north-west/contact.png.
Judged OK: breathing-idle, walk, falling-back-death, sit (all 8 dirs). cross-punch SW f05 flagged FACING but reads as SW-turned, minor, left.
No committed overrides existed for this key beforehand.

## mei_lin_chow (in progress)
No qa_sit sheet exists (sit is override-only, 8 committed overrides, not viewable via qa). Committed overrides exist for cross-punch/north, taking-punch/south, sit/*: left alone.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| mei_lin_chow | falling-back-death | north-east | f02-f06 | face visible on back row | 4 takes tried (second batch interrupted by timeout, t03/t04 unseen); --accept t01 (hair covers face f02/f04, face still partly visible f03/f05; t02 had red-faced light coat) | ~4 | partly fixed (rebuild pending) |
Unfixed (minor/pervasive): coat appears open with black trousers and white belt in several side/SE/W strips (cross-punch SE/E, lead-jab W, taking-punch SE/E/W, falling-back-death W/NW) vs closed grey coat in rotation; N falling f00-f01 and cross-punch NE coat lighter grey. Not rerolled: widespread, template-driven; candidates for next session if budget allows (falling-back-death west, taking-punch east).
Other sheets viewed, OK: breathing-idle, walk (small hue tint on NW boots in cross-punch, minor).
Before/after: tmp/pixellab/_qa/mei_lin_chow/reroll/falling-back-death_north-east/contact.png

## Session 3 (resume)
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| noor_haddad | lead-jab | north | f00-f02 | face/red side-of-face on back row (f00 flagged FACING) | reroll --tries 2, --accept t02 (back-facing; faint pink on hairpin) | 2 | fixed (rebuild pending) |
| mei_lin_chow | falling-back-death | north-east | f02-f06 | face visible on f03/f05 | reroll --tries 2 (t04, t05), --accept t05 (hat toward camera, no face; coat lighter grey) | 2 | fixed (rebuild pending) |
| mei_lin_chow | falling-back-death | west | f00-f06 | open light coat, black trousers, red mouth | reroll --tries 1, --accept t01 (closed grey coat) | 1 | fixed (rebuild pending) |
noor_haddad other sheets viewed (breathing-idle, cross-punch, falling, taking-punch, walk, sit): OK. Committed overrides on breathing-idle SE/SW, cross-punch NE, falling N/NE left alone. No lanyard issue.
Before/after: tmp/pixellab/_qa/noor_haddad/reroll/lead-jab_north/contact.png; tmp/pixellab/_qa/mei_lin_chow/reroll/falling-back-death_north-east/contact.png and falling-back-death_west/contact.png.
Session 3 gens: 5 (roughly; 4 tries + 1). Files changed: new overrides in tools/pixellab_overrides/noor_haddad/lead-jab/north and mei_lin_chow/falling-back-death/{north-east,west}. No atlases rebuilt, characters.json untouched by me.
