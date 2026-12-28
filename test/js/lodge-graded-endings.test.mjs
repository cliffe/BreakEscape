// The lodge's graded endings (slice 4): the six closing card lines and their conditions, the new globals and exports,
// fedAt and grades, and the fed-night fields reworded for a night with mistakes. Failures name ids only.
// Run with: node test/js/lodge-graded-endings.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { cwd: root, input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
assert.ok(r.status === 0, 'eh_lodge renders');
const sc = JSON.parse(r.stdout);
const acc = sc.social.deduction.accusation;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const G = "globalVars.lodge_grade === ";
const CARD = [
    ['clean', 'Your handler: The circle is beaten, and no innocent member was knocked out.', `${G}'clean'`],
    ['costly_struck', 'Your handler: One innocent member was knocked out tonight. The circle is beaten.', `${G}'costly' && globalVars.pq_wrong_kos === 1`],
    ['costly_missed', 'Your handler: One of the circle was still free when the rite began. No innocent member was knocked out.', `${G}'costly' && globalVars.pq_wrong_kos === 0 && globalVars.pq_altar_waves === 0`],
    ['costly_errand', 'Your handler: You ran an errand for one of the circle tonight. No innocent member was knocked out.', `${G}'costly' && globalVars.pq_altar_waves === 1`],
    ['grim_missed', 'Your handler: You stopped the rite, but two of the circle were still free when it began. No innocent member was knocked out.', `${G}'grim' && globalVars.pq_wrong_kos === 0 && globalVars.pq_altar_waves === 0`],
    ['grim', 'Your handler: You stopped the rite, but you got too many calls wrong tonight.', `${G}'grim' && globalVars.pq_wrong_kos !== 0 || ${G}'grim' && globalVars.pq_altar_waves !== 0`],
];
const card = sc.music.events.map((e) => e.closingCard).find((c) => c?.lines.some((l) => l.condition?.includes('lodge_grade')));

test('the win card has the six grade lines with their conditions, and none left on the tide tier', () => {
    assert.ok(card, 'win closingCard');
    for (const [id, text, condition] of CARD) {
        assert.ok(card.lines.filter((l) => l.text === text && l.condition === condition).length === 1, id);
    }
    assert.ok(!card.lines.some((l) => l.condition?.includes('pq_finale_tier')), 'tide tier line');
});

test('each won night shows exactly one grade line', () => {
    const nights = [['clean', 0, 0], ['costly_struck', 1, 0], ['costly_missed', 0, 0], ['costly_errand', 0, 1],
        ['grim_missed', 0, 0], ['grim', 1, 1], ['grim', 2, 0], ['grim', 0, 2], ['grim', 1, 0], ['grim', 0, 1]];
    for (const [id, wrong, altar] of nights) {
        const g = { lodge_grade: id.split('_')[0], pq_wrong_kos: wrong, pq_altar_waves: altar };
        const shown = CARD.filter(([, text]) => card.lines.some((l) => l.text === text && evaluateActionCondition(l.condition, g))).map(([n]) => n);
        assert.ok(same(shown, [id]), `${id}: ${shown.join(',')}`);
    }
});

test('fedAt, grades, finaleGlobals, globals and exports', () => {
    assert.ok(acc.fedAt === 4, 'fedAt');
    assert.ok(same(acc.grades, [{ max: 0, id: 'clean' }, { max: 1, id: 'costly' }, { max: 3, id: 'grim' }]), 'grades');
    assert.ok(acc.finaleGlobals.lodge_grade === 'grade', 'lodge_grade kind');
    assert.ok(acc.finaleGlobals.lodge_lost_ids === 'lost_ids', 'lodge_lost_ids kind');
    for (const k of ['lodge_grade', 'lodge_lost_ids']) {
        assert.ok(sc.globalVariables[k] === '', `global ${k}`);
        assert.ok(sc.exportGlobals.includes(k), `export ${k}`);
    }
    for (const k of ['eh_lodge_solved', 'eh_lodge_missed', 'eh_lodge_wrong_calls', 'eh_lodge_tide']) assert.ok(sc.exportGlobals.includes(k), `export ${k}`);
});

test('the fed-night fields', () => {
    const hint = sc.triggers.find((t) => t.id === 't_lodge_sea_hint_fed').actions.find((a) => a.title);
    assert.ok(hint.title === 'Too late', 't_lodge_sea_hint_fed title');
    assert.ok(hint.message === 'The rite is already finished below. Nothing here can stop it now.', 't_lodge_sea_hint_fed message');
    const task = sc.objectives.flatMap((a) => a.tasks).find((t) => t.taskId === 'lodge_rite_lost');
    assert.ok(task.title === 'Too late: the rite was finished', 'lodge_rite_lost title');
    const ink = (m) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${m}.ink`), 'utf8');
    assert.ok(ink('handler').includes("It's over down there. Get out of the lodge while you can."), 'after_finale fed line');
    for (const [id, name] of [['quayle', 'Professor Harriet Quayle'], ['menon', 'Ravi Menon'], ['oduya', 'Delphine Oduya'], ['wrona', 'Tomasz Wrona'], ['hargreaves', 'Mei Lin Hargreaves']]) {
        assert.ok(ink('foes').includes(`lodge_lost_ids ? "ded_l_${id}":\n        Narrator[none]: ${name}, one of the circle, never caught.`), `missed line ${id}`);
    }
});
