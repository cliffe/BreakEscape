// On compact screens the scenario clock (top: 92px, about 84px tall) sat on top of full-screen
// minigame text (the backup console's source names, the PIN display, the combination dial). While a
// minigame container is open hud.css now docks it as one short line at the top edge. These tests
// pin that rule: compact-only, keyed on the open container, one line with a capped label and whole
// digits, not under the doom bar, z-index untouched, and no rule for desktop. The behaviour itself
// rests on the live proof (screenshots), as with the other CSS pins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const hud = readFileSync(join(root, 'public/break_escape/css/hud.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const COMPACT = '@media (max-width: 899.98px), (max-height: 500px) {';
const SEL = 'body:not(:has(.doom-bar--on)):has(.minigame-container) #scenario-timer-display';

// The body of the compact media block that holds the open-minigame rules.
function dockBlock() {
    const start = hud.indexOf(`${COMPACT}\n    ${SEL} {`);
    assert.ok(start >= 0, 'compact open-minigame block missing');
    let depth = 0;
    for (let i = hud.indexOf('{', start); i < hud.length; i++) {
        if (hud[i] === '{') depth++;
        if (hud[i] === '}' && --depth === 0) return hud.slice(start, i + 1);
    }
    assert.fail('unbalanced block');
}

const rule = (block, selector) => {
    const i = block.indexOf(`${selector} {`);
    assert.ok(i >= 0, `rule missing: ${selector}`);
    return block.slice(i, block.indexOf('}', i));
};

test('compact open-minigame rule docks the clock at the top edge, above a titlebar', () => {
    const r = rule(dockBlock(), SEL);
    const m = r.match(/\btop:\s*(\d+)px/);
    assert.ok(m, 'dock rule has no top in px');
    assert.ok(Number(m[1]) <= 4, `top ${m[1]}px leaves the clock too low`);
    assert.match(r, /border-image:\s*none/);
    assert.match(r, /border-width:\s*2px/);
    assert.match(r, /white-space:\s*nowrap/);
});

test('one line on the 8px grid: label 8px, clock 16px, held text 8px', () => {
    const b = dockBlock();
    assert.match(rule(b, `${SEL}:not([style*="display: none"])`), /display:\s*flex\s*!important/);
    assert.match(rule(b, `${SEL} .scenario-timer-label`), /font-size:\s*8px/);
    assert.match(rule(b, `${SEL} .scenario-timer-clock`), /font-size:\s*16px/);
    assert.match(rule(b, `${SEL} .scenario-timer-clock.scenario-timer-clock--held`), /font-size:\s*8px/);
});

test('only the label gives way: ellipsis on the label, digits never shrink', () => {
    const b = dockBlock();
    const label = rule(b, `${SEL} .scenario-timer-label`);
    assert.match(label, /overflow:\s*hidden/);
    assert.match(label, /text-overflow:\s*ellipsis/);
    assert.match(label, /min-width:\s*0/);
    assert.match(rule(b, `${SEL} .scenario-timer-clock`), /flex:\s*none/);
});

test('one clock stays clear of a corner X (width cap); two clocks get the full width', () => {
    const b = dockBlock();
    assert.match(rule(b, SEL), /max-width:\s*calc\(\(100vw - 1\d\dpx\) \/ var\(--hud-zoom, 1\)\)/);
    assert.match(rule(b, `${SEL}:has(.scenario-timer-row2[style*="display: block"])`), /max-width:\s*calc\(100vw \/ var\(--hud-zoom, 1\) - 24px\)/);
});

test('a second clock joins the same line instead of stacking', () => {
    const b = dockBlock();
    assert.match(rule(b, `${SEL} .scenario-timer-row2[style*="display: block"]`), /display:\s*flex\s*!important/);
    assert.match(rule(b, `${SEL} .scenario-timer-row2`), /border-top:\s*0/);
});

test('the dock rule never changes z-index, pointer-events or the colour states', () => {
    assert.doesNotMatch(dockBlock(), /z-index|pointer-events|border-color|\bbackground\b/);
});

test('the dock never applies while the doom bar is on (its measuring pass would match it)', () => {
    assert.match(SEL, /:not\(:has\(\.doom-bar--on\)\)/);
    assert.ok(dockBlock().includes(SEL));
});

test('no open-minigame rule exists outside the compact media query (desktop unchanged)', () => {
    const all = [...hud.matchAll(/:has\(\.minigame-container\)\s+#scenario-timer-display/g)].length;
    const inBlock = [...dockBlock().matchAll(/:has\(\.minigame-container\)\s+#scenario-timer-display/g)].length;
    assert.ok(all > 0);
    assert.equal(all, inBlock);
});
