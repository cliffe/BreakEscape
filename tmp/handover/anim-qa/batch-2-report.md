batch complete; open residuals (lucia_moreno): falling-back-death NE coat, SW f00-f01 facing, cross-punch SW f05, lead-jab W coat. Generation budget spent.

# Batch 2 report

Resume from key: gareth_fairbairn mid-key (qa sheets for cross-punch, taking-punch, falling-back-death, lead-jab viewed; walk, idle, sit not yet viewed; fixes not yet applied, see Session 10 notes), then hampshire, ibrahim_diallo, julian_sallow, lucia_moreno, male_security_guard_v2, mei_lin_chow, noor_haddad, owen_gallagher, ravi_anand, sarah_mitchell, terry_mott, tomasz, yasmin_chaudhry (14 unchecked after gareth). female_scientist_v2 done (Session 9). Running generation total about 194 of 250 (about 56 left).

Generations this session: 4

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| adaeze_okafor | falling-back-death | north-east | f02-f06 | face + glasses toward camera on back-facing row | reroll --tries 2, --accept t01 | 2 | fixed |
| adaeze_okafor | falling-back-death | north-west | f03-f04 | face + glasses toward camera | reroll --tries 2, --accept t01 | 2 | fixed |
| adaeze_okafor | cross-punch | NE f03-04, NW f05 | | slight turn to camera (stock pattern) | none | 0 | judged OK (minor) |
| adaeze_okafor | falling-back-death | south | f00-f06 | hair is a top bun with belt buckle vs braids in rotation; minor | none | 0 | judged OK (minor) |

Other animations for adaeze_okafor (idle, lead-jab, taking-punch, walk): OK.
Before sheets: tmp/pixellab/_qa/adaeze_okafor/reroll/falling-back-death_north-east/contact.png and ..._north-west/contact.png (current vs takes).
camila_ospina: had no export. `import camila_ospina --force` (free re-download) rebuilt an identical atlas (git shows no public/ change); qa not yet reviewed (sheets in tmp/pixellab/_qa/camila_ospina after `qa`). Still to review.
derek_lawson, kieran_doyle: no export cached, not yet re-downloaded.
Files changed: tools/pixellab_overrides/adaeze_okafor/falling-back-death/{north-east,north-west}; atlas adaeze_okafor rebuilt; tools/pixellab_characters.json (camila_ospina "imported" date only).

## BLOCKED: adaeze_okafor offline import refused (drift)
Overrides for the two fall fixes are installed, but `import adaeze_okafor --offline --force` refuses: the committed atlas has 24 frames not in a rebuild (pose_drink_*, pose_phone_*, pose_use_* "missing in rebuild": office-life pose frames that live only in the atlas, not in the manifest/export). Not passed --ignore-drift (would delete them). Likely fix for the orchestrator: `python3 tools/pixellab_drift_audit.py adaeze_okafor --adopt`, then `import adaeze_okafor --offline --force`, then `qa adaeze_okafor` and look at qa_falling-back-death.png. The same drift may block other keys with pose frames.

## Session 2 (ama_owusu)

Generations this session: 10 (running total 14 of 150). Rebuild pending (pose cache): `import ama_owusu --offline --force` refused on 24 pose_* frames not saved as overrides; no --adopt / --ignore-drift used. Orchestrator should adopt/rebuild, then rerun `qa ama_owusu`.

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| ama_owusu | breathing-idle | north | f00-f01 | face + lanyard to camera on back row | fix 0,1 --use frame:2 | 0 | fixed (rebuild pending) |
| ama_owusu | walk | north | f00-f04 | whole strip faces camera, shirt/lanyard on front | reroll --tries 2 twice (t01-t04), --accept t03 | 4 | fixed (rebuild pending) |
| ama_owusu | lead-jab | north | f00-f02 | yellow shirt, jacket missing; f00 lanyard on back | reroll --tries 2, --accept t01, then fix 0 --use frame:1 | 2 | fixed (rebuild pending) |
| ama_owusu | falling-back-death | south-west | f00-f01 | back of head, no face | fix 0,1 --use mirror (from SE) | 0 | fixed (rebuild pending) |
| ama_owusu | taking-punch | south | f02 | back of head | fix 2 --use frame:3 | 0 | fixed (rebuild pending) |
| ama_owusu | cross-punch | north | f00-f05 | whole strip faces camera | reroll --tries 2 (t01,t02), both still face camera | 2 | UNFIXED (stock template pattern; needs ai fix or more rerolls) |
| ama_owusu | cross-punch | north-west | f00-f05 | whole strip faces camera, bright yellow shirt | none | 0 | UNFIXED |
| ama_owusu | falling-back-death | north-east | f02-f05 | face toward camera | none | 0 | UNFIXED |
| ama_owusu | falling-back-death | north-west | f00-f05 | face toward camera, yellow shirt | none | 0 | UNFIXED |
| ama_owusu | falling-back-death | north | f03-f06 | back-facing but bright yellow shirt, no jacket | none | 0 | UNFIXED |
| ama_owusu | taking-punch | north | f00-f05 | back-facing but yellow shirt, no jacket, red/white lanyard | reroll --tries 2 (t01,t02), both still yellow | 2 | UNFIXED (needs `fix --use ai` with prompt "navy blazer from behind, no lanyard") |
| ama_owusu | taking-punch | north-west | f00-f05 | face visible on back row | none | 0 | UNFIXED |
| ama_owusu | cross-punch / lead-jab | north-east | various | minor turn; card visible on f04 | none | 0 | judged OK (minor) |

Before/after sheets: tmp/pixellab/_qa/ama_owusu/fix_breathing-idle_north.png, reroll/walk_north/contact.png, fix_lead-jab_north.png, reroll/lead-jab_north/contact.png, fix_falling-back-death_south-west.png, reroll/cross-punch_north/contact.png, reroll/taking-punch_north/contact.png.
Idle, walk (other dirs), lead-jab (other dirs) otherwise OK. Overrides added: tools/pixellab_overrides/ama_owusu/{breathing-idle/north, walk/north, lead-jab/north, falling-back-death/south-west, taking-punch/south}.

## Session 3 (ama_owusu, continued; no import/drift audit per coordinator)
Generations this session: 30 (running total 44 of 150). Rebuild pending.
| key | animation | direction | problem | fix | gens | status |
|---|---|---|---|---|---|---|
| ama_owusu | cross-punch | north | whole strip faces camera (t01-t04 all do) | reroll x2 more (t03,t04) then `fix all --use ai` back-view prompt; aligned to atlas feet (shifts -5,-3 / -2,0 / 0,-1 / -4,0) | 12 | fixed (rebuild pending) |
| ama_owusu | taking-punch | north | yellow shirt/lanyard (t01-t04 all yellow) | reroll x2 more then `fix all --use ai` "plain navy blazer from behind"; aligned to atlas feet | 12 | fixed (rebuild pending), check after rebuild |
Sheets: tmp/pixellab/_qa/ama_owusu/fix_cross-punch_north.png, fix_taking-punch_north.png, reroll/cross-punch_north/contact.png, reroll/taking-punch_north/contact.png.
Note: fix --use ai overwrites the _export frames too, so alignment references the committed atlas (pre-rebuild, 80px cells, 60px frame at offset 10,12). Run alignment BEFORE the orchestrator rebuilds. Align script: scratchpad/align.py.
Still UNFIXED: cross-punch NW, falling-back-death N/NE/NW, taking-punch NW.

## Session 4 (ama_owusu finished; no import/drift audit)
Generations this session: about 58 (running total about 102 of 150). All ama_owusu fixes need the orchestrator rebuild (`import ama_owusu --offline --force` after drift adopt of pose_* frames), then a `qa ama_owusu` recheck. Overrides were aligned to the committed atlas with align.py BEFORE any rebuild.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| ama_owusu | cross-punch | north-west | f00-f05 | whole strip faces camera, yellow shirt (t01-t04 all do) | reroll x2 twice, then `fix all --use ai` back-view navy blazer prompt; align feet | 14 | fixed (rebuild pending) |
| ama_owusu | falling-back-death | north | f03-f06 | yellow shirt, no jacket (takes t01/t02 worse) | reroll x2, then `fix 3,4,5,6 --use ai`; align silhouette | 12 | fixed (rebuild pending) |
| ama_owusu | falling-back-death | north-east | f02-f06 | face + glasses + yellow shirt toward camera (takes no better) | reroll x2, then `fix 2-6 --use ai`; align silhouette | 12 | fixed (rebuild pending) |
| ama_owusu | falling-back-death | north-west | f00-f05 | face, yellow shirt, lanyard | `fix 0-5 --use ai` directly (no reroll: rerolls on this key's falls never fixed it); align silhouette | 10 | fixed (rebuild pending) |
| ama_owusu | taking-punch | north-west | f00-f05 | face + glasses + yellow shirt on back row | `fix all --use ai` directly; align feet | 10 | fixed (rebuild pending) |
Sheets: tmp/pixellab/_qa/ama_owusu/fix_cross-punch_north-west.png, fix_falling-back-death_{north,north-east,north-west}.png, fix_taking-punch_north-west.png; takes: reroll/cross-punch_north-west/contact.png, reroll/falling-back-death_{north,north-east}/contact.png.
Notes: the fix sheets show frames before the align shift. The AI frames lose the yellow/lanyard completely (navy blazer back view); fall frames f03-f06 on north look like a fallen body in navy, check once rebuilt. Rerolls (stock template) are very unlikely to fix ama_owusu's N/NE/NW strips; AI fix is the working route. ama_owusu has no remaining unfixed defects.
Overrides added: tools/pixellab_overrides/ama_owusu/{cross-punch/north-west, falling-back-death/{north,north-east,north-west}, taking-punch/north-west}.


## Session 5 (camila_ospina; no import/drift audit)
Generations this session: 72 (2 reroll + 7 ai fixes x 10; running total about 174 of 250). Rebuild pending (atlas not rebuilt). All AI overrides aligned to the committed atlas with align.py (60px frames) before any rebuild.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| camila_ospina | lead-jab | north | f00-f02 | coat missing (bare back, maroon belt) | reroll --tries 2, --accept t02 (back view, coat on; small red specks near head, check) | 2 | fixed (rebuild pending) |
| camila_ospina | lead-jab | north-west | f00-f02 | coat missing, bare arms | fix all --use ai (tan trench from behind); align feet | 10 | fixed (rebuild pending) |
| camila_ospina | lead-jab | west | f00-f02 | shirtless, no coat | fix all --use ai (long tan trench, maroon top, tablet); align feet | 10 | fixed (rebuild pending) |
| camila_ospina | cross-punch | north | f00-f05 | whole strip faces camera, maroon top, no coat on back | fix all --use ai; align feet | 10 | fixed (rebuild pending) |
| camila_ospina | cross-punch | north-west | f00-f05 | whole strip faces camera | fix all --use ai; align feet | 10 | fixed (rebuild pending) |
| camila_ospina | falling-back-death | north-east | f02-f06 | face toward camera | fix 2-6 --use ai; align sil | 10 | fixed (rebuild pending) |
| camila_ospina | falling-back-death | north | f02-f06 | front/side facing, red top | fix 2-6 --use ai; align sil | 10 | fixed (rebuild pending) |
| camila_ospina | falling-back-death | north-west | f02 | face + blood toward camera | fix 2 --use ai; align sil | 10 | fixed (rebuild pending) |
Sheets: tmp/pixellab/_qa/camila_ospina/fix_lead-jab_{north-west,west}.png, fix_cross-punch_{north,north-west}.png, fix_falling-back-death_{north-east,north,north-west}.png, reroll/lead-jab_north/contact.png.
Judged OK or minor, left: taking-punch NE/N/NW (back-ish, NW f02-f04 has white edge pixels, minor); falling-back-death NW f03+ (back-facing already); cross-punch NE f03-f04 (slightly turned, stock pattern); south/east/west rows of all animations; idle, walk, sit all OK. Not verified until rebuild: lead-jab N t02 red specks beside head; cross-punch N/NW f05 pose shapes.
Overrides added: tools/pixellab_overrides/camila_ospina/{lead-jab/{north,north-west,west}, cross-punch/{north,north-west}, falling-back-death/{north,north-east,north-west}}.

## Session 6 (daniel_seo, derek_lawson; no import except derek's required `import --force`)
Generations this session: 6 (2 + 2 + 2 rerolls; running total about 180 of 250). About 70 left for 16 keys. Tool calls used: 24.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| daniel_seo | cross-punch | north | f00-f05 | coat skirt missing, bare back and dark trousers, f05 turned | reroll --tries 2, --accept t02 (coat covers legs) | 2 | fixed (rebuild pending) |
| derek_lawson | taking-punch | north-east | f01-f05 | face and blue eyes toward camera on back row | reroll --tries 2, --accept t02 (back of head throughout) | 2 | fixed (rebuild pending) |
| derek_lawson | taking-punch | north-west | f00-f01 | f00 tie on front, f01 full face and tie toward camera | reroll --tries 2, --accept t01 (clean back view, no tie) | 2 | fixed (rebuild pending) |
Judged OK or minor, left: daniel_seo falling-back-death N f02-f04 (turned front, blue scarf; stock fall pattern, 10+ gens for AI fix not worth it), taking-punch N and lead-jab N (back view fine), idle/walk OK; derek_lawson falling-back-death SW f00-f01 (side-on, minor), lead-jab all OK, idle/walk OK, cross-punch NE/NW f02-f03 slight turn (stock pattern, small purple eye pixels), pose-* and sit sheets not reviewed.
derek_lawson: `import derek_lawson --force` done (atlas public/.../derek_lawson.png shows modified; tools/pixellab_characters.json id recorded). Not verified by eye after rebuild.
Sheets: tmp/pixellab/_qa/daniel_seo/reroll/cross-punch_north/contact.png; tmp/pixellab/_qa/derek_lawson/reroll/taking-punch_{north-east,north-west}/contact.png.
Overrides added: tools/pixellab_overrides/daniel_seo/cross-punch/north (new), derek_lawson/taking-punch/{north-east,north-west}. daniel_seo and derek_lawson both need the orchestrator rebuild (`import <key> --offline --force`).

## Session 7 (derek_lawson review, kieran_doyle)
Generations this session: 6 (2 + 2 rerolls... NE fall 2, N fall 2; total about 184 of 250). Tool calls used: about 14.
derek_lawson: sit, pose-drink, pose-phone, pose-use sheets viewed, all OK (pose-use west "FACING" flag is a false positive, side view correct).
kieran_doyle: `import --force` done (atlas unchanged by git), qa sheets viewed.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| kieran_doyle | falling-back-death | north-east | f02-f05 | face and green lanyard toward camera | reroll --tries 2, --accept t02 (back of head, no lanyard; f03 slight turn) | 2 | fixed (rebuild pending) |
| kieran_doyle | falling-back-death | north | f02-f06 | front facing, green lanyard | reroll --tries 2, --accept t01 (back view; faint green strand at neck f02-f04) | 2 | fixed (rebuild pending) |
| kieran_doyle | taking-punch | north-east | f02-f05 | face toward camera | none yet | 0 | unfixed |
| kieran_doyle | taking-punch | north | f02-f03 | turning to side, minor | none | 0 | judged OK (minor) |
| kieran_doyle | walk NE f00-f02, cross-punch N f05 | | | slight turn, stock pattern | none | 0 | judged OK (minor) |
Idle, lead-jab, cross-punch otherwise OK; sit and pose sheets not viewed. Committed overrides exist for kieran idle N, cross-punch NW, lead-jab NW, taking-punch NW (not touched; fall strips had none). Sheets: tmp/pixellab/_qa/kieran_doyle/reroll/falling-back-death_{north-east,north}/contact.png.
Overrides added: tools/pixellab_overrides/kieran_doyle/falling-back-death/{north-east,north}. Needs orchestrator rebuild.

## Session 8 (kieran_doyle finished, female_blowse_v2 started; no import)
Generations this session: 8 (4 kieran + 4 female_blowse_v2; running total about 188 of 250). Tool calls used: about 14.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| kieran_doyle | taking-punch | north-east | f02-f05 | face toward camera | reroll x2 twice (t01-t04, all still turn; t01/t02/t04 show face + green lanyard), --accept t03 (head mostly hair/back, least face) | 4 | improved, f02-f03 still slightly turned (rebuild pending) |
| female_blowse_v2 | taking-punch | north-east | f00-f05 | face + blue eye toward camera on back row | reroll --tries 2, --accept t01 (hair back, face hidden) | 2 | fixed (rebuild pending) |
| female_blowse_v2 | taking-punch | north-west | f01-f04 | white collar visible at nape (front detail on back), f03 face turn | reroll --tries 2, --accept t02 (clean back view) | 2 | fixed (rebuild pending) |
Kieran sit and pose-drink/phone/use sheets viewed: all OK. female_blowse_v2 sheets viewed (idle, walk, lead-jab, cross-punch, taking-punch, falling-back-death, sit): idle, walk, lead-jab, sit OK; committed override only on taking-punch/south (untouched).
Judged OK or minor, left: female_blowse_v2 cross-punch NE f04-f05 and NW f03-f05 (slight turn, stock pattern), falling-back-death NE f00-f01 (profile, minor), NW f02-f04 (hair mass reads as back, OK).
Sheets: tmp/pixellab/_qa/kieran_doyle/reroll/taking-punch_north-east/contact.png; tmp/pixellab/_qa/female_blowse_v2/reroll/taking-punch_{north-east,north-west}/contact.png.
Overrides added: kieran_doyle/taking-punch/north-east; female_blowse_v2/taking-punch/{north-east,north-west}. Need orchestrator rebuild.

## Session 9 (female_scientist_v2; no import)
Generations this session: 6 (2 + 2 + 2 rerolls). Tool calls used: about 17.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| female_scientist_v2 | cross-punch | north | f00-f05 | f03 full face toward camera, f04 side turn, shirt collar front | reroll --tries 2, --accept t01 (clean back view throughout) | 2 | fixed (rebuild pending) |
| female_scientist_v2 | falling-back-death | north-east | f03-f04 | face toward camera, navy front | reroll --tries 2, --accept t01 (back of head throughout) | 2 | fixed (rebuild pending) |
| female_scientist_v2 | falling-back-death | north | f03-f04 | face visible (committed override; judged from atlas crop) | reroll --tries 2 (all takes same pattern, t03 colour off) | 2 | not accepted; judged minor, stock pattern |
| female_scientist_v2 | falling-back-death | south f01-f05 | | coat bright white vs pale grey in rotation | none | 0 | judged OK (minor) |
| female_scientist_v2 | taking-punch | N f02-f03, NE | | slight turn, SE f00/f05 FACING flags are false positives (front row) | none | 0 | judged OK (minor) |
Idle, walk, lead-jab, sit OK. Committed overrides present for cross-punch NW, falling-back-death N, walk SE (untouched; NW cross-punch looked fine on the sheet).
Sheets: tmp/pixellab/_qa/female_scientist_v2/reroll/{cross-punch_north,falling-back-death_north-east,falling-back-death_north}/contact.png.
Overrides added: female_scientist_v2/cross-punch/north, falling-back-death/north-east. Need orchestrator rebuild.

## Session 10 (gareth_fairbairn, started; stopped at the 25-call limit; 0 generations)
qa run; committed overrides exist for cross-punch N/NW/W, falling-back-death NW/SW/W, taking-punch NW, walk W (do not redo). Findings to act on next session (none fixed yet):
- falling-back-death north f02-f06: face + glasses toward camera on back row (no committed override for N). Plan: reroll --tries 2; if no good take, fix 2-6 --use ai then align.py sil. NE f02-f06 also shows face/glasses (same plan, lower priority). NW is committed: judge from atlas crop (sheet shows face-ish f02-f04).
- lead-jab north-west f01: red/pink glasses and face toward camera on back-ish row; committed overrides there? (none listed for lead-jab, so reroll --tries 2 is allowed).
- cross-punch N f05 flagged FACING (head turned, minor; committed N override so judge from atlas, likely leave).
- taking-punch N/NE f02-f03 slight turn, minor; leave.
Not yet viewed: qa_walk.png, qa_breathing-idle.png, qa_sit.png (and pose sheets if present).

## Session 11 (gareth_fairbairn finished, hampshire started; no import)
Generations this session: 12 (all rerolls, 2 per strip x 6). Tool calls about 22.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| gareth_fairbairn | falling-back-death | north | f02-f06 | face + glasses toward camera | reroll --tries 2, --accept t01 (back of head throughout) | 2 | fixed (rebuild pending) |
| gareth_fairbairn | falling-back-death | north-east | f02-f06 | face toward camera | reroll --tries 2, both takes show face too | 2 | unfixed, judged minor (stock fall pattern) |
| gareth_fairbairn | lead-jab | north-west | f01-f02 | red glasses/face toward camera | reroll --tries 2, --accept t01 | 2 | fixed (rebuild pending) |
| hampshire | breathing-idle | north | f01,f03 | lanyard on back | fix 1,3 --use frame:2 | 0 | fixed (rebuild pending) |
| hampshire | walk | north | f01,f03 | lanyard on back | fix 1,3 --use frame:2 | 0 | fixed (rebuild pending) |
| hampshire | walk | north-west | f01,f02 | lanyard on back | fix 1 --use frame:5, fix 2 --use frame:4 | 0 | fixed (rebuild pending; f02 checked, f01 not viewed) |
| hampshire | lead-jab | north | f00 | face + lanyard to camera | fix 0 --use frame:1 | 0 | fixed (rebuild pending, sheet not viewed) |
| hampshire | lead-jab | north-west | f00 | lanyard on back | fix 0 --use frame:1 | 0 | fixed (rebuild pending, sheet not viewed) |
| hampshire | cross-punch | north | f00-f05 | face toward camera on 5 of 6 frames | reroll --tries 2, --accept t02 (back of head throughout; a lanyard card still shows on the back, minor) | 2 | improved (rebuild pending) |
| hampshire | falling-back-death | north | f02-f06 | face + glasses toward camera | reroll --tries 2, --accept t02 (back of head f02-f04) | 2 | fixed (rebuild pending) |
| hampshire | taking-punch | north-west | f00-f05 | face toward camera whole strip | reroll --tries 2, --accept t02 (back of head f00-f01 only; f02-f05 still turned) | 2 | improved only (rebuild pending) |
gareth_fairbairn: idle, walk, sit viewed, OK; taking-punch N/NE f02-f03 and cross-punch N f05 minor (left). No committed overrides on hampshire; none touched on gareth beyond the accepts above.
Sheets: tmp/pixellab/_qa/gareth_fairbairn/reroll/{falling-back-death_north,falling-back-death_north-east,lead-jab_north-west}/contact.png; tmp/pixellab/_qa/hampshire/reroll/{cross-punch_north,falling-back-death_north,taking-punch_north-west}/contact.png; tmp/pixellab/_qa/hampshire/fix_{breathing-idle_north,walk_north,walk_north-west,lead-jab_north,lead-jab_north-west}.png.
Overrides added: gareth_fairbairn/{falling-back-death/north, lead-jab/north-west}; hampshire/{breathing-idle/north, walk/{north,north-west}, lead-jab/{north,north-west}, cross-punch/north, falling-back-death/north, taking-punch/north-west}.
hampshire all seven sheets viewed. Still open on hampshire (needs more rerolls, ~2 gens each, or AI fix as last resort): cross-punch NW f00-f03,f05 (face+glasses+lanyard); taking-punch N f02-f03 (face); taking-punch NW f02-f05 (face, see above); falling-back-death NE f03-f04 and NW f03-f04 (face/glasses, stock fall pattern); cross-punch NE f03 slight turn (minor). Recheck the not-viewed fix sheets above.
Resume (Session 11): hampshire mid-key (open items above), then ibrahim_diallo, julian_sallow, lucia_moreno, male_security_guard_v2, mei_lin_chow, noor_haddad unchecked.

## Session 12 (hampshire finished; ibrahim_diallo started; no import)
Generations this session: 26 (6 reroll takes + 10 + 10 AI). Running total about 232 of 270.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| hampshire | cross-punch | north-west | f00-f05 | face+glasses+lanyard | reroll --tries 2, --accept t01 (back of head throughout; white shirt strip on back, minor) | 2 | fixed (rebuild pending) |
| hampshire | taking-punch | north | f02-f03 | face | reroll --tries 2, --accept t02 (back of head, white collar) | 2 | fixed (rebuild pending) |
| hampshire | taking-punch | north-west | f02-f05 | face toward camera | 2 more takes (t03,t04 still face), then fix 2,3,4,5 --use ai (back-view prompt) + align.py feet | 2+10 | fixed (rebuild pending); sheet fix_taking-punch_north-west.png viewed, clean back of head |
| hampshire | cross-punch | north | f00,f01,f02,f05 | lanyard card on back | fix 0,1,2,5 --use ai (remove lanyard) + align.py feet | 10 | fixed (rebuild pending); sheet fix_cross-punch_north.png viewed |
| hampshire | falling-back-death | NE/NW | f03-f04 | face twist | none | 0 | left (minor stock pattern) |
Viewed fix sheets walk_NW f02, lead-jab N, lead-jab NW: clean. walk NW f01 had no separate sheet left (overwritten by f02 fix); not re-verified.
Overrides added: hampshire/{cross-punch/north-west, taking-punch/north, taking-punch/north-west (ai+aligned), cross-punch/north (ai frames 0,1,2,5, aligned)}.
Sheets: tmp/pixellab/_qa/hampshire/reroll/{cross-punch_north-west,taking-punch_north-west,taking-punch_north}/contact.png.

## Session 12 (cont.): ibrahim_diallo done (0 generations)
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| ibrahim_diallo | falling-back-death | north-west | f00 | full face on back row | fix 0 --use frame:1 (viewed, back of head) | 0 | fixed (rebuild pending) |
| ibrahim_diallo | falling-back-death | NE f03, NW f05, SW f00-f01 | | slight turns / flagged FACING on side-ish SW | none | 0 | judged OK (minor) |
Idle, walk, sit, cross-punch, lead-jab, taking-punch all viewed, OK. Committed overrides on breathing-idle/walk/taking-punch south (untouched). Override added: ibrahim_diallo/falling-back-death/north-west. Sheet: tmp/pixellab/_qa/ibrahim_diallo/fix_falling-back-death_north-west.png.

## Session 13 (julian_sallow done, lucia_moreno viewed only; no import)
Generations this session: 4 (running total about 236 of 270). Hampshire walk NW f02 sheet viewed (f01 sheet overwritten, not re-viewable); no more checks on it.
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| julian_sallow | falling-back-death | north-west | f02-f04 | face + glasses toward camera | reroll --tries 2, --accept t02 (back of head throughout) | 2 | fixed (rebuild pending) |
| julian_sallow | cross-punch | north-west | f01-f05 | navy trousers vs grey in rotation | reroll --tries 2, --accept t01 (grey trousers) | 2 | fixed (rebuild pending) |
julian_sallow: idle, walk, lead-jab, sit viewed OK; taking-punch W f00-f01 darker jacket, minor, left.
lucia_moreno: all sheets viewed (sit not generated as qa sheet; sit overrides committed on all 8 dirs). Cached export lacks the trench coat on many strips (shirtless/tan torso). Committed override exists only for lead-jab/north-west and sit/*, so the others are open. NOT fixed (tool-call limit reached):
- cross-punch N f01-f05, NW f01-f05 (coat missing, bare back, face-ish red on N), W f01-f05 and SW f05 (FACING flag, coat missing on W)
- falling-back-death N f00-f06, NW f00-f06, NE f02-f06 (no coat), SW f00-f01 (FACING flagged), E/SE f02-f06 coat open
- taking-punch N f01-f05 mostly fine; NW f01-f05 (coat missing); W f01-f05 (coat missing)
- lead-jab NW f00-f02 and W f00-f02 (coat missing; NW has a committed override, judge from atlas), SE f01-f02 flagged FACING (probably fine, side view)
- breathing-idle: SE f00,f03 FACING flag, fine
- lucia_moreno walk OK. Same defect and fix route as camila_ospina (reroll x2, then fix --use ai "long tan trench coat from behind" + align.py feet/sil). Roughly 10 gens per AI strip; about 34 gens left: prioritise cross-punch N and NW, falling-back-death N and NW.
Sheets: tmp/pixellab/_qa/julian_sallow/reroll/{falling-back-death_north-west,cross-punch_north-west}/contact.png.
Overrides added: julian_sallow/{falling-back-death/north-west, cross-punch/north-west}.

## Session 14 (lucia_moreno, trench coat; no import)
Generations this session: 34 (batch total about 270 of 270).
| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| lucia_moreno | cross-punch | north | f00-f05 | coat missing | reroll --tries 2, --accept t02 (full coat) | 2 | fixed, rebuild pending |
| lucia_moreno | cross-punch | north-west | f00-f05 | coat missing | reroll --tries 2, --accept t02 (coat; slight face turn) | 2 | fixed, rebuild pending |
| lucia_moreno | falling-back-death | north | f00-f06 | coat missing | reroll --tries 2, --accept t01 | 2 | fixed, rebuild pending |
| lucia_moreno | falling-back-death | north-west | f00-f06 | coat missing; 2 rerolls had none | fix 0-6 --use ai (coat prompt), align.py sil | 2+10 | fixed (coat f00-f04, partial f05-f06), rebuild pending |
| lucia_moreno | cross-punch | west | f01-f05 | coat missing; 2 rerolls had none | fix 1-5 --use ai, align.py feet | 2+10 | fixed, rebuild pending |
| lucia_moreno | taking-punch | north-west, west | f00-f05 | coat present in current; 2 rerolls each, no better | none | 4 | judged OK |
Before/after: tmp/pixellab/_qa/lucia_moreno/reroll/*/contact.png, fix_cross-punch_west.png, fix_falling-back-death_north-west.png.
Residuals, priority order: (1) falling-back-death NE f02-f06 coat missing; (2) falling-back-death SW f00-f01 FACING; (3) cross-punch SW f05 FACING; (4) lead-jab W f00-f02 coat missing; (5) lead-jab NW (committed override, judge from atlas); (6) falling-back-death E/SE f02-f06 coat open (minor).
Overrides added: lucia_moreno/cross-punch/{north,north-west,west}, falling-back-death/{north,north-west}. Orchestrator rebuilds atlas.
