// CyberChef in the workstation popup on a phone: the vendored page carries a Break Escape
// style block that overrides the split panes' fixed minimum widths on narrow touch screens.
// Run with: node test/js/cyberchef-phone-layout.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const chef = readFileSync(join(root, 'public/break_escape/assets/cyberchef/CyberChef_v10.19.4.html'), 'utf8');
const block = (chef.match(/<style id="be-phone-layout">([\s\S]*?)<\/style>/) || [])[1] || '';
const width = (id) => Number((block.match(new RegExp(`#${id} \\{ width: (\\d+)% !important`)) || [])[1]);

test('the phone layout block follows CyberChef\'s own sheet, so its rules win', () => {
    assert.ok(block, 'style block present');
    assert.ok(chef.indexOf('be-phone-layout') > chef.indexOf('href="assets/main.css"'), 'after main.css');
});

test('every rule sits inside a touch-only, narrow-only media query (desktop is stock)', () => {
    const outside = block.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').trim();
    assert.equal(outside, '');
    const queries = block.match(/@media[^{]*/g);
    assert.equal(queries.length, 4);
    for (const q of queries) assert.match(q, /\(pointer: coarse\) and \(max-width: \d+px\)/);
});

test('the three panes share the full width, with Recipe the widest', () => {
    const [ops, recipe, io] = ['operations', 'recipe', 'IO'].map(width);
    assert.equal(ops + recipe + io, 100);
    assert.ok(recipe >= ops && recipe >= io);
});

test('pane widths leave CyberChef\'s "maximise output" alone', () => {
    for (const m of block.matchAll(/^(.*#(?:operations|recipe|IO)\b.*)\{/gm)) {
        for (const sel of m[1].split(',')) assert.match(sel, /body:not\(\.output-maximised\)/);
    }
});

test('a sideways or upright phone gives the encoding bars\' room to the text, except in a maximised output', () => {
    const rules = block.match(/^.*\.cm-status-bar \{ display: none !important; \}$/gm) || [];
    assert.equal(rules.length, 2);
    for (const r of rules) assert.match(r, /^body:not\(\.output-maximised\) /);
    assert.match(block, /\(max-width: 999px\) and \(max-height: 500px\) \{\s*body:not\(\.output-maximised\) \.cm-status-bar/);
});

// The page's own script against CyberChef's list, with a stand-in for its handler (dblclick on the row adds it)
function page() {
    const script = (chef.match(/<script id="be-phone-popover">([\s\S]*?)<\/script>/) || [])[1] || '';
    const { window } = new JSDOM(`<body><div id="operations"><ul class="op-list"><li class="operation">From <b>Base64</b></li><li class="operation">From Hex</li></ul></div>
        <ul id="edit-favourites-list" class="op-list"><li class="operation">Magic</li></ul></body>`, { runScripts: 'outside-only' });
    window.eval(script);
    const doc = window.document;
    const added = [];
    let clock = 10000;
    window.Date.now = () => clock;
    doc.body.addEventListener('dblclick', (e) => { if (e.target.matches('.op-list li.operation')) added.push(e.target.textContent); });
    const fire = (el, type, extra = {}) => {
        const e = new window.MouseEvent(type, { bubbles: true, cancelable: true });
        Object.assign(e, extra);
        el.dispatchEvent(e);
    };
    const press = (el, pointerType) => { fire(el, 'pointerdown', { pointerType }); fire(el, 'click'); };
    const [b64, hex] = doc.querySelectorAll('#operations li');
    return { doc, added, press, fire, b64, hex, fav: doc.querySelector('#edit-favourites-list li'), wait: (ms) => { clock += ms; } };
}

test('one tap adds the operation, also when it lands on the letters a search wrapped', () => {
    const p = page();
    p.press(p.b64.querySelector('b'), 'touch');
    assert.deepEqual(p.added, ['From Base64']);
    assert.ok(p.doc.body.classList.contains('be-op-added'), 'its help stays out of the way');
});

test('a quick double-tap adds it once; a second tap later adds it again; another operation adds at once', () => {
    const p = page();
    p.press(p.b64, 'touch'); p.wait(200); p.press(p.b64, 'touch'); p.fire(p.b64, 'dblclick');
    assert.deepEqual(p.added, ['From Base64']);
    p.wait(100); p.press(p.hex, 'touch');
    assert.deepEqual(p.added, ['From Base64', 'From Hex']);
    p.wait(900); p.press(p.hex, 'touch');
    assert.deepEqual(p.added, ['From Base64', 'From Hex', 'From Hex']);
});

test('a mouse keeps CyberChef\'s own way: a click adds nothing, a double-click adds once', () => {
    const p = page();
    p.press(p.b64, 'mouse');
    assert.deepEqual(p.added, []);
    p.press(p.b64, 'mouse'); p.fire(p.b64, 'dblclick');
    assert.deepEqual(p.added, ['From Base64']);
    assert.ok(!p.doc.body.classList.contains('be-op-added'));
});

test('a swipe (no click) and the favourites editor add nothing', () => {
    const p = page();
    p.fire(p.b64, 'pointerdown', { pointerType: 'touch' });
    p.press(p.fav, 'touch');
    assert.deepEqual(p.added, []);
});

test('an operation\'s name can be tapped or double-clicked anywhere, and its help stays out of the way', () => {
    // A search wraps the matching letters in <b>, and CyberChef only adds when the row itself is hit.
    // True with a mouse as well, so this rule is not touch-only.
    assert.match(chef, /<style id="be-op-name">\.op-list li\.operation b \{ pointer-events: none; \}<\/style>/);
    assert.match(block, /\.popover \{ position: fixed !important; transform: none !important;[^}]*bottom: 4px !important/);
    // The script only sets a class; the rule that hides the popover is touch-only like the rest.
    assert.match(block, /\.be-op-added \.popover \{ display: none !important; \}/);
});

// A finger on a recipe step: hold to drag, swipe to scroll, X to remove. The list object stands in for the bundled Sortable.
async function recipe() {
    const script = (chef.match(/<script id="be-step-touch">([\s\S]*?)<\/script>/) || [])[1] || '';
    const { window } = new JSDOM(`<body><ul class="op-list"><li class="operation">To Hex</li></ul>
        <ul id="rec-list"><li class="operation"><div class="op-title">To Hex</div></li></ul></body>`, { runScripts: 'outside-only' });
    const doc = window.document;
    const rec = doc.querySelector('#rec-list'), ops = doc.querySelector('.op-list');
    const sortable = () => ({ options: { delay: 0, delayOnTouchOnly: false, touchStartThreshold: 1, filter: '.arg' }, nativeDraggable: true });
    rec.Sortable1700000000000 = sortable();
    ops.Sortable1700000000000 = sortable();
    let clock = 10000;
    window.Date.now = () => clock;
    window.eval(script);
    if (doc.readyState !== 'loading') doc.dispatchEvent(new window.Event('DOMContentLoaded'));
    else await new Promise((r) => doc.addEventListener('DOMContentLoaded', r));
    // CyberChef's own handler: a double-click whose target is the step removes it
    doc.body.addEventListener('dblclick', (e) => { if (e.target.matches('#rec-list li.operation')) e.target.remove(); });
    const press = (el, pointerType) => {
        const e = new window.MouseEvent('pointerdown', { bubbles: true });
        Object.assign(e, { pointerType });
        el.dispatchEvent(e);
    };
    const add = async (name) => {
        rec.insertAdjacentHTML('beforeend', `<li class="operation"><div class="op-title">${name}</div></li>`);
        await new Promise((r) => setTimeout(r));
    };
    const steps = () => [...rec.querySelectorAll('.op-title')].map((e) => e.textContent);
    return { window, doc, rec, ops, sortable, press, add, steps, wait: (ms) => { clock += ms; } };
}

test('a finger or a pen must hold still before a step or an operation drags; a mouse drags at once', async () => {
    const p = await recipe();
    const all = [p.rec, p.ops].map((list) => list.Sortable1700000000000.options);
    for (const type of ['touch', 'pen']) {
        p.press(p.rec.querySelector('li'), type);
        for (const o of all) assert.ok(o.delay >= 200 && o.delay <= 500, type);
    }
    p.press(p.rec.querySelector('li'), 'mouse');
    for (const o of all) assert.deepEqual([o.delay, o.delayOnTouchOnly, o.touchStartThreshold], [0, false, 1], 'as CyberChef has it');
    assert.equal(all[0].filter, '.arg, .be-step-remove');
    assert.equal(all[1].filter, '.arg', 'only the recipe has remove buttons');
});

test('a finger may tremble by the same 8 px on every phone, whatever Sortable does with the setting', async () => {
    const p = await recipe();
    p.window.devicePixelRatio = 3;
    // The bundled Sortable's own sum: it divides by the pixel ratio only where it uses the browser's dragging
    const slop = (s) => Math.floor(s.options.touchStartThreshold / ((s.nativeDraggable && p.window.devicePixelRatio) || 1));
    for (const native of [true, false]) {
        const s = p.rec.Sortable1700000000000 = { ...p.sortable(), nativeDraggable: native };
        p.press(p.rec, 'touch');
        assert.equal(slop(s), 8, `nativeDraggable ${native}`);
        s.options.touchStartThreshold = 4; // Firefox, on every press
        assert.equal(slop(s), 8);
        p.press(p.rec, 'mouse');
        assert.equal(s.options.touchStartThreshold, 4, 'a mouse gets Sortable\'s own value');
    }
});

test('a list CyberChef builds again later gets the hold at the next press', async () => {
    const p = await recipe();
    p.press(p.doc.body, 'touch');
    p.rec.Sortable1700000000000 = p.sortable();
    p.press(p.rec, 'touch');
    assert.ok(p.rec.Sortable1700000000000.options.delay > 0);
});

test('after a change of favourites the recipe has two Sortables: the one out of reach still follows the finger', async () => {
    const p = await recipe();
    const old = p.rec.Sortable1700000000000.options;
    p.press(p.ops, 'mouse');
    p.rec.Sortable1700000000000 = p.sortable();
    p.press(p.rec, 'touch');
    assert.ok(old.delay >= 200 && old.touchStartThreshold >= 8, 'a finger holds');
    p.press(p.rec, 'mouse');
    assert.deepEqual([old.delay, old.touchStartThreshold], [0, 1], 'a mouse does not');
});

test('a remove button that comes up under the finger does nothing until it is pressed itself', async () => {
    const p = await recipe();
    const button = p.rec.querySelector('.be-step-remove');
    const click = () => button.dispatchEvent(new p.window.MouseEvent('click', { bubbles: true, detail: 1 }));
    p.press(p.rec.querySelector('.op-title'), 'touch'); click();
    assert.deepEqual(p.steps(), ['To Hex']);
    p.press(button, 'touch'); click();
    assert.deepEqual(p.steps(), []);
});

test('the option names and the double-click removal the script relies on are in the bundled CyberChef', () => {
    const main = readFileSync(join(root, 'public/break_escape/assets/cyberchef/assets/main.js'), 'utf8');
    for (const s of ['"Sortable"+(new Date).getTime()', 'this.options.touchStartThreshold/(this.nativeDraggable&&window.devicePixelRatio||1)', 'filter:".arg"',
        '"#rec-list li.operation","dblclick",this.recipe.operationDblclick']) assert.ok(main.includes(s), s);
});

test('every step gets one remove button; it removes that step, and a quick second tap spares the next', async () => {
    const p = await recipe();
    await p.add('From Hex'); await p.add('ROT13');
    const buttons = () => [...p.rec.querySelectorAll('.be-step-remove')];
    assert.equal(buttons().length, 3);
    assert.equal(buttons()[1].getAttribute('aria-label'), 'Remove From Hex');
    buttons()[0].click();
    assert.deepEqual(p.steps(), ['From Hex', 'ROT13']);
    p.wait(200); buttons()[0].click();
    assert.deepEqual(p.steps(), ['From Hex', 'ROT13']);
    p.wait(600); buttons()[0].click();
    assert.deepEqual(p.steps(), ['ROT13']);
});

test('a touch on an operation clears CyberChef\'s "last touch ended outside" note; a mouse press leaves it', async () => {
    const p = await recipe();
    let cleared = 0;
    p.rec.addEventListener('dragover', () => { cleared++; });
    p.press(p.ops.querySelector('li'), 'mouse');
    assert.equal(cleared, 0);
    p.press(p.ops.querySelector('li'), 'touch');
    assert.equal(cleared, 1);
});

test('the remove button and the held step\'s outline show once touch is in use, never for a mouse alone', async () => {
    const css = (chef.match(/<style id="be-step-remove">([\s\S]*?)<\/style>/) || [])[1] || '';
    const rules = css.trim().split('\n');
    assert.equal(rules[0], '.be-step-remove { display: none; }');
    assert.ok(rules.length > 1 && rules.slice(1).every((r) => r.startsWith('.be-touch ')), css);
    assert.match(css, /width: 44px; height: 44px;/);
    assert.match(css, /\.be-touch \.sortable-chosen \{ outline: 2px/);
    const p = await recipe();
    p.press(p.rec, 'mouse');
    assert.ok(!p.doc.body.classList.contains('be-touch'));
    p.press(p.rec, 'touch');
    assert.ok(p.doc.body.classList.contains('be-touch'));
    // A laptop with both: pressing the button with the mouse must not hide it under the pointer
    p.press(p.rec.querySelector('.be-step-remove'), 'mouse');
    assert.ok(p.doc.body.classList.contains('be-touch'));
});
