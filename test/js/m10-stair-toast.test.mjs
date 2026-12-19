// m10 R2-m2: the "Stair's open." toast waits while the release console still has a share to stop,
// then shows once. The erb reads no `||`, so the rule is spread over &&-only twins that all latch
// stair_toast_sent. This replays the twins in erb order against event sequences (no live route
// reaches the gallery stair cheaply: the hall guards and the rfid door sit in front of it).
// Run with: node --test test/js/m10-stair-toast.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const erb = readFileSync(join(here, '../../scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');

const mappings = erb.split('\n')
    .filter((l) => l.includes('"stair_toast_sent": true'))
    .map((l) => JSON.parse(l.trim().replace(/,$/, '')));

const defaults = { gallery_open: false, head_start_killed: '', head_start_out: '', share_zero_day: 'live', share_resale: 'none', stair_toast_sent: false };

// Set each global in turn; after each change fire the matching mappings in erb order, as the
// engine does (a mapping's setGlobal lands before the next mapping's condition is read).
const play = (steps, start = {}) => {
    const g = { ...defaults, ...start };
    const fired = new Set();
    const toasts = [];
    for (const [name, value] of steps) {
        if (g[name] === value) continue;
        g[name] = value;
        mappings.forEach((m, i) => {
            if (m.eventPattern !== `global_variable_changed:${name}`) return;
            if (m.onceOnly && fired.has(i)) return;
            if (!new Function('value', 'globalVars', `return (${m.condition});`)(value, g)) return;
            fired.add(i);
            Object.assign(g, m.setGlobal);
            toasts.push(...m.actions.filter((a) => a.type === 'hint').map((a) => a.message));
        });
    }
    return { toasts, g };
};

test('the twins are all there and all latch', () => {
    assert.equal(mappings.length, 7);
    for (const m of mappings) assert.match(m.condition, /!globalVars\.stair_toast_sent|stair_toast_sent/);
    assert.match(erb, /"stair_toast_sent": false/);
});

test('share live, console unused: no toast at the stair, one when the console is done', () => {
    let r = play([['gallery_open', true]]);
    assert.deepEqual(r.toasts, []);
    r = play([['gallery_open', true], ['head_start_killed', 'killed']]);
    assert.deepEqual(r.toasts, ["Stair's open."]);
});

test('head start already out: toast once at the stair', () => {
    const r = play([['head_start_out', 'out'], ['gallery_open', true]]);
    assert.deepEqual(r.toasts, ["Stair's open."]);
});

test('console done before the stair: toast once, even when several twins match', () => {
    const r = play([['head_start_killed', 'killed'], ['share_zero_day', 'stopped'], ['gallery_open', true]]);
    assert.deepEqual(r.toasts, ["Stair's open."]);
});

test('shares stopped after the stair opened: toast once', () => {
    const r = play([['gallery_open', true], ['share_zero_day', 'stopped']]);
    assert.deepEqual(r.toasts, ["Stair's open."]);
});

test('later changes never toast again', () => {
    const r = play([['gallery_open', true], ['head_start_killed', 'killed'], ['share_zero_day', 'stopped'], ['head_start_out', 'out']]);
    assert.deepEqual(r.toasts, ["Stair's open."]);
});
