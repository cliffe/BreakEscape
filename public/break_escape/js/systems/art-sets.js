/**
 * Art sets: room art, props and door styles that load only for a scenario that uses them.
 *
 * game.js preloads the engine's common art for every player. Art held back for later missions (the art_holding/
 * batches) is registered here instead, one entry per set, so an ordinary mission requests none of it. A later batch
 * (the rest of mission 1, then mission 2) adds an entry and its files; no other code changes.
 *
 *   my_set: {
 *       note: 'what it is; gallery scenarios/test_...',
 *       files: [ tilemapTiledJSON('room_x_art', 'rooms/room_x_art.json'), image('my_key', 'art_holding/...png'),
 *                spritesheet('sheet_key', 'url.png', { frameWidth: 32, frameHeight: 32 }),
 *                atlas('atlas_key', 'url.png', 'url.json') ],
 *       roomTypes: [...],   // optional; default: every tilemap key in files
 *       sprites: [...],     // optional; default: every image, spritesheet and atlas key in files
 *       doorStyles: [...],  // optional; door-styles.js ids marked `lazy: true` (their tiles/<key>.png sheets load here)
 *       requires: [...],    // optional; other set ids loaded with this one
 *       when: (scenario) => bool, // optional; a test on the browser's bootstrap that also selects the set (see below)
 *   }
 *
 * A set is chosen when the scenario names one of its room types (rooms[*].type), sprites (the sprite or type of an
 * object or held item: room objects, NPC and object itemsHeld, nested contents, spriteVariants, and the starting or
 * restored inventory) or door styles (scenario, room or doors[] doorStyle), or when its `when` returns true. Room
 * objects and NPCs are not in the bootstrap, so their sprites are found as each room loads (preloadRoom).
 * The inventory tray draws <img> files from assets/objects/<key>.png, not these textures: a prop the player can carry
 * needs its picture there as well.
 *
 * `when(scenario)` only ever sees the browser's bootstrap (GET /scenario, filtered by the server), never the authored
 * scenario. Rooms there carry navigation fields only (no objects or NPCs), and other keys are stripped or reduced:
 * social.deduction holds only DeductionCase::PUBLIC_KEYS. A test on a stripped key is silently false, so check the
 * server filter first. Example: `when: (s) => Boolean(s.social?.deduction?.shot)`; `shot` is public on the lodge
 * branch and false on main until that lands.
 *
 * Keep each map line literal, `tilemapTiledJSON('<type>', 'rooms/<file>.json')`: the Ruby validators read the room
 * types from game.js and this file with the same pattern (comments in this file are ignored).
 *
 * Wiring (no import in game.js or rooms.js; main.js imports this file):
 *   game.js preload, when the scenario JSON arrives: window.ArtSets.queueForScenario(scene, scenario)
 *   game.js start room and rooms.js loadRoom, before a room is built: await window.ArtSets.preloadRoom(roomData)
 * A file that fails to load is logged with its set, key and url and kept in window.ArtSets.failures.
 */
import { styleTextures, createAnimations } from './door-styles.js';
import { activeSceneOf } from './atmosphere/registry.js';

export const tilemapTiledJSON = (key, url) => ({ kind: 'tilemap', key, url });
export const image = (key, url) => ({ kind: 'image', key, url });
export const spritesheet = (key, url, frameConfig) => ({ kind: 'spritesheet', key, url, frameConfig });
export const atlas = (key, url, atlasUrl) => ({ kind: 'atlas', key, url, atlasUrl });

const M04_SIDE_WALL_ROOMS = [
    'room_aes_reception', 'room_aes_ops', 'room_aes_control', 'room_aes_workshop', 'room_aes_security',
    'room_aes_hall1', 'room_aes_hall2', 'room_aes_plant', 'room_aes_dock',
];

export const ART_SETS = {
    // ---------------------------------------------------------------------------------------------------------------
    // Mission 1 (m01), one set per room type (the two hallways share one). Add mission 2's after these.
    // `sprites: []`: only naming the room type selects a set. Several of these pictures are shared between rooms, and
    // a scenario that merely places one of them elsewhere must not load a whole room.
    // ---------------------------------------------------------------------------------------------------------------
    camp_i: {
        note: 'm01 hallways (hall 1 and hall 2); gallery scenarios/test_art_m01_rooms and test_art_hold_camp_i',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_hall_art', 'rooms/room_m01_hall_art.json'),
            tilemapTiledJSON('room_m01_hall2_art', 'rooms/room_m01_hall2_art.json'),
            image('camp_i_m01_hall1', 'art_holding/camp_i/room_m01_hall_art.png'),
            image('camp_i_bench_coat', 'art_holding/camp_i/objects/camp_i_bench_coat.png'),
            image('camp_i_copier', 'art_holding/camp_i/objects/camp_i_copier.png'),
            image('camp_i_m01_hall2', 'art_holding/camp_i/room_m01_hall2_art.png'),
            image('camp_i_cover1', 'art_holding/camp_i/objects/camp_i_cover1.png'),
            image('camp_i_cover2', 'art_holding/camp_i/objects/camp_i_cover2.png'),
            image('camp_i_cover3', 'art_holding/camp_i/objects/camp_i_cover3.png'),
            image('eh02a_magazines', 'art_holding/eh02a/objects/eh02a_magazines.png'),
        ],
    },
    m01_reception: {
        note: 'm01 reception; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_reception_art', 'rooms/room_m01_reception_art.json'),
            image('campaign_m01_reception_floor', 'art_holding/campaign/m01/reception/room_m01_reception_art.png'),
        ],
    },
    m01_it: {
        note: 'm01 IT room; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_it_art', 'rooms/room_m01_it_art.json'),
            image('camp_c_it_floor', 'art_holding/camp_c/it/room_m01_it_art.png'),
            image('camp_c_boxes', 'art_holding/camp_c/objects/camp_c_boxes.png'),
            image('camp_c_cable_nest', 'art_holding/camp_c/objects/camp_c_cable_nest.png'),
            image('camp_c_cans', 'art_holding/camp_c/objects/camp_c_cans.png'),
            image('camp_c_chair_jumper', 'art_holding/camp_c/objects/camp_c_chair_jumper.png'),
            image('camp_c_chassis', 'art_holding/camp_c/objects/camp_c_chassis.png'),
            image('camp_c_fan', 'art_holding/camp_c/objects/camp_c_fan.png'),
            image('chalkboard9', 'art_holding/camp_c/objects/chalkboard9.png'),
            image('desk19', 'art_holding/camp_c/objects/desk19.png'),
            image('servers39', 'art_holding/camp_c/objects/servers39.png'),
            image('smalldesk19', 'art_holding/camp_c/objects/smalldesk19.png'),
            image('smalldesk29', 'art_holding/camp_c/objects/smalldesk29.png'),
            image('smartscreen9', 'art_holding/camp_c/objects/smartscreen9.png'),
        ],
    },
    m01_server: {
        note: 'm01 server room; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_server_art', 'rooms/room_m01_server_art.json'),
            image('camp_c_server_floor', 'art_holding/camp_c/server/room_m01_server_art.png'),
            image('camp_c_boxes', 'art_holding/camp_c/objects/camp_c_boxes.png'),
            image('camp_c_cable_nest', 'art_holding/camp_c/objects/camp_c_cable_nest.png'),
            image('camp_c_cans', 'art_holding/camp_c/objects/camp_c_cans.png'),
            image('camp_c_chassis', 'art_holding/camp_c/objects/camp_c_chassis.png'),
            image('camp_c_drive_stool', 'art_holding/camp_c/objects/camp_c_drive_stool.png'),
            image('camp_c_fan', 'art_holding/camp_c/objects/camp_c_fan.png'),
            image('camp_c_stickies', 'art_holding/camp_c/objects/camp_c_stickies.png'),
            image('servers19', 'art_holding/camp_c/objects/servers19.png'),
            image('servers39', 'art_holding/camp_c/objects/servers39.png'),
            image('servers9', 'art_holding/camp_c/objects/servers9.png'),
            image('smalldesk29', 'art_holding/camp_c/objects/smalldesk29.png'),
            image('smartscreen19', 'art_holding/camp_c/objects/smartscreen19.png'),
        ],
    },
    m01_break: {
        note: 'm01 break room; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_break_art', 'rooms/room_m01_break_art.json'),
            image('camp_b_break_floor', 'art_holding/camp_b/break/room_m01_break_art.png'),
            image('camp_b_counter_kettle', 'art_holding/camp_b/objects/camp_b_counter_kettle.png'),
            image('camp_b_counter_sink', 'art_holding/camp_b/objects/camp_b_counter_sink.png'),
            image('camp_b_lunch', 'art_holding/camp_b/objects/camp_b_lunch.png'),
            image('camp_b_table', 'art_holding/camp_b/objects/camp_b_table.png'),
        ],
    },
    m01_stores: {
        note: 'm01 stores cupboard; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_stores_art', 'rooms/room_m01_stores_art.json'),
            image('camp_r_m01_stores', 'art_holding/camp_r/room_m01_stores_art.png'),
        ],
    },
    m01_manager: {
        note: 'm01 manager office; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_manager_art', 'rooms/room_m01_manager_art.json'),
            image('camp_q_m01_manager', 'art_holding/camp_q/room_m01_manager_art.png'),
            image('camp_q_golf_bag', 'art_holding/camp_q/objects/camp_q_golf_bag.png'),
            image('camp_q_shelf_trophy', 'art_holding/camp_q/objects/camp_q_shelf_trophy.png'),
            image('mug_white', 'art_holding/common/objects/mug_white.png'),
        ],
    },
    m01_kevin: {
        note: 'm01 Kevin office; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_kevin_art', 'rooms/room_m01_kevin_art.json'),
            image('camp_q_m01_kevin', 'art_holding/camp_q/room_m01_kevin_art.png'),
            image('camp_c_chassis', 'art_holding/camp_c/objects/camp_c_chassis.png'),
            image('camp_c_stickies', 'art_holding/camp_c/objects/camp_c_stickies.png'),
            image('camp_d_can', 'art_holding/camp_d/objects/camp_d_can.png'),
            image('camp_d_noodles', 'art_holding/camp_d/objects/camp_d_noodles.png'),
            image('camp_e_cables', 'art_holding/camp_e/objects/camp_e_cables.png'),
            image('camp_q_duck', 'art_holding/camp_q/objects/camp_q_duck.png'),
        ],
    },
    m01_maya: {
        note: 'm01 Maya office; gallery scenarios/test_art_m01_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m01_maya_art', 'rooms/room_m01_maya_art.json'),
            image('camp_q_m01_maya', 'art_holding/camp_q/room_m01_maya_art.png'),
            image('camp_e_doughnuts', 'art_holding/camp_e/objects/camp_e_doughnuts.png'),
            image('camp_g_photo_string', 'art_holding/camp_g/objects/camp_g_photo_string.png'),
            image('camp_q_phone_rig', 'art_holding/camp_q/objects/camp_q_phone_rig.png'),
            image('camp_q_print', 'art_holding/camp_q/objects/camp_q_print.png'),
            image('mug_red', 'art_holding/common/objects/mug_red.png'),
            image('eh02a_magazines', 'art_holding/eh02a/objects/eh02a_magazines.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Mission 2 (m02), one set per room type. `sprites: []` for the same reason as mission 1.
    // ---------------------------------------------------------------------------------------------------------------
    m02_security: {
        note: 'm02 Security Office; gallery scenarios/test_art_m02_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m02_security_art', 'rooms/room_m02_security_art.json'),
            image('camp_s_security', 'art_holding/camp_s/room_m02_security_art.png'),
            image('camp_s_bottle_a', 'art_holding/camp_s/objects/camp_s_bottle_a.png'),
            image('camp_s_briefing_table', 'art_holding/camp_s/objects/camp_s_briefing_table.png'),
            image('camp_s_first_aid', 'art_holding/camp_s/objects/camp_s_first_aid.png'),
            image('camp_s_lost_property', 'art_holding/camp_s/objects/camp_s_lost_property.png'),
            image('camp_s_mug_a', 'art_holding/camp_s/objects/camp_s_mug_a.png'),
            image('camp_s_mug_b', 'art_holding/camp_s/objects/camp_s_mug_b.png'),
            image('camp_s_radio_rack', 'art_holding/camp_s/objects/camp_s_radio_rack.png'),
            image('camp_s_vest_rail', 'art_holding/camp_s/objects/camp_s_vest_rail.png'),
        ],
    },
    m02_kim: {
        note: 'm02 Dr Kim\'s office; gallery scenarios/test_art_m02_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m02_kim_art', 'rooms/room_m02_kim_art.json'),
            image('camp_s_kim', 'art_holding/camp_s/room_m02_kim_art.png'),
            image('camp_s_anatomy', 'art_holding/camp_s/objects/camp_s_anatomy.png'),
            image('camp_s_armchair', 'art_holding/camp_s/objects/camp_s_armchair.png'),
            image('camp_s_certificate1', 'art_holding/camp_s/objects/camp_s_certificate1.png'),
            image('camp_s_certificate2', 'art_holding/camp_s/objects/camp_s_certificate2.png'),
            image('camp_s_coffee_table', 'art_holding/camp_s/objects/camp_s_coffee_table.png'),
            image('camp_s_mug_c', 'art_holding/camp_s/objects/camp_s_mug_c.png'),
            image('camp_s_mug_d', 'art_holding/camp_s/objects/camp_s_mug_d.png'),
            image('camp_s_papers', 'art_holding/camp_s/objects/camp_s_papers.png'),
            image('camp_s_pot_plant', 'art_holding/camp_s/objects/camp_s_pot_plant.png'),
        ],
    },
    m02_corridor: {
        note: 'm02 office corridor; gallery scenarios/test_art_m02_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m02_corridor_art', 'rooms/room_m02_corridor_art.json'),
            image('camp_s_corridor', 'art_holding/camp_s/room_m02_corridor_art.png'),
            image('camp_s_aed', 'art_holding/camp_s/objects/camp_s_aed.png'),
            image('camp_s_plant', 'art_holding/camp_s/objects/camp_s_plant.png'),
        ],
    },
    m02_ward_hall: {
        note: 'm02 ward hall; gallery scenarios/test_art_m02_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m02_ward_hall_art', 'rooms/room_m02_ward_hall_art.json'),
            image('camp_t_ward_hall', 'art_holding/camp_t/room_m02_ward_hall_art.png'),
            image('camp_t_blanket_stool', 'art_holding/camp_t/objects/camp_t_blanket_stool.png'),
            image('camp_t_linen_parked', 'art_holding/camp_t/objects/camp_t_linen_parked.png'),
            image('camp_t_linen_skip', 'art_holding/camp_t/objects/camp_t_linen_skip.png'),
            image('camp_t_plant', 'art_holding/camp_t/objects/camp_t_plant.png'),
            image('camp_t_screen', 'art_holding/camp_t/objects/camp_t_screen.png'),
        ],
    },
    m02_ward_vestibule: {
        note: 'm02 ward vestibule; gallery scenarios/test_art_m02_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m02_ward_vestibule_art', 'rooms/room_m02_ward_vestibule_art.json'),
            image('camp_t_vestibule', 'art_holding/camp_t/room_m02_ward_vestibule_art.png'),
            image('camp_t_table', 'art_holding/camp_t/objects/camp_t_table.png'),
        ],
    },
    m02_ward_approach: {
        note: 'm02 ward approach; gallery scenarios/test_art_m02_rooms',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m02_ward_approach_art', 'rooms/room_m02_ward_approach_art.json'),
            image('camp_t_approach', 'art_holding/camp_t/room_m02_ward_approach_art.png'),
            image('camp_t_balloon', 'art_holding/camp_t/objects/camp_t_balloon.png'),
            image('camp_t_bead_table', 'art_holding/camp_t/objects/camp_t_bead_table.png'),
            image('camp_t_coat', 'art_holding/camp_t/objects/camp_t_coat.png'),
            image('camp_t_cups', 'art_holding/camp_t/objects/camp_t_cups.png'),
            image('camp_t_plant', 'art_holding/camp_t/objects/camp_t_plant.png'),
            image('camp_t_table', 'art_holding/camp_t/objects/camp_t_table.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Missions 5 and 6, server room repaints. `sprites: []` for the same reason as mission 1.
    // ---------------------------------------------------------------------------------------------------------------
    m05_server: {
        note: 'm05 server room (quantum lab); gallery scenarios/test_art_m05_m06_servers',
        sprites: [],
        files: [
            tilemapTiledJSON('room_qdc_servers_art', 'rooms/room_qdc_servers_art.json'),
            image('camp_p_qdc', 'art_holding/camp_p/room_qdc_servers_art.png'),
            image('camp_c_cable_nest', 'art_holding/camp_c/objects/camp_c_cable_nest.png'),
            image('camp_p_air_cooler', 'art_holding/camp_p/objects/camp_p_air_cooler.png'),
            image('camp_p_cabinet_beige', 'art_holding/camp_p/objects/camp_p_cabinet_beige.png'),
            image('camp_p_cabinet_grey', 'art_holding/camp_p/objects/camp_p_cabinet_grey.png'),
            image('camp_p_gas_cylinder', 'art_holding/camp_p/objects/camp_p_gas_cylinder.png'),
            image('camp_p_power_cabinet', 'art_holding/camp_p/objects/camp_p_power_cabinet.png'),
            image('camp_p_rack_ajar', 'art_holding/camp_p/objects/camp_p_rack_ajar.png'),
            image('camp_p_rack_lit', 'art_holding/camp_p/objects/camp_p_rack_lit.png'),
        ],
    },
    m06_server: {
        note: 'm06 server room (crypto exchange); gallery scenarios/test_art_m05_m06_servers',
        sprites: [],
        files: [
            tilemapTiledJSON('room_hce_servers_art', 'rooms/room_hce_servers_art.json'),
            image('camp_p_hce', 'art_holding/camp_p/room_hce_servers_art.png'),
            image('camp_c_cable_nest', 'art_holding/camp_c/objects/camp_c_cable_nest.png'),
            image('camp_c_fan', 'art_holding/camp_c/objects/camp_c_fan.png'),
            image('camp_p_air_cooler', 'art_holding/camp_p/objects/camp_p_air_cooler.png'),
            image('camp_p_banner', 'art_holding/camp_p/objects/camp_p_banner.png'),
            image('camp_p_rack_frame', 'art_holding/camp_p/objects/camp_p_rack_frame.png'),
            image('camp_p_rack_gpu', 'art_holding/camp_p/objects/camp_p_rack_gpu.png'),
            image('camp_p_rack_open', 'art_holding/camp_p/objects/camp_p_rack_open.png'),
            image('camp_p_rack_patch', 'art_holding/camp_p/objects/camp_p_rack_patch.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Mission 3 hall, mission 4 operations office, mission 5 corridor repaints. `sprites: []` as above.
    // ---------------------------------------------------------------------------------------------------------------
    m03_hall: {
        note: 'm03 main hallway; gallery scenarios/test_art_m05_m06_servers',
        sprites: [],
        files: [
            tilemapTiledJSON('room_zds_hall_art', 'rooms/room_zds_hall_art.json'),
            image('camp_m_zds_hall', 'art_holding/camp_m/room_zds_hall_art.png'),
            image('camp_m_crate_hat', 'art_holding/camp_m/objects/camp_m_crate_hat.png'),
            image('camp_m_table', 'art_holding/camp_m/objects/camp_m_table.png'),
        ],
    },
    m04_ops: {
        note: 'm04 operations office; gallery scenarios/test_art_m05_m06_servers',
        sprites: [],
        files: [
            tilemapTiledJSON('room_camp_k_aes_ops', 'rooms/room_camp_k_aes_ops.json'),
            image('camp_k_aes_ops', 'art_holding/camp_k/room_camp_k_aes_ops.png'),
            image('camp_d_thermos', 'art_holding/camp_d/objects/camp_d_thermos.png'),
            image('camp_k_boots', 'art_holding/camp_k/objects/camp_k_boots.png'),
            image('camp_k_drawings', 'art_holding/camp_k/objects/camp_k_drawings.png'),
            image('camp_k_hard_hats', 'art_holding/camp_k/objects/camp_k_hard_hats.png'),
            image('camp_k_hivis_rack', 'art_holding/camp_k/objects/camp_k_hivis_rack.png'),
            image('camp_k_mug_blue', 'art_holding/camp_k/objects/camp_k_mug_blue.png'),
            image('camp_k_mug_red', 'art_holding/camp_k/objects/camp_k_mug_red.png'),
            image('camp_k_plan_wall', 'art_holding/camp_k/objects/camp_k_plan_wall.png'),
            image('camp_k_wellies', 'art_holding/camp_k/objects/camp_k_wellies.png'),
            image('camp_n_shift_desk', 'art_holding/camp_k/objects/camp_n_shift_desk.png'),
        ],
    },
    m05_corridor: {
        note: 'm05 main corridor; gallery scenarios/test_art_m05_m06_servers',
        sprites: [],
        files: [
            tilemapTiledJSON('room_camp_k_qdc_hall', 'rooms/room_camp_k_qdc_hall.json'),
            image('camp_k_qdc_hall', 'art_holding/camp_k/room_camp_k_qdc_hall.png'),
            image('camp_k_box', 'art_holding/camp_k/objects/camp_k_box.png'),
            image('camp_k_chip_case', 'art_holding/camp_k/objects/camp_k_chip_case.png'),
            image('camp_k_planter_low', 'art_holding/camp_k/objects/camp_k_planter_low.png'),
            image('camp_k_planter_tall', 'art_holding/camp_k/objects/camp_k_planter_tall.png'),
            image('camp_n_bench', 'art_holding/camp_k/objects/camp_n_bench.png'),
            image('camp_n_jacket_hooks', 'art_holding/camp_k/objects/camp_n_jacket_hooks.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Missions 7 and 8 rooms painted ahead of their use. One set per room type, `sprites: []` as above.
    // ---------------------------------------------------------------------------------------------------------------
    // m07 uses the painting under its own map name: room_pnw_scada.json (registered in game.js) now draws this
    // set's floor sheet and props, so a scenario with a room_pnw_scada room loads the set by `when`, as m04 does.
    // The gallery's room_m07_scada_art map and the pipe cabinet only it draws are m07_scada_gallery.
    m07_scada: {
        note: 'm07 grid control room, drawn by room_pnw_scada; gallery scenarios/test_art_carry_m07_m08',
        sprites: [],
        when: (s) => Object.values(s.rooms || {}).some(r => r?.type === 'room_pnw_scada'),
        files: [
            image('camp_d_scada_floor', 'art_holding/camp_d/room/room_m07_scada_art.png'),
            image('camp_d_can', 'art_holding/camp_d/objects/camp_d_can.png'),
            image('camp_d_clipboard', 'art_holding/camp_d/objects/camp_d_clipboard.png'),
            image('camp_d_foil', 'art_holding/camp_d/objects/camp_d_foil.png'),
            image('camp_d_master_desk', 'art_holding/camp_d/objects/camp_d_master_desk.png'),
            image('camp_d_mug', 'art_holding/camp_d/objects/camp_d_mug.png'),
            image('camp_d_noodles', 'art_holding/camp_d/objects/camp_d_noodles.png'),
            image('pnw_desk_return9', 'art_holding/camp_d/objects/pnw_desk_return9.png'),
        ],
    },
    m07_scada_gallery: {
        note: 'the first painting of the m07 control room, with its pipe cabinet; gallery only',
        sprites: [],
        requires: ['m07_scada'],
        files: [
            tilemapTiledJSON('room_m07_scada_art', 'rooms/room_m07_scada_art.json'),
            image('camp_d_pipe_cabinet', 'art_holding/camp_d/objects/camp_d_pipe_cabinet.png'),
        ],
    },
    // m08 uses these three paintings under its own map names: room_hq_ops, room_hq_intel and room_hq_interview
    // (registered in game.js) now draw the sets' floor sheets and props, so the sets also load by `when`, as m04's do.
    m07_hq_ops: {
        note: 'SAFETYNET operations floor at night, also drawn by room_hq_ops (m08); gallery scenarios/test_art_carry_m07_m08',
        sprites: [],
        when: (s) => Object.values(s.rooms || {}).some(r => r?.type === 'room_hq_ops'),
        files: [
            tilemapTiledJSON('room_hq_ops_art', 'rooms/room_hq_ops_art.json'),
            image('camp_e_ops_floor', 'art_holding/camp_e/rooms/room_hq_ops_art.png'),
            image('camp_e_bin', 'art_holding/camp_e/objects/camp_e_bin.png'),
            image('camp_e_cables', 'art_holding/camp_e/objects/camp_e_cables.png'),
            image('camp_e_chair_jacket', 'art_holding/camp_e/objects/camp_e_chair_jacket.png'),
            image('camp_e_cup_a', 'art_holding/camp_e/objects/camp_e_cup_a.png'),
            image('camp_e_cup_b', 'art_holding/camp_e/objects/camp_e_cup_b.png'),
            image('camp_e_desk_long', 'art_holding/camp_e/objects/camp_e_desk_long.png'),
            image('camp_e_desk_short', 'art_holding/camp_e/objects/camp_e_desk_short.png'),
            image('camp_e_doughnuts', 'art_holding/camp_e/objects/camp_e_doughnuts.png'),
            image('camp_e_headphones', 'art_holding/camp_e/objects/camp_e_headphones.png'),
            image('camp_e_lit12', 'art_holding/camp_e/objects/camp_e_lit12.png'),
            image('camp_e_lit8', 'art_holding/camp_e/objects/camp_e_lit8.png'),
            image('camp_e_mug_blue', 'art_holding/camp_e/objects/camp_e_mug_blue.png'),
            image('camp_e_mug_red', 'art_holding/camp_e/objects/camp_e_mug_red.png'),
            image('camp_e_mug_white', 'art_holding/camp_e/objects/camp_e_mug_white.png'),
            image('camp_e_plant', 'art_holding/camp_e/objects/camp_e_plant.png'),
            image('camp_e_printout_a', 'art_holding/camp_e/objects/camp_e_printout_a.png'),
            image('camp_e_printout_b', 'art_holding/camp_e/objects/camp_e_printout_b.png'),
            image('camp_e_screen2', 'art_holding/camp_e/objects/camp_e_screen2.png'),
            image('camp_e_stickies_a', 'art_holding/camp_e/objects/camp_e_stickies_a.png'),
            image('camp_e_stickies_b', 'art_holding/camp_e/objects/camp_e_stickies_b.png'),
        ],
    },
    m08_intel: {
        note: 'm08 intelligence analysis room, also drawn by room_hq_intel; gallery scenarios/test_art_carry_m07_m08',
        sprites: [],
        when: (s) => Object.values(s.rooms || {}).some(r => r?.type === 'room_hq_intel'),
        files: [
            tilemapTiledJSON('room_m08_intel_art', 'rooms/room_m08_intel_art.json'),
            image('camp_g_intel_floor', 'art_holding/camp_g/intel/room_m08_intel_art.png'),
            image('camp_g_box_stack', 'art_holding/camp_g/objects/camp_g_box_stack.png'),
            image('camp_g_boxes_low', 'art_holding/camp_g/objects/camp_g_boxes_low.png'),
            image('camp_g_cardigan_seat', 'art_holding/camp_g/objects/camp_g_cardigan_seat.png'),
            image('camp_g_chart_table', 'art_holding/camp_g/objects/camp_g_chart_table.png'),
            image('camp_g_map_rolls', 'art_holding/camp_g/objects/camp_g_map_rolls.png'),
            image('camp_g_photo_string', 'art_holding/camp_g/objects/camp_g_photo_string.png'),
            image('camp_g_projector', 'art_holding/camp_g/objects/camp_g_projector.png'),
            image('hq_console9', 'art_holding/camp_g/objects/hq_console9.png'),
            image('hq_intel_chair_n9', 'art_holding/camp_g/objects/hq_intel_chair_n9.png'),
            image('qdc_filing_steel9', 'art_holding/camp_g/objects/qdc_filing_steel9.png'),
            image('smalldesk9', 'art_holding/camp_g/objects/smalldesk9.png'),
        ],
    },
    m08_interview: {
        note: 'm08 interview room, also drawn by room_hq_interview; gallery scenarios/test_art_carry_m07_m08',
        sprites: [],
        when: (s) => Object.values(s.rooms || {}).some(r => r?.type === 'room_hq_interview'),
        files: [
            tilemapTiledJSON('room_hq_interview_art', 'rooms/room_hq_interview_art.json'),
            image('camp_l_interview_floor', 'art_holding/camp_l/interview/room_hq_interview_art_greytop.png'),
            image('camp_l_bench_blanket', 'art_holding/camp_l/objects/camp_l_bench_blanket.png'),
            image('camp_l_bucket', 'art_holding/camp_l/objects/camp_l_bucket.png'),
            image('camp_l_paper_cup', 'art_holding/camp_l/objects/camp_l_paper_cup.png'),
            image('camp_l_paper_cup_tipped', 'art_holding/camp_l/objects/camp_l_paper_cup_tipped.png'),
            image('camp_l_tapes', 'art_holding/camp_l/objects/camp_l_tapes.png'),
            image('camp_l_tissue', 'art_holding/camp_l/objects/camp_l_tissue.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Missions 5, 6 and 10 rooms painted ahead of their use. `sprites: []` as above.
    // ---------------------------------------------------------------------------------------------------------------
    m10_security: {
        note: 'm10 security office; gallery scenarios/test_art_carry_m05_m06_m10',
        sprites: [],
        files: [
            tilemapTiledJSON('room_m10_security_art', 'rooms/room_m10_security_art.json'),
            image('camp_l_security_floor', 'art_holding/camp_l/security/room_m10_security_art.png'),
            image('camp_l_boot_rack', 'art_holding/camp_l/objects/camp_l_boot_rack.png'),
            image('camp_l_brew_counter', 'art_holding/camp_l/objects/camp_l_brew_counter.png'),
            image('camp_l_card_table', 'art_holding/camp_l/objects/camp_l_card_table.png'),
            image('camp_l_chair_n', 'art_holding/camp_l/objects/camp_l_chair_n.png'),
            image('camp_l_chair_s', 'art_holding/camp_l/objects/camp_l_chair_s.png'),
            image('camp_l_locker_row', 'art_holding/camp_l/objects/camp_l_locker_row.png'),
            image('camp_l_mug', 'art_holding/camp_l/objects/camp_l_mug.png'),
            image('camp_l_radio_bench', 'art_holding/camp_l/objects/camp_l_radio_bench.png'),
            image('camp_l_wall_stretcher', 'art_holding/camp_l/objects/camp_l_wall_stretcher.png'),
            image('flask_green', 'art_holding/common/objects/flask_green.png'),
        ],
    },
    m06_checkpoint: {
        note: 'm06 security checkpoint; gallery scenarios/test_art_carry_m05_m06_m10',
        sprites: [],
        files: [
            tilemapTiledJSON('room_hce_hall_art', 'rooms/room_hce_hall_art.json'),
            image('camp_o_hall', 'art_holding/camp_o/room_hce_hall_art.png'),
            image('camp_o_advert', 'art_holding/camp_o/objects/camp_o_advert.png'),
            image('camp_o_arch', 'art_holding/camp_o/objects/camp_o_arch.png'),
            image('camp_o_crate', 'art_holding/camp_o/objects/camp_o_crate.png'),
            image('camp_o_desk_clutter', 'art_holding/camp_o/objects/camp_o_desk_clutter.png'),
            image('camp_o_xray', 'art_holding/camp_o/objects/camp_o_xray.png'),
        ],
    },
    m05_server_hall: {
        note: 'm05 server hallway; gallery scenarios/test_art_carry_m05_m06_m10',
        sprites: [],
        files: [
            tilemapTiledJSON('room_qdc_server_hall_art', 'rooms/room_qdc_server_hall_art.json'),
            image('camp_o_servers', 'art_holding/camp_o/room_qdc_server_hall_art.png'),
            image('camp_o_coats', 'art_holding/camp_o/objects/camp_o_coats.png'),
            image('camp_o_straps', 'art_holding/camp_o/objects/camp_o_straps.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Mission 4 angled side walls: the sheets of the room_aes_* maps (scripts/room_gen/aes_side_walls.py).
    // Chosen by `when`, not roomTypes: those are the types whose maps a set registers, and game.js registers these.
    // The bootstrap has each room's type, so the sheets load in the preload pass, for a saved game too.
    // ---------------------------------------------------------------------------------------------------------------
    m04_side_walls: {
        note: 'm04 room sheets with angled side walls',
        sprites: [],
        when: (s) => Object.values(s.rooms || {}).some(r => M04_SIDE_WALL_ROOMS.includes(r?.type)),
        files: [
            image('room_aes_reception_sw', 'tiles/rooms/room_aes_reception_sw.png'),
            image('room_aes_ops_sw', 'tiles/rooms/room_aes_ops_sw.png'),
            image('room_aes_control_sw', 'tiles/rooms/room_aes_control_sw.png'),
            image('room_aes_workshop_sw', 'tiles/rooms/room_aes_workshop_sw.png'),
            image('room_aes_security_sw', 'tiles/rooms/room_aes_security_sw.png'),
            image('room_aes_hall1_sw', 'tiles/rooms/room_aes_hall1_sw.png'),
            image('room_aes_hall2_sw', 'tiles/rooms/room_aes_hall2_sw.png'),
            image('room_aes_plant_sw', 'tiles/rooms/room_aes_plant_sw.png'),
            image('room_aes_dock_sw', 'tiles/rooms/room_aes_dock_sw.png'),
            // the operations office's clutter (room_aes_ops; its painted sheet is built by scripts/room_gen/m04_ops_painted.py)
            image('camp_d_thermos', 'art_holding/camp_d/objects/camp_d_thermos.png'),
            image('camp_k_boots', 'art_holding/camp_k/objects/camp_k_boots.png'),
            image('camp_k_hivis_rack', 'art_holding/camp_k/objects/camp_k_hivis_rack.png'),
            image('camp_k_mug_blue', 'art_holding/camp_k/objects/camp_k_mug_blue.png'),
            image('camp_k_mug_red', 'art_holding/camp_k/objects/camp_k_mug_red.png'),
            image('camp_k_planter_tall', 'art_holding/camp_k/objects/camp_k_planter_tall.png'),
        ],
    },
    eh04k_run_deck: {
        note: 'eh04 run deck (the sea run and the Cthulhu fight); gallery scenarios/test_cthulhu_fight',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04k_run_deck', 'rooms/room_eh04k_run_deck.json'),
            image('eh04k_run_deck', 'art_holding/eh04k/room_eh04k_run_deck.png'),
            // the Cthulhu fight: its own sea, then the bow waves (only while the ship runs), then the ship cut out
            image('eh04k_run_deck_wake', 'art_holding/eh04k/room_eh04k_run_deck_wake.png'),
            image('eh04k_run_deck_hull', 'art_holding/eh04k/room_eh04k_run_deck_hull.png'),
            image('eh04k_run_deck_city', 'art_holding/eh04k/room_eh04k_run_deck_city.png'),   // the night city on the fight's horizon
            image('eh04k_lookout', 'art_holding/eh04k/objects/eh04k_lookout.png'),
            image('eh04k_sonar', 'art_holding/eh04k/objects/eh04k_sonar.png'),
            image('eh04k_radio', 'art_holding/eh04k/objects/eh04k_radio.png'),
            image('eh04k_engine', 'art_holding/eh04k/objects/eh04k_engine.png'),
            image('eh04k_wheel', 'art_holding/eh04k/objects/eh04k_wheel.png'),
        ],
    },
    // ART1's close picture of him (688x384, five layers), drawn by systems/cthulhu-view.js; any cthulhuFight block loads it
    eh04_cthulhu_close: {
        note: 'eh04 finale: Cthulhu close, behind the bow; gallery scenarios/test_cthulhu_fight',
        sprites: [],
        when: (s) => Boolean(s?.cthulhuFight),
        files: [
            image('eh04_cthulhu_base', 'art_holding/eh04_cthulhu_close/layers/base.png'),
            image('eh04_cthulhu_tentacle_left', 'art_holding/eh04_cthulhu_close/layers/tentacle_left.png'),
            image('eh04_cthulhu_tentacle_right', 'art_holding/eh04_cthulhu_close/layers/tentacle_right.png'),
            image('eh04_cthulhu_eye_left', 'art_holding/eh04_cthulhu_close/layers/eye_left.png'),
            image('eh04_cthulhu_eye_right', 'art_holding/eh04_cthulhu_close/layers/eye_right.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Eldritch Hacker 3 (eh03), the ship: one set per room type, `sprites: []` as above, and the ship's doors.
    // ---------------------------------------------------------------------------------------------------------------
    // Licence to Hack matched door finishes (door-styles.js lth_*): one set, so a sloped finish's flat fallback loads too.
    lth_door_finishes: {
        note: 'matched door finishes lth_office, lth_steel, lth_wood, lth_secure (selected by naming the style)',
        files: [],
        doorStyles: ['lth_office', 'lth_office_flat', 'lth_steel', 'lth_steel_flat', 'lth_wood', 'lth_wood_flat', 'lth_secure', 'lth_secure_flat'],
    },
    eh03_ship_doors: {
        note: 'eh03 ship door style eh_ship (selected by naming the style)',
        files: [],
        doorStyles: ['eh_ship'],
    },
    eh03_foredeck: {
        note: 'eh03 ship foredeck (outdoor); gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03d_foredeck', 'rooms/room_eh03d_foredeck.json'),
            tilemapTiledJSON('room_eh03d_foredeck_v2', 'rooms/room_eh03d_foredeck_v2.json'),   // bow-up ship layout, grey wall tops
            image('eh03_rope', 'art_holding/eh03/objects/eh03_rope.png'),
            image('eh03d_bitts', 'art_holding/eh03d/objects/eh03d_bitts.png'),
            image('eh03d_container', 'art_holding/eh03d/objects/eh03d_container.png'),
            image('eh03d_container_b', 'art_holding/eh03d/objects/eh03d_container_b.png'),
            image('eh03d_mast', 'art_holding/eh03d/objects/eh03d_mast.png'),
            image('eh03d_mast_m', 'art_holding/eh03d/objects/eh03d_mast_m.png'),
            image('eh03d_vent', 'art_holding/eh03d/objects/eh03d_vent.png'),
            image('eh03d_vent_m', 'art_holding/eh03d/objects/eh03d_vent_m.png'),
            image('eh03d_windlass', 'art_holding/eh03d/objects/eh03d_windlass.png'),
            image('eh03d_windlass_m', 'art_holding/eh03d/objects/eh03d_windlass_m.png'),
            image('room_eh03d_foredeck', 'art_holding/eh03d/room_eh03d_foredeck.png'),
            image('room_eh03d_foredeck_v2', 'art_holding/eh03d/room_eh03d_foredeck_v2.png'),
            image('eh03b_beacon', 'art_holding/eh03b/objects/eh03b_beacon.png'),   // foredeck_v2
            image('eh03b_bitts', 'art_holding/eh03b/objects/eh03b_bitts.png'),   // foredeck_v2
            image('eh03b_chain_heap', 'art_holding/eh03b/objects/eh03b_chain_heap.png'),   // foredeck_v2
            image('eh03b_crates', 'art_holding/eh03b/objects/eh03b_crates.png'),   // foredeck_v2
            image('eh03b_drums', 'art_holding/eh03b/objects/eh03b_drums.png'),   // foredeck_v2
            image('eh03b_lifebuoy_post', 'art_holding/eh03b/objects/eh03b_lifebuoy_post.png'),   // foredeck_v2
            image('eh03b_mooring_coil', 'art_holding/eh03b/objects/eh03b_mooring_coil.png'),   // foredeck_v2
            image('eh03b_vent_mushroom', 'art_holding/eh03b/objects/eh03b_vent_mushroom.png'),   // foredeck_v2
            image('eh03b_winch_angled', 'art_holding/eh03b/objects/eh03b_winch_angled.png'),   // foredeck_v2
        ],
    },
    eh03_bridge: {
        note: 'eh03 ship bridge; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03_bridge', 'rooms/room_eh03_bridge.json'),
            tilemapTiledJSON('room_eh03_bridge_v2', 'rooms/room_eh03_bridge_v2.json'),   // bow-up ship layout, grey wall tops
            image('eh03_helm', 'art_holding/eh03/objects/eh03_helm.png'),
            image('eh03_radar', 'art_holding/eh03/objects/eh03_radar.png'),
            image('eh03_red_bulkhead', 'art_holding/eh03/objects/eh03_red_bulkhead.png'),
            image('eh03_rope', 'art_holding/eh03/objects/eh03_rope.png'),
            image('eh03h_boots', 'art_holding/eh03h/objects/eh03h_boots.png'),
            image('eh03h_bucket', 'art_holding/eh03h/objects/eh03h_bucket.png'),
            image('eh03h_chart_bin', 'art_holding/eh03h/objects/eh03h_chart_bin.png'),
            image('eh03h_chart_flat', 'art_holding/eh03h/objects/eh03h_chart_flat.png'),
            image('eh03h_chart_table', 'art_holding/eh03h/objects/eh03h_chart_table.png'),
            image('eh03h_clock', 'art_holding/eh03h/objects/eh03h_clock.png'),
            image('eh03h_console', 'art_holding/eh03h/objects/eh03h_console.png'),
            image('eh03h_crate', 'art_holding/eh03h/objects/eh03h_crate.png'),
            image('eh03h_extinguisher', 'art_holding/eh03h/objects/eh03h_extinguisher.png'),
            image('eh03h_kitbag', 'art_holding/eh03h/objects/eh03h_kitbag.png'),
            image('eh03h_lantern', 'art_holding/eh03h/objects/eh03h_lantern.png'),
            image('eh03h_lifejackets', 'art_holding/eh03h/objects/eh03h_lifejackets.png'),
            image('eh03h_locker', 'art_holding/eh03h/objects/eh03h_locker.png'),
            image('eh03h_logs', 'art_holding/eh03h/objects/eh03h_logs.png'),
            image('eh03h_parka_chair', 'art_holding/eh03h/objects/eh03h_parka_chair.png'),
            image('room_eh03_bridge', 'art_holding/eh03/room_eh03_bridge.png'),
            image('room_eh03_bridge_v2', 'art_holding/eh03/room_eh03_bridge_v2.png'),
        ],
    },
    eh03_captain_cabin: {
        note: 'eh03 ship captain\'s cabin; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03a_captain_cabin', 'rooms/room_eh03a_captain_cabin.json'),
            tilemapTiledJSON('room_eh03a_captain_cabin_v2', 'rooms/room_eh03a_captain_cabin_v2.json'),   // bow-up ship layout, grey wall tops
            image('eh03a_captain_armchair', 'art_holding/eh03a/objects/eh03a_captain_armchair.png'),
            image('eh03a_captain_basin', 'art_holding/eh03a/objects/eh03a_captain_basin.png'),
            image('eh03a_captain_books', 'art_holding/eh03a/objects/eh03a_captain_books.png'),
            image('eh03a_captain_bucket', 'art_holding/eh03a/objects/eh03a_captain_bucket.png'),
            image('eh03a_captain_bunk', 'art_holding/eh03a/objects/eh03a_captain_bunk.png'),
            image('eh03a_captain_chair', 'art_holding/eh03a/objects/eh03a_captain_chair.png'),
            image('eh03a_captain_charts', 'art_holding/eh03a/objects/eh03a_captain_charts.png'),
            image('eh03a_captain_clock', 'art_holding/eh03a/objects/eh03a_captain_clock.png'),
            image('eh03a_captain_crate', 'art_holding/eh03a/objects/eh03a_captain_crate.png'),
            image('eh03a_captain_desk', 'art_holding/eh03a/objects/eh03a_captain_desk.png'),
            image('eh03a_captain_duffel', 'art_holding/eh03a/objects/eh03a_captain_duffel.png'),
            image('eh03a_captain_floorbooks', 'art_holding/eh03a/objects/eh03a_captain_floorbooks.png'),
            image('eh03a_captain_greatcoat', 'art_holding/eh03a/objects/eh03a_captain_greatcoat.png'),
            image('eh03a_captain_lifejacket', 'art_holding/eh03a/objects/eh03a_captain_lifejacket.png'),
            image('eh03a_captain_locker', 'art_holding/eh03a/objects/eh03a_captain_locker.png'),
            image('eh03a_captain_newspaper', 'art_holding/eh03a/objects/eh03a_captain_newspaper.png'),
            image('eh03a_captain_oilskin', 'art_holding/eh03a/objects/eh03a_captain_oilskin.png'),
            image('eh03a_captain_seaboots', 'art_holding/eh03a/objects/eh03a_captain_seaboots.png'),
            image('eh03a_captain_seachest', 'art_holding/eh03a/objects/eh03a_captain_seachest.png'),
            image('eh03a_captain_sickstool', 'art_holding/eh03a/objects/eh03a_captain_sickstool.png'),
            image('eh03a_captain_slippers', 'art_holding/eh03a/objects/eh03a_captain_slippers.png'),
            image('room_eh03a_captain_cabin', 'art_holding/eh03a/room_eh03a_captain_cabin.png'),
            image('room_eh03a_captain_cabin_v2', 'art_holding/eh03a/room_eh03a_captain_cabin_v2.png'),
        ],
    },
    eh03_radio_room: {
        note: 'eh03 ship radio room; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03a_radio_room', 'rooms/room_eh03a_radio_room.json'),
            tilemapTiledJSON('room_eh03a_radio_room_v2', 'rooms/room_eh03a_radio_room_v2.json'),   // bow-up ship layout, grey wall tops
            image('eh03a_radio_bench', 'art_holding/eh03a/objects/eh03a_radio_bench.png'),
            image('eh03a_radio_boxbig', 'art_holding/eh03a/objects/eh03a_radio_boxbig.png'),
            image('eh03a_radio_boxsmall', 'art_holding/eh03a/objects/eh03a_radio_boxsmall.png'),
            image('eh03a_radio_bucket', 'art_holding/eh03a/objects/eh03a_radio_bucket.png'),
            image('eh03a_radio_chair', 'art_holding/eh03a/objects/eh03a_radio_chair.png'),
            image('eh03a_radio_clock', 'art_holding/eh03a/objects/eh03a_radio_clock.png'),
            image('eh03a_radio_crate', 'art_holding/eh03a/objects/eh03a_radio_crate.png'),
            image('eh03a_radio_desk', 'art_holding/eh03a/objects/eh03a_radio_desk.png'),
            image('eh03a_radio_floorcoil', 'art_holding/eh03a/objects/eh03a_radio_floorcoil.png'),
            image('eh03a_radio_headset', 'art_holding/eh03a/objects/eh03a_radio_headset.png'),
            image('eh03a_radio_manuals', 'art_holding/eh03a/objects/eh03a_radio_manuals.png'),
            image('eh03a_radio_papers', 'art_holding/eh03a/objects/eh03a_radio_papers.png'),
            image('eh03a_radio_parts', 'art_holding/eh03a/objects/eh03a_radio_parts.png'),
            image('eh03a_radio_rack', 'art_holding/eh03a/objects/eh03a_radio_rack.png'),
            image('eh03a_radio_roster', 'art_holding/eh03a/objects/eh03a_radio_roster.png'),
            image('eh03a_radio_sparecoil', 'art_holding/eh03a/objects/eh03a_radio_sparecoil.png'),
            image('eh03a_radio_spares', 'art_holding/eh03a/objects/eh03a_radio_spares.png'),
            image('eh03a_radio_spool', 'art_holding/eh03a/objects/eh03a_radio_spool.png'),
            image('eh03a_radio_toolbox', 'art_holding/eh03a/objects/eh03a_radio_toolbox.png'),
            image('room_eh03a_radio_room', 'art_holding/eh03a/room_eh03a_radio_room.png'),
            image('room_eh03a_radio_room_v2', 'art_holding/eh03a/room_eh03a_radio_room_v2.png'),
        ],
    },
    eh03_mess: {
        note: 'eh03 ship mess; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03e_mess', 'rooms/room_eh03e_mess.json'),
            image('eh03e_mess_bench_an', 'art_holding/eh03e/objects/eh03e_mess_bench_an.png'),
            image('eh03e_mess_bench_as', 'art_holding/eh03e/objects/eh03e_mess_bench_as.png'),
            image('eh03e_mess_bench_bn', 'art_holding/eh03e/objects/eh03e_mess_bench_bn.png'),
            image('eh03e_mess_bench_bs', 'art_holding/eh03e/objects/eh03e_mess_bench_bs.png'),
            image('eh03e_mess_boots', 'art_holding/eh03e/objects/eh03e_mess_boots.png'),
            image('eh03e_mess_boxes', 'art_holding/eh03e/objects/eh03e_mess_boxes.png'),
            image('eh03e_mess_bucket', 'art_holding/eh03e/objects/eh03e_mess_bucket.png'),
            image('eh03e_mess_calendar', 'art_holding/eh03e/objects/eh03e_mess_calendar.png'),
            image('eh03e_mess_clock', 'art_holding/eh03e/objects/eh03e_mess_clock.png'),
            image('eh03e_mess_coat_a', 'art_holding/eh03e/objects/eh03e_mess_coat_a.png'),
            image('eh03e_mess_coat_b', 'art_holding/eh03e/objects/eh03e_mess_coat_b.png'),
            image('eh03e_mess_coat_c', 'art_holding/eh03e/objects/eh03e_mess_coat_c.png'),
            image('eh03e_mess_cot', 'art_holding/eh03e/objects/eh03e_mess_cot.png'),
            image('eh03e_mess_cotbottle', 'art_holding/eh03e/objects/eh03e_mess_cotbottle.png'),
            image('eh03e_mess_counter', 'art_holding/eh03e/objects/eh03e_mess_counter.png'),
            image('eh03e_mess_counter2', 'art_holding/eh03e/objects/eh03e_mess_counter2.png'),
            image('eh03e_mess_extinguisher', 'art_holding/eh03e/objects/eh03e_mess_extinguisher.png'),
            image('eh03e_mess_fridge', 'art_holding/eh03e/objects/eh03e_mess_fridge.png'),
            image('eh03e_mess_lifebuoy', 'art_holding/eh03e/objects/eh03e_mess_lifebuoy.png'),
            image('eh03e_mess_newspaper', 'art_holding/eh03e/objects/eh03e_mess_newspaper.png'),
            image('eh03e_mess_noticeboard', 'art_holding/eh03e/objects/eh03e_mess_noticeboard.png'),
            image('eh03e_mess_potatoes', 'art_holding/eh03e/objects/eh03e_mess_potatoes.png'),
            image('eh03e_mess_shelving', 'art_holding/eh03e/objects/eh03e_mess_shelving.png'),
            image('eh03e_mess_slippers', 'art_holding/eh03e/objects/eh03e_mess_slippers.png'),
            image('eh03e_mess_stool', 'art_holding/eh03e/objects/eh03e_mess_stool.png'),
            image('eh03e_mess_table_a', 'art_holding/eh03e/objects/eh03e_mess_table_a.png'),
            image('eh03e_mess_table_b', 'art_holding/eh03e/objects/eh03e_mess_table_b.png'),
            image('room_eh03e_mess', 'art_holding/eh03e/room_eh03e_mess_grey.png'),   // grey wall tops (ship only)
        ],
    },
    eh03_crew_corridor: {
        note: 'eh03 ship crew corridor; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03c_corridor', 'rooms/room_eh03c_corridor.json'),
            tilemapTiledJSON('room_eh03c_corridor_v2', 'rooms/room_eh03c_corridor_v2.json'),   // bow-up ship layout, grey wall tops
            image('eh03c_corridor_boots', 'art_holding/eh03c/objects/eh03c_corridor_boots.png'),
            image('eh03c_corridor_breaker', 'art_holding/eh03c/objects/eh03c_corridor_breaker.png'),
            image('eh03c_corridor_cabledrum', 'art_holding/eh03c/objects/eh03c_corridor_cabledrum.png'),
            image('eh03c_corridor_coat_a', 'art_holding/eh03c/objects/eh03c_corridor_coat_a.png'),
            image('eh03c_corridor_coat_b', 'art_holding/eh03c/objects/eh03c_corridor_coat_b.png'),
            image('eh03c_corridor_crate', 'art_holding/eh03c/objects/eh03c_corridor_crate.png'),
            image('eh03c_corridor_extinguisher', 'art_holding/eh03c/objects/eh03c_corridor_extinguisher.png'),
            image('eh03c_corridor_firebuckets', 'art_holding/eh03c/objects/eh03c_corridor_firebuckets.png'),
            image('eh03c_corridor_hose', 'art_holding/eh03c/objects/eh03c_corridor_hose.png'),
            image('eh03c_corridor_hosereel', 'art_holding/eh03c/objects/eh03c_corridor_hosereel.png'),
            image('eh03c_corridor_kitbag', 'art_holding/eh03c/objects/eh03c_corridor_kitbag.png'),
            image('eh03c_corridor_lamp0', 'art_holding/eh03c/objects/eh03c_corridor_lamp0.png'),
            image('eh03c_corridor_lamp1', 'art_holding/eh03c/objects/eh03c_corridor_lamp1.png'),
            image('eh03c_corridor_lamp2', 'art_holding/eh03c/objects/eh03c_corridor_lamp2.png'),
            image('eh03c_corridor_lamp3', 'art_holding/eh03c/objects/eh03c_corridor_lamp3.png'),
            image('eh03c_corridor_lantern', 'art_holding/eh03c/objects/eh03c_corridor_lantern.png'),
            image('eh03c_corridor_lifejacket', 'art_holding/eh03c/objects/eh03c_corridor_lifejacket.png'),
            image('eh03c_corridor_lockers', 'art_holding/eh03c/objects/eh03c_corridor_lockers.png'),
            image('eh03c_corridor_mop', 'art_holding/eh03c/objects/eh03c_corridor_mop.png'),
            image('eh03c_corridor_mopbucket', 'art_holding/eh03c/objects/eh03c_corridor_mopbucket.png'),
            image('eh03c_corridor_rucksack', 'art_holding/eh03c/objects/eh03c_corridor_rucksack.png'),
            image('eh03c_corridor_souwester', 'art_holding/eh03c/objects/eh03c_corridor_souwester.png'),
            image('eh03c_corridor_thermometer', 'art_holding/eh03c/objects/eh03c_corridor_thermometer.png'),
            image('eh03c_corridor_ventfan', 'art_holding/eh03c/objects/eh03c_corridor_ventfan.png'),
            image('room_eh03c_corridor', 'art_holding/eh03c/room_eh03c_corridor.png'),
            image('room_eh03c_corridor_v2', 'art_holding/eh03c/room_eh03c_corridor_v2.png'),
        ],
    },
    eh03_cabin_dev: {
        note: 'eh03 ship Dev cabin; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03f_dev', 'rooms/room_eh03f_dev.json'),
            image('eh03f_dev_amp', 'art_holding/eh03f/objects/eh03f_dev_amp.png'),
            image('eh03f_dev_bedroll', 'art_holding/eh03f/objects/eh03f_dev_bedroll.png'),
            image('eh03f_dev_book', 'art_holding/eh03f/objects/eh03f_dev_book.png'),
            image('eh03f_dev_bunk', 'art_holding/eh03f/objects/eh03f_dev_bunk.png'),
            image('eh03f_dev_chest', 'art_holding/eh03f/objects/eh03f_dev_chest.png'),
            image('eh03f_dev_locker', 'art_holding/eh03f/objects/eh03f_dev_locker.png'),
            image('eh03f_dev_socks', 'art_holding/eh03f/objects/eh03f_dev_socks.png'),
            image('eh03f_dev_trainers', 'art_holding/eh03f/objects/eh03f_dev_trainers.png'),
            image('room_eh03f_dev', 'art_holding/eh03f/room_eh03f_dev_grey.png'),   // grey wall tops (ship only)
        ],
    },
    eh03_cabin_joan: {
        note: 'eh03 ship Joan cabin; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03f_joan', 'rooms/room_eh03f_joan.json'),
            image('eh03f_joan_bunk', 'art_holding/eh03f/objects/eh03f_joan_bunk.png'),
            image('eh03f_joan_chest', 'art_holding/eh03f/objects/eh03f_joan_chest.png'),
            image('eh03f_joan_locker', 'art_holding/eh03f/objects/eh03f_joan_locker.png'),
            image('eh03f_joan_slippers', 'art_holding/eh03f/objects/eh03f_joan_slippers.png'),
            image('eh03f_joan_stool', 'art_holding/eh03f/objects/eh03f_joan_stool.png'),
            image('eh03f_joan_wool', 'art_holding/eh03f/objects/eh03f_joan_wool.png'),
            image('room_eh03f_joan', 'art_holding/eh03f/room_eh03f_joan_grey.png'),   // grey wall tops (ship only)
        ],
    },
    eh03_cabin_conor: {
        note: 'eh03 ship Conor cabin; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03f_conor', 'rooms/room_eh03f_conor.json'),
            image('eh03f_conor_bottle', 'art_holding/eh03f/objects/eh03f_conor_bottle.png'),
            image('eh03f_conor_bunk', 'art_holding/eh03f/objects/eh03f_conor_bunk.png'),
            image('eh03f_conor_chest', 'art_holding/eh03f/objects/eh03f_conor_chest.png'),
            image('eh03f_conor_dumbbell_a', 'art_holding/eh03f/objects/eh03f_conor_dumbbell_a.png'),
            image('eh03f_conor_dumbbell_b', 'art_holding/eh03f/objects/eh03f_conor_dumbbell_b.png'),
            image('eh03f_conor_locker', 'art_holding/eh03f/objects/eh03f_conor_locker.png'),
            image('eh03f_conor_rucksack', 'art_holding/eh03f/objects/eh03f_conor_rucksack.png'),
            image('eh03f_conor_socks', 'art_holding/eh03f/objects/eh03f_conor_socks.png'),
            image('eh03f_conor_trainers', 'art_holding/eh03f/objects/eh03f_conor_trainers.png'),
            image('room_eh03f_conor', 'art_holding/eh03f/room_eh03f_conor_grey.png'),   // grey wall tops (ship only)
        ],
    },
    eh03_cabin_luis: {
        note: 'eh03 ship Luis cabin; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03f_luis', 'rooms/room_eh03f_luis.json'),
            image('eh03f_luis_boots', 'art_holding/eh03f/objects/eh03f_luis_boots.png'),
            image('eh03f_luis_bunk', 'art_holding/eh03f/objects/eh03f_luis_bunk.png'),
            image('eh03f_luis_desk', 'art_holding/eh03f/objects/eh03f_luis_desk.png'),
            image('eh03f_luis_kitbag', 'art_holding/eh03f/objects/eh03f_luis_kitbag.png'),
            image('eh03f_luis_locker', 'art_holding/eh03f/objects/eh03f_luis_locker.png'),
            image('eh03f_luis_plate', 'art_holding/eh03f/objects/eh03f_luis_plate.png'),
            image('eh03f_luis_souwester', 'art_holding/eh03f/objects/eh03f_luis_souwester.png'),
            image('room_eh03f_luis', 'art_holding/eh03f/room_eh03f_luis_grey.png'),   // grey wall tops (ship only)
        ],
    },
    eh03_cabin_beatrix: {
        note: 'eh03 ship Beatrix cabin; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03f_beatrix', 'rooms/room_eh03f_beatrix.json'),
            image('eh03f_beatrix_book_floor', 'art_holding/eh03f/objects/eh03f_beatrix_book_floor.png'),
            image('eh03f_beatrix_books_floor', 'art_holding/eh03f/objects/eh03f_beatrix_books_floor.png'),
            image('eh03f_beatrix_boots', 'art_holding/eh03f/objects/eh03f_beatrix_boots.png'),
            image('eh03f_beatrix_bunk', 'art_holding/eh03f/objects/eh03f_beatrix_bunk.png'),
            image('eh03f_beatrix_desk', 'art_holding/eh03f/objects/eh03f_beatrix_desk.png'),
            image('eh03f_beatrix_kettle', 'art_holding/eh03f/objects/eh03f_beatrix_kettle.png'),
            image('eh03f_beatrix_locker', 'art_holding/eh03f/objects/eh03f_beatrix_locker.png'),
            image('room_eh03f_beatrix', 'art_holding/eh03f/room_eh03f_beatrix_grey.png'),   // grey wall tops (ship only)
        ],
    },
    eh03_engine_control: {
        note: 'eh03 ship engine control; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03c_engine', 'rooms/room_eh03c_engine.json'),
            tilemapTiledJSON('room_eh03c_engine_v2', 'rooms/room_eh03c_engine_v2.json'),   // bow-up ship layout, grey wall tops
            image('eh03c_engine_bench', 'art_holding/eh03c/objects/eh03c_engine_bench.png'),
            image('eh03c_engine_bucket', 'art_holding/eh03c/objects/eh03c_engine_bucket.png'),
            image('eh03c_engine_console', 'art_holding/eh03c/objects/eh03c_engine_console.png'),
            image('eh03c_engine_diesel_a', 'art_holding/eh03c/objects/eh03c_engine_diesel_a.png'),
            image('eh03c_engine_diesel_b', 'art_holding/eh03c/objects/eh03c_engine_diesel_b.png'),
            image('eh03c_engine_drums', 'art_holding/eh03c/objects/eh03c_engine_drums.png'),
            image('eh03c_engine_extinguisher', 'art_holding/eh03c/objects/eh03c_engine_extinguisher.png'),
            image('eh03c_engine_filters', 'art_holding/eh03c/objects/eh03c_engine_filters.png'),
            image('eh03c_engine_generator', 'art_holding/eh03c/objects/eh03c_engine_generator.png'),
            image('eh03c_engine_gloves', 'art_holding/eh03c/objects/eh03c_engine_gloves.png'),
            image('eh03c_engine_hardhat', 'art_holding/eh03c/objects/eh03c_engine_hardhat.png'),
            image('eh03c_engine_hosecoil', 'art_holding/eh03c/objects/eh03c_engine_hosecoil.png'),
            image('eh03c_engine_manifold', 'art_holding/eh03c/objects/eh03c_engine_manifold.png'),
            image('eh03c_engine_pump', 'art_holding/eh03c/objects/eh03c_engine_pump.png'),
            image('eh03c_engine_rags', 'art_holding/eh03c/objects/eh03c_engine_rags.png'),
            image('eh03c_engine_receiver', 'art_holding/eh03c/objects/eh03c_engine_receiver.png'),
            image('eh03c_engine_spares', 'art_holding/eh03c/objects/eh03c_engine_spares.png'),
            image('eh03c_engine_switchgear', 'art_holding/eh03c/objects/eh03c_engine_switchgear.png'),
            image('eh03c_engine_thermos', 'art_holding/eh03c/objects/eh03c_engine_thermos.png'),
            image('eh03c_engine_toolbench', 'art_holding/eh03c/objects/eh03c_engine_toolbench.png'),
            image('eh03c_engine_toolbox', 'art_holding/eh03c/objects/eh03c_engine_toolbox.png'),
            image('room_eh03c_engine', 'art_holding/eh03c/room_eh03c_engine.png'),
            image('room_eh03c_engine_v2', 'art_holding/eh03c/room_eh03c_engine_v2.png'),
        ],
    },
    eh03_cargo_hold: {
        note: 'eh03 ship cargo hold; gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03g_cargo', 'rooms/room_eh03g_cargo.json'),
            image('eh03b_chain_heap', 'art_holding/eh03b/objects/eh03b_chain_heap.png'),
            image('eh03b_crates', 'art_holding/eh03b/objects/eh03b_crates.png'),
            image('eh03b_drums', 'art_holding/eh03b/objects/eh03b_drums.png'),
            image('eh03b_paint_tin', 'art_holding/eh03b/objects/eh03b_paint_tin.png'),
            image('eh03c_bucket_water', 'art_holding/eh03c/objects/eh03c_bucket_water.png'),
            image('eh03c_chest_green', 'art_holding/eh03c/objects/eh03c_chest_green.png'),
            image('eh03c_chest_wood', 'art_holding/eh03c/objects/eh03c_chest_wood.png'),
            image('eh03c_engine_hardhat', 'art_holding/eh03c/objects/eh03c_engine_hardhat.png'),
            image('eh03c_lantern', 'art_holding/eh03c/objects/eh03c_lantern.png'),
            image('eh03d_container', 'art_holding/eh03d/objects/eh03d_container.png'),
            image('eh03d_container_b', 'art_holding/eh03d/objects/eh03d_container_b.png'),
            image('eh03g_bulkhead', 'art_holding/eh03g/objects/eh03g_bulkhead.png'),
            image('eh03g_chain', 'art_holding/eh03g/objects/eh03g_chain.png'),
            image('eh03g_fenders', 'art_holding/eh03g/objects/eh03g_fenders.png'),
            image('eh03g_hoist', 'art_holding/eh03g/objects/eh03g_hoist.png'),
            image('eh03g_netted', 'art_holding/eh03g/objects/eh03g_netted.png'),
            image('eh03g_sheeted', 'art_holding/eh03g/objects/eh03g_sheeted.png'),
            image('room_eh03g_cargo', 'art_holding/eh03g/room_eh03g_cargo_grey.png'),   // grey wall tops (ship only)
        ],
    },
    eh03_open_deck: {
        note: 'eh03 ship open deck (outdoor); gallery scenarios/test_art_ship',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh03_open_deck', 'rooms/room_eh03_open_deck.json'),
            tilemapTiledJSON('room_eh03_open_deck_v2', 'rooms/room_eh03_open_deck_v2.json'),   // bow-up ship layout, grey wall tops
            image('eh03b_beacon', 'art_holding/eh03b/objects/eh03b_beacon.png'),
            image('eh03b_bitts', 'art_holding/eh03b/objects/eh03b_bitts.png'),
            image('eh03b_chain_heap', 'art_holding/eh03b/objects/eh03b_chain_heap.png'),
            image('eh03b_crates', 'art_holding/eh03b/objects/eh03b_crates.png'),
            image('eh03b_drums', 'art_holding/eh03b/objects/eh03b_drums.png'),
            image('eh03b_lifeboat', 'art_holding/eh03b/objects/eh03b_lifeboat.png'),
            image('eh03b_lifebuoy_post', 'art_holding/eh03b/objects/eh03b_lifebuoy_post.png'),
            image('eh03b_lifejackets', 'art_holding/eh03b/objects/eh03b_lifejackets.png'),
            image('eh03b_mooring_coil', 'art_holding/eh03b/objects/eh03b_mooring_coil.png'),
            image('eh03b_vent_cowl', 'art_holding/eh03b/objects/eh03b_vent_cowl.png'),
            image('eh03b_vent_mushroom', 'art_holding/eh03b/objects/eh03b_vent_mushroom.png'),
            image('eh03b_winch_angled', 'art_holding/eh03b/objects/eh03b_winch_angled.png'),
            image('room_eh03_open_deck', 'art_holding/eh03b/room_eh03_open_deck.png'),
            image('room_eh03_open_deck_v2', 'art_holding/eh03b/room_eh03_open_deck_v2.png'),
        ],
    },
    // ---------------------------------------------------------------------------------------------------------------
    // Eldritch Hacker 4 (eh04), R'lyeh: one set per room type, `sprites: []` as above, and the doorways with no door.
    // ---------------------------------------------------------------------------------------------------------------
    eh04_rlyeh_doors: {
        note: 'eh04 doorway styles eh_gap* (the wall is cut, no door drawn; selected by naming the style)',
        files: [],
        doorStyles: ['eh_gap', 'eh_gap_basin', 'eh_gap_deck', 'eh_gap_j'],
    },
    eh04_bridge: {
        note: 'eh04 wrecked bridge; gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04j_bridge', 'rooms/room_eh04j_bridge.json'),
            image('eh03_helm', 'art_holding/eh03/objects/eh03_helm.png'),
            image('eh03_radar', 'art_holding/eh03/objects/eh03_radar.png'),
            image('eh03_rope', 'art_holding/eh03/objects/eh03_rope.png'),
            image('eh03a_radio_clock', 'art_holding/eh03a/objects/eh03a_radio_clock.png'),
            image('eh03b_lifejackets', 'art_holding/eh03b/objects/eh03b_lifejackets.png'),
            image('eh03c_corridor_boots', 'art_holding/eh03c/objects/eh03c_corridor_boots.png'),
            image('eh03c_corridor_kitbag', 'art_holding/eh03c/objects/eh03c_corridor_kitbag.png'),
            image('eh03h_chart_bin', 'art_holding/eh03h/objects/eh03h_chart_bin.png'),
            image('eh03h_chart_table', 'art_holding/eh03h/objects/eh03h_chart_table.png'),
            image('eh03h_console', 'art_holding/eh03h/objects/eh03h_console.png'),
            image('eh03h_crate', 'art_holding/eh03h/objects/eh03h_crate.png'),
            image('eh03h_locker', 'art_holding/eh03h/objects/eh03h_locker.png'),
            image('eh04_chair_down', 'art_holding/eh04/redress/objects/eh04_chair_down.png'),
            image('eh04_dead_bulkhead', 'art_holding/eh04/redress/objects/eh04_dead_bulkhead.png'),
            image('eh04h_barrel', 'art_holding/eh04h/objects/eh04h_barrel.png'),
            image('eh04h_binnacle', 'art_holding/eh04h/objects/eh04h_binnacle.png'),
            image('eh04h_chair', 'art_holding/eh04h/objects/eh04h_chair.png'),
            image('eh04h_drawer', 'art_holding/eh04h/objects/eh04h_drawer.png'),
            image('eh04h_extinguisher', 'art_holding/eh04h/objects/eh04h_extinguisher.png'),
            image('eh04h_fitting', 'art_holding/eh04h/objects/eh04h_fitting.png'),
            image('eh04h_handlight', 'art_holding/eh04h/objects/eh04h_handlight.png'),
            image('eh04h_radio', 'art_holding/eh04h/objects/eh04h_radio.png'),
            image('eh04h_telegraph', 'art_holding/eh04h/objects/eh04h_telegraph.png'),
            image('room_eh04j_bridge', 'art_holding/eh04j/room_eh04j_bridge.png'),
        ],
    },
    eh04_captain_cabin: {
        note: 'eh04 captain\'s cabin aground; gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04g_captain_cabin', 'rooms/room_eh04g_captain_cabin.json'),
            image('eh03a_captain_charts', 'art_holding/eh03a/objects/eh03a_captain_charts.png'),
            image('eh03a_captain_clock', 'art_holding/eh03a/objects/eh03a_captain_clock.png'),
            image('eh04g_captain_armchair', 'art_holding/eh04g/objects/eh04g_captain_armchair.png'),
            image('eh04g_captain_basin', 'art_holding/eh04g/objects/eh04g_captain_basin.png'),
            image('eh04g_captain_books', 'art_holding/eh04g/objects/eh04g_captain_books.png'),
            image('eh04g_captain_books_over', 'art_holding/eh04g/objects/eh04g_captain_books_over.png'),
            image('eh04g_captain_broken_glass', 'art_holding/eh04g/objects/eh04g_captain_broken_glass.png'),
            image('eh04g_captain_bucket_over', 'art_holding/eh04g/objects/eh04g_captain_bucket_over.png'),
            image('eh04g_captain_bunk', 'art_holding/eh04g/objects/eh04g_captain_bunk.png'),
            image('eh04g_captain_chair_over', 'art_holding/eh04g/objects/eh04g_captain_chair_over.png'),
            image('eh04g_captain_crate', 'art_holding/eh04g/objects/eh04g_captain_crate.png'),
            image('eh04g_captain_desk', 'art_holding/eh04g/objects/eh04g_captain_desk.png'),
            image('eh04g_captain_drawer', 'art_holding/eh04g/objects/eh04g_captain_drawer.png'),
            image('eh04g_captain_duffel', 'art_holding/eh04g/objects/eh04g_captain_duffel.png'),
            image('eh04g_captain_floorbooks', 'art_holding/eh04g/objects/eh04g_captain_floorbooks.png'),
            image('eh04g_captain_greatcoat', 'art_holding/eh04g/objects/eh04g_captain_greatcoat.png'),
            image('eh04g_captain_lifejacket', 'art_holding/eh04g/objects/eh04g_captain_lifejacket.png'),
            image('eh04g_captain_locker', 'art_holding/eh04g/objects/eh04g_captain_locker.png'),
            image('eh04g_captain_oilskin', 'art_holding/eh04g/objects/eh04g_captain_oilskin.png'),
            image('eh04g_captain_seaboot', 'art_holding/eh04g/objects/eh04g_captain_seaboot.png'),
            image('eh04g_captain_seachest', 'art_holding/eh04g/objects/eh04g_captain_seachest.png'),
            image('eh04g_captain_slippers', 'art_holding/eh04g/objects/eh04g_captain_slippers.png'),
            image('eh04g_captain_stool_over', 'art_holding/eh04g/objects/eh04g_captain_stool_over.png'),
            image('eh04h_walllamp', 'art_holding/eh04h/objects/eh04h_walllamp.png'),
            image('room_eh04g_captain_cabin', 'art_holding/eh04g/room_eh04g_captain_cabin.png'),
        ],
    },
    eh04_mess: {
        note: 'eh04 mess aground; gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04g_mess', 'rooms/room_eh04g_mess.json'),
            image('eh03a_captain_greatcoat', 'art_holding/eh03a/objects/eh03a_captain_greatcoat.png'),
            image('eh03a_radio_clock', 'art_holding/eh03a/objects/eh03a_radio_clock.png'),
            image('eh03a_radio_roster', 'art_holding/eh03a/objects/eh03a_radio_roster.png'),
            image('eh03a_radio_spares', 'art_holding/eh03a/objects/eh03a_radio_spares.png'),
            image('eh03e_mess_bench_an', 'art_holding/eh03e/objects/eh03e_mess_bench_an.png'),
            image('eh03e_mess_bench_as', 'art_holding/eh03e/objects/eh03e_mess_bench_as.png'),
            image('eh03e_mess_boots', 'art_holding/eh03e/objects/eh03e_mess_boots.png'),
            image('eh03e_mess_fridge', 'art_holding/eh03e/objects/eh03e_mess_fridge.png'),
            image('eh03e_mess_lifebuoy', 'art_holding/eh03e/objects/eh03e_mess_lifebuoy.png'),
            image('eh03e_mess_noticeboard', 'art_holding/eh03e/objects/eh03e_mess_noticeboard.png'),
            image('eh03e_mess_potatoes', 'art_holding/eh03e/objects/eh03e_mess_potatoes.png'),
            image('eh03e_mess_slippers', 'art_holding/eh03e/objects/eh03e_mess_slippers.png'),
            image('eh04d_mess_barrel_broken', 'art_holding/eh04d/objects/eh04d_mess_barrel_broken.png'),
            image('eh04d_mess_bottle', 'art_holding/eh04d/objects/eh04d_mess_bottle.png'),
            image('eh04d_mess_bucket_over', 'art_holding/eh04d/objects/eh04d_mess_bucket_over.png'),
            image('eh04d_mess_coat_fallen', 'art_holding/eh04d/objects/eh04d_mess_coat_fallen.png'),
            image('eh04d_mess_cot', 'art_holding/eh04d/objects/eh04d_mess_cot.png'),
            image('eh04d_mess_counter', 'art_holding/eh04d/objects/eh04d_mess_counter.png'),
            image('eh04d_mess_counter2', 'art_holding/eh04d/objects/eh04d_mess_counter2.png'),
            image('eh04d_mess_crate_broken', 'art_holding/eh04d/objects/eh04d_mess_crate_broken.png'),
            image('eh04d_mess_drawer', 'art_holding/eh04d/objects/eh04d_mess_drawer.png'),
            image('eh04d_mess_drawer_up', 'art_holding/eh04d/objects/eh04d_mess_drawer_up.png'),
            image('eh04d_mess_extinguisher_over', 'art_holding/eh04d/objects/eh04d_mess_extinguisher_over.png'),
            image('eh04d_mess_stool_over', 'art_holding/eh04d/objects/eh04d_mess_stool_over.png'),
            image('eh04d_mess_table_a', 'art_holding/eh04d/objects/eh04d_mess_table_a.png'),
            image('eh04d_mess_table_b', 'art_holding/eh04d/objects/eh04d_mess_table_b.png'),
            image('eh04h_walllamp', 'art_holding/eh04h/objects/eh04h_walllamp.png'),
            image('room_eh04g_mess', 'art_holding/eh04d/room_eh04g_mess.png'),
        ],
    },
    eh04_engine: {
        note: 'eh04 engine room aground; gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04g_engine', 'rooms/room_eh04g_engine.json'),
            image('eh03c_corridor_hose', 'art_holding/eh03c/objects/eh03c_corridor_hose.png'),
            image('eh03c_engine_console', 'art_holding/eh03c/objects/eh03c_engine_console.png'),
            image('eh03c_engine_diesel_a', 'art_holding/eh03c/objects/eh03c_engine_diesel_a.png'),
            image('eh03c_engine_diesel_b', 'art_holding/eh03c/objects/eh03c_engine_diesel_b.png'),
            image('eh03c_engine_drums', 'art_holding/eh03c/objects/eh03c_engine_drums.png'),
            image('eh03c_engine_filters', 'art_holding/eh03c/objects/eh03c_engine_filters.png'),
            image('eh03c_engine_generator', 'art_holding/eh03c/objects/eh03c_engine_generator.png'),
            image('eh03c_engine_gloves', 'art_holding/eh03c/objects/eh03c_engine_gloves.png'),
            image('eh03c_engine_hardhat', 'art_holding/eh03c/objects/eh03c_engine_hardhat.png'),
            image('eh03c_engine_manifold', 'art_holding/eh03c/objects/eh03c_engine_manifold.png'),
            image('eh03c_engine_pump', 'art_holding/eh03c/objects/eh03c_engine_pump.png'),
            image('eh03c_engine_rags', 'art_holding/eh03c/objects/eh03c_engine_rags.png'),
            image('eh03c_engine_receiver', 'art_holding/eh03c/objects/eh03c_engine_receiver.png'),
            image('eh03c_engine_spares', 'art_holding/eh03c/objects/eh03c_engine_spares.png'),
            image('eh03c_engine_switchgear', 'art_holding/eh03c/objects/eh03c_engine_switchgear.png'),
            image('eh03c_engine_toolbench', 'art_holding/eh03c/objects/eh03c_engine_toolbench.png'),
            image('eh04d_engine_barrel_broken', 'art_holding/eh04d/objects/eh04d_engine_barrel_broken.png'),
            image('eh04d_engine_bench', 'art_holding/eh04d/objects/eh04d_engine_bench.png'),
            image('eh04d_engine_bucket_over', 'art_holding/eh04d/objects/eh04d_engine_bucket_over.png'),
            image('eh04d_engine_drawer', 'art_holding/eh04d/objects/eh04d_engine_drawer.png'),
            image('eh04d_engine_extinguisher_over', 'art_holding/eh04d/objects/eh04d_engine_extinguisher_over.png'),
            image('eh04d_engine_oilcan_over', 'art_holding/eh04d/objects/eh04d_engine_oilcan_over.png'),
            image('eh04d_engine_thermos', 'art_holding/eh04d/objects/eh04d_engine_thermos.png'),
            image('eh04d_engine_toolbox_over', 'art_holding/eh04d/objects/eh04d_engine_toolbox_over.png'),
            image('eh04h_walllamp', 'art_holding/eh04h/objects/eh04h_walllamp.png'),
            image('room_eh04g_engine', 'art_holding/eh04g/room_eh04g_engine.png'),
        ],
    },
    eh04_brig: {
        note: 'eh04 brig; gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04_brig', 'rooms/room_eh04_brig.json'),
            image('eh03e_mess_lifebuoy', 'art_holding/eh03e/objects/eh03e_mess_lifebuoy.png'),
            image('eh04b_bag_b', 'art_holding/eh04/objects/eh04b_bag_b.png'),
            image('eh04b_cage_a', 'art_holding/eh04/objects/eh04b_cage_a.png'),
            image('eh04b_cage_b', 'art_holding/eh04/objects/eh04b_cage_b.png'),
            image('eh04b_cage_c', 'art_holding/eh04/objects/eh04b_cage_c.png'),
            image('eh04b_cage_d', 'art_holding/eh04/objects/eh04b_cage_d.png'),
            image('eh04b_cage_e', 'art_holding/eh04/objects/eh04b_cage_e.png'),
            image('eh04b_lamp', 'art_holding/eh04/objects/eh04b_lamp.png'),
            image('eh04b_watch_crate', 'art_holding/eh04/objects/eh04b_watch_crate.png'),
            image('room_eh04_brig', 'art_holding/eh04/rooms/room_eh04_brig.png'),
        ],
    },
    eh04_open_deck: {
        note: 'eh04 open deck by day (outdoor); gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04g_open_deck', 'rooms/room_eh04g_open_deck.json'),
            image('eh03a_captain_seaboots', 'art_holding/eh03a/objects/eh03a_captain_seaboots.png'),
            image('eh03b_bitts', 'art_holding/eh03b/objects/eh03b_bitts.png'),
            image('eh03b_chain_heap', 'art_holding/eh03b/objects/eh03b_chain_heap.png'),
            image('eh03b_crates', 'art_holding/eh03b/objects/eh03b_crates.png'),
            image('eh03b_drums', 'art_holding/eh03b/objects/eh03b_drums.png'),
            image('eh03b_mooring_coil', 'art_holding/eh03b/objects/eh03b_mooring_coil.png'),
            image('eh03b_vent_cowl', 'art_holding/eh03b/objects/eh03b_vent_cowl.png'),
            image('eh03b_vent_mushroom', 'art_holding/eh03b/objects/eh03b_vent_mushroom.png'),
            image('eh03b_winch_angled', 'art_holding/eh03b/objects/eh03b_winch_angled.png'),
            image('eh03e_mess_lifebuoy', 'art_holding/eh03e/objects/eh03e_mess_lifebuoy.png'),
            image('eh04b_cans', 'art_holding/eh04/objects/eh04b_cans.png'),
            image('eh04c_bucket_over', 'art_holding/eh04c/objects/eh04c_bucket_over.png'),
            image('eh04c_buoy_post', 'art_holding/eh04c/objects/eh04c_buoy_post.png'),
            image('eh04c_davits', 'art_holding/eh04c/objects/eh04c_davits.png'),
            image('eh04c_drum_over', 'art_holding/eh04c/objects/eh04c_drum_over.png'),
            image('eh04c_lifejackets', 'art_holding/eh04c/objects/eh04c_lifejackets.png'),
            image('eh04c_stool_over', 'art_holding/eh04c/objects/eh04c_stool_over.png'),
            image('room_eh04g_open_deck', 'art_holding/eh04c/room_eh04g_open_deck.png'),
        ],
    },
    eh04_basin: {
        note: 'eh04 basin (outdoor); gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04g_basin', 'rooms/room_eh04g_basin.json'),
            image('eh04_basin_bent', 'art_holding/eh04/objects/eh04_basin_bent.png'),
            image('eh04_basin_bent_m', 'art_holding/eh04/objects/eh04_basin_bent_m.png'),
            image('eh04_basin_blade', 'art_holding/eh04/objects/eh04_basin_blade.png'),
            image('eh04_basin_blade_m', 'art_holding/eh04/objects/eh04_basin_blade_m.png'),
            image('eh04_basin_faces', 'art_holding/eh04/objects/eh04_basin_faces.png'),
            image('eh04_basin_needle', 'art_holding/eh04/objects/eh04_basin_needle.png'),
            image('eh04_basin_vee', 'art_holding/eh04/objects/eh04_basin_vee.png'),
            image('eh04h_carved', 'art_holding/eh04h/objects/eh04h_carved.png'),
            image('eh04h_column', 'art_holding/eh04h/objects/eh04h_column.png'),
            image('eh04h_spiral', 'art_holding/eh04h/objects/eh04h_spiral.png'),
            image('eh04h_stumps', 'art_holding/eh04h/objects/eh04h_stumps.png'),
            image('room_eh04g_basin', 'art_holding/eh04g/room_eh04g_basin.png'),
        ],
    },
    eh04_door_steps: {
        note: 'eh04 steps to the great door (outdoor); gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04g_door_steps', 'rooms/room_eh04g_door_steps.json'),
            image('room_eh04g_door_steps', 'art_holding/eh04e/rooms/room_eh04g_door_steps.png'),
        ],
    },
    // eh04 door_steps with the Door that moves (tools/rlyeh_door_states.py); the set above stays for the art gallery
    eh04m_door_steps: {
        note: 'eh04 steps to the great door, moving leaves and steps collision; used by scenarios/eh04_rlyeh',
        files: [
            tilemapTiledJSON('room_eh04m_door_steps', 'rooms/room_eh04m_door_steps.json'),
            image('room_eh04m_door_steps', 'art_holding/eh04e/rooms/room_eh04m_door_steps.png'),
            image('rlyeh_door_left_shut', 'objects/rlyeh_door_left_shut.png'),
            image('rlyeh_door_left_ajar', 'objects/rlyeh_door_left_ajar.png'),
            image('rlyeh_door_left_opening', 'objects/rlyeh_door_left_opening.png'),
            image('rlyeh_door_left_gaping', 'objects/rlyeh_door_left_gaping.png'),
            image('rlyeh_door_right_shut', 'objects/rlyeh_door_right_shut.png'),
            image('rlyeh_door_right_ajar', 'objects/rlyeh_door_right_ajar.png'),
            image('rlyeh_door_right_opening', 'objects/rlyeh_door_right_opening.png'),
            image('rlyeh_door_right_gaping', 'objects/rlyeh_door_right_gaping.png'),
        ],
    },
    eh04_square: {
        note: 'eh04 square (outdoor); gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04j_square', 'rooms/room_eh04j_square.json'),
            image('eh03a_captain_bucket', 'art_holding/eh03a/objects/eh03a_captain_bucket.png'),
            image('eh03a_captain_seaboots', 'art_holding/eh03a/objects/eh03a_captain_seaboots.png'),
            image('eh04a_camptable', 'art_holding/eh04/objects/eh04a_camptable.png'),
            image('eh04a_comms', 'art_holding/eh04/objects/eh04a_comms.png'),
            image('eh04a_crates', 'art_holding/eh04/objects/eh04a_crates.png'),
            image('eh04a_labhut', 'art_holding/eh04/objects/eh04a_labhut.png'),
            image('eh04a_lantern', 'art_holding/eh04/objects/eh04a_lantern.png'),
            image('eh04a_shack', 'art_holding/eh04/objects/eh04a_shack.png'),
            image('eh04a_washing', 'art_holding/eh04/objects/eh04a_washing.png'),
            image('room_eh04j_square', 'art_holding/eh04j/room_eh04j_square.png'),
        ],
    },
    // eh04 square with the camp painted into the sheet; the set above stays for the art gallery. The object pictures
    // are still loaded, as the square's scenario objects may name them.
    eh04m_square: {
        note: 'eh04 square with the painted camp and pool; used by scenarios/eh04_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04m_square', 'rooms/room_eh04m_square.json'),
            image('eh03a_captain_bucket', 'art_holding/eh03a/objects/eh03a_captain_bucket.png'),
            image('eh03a_captain_seaboots', 'art_holding/eh03a/objects/eh03a_captain_seaboots.png'),
            image('eh04a_camptable', 'art_holding/eh04/objects/eh04a_camptable.png'),
            image('eh04a_comms', 'art_holding/eh04/objects/eh04a_comms.png'),
            image('eh04a_crates', 'art_holding/eh04/objects/eh04a_crates.png'),
            image('eh04a_labhut', 'art_holding/eh04/objects/eh04a_labhut.png'),
            image('eh04a_lantern', 'art_holding/eh04/objects/eh04a_lantern.png'),
            image('eh04a_shack', 'art_holding/eh04/objects/eh04a_shack.png'),
            image('eh04a_washing', 'art_holding/eh04/objects/eh04a_washing.png'),
            image('eh04_key_box', 'art_holding/eh04/objects/eh04_key_box.png'),   // hut_key_box, on the wall by the hut
            image('room_eh04m_square', 'art_holding/eh04m/room_eh04m_square.png'),
        ],
    },
    eh04_lab_hut: {
        note: 'eh04 lab hut; gallery scenarios/test_art_rlyeh',
        sprites: [],
        files: [
            tilemapTiledJSON('room_eh04_lab_hut', 'rooms/room_eh04_lab_hut.json'),
            image('eh04b_bench_glass', 'art_holding/eh04/objects/eh04b_bench_glass.png'),
            image('eh04b_camp_stool', 'art_holding/eh04/objects/eh04b_camp_stool.png'),
            image('eh04b_case', 'art_holding/eh04/objects/eh04b_case.png'),
            image('eh04b_jars', 'art_holding/eh04/objects/eh04b_jars.png'),
            image('eh04b_lantern', 'art_holding/eh04/objects/eh04b_lantern.png'),
            image('eh04b_microscope', 'art_holding/eh04/objects/eh04b_microscope.png'),
            image('eh04b_reader_table', 'art_holding/eh04/objects/eh04b_reader_table.png'),
            image('eh04b_sensor', 'art_holding/eh04/objects/eh04b_sensor.png'),
            image('eh04b_strips', 'art_holding/eh04/objects/eh04b_strips.png'),
            image('room_eh04_lab_hut', 'art_holding/eh04/rooms/room_eh04_lab_hut.png'),
        ],
    },
    // eh03 ship outdoor.surround layers (ART1 tmp/handover/art1/saturday/ship/paint.py); loaded when a room's
    // outdoor.surround names one of them
    eh03_surround: {
        note: 'eh03 ship outdoor.surround layers: bow and sea (foredeck), hull, stern and sea (open deck)',
        files: [
            image('eh03_surround_foredeck', 'art_holding/eh03_surround/eh03_surround_foredeck.png'),
            image('eh03_surround_open_deck', 'art_holding/eh03_surround/eh03_surround_open_deck.png'),
        ],
    },
    // eh04 R'lyeh outdoor scenery; loaded when a room's outdoor.surround names one of them
    eh04_surround: {
        note: 'eh04 outdoor.surround layers (tools/eh_art/rlyeh_surround.py)',
        files: [
            image('eh04_surround_door_steps_sea', 'art_holding/eh04_surround/eh04_surround_door_steps_sea.png'),
            image('eh04_surround_door_steps_city', 'art_holding/eh04_surround/eh04_surround_door_steps_city.png'),
            image('eh04_surround_door_steps_ruins', 'art_holding/eh04_surround/eh04_surround_door_steps_ruins.png'),
            image('eh04_surround_basin_sea', 'art_holding/eh04_surround/eh04_surround_basin_sea.png'),
            image('eh04_surround_basin_ruins', 'art_holding/eh04_surround/eh04_surround_basin_ruins.png'),
            image('eh04_surround_square_sea', 'art_holding/eh04_surround/eh04_surround_square_sea.png'),
            image('eh04_surround_square_ruins', 'art_holding/eh04_surround/eh04_surround_square_ruins.png'),
            image('eh04_surround_run_deck_sea', 'art_holding/eh04_surround/eh04_surround_run_deck_sea.png'),
            image('eh04_surround_run_deck_city', 'art_holding/eh04_surround/eh04_surround_run_deck_city.png'),
            image('eh04_surround_open_deck_sea', 'art_holding/eh04_surround/eh04_surround_open_deck_sea.png'),
            image('eh04_surround_open_deck_ruins', 'art_holding/eh04_surround/eh04_surround_open_deck_ruins.png'),
        ],
    },
    // outdoor.surround engine test: script-drawn placeholders (tools/make_surround_placeholders.py), loaded when a
    // room's outdoor.surround names one of them
    test_outdoor_surround: {
        note: 'outdoor.surround placeholders; gallery scenarios/test_outdoor_surround',
        files: [
            image('test_surround_far', 'art_holding/test_surround/test_surround_far.png'),
            image('test_surround_mid', 'art_holding/test_surround/test_surround_mid.png'),
            image('test_surround_near', 'art_holding/test_surround/test_surround_near.png'),
        ],
    },
};

const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);

/** The trigger lists of a set, defaults filled in from its files. */
export function setTriggers(set) {
    const files = set.files || [];
    return {
        roomTypes: set.roomTypes || files.filter(f => f.kind === 'tilemap').map(f => f.key),
        sprites: set.sprites || files.filter(f => f.kind !== 'tilemap').map(f => f.key),
        doorStyles: set.doorStyles || [],
    };
}

function styleIdOf(spec) {
    if (typeof spec === 'string') return spec;
    if (spec && typeof spec === 'object' && typeof spec.style === 'string') return spec.style;
    return null;
}

/** Adds the sprites of objects or held items, with their contents and itemsHeld. */
function collectItems(items, sprites) {
    if (!Array.isArray(items)) return;
    for (const o of items) {
        if (!o || typeof o !== 'object') continue;
        for (const d of [o, o.scenarioData]) {
            if (!d || typeof d !== 'object') continue;
            if (typeof d.sprite === 'string') sprites.add(d.sprite);
            if (typeof d.type === 'string') sprites.add(d.type);
            if (Array.isArray(d.spriteVariants)) {
                for (const v of d.spriteVariants) if (typeof v?.sprite === 'string') sprites.add(v.sprite);
            }
            collectItems(d.contents, sprites);
            collectItems(d.itemsHeld, sprites);
        }
    }
}

/** What a room asks for: { types, sprites, styles } (Sets), from a bootstrap room or a full room. */
function collectRoom(room, out) {
    if (!room || typeof room !== 'object') return out;
    if (typeof room.type === 'string') out.types.add(room.type);
    const s = styleIdOf(room.doorStyle);
    if (s) out.styles.add(s);
    for (const list of [room.doorStyles, room.doors]) {
        if (!Array.isArray(list)) continue;
        for (const d of list) { const id = styleIdOf(d?.doorStyle); if (id) out.styles.add(id); }
    }
    collectItems(room.objects, out.sprites);
    if (Array.isArray(room.npcs)) for (const n of room.npcs) collectItems(n?.itemsHeld, out.sprites);
    // outdoor.surround scenery: each layer's image key triggers the set that registers it
    const surround = room.outdoor?.surround;
    if (Array.isArray(surround)) for (const e of surround) if (typeof e?.image === 'string' && e.image) out.sprites.add(e.image);
    return out;
}

const emptyAsks = () => ({ types: new Set(), sprites: new Set(), styles: new Set() });

function matchSets(asks, registry, scenario) {
    const ids = [];
    for (const [id, set] of Object.entries(registry)) {
        const t = setTriggers(set);
        let hit = t.roomTypes.some(k => asks.types.has(k)) || t.sprites.some(k => asks.sprites.has(k))
            || t.doorStyles.some(k => asks.styles.has(k));
        if (!hit && scenario && typeof set.when === 'function') {
            try { hit = set.when(scenario) === true; } catch (e) { hit = false; }
        }
        if (hit) ids.push(id);
    }
    return withRequires(ids, registry);
}

/** The ids plus every set they require (transitively), each once, in first-seen order. Unknown ids are dropped. */
export function withRequires(ids, registry = ART_SETS) {
    const out = [];
    const visit = (id) => {
        if (out.includes(id) || !own(registry, id)) return;
        out.push(id);
        for (const r of registry[id].requires || []) visit(r);
    };
    for (const id of ids) visit(id);
    return out;
}

/** Set ids a scenario needs (in the game, the server's bootstrap), `when` tests included. */
export function artSetsForScenario(scenario, registry = ART_SETS) {
    if (!scenario || typeof scenario !== 'object') return [];
    const asks = emptyAsks();
    const s = styleIdOf(scenario.doorStyle);
    if (s) asks.styles.add(s);
    for (const room of Object.values(scenario.rooms || {})) collectRoom(room, asks);
    // Held from the start (new game) or restored from the save (the server then drops startItemsInInventory)
    collectItems(scenario.startItemsInInventory, asks.sprites);
    collectItems(scenario.playerInventory, asks.sprites);
    return matchSets(asks, registry, scenario);
}

/** Set ids one room needs (its type, objects, NPCs' held items and door styles). `when` is scenario-wide and not asked here. */
export function artSetsForRoom(roomData, registry = ART_SETS) {
    return matchSets(collectRoom(roomData, emptyAsks()), registry, null);
}

/**
 * A tilemap and a texture live in different Phaser caches, so they may share a key: a room's own sheet
 * picture is keyed like its map (the room type), which wall tops and door caps rely on.
 */
const fileId = (kind, key) => `${String(kind).startsWith('tilemap') ? 'map' : 'tex'}:${key}`;

/** The files of the sets, door style sheets included, once per key and cache: [{ set, kind, key, url, ... }]. */
export function filesForSets(ids, registry = ART_SETS) {
    const seen = new Map();
    for (const id of ids) {
        const set = registry[id];
        if (!set) continue;
        for (const f of set.files || []) if (!seen.has(fileId(f.kind, f.key))) seen.set(fileId(f.kind, f.key), { set: id, ...f });
        for (const styleId of set.doorStyles || []) {
            for (const t of styleTextures(styleId)) {
                if (seen.has(fileId(t.kind, t.key))) continue;
                const url = `tiles/${t.key}.png`;
                seen.set(fileId(t.kind, t.key), t.kind === 'sheet'
                    ? { set: id, kind: 'spritesheet', key: t.key, url, frameConfig: { frameWidth: 32, frameHeight: t.height } }
                    : { set: id, kind: 'image', key: t.key, url });
            }
        }
    }
    return [...seen.values()];
}

export const failures = [];
const tracked = new WeakMap();   // scene -> Map fileId -> file entry (for loaderror messages)
const failedIds = new Set();

function present(scene, f) {
    if (f.kind === 'tilemap') return scene.cache?.tilemap?.exists?.(f.key) === true;
    return scene.textures?.exists?.(f.key) === true;
}

function watchErrors(scene) {
    let map = tracked.get(scene);
    if (map) return map;
    map = new Map();
    tracked.set(scene, map);
    scene.load.on?.('loaderror', (file) => {
        const f = file && map.get(fileId(file.type, file.key));
        if (!f) return;
        const entry = { set: f.set, key: f.key, url: f.url };
        failures.push(entry);
        failedIds.add(fileId(f.kind, f.key));
        console.error(`[ArtSets] set '${f.set}' failed to load '${f.key}' from ${f.url}`);
    });
    return map;
}

/**
 * Queue the files of the sets (and their requires) that are neither loaded nor already queued. Returns the queued
 * keys. Does not start the loader: in preload the files join the running pass.
 */
export function queueArtSets(scene, ids, registry = ART_SETS) {
    if (!scene?.load) return [];
    const map = watchErrors(scene);
    const pending = new Set((scene.load.list?.entries || []).map(f => fileId(f.type, f.key)));
    const queued = [];
    for (const f of filesForSets(withRequires(ids, registry), registry)) {
        const id = fileId(f.kind, f.key);
        if (map.has(id) || pending.has(id) || present(scene, f)) continue;
        map.set(id, f);
        if (f.kind === 'tilemap') scene.load.tilemapTiledJSON(f.key, f.url);
        else if (f.kind === 'image') scene.load.image(f.key, f.url);
        else if (f.kind === 'spritesheet') scene.load.spritesheet(f.key, f.url, f.frameConfig);
        else if (f.kind === 'atlas') scene.load.atlas(f.key, f.url, f.atlasUrl);
        else continue;
        queued.push(f.key);
    }
    return queued;
}

/** From game.js preload, when the scenario JSON has arrived. Returns the queued keys. */
export function queueForScenario(scene, scenario, registry = ART_SETS) {
    return queueArtSets(scene, artSetsForScenario(scenario, registry), registry);
}

/**
 * Before a room is built: load what its sets need that has not loaded yet. Resolves when those files have loaded or
 * failed, or after 5 s, so a stalled fetch never holds a room build. Door animations are made after a late load.
 */
export function preloadRoom(roomData, { scene = activeSceneOf(), registry = ART_SETS, timeoutMs = 5000 } = {}) {
    const ids = artSetsForRoom(roomData, registry);
    if (!ids.length || !scene?.load) return Promise.resolve([]);
    const queued = queueArtSets(scene, ids, registry);
    // Wait for every file of these sets still missing, also those an earlier call queued, but not one that failed
    const need = filesForSets(withRequires(ids, registry), registry)
        .filter(f => !present(scene, f) && !failedIds.has(fileId(f.kind, f.key))).map(f => fileId(f.kind, f.key));
    if (!need.length) return Promise.resolve(queued);
    return new Promise((resolve) => {
        const left = new Set(need);
        let timer = null;
        const done = () => {
            clearTimeout(timer);
            scene.load.off?.('filecomplete', onDone);
            scene.load.off?.('loaderror', onErr);
            try { createAnimations(scene); } catch (e) { /* a door left on its default sheet */ }
            resolve(queued);
        };
        const settle = (key) => { if (left.delete(key) && !left.size) done(); };
        const onDone = (key, type) => settle(fileId(type, key));
        const onErr = (file) => settle(fileId(file?.type, file?.key));
        scene.load.on('filecomplete', onDone);
        scene.load.on('loaderror', onErr);
        timer = setTimeout(done, timeoutMs);
        if (!scene.load.isLoading?.()) scene.load.start();
    });
}

if (typeof window !== 'undefined') {
    window.ArtSets = {
        ART_SETS, failures, setTriggers, withRequires, artSetsForScenario, artSetsForRoom, filesForSets,
        queueArtSets, queueForScenario, preloadRoom: (roomData) => preloadRoom(roomData),
    };
}
