// eh_lodge chatter lines (slice 4): every line in the scenario's chatter pools and each NPC's own chatter
// is short enough for a speech bubble (40 characters or fewer) and gives nothing away: no clue label from
// social.deduction.clues (leading "The " stripped), no member's name, no "bell" and no "tide".
// Failure messages name the pool and clue id, never the clue text.
// Run with: node test/js/lodge-chatter-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderLodge } from './fixtures/lodge-sim-world.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sc = renderLodge(root);
const MEMBERS = ['ded_l_wrona', 'ded_l_menon', 'ded_l_oduya', 'ded_l_hargreaves', 'ded_l_quayle'];

const pools = []; // [where, line]
for (const [topic, lines] of Object.entries(sc.chatter || {})) for (const l of lines) pools.push([`scenario/${topic}`, l]);
const npcs = {};
for (const room of Object.values(sc.rooms)) for (const n of room.npcs || []) {
    npcs[n.id] = n;
    for (const [topic, lines] of Object.entries(n.chatter || {})) for (const l of lines) pools.push([`${n.id}/${topic}`, l]);
}

const banned = [['word', 'bell'], ['word', 'tide']];
for (const [id, c] of Object.entries(sc.social?.deduction?.clues || {})) {
    const label = String(c.label || '').replace(/^the\s+/i, '').trim().toLowerCase();
    if (label) banned.push([`clue ${id}`, label]);
}
for (const id of MEMBERS) {
    const name = String(npcs[id]?.displayName || '');
    for (const part of name.split(/\s+/)) {
        const p = part.replace(/[^A-Za-z'-]/g, '').toLowerCase();
        if (p.length > 2 && !['mr', 'mrs', 'ms', 'dr', 'the', 'professor', 'captain'].includes(p)) banned.push([`name of ${id}`, p]);
    }
}

test('the chatter pools exist', () => {
    assert.ok(Object.keys(sc.chatter || {}).length > 0, 'scenario chatter pools');
    assert.ok(pools.length > 20, 'some chatter lines');
    assert.ok(banned.some(([w]) => w.startsWith('clue ')), 'clue labels found');
    assert.ok(banned.some(([w]) => w.startsWith('name of ')), 'member names found');
});

test('every chatter line is 40 characters or fewer', () => {
    const long = pools.filter(([, l]) => l.length > 40).map(([w, l]) => `${w} (${l.length})`);
    assert.deepEqual(long, []);
});

test('no chatter line names a clue, a member, the bell or the tide', () => {
    const hits = [];
    for (const [where, line] of pools) {
        const text = line.toLowerCase();
        for (const [why, word] of banned) {
            const re = new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`);
            if (re.test(text)) hits.push(`${where}: ${why}`);
        }
    }
    assert.deepEqual(hits, []);
});
