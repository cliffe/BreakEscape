// Mail review B1: with the red-flag meter on, the Send bar stays pinned on narrow screens.
// Resolves `position` through the stylesheet's cascade, @media rules included.
// Run with: node test/js/mail-send-bar-pinned.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, '../../public/break_escape/css/mail-client-minigame.css'), 'utf8');
const dom = new JSDOM(`<!doctype html><html><head><style>${css}</style></head><body>
<div class="mail-client"><div class="mail-composer"><div class="mail-compose-foot">
<div class="mail-redflag-meter"></div><div class="mail-compose-send-bar"></div></div></div></div></body></html>`);
const { document } = dom.window;

const mediaHolds = (query, { width, height }) => query.split(',').some((q) =>
    [...q.matchAll(/\((max|min)-(width|height):\s*(\d+)px\)/g)].length > 0 &&
    [...q.matchAll(/\((max|min)-(width|height):\s*(\d+)px\)/g)].every(([, m, axis, n]) => {
        const v = axis === 'width' ? width : height;
        return m === 'max' ? v <= Number(n) : v >= Number(n);
    }));
// Enough specificity for this sheet: ids, then classes/attributes/pseudo-classes.
const specificity = (sel) => (sel.match(/#[\w-]+/g)?.length || 0) * 100 +
    (sel.match(/\.[\w-]+|\[[^\]]*\]|:(?!:|has|not|is|where)[\w-]+/g)?.length || 0) * 10;

function position(el, size, props = ['position'], initial = 'static') {
    let best = { weight: -1, value: initial };
    const walk = (rules) => {
        for (const rule of rules) {
            if (rule.media) { if (mediaHolds(rule.media.mediaText, size)) walk(rule.cssRules); continue; }
            const value = props.map((p) => rule.style?.getPropertyValue(p)).find(Boolean);
            if (!value) continue;
            for (const sel of rule.selectorText.split(',')) {
                let hit = false;
                try { hit = el.matches(sel.trim()); } catch { /* a selector jsdom cannot read */ }
                if (hit && specificity(sel) >= best.weight) best = { weight: specificity(sel), value };
            }
        }
    };
    walk(document.styleSheets[0].cssRules);
    return best.value;
}

const bar = document.querySelector('.mail-compose-send-bar');
test('B1: with the meter on, the Send bar is sticky at 767px and narrower', () => {
    for (const size of [{ width: 390, height: 844 }, { width: 667, height: 375 }, { width: 767, height: 900 }]) {
        assert.equal(position(bar, size), 'sticky', `${size.width}x${size.height}`);
    }
});
test('B1: wider than that the footer is pinned and the bar sits still inside it', () => {
    const size = { width: 1920, height: 1080 };
    assert.equal(position(document.querySelector('.mail-compose-foot'), size), 'sticky');
    assert.equal(position(bar, size), 'static');
});

test('M2: at desktop size Contacts stays the panel it was; below that it takes the reader\'s place', () => {
    const panel = document.createElement('div');
    panel.className = 'mail-contacts-panel';
    document.querySelector('.mail-client').appendChild(panel);
    assert.equal(position(panel, { width: 1920, height: 1080 }), 'absolute');
    for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
        assert.equal(position(panel, size), 'static', `${size.width}x${size.height}`);
    }
});

test('on a short screen Create account starts below the header row, clear of the X', () => {
    const panel = document.createElement('div');
    panel.className = 'mail-create-panel';
    document.querySelector('.mail-client').appendChild(panel);
    const top = (size) => position(panel, size, ['top', 'inset'], 'auto').split(' ')[0];
    for (const size of [{ width: 667, height: 375 }, { width: 844, height: 390 }]) {
        assert.equal(top(size), '56px', `${size.width}x${size.height}`);
    }
    assert.equal(top({ width: 1920, height: 1080 }), '16px');
});

test('the where-to-look line takes its own row under the blanks', () => {
    const row = document.createElement('div');
    row.className = 'mail-compose-blanks';
    row.innerHTML = '<p class="mail-blank-gate"></p>';
    document.querySelector('.mail-composer').appendChild(row);
    assert.equal(position(row.firstChild, { width: 1920, height: 1080 }, ['flex-basis'], 'auto'), '100%');
});
