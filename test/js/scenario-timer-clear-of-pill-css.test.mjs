// The centred scenario timer must stay clear of the objectives pill (top left). The pill's right
// edge is one shared custom property (--hud-pill-right, objectives.css); hud.css derives the width
// cap, the 900-1100px pin and nothing else from it. These tests check the property against the
// pill's own rule (so a pill resize that forgets it fails) and that hud.css uses it, not a literal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const strip = f => readFileSync(join(root, 'public/break_escape/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const hud = strip('hud.css');
const obj = strip('objectives.css');

// Border (2px each side) plus the themed 9-slice padding measured on the folded pill: 36px in all.
const PILL_CHROME = 36;

test('--hud-pill-right equals the folded pill left + max-width + chrome', () => {
    const left = Number(obj.match(/\.objectives-panel\s*\{[^}]*?left:\s*(\d+)px/)[1]);
    const maxW = Number(obj.match(/\.objectives-panel\.collapsed\s*\{[^}]*?max-width:\s*(\d+)px/)[1]);
    const prop = Number(obj.match(/--hud-pill-right:\s*(\d+)px/)[1]);
    assert.equal(prop, left + maxW + PILL_CHROME);
});

test('timer width cap clears the pill by its right edge plus the gap on both sides', () => {
    assert.match(hud, /#scenario-timer-display\s*\{[^}]*width:\s*max-content/);
    assert.match(hud, /#scenario-timer-display\s*\{[^}]*max-width:\s*max\(260px,\s*calc\(100vw \/ var\(--hud-zoom, 1\) - 2 \* \(var\(--hud-pill-right, 416px\) \+ 12px\)\)\)/);
    assert.doesNotMatch(hud, /-\s*784px/);
});

test('900-1100px window pins the timer right of the pill on the top row', () => {
    const m = hud.match(/@media \(min-width: 900px\) and \(max-width: 1100px\) and \(min-height: 501px\)\s*\{\s*#scenario-timer-display\s*\{([^}]*)\}/);
    assert.ok(m, 'band rule missing');
    assert.match(m[1], /left:\s*calc\(var\(--hud-pill-right, 416px\) \+ 16px\)/);
    assert.match(m[1], /transform:\s*none/);
    assert.doesNotMatch(m[1], /top:/);
});

test('phones put the timer under the pill/button row', () => {
    assert.match(hud, /@media \(max-width: 899\.98px\), \(max-height: 500px\)\s*\{\s*#scenario-timer-display\s*\{\s*top:\s*92px/);
});
