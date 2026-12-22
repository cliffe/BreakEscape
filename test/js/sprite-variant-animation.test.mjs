// S8 review minors 1 and 2 (core/rooms.js): a spriteVariants texture beats a prop animation.
//  1. At load, the variant swap stops the animation first, so Phaser does not paint the animated
//     frame back over it.
//  2. The live variant listener treats `<base>__anim` as the base key, so an unrelated change to
//     a watched variable does not stop and restart the candle on a new random frame.
// The helpers are sliced out of rooms.js and run with stubs, because rooms.js needs Phaser.
// Run with: node test/js/sprite-variant-animation.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { foundNotePictureKey } from '../../public/break_escape/js/systems/found-note-sprite.js';

const file = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/core/rooms.js');
const src = readFileSync(file, 'utf8');
function slice(from, to) {
    const s = src.indexOf(from), e = src.indexOf(to, s + 1);
    assert.ok(s > 0 && e > s, `could not find ${from}`);
    return src.slice(s, e);
}
const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };

function build({ loaded = true } = {}) {
    const handlers = new Map();
    const log = [];
    globalThis.window = {
        gameState: { globalVariables: {} },
        gameScenario: {},
        eventDispatcher: { on: (ev, fn) => { (handlers.get(ev) || handlers.set(ev, []).get(ev)).push(fn); } },
        stopPropAnimation: (s) => { log.push('stop'); s._animBaseKey = undefined; },
        applyPropAnimation: (s, k) => { log.push('apply:' + k); s._animBaseKey = k; }
    };
    const rooms = { r: { objects: {} } };
    const loadCallbacks = [];
    const gameRef = { textures: { exists: () => loaded }, load: { image: () => {}, once: (ev, fn) => loadCallbacks.push(fn), start: () => {} } };
    const resolveObjectField = (data, field, fallback) => {
        for (const v of data[`${field}Variants`] || []) {
            const name = /globalVars\.(\w+)/.exec(v.condition)[1];
            if (window.gameState.globalVariables[name]) return v.value;
        }
        return data[field] ?? fallback;
    };
    const code = slice('function applyLoadTimeVariantTexture', 'function registerSpriteVariantListeners')
        + slice('function registerSpriteVariantListeners', '// ===== END: ITEM POOL MANAGEMENT');
    const fns = new Function('rooms', 'gameRef', 'resolveObjectField', 'notePicture',
        `${code}; return { applyLoadTimeVariantTexture, registerSpriteVariantListeners };`)(rooms, gameRef, resolveObjectField,
        (key, data) => foundNotePictureKey(key, data, window.gameScenario));
    const fire = (name, value) => {
        window.gameState.globalVariables[name] = value;
        for (const fn of handlers.get(`global_variable_changed:${name}`) || []) fn({ name, value });
    };
    return { ...fns, rooms, log, fire, loadCallbacks };
}

// An animated candle: texture is `<base>__anim` and _animBaseKey is the base, as applyPropAnimation leaves it.
const candle = (log) => ({
    objectId: 'c1', variantBaseKey: 'spooky-candles', _animBaseKey: 'spooky-candles', texture: { key: 'spooky-candles__anim' },
    setTexture(k) { log.push('tex:' + k); this.texture.key = k; }
});

test('load time: the animation is stopped before the variant texture is set', () => {
    const { applyLoadTimeVariantTexture, log } = build();
    const s = candle(log);
    applyLoadTimeVariantTexture(s, 'spooky-candles-out');
    assert.deepEqual(log, ['stop', 'tex:spooky-candles-out']);
    assert.equal(s._animBaseKey, undefined);
    assert.equal(s.texture.key, 'spooky-candles-out');
});

test('load time: a variant texture that was still loading also stops the animation first (callback path)', () => {
    const { log } = build({ loaded: false });
    // the source wires applyLoadTimeVariantTexture into the load-complete callback on the async path
    // (both creation paths: the Tiled match and the random-position one)
    assert.equal(src.split("gameRef.load.once('complete', () => applyLoadTimeVariantTexture(sprite, resolvedKey))").length - 1, 2);
    assert.equal(src.split('sprite.setTexture(resolvedKey)').length - 1, 1, 'the only setTexture(resolvedKey) is inside the helper');
    assert.deepEqual(log, []);
});

test('load time: a sprite with no animation and no stopPropAnimation hook still gets its texture', () => {
    const { applyLoadTimeVariantTexture, log } = build();
    delete window.stopPropAnimation;
    const s = { texture: { key: 'a' }, setTexture(k) { log.push('tex:' + k); } };
    applyLoadTimeVariantTexture(s, 'b');
    assert.deepEqual(log, ['tex:b']);
});

test('live: an unrelated change keeps an animated candle playing (base key counts as current)', () => {
    const { registerSpriteVariantListeners, rooms, log, fire } = build();
    const s = candle(log);
    rooms.r.objects.c1 = s;
    const obj = { sprite: 'spooky-candles', spriteVariants: [{ condition: 'globalVars.lit_up', value: 'spooky-candles-out' }] };
    quiet(() => registerSpriteVariantListeners(s, obj, 'r'));
    quiet(() => fire('lit_up', false));        // watched variable changed, no variant holds: key stays the base
    assert.deepEqual(log, [], 'no stop, no restart, no texture change');
    assert.equal(s._animBaseKey, 'spooky-candles');
    assert.equal(s.texture.key, 'spooky-candles__anim');
});

test('live: a real variant swap still stops the animation, and swapping back restarts it', () => {
    const { registerSpriteVariantListeners, rooms, log, fire } = build();
    const s = candle(log);
    rooms.r.objects.c1 = s;
    const obj = { sprite: 'spooky-candles', spriteVariants: [{ condition: 'globalVars.lit_up', value: 'spooky-candles-out' }] };
    quiet(() => registerSpriteVariantListeners(s, obj, 'r'));
    quiet(() => fire('lit_up', true));
    assert.deepEqual(log, ['stop', 'tex:spooky-candles-out']);
    log.length = 0;
    quiet(() => fire('lit_up', false));
    assert.deepEqual(log, ['stop', 'tex:spooky-candles', 'apply:spooky-candles']);
});

test('live: an object with no animation still returns early when its texture is already the key', () => {
    const { registerSpriteVariantListeners, rooms, log, fire } = build();
    const s = { objectId: 'p1', variantBaseKey: 'pc', texture: { key: 'pc' }, setTexture(k) { log.push('tex:' + k); } };
    rooms.r.objects.p1 = s;
    const obj = { sprite: 'pc', spriteVariants: [{ condition: 'globalVars.v', value: 'pc_on' }] };
    quiet(() => registerSpriteVariantListeners(s, obj, 'r'));
    quiet(() => fire('v', false));
    assert.deepEqual(log, []);
});
