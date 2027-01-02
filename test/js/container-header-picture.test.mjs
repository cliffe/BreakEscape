// A container's header picture is always a real picture or none (container-pictures 1222).
// containerImageChain lists the pictures to try: the world picture, the tray's, the sprite or
// type through the KEY_TO_FILE renames, then the type's numbered file; onContainerImageError
// walks it and drops the picture at the end.
// Run with: node test/js/container-header-picture.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const objects = join(js, '../assets/objects');
const { containerImageChain, containerImageUrl, onContainerImageError, objectFileFor, SHARE_ICON, objectIconChain, onIconError, desktopNames, NOT_PRELOADED, DOCUMENT_ICON } =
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

// ---- the texture's own file (art held outside assets/objects) ------------------------------------------------------

const held = '/break_escape/assets/art_holding/x/zz_box.png';
const sprite = (src, over = {}) => ({
    texture: { key: 'zz_box', frameTotal: 1, source: [{ image: src === undefined ? {} : { src } }], ...over },
    frame: { name: '__BASE' },
    scenarioData: { type: 'briefcase' }
});
const usual = [url('zz_box'), url('briefcase'), url('briefcase1')];

test('a picture loaded from a file is tried at its own address first, then the chain', () => {
    assert.deepEqual(containerImageChain(sprite(held), imageKey), [held, ...usual]);
});

test('a revoked blob: address gives way to the file address recorded at load', () => {
    globalThis.window = { textureFileUrls: new Map([['zz_box', held]]) };
    try {
        assert.deepEqual(containerImageChain(sprite('blob:http://x/1'), imageKey), [held, ...usual]);
        window.textureFileUrls.clear();
        assert.deepEqual(containerImageChain(sprite('blob:http://x/1'), imageKey), usual);
    } finally { delete globalThis.window; }
});

test('no texture, canvas, atlas frame or data: address: the chain as before', () => {
    assert.deepEqual(containerImageChain({ scenarioData: { type: 'briefcase' } }, imageKey), [url('briefcase'), url('briefcase1')]);
    assert.deepEqual(containerImageChain(sprite(undefined), imageKey), usual, 'canvas: no src');
    assert.deepEqual(containerImageChain(sprite(held, { source: [] }), imageKey), usual, 'no source');
    assert.deepEqual(containerImageChain(sprite(held, { frameTotal: 4 }), imageKey), usual, 'atlas');
    assert.deepEqual(containerImageChain({ ...sprite(held), frame: { name: 'walk_1' } }, imageKey), usual, 'frame');
    assert.deepEqual(containerImageChain(sprite('data:image/png;base64,AA'), imageKey), usual, 'data:');
    assert.deepEqual(containerImageChain(sprite(held, { key: '__MISSING' }), imageKey), [url('briefcase'), url('briefcase1')]);
});

// ---- a picture the game never loaded is not asked for ---------------------------------------------------------------

test('a name with no picture goes straight to the loaded stand-in; loaded and tray pictures are kept', () => {
    const loaded = ['briefcase1', 'briefcase11', 'safe1'].map(k => [k, url(k)]);
    globalThis.window = { textureFileUrls: new Map(loaded) };
    try {
        const missing = { texture: { key: '__MISSING' }, scenarioData: { type: 'briefcase' } };
        assert.deepEqual(containerImageChain(missing, imageKey), [url('briefcase1')]);
        const real = { texture: { key: 'briefcase11' }, scenarioData: { type: 'briefcase' } };
        assert.equal(containerImageUrl(real, imageKey), url('briefcase11'));
        // A tray picture is a real address even if the game did not load it
        const tray = { scenarioData: { type: 'briefcase' }, getAttribute: () => url('zip_archive') };
        assert.equal(containerImageUrl(tray, imageKey), url('zip_archive'));
        // Nothing loaded to stand in: the chain is left whole
        assert.deepEqual(containerImageChain({ scenarioData: { type: 'no_such_type' } }, imageKey),
            [url('no_such_type'), url('no_such_type1')]);
    } finally { delete globalThis.window; }
});

test('a grid icon with no picture asks for the document glyph only; real pictures are still asked for', () => {
    globalThis.window = { textureFileUrls: new Map(['text_file', 'safe2'].map(k => [k, url(k)])) };
    try {
        assert.deepEqual(objectIconChain({ type: 'briefcase' }, imageKey), [DOCUMENT_ICON]);
        assert.equal(objectIconChain({ type: 'safe', sprite: 'safe2' }, imageKey)[0], url('safe2'));
        // There on disk but not preloaded
        assert.equal(objectIconChain({ type: 'usb', sprite: 'zip_archive' }, imageKey)[0], url('zip_archive'));
        assert.equal(objectIconChain({ type: 'notes' }, imageKey)[0], url('notes'));
        // An iconImage that fails still falls back
        const img = fakeImg('/x/none.png');
        onIconError(img, { type: 'briefcase' }, imageKey);
        img.fail();
        assert.equal(img.src, DOCUMENT_ICON);
    } finally { delete globalThis.window; }
});

test('every object picture is named in game.js preload or listed as not preloaded', () => {
    const game = readFileSync(join(js, 'core/game.js'), 'utf8');
    const unknown = readdirSync(dirname(fileOf(url('safe1'))))
        .filter(f => f.endsWith('.png')).map(f => f.slice(0, -4))
        .filter(n => !game.includes(`objects/${n}.png`) && !NOT_PRELOADED.has(n) && !/-(rotate|ani)\d+$/.test(n));
    assert.deepEqual(unknown, [], 'add these to NOT_PRELOADED in container-item-image.js, or preload them');
});

test('desktop names: only a share whose name is repeated says which machine', () => {
    const share = (name, host) => ({ type: 'network_share', name: `${name} (\\\\${host}\\${name})` });
    assert.deepEqual(desktopNames([share('Scanned-Inbox', 'A1'), share('Ledger', 'B2'), share('Scanned-Inbox', 'C3')]),
        ['Scanned-Inbox on A1', 'Ledger', 'Scanned-Inbox on C3']);
    assert.deepEqual(desktopNames([share('Scans', 'A1'), { type: 'folder', name: 'Scans' }]), ['Scans on A1', 'Scans']);
    assert.deepEqual(desktopNames([{ type: 'text_file', name: 'a' }, { type: 'text_file', name: 'a' }]), ['a', 'a']);
});
