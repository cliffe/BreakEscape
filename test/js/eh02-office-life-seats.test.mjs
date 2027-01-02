// Innsmouth (eh02_low_season) office life: a person who should sit at a prop does. The seat
// question goes to the game's own functions (approachTarget, facePointFor, seatSpec,
// staticFacesToward, NEAR_CHAIR). Geometry only: no walkability, so the live replay still
// has to show it. The last tests drive seating.js's updateSeatedNPC itself for every person at every
// prop they can use. Run: node test/js/eh02-office-life-seats.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderScenario } from './helpers/mapping-sim.mjs';

globalThis.window = globalThis;
window.matchMedia = () => ({ matches: false });
window.eventDispatcher = { emit() {} };
window.game = { textures: { get: () => ({ has: () => true }) } };
const { seatSpec, facePointFor, staticFacesToward, updateSeatedNPC, unseatNPC, NEAR_CHAIR } =
    await import('../../public/break_escape/js/systems/seating.js');
const { approachTarget } = await import('../../public/break_escape/js/systems/npc-needs.js');

const root = new URL('../../', import.meta.url).pathname;
const assets = `${root}public/break_escape/assets`;
const TILE = 32;

// eh02 props a person stands at. Every other prop with an affordance must give them a seat.
const STANDING = new Set(['lounge_radiator', 'lounge_window', 'kitchen_kettle', 'kitchen_fridge',
    'kitchen_radiator', 'water_crates', 'laundry_washer', 'laundry_linen', 'hk_trolley',
    'lobby_tea_tray', 'lorna_phone', 'rhys_tablet']);

function pngSize(name) {
    const file = `${assets}/objects/${name}.png`;
    if (!fs.existsSync(file)) return null;
    const head = fs.readFileSync(file).subarray(16, 24);
    return { width: head.readUInt32BE(0), height: head.readUInt32BE(4) };
}

/** The items drawn on a room's map, as { key, x, y (top left), width, height }. */
function mapItems(type) {
    const file = `${assets}/rooms/${type}.json`;
    if (!fs.existsSync(file)) return [];
    const map = JSON.parse(fs.readFileSync(file, 'utf8'));
    const images = new Map();
    for (const set of map.tilesets) for (const t of set.tiles || []) {
        if (t.image) images.set(set.firstgid + t.id, t.image.split('/').pop().replace(/\.png$/, ''));
    }
    return map.layers.flatMap(l => (l.objects || []).map(o => ({ ...o, layer: l.name }))).filter(o => o.gid).map(o => ({
        layer: o.layer, key: images.get(o.gid & 0x1FFFFFFF), x: o.x, y: o.y - o.height, width: o.width, height: o.height,
    })).filter(i => i.key);
}

/** A scenario object with a tile position, as a sprite-like box; null for "as-type" positions. */
function placed(o) {
    const p = o.position;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    const key = o.sprite || o.type;
    const size = pngSize(key);
    if (!size) return null;
    return { key, x: Math.round(p.x * TILE), y: Math.round(p.y * TILE), ...size, elevation: p.elevation || 0 };
}

const seatOf = item => seatSpec({ texture: { key: item.key } });

/** Every static seat place in a room: a scenario chair replaces the map's chairs of the same picture. */
function seatPlaces(room) {
    const own = (room.objects || []).map(o => { const i = placed(o); return i && { ...i, id: o.id }; })
        .filter(i => i && seatOf(i));
    const claimed = new Set((room.objects || []).map(o => o.sprite || o.type));
    const items = [...own, ...mapItems(room.type).filter(i => seatOf(i) && !claimed.has(i.key))];
    return items.flatMap(item => {
        const seat = seatOf(item);
        const feet = seat.places
            ? seat.places.map(([dx]) => ({ x: item.x + dx, y: item.y + item.height }))
            : [{ x: item.x + item.width / 2, y: item.y + item.height }];
        return feet.map(foot => ({ id: item.id, seat, foot }));
    });
}

/** Where the users of a prop stand: the first, and for a shared prop the ones either side. */
function standPoints(o, box, sides) {
    const rect = { left: box.x, right: box.x + box.width, top: box.y, bottom: box.y + box.height };
    const uf = o.affordance.useFrom || { dx: 0, dy: 1 };
    const first = approachTarget(o, rect, box.elevation) || { x: box.x + uf.dx * TILE, y: box.y + uf.dy * TILE };
    if ((o.affordance.capacity || 1) < 2) return [first];
    return [first, ...sides.map(dx => ({ x: first.x + dx * TILE, y: first.y }))];
}

// A sofa or bench that is itself the prop is taken from any side (seating.js isTargetSofa)
const angleOk = (place, o, box, feet) => (!!place.seat.places && !!o.id && place.id === o.id) ||
    staticFacesToward(place.seat, feet, facePointFor({ ...o, x: box.x, y: box.y }, feet));

const near = (place, feet) => Math.hypot(place.foot.x - feet.x, place.foot.y - feet.y) <= NEAR_CHAIR;

/** Faults in the Innsmouth props, as "id: what". */
function seatFaults(scenario) {
    const faults = [];
    for (const room of Object.values(scenario.rooms)) {
        const places = seatPlaces(room);
        // For standing: the room's chairs, plus the map's, less one map chair per scenario chair of
        // its picture (the strictest reading of which map chairs are still drawn)
        const own = (room.objects || []).map(placed).filter(i => i && /chair/.test(i.key));
        const claims = own.map(i => i.key);
        const map = mapItems(room.type).filter(i => /chair/.test(i.key) &&
            !(claims.includes(i.key) && claims.splice(claims.indexOf(i.key), 1)));
        const chairs = [...own, ...map];
        for (const o of room.objects || []) {
            if (!o.affordance?.satisfies) continue;
            const box = placed(o);
            if (STANDING.has(o.id)) {
                if (!box) continue;
                for (const p of standPoints(o, box, [1, -1])) {
                    if (chairs.some(c => p.x >= c.x && p.x <= c.x + c.width && p.y >= c.y && p.y <= c.y + c.height)) {
                        faults.push(`${o.id}: someone would stand on a chair`);
                    }
                }
                continue;
            }
            if (!box) { faults.push(`${o.id}: no position to check`); continue; }
            const taken = new Set();
            // The second user of a shared prop stands to the first one's right (besideCell's first try)
            for (const feet of standPoints(o, box, [1])) {
                const seat = places.find(s => !taken.has(s) && near(s, feet) && angleOk(s, o, box, feet));
                if (seat) taken.add(seat);
                else faults.push(`${o.id}: no seat taken`);
            }
        }
    }
    return faults;
}

const rendered = renderScenario('eh02_low_season');
const scenario = () => structuredClone(rendered.scenario);
const find = (s, id) => Object.values(s.rooms).flatMap(r => r.objects || []).find(o => o.id === id);

test('every Innsmouth sitting prop seats its users, and nobody stands on a chair', () => {
    assert.equal(rendered.error, undefined);
    assert.deepEqual(seatFaults(scenario()), []);
});

test('the check fails on each old setting', () => {
    const cases = {
        colin_chair: o => { o.affordance.useFrom = { dx: 0, dy: 0.1 }; },
        sofa_book: o => { o.affordance.useFrom = { dx: -1.25, dy: 0.1 }; o.position = { x: 9.55, y: 2.55 }; },
        kitchen_stool: o => { o.sprite = 'eh_lodge_stool'; o.position = { x: 6, y: 3.5 }; },
        lobby_tea_tray: o => { o.affordance.capacity = 2; o.affordance.useFrom = { dx: 0, dy: -1 }; },
    };
    for (const [id, old] of Object.entries(cases)) {
        const s = scenario();
        old(find(s, id));
        assert.ok(seatFaults(s).some(f => f.startsWith(`${id}:`)), `${id} passed with its old setting`);
    }
});

// A test mission prop that fails for its mission's own layout: a waiting chair in the reception map
// sits at this PC's stand point and faces the other way, so its user works standing.
const KNOWN = new Set(['test_ops_privilege/sam_pc']);

// The test missions' props a person sits at (work, or "seat" naming a chair): a chair at the place they
// stand must not be turned away. Other props (a microwave beside a chair) may be stood at.
// A swivel chair turns, and with no chair there they stand or fetch one, so neither is a fault.
test('test missions: no static chair at a sitting prop is refused for facing the wrong way', () => {
    const faults = [];
    for (const dir of fs.readdirSync(`${root}scenarios`).filter(d => d.startsWith('test'))) {
        const file = `${root}scenarios/${dir}/scenario.json.erb`;
        if (!fs.existsSync(file) || !fs.readFileSync(file, 'utf8').includes('affordance')) continue;
        const { scenario: s, error } = renderScenario(dir);
        assert.equal(error, undefined, `${dir} did not render`);
        for (const room of Object.values(s.rooms || {})) {
            const places = seatPlaces(room);
            for (const o of room.objects || []) {
                const a = o.affordance;
                const sits = a && (['stay', 'near', 'fetch'].includes(a.seat) ||
                    (a.seat === undefined && [].concat(a.satisfies || []).includes('work')));
                const box = sits && placed(o);
                if (!box) continue;
                const [feet] = standPoints(o, box, []);
                const here = places.filter(p => near(p, feet));
                if (here.length && !here.some(p => angleOk(p, o, box, feet)) && !KNOWN.has(`${dir}/${o.id}`)) faults.push(`${dir}/${o.id}`);
            }
        }
    }
    assert.deepEqual(faults, []);
});

/** A minimal NPC behaviour whose body's feet are at `feet` (as tmp m2_sofa/sofa_probe.mjs). */
function standingNPC(id, roomId, feet) {
    const body = { enable: true, immovable: false, width: 10, height: 6, offset: { x: 0, y: 0 }, velocity: { x: 0, y: 0 },
        checkCollision: { none: false }, position: { x: 0, y: 0, copy() {} }, prev: { copy() {} }, prevFrame: { copy() {} },
        setSize(w, h) { this.width = w; this.height = h; return this; },
        setOffset(x, y) { this.offset.x = x; this.offset.y = y; return this; },
        setVelocity(x, y) { this.velocity.x = x; this.velocity.y = y; return this; }, updateFromGameObject() {}, updateCenter() {} };
    const sprite = { x: feet.x - 5, y: feet.y - 3, visible: true, alpha: 1, body, active: true, scaleX: 1, scaleY: 1,
        displayOriginX: 0, displayOriginY: 0, texture: { key: 'stub_npc' }, frame: { name: 'x' },
        anims: { isPlaying: false, stop() {} },
        setVisible() { return sprite; }, setAlpha() { return sprite; }, setCrop() { return sprite; },
        setFrame(n) { sprite.frame.name = n; }, setDepth(d) { sprite.depth = d; return sprite; },
        setPosition(x, y) { sprite.x = x; sprite.y = y; return sprite; } };
    body.reset = (x, y) => { sprite.x = x; sprite.y = y; };
    return { npcId: id, sprite, config: { patrol: {} }, roomId, playAnimation() {}, _freshDone: true };
}

/** The body rooms.js gives a map table, a sofa among them: Phaser's static body, which cannot be given a velocity. */
function staticBody(i) {
    return { enable: true, immovable: true, width: i.width - 20, height: i.height / 4, offset: { x: 10, y: i.height * 0.75 },
        position: { x: i.x + 10, y: i.y + i.height * 0.75 }, stop() { return this; }, setOffset() { return this; },
        setSize() { return this; }, updateFromGameObject() {}, updateCenter() {} };
}

/** Every chair drawn in a room as the game's room objects: a scenario chair takes over one map item of
 *  its picture (rooms.js item pool), and the map's other chairs stay. */
function roomChairs(room) {
    const own = (room.objects || []).map(o => { const i = placed(o); return i && { ...i, id: o.id }; }).filter(Boolean);
    const claims = own.map(i => i.key);
    const map = mapItems(room.type).filter(i => !(claims.includes(i.key) && claims.splice(claims.indexOf(i.key), 1)));
    return Object.fromEntries([...own, ...map].filter(i => seatOf(i)).map((i, n) => {
        const objectId = i.id || `${i.key}_${n}`;
        return [objectId, { x: i.x, y: i.y, width: i.width, height: i.height, depth: 10, active: true, objectId,
            id: objectId, texture: { key: i.key }, name: i.key,
            ...(i.layer === 'tables' ? { body: staticBody(i) } : {}) }];
    }));
}

/** Lets a walk onto or off a chair finish. */
function walkOn(b) {
    for (let i = 0; i < 400 && b._seatMove; i++) {
        b.sprite.x += b.sprite.body.velocity.x / 60;
        b.sprite.y += b.sprite.body.velocity.y / 60;
        updateSeatedNPC(b, null);
    }
}

/** Runs updateSeatedNPC for one person stopped at `feet` until any walk onto a chair is over. */
function drive(npc, roomId, room, prop, feet, stop, chairs = roomChairs(room)) {
    const box = placed(prop) || { x: feet.x, y: feet.y, width: 0, height: 0 };
    const obj = Object.assign(chairs[prop.id] || { id: prop.id, roomId, x: box.x, y: box.y }, { affordance: prop.affordance });
    const b = standingNPC(npc.id, roomId, feet);
    const ns = { npcId: npc.id, home: { ...feet, roomId }, ...(stop === 'post'
        ? { mode: 'idle', atPost: true }
        : { mode: 'job', atPost: false, job: { kind: 'use', phase: 'using', targetId: prop.id,
            need: [].concat(prop.affordance.satisfies)[0] } }) };
    Object.assign(window, { rooms: { [roomId]: { objects: chairs } }, pathfindingManager: null,
        npcManager: { getNPC: () => npc }, npcBehaviorManager: { getBehavior: () => b },
        npcNeedsSystem: { states: new Map([[npc.id, ns]]), clockMs: 0, _log: () => {},
            world: { npcStatus: () => ({}), getObject: () => obj, inChatWith: () => false } } });
    updateSeatedNPC(b, null);
    walkOn(b);
    return b._seat ? { ...b._seat, direction: b.direction, frame: b.sprite.frame.name, behavior: b } : null;
}

/** Every [person, room id, room, prop, stand point, 'job' | 'post'] Innsmouth office life allows. */
function uses(scenario) {
    const out = [];
    const people = Object.values(scenario.rooms).flatMap(r => r.npcs || []).filter(n => n.needs);
    for (const [roomId, room] of Object.entries(scenario.rooms)) {
        for (const prop of room.objects || []) {
            if (!prop.affordance?.satisfies) continue;
            const box = placed(prop);
            if (!box) continue;   // the window: placed by the map, a standing prop
            const points = standPoints(prop, box, [1]);
            const wants = [].concat(prop.affordance.satisfies);
            for (const npc of people) {
                const post = npc.needsHome === prop.id;
                if (post) out.push([npc, roomId, room, prop, points[0], 'post']);
                if (!wants.some(w => w in npc.needs)) continue;
                if (npc.needsRooms && !npc.needsRooms.includes(roomId)) continue;
                for (const p of points) out.push([npc, roomId, room, prop, p, 'job']);
            }
        }
        // A home prop with no affordance (a stool to sit on)
        for (const npc of people) {
            const prop = (room.objects || []).find(o => o.id === npc.needsHome && !o.affordance);
            if (!prop) continue;
            const box = placed(prop);
            out.push([npc, roomId, room, { ...prop, affordance: {} },
                { x: box.x + box.width / 2, y: box.y + box.height }, 'post']);
        }
    }
    return out;
}

test('driven: everyone sits at every sitting prop and stands at every standing one', () => {
    const all = uses(scenario());
    const faults = [];
    for (const [npc, roomId, room, prop, feet, stop] of all) {
        const seat = drive(npc, roomId, room, prop, feet, stop);
        const name = `${npc.id} at ${prop.id} (${stop}, ${Math.round(feet.x)},${Math.round(feet.y)})`;
        if (STANDING.has(prop.id)) { if (seat) faults.push(`${name}: sat down`); }
        else if (!seat) faults.push(`${name}: stands`);
        else if (seat.frame !== `sit_${seat.facing}_frame_000`) faults.push(`${name}: not drawn sitting`);
        else if (seatOf({ key: prop.sprite || prop.type }) && seat.chair.objectId !== prop.id) {
            faults.push(`${name}: sat on ${seat.chair.objectId}`);
        }
    }
    const sat = [...new Set(all.map(u => u[3].id))];
    for (const id of ['sofa_book', 'colin_chair', 'kitchen_stool', 'rhys_table', 'zadok_seat']) {
        assert.ok(sat.includes(id), `${id} was driven`);
    }
    assert.deepEqual(faults, []);
});

test('driven: the kitchen chair seats its user facing the counter', () => {
    const chair = uses(scenario()).filter(u => u[3].id === 'kitchen_stool');
    assert.ok(chair.length >= 4, 'several people use the kitchen chair');
    for (const [npc, roomId, room, prop, feet, stop] of chair) {
        const seat = drive(npc, roomId, room, prop, feet, stop);
        assert.equal(seat?.facing, 'north', `${npc.id}`);
    }
});

test('driven: Zadok stood beside the old stool', () => {
    const old = scenario();
    const stool = find(old, 'zadok_seat');
    stool.sprite = 'eh_lodge_stool';
    const [npc, roomId, room, prop, feet, stop] = uses(old).find(u => u[3].id === 'zadok_seat');
    assert.equal(drive(npc, roomId, room, prop, feet, stop), null);
});

test('driven: the lounge sofa seats two people at once, one to a cushion, facing us', () => {
    const sofa = uses(scenario()).filter(u => u[3].id === 'sofa_book');
    const people = [...new Set(sofa.map(u => u[0]))];
    assert.ok(people.length >= 2, 'several people use the sofa');
    const [, roomId, room, prop] = sofa[0];
    const points = sofa.filter(u => u[0] === people[0]).map(u => u[4]);
    assert.equal(points.length, 2, 'two places to stop at');
    for (const one of people) for (const two of people) {
        if (one === two) continue;
        for (const order of [[0, 1], [1, 0]]) {
            const chairs = roomChairs(room);
            const a = drive(one, roomId, room, prop, points[order[0]], 'job', chairs);
            const b = drive(two, roomId, room, prop, points[order[1]], 'job', chairs);
            const name = `${one.id} then ${two.id}`;
            for (const s of [a, b]) {
                assert.ok(s?.chair.body, `${name}: on the sofa, which has a body`);
                assert.equal(s.facing, 'south', name);
                assert.equal(s.direction, 'down', name);
                assert.equal(s.frame, 'sit_south_frame_000', name);
            }
            assert.equal(a.chair, b.chair, name);
            assert.notEqual(a.place, b.place, `${name}: a cushion each`);
        }
    }
});

test('driven: getting up off the lounge sofa works, and so does being knocked out or turning hostile on it', () => {
    const use = uses(scenario()).find(u => u[3].id === 'sofa_book');
    const [npc, roomId, room, prop, feet, stop] = use;
    for (const how of ['gets up', 'hidden', 'hostile', 'knocked out']) {
        const seat = drive(npc, roomId, room, prop, feet, stop);
        const b = seat.behavior, { body } = b.sprite;
        window.npcHostileSystem = { isNPCKO: () => how === 'knocked out' };
        window.npcNeedsSystem.world.npcStatus = () => ({ ko: how === 'knocked out', hostile: how === 'hostile' });
        if (how === 'gets up') unseatNPC(b);
        else if (how === 'hidden') unseatNPC(b, { instant: true });
        else updateSeatedNPC(b, null);
        walkOn(b);
        delete window.npcHostileSystem;
        assert.ok(!b._seat, `${how}: off the sofa`);
        assert.ok(!b._seatMove, `${how}: nothing left part-way`);
        assert.equal(body.width, 10, `${how}: the standing body is back`);
        assert.equal(body.immovable, false, how);
        assert.equal(body.checkCollision.none, how === 'knocked out', how);
        assert.equal(seat.chair.body.immovable, true, `${how}: the sofa stays put`);
        const at = { x: b.sprite.x + 5, y: b.sprite.y + 3 }, { chair } = seat;
        if (how !== 'knocked out') assert.ok(Math.hypot(at.x - feet.x, at.y - feet.y) <= 4, `${how}: back where they stood`);
        // Its cushion is free again: the same person sits back down on it
        assert.ok(drive(npc, roomId, room, prop, feet, stop, { [chair.objectId]: chair }), `${how}: the cushion is free`);
    }
});
