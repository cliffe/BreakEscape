# Ama Owusu mouth shapes, PixelLab edits (not installed, not committed)

Tool: mcp edit_image_pro_flash on the mirrored init (tmp/pixellab/ama_owusu/bust/b00.png, uploaded via get_upload_url), method=text, use_color_palette_correction=true, seed 0 (random). 12 generations, 6 each (128px). No retries needed: every output faces right, glasses and eyes held.
Credits: 1375.75 -> 1303.75 generations, 72 spent. Subscription, no cash.

## Prompts (shape sentence is the only part that changes)
"Same woman, same pose and framing, still facing right. Edit only her lips and mouth: <SHAPE>. Keep the chin, jaw, nose, glasses, eyes, hair and clothes exactly unchanged."
- teeth: the mouth is closed, her upper front teeth rest on her lower lip, as when saying the letter F
- round: the lips are pushed forward into a small round O shape, as when saying the letter W or the sound oo
- small_open: the lips are slightly parted, a thin dark gap between them
- medium_open: the mouth is half open, a moderate dark opening with a hint of teeth, between slightly parted and wide open

## Pasting (build.py in this folder)
The raw edits repaint the whole head slightly (4,000+ pixels differ from the init, mostly skin tone shifts), and a plain rectangle paste showed as a visible patch. So the paste is narrower than Adaeze's box:
- inside an ellipse centred (67,25), radii 7.5 x 4.6 (about x60-74, y20-30), only pixels whose luminance differs from the init by more than 20, grown by 1px, are taken from the raw
- those pixels snap to the init's own face palette (bright teeth pixels kept as generated)
- everything outside is the init exactly; 60-95 pixels change per shape; transparency identical
Files: <shape>_c1..c3.png pasted, raw/<shape>_1..3.png raw, rawsheet.png (raw full heads, to check pose), mouths8x.png (8x mouth crops: init, c1-c3, wide_open), sheet.png (4x face crops; rows teeth/round/small/medium; columns init, c1, c2, c3, wide_open), anim.gif (6x, rest/small/medium/wide/round/teeth, 0.5 s each).

## Suggested picks
- teeth: c1. Clean bright upper teeth on the lower lip. c2 and c3 are equally good, so any is fine.
- round: c1. The only one that reads as an O; c2 and c3 are faint and look like a frown. The weakest shape overall; worth a re-roll if the owner dislikes c1 (not done, 2 retries held back).
- small_open: c3. A dark thin gap, no stray pixels. c1 has a lone white tooth pixel, c2 is nearly closed.
- medium_open: c1. A dark opening, clearly wider than small and narrower than wide. c2 and c3 show a white teeth strip that reads as the teeth shape.
- wide_open: teeth_t03_f1 as instructed.
Honest caveat: the jaw does not drop (chin unchanged by design), so open shapes rely on the dark gap alone; wide_open's frame does drop the chin a little, so medium may look small beside it.

## Mirrored assets (written, not installed), in mirrored/
- ama_owusu_talk.png: each of the four 128px cells mirrored in place (mirroring the whole 256 sheet would have swapped the cell order)
- ama_owusu_headshot.png: 32x32 whole-image mirror
- ama_owusu_blink_cell.png: backup visemes.png cell 6 (blink), mirrored

## Install (after the owner picks; from the repo root of a worktree, outside this session's no-install limit)
Picks below are the suggestions; change the c-numbers to the owner's. A = $SCR/ama_edit (the scratchpad path).
```
A=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ama_edit
O=tools/pixellab_overrides/ama_owusu/visemes/cells
mkdir -p $O
# if old override cells exist, move them aside first: mkdir -p tmp/delete/ama_old && mv $O/*.png tmp/delete/ama_old/ 2>/dev/null
cp $A/teeth_c1.png $O/teeth.png
cp $A/round_c1.png $O/round.png
cp $A/small_open_c3.png $O/small_open.png
cp $A/medium_open_c1.png $O/medium_open.png
# NOTE.txt: one paragraph, e.g.
echo "teeth, round, small_open and medium_open cells made by PixelLab edit_image_pro_flash edits of the mirrored ama_owusu talk init (one prompt per mouth shape, palette correction on), only lip pixels within an ellipse around the mouth composited onto the init, snapped to the init palette; wide_open is talk frame teeth_t03_f1; owner picks, CA trailer, Dec 2026." > tools/pixellab_overrides/ama_owusu/visemes/NOTE.txt
# rebuild through the pick path (hand cells override the named frames, so reuse any existing frame names; top 22 = first row under the nose)
python3 tools/pixellab_pipeline.py pick ama_owusu visemes talk --frames teeth=teeth_t01_f1,round=round_t01_f1,small_open=small_open_t01_f1,medium_open=medium_open_t01_f1,wide_open=teeth_t03_f1 --top 22
# (needs tmp/pixellab/ama_owusu/visemes/talk_frames from the main checkout. Fallback: python3 tools/viseme_touchups.py ama_owusu)
# the blink: pick keeps the installed sheet's own blink, which is still left-facing. Replace cell 6 afterwards:
python3 - <<'PY'
from PIL import Image
p='public/break_escape/assets/characters/ama_owusu_visemes.png'
s=Image.open(p).convert('RGBA'); b=Image.open('$A/mirrored/ama_owusu_blink_cell.png')
s.paste(b,(6*128,0)); s.save(p)
PY
# mirrored talk sheet and headshot
cp $A/mirrored/ama_owusu_talk.png public/break_escape/assets/characters/ama_owusu_talk.png
cp $A/mirrored/ama_owusu_headshot.png public/break_escape/assets/characters/ama_owusu_headshot.png
# the talk init is already the mirror (uncommitted in public/.../ama_owusu_talk_init.png)
```
Then verify cells 1-4 equal the init above row 22 and in transparency, cell 5 is the talk frame, rest is the init. Commit explicit paths only: the sheet png and json, the four cells, NOTE.txt, talk, headshot, talk_init. Check the json `source` and that the headshot is whatever the engine uses (cell 0 of the talk sheet is also the bust; no further mirror needed).
