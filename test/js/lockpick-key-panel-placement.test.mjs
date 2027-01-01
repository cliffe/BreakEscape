// The key-selection panel sits below the lock picture where the window has room for it, so the
// pins and the key cuts can both be read; on phones and short windows it keeps its old place.
// The real builder, fit and refit run against a fake Phaser scene that records positions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = globalThis.AudioContext;
globalThis.Phaser = { Scale: { FIT: 3, NONE: 0, CENTER_BOTH: 1, NO_CENTER: 0 }, Geom: { Rectangle: class { constructor(x, y, w, h) { Object.assign(this, { x, y, w, h }); } static Contains() {} } } };

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../public/break_escape/js/minigames/lockpicking');
const load = (f) => import(pathToFileURL(join(dir, f)).href);
const { LockpickingMinigamePhaser: L } = await load('lockpicking-game-phaser.js');
const { KeySelection } = await load('key-selection.js');
const { ToolManager } = await load('tool-manager.js');
const { KeyOperations } = await load('key-operations.js');
const { centredPixelLines } = await load('pixel-label.js');
const H = L.prototype;
const { PIXEL_FONT, PIXEL_FONT_SIZE, pixelTextBox, pixelSafe, wrapPixelText } = await import(pathToFileURL(join(here, '../../public/break_escape/js/utils/pixel-text.js')).href);
// The real GNF sheet data, as Phaser parses gnf.xml
const GNF = (() => {
    const xml = readFileSync(join(here, '../../public/break_escape/assets/fonts/gnf-bitmap/gnf.xml'), 'utf8');
    const num = (c, k) => parseInt(c.match(new RegExp(`\\b${k}="(-?\\d+)"`))[1], 10);
    const chars = {};
    for (const m of xml.matchAll(/<char [^>]*>/g)) {
        const c = m[0];
        chars[num(c, 'id')] = { width: num(c, 'width'), height: num(c, 'height'), xOffset: num(c, 'xoffset'), yOffset: num(c, 'yoffset'), xAdvance: num(c, 'xadvance') };
    }
    return { size: num(xml.match(/<info [^>]*>/)[0], 'size'), lineHeight: num(xml.match(/<common [^>]*>/)[0], 'lineHeight'), chars };
})();

// The lock picture is drawn at world 100..500 x 50..350 (lock-graphics.js)
const LOCK = { x: 100, y: 50, w: 400, h: 300 };

// A Phaser display object: remembers its position, accepts every other call
function thing(extra = {}) {
    const self = new Proxy({ x: 0, y: 0, list: [], ...extra }, {
        get(t, k) {
            if (k in t) return t[k];
            if (k === 'then') return undefined;
            return () => self;
        }
    });
    self.setPosition = (x, y) => { self.x = x; self.y = y; return self; };
    self.setX = (x) => { self.x = x; return self; };
    self.setY = (y) => { self.y = y; return self; };
    self.add = (c) => { self.list.push(c); return self; };
    self.destroy = () => {};
    self.setText = (text) => { self.text = text; return self; };
    self.setInteractive = (area) => { self.hit = area; return self; };
    return self;
}

// A lock window. rooms: room for the canvas with the full item strip and with the compact one
// opts.names: the keys' names; opts.sheet: the scene has the GNF bitmap sheet, so key names are
// bitmap pixel text (the live path) and not the canvas-text fallback
function open(w, h, keys, rooms = { full: { w: w - 20, h: h - 230 }, compact: { w: w - 20, h: h - 150 } }, opts = {}) {
    window.innerWidth = w; window.innerHeight = h;
    document.body.innerHTML = '<div class="minigame-container"><div id="sec"></div><div class="game"><div id="phaser-game-container"></div></div></div>';
    const st = L.lockFitState(w, h);
    const scale = {
        zoom: 1, height: st.fit ? 340 : 400, canvas: { style: {} },
        setZoom(z) { this.zoom = z; },
        setGameSize(_w, height) { this.height = height; },
        displaySize: { setMax() {}, setAspectMode() {}, setParent() {} },
        parentSize: { width: 1, height: 1 }, getParentBounds: () => true, refresh() {}
    };
    const scene = {
        add: {
            container: (x, y) => thing({ x, y }),
            graphics: () => thing({ fillRect(_x, _y, rw, rh) { if (!Object.hasOwn(this, 'size')) this.size = { w: rw, h: rh }; } }),
            // Key names and the title are pixel text (utils/pixel-text.js); with no font sheet in
            // this scene it falls back to a canvas Text, which has no pixelParts and a measured size
            text: (x, y, s) => thing({ x, y, text: s, type: 'Text', pixelParts: undefined, width: 0, height: 0 }),
            ...(opts.sheet ? { bitmapText: (x, y, _font, s, size) => thing({ x, y, text: s, size, type: 'BitmapText' }) } : {})
        },
        ...(opts.sheet ? { cache: { bitmapFont: { get: (k) => (k === PIXEL_FONT ? { data: GNF } : null) } } } : {}),
        cameras: { main: { scrollY: 0, setScroll(_x, y) { this.scrollY = y; } } }
    };
    const sec = document.getElementById('sec');
    const p = Object.assign(Object.create(H), {
        keyMode: true, scene, game: { scale },
        container: document.querySelector('.minigame-container'),
        gameContainer: document.querySelector('.game'),
        lockConfig: { resetPinsToOriginalPositions() {} },
        keyOps: { createKeyVisual: () => thing({ isKey: true, inkBottom: opts.inkBottom ?? 52 }), selectKey() {} },
        _itemSection: sec, _syncObsButton() {},
        _lockRoom: () => (sec.classList.contains('lockpicking-compact') ? rooms.compact : rooms.full),
        _lockFitApplied: st, _portraitCameraOffset: st.fit ? { x: 0, y: st.portrait ? 20 : 30 } : null,
        _watchLockBox() {}
    });
    const list = Array.from({ length: keys }, (_, i) => ({ id: 'k' + i, name: opts.names?.[i] ?? 'Key ' + i, cuts: [1, 2, 3, 4] }));
    new KeySelection(p).createKeySelectionUI(list, 'k0');
    return { p, scale, rooms };
}

// Panel and lock in world pixels, and the world rows the canvas shows
function rects({ p, scale }) {
    const c = p.keySelectionContainer;
    const bg = c.list[0];
    const top = p._portraitCameraOffset?.y ?? p.scene.cameras.main.scrollY;
    return {
        panel: { x: c.x, y: c.y, w: bg.size.w, h: bg.size.h },
        view: { top, bottom: top + scale.height }
    };
}
function below(t, label) {
    const r = rects(t);
    assert.ok(r.panel.y >= LOCK.y + LOCK.h + 4, `${label}: panel top ${r.panel.y} is below the lock (ends ${LOCK.y + LOCK.h})`);
    assert.ok(r.panel.y + r.panel.h <= r.view.bottom, `${label}: panel ends ${r.panel.y + r.panel.h}, canvas ${r.view.bottom}`);
    assert.ok(r.panel.x >= 0 && r.panel.x + r.panel.w <= 600, `${label}: panel inside the canvas width`);
}
// The room left under the canvas is what _lockRoom already kept for the feedback bar
const roomHolds = (t, room, label) => assert.ok(t.scale.height * t.scale.zoom <= room.h, `${label}: canvas fits the room`);

for (const keys of [2, 4]) {
    test(`wide desktop, ${keys} keys: the panel sits below the lock, uncropped`, () => {
        for (const [w, h, full, compact, zoom] of [[1400, 1000, 650, 770, 1], [1920, 1330, 1100, 1180, 2]]) {
            const t = open(w, h, keys, { full: { w: w - 20, h: full }, compact: { w: w - 20, h: compact } });
            assert.equal(t.scale.zoom, zoom, `${w}x${h}: zoom`);
            below(t, `${w}x${h}`);
            const { panel } = rects(t);
            assert.equal(panel.x, (600 - panel.w) / 2, `${w}x${h}: centred under the lock`);
            roomHolds(t, t.p._itemSection.classList.contains('lockpicking-compact') ? t.rooms.compact : t.rooms.full, `${w}x${h}`);
            const texts = t.p.keySelectionContainer.list.map((i) => i.text);
            assert.equal(texts.includes('1/2'), keys > 3, 'page indicator only when paged');
            if (keys > 3) {
                const counter = t.p.keySelectionContainer.list.find((i) => i.text === '1/2');
                assert.ok(counter.y < 40, `page counter in the title row, not on the key names (y ${counter.y})`);
            }
        }
    });

    test(`short landscape and portrait phone, ${keys} keys: lifted into the crop, centred where it fits`, () => {
        for (const [w, h, y] of [[844, 390, 206], [667, 375, 206], [390, 844, 196]]) {
            const t = open(w, h, keys);
            assert.equal(rects(t).panel.y, y, `${w}x${h}`);
            const { panel } = rects(t);
            assert.equal(panel.x, keys > 3 ? 0 : 50, `${w}x${h}: under the lock, or filling the crop when paged`);
            assert.ok(panel.x + panel.w <= 580, `${w}x${h}: inside the crop`);
            assert.equal(t.scale.height, 340, `${w}x${h}: canvas not grown`);
        }
    });
}

test('a desktop window too low for both keeps the 400px canvas and the old position', () => {
    const t = open(1280, 700, 2, { full: { w: 1260, h: 370 }, compact: { w: 1260, h: 500 } });
    assert.equal(rects(t).panel.y, 230);
    assert.equal(t.scale.height, 400);
});

test('the item strip does not go compact just to make room for the panel', () => {
    const t = open(1280, 720, 2, { full: { w: 1260, h: 460 }, compact: { w: 1260, h: 560 } });
    assert.ok(!t.p._itemSection.classList.contains('lockpicking-compact'));
    below(t, '1280x720');
    assert.deepEqual([t.scale.height, t.scale.zoom], [480, 0.95]);
});

test('a room a little short of 520px loses the empty top rows, then the zoom, down to 16px text', () => {
    for (const [h, height, zoom, y, scroll] of [
        [520, 520, 1, 358, 0], [519, 519, 1, 358, 1], [482, 482, 1, 358, 38], [480, 480, 1, 358, 40],
        [479, 480, 0.99, 358, 40], [380, 480, 0.79, 358, 40], [379, 400, 0.94, 230, 0]]) {
        const t = open(1280, 800, 2, { full: { w: 1260, h }, compact: { w: 1260, h } });
        const seen = [];
        t.p.scene.cameras.main.setScroll = (_x, sy) => seen.push(sy);
        t.p._lockCanvasH = 400;
        t.p._fitLockZoom();
        assert.deepEqual([t.scale.height, t.scale.zoom, rects(t).panel.y, seen.at(-1) ?? 0], [height, zoom, y, scroll], `room ${h}`);
        if (height > 400) {
            assert.ok(scroll + height >= y + 160, `room ${h}: panel inside the canvas`);
            assert.ok(height * zoom <= h, `room ${h}: canvas fits`);
            assert.ok(20.48 * zoom >= 16, `room ${h}: panel text 16px or more`);
        }
    }
});

test('where the lock itself needs the compact strip, the panel goes below if that room holds it', () => {
    const t = open(1280, 650, 2, { full: { w: 1260, h: 280 }, compact: { w: 1260, h: 560 } });
    assert.ok(t.p._itemSection.classList.contains('lockpicking-compact'));
    below(t, '1280x650');
});

test('the lock never drops a zoom step to put the panel below it', () => {
    for (const [h, height, zoom, y] of [[799, 520, 1, 358], [800, 400, 2, 230], [1039, 400, 2, 230], [1040, 520, 2, 358]]) {
        const t = open(1920, 1080, 2, { full: { w: 1900, h }, compact: { w: 1900, h } });
        assert.deepEqual([t.scale.height, t.scale.zoom, rects(t).panel.y], [height, zoom, y], `room ${h}`);
    }
});

test('resize tall to short and back: the refit moves the panel both ways', () => {
    for (const [sw, sh] of [[844, 390], [390, 844], [1280, 640]]) {
        const rooms = { full: { w: 1380, h: 650 }, compact: { w: 1380, h: 770 } };
        const t = open(1400, 1000, 4, rooms);
        below(t, 'start');
        window.innerWidth = sw; window.innerHeight = sh;
        if (!L.lockFitState().fit) Object.assign(rooms, { full: { w: 1260, h: 370 }, compact: { w: 1260, h: 490 } });
        t.p._refitLock();
        const r = rects(t);
        assert.equal(r.panel.y, sh === 640 ? 230 : sh === 390 ? 206 : 196, `${sw}x${sh}`);
        assert.ok(r.panel.y + r.panel.h <= r.view.bottom, `${sw}x${sh}: not cropped`);
        assert.equal(r.panel.x, sh === 640 ? 10 : 0, `${sw}x${sh}: x follows the crop`);
        window.innerWidth = 1400; window.innerHeight = 1000;
        Object.assign(rooms, { full: { w: 1380, h: 650 }, compact: { w: 1380, h: 770 } });
        t.p._refitLock();
        below(t, `back from ${sw}x${sh}`);
    }
});

// The real mode buttons and the real wrong-key rebuild
function wired(rooms) {
    const t = open(1920, 1080, 2, rooms);
    const keys = [{ id: 'k0', cuts: [1, 2, 3, 4] }, { id: 'k1', cuts: [4, 3, 2, 1] }];
    Object.assign(t.p, {
        params: {}, pinCount: 4, keyData: {}, availableKeys: keys, keySelection: new KeySelection(t.p),
        gameUtil: { shuffleArray() {} }, keyInsertion: { updateFeedback() {} }
    });
    const tools = new ToolManager(t.p);
    tools.replaceModeRow = () => {};
    return { t, keys, tools };
}

test('pick, keys and a wrong-key rebuild through the real wiring resize the canvas each time', () => {
    const { t, keys, tools } = wired({ full: { w: 1900, h: 1100 }, compact: { w: 1900, h: 1180 } });
    const { p, scale } = t;
    tools.switchToPickMode();
    assert.deepEqual([scale.height, scale.zoom], [400, 2], 'pick view');

    tools.switchToKeyMode();
    assert.deepEqual([scale.height, scale.zoom], [520, 2], 'keys again: grown');
    below(t, 'keys again');

    // What the wrong-key retry calls (key-operations.js): the panel is built afresh
    p.startWithKeySelection(keys, 'k0');
    assert.deepEqual([scale.height, scale.zoom], [520, 2]);
    below(t, 'after a wrong key');
});

test('1920x1080, where the compact strip buys the lock 2x: key mode keeps the picking size', () => {
    const { t, tools } = wired({ full: { w: 1900, h: 670 }, compact: { w: 1900, h: 850 } });
    const look = () => [t.scale.height, t.scale.zoom, t.p._itemSection.classList.contains('lockpicking-compact')];
    assert.deepEqual(look(), [400, 2, true], 'opened on keys');
    assert.equal(rects(t).panel.y, 230);
    tools.switchToPickMode();
    assert.deepEqual(look(), [400, 2, true], 'picking');
    tools.switchToKeyMode();
    assert.deepEqual(look(), [400, 2, true], 'keys again');
});

test('the keys keep their places after a wrong try and after a mode switch', () => {
    const { t, tools } = wired({ full: { w: 1900, h: 1100 }, compact: { w: 1900, h: 1180 } });
    const { p } = t;
    const keys = ['a', 'b', 'c'].map((id) => ({ id, cuts: [1, 2, 3, 4] }));
    const shown = [];
    p.gameUtil.shuffleArray = () => assert.fail('held keys are never shuffled');
    p.availableKeys = null;
    p.keySelection.createKeySelectionUI = (list) => shown.push(list.map((k) => k.id).join(''));
    p.startWithKeySelection(keys, 'a');
    p.startWithKeySelection(p.originalInventoryKeys, 'a');   // wrong try
    tools.switchToPickMode();
    tools.switchToKeyMode();
    p.startWithKeySelection(p.originalInventoryKeys, 'a');
    assert.deepEqual(shown, ['abc', 'abc', 'abc', 'abc']);
});

test('a wrong key from page 2 brings the panel back on page 2', () => {
    const { p } = open(1400, 1000, 4, { full: { w: 1380, h: 650 }, compact: { w: 1380, h: 770 } });
    const list = Array.from({ length: 4 }, (_, i) => ({ id: 'k' + i, name: 'Key ' + i, cuts: [1, 2, 3, 4] }));
    const texts = () => p.keySelectionContainer.list.map((i) => i.text);
    const ks = new KeySelection(p);
    ks.createKeySelectionUI(list, 'k0');
    assert.ok(texts().includes('1/2'), 'a lock opens on page 1');
    ks._keyPage = 1;   // where the next arrow leaves it
    ks.createKeySelectionUI(list, 'k0');
    assert.ok(texts().includes('2/2') && texts().includes('Key 3') && !texts().includes('Key 0'));
    ks.createKeySelectionUI(list.slice(0, 2), 'k0');
    assert.ok(texts().includes('Key 0'), 'fewer keys: back to a page that exists');
});

// ---- Key names in GNF: the longest real names (27 characters, m02 and m04) stay readable ----
// Names of the longest real lengths; the accented one goes through pixelSafe
const LONG_NAMES = ['Server Room Maintenance Key', 'Facilities Maintenance Key', 'Executive Office Master Key',
    'Emergency Exit Override Key', 'Café Storage Cupboard Key', 'Key 2', 'Archive Room Key'];

test('the longest key names: each fits its column and the panel, no name overlaps another or a key (GNF sheet)', () => {
    for (const [w, h] of [[1920, 1080], [1400, 1000], [390, 844], [844, 390]]) {
        for (let page = 0; page < LONG_NAMES.length; page += 3) {
            // Rotated so each name has a turn in each column
            const names = [...LONG_NAMES.slice(page), ...LONG_NAMES.slice(0, page)];
            const t = open(w, h, names.length, undefined, { sheet: true, names });
            const c = t.p.keySelectionContainer;
            const panel = { w: c.list[0].size.w, h: c.list[0].size.h };
            assert.equal(panel.h, 160, 'the panel keeps its 160px height');
            // Key name lines: bitmap texts below the drawn keys (the title, arrows and counter sit higher)
            const inkEnd = c.list.find((i) => i.isKey === true).y + 40;
            const lines = c.list.filter((i) => i.type === 'BitmapText' && i.pixelShown && i.y > inkEnd && !['<', '>'].includes(i.pixelShown));
            const boxes = lines.map((i) => { const b = pixelTextBox(i); return { x: i.x + b.left, y: i.y + b.top, w: b.width, h: b.height, scale: i.size / PIXEL_FONT_SIZE, s: i.pixelShown }; });
            assert.ok(boxes.length >= 3, `${w}x${h}: name lines drawn, got ${boxes.length}`);
            for (const b of boxes) {
                assert.ok(Number.isInteger(b.x) && Number.isInteger(b.y), `${b.s}: whole pixels`);
                assert.ok(b.scale === 1 || b.scale === 2, `${b.s}: x1 or x2, got x${b.scale}`);
                assert.ok(b.x >= 0 && b.x + b.w <= panel.w && b.y >= inkEnd + 2 && b.y + b.h <= panel.h - 1,
                    `${w}x${h} "${b.s}" inside the panel under the keys: ${JSON.stringify(b)} in ${panel.w}x${panel.h}`);
                assert.ok(!/[^\x20-\x7e]/.test(b.s) || [...b.s].every((ch) => GNF.chars[ch.codePointAt(0)]), `${b.s}: every glyph is in the font`);
            }
            for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
                const a = boxes[i], b = boxes[j];
                const hit = a.x < b.x + b.w + 2 && b.x < a.x + a.w + 2 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
                assert.ok(!hit, `${w}x${h}: "${a.s}" and "${b.s}" touch`);
            }
            // x2 wherever the name fits three lines of its column
            // Lines belong to the key whose column they are centred in (the first page shows names 0-2)
            const centres = [];
            for (const b of boxes) { const c = b.x + b.w / 2; if (!centres.some((x) => Math.abs(x - c) < 4)) centres.push(c); }
            centres.sort((a, b) => a - b);
            assert.equal(centres.length, 3, `${w}x${h}: three name columns`);
            for (const b of boxes) {
                const name = names[centres.findIndex((x) => Math.abs(x - (b.x + b.w / 2)) < 4)];
                assert.ok(pixelSafe(name, GNF.chars).replace(/ /g, '').includes(b.s.replace(/ /g, '')), `"${b.s}" is part of "${name}"`);
                const x2Lines = wrapPixelText(GNF.chars, pixelSafe(name, GNF.chars), 156, { scale: 2 }).split('\n').length;
                assert.equal(b.scale, x2Lines <= 3 ? 2 : 1, `${w}x${h} "${name}": x2 needs ${x2Lines} lines, drawn x${b.scale}`);
            }
        }
    }
});

test('a three-line name is x2, inside the panel and under its key; four lines fall to x1', () => {
    const three = 'Server Room Maintenance Key';
    assert.equal(wrapPixelText(GNF.chars, three, 156, { scale: 2 }).split('\n').length, 3, 'the name really needs three lines');
    for (const inkBottom of [40, 52, 80]) {   // the real key ends at 52; a taller one is held there
        const t = open(390, 844, 3, undefined, { sheet: true, names: [three, three, 'Maintenance '.repeat(4).trim()], inkBottom });
        const list = t.p.keySelectionContainer.list;
        const keys = list.filter((i) => i.isKey === true);
        const names = list.filter((i) => i.type === 'BitmapText' && i.pixelShown && i.y > keys[0].y + 40);
        const of = (k) => names.filter((i) => Math.abs(i.x + pixelTextBox(i).left + pixelTextBox(i).width / 2 - (k.x + 70)) < 4);
        for (const k of keys.slice(0, 2)) {
            const lines = of(k);
            assert.equal(lines.length, 3);
            assert.ok(lines.every((l) => l.size === PIXEL_FONT_SIZE * 2), 'x2');
            assert.equal(lines[0].y, k.y + Math.min(inkBottom, 52) + 4);
            assert.ok(lines[0].y < k.y + 80, 'the name starts over its own key box, so a tap there picks it');
            assert.ok(lines[2].y + pixelTextBox(lines[2]).height <= 158, 'inside the panel');
        }
        assert.ok(of(keys[2]).every((l) => l.size === PIXEL_FONT_SIZE), 'four x2 lines: x1');
        assert.ok(names.every((l) => !('hit' in l)), 'names take no taps');
    }
});

test('the key and arrow tap areas keep their sizes and places', () => {
    for (const sheet of [false, true]) {
        const paged = open(390, 844, 4, undefined, { sheet }).p.keySelectionContainer;
        const area = (i) => [i.x + i.hit.x, i.y + i.hit.y, i.hit.w, i.hit.h];
        assert.deepEqual(paged.list.filter((i) => i.isKey === true).map(area), [[50, 30, 140, 80], [210, 30, 140, 80], [370, 30, 140, 80]]);
        // The background (the whole panel) is the other big one; the arrows are 30px squares
        assert.deepEqual(paged.list.filter((i) => i.hit?.w === 30).map(area), [[10, 70, 30, 30], [540, 70, 30, 30]]);
        const few = open(390, 844, 3, undefined, { sheet }).p.keySelectionContainer;
        assert.deepEqual(few.list.filter((i) => i.isKey === true).map(area), [[30, 30, 140, 80], [190, 30, 140, 80], [350, 30, 140, 80]]);
    }
});

test('without the sheet a three-line name stays x2 in the panel, a longer one takes x1', () => {
    const made = [];
    const scene = { add: { text: (x, y, s, style) => {
        // Canvas lines of about 22px at 20px type, half that at 10px
        const t = thing({ x, y, text: s, type: 'Text', pixelParts: undefined, width: 100, font: parseFloat(style.fontSize) });
        Object.defineProperty(t, 'height', { get: () => Number(t.text) * t.font * 1.1 });
        t.setFontSize = (f) => { t.font = parseFloat(f); return t; };
        made.push(t);
        return t;
    } } };
    for (const n of ['3', '4']) centredPixelLines(scene, 100, 86, n, { wrap: 156, maxLines: 3 });
    assert.equal(made[0].font, 20.48);
    assert.equal(made[1].font, 10.24);
    assert.ok(made.every((t) => 86 + t.height <= 158));
});

test('the key picture reports where it ends, in its own box', () => {
    const boxes = [];
    const scene = { add: { container: () => {
        const c = { x: 0, y: 0, sy: 1, list: [], add(i) { c.list.push(i); }, setScale(v) { c.sy = v; }, setPosition(x, y) { c.x = x; c.y = y; },
            // What Phaser measures: the 720x130 blade texture, not the round handle (a Graphics)
            getBounds() { return { width: 720 * c.sy, height: 130 * c.sy, bottom: c.y + 65 * c.sy }; } };
        boxes.push(c);
        return c;
    } } };
    const parent = { scene, keyData: {}, pinCount: 4 };
    const ops = new KeyOperations(parent);
    ops.createKey = () => { parent.keyGroup = scene.add.container(); parent.keyConfig = { circleRadius: 140 }; };
    const box = ops.createKeyVisual({ pinCount: 4 }, 140, 80);
    const group = box.list[0];
    assert.equal(box.inkBottom, Math.ceil(group.y + 140 * group.sy), 'the foot of the handle, below the blade');
    assert.ok(box.inkBottom > 30 && box.inkBottom <= 52, `inkBottom ${box.inkBottom}`);
});

// ---- The order the keys are offered in (key-order.js) ----
const order = await load('key-order.js');
let game = 0;
// A game of its own: a fresh record, four keys picked up in the order a, b, c, d
function history() {
    localStorage.clear();
    window.breakEscapeConfig = { gameId: ++game };
    window.currentPlayerRoom = 'hall';
    for (const [id, room] of [['a', 'office'], ['b', 'hall'], ['c', 'office'], ['d', 'hall']]) {
        order.pickedUp({ name: 'Key ' + id, opens_lock: id }, room);
    }
    return ['a', 'b', 'c', 'd'].map((id) => ({ id, name: 'Key ' + id, cuts: [1, 2, 3, 4] }));
}
const ids = (keys, room) => order.orderKeys(keys, room).map((k) => k.id).join('');
const openWith = (key) => { order.turned(key); order.opened(true); };
// The module as a reload finds it: nothing in memory, only the browser's storage
const reloaded = () => import(pathToFileURL(join(dir, 'key-order.js')).href + '?reload=' + game);

test.describe('key order', () => {
    test.before(() => {
        const saved = new Map();
        Object.defineProperty(window, 'localStorage', { configurable: true, value: {
            getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), clear: () => saved.clear() } });
        globalThis.localStorage = window.localStorage;
    });

    test("this room's keys first, newest first, then the rest in pickup order", () => {
        const keys = history();
        assert.equal(ids(keys), 'dbac');
        assert.equal(ids(keys, 'office'), 'cabd');
        assert.equal(ids(keys, 'yard'), 'abcd');
        assert.equal(keys.map((k) => k.id).join(''), 'abcd', 'the list passed in is left alone');
    });

    test('a used key goes last, even from this room, and counts only once the lock opened', () => {
        const keys = history();
        order.turned(keys[3]);
        order.opened(false);        // the server said no, or a second step was closed
        assert.equal(ids(keys), 'dbac');
        assert.ok(!order.isUsed(keys[3]));
        openWith(keys[3]);
        assert.equal(ids(keys), 'bacd');
        order.opened(true);         // a later answer with no key turned marks nothing
        assert.deepEqual(keys.filter(order.isUsed).map((k) => k.id), ['d']);
    });

    test('one key that opened two locks stays used, last, and can still be chosen', () => {
        const keys = history();
        openWith(keys[0]);
        openWith({ ...keys[0] });
        assert.equal(ids(keys), 'dbca');
    });

    test('a reload keeps the room and the used mark, for that game only', async () => {
        const keys = history();
        openWith(keys[1]);
        const after = await reloaded();
        assert.equal(after.orderKeys(keys, 'hall').map((k) => k.id).join(''), 'dacb');
        assert.ok(after.isUsed(keys[1]));
        window.breakEscapeConfig = { gameId: 'another' };
        assert.equal(after.orderKeys(keys, 'hall').map((k) => k.id).join(''), 'abcd');
        window.breakEscapeConfig = { gameId: game };
        window.keyOrder = order;
    });

    test('keys with no record keep pickup order; a single key is just that key', () => {
        history();
        const unknown = ['x', 'y', 'z'].map((id) => ({ id, name: 'Key ' + id }));
        assert.equal(ids(unknown), 'xyz');
        assert.equal(ids(unknown.slice(0, 1)), 'x');
    });

    test('storage that throws still orders this visit', () => {
        const keys = history();
        const real = window.localStorage.setItem;
        window.localStorage.setItem = () => { throw new Error('full'); };
        try { openWith(keys[3]); assert.equal(ids(keys), 'bacd'); } finally { window.localStorage.setItem = real; }
    });

    test('the picker offers the same order whichever lock is in front, and marks the used key', () => {
        const keys = history();
        openWith(keys[3]);
        const panels = ['a', 'c', 'nothing held'].map((lockRef) => {
            const { p } = open(1400, 1000, 2);
            const ks = new KeySelection(p);
            p.keyData = { cuts: [9, 9, 9, 9] };
            ks.createKeysFromInventory(keys, lockRef);
            const texts = () => p.keySelectionContainer.list.map((i) => i.text).filter((s) => /^(Key|Used)/.test(s ?? ''));
            const first = texts();
            ks._keyPage = 1;
            ks.createKeySelectionUI(ks.inShownOrder(keys), lockRef);
            return [first, texts()];
        });
        assert.deepEqual(panels[0], [['Key b', 'Key a', 'Key c'], ['Key d', 'Used']]);
        assert.deepEqual(panels[1], panels[0]);
        assert.deepEqual(panels[2], panels[0]);
    });

    test('the pickup, the key turning and the server answer are each wired in', () => {
        const src = (f) => readFileSync(join(dir, '../..', f), 'utf8');
        assert.match(src('systems/inventory.js'), /if \(!sprite\._restoredFromSave\) window\.keyOrder\?\.pickedUp\(sprite\.scenarioData, window\.currentPlayerRoom\)/);
        assert.match(src('minigames/lockpicking/key-operations.js'), /keyUnlocked = true;\s*globalThis\.window\?\.keyOrder\?\.turned\(this\.parent\.selectedKeyData\)/);
        assert.match(src('systems/unlock-system.js'), /if \(method === 'key'\) window\.keyOrder\?\.opened\(!!serverResponse\?\.success\)/);
    });
});
