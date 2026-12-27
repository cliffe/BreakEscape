// The tray's "All items" panel (ui/tray-panel.js, TRAY_PLAN.md 26 Dec): the "more" cue opens a grid
// of every carried item; a tap there is one click on the real tray item; X, Escape, a tap outside,
// a conversation, call or fight close it. The cue's "+N" count is in inventory-strip-taps.test.mjs.
// Run with: node test/js/tray-panel.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><html><body><div id="game"></div><div id="inventory-container"></div><button id="inventory-more" type="button" aria-expanded="false"></button></body></html>', { pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.MouseEvent = window.MouseEvent;
const tp = await import(pathToFileURL(join(js, 'ui/tray-panel.js')).href);
const lanes = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')).href);

const flush = () => new Promise(r => setTimeout(r, 0));
const container = () => document.getElementById('inventory-container');
const cue = () => document.getElementById('inventory-more');
let clicks = [];

function addSlot(name, { type = 'tool', cls = '', src = `/x/${name}.png` } = {}) {
    const slot = document.createElement('div');
    slot.className = `inventory-slot ${cls}`.trim();
    const img = document.createElement('img');
    img.className = 'inventory-item';
    img.src = src;
    img.scenarioData = { name, type };
    img.addEventListener('click', (e) => clicks.push({ name, target: e.target, x: e.clientX }));
    slot.appendChild(img);
    container().appendChild(slot);
    return slot;
}

function freshTray(names) {
    container().replaceChildren();
    clicks = [];
    return names.map(n => addSlot(n));
}

function freshPanel() {
    document.getElementById('tray-panel')?.remove();
    document.getElementById('tray-panel-shade')?.remove();
    delete window.MinigameFramework;
    delete window.playerInFight;
    delete window.gameConfirmOpen;
    cue().hidden = false;
    return tp.createTrayPanel(document, window);
}

const cells = () => [...document.querySelectorAll('#tray-panel .tray-panel-item')];
const tap = (el, init = {}) => {
    el.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, ...init }));
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1, ...init }));
};

test('trayPanelSlots: every shown slot once, in tray order, pinned ones included; hidden and empty ones left out', () => {
    container().replaceChildren();
    addSlot('Notepad', { type: 'notepad', cls: 'tray-notepad-pinned' });
    addSlot('Phone', { type: 'phone', cls: 'tray-phone-pinned' });
    addSlot('Key');
    addSlot('In a bag', { cls: 'tray-hidden' });
    const empty = document.createElement('div');
    empty.className = 'inventory-slot';
    container().appendChild(empty);
    addSlot('Torch');
    assert.deepEqual(tp.trayPanelSlots(container()).map(s => s.querySelector('img').scenarioData.name),
        ['Notepad', 'Phone', 'Key', 'Torch']);
    assert.deepEqual(tp.trayPanelSlots(null), []);
});

test('the cue opens the panel with every item, names as plain text; aria-expanded follows', () => {
    freshTray(['Key', '<b>Badge</b>', 'Torch']);
    const p = freshPanel();
    assert.equal(p.open(), true);
    const panel = document.getElementById('tray-panel');
    assert.equal(panel.hidden, false);
    assert.equal(cue().getAttribute('aria-expanded'), 'true');
    assert.deepEqual(cells().map(c => c.getAttribute('aria-label')), ['Key', '<b>Badge</b>', 'Torch']);
    assert.equal(panel.querySelector('b'), null, 'a name is never parsed as markup');
    assert.ok(cells().every(c => c.tagName === 'BUTTON'));
    p.close();
    assert.equal(panel.hidden, true);
    assert.equal(cue().getAttribute('aria-expanded'), 'false');
});

test('a tap on a cell closes the panel and gives exactly one click on the real tray item, which bubbles as a tray tap', () => {
    freshTray(['Key', 'Torch']);
    const p = freshPanel();
    const seen = [];
    const onTray = (e) => seen.push(e.target);
    container().addEventListener('click', onTray);
    try {
        p.open();
        tap(cells()[1], { clientX: 120, clientY: 200 });
        assert.equal(clicks.length, 1);
        assert.equal(clicks[0].name, 'Torch');
        assert.equal(clicks[0].x, 120, 'the menu (if any) opens where the player tapped');
        assert.equal(seen.length, 1, 'a tray listener sees it once');
        assert.equal(seen[0], container().querySelectorAll('img')[1], 'with the real item as target');
        assert.equal(p.isOpen(), false);
    } finally {
        container().removeEventListener('click', onTray);
    }
});

test('a slot removed while the panel is open: no click and no error; the grid follows', async () => {
    const [, torch] = freshTray(['Key', 'Torch']);
    const p = freshPanel();
    p.open();
    const cell = cells()[1];
    torch.remove();
    assert.doesNotThrow(() => tap(cell));
    assert.equal(clicks.length, 0);
    assert.equal(p.isOpen(), false);
    p.open();
    assert.equal(cells().length, 1);
    p.close();
});

test('an item gained while open appears; the lanes are placed again', async () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    let relayouts = 0;
    window.hudLanesRelayout = () => { relayouts++; };
    addSlot('Torch');
    await flush();
    assert.deepEqual(cells().map(c => c.getAttribute('aria-label')), ['Key', 'Torch']);
    assert.ok(relayouts >= 1, 'the grid grew');
    delete window.hudLanesRelayout;
    p.close();
});

test('a pending delayed bark does not count as busy: the panel opens and stays open', () => {
    freshTray(['Key']);
    const p = freshPanel();
    window.npcManager = { _delayedMappings: new Map([['n', new Map([['bark:1', 1]])]]) };
    try {
        assert.equal(p.open(), true);
        p.tick();
        assert.equal(p.isOpen(), true);
    } finally {
        delete window.npcManager;
        p.close();
    }
});

test('a cell tap after a conversation has started, before the poll, uses nothing', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } };
    tap(cells()[0]);
    assert.equal(clicks.length, 0);
    assert.equal(p.isOpen(), false);
    delete window.MinigameFramework;
});

test('cell names carry the worn label and the badge count', () => {
    const [mask, phone] = freshTray(['Mask', 'Phone']);
    mask.querySelector('img').alt = 'Mask (worn)';
    const badge = document.createElement('span');
    badge.className = 'phone-badge';
    badge.textContent = '3';
    phone.appendChild(badge);
    const p = freshPanel();
    p.open();
    assert.deepEqual(cells().map(c => c.getAttribute('aria-label')), ['Mask (worn)', 'Phone, 3 unread']);
    p.close();
});

test('a badge drawn by a tray rule says "new", not "unread"', () => {
    const [bag] = freshTray(['Capture log']);
    const badge = document.createElement('span');
    badge.className = 'tray-badge';
    badge.textContent = '2';
    bag.appendChild(badge);
    const p = freshPanel();
    p.open();
    assert.equal(cells()[0].getAttribute('aria-label'), 'Capture log, 2 new');
    p.close();
});

test('the grid takes as many columns as its items need, up to what fits; height is capped', () => {
    const { innerWidth, innerHeight } = window;
    window.innerWidth = 844;
    window.innerHeight = 390;
    container().getBoundingClientRect = () => ({ left: 0, right: 844, top: 320, bottom: 390, width: 844, height: 70 });
    const grid = () => document.querySelector('#tray-panel .tray-panel-grid');
    const panel = () => document.getElementById('tray-panel');
    try {
        freshTray(['A', 'B', 'C']);
        let p = freshPanel();
        p.open();
        assert.equal(grid().style.gridTemplateColumns, 'repeat(3, var(--tray-cell))');
        assert.equal(panel().style.maxHeight, '234px', '60% of the screen');
        p.close();

        freshTray(Array.from({ length: 30 }, (_, i) => `I${i}`));
        const menu = document.createElement('div');
        menu.id = 'toggle-buttons-container';
        menu.getBoundingClientRect = () => ({ left: 700, right: 840, top: 4, bottom: 150, width: 140, height: 146 });
        document.body.appendChild(menu);
        p = freshPanel();
        p.open();
        const cols = Number(grid().style.gridTemplateColumns.match(/repeat\((\d+)/)[1]);
        assert.ok(cols > 3 && cols < 30, `wraps at the maximum width (${cols})`);
        assert.equal(panel().style.maxHeight, '162px', 'stays under the top bar');
        assert.equal(document.querySelector('#tray-panel .tray-panel-title').textContent, 'All items (30)');
        p.close();

        // Largest HUD on a phone held sideways: a row and a half shows, over the top bar if need be
        document.documentElement.style.setProperty('--hud-zoom', '1.5');
        container().getBoundingClientRect = () => ({ left: 0, right: 844, top: 260, bottom: 390, width: 844, height: 130 });
        p = freshPanel();
        p.open();
        const h = parseInt(panel().style.maxHeight, 10);
        assert.ok(h >= 44 * 1.5 + 18 + 1.5 * 90, `a row and a half fits (${h})`);
        assert.ok(h <= 260 - 8, 'and it stays on the screen');
        menu.remove();
        p.close();
    } finally {
        delete container().getBoundingClientRect;
        document.documentElement.style.removeProperty('--hud-zoom');
        window.innerWidth = innerWidth;
        window.innerHeight = innerHeight;
    }
});

test('closes when a conversation, call or fight starts, and will not open during one', () => {
    freshTray(['Key']);
    for (const [why, set] of [
        ['conversation', () => { window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } }; }],
        ['call', () => { window.MinigameFramework = { currentMinigame: { _sceneType: 'phone-chat' } }; }],
        ['fight', () => { window.playerInFight = () => true; }],
    ]) {
        const p = freshPanel();
        assert.equal(p.open(), true, why);
        set();
        p.tick();
        assert.equal(p.isOpen(), false, `closes: ${why}`);
        assert.equal(p.open(), false, `will not open: ${why}`);
        assert.equal(cue().getAttribute('aria-expanded'), 'false');
    }
    // A minigame already closing does not count
    const p = freshPanel();
    window.MinigameFramework = { currentMinigame: { _ending: true } };
    assert.equal(p.open(), true);
    p.close();
});

test('closes when the tray fits again (the cue hides)', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    cue().hidden = true;
    p.tick();
    assert.equal(p.isOpen(), false);
});

// jsdom has no hit testing: while the shade shows, it is what a press behind it lands on (the CSS
// that makes this so is asserted below)
const shade = () => document.getElementById('tray-panel-shade');
const shadeUp = () => !!shade() && !shade().hidden;
const hit = (behind) => (shadeUp() ? shade() : behind);
const fire = (el, type) => el.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true }));
function pressBehind(behind) {
    const down = hit(behind);
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend']) fire(down, type);
    fire(hit(behind), 'click'); // hit-tested at release
}
/** Records what reaches an element behind the shade, and Phaser's window listeners. */
function watch(el) {
    const got = [];
    const on = (e) => got.push(e.type);
    const types = ['mousedown', 'mouseup', 'touchstart', 'touchend', 'click'];
    types.forEach(t => { el.addEventListener(t, on); window.addEventListener(t, on); });
    return { got, stop: () => types.forEach(t => { el.removeEventListener(t, on); window.removeEventListener(t, on); }) };
}

test('a tap outside only closes: nothing reaches the canvas or a HUD button behind the shade', () => {
    freshTray(['Key']);
    const p = freshPanel();
    const canvas = document.createElement('canvas');
    document.getElementById('game').appendChild(canvas);
    const button = document.createElement('button');
    document.body.appendChild(button);
    for (const behind of [canvas, button]) {
        p.open();
        assert.ok(shadeUp(), 'shade shown with the panel');
        const w = watch(behind);
        try {
            const down = hit(behind);
            fire(down, 'pointerdown');
            assert.equal(p.isOpen(), false, 'closed on the press');
            assert.ok(shadeUp(), 'the shade waits for the click');
            for (const type of ['mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend']) fire(down, type);
            fire(hit(behind), 'click');
            assert.ok(!shadeUp(), 'gone on its click');
            assert.deepEqual(w.got, []);
        } finally {
            w.stop();
        }
    }
    canvas.remove();
    button.remove();
});

test('a release of a press that began elsewhere gets through the shade', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    const w = watch(document.getElementById('game'));
    try {
        fire(shade(), 'mouseup');
        fire(shade(), 'touchend');
        assert.deepEqual(w.got, ['mouseup', 'touchend']);
    } finally {
        w.stop();
        p.close();
    }
});

test('the shade goes 400 ms after the release with no click, on pointercancel, and at once on every other close', (t) => {
    freshTray(['Key']);
    const p = freshPanel();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    p.open();
    fire(shade(), 'pointerdown');
    t.mock.timers.tick(1500);
    assert.ok(shadeUp(), 'a slow press keeps the shade');
    fire(shade(), 'pointerup');
    t.mock.timers.tick(399);
    assert.ok(shadeUp());
    t.mock.timers.tick(1);
    assert.ok(!shadeUp(), '400 ms');

    p.open();
    fire(shade(), 'pointerdown');
    fire(shade(), 'pointercancel');
    assert.ok(!shadeUp(), 'pointercancel');

    for (const [why, close] of [
        ['X', () => document.querySelector('#tray-panel .tray-panel-close').click()],
        ['Escape', () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }))],
        ['toggle', () => p.toggle()],
        ['pick', () => tap(cells()[0])],
        ['poll', () => { cue().hidden = true; p.tick(); cue().hidden = false; }],
    ]) {
        p.open();
        assert.ok(shadeUp(), why);
        close();
        assert.equal(p.isOpen(), false, why);
        assert.ok(!shadeUp(), why);
    }

    // Reopened while the last shade still waits: its timer does not take the new one
    p.open();
    fire(shade(), 'pointerdown');
    fire(shade(), 'pointerup');
    p.open();
    t.mock.timers.tick(400);
    assert.ok(shadeUp());
    p.close();
});

test('a second tap on the cue closes (the shade covers it) and does not reopen; a cell tap fires once', () => {
    freshTray(['Key']);
    const p = freshPanel();
    let toggles = 0;
    const onCue = () => { toggles++; p.toggle(); };
    cue().addEventListener('click', onCue);
    try {
        pressBehind(cue());
        assert.equal(p.isOpen(), true, 'first tap opens');
        pressBehind(cue());
        assert.equal(p.isOpen(), false, 'second tap closes');
        assert.equal(toggles, 1, 'the cue never saw it');
        pressBehind(cue());
        assert.equal(p.isOpen(), true);
        tap(cells()[0]);
        assert.equal(clicks.length, 1);
        assert.equal(p.isOpen(), false);
    } finally {
        cue().removeEventListener('click', onCue);
    }
});

test('X and Escape close it; Escape returns focus to the cue only when opened by key', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    document.querySelector('#tray-panel .tray-panel-close').click();
    assert.equal(p.isOpen(), false, 'X');

    p.open({ keyboard: true });
    assert.equal(document.activeElement, cells()[0], 'opened by key: focus on the first item');
    let gameSawEscape = false;
    const game = (e) => { if (e.key === 'Escape') gameSawEscape = true; };
    window.addEventListener('keydown', game);
    document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    window.removeEventListener('keydown', game);
    assert.equal(p.isOpen(), false, 'Escape');
    assert.equal(document.activeElement, cue(), 'focus back on the cue');
    assert.equal(gameSawEscape, false, 'the game does not also take the Escape');

    document.activeElement.blur();
    p.open();
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.notEqual(document.activeElement, cue(), 'opened by pointer: the cue does not take Space');
});

test('a press on something stacked above the shade closes the panel too', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    fire(document.getElementById('game'), 'pointerdown');
    assert.equal(p.isOpen(), false);
    assert.ok(!shadeUp());
});

test('startTrayPanel installs one window.trayPanel', () => {
    delete window.trayPanel;
    const a = tp.startTrayPanel(document, window);
    assert.equal(window.trayPanel, a);
    assert.equal(tp.startTrayPanel(document, window), a);
    delete window.trayPanel;
});

test('hud-lanes: the open panel counts as the dock, even when its top is above half height', () => {
    freshTray(['Key']);
    const p = freshPanel();
    p.open();
    window.innerWidth = 844;
    window.innerHeight = 390;
    const panel = document.getElementById('tray-panel');
    panel.getBoundingClientRect = () => ({ left: 400, right: 840, top: 60, bottom: 278, width: 440, height: 218 });
    assert.equal(lanes.measureHud(document, window).dockTop, 60);
    p.close();
    assert.equal(lanes.measureHud(document, window).dockTop, 390, 'closed (display none): no dock from it');
});

test('pixel-art rules: 2px borders, no radius, a 44px X, cells at least 44px, the game font', () => {
    const css = readFileSync(join(js, '../css/hud.css'), 'utf8');
    // hud.css is on the game page; inventory.css is not, so rules put there never apply
    const page = readFileSync(join(js, '../../../app/views/break_escape/games/show.html.erb'), 'utf8');
    assert.match(page, /css\/hud\.css/);
    assert.match(css, /#inventory-more\[data-count\]::before \{[^}]*display: none;/, 'the count replaces the chevron');
    const from = css.indexOf('#tray-panel {');
    const block = css.slice(from, css.indexOf('\n.inventory-slot {', from));
    assert.doesNotMatch(block, /border-radius:(?!\s*0;)/);
    assert.match(block, /#tray-panel \{[^}]*border: 2px solid/);
    assert.match(block, /\.tray-panel-close \{[^}]*width: max\(44px,[^}]*height: max\(44px,/);
    assert.match(block, /--tray-cell: max\(44px,/);
    assert.match(block, /\.tray-panel-item \{[^}]*width: var\(--tray-cell\);[^}]*height: var\(--tray-cell\);/);
    // The shade covers the screen, above every HUD control (objectives 1300) and under the panel
    const under = css.match(/#tray-panel-shade \{[^}]*\}/)[0];
    assert.match(under, /position: fixed;[^}]*inset: 0;/);
    assert.match(under, /z-index: 1310;/);
    assert.match(block, /#tray-panel \{[^}]*z-index: 1311;/);
    assert.match(block, /font-family: 'GNF'/);
    const src = readFileSync(join(js, 'ui/tray-panel.js'), 'utf8');
    assert.doesNotMatch(src, /innerHTML/);
    const focus = readFileSync(join(js, 'ui/hud-pointer-focus.js'), 'utf8');
    assert.match(focus, /'#tray-panel', '#tray-panel-shade'/, 'a mouse press on either does not take focus from the game');
});
