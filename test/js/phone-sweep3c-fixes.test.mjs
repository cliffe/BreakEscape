// Phone sweep 3c (phone group 12): one test per fault fixed.
// Run with: node test/js/phone-sweep3c-fixes.test.mjs
// PHONE_SWEEP3C_ROOT points the same checks at another tree (to see them fail without the fixes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const root = process.env.PHONE_SWEEP3C_ROOT || join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => readFileSync(join(root, 'public/break_escape', p), 'utf8');
const css = (name) => read(`css/${name}.css`).replace(/\/\*[\s\S]*?\*\//g, '');

// Top-level blocks of a sheet as [header, body], braces matched
function blocks(text) {
    const out = [];
    let depth = 0, start = 0, open = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '{') { if (depth++ === 0) open = i; }
        else if (text[i] === '}' && --depth === 0) {
            out.push([text.slice(start, open).trim(), text.slice(open + 1, i)]);
            start = i + 1;
        }
    }
    return out;
}
const media = (text, query) => blocks(text).filter(([h]) => h === `@media ${query}`).map(([, b]) => b).join('\n');
const base = (text) => blocks(text).filter(([h]) => !h.startsWith('@')).map(([h, b]) => `${h} {${b}}`).join('\n');
function rule(text, selector) {
    const found = blocks(text).filter(([h]) => h.split(',').map((s) => s.trim()).includes(selector));
    return found.map(([, b]) => b).join('\n');
}
function has(text, selector, ...decls) {
    const body = rule(text, selector);
    for (const d of decls) {
        const [prop, value] = d.split(/:\s*/);
        const re = new RegExp(`(?:^|[;\\n{])\\s*${prop}:\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:;|$)`, 'm');
        assert.match(body, re, `${selector} { ${d} }`);
    }
}

// The real scenes in jsdom: the modules are copied out so node reads them as ES modules
const dir = mkdtempSync(join(tmpdir(), 'phone-sweep3c-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/sheet-marker/sheet-marker-minigame.js', 'minigames/sheet-marker/sheet-marker-model.js',
    'minigames/sheet-marker/sheet-marker-defaults.js', 'utils/npc-headshot.js', 'utils/author-html.js',
    'minigames/shared-desk/shared-desk-model.js', 'minigames/shared-desk/shared-desk-minigame.js',
    'minigames/shared-desk/shared-desk-week-model.js', 'minigames/shared-desk/shared-desk-week-minigame.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'systems/phish-rules.js', 'utils/pc-monitor.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/scroll-cue.js', 'ui/modal-stack.js',
    'systems/global-writer.js',
    'minigames/blockchain-explorer/mixer-match-board.js', 'minigames/blockchain-explorer/mixer-match-model.js',
    'minigames/network-segmentation-map/network-segmentation-map-minigame.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), read(`js/${rel}`));
}
const load = (rel) => import(pathToFileURL(join(dir, rel)).href);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};

// Swap members of an element prototype for the length of one test (jsdom has no layout)
async function withProto(members, fn) {
    const proto = window.HTMLElement.prototype;
    const before = Object.keys(members).map((k) => [k, Object.getOwnPropertyDescriptor(proto, k)]);
    for (const [k, d] of Object.entries(members)) Object.defineProperty(proto, k, { configurable: true, ...d });
    try { return await fn(); } finally {
        for (const [k, d] of before) { if (d) Object.defineProperty(proto, k, d); else delete proto[k]; }
    }
}
const method = (value) => ({ value, writable: true });
const rect = (top, bottom) => ({ left: 0, right: 100, width: 100, top, bottom, height: bottom - top });
const click = (sel) => {
    const n = document.querySelector(sel);
    assert.ok(n, `missing ${sel}`);
    n.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true }));
};

async function framework(name, path, exportName) {
    const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
    const mod = await load(path);
    window.MinigameFramework = FW;
    FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
    FW.registerScene(name, mod[exportName]);
    return FW;
}

// Fault P66: the reason a jot was refused sat on the pad, far below the view on a phone
test('P66: a refused jot puts one note row under the picked row until the next accepted toggle', async () => {
    const FW = await framework('sheet-marker', 'minigames/sheet-marker/sheet-marker-minigame.js', 'SheetMarkerMinigame');
    document.body.innerHTML = '';
    FW.startMinigame('sheet-marker', null, { mode: 'taker', write() {}, landedGlobal: 'x', ringCooldownMs: 0, onComplete() {} });
    const scene = FW.currentMinigame;
    click('[data-key="row-0"]');
    for (const k of ['payrollNumber', 'dob', 'postcode', 'department']) click(`[data-key="cell-${k}"]`);
    assert.equal(document.querySelectorAll('tr.smk-refuse-row').length, 0);
    click('[data-key="cell-mobile"]');
    const rows = document.querySelectorAll('tr.smk-refuse-row');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].previousElementSibling, document.querySelector('tr.smk-row-picked'));
    const refusal = document.querySelector('.smk-pad-msg-bad').textContent;
    assert.ok(refusal);
    assert.equal(rows[0].querySelector('.smk-refuse-note').textContent, refusal);
    click('[data-key="cell-dob"]');
    assert.equal(document.querySelectorAll('tr.smk-refuse-row').length, 0);

    // With a mouse the row is display:none, so the note has no box and nothing may scroll
    click('[data-key="cell-mobile"]');   // accepted: a line is free again
    const calls = [];
    await withProto({ scrollIntoView: method(function () { calls.push(this.className); }) }, () => {
        click('[data-key="cell-startDate"]');   // refused; jsdom gives no client rects
        assert.doesNotThrow(() => scene.showRefusal());
        assert.ok(!calls.includes('smk-refuse-note'));
    });
    FW.currentMinigame.requestClose();
});

// Faults P66 and P65: the note must be touch only, and the names must stay in view when panned
test('P65/P66: the note row is touch only and the first column is sticky', () => {
    const sheet = css('sheet-marker-minigame');
    has(base(sheet), '.smk-refuse-row', 'display: none');
    has(media(sheet, '(pointer: coarse)'), '.smk-refuse-row', 'display: table-row');
    has(media(sheet, '(pointer: coarse), (max-width: 900px)'),
        '.smk-sheet tr > :first-child:not(.smk-refuse-cell)', 'position: sticky', 'left: -2px');
});

const mixer = {
    mixer: { name: 'pool', feePercent: 1.5, minHoldHours: 6 },
    deposits: [{ id: 'a', wallet: 'wA', amount: 2400000, time: '2025-07-14T21:40Z', required: true }],
    withdrawals: [{ id: 'a_ok', slot: '4471', amount: 2364000, time: '2025-07-15T04:20Z' }]
};
async function mixerBoard() {
    const { MixerMatchBoard } = await load('minigames/blockchain-explorer/mixer-match-board.js');
    const gameContainer = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(gameContainer);
    const scene = { gameContainer, addEventListener: (el, e, f) => el.addEventListener(e, f) };
    return { board: new MixerMatchBoard(scene, mixer), root: gameContainer };
}
const tops = new WeakMap();
const scrollTop = { get() { return tops.get(this) || 0; }, set(v) { tops.set(this, v); } };
const shown = method(() => [rect(0, 10)]);   // jsdom has no layout: say every box is on screen

// Fault P100: every pick rebuilt the board and jumped it back to the top
test('P100: the board and its body keep their scroll place across a render', () => withProto({ scrollTop, getClientRects: shown }, async () => {
    const { board, root: box } = await mixerBoard();
    board.render();
    const old = box.querySelector('.bce-mx');
    old.scrollTop = 320;
    box.querySelector('.bce-mx-body').scrollTop = 45;
    board.render();
    assert.notEqual(box.querySelector('.bce-mx'), old, 'rebuilt');
    assert.equal(box.querySelector('.bce-mx').scrollTop, 320);
    assert.equal(box.querySelector('.bce-mx-body').scrollTop, 45);
}));

// Fault P100: the pinned reply could cover the card just tapped; elsewhere the view must not move
test('P100: the board scrolls only when a sticky reply covers the tapped card', () => withProto({ scrollTop }, async () => {
    const { board, root: box } = await mixerBoard();
    board.render();
    const real = globalThis.getComputedStyle;
    let position = 'sticky', cardBottom = 330;
    const run = () => {
        const pane = box.querySelector('.bce-mx');
        pane.scrollTop = 100;
        board.tapped = { kind: 'dep', id: 'a' };
        board.keepTappedClear(pane);
        return pane.scrollTop;
    };
    globalThis.getComputedStyle = () => ({ position });
    try {
        await withProto({
            getBoundingClientRect: method(function () {
                if (this.classList.contains('bce-mx')) return rect(50, 360);
                return this.classList.contains('bce-mx-feedback') ? rect(300, 360) : rect(cardBottom - 60, cardBottom);
            })
        }, () => {
            assert.equal(run(), 138, 'covered by 30px, plus 8px of air');
            cardBottom = 280;
            assert.equal(run(), 100, 'already clear');
            cardBottom = 90;
            assert.equal(run(), 72, 'pushed 20px above the top, plus 8px of air');
            cardBottom = 330; position = 'static';
            assert.equal(run(), 100, 'reply not pinned');
        });
    } finally { globalThis.getComputedStyle = real; }
}));

// Fault P100: the reply sat far down the board, and a one-line reply stood 58px tall
test('P100: on a short screen the reply is pinned to the bottom and only as tall as its text', () => {
    has(media(css('blockchain-explorer-minigame'), '(max-height: 500px)'),
        '.bce-mx-feedback', 'position: sticky', 'bottom: 0', 'min-height: 0');
});

// m06 play, 24 Dec: on a phone each column scrolls by itself, so each keeps its place, and says when more lies below
test('tracer phone rows: the deposits keep their place; the details only while they are the same deposit\'s', () => withProto({ scrollTop, getClientRects: shown }, async () => {
    const { board, root: box } = await mixerBoard();
    board.render();
    const ids = [...box.querySelectorAll('[data-dep]')].map(c => c.dataset.dep);
    board.selected = ids[0];
    board.render();
    box.querySelector('.bce-mx-in .bce-mx-list').scrollTop = 30;
    box.querySelector('.bce-mx-mid').scrollTop = 25;
    board.render();
    assert.equal(box.querySelector('.bce-mx-in .bce-mx-list').scrollTop, 30);
    assert.equal(box.querySelector('.bce-mx-mid').scrollTop, 25);
    board.selected = 'another';
    board.render();
    assert.equal(box.querySelector('.bce-mx-mid').scrollTop, 0, 'a new deposit reads from its top');
    // Tips open on an upright phone hide the columns, and a hidden box reads 0: closing them loses no one's place
    const list = box.querySelector('.bce-mx-in .bce-mx-list');
    list.scrollTop = 0;
    list.getClientRects = () => [];
    board.render();
    assert.equal(box.querySelector('.bce-mx-in .bce-mx-list').scrollTop, 30);
}));

test('tracer phone rows: the cues take their line before a list is put back, so one left at its end stays there', async () => {
    const src = read('js/minigames/blockchain-explorer/mixer-match-board.js');
    const render = src.slice(src.indexOf('    render() {'), src.indexOf('    attachCues() {'));
    assert.ok(render.indexOf('this.attachCues()') > 0);
    assert.ok(render.indexOf('this.attachCues()') < render.indexOf('el.scrollTop = this.scrolls[sel]'));
});

test('tracer phone rows: a cue on each box that scrolls, one set at a time, none left once closed', async () => {
    const { board, root: box } = await mixerBoard();
    const real = globalThis.getComputedStyle;
    globalThis.getComputedStyle = (el) => ({ position: 'static', overflowY: el.classList.contains('bce-mx-list') ? 'auto' : 'visible' });
    try {
        board.render();
        board.render();
        const cues = [...box.querySelectorAll('.scroll-cue-below')];
        assert.equal(cues.length, 2);
        assert.ok(cues.every(c => c.parentElement.classList.contains('bce-mx-list')));
        board.dropCues();
        assert.equal(box.querySelectorAll('.scroll-cue-below').length, 0);
    } finally { globalThis.getComputedStyle = real; }
    assert.match(read('js/minigames/blockchain-explorer/blockchain-explorer-minigame.js'),
        /cleanup\(\) \{\s*this\._mixerBoard\?\.dropCues\(\);[^\n]*\n\s*super\.cleanup\(\);/);
});

test('tracer phone rows: held sideways the columns share the screen, cards and buttons are 44px', () => {
    const block = media(css('blockchain-explorer-minigame'), '(max-height: 500px) and (min-width: 640px), (max-width: 600px)');
    has(block, '.bce-mx-card', 'min-height: 44px', 'box-sizing: border-box');
    has(block, '.bce-mx-help-btn', 'min-height: 44px');
    has(block, '.bce-mx-files-btn', 'min-height: 44px');
    const wide = media(css('blockchain-explorer-minigame'), '(max-height: 500px) and (min-width: 640px)');
    has(wide, '.bce-mx', 'display: grid', 'overflow: hidden');
    has(wide, '.bce-mx-body', 'display: contents');
});

// Fault P67 and the ca17 opening: the task line is never behind the button row, and opening scrolls nothing
test('P67: the desk opens unscrolled, with the task above the desk and its button row not pinned', async () => {
    const FW = await framework('shared-desk', 'minigames/shared-desk/shared-desk-minigame.js', 'SharedDeskMinigame');
    const calls = [];
    await withProto({
        scrollIntoView: method(function () { calls.push(this.className); }),
        getBoundingClientRect: method(function () {
            if (this.classList.contains('shd-line')) return rect(190, 230);
            if (this.classList.contains('shd-actions')) return rect(200, 250);
            return rect(0, 0);
        })
    }, async () => {
        document.body.innerHTML = '';
        await FW.startMinigame('shared-desk', null, {
            layers: [{ id: 'l', label: 'Layer' }],
            items: [{ id: 'note', kind: 'note', label: 'Note', look: 'A password.', send: true }],
            prizes: [{ item: 'note', lands: true, summary: 'In.' }],
            leave: { label: 'Log off', summary: 'Nothing.' },
            write() {}, onComplete() {}
        });
        await new Promise((done) => setTimeout(done, 30));
        assert.deepEqual(calls, [], 'nothing scrolls on opening');
        assert.ok(document.querySelector('.shd-panel.shd-opening .shd-line'));
        document.querySelector('[data-item-id="note"]').click();
        assert.equal(document.querySelector('.shd-panel.shd-opening'), null, 'a pick puts the panel back below');
        FW.currentMinigame.cleanup?.();
    });
    has(css('shared-desk-minigame'), '.shd-panel.shd-opening', 'order: -1');
    has(css('shared-desk-minigame'), '.shd-look.shd-opening .shd-actions', 'position: static');
});

// Fault P68: the monitor X reached only 38px on touch; the PC file viewer must keep its own
test('P68: the bigger X is for the shared desk on touch screens only', () => {
    const sheet = css('shared-desk-minigame');
    const selector = '[data-minigame="shared-desk"] .pc-monitor-bezel > .pc-monitor-close::after';
    has(media(sheet, '(pointer: coarse)'), selector, 'inset: -20px -14px -12px -14px');
    assert.equal(rule(base(sheet), selector), '');
});

// Fault P69: the X was drawn over the end of "Code device"
test('P69: the code device title leaves room for the X', () => {
    has(base(css('code-device-minigame')),
        '.device-frame.code-device > .device-frame-title > .code-device-title-text', 'padding-right: 44px');
});

// Fault P91: the old pad ran 26px below the triangle and took taps meant for the marker below
test('P91: marker tap pads are 44px, clear of the label below, and a tap just above the lower marker is its own', async () => {
    const { NetworkSegmentationMapMinigame: Map } =
        await load('minigames/network-segmentation-map/network-segmentation-map-minigame.js');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const y = 100;
    const pads = [y, y + 46].map((at) => {
        const r = Map.prototype._svgWarning.call({}, svg, ns, 200, at).querySelector('rect');
        return { top: +r.getAttribute('y'), height: +r.getAttribute('height'), at };
    });
    for (const p of pads) {
        assert.equal(p.height, 44);
        assert.equal(p.top, p.at - 22);
    }
    // The triangle's centre is at y - 2
    const tap = (y + 46 - 2) - 18;
    const hit = pads.map((p) => tap >= p.top && tap <= p.top + p.height);
    assert.deepEqual(hit, [false, true]);
    // The upper rule's label is drawn down to y + 24: the lower pad starts under it
    assert.ok(pads[1].top >= y + 24);
});

// Fault P90: the open "How to use" text overlapped the bottom 8px of its row, which would not close it
test('P90: on touch the open How to use summary has no bottom overlap', () => {
    has(media(css('scanner-panel'), '(pointer: coarse)'),
        '.scanner-panel .scan-instructions[open] summary', 'margin-bottom: 0');
});

// Fault: a fight tip read a word short at three lines, with room free below it
test('fight tip: the lane\'s line limit (four without it) only under the scoped query, two stay at 320px tall', () => {
    const sheet = css('npc-barks');
    // from 381px high: at 667x375 a four-line card is taller than its lane and never shows (P133)
    const query = '(orientation: landscape) and (min-height: 381px) and (max-height: 500px)';
    const selector = 'body.hud-compact.hud-fight:not(:has(#npc-speech-container .npc-bark)) .npc-bark--phone .npc-bark-text';
    // P134: as many lines as fit the lane budget (ui/hud-lanes.js sets the property), four without it
    has(media(sheet, query), selector, '-webkit-line-clamp: var(--fight-text-lines, 4)', 'line-clamp: var(--fight-text-lines, 4)', 'line-height: 1.2');
    assert.equal(sheet.split(selector).length - 1, 1, 'nowhere else');
    has(media(sheet, '(orientation: landscape) and (max-height: 340px)'),
        'body.hud-compact.hud-fight .npc-bark--phone .npc-bark-text', '-webkit-line-clamp: 2', 'line-clamp: 2');
});

// Fault: with the tide bar up on a short sideways phone the toast covered the player
test('lodge toast: applyLanes sets the slim class only with the tide bar up on a short sideways screen', async () => {
    const { applyLanes, TIDE_SHORT_CLASS } =
        await import(pathToFileURL(join(root, 'public/break_escape/js/ui/hud-lanes.js')).href);
    assert.equal(TIDE_SHORT_CLASS, 'hud-tide-short');
    const slim = ({ w = 844, h = 390, card = false, fight = false, boss = false, bar = true } = {}) => {
        const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
        Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
        Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
        win.Element.prototype.getBoundingClientRect = function () {
            const [left, top, right, bottom] = this._r || [0, 0, 0, 0];
            return { left, top, right, bottom, width: right - left, height: bottom - top };
        };
        const doc = win.document;
        const add = (props, box) => {
            const el = Object.assign(doc.createElement('div'), props);
            el._r = box;
            doc.body.append(el);
            return el;
        };
        if (bar) add({ id: 'doom-bar', className: 'doom-bar--on' }, [8, 56, 400, 84]);
        if (card) add({ className: 'doom-card doom-card--on' }, [8, 90, 300, 200]);
        if (boss) add({ id: 'boss-bar', className: 'boss-bar--on' }, [0, 0, 0, 0]);
        if (fight) doc.body.classList.add('hud-fight');
        add({ id: 'notification-container' });
        applyLanes(doc, win);
        const on = doc.body.classList.contains(TIDE_SHORT_CLASS);
        win.close();
        return on;
    };
    assert.equal(slim(), true);
    assert.equal(slim({ bar: false }), false, 'no tide bar');
    assert.equal(slim({ card: true }), false, 'card open');
    assert.equal(slim({ fight: true }), false, 'in a fight');
    assert.equal(slim({ boss: true }), false, 'boss bar');
    assert.equal(slim({ w: 1280, h: 720 }), false, 'desktop');
});

test('P120: the comparison panes\' SCROLL cues stick while the console scrolls', () => {
    const m = media(css('drug-library-integrity-minigame'), '(max-height: 500px)');
    has(m, '.dli-diff-split', 'overflow: visible');
    has(m, '.dli-diff-split .scroll-cue', 'position: sticky', 'top: 0');
});

test('P121: the password guesser\'s title bar, with its X, stays in view on phone sizes', () => {
    has(media(css('password-guesser-minigame'), '(max-width: 600px), (max-height: 500px)'),
        '.epr-gs-root .epr-gs-bar', 'position: sticky', 'top: -16px');
    has(media(css('password-guesser-minigame'), '(max-width: 600px), (max-height: 500px)'),
        '.epr-gs-root .epr-gs-row', 'scroll-margin-top: 48px');
});

test('P122: on a small sideways phone every historian rack shows above the pinned button', () => {
    const m = media(css('scada-historian-minigame'), '(max-width: 600px) and (orientation: landscape) and (max-height: 500px)');
    has(m, '.sh-left-panel', 'flex-flow: row wrap');
    has(m, '.sh-left-panel .sh-panel-section-title', 'display: none');
    has(m, '.sh-annotate-box', 'flex: 0 0 100%');
});

// Review M1: the lanes measure a copy of the toast in a host on body, so the slim form must reach that copy,
// and a height measured before the class came on must not be reused after it
test('slim tide toast: the measuring copy slims with it, and the height cache knows the class', () => {
    const sheet = css('notifications');
    const slim = sheet.match(/body\.hud-tide-short[^{]*/g);
    assert.ok(slim.length >= 10);
    for (const s of slim) assert.match(s, /:is\(#notification-container, \[data-hud-measure\]\)/);
    assert.match(read('js/ui/hud-lanes.js'), /const key = `[^\n]*classList\.contains\(TIDE_SHORT_CLASS\)/);
});

test('review m2, n1, n2: toast targets reach 40px; struck names stay hatched and focus stops clear of them', () => {
    const slim = 'body.hud-tide-short :is(#notification-container, [data-hud-measure])';
    const sheet = css('notifications');
    assert.ok(sheet.includes(`${slim} .notification-close::after {\n    content: '';\n    position: absolute;\n    inset: -13px;`));
    assert.ok(sheet.includes(`${slim} .notification-action::after {\n    content: '';\n    position: absolute;\n    inset: -13px 0;`));
    const marker = css('sheet-marker-minigame');
    assert.match(marker, /\.smk-struck:first-child:not\(\.smk-refuse-cell\) \{ background: [^}]*repeating-linear-gradient/);
    assert.match(marker, /\.smk-sheet-wrap \{ scroll-padding-left: 140px; \}/);
});
