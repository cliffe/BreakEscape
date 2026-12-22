// Door caps (systems/door-caps.js): the painted wall top carried over a flat door's white cap, on the real
// sheets and lodge maps through helpers/door-caps-world.mjs. Run with: node test/js/door-caps.test.mjs
import assert from 'node:assert';
import { makeWorld, lodgeScenario, doorSprite, shownFrame, LODGE_RECTS } from './helpers/door-caps-world.mjs';
import { isCapKey,behindPixels, bandColourAt } from '../../public/break_escape/js/systems/door-caps.js';
import { wallCutDrawList } from '../../public/break_escape/js/systems/door-styles.js';

// The test's own reading of "the white cap" (opaque, every channel 240 or more), so a change to the module's shows.
const isCapPixel = (d, i) => d[i + 3] === 255 && d[i] >= 240 && d[i + 1] >= 240 && d[i + 2] >= 240;
let passed = 0, failed = 0;
const test = (name, fn) => {
    try { fn(); passed++; }
    catch (e) { failed++; console.error(`FAIL ${name}\n  ${e.message.split('\n').slice(0, 6).join('\n  ')}`); }
};

// Door placements (sprite centres) on the test floor. 'side' doors are one cell, N/S doors one by two.
const NS = { n: [48, 288], s: [48, 544] };
const SIDE = {
    eastShared: [336, 368, true],    // foyer's east door (flipped): the band is straight behind the cap
    westShared: [336, 368, false],   // cloakroom's west door on the same column: the band is across the cell
    westOfLibrary: [16, 624, false], // library's west door, the hall's column on top
    westOuter: [16, 368, false],     // foyer's west door, no neighbour
};

const place = (world, [x, y, flip], key, frame) => doorSprite(world.scene, x, y, key, frame, { flip });
const bindAs = (world, at, key, frame, axis, tint = null) => {
    const s = place(world, at, key, frame);
    const before = shownFrame(s);
    const result = world.doorCaps.bind(s, { axis, tint });
    return { s, before, result, after: shownFrame(s) };
};
const shown = (at, key, frame, axis, overrides) => bindAs(makeWorld({ scenario: lodgeScenario(overrides) }), at, key, frame, axis).after.data;

const caps = (img) => { const out = []; for (let i = 0; i < img.data.length; i += 4) if (isCapPixel(img.data, i)) out.push(i / 4); return out; };

function assertCapped({ s, before, result, after }, label) {
    assert.strictEqual(result, 'painted', `${label}: bind result`);
    assert.ok(isCapKey(s.texture.key), `${label}: shows the copy`);
    assert.ok(caps(before).length > 0, `${label}: the source has a white cap`);
    assert.strictEqual(caps(after).length, 0, `${label}: near-white pixels left`);
    for (let i = 0; i < before.data.length; i += 4) {
        if (isCapPixel(before.data, i)) continue;
        for (let k = 0; k < 4; k++) assert.strictEqual(after.data[i + k], before.data[i + k], `${label}: pixel ${i / 4} changed`);
    }
}

test('north and south caps are replaced, shut and open', () => {
    for (const [dir, at] of Object.entries(NS)) {
        assertCapped(bindAs(makeWorld(), at, 'door_32', undefined, 'ns'), `${dir} door_32`);
        assertCapped(bindAs(makeWorld(), at, 'door_sheet', 0, 'ns'), `${dir} door_sheet 0`);
        assertCapped(bindAs(makeWorld(), at, 'door_sheet', 4, 'ns'), `${dir} door_sheet 4`);
    }
});

test('east and west caps are replaced, flipped and not, on every side frame', () => {
    for (const [name, at] of Object.entries(SIDE)) {
        const world = makeWorld();
        const probe = place(world, at, 'door_side_sheet_32', 0);
        const frames = probe.texture.getFrameNames().filter(f => caps(shownFrame(place(world, at, 'door_side_sheet_32', f))).length);
        assert.ok(frames.includes('0') && frames.includes('1'), 'frames 0 and 1 have caps');
        for (const f of frames) assertCapped(bindAs(makeWorld(), at, 'door_side_sheet_32', Number(f), 'side'), `${name} frame ${f}`);
    }
});

test('a cap with no band behind it takes the same place in the row\'s band run, frame 1 included', () => {
    const at = SIDE.westShared;
    const world = makeWorld();
    const left = at[0] - 16, top = at[1] - 16;
    const behind = behindPixels({ id: 'foyer', ...LODGE_RECTS.foyer }, world.scene.cache.tilemap.get('room_eh_lodge_foyer').json,
        { left, top, w: 32, h: 32 }, { drawList: wallCutDrawList, liveKey: (id, n) => world.wallTops.textureFor(id, n, world.scene) ?? n,
            readPixels: (key, sx, sy, sw, sh) => {
                const img = world.scene.textures.get(key).getSourceImage(), out = new Uint8ClampedArray(sw * sh * 4);
                for (let y = 0; y < sh; y++) out.set(img.data.subarray(((sy + y) * img.width + sx) * 4, ((sy + y) * img.width + sx + sw) * 4), y * sw * 4);
                return out;
            } });
    const leftmost = [];
    for (const frame of [0, 1]) {
        const { before, after } = bindAs(makeWorld(), at, 'door_side_sheet_32', frame, 'side');
        leftmost.push(Math.min(...caps(before).map(p => p % 32)));
        let checked = 0;
        for (let y = 0; y < 32; y++) {
            const band = [];
            for (let x = 0; x < 32; x++) { const c = bandColourAt(behind, (y * 32 + x) * 4); if (c) band.push(c); }
            let n = 0;
            for (let x = 0; x < 32; x++) {
                const i = (y * 32 + x) * 4;
                if (!isCapPixel(before.data, i)) { n = 0; continue; }
                assert.deepStrictEqual([...after.data.subarray(i, i + 3)], band[Math.min(n++, band.length - 1)], `frame ${frame} at ${x},${y}`);
                checked++;
            }
        }
        assert.ok(checked > 0);
    }
    assert.strictEqual(Math.abs(leftmost[1] - leftmost[0]), 1, 'frame 1 shifts the cap one pixel');
});

test('no wallTop anywhere: nothing read, made or wrapped', () => {
    const none = Object.fromEntries(Object.keys(LODGE_RECTS).map(id => [id, { wallTop: null }]));
    const world = makeWorld({ scenario: lodgeScenario(none) });
    for (const [at, key, axis] of [[NS.n, 'door_32', 'ns'], [SIDE.westShared, 'door_side_sheet_32', 'side']]) {
        const s = place(world, at, key);
        const { setTexture } = s, setCurrentFrame = s.anims.setCurrentFrame;
        assert.strictEqual(world.doorCaps.bind(s, { axis }), 'none');
        assert.strictEqual(s.setTexture, setTexture);
        assert.strictEqual(s.anims.setCurrentFrame, setCurrentFrame);
        assert.strictEqual(s.texture.key, key);
    }
    assert.strictEqual(world.scene.counters.created, 0);
    assert.strictEqual(world.doorCaps._made.size, 0);
});

test('a north/south door between stone and plank takes the south room\'s colours', () => {
    const plain = shown(NS.s, 'door_32', undefined, 'ns');
    assert.deepStrictEqual(shown(NS.s, 'door_32', undefined, 'ns', { foyer: { wallTop: 'oak' } }), plain, 'north room is not used');
    assert.notDeepStrictEqual(shown(NS.s, 'door_32', undefined, 'ns', { library: { wallTop: 'stone' } }), plain, 'south room is used');
});

test('a shared east/west doorway takes the west room\'s colours', () => {
    for (const at of [SIDE.eastShared, SIDE.westShared]) {
        const plain = shown(at, 'door_side_sheet_32', 0, 'side');
        assert.deepStrictEqual(shown(at, 'door_side_sheet_32', 0, 'side', { cloakroom: { wallTop: 'plank' } }), plain, 'east room is not used');
        assert.notDeepStrictEqual(shown(at, 'door_side_sheet_32', 0, 'side', { foyer: { wallTop: 'oak' } }), plain, 'west room is used');
    }
});

test('binding the same placement again makes nothing new', () => {
    const world = makeWorld();
    const first = bindAs(world, NS.n, 'door_32', undefined, 'ns');
    const made = world.scene.counters.created;
    assert.ok(made > 0);
    const again = bindAs(world, NS.n, 'door_32', undefined, 'ns');
    assert.strictEqual(world.scene.counters.created, made);
    assert.strictEqual(again.s.texture.key, first.s.texture.key);
});

test('the style tint cancels out, up to the tint itself', () => {
    // A multiply cannot lift a channel above the tint's, so a band brighter than a dark tint shows at the tint
    for (const tint of ['#c0d0e0', '#6a7a7a']) {
        const t = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16));
        const plain = bindAs(makeWorld(), NS.n, 'door_32', undefined, 'ns');
        const tinted = bindAs(makeWorld(), NS.n, 'door_32', undefined, 'ns', tint);
        for (const p of caps(plain.before)) {
            for (let k = 0; k < 3; k++) {
                const want = Math.min(plain.after.data[p * 4 + k], t[k]);
                assert.ok(Math.abs(tinted.after.data[p * 4 + k] * t[k] / 255 - want) <= 1, `${tint} pixel ${p} channel ${k}`);
            }
        }
    }
});

test('pending until the room\'s sheet and map arrive, then painted', () => {
    for (const [at, key, axis] of [[NS.n, 'door_32', 'ns'], [SIDE.westShared, 'door_side_sheet_32', 'side']]) {
        const world = makeWorld({ load: [] });
        const { s, result } = bindAs(world, at, key, undefined, axis);
        assert.strictEqual(result, 'pending');
        assert.strictEqual(s.texture.key, key);
        world.loadRoom('foyer');
        assert.ok(isCapKey(s.texture.key), `${key} painted after the room loads`);
        assert.strictEqual(caps(shownFrame(s)).length, 0);
        assert.strictEqual(world.doorCaps._pending.size, 0);
    }
});

test('the styled lodge N/S sheet makes no texture', () => {
    const world = makeWorld();
    const { s, result } = bindAs(world, NS.n, 'door_eh_lodge_ns', 0, 'ns');
    assert.strictEqual(result, 'none');
    assert.strictEqual(s.texture.key, 'door_eh_lodge_ns');
    assert.strictEqual(world.scene.counters.created, 0);
});

test('scene shutdown removes what was made', () => {
    const world = makeWorld();
    bindAs(world, NS.n, 'door_32', undefined, 'ns');
    bindAs(world, SIDE.westShared, 'door_side_sheet_32', 0, 'side');
    const made = [...world.doorCaps._made];
    assert.strictEqual(made.length, 2);
    world.scene.emit('shutdown');
    for (const k of made) assert.ok(!world.scene.textures.exists(k), `${k} removed`);
    assert.strictEqual(world.doorCaps._made.size + world.doorCaps._cache.size, 0);
});

test('an animation frame change and a setTexture back to the source land on the painted copy', () => {
    const world = makeWorld();
    const { s } = bindAs(world, NS.n, 'door_sheet', 0, 'ns');
    const copy = s.texture.key;
    s.anims.play('door_sheet', [1, 2]);
    assert.strictEqual(s.texture.key, copy, 'after a frame step');
    assert.strictEqual(String(s.frame.name), '2');
    assert.strictEqual(caps(shownFrame(s)).length, 0);
    s.setTexture('door_sheet', 0);
    assert.strictEqual(s.texture.key, copy, 'after setTexture');
    assert.strictEqual(String(s.frame.name), '0');
});

test('a broken room map never throws: the door stays as it is, warned once', () => {
    const warnings = [];
    const world = makeWorld({ warn: (m) => warnings.push(m) });
    world.scene.cache.tilemap.get('room_eh_lodge_foyer').json = { get layers() { throw new Error('bad map'); }, get tilesets() { throw new Error('bad map'); } };
    for (const at of [NS.n, SIDE.westOuter]) {
        const [key, axis] = at === NS.n ? ['door_sheet', 'ns'] : ['door_side_sheet_32', 'side'];
        const { s } = bindAs(world, at, key, 0, axis);
        s.anims.play(key, [1, 2]);
        s.setTexture(key, 0);
        assert.strictEqual(s.texture.key, key);
    }
    assert.strictEqual(world.scene.counters.created, 0);
    assert.strictEqual(warnings.length, 1);
    // A throw before any painting (the room lookup) is caught by bind itself
    const broken = makeWorld();
    const s = place(broken, NS.n, 'door_32');
    Object.defineProperty(s, 'frame', { get() { throw new Error('bad sprite'); } });
    assert.strictEqual(broken.doorCaps.bind(s, { axis: 'ns' }), 'none');
});

test('a sprite still waiting is dropped when destroyed, and on shutdown', () => {
    const world = makeWorld({ load: [] });
    const { s } = bindAs(world, NS.n, 'door_32', undefined, 'ns');
    const other = bindAs(world, SIDE.westOuter, 'door_side_sheet_32', 0, 'side').s;
    assert.strictEqual(world.doorCaps._pending.size, 2);
    s.destroy();
    assert.deepStrictEqual([...world.doorCaps._pending], [other]);
    world.scene.emit('shutdown');
    assert.strictEqual(world.doorCaps._pending.size, 0);
});

console.log(`door-caps: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
