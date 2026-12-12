# ca19 trailer script r2, review R4 (delta, after the takes)

Scope: the measurements taken from the finished takes t03, t03c, t08, t08b and t07, and the CA0 rulings on them. Ratings: B blocks, M must fix, m minor, n note. Result: **B0 M0 m3 n8**. Everything below is from full decodes (`ffmpeg -ss` after `-i`), picture time.

## Rulings in force (CA0)

- n1. `blue_card` joins by `seam`, as in ca03 r3. The lint forbids a flip into a card ("flip is gameplay-to-gameplay"), so the script's "flip: DOUBT for CA0" is settled as a seam. The "Flip" note in the script is superseded.
- n2. In 9:16 the clipped close x on the 520 px modal (x 1188-1205, y 325-350, slightly cut at the modal edge) is covered by a small shot mask in the sampled modal background colour.
- n3. In 9:16 the card and the lesson share one frame (the 960 px output height cannot move y0 above 120 on t08b). Accepted.
- n4. t03c freeze points: hook `freezeAt` 6.2 (beat 1 unpicked), topic `freezeAt` 13.2 (beat 3, options hidden, legend "What do you do?" visible).

## Measurements

**t03c (16:9 is not used).** Modal opens 5.20 with the cap applied and the intro hidden. Beat 1 stable 5.233-7.233; pick lands 7.233 (modal drops 16 px). Next 10.667; beat 2 pick 11.800; Next 12.700 shows beat 3 with the options visible for three frames (12.70-12.77); options, Next choice and hint hidden 12.800-13.500 with the legend visible throughout; restored 13.533; pick 13.833; beat 4 from about 14.77; c4 pick 17.400; montage 20.833. Hence hook 6.2 and topic 13.2 are both inside clean holds. Modal x 700-1220; beat 1 y 258-822, beat 3 y 245-834.

- m1. Beat 3 shows the options for three frames before the hide (12.70-12.77). Not reachable: topic freezes at 13.2.
- n5. Viewed the beat 3 freeze (SCR/r4b/c_ht.png, right panel): "Choice 3 of 4", the situation text and "What do you do?" show; no option boxes, no Next choice, no hint. Passes.

**t03 (16:9).** Pick lands 6.400 (c1_pick 6.386); Next choice 9.800, so pick_restart in 4.90 out 9.30 is clean. Beat changes 10.933, 11.833, 12.933, 13.867; c4 pick lands 16.433; "See where they led" pressed 19.867, montage settled 20.567 (pick_save out 19.40 is clean, led_restart in 20.90 is fine); montage static to 33.575 (led_save in 26.0 out 30.2 is fine).

- n6. Viewed t03 at 12.80 (640 x 360 crop at 640,165): "Choice 3 of 4", the two-line situation and "What do you do?" show, option 1's box is out of the window. The Choices title and the close x are in the window. Passes.

**The y440 edge (pick_restart 16:9, window y 440-980).** Measured on frames at 5.0, 5.5, 6.3, 6.5, 7.5, 8.0 and 9.3 (viewed 5.0, 6.3, 6.5, 7.5, 9.3):
- Before the pick (until 6.40) the "Choice 1 of 4" label has its first ink row at y440 (row 439 is plain panel; yellow rows 440-449). A window starting at y440 clips nothing but leaves **zero margin** above the label.
- After the pick (6.40 on) the label moves to y456-465; the intro ("debrief comes back..." in the Choices intro) ends at y435 (descender rows 433-435 faint, last full text row 432).
- m2. Zero margin above the label before the pick. Fix: use window y437 (cy = (437+270)/1080 = 0.6546, bottom 977). It leaves a 3 px margin before the pick and still excludes the intro's last ink (y435) after it. No B.

**t08 (16:9).** List on screen from about 4.2; marks list 6.634, list-held 10.945-11.157; hover 11.5, row click 11.967 (row_open mark 12.004); pointer parked 12.121 = row_open + 0.117 s (rule: within 0.5, **pass**). Card settled by 12.1 (frame:card mark 12.722). Hold from row_open to the end 25.645 - 12.004 = 13.64 s (rule: 13.5, **pass**). Card in 12.60 (row_open + 0.6) out 17.10; lesson 17.10-23.30. `auth-proof` false (no SPF/DKIM lines); card-body-proof: verdict buttons hidden, body text visible.
- m3. A 454 px change at 12.733-12.800 across x 542-1405, y 20-459 (hover or pointer fade). The card window starts at 12.60, so it falls inside the card shot. Check on the render still at card + 0.2 s that it is not visible as a flash; if it is, move card in to 12.85 (it has 4.5 s of body to spare).
- n7. Card text on screen: From "Quayholt device management <device-management@quayholt.example>", To you@quayholt.example, Time 15:30 (inside the card pane, so "Time 15:30" shows in both takes).

**t08b (narrow).** List on screen from about 4.2, hover 11.167, click 11.633 (row_open 11.660), pointer parked 11.732 = +0.072 s (**pass**), hold 25.257 - 11.660 = 13.60 s (**pass**). List in 6.733 out 10.783 is clear (no change until 11.167; row 1 Piledocs carries the gold focus ring, as in r1). Card in 12.267 out 16.767; lesson 16.767-22.967.

**t07.** Niamh speech 6.54-8.875 and 8.976-11.245 (-45 dB); in 5.26 out 11.48, so her lines sit at shot 1.28-3.615 and 3.716-5.985 and the tail is 0.235 s.

## Notes for the edit

- n8. Geometry as measured. t08 (client x 510-1430, list x 510-815, pane x 825-1405): 16:9 card scale 2, window x480 y125; lesson scale 3, window 640 x 360 at x800 y222. t08b (client x 710-1210, rows y 135-495, pane y 505-885): 16:9 list scale 2 centred; 9:16 list, card and lesson share window x690 y120 scale 2 (n3); 1:1 list x690 y120, card x690 y500, lesson x690 y540. 16:9 niamh win(288,400,2); 9:16 win(340,120,2) with the M15 inset (source 676,746 57 x 44, scale 4, label "ISOLATED BY IT", shot 3.716-5.985); 1:1 win(340,400,2). The inset position and the clipped-x mask are checked on the render.
