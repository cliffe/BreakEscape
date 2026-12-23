// A container's header picture is always a real picture or none (container-pictures 1222).
// containerImageChain lists the pictures to try: the world picture, the tray's, the sprite or
// type through the KEY_TO_FILE renames, then the type's numbered file; onContainerImageError
// walks it and drops the picture at the end. core/rooms.js loadedPictureKey gives an object
// placed at random a loaded picture instead of Phaser's missing-texture box.
// Run with: node test/js/container-header-picture.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const objects = join(js, '../assets/objects');
const { containerImageChain, containerImageUrl, onContainerImageError, objectFileFor, SHARE_ICON } =
    await import(join(js, 'minigames/container/container-item-image.js'));

const url = (f) => `/break_escape/assets/objects/${f}.png`;
const fileOf = (u) => join(objects, u.replace('/break_escape/assets/objects/', ''));
// inventory.js inventoryImageKey without the found-note swap: sprite, else type
const imageKey = (d) => (typeof d?.sprite === 'string' && d.sprite) ? d.sprite : d?.type;

// A fake <img>: error listeners, src, remove()
function fakeImg(src) {
    const img = { src, removed: false, listeners: [] };
    img.addEventListener = (ev, fn) => { if (ev === 'error') img.listeners.push(fn); };
    img.remove = () => { img.removed = true; };
    img.fail = () => img.listeners.forEach(fn => fn());
    return img;
}
// Walk a chain as the browser would: fail every picture whose file is missing
function shownPicture(chain) {
    const img = fakeImg(chain[0]);
    onContainerImageError(img, chain);
    for (let i = 0; i < chain.length + 1 && !img.removed && !existsSync(fileOf(img.src)); i++) img.fail();
    return img.removed ? null : img.src;
}

test('a world container keeps its tapped picture first (normal container unchanged)', () => {
    const sprite = { texture: { key: 'briefcase11' }, scenarioData: { type: 'briefcase' } };
    assert.equal(containerImageUrl(sprite, imageKey), url('briefcase11'));
    assert.equal(shownPicture(containerImageChain(sprite, imageKey)), url('briefcase11'));
    const pc = { texture: { key: 'pc' }, scenarioData: { type: 'pc' } };
    assert.equal(containerImageUrl(pc, imageKey), url('pc1'));
    const safe = { texture: { key: 'safe2' }, scenarioData: { type: 'safe' } };
    assert.deepEqual(containerImageChain(safe, imageKey), [url('safe2'), url('safe1')]);
});

test('Phaser missing-texture box: the header skips __MISSING and lands on the numbered file', () => {
    // m01 conference bin placed at random: texture "bin" never loaded, so the sprite wears __MISSING
    const bin = { texture: { key: '__MISSING' }, scenarioData: { type: 'bin' } };
    const chain = containerImageChain(bin, imageKey);
    assert.deepEqual(chain, [url('bin'), url('bin1')]);
    assert.ok(!chain.some(u => u.includes('__MISSING')));
    assert.equal(shownPicture(chain), url('bin1'));
    const brief = { texture: { key: '__DEFAULT' }, scenarioData: { type: 'briefcase' } };
    assert.equal(shownPicture(containerImageChain(brief, imageKey)), url('briefcase1'));
});

test('a world key with no file of its own falls back to the type and its numbered file', () => {
    // Before: key "briefcase" asked for briefcase.png only and showed a broken image
    const chain = containerImageChain({ texture: { key: 'briefcase' }, scenarioData: { type: 'briefcase' } }, imageKey);
    assert.equal(chain[0], url('briefcase'));
    assert.equal(shownPicture(chain), url('briefcase1'));
    const copier = { texture: { key: 'photocopier' }, scenarioData: { type: 'photocopier' } };
    assert.equal(shownPicture(containerImageChain(copier, imageKey)), url('photocopier1'));
    const cab = { texture: { key: 'medical_cabinet' }, scenarioData: { type: 'medical_cabinet' } };
    assert.equal(shownPicture(containerImageChain(cab, imageKey)), url('medical_cabinet1'));
});

test('a sprite that names no file falls back to the type rule', () => {
    const item = { texture: { key: 'no_such_picture' }, scenarioData: { type: 'briefcase', sprite: 'no_such_picture' } };
    assert.equal(shownPicture(containerImageChain(item, imageKey)), url('briefcase1'));
});

test('a tray container shows the tray picture first (unchanged), then the renamed type', () => {
    const tray = fakeImg(url('bag1'));
    tray.getAttribute = (a) => (a === 'src' ? url('bag1') : null);
    tray.scenarioData = { type: 'bag' };
    assert.equal(containerImageUrl(tray, imageKey), url('bag1'));
    // A tray picture asked for by the raw key ("suitcase.png", no such file): suitcase-1.png next
    const suit = fakeImg(url('suitcase'));
    suit.getAttribute = (a) => (a === 'src' ? url('suitcase') : null);
    suit.scenarioData = { type: 'suitcase' };
    const chain = containerImageChain(suit, imageKey);
    assert.deepEqual(chain.slice(0, 2), [url('suitcase'), url('suitcase-1')]);
    assert.equal(shownPicture(chain), url('suitcase-1'));
});

test('a network share keeps its folder icon (unchanged)', () => {
    assert.deepEqual(containerImageChain({ scenarioData: { type: 'network_share' } }, imageKey), [SHARE_ICON]);
    assert.equal(containerImageUrl({ scenarioData: { type: 'folder', iconImage: '/x.png' } }, imageKey), '/x.png');
});

test('nothing to show: an empty chain, and a failing last picture is removed', () => {
    assert.deepEqual(containerImageChain({}, imageKey), []);
    assert.equal(containerImageUrl({}, imageKey), null);
    const chain = containerImageChain({ texture: { key: '__MISSING' }, scenarioData: { type: 'no_such_type' } }, imageKey);
    assert.equal(shownPicture(chain), null);
    onContainerImageError(null, chain);   // no img: no throw
});

test('objectFileFor applies the KEY_TO_FILE renames only', () => {
    assert.equal(objectFileFor('safe'), 'safe1');
    assert.equal(objectFileFor('suitcase'), 'suitcase-1');
    assert.equal(objectFileFor('briefcase3'), 'briefcase3');
});

test('container-minigame binds the header fallback once the UI is built, header only', () => {
    const src = readFileSync(join(js, 'minigames/container/container-minigame.js'), 'utf8');
    assert.match(src, /this\.createStandardUI\(\);\n\s*\}\n\s*this\.bindHeaderImage\(\);/);
    assert.match(src, /onContainerImageError\(img, containerImageChain\(this\.containerItem, inventoryImageKey\)\)/);
    assert.match(src, /\.container-image-section img\.container-image/);
});

// core/rooms.js: the texture an object placed at random is drawn with
globalThis.window = globalThis;
globalThis.Phaser = { AUTO: 0, Scale: { NONE: 0, CENTER_BOTH: 0, FIT: 0 }, BlendModes: { ADD: 1, MULTIPLY: 2 }, Scenes: { Events: { UPDATE: 'update' } },
    Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)), Vector2: class {} } };
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const realLog = console.log;
console.log = () => {}; console.warn = () => {};
const { pictureFallback } = await import(join(js, 'core/rooms.js'));
console.log = realLog;
const { loadedPictureKey } = pictureFallback;

test('rooms: a loaded key is never replaced (objects that show properly keep their picture)', () => {
    const loaded = new Set(['bin', 'bin1', 'suitcase', 'briefcase11']);
    const exists = (k) => loaded.has(k);
    assert.equal(loadedPictureKey('bin', 'bin', exists), 'bin');
    assert.equal(loadedPictureKey('suitcase', 'suitcase', exists), 'suitcase');
    assert.equal(loadedPictureKey('briefcase11', 'briefcase', exists), 'briefcase11');
});

test('rooms: an unloaded key falls back to the type, then its numbered picture', () => {
    const loaded = new Set(['bin1', 'briefcase1', 'photocopier1', 'medical_cabinet1', 'safe']);
    const exists = (k) => loaded.has(k);
    assert.equal(loadedPictureKey('bin', 'bin', exists), 'bin1');
    assert.equal(loadedPictureKey('briefcase', 'briefcase', exists), 'briefcase1');
    assert.equal(loadedPictureKey('photocopier', 'photocopier', exists), 'photocopier1');
    assert.equal(loadedPictureKey('medical_cabinet', 'medical_cabinet', exists), 'medical_cabinet1');
    assert.equal(loadedPictureKey('no_such_sprite', 'safe', exists), 'safe');
});

test('rooms: nothing loaded or no texture manager leaves the key as it was', () => {
    assert.equal(loadedPictureKey('thing', 'thing', () => false), 'thing');
    assert.equal(loadedPictureKey('thing', 'thing', undefined), 'thing');
    assert.equal(loadedPictureKey('thing', undefined, () => false), 'thing');
});

test('rooms: createSpriteAtRandomPosition draws with the loaded picture key', () => {
    const src = readFileSync(join(js, 'core/rooms.js'), 'utf8');
    assert.match(src, /const baseKey = loadedPictureKey\(namedKey, scenarioObj\.type, k => !!gameRef\?\.textures\?\.exists\?\.\(k\)\);/);
    assert.match(src, /if \(baseKey !== namedKey\) sprite\.variantBaseKey = baseKey;/);
});
