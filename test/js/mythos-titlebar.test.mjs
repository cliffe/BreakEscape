// A run's token count in the console's title bar must not squeeze the title on an upright phone.
// Plain node cannot lay out, so this reads the rule. Run with: node test/js/mythos-titlebar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../public/break_escape/css/network-view-map.css', import.meta.url), 'utf8');

test('with the count in the bar the title has its own line, whole words', () => {
    const bar = '.network-view-minigame .console-titlebar:has(> .nv-console-meter)';
    assert.ok(css.includes(`${bar} {\n        flex-wrap: wrap;`));
    assert.match(css.slice(css.indexOf(`${bar} .console-title {`)), /^[^}]*calc\(100% - 64px\);\s+overflow-wrap: normal;/);
    assert.ok(css.includes(`${bar} > .nv-console-meter {\n        order: 2;`));
});
