// Animated props (systems/prop-animations.js): catalogue, scenario override, clamps, reduced
// motion, sheet sizes from the PNG headers, the sprite hook, and the flash guard (every frame
// of a sheet has the same mean luma, and the loop stays under 3 changes a second).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    PROP_ANIMATIONS, FPS_RANGE, DEFAULT_FPS, animKey, resolvePropAnimation,
    enabledPropAnimations, queuePropAnimationLoads, createPropAnimations,
    applyPropAnimation, stopPropAnimation
} from '../../public/break_escape/js/systems/prop-animations.js';

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '../../public/break_escape/assets');

/** Decode an 8-bit RGBA, non-interlaced PNG: { width, height, rgba }. */
function readPng(path) {
    const buf = readFileSync(path);
    assert.equal(buf.subarray(1, 4).toString(), 'PNG');
    let pos = 8; let width; let height; let colour; const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos); const type = buf.subarray(pos + 4, pos + 8).toString();
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colour = data[9]; assert.equal(data[8], 8); assert.equal(data[12], 0); }
        if (type === 'IDAT') idat.push(data);
        pos += 12 + len;
    }
    assert.equal(colour, 6, 'RGBA expected');
    const raw = inflateSync(Buffer.concat(idat));
    const bpp = 4; const stride = width * bpp; const out = Buffer.alloc(height * stride);
    for (let y = 0; y < height; y++) {
        const f = raw[y * (stride + 1)]; const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[y * stride + x - bpp] : 0;
            const b = y > 0 ? out[(y - 1) * stride + x] : 0;
            const c = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0;
            let v = row[x];
            if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
            else if (f === 4) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
            out[y * stride + x] = v & 255;
        }
    }
    return { width, height, rgba: out };
}

const OPT_IN = { propAnimations: {} };

const LODGE_KEYS = ['spooky-candles-eh_lodge_cluster', 'spooky-candles-eh_lodge_candelabra', 'spooky-candles-eh_lodge_stand', 'torch-eh_lodge_wall', 'torch-eh_lodge_wall_short', 'eh_lodge_storm_lantern'];
// A scenario with any propAnimations object enables every catalogue entry (m3), so a test scenario that only
// wants the original candles switches the lodge keys off, as scenarios/test_prop_animations does.
const LODGE_OFF = Object.fromEntries(LODGE_KEYS.map((k) => [k, false]));

test('the catalogue holds the candle sheets and the lodge kit at 4 fps by default', () => {
    assert.deepEqual(Object.keys(PROP_ANIMATIONS).sort(), ['spooky-candles', 'spooky-candles2', ...LODGE_KEYS].sort());
    assert.ok(!Object.keys(PROP_ANIMATIONS).some((k) => /lamp|post/.test(k)), 'no lamp or post in a key (lighting.js)');
    assert.equal(DEFAULT_FPS, 4);
    assert.equal(resolvePropAnimation('spooky-candles', OPT_IN).fps, 4);
    assert.equal(resolvePropAnimation('spooky-candles2', OPT_IN).frameWidth, 46);
    assert.equal(resolvePropAnimation('spooky-candles', OPT_IN).sheet, 'objects/spooky-candles_flame4.png');
    assert.equal(resolvePropAnimation('plant-large', OPT_IN), null);
    assert.equal(resolvePropAnimation('toString', OPT_IN), null);
});

test('off unless the scenario sets propAnimations (m01-m10 unchanged)', () => {
    for (const sc of [undefined, null, {}, { propAnimations: null }, { propAnimations: true }, { propAnimations: [] }]) {
        assert.equal(resolvePropAnimation('spooky-candles', sc), null);
        assert.deepEqual(enabledPropAnimations(sc), []);
    }
    const queued = []; const scene = { textures: { exists: () => false }, load: { spritesheet: (...a) => queued.push(a) } };
    queuePropAnimationLoads(scene, {});
    assert.equal(queued.length, 0);
});

test('scenario override: fps per texture key, false turns a sheet off, clamps 1-8', () => {
    const sc = { propAnimations: { 'spooky-candles2': { fps: 2 }, 'spooky-candles': { fps: 99 } } };
    assert.equal(resolvePropAnimation('spooky-candles2', sc).fps, 2);
    assert.equal(resolvePropAnimation('spooky-candles', sc).fps, FPS_RANGE[1]);
    assert.equal(resolvePropAnimation('spooky-candles2', { propAnimations: { 'spooky-candles2': { fps: 0 } } }).fps, FPS_RANGE[0]);
    assert.equal(resolvePropAnimation('spooky-candles2', { propAnimations: { 'spooky-candles2': { fps: 'x' } } }).fps, 4);
    const off = { propAnimations: { 'spooky-candles': false } };
    assert.equal(resolvePropAnimation('spooky-candles', off), null);
    assert.equal(resolvePropAnimation('spooky-candles2', off).fps, 4);
    assert.deepEqual(enabledPropAnimations(off).map(([k]) => k), Object.keys(PROP_ANIMATIONS).filter((k) => k !== 'spooky-candles'));
});

test('the loop cycles at most 3 times a second, at any allowed rate', () => {
    for (const entry of Object.values(PROP_ANIMATIONS)) {
        assert.ok(entry.fps <= FPS_RANGE[1]);
        // A cycle is `frames` frame changes, so the clamp (8 fps, 4 frames) is 2 cycles a second.
        assert.ok(FPS_RANGE[1] / entry.frames <= 3);
    }
});

test('the sheets are 4 frames wide, each the size of the static prop', () => {
    for (const [key, entry] of Object.entries(PROP_ANIMATIONS)) {
        const sheet = readFileSync(join(assets, entry.sheet));
        const stat = readFileSync(join(assets, `objects/${key}.png`));
        const sheetW = sheet.readUInt32BE(16); const sheetH = sheet.readUInt32BE(20);
        const statW = stat.readUInt32BE(16); const statH = stat.readUInt32BE(20);
        assert.equal(sheetW / entry.frameWidth, entry.frames, `${key}: frame count`);
        assert.equal(entry.frameWidth, statW, `${key}: frame width = static width`);
        assert.equal(entry.frameHeight, statH);
        assert.equal(sheetH, statH);
        assert.equal(entry.frames, 4);
    }
});

test('flash guard: every frame has the same mean luma (within 8 levels)', () => {
    for (const [key, entry] of Object.entries(PROP_ANIMATIONS)) {
        const { width, height, rgba } = readPng(join(assets, entry.sheet));
        const means = [];
        for (let f = 0; f < entry.frames; f++) {
            let sum = 0; let n = 0;
            for (let y = 0; y < height; y++) {
                for (let x = f * entry.frameWidth; x < (f + 1) * entry.frameWidth; x++) {
                    const i = (y * width + x) * 4; if (rgba[i + 3] === 0) continue;   // opaque pixels only
                    sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; n++;
                }
            }
            means.push(sum / n);
        }
        const spread = Math.max(...means) - Math.min(...means);
        assert.ok(spread <= 8, `${key}: mean luma spread ${spread.toFixed(2)} over ${means.map((m) => m.toFixed(1))}`);
    }
});

test('the frames differ from each other (it does animate)', () => {
    for (const entry of Object.values(PROP_ANIMATIONS)) {
        const { width, height, rgba } = readPng(join(assets, entry.sheet));
        let differ = 0;
        for (let y = 0; y < height; y++) for (let x = 0; x < entry.frameWidth; x++) {
            const a = (y * width + x) * 4; const b = (y * width + x + entry.frameWidth) * 4;
            if (rgba[a] !== rgba[b] || rgba[a + 1] !== rgba[b + 1] || rgba[a + 3] !== rgba[b + 3]) differ++;
        }
        assert.ok(differ > 0, 'frame 0 and frame 1 are identical');
    }
});

function fakeSprite({ hasTexture = true, hasAnim = true } = {}) {
    const calls = [];
    const scene = {
        textures: { exists: (k) => hasTexture && k.endsWith('__anim') },
        anims: { exists: () => hasAnim }
    };
    const sprite = {
        scene, texture: { key: 'spooky-candles' },
        setTexture(k, f) { calls.push(['setTexture', k, f]); this.texture.key = k; },
        anims: { play(c) { calls.push(['play', c]); }, stop() { calls.push(['stop']); } }
    };
    return { sprite, calls };
}

test('applyPropAnimation swaps to the sheet, remembers the base key, starts on a random frame', () => {
    const { sprite, calls } = fakeSprite();
    assert.equal(applyPropAnimation(sprite, 'spooky-candles', OPT_IN, { reduced: false, random: () => 0.8 }), true);
    assert.equal(sprite._animBaseKey, 'spooky-candles');
    assert.deepEqual(calls[0], ['setTexture', 'spooky-candles__anim', 0]);
    assert.deepEqual(calls[1], ['play', { key: 'spooky-candles__anim', startFrame: 3 }]);
    const { sprite: s2, calls: c2 } = fakeSprite();
    applyPropAnimation(s2, 'spooky-candles', OPT_IN, { reduced: false, random: () => 0.999999 });
    assert.equal(c2[1][1].startFrame, 3);
});

test('reduced motion holds frame 0 (sheet set, no play)', () => {
    const { sprite, calls } = fakeSprite();
    assert.equal(applyPropAnimation(sprite, 'spooky-candles', OPT_IN, { reduced: true }), true);
    assert.deepEqual(calls, [['setTexture', 'spooky-candles__anim', 0]]);
});

test('nothing happens when off, uncatalogued, or the sheet did not load', () => {
    const a = fakeSprite();
    assert.equal(applyPropAnimation(a.sprite, 'spooky-candles', {}, { reduced: false }), false);
    assert.equal(applyPropAnimation(a.sprite, 'plant-large', OPT_IN, { reduced: false }), false);
    assert.equal(a.calls.length, 0); assert.equal(a.sprite._animBaseKey, undefined);
    const b = fakeSprite({ hasTexture: false });
    assert.equal(applyPropAnimation(b.sprite, 'spooky-candles', OPT_IN, { reduced: false }), false);
    assert.equal(b.calls.length, 0);
});

test('stopPropAnimation stops and clears the base key; harmless on a plain sprite', () => {
    const { sprite, calls } = fakeSprite();
    applyPropAnimation(sprite, 'spooky-candles2', OPT_IN, { reduced: false, random: () => 0 });
    stopPropAnimation(sprite);
    assert.equal(sprite._animBaseKey, undefined);
    assert.deepEqual(calls.at(-1), ['stop']);
    stopPropAnimation({}); stopPropAnimation(null);
});

test('queue and create: one spritesheet and one looping animation per enabled sheet, at that rate', () => {
    const loads = []; const created = []; const existing = new Set();
    const scene = {
        textures: { exists: (k) => existing.has(k) },
        load: { spritesheet: (k, url, cfg) => loads.push([k, url, cfg]) },
        anims: { exists: (k) => created.some((c) => c.key === k), create: (c) => created.push(c), generateFrameNumbers: (k, r) => [k, r] }
    };
    const sc = { propAnimations: { 'spooky-candles2': { fps: 2 }, ...LODGE_OFF } };
    queuePropAnimationLoads(scene, sc);
    assert.deepEqual(loads.map((l) => l[0]), ['spooky-candles__anim', 'spooky-candles2__anim']);
    assert.deepEqual(loads[1][2], { frameWidth: 46, frameHeight: 52 });
    createPropAnimations(scene, sc);
    assert.equal(created.length, 0, 'no animation before the texture exists');
    existing.add('spooky-candles__anim'); existing.add('spooky-candles2__anim');
    createPropAnimations(scene, sc); createPropAnimations(scene, sc);
    assert.equal(created.length, 2);
    assert.deepEqual(created.map((c) => [c.key, c.frameRate, c.repeat]), [['spooky-candles__anim', 4, -1], ['spooky-candles2__anim', 2, -1]]);
    assert.equal(animKey('x'), 'x__anim');
});

test('every catalogue sheet exists on disk, so no opted-in scenario can 404', () => {
    for (const [key, entry] of Object.entries(PROP_ANIMATIONS)) {
        assert.ok(existsSync(join(assets, entry.sheet)), `${key}: ${entry.sheet}`);
        assert.ok(existsSync(join(assets, `objects/${key}.png`)), `${key}: static sprite`);
    }
});

test('scenarios/test_prop_animations keeps the lodge flame sheets off (m3) and names only catalogue keys', () => {
    const erb = readFileSync(join(here, '../../scenarios/test_prop_animations/scenario.json.erb'), 'utf8');
    const m = erb.match(/"propAnimations":\s*(\{[^\n]*\}),/);
    assert.ok(m, 'propAnimations line');
    const cfg = JSON.parse(m[1]);
    for (const k of LODGE_KEYS) assert.equal(cfg[k], false, k);
    for (const k of Object.keys(cfg)) assert.ok(Object.hasOwn(PROP_ANIMATIONS, k), k);
    const enabled = enabledPropAnimations({ propAnimations: cfg }).map(([k]) => k);
    assert.deepEqual(enabled, ['spooky-candles', 'spooky-candles2']);
});
