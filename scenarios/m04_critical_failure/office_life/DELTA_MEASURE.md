# DELTA Run M: position check of `vance_mug`

Branch `feat/m04-office-delta`, head 64e390aef7. Server :3870 (keyless, boot warning confirmed). Game 24503, seed `--unlock operations_office`, scenario loaded and room entered. Static check beforehand: 0 errors, 41 warnings.

## Verdict: FIX (criterion only, no scenario edit)

The mug cell misses the recipe's 4 px rule (5.66 to 5.70 px), but the rule cannot be met by any `position` or `useFrom`, and the mug works. Keep `position` (6.25, 4.94) and `useFrom` dx -1.484, dy 1.844 as built. Change the A1 criterion from "at most 4 px" to "at most 6 px" (the grid floor is 5.66).

## Numbers

- Vance `npcPos`: (159.97, 479.97) world px in `operations_office` (local (160, 224), room offset y 256). Matches spawn.
- `roomContents` lists `vance_mug` ("Vance's Mugs") at (200, 414). The needs world object (`world.getObject('vance_mug')`) is at (207.5, 421) (sprite centre).
- Field read: `window.npcNeedsSystem.world.approachCell(world.getObject('vance_mug'), { npcId: 'robert_vance' })` (the plain `approachCell('vance_mug', ...)` form throws a NaN error, it needs the object). Result (164, 484), read twice, same both times.
- Distance from Vance's centre: 5.66 px by spawn, 5.70 px live (dx 4, dy 4). Under HOME_EPS (12).
- Why not 4: the cell is snapped by `findNearestWalkableWorldCell` to the 8 px path grid (minX -2000, step 8), whose cell centres sit at 4 mod 8 on both axes. Vance's home (160, 480) is 0 mod 8. Every candidate cell is therefore at least (4, 4) away, 5.66 px. No corrected `position`/`useFrom` can get under 4 px.
- Unsnapped target (mug centre + useFrom x 32) is exactly (160, 480).
- At 5.7 px the needs code treats him as already at the cell (`dist <= HOME_EPS` in npc-needs.js, around line 3858), so he does not walk.

## Extra probe (not part of M, for the A1 decision)

`needs.set('robert_vance','thirst',5)`, sampled every 200 ms for 15 s: `goto_target`, then `using` (40 samples of 75), then `returning`, 8 mug entries in the needs log, max drift from home 0.06 px. The sip works from the home spot with no visible walk.

## Shot

`tmp/handover/missions/m04_office_delta/runM/shots/vance_mug_desk.png` (main checkout, 3x zoom). The mug cluster is on the floor in the clear strip in front of the right-hand desk, left of the grey chair. It does not overlap the monitor, the desk cup, the blotter or the memo (the two desk surfaces' items are all on the desk top), and it is about 100 world px from Vance's standing spot, clear of the cell the player uses to talk to him. Note it reads as a floor mug pile, not a desk mug.

## Result for the runs

Mug stays. A1 to T go ahead with the A1.1 and A1.2 drift limit read as 2 px of drift from (160, 224) as written (measured 0.06) and any "approach cell within 4 px" check relaxed to 6 px.
