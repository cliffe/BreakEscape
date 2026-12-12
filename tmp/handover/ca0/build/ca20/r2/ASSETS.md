# ca20 café: new art (nothing is generated until the owner says yes to each line, one at a time)

Searched first: public/break_escape/assets/objects (counters, tables, chairs, chalkboards, coffee, plants, laptops), assets/rooms (room_qdc_break, room_aw_tarrowby), assets/characters (every walk sprite and headshot), assets/backgrounds/rooms. Sizes are measured against the nearest existing prop. Each prop is generated at its target size on a grid canvas and cropped exactly to the cell, never downscaled.

## NEW
1. Café serving counter (wood front, glass cake case at one end, till on top; orthogonal top-down, no stools baked in): PixelLab create_map_object, generated on a 112x48 canvas and cropped to 110x44, the footprint of reception_counter1 (110x44), the only counter at café scale. reception_counter1 is an office reception desk; m09_hatch_counter1/2 (22x104, 16x104) are wall hatches; kitchen_counter_sink1 (47x40) is a sink unit. None reads as a place to order coffee.
2. Small round café table, two-seater, table only (chairs are separate objects so NPCs and the player can sit): PixelLab create_map_object, generated on a 48x48 canvas and cropped to 40x32, smaller than hq_interview_table1 (56x41) and glass_coffee_table1 (52x30). Used four times in the café. glass_coffee_table1 is a low lounge table, hq_interview_table1 is a meeting table, and lw_oval_table1 (80x40) seats six.
3. Barista, a new person (owner question Q2 picks this or the fallback): pixellab-character-pipeline from a Gemini concept made with tools/agy_image.sh: 80x80 walk atlas with the stock six animations in 8 directions (the cast standard, as zainab_hussain), 32x32 headshot, talk/viseme sheet from talk runs (four talk inits for the owner to pick first). No existing sprite is a café worker: every awareness-cast character already has a job at a named firm, and the generic sprites (female_blowse_v2, male_office_worker_v2) wear office clothes.
4. Café POV conversation background (barista behind the counter, chalkboard and espresso machine on the back wall): room-pov-background skill, Gemini concept via tools/agy_image.sh, then PixelLab conversion, 400x400, written to assets/backgrounds/rooms/ca20_cafe_blended.png. Runs only after the café's dressing and lighting are final. No existing background is a café (the m01/m05/qdc break-room backgrounds are office kitchens).

## REUSED (no generation)
- Room shell: room_qdc_break (tilemap present: assets/rooms/room_qdc_break.json/.tmj), re-dressed as room type room_ca20_cafe copied from it.
- Chairs: aw_chair_north_slate1 (16x30), aw_chair_south_slate1 (16x35), aw_chair_w_slate1 (17x32); chairs up before opening: aw_chairs_stacked_slate1 and chairs_stacked1 (20x45), swapped by revealOnGlobal pairs.
- Menu board: chalkboard (52x54), chalkboard2 (44x56); espresso: qdc_espresso1 (44x54), coffee_station1 (26x41); cups coffee_cups1 (21x20); cake1 (25x27).
- Venue access point: lw_guest_ap (16x16) with the lab's blink emitter.
- Rogue AP kit and overlay: rogue_ap, rogue_ap_planted, rogue_ap_tucked (12x10).
- Plants: plant-large12 (44x79) is the one hiding spot by the window; plant-large13 (42x88) and planter_fig1 (32x61) dress the room. plant-large10 and smaller are not hiding spots (SMALL_PLANT), so none is used as one.
- Player laptop: laptop1 (24x18) with the workstation open/locked indicators.
- Front door: the room shell's own door tiles plus an authored door object with the room's existing door sprite.
- Cast: zainab_hussain, graham_whitfield (neighbour), agnieszka_duda and yusuf_demir (queue), jun_watanabe (the early customer on the trap morning), lorna_easton (the client on the phone; her existing 32x32 headshot is the call avatar). All existing atlases, talk sheets and visemes.
