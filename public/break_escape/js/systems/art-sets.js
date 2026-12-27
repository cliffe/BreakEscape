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
    // Eldritch Hacker 3 (eh03), the ship: one set per room type, `sprites: []` as above, and the ship's doors.
    // ---------------------------------------------------------------------------------------------------------------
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
            image('eh03_rope', 'art_holding/eh03/eh03_rope.png'),
            image('eh03d_bitts', 'art_holding/eh03d/objects/eh03d_bitts.png'),
            image('eh03d_container', 'art_holding/eh03d/objects/eh03d_container.png'),
            image('eh03d_container_b', 'art_holding/eh03d/objects/eh03d_container_b.png'),
            image('eh03d_mast', 'art_holding/eh03d/objects/eh03d_mast.png'),
            image('eh03d_mast_m', 'art_holding/eh03d/objects/eh03d_mast_m.png'),
            image('eh03d_vent', 'art_holding/eh03d/objects/eh03d_vent.png'),
            image('eh03d_vent_m', 'art_holding/eh03d/objects/eh03d_vent_m.png'),
            image('eh03d_windlass', 'art_holding/eh03d/objects/eh03d_windlass.png'),
            image('eh03d_windlass_m', 'art_holding/eh03d/objects/eh03d_windlass_m.png'),
            image('room_eh03d_foredeck_sheet', 'art_holding/eh03d/room_eh03d_foredeck.png'),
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

/** The files of the sets, door style sheets included, once per key: [{ set, kind, key, url, ... }]. */
export function filesForSets(ids, registry = ART_SETS) {
    const seen = new Map();
    for (const id of ids) {
        const set = registry[id];
        if (!set) continue;
        for (const f of set.files || []) if (!seen.has(f.key)) seen.set(f.key, { set: id, ...f });
        for (const styleId of set.doorStyles || []) {
            for (const t of styleTextures(styleId)) {
                if (seen.has(t.key)) continue;
                const url = `tiles/${t.key}.png`;
                seen.set(t.key, t.kind === 'sheet'
                    ? { set: id, kind: 'spritesheet', key: t.key, url, frameConfig: { frameWidth: 32, frameHeight: t.height } }
                    : { set: id, kind: 'image', key: t.key, url });
            }
        }
    }
    return [...seen.values()];
}

export const failures = [];
const tracked = new WeakMap();   // scene -> Map key -> file entry (for loaderror messages)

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
        const f = file && map.get(file.key);
        if (!f) return;
        const entry = { set: f.set, key: f.key, url: f.url };
        failures.push(entry);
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
    const pending = new Set((scene.load.list?.entries || []).map(f => f.key));
    const queued = [];
    for (const f of filesForSets(withRequires(ids, registry), registry)) {
        if (map.has(f.key) || pending.has(f.key) || present(scene, f)) continue;
        map.set(f.key, f);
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
    const failed = new Set(failures.map(f => f.key));
    const need = filesForSets(withRequires(ids, registry), registry)
        .filter(f => !present(scene, f) && !failed.has(f.key)).map(f => f.key);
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
        const onDone = (key) => settle(key);
        const onErr = (file) => settle(file?.key);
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
