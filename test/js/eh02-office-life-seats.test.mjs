// Innsmouth (eh02_low_season) office life: a person who should sit at a prop does. The seat
// question goes to the game's own functions (approachTarget, facePointFor, seatSpec,
// staticFacesToward, NEAR_CHAIR). Geometry only: no walkability, so the live replay still
// has to show it. Run: node test/js/eh02-office-life-seats.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderScenario } from './helpers/mapping-sim.mjs';

globalThis.window = globalThis.window || {};
const { seatSpec, facePointFor, staticFacesToward, NEAR_CHAIR } =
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
    return map.layers.flatMap(l => l.objects || []).filter(o => o.gid).map(o => ({
        key: images.get(o.gid & 0x1FFFFFFF), x: o.x, y: o.y - o.height, width: o.width, height: o.height,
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
