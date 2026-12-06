# ca20 café: art list (NEW assets need the owner's yes, one at a time)

Checked first: public/break_escape/assets/objects (chalkboard, chalkboard2, chalkboard3, coffee_station1, coffee_cups1, cake1, glass_coffee_table1, kitchen_counter_sink1, m09_hatch_counter1/2, laptop1-7, plant-large10-12, planter_fig1, fig_plant1), rooms room_qdc_break / room_break / room_hq_break, backgrounds/rooms (m01/m05 break rooms). None is a café serving counter or a small café table; the hatch counters are a kitchen hatch, the glass coffee table is a lounge table. Sizes are provisional: confirm each against the catalogue (tools/pixellab catalogue, the nearest existing prop's footprint) before generating, and generate at that size, never downscale.

## NEW
1. Café serving counter with till and cake display, orthogonal top-down, wood and glass: PixelLab create_map_object, 128x64 (spans 4x2 tiles); no existing counter reads as a café counter.
2. Small round café table with two chairs, orthogonal top-down: PixelLab create_map_object, 64x64; glass_coffee_table1 is a lounge table and no small two-seat table exists. Used 3 to 4 times in the room.
3. Café POV conversation background (barista at the counter, back wall behind): room-pov-background skill (Gemini concept via tools/agy_image.sh, then PixelLab conversion), 400x400, written to assets/backgrounds/rooms/ca20_cafe_blended.png; runs only after dressing and lighting are final.

## REUSED (no generation)
- Menu board: chalkboard.png / chalkboard2.png / chalkboard3.png (wall fixture; chalkboard text names the venue's network "BeanBarrow Guest").
- Espresso machine and cups: coffee_station1, coffee_cups1, qdc_espresso1 (if present on main), cake1.
- Venue access point: lw_guest_ap sprite (wall AP), with its blink emitter as in the lab.
- Pocket rogue AP kit and plant overlay: rogue_ap, rogue_ap_planted, rogue_ap_tucked (already loaded in core/game.js).
- Hiding plants: plant-large10/11/12, planter_fig1.
- Player laptop: laptop1 (open) and its locked look via screen-states.js; player phone: existing phone item art.
- Room shell: room_qdc_break tilemap re-dressed (no new tiles).
- Cast: existing awareness-course sprites for barista, neighbour and queue extras (pick at build from planning_notes/phishing_and_social_engineering/awareness cast, varied ethnicity and age); Zainab keeps zainab_hussain.
