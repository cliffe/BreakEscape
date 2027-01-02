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
    assert.match(src, /t\.length > 0 && t\.every\(\(x\) => x === true\) && \(!item \|\| held\)/);
    assert.match(src, /refreshQuestSteps,\n\s+syncQuestReady,/);
});

test('person chat syncs it before the story loads', () => {
    const src = read('public/break_escape/js/minigames/person-chat/person-chat-minigame.js');
    assert.ok(src.indexOf('syncQuestReady') > 0 && src.indexOf('syncQuestReady') < src.indexOf('this.conversation.loadStory(storySource)'));
});

test('person chat skips it once their hand-in is sent: it would queue behind that answer with the chat blank', () => {
    const src = read('public/break_escape/js/minigames/person-chat/person-chat-minigame.js');
    assert.match(src, /handInSent = window\.deductionRuntime\?\.questHandInSent\?\.\(this\.npcId\) === true;\s+if \(typeof syncQuestReady === 'function' && !handInSent\)/);
});

test('eh_lodge: every quest (Siobhan has none) has a pq_<id>_ready global and its ink reads it on the hand-in choice', () => {
    const erb = read('scenarios/eh_lodge/scenario.json.erb');
    const check = (n, pattern) => {
        const g = `pq_ded_l_${n}_ready`;
        assert.ok(erb.includes(`"${g}": false`), `${g} missing from globalVariables`);
        assert.ok(new RegExp(pattern, 'm').test(read(`scenarios/eh_lodge/ink/ded_l_${n}.ink`)), `${n}: hand-in choice does not read ${g}`);
    };
    // Members (relic errands): the server sets _ready while the relic is held; hidden until asked and until handed in.
    for (const n of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const g = `pq_ded_l_${n}`;
        // Extra "and ..." terms may follow (the favour must have been answered yes or no first); no "or" may widen the gate.
        check(n, `^\\+ \\{[^}\\n]*${g}_wants != "" and ${g}_ready and not ${g}_handed(?: and (?:\\([^()\\n]*\\)|(?:(?! or )[^}()\\n])+))*\\} [^\\n]*-> ${n}_relic_give$`);
    }
    // Staff errands keep the old choice shape.
    for (const n of ['steward', 'barman']) check(n, `^\\+ \\{pq_ded_l_${n}_ready and `);
    // CUT3: Siobhan has no personal quest, so no ready global and no hand-in choice
    assert.ok(!erb.includes('pq_ded_l_secretary_'), 'no pq_ded_l_secretary_ globals');
    assert.ok(!read('scenarios/eh_lodge/ink/ded_l_secretary.ink').includes('pq_ded_l_secretary_'), 'her ink reads none');
});

