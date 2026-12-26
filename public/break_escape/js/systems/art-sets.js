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
 *       when: (scenario) => bool, // optional; a test on the whole scenario (bootstrap) that also selects the set
 *   }
 *
 * A set is chosen when the scenario names one of its room types (rooms[*].type), sprites (objects[].sprite or type,
 * spriteVariants, nested contents) or door styles (scenario, room or doors[] doorStyle), or when its `when` returns
 * true. Keep each map line literal, `tilemapTiledJSON('<type>', 'rooms/<file>.json')`: the Ruby validators read the
 * room types from game.js and this file with the same pattern.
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
    // Mission 1 (m01). Add the other m01 rooms (camp_a, camp_c, camp_q ...) as entries here, then mission 2's.
    // ---------------------------------------------------------------------------------------------------------------
    camp_i: {
        note: 'm01 hallways (hall 1 and hall 2), checked live 26 Dec; gallery scenarios/test_art_hold_camp_i',
        files: [
            tilemapTiledJSON('room_m01_hall_art', 'rooms/room_m01_hall_art.json'),
            tilemapTiledJSON('room_m01_hall2_art', 'rooms/room_m01_hall2_art.json'),
            image('camp_i_m01_hall1', 'art_holding/camp_i/room_m01_hall_art.png'),
            image('camp_i_m01_hall2', 'art_holding/camp_i/room_m01_hall2_art.png'),
            image('camp_i_bench_coat', 'art_holding/camp_i/objects/camp_i_bench_coat.png'),
            image('camp_i_copier', 'art_holding/camp_i/objects/camp_i_copier.png'),
            image('camp_i_cover1', 'art_holding/camp_i/objects/camp_i_cover1.png'),
            image('camp_i_cover2', 'art_holding/camp_i/objects/camp_i_cover2.png'),
            image('camp_i_cover3', 'art_holding/camp_i/objects/camp_i_cover3.png'),
            // props from other batches that the hallway maps place
            image('camp_f_umbrellas', 'art_holding/camp_f/objects/camp_f_umbrellas.png'),
            image('camp_f_snake_plant', 'art_holding/camp_f/objects/camp_f_snake_plant.png'),
            image('eh02a_magazines', 'art_holding/eh02a/objects/eh02a_magazines.png'),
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
    const walk = (objs) => {
        if (!Array.isArray(objs)) return;
        for (const o of objs) {
            if (!o || typeof o !== 'object') continue;
            if (typeof o.sprite === 'string') out.sprites.add(o.sprite);
            if (typeof o.type === 'string') out.sprites.add(o.type);
            if (Array.isArray(o.spriteVariants)) {
                for (const v of o.spriteVariants) if (typeof v?.sprite === 'string') out.sprites.add(v.sprite);
            }
            walk(o.contents);
        }
    };
    walk(room.objects);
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

/** Set ids a scenario needs (the bootstrap or a full standalone scenario), `when` tests included. */
export function artSetsForScenario(scenario, registry = ART_SETS) {
    if (!scenario || typeof scenario !== 'object') return [];
    const asks = emptyAsks();
    const s = styleIdOf(scenario.doorStyle);
    if (s) asks.styles.add(s);
    for (const room of Object.values(scenario.rooms || {})) collectRoom(room, asks);
    return matchSets(asks, registry, scenario);
}

/** Set ids one room needs (its type, objects and door styles). `when` is scenario-wide and not asked here. */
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
