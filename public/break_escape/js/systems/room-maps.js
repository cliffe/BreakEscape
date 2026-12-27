/**
 * Room maps: each room type's Tiled JSON loads only for a scenario whose rooms name that type.
 *
 * The list stays in core/game.js (ROOM_MAPS), one literal line per map, because the Ruby and Python validators and
 * several JS tests read the room types from game.js by pattern. Held art sets keep their own maps (art-sets.js).
 *
 *   game.js preload, when the scenario JSON arrives: queueRoomMapsForScenario(scene, scenario)
 *       Every rooms[*].type the bootstrap names joins the running loader pass, so create() starts with them loaded
 *       and room sizes, positions and door alignment read the same maps as before.
 *   game.js create(), before world bounds: missingRoomMaps / ensureRoomMaps (normally nothing is missing: no wait)
 *   game.js start room and rooms.js loadRoom, before createRoom: await window.RoomMaps.ensureRoomMap(roomData)
 *
 * A map that fails to load, or a room type with no registered map, is logged with console.error and kept in
 * `failures`; the room build then fails the way it always has for a missing map.
 */
import { ART_SETS, setTriggers } from './art-sets.js';
import { activeSceneOf } from './atmosphere/registry.js';

/** One map line in game.js's ROOM_MAPS. */
export const tilemapTiledJSON = (key, url) => ({ key, url });

const registered = new Map();   // room type -> url
export const failures = [];      // { key, url, reason }
const watched = new WeakSet();   // scenes with a loaderror listener

/** game.js registers its list once at module load. Returns the number of maps registered. */
export function registerRoomMaps(list) {
    for (const m of list || []) if (m && typeof m.key === 'string' && typeof m.url === 'string') registered.set(m.key, m.url);
    return registered.size;
}

export const roomMapUrl = (type) => registered.get(type) || null;
export const registeredRoomTypes = () => [...registered.keys()];

/** Room types a held art set loads (art-sets.js handles those). */
function artSetRoomTypes(artSets = ART_SETS) {
    const out = new Set();
    for (const set of Object.values(artSets || {})) for (const t of setTriggers(set).roomTypes) out.add(t);
    return out;
}

/** The room types a scenario (or the bootstrap) names, each once. */
export function roomTypesOf(scenario) {
    const out = new Set();
    for (const room of Object.values(scenario?.rooms || {})) if (typeof room?.type === 'string' && room.type) out.add(room.type);
    return [...out];
}

const loaded = (scene, key) => scene?.cache?.tilemap?.exists?.(key) === true;
// Tilemap files only: many room types share their key with an image
const pendingKeys = (scene) => new Set(['list', 'inflight', 'queue']
    .flatMap(k => scene?.load?.[k]?.entries || []).filter(f => f?.type === 'tilemapJSON').map(f => f.key));

function report(key, url, reason) {
    failures.push({ key, url, reason });
    if (reason === 'unknown') console.error(`[RoomMaps] room type '${key}' has no map registered in core/game.js ROOM_MAPS or an art set`);
    else console.error(`[RoomMaps] room map '${key}' failed to load from ${url} (${reason})`);
}

function watchErrors(scene) {
    if (!scene?.load?.on || watched.has(scene)) return;
    watched.add(scene);
    scene.load.on('loaderror', (file) => {
        const url = file && registered.get(file.key);
        if (url && (file.type === undefined || file.type === 'tilemapJSON')) report(file.key, url, 'load error');
    });
}

/**
 * Queue the maps of these types that are neither loaded nor already queued. Unknown types (not registered here and
 * not an art set's) are reported once per call. Does not start the loader: in preload they join the running pass.
 * Returns { queued, unknown }.
 */
export function queueRoomMaps(scene, types, { artSets = ART_SETS } = {}) {
    const queued = [];
    const unknown = [];
    if (!scene?.load) return { queued, unknown };
    watchErrors(scene);
    const pending = pendingKeys(scene);
    const held = artSetRoomTypes(artSets);
    for (const type of types || []) {
        if (typeof type !== 'string' || !type) continue;
        const url = registered.get(type);
        if (!url) {
            if (!held.has(type) && !loaded(scene, type)) { unknown.push(type); report(type, null, 'unknown'); }
            continue;
        }
        if (loaded(scene, type) || pending.has(type)) continue;
        scene.load.tilemapTiledJSON(type, url);
        pending.add(type);
        queued.push(type);
    }
    return { queued, unknown };
}

/** From game.js preload, when the scenario JSON has arrived. Returns the queued types. */
export function queueRoomMapsForScenario(scene, scenario, opts) {
    return queueRoomMaps(scene, roomTypesOf(scenario), opts).queued;
}

/** Registered types among these that are not in the tilemap cache (sync; [] in the normal case). */
export function missingRoomMaps(scene, types) {
    return [...new Set(types || [])].filter(t => registered.has(t) && !loaded(scene, t));
}

/**
 * Load the registered maps of these types that are missing, then resolve true when all are in the cache. A failed or
 * stalled map (timeoutMs) is reported and resolves false; the build that follows fails as it would without a map.
 */
export function ensureRoomMaps(scene, types, { timeoutMs = 30000, artSets = ART_SETS } = {}) {
    if (!scene?.load) return Promise.resolve(false);
    const { unknown } = queueRoomMaps(scene, types, { artSets });
    const need = missingRoomMaps(scene, types);
    if (!need.length) return Promise.resolve(unknown.length === 0);
    return new Promise((resolve) => {
        const left = new Set(need);
        let failed = false;
        let timer = null;
        const finish = (ok) => {
            clearTimeout(timer);
            scene.load.off?.('filecomplete', onDone);
            scene.load.off?.('loaderror', onErr);
            scene.load.off?.('complete', onComplete);
            resolve(ok && !failed && unknown.length === 0 && need.every(k => loaded(scene, k)));
        };
        const settle = (key) => { if (left.delete(key) && !left.size) finish(true); };
        const onDone = (key, type) => { if (type === 'tilemapJSON') settle(key); };
        const onErr = (file) => { if (file?.type === 'tilemapJSON' && left.has(file.key)) { failed = true; settle(file.key); } };
        // A pass can end with a map missing and no loaderror (a body that does not parse). While a wanted map is
        // still queued, the 'complete' belongs to an earlier pass and is ignored.
        const onComplete = () => {
            const pending = pendingKeys(scene);
            const missing = [...left].filter(k => !loaded(scene, k));
            if (missing.some(k => pending.has(k))) return;
            for (const k of missing) report(k, registered.get(k), 'the loader finished without it');
            finish(true);   // finish() reads the cache for the answer
        };
        scene.load.on('filecomplete', onDone);
        scene.load.on('loaderror', onErr);
        scene.load.on('complete', onComplete);
        timer = setTimeout(() => {
            for (const k of left) report(k, registered.get(k), `no answer after ${timeoutMs} ms`);
            finish(false);
        }, timeoutMs);
        if (!scene.load.isLoading?.()) scene.load.start();
    });
}

/** Before a room is built: its map is loaded if it is missing. Resolves true when the map is there. */
export function ensureRoomMap(roomData, { scene = activeSceneOf(), ...opts } = {}) {
    const type = roomData?.type;
    if (typeof type !== 'string' || !type) return Promise.resolve(false);
    if (loaded(scene, type)) return Promise.resolve(true);
    return ensureRoomMaps(scene, [type], opts);
}

if (typeof window !== 'undefined') {
    window.RoomMaps = {
        failures, registerRoomMaps, roomMapUrl, registeredRoomTypes, roomTypesOf, queueRoomMaps,
        queueRoomMapsForScenario, missingRoomMaps, ensureRoomMaps, ensureRoomMap: (roomData) => ensureRoomMap(roomData),
    };
}
