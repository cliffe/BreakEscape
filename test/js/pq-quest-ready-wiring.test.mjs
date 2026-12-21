// The hand-in choice reads pq_<npc>_ready. The runtime writes it (steps ticked and item held) and the chat asks for it
// before the story loads. A source-level guard; the ink side is route hand_in_gating (eh_lodge_routes).
// Run with: node test/js/pq-quest-ready-wiring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => readFileSync(join(root, p), 'utf8');

test('runtime exports syncQuestReady and writes pq_<npc>_ready from steps and the held item', () => {
    const src = read('public/break_escape/js/systems/deduction-runtime.js');
    assert.match(src, /async function syncQuestReady\(npcId\)/);
    assert.match(src, /`pq_\$\{npcId\}_ready`/);
    assert.match(src, /t\[0\] === true && t\[1\] === true && \(!item \|\| held\)/);
    assert.match(src, /refreshQuestSteps,\n\s+syncQuestReady,/);
});

test('person chat syncs it before the story loads', () => {
    const src = read('public/break_escape/js/minigames/person-chat/person-chat-minigame.js');
    assert.ok(src.indexOf('syncQuestReady') > 0 && src.indexOf('syncQuestReady') < src.indexOf('this.conversation.loadStory(storySource)'));
});

test('eh_lodge: every quest (Siobhan has none) has a pq_<id>_ready global and its ink reads it on the hand-in choice', () => {
    const erb = read('scenarios/eh_lodge/scenario.json.erb');
    for (const n of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves', 'steward', 'barman']) {
        const g = `pq_ded_l_${n}_ready`;
        assert.ok(erb.includes(`"${g}": false`), `${g} missing from globalVariables`);
        const ink = read(`scenarios/eh_lodge/ink/ded_l_${n}.ink`);
        assert.match(ink, new RegExp(`^\\+ \\{${g} and `, 'm'), `${n}: hand-in choice does not read ${g}`);
    }
    // CUT3: Siobhan has no personal quest, so no ready global and no hand-in choice
    assert.ok(!erb.includes('pq_ded_l_secretary_'), 'no pq_ded_l_secretary_ globals');
    assert.ok(!read('scenarios/eh_lodge/ink/ded_l_secretary.ink').includes('pq_ded_l_secretary_'), 'her ink reads none');
});

test('PQ S8 m2: each item quest has a pq_<id>_early global and its ink answers the held-early case', () => {
    const erb = read('scenarios/eh_lodge/scenario.json.erb');
    for (const n of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const g = `pq_ded_l_${n}_early`;
        assert.ok(erb.includes(`"${g}": false`), `${g} missing from globalVariables`);
        const ink = read(`scenarios/eh_lodge/ink/ded_l_${n}.ink`);
        assert.match(ink, new RegExp(`^\\+ \\{${g} and .*-> ${n}_early$`, 'm'), `${n}: no held-early choice`);
        assert.match(ink, new RegExp(`^=== ${n}_early ===`, 'm'));
    }
});
