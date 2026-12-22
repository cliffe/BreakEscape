// What the player's atmosphere level gates in code that already existed: the scenario colour grade and prop flame
// animations (GATED_EXISTING), plus setGradeMatrix, which updates one ColorMatrix in place.
// Run with: node test/js/atmosphere-gates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPropAnimation } from '../../public/break_escape/js/systems/prop-animations.js';
import { readGradeConfig, setGradeMatrix, applyColorGrade } from '../../public/break_escape/js/systems/color-grade.js';

const OPT_IN = { propAnimations: {} };
const GRADE = { colorGrade: { saturation: -0.4, contrast: 0.08 } };

function fakeSprite() {
    const calls = [];
    const scene = { textures: { exists: (k) => k.endsWith('__anim') }, anims: { exists: () => true } };
    const sprite = {
        scene, texture: { key: 'spooky-candles' },
        setTexture(k, f) { calls.push(['setTexture', k, f]); },
        anims: { play(c) { calls.push(['play', c]); }, stop() { calls.push(['stop']); } },
    };
    return { sprite, calls };
}

function fakeScene() {
    const added = []; const removed = [];
    const postFX = {
        addColorMatrix() { const fx = { sets: 0, set(m) { fx.sets++; fx.matrix = m; } }; added.push(fx); return fx; },
        remove(fx) { removed.push(fx); },
    };
    return { scene: { sys: { game: { renderer: { type: 2 } } }, cameras: { main: { postFX } } }, added, removed };
}

test.afterEach(() => { delete globalThis.window; });

test('flames: allowed (or no atmosphere facade) plays; off or reduced leaves the sprite on the sheet at frame 0', () => {
    const a = fakeSprite();
    applyPropAnimation(a.sprite, 'spooky-candles', OPT_IN, { random: () => 0 });
    assert.equal(a.calls[1]?.[0], 'play', 'no window at all: unchanged behaviour');
    globalThis.window = { atmosphere: { flamesAllowed: () => true } };
    const b = fakeSprite();
    applyPropAnimation(b.sprite, 'spooky-candles', OPT_IN, { random: () => 0 });
    assert.equal(b.calls[1]?.[0], 'play');
    globalThis.window = { atmosphere: { flamesAllowed: () => false } };
    const c = fakeSprite();
    assert.equal(applyPropAnimation(c.sprite, 'spooky-candles', OPT_IN, { random: () => 0 }), true);
    assert.deepEqual(c.calls, [['setTexture', 'spooky-candles__anim', 0]]);
    assert.equal(c.sprite._animBaseKey, 'spooky-candles', 'kept, so switching the level back up can resume it');
});

test('grade: a level that disallows it removes the scenario grade; allowed keeps it', () => {
    const none = { search: '' }; const store = { getItem: () => null };
    assert.deepEqual(readGradeConfig(GRADE, none, store), { saturation: -0.4, contrast: 0.08 });
    globalThis.window = { atmosphere: { gradeAllowed: () => false } };
    assert.equal(readGradeConfig(GRADE, none, store), null);
    globalThis.window = { atmosphere: { gradeAllowed: () => true } };
    assert.deepEqual(readGradeConfig(GRADE, none, store), { saturation: -0.4, contrast: 0.08 });
});

test('setGradeMatrix adds one postFX and updates it in place on every later call', () => {
    const { scene, added, removed } = fakeScene();
    // start from a clean state: applyColorGrade(null) clears any earlier module-level effect
    applyColorGrade(scene, null);
    assert.ok(setGradeMatrix({ saturation: -0.3 }, scene));
    for (let i = 0; i < 20; i++) setGradeMatrix({ saturation: -0.3 + i * 0.01 }, scene);
    assert.equal(added.length, 1, 'no new postFX per call');
    assert.equal(added[0].sets, 21);
    assert.equal(removed.length, 0);
    assert.equal(setGradeMatrix(null, scene), null);
    assert.equal(removed.length, 1);
    assert.equal(setGradeMatrix(null, scene), null);
    assert.equal(removed.length, 1, 'removed once');
});
