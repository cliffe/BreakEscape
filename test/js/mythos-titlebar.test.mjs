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

test('upright phones: the title gets the first line with the X, and the subtitle shows whole', () => {
    const view = readFileSync(new URL('../../public/break_escape/css/network-view-minigame.css', import.meta.url), 'utf8');
    const phone = view.slice(view.indexOf('@media (max-width: 600px) and (min-height: 500.02px)'));
    const bar = '.network-view-minigame .console-titlebar:has(> .network-view-skin-switch)';
    const rule = (sel) => { const at = phone.indexOf(`${sel} {`); assert.ok(at >= 0, sel); return phone.slice(at, phone.indexOf('}', at)); };
    assert.match(rule(bar), /flex-wrap: wrap;/);
    assert.match(rule(`${bar} .console-title`), /flex: 1 0 calc\(100% - 64px\);[^}]*overflow-wrap: normal;/);
    assert.match(rule(`${bar} > .minigame-close-button`), /order: 1;/);
    assert.match(rule(`${bar} > .network-view-skin-switch`), /order: 2;/);
    assert.match(rule(`${bar} .console-subtitle:not([hidden])`), /white-space: normal;/);
});

test('upright phones: the switch and the subtitle share the second row', () => {
    const view = readFileSync(new URL('../../public/break_escape/css/network-view-minigame.css', import.meta.url), 'utf8');
    const phone = view.slice(view.indexOf('@media (max-width: 600px) and (min-height: 500.02px)'));
    const bar = '.network-view-minigame .console-titlebar:has(> .network-view-skin-switch)';
    const rule = (sel) => { const at = phone.indexOf(`${sel} {`); assert.ok(at >= 0, sel); return phone.slice(at, phone.indexOf('}', at)); };
    const sub = rule(`${bar} .console-subtitle:not([hidden])`);
    assert.match(sub, /flex: 1 1 0;/, 'beside the switch, not a row of its own');
    assert.match(sub, /min-width: 9em;/, 'with more in the row it goes under rather than squeezing');
    assert.match(sub, /-webkit-line-clamp: 2;/);
    assert.match(rule(`${bar} > .network-view-skin-switch`), /min-height: 40px;/);
});
