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
