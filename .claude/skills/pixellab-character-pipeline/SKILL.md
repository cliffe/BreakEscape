---
name: pixellab-character-pipeline
description: Takes a Break Escape character from a reframed Gemini concept portrait to in-game assets through the PixelLab REST API (tools/pixellab_pipeline.py). It makes the pixel-art dialogue bust, the 2x2 talk sheet and/or a lip-sync viseme sheet, and an 8-direction walk character with the standard six animations and seated frames (a "sitting in an invisible chair" state, imported with --sit-from). It then reviews and repairs bad animation frames and imports the atlas into the game. It generates alternatives and stops for a choice between stages. Trigger when a `<name>_nonpixelart.png` exists and the user asks to "make the pixel art version", "do the talk animation", "add lip sync", "run the PixelLab pipeline" or "create the walk sprite from the portrait", "add sitting/seated frames", "make X able to sit", when they paste pixellab.ai character URLs and ask to "import" them or "add them to a mission", when they ask to "check/fix the animation frames", or to continue after character-talk-animation Step 1b. Hand edits to sprites must live in tools/pixellab_overrides (never paint on the atlas PNG): `import` refuses to replace an atlas with untracked edits, and tools/pixellab_drift_audit.py --adopt saves them.
---

# PixelLab character pipeline

One script, [tools/pixellab_pipeline.py](../../../tools/pixellab_pipeline.py), drives every step. `python3 tools/pixellab_pipeline.py <command> --help` documents every flag. Images go from disk to HTTP inside the script. **Never** pass images to the PixelLab MCP as base64 for this work, because that path corrupts uploads silently (see character-talk-animation).

| Stage             | Command     | API                                                              | Produces                                                   |
| ----------------- | ----------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| 1 bust            | `bust`      | `/create-image-pixflux` (init image = Gemini art, same prompt)   | `<name>_talk_init.png` 128×128                             |
| 2a talk           | `talk`      | `/animate-with-text-v3` (bust as first *and* last frame)         | `<name>_talk.png` 2×2 sheet                                |
| 2b lip sync       | `visemes --from-talk` (`visemes` = inpaint) | `/animate-with-text-v3`, 4 frames per shape; inpaint for the blink | `<name>_visemes.png` + `.json`                             |
| 3 walk character  | `character` | `/create-character-pro` (`create_from_concept`, style character) | a PixelLab character id                                    |
| 4 animations      | `animate`   | `/characters/animations` (template mode)                         | the standard 6 × 8 directions on that character            |
| 4b seated frames  | (MCP or web UI), then `import --sit-from` | `/create-character-state` | a seated state: 8 rotations, imported as `sit_<direction>` |
| 4c pose frames    | (MCP or web UI), then `import --pose-from name=<state>` | `/create-character-state` | a standing state per pose: 8 rotations, imported as `pose_<name>_<direction>` |
| 5 review / repair | `qa`, `fix` | `/edit-images-v2` only for `fix --use ai`                        | contact sheets; committed frame overrides                  |
| 6 import          | `import`    | `/characters/{id}/zip`                                           | `<key>.png/.json/_headshot.png`, game.js preload, manifest |

`animate`, `import`, `qa` and `fix` also work on characters made outside the pipeline. Give them a pixellab.ai URL, a character id, or an already-imported key.

## Rules

- **Save the chosen Gemini concept with the character** (user, 2026-10-12): `<key>_nonpixelart.png` and `<key>_nonpixelart_prompt.txt` in `characters/`, committed with the character's other files, never only in git-ignored `characters/wip/` or `tmp/pixellab/`. If a concept only exists as `tmp/pixellab/<name>/concept.png`, copy it out. Rename it along with the sprite key.
- **Always make lip-sync visemes from talk runs** (`visemes --from-talk`) for every NPC (user, 2026-10-12). They look better than inpaint visemes and are how the existing NPCs were improved. The 2×2 talk sheet is still made as the fallback.

- Check `balance` first. Tell the user the planned spend before any paid command, and get a yes before anything costing about 20 generations or more (`character`, `fix --use ai`, a full inpaint `visemes` set). Every paid command takes `--dry-run`.
- At every choice point, **Read the contact sheet image yourself**. Show it to the user with your assessment, then wait for their pick unless they said to choose.
- **Every portrait faces right.** Busts, talk sheets and viseme sheets for NPCs and player alike face the viewer's right (judge by where the face and gaze point, and for a patient in bed not by which side of the pillow the head is on). Person-chat draws the player as stored on the left and mirrors NPCs on the right, so a left-facing file makes the NPC face away. Check this at the bust pick, before any sheet is built from it; flip frame by frame if it's wrong.
- Never delete PixelLab characters, and never overwrite a game asset silently. `pick` and `import --force` back up whatever they replace.
- **One pipeline command per character at a time.** `save()` rewrites the whole `state.json` without merging, so two commands running on the same character at once lose each other's job records and picks (m03, 2026-10-12: a blink chain alongside a talk run dropped Victoria's talk pick and two blink jobs). Different characters in parallel are fine.
- A killed run leaves jobs `submitted`. `collect <name>` finishes them without paying again (for `animate`, just rerun it; it resumes from its in-flight log). Don't rerun a paid stage command to recover.

## Stage 0: init

```bash
# new character, from the reframed Gemini portrait (prompt read from <stem>_prompt.txt beside it)
python3 tools/pixellab_pipeline.py init <name> --concept public/break_escape/assets/characters/<name>_nonpixelart.png
# existing character that already has a talk sheet, to add lip sync only
python3 tools/pixellab_pipeline.py init <name> --bust public/break_escape/assets/characters/<name>_talk.png
```

Work files live in `tmp/pixellab/<name>/` (git-ignored). `state.json` there records every job, its parameters, cost and pick. `status <name>` summarises it.

## Stage 1: bust

`bust <name> --variants 4` (about 1 generation each). Defaults match the manual process: 128px, `--strength 250`, the full Gemini prompt, and a transparent background. Look for: the same person as the concept, the three-quarter pose kept, the mouth closed, correct colours, and a clean alpha.

`--strength` trades faithfulness for crispness. Tested on four concepts: **250** stays on-model but looks softer, like a painted downscale. **150** looks crisper and more pixel-art, but drifts: it added a moustache, turned a green blouse blue, and made a face younger. Default to 250. Try a pair at 150 when softness matters, and check hard for drift. `--guidance` (1–20) sets how hard the prompt pulls. `--engine pixelart [--faithful]` switches to the web UI's *Image to pixel art*. The web UI's "AI freedom" slider has **no public-API equivalent**, and its image-to-image output is crisper than anything the API parameters produced. **If the user already has a web-UI bust, add it as candidate `b00`** (`init --concept … --bust <file>`); for Bernie it beat every API variant.

**The concept doesn't need a transparent background.** `bust` asks PixelLab to remove it (`remove_complex_background`), so an opaque Gemini render goes in as it is, once `reframe_portrait.py` has flipped and cropped it. Check each bust's alpha edge in the contact sheet: hair or a dark garment against a similar background can lose its outline.

`pick <name> bust b03` installs `<name>_talk_init.png`.

**When the user picks the busts**, especially for several characters at once, publish a review page as AGENTS.md "Asking the user for input" describes, rather than pointing them to the contact sheets. Show each concept beside its `bust/b*.png` variants at 2× pixelated, with a note and a "suggested" mark per variant, and a "Copy picks" box. Stop before `talk` until the picks come back.

## Stage 2a: talk sheet (the current engine default)

`talk <name> --variants 2` (about 2 generations each, 1–3 minutes). The house talk prompt is the default `--action`. The API returns 9 frames. `f00` is a copy of the start frame, so choose from `f01`–`f08`. The contact sheet has a **mouth-zoom** row under each variant: choose three clearly different shapes (for example "ah", "oo", "ee") with the eyes and head still.

```bash
python3 tools/pixellab_pipeline.py pick <name> talk t01 --frames 2,4,5     # or t01:2,t02:4,i01:round
```

`pick` builds the sheet with `build_talk_sheet.py`, pasting only the face box so the body stays pixel-identical, then runs `check_talk_sheet.py`.

**Check the face box preview every time.** `pick` (talk and visemes) writes `tmp/pixellab/<name>/face_box_preview.png`, with the box drawn on the bust and on the most open mouth. The box should run from just under the eyes to the chin: the mouth inside, the eyes and collar outside. The eyes matter because the models blink: the talk animation often closes them, and pasting them in gives a character who shuts their eyes to speak. The collar matters because some runs re-render every pixel slightly. The automatic estimate is only accurate to about 5px, which is the gap between the eyes and the mouth, so pass `--face x0,y0,x1,y1` whenever the preview is off (Bernie: `46,25,82,44`). Expect a few hundred changed pixels per frame, confined to the box.

**Then pass `--mouth cx,cy,rx,ry` as well** (the lips' centre and half-width/height at 128px, e.g. Ms Chen `67,47,5.5,3.5`). The talk model redraws the whole lower face a shade off, so pasting the full box shows in game as a rectangle flickering round the mouth and chin. With `--mouth` only the ellipse is pasted: expect 50–100 changed pixels per frame, and on masked or bearded faces no seams at the box edge.

## Stage 2b: lip sync (named mouth shapes)

The engine supports an NPC field `"spriteVisemes": "assets/characters/<key>_visemes.png"`, with `spriteTalk` kept as the fallback. While TTS plays, the TTS manager decodes the line's audio and fits a mouth shape to each stretch of the loudness curve (open vowels on loud parts, lips and f/v/s in the dips, `rest` in silences), so the mouth follows the voice in real time with no API calls. The portrait blinks while the mouth rests. Details: docs/SPRITE_SYSTEM.md and `js/minigames/person-chat/lip-sync.js`.

There are two ways to make the mouth shapes. **Use talk frames** (October 2026). Use inpainting only for the blink, and as a fallback.

- **Talk frames** (`visemes --from-talk`; tested on Agent HaX, Bernie Nwosu and, bearded, Graham Reeves). One short `/animate-with-text-v3` run per shape: 4 frames, the bust as first *and* last frame, 1 generation each. The talk model redraws the whole face, so its mouths come with the jaw, chin and lip shading moving together, which no inpaint take ever had. But it also shimmers every pixel, often bobs the head, sometimes blinks, and in about a third of frames doesn't move the mouth at all. So frames are chosen **by eye**, and only each frame's lower face (eye line to chin, ear to ear, skin and mouth only) is pasted onto the bust after aligning on the eyes, blended over a 2px edge. Hair, collar and background always stay the bust's. Expect 50–180 changed pixels per shape. On Agent HaX and Bernie it looked better than every inpaint sheet; the user still preferred a hand-edited HaX sheet slightly, so HaX keeps that (`agent_hax_visemes.png`, renamed from `female_spy_visemes.png` on 2026-10-12; the automatic one is still `female_spy_visemes_test.png`).
- **Inpaint** (`visemes` without `--from-talk`). One `/inpaint-image-pro-flash` call per shape on the mouth (prompts in `MOUTH_SHAPES`), about 6 generations each. The shapes are reasonable, but the mouth looks drawn on and the dropped chin leaves a step in the jaw line at the mask's corners. Still the way to make the **blink**. PixelLab's `/vocal-animation` was tried first and removed in September 2026: it assumes a face looking straight at the camera, and on our three-quarter busts it lost the nose and pulled the mouth to the centre.

### Steps (talk frames)

1. **Bust.** A character with no pipeline run yet: `init <name> --bust public/break_escape/assets/characters/<name>_talk.png` (the top-left cell of a 2×2 sheet is used as the bust).
2. **Find the boxes by eye** (see the inpaint step 2 below for how). `--mouth` covers the lips, top edge just under the nostrils; `--eyes` covers both eyes and lids. The eye box matters more here than for inpainting: the frame is aligned on it, and its bottom edge is the top of the pasted lower face. Boxes from an earlier inpaint run are a starting point only: **check them again**. Graham Reeves's September box sat 4px low, on his goatee, and that is probably why his inpainted `teeth` and `small_open` never worked; an agent then reused it and judged its preview fine. **On a beard or moustache, find the lip line numerically.** Print the brightness of each pixel from the nostrils to the chin across the mouth columns. The lip line is the dark row between the moustache and a lower-lip highlight, and the beard is the grey or dark band below it. For Graham: nostrils y25–26, moustache y28, lip line y29, lower lip y30–31, goatee y32–34, so the box is `66,27,78,32`.
3. **Dry run (free).** `visemes <name> --from-talk --mouth … --eyes … --dry-run` prints the request and writes `visemes/mouth_box_preview.png` and `visemes/eyes_box_preview.png`.
4. **Generate** (15 generations for 3 takes of 5 shapes; say so first): `visemes <name> --from-talk --mouth … --eyes …` → runs `teeth_t01` … `wide_open_t03` in `visemes/talk_frames/`. Each run writes frames `f0`–`f4`: `f0` and `f4` are the model's copies of the bust, so the candidates are `f1`–`f3`, named like `round_t02_f1`. More takes later with `--shapes round --takes 3`: numbering continues, nothing is overwritten. The request sends `seed: 0`, which the API treats as random, so takes differ.
5. **Choose by eye** from `visemes/talk_frames/contact_<shape>.png`, one sheet per shape run. Each take is a row, and each frame shows the raw face, its lower-face composite, and a 12× close-up of the pasted mouth. Judge the **close-up**. **A box found wrong after generating costs nothing to fix**, because the runs never see the boxes: `visemes <name> --from-talk --mouth … --eyes … --rebox` stores the new boxes on the existing runs and rebuilds the sheets. Look for: natural, conversational, not exaggerated; the right shape for the sound (table below); the upper lip and nose unchanged; teeth only where the shape wants them. Red notes under a frame are hints only (mouth didn't move, head moved against the collar, upper lip or nose redrawn). On HaX and Bernie they agreed with a human pick only about a third of the time. **A blink doesn't matter**, since the eyes are never pasted. **Any frame can fill any shape**: Bernie's best `teeth` came from a `round` run and both characters' best `wide_open` from a `teeth` run. If no frame fits a shape, run 2–3 more takes of it.
6. **Pick**: `pick <name> visemes talk --frames teeth=round_t03_f3,round=round_t02_f2,small_open=…,medium_open=…,wide_open=…`. This pastes each frame's lower face onto the bust and writes `<name>_visemes.png` and `.json` (which frame each shape came from, and any head shift), backing up whatever it replaces. It prints the changed pixels per shape (expect about 40–180) and refuses a paste that would change the bust's transparency.
   - **Keep the nose still: pass `--top <row>`**, the first row under the nose (Gwen Pritchard 33, Lorna Easton 30, Adaeze Okafor 24). Without it the paste starts at the eye box bottom, and a frame aligned with a 1-2px head shift moves the nose with every mouth change, which the owner spotted in the CA pilot trailers (November 2026). Check with a diff of each cell against `rest`: no changed pixel above that row.
   - **A frame that drops the chin needs `--chin shape=3`** (e.g. `--chin round=3,wide_open=3`). By default the paste stops 4 rows under the mouth box and never takes the bust's dark jaw outline, so an open mouth lands on an unmoved chin, even when the raw frame drops the jaw 2–3px (female_nurse1 `wide_open`, October 2026). `--chin` also takes the frame's jaw line, its neck shadow and N more rows (warm skin colours or dark outline only, not collar). Check it by comparing the chin outline row in the raw frame, aligned on the eyes, with rest.
   - **The blink**, by default, is the game sheet's own if it has one, else the newest inpaint run that made one, else none. `--blink iNN` names an inpaint run, and `--blink none` leaves it out. A new character with no blink needs `visemes <name> --shapes blink --eyes …` (inpaint, ~6 generations).
   - **Trial picks are free, so compare two or three.** Add the global flag `--assets-dir <scratch folder>` before `pick`. A trial pick leaves `state.json`'s picks alone and puts its backups in `replaced/trial/`. It still takes the blink from, and previews against, the game's sheet.
   - **Check the result.** Read `visemes/talk_frames/preview.gif`, which plays a made-up line through the new sheet beside the game's current one, and show it to the user before the real pick.
7. **Wire it and check in game**: inpaint steps 8 and 9 below.

| Shape         | Sounds (lip-sync.js)      | What it should look like                                                  |
| ------------- | ------------------------- | ------------------------------------------------------------------------- |
| `teeth`       | f v s z, soft c           | labiodental: a thin row of upper teeth on or just above the lower lip, jaw closed |
| `round`       | o u w                     | lips pushed forward into a small rounded opening, narrower than rest, no teeth |
| `small_open`  | t d n l k, i … (the rest) | lips just parted, a thin dark gap                                         |
| `medium_open` | e                         | a small dark opening, the edge of the upper teeth, corners spread a little |
| `wide_open`   | a                         | the chin drops, about twice the height of the closed lips, upper teeth visible; relaxed, not a shout |

`closed` (m b p) isn't made: the game uses `rest`.

**Tried for HaX in October 2026 and dropped**, so not worth retrying:
- **An 8-frame talk run** with the old house prompt, then every pixel that changed near the mouth pasted in. The masks came out ragged, the lips moved oddly, and the collar flickered.
- **Inpainting with a bigger lower-face mask.** The mouths were still drawn on, with a gap-toothed black bar for `wide_open`.
- **Moving the chin down with a smooth warp before inpainting.** It widened the jaw and moved the collar. Dropping only the chin tip kept the jaw line clean, but a small oval mask then gave mostly dark holes.
- **`drift_threshold: 0`**, the API's colour de-flicker. Even the copied first frame still differed from the bust in about 1,000 pixels.
- **Very detailed prompts for the open shapes.** They made the model act the movement out with the whole face, blinking and raising the upper lip. A `teeth` prompt written for 's' gave a black square.

### Steps (inpaint: the blink, or a fallback)

Each shape is one `/inpaint-image-pro-flash` call on the picked bust, masked to the mouth (prompts in `MOUTH_SHAPES`, matched to the letter classes in lip-sync.js). Every pixel outside the mask is kept, so the nose, jaw and the mouth's off-centre position on a three-quarter head survive.

1. **Bust.** A character with no pipeline run yet: `init <name> --bust public/break_escape/assets/characters/<name>_talk.png` (the top-left cell of a 2×2 sheet is used as the bust).
2. **Find the boxes by eye.** The mouth box (`--mouth`) covers the lips with its top edge just under the nostrils. The eye box (`--eyes`) covers both eyes and lids, with the eyebrows outside. Without `--mouth` the tool guesses from red/pink lip pixels, but dark or skin-toned lips aren't found (six of the eight m02 busts), and in the September 2026 batch of 17 every heuristic (lip colour, eye whites, darkest row) was right only about half the time. Render the head at 9–12× with lines every 5px and labels (1px lines drown the pixels), read the coordinates, then draw the boxes on the bust with no grid and look again. 2px too low and the model redraws the chin instead of the mouth (it happened twice); 2px to one side and one corner of the mouth is left unchanged.
3. **Dry run (free).** `visemes <name> --dry-run --mouth x0,y0,x1,y1 --eyes x0,y0,x1,y1`. Read `visemes/mouth_box_preview.png` (red = lips mask, orange = jaw mask) and `visemes/eyes_box_preview.png`. The orange box should cover the chin and a few rows of neck.
4. **Generate** (~36 generations; get a yes first): `visemes <name> --mouth … --eyes … --subject "a man in his forties"` → variant `i01`. `--subject` helps the model keep the age and stubble.
5. **Review.** Read `visemes/i01/*.png` as a mouth close-up at 6–8×, over a dark background as well, since the dialogue panel is dark. The tool prints the changed pixels per shape and warns under 8 (`MIN_CHANGED_PIXELS`): that shape came back as the resting mouth.
6. **Re-roll only the weak shapes** (6 each): `visemes <name> --mouth … --shapes teeth,wide_open` → `i02`. Use the same mouth box, or `pick` warns. If a box was wrong, fix it and redo everything that used it.
7. **Pick**: `pick <name> visemes i01 --swap teeth=i02,wide_open=i02 [--omit round]`. This writes `<name>_visemes.png` (one row of 128px cells, `rest` = the bust) and `.json` (column names, plus which variant and jaw drop each came from), backing up whatever it replaces. Omit a shape that failed twice; the game falls back to the nearest shape, then `rest`. The raw outputs stay in `visemes/<id>/raw/`, so compositing can be redone for free.
8. **Wire it** (only if the user asked for scenario edits): add `"spriteVisemes"` after `spriteTalk` on every NPC using that portrait, in every scenario (`grep -rl '<name>_talk.png' scenarios/`). Leave player blocks alone, since the player's portrait doesn't animate. Run the validator (validate-scenario skill) and restore any unrelated files it rewrites, such as a regenerated `dungeon_graph`.
9. **Check in game** (playtest-scenario, subagent on `model: "sonnet"`). Open a conversation with a voiced NPC and confirm the sheet loads (`window.MinigameFramework.currentMinigame.ui.portraitRenderer.visemeSheet`), `….portraitRenderer.ttsManager.lipSync.timeline` is set while a line plays, the mouth is at `rest` in pauses, and the blink appears. Tell the agent not to write files in the repo root and not to re-save assets.

### Notes (inpaint)

- **The jaw.** An open mouth needs the chin to drop, and the model won't move a jaw however it is asked: given a bigger mask, it stretched the mouth sideways off the face. So for `medium_open` and `wide_open` the tool moves everything below the lip line down first (1px and 2px at 128px; `--drop` scales it, 0 turns it off), then sends a larger jaw mask (3px wider each side, `--jaw 5` rows past the mouth box, not clipped to the silhouette) so the model draws the open mouth into the gap and blends the seams. Pro Flash paints transparent areas pure white; those are keyed back to transparent.
- **Collar and hair below the chin stay put.** On a bust with a short neck, the chin drop used to carry the collar tips down 1–2px and let the model re-shade the hair beside the jaw (Agent HaX, September 2026). For the open shapes, every jaw-box pixel below the lowest row the chin can reach (mouth box bottom + drop) that isn't skin-coloured in the bust is now restored from the bust (`keep_clothing`).
- **Automatic clean-up.** Lone changed pixels, and light or grey specks painted over background, clothing or hair outside the mouth box, are reverted. Blink frames are exempt, because their eyelids sit outside the mouth box. A speck *inside* the mouth box (nurse1's `wide_open`) has to be fixed by hand: copy the bust's pixel back into the installed sheet.
- **What to expect** (Bernie, then a batch of 17). `round`, `medium_open` and the blink are usually right first time. `teeth` and `small_open` often come back too close to rest, especially on stubbled or low-contrast faces; about one in three needed a second take, and Graham and the male guard never got either. `wide_open` looked like a shout at a 3px drop with a "wide" prompt; a calm "conversational ah" was then too timid across the batch, so the prompt now gives a size (about twice the height of the closed lips, upper teeth just visible). `closed` lost the lip colour on every take, so it isn't generated: the sheet leaves it out and the game uses `rest` for m/b/p.
- **Skip the blink** when the eyes are hidden (sunglasses: `male_spy`); glasses are fine (`male_nerd`). **Skip the character** when the face is hidden (`male_hacker_hood`).
- **Batches.** Keep a JSON of mouth and eye boxes per character, submit in a loop, then review each variant's close-up. The 17-character batch cost 606 generations, plus 150 for re-rolls.
- **Talk-frame batch** (October 2026, 37 characters, six agents in parallel): 582 generations, about 15–16 per character, with extra takes mostly for `teeth`. Lessons:
  - **Parallel agents share the job slots** (10–11 on Tier 2). With six agents, most submissions were refused and generation took hours. Run two or three agents at a time, not six. The client now waits up to ~30 minutes on a 429.
  - **Never `pkill -f "pixellab_pipeline.py visemes"`**: it kills other agents' runs as well. After any killed run, `collect <name>` finishes its submitted jobs without paying again.
  - **Old boxes on flipped busts are mirrored.** Fiona Hartley, Ravi Anand, Sarah Mitchell, Mrs Kowalski and Ms Chen were flipped to face right after their inpaint runs, so the `source` boxes in their .json sat on the cheek. Male office worker's old boxes were off his face entirely. Re-measure every time.
  - **`teeth` is the weak shape:** on stubbled, dark or low-contrast faces, no take may show teeth on a closed jaw. The closest frame (a slightly open mouth with a grey tooth row) is acceptable. Weak shapes from this batch: male_hacker_hood_down, male_hacker_hood_down_v2, female_hacker_hood and Sarah Kim/Mitchell `teeth`; male office worker, male security guard and Fiona `round`.
  - **Read shows only the first frame of `preview.gif`.** Judge the picks from the sheet's cells side by side at 5× instead, and leave the animation for a check in game.
- Lip sync follows TTS audio, so an NPC whose lines get no audio stays on `rest`. Co-speakers (an NPC with a voice but no `storyPath`, whose lines are inside another NPC's story, e.g. Netherton in HaX's briefing) are validated against every Ink story in the mission. Before that fix they were refused with a 403 and stayed silent.

## Stage 3: walk character

```bash
python3 tools/pixellab_pipeline.py character <name> --dry-run
python3 tools/pixellab_pipeline.py character <name> --variants 1      # 20-40 generations EACH
```

It sends the concept as `concept_image`, Gary Whitlock (`2b2d5800-…`) as `style_character_id`, and the style character's size (60px), low top-down. `--style-character <id>` uses another cast member. `--bust-reference` also sends the bust, but it replaces the style character's south sprite as the style centre. Every variant becomes a real character in the account; `pick` lists the unpicked ones for the user to delete by hand.

## Stage 4: standard animations

```bash
python3 tools/pixellab_pipeline.py animate <name|id|url> --dry-run    # shows exactly what is missing
python3 tools/pixellab_pipeline.py animate <name|id|url>
```

This is the house set from the pixellab-character-animations skill: `breathing-idle` 4f, `walk` 6f, `cross-punch` 6f, `lead-jab` 3f, `taking-punch` 6f, `falling-back-death` 7f, in all 8 directions, template mode, 1 generation per direction (48 for a new character). It fills **only the gaps**. New directions go into the existing group for that template, so animations are never split. It keeps the 8 job slots full as they free up (the rolling 7+1 pattern, automatically), retries failed directions, then re-reads the character and reports anything still missing. The web UI shares the same 8 slots.

## Stage 4b: seated frames

Every character gets seated frames, so it can sit on chairs (`js/systems/seating.js`, docs/achitechture/SEATING.md). Without them a player or NPC stands on the chair instead. Since 2026-11-05 every PixelLab atlas a scenario uses and every selectable player avatar has them (108 entries with `sit_from` in `tools/pixellab_characters.json`), so a new character without them is the odd one out.

1. **Make a seated state** of the finished walk character, always with these settings: edit description **"sitting in an invisible chair"** (word for word) and **use colour palette from reference** on. In the web UI that is Create State → Describe the new state → tick "Use color palette from reference". Over the API it is `mcp__pixellab__create_character_state`, or `POST /create-character-state` with `{character_id, edit_description, use_color_palette_from_reference: true, state_name, seed}` (the November batch set `state_name` to the description too). One take makes one frame for each of the 8 directions. About 10 generations for a 60px character; say so before a batch. The state is a separate character in the same group, with no animations; it needs none.
2. **Look at all 8 rotations before importing.** Lay them out on a contact sheet beside the walk character's south idle frame and judge by eye. Re-roll a take with a **floor shadow under the seat** (7 of 99 in the November batch: chidi_okeke, female_nurse1_v2, lorna_easton, lyle_dillard, nilesh_solanki, sarah_mitchell, sofia_marchetti), because the chair art supplies the seat and the shadow shows beside it. Re-roll with the same description and a new `seed`, not a reworded prompt; one re-roll fixed all seven. Also check that the pose reads as seated from the back (N, NE, NW), since the chair's backrest hides the torso on those facings and only the head should show, and that clothes and colours match the walk rotation.
3. **Import** with the state: `import <key> --force --sit-from <state id or URL>`. The 8 rotations become one-frame `sit_<direction>` animations and every other frame is unchanged; the converter keeps them out of the standing feet-line sampling. The manifest records `sit_from`, so later re-imports keep them without the flag. The engine measures each atlas's hip point from `sit_south` at runtime, so no anchor needs setting.
4. **Hand-edited atlases** (nightshade, agent_hax, sarah_mitchell in the November batch): `import` refuses, or the drift check shows existing frames moving. Don't force it, and don't `--adopt` those edits either: the converter places frames differently from the hand alignment, so adopted overrides land at the wrong offsets. Append the 8 sit frames as one new row on the committed atlas PNG and add the `sit_<direction>_frame_000` entries to its JSON, leaving every existing frame untouched.
5. **Check in game** on `scenarios/test_seating` (pick the character as the player avatar, or swap it onto one of the seated NPCs): sit in all four swivel-chair families and one static chair, and look at the south, side and north facings (hips on the seat, head above the backrest when facing away).

## Stage 4c: pose frames (drink, use, phone)

Office-life NPCs can show a one-frame standing pose while they use something (`js/systems/npc-poses.js`, docs/achitechture/NPC_POSES.md): `drink` (a mug at the mouth), `use` (hands at a machine) and `phone` (a handset at the ear). An atlas without pose frames keeps its idle, so this stage is optional, and pose art is still at the test stage: check NPC_POSES.md for what the owner has approved before making a batch.

1. **Make one standing state per pose** of the finished walk character, with **use colour palette from reference** on, as in Stage 4b. One take makes 8 rotations (about 10 generations for a 60px character); say so before a batch, and never start one without the owner's yes.
2. **Look at all 8 rotations** on a contact sheet beside the south idle: the prop should read at 1x (a mug, a phone at the ear), the side views should not read as a reach, and clothes and colours should match the walk rotation.
3. **Import** with the states, by key so the stored settings are kept: `import <key> --force --pose-from drink=<state> --pose-from use=<state> --pose-from phone=<state>`. The flag is repeatable; `name` is one of drink, use, phone, and the state is an id or a pixellab.ai URL. Each state's 8 rotations become `animations/pose_<name>/<direction>/frame_000.png`, flood-filled like every frame, and come out as `pose_<name>_<direction>_frame_000` (the converter keeps the `pose_` name and leaves these frames out of the feet line). The manifest stores `"poses": {name: state id}`; a later `--pose-from` for one name replaces only that name, and a re-import without the flag rebuilds all of them. A re-import by character id or URL with `--key <existing key>` keeps the stored poses and `sit_from` too.
4. **Check nothing else moved**: compare the old and new atlas frame by frame (every frame other than the replaced `pose_<name>_*` should be byte-identical). Overrides in `tools/pixellab_overrides/<key>` are applied after the download, as for every import.
5. **Check in game** on `scenarios/test_needs_sims`: a desk-phone ring while the NPC stands shows `phone`; low caffeine sends it to the coffee machine for `use`, then `drink`, then the idle. Pose frames breathe (head and shoulders sink 1px on a 3.6 s cycle, `js/systems/sprite-breath.js`), as seated frames do; a seated NPC keeps its sit frame.

## Stage 5: review and repair frames

PixelLab often gets a frame, or a whole direction, wrong. Examples found on the mission 2 cast: a south idle facing away in all 4 frames; a single idle frame flipped to a back view; teal trousers across a north walk; lighter skin on one side view; a missing ponytail; an added tie or gloves. Re-rolling can repeat the error, so the tools let you patch or choose between takes.

```bash
python3 tools/pixellab_pipeline.py qa <key>
```

This writes one contact sheet per animation to `tmp/pixellab/_qa/<key>/` (a row per direction: rotation first, then the frames, all at native size and aligned on the figure). **Looking at the sheets is the detector.** In a review of 10 characters, the automatic hints found about 4 real defects among 127 flags and missed most of the real ones. That's why only FACING, JUMP and CANVAS are still flagged. Read every sheet (delegate to a subagent for a whole cast) and compare each row with its rotation, looking for:

1. A frame or strip facing the wrong way. **Check every north and south row frame by frame for front/back flips** (user, 2026-10-12): a north-facing frame that shows a face, a south-facing frame that shows the back of the head, or one frame mid-strip that turns to camera. Combat strips on N/NE/NW are the usual offenders (m03: Victoria's knockout turned to camera).
   **After any `fix --use ai`, re-align the frames.** The API returns every frame re-centred, so an AI-fixed strip drifts 1–12 px per frame and the character jumps sideways in play (m03, 2026-10-12). Shift each AI frame by whole pixels back onto the original frame whose pose it kept (feet for punches, silhouette for falls), and re-mirror any strip mirrored from it.
2. Colours, skin tone or clothing not in the rotation.
3. Missing or added details (hair, tie, gloves).
4. Broken anatomy.
5. A frame that breaks the motion.

Punches and falls often turn towards the camera on N/NE/NW. That's a pattern in the stock templates: fix only the worst cases. CANVAS just means a strip came back on a different frame size; the converter places each size separately.

Fix with the cheapest method that works, and show the user the before/after sheet each command prints:

| Problem                                           | Fix                                                                                                                   | Cost         |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------ |
| One or two bad frames in a strip                  | `fix <key> breathing-idle south 1 --use frame:2` (copy a good frame)                                                  | free         |
| Side view off-model, opposite side is good        | `fix <key> walk east all --use mirror` (opposite side, flipped). Check for one-sided details: badge, lanyard, holster | free         |
| Hand-edited frame                                 | `fix <key> walk north 3 --use file:path.png`                                                                          | free         |
| Whole strip facing wrong / poses unusable         | `reroll <key> breathing-idle south --tries 2`, then `--accept tNN`                                                    | 1 per take   |
| Whole strip off-model, poses fine, no good mirror | `fix <key> walk north all --use ai` (edit against the rotation; poses kept)                                           | ~20 per call |

- `reroll` is non-destructive. Each take is generated in a temporary group, downloaded, and the temporary group deleted, so the character's original animation is untouched. It prints a sheet of the current strip against every take. On Val's south idle, take 1 had one frame flipped to a back view, and take 2 was clean.
- `fix` and `reroll --accept` write frames to `tools/pixellab_overrides/<key>/<template>/<direction>/`, which is **committed** and reapplied by every `import`. Rebuild with `import <key> --offline --force`.
- **Never paint straight onto `assets/characters/<key>.png`.** An online `import` rebuilds the atlas from the PixelLab ZIP plus the overrides, so a direct edit is silently lost (e.g. when adding an animation). Hand edits go in as `fix ... --use file:` or straight into the overrides folder. Before any online `import --force` of an existing key, run `python3 tools/pixellab_drift_audit.py <key>`: it rebuilds offline and lists frames that differ from the committed atlas; `--adopt` saves them as overrides. Audit on 2026-10-17: every atlas clean after adopting nurse2's stethoscope fix and Sarah's (female_office_worker_v2) south-idle nose; agent_hax and nightshade had no local export to check against.
- Overrides are keyed by template/direction/frame number. If a strip is regenerated on PixelLab itself (not via `reroll`), its old overrides still get pasted onto the new frames: check the strip after import and delete stale override files.

## Stage 6: import into the game

```bash
python3 tools/pixellab_pipeline.py import <name|id|url> --key <spriteSheet key>
python3 tools/pixellab_pipeline.py import <key> --offline --force     # rebuild after `fix`
```

- Downloads the ZIP from the API. Nested state folders and web-UI display names (`walking`, `jab_attack`, `animating` ...) are handled: each folder is matched to its template by comparing its pixels with the API frames. Without this, NPCs with display-name folders never animate.
- Online imports download into a staging folder first, then run the drift audit against that fresh download (with poses, white-fill and overrides applied), and only then replace the cached export in `tmp/pixellab/_export/<key>`. A stale cache therefore no longer reports false drift, and a refusal (real unsaved hand edits) leaves the old cache untouched. `--offline` audits against the cache as before.
- Applies the committed overrides, then converts with `tools/convert_pixellab_to_spritesheet.py`. Frames smaller than 80×80 (Pro characters are 60×60) are placed on 80×80 cells, centred with the feet on row 69, because the engine's collision boxes assume that layout. Strips on a different canvas size (backfills can come back at 76 or 80px) get their own placement, from the median standing pose.
- No registration step: writing `<key>.png` and `<key>.json` to `assets/characters/` and setting `"spriteSheet": "<key>"` on the NPC is enough. The game loads only the atlases a scenario uses, by key (`js/systems/character-textures.js`). `--register` is still accepted but does nothing.
- **White backgrounds are cleared only when asked.** Some characters come back from PixelLab with their animation frames (and sometimes the rotations) on opaque white: the m02 night staff (Ernesto, Hodan Warsame: about 9% of all pixels), the_recruiter's taking-punch north-west frames and Bernadette Lyons' white halo. For those, `--clear-white` on `import` (online and `--offline`) or `reroll` flood-fills near-white (every channel 215 or more, low enough to catch the (220,220,221) halo) connected to each frame's edges to full transparency, then clears light specks the fill left (three or four transparent neighbours), on the rotations, the animation frames and the sit frames, before the overrides go on. The manifest remembers it as `"white_bg": true`, so a later re-import or `--offline` rebuild repeats it without the flag. It is off by default because it eats a figure's own white or light clothing wherever the dark outline breaks (it took Sarah's white shirt, 75 frames and about 3,100 pixels, in the November 2026 pose batch, and nicked 100+ other atlases). Before turning it on, check that the PixelLab download really has an opaque white background: look at the corner pixel of an animation frame, or run `clear_edge_white` on the raw frames and see that it removes several percent of the pixels, not a handful. Enclosed white (eye whites, a lanyard badge) stays. `--keep-white` forces it off even for a flagged key. The halo's grey follows the character's palette: Ernesto's was (220,220,221), Hodan Warsame's (188,186,188). When light outlines survive on the sheets, list the palette's light colours; if the figure has none of its own (no grey hair, white shirt or badge on the outline), pass `--white-threshold 185` or so, which the manifest remembers. Grey halo that matches the figure's own greys can't be told apart by colour: re-roll that strip. A near-white detail that touches the background with no outline between them would be cleared too, so check light-coloured clothing on the sheets. The cleaner rewrites the cached export frames in place, so a flagged key's cache no longer holds the raw download; an unflagged key's cache is only safe if the cleaner never ran on it, and a re-download (`import <key> --force`, free) restores the raw frames. Tests: `python3 -m unittest tools/test_pixellab_pipeline.py`.
- Refuses an incomplete character (run `animate` first) unless `--allow-incomplete`. Refuses to overwrite files without `--force`.
- Before replacing an existing atlas (online or `--offline`), runs `tools/pixellab_drift_audit.py` and stops if the atlas has hand-edited frames that aren't in the overrides. Adopt them with `pixellab_drift_audit.py <key> --adopt`, or pass `--ignore-drift` to discard them on purpose.
- Records key → character id in `tools/pixellab_characters.json` (committed), so `import <key>` re-imports by key later.
- **States.** A PixelLab state (web UI, or `POST /create-character-state` with an `edit_description` such as "hands in hoodie pockets") is a separate character in the same group, and the ZIP carries every state as its own folder. `--idle-from <state id>` takes breathing-idle from that state and everything else from the target, e.g. a relaxed pockets idle with hands-out walk and punches (male_hacker_hood_v2, female_hacker_hood_down_v2). Animate the state with `animate <state id> --templates breathing-idle`. The choice is saved in the manifest, and the converted state folder is recorded in `_export/<key>/.state_folder` so `qa` and the converter don't pick a state alphabetically.
- **Back views of open jackets.** Template animations often paint the undershirt where the back panel should be (female_hacker_hood_down_v2: white vest through a yellow hoodie on north/NE/NW). Mirror the clean opposite side where one exists; for north (no mirror) use `fix … --use ai --prompt "Seen from behind: her <colour> hoodie covers her whole back…"`.

**Choosing keys.** A named NPC gets their own key (`bernie_nwosu`). A new take on a generic type gets a new key (`female_nurse1_v2`), because the old keys (`female_nurse1` …) are shared by several missions. Changing an NPC's `spriteSheet` doesn't change their dialogue portrait: `spriteTalk` stays as it was. Say so, because the walk sprite and the portrait may no longer match.

After changing a scenario, run the validator (validate-scenario skill). If the user wants to see it in game, use playtest-scenario.

## Cost (measured September 2026)

| Call                             | Generations                   |
| -------------------------------- | ----------------------------- |
| bust (pixflux)                   | 1 per variant                 |
| talk (animate v3, 8 frames)      | 2 per variant                 |
| visemes --from-talk              | 1 per take (15 for 3 × 5)     |
| visemes (inpaint)                | 6 per shape (~36 for all six) |
| character (Pro)                  | 20–40 per variant             |
| animate (template)               | 1 per direction               |
| seated state (create-character-state, 60px) | ~10 per take       |
| fix --use ai (edit-images-v2)    | 20 per call (up to 16 frames) |
| reroll (template, one direction) | 1 per take                    |
| ZIP export, reads, dry runs      | free                          |

The script records each job's reported usage and prints running totals. Quote those numbers once a run has started.
