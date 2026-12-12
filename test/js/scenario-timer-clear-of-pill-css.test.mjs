// The centred scenario timer must stay clear of the objectives pill (top left): a width cap on
// wide screens, a lower row on 900-1100px and on phones. sis02's long NIS label ran under the pill.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const css = readFileSync(join(root, 'public/break_escape/css/hud.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('timer has a width cap that leaves room for the folded pill', () => {
    assert.match(css, /#scenario-timer-display\s*\{[^}]*max-width:\s*max\(260px,\s*calc\(100vw \/ var\(--hud-zoom, 1\) - 784px\)\)/);
});

test('timer drops below the top row on phones and mid-width windows', () => {
    assert.match(css, /@media \(min-width: 900px\) and \(max-width: 1100px\) and \(min-height: 501px\)\s*\{\s*#scenario-timer-display\s*\{\s*top:\s*72px/);
    assert.match(css, /@media \(max-width: 899\.98px\), \(max-height: 500px\)\s*\{\s*#scenario-timer-display\s*\{\s*top:\s*92px/);
});

test('sis02 timer label is short enough to wrap sensibly', () => {
    const erb = readFileSync(join(root, 'scenarios/sis02_energy/scenario.json.erb'), 'utf8');
    assert.match(erb, /"label": "NIS notice to Ofgem: without undue delay"/);
});
