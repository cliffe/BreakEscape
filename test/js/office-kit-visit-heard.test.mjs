// Item 13 hash 1: every office-kit slip visit knot marks "heard" at its head and leaves the choice at "" until the
// question itself is put. A reload or X-close in the preamble therefore records no choice the learner never saw.
// Run with: node test/js/office-kit-visit-heard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const inkDir = join(root, 'scenarios/_office_kit/ink');
const require = createRequire(import.meta.url);
let Story = null;
try { ({ Story } = require(join(root, 'public/break_escape/assets/vendor/ink.js'))); } catch (e) { /* skipped below */ }
const skip = Story ? false : 'ink runtime not found';

// Find each "=== caNN_visit ===" knot and the "~ kit_..._heard = true" line it sets.
const visits = [];
for (const f of readdirSync(inkDir).filter((x) => x.endsWith('.ink'))) {
    const src = readFileSync(join(inkDir, f), 'utf8');
    const re = /^=== (ca\d+_visit) ===\n([\s\S]*?)(?=^=== |\Z)/gm;
    let m;
    while ((m = re.exec(src))) {
        const h = m[2].match(/^\s*~ (kit_ca\d+(?:_\w+?)?_heard) = true/m);
        if (h) visits.push({ file: f.replace(/\.ink$/, '.json'), knot: m[1], heard: h[1], choice: h[1].replace(/_heard$/, '_choice') });
        assert.ok(!/^\s*~ \w+_choice = "asked"/m.test(m[2]), `${f} ${m[1]}: the visit knot must not write asked`);
    }
}

const load = (file) => new Story(readFileSync(join(inkDir, file), 'utf8').replace(/^﻿/, ''));

// A slip run: key not caught, this episode active, its "out" flag up (some knots gate on kit_ep or kit_caNN_out).
const prep = (s, v) => {
    s.variablesState.kit_key_caught = false;
    s.variablesState.kit_ep = v.knot.slice(0, 4);
    try { s.variablesState[`kit_${v.knot.slice(0, 4)}_out`] = true; } catch (e) { /* this ink file has no such flag */ }
};

test('there are 14 visit knots that set heard', () => {
    assert.equal(visits.length, 14, visits.map((v) => v.knot).join(','));
    assert.equal(new Set(visits.map((v) => v.heard)).size, 14);
});

for (const v of visits) {
    test(`${v.knot}: the head marks heard and leaves ${v.choice} empty; talked is never set by ink`, { skip }, () => {
        const s = load(v.file);
        prep(s, v);
        s.ChoosePathString(v.knot);
        s.Continue();
        assert.equal(s.variablesState[v.heard], true, 'heard is set by the first line');
        assert.equal(s.variablesState[v.choice], '', 'asked is not written by the visit head');
        assert.notEqual(s.variablesState[v.heard.replace(/_heard$/, '_talked')], true);
    });

    test(`${v.knot}: reaching the question writes asked, once`, { skip }, () => {
        const s = load(v.file);
        prep(s, v);
        s.ChoosePathString(v.knot);
        while (s.canContinue) s.Continue();
        assert.equal(s.variablesState[v.heard], true);
        assert.equal(s.variablesState[v.choice], 'asked', 'the question knot writes asked');
    });

    test(`${v.knot}: a story reloaded from the preamble still has heard true and no asked`, { skip }, () => {
        const s = load(v.file);
        prep(s, v);
        s.ChoosePathString(v.knot);
        s.Continue();
        const saved = s.state.toJson();
        const r = load(v.file);
        r.state.LoadJson(saved);
        assert.equal(r.variablesState[v.heard], true);
        assert.equal(r.variablesState[v.choice], '');
    });
}
