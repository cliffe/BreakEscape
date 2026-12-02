batch complete. Residuals: yusuf_demir cross-punch NE, taking-punch NW (faces after 2 takes each), cross-punch N f05, falling NE, idle N lanyard; tomasz_wisniewski taking-punch NW, lead-jab NW (2 takes each), falling-back-death N/NW; plus earlier minors (len lead-jab NW, idle N). Rebuild pending for all fixed keys.

# Batch 3 report

Scan method: per key, rows S/NE/N/NW of walk, falling-back-death, cross-punch, taking-punch, breathing-idle, lead-jab (E/W/SE/SW rows and the sit sheet were not scanned).

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| amy_clarke | cross-punch | north | all 6 | face to camera, bun on top | reroll --tries 2, --accept t01 | 2 | fixed (overrides installed; atlas rebuild pending, pose cache) |
| amy_clarke | falling-back-death | south | f02,f03 | back of head shown on south row | reroll --tries 2, --accept t01 | 2 | fixed (rebuild pending) |
| amy_clarke | walk | north | f00 | ponytail missing on one frame | none | 0 | unfixed, minor |
| chidi_okeke | cross-punch | north-west | f01-f05 | face visible on back row | reroll --tries 2, --accept t01 | 2 | fixed (rebuild pending) |
| adrian_tesseract | all | - | - | only slight NE twists in punches/falls | - | 0 | judged OK |
| danny_foster | all | - | - | none seen | - | 0 | judged OK |

Rebuild pending (pose cache): amy_clarke and chidi_okeke. `import --offline --force` refused on drift that is only "pose_* missing in rebuild" (24 pose_drink/use frames); not adopted, not ignored. Overrides stay in place; orchestrator rebuilds.

Not unfixed-checked: amy_clarke cross-punch t01 uses a bun, walk/idle north use a ponytail; check in game.

Before/after sheets (reroll compare):
- tmp/pixellab/_qa/amy_clarke/reroll/cross-punch_north/contact.png
- tmp/pixellab/_qa/amy_clarke/reroll/falling-back-death_south/contact.png
- tmp/pixellab/_qa/chidi_okeke/reroll/cross-punch_north-west/contact.png

Generations this session: 6 (total 6 of 150).
Files changed: tools/pixellab_overrides/amy_clarke/cross-punch/north/*, .../falling-back-death/south/*, tools/pixellab_overrides/chidi_okeke/cross-punch/north-west/*. Atlases not rebuilt. pixellab_characters.json unchanged.

## Session 2 (dev_malhotra, female_hacker_hood_down_v2, female_security_guard_v2, gary_whitlock)

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| dev_malhotra | falling-back-death | north | f02-f06 | face to camera | reroll --tries 2, --accept t03 | 2 | fixed (rebuild pending, pose cache) |
| dev_malhotra | cross-punch | NE | f01-f04 | slight face twist | - | 0 | minor, left |
| female_hacker_hood_down_v2 | falling-back-death | north | f02-f06 | QA sheet showed face; existing override already back-facing | reroll --tries 2, no take accepted (current override better) | 2 | judged OK; atlas rebuild pending (pose cache) |
| female_security_guard_v2 | cross-punch | west | f03 | back of head on a west row | fix --use frame:2 | 0 | fixed (rebuild pending) |
| female_security_guard_v2 | falling-back-death | north-east | f02-f05 | face up and bun lost | reroll --tries 2, none clearly better (all show face; it is a fall onto the back) | 2 | minor, left |
| female_security_guard_v2 | falling-back-death / taking-punch | N, NW, W, NE | various | bun missing (short hair) on some frames | - | 0 | unfixed, minor |

Sheets: tmp/pixellab/_qa/dev_malhotra/reroll/falling-back-death_north/contact.png; tmp/pixellab/_qa/female_hacker_hood_down_v2/reroll/falling-back-death_north/contact.png; tmp/pixellab/_qa/female_security_guard_v2/fix_cross-punch_west.png; tmp/pixellab/_qa/female_security_guard_v2/reroll/falling-back-death_north-east/contact.png
### gary_whitlock (in progress, session 2)
| animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|
| cross-punch | north | f03-f05 | face + lanyard on back row | reroll --tries 2, --accept t01 | 2 | fixed (rebuild pending) |
| cross-punch | west | f03 | back of head | fix --use frame:2 | 0 | fixed (rebuild pending) |
| cross-punch | north-west | f01,f02,f04 | face + lanyard on back row | 4 takes (2 rerolls): t01/t02/t04 face, t03 back of head but cyan lanyard on back; none accepted | 4 | UNFIXED, next: reroll once more, else fix --use ai "seen from behind, back of head, plain navy polo, no lanyard" |
| falling-back-death | north f02-f05, NE f02-f04, NW f01-f02 | face + lanyard | - | 0 | UNFIXED, to do (reroll N, NE, NW) |
| taking-punch | north-west | f02 | face + yellow lanyard | - | 0 | UNFIXED, to do |
| lead-jab | north-west | f02 | face + yellow lanyard | - | 0 | UNFIXED, to do |
| walk, breathing-idle | all | - | none | - | 0 | judged OK |

Sheets: tmp/pixellab/_qa/gary_whitlock/reroll/cross-punch_north/contact.png, .../reroll/cross-punch_north-west/contact.png, .../fix_cross-punch_west.png
Rule update from coordinator: no import / drift audit any more; judge from before-after sheets, mark "rebuild pending". female_security_guard_v2 was never imported.

Generations session 2: 2+2+0+2+4+2(guard NE)... see totals: dev 2, hacker 2, guard 2, gary 6 = 12 (running total 18 of 150).
Files changed session 2: overrides under tools/pixellab_overrides/{dev_malhotra/falling-back-death/north, female_security_guard_v2/cross-punch/west, gary_whitlock/cross-punch/{north,west}}. No atlases rebuilt; pixellab_characters.json unchanged by me.

Rebuild pending (pose cache): dev_malhotra, female_hacker_hood_down_v2, female_security_guard_v2 (offline import refused on pose_* drift only for the first two; guard not yet imported).

## Session 3 (gary_whitlock, continued)
| animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|
| cross-punch | north-west | f01,f02,f04 | face + lanyard on back row (t05, t06 rerolled: still face) | fix --use ai "seen from behind, back of head, navy polo, no lanyard" on frames 1,2,4 | 2 + 10 = 12 | fixed (rebuild pending). Override bboxes match the original frames' (13,5,43,57 / 13,5,43,56 / 19,9,48,58), so no re-align shift needed |
| falling-back-death | north | f02-f06 | face + lanyard (red cheeks) | reroll --tries 2 (one aborted run left t01-t03 in the compare, about 4 gens used), --accept t01 | ~4 | fixed: back of head on all frames; small orange badge patch visible on back in f02-f06 (minor, left) |
| falling-back-death | north-east, north-west | - | face + lanyard | - | 0 | UNFIXED, to do |
| taking-punch / lead-jab | north-west | f02 | face + yellow lanyard | - | 0 | UNFIXED, to do |

Sheets: tmp/pixellab/_qa/gary_whitlock/fix_cross-punch_north-west.png; tmp/pixellab/_qa/gary_whitlock/reroll/cross-punch_north-west/contact.png; tmp/pixellab/_qa/gary_whitlock/reroll/falling-back-death_north/contact.png
Generations session 3: about 16 (running total about 34 of 150). Hit the 25-call cap before the remaining gary rows.
Files changed: tools/pixellab_overrides/gary_whitlock/cross-punch/north-west/frame_00{1,2,4}.png, .../falling-back-death/north/*. No imports; pixellab_characters.json unchanged by me. gary_whitlock: rebuild pending.

## Session 4 (gary_whitlock finish, hamza_iqbal, imran_siddiqui)
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| gary_whitlock | falling-back-death | north-east | f03-f06 | face up on a fall onto back (f00-f01 back-facing) | reroll --tries 2, none better | 2 | minor, left |
| gary_whitlock | falling-back-death | north-west | f00,f01 | face + lanyard to camera | reroll --tries 2, --accept t01 | 2 | fixed (rebuild pending); small badge patch on back f00-f01 minor |
| gary_whitlock | taking-punch / lead-jab | north-west | f02 | slight face twist, profile | reroll taking-punch --tries 2: t01 faces camera, t02 pure back; current kept | 2 | minor, left |
| hamza_iqbal | falling-back-death | north-east | f01-f06 | beard/face + lanyard on back row | reroll --tries 2, --accept t01 | 2 | fixed (rebuild pending) |
| hamza_iqbal | cross-punch | north-east | f01-f05 | slight face twist | - | 0 | minor, left |
| hamza_iqbal | walk, idle, lead-jab, taking-punch | - | - | none | - | 0 | judged OK |
| imran_siddiqui | cross-punch | north-east | f01-f05 | face visible on back row (3/4 face) | reroll --tries 2, --accept t02 (turned further from camera; faces still partly visible f04-f05) | 2 | fixed (rebuild pending) |
| imran_siddiqui | taking-punch | north-east | f01-f05 | slight face twist | - | 0 | minor, left |
| imran_siddiqui | falling-back-death | north-east | f02-f03 | slight twist; fall onto back | - | 0 | minor, left |
| imran_siddiqui | walk, breathing-idle, lead-jab | - | - | none (flagged FACING on W/SE rows are normal) | - | 0 | judged OK |

Sheets: tmp/pixellab/_qa/gary_whitlock/reroll/falling-back-death_north-east/contact.png, .../falling-back-death_north-west/contact.png, .../taking-punch_north-west/contact.png; tmp/pixellab/_qa/hamza_iqbal/reroll/falling-back-death_north-east/contact.png; tmp/pixellab/_qa/imran_siddiqui/reroll/cross-punch_north-east/contact.png
Generations session 4: about 10 (gary 6, hamza 2, imran 2); running total about 44 of 150.
Files changed: overrides gary_whitlock/falling-back-death/north-west, hamza_iqbal/falling-back-death/north-east. gary_whitlock and hamza_iqbal: rebuild pending. No imports; pixellab_characters.json unchanged by me.
Also changed: overrides imran_siddiqui/cross-punch/north-east (rebuild pending).

## Session 5 (jun_watanabe, len in progress)
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| jun_watanabe | cross-punch | north-west | f03-f05 | face visible on back row | reroll --tries 2, --accept t01 (back of head f00-f04; f05 turns as before) | 2 | fixed (rebuild pending) |
| jun_watanabe | falling-back-death | north-east | f02-f06 | face up on a fall onto back | reroll --tries 2, neither take better | 2 | minor, left |
| jun_watanabe | walk, idle, lead-jab, taking-punch | - | - | none (idle/taking-punch NE slight twist, S f05 FACING flag is normal) | - | 0 | judged OK |
| len | walk | north | f01,f02,f03,f05 | beige lanyard card on back | reroll --tries 2, --accept t02 (no lanyard) | 2 | fixed (rebuild pending) |
| len | taking-punch | south | f02,f03 | back of head on south row, black hair blob | reroll --tries 2, --accept t01 (cleaner grey hair back; both takes still turn away, recoil) | 2 | improved, minor remainder |
| len | breathing-idle | south | f03 | back of head on south row (FACING flag) | reroll --tries 2, --accept t01 | 2 | fixed (rebuild pending) |
| len | cross-punch | north-west | f01-f04 | yellow lanyard on back, face | reroll queued (chain), sheet not yet viewed | 2 | PENDING |
| len | falling-back-death | north-west | f01,f02 | front-facing with lanyard on a back row | reroll queued | 2 | PENDING |
| len | falling-back-death | north | f02-f06 | lanyard on back | reroll queued | 2 | PENDING |
| len | cross-punch | south | f02 | white shadow blob under feet | reroll queued | 2 | PENDING |
| len | cross-punch | north-east | f01-f05 | face visible | - | 0 | TODO |
| len | taking-punch | north, north-west | f02-f03 / f01-f05 | tan lanyard on back (N), brown badge patch (NW) | - | 0 | TODO |
| len | falling-back-death | south-west | f02-f06 | back of head on a south-west row | - | 0 | TODO |
| len | lead-jab | north-west | f01,f02 | badge patch | - | 0 | minor, TODO |
| len | breathing-idle | north | f01,f03 | small lanyard on back | - | 0 | minor, TODO |

Background chain: tmp/handover/anim-qa/work/len_chain.sh (rerolls one at a time; log len_chain.log). Sheets will be at tmp/pixellab/_qa/len/reroll/<anim>_<dir>/contact.png for cross-punch_north-west, falling-back-death_north-west, falling-back-death_north, cross-punch_south. Accept with `reroll len <anim> <dir> --accept tNN`. If the chain was killed, re-run the missing ones.
Other sheets: tmp/pixellab/_qa/jun_watanabe/reroll/cross-punch_north-west/contact.png, .../falling-back-death_north-east/contact.png, tmp/pixellab/_qa/len/reroll/{walk_north,taking-punch_south,breathing-idle_south}/contact.png
Generations session 5: 4 (jun) + 6 accepted-set (len) + up to 8 in the queued chain = about 18. Running total about 62 of 150.
Files changed: overrides jun_watanabe/cross-punch/north-west, len/walk/north, len/taking-punch/south, len/breathing-idle/south. No imports; characters.json unchanged by me. jun_watanabe, len: rebuild pending.

## Session 6 (len pending chain, committed-override comparison)
Compared against the committed atlas (d4a078e51 hand fixes) using tmp/handover/anim-qa/work/len_cmp_*.png (rows: atlas, old HEAD override, session-5 override).
| animation | dir | decision | gens | status |
|---|---|---|---|---|
| breathing-idle | south | session-5 whole take wins: all 4 frames front-facing and consistent (dark trousers match rotation); committed atlas mixes blue-trouser f0-f2 with hand-fixed f3. Kept the new overrides f0-f3 | 0 | kept new (rebuild pending) |
| taking-punch | south | OLD wins: session-5 take turns away on f2,f3 (back of head, the very frames flagged). Restored HEAD overrides f2,f3 (git checkout) and moved the new f0,f1,f4,f5 to tmp/delete/len_s5/ so the strip matches the committed state | 0 | reverted to committed |
| cross-punch | north-west | t01 accepted: back of head and no lanyard on all 6 frames; committed atlas frames still show a profile face and lanyard strap (f4). t02 had white patch and blue shoes | 0 | fixed (rebuild pending); replaces committed f0-f4 overrides, f5 new |
| falling-back-death | north-west | neither take clean (t01 red badge on back, t02 red lanyard on back f0-f1); committed overrides left | 0 | left committed |
| falling-back-death | north | t01 accepted: back of head on f2-f6, no lanyard cords; small white badge patch f2-f4, blue strap f5 (minor) | 0 | fixed (rebuild pending) |
| cross-punch | south | t01 accepted: shadow blob under feet on f2 gone, consistent face | 0 | fixed (rebuild pending) |
Still TODO for len: cross-punch NE (face), taking-punch N and NW (lanyard/badge), lead-jab NW and breathing-idle N (minor). falling-back-death SW is already hand-fixed in d4a078e51 (not re-rolled).
Sheets: tmp/pixellab/_qa/len/reroll/{cross-punch_north-west,falling-back-death_north-west,falling-back-death_north,cross-punch_south}/contact.png.
Generations session 6: 0 (running total about 62 of 150). Tool calls used: about 13.
Files changed: overrides len/cross-punch/{north-west,south}, len/falling-back-death/north, len/breathing-idle/south (new f0-f2), len/walk/north; len/taking-punch/south back to committed. No imports.

## Session 7 (len finish, lyle_dillard)
Committed-override check (git ls-files) on len cross-punch/north-east, taking-punch/north, taking-punch/north-west: none committed, so all three were rerolled.
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| len | cross-punch | north-east | f01-f05 | profile face visible | 4 takes (2 x --tries 2); t01, t02, t04 still profile; --accept t03 (back of head on all frames, f4 slightly turned) | 4 | fixed (rebuild pending) |
| len | taking-punch | north | f02,f03 | tan lanyard on back | reroll --tries 2, --accept t01 (no lanyard; fabric texture slightly mottled) | 2 | fixed (rebuild pending) |
| len | taking-punch | north-west | f00-f05 | brown badge patch on back | 4 takes, all with red/yellow/white lanyards on the back, none accepted; then fix --use ai (prompt: seen from behind, plain navy polo, no lanyard/badge/patch) on 0,1,5 then 2,3,4, then align.py feet (shifts 0..-3 px, f3 0,-3) | 4 + 10 + 10 | fixed, patch gone on all 6 frames (rebuild pending) |
| lyle_dillard | all six sheets | - | - | none clear (walk, idle, cross-punch, fall, taking-punch, lead-jab). Minor: falling-back-death SW red tint on hair/neck f02-f06 | - | 0 | judged OK |
Left minor for len: lead-jab NW badge patch, breathing-idle N small lanyard. lyle_dillard sit sheet not scanned.
Sheets: tmp/pixellab/_qa/len/reroll/{cross-punch_north-east,taking-punch_north,taking-punch_north-west}/contact.png; tmp/pixellab/_qa/len/fix_taking-punch_north-west.png
Generations session 7: 30 (running total about 92 of 150).
Files changed: overrides len/cross-punch/north-east, len/taking-punch/north, len/taking-punch/north-west (all new). No imports; characters.json unchanged by me. len: rebuild pending.
Resume from male_spy_v2 (next in batch-3.keys after lyle_dillard).

## Session 8 (male_spy_v2; netherton started)
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| male_spy_v2 | falling-back-death | north | f02-f06 | face + sunglasses on back row | reroll --tries 2, --accept t02 (back of hat/head on all frames; white shirt/tie stripe visible, t01 had a bearded face) | 2 | fixed (rebuild pending) |
| male_spy_v2 | cross-punch | north-east | f01-f05 | face/sunglasses visible | reroll --tries 2, --accept t01 (back of head f01-f03, f04-f05 slight profile, coat colour consistent) | 2 | fixed (rebuild pending) |
| male_spy_v2 | cross-punch/falling/taking/lead-jab | north-west | - | committed overrides; atlas crop checked (tmp/handover/anim-qa/work/spy_nw_atlas.png): back/profile, no clear face | - | 0 | judged OK, left |
| male_spy_v2 | cross-punch | north | f01-f04 | coat lighter brown than rotation | - | 0 | minor, left |
| male_spy_v2 | walk, breathing-idle, taking-punch, lead-jab | - | - | none clear (walk NW f01-f02 small white hand patch, minor) | - | 0 | judged OK |
Sheets: tmp/pixellab/_qa/male_spy_v2/reroll/{falling-back-death_north,cross-punch_north-east}/contact.png
Generations session 8: 4 (running total about 96 of 150). Files changed: overrides male_spy_v2/falling-back-death/north, male_spy_v2/cross-punch/north-east. No imports.
| netherton | falling-back-death | north | f02-f04 | face to camera on back row | reroll --tries 2, --accept t01 (back of head f01-f06, green tie visible like the south row) | 2 | fixed (rebuild pending) |
| netherton | falling-back-death | north-east, north-west | f02-f06 | face up on a fall onto back | - | 0 | minor, left |
| netherton | cross-punch NE/NW, taking-punch NE/NW/S/SW/W, lead-jab NE, breathing-idle S | - | - | committed overrides; qa sheets look fine (taking-punch S f05 has a red badge pip, minor) | - | 0 | judged OK, left |
| netherton | walk, breathing-idle, lead-jab, taking-punch N | - | - | none (idle N f00 tiny card, walk W f02 FACING flag is normal) | - | 0 | judged OK |
Sheet: tmp/pixellab/_qa/netherton/reroll/falling-back-death_north/contact.png. Generations: 2 (session total 6, running about 98 of 150). Files changed: overrides netherton/falling-back-death/north.

### offduty_agent (session 8)
| animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|
| cross-punch | north-west | f00-f05 | glasses/face and lanyard to camera on back row | reroll --tries 2, --accept t02 (back of head all frames; white card strap still visible at shoulder, holds paper like rotation) | 2 | fixed (rebuild pending) |
| walk | north-west | f00-f05 | brighter green shirt than rotation, pink blush on f00 | reroll --tries 2, --accept t01 (matches rotation colour, no blush) | 2 | fixed (rebuild pending) |
| taking-punch | north-west | f02-f05 | glasses/face visible, f00-f01 back | - | 0 | UNFIXED, to do (reroll) |
| taking-punch | north | f00-f03 | slight face twist (FACING flags) | - | 0 | minor, left |
| lead-jab | north-west | f00-f02 | lanyard card on front/side of a back row | - | 0 | UNFIXED, minor |
| falling-back-death | north-west / north-east | f02-f06 | face up on a fall onto back | - | 0 | minor, left |
| falling-back-death north f01, breathing-idle N (FACING flags, committed override on idle N) | - | - | back-facing, flags are the usual | - | 0 | judged OK |
Sheets: tmp/pixellab/_qa/offduty_agent/reroll/{cross-punch_north-west,walk_north-west}/contact.png
Generations session 8 total: 8 (running total about 100 of 150). Files changed: overrides offduty_agent/cross-punch/north-west, offduty_agent/walk/north-west. No imports; characters.json unchanged by me.

## Session 9 (offduty_agent finish, patricia_morgan, ray_hollis, satoshi_nakamoto)
Tally correction: session 8 used 10 generations (not 8), so the running total entering session 9 was about 102.
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| offduty_agent | taking-punch | north-west | f02-f05 | glasses/face visible on back row | none committed (git ls-files empty); reroll --tries 2, --accept t02 (back of head all 6 frames; t01 had a face-ish profile on f04-f05 and a paper) | 2 | fixed (rebuild pending) |
| offduty_agent | lead-jab | north-west | f00-f02 | lanyard card on a back row | none committed; reroll --tries 2, --accept t01 (no lanyard, back of head; t02 held paper in front of face) | 2 | fixed (rebuild pending) |
| patricia_morgan | all six sheets | - | - | none clear. Minor: falling-back-death NW f02-f04 face up on a fall, f01 red ears; cross-punch NW f05 head turns to profile; breathing-idle NW f01-f02 small red/blue face pip; walk SE f01-f05 green sleeve patch | - | 0 | judged OK |
| ray_hollis | cross-punch | north | f01-f03,f05 | face in profile with a blue tear patch on a back row | not committed; reroll --tries 2, --accept t01 (back of head f00-f05; t02 showed face skin on f00-f03) | 2 | fixed (rebuild pending) |
| ray_hollis | cross-punch NE/NW, lead-jab NE/NW | - | f05 | blocky head tilt on the last frame (jerks from the motion) | - | 0 | minor, left (cross-punch NE and lead-jab NE have committed overrides) |
| ray_hollis | others | - | - | falling-back-death NE/NW f00-f01 wide stance seen from behind is fine; taking-punch/idle/walk fine | - | 0 | judged OK |
| satoshi_nakamoto | all six sheets | - | - | none. Hood covers the head on N/NE/NW rows. Minor: falling NE f02-f03 and taking-punch NE f00-f01 show a profile under the hood; breathing-idle E red pip | - | 0 | judged OK |
Sheets: tmp/pixellab/_qa/offduty_agent/reroll/{taking-punch_north-west,lead-jab_north-west}/contact.png; tmp/pixellab/_qa/ray_hollis/reroll/cross-punch_north/contact.png
Generations session 9: 6 (running total about 108 of 150). Files changed: overrides offduty_agent/taking-punch/north-west, offduty_agent/lead-jab/north-west, ray_hollis/cross-punch/north. No imports; characters.json unchanged by me. offduty_agent, ray_hollis: rebuild pending. Sit sheets not viewed for patricia_morgan, ray_hollis, satoshi_nakamoto.
Resume from thandiwe_moyo, then tomasz_wisniewski, yusuf_demir.

## Session 10 (sit sheets for patricia_morgan, ray_hollis, satoshi_nakamoto)
All 8 rows viewed for each. patricia_morgan: sit clean, facing matches rotation on every row, no colour drift. ray_hollis: sit clean (blue shirt consistent, back rows show back of head). satoshi_nakamoto: sit clean (hood up on N/NE/NW, face only on S/E/W rows as in rotation). No defects, 0 generations, no files changed. Running total unchanged, about 108 of 150.
Resume from thandiwe_moyo, then tomasz_wisniewski, yusuf_demir (not started this session; 3 of 25 calls used).

## Session 11 (thandiwe_moyo, tomasz_wisniewski)
Committed overrides checked: thandiwe taking-punch/south; tomasz breathing-idle/north; yusuf breathing-idle/north+south (not touched). All 7 sheets viewed for thandiwe and tomasz, sit included.
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| thandiwe_moyo | all seven sheets | - | - | none clear. Minor: cross-punch NE f04 FACING flag (profile), breathing-idle W f01 flag (profile, fine), falling NE/N face up on a fall | - | 0 | judged OK |
| tomasz_wisniewski | cross-punch | north | f01-f05 | face, beard and lanyard on back row | reroll x2 (4 takes), --accept t04 (t01 face, t02 back but lanyard on back, t03 face) | 4 | fixed (rebuild pending) |
| tomasz_wisniewski | cross-punch | north-west | f01-f05 | face, glasses, lanyard on back row | 4 takes all faced; fix 1,2,3,4,5 --use ai (back of head, no lanyard), align.py feet | 4+10 | fixed (rebuild pending); f00 unchanged |
| tomasz_wisniewski | taking-punch | north-west | f01-f05 | face, glasses, blue shirt on back row | - | 0 | UNFIXED, next |
| tomasz_wisniewski | lead-jab | north-west | f00,f02 | face on back row (f01 fine) | - | 0 | UNFIXED, next |
| tomasz_wisniewski | falling-back-death | north f02-f06, NW f02-f05 | face up, lanyard/tie visible | - | 0 | UNFIXED, minor-to-clear (fall onto back; judge) |
| tomasz_wisniewski | taking-punch / breathing-idle / walk / sit | - | - | taking-punch N f01-f05 back OK; walk, idle, sit clean | - | 0 | judged OK |
Sheets: tmp/pixellab/_qa/tomasz_wisniewski/reroll/cross-punch_north/contact.png, .../reroll/cross-punch_north-west/contact.png, .../fix_cross-punch_north-west.png
Generations session 11: 18 (running total about 126 of 150). Files changed: overrides tomasz_wisniewski/cross-punch/north, tomasz_wisniewski/cross-punch/north-west. No imports; characters.json untouched.

## Session 12 (yusuf_demir, tomasz_wisniewski rerolls)
Committed overrides: yusuf breathing-idle N+S (not touched); tomasz breathing-idle N. None on the strips rerolled. All 7 yusuf sheets viewed, sit included.
| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| yusuf_demir | cross-punch | north-west | f01-f05 | face, lanyard on back row | reroll --tries 2, --accept t02 (back of head on all 6; small lanyard on f01/f03 back, f04 hand patch) | 2 | fixed (rebuild pending) |
| yusuf_demir | falling-back-death | north-west | f01-f05 | face up, lanyard front on back row | reroll --tries 2, --accept t01 (back of head f00-f06; f00 lanyard on back) | 2 | fixed (rebuild pending) |
| yusuf_demir | taking-punch | north-west | f01-f05 | face, beard, belt on back row | reroll --tries 2; t01 faces on 5/6, t02 back on f00/f05 only; none accepted | 2 | UNFIXED residual |
| yusuf_demir | cross-punch | north-east | f01-f05 | profile face with blue eye | reroll --tries 2; both takes still show the face; none accepted | 2 | UNFIXED residual |
| yusuf_demir | cross-punch N f05; falling NE f02-f06; taking-punch NE f02-f05; breathing-idle N f01,f03 (committed override, lanyard on back) | - | - | face/profile or lanyard | - | 0 | residual, not attempted |
| yusuf_demir | walk, lead-jab, sit | - | - | none clear (lead-jab NW f00-f02 back, fine; sit clean) | - | 0 | judged OK |
| tomasz_wisniewski | taking-punch | north-west | f01-f05 | face, glasses | reroll --tries 2; t01 faces, t02 back on f00/f05 only; none accepted | 2 | UNFIXED residual |
| tomasz_wisniewski | lead-jab | north-west | f00,f02 | face on back row | reroll --tries 2; t01 faces on all, t02 back on f01 only (same as current); none accepted | 2 | UNFIXED residual |
| tomasz_wisniewski | falling-back-death | north, north-west | f02-f06 | face up on a fall | - | 0 | residual (not rerolled this session) |
Sheets: tmp/pixellab/_qa/yusuf_demir/reroll/{cross-punch_north-west,taking-punch_north-west,cross-punch_north-east,falling-back-death_north-west}/contact.png; tmp/pixellab/_qa/tomasz_wisniewski/reroll/{taking-punch_north-west,lead-jab_north-west}/contact.png
Generations session 12: 12 (running total about 138 of 150). Files changed: overrides yusuf_demir/cross-punch/north-west, yusuf_demir/falling-back-death/north-west. No imports; characters.json untouched. yusuf_demir, tomasz_wisniewski rebuild pending.
