batch complete. Open residuals: thomas_park falling-back-death NW f04-f06 face; thomas_park walk N belt marks (unchecked vs atlas); priya_raghavan NW cross-punch/falling/taking-punch faces; ruth_halloran taking-punch N unchecked vs atlas; david_torres NE taking-punch; agent_vector NE punches. Atlas rebuild pending for all keys with new overrides.

# Batch 6 report

Method: per-key montage of S/NE/N/NW rows from the qa sheets (scratch), looked at once.

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| agent_vector | taking-punch | north | all 6 | head turned, face visible | reroll --tries 2, --accept t02 | 2 | fixed (overrides installed; atlas NOT rebuilt) |
| agent_vector | cross-punch | north | all 6 | head turned, face visible | reroll --tries 2, --accept t01 | 2 | fixed (overrides installed; atlas NOT rebuilt) |
| agent_vector | taking-punch | NE | 1-5 | faces right/shows face | none | 0 | unfixed (template pattern, not tried) |
| agent_vector | falling-back-death | N f02-06, NW f02+ | | face to camera partly | none | 0 | unfixed, judged template pattern |
| agent_vector | cross-punch/lead-jab | NE, NW | | side-on faces | none | 0 | unfixed, judged template pattern |

Not looked at: sit sheet, E/W/SE/SW/S-side rows beyond S. Idle and walk rows (S, NE, N, NW) look OK; lanyard on front only.
Generations this session: 4.
Rerolls: tmp/pixellab/_qa/agent_vector/reroll/taking-punch_north/contact.png, .../cross-punch_north/contact.png.
Files changed: tools/pixellab_overrides/agent_vector/taking-punch/north, .../cross-punch/north; atlas NOT rebuilt: offline import refused, agent_vector.png has 24 hand-edited pose_drink_* frames not in overrides (drift). Needs a decision on `pixellab_drift_audit.py agent_vector --adopt`, then `import agent_vector --offline --force`. tools/pixellab_characters.json shows as modified in git status (not by a command of mine that I know of; check).
bernadette_lyons: no export cached, not checked.
Keys 3rd onward not checked: courier_hivis ... voltage (qa sheets generated; montages in session scratchpad only).

## Session 2

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| bernadette_lyons | taking-punch | north | all 6 | face visible on back row, white badge on back f01/f04/f05 | reroll --tries 2, --accept t02; then fix f01 --use frame:2 (t02 f01 kept a badge) | 2 | fixed, atlas rebuilt (offline import ok, drift clean) |
| bernadette_lyons | cross-punch | north | all 6 | head turned, face visible | reroll --tries 2, --accept t01 | 2 | fixed, atlas rebuilt |
| bernadette_lyons | falling-back-death | NE f01-f04 | | red collar/scarf patch visible on back-facing NE | none | 0 | unfixed, minor/template pattern |
| bernadette_lyons | cross-punch / lead-jab | NE, NW | | side-on faces | none | 0 | unfixed, template pattern |

bernadette_lyons: no export was cached; ran `import --force` (online), then qa. Idle, walk, lead-jab N OK. Sit sheet not looked at.
Before/after: tmp/pixellab/_qa/bernadette_lyons/reroll/taking-punch_north/contact.png, .../cross-punch_north/contact.png, .../fix_taking-punch_north.png. Post-rebuild qa_taking-punch.png checked: N row clean.
Overrides added: tools/pixellab_overrides/bernadette_lyons/taking-punch/north, .../cross-punch/north. Atlas public/break_escape/assets/characters/bernadette_lyons.png rebuilt. tools/pixellab_characters.json touched again by import (records bernadette_lyons id).
Gens session 2 so far: 4 (batch total 8).

courier_hivis: judged OK. Back rows (N/NE/NW) keep hair and vest back in all six sheets; only template twists (NE/NW punches side-on, SW taking-punch f02-03 turned). Box vanishing in punches is the template. No fix, 0 gens. Sit not looked at.

courier_hivis: judged OK (see above), 0 gens.

david_torres (qa sheets in tmp/pixellab/_qa/david_torres/, atlas untouched, no overrides added):
| david_torres | taking-punch | north-west | all 6 | side-profile with blue eye visible on a back-facing row | reroll --tries 2 twice (t01-t04), none accepted: all four turn front-on, with lanyard/red tie; current strip is the least bad | 4 | UNFIXED: next step is `fix ... --use ai` with prompt "seen from behind, three-quarter back view, grey hair back only, white shirt, no lanyard" then re-align |
| david_torres | taking-punch | north-east | f02-f05 | profile with face visible | not tried | 0 | unfixed (same pattern) |
| david_torres | falling-back-death | NE/NW f02+ | | face partly toward camera | not tried | 0 | unfixed, template pattern |
| david_torres | walk | west | f00,f02,f03,f04 | tool flags FACING; frames look like normal west profiles | none | 0 | judged OK |
| david_torres | lead-jab | west f00 | | tool FACING flag, profile | none | 0 | judged OK |
Idle, cross-punch, lead-jab rows otherwise OK. Reroll sheet: tmp/pixellab/_qa/david_torres/reroll/taking-punch_north-west/contact.png (4 takes unaccepted).
Rule change received: no import/drift audit any more (classifier blocks them); judge from before/after sheets, mark "rebuild pending".
bernadette_lyons status update: overrides installed and atlas rebuilt before the rule change, so no pending rebuild.
Gens session 2: 8. Batch total: 12.

## Session 3 (hard stop at 25 tool calls)

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| david_torres | taking-punch | north-west | all 6 | face/profile visible on back row, lanyard/tie in rerolls | fix --use ai, prompt "seen from behind, three-quarter back view... no lanyard, no tie, no badge" | 10 | fixed (back of head, no face; alignment close to original in before/after), rebuild pending |
| farah_qureshi | taking-punch | north-east | f02-f03 (and f00-01, f04-05 side-on) | face with blue eyes visible on NE | reroll --tries 2, --accept t01 | 2 | fixed (t01 back of head all 6), rebuild pending |
| farah_qureshi | falling-back-death | north | f02-f06 | face visible on back row; 4 rerolls (t01-t04, two earlier + two now) all still show face | fix 2,3,4,5,6 --use ai, prompt "seen from behind, falling backwards: back of head only (black hijab)... no face" | 2 reroll + 10 | fixed (faces gone, poses kept), rebuild pending |
| farah_qureshi | taking-punch | east | f00-f01 | small pink mark on face | none | 0 | unfixed, minor |
| farah_qureshi | falling-back-death | NE/NW f02-f03 | | face partly turned | none | 0 | unfixed, template pattern |

Idle, walk, cross-punch, lead-jab rows (S/NE/N/NW) for farah_qureshi look OK (hijab covers hair on back rows). Sit sheet not looked at.
Before/after: tmp/pixellab/_qa/david_torres/fix_taking-punch_north-west.png; tmp/pixellab/_qa/farah_qureshi/reroll/taking-punch_north-east/contact.png; .../reroll/falling-back-death_north/contact.png; .../fix_falling-back-death_north.png.
Overrides added: tools/pixellab_overrides/david_torres/taking-punch/north-west; tools/pixellab_overrides/farah_qureshi/taking-punch/north-east; tools/pixellab_overrides/farah_qureshi/falling-back-death/north. No imports run (rebuild pending for david_torres and farah_qureshi).
Gens session 3: 24 (david 10, farah 14). Batch total: 36.


## Session 4

align.py on Session 3 AI fixes (made before the align rule), shifts in px (dx dy):
- david_torres taking-punch north-west (feet): f0 -1 -1, f1 -6 -1, f2..f5 +2 +1.
- farah_qureshi falling-back-death north (sil, frames 2-6): f2 -9 -5, f3 -5 -3, f4 -1 -1, f5 -1 -7, f6 -2 0.
Both now aligned to the committed atlas frames. Rebuild still pending.

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| female_nurse2_v2 | cross-punch | north-west | all 6 | face with blue eyes visible on back row | reroll --tries 2, --accept t02 (back of head, ponytail kept) | 2 | fixed, rebuild pending. t02 has a necklace/chain line on the back in f01-f04 (minor, left) |
| female_nurse2_v2 | cross-punch | north | all 6 | face and sleeveless look on back row (f01-f04) | reroll --tries 2 (t01, t02 both side-on with necklace, not accepted), then fix 0-5 --use ai prompt "seen from behind, back view, throwing a punch: back of head only with black ponytail, plain navy scrub top, no necklace, no lanyard, no face"; align.py feet shifts 0 +2 on all six | 2 + 10 | fixed (back of head, ponytail, no face), rebuild pending |
| female_nurse2_v2 | falling-back-death | north-west | f00-f02 | face with blue eyes visible, no ponytail on back row | none yet | 0 | UNFIXED: next reroll --tries 2, then ai fix with sil align |
| female_nurse2_v2 | cross-punch | north-east | all | side-on face | none | 0 | unfixed, template pattern |

Idle, walk (N walk head looks ponytail-less, minor), taking-punch, lead-jab rows (S/NE/N/NW) judged OK. Sit not looked at.
Before/after: tmp/pixellab/_qa/female_nurse2_v2/reroll/cross-punch_north-west/contact.png; .../reroll/cross-punch_north/contact.png; .../fix_cross-punch_north.png.
Overrides added: tools/pixellab_overrides/female_nurse2_v2/cross-punch/north-west and /north. No imports run.
Gens session 4: 14. Batch total: 50.

## Session 5

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| female_nurse2_v2 | falling-back-death | north-west | f00-f02 | face with blue eyes, no ponytail on back row | reroll --tries 2 twice (t01-t04), --accept t03 (back of head all 7 frames; necklace line and no ponytail in t03, minor), align.py sil shifts (4 0)(2 2)(1 1)(1 3)(2 4)(-2 -3)(-2 2) | 4 | fixed, rebuild pending |
| fiona_hartley | falling-back-death | north | f01-f06 | red/orange belt and cyan patches on the back (colour drift) | reroll --tries 2, --accept t01 (tan belt, no cyan, poses kept), align.py sil | 2 | fixed, rebuild pending |
| fiona_hartley | cross-punch | north-east | f00-f05 | face with blue eye, lanyard stripes f04 on back-ish row | reroll --tries 2, --accept t02 (no eye, no lanyard; small badge at hip f00-f02, still side-on) | 2 | improved, rebuild pending; template side-on twist remains |
| fiona_hartley | lead-jab | north-west | f00-f02 | small red mark at neck | none | 0 | unfixed, minor |
| fiona_hartley | taking-punch NE, falling NE/NW | | | template twists | none | 0 | unfixed, template pattern |

female_nurse2_v2 sit sheet viewed: OK (ponytail, navy scrubs consistent). fiona_hartley idle, walk, taking-punch, sit rows judged OK.
Before/after: tmp/pixellab/_qa/female_nurse2_v2/reroll/falling-back-death_north-west/contact.png; tmp/pixellab/_qa/fiona_hartley/reroll/falling-back-death_north/contact.png; .../reroll/cross-punch_north-east/contact.png.
Overrides added: tools/pixellab_overrides/female_nurse2_v2/falling-back-death/north-west; tools/pixellab_overrides/fiona_hartley/falling-back-death/north and cross-punch/north-east. No imports run.
Gens session 5: 8. Batch total: 58.

## Session 6

Undo of Session 5 align on fiona_hartley falling-back-death north: re-ran `reroll fiona_hartley falling-back-death north --accept t01` (take still cached, 0 gens). Override frames are now the raw t01 take again, unshifted.

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| gwen_pritchard | cross-punch | north | f00-f04 | face with blue eyes visible on back row, badge | reroll --tries 2, --accept t01 (back of head, bun/ponytail, no badge) | 2 | fixed, rebuild pending |
| gwen_pritchard | falling-back-death | north | f00-f01 | lanyard on the back; f02-f06 face visible | reroll --tries 2, --accept t01 (f00-f01 clean back view, no lanyard; f02-f06 still face-forward falling, like the original) | 2 | improved, rebuild pending; f02-f06 faces unfixed (fall pattern; could try more takes or ai fix) |
| gwen_pritchard | walk | north | f00, f02 | lanyard/badge visible on back | none | 0 | unfixed, not tried (next: reroll walk north) |
| gwen_pritchard | taking-punch | north, NE, NW | | side-on / face visible (N f00-f01, f04 flagged FACING on walk? no: on cross-punch only) | none | 0 | taking-punch N looks back-facing, OK; NE/NW template twists unfixed |
| gwen_pritchard | falling-back-death | north-west | f00-f01 | badge visible on back | none | 0 | unfixed, minor |

Idle rows OK. Sit sheet not looked at.
Before/after: tmp/pixellab/_qa/gwen_pritchard/reroll/cross-punch_north/contact.png; .../reroll/falling-back-death_north/contact.png.
Overrides added: tools/pixellab_overrides/gwen_pritchard/cross-punch/north and falling-back-death/north. No imports run.
Gens session 6: 4. Batch total: 62.

## Session 7

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| gwen_pritchard | walk | north | f00-f05 | lanyard/badge on back f01-f02 | reroll --tries 2, --accept t02 (clean back, one ponytail frame f01, no badge; t01 had a lanyard) | 2 | fixed, rebuild pending |
| gwen_pritchard | falling-back-death | north | f02-f06 | face visible on back row; 4 takes total all face-forward | rerolls t01-t04 (2 this session, none better), then fix 2,3,4,5,6 --use ai prompt "seen from behind, falling backwards: back of head only with auburn hair, teal sweater back, grey trousers, no face, no lanyard, no badge"; align.py sil shifts (0 -1)(-5 0)(0 1)(-2 -9)(-2 -1) | 2 + 10 | fixed (faces gone, f05 shifted -9 px vertically to match the atlas), rebuild pending |
| helen_carver | taking-punch | north | f02-f05 FACING flagged | smooth grey head turned side-on with a red ear/cheek mark on a back row | reroll --tries 2 (t01 same turned head with red mark; t02 side-on with lanyard); neither accepted, current is least bad | 2 | UNFIXED: next 2 more takes, then ai fix "seen from behind, back of head only, grey bob, black suit, no lanyard, no red mark" + align feet |
| helen_carver | cross-punch | north | f04 | red-and-white lanyard on back; red mark at head f01-f03 | none | 0 | UNFIXED: fix f04 --use frame:3 (free) or reroll |
| helen_carver | cross-punch | north-west | f04 | blue badge/lanyard on back | none | 0 | UNFIXED: fix f04 --use frame:3 (free) |
| helen_carver | taking-punch | north-west | f00-f03 | white lanyard card on back (existing override from earlier fix) | none | 0 | UNFIXED, check |
| helen_carver | falling-back-death | north, NE | | N f02-f06 grey head with white collar/tie area, ambiguous; NE faces with red lips | none | 0 | unfixed, template pattern, not tried |

gwen_pritchard sit sheet viewed: OK (back-facing N and NE/NW consistent, ponytail, teal sweater). Gwen is now complete.
helen_carver: existing overrides (walk N/NW, breathing-idle N, taking-punch NW) from an earlier fix; walk and idle rows look OK; sit sheet and lead-jab/idle sheets not yet viewed this session.
Before/after: tmp/pixellab/_qa/gwen_pritchard/reroll/walk_north/contact.png; .../reroll/falling-back-death_north/contact.png; .../fix_falling-back-death_north.png; tmp/pixellab/_qa/helen_carver/reroll/taking-punch_north/contact.png.
Overrides added: tools/pixellab_overrides/gwen_pritchard/walk/north; updated gwen_pritchard/falling-back-death/north (f02-f06 now ai). No imports run.
Gens session 7: 16 (gwen 14, helen 2). Batch total: 78.

## Session 8

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| helen_carver | cross-punch | north | f04 | lanyard on back | fix 4 --use frame:3 | 0 | fixed, rebuild pending |
| helen_carver | cross-punch | north-west | f04 | badge/lanyard on back | fix 4 --use frame:3 | 0 | fixed, rebuild pending |
| helen_carver | taking-punch | north | all 6 | head turned side-on with red mark; 4 takes all side-on or lanyard | fix 0,1,2,3,4,5 --use ai prompt "seen from behind... grey bob, black suit, no lanyard, no badge, no face, no red marks"; align.py feet shifts (0 -1)(-1 -1)(1 0)(1 0)(-2 -4)(0 -3) | 2 + 10 | fixed (back of head, no marks), rebuild pending |
| helen_carver | falling-back-death N/NE | | | template pattern | none | 0 | unfixed, minor |

Checked `git ls-files` for these three strips: no committed overrides. Helen's lead-jab, idle and sit sheets not viewed. Before/after: tmp/pixellab/_qa/helen_carver/fix_cross-punch_north.png, fix_cross-punch_north-west.png, fix_taking-punch_north.png, reroll/taking-punch_north/contact.png.
Overrides added/updated: tools/pixellab_overrides/helen_carver/cross-punch/north, cross-punch/north-west, taking-punch/north. No imports run.
Gens session 8: 12 (reroll 2 + ai 10). Batch total: 90.

## Session 9

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| jesse_tran | taking-punch | north | f02-f03 | cheek/profile showing on back row | reroll --tries 2, --accept t01 (clean back of head, all 6) | 2 | fixed, rebuild pending |
| jesse_tran | cross-punch | north-east | f01-f05 | side-on with blue eye | none (committed overrides exist for cross-punch/north-east, east; not touched) | 0 | unfixed, template pattern |
| jesse_tran | falling-back-death | NW f02, NE | | slight twist | none (committed overrides on south, south-west only) | 0 | unfixed, minor |

Idle, walk, lead-jab, cross-punch N/NW, falling N, sit rows judged OK. All seven sheets viewed. Checked `git ls-files`: taking-punch/north had no committed overrides.
Before/after: tmp/pixellab/_qa/jesse_tran/reroll/taking-punch_north/contact.png.
Overrides added: tools/pixellab_overrides/jesse_tran/taking-punch/north. No imports run.
Gens session 9: 2. Batch total: 92.

Resume from key: kenji_arakawa (jesse_tran done). Next in batch-6.keys: lord, male_nerd_v2, margaret_sorensen, nightshade, operative_relay, priya_raghavan, ruth_halloran, sione_fonoti, thomas_park, voltage.

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| kenji_arakawa | breathing-idle | north-west | f00-f03 | blue patch on the sleeve (colour drift) | reroll --tries 2, --accept t02 (clean) | 2 | fixed, rebuild pending |
| kenji_arakawa | cross-punch | north-east | f03-f05 | face in profile with red marks on a back row | none | 0 | unfixed, template pattern |
| kenji_arakawa | falling-back-death | north-east | f02-f03 | face to camera | none | 0 | unfixed, template pattern |

Session 9 kenji_arakawa: all seven sheets viewed. Walk, lead-jab, taking-punch, sit, other idle rows OK. Committed overrides exist for idle N/S and taking-punch NW; not touched (idle NW had none).
Before/after: tmp/pixellab/_qa/kenji_arakawa/reroll/breathing-idle_north-west/contact.png.
Overrides added: tools/pixellab_overrides/kenji_arakawa/breathing-idle/north-west. No imports run.
Gens for kenji: 2. Session 9 total: 4. Batch total: 94.
Resume from key: lord (kenji_arakawa done). Session 9 stopped at about 11 tool calls by choice to keep context small; could have continued.

## Session 10

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| lord | cross-punch | north | f01-f03, f05 | face and lanyard on back row | reroll --tries 2, --accept t01 (back of head f00-f04), f05 (t01 still face) fix 5 --use frame:4 | 2 | fixed, rebuild pending |
| lord | lead-jab | north | f00-f02 | face with lanyard/hood on back row | reroll --tries 2, --accept t02 (clean back, all 3) | 2 | fixed, rebuild pending |
| lord | falling-back-death | north | f02-f06 | face visible on back row | reroll --tries 2, --accept t02 (hair covers face f02-f05, back of head f05-f06; t01 still faced) | 2 | improved, rebuild pending; f02-f04 still a bit ambiguous, no ai fix tried |
| lord | cross-punch | north-west | all 6 | face visible, side-on | reroll --tries 2 (t01 pink lips/side-on, t02 face-on); none accepted | 2 | unfixed, template pattern; next: ai fix "seen from behind..." + align feet |
| lord | falling-back-death | north-west | f00-f01 | FACING flag, front-on stance with lanyard | none | 0 | unfixed (next: reroll NW) |
| lord | taking-punch | north-west | all | face/side-on | none | 0 | unfixed, template pattern |
| lord | walk | north-west | f01-f03 | f01/f03 hair bun, f02 face and lanyard | none | 0 | unfixed (next: reroll walk NW; committed override only on walk/north) |

All seven sheets viewed. Idle, sit, taking-punch N, walk other rows OK. Checked git ls-files: only walk/north has committed overrides, untouched.
Before/after: tmp/pixellab/_qa/lord/reroll/cross-punch_north/contact.png, fix_cross-punch_north.png, reroll/lead-jab_north/contact.png, reroll/cross-punch_north-west/contact.png, reroll/falling-back-death_north/contact.png.
Overrides added: tools/pixellab_overrides/lord/cross-punch/north, lead-jab/north, falling-back-death/north. No imports run.
Gens session 10: 8. Batch total: 102.
Resume from key: lord (remaining: walk NW reroll, falling-back-death NW reroll, optional ai fix on cross-punch NW; then male_nerd_v2, margaret_sorensen, nightshade, operative_relay, priya_raghavan, ruth_halloran, sione_fonoti, thomas_park, voltage).

## Session 11

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| lord | walk | north-west | f01-f03 | face and lanyard on back row | reroll --tries 2, --accept t01 (clean back all 6; t02 had faces) | 2 | fixed, rebuild pending |
| lord | falling-back-death | north-west | f00-f01 | front-on stance | reroll --tries 2 (t01, t02 same front-on stance, no better) | 2 | unfixed, template pattern |
| male_nerd_v2 | falling-back-death | north | f02-f06 | face with glasses visible on back row | reroll --tries 2, --accept t01 (back of head, no glasses; poses kept) | 2 | fixed, rebuild pending |
| male_nerd_v2 | falling-back-death | north-west/north-east | f02-f05 | face partly visible | none | 0 | unfixed, template pattern |

lord cross-punch NW left unfixed (no ai fix; template side-on). male_nerd_v2: all seven sheets viewed; idle, walk, lead-jab, taking-punch, cross-punch N, sit OK. Committed overrides only on lead-jab/north-west (untouched).
Before/after: tmp/pixellab/_qa/lord/reroll/walk_north-west/contact.png, .../falling-back-death_north-west/contact.png; tmp/pixellab/_qa/male_nerd_v2/reroll/falling-back-death_north/contact.png.
Overrides added: tools/pixellab_overrides/lord/walk/north-west; male_nerd_v2/falling-back-death/north. No imports run.
Gens this session so far: 6. Batch total: 108.

| margaret_sorensen | falling-back-death | north-east | f00-f06 | red circle marks on the head | reroll --tries 2, --accept t01 (clean) | 2 | fixed, rebuild pending |
| margaret_sorensen | cross-punch | north | f01-f05 | red fingertips/hands | none | 0 | unfixed, minor |

margaret_sorensen: all seven sheets viewed; rest OK (back rows keep white hair, beige jacket; no committed overrides). Before/after: tmp/pixellab/_qa/margaret_sorensen/reroll/falling-back-death_north-east/contact.png. Override added: tools/pixellab_overrides/margaret_sorensen/falling-back-death/north-east. Gens: 2. Batch total: 110.
Session 11 total gens: 8 (lord 4, male_nerd_v2 2, margaret 2). Stopped at the tool-call limit before viewing nightshade.

## Session 12

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| nightshade | falling-back-death | north | f02-f06 | face/profile visible on back row (committed override) | reroll --tries 2, --accept t02 (back of head all 7; coat still shows green vest, template) | 2 | fixed, rebuild pending |
| nightshade | falling-back-death | north-west | f00-f01 | front-facing stance (committed override) | reroll --tries 2, --accept t01 (back-facing, white coat on back) | 2 | fixed, rebuild pending |
| nightshade | cross-punch | north-east | f04 | green vest patch (committed override) | reroll --tries 2, none accepted (equivalent) | 2 | judged minor, unfixed |

nightshade: all seven sheets viewed plus committed atlas crops (tmp/handover/anim-qa/work/ns_a.png, ns_b.png). Idle, sit, walk, lead-jab, taking-punch, cross-punch N/NW/W OK. Before/after: tmp/pixellab/_qa/nightshade/reroll/falling-back-death_north/contact.png, .../falling-back-death_north-west/contact.png, .../cross-punch_north-east/contact.png. Overrides replaced: nightshade/falling-back-death/north and north-west. No imports run. Gens: 6. Batch total: 116.

| operative_relay | lead-jab | north | f00-f02 | white card on hip/back | reroll --tries 2, --accept t01 (clean) | 2 | fixed, rebuild pending |
| operative_relay | lead-jab | north-west | f00-f02 | white badge square on back | reroll --tries 2, --accept t02 (clean) | 2 | fixed, rebuild pending |
| operative_relay | walk | north | f01 | white strip/badge on back | reroll --tries 2, --accept t01 (clean all 6) | 2 | fixed, rebuild pending |
| operative_relay | lead-jab | north-east | f00,f02 | white badge square on back in qa sheet | none (committed override exists; atlas not checked) | 0 | unchecked |
| operative_relay | falling-back-death | NE/NW/N f02+ | | face visible, NW f00-01 short hair (committed override) | none | 0 | unfixed, template pattern, not judged from atlas |
| operative_relay | taking-punch | north-west | all | yellow belt/strap | none | 0 | unfixed, minor |

operative_relay: viewed N/NE/NW rows of all six sheets by montage (tmp/handover/anim-qa/work/operative_relay_0.png, _1.png); sit and S/E/W rows not viewed. Before/after: tmp/pixellab/_qa/operative_relay/reroll/lead-jab_north/contact.png, lead-jab_north-west/contact.png, walk_north/contact.png. Overrides added: operative_relay/lead-jab/north, lead-jab/north-west, walk/north. No imports run. Gens session 12: 12 (nightshade 6, operative_relay 6). Batch total: 122.

## Session 13

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| operative_relay | lead-jab | north-east | f00,f02 | white badge square on back (confirmed in committed atlas crop work/or_ljne.png) | reroll --tries 2, --accept t01 (clean back; punch pose weaker/upright) | 2 | fixed, rebuild pending |
| operative_relay | breathing-idle / sit | east | f00-f03 | red armband patch on east row (rotation has none) | none | 0 | unfixed, minor |
| priya_raghavan | falling-back-death | north | f02-f06 | face visible on back row, tablet | reroll --tries 2, --accept t01 (back of head f03-f06; f00-f02 side-ish) | 2 | fixed, rebuild pending |
| priya_raghavan | cross-punch | north | all 6 | face with eyes visible, in committed atlas too (work/pr_cpn.png) | reroll --tries 2 (t03, t04 from earlier were also present), --accept t03 (back of head, ponytail, slightly side) | 2 | fixed, rebuild pending |
| priya_raghavan | cross-punch | north-west | f00,f01,f05 | face and lanyard on back row | none | 0 | unfixed (out of tool calls) |
| priya_raghavan | falling-back-death | north-west | f02-f04 | face visible | none | 0 | unfixed |
| priya_raghavan | taking-punch | north-west | f02-f03 | face visible | none | 0 | unfixed |
| priya_raghavan | walk | north-east | f01 | badge on back | none | 0 | unfixed, minor |

operative_relay: sit and breathing-idle viewed; both OK (west sit flagged FACING but is a profile). Rows S/E/W otherwise OK, finished.
priya_raghavan: all seven sheets viewed. Idle, sit, lead-jab, walk N OK (taking-punch N white collar minor). Before/after: tmp/pixellab/_qa/priya_raghavan/reroll/falling-back-death_north/contact.png, .../cross-punch_north/contact.png; operative_relay: tmp/pixellab/_qa/operative_relay/reroll/lead-jab_north-east/contact.png.
Overrides added: operative_relay/lead-jab/north-east (replaced), priya_raghavan/falling-back-death/north, priya_raghavan/cross-punch/north (replaced). No imports run.
Gens session 13: 6. Batch total: 128.

## Session 14

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| priya_raghavan | walk | north-east | f01 | badge on back | fix 1 --use frame:2 (no committed overrides on walk) | 0 | fixed, rebuild pending |
| ruth_halloran | cross-punch | north | f00-f05 | head turned, face with glasses visible on back row | reroll --tries 2, --accept t02 (back of head, bun, all 6; t01 still face plus white blob) | 2 | fixed, rebuild pending |
| ruth_halloran | cross-punch | north-west | f00-f04 | jacket reads dark blue/teal vs black rotation | reroll --tries 2, none accepted (both takes face-on with lanyard); current kept | 2 | unfixed, minor |
| ruth_halloran | falling-back-death | north | f02-f06 | face visible | none | 0 | unfixed, template pattern |
| ruth_halloran | taking-punch | north | f02-f05 | profile with glasses; qa sheet shows cached export, committed override on taking-punch/north not judged from atlas | none | 0 | unchecked against committed atlas, residual |
| ruth_halloran | breathing-idle f01 N, walk f01 N | north | | lanyard on back in qa sheet | none: committed override frames viewed (work/ruth_ov.png), clean back | 0 | judged OK |
| ruth_halloran | cross-punch | north-east | f03 | white stripe at front | none | 0 | unfixed, minor |

Ruth: all seven sheets viewed (sit OK). Before/after: tmp/pixellab/_qa/ruth_halloran/reroll/cross-punch_north/contact.png, .../cross-punch_north-west/contact.png. Override added: ruth_halloran/cross-punch/north; priya_raghavan/walk/north-east.
sione_fonoti: all seven sheets viewed (montages work/sione_fonoti_a,b,c.png plus sit). Back rows keep bun and black polo; no faces or badges on back rows. Walk N shirt lighter grey (shading only), taking-punch NE side-on, falling N/NW top-down view: template, judged OK, 0 gens. Committed overrides on cross-punch, falling-back-death untouched.

Residuals for the orchestrator's end sweep (priya_raghavan): cross-punch NW f00/f01/f05 face and lanyard; falling-back-death NW f02-f04 face; taking-punch NW f02-f03 face. Not attempted (rerolls reserved).
thomas_park, voltage: qa generated, sheets NOT yet viewed. No imports run.
Gens session 14: 4 (batch total 132... see Resume line: ~18 left).

## Session 15

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| thomas_park | falling-back-death | north | f02-f06 | face visible on back row | reroll --tries 2 twice (t01-t04), --accept t04 (back of head f00-f04; f05-f06 still partly face-side) | 4 | fixed mostly, rebuild pending |
| thomas_park | falling-back-death | north-west | f04-f06 | blue-eyed face visible on back row | none (rerolls not attempted, out of tool calls) | 0 | residual: reroll NW |
| thomas_park | walk | north | f01-f05 | yellow marks at belt (rotation has plain belt); f04 head near-black | none: walk/north has committed overrides, not judged from the committed atlas | 0 | residual, unchecked against atlas |
| thomas_park | cross-punch, taking-punch | NE/NW | | side-on faces; taking-punch SE f02 flagged FACING (leaning profile) | none, template pattern; both have committed overrides, not judged from atlas | 0 | residual minor |

thomas_park: all seven sheets viewed (sit OK). Before/after: tmp/pixellab/_qa/thomas_park/reroll/falling-back-death_north/contact.png. Override added: tools/pixellab_overrides/thomas_park/falling-back-death/north. No imports run.
voltage: all seven sheets viewed (sit OK). Back rows keep dark hair and olive jacket with no faces, badges or colour drift; falling N/NW lean top-down (template). Committed overrides on cross-punch, falling-back-death, taking-punch not judged from atlas; qa sheet looks clean. taking-punch SE f05 FACING flag is a normal front-facing guard pose. Judged OK, 0 gens.
Gens session 15: 4 (batch total 136, about 14 left).
