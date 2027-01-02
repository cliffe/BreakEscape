// index.js brings the attack map in: window.atmosphere.update paints an overlay on a threat_map1 picture. Its own
// file, and it must not import attack-map.js, or the module would register itself whatever index.js does.
// Run with: node test/js/atmosphere-attack-map-index.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

test('window.atmosphere.update puts a painted overlay on the map', async () => {
    const images = [];
    let painted = 0;
    const chain = () => {
        const img = { visible: true };
        for (const m of ['setOrigin', 'setPosition', 'setScale', 'setDepth', 'setAlpha', 'setFlip', 'setRotation', 'setTint', 'clearTint']) img[m] = () => img;
        img.setVisible = (v) => { img.visible = v; return img; };
        images.push(img);
        return img;
    };
    const scene = {
        sys: {}, cameras: {}, events: { once() {} }, add: { image: chain },
        textures: { exists: () => false, remove() {}, createCanvas: () => ({ getContext: () => ({ clearRect() {}, fillRect() { painted++; } }), refresh() {} }) },
    };
    const map = { texture: { key: 'threat_map1' }, x: 0, y: 0, originX: 0, originY: 0, depth: 1 };
    globalThis.window = Object.assign(new EventTarget(), { location: { search: '' }, game: scene, gameScenario: {}, rooms: { a: { objects: { map } } } });
    globalThis.localStorage = { getItem: () => null, setItem() {} };
    globalThis.document = { documentElement: { dataset: {} } };
    await import('../../public/break_escape/js/systems/atmosphere/index.js');
    for (let i = 0; i < 100; i++) window.atmosphere.update(i * 50, 50, ['a']);
    assert.equal(images.length, 1);
    assert.equal(images[0].visible, true);
    assert.ok(painted > 0);
});
