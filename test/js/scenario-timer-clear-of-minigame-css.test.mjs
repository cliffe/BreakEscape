// On compact screens the scenario clock (top: 92px, about 84px tall) sat on top of full-screen
// minigame text (the backup console's source names, the PIN display, the combination dial). While a
// minigame container is open hud.css now docks it as one short line at the top edge. These tests
// pin that rule: compact-only, keyed on the open container, one line, z-index untouched, and no
// rule for desktop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const hud = readFileSync(join(root, 'public/break_escape/css/hud.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const COMPACT = '@media (max-width: 899.98px), (max-height: 500px) {';
const SEL = 'body:not(.has-doom-top):has(.minigame-container) #scenario-timer-display';

// The body of the compact media block that holds the open-minigame rules.
function dockBlock() {
    const start = hud.indexOf(`${COMPACT}\n    ${SEL} {`);
    assert.ok(start >= 0, 'compact open-minigame block missing');
    let depth = 0;
    for (let i = hud.indexOf('{', start); i < hud.length; i++) {
        if (hud[i] === '{') depth++;
        if (hud[i] === '}' && --depth === 0) return hud.slice(start, i + 1);
    }
    throw new Error('unbalanced block');
}

const rule = (block, selector) => {
    const i = block.indexOf(`${selector} {`);
    assert.ok(i >= 0, `rule missing: ${selector}`);
    return block.slice(i, block.indexOf('}', i));
};

test('compact open-minigame rule docks the clock at the top edge, above a titlebar', () => {
    const r = rule(dockBlock(), SEL);
    const top = Number(r.match(/\btop:\s*(\d+)px/)[1]);
    assert.ok(top <= 4, `top ${top}px leaves the clock too low`);
    assert.match(r, /border-image:\s*none/);
    assert.match(r, /border-width:\s*2px/);
    assert.match(r, /padding:\s*0 4px/);
    assert.match(r, /line-height:\s*14px/);
});

test('label and clock share one line (the shown timer is display:block, so inline-blocks)', () => {
    const b = dockBlock();
    assert.match(rule(b, `${SEL} :is(.scenario-timer-label, .scenario-timer-clock)`), /display:\s*inline-block/);
    assert.match(rule(b, `${SEL} .scenario-timer-clock`), /font-size:\s*12px/);
    assert.match(rule(b, `${SEL} .scenario-timer-label`), /font-size:\s*7px/);
});

test('the dock rule never changes z-index, pointer-events or the colour states', () => {
    const b = dockBlock();
    assert.doesNotMatch(b, /z-index|pointer-events|border-color|\bbackground\b/);
});

test('no open-minigame rule exists outside the compact media query (desktop unchanged)', () => {
    const all = [...hud.matchAll(/:has\(\.minigame-container\)\s+#scenario-timer-display/g)].length;
    const inBlock = [...dockBlock().matchAll(/:has\(\.minigame-container\)\s+#scenario-timer-display/g)].length;
    assert.ok(all > 0);
    assert.equal(all, inBlock);
});

test('base timer rules keep z-index 1600 above the minigame container and the 92px compact top', () => {
    assert.match(hud, /#scenario-timer-display\s*\{[^}]*z-index:\s*1600/);
    assert.match(hud, /@media \(max-width: 899\.98px\), \(max-height: 500px\)\s*\{\s*#scenario-timer-display\s*\{\s*top:\s*92px/);
});
