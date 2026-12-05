batch complete (see orchestrator note at end). batch complete. Open residuals: zainab cross-punch NW reroll takes pending accept (task by97humhf); the_architect taking-punch SW and NW floating panels (AI fix), cross-punch NW/NE blue eyes on back rows; zainab minor patches

# Batch 4 report (session 1)

Resume from key: elena_rodriguez (keys before it done; cliffe_schreuders atlas rebuild blocked by drift, see Session 2).

Method note: reviewed with cropped montages (S,SE,NE,N,NW,SW rows; E/W dropped) in the scratchpad, not the raw sheets.

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| agent_hax | all | all | - | trousers hue varies (navy vs dark purple) between animations; N idle coat lighter | none | 0 | judged OK (minor) |
| anjali_rao | cross-punch | north | 1-6 | face/glasses visible from behind | reroll --tries 2, --accept t01 (clean back view) | 2 | fixed (sheet: tmp/pixellab/_qa/anjali_rao/reroll/cross-punch_north/contact.png), rebuild pending (pose cache) |
| anjali_rao | taking-punch | north | 1-6 | white T-shirt back instead of yellow jacket | reroll --tries 2, --accept t01 | 2 | fixed, rebuild pending (pose cache); NE/NW faces on taking-punch left alone (known template pattern) |
| anjali_rao | walk | north | 0-5 | braid missing, navy trouser leg on some frames | reroll --tries 2, --accept t02 (grey legs, braid on some frames) | 2 | fixed trousers; braid only partly back, rebuild pending (pose cache) |
| cliffe_schreuders | cross-punch | north | 1-6 | face visible, blue shirt back | see Session 2 | 2 | fixed (partly) |
| cliffe_schreuders | falling-back-death | north | 1-6 | face visible, bright blue shirt | see Session 2 | 2 | fixed |

Generations used this session: 6

anjali_rao: `import --offline --force` refused with drift 'pose_drink_* ... not saved as overrides'. Per coordinator rule: not adopted, not ignored. Key marked REBUILD PENDING (pose cache). Overrides for cross-punch/north, taking-punch/north, walk/north are saved. After rebuild, re-run qa anjali_rao and check those three N rows.
Files changed: tools/pixellab_overrides/anjali_rao/{cross-punch,taking-punch,walk}/north (new); no atlas rebuilt.
tools/pixellab_characters.json unchanged.

## Session 2

- cliffe_schreuders cross-punch/north: `reroll --tries 2`, `--accept t04` (jacket-only back, no bright blue shirt; frames 0-4 still show a glasses profile, frame 5 clean back view; no take was fully back-facing, t01-t03 all had face or blue shirt). Sheet: tmp/pixellab/_qa/cliffe_schreuders/reroll/cross-punch_north/contact.png. 2 gens.
- cliffe_schreuders falling-back-death/north: `reroll --tries 2`, `--accept t02` (frames 0-1 now clean back view, brown jacket not blue; later frames face camera, natural for a fall). Sheet: tmp/pixellab/_qa/cliffe_schreuders/reroll/falling-back-death_north/contact.png. 2 gens.
- cliffe_schreuders `import --offline --force` REFUSED: real drift, 237 frames "edited by hand and not saved as overrides" (breathing-idle, walk_* across all directions, not just pose_*). Not adopted, not ignored. Overrides for the two N strips are saved; atlas not rebuilt. Needs orchestrator decision (likely atlas differs from cached export; drift_audit lists every walk frame).
- darren_price: judged OK. Viewed cross-punch, falling-back-death, walk, taking-punch, lead-jab, breathing-idle. Only flags: cross-punch NE f01 and N f05 show slight profile turn (known template pattern, left alone). No colour drift, no lanyard issues.
- Generations this session: 4 (running total 10).
- Files changed: tools/pixellab_overrides/cliffe_schreuders/{cross-punch,falling-back-death}/north (new). No atlas rebuilt. tools/pixellab_characters.json unchanged.

## Session 3

- elena_rodriguez breathing-idle/north f00-f02: dark badge on back (f03 clean). `fix ... --use frame:3` x3 (free). Sheet: tmp/pixellab/_qa/elena_rodriguez/fix_breathing-idle_north.png. `import --offline --force` was DENIED by the permission classifier (not worked around): REBUILD PENDING. Other sheets judged OK (cross-punch/taking-punch show glasses on SE and slight N turns, minor, left alone).
- female_hacker_hood_v2 falling-back-death/north: face visible f01-f06. reroll --tries 2, accepted t01 (back view f00-f01, less face later). Sheet: tmp/pixellab/_qa/female_hacker_hood_v2/reroll/falling-back-death_north/contact.png. 2 gens.
- female_hacker_hood_v2 lead-jab/north-west: I mis-targeted it (the faces were on taking-punch). Rerolled 2 takes, kept current (already clean). 2 gens wasted.
- female_hacker_hood_v2 taking-punch/north-west f02-f04: face visible. reroll --tries 2, accepted t02 (all back-facing). Sheet: tmp/pixellab/_qa/female_hacker_hood_v2/reroll/taking-punch_north-west/contact.png. 2 gens.
- Unfixed (female_hacker_hood_v2): taking-punch NE f02-f03 face visible; cross-punch fine; walk/idle fine. Not imported (not attempted): rebuild pending.
- Generations this session: 6 (running total 16).
- Files changed: tools/pixellab_overrides/elena_rodriguez/breathing-idle/north (new), tools/pixellab_overrides/female_hacker_hood_v2/{falling-back-death/north,taking-punch/north-west} (new). No atlases rebuilt. tools/pixellab_characters.json unchanged.

## Session 4

- female_hacker_hood_v2 taking-punch/north-east f02-f03 (face): reroll --tries 2, t01 still had a face on f02-f03, t02 all back-facing (poses more upright, still reads as a punch). `--accept t02`. Sheet: tmp/pixellab/_qa/female_hacker_hood_v2/reroll/taking-punch_north-east/contact.png. 2 gens. Rebuild pending. Overrides: tools/pixellab_overrides/female_hacker_hood_v2/taking-punch/north-east (new).
- female_telecom_v2 cross-punch/north-east f00-f04: pink eye visible in profile. reroll --tries 2, t01 accepted (no eye, back-facing; vest slightly yellower on f04-f05, minor). Sheet: tmp/pixellab/_qa/female_telecom_v2/reroll/cross-punch_north-east/contact.png. 2 gens. Rebuild pending.
- female_telecom_v2 still unfixed, seen on qa sheets: taking-punch NE f00,f01,f04,f05 (face); falling-back-death NE f02-f06 (face, partly natural for a fall); taking-punch W vest yellower than rotation; cross-punch W / taking-punch E dark navy trouser leg (minor). Other animations (walk, idle, lead-jab, sit) not yet viewed this session.
- Generations this session: 4 (total 20). Files changed: tools/pixellab_overrides/female_hacker_hood_v2/taking-punch/north-east, tools/pixellab_overrides/female_telecom_v2/cross-punch/north-east (new). No atlases rebuilt. characters.json unchanged.

## Session 5

- female_telecom_v2 taking-punch/north-east: reroll --tries 2. Current and t02 had a face/neck item on f02-f03; t01 back-facing, kept. `--accept t01`. Sheet: tmp/pixellab/_qa/female_telecom_v2/reroll/taking-punch_north-east/contact.png. 2 gens. Fixed, rebuild pending.
- female_telecom_v2 falling-back-death/north-east: reroll --tries 2. Faces remain on later frames (natural for a fall); t01 keeps the ponytail and is less face-on than current/t02. `--accept t01`. Sheet: tmp/pixellab/_qa/female_telecom_v2/reroll/falling-back-death_north-east/contact.png. 2 gens. Improved, rebuild pending.
- Not done: taking-punch W vest yellow, north f01 ponytail (minor). walk/idle/lead-jab/sit not viewed.
- Generations this session: 4 (total 24). Files changed: overrides female_telecom_v2/{taking-punch,falling-back-death}/north-east (new). No atlases rebuilt. characters.json unchanged.

## Session 6

- female_telecom_v2 breathing-idle/north f01-f03: ponytail missing. `fix ... --use frame:0` x3 (free). Sheet: tmp/pixellab/_qa/female_telecom_v2/fix_breathing-idle_north.png. Fixed, rebuild pending.
- female_telecom_v2 walk/west: navy trouser leg f01-f05, brown torso f05. reroll --tries 2, `--accept t02` (mostly jeans; f02/f04 rear leg still a little dark). Sheet: .../reroll/walk_west/contact.png. 2 gens.
- female_telecom_v2 walk/south f02,f04,f05: navy leg. reroll --tries 2, `--accept t01` (clean jeans). Sheet: .../reroll/walk_south/contact.png. 2 gens.
- female_telecom_v2 walk/north: navy leg f01-f04. reroll --tries 2, `--accept t01` (less navy, f01 still slightly dark). Sheet: .../reroll/walk_north/contact.png. 2 gens.
- female_telecom_v2 lead-jab and sit viewed: OK (SE f00 small red mark, minor). All sheets now viewed. Key done, rebuild pending.
- Generations this session so far: 6 (total 30).
- Session 6 total: 6 gens (total 30). Overrides added: female_telecom_v2/{walk/west,walk/south,walk/north,breathing-idle/north}. No atlases rebuilt. characters.json unchanged.
- graham_reeves: viewed walk, cross-punch, taking-punch, falling-back-death, lead-jab, breathing-idle (sit sheet not viewed). Defects found, not yet fixed (hit call limit):
  1. lead-jab/north-east f00-f02: red tie visible on a back-facing row (clear; try reroll --tries 2).
  2. taking-punch/north-east f02-f03 face turned to camera, f05 flagged FACING by the tool (clear; reroll).
  3. walk/south-west f01-f04: dark navy trouser leg on left (hue drift; reroll).
  4. Minor: cross-punch NE f04 red-edged hands, cross-punch N f04 head turn, falling-back-death mostly natural. Breathing-idle clean.

## Session 7

- graham_reeves lead-jab/north-east f00-f02 (red tie on back-facing row): reroll --tries 2, `--accept t01` (clean back view, no tie). Sheet: tmp/pixellab/_qa/graham_reeves/reroll/lead-jab_north-east/contact.png. 2 gens. Fixed.
- graham_reeves taking-punch/north-east f02-f05 (face): reroll --tries 2, `--accept t01` (t02 had a brown jacket hue drift; t01 back-facing, f05 a slight turn, minor). Sheet: .../reroll/taking-punch_north-east/contact.png. 2 gens. Fixed.
- graham_reeves walk/south-west f01-f04 (navy leg): reroll --tries 2, `--accept t01` (clean grey trousers). Sheet: .../reroll/walk_south-west/contact.png. 2 gens. Fixed.
- Not done: sit sheet not viewed; minor items (cross-punch NE f04 hands, N f04 head turn) left alone. Key done, rebuild pending.
- Session 7: 6 gens (total 36). Overrides added: graham_reeves/{lead-jab/north-east,taking-punch/north-east,walk/south-west}. No atlases rebuilt, no imports run. tools/pixellab_characters.json shows modified in git status but not by me.
- harjit_singh: viewed walk, cross-punch, taking-punch, falling-back-death, lead-jab, breathing-idle (all six qa sheets; earlier fix_* sheets show prior fixes already applied). Judged OK. Minor only: taking-punch NE/NW f02 head turned to profile with beard visible (known template pattern), falling-back-death N f01/f03 small orange hand pixels at the head, walk W f01-f05 slightly bluer sleeve. 0 gens, no changes.

## Session 8

- irina_volkova: viewed all 7 sheets. Defects were all N/NE faces on punches; walk/idle/fall/sit OK (walk NW/NE FACING flags are side-profile template, left alone).
  - cross-punch/north f01-f05: face, glasses, red earpiece. reroll --tries 2, `--accept t02` (all back-facing). Sheet: tmp/pixellab/_qa/irina_volkova/reroll/cross-punch_north/contact.png. 2 gens. Fixed.
  - taking-punch/north f01-f05: green earpiece/face edge. reroll --tries 2, `--accept t01` (clean, back-facing). Sheet: .../reroll/taking-punch_north/contact.png. 2 gens. Fixed.
  - cross-punch/north-east f01-f03: blue eye in profile. 4 takes (escalated once); every take keeps a faint profile eye. `--accept t04` (least face). Sheet: .../reroll/cross-punch_north-east/contact.png. 4 gens. Improved.
  - taking-punch/north-east f01-f02: eye visible. reroll --tries 2, `--accept t02` (back-facing; f02-f03 head is hair-light, no eye). Sheet: .../reroll/taking-punch_north-east/contact.png. 2 gens. Fixed.
  - lead-jab/north f00-f02: glasses on back row. reroll --tries 2, `--accept t02` (mostly back; faint glasses edge on f00/f02, t01 had a purple eye). Sheet: .../reroll/lead-jab_north/contact.png. 2 gens. Improved.
  - Unfixed minor: lead-jab SW orange belt pixels f00-f02 (colour drift, small); lead-jab S red mark on tie f01-f02; breathing-idle NE FACING flags (side-profile, same as rotation).
- Session 8: 12 gens (total 48). Rebuild pending. Overrides added: irina_volkova/{cross-punch/north,taking-punch/north,cross-punch/north-east,taking-punch/north-east,lead-jab/north}. No imports run. characters.json not touched by me.

## Session 9

- junior_analyst: viewed all 7 sheets (walk, cross-punch, taking-punch, falling-back-death, lead-jab, breathing-idle, sit).
  - lead-jab/north-west f00-f02: lanyard and badge on the back. reroll --tries 2, `--accept t02` (all back-facing, no lanyard). Sheet: tmp/pixellab/_qa/junior_analyst/reroll/lead-jab_north-west/contact.png. 2 gens. Fixed.
  - taking-punch/north-east f01-f05: face and eye in profile. reroll --tries 2, `--accept t01` (no eye; t02 had an orange hair bobble and eye). Sheet: .../reroll/taking-punch_north-east/contact.png. 2 gens. Fixed.
  - taking-punch/south f01-f05: grey trousers (colour drift). reroll --tries 2, `--accept t01` (black trousers, one cup, f02-f03 turn away a little). Sheet: .../reroll/taking-punch_south/contact.png. 2 gens. Fixed.
  - taking-punch/west f01-f05: navy rear trouser leg. First run timed out in the tool wrapper and was relaunched, so up to 4 takes were generated (t01-t03 on the sheet). `--accept t01` (black trousers, clean). Sheet: .../reroll/taking-punch_west/contact.png. About 4 gens.
  - Unfixed minor: cross-punch N f01-f05 partial face/red cup and NE f03-f05 blue eye in profile (known template pattern); falling-back-death N/NW later frames face camera (natural for a fall); walk N f01-f05 gold collar mark; cross-punch SW f05 orange mouth pixels; taking-punch SE f05 FACING flag (side turn, minor). Breathing-idle and sit OK.
- Session 9: about 10 gens (total about 58). Rebuild pending. Overrides added: junior_analyst/{lead-jab/north-west,taking-punch/north-east,taking-punch/south,taking-punch/west}. No imports run. characters.json not touched by me.

## Session 10

- lerato_dlamini: viewed all 7 sheets.
  - breathing-idle/north f01 (front-looking collar/badge): this strip already has a committed override (frame_001), so the qa sheet was stale. My `fix --use frame:0` re-did finished work; reverted with `git checkout` on that file. Left alone, 0 gens.
  - cross-punch/north-east f04-f05: white torso on a back-facing row. No committed overrides. reroll --tries 2, `--accept t01` (jacket-coloured throughout, clean). Sheet: tmp/pixellab/_qa/lerato_dlamini/reroll/cross-punch_north-east/contact.png. 2 gens. Fixed, rebuild pending.
  - Unfixed minor: cross-punch NW f04-f05 white torso (strip has committed overrides, not re-judged from atlas), taking-punch SE f05 FACING (side turn), falling-back-death SW f00-f01 FACING (side profile), taking-punch N hair mass, walk/idle/sit OK.
- Session 10: 2 gens (total about 60). Overrides added: lerato_dlamini/cross-punch/north-east. No imports. characters.json not touched by me.

## Session 11

- male_hacker_hood_down_v2: viewed all 7 sheets. Judged OK, 0 gens. Minor only: falling-back-death N f02-f06 and NW f02-f03 face camera (natural for a fall), cross-punch N f01-f03 faint dark-red patches on the jacket back, walk/idle/sit/lead-jab/taking-punch clean. Strips lead-jab/NW and taking-punch/NW have committed overrides and look clean.
- male_telecom_v2: viewed all 7 sheets. cross-punch/north-east f01-f05: face and blue eye on a back-facing row (no committed overrides). reroll --tries 2; t01 had white circle artefacts, `--accept t02` (clean, back-facing). Sheet: tmp/pixellab/_qa/male_telecom_v2/reroll/cross-punch_north-east/contact.png. 2 gens. Fixed, rebuild pending. Unfixed minor: falling-back-death W trousers brighter blue than rotation (f00-f06), taking-punch NE/NW f02-f03 head turns (fall-like template), falling-back-death SW f02-f03 front of torso on SW row. Walk, idle, lead-jab, sit OK. Overrides added: male_telecom_v2/cross-punch/north-east.
- Session 11 total: 2 gens (total about 62). No imports. characters.json not touched by me.

## Session 12

- ngozi_adeyemi: viewed all 6 qa sheets (walk, cross-punch, taking-punch, falling-back-death, lead-jab, breathing-idle). No committed overrides on the strips fixed.
  - taking-punch/south f02-f03: back of head on a front row (tool FACING flag) and a pistol in the hand. reroll --tries 2, `--accept t01` (no pistol, side-turned on f02-f03, less back). Sheet: tmp/pixellab/_qa/ngozi_adeyemi/reroll/taking-punch_south/contact.png. 2 gens. Fixed.
  - taking-punch/north-east f02-f03: face and ponytail to camera. reroll --tries 2, `--accept t01` (mostly back/side). Sheet: .../reroll/taking-punch_north-east/contact.png. 2 gens. Fixed.
  - cross-punch/north-west f00-f04: face with purple eye on a back row. reroll --tries 2, `--accept t01` (back-facing f00-f04; f05 faces camera, natural end of punch). Sheet: .../reroll/cross-punch_north-west/contact.png. 2 gens. Fixed.
  - cross-punch/south: blue-grey trousers and white shoes vs black rotation. reroll --tries 2, `--accept t01` (greyer, black shoes). Sheet: .../reroll/cross-punch_south/contact.png. 2 gens. Improved.
  - Unfixed minor: cross-punch SW f05 FACING (side turn), falling-back-death N yellow collar marks and NW yellow buckle (NW has committed overrides), breathing-idle N gold collar marks f01-f03 (strip has committed overrides). Walk and lead-jab OK.
- Session 12: 8 gens (total about 70). Rebuild pending. Overrides added: ngozi_adeyemi/{taking-punch/south,taking-punch/north-east,cross-punch/north-west,cross-punch/south}. No imports. characters.json not touched by me.

## Session 13

- oleg_illiashenko: viewed all 7 sheets. Committed overrides exist on breathing-idle/NE, cross-punch/N+NW, falling-back-death/S, lead-jab/N+NW, taking-punch/NW (left alone).
  - taking-punch/north-east f01-f05: red tie and face/glasses on a back-facing row (no committed overrides). reroll --tries 2 twice (4 takes); t01-t03 all kept the tie and profile face. `--accept t04` (no tie, no face, back-facing; small yellow belt marks f00,f03-f05, minor). Sheet: tmp/pixellab/_qa/oleg_illiashenko/reroll/taking-punch_north-east/contact.png. 4 gens. Fixed.
  - cross-punch/north-east f01-f05: profile eye, f04 red tie. reroll --tries 2; both takes had the same tie on f04 and profile faces, current is as clean, so kept current. 2 gens, unfixed (minor). Sheet: .../reroll/cross-punch_north-east/contact.png.
  - Unfixed minor: walk E f00-f03 FACING flags (side-profile, same as rotation), falling-back-death NE/N f02-f04 face (natural for a fall), taking-punch NW f01-f03 red tie visible (strip has committed overrides, not re-judged from atlas). Walk, idle, lead-jab, sit OK.
- Session 13: 6 gens (total about 76). Rebuild pending. Overrides added: oleg_illiashenko/taking-punch/north-east. No imports. characters.json not touched by me.

## Session 14

- pierce: viewed all 7 sheets; checked cross-punch/falling-back-death NW against the committed atlas (committed overrides there still showed face and teal, so redone).
  - cross-punch/north-west f00-f05: face and blue eyes on a back row. reroll --tries 2, `--accept t01` (back-facing, tiny teal collar). Sheet: tmp/pixellab/_qa/pierce/reroll/cross-punch_north-west/contact.png. 2 gens. Fixed.
  - falling-back-death/north-west: bright teal shirt on all frames. reroll --tries 2, `--accept t02` (dark shirt, teal belt line only). Sheet: .../reroll/falling-back-death_north-west/contact.png. 2 gens. Fixed.
  - cross-punch/north-east f03-f04: teal shirt on back row. reroll --tries 2, `--accept t01` (f03 clean, f04 still teal), then `fix --use frame:3` on f04 (free). Sheets: .../reroll/cross-punch_north-east/contact.png, .../fix_cross-punch_north-east.png. 2 gens. Fixed.
  - falling-back-death/north-east: teal shirt f02-f06. reroll --tries 2; all takes teal (face-up fall shows the shirt, natural), kept current. 2 gens, unfixed (minor).
  - falling-back-death/south-west f00-f06: navy jacket (hue drift). reroll --tries 2, `--accept t01` (black jacket, grey trousers). Sheet: .../reroll/falling-back-death_south-west/contact.png. 2 gens. Fixed.
  - Unfixed minor: taking-punch S f00-f03 navy shoes and f01 navy trouser pixels; falling-back-death W teal shirt (face-up fall) and E blue jeans f00-f03 (strip has committed overrides, not re-judged); taking-punch NE f01-f02 teal collar; walk N f01-f05 dark navy leg and orange marks on trousers (strip has no committed N override; minor, not attempted); cross-punch SE/SW fine.
- Session 14: 10 gens (total about 86). Rebuild pending. Overrides changed: pierce/{cross-punch/north-west,falling-back-death/north-west,cross-punch/north-east,falling-back-death/south-west}. No imports. characters.json not touched by me.

## Session 15

- robert_vance: viewed all 7 sheets. Committed overrides exist on breathing-idle N+S, cross-punch NW, falling-back-death NW+SW, lead-jab NW, taking-punch NW+S, walk N+S (left alone). Strips fixed had none.
  - taking-punch/north f01-f04: dark navy jacket back on f01/f03, badge. reroll --tries 2, `--accept t01` (consistent jacket, back-facing, no badge). Sheet: tmp/pixellab/_qa/robert_vance/reroll/taking-punch_north/contact.png. 2 gens. Fixed.
  - cross-punch/south f00-f05: navy trousers vs black rotation. reroll --tries 2, `--accept t01` (black trousers, glasses/lanyard intact). Sheet: .../reroll/cross-punch_south/contact.png. 2 gens. Fixed.
  - cross-punch/west f01-f05: navy rear trouser leg. reroll --tries 2, `--accept t02` (grey; t01 was navy throughout). Sheet: .../reroll/cross-punch_west/contact.png. 2 gens. Fixed.
  - falling-back-death/north f00-f02: white badge on the back. reroll --tries 2, `--accept t01` (f00-f01 clean back view; later frames face camera, natural for a fall, white shirt/tie visible there, minor). Sheet: .../reroll/falling-back-death_north/contact.png. 2 gens. Fixed.
  - Unfixed minor: cross-punch NE f05 and N f03 white badge on back at end of punch (NW strip has committed overrides, not re-judged), lead-jab E yellow/green marks at glasses and tie, taking-punch SE yellow glasses marks f00-f01, NE/NW f02-f03 head turns (fall-like template), falling-back-death NE green lanyard on face-up frames (natural), walk and sit OK.
- pierce falling-back-death/north-east f02-f06: bright teal shirt vs muted grey-sage in the rotation. `fix pierce falling-back-death north-east 2,3,4,5,6 --use ai` with prompt naming a muted grey-sage shirt (about #5f7d74), black blazer/trousers/hair unchanged. 10 gens (reported usage). Before/after: tmp/pixellab/_qa/pierce/fix_falling-back-death_north-east.png: shirt now sage on all five frames, poses kept. Re-aligned with `align.py pierce falling-back-death north-east sil 2,3,4,5,6`. Fixed, rebuild pending.
- Session 15: 8 gens robert_vance + 10 pierce = 18 (total about 104 of 150). Overrides added/changed: robert_vance/{taking-punch/north,cross-punch/south,cross-punch/west,falling-back-death/north}, pierce/falling-back-death/north-east. No imports. characters.json not touched by me.

## Session 16

- security_guard: viewed all 7 sheets incl. sit; no committed overrides. Judged OK. Red FACING flags on walk NW f00-02/f04, cross-punch NW f00-03, falling NW f00-01 are back-left views, not faces. Minor, left alone: taking-punch NE f02-f03 and cross-punch NE f01-f03 blue eye in profile (template pattern).
- the_architect: viewed all 6 sheets (no sit sheet in atlas). Many committed overrides (not re-judged).
  - lead-jab/south f00-f02: desk and two monitors painted behind the character. reroll --tries 2 (t02 also had a monitor wall), `--accept t01` (clean, small cyan patch on arm f00-f02, minor). Sheet: tmp/pixellab/_qa/the_architect/reroll/lead-jab_south/contact.png. 2 gens. Fixed, rebuild pending.
  - taking-punch/south-west f00-f05: floating window/panel behind the character. reroll --tries 2: t01 grey blocks and coloured eyes, t02 pale hologram panels; both worse than or equal to current, kept current (no accept). Sheet: .../reroll/taking-punch_south-west/contact.png. 2 gens. RESIDUAL: needs `fix --use ai` with "no background, no panels, transparent".
  - Residuals not attempted: taking-punch/north-west has committed overrides, shows a grey bar across all frames (judge from atlas first); cross-punch NW (no committed override) has glowing blue eyes on a back row and a lighter torso; walk/north navy trouser legs (minor).
- Session 16: 4 gens (total about 108 of 150). Overrides added: the_architect/lead-jab/south. No imports. characters.json not touched by me.

## Session 17 (final)

- victoria_sterling: viewed all 7 sheets incl. sit; many committed overrides, atlas not re-judged. Sheets look clean; red FACING flags on walk W f00-f05 are false (west profile). Judged OK.
- zainab_hussain (no committed overrides): viewed all 7 sheets incl. sit.
  - lead-jab/north f00-f01: yellow lanyard + badge on back. `fix ... 0,1 --use frame:2` (free). Sheet: tmp/pixellab/_qa/zainab_hussain/fix_lead-jab_north.png. Fixed, rebuild pending.
  - lead-jab/north-west f00-f02: blue lanyard + badge on back. reroll --tries 2; t01 had a face, `--accept t02` (no lanyard strap; small white tag and yellow patches remain, minor). 2 gens. Sheet: .../reroll/lead-jab_north-west/contact.png. Fixed, rebuild pending.
  - taking-punch/north-west f00-f05: face visible. reroll --tries 2; t01 face, `--accept t02` (hood back view, small white badge marks remain). 2 gens. Sheet: .../reroll/taking-punch_north-west/contact.png. Fixed, rebuild pending.
  - cross-punch/north-west f00-f05: badge/lanyard on back, orange patch on leg. reroll --tries 2 was STILL RUNNING in background (task by97humhf) when I hit the call cap. If it finishes, takes t01/t02 are unaccepted: look at tmp/pixellab/_qa/zainab_hussain/reroll/cross-punch_north-west/contact.png and `--accept tNN` if clean (else leave). Not judged.
  - Unfixed minor: cross-punch NE f00-f03 face in profile; lead-jab SE/E/NE orange/yellow/skin patches on leg; walk W jacket brighter blue than rotation f00-f05; walk NW f04-f05 white mark on sleeve; taking-punch W f05 flag is false.
- the_architect taking-punch NW rerolls NOT attempted (call cap). Residuals unchanged.
- Generations this session: 4 confirmed plus 2 pending (cross-punch NW), total about 112-114 of 150. No imports. characters.json not touched.
- Orchestrator: zainab cross-punch NW reroll viewed: t01 full face, t02 part face plus lanyard; both worse, neither accepted. Current strip kept (back view, badge on back, orange leg patch); moved to the sweep list. Batch 4 complete.
