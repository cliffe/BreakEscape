Resume: sweep A does items 6-12, sweep B does items 13-19 (each budget 65; sweep total cap now 190). Each session appends its own results under a "Sweep A" or "Sweep B" heading.

# Residual AI sweep (budget 100 generations; stop at 100 even mid-list)

Priority list. Each item: confirm the defect on its current sheet (and the committed atlas if `git ls-files tools/pixellab_overrides/<key>/<anim>/<dir>` lists committed files), then `fix <key> <anim> <dir> <frames> --use ai --prompt "<specific back-view prompt>"`, view the before/after sheet, then `align.py <key> <anim> <dir> feet|sil <frames>` (feet for punches, sil for falls; 60px keys only). Log cost from the command output.

1. sarah_mitchell cross-punch north-west f01-f03 and lead-jab north-west f00-f01: these are currently copies of f00 (frozen motion) from an earlier free fix. First move those override PNGs (only the copied frames, uncommitted ones from today) into tmp/delete/sweep/sarah_mitchell/ so the original poses come back, check the sheet shows the original frames (with a gold chain on the back), then AI-fix those frames: "seen from behind: back of navy t-shirt, no necklace, chain or pendant visible, back of head only".
2. priya_raghavan cross-punch north-west f00,f01,f05 (face on back row).
3. priya_raghavan falling-back-death north-west f02-f04 (face).
4. priya_raghavan taking-punch north-west f02-f03 (face).
5. tomasz cross-punch north-east (face, 3 rerolls failed).
6. ruth_adeyemi cross-punch north (face).
7. lord cross-punch north-west (face).
8. dani_okonkwo north-west punches (3/4 face): the worst one strip.
9. delphine_arvanitis cross-punch north-west.
10. lorna_easton cross-punch north-west.
11. nilesh_solanki taking-punch north-west.
12. pierce falling-back-death east: blue jeans; her rotation has dark grey trousers ("dark charcoal trousers, black jacket").

Skip priya_s taking-punch NW (an AI fix there was refused by the auto-mode classifier; don't retry it).
13. thomas_park falling-back-death north-west f04-f06 (face on back row).
14. the_architect taking-punch north-west: floating panel/bar artefacts. Try `reroll --tries 2` first (never tried), then AI fix if still there.
15. the_architect cross-punch north-west: glowing blue eyes on a back row.
16. yusuf_demir cross-punch north-east (face after 2 takes).
17. yusuf_demir taking-punch north-west (face after 2 takes).
18. tomasz_wisniewski taking-punch north-west (face; 4 takes failed).
19. zainab_hussain cross-punch north-west f00-f05: badge on her back and an orange patch on the leg; keep the back-of-hood poses. Prompt: "seen from behind: navy hoodie back, hood up, no badge or lanyard, dark trousers, no orange".

## Session 1 results (running tally: 60 of 100 generations; every key "rebuild pending", no import run)
Q = tmp/pixellab/_qa/<key>/
1. sarah_mitchell: moved 5 copied override PNGs (cross-punch NW f01-03, lead-jab NW f00-01) to tmp/delete/sweep/sarah_mitchell/. `fix cross-punch north-west 1,2,3 --use ai` (10 gens) + `fix lead-jab north-west 0,1 --use ai` (10 gens), prompt "Seen from behind: back of navy t-shirt, no necklace, chain or pendant..." Aligned (feet). Sheets Q fix_cross-punch_north-west.png, fix_lead-jab_north-west.png. FIXED (back view, no chain; cross-punch f01 unshifted).
2. priya_raghavan cross-punch NW f0,1,5 `--use ai` (10 gens), aligned feet. Q fix_cross-punch_north-west.png. FIXED (back of head, braid).
3. priya_raghavan falling-back-death NW f2-4 `--use ai` (10 gens), aligned sil. Q fix_falling-back-death_north-west.png. FIXED.
4. priya_raghavan taking-punch NW f2,3 `--use ai` (10 gens), aligned feet. Q fix_taking-punch_north-west.png. FIXED.
5. tomasz cross-punch NE f0-4 `--use ai` (10 gens), prompt "Seen from behind: dark grey hoodie... no face, no beard", aligned feet (shifts -3 to -8 px x). Q tomasz/fix_cross-punch_north-east.png. FIXED for facing; poses now read as straight back view rather than 3/4, acceptable.
Note: each ai call cost 10 generations regardless of frame count (not ~20).

## Sweep B results (62 of 65 generations; every key "rebuild pending", no import run)
Q = tmp/pixellab/_qa/<key>/ ; all fixes `fix ... --use ai` (10 gens each), then align.py (feet for punches, sil for falls)
13. thomas_park falling-back-death NW f4,5,6 `--use ai` prompt "Seen from behind: back of head with dark hair only, no face..." (10 gens), aligned sil. Q fix_falling-back-death_north-west.png. FIXED (face gone, back of head).
14. the_architect taking-punch NW (committed overrides exist): `reroll --tries 2` (2 gens). Both takes worse (t01 blue panels, t02 grey background blocks); none accepted. Floating bar still on the current strip. AI fix NOT run (budget kept for faces). Sheet Q reroll/taking-punch_north-west/contact.png. UNFIXED (minor).
15. the_architect cross-punch NW f0-5 `--use ai` "Seen from behind: back of a bald-looking dark head only, no glowing blue eyes..." (10 gens), aligned feet. Q fix_cross-punch_north-west.png. FIXED (no eyes, back of head).
16. yusuf_demir cross-punch NE f0-4 `--use ai` "Seen from behind, three-quarter back view: dark grey sweater back... no face, no beard" (10 gens), aligned feet. Q fix_cross-punch_north-east.png. FIXED (reads as near-pure back/side-back; acceptable).
17. yusuf_demir taking-punch NW f0-5 `--use ai` "Seen from behind: ... no face, no beard, no lanyard or badge" (10 gens), aligned feet. Q fix_taking-punch_north-west.png. FIXED (back of head, belt kept dark).
18. tomasz_wisniewski taking-punch NW f0-5 `--use ai` "Seen from behind: brown jacket back, grey hair... no face, no glasses, no tie" (10 gens), aligned feet. Q tomasz_wisniewski/fix_taking-punch_north-west.png. FIXED.
19. zainab_hussain cross-punch NW f0-5 `--use ai` "Seen from behind: navy hoodie back, hood up, no badge or lanyard, dark trousers, no orange" (10 gens), aligned feet. Q zainab_hussain/fix_cross-punch_north-west.png. FIXED (no badge, no orange).
Not noticed in passing: yusuf_demir taking-punch NE also shows a face (not in my list).
Sweep B: resume from item 14 (only if 10+ spare generations: `fix the_architect taking-punch north-west 0-5 --use ai` to remove the floating bar; its strip has committed overrides, judge from the atlas first).
20. yusuf_demir taking-punch north-east (face; found by sweep B). Spare-budget candidates after A and batch 2 finish: item 14 then 20.

## Sweep A (items 6-12; 60 of 65 generations; every key "rebuild pending", no import run)
Q = tmp/pixellab/_qa/<key>/ . Each `fix --use ai` cost 10 generations. No committed overrides on the strips touched (ruth cross-punch north, lord/delphine/lorna cross-punch NW, nilesh taking-punch NW, dani cross-punch NW all clean in git). All aligned with align.py feet.
6. ruth_adeyemi: `fix ruth_adeyemi cross-punch north 0,1,2,3,4 --use ai --prompt "Seen from behind: black blazer back, short black hair only, no face/glasses/yellow top/lanyard"`; 10 gens; Q fix_cross-punch_north.png. FIXED (back of head, no face).
7. lord: `fix lord cross-punch north-west 0,1,2,3,4 --use ai` (prompt: back of orange jacket, long dark hair covering head, no lanyard); 10 gens; Q fix_cross-punch_north-west.png. FIXED.
8. dani_okonkwo: `fix dani_okonkwo cross-punch north-west 0,1,2,3,4,5 --use ai` (back of navy vest, short curly hair, no face); 10 gens; Q fix_cross-punch_north-west.png. FIXED. Other NW punch strips (lead-jab, taking-punch) not checked this session.
9. delphine_arvanitis: `fix delphine_arvanitis cross-punch north-west 0,1,2,4 --use ai` (back of black blazer, hair bun, no face); 10 gens; Q fix_cross-punch_north-west.png. FIXED (f3 left as original, already back view).
10. lorna_easton: `fix lorna_easton cross-punch north-west 0,1,2,3,4 --use ai` (maroon blazer back, blonde hair, no badge/tag on trousers); 10 gens; Q fix_cross-punch_north-west.png. FIXED (red tag gone from f0-3).
11. nilesh_solanki: `fix nilesh_solanki taking-punch north-west 0,1,2,3,5 --use ai` (blue shirt back, black hair, no glasses/lanyard); 10 gens; Q fix_taking-punch_north-west.png. FIXED (faces and back lanyard gone).
12. pierce falling-back-death east: NOT DONE. Only 5 generations left in the sweep budget (an ai fix costs 10). Note: pierce has 7 committed overrides in falling-back-death/east, so check the committed atlas (not the qa sheet) for blue jeans before fixing; qa sheet f0-f6 east shows blue jeans.
Sweep A: resume from item 12
