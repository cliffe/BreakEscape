batch complete. Open residuals: priya_s taking-punch NW (AI fix denied by classifier), priya_s cross-punch NW/N/NE; nilesh_solanki taking-punch NW + lead-jab NW; bernie_nwosu taking-punch N/NW; sarah_kim minors. See Session 12.

# Batch 1 report (session 1)

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| abena_asante | taking-punch | NE | 2,3 | face turned to camera | fix --use frame:1 / frame:4 | 0 | fixed (rebuild pending, pose cache) |
| abena_asante | lead-jab | S | 0-2 | orange shirt, pale belly strip, glasses lost | reroll --tries 2, accept t02 | 2 | fixed (rebuild pending) |
| abena_asante | falling-back-death | NE/N/NW | - | tumbling, slight face turn | not touched (stock pattern) | 0 | judged OK |
| agnieszka_duda | falling-back-death | NW | 0-6 | face + white shirt shown on back view | reroll, accept t02 | 2 | fixed (rebuild pending) |
| agnieszka_duda | falling-back-death | NE | 2-6 | face to camera | reroll, accept t01 | 2 | fixed (rebuild pending) |
| agnieszka_duda | falling-back-death | N | 2-6 | face to camera | reroll, accept t02 | 2 | fixed (rebuild pending) |
| agnieszka_duda | taking-punch | NE/N | - | small hair clip on N, mild turn | - | 0 | judged OK |
| bernie_nwosu | taking-punch | NE | 1-5 | face/teal vest shown, off-model | reroll 2 takes, accept t02 | 2 | fixed (rebuild pending) |
| bernie_nwosu | taking-punch | S | 2-5 (and f0) | glasses added | reroll accept t01, then fix f0 frame:1 | 2 | fixed (rebuild pending) |
| bernie_nwosu | taking-punch | N / NW | - | profile faces, teal tints in rerolls | 2 takes each looked worse, kept current | 4 | unfixed (minor) |
| bernie_nwosu | falling-back-death | NE | 0-6 | pale blue shirt, teal trousers | reroll accept t02 (teal vest, still shows face while tumbling) | 2 | partly fixed |
| bernie_nwosu | falling-back-death | NW | 0-6 | pale blue shirt, teal trousers, face on f0-1 | reroll accept t01 (dark vest, back-facing start) | 2 | fixed (rebuild pending) |
| bernie_nwosu | falling-back-death | N | 0-6 | white shirt | reroll accept t02 (grey) | 2 | fixed (rebuild pending) |
| bernie_nwosu | cross-punch | NE | 1-5 | white shirt, blue jeans | reroll accept t02 (grey) | 2 | fixed (rebuild pending) |
| bernie_nwosu | cross-punch | N | 1-5 | white shirt, blue trousers | reroll accept t02 (grey, navy trousers) | 2 | fixed (rebuild pending) |
| bernie_nwosu | cross-punch | NW | - | lighter shirt only | 2 takes worse (teal/blue), kept current | 2 | judged OK |
| bernie_nwosu | cross-punch | S | 4 | back of head | fix --use frame:3 | 0 | fixed (rebuild pending) |

Notes: no import / drift audit run (classifier block; offline import for abena and agnieszka stopped on "pose_* missing in rebuild", so all three keys are "rebuild pending (pose cache)"). Fixes judged from reroll contact sheets only; after rebuild, recheck bernie falling-back-death NE and taking-punch N/NW, and bernie cross-punch N/NE/S.
Before/after sheets: tmp/pixellab/_qa/<key>/fix_*.png and tmp/pixellab/_qa/<key>/reroll/<template>_<dir>/contact.png.
Generations this session: abena 2, agnieszka 6, bernie 22 = 30 of 150.
Files changed: tools/pixellab_overrides/{abena_asante,agnieszka_duda,bernie_nwosu}/... (new or replaced frames). Atlases not rebuilt by me. tools/pixellab_characters.json: not touched by me (shows modified from other agents).
Also: hodan_warsame and kevin_park have no cached export (need `import <key> --force` before qa).

## Session 2

Pre-check: Session 1 used no `fix --use ai` (rerolls and `--use frame:` only), so no align.py run was needed. All Session 1 sheets were viewed.

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| dani_okonkwo | taking-punch | NW | 0-5 | whole strip faces camera, open vest shows white shirt front | reroll 4 takes (t01-t04) all face camera; accepted t01 (f0 back, vest closed, less frontal) | 4 | partly fixed (rebuild pending) |
| dani_okonkwo | cross-punch | NW | 1-5 | face + white shirt front on back row | reroll 2 takes, accepted t02 (f0 and f4 back-facing, closed vest, f2-5 still 3/4) | 2 | partly fixed (rebuild pending) |
| dani_okonkwo | cross-punch | NE | 1-5 | face in profile with eye, gold badge f4 | reroll 2 takes, accepted t01 (more hair/back of head, no badge) | 2 | fixed (rebuild pending) |
| dani_okonkwo | falling-back-death | SW | 0-1 | flagged FACING: profile/back instead of toward camera | not touched | 0 | unfixed (minor; needs frame-level AI or reroll) |
| dani_okonkwo | taking-punch | NE | 2-3 | face turned to camera | not touched | 0 | unfixed (minor, stock pattern) |
| dani_okonkwo | falling-back-death | N/NE/NW | - | tumbling, slight face turns | stock pattern | 0 | judged OK |
| dani_okonkwo | lead-jab, walk, breathing-idle, taking-punch SE f5 | - | - | FACING flags on SE f5 / W f3 look like false positives | - | 0 | judged OK |

Taking-punch NW still shows 3/4 face on f1-5 after 4 takes; the next step is `fix ... --use ai` per frame (about 20 gens each) if the orchestrator wants it. Skipped for cost.
Before/after sheets: tmp/pixellab/_qa/dani_okonkwo/reroll/{taking-punch_north-west,cross-punch_north-west,cross-punch_north-east}/contact.png.
Generations this session: 8 (total 38 of 150). dani_okonkwo: rebuild pending (not imported by me). Overrides added under tools/pixellab_overrides/dani_okonkwo/{taking-punch/north-west,cross-punch/north-west,cross-punch/north-east}.
Tool calls used: about 21 of 25. Stopped after one key (keeps sessions short).


## Session 3

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| delphine_arvanitis | lead-jab | NW | 0-1 | blue lanyard + face on a back-facing row | reroll 2 takes, accepted t01 (back of head, no lanyard) | 2 | fixed (rebuild pending) |
| delphine_arvanitis | taking-punch | NW | 0-5 | face + blue lanyard/badge on f0, f2-5 | reroll 2 takes, accepted t01 (back-facing throughout) | 2 | fixed (rebuild pending) |
| delphine_arvanitis | falling-back-death | NW | 0-6 | white lanyard strip on back f0, face on f2-5 | reroll 2 takes, accepted t01 (back start, much less lanyard) | 2 | fixed (rebuild pending) |
| delphine_arvanitis | cross-punch | NW | 1-5 | face + lanyard on back row | reroll 2 takes, both still 3/4 face; kept current | 2 | unfixed (minor, same stock pattern as dani) |
| delphine_arvanitis | cross-punch | NE | 4-5 | white lanyard card visible on back view | not touched | 0 | unfixed (minor) |
| delphine_arvanitis | taking-punch | SE | 5 | FACING flag | looks fine (frontal guard pose) | 0 | judged OK |
| delphine_arvanitis | taking-punch / lead-jab | N | - | small white paper/hair tint | stock | 0 | judged OK |
| delphine_arvanitis | breathing-idle, walk, sit | all | - | none | - | 0 | judged OK |

Before/after sheets: tmp/pixellab/_qa/delphine_arvanitis/reroll/{lead-jab_north-west,taking-punch_north-west,falling-back-death_north-west,cross-punch_north-west}/contact.png.
No fix --use ai, so align.py not needed. Generations this session: 8 (total 46 of 150). Overrides added under tools/pixellab_overrides/delphine_arvanitis/{lead-jab,taking-punch,falling-back-death}/north-west. No import run. About 16 tool calls.


## Session 4

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| fatima_begum | taking-punch | NE | 1-3 | skin-coloured chest patch / white shirt, head turned | reroll 2 takes, accepted t01 (clean back view, no skin patch) | 2 | fixed (rebuild pending) |
| fatima_begum | walk | N | 1-5 | hijab lighter pink than rotation, some navy legs | reroll 2 takes, accepted t02 (hijab matches rotation, legs still partly navy) | 2 | fixed (rebuild pending) |
| fatima_begum | cross-punch | N | 1-5 | hijab lighter pink, oversized head | reroll 2 takes; t01 matches colour but shows eye dots on a back row, t02 shows eye + lighter head; kept current | 2 | unfixed (minor) |
| fatima_begum | cross-punch | NE/NW, falling-back-death all, lead-jab, taking-punch other rows, breathing-idle, sit | - | none significant (SW falling f2-4 slightly lighter jacket) | - | 0 | judged OK |

Before/after sheets: tmp/pixellab/_qa/fatima_begum/reroll/{taking-punch_north-east,walk_north,cross-punch_north}/contact.png.
No fix --use ai, align.py not needed. Generations this session: 6 (total 52 of 150). Overrides added under tools/pixellab_overrides/fatima_begum/{taking-punch/north-east,walk/north}. No import run. About 16 tool calls.


## Session 5

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| fatima_begum | cross-punch | N | 0-5 | eye dots on a back row, hijab colour | 2 more takes (t03 brighter pink, t04 matches rotation colour, no eyes on any frame); accepted t04 | 2 | fixed (rebuild pending); escalation to `fix --use ai` not needed, so no align.py |

Before/after sheet: tmp/pixellab/_qa/fatima_begum/reroll/cross-punch_north/contact.png. Generations this session: 2 (total 54 of 150). Stopped after the explicit item; continue from the Resume line (female_office_worker_v2) in a fresh session. About 6 tool calls.

| female_office_worker_v2 | cross-punch | NE | 0-4 | face with blue eye on a back-facing row | reroll 2 takes, accepted t01 (hair only, no eye) | 2 | fixed (rebuild pending) |
| female_office_worker_v2 | falling-back-death | NE/NW | 0-6 | face visible while tumbling | stock pattern, not touched | 0 | judged OK |
| female_office_worker_v2 | taking-punch NW f4, lead-jab W f2 | - | - | FACING flags | look fine (hair/back; side profile) | 0 | judged OK |
| female_office_worker_v2 | walk, breathing-idle, sit | all | - | none | - | 0 | judged OK |

fowv2 sheets viewed: all 7. Before/after: tmp/pixellab/_qa/female_office_worker_v2/reroll/cross-punch_north-east/contact.png. Session 5 total generations: 4 (running total 56 of 150). About 13 tool calls. Not started: frank_callahan (next).

| frank_callahan | cross-punch | NE | 0-5 | yellow tie/collar line, red bit and cigarette smoke on back row | reroll 2 takes, accepted t02 (cleanest; f4 keeps a thin yellow tie stripe) | 2 | fixed (rebuild pending) |
| frank_callahan | falling-back-death | N | 0-6 | bright orange tie on back (qa sheet) | 2 takes generated (4 gens counted), not accepted: committed overrides exist, so sheet may be stale; judge from rebuilt atlas | 2 | open |
| frank_callahan | taking-punch | SW | 1-4 | red hair drips | not touched | 0 | unfixed (minor) |
| frank_callahan | walk, lead-jab, breathing-idle | all | - | none | - | 0 | judged OK |

Note: the new ls-files rule arrived after I had accepted fatima cross-punch N, fowv2 cross-punch NE and frank cross-punch NE; I checked afterwards and none of those three strips had committed overrides, so they stand. Frank sheets viewed: 6 of 6 (no sit sheet). Session 5 total generations: 8 (running 60 of 150). The frank falling-N reroll was still running in the background when I stopped (bu5apweed); takes land under tmp/pixellab/_qa/frank_callahan/reroll/falling-back-death_north/contact.png.


## Session 6

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| frank_callahan | falling-back-death | N | 0-6 | committed atlas has bright orange tie on the back f0-6 (confirmed from atlas crop, tmp/handover/anim-qa/work/frank_fall_n_atlas.png); old t01/t02 were Nov 3 stale (t01 same tie, t02 faces) | reroll --tries 2 (t04, t05 new; t03 was cached from the earlier run); accepted t03 (back view, no tie f0-4, slight orange at f5-6 while lying) | 2 | fixed (rebuild pending) |

Sheet: tmp/pixellab/_qa/frank_callahan/reroll/falling-back-death_north/contact.png. No fix --use ai, no align.py. Generations this session: 2 counted (running 62 of 150), t03 was already paid for earlier. frank_callahan done (rebuild pending). Not started: halina_kowalczyk, then hodan_warsame and kevin_park (need `import <key> --force`).
Resume from key: halina_kowalczyk (then hodan_warsame, kevin_park). Atlas rebuild needed: abena, agnieszka, bernie, dani, delphine, fatima, female_office_worker_v2, frank.


## Session 7

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| halina_kowalczyk | cross-punch | NE | 1-5 | blue eye visible on a back-facing row | reroll 4 takes (2+2), accepted t03 (hair covers face, no eye on any frame); strip had no committed overrides | 4 | fixed (rebuild pending) |
| halina_kowalczyk | cross-punch | N | 1-5 | short hair, no ponytail on back row | not touched | 0 | unfixed (minor) |
| halina_kowalczyk | falling-back-death | N/NE | 2-6 | face visible while tumbling | stock pattern; NW and S strips already have committed overrides | 0 | judged OK |
| halina_kowalczyk | walk, lead-jab, breathing-idle (N f2 FACING flag is a false positive), taking-punch, sit | all | - | none | - | 0 | judged OK |

All 7 halina sheets viewed. Before/after: tmp/pixellab/_qa/halina_kowalczyk/reroll/cross-punch_north-east/contact.png. No fix --use ai, no align.py. Generations this session: 4 (running 66 of 150). About 8 tool calls.

| hodan_warsame | import --force (no cached export), then all 10 sheets viewed | all | - | none significant; falling N f1 slightly darker teal, taking-punch NE f2-3 and cross-punch N/NE glimpse of face (stock pattern) | - | 0 | judged OK |
| kevin_park | import --force (no cached export), then all 10 sheets viewed | all | - | none significant; falling N/NE tumbling shows glasses (stock), cross-punch N dark legs f1-4 (minor) | - | 0 | judged OK |

Both imports were the permitted no-export exception: hodan_warsame and kevin_park atlases and tools/pixellab_characters.json (recorded character ids) changed. Both keys had committed overrides, which the import reapplied. Generations this session: 4 (total 66 of 150). About 20 tool calls.
BATCH 1 COMPLETE. Atlas rebuild needed: abena, agnieszka, bernie, dani, delphine, fatima, female_office_worker_v2, frank, halina. Residual left for orchestrator: dani taking-punch NW f1-5 and cross-punch NW f2-5 3/4 face; delphine cross-punch NW; halina cross-punch N (no ponytail, minor).


## Session 8 (resume of the 10 unchecked keys)

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| joanne_pell | falling-back-death | N | 1-6 | face with red glasses/eyes on a back-facing row (strip had no committed overrides) | reroll 2 takes, accepted t01 (back of head throughout, no red glasses) | 2 | fixed (rebuild pending) |
| joanne_pell | falling-back-death | NE/NW | 3-4 | glasses/face visible while tumbling; NW has committed overrides | not touched (stock pattern) | 0 | judged OK |
| joanne_pell | cross-punch | N | 0-5 | slight profile face/ear on back row (FACING flags) | not touched | 0 | unfixed (minor) |
| joanne_pell | lead-jab | N | 0 | small blue eye dot | not touched | 0 | unfixed (minor) |
| joanne_pell | walk W f0/f4 FACING flags, taking-punch, breathing-idle, sit | all | - | none | - | 0 | judged OK |

All 7 joanne sheets viewed. Before/after: tmp/pixellab/_qa/joanne_pell/reroll/falling-back-death_north/contact.png. No fix --use ai, no align.py. Generations: 2 (running 68 of 150). About 6 tool calls so far this session.

| lorna_easton | taking-punch | N | 0-5 | face with red marks on back row, every frame | reroll 2 takes, accepted t02 (back of head, no face) | 2 | fixed (rebuild pending) |
| lorna_easton | cross-punch | N | 1-5 | face with blue/red eye on back row | reroll 2 takes, accepted t02 (back of head f0-3, f4 small tag) | 2 | fixed (rebuild pending) |
| lorna_easton | lead-jab | N | 0,2 | blue lanyard and ID card on the back | reroll 2 takes, accepted t01 (clean back) | 2 | fixed (rebuild pending) |
| lorna_easton | cross-punch | NW | 0-3 | small red/white tag on trousers; both takes showed face and blue lanyard | reroll 2 takes, kept current | 2 | unfixed (minor) |
| lorna_easton | taking-punch | NE | 1-3 | blue lanyard glimpse, white tag on leg | not touched | 0 | unfixed (minor) |
| lorna_easton | falling-back-death | NW f0 | - | frontal-ish pose flag | start pose, not touched | 0 | judged OK |
| lorna_easton | walk (NE f2 flag), breathing-idle, sit | all | - | none | - | 0 | judged OK |

All 7 lorna sheets viewed; no committed anim overrides (only visemes). Before/after: tmp/pixellab/_qa/lorna_easton/reroll/{taking-punch_north,cross-punch_north,lead-jab_north,cross-punch_north-west}/contact.png. No fix --use ai, no align.py. Generations: 8 (running 76 of 150). About 20 tool calls so far this session; stopping at the hard limit.


## Session 9

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| marisol_quintero | cross-punch | NE | 0-4 | face in profile on back-facing row (strip had no committed overrides) | reroll 2 takes, accepted t02 (hair covers face, no eyes) | 2 | fixed (rebuild pending) |
| marisol_quintero | taking-punch | S | 2-3 | qa sheet (FACING flag) shows head turned away; I wrongly ran `fix --use frame:` on f2/f3 before noticing the strip has 6 committed overrides, then reverted with `git checkout` on that dir (no change kept). Committed atlas crop (tmp/handover/anim-qa/work/m_tp_s.png) shows a side-turned recoil, acceptable | none | 0 | judged OK |
| marisol_quintero | falling-back-death | N | 2-4 | face with red marks while tumbling; strip has a committed f0 override only, so a reroll would replace it | not touched | 0 | unfixed (minor, stock pattern) |
| marisol_quintero | falling-back-death NE/NW, taking-punch NE, lead-jab, walk, breathing-idle, sit | all | - | none significant | - | 0 | judged OK |

All 7 marisol sheets viewed. Before/after: tmp/pixellab/_qa/marisol_quintero/reroll/cross-punch_north-east/contact.png. No fix --use ai, no align.py. Generations: 2 (running 78 of 150). 16 tool calls.

| nilesh_solanki | walk | N | 0 | lanyard/ID card on the back | fix --use frame:1 | 0 | fixed (rebuild pending; before/after fix_walk_north.png confirms) |
| nilesh_solanki | breathing-idle | N | 0, 2 | lanyard/ID card on the back (qa sheet frames f00 and f02) | override frame_000 (from frame:1) and frame_002 (from frame:1) written; last before/after image still shows a lanyard on f02, so frames 1 and 3 may also carry it or the image is stale | 0 | UNVERIFIED: re-view tmp/pixellab/_qa/nilesh_solanki/fix_breathing-idle_north.png, or consider removing tools/pixellab_overrides/nilesh_solanki/breathing-idle/north if no clean frame exists |
| nilesh_solanki | taking-punch | NW | 0-5 | lanyard on back row; face on f2-3 | reroll 2 takes: t01/t02 both show full face and glasses, worse; kept current | 2 | unfixed (minor) |
| nilesh_solanki | lead-jab NW f1-2, falling-back-death NW f0-1, cross-punch NE f4-5 / NW f4 | - | - | lanyard and face on back rows | not touched (out of calls) | 0 | unfixed |
| nilesh_solanki | falling N/NE tumbling, others, sit | - | - | none significant | - | 0 | judged OK |

Mistake log: I mislabelled the idle/walk columns and first applied wrong `fix` calls (walk N f1 from frame:2, idle N f1 from frame:0, f3 from frame:2); I moved those override dirs into tmp/delete/nilesh_bad/ and redid them. Also, early in marisol I ran `fix` on taking-punch/south f2/f3, which has 6 committed overrides; restored with `git checkout` (no change remains). All 7 nilesh sheets viewed. Generations this session: 4 (marisol 2, nilesh 2; running 80 of 150). 25 tool calls used.

## Session 10

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| nilesh_solanki | breathing-idle | N | 0-3 | lanyard on back in all four frames (session 9 frame:1 copies still carried it) | reroll 2 takes, accepted t01 (f1-3 clean), f0 had a badge so `fix breathing-idle north 0 --use frame:1`; before/after fix_breathing-idle_north.png shows clean back | 2 | fixed (rebuild pending; replaces the two session 9 override frames) |
| nilesh_solanki | lead-jab | NW | 1-2 | lanyard + face on back row | reroll 2 takes: t01 f0 face+lanyard, f2 glasses; t02 badge on hip/lanyard f2; neither clean, kept current | 2 | unfixed (minor) |
| nilesh_solanki | falling-back-death | NW | 0-1 | lanyard + badge on back, face f1 | reroll 2 takes, accepted t02 (back-facing f0-1, no lanyard) | 2 | fixed (rebuild pending) |
| nilesh_solanki | cross-punch | NE | 4 | lanyard on f4 | reroll 2 takes, accepted t01 (clean throughout, glasses profile as rotation) | 2 | fixed (rebuild pending) |

No committed overrides existed on any strip rerolled (git ls-files checked). No fix --use ai, no align.py. Template/direction names double-checked against sheet titles. Sheets viewed: all rerolls plus qa_breathing-idle. Generations this session: 8 (running 88 of 150). Remaining nilesh residual: taking-punch NW. About 15 tool calls.


## Session 11

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| operative_static | all 7 sheets viewed (incl. sit) | all | - | none significant; falling NW f5-6 and NE tumbling show face (stock); breathing-idle N FACING flags are false positives (bald head back view) | - | 0 | judged OK |
| priya_s | lead-jab | NW | 0-2 | red lanyard + ID card on the back, no committed overrides | reroll 2 takes: t01 lanyard on chest/back again, t02 lanyard moved to hip with face on f0; kept current | 2 | unfixed (clear defect; needs `fix --use ai` ~20 gens, not attempted: out of tool calls) |
| priya_s | cross-punch | NW | 0-5 | face + lanyard on a back-facing row, no committed overrides | reroll 2 takes, both worse (full front view, lanyard prominent); kept current | 2 | unfixed (clear defect; needs `fix --use ai`) |
| priya_s | cross-punch | N | 4 | face + lanyard on f4 of back row | not touched | 0 | unfixed |
| priya_s | cross-punch | NE | 3-4 | lanyard on chest, face in profile | not touched | 0 | unfixed (minor) |
| priya_s | taking-punch | NW | 0-4 | face + lanyard on back row, no committed overrides | not touched | 0 | unfixed (clear defect) |
| priya_s | breathing-idle | N | 1 | lanyard on back in qa sheet; strip has committed overrides, so sheet may be stale | not checked against atlas | 0 | open (check committed atlas crop after rebuild) |
| priya_s | taking-punch SE f5 (FACING flag), falling-back-death, walk, sit | all | - | none significant | - | 0 | judged OK |

All 7 operative_static and 7 priya_s sheets viewed. Before/after: tmp/pixellab/_qa/priya_s/reroll/{lead-jab_north-west,cross-punch_north-west}/contact.png. No overrides changed, no fix --use ai, no align.py. Generations this session: 4 (running 92 of 150, about 28 left). About 22 tool calls. sarah_kim not started. Priya's NW/N rows carry a front lanyard that the model keeps drawing on back views; AI-fix prompt suggestion: "seen from behind, navy blazer covers her back, hair bun, no lanyard, no ID card, no face".

## Session 12

| key | animation | direction | frames | problem | fix | gens | status |
|---|---|---|---|---|---|---|---|
| priya_s | breathing-idle | N | 0 | committed atlas crop: f0 has red lanyard + card, f1-3 clean | fix --use frame:1 (free); fix_breathing-idle_north.png shows clean back | 0 | fixed (rebuild pending) |
| priya_s | lead-jab | NW | 0-2 | lanyard + card on back | fix --use ai (prompt: seen from behind, no lanyard/card, hair bun, no face), then align.py feet; after sheet shows clean backs | 10 | fixed (rebuild pending) |
| priya_s | taking-punch | NW | 0-4 | face + lanyard on back row | AI fix attempted, DENIED by the auto-mode classifier before running; nothing changed | 0 | unfixed (clear defect; run `fix priya_s taking-punch north-west 0,1,2,3,4 --use ai --prompt "..."` then align.py feet) |
| priya_s | cross-punch | NW / N f4 / NE f3-4 | - | face + lanyard | not touched | 0 | unfixed (residual) |
| sarah_kim | falling-back-death | NW | 0-6 | f0-1 full front view with face, off-model | reroll 2 takes, accepted t02 (back-facing, bun) | 2 | fixed (rebuild pending) |
| sarah_kim | cross-punch | N | 4 | face on back row | fix --use frame:3 (free); not viewed after, check on rebuild | 0 | fixed (rebuild pending, unchecked) |
| sarah_kim | falling-back-death | N | 1-2 | navy-tinted clothes, slight face turn | not touched | 0 | unfixed (minor) |
| sarah_kim | cross-punch NW f5, taking-punch N (orange hands) | - | - | face in profile; orange skin tint | not touched | 0 | unfixed (minor) |
| sarah_kim | walk, lead-jab, breathing-idle, sit | all | - | none significant (all 8 sheets viewed incl. sit) | - | 0 | judged OK |

Committed override check: sarah_kim only has walk/east; priya_s lead-jab NW had none. Generations this session: 12 (running 104 of 150). No import, no drift audit. About 22 tool calls.
Open residuals: priya_s taking-punch NW, cross-punch NW/N f4/NE; nilesh_solanki taking-punch NW, lead-jab NW; bernie_nwosu taking-punch N/NW; sarah_kim falling N f1-2 and minors. Rebuild pending for all fixed keys.
