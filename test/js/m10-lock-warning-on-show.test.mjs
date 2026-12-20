// m10: the six keypad lock-warning barks set lock_warning_spoken only when shown (applyOnShow),
// so Fonoti's ink skips the warning after a heard bark and still says it after a dropped one.
// Run with: node --test test/js/m10-lock-warning-on-show.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ERB = readFileSync(join(root, 'scenarios/m10_full_disclosure/scenario.json.erb'), 'utf8');

const rows = ERB.split('\n').filter((l) => /^\s*\{ "eventPattern": "door_unlock_attempt"/.test(l)
    && /something gets sent out/.test(l));

test('six lock-warning barks, each applyOnShow and setting lock_warning_spoken', () => {
    assert.equal(rows.length, 6);
    for (const r of rows) {
        const m = JSON.parse(r.trim().replace(/,$/, ''));
        assert.equal(m.applyOnShow, true);
        assert.equal(m.onceOnly, true);
        assert.equal(m.setGlobal.lock_warning_spoken, true);
        assert.ok(!/lock_warning_spoken/.test(m.condition), 'a bark must not read a global it sets');
    }
});

test('guard-unknown rows also mark lock_warning_barked; guard-known rows read it', () => {
    const unknown = rows.map((r) => JSON.parse(r.trim().replace(/,$/, ''))).filter((m) => /!globalVars\.lock_guard_known/.test(m.condition));
    const known = rows.map((r) => JSON.parse(r.trim().replace(/,$/, ''))).filter((m) => /lock_guard_known === true/.test(m.condition));
    assert.equal(unknown.length, 3);
    assert.equal(known.length, 3);
    for (const m of unknown) assert.equal(m.setGlobal.lock_warning_barked, true);
    for (const m of known) assert.match(m.condition, /!globalVars\.lock_warning_barked/);
});

test('lock_warning_spoken is a declared global', () => {
    assert.match(ERB, /"lock_warning_spoken": false/);
});
