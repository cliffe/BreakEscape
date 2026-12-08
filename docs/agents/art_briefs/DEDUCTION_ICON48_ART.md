# Brief 2: the 48 px deduction icon batch (52 icons + the Deduced stamp)

You have the BreakEscape repo, PixelLab MCP and agy (Gemini). Base: branch origin/vm/deduction-icon48 (tip 3367c30cc9). Work on a
new branch `vm/deduction-icon48-art` off it, commit with explicit paths (Node 22 for the checks), and PUSH that branch to origin when
done (the deduction session on the VM fetches it). Never push main.

## Task
Replace the 52 placeholder glyph PNGs in public/break_escape/assets/icons/deduction/ (all 32x32 today, drawn by
tools/make_deduction_icons.py as flat shapes with a two-letter monogram) with real 48x48 pixel art, SAME file names. The code already
expects 48: ICON_ART_PX = 48 in public/break_escape/js/minigames/intel-board/icon-art.js. Do not touch the 60 px tile-*.png frames, the 16 px
badge-*.png or chip-no.png (44x20); they are not glyphs. Already 48 and real art, do not redo, but use as the STYLE LOCK:
key.png, book.png, sigil.png, wave-tattoo.png (12-colour ramps, dark outline, warm gold/brown/teal). Look at them first.

## Style rules
- 48x48 RGBA, fully transparent background, nothing touching the canvas edge (leave 1-2 px margin).
- 2 px dark outline (near-black, like #040101 in the existing art) around the silhouette; no anti-aliasing, hard pixels.
- Palette: stay inside the existing board palette (tools/make_deduction_icons.py PAL: ink #181425, white, greys, red #e03c3c / dark
  red #8c2030, orange, yellow #fad648, lime, green #269450, teal, cyan, blue #3060d2, navy, purple, pink) plus the warm gold/brown/teal
  ramps of key/book/sigil; 8-12 colours per icon, shaded top-left light. Keep each icon's old hue family (e.g. coin yellow,
  usb red, laptop-shield blue) so the board's colour coding survives.
- Readable at 1x (48 px on screen): one bold silhouette per icon, no text or letters (drop the placeholder monograms), no tiny detail.
- Never downscale pixel art. Generate at 48 (or an exact integer multiple you reduce with PixelLab's own pixel tools /
  pixelart_workbench), then verify each file with PIL: size (48,48), mode RGBA, corner pixels alpha 0.
- Generate in STYLE-LOCKED SHEETS, not one at a time: ~6-9 icons per sheet using the key/book/sigil/wave-tattoo PNGs as the style
  reference (e.g. create_image_pro_from_style, or one sheet then slice at fixed cells), look at each sheet, regenerate only the failed
  cells. Budget: about 150 generations at most for the whole batch; stop and report if you reach 100 with fewer than 40 accepted.

## Sigil (exact; check sigil.png and the new lodge icons against it)
A star sinking UNDER three wavy lines, with the waves on top: the star is drawn behind and partly hidden by three stacked wavy
water lines in front. Three waves, not two, not a star over waves. sigil.png is already 48: view it enlarged; if it shows fewer than
three wavy lines or the star on top, redo it to this spec (and wave-tattoo.png stays as is). Never draw a storm or rain.

## The 52 icons to regenerate (file in public/break_escape/assets/icons/deduction/, depicts, notes)
Clue glyphs (board "found clue" cards; old colour in brackets):
- bare-hand: an open bare hand, fingers up (white)   - briefcase: a closed briefcase with a clasp (orange)
- chair-empty: an empty chair, side view (grey)       - coin: a gold coin with a rim (yellow)
- corridor: a corridor receding to a far door (blue)  - desk: a desk with two legs (green)
- door-closed: a closed door, handle visible (dark grey) - door-vestry: a door with a bell above it (purple)
- envelope-out: a sealed envelope leaving, small arrow (white) - eye: an eye (purple iris)
- flask: a conical lab flask with liquid (purple)     - forum: a speech-bubble/forum hexagon (cyan)
- hall: a house-shaped hall front (teal)               - handle-fin: a username tag with a shark-fin mark (teal)
- handle: an online handle/username chip (blue)        - key-hook: a key hanging on a wall hook board (yellow)
- keypad: a numeric door keypad (dark grey)            - keyring: a ring of keys (yellow)
- lantern-book: a lantern over a book (dark red)       - lantern-tattoo: a lantern tattoo on skin (pink)
- laptop-shield: a laptop with a shield on screen (blue) - leaf: a torn manuscript leaf/page (lime)
- moon: a crescent moon, night (navy)                  - name-tag: a name badge with lines (lime)
- parcel-signed: a tied parcel with a signature (orange) - phone: a smartphone, lit screen (dark grey)
- ring: a plain gold ring (yellow)                     - shelf: a three-shelf bookcase (orange)
- stairs: a flight of steps going up (grey)            - station: a harbour/police station front, two windows (red)
- sun: a sun with rays, day (yellow)                   - terrace: a stone terrace with balustrade (green)
- usb: a USB stick (red)                               - weir: water spilling over a weir (teal/cyan)
- will: a will/document with signature lines (white)
Slots (board "what to look for" icons, one per category):
- slot-access (square, blue): a door pass/access card   - slot-device (wide, purple): a device/gadget
- slot-has (tall, green): an item held in hand/pocket   - slot-money (hex, yellow): cash, a banknote or coin pile
- slot-online (diamond, cyan): a globe/online mark      - slot-sent (down triangle, lime): a sent message with arrow
- slot-sign (pentagon, pink): a sign/signpost or badge  - slot-want (triangle, red): a motive, a wanting hand/star
- slot-when (circle, orange): a clock face              - slot-where (arch, teal): a map pin on an archway
Interface glyphs:
- overlay-none: a bold red diagonal slash, drawn over another icon (must stay transparent elsewhere)
- row-full: three grey bars with a gold padlock in the top-right corner (a "row is complete" mark)
- suspect-guilty: a dark-grey shield/arch mark for "guilty"  - suspect-clear: a green circle with a tick for "clear"
- tide: a blue wave readout glyph (the tide meter)           - lightbulb: a yellow bulb with a grey base (hint/tip)
- magnifier: a cyan magnifying glass
(Meanings come from names, tools/make_deduction_icons.py, and how deduction-icon-view.js uses them; where a note above says "or", pick
the clearer silhouette.) Count: 35 clue + 10 slot + 7 interface = 52. Check with the script below.

## Deduced stamp (new file, not in the 52)
Path: public/break_escape/assets/icons/deduced.png, 48x48, same style rules. A "deduced" rubber stamp: a round/rectangular red-ink
stamp impression tilted a few degrees with a thick double border and a tick or magnifier mark inside, ink-red (#e03c3c / #8c2030),
slightly worn texture, transparent background; NO letters (the word "Deduced" is DOM text beside it). It must read as an ink stamp at 1x.
Wire it: in public/break_escape/js/minigames/intel-board/deduction-view.js, `export const DEDUCED_ART = '/break_escape/assets/icons/mark-tick.png';`
(placeholder; the constant exists on origin/main and origin/vm/deduction-engine, not on the icon48 tip) must become
`'/break_escape/assets/icons/deduced.png'`. If your base lacks the constant, add the PNG only and report that; do not invent the view code.

## Landing check (must pass before you commit)
1. `node tools/check-icon-art.mjs` (Node 22) prints "all 56 deduction icons are 48x48"
   (today it lists 52 of 56 wrong).
2. `MERGE_BATCH=1 node test/js/icon-art-landing.test.mjs` passes (it fails with MERGE_BATCH=1 while any glyph is not 48x48).
3. Visual: assemble a contact sheet in scratch (not committed) and check every icon at 1x and 3x on a dark and a mid-grey background.
4. Commit only the PNGs (+ the DEDUCED_ART line if present). Then report accepted/rejected counts and the generation spend.
