# CA product r4 fixes: review R1

Branch `ca0/product-r4-fixes` (4 commits on main: abc821c22, b2b493ec5, aa3850711, 4dc301ab1). Reviewed 29 Nov 2026.

Checks run:
- `node --test` on social-landing-page-render (16/16), lip-sync (19/19), lip-sync-latency (13/13) and portrait-variants (10/10).
- `py_compile` on both Python files.
- The validator on ca12 and lab_physical_pentest with `--skip-ink --no-graph`: 0 errors. The warnings are the same as before this branch, and no graph files changed.
- A headless render of the real `landing-page-render.js` with the branch CSS at 300, 360 and 520 px, for the Quayholt, Ledgerwell and Cloudboxy logos, with the padlock on and off, the stretched logo, and inspect mode.
- A pixel reproduction of both viseme sheets from `tmp/pixellab/<key>` (bust b03 and the recorded picks) through `lower_face` and `apply_touchups`.

## What is right

- **Elevation.** The sprite is 30x25 and sits at y 0.875, so its top-left is roomTop+28 and its bottom roomTop+53. Depth is bottom + 0.5 + elevation, plus a 0.053 tie-break (`core/rooms.js:436-452`). The walls layer is at roomTop+64.2 (`rooms.js:2081`).
  - At elevation 8 the depth was 61.55, behind the wall: the bug the owner saw.
  - At 11 it is 64.55. That is above walls (64.2), props (64.3) and other layers (64.4).
  - A player or NPC standing in front has feet below roomTop+64, so depth of at least about 66. They still draw over the kit.
  - A player walking behind the back wall is still hidden by the wall, and the kit still draws over them. That is right for an item on the wall's face, so the walk-behind effect is unchanged.
  - `elevation > 0` was already true at 8, so sight occlusion (`npc-sight-occlusion.js:230`) and path avoidance (`path-avoid.js:50`) behave as before. Interaction does not read elevation.
  - test_gate_tailgate (y 8) and test_wearable (y 4 and y 5) put the same sprite on the floor with no explicit elevation, so they don't have this bug.
  - A scan of every scenario for a pinned sprite with an explicit elevation that lands it under the wall layer found no other cases.
- **CSS.** The three landing logos are all 32x32, so 64 px is an exact 2x. At 300 px wide nothing overflows (scrollWidth equals the viewport) and the address wraps inside its box. The fake-check page and the rogue-AP and flip-view previews use the same classes and get the same sizes.
- **Hook as a no-op.** `apply_touchups` returns the same dict when `tools/pixellab_overrides/<key>/visemes` is missing. The " + touch-up" source tag only appears on cells that actually changed.
- **Adaeze reproduces exactly.** Pipeline cells plus touch-ups match the installed sheet with 0 px different in every cell. No hand cell changes alpha.
- **Idempotent.** Running the touch-ups again on either installed sheet changes 0 px.
- **Lorna's hair.** Every changed pixel lies between x 60 and 75. The 1 to 5 pixels per cell that use hair-palette colours are chin shadow, and the 8x crops show the hair still.

## Findings

### M1. Lorna's sheet cannot be rebuilt by a re-import: the hair guard uses mirrored coordinates, but the pipeline runs it before the mirror

- **Where:** `tools/pixellab_overrides/lorna_easton/visemes/keep_hair.txt:1`, `tools/pixellab_pipeline.py:1304`, and the claim in `public/break_escape/assets/characters/lorna_easton_visemes.json:12` that "Re-import applies it before the mirror".
- **What happens:** The installed sheet was made by running `viseme_touchups.py lorna_easton` on the right-facing (already mirrored) sheet, so `xlim 60 75` is in the mirrored frame. `pixellab_pipeline.py` never mirrors: Lorna's bust in `tmp/pixellab/lorna_easton` faces left, and the mirror was done by hand afterwards. On a re-pick, the hook therefore applies x 60 to 75 to the left-facing cells, where the mouth centre is 59, not 68, and then someone mirrors the result.
- **Proof:** I reproduced the picks, applied the touch-ups and mirrored the result. Each mouth cell differs from the installed sheet by teeth 31, round 17, small_open 35, medium_open 53 and wide_open 51 px. Mirroring first and then applying the touch-ups gives 0 px difference. So does `xlim 52 67` in the unmirrored frame.
- **Fix:** Make the facing part of the override, so one path rebuilds the sheet:
  - Add a `mirror` keyword to `keep_hair.txt`, or a `visemes/mirror` marker file. When it is set, `write_talk_viseme_sheet` flips every cell (rest and blink too) before `apply_touchups`. Keep `xlim 60 75` as it is.
  - `main()` already works in the installed (right-facing) frame, so it needs no change. Both paths then agree.
  - Fix the json `source` sentence to match.
  - Also, `write_talk_viseme_sheet` regenerates `source` from scratch, which drops the mirror note and the hand-cell description. Have it append the override's own one-line note (for example a `NOTE.txt` in the visemes folder) so a re-pick keeps the provenance.

### M2. The hook now treats Tomasz's old "reference copies" as hand cells, and a re-pick would install stale mouths

- **Where:** `tools/viseme_touchups.py:69-73` (any `<shape>.png` under `visemes/` replaces the picked cell), and `tools/pixellab_overrides/tomasz/visemes/{teeth,round,small_open,medium_open,wide_open}.png`.
- **What happens:**
  - Commits cf12776d8 and 308fca50d saved those files as reference copies, not as pipeline inputs. Since then, 4ffa3852a replaced `tomasz_visemes.png`.
  - Today they differ from the installed cells by teeth 8643, round 8638, small_open 348, medium_open 128 and wide_open 8639 px, and are no closer when mirrored.
  - A `pick tomasz visemes talk ...` would silently swap all five picked mouths for these stale cells.
  - The other characters with viseme override folders (anjali_rao, kevin_park, netherton, ray_hollis, thandiwe_moyo) only hold `rest.png`, scripts and `before_sheet.*`, which the hook ignores. So far Tomasz is the only one this catches.
- **Fix:** Give hand cells their own unambiguous place, such as `visemes/cells/<shape>.png`, and move Adaeze's four files there. Alternatively, move Tomasz's copies to `visemes/reference/`. Also have `apply_touchups` print each replacement it makes, so a pick shows what was overridden.

### m1. The padlock is drawn at 1.25x, so its pixels come out uneven

- **Where:** `public/break_escape/css/landing-page-builder-minigame.css:179-180`.
- **What happens:** `padlock_32.png` is 32x32, so 40 px is a nearest-neighbour scale of 1.25. In the 300 px render at 8x, some source pixels draw one pixel wide and others two: the base outline is thicker on one side and the shackle is uneven. This breaks the crisp pixel-art rule for UI. The old 20 px (0.625x) had the same fault the other way. The logo, at an exact 2x, is clean.
- **Fix:** Use an integer scale.
  - 32 px (1x) is 1.6 times the old size.
  - 64 px (2x) is 3.2 times the old size and makes the address bar about 82 px tall.
  - Otherwise, make a 40 px source.
- Put the 32-or-64 choice to the owner, because "twice" can't be met exactly at an integer scale. 32 px is the safer default.

### m2. Hand cells skip the pipeline's safety checks, and the label names a frame that was never used

- **Where:** `tools/pixellab_pipeline.py:1268-1272` (the alpha check runs before the touch-ups) and `1304-1307`.
- **What happens:**
  - A hand cell replaces the whole 128 px cell, head included, but nothing checks that it was drawn on the current bust. If Adaeze's bust is ever re-picked, the four mouth cells would bring back the old b03 head.
  - The silhouette (alpha) check runs on the pasted frame, not on the cell that is actually installed.
  - The source then reads `round:round_t01_f1 + touch-up` although round_t01_f1 is not used at all.
- **Fix:**
  - After `apply_touchups`, run the same alpha-versus-bust check on every mouth cell.
  - Check that each hand cell matches `rest` above the mouth rows (the `top` row), and exit with an error if it doesn't.
  - Label replaced cells `hand cell (tools/pixellab_overrides/<key>/visemes/<shape>.png)` instead of appending to the frame name.

### m3. Malformed `keep_hair.txt` input fails silently or with a confusing traceback

- **Where:** `tools/viseme_touchups.py:76-80` and `52-61`.
- **What happens:**
  - A colour written as `#584a3d` has 7 characters, so it is dropped without a word. The guard then falls back to xlim alone.
  - Any other 6-character word that is not hex raises a bare `ValueError` from `int(..., 16)`.
  - `xlim 60` with one number gives a 1-tuple and then an `IndexError` at line 47.
  - `mouth_centre` raises `ValueError: min() arg is an empty sequence` when no mouth cell differs from rest below row 28. That happens, for example, with a high mouth or `top` below row 28. The hard-coded `top=28` is also unrelated to the pick's `--top`.
- **Fix:**
  - Parse tokens strictly: strip `#`, require `[0-9a-fA-F]{6}`, require exactly two integers after `xlim`, allow `#` comment lines, and `sys.exit` with the file name on anything else.
  - Pass the pick's `top` (or the mouth box) into `mouth_centre`, and fail with a clear message when nothing changed.

### n1. Elevation 11 is the value the engine would pick by itself

- **Where:** `scenarios/ca12_visitor_tailgater/scenario.json.erb:1959` and `scenarios/lab_physical_pentest/scenario.json.erb:1288`.
- **What happens:** With no explicit elevation, `rooms.js:441-444` gives 64 - 53 = 11, plus the same tie-break, so the depth is identical. The fix is correct as it is. Leaving elevation out would keep the hook in front of the wall if its sprite height ever changes.
- **Fix:** Optionally drop the `elevation` key, or add an ERB comment explaining that 11 is "wall top minus sprite bottom".

### n2. `.lpb-logo-img` forces a square box

- **Where:** `public/break_escape/css/landing-page-builder-minigame.css:233-235`.
- **What happens:** `width: 64px; height: 64px` would squash any future brand logo that is not square. Today all three are 32x32. The `brandDef.logo` override path allows any image, and `merrin` in demo_access_tour has no logo yet. The stretched look still works: it renders 102x64.
- **Fix:** `height: 64px; width: auto;` gives the same 2x for square sources and keeps the aspect ratio for others. Update the test's width assertion to match.

### n3. The new test only checks the CSS text

- **Where:** `test/js/social-landing-page-render.test.mjs:292-304`.
- **What happens:** It reads the declarations, not the rendered size, so it would not notice a later rule overriding them. This is acceptable for jsdom, which has no layout, and it does lock in the `pixelated` rendering.
- **Fix:** None needed. If it is ever extended, also assert the image `src` is the 32 px source, so the "2x" claim stays true.

### n4. Adaeze's medium_open reads as a teeth bar more than an opening

- **Where:** `tools/pixellab_overrides/adaeze_okafor/visemes/medium_open.png`.
- **What happens:** At 8x, medium_open is mostly a flat white teeth row with a thin lip line. wide_open has the same white row with dark below it. round and small_open read clearly as dark openings.
- **Fix:** No code change. Ask the owner to look at it in motion, in the preview GIF or a person-chat take, before the trailer re-render.

### n5. A known validator warning on the same objects, not changed by this branch

- **Where:** lab_physical_pentest.
- **What happens:** The validator warns that the hi-vis vest and the visitor lanyard are 29 px apart, which is inside interaction range. The positions are not touched here. The lanyard (14x22 at y 1.59375 with elevation 8) has depth 81.5 and does not overlap the hook's x range, so there is no new layering clash.
- **Fix:** Out of scope.

### n6. The drift audit does not cover viseme sheets

- **Where:** `tools/pixellab_drift_audit.py`.
- **What happens:** It only knows walk atlases; it has no viseme handling. The CLAUDE.md rule (hand edits live in overrides, and re-imports rebuild from PixelLab plus overrides) is met in spirit by the new hook, but only M1 and M2 make it true for these two characters. Nothing will catch a future hand edit painted straight onto `<key>_visemes.png`.
- **Fix:** Later and optional: a `--visemes` mode that rebuilds each sheet from `tmp/pixellab/<key>` plus overrides and compares it with the installed sheet. The reproduction script used for this review is about 30 lines.

R1: 0B/2M/3m
