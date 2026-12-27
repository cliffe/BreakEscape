// The Cthulhu fight's post lamps (systems/post-lamps.js): opt-in through cthulhuFight.postLamps; lit and unlit differ in
// shape and brightness as well as colour; whole pixels; drawn on the post's top edge, above its depth; shown only in
// the fight's room with a live post sprite; right from the first frame (a reload) and when a lamp global changes.
// Run: node test/js/post-lamps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAMP, lampPixels, lampOrigin, createPostLamps } from '../../public/break_escape/js/systems/post-lamps.js';
import { resolveFightConfig } from '../../public/break_escape/js/systems/cthulhu-fight.js';

const lum = (c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11;

test('config: postLamps is opt-in; strings and objects accepted, unknown posts and bad entries dropped', () => {
    assert.deepEqual(resolveFightConfig({ room: 'r' }).postLamps, {});
    const c = resolveFightConfig({ room: 'r', postLamps: { sonar: 'post_sonar', wheel: { object: 'ship_wheel', dx: 3.4, dy: 'x' }, bogus: 'a', radio: {}, engine: 5 } });
    assert.deepEqual(c.postLamps, { sonar: { object: 'post_sonar', dx: 0, dy: 0 }, wheel: { object: 'ship_wheel', dx: 3, dy: 0 } });
});

test('lit and unlit: same footprint, rays only when lit, lit glass much brighter, whole pixels', () => {
    const lit = lampPixels(true), dark = lampPixels(false);
    for (const [x, y] of [...lit, ...dark]) { assert.ok(Number.isInteger(x) && Number.isInteger(y)); }
    assert.ok(lit.length > dark.length, 'the rays: a different shape');
    const glass = (px, ch) => px.filter(([, , c]) => c === LAMP.colours[ch]);
    assert.ok(glass(lit, 'G').length > 0 && glass(dark, 'G').length === 0);
    assert.ok(lum(LAMP.colours.G) > lum(LAMP.colours.D) * 3);
    const darkMax = Math.max(...dark.map(([, , c]) => lum(c)));
    assert.ok(darkMax < 120, 'nothing bright on an unlit lamp');
    assert.equal(new Set(LAMP.lit.map((r) => r.length)).size, 1);
    assert.equal(LAMP.lit.length, LAMP.dark.length);
});

test('origin: centred on the post top, base overlapping it, dx/dy move it, whole pixels', () => {
    const o = lampOrigin({ x: 100, y: 50, width: 29, height: 58 });
    assert.deepEqual(o, { x: Math.round(100 + 14.5 - 4.5), y: 50 - LAMP.lit.length + LAMP.overlap });
    assert.deepEqual(lampOrigin({ x: 100, y: 50, width: 29, height: 58 }, 2, -3), { x: o.x + 2, y: o.y - 3 });
});

function rig({ globals = {}, room = 'run_deck', postLamps = { sonar: 'post_sonar', engine: 'post_engine' } } = {}) {
    const made = [];
    const scene = { add: { graphics: () => {
        const g = { px: 0, x: 0, y: 0, depth: 0, visible: true, destroyed: false,
            clear() { this.px = 0; return this; }, fillStyle() { return this; }, fillRect() { this.px += 1; return this; },
            setPosition(x, y) { this.x = x; this.y = y; return this; }, setDepth(d) { this.depth = d; return this; },
            setVisible(v) { this.visible = v; return this; }, destroy() { this.destroyed = true; } };
        made.push(g);
        return g;
    } } };
    const sprites = {
        post_sonar: { active: true, visible: true, depth: 300, getBounds: () => ({ x: 64, y: 40, width: 36, height: 57 }) },
        post_engine: { active: true, visible: true, depth: 320, getBounds: () => ({ x: 200, y: 60, width: 28, height: 56 }) }
    };
    const g = { ...globals };
    let here = room;
    const cfg = resolveFightConfig({ room: 'run_deck', postLamps });
    const lamps = createPostLamps(scene, cfg, { room: () => here, sprite: (id) => sprites[id] ?? null, readGlobal: (n) => g[n] });
    return { lamps, made, sprites, g, go: (r) => { here = r; } };
}

test('first frame (a reload): each lamp drawn lit or unlit from its global, on its post, above its depth', () => {
    const r = rig({ globals: { v_lamp_sonar: 'green', v_lamp_engine: '' } });
    r.lamps.tick();
    assert.deepEqual(r.lamps.lamps(), [{ post: 'sonar', lit: true, shown: true }, { post: 'engine', lit: false, shown: true }]);
    assert.equal(r.made.length, 2);
    assert.equal(r.made[0].px, lampPixels(true).length);
    assert.equal(r.made[1].px, lampPixels(false).length);
    assert.ok(r.made[0].depth > 300 && r.made[0].depth < 301);
    assert.ok(r.made[1].depth > 320 && r.made[1].depth < 321);
    assert.deepEqual({ x: r.made[0].x, y: r.made[0].y }, lampOrigin({ x: 64, y: 40, width: 36, height: 57 }));
});

test('a global turning green relights the lamp; no redraw while nothing changes', () => {
    const r = rig();
    r.lamps.tick();
    assert.equal(r.lamps.lamps()[0].lit, false);
    const before = r.made[0].px;
    r.lamps.tick();
    assert.equal(r.made[0].px, before);
    r.g.v_lamp_sonar = 'green';
    r.lamps.tick();
    assert.equal(r.lamps.lamps()[0].lit, true);
    assert.equal(r.made[0].px, lampPixels(true).length);
    assert.equal(r.made.length, 2, 'the same graphics reused');
});

test('hidden out of the room and when the post sprite is gone; destroyed with the scene', () => {
    const r = rig();
    r.lamps.tick();
    r.go('open_deck');
    r.lamps.tick();
    assert.ok(r.made.every((g) => g.visible === false));
    r.go('run_deck');
    r.lamps.tick();
    assert.ok(r.made.every((g) => g.visible === true));
    r.sprites.post_engine.active = false;
    r.lamps.tick();
    assert.equal(r.made[1].visible, false);
    r.lamps.destroy();
    assert.ok(r.made.every((g) => g.destroyed));
});

test('no postLamps: nothing made', () => {
    const r = rig({ postLamps: null });
    r.lamps.tick();
    assert.equal(r.made.length, 0);
});
