# Icon size study (packet A2, 3 Dec 2026)

Owner question (ib_icon_art): what icon size, and do they look good as a design, before generating them all.

**Recommendation: 32x32 art, shown at 1x (32 px) in 44 px tiles. Keep the plan's rule (32 px at 1x, 64 px at 2x
only for large surfaces such as the key popover and toasts on desktop). Do not use 24 or 48.**

What the study shows (`icon_size_study/index.html`, a static page; open it from file://; screenshots in the form):

- **24 px** (36 px tile): six tiles plus the marks fit a 360 px phone with room, but a nearest-neighbour 24 art loses the
  detail that tells confusable pairs apart (key, keyring, key-hook; sun, moon; lantern-tattoo, wave-tattoo), and the
  two-letter monograms of the placeholders are unreadable. Only the silhouette is left, so the 49 final icons would
  need to be pure silhouettes. Note: the 24 art here is a mechanical reduction of the 32 placeholders, so this is a
  pessimistic view of a hand-drawn 24 set, but there is no clean integer ratio to the 32 px PixelLab output, so a 24 set
  would be a separate, extra art job.
- **32 px** (44 px tile): the silhouettes, colours and badges read at once; the key line (hood = icon + icon + "no" icon)
  stays on one line on both desktop and 360 px; a six-slot row (the realistic widest) is 6 x 44 + gaps = 284 px, which
  fits a 360 px phone beside no other element if the name and marks sit on their own line, as the plan's phone layout
  already does. 32 is also what the PixelLab batch call makes natively, so no resizing.
- **48 px** (60 px tile, shown as 2x of 24 art, the only integer route): the most legible and the most "game-like", but
  a six-slot row is 6 x 60 + gaps = 380 px, which overflows a 360 px phone; the key lines also wrap. Good as a
  desktop-only size, not as the single size. Using two sizes means two art sets or 2x blow-ups of 24 art.
- **Not tested: 64 px (2x of 32).** Too wide for rows on a phone; fine for toasts, the popover and the "Fits" key line.

Blind check (placeholders, `tools/make_deduction_icons.py`): all 63 are drawn with a distinct silhouette or colour and a
unique two-letter monogram; /none is the `overlay-none` slash laid over the base in the mock; `row-full` has a corner
lock. The monograms are only for placeholders; the final art should rely on shape, as the plan's "telling them apart"
section says. At 32 px the confusable pairs the plan lists are already separable by silhouette in the placeholders
(see `icon_contact_sheet.png`).

Open point for the owner: the unknown-tile `?` glyph is drawn in CSS in the mock; the real `tile-unknown.png` needs a
larger `?` than the 3x5 font gives (A3 interface art).

## PixelLab sample round (3 Dec 2026, owner answer ib_icon_art: "stylised, a book is a picture of a book")

**Generation count: 12 of the approved 16.** 4 icons (book, Drowned Star sigil, key, wave tattoo on a wrist) x 3 sizes
(24, 32, 48). Zero rerolls. Tool: `create_1_direction_object` (sidescroller view, `max_colors` 12, 10 PixelLab generations
per call, so 120 credits; it returns a pack of 64 candidates at 24/32 px and 16 at 48 px, one kept per call). Every prompt
began "orthogonal, front-facing icon, transparent background" and asked for a clean pixel-art UI icon with a dark outline,
readable silhouette and limited palette. The kept frame per call: book 0/0/0, sigil 0/16/2, key 0/3/1, wave 2/1/2
(24/32/48). Not committed: the unpicked candidates (the PixelLab objects stay in the account).

Files, all in `icon_size_study/pixellab/`: the 12 icons (`book_24.png` ...), the static page `index.html` (same mock row and
key as the A2 study, `?m=24|32|48|swatch`), and screenshots `desktop_24/32/48.png`, `phone360_24/32/48.png`,
`swatch_native.png` (Playwright, file://, no server).

Observations by size:

- **24 px:** book, key and star all read at once as pictures of the thing. The star-with-waves-below composition is the
  best sigil of the three sizes (matches "star half under waves"). The wrist tattoo is the weak one: it reads as a raised
  hand, and the blue waves are three or four pixels. A six-slot row (6 x 36 + gaps) fits a 360 px phone with room.
- **32 px:** all four are clearly pictures and the palette is consistent (brown leather, brass, tarnished gold, blue).
  The tattoo reads as a wrist with a wave band. The sigil came back with the waves inside the star rather than under it,
  so it needs a prompt tweak ("waves across the lower half, star points above") in the full batch. Six slots (284 px)
  fit a 360 px phone; the key lines stay on one line on both widths.
- **48 px:** the most attractive and detailed (the book has a clasp and corner plates, the key an ornate bow), the star and
  tattoo waves are crisp. But six 60 px tiles (about 380 px with gaps) overflow a 360 px phone (the screenshot page grows
  to 436 px). Fine as a desktop-only or popover size (2x of 24 is not the same art as native 48).
- Style fit: the PixelLab output has a dark outline and soft shading, a little richer than the 1x HUD icons. A shared
  `max_colors` cap and a fixed palette would tighten it in the batch.

**Recommendation: 32 x 32, shown at 1x in 44 px tiles** (unchanged from A2, now with generated art to back it). It is
the smallest size where the wrist tattoo and the wave detail read, it fits the 360 px row, and it is the batch default.
Keep a 64 px (2x) use for the popover and toasts. Not 48 (overflows phones), and 24 only if the tattoo and `/none`
variants are drawn as pure silhouettes. The owner picks on the form; no batch until then.
