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
