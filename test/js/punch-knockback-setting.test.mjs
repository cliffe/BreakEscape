// Opt-in per-scenario punch knockback (combat.punchKnockbackPx), from the lodge finale
// persona runs: the default ~62 px push is past the 32 px punch reach.
// Run with: bin/test-js test/js/punch-knockback-setting.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const src = readFileSync(join(root, 'public/break_escape/js/utils/knockback.js'), 'utf8');
globalThis.window = {};
const { punchKnockbackFor, clampKnockbackDistance } =
    await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const PUNCH_REACH = 32;
const DEFAULT_PUSH = 250 * 250 / 1000; // KNOCKBACK_CONFIG.npc strength * duration

test('absent setting: null, so the default knockback call is used unchanged', () => {
    assert.equal(punchKnockbackFor(undefined), null);
    assert.equal(punchKnockbackFor({}), null);
    assert.equal(punchKnockbackFor({ combat: {} }), null);
    assert.equal(punchKnockbackFor({ combat: { punchKnockbackPx: 'far' } }), null);
    assert.equal(punchKnockbackFor({ combat: { punchKnockbackPx: -5 } }), null);
});

test('the default push is past the punch reach (the reported problem)', () => {
    assert.ok(DEFAULT_PUSH > PUNCH_REACH);
});

test('a smaller value pushes exactly that far and stays within reach', () => {
    const kb = punchKnockbackFor({ combat: { punchKnockbackPx: 24 } });
    const dist = clampKnockbackDistance(160, 150, 1, 0, kb.strength * kb.duration / 1000, null);
    assert.equal(dist, 24);
    assert.ok(dist <= PUNCH_REACH, 'foe still in reach for a follow-up punch');
});

test('player-combat uses the helper only for landed NPC punches', () => {
    const pc = readFileSync(join(root, 'public/break_escape/js/systems/player-combat.js'), 'utf8');
    assert.match(pc, /punchKnockbackFor\(window\.gameScenario\)/);
});

test('schema declares combat.punchKnockbackPx, capped at the default push', () => {
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    const p = schema.properties.combat.properties.punchKnockbackPx;
    assert.equal(p.type, 'number');
    assert.equal(p.minimum, 0);
    assert.ok(p.maximum <= Math.ceil(DEFAULT_PUSH));
    assert.equal(schema.properties.combat.additionalProperties, false);
});
