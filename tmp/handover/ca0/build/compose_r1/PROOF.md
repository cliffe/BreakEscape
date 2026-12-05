# compose_r1 live proof (keyless server :3465, BE_SPRITE=female_office_worker_v2, headless, throttleFps 20)

Code state: fix/ca-compose-r1 at 6874bab919 (phone CSS 615aab3d57, ca06 text fixes f62c6d8567 and 6874bab919).

Found on the way: the flip view reads the authored `factorStrings.urgencyCalibrated.redFlag` directly (not the evaluated flag), so it still said "the threat of a clamp" after a calm ask. Made that string and `fail` generic; the test now also checks authored factorStrings for every combination.

(a) PASS ca06 at 1920x1080. a_1920_03_filled_calm_ask.png, a_1920_04_scrolled_bottom.png (note: file a_1920_04_scrolled_bottom is from the final run), a_1920_06_flip.png. Fields usable; the Red flags meter sits in flow after Ask; the Send bar is sticky. Picks "Quick one before Friday" + calm ask: 1 amber flag (From line) + the Friday red flag, no clamp text. After Send the sent view's advisory is generic, and the flip view's whole text had no "clamp" (checked by regex). The debrief reads the same strings through redFlagString and is covered by the node test; the six-item defend stage was not played.
(b) PASS ca06 at 360x740. b_360_02_filled.png, b_360_03_bottom.png, b_360_04_top.png. No horizontal scroll (scrollWidth 360). Fields reachable by scrolling the panel; Send is sticky and enabled; the meter is in flow below Ask (clipped behind the Send bar until scrolled, reachable at the bottom). Nothing covers a field.
(c) PASS ca04 at 1920x1080. c_ca04_1920_01.png: wide layout (meter and Send/Back bar fixed under the form). Cheaper check than a main screenshot: `git diff 05a99f42ee -- '*.css'` is 21 added lines, all inside `.mail-client--phone` or the phone media block, none touching wide rules.
(d) PASS ca04 at 360x740. d_ca04_360_01_top.png, d_ca04_360_02_bottom.png. Meter in flow after Ask, Send/Back below it, message prompt readable, no horizontal scroll.

Not proved: debrief screen live (defend stage), single-option sender pickers (needs a decision).
