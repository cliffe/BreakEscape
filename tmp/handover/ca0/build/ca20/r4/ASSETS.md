# ca20 café: art list

Nothing is generated until the owner says yes to each NEW line, one at a time. Searched first: public/break_escape/assets/objects (counters, tables, chairs, chalkboards, coffee, plants, laptops), assets/rooms, assets/characters (every walk sprite and headshot), assets/backgrounds/rooms. Each prop is generated at its target size on a grid canvas and cropped exactly to the cell, never downscaled. Props are orthogonal top-down, square to the walls.

Fit check before line 1 is generated: the café shell (room_qdc_break, 10x10 tiles, 320x320 px) must hold the counter (110x44), four tables (40x32 each) with chairs, Kofi behind the counter, Graham at a table, two queue NPCs, the window plant (44x79) and doors west and south, with walkable paths between counter, tables and both doors. The builder lays it out with the stand-ins first and screenshots it; if it does not fit, the plan drops to three tables before any generation.

## NEW (each its own yes)
1. Café serving counter: wood front, a glass cake case at one end, a till on top, no stools baked in. PixelLab create_map_object on a 112x48 canvas, cropped to 110x44 (the footprint of reception_counter1). Existing counters do not read as a place to order coffee: reception_counter1 is an office reception desk, m09_hatch_counter1/2 (22x104, 16x104) are wall hatches, kitchen_counter_sink1 (47x40) is a sink unit. Stand-in until approved: reception_counter1.
2. Small round café table, two-seater, table only (chairs are separate objects so NPCs and the player can sit). PixelLab create_map_object on a 48x48 canvas, cropped to 40x32, smaller than hq_interview_table1 (56x41) and glass_coffee_table1 (52x30). Used four times. Stand-in until approved: glass_coffee_table1.
3. Barista Kofi Mensah, a new person (Q2: this or the fallback). pixellab-character-pipeline from a Gemini concept made with tools/agy_image.sh: 80x80 walk atlas with the stock six animations in 8 directions and seated frames (the cast standard, as zainab_hussain), 32x32 headshot, visemes from talk runs (four talk inits for the owner to pick first). No custom animations. No existing sprite is a café worker: every awareness-cast character has a job at a named firm, and the generic sprites wear office clothes. Fallback (no generation): female_blowse_v2 and its headshot, as Rosa Pereira.
4. Café POV conversation background: Kofi behind the counter, chalkboard and espresso machine on the back wall. room-pov-background skill (Gemini concept via tools/agy_image.sh, then PixelLab conversion), 400x400, written to assets/backgrounds/rooms/ca20_cafe_blended.png. Runs only after the café's dressing and lighting are final.

## REUSED (no generation)
- Café shell: room_qdc_break (tilemap assets/rooms/room_qdc_break.json/.tmj), re-dressed as room type room_ca20_cafe copied from it.
- Porch (Q5): an existing small shell, hall_1x2gu (assets/rooms/hall_1x2gu.json/.tmj, a loaded room type, 10x6 tiles, used as a room in m01), re-dressed as the café porch. Dressing: an existing bench and an A-board or sign from assets/objects, picked by the builder from the catalogue.
- Chairs: aw_chair_north_slate1 (16x30), aw_chair_south_slate1 (16x35), aw_chair_w_slate1 (17x32). No stacked-chair props.
- Menu board: chalkboard (52x54) or chalkboard2 (44x56); espresso: qdc_espresso1 (44x54), coffee_station1 (26x41); cups coffee_cups1 (21x20); cake1 (25x27).
- Café's access point: lw_guest_ap (16x16) with the lab's blink emitter.
- Rogue AP: rogue_ap (24x20, the kit), rogue_ap_planted (16x16, the console sprite), rogue_ap_tucked (12x10, the overlay in the plant and the day-two copy AP).
- Plants: plant-large12 (44x79) is the one hiding spot, by the window; plant-large13 (42x88) and planter_fig1 (32x61) dress the room. plant-large10 and smaller are not hiding spots (SMALL_PLANT).
- Player laptop: laptop1 (24x18) with the workstation open/locked indicator dot. lighting.js `SCREEN_ANCHORS` has no laptop1 entry today, so the builder measures the screen's centre in laptop1.png and adds one (code only, no art). There is no locked laptop picture and none is made: the dot is the only sign of the laptop's state.
- Copy network: if Q7 picks the FREE name, nothing changes here; the copy AP is the same rogue_ap_tucked sprite.
- Cast: zainab_hussain, graham_whitfield, agnieszka_duda, yusuf_demir, jun_watanabe, lorna_easton (her 32x32 headshot is the call avatar). All existing atlases, talk sheets and visemes.
