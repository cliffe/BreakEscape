// Vignette (systems/atmosphere/vignette.js): bands and clamps, one shared camera-fixed sprite for every visible room,
// strength following the player's room, depth under the overlay markers, clean destroy.
// Run with: node test/js/atmosphere-vignette.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRegistry, TICK_MS } from '../../public/break_escape/js/systems/atmosphere/registry.js';
import {
    vignetteEffect, bandAt, smoothAlphaAt, styleOf, strengthOf, colorOf, easeStrength, textureSize, sharedVignette,
    DEFAULT_STRENGTH, DEFAULT_COLOR, VIGNETTE_DEPTH, PIXEL,
} from '../../public/break_escape/js/systems/atmosphere/vignette.js';
import { LIGHT_DEPTH } from '../../public/break_escape/js/utils/constants.js';

function world({ scenario, current = 'a', lighting = true }) {
    const log = { images: [], textures: new Set(), paints: [], fillRects: 0 };
    const scene = {
        textures: {
            exists: (k) => log.textures.has(k), remove: (k) => log.textures.delete(k),
            createCanvas: (k, w, h) => {
                log.textures.add(k);
                const g = {
                    fillRect() { log.fillRects++; }, set fillStyle(v) {},
                    createImageData: (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }),
                    putImageData: (img) => log.paints.push(img),
                };
                return { getContext: () => g, refresh() {}, setFilter() {} };
            },
        },
        add: {
            image: (x, y) => {
                const img = {
                    x, y, alpha: 1, visible: true, destroyed: false, tint: null, scale: 1, scrollFactor: 1, depth: 0,
                    setOrigin() { return this; }, setScrollFactor(v) { this.scrollFactor = v; return this; }, setScale(s) { this.scale = s; return this; },
                    setDepth(d) { this.depth = d; return this; }, setAlpha(a) { this.alpha = a; return this; }, setVisible(v) { this.visible = v; return this; },
                    setTint(t) { this.tint = t; return this; }, setPosition(px, py) { this.x = px; this.y = py; return this; }, destroy() { this.destroyed = true; },
                };
                log.images.push(img);
                return img;
            },
        },
        cameras: { main: { width: 640, height: 480, zoom: 1 } },
    };
    const rooms = {};
    for (const id of ['a', 'b', 'c']) rooms[id] = { map: { widthInPixels: 100, heightInPixels: 100 }, position: { x: 0, y: 0 } };
    const w = { current };
    globalThis.window = { currentPlayerRoom: current, lightingSystem: lighting ? {} : null };
    const reg = createRegistry({
        governor: { warmupFrames: 0 },
        deps: {
            getScenario: () => scenario, getScene: () => scene, getRooms: () => rooms, getView: () => ({ x: 0, y: 0, right: 100, bottom: 100 }),
            getCurrentRoom: () => w.current, isDormant: () => false, joinMates: () => [], dispatcher: () => ({ on() {}, off() {} }),
            reducedMotion: () => false, now: () => 1e6,
        },
    });
    reg.registerEffect('vignette', vignetteEffect);
    return { reg, log, w, scene };
}
const tick = (reg, n = 1) => { for (let i = 0; i < n; i++) reg.update(1000, 250); };
const goto = (w, room) => { w.current = room; globalThis.window.currentPlayerRoom = room; };

test('strengthOf clamps to 0..0.6 and defaults; colorOf takes #rrggbb only', () => {
    assert.equal(strengthOf({}), DEFAULT_STRENGTH);
    assert.equal(strengthOf({ strength: 5 }), 0.6);
    assert.equal(strengthOf({ strength: -1 }), 0);
    assert.equal(strengthOf({ strength: 'x' }), DEFAULT_STRENGTH);
    assert.equal(colorOf({ color: '#05080c' }), 0x05080c);
    assert.equal(colorOf({ color: 'red' }), DEFAULT_COLOR);
    assert.equal(colorOf(null), DEFAULT_COLOR);
});

test('bandAt: clear centre, darkest corners, four steps only, and a checkerboard at the edges', () => {
    const w = 320, h = 240;
    assert.equal(bandAt(160, 120, w, h), 0);
    assert.equal(bandAt(0, 0, w, h), 3);
    const seen = new Set();
    for (let x = 0; x < w; x += 3) for (let y = 0; y < h; y += 3) seen.add(bandAt(x, y, w, h));
    assert.deepEqual([...seen].sort(), [0, 1, 2, 3]);
    // somewhere on an edge two neighbours differ (dither), and the difference is one step
    let mixed = false;
    for (let x = 0; x < w && !mixed; x++) if (bandAt(x, 60, w, h) !== bandAt(x + 1, 60, w, h)) mixed = Math.abs(bandAt(x, 60, w, h) - bandAt(x + 1, 60, w, h)) === 1;
    assert.ok(mixed);
});

test('textureSize is half the view, rounded up; easeStrength moves toward the target and lands on it', () => {
    assert.deepEqual(textureSize(640, 480), { w: 320, h: 240 });
    assert.deepEqual(textureSize(641, 481), { w: 321, h: 241 });
    assert.equal(PIXEL, 2);
    let v = 0;
    for (let i = 0; i < 40; i++) v = easeStrength(v, 0.35, 33);
    assert.equal(v, 0.35);
    assert.equal(easeStrength(0.3, 0, 1000), 0);
});

test('three visible rooms share ONE sprite, camera-fixed at an integer scale, under the overlay markers and over the light map', () => {
    const sc = { atmosphere: { vignette: { strength: 0.4 } } };
    const { reg, log } = world({ scenario: sc });
    reg.setLevel('full');
    // make the three rooms visible by widening the view
    tick(reg, 3);
    assert.equal(log.images.length, 1);
    assert.equal(reg.roomsOf('vignette').length, 3, 'one instance per visible room, one sprite between them');
    const img = log.images[0];
    assert.equal(img.scrollFactor, 0);
    assert.equal(img.scale, 2);
    assert.equal(img.depth, VIGNETTE_DEPTH);
    assert.ok(img.depth > LIGHT_DEPTH + 2 && img.depth < LIGHT_DEPTH + 3);
    assert.equal(img.x, 320); assert.equal(img.y, 240);
    assert.ok(Math.abs(img.alpha - 0.4) < 1e-9);
    assert.equal(img.tint, DEFAULT_COLOR);
});

test('strength follows the player room, and a room with the vignette off fades it to hidden', () => {
    const sc = { atmosphere: { vignette: { strength: 0.3 } }, rooms: { a: {}, b: { lighting: { atmosphere: { vignette: { strength: 0.5, color: '#101010' } } } }, c: { lighting: { atmosphere: { vignette: false } } } } };
    const { reg, log, w } = world({ scenario: sc });
    tick(reg, 4);
    const img = log.images[0];
    assert.ok(Math.abs(img.alpha - 0.3) < 1e-9);
    goto(w, 'b'); tick(reg, 4);
    assert.ok(Math.abs(img.alpha - 0.5) < 1e-9);
    assert.equal(img.tint, 0x101010);
    goto(w, 'c'); tick(reg, 4);
    assert.equal(img.alpha, 0);
    assert.equal(img.visible, false);
    assert.equal(log.images.length, 1, 'one sprite the whole time');
});

test('the sprite and its texture are destroyed with the last instance, and only then', () => {
    const sc = { atmosphere: { vignette: true } };
    const { reg, log } = world({ scenario: sc });
    tick(reg, 2);
    assert.ok(sharedVignette());
    assert.ok(log.textures.has('atmo_vignette'));
    reg.setLevel('off');
    assert.equal(reg.activeCount(), 0);
    assert.equal(sharedVignette(), null);
    assert.equal(log.textures.size, 0);
    assert.ok(log.images.every(i => i.destroyed));
});

test('with no lighting system the vignette is not drawn at all (markers would sit under it)', () => {
    const { reg, log } = world({ scenario: { atmosphere: { vignette: true } }, lighting: false });
    tick(reg, 3);
    assert.equal(log.images.length, 0);
    assert.equal(log.textures.size, 0);
    assert.equal(sharedVignette(), null);
    reg.setLevel('off');   // destroying an instance that built nothing is harmless
});

test('the texture is painted through one ImageData with the band alphas, no fillRect per pixel', () => {
    const { reg, log } = world({ scenario: { atmosphere: { vignette: true } } });
    tick(reg, 2);
    assert.equal(log.paints.length, 1);
    assert.equal(log.fillRects, 0);
    const p = log.paints[0];
    assert.equal(p.width, 320);
    const at = (x, y) => p.data[(y * p.width + x) * 4 + 3];
    assert.equal(at(160, 120), 0);
    assert.equal(at(0, 0), 255);
    assert.equal(p.data[0], 255);
});

test('a resize repaints at most once per 150 ms and always ends on the final size', () => {
    const { reg, log, scene } = world({ scenario: { atmosphere: { vignette: true } } });
    tick(reg, 2);
    const base = log.paints.length;
    const cam = scene.cameras.main;
    for (let i = 0; i < 6; i++) { cam.width = 700 + i * 10; reg.update(1000, 50); }   // 300 ms of dragging
    const during = log.paints.length - base;
    assert.ok(during >= 1 && during <= 3, `${during} repaints in 300 ms`);
    reg.update(1000, 50); reg.update(1000, 50); reg.update(1000, 50); reg.update(1000, 50);
    assert.equal(log.paints[log.paints.length - 1].width, Math.ceil(cam.width / 2));
    const settled = log.paints.length;
    reg.update(1000, 250); reg.update(1000, 250);
    assert.equal(log.paints.length, settled, 'no repaint once the size is steady');
});

test('reduced keeps the vignette (it is cheap); the player can switch it off alone', () => {
    const sc = { atmosphere: { vignette: true } };
    const { reg, log } = world({ scenario: sc });
    reg.setLevel('reduced');
    tick(reg, 2);
    assert.equal(reg.roomsOf('vignette').length > 0, true);
    reg.setOff(['vignette']);
    assert.equal(reg.roomsOf('vignette').length, 0);
    assert.ok(log.images.every(i => i.destroyed));
    assert.equal(TICK_MS > 0, true);
});

test('style smooth: one continuous ramp (many alpha levels, no checkerboard), repainted when the room style changes', () => {
    assert.equal(styleOf({ style: 'smooth' }), 'smooth');
    assert.equal(styleOf({ style: 'odd' }), 'dither');
    assert.equal(smoothAlphaAt(160, 120, 320, 240), 0);
    assert.ok(smoothAlphaAt(0, 0, 320, 240) > 0.99);
    const scenario = { atmosphere: { vignette: true }, rooms: { b: { lighting: { atmosphere: { vignette: { style: 'smooth' } } } } } };
    const { reg, log, w } = world({ scenario });
    tick(reg, 2);
    const levels = (img) => new Set(Array.from({ length: img.width * img.height }, (_, i) => img.data[i * 4 + 3])).size;
    assert.equal(levels(log.paints[0]), 4);   // dither: four alpha values only
    goto(w, 'b');
    tick(reg, 2);
    assert.equal(log.paints.length, 2);
    const p = log.paints[1];
    assert.ok(levels(p) > 40);
    // Neighbouring pixels on one row never differ by a dither jump
    const row = 60;
    let worst = 0;
    for (let x = 1; x < p.width; x++) worst = Math.max(worst, Math.abs(p.data[(row * p.width + x) * 4 + 3] - p.data[(row * p.width + x - 1) * 4 + 3]));
    assert.ok(worst < 12, `step ${worst}`);
    tick(reg, 2);
    assert.equal(log.paints.length, 2);   // no repaint while the style holds
});
