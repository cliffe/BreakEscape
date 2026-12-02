Resume: batch 5 complete except the_recruiter (blocked: cached export has only breathing-idle; online import refuses on 137 drift frames; awaits the user's rebuild decision). vivian falling NW AI fix viewed by orchestrator: clean back views.

# Batch 5 report (session 1)

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| agent_phantom | taking-punch | north | all | coat paler and hair near-black vs rotation; back-facing though | `reroll agent_phantom taking-punch north --tries 2`: both takes worse (shirtless, green top/trousers); not accepted. Compare: tmp/pixellab/_qa/agent_phantom/reroll/taking-punch_north/contact.png | 2 | judged OK (minor drift), unchanged |
| agent_phantom | lead-jab, cross-punch | north | f01-f05 | coat paler, side of face visible (partial turn). Both already have overrides | none | 0 | judged OK (known template pattern, not full front face) |
| agent_phantom | falling-back-death | south-west | f00-f01 | FACING flag; profile-ish stand frames | none | 0 | judged OK |
| athena | all | all | | hologram, monochrome cyan by design. N taking-punch has a small orange dot near the head (f00-f05), falling N shows bald ball head (top-down fall view); cross-punch NE white patches | none | 0 | judged OK / minor, unfixed |

Keys checked, no real issues: agent_phantom, athena.
Total generations this session: 2.
Files changed: none (reroll takes only in tmp/pixellab/_qa). tools/pixellab_characters.json unchanged.
Unfixed: ernesto_bautista (no cached export); athena taking-punch north orange dot (minor).
Remaining keys: cody_old_coyote .. vivian_ashby (all but ernesto_bautista).
Note: the shared scratchpad comp.py was overwritten by another agent; use a per-batch subfolder.


## Session 2

ernesto_bautista had no export; ran `import ernesto_bautista --force` (online, free, atlas diff only the rebuilt png).

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| ernesto_bautista | cross-punch | north-west | f01-f04 | white badge square on the back, f05 head a hollow outline | `reroll ... --tries 2`, `--accept t02` (clean, holster visible). Compare: tmp/pixellab/_qa/ernesto_bautista/reroll/cross-punch_north-west/contact.png | 2 | fixed, atlas rebuilt, new qa sheet checked |
| ernesto_bautista | walk NE f01 white patch on shoulder; lead-jab N f01 white speck; lead-jab NE holds a radio | | | minor | none | 0 | judged OK / minor, unfixed |
| cody_old_coyote | falling-back-death | north | f02-f06 | face visible on back-facing row | `reroll ... --tries 2`, `--accept t01` (mostly back-facing; f05-f06 slight face). Compare: tmp/pixellab/_qa/cody_old_coyote/reroll/falling-back-death_north/contact.png | 2 | fixed, rebuild pending (pose cache) |
| cody_old_coyote | falling-back-death | north-west | f02-f06 | face visible on back-facing row | `reroll ... --tries 2`, `--accept t02` (hair covers face). Compare: tmp/pixellab/_qa/cody_old_coyote/reroll/falling-back-death_north-west/contact.png | 2 | fixed, rebuild pending (pose cache) |
| cody_old_coyote | lead-jab, cross-punch, taking-punch | north | | braid missing, plain bun-like hair; yellow badge/belt details vary | none | 0 | judged OK / minor, unfixed |
| david_osei | cross-punch | north | f02-f05 | tie and ID badge drawn on the back | `reroll ... --tries 2`, `--accept t02` (clean; small grey patch f04). Compare: tmp/pixellab/_qa/david_osei/reroll/cross-punch_north/contact.png | 2 | fixed, rebuild pending (pose cache) |
| david_osei | falling-back-death | north-east | f02-f06 | face with orange eyes shown on back-facing row | none (budget kept, odd top-down fall) | 0 | unfixed, minor |
| david_osei | taking-punch | south | f05 | FACING flag, hand to chin | none | 0 | judged OK |

Offline import for cody_old_coyote and david_osei refused: drift is only `pose_*` missing in rebuild (24 frames each). Per coordinator rule: no --adopt, no --ignore-drift, overrides kept, status "rebuild pending (pose cache)". Their atlases are not rebuilt; the new sheets for these two are unverified beyond the reroll compare images.

Generations this session: 8 (2 ernesto, 4 cody, 2 david). Running total: 10.
Files changed: public/break_escape/assets/characters/ernesto_bautista.png (rebuilt); overrides added: tools/pixellab_overrides/ernesto_bautista/cross-punch/north-west, cody_old_coyote/falling-back-death/north and north-west, david_osei/cross-punch/north. tools/pixellab_characters.json changed (ernesto_bautista re-recorded).

## Session 3 (female_nurse1_v2, partial; stopped at tool-call limit)

No import run (coordinator rule). Rebuild pending (overrides added, atlas not rebuilt).

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| female_nurse1_v2 | cross-punch | north | f01-f05 | front face visible, pale skin, black hair | reroll --tries 2, accept t02 (back-facing). tmp/pixellab/_qa/female_nurse1_v2/reroll/cross-punch_north/contact.png | 2 | fixed, rebuild pending |
| female_nurse1_v2 | falling-back-death | north | f02-f06 | face visible on back row | reroll --tries 2, accept t02 (head turned away). .../falling-back-death_north/contact.png | 2 | fixed, rebuild pending |
| female_nurse1_v2 | falling-back-death | north-east | f02-f06 | face visible, pale skin | reroll --tries 2, accept t01 (mostly hair; f04-f06 slight face). .../falling-back-death_north-east/contact.png | 2 | fixed, rebuild pending |
| female_nurse1_v2 | taking-punch | north-west | f01-f04 | face, bright ponytail on back-facing row | 4 takes, accept t03 (clean back view). .../taking-punch_north-west/contact.png | 4 | fixed, rebuild pending |

Still open, not yet attempted (see Resume line): taking-punch east/south and cross-punch east have pale/light skin vs the dark-skinned rotation; lead-jab north, taking-punch north and walk north show a stethoscope chain on the back (f01-f04); cross-punch north-west f05 and north-east look fine. Judged minor: sit, breathing-idle (sit sheet not viewed).

Generations this session: 10. Running total: 20.
Files changed: overrides added under tools/pixellab_overrides/female_nurse1_v2/{cross-punch/north, falling-back-death/north, falling-back-death/north-east, taking-punch/north-west}.

## Session 4 (female_nurse1_v2 finished; ffion_rees started; stopped at tool-call limit)

No import run. All rebuild pending.

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| female_nurse1_v2 | taking-punch | east | f00-f05 | pale/light skin vs dark rotation | reroll --tries 2, accept t01. .../reroll/taking-punch_east/contact.png | 2 | fixed, rebuild pending |
| female_nurse1_v2 | taking-punch | south | all | current is dark-skinned, front-facing; takes no better | none | 2 | judged OK (2 takes discarded) |
| female_nurse1_v2 | cross-punch | east | f00-f05 | pale/light skin | reroll --tries 2, accept t02. .../reroll/cross-punch_east/contact.png | 2 | fixed, rebuild pending |
| female_nurse1_v2 | lead-jab | north | f00-f02 | stethoscope chain on the back | reroll --tries 2, accept t02 (faint line f01). .../reroll/lead-jab_north/contact.png | 2 | fixed, rebuild pending |
| female_nurse1_v2 | taking-punch | north | f00-f05 | stethoscope chain on the back | reroll --tries 2, accept t02 (clean). .../reroll/taking-punch_north/contact.png | 2 | fixed, rebuild pending |
| female_nurse1_v2 | walk | north | f00-f05 | stethoscope chain on the back | reroll --tries 2, accept t02 (tiny neck line f02-f03). .../reroll/walk_north/contact.png | 2 | fixed, rebuild pending |
| ffion_rees | taking-punch | north | f00-f05 | face fully visible, no ponytail visible, on back-facing row | 4 takes (t01-t04 all show face); accepted t03 (hair/bun toward camera f00-f03, slight face f04-f05). .../ffion_rees/reroll/taking-punch_north/contact.png | 4 | partly fixed; still needs `fix ... --use ai` ("seen from behind, back of head only, long ponytail down back") then align.py feet |
| ffion_rees | lead-jab | north | f00-f02 | head turned, partial face | not yet examined closer | 0 | open |
| ffion_rees | cross-punch | north | f03, f05 | partial face | none | 0 | minor |
| ffion_rees | other rows | | | many already carry earlier overrides (fix_* sheets exist); walk, breathing-idle, falling-back-death look OK; taking-punch NE f02 FACING flag (back-facing, arm raised, fine) | none | 0 | judged OK |

Generations this session: 16 (female_nurse1_v2 12 incl. 2 discarded south takes, ffion_rees 4). Running total: 20 + 16 = 36.
Files changed: overrides added under tools/pixellab_overrides/female_nurse1_v2/{taking-punch/east, cross-punch/east, lead-jab/north, taking-punch/north, walk/north} and tools/pixellab_overrides/ffion_rees/taking-punch/north.

## Session 5

No import run. All rebuild pending.

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| ffion_rees | taking-punch | north | f00-f05 | face / bun toward camera | `fix ... 4 --use ai` then `0,1,2,3,5` with prompt "seen from behind: back of the head only, no face, long ponytail down her back, same clothes". align.py feet run (shifts 0..3 px). Sheet: tmp/pixellab/_qa/ffion_rees/fix_taking-punch_north.png | 60 | fixed (clean back view with ponytail), rebuild pending |
| ffion_rees | lead-jab | north | f00-f02 | partial face (purple eye), green collar | `fix ... 0,1,2 --use ai`, prompt as above plus "no green collar or lanyard"; align.py feet (shifts -5..0 px). Sheet: .../fix_lead-jab_north.png | 30 | fixed, rebuild pending |
| ffion_rees | cross-punch | north | f03, f05 | slight face | none (budget) | 0 | minor, unfixed |
| graham_whitfield | all six + sit not viewed | | | all N/NE/NW rows back-facing, colours consistent; taking-punch NE slightly side-on | none | 0 | judged OK |
| hashchain_guard | cross-punch | north-west | f00, f03-f05 | front face, white shirt and orange chain shown on back-facing row | `reroll ... --tries 2`, `--accept t02` (clean back view, holding paper). Compare: tmp/pixellab/_qa/hashchain_guard/reroll/cross-punch_north-west/contact.png | 2 | fixed, rebuild pending |
| hashchain_guard | cross-punch | south-west | f00,f01,f02,f04,f05 | black-haired different person (hair colour/identity wrong) | `reroll ... --tries 2` started, takes not yet reviewed (job was still running at hand-off) | 2 | OPEN, see Resume line |
| hashchain_guard | cross-punch | north-east | f00-f03,f05 | holds white paper, face turned slightly | none | 0 | minor, unfixed |
| hashchain_guard | other five sheets | | | walk NW flagged FACING f00-f03,f05 but back-facing, clipboard; lead-jab NW FACING flags back-facing; falling N/NE/NW show top-down bald head (odd but template pattern) | none | 0 | judged OK |

Generations this session: 94 (ffion 90, hashchain 4). Running total: 36 + 94 = 130.
Files changed: overrides under tools/pixellab_overrides/ffion_rees/{taking-punch/north, lead-jab/north}, hashchain_guard/cross-punch/north-west.


## Session 6

Previous SW job had died (only t01 existed, no contact sheet); reran `reroll hashchain_guard cross-punch south-west --tries 2` in the foreground (new t02, t03; old t01 kept).

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| hashchain_guard | cross-punch | south-west | f00,f01,f02,f04,f05 | black-haired different person | reroll, `--accept t01` (bald, beard, clipboard; t02 f05 odd eyes, t03 slightly greyer). Compare: tmp/pixellab/_qa/hashchain_guard/reroll/cross-punch_south-west/contact.png | 2 (+2 earlier) | fixed, rebuild pending |
| james_mercer | all seven sheets | | | N/NE/NW rows back-facing; colours consistent; cross-punch NW f00/f05 and NE f05 show a sliver of face; falling N/NE/NW top-down bald ball head (template pattern) | none | 0 | judged OK / minor |

Generations this session: 2 (total 132). Files changed: tools/pixellab_overrides/hashchain_guard/cross-punch/south-west added. No import run.
| kemal_aydin | all seven sheets | | | N/NW rows back-facing, colours consistent; NE punches (cross/lead/taking) show a side-profile face (partial turn, template pattern); falling N/NE/NW top-down head | none | 0 | judged OK / minor |

Session 6 final: 2 generations (total 132 of 250). Hard stop at tool-call limit; next key lisa_park.

## Session 7 (lisa_park done; male_hacker_hood_v2 in progress)

No import run. All rebuild pending.

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| lisa_park | lead-jab | north | f00, f02 | blue lanyard and badge on the back | reroll --tries 2, accept t01 (clean). tmp/pixellab/_qa/lisa_park/reroll/lead-jab_north/contact.png | 2 | fixed, rebuild pending |
| lisa_park | falling-back-death | north | f02-f06 | face and blue lanyard on back-facing row (top-down fall template) | 4 takes (t01-t04) all show a face; accepted t02 (no lanyard, still face). .../reroll/falling-back-death_north/contact.png | 4 | partly fixed (lanyard gone, face remains), rebuild pending |
| lisa_park | falling-back-death | north-east, north-west | f02-f06 | face and lanyard, same template pattern | none (north took 4 takes without clearing it) | 0 | unfixed, minor |
| lisa_park | cross-punch | NE, NW | f04 | side profile with lanyard | none | 0 | minor |
| lisa_park | taking-punch | north | f00-f05 | light collar patches at neck | none | 0 | minor |
| lisa_park | walk, breathing-idle, sit | all | | consistent | none | 0 | judged OK |

Generations this session so far: 6 (running total 138 of 250).
Files changed: overrides added under tools/pixellab_overrides/lisa_park/{lead-jab/north, falling-back-death/north}.

| male_hacker_hood_v2 | falling-back-death | north-east | f01-f06 | outfit slightly bluer navy than the dark-grey rotation | `reroll ... --tries 2`: both takes similar, none clearly better; not accepted. tmp/pixellab/_qa/male_hacker_hood_v2/reroll/falling-back-death_north-east/contact.png | 2 | judged OK (minor drift), unchanged |
| male_hacker_hood_v2 | all other sheets | | | faceless hood, N/NE/NW back-facing, colours consistent; walk west f02 FACING flag is a normal profile; sit east FACING flag fine | none | 0 | judged OK |

| marcus_hale | all six sheets | | | N/NE/NW rows back-facing (grey hatch at nape matches the rotation); red tie and belt buckle vary across punches (open coat); falling south smoke puffs; lead-jab west f01 holds a red item | none | 0 | judged OK / minor |

Session 7 total: 8 generations (lisa_park 6, male_hacker_hood_v2 2); running total 140 of 250. No import run.
Files changed: tools/pixellab_overrides/lisa_park/{lead-jab/north, falling-back-death/north} added. lisa_park atlas rebuild pending. tools/pixellab_characters.json unchanged this session.
Hard stop at tool-call limit.

## Session 8

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| lisa_park | falling-back-death | north, north-east, north-west | f02-f06 | face and lanyard on back rows | `fix ... 2,3,4,5,6 --use ai --prompt "seen from behind, falling backwards: back of the head only with hair covering the whole head, no face visible, no lanyard, no badge, same clothes as the rotation"` (10 gens each), then `align.py ... sil`. Sheets: tmp/pixellab/_qa/lisa_park/fix_falling-back-death_{north,north-east,north-west}.png | 30 | fixed (clean back views), rebuild pending. Note: NW had 7 committed override files already (git ls-files rule applied after the NW run had started); the new NW override replaces them in the working tree, so check the diff when committing |

Generations so far this session: 30 (running total 170 of 250).

| niamh_doherty | cross-punch | north | f00-f04 | face (blue eyes) visible on back row | `fix ... 0,1,2,3,4 --use ai --prompt "seen from behind: back of the head only with long dark-red hair covering the whole head, no face visible, same green jacket and jeans as the rotation"` + align.py feet. tmp/pixellab/_qa/niamh_doherty/fix_cross-punch_north.png | 10 | fixed, rebuild pending |
| niamh_doherty | falling-back-death | north, north-east, north-west | f02-f06 | face on back rows (no committed overrides) | same prompt plus ", falling backwards", frames 2-6, align.py sil. Sheets: .../fix_falling-back-death_{north,north-east,north-west}.png | 30 | fixed, rebuild pending |
| niamh_doherty | walk, lead-jab, breathing-idle, taking-punch, cross-punch other dirs | | | colours consistent; walk north f01-f05 trousers slightly purple-navy; taking-punch north f02-f03 short-haired back view (odd, left); lead-jab NW f02 short hair; falling south-west is front-facing (fine); sit not viewed | none | 0 | judged OK / minor |

Session 8 total: 70 generations (lisa_park 30, niamh_doherty 40); running total 210 of 250. No import run. Files changed: overrides under tools/pixellab_overrides/lisa_park/falling-back-death/{north,north-east,north-west} and niamh_doherty/{cross-punch/north,falling-back-death/{north,north-east,north-west}}. tools/pixellab_characters.json unchanged. Hard stop at tool-call limit.

## Session 9

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| niamh_doherty | sit | all | | viewed: consistent (west FACING flag is a normal profile) | none | 0 | judged OK |
| operative_cipher | falling-back-death | north, north-east | f02-f06 | face on back rows | `fix ... 2,3,4,5,6 --use ai --prompt "seen from behind, falling backwards: back of the head only with black hair covering the whole head, no face visible, same navy shirt and trousers as the rotation"` + align.py sil. Sheets: tmp/pixellab/_qa/operative_cipher/fix_falling-back-death_{north,north-east}.png | 20 | fixed, rebuild pending |
| operative_cipher | falling-back-death | north-west | f04-f05 | face | same prompt, frames 4,5 + align.py sil. .../fix_falling-back-death_north-west.png | about 4 | fixed, rebuild pending |
| operative_cipher | all other sheets | | | colours consistent, N/NE/NW back-facing; falling-back-death south already has a committed override (left alone) | none | 0 | judged OK |
| operative_cipher | sit, breathing-idle, walk, punches | | | fine | none | 0 | judged OK |

Operative_cipher done. Generations so far this session about 24 (running total about 234 of 250). No import run. Overrides added: tools/pixellab_overrides/operative_cipher/falling-back-death/{north,north-east,north-west}.

| pieter_vos | cross-punch | north | f00-f05 | bare back and black belt (coat missing, shirtless look) | `reroll --tries 2`, `--accept t02` (coat covers back). Compare: tmp/pixellab/_qa/pieter_vos/reroll/cross-punch_north/contact.png | 2 | fixed, rebuild pending |
| pieter_vos | cross-punch, lead-jab | NE, NW | f00-f03 | side-profile face (blue eye) on NE punches; NW coat short with belt (lead-jab NW and taking-punch N, falling NW, walk NW already have committed overrides, left alone) | none | 0 | minor, unfixed |
| pieter_vos | falling-back-death | north, NE | f02-f06 | top-down fall, bald-looking grey head | none | 0 | judged OK (template pattern) |
| pieter_vos | walk, breathing-idle, sit | all | | consistent | none | 0 | judged OK |

pieter_vos done. Session 9 generations so far about 26 (running total about 236 of 250). Override added: tools/pixellab_overrides/pieter_vos/cross-punch/north. No import run.

| ruth_adeyemi | falling-back-death | north | f02-f06 | face and yellow shirt on back row | `fix ... 2,3,4,5,6 --use ai --prompt "seen from behind, falling backwards: back of the head only with short black hair covering the whole head, no face visible, same black suit as the rotation, no yellow shirt visible"` + align.py sil. tmp/pixellab/_qa/ruth_adeyemi/fix_falling-back-death_north.png | 10 | fixed (clean back views), rebuild pending |
| ruth_adeyemi | cross-punch | north | f01-f04 | face with glasses visible on back row | `reroll --tries 2`: both takes worse (front-facing, yellow shirt); not accepted. .../reroll/cross-punch_north/contact.png | 2 | unfixed (budget) |
| ruth_adeyemi | falling-back-death | NE, NW | f02-f04 | face with glasses, yellow shirt | none (budget) | 0 | unfixed |
| ruth_adeyemi | lead-jab/taking-punch NE, cross-punch NE/NW | | | partial faces, yellow shirt on NW cross-punch | none | 0 | minor, unfixed |
| ruth_adeyemi | walk, breathing-idle, sit | all | | consistent | none | 0 | judged OK |

Session 9 total: 38 generations (operative_cipher 24, pieter_vos 2, ruth_adeyemi 12); running total about 248 of 250. No import run. Override added: tools/pixellab_overrides/ruth_adeyemi/falling-back-death/north. tools/pixellab_characters.json unchanged. Tool-call count about 20.

## Session 10

| key | animation | dir | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| sidhu_selvarajan | falling-back-death | north | f02-f06 | bearded face on back row | reroll --tries 2, accept t01 (back of head). tmp/pixellab/_qa/sidhu_selvarajan/reroll/falling-back-death_north/contact.png | 2 | fixed, rebuild pending |
| sidhu_selvarajan | falling-back-death | north-east | f02-f06 | face | reroll --tries 2, accept t01 (mostly hair). .../falling-back-death_north-east/contact.png | 2 | fixed, rebuild pending |
| sidhu_selvarajan | falling-back-death | north-west | f00-f06 | front-facing f00-f01 and face | reroll --tries 2, accept t02 (all back/hair). .../falling-back-death_north-west/contact.png | 2 | fixed, rebuild pending |
| sidhu_selvarajan | cross-punch/lead-jab/taking-punch NE, NW | | | partial side-profile faces (template pattern); east strips already overridden (east rot is a stale different person) | none | 0 | minor, unfixed |
| sidhu_selvarajan | walk, breathing-idle, sit | all | | consistent | none | 0 | judged OK |
| the_recruiter | all | | | cached export held only breathing-idle; `import the_recruiter --force` refused (137 hand-edited frames not saved as overrides; drift). Not adopted, not ignored, per rules | none | 0 | UNCHECKED, blocked: needs coordinator decision on `drift_audit --adopt` |
| vivian_ashby | falling-back-death | north | f02-f06 | face (green eyes) on back row | reroll --tries 2, accept t02 (clean back view, hat and hair). .../vivian_ashby/reroll/falling-back-death_north/contact.png | 2 | fixed, rebuild pending |
| vivian_ashby | falling-back-death | north-west | f02-f06 | face (green eyes, red mouth) on back row | reroll --tries 2: t01 still face, t02 loses hat and shows face; not accepted. Then `fix ... 2,3,4,5,6 --use ai --prompt "seen from behind, falling backwards: back of the head only with auburn hair under the navy fedora, no face visible, same navy coat and trousers as the rotation"` (about 10 gens) + align.py sil. Sheet: tmp/pixellab/_qa/vivian_ashby/fix_falling-back-death_north-west.png (NOT yet viewed) | 14 | pending view |
| vivian_ashby | taking-punch | north | f00-f05 | green eye at side of face, partial turn | none | 0 | minor, unfixed |
| vivian_ashby | cross-punch | north-east, north-west | f00-f04 | green eye / side face; NE hair-edge | none | 0 | minor, unfixed |
| vivian_ashby | lead-jab, walk, breathing-idle | all | | consistent (lead-jab NW holds a lit cigarette, fine); falling NE faint face, template pattern | none | 0 | judged OK / minor |

Session 10 generations: about 26 (sidhu 6, vivian 4 rerolls + about 10 AI fix = 14, plus rounding). Running total about 268 of 290. No import run except the refused the_recruiter attempt. Files changed: overrides added under tools/pixellab_overrides/sidhu_selvarajan/falling-back-death/{north,north-east,north-west}, vivian_ashby/falling-back-death/{north,north-west}. tools/pixellab_characters.json was already modified before this session. Hard stop at tool-call limit.
