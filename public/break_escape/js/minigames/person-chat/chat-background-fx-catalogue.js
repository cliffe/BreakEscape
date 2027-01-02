/**
 * Moving effects for conversation background pictures, keyed by the picture's file name (lower case, no folder).
 * Every conversation that shows a listed picture gets its effects; no mission file names them. A picture not
 * listed here draws as a still picture. chat-background-fx.js draws them; docs/CHAT_BACKGROUND_FX.md explains
 * each kind and its options.
 *
 * One line per picture: { kind: { area, ...options }, ... }. A kind may hold a list of specs (two lamps).
 * Areas are in the picture's own pixels (0-400 for the usual 400x400 picture):
 *   [x, y, w, h]              a rectangle
 *   [[x, y], [x, y], ...]     a polygon (three or more points)
 *   [[x, y, w, h], ...]       several rectangles (window panes)
 *   'all'                     the whole picture (the default when area is left out)
 * Kinds: rain { area, ground, splashes, intensity, slant }, windowRain { area, intensity }, water { area, amp, band, glints, waves, strength },
 *        mist { area, alpha, every, dir }, lightning { area (the sky), strength, every }, flicker { area, at, radius,
 *        strength, fast }, screen { area, strength, lines }. Colours come from the picture; `colour: '#rrggbb'` overrides.
 */
// The lodge pictures come in a plain pixel-art version and a _blended one (the painted concept laid over it at
// half opacity, tools/blend_backgrounds.py). Both are framed the same, so both take the same areas.
// The terrace view shows the wall, the lantern and the bench, not the sky: splashes land on the ledges in view
// (lantern cap and base, planter rims, bench rail; the lantern ledges are listed three times so
// more splashes land where the desktop view, which hides the bottom under the caption, can see them) and the lightning lights the whole scene, softly
const LODGE_TERRACE = { rain: { area: 'all', ground: [...Array(3).fill([241, 141, 11, 2]), ...Array(3).fill([238, 169, 15, 2]), [284, 248, 35, 3], [155, 253, 116, 3], [88, 248, 33, 3]], splashes: 14, intensity: 0.6 }, lightning: { area: 'all', strength: 0.35 }, flicker: { area: [206, 114, 80, 82], at: [246, 154], radius: 36, strength: 0.8 } };
// Only the near corner of the quay water shows beside the speaker (x0-176, y207-236), so the crests are denser
// and stronger than the default; the mist drifts through the fog behind the speaker
const LODGE_QUAY = { water: { amp: 2, waves: 2, strength: 2.2, area: [[0, 207], [176, 207], [172, 220], [122, 250], [52, 296], [0, 342]] }, mist: { area: [0, 158, 236, 62], alpha: 0.22 }, flicker: [{ area: [303, 160, 80, 80], at: [343, 199], radius: 38, strength: 0.8 }, { area: [255, 178, 44, 44], at: [277, 199], radius: 20, strength: 0.8 }] };

/** A wall lantern or candle at (x, y): a warm flicker within `r` pixels of it. */
const lamp = (x, y, r = 28, more = {}) => ({ area: [x - r, y - r, 2 * r, 2 * r], at: [x, y], radius: r, strength: 0.85, ...more });
const candles = (x, y, r = 18) => lamp(x, y, r, { fast: true, strength: 0.9 });

const LODGE_FOYER = { flicker: [lamp(136, 183), lamp(289, 183)] };
const LODGE_FOYER_LEFT = { flicker: [lamp(253, 181)] };
const LODGE_HALL = { windowRain: { area: [185, 102, 29, 92], intensity: 0.5 }, flicker: [lamp(128, 164), lamp(270, 164)] };
// Rain on the six panes of glass only (the glass starts at x170; the frame and glazing bars stay dry)
const LODGE_OFFICE = { windowRain: { area: [[170, 131, 18, 15], [191, 131, 17, 15], [170, 148, 18, 16], [191, 148, 17, 16], [170, 166, 18, 31], [190, 166, 17, 31]], intensity: 0.7 } };
const LODGE_BAR = { flicker: [lamp(125, 168), lamp(273, 168)] };
const LODGE_BAR_LEFT = { flicker: [lamp(285, 166)] };
const LODGE_BAR_MID = { flicker: [lamp(208, 166), lamp(356, 166)] };
const LODGE_LIBRARY = { flicker: [candles(378, 196, 20), lamp(353, 189, 20)] };

// Campaign pictures (one spec serves a picture and its _blended twin, which are framed the same)
const ST_CATHERINES = { rain: { area: 'all', ground: [0, 312, 400, 88], intensity: 0.5 } };
const NORTHGATE = { rain: { area: 'all', ground: [0, 322, 400, 78], intensity: 0.35 } };
// Screens: one area per monitor, its glass only (frames and the gaps between monitors left out), so each
// monitor's band and lines stay on it. test/js/chat-background-fx.test.mjs checks no two areas touch.
// The wall: four screens above, six below
const M06_TRADING_FLOOR = { screen: { area: [[70, 120, 45, 26], [122, 120, 43, 26], [170, 120, 49, 26], [222, 120, 48, 26],
    [70, 153, 29, 17], [103, 153, 30, 17], [137, 153, 30, 17], [170, 153, 32, 17], [206, 153, 29, 17], [240, 153, 30, 17]], strength: 0.5 } };
// The desk row of screens (the two chair backs cut out of them) and the pair above on the right
const M04_SCADA = { screen: [{ area: [[97, 210, 16, 17], [[116, 210], [136, 210], [136, 219], [123, 219], [123, 227], [116, 227]], [139, 210, 17, 9],
    [158, 210, 17, 17], [180, 210, 37, 17], [220, 210, 16, 17], [[238, 210], [258, 210], [258, 219], [241, 219], [241, 227], [238, 227]],
    [261, 210, 13, 9], [276, 210, 23, 17]], strength: 0.6 }, { area: [[220, 183, 38, 22], [261, 183, 38, 22]], strength: 0.6 }] };
const M04_BATTERY_HALL_VENT = { mist: { area: [150, 40, 250, 260], alpha: 0.12, dir: -1, colour: '#b89a88' }, flicker: { area: [318, 154, 82, 132], at: [385, 220], radius: 60, strength: 0.35 } };
// The check-in kiosk's slanted screen, left of the desk (the desk monitors are off at night)
const M04_MAIN_ENTRANCE = { screen: { area: [[27, 206], [38, 205], [47, 228], [37, 230]], strength: 0.5 } };
// The security office's CCTV wall: eight camera screens in two rows (the desk monitors stay still)
const M04_SECURITY_OFFICE = { screen: { area: [[108, 154, 26, 20], [138, 154, 26, 20], [168, 154, 26, 20], [198, 154, 26, 20],
    [108, 179, 26, 19], [138, 179, 26, 19], [168, 179, 26, 19], [198, 179, 26, 19]], strength: 0.5 } };
// The plant room: Voltage's red laptop screen on the trestle (cut by the right edge in the _left framing); once the
// ESD is armed the red glow round the pushbutton breathes as well
const M04_PLANT_LAPTOP = { area: [228, 259, 33, 21], strength: 0.5 };
const M04_PLANT_LAPTOP_LEFT = { area: [369, 260, 31, 21], strength: 0.5 };
const M04_PLANT_ROOM = { screen: M04_PLANT_LAPTOP };
const M04_PLANT_ROOM_LEFT = { screen: M04_PLANT_LAPTOP_LEFT };
const M04_PLANT_ROOM_ARMED = { screen: M04_PLANT_LAPTOP, flicker: lamp(202, 196, 30, { strength: 0.4 }) };
const M04_PLANT_ROOM_ARMED_LEFT = { screen: M04_PLANT_LAPTOP_LEFT, flicker: lamp(338, 198, 30, { strength: 0.4 }) };
// The workshop's jump-server monitor, its lower right corner behind the chair (the second monitor is off)
const M04_ENGINEERING_WORKSHOP = { screen: { area: [[180, 187], [210, 187], [210, 198], [198, 198], [198, 205], [180, 205]], strength: 0.5 } };
// The loading dock's ceiling tube (the room's light is a faulty fluorescent in game too): a soft flicker over the tube and its cone
const M04_LOADING_DOCK = { flicker: { area: [130, 18, 140, 100], at: [200, 30], radius: 80, strength: 0.35 } };
const M06_HQ_NIGHT = { windowRain: { area: [121, 58, 78, 117], intensity: 0.4 } };
const M10_SERVER_HALL = { screen: { area: [40, 181, 99, 64] } };
// Five screens above, nine below (the two behind the pink desk monitor cut short)
const SIS02_SCADA = { screen: [{ area: [[97, 160, 36, 20], [141, 160, 31, 20], [182, 160, 33, 20], [225, 160, 34, 20], [267, 160, 36, 20]], strength: 0.45 },
    { area: [[96, 186, 16, 12], [116, 186, 21, 12], [141, 186, 21, 12], [166, 186, 22, 10], [192, 186, 23, 10], [220, 186, 16, 12],
        [241, 186, 19, 12], [266, 186, 19, 12], [291, 186, 13, 12]], strength: 0.45 }] };
// The glass of the two arched windows that show rain, inside the frames and under the arches
const HQ4_GLASS = [[[155, 193], [155, 103], [160, 97], [166, 93], [174, 91], [185, 91], [192, 94], [199, 100], [199, 193]],
    [[356, 128], [356, 74], [365, 72], [380, 72], [390, 73], [400, 77], [400, 128]]];
const HQ4 = { windowRain: { area: HQ4_GLASS, intensity: 0.35 }, screen: { area: [[13, 132, 61, 45], [84, 143, 35, 33], [49, 190, 30, 28], [86, 191, 33, 27]] } };
const M06_TRADING_FLOOR_LEFT = { screen: { area: [[170, 116, 45, 31], [221, 116, 45, 31], [271, 116, 48, 31], [324, 116, 46, 31],
    [170, 152, 29, 18], [204, 152, 30, 18], [238, 152, 29, 18], [271, 152, 30, 18], [306, 152, 29, 18], [339, 152, 30, 18]], strength: 0.5 } };
const M10_SERVER_HALL_LEFT = { screen: { area: [128, 181, 100, 64] } };
// m03: Sterling's desk monitor (glass only); the server room's VM terminal and the marketplace board
const M03_EXEC_OFFICE = { screen: { area: [[140, 198, 35, 21]], strength: 0.45 } };
const M03_SERVER_ROOM = { screen: { area: [[258, 226, 40, 31], [246, 163, 41, 28]], strength: 0.5 } };
// m03 conference room by day: the wall screen's glass
const M03_CONFERENCE = { screen: { area: [[265, 153, 71, 42]], strength: 0.45 } };
// m06 server room: a slow cold haze drifting through the two ceiling light shafts above the racks
const M06_SERVER_ROOM = { mist: { area: [40, 80, 330, 95], alpha: 0.1 } };
// m06 data centre: the desk monitor's glass, and a faint haze high in the light shafts (above the wall signs)
const M06_DATA_CENTER = { screen: { area: [246, 230, 40, 25], strength: 0.5 }, mist: { area: [60, 40, 290, 55], alpha: 0.1, dir: -1 } };
// The forward post's centre and east views: the lit laptops only (the big monitor on the trestle is off; the
// west view's one laptop sits where the chat covers it, so that picture stays still)
const M10_FORWARD_POST_CENTRE = { screen: { area: [[211, 305, 18, 15], [291, 168, 14, 11]], strength: 0.45 } };
const M10_FORWARD_POST_EAST = { screen: { area: [[94, 305, 18, 15], [174, 168, 14, 11]], strength: 0.45 } };
// The workshop: the bench monitor, and a faint haze drifting through the strip light's beams
const M10_WORKSHOP = { screen: { area: [67, 212, 44, 27], strength: 0.45 }, mist: { area: [140, 60, 140, 170], alpha: 0.1 } };
const M10_WORKSHOP_LEFT = { screen: { area: [219, 213, 44, 27], strength: 0.45 }, mist: { area: [290, 60, 110, 170], alpha: 0.1 } };
// The core: the wall screen above the cabinets and the host terminal on the desk
const M10_CORE = { screen: { area: [[170, 135, 62, 38], [77, 191, 7, 12]], strength: 0.45 } };
// The security office: the four CCTV monitors on the desk (glass only, the bezels between them left out)
const M10_SECURITY = { screen: { area: [[241, 187, 27, 19], [272, 187, 25, 19], [241, 214, 27, 18], [272, 214, 25, 18]], strength: 0.4 } };
// The gallery: a faint haze in the light from the slit windows
const M10_GALLERY = { mist: { area: [90, 200, 190, 100], alpha: 0.1 } };
const M10_GALLERY_LEFT = { mist: { area: [180, 200, 190, 100], alpha: 0.1 } };
// m08: the operations floor's status wall (glass only), and the intelligence room's SIEM and threat map
const M08_OPS_FLOOR = { screen: { area: [222, 130, 90, 54], strength: 0.45 } };
const M08_INTEL = { screen: { area: [[85, 180, 69, 40], [243, 180, 68, 41]], strength: 0.45 } };
const M10_SIX_OCLOCK = { mist: { area: [70, 172, 68, 76], alpha: 0.16, dir: -1, every: 3 } };
// m05: the data centre's upload terminal (the orange screen on the desk) and the tape library's small display
const M05_DATA_CENTER = { screen: { area: [[183, 232, 34, 24], [322, 175, 18, 14]], strength: 0.5 } };
// m05: steam rising off the kettle and the espresso machine on the break-room counter
const M05_BREAK_ROOM = { mist: [{ area: [160, 185, 22, 27], alpha: 0.14, dir: -1, every: 3 }, { area: [252, 170, 32, 36], alpha: 0.14, dir: -1, every: 3 }] };
// m09: the reading room's wall screen and the laptop on the desk (glass only); the salvage cage laptop; a faint
// haze in the skylight beam behind Sorensen's desk
const M09_READING_ROOM = { screen: { area: [[298, 90, 54, 38], [202, 179, 22, 12]], strength: 0.45 } };
const M09_SALVAGE_CAGE = { screen: { area: [162, 209, 15, 12], strength: 0.45 } };
const M09_SORENSEN_OFFICE = { mist: { area: [[130, 30], [274, 30], [300, 230], [100, 230]], alpha: 0.1 } };

export const CHAT_FX = {
    // Eldritch Hacker: the lodge
    'eh_lodge_terrace_blended.png': LODGE_TERRACE,
    'eh_lodge_terrace.png': LODGE_TERRACE,
    'eh_lodge_quay_blended.png': LODGE_QUAY,
    'eh_lodge_quay.png': LODGE_QUAY,
    'eh_lodge_foyer_blended.png': LODGE_FOYER,
    'eh_lodge_foyer.png': LODGE_FOYER,
    'eh_lodge_foyer_left_blended.png': LODGE_FOYER_LEFT,
    'eh_lodge_foyer_left.png': LODGE_FOYER_LEFT,
    'eh_lodge_hall_blended.png': LODGE_HALL,
    'eh_lodge_hall.png': LODGE_HALL,
    'eh_lodge_office_blended.png': LODGE_OFFICE,
    'eh_lodge_office.png': LODGE_OFFICE,
    'eh_lodge_bar_blended.png': LODGE_BAR,
    'eh_lodge_bar.png': LODGE_BAR,
    'eh_lodge_bar_left_blended.png': LODGE_BAR_LEFT,
    'eh_lodge_bar_left.png': LODGE_BAR_LEFT,
    'eh_lodge_bar_mid_blended.png': LODGE_BAR_MID,
    'eh_lodge_bar_mid.png': LODGE_BAR_MID,
    'eh_lodge_library_blended.png': LODGE_LIBRARY,
    'eh_lodge_library.png': LODGE_LIBRARY,
    // Campaign
    'st_catherines_hospital.png': ST_CATHERINES,
    'northgate_hospital.png': NORTHGATE,
    'm06_trading_floor.png': M06_TRADING_FLOOR,
    'm06_trading_floor_blended.png': M06_TRADING_FLOOR,
    'm06_trading_floor_left.png': M06_TRADING_FLOOR_LEFT,
    'm06_trading_floor_left_blended.png': M06_TRADING_FLOOR_LEFT,
    'm04_scada_control_room.png': M04_SCADA,
    'm04_scada_control_room_blended.png': M04_SCADA,
    'm04_battery_hall_2_vent.png': M04_BATTERY_HALL_VENT,
    'm04_battery_hall_2_vent_blended.png': M04_BATTERY_HALL_VENT,
    'm04_main_entrance.png': M04_MAIN_ENTRANCE,
    'm04_main_entrance_blended.png': M04_MAIN_ENTRANCE,
    'm04_security_office.png': M04_SECURITY_OFFICE,
    'm04_security_office_blended.png': M04_SECURITY_OFFICE,
    'm04_plant_room.png': M04_PLANT_ROOM,
    'm04_plant_room_blended.png': M04_PLANT_ROOM,
    'm04_plant_room_left.png': M04_PLANT_ROOM_LEFT,
    'm04_plant_room_left_blended.png': M04_PLANT_ROOM_LEFT,
    'm04_plant_room_armed.png': M04_PLANT_ROOM_ARMED,
    'm04_plant_room_armed_blended.png': M04_PLANT_ROOM_ARMED,
    'm04_plant_room_armed_left.png': M04_PLANT_ROOM_ARMED_LEFT,
    'm04_plant_room_armed_left_blended.png': M04_PLANT_ROOM_ARMED_LEFT,
    'm04_engineering_workshop.png': M04_ENGINEERING_WORKSHOP,
    'm04_engineering_workshop_blended.png': M04_ENGINEERING_WORKSHOP,
    'm04_loading_dock.png': M04_LOADING_DOCK,
    'm04_loading_dock_blended.png': M04_LOADING_DOCK,
    'm06_hq_night.png': M06_HQ_NIGHT,
    'm06_server_room.png': M06_SERVER_ROOM,
    'm06_server_room_blended.png': M06_SERVER_ROOM,
    'm06_data_center.png': M06_DATA_CENTER,
    'm06_data_center_blended.png': M06_DATA_CENTER,
    'm10_server_hall.png': M10_SERVER_HALL,
    'm10_server_hall_blended.png': M10_SERVER_HALL,
    'm10_server_hall_left.png': M10_SERVER_HALL_LEFT,
    'm10_server_hall_left_blended.png': M10_SERVER_HALL_LEFT,
    'sis02_scada_control_room.png': SIS02_SCADA,
    'sis02_scada_control_room_blended.png': SIS02_SCADA,
    'hq4.png': HQ4,
    'm10_forward_post_centre.png': M10_FORWARD_POST_CENTRE,
    'm10_forward_post_centre_blended.png': M10_FORWARD_POST_CENTRE,
    'm10_forward_post_east.png': M10_FORWARD_POST_EAST,
    'm10_forward_post_east_blended.png': M10_FORWARD_POST_EAST,
    'm10_workshop_floor.png': M10_WORKSHOP,
    'm10_workshop_floor_blended.png': M10_WORKSHOP,
    'm10_workshop_floor_left.png': M10_WORKSHOP_LEFT,
    'm10_workshop_floor_left_blended.png': M10_WORKSHOP_LEFT,
    'm10_core.png': M10_CORE,
    'm10_core_blended.png': M10_CORE,
    'm10_security_office.png': M10_SECURITY,
    'm10_security_office_blended.png': M10_SECURITY,
    'm10_gallery.png': M10_GALLERY,
    'm10_gallery_blended.png': M10_GALLERY,
    'm10_gallery_left.png': M10_GALLERY_LEFT,
    'm10_gallery_left_blended.png': M10_GALLERY_LEFT,
    'm10_six_oclock.png': M10_SIX_OCLOCK,
    'm10_six_oclock_blended.png': M10_SIX_OCLOCK,
    'm03_executive_office.png': M03_EXEC_OFFICE,
    'm03_executive_office_blended.png': M03_EXEC_OFFICE,
    'm03_server_room.png': M03_SERVER_ROOM,
    'm03_server_room_blended.png': M03_SERVER_ROOM,
    'm03_conference_room_01.png': M03_CONFERENCE,
    'm03_conference_room_01_blended.png': M03_CONFERENCE,
    'm05_data_center.png': M05_DATA_CENTER,
    'm05_data_center_blended.png': M05_DATA_CENTER,
    'm05_break_room.png': M05_BREAK_ROOM,
    'm05_break_room_blended.png': M05_BREAK_ROOM,
    'm09_reading_room.png': M09_READING_ROOM,
    'm09_reading_room_blended.png': M09_READING_ROOM,
    'm09_salvage_cage.png': M09_SALVAGE_CAGE,
    'm09_salvage_cage_blended.png': M09_SALVAGE_CAGE,
    'm09_sorensen_office.png': M09_SORENSEN_OFFICE,
    'm09_sorensen_office_blended.png': M09_SORENSEN_OFFICE,
    'm08_operations_floor.png': M08_OPS_FLOOR,
    'm08_operations_floor_blended.png': M08_OPS_FLOOR,
    'm08_intel_analysis.png': M08_INTEL,
    'm08_intel_analysis_blended.png': M08_INTEL,
};
