// Personal quests, slice 6b: the Quests page model, its key, the stamps and the "Below now" line.
//  - rows only for taken quests, in authored order, no verdict controls' worth of data;
//  - nothing on the page says who is a cultist before a reveal (no order, count or colour tell);
//  - the "Below now" tier and reasons from the tide marks and the player's own settled acts.
// Run with: node test/js/eh-pq-quests-page-model.test.mjs

import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'eh-pq-quests-page-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const STR = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')).href);
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const A = 'ded_a_';
const Q = STR.QUESTS_STRINGS;

function questsCase() {
    const f = clone(FX.A);
    const d = f.deduction;
    d.boardView = 'icons';
    for (const [c, def] of Object.entries(d.clues)) def.icon = `ic-${c.replace(/_/g, '-')}`;
    d.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    d.gate = 2;
    d.tiers = [{ at: 0, label: 'Low water' }, { at: 50, label: 'Waking' }, { at: 70, label: 'Risen' }, { at: 100, label: 'Stands' }];
    d.quests = {};
    for (const s of ['venn', 'okafor', 'marsh']) d.quests[`${A}${s}`] = { title: `Job ${s}`, want: `Wants ${s} sorted`, room: 'lobby', item: 'key' };
    return { social: { deduction: d, people: f.people, intelFacts: {} } };
}
const DV = (level) => ({ shown: true, readout: String(level), level, labels: { name: 'Tide', marks: [50, 70, 100].map((at, i) => ({ id: `m${i}`, at, passed: level >= at, label: `m${i}` })) } });
function page(globals = {}, cv = {}, opts = {}) {
    const { social } = questsCase();
    return M.buildDeductionModel(social, globals, cv, opts).iconBoard.quests;
}

test('the page lists only taken quests, in authored order, with the gate line', () => {
    assert.deepEqual(page().rows, []);
    assert.equal(page().empty, Q.empty);
    const p = page({ [`pq_${A}marsh_taken`]: true, [`pq_${A}venn_taken`]: true, pq_gate_count: 1 });
    assert.deepEqual(p.rows.map((r) => r.id), [`${A}venn`, `${A}marsh`]);
    assert.equal(p.gateLine, 'Members who trust you: 1 (2 opens the way down)');
    assert.deepEqual(p.keyLines, [Q.keyOne, Q.keyTwo, Q.keyBar]);
    assert.equal(page().gateLine, 'Members who trust you: none yet (2 opens the way down)');
    assert.equal(p.keyLines.join(' '), `Two signs: in on it. Three ruled out: cleared. One sign proves nothing. ${Q.keyBar}`);
    // the lodge's quests case keeps its rules on the Key: no rules list on its Quests page
    assert.equal(p.rules, null);
});

test('a topicClues case puts only its own key line on the Quests page: no trust-bar line (no bar is on that page) and never the two sign rules', () => {
    const { social } = questsCase();
    social.deduction.topicClues = {};
    const p = M.buildDeductionModel(social, {}, {}, {}).iconBoard.quests;
    assert.equal(p.rules, null);
    social.deduction.strings = { ...(social.deduction.strings || {}), keyMark: 'Star: someone vouched for them.' };
    assert.deepEqual(M.buildDeductionModel(social, {}, {}, {}).iconBoard.quests.rules, ['Star: someone vouched for them.']);
});

test('the key line about the talk meter keeps its default, and a mission can name the meter itself', () => {
    const taken = { [`pq_${A}venn_taken`]: true };
    assert.match(page(taken).keyLines.at(-1), /^Trust bar:/);
    const { social } = questsCase();
    social.deduction.strings = { ...social.deduction.strings, keyBar: 'Influence bar: test wording.' };
    const own = M.buildDeductionModel(social, taken, {}, {}).iconBoard.quests;
    assert.equal(own.keyLines.at(-1), 'Influence bar: test wording.');
});

test('step ticks come from the server answer and 2 of 2 reads as ready', () => {
    const g = { [`pq_${A}venn_taken`]: true };
    assert.equal(page(g).rows[0].ticks, null);
    const open = page(g, {}, { questSteps: { [`${A}venn`]: [true, false] } }).rows[0];
    assert.deepEqual(open.ticks, [true, false]);
    assert.equal(open.state, 'open');
    const both = { questSteps: { [`${A}venn`]: [true, true] } };
    // both ticks but the item is not in the inventory: not ready, and the page says to bring it
    const noItem = page(g, {}, { ...both, itemsHeld: [] }).rows[0];
    assert.equal(noItem.state, 'open');
    assert.equal(noItem.readyLine, Q.bring);
    const ready = page(g, {}, { ...both, itemsHeld: ['key'] }).rows[0];
    assert.equal(ready.state, 'ready');
    assert.equal(ready.readyLine, Q.ready);
});

// T4 1b: steps done, item not taken, still in a container the player opened: the line names that container
test('the bring line names the opened container still holding the item, and only then', () => {
    const v = `${A}venn`;
    const g = { [`pq_${v}_taken`]: true };
    const both = { questSteps: { [v]: [true, true] }, itemsHeld: [] };
    const inside = page(g, {}, { ...both, questItemIn: { [v]: "Mei Lin's phone" } }).rows[0];
    assert.equal(inside.readyLine, "Both steps done. What was asked for is still in Mei Lin's phone. Take it, then bring it.");
    assert.equal(page(g, {}, both).rows[0].readyLine, Q.bring, 'no opened container: nothing about where');
    assert.equal(page(g, {}, { ...both, questItemIn: { [`${A}marsh`]: 'Box' } }).rows[0].readyLine, Q.bring, 'another quest\'s container is not this one');
    const held = page(g, {}, { ...both, itemsHeld: ['key'], questItemIn: { [v]: 'Box' } }).rows[0];
    assert.equal(held.readyLine, Q.ready, 'held wins');
    const oneStep = page(g, {}, { questSteps: { [v]: [true, false] }, itemsHeld: [], questItemIn: { [v]: 'Box' } }).rows[0];
    assert.equal(oneStep.readyLine, null, 'only once both steps are done');
});

test('a burned or accused member reads Closed, never Ready, even with both steps and the item', () => {
    const v = `${A}venn`;
    const opts = { questSteps: { [v]: [true, true] }, itemsHeld: ['key'] };
    const burned = page({ [`pq_${v}_taken`]: true, [`${v}_burned`]: true, [`${v}_influence`]: -70 }, {}, opts).rows[0];
    assert.equal(burned.state, 'closed');
    assert.equal(burned.readyLine, Q.closed);
    for (const accused of [[v], { [v]: true }]) {
        const r = page({ [`pq_${v}_taken`]: true }, { accused }, opts).rows[0];
        assert.equal(r.state, 'closed');
        assert.equal(r.readyLine, Q.closed);
    }
    assert.equal(page({ [`pq_${v}_taken`]: true }, { accused: [`${A}okafor`] }, opts).rows[0].state, 'ready');
});

test('stamps come only from the player\'s own acts, and a hand-in alone does not say cultist', () => {
    const v = `${A}venn`;
    const stamps = (g, cv = {}) => page({ [`pq_${v}_taken`]: true, ...g }, cv).rows[0].stamps.map((x) => x.word);
    assert.deepEqual(stamps({}), []);
    assert.deepEqual(stamps({ [`pq_${v}_handed`]: true }, { quests: [v] }), [Q.stampHelped]);
    assert.deepEqual(stamps({ [`pq_${v}_handed`]: true, [`pq_${v}_revealed`]: true }, { quests: [v] }), [Q.stampCircle]);
    assert.deepEqual(stamps({ [`pq_${v}_beaten`]: true, [`pq_${v}_revealed`]: true }), [Q.stampCircle, Q.stampBeaten]);
    assert.deepEqual(stamps({ [`pq_${v}_wronged`]: true }), [Q.stampWronged]);
    // there is no caseView.settled: S5 writes the globals
    assert.deepEqual(stamps({}, { settled: { [v]: 'wronged' } }), []);
});

test('no tell before a reveal: innocent and guilty rows are the same shape, and no count shows', () => {
    const g = { [`pq_${A}venn_taken`]: true, [`pq_${A}okafor_taken`]: true };
    const m = (() => { const { social } = questsCase(); return M.buildDeductionModel(social, g, { quests: [`${A}venn`, `${A}okafor`] }, {}); })();
    const rows = m.iconBoard.quests.rows;
    assert.equal(rows.length, 2);
    assert.deepEqual(rows.map((r) => r.stamps), [[{ id: 'helped', word: Q.stampHelped }], [{ id: 'helped', word: Q.stampHelped }]]);
    assert.equal(m.iconBoard.labels.keyGuilty, null);
    assert.equal(m.iconBoard.labels.readyChip, null);
    const text = JSON.stringify(m.iconBoard.quests);
    for (const banned of ['guilty', 'cultist', 'innocent']) assert.ok(!text.toLowerCase().includes(banned), banned);
    const { deduction } = questsCase().social;
    for (const q of Object.values(deduction.quests)) for (const k of Object.keys(q)) assert.ok(['title', 'want', 'unlockFact', 'room', 'item'].includes(k), k);
});

test('Below now: tier by tide, reasons from settled wrongs and revealed hand-ins only', () => {
    const t = (level, c) => STR.belowNowView({ level, tiers: [{ at: 0, label: 'Low water' }, { at: 50, label: 'Waking' }, { at: 70, label: 'Risen' }, { at: 100, label: 'Stands' }], wronged: 0, helped: 0, ...c });
    assert.equal(t(10).tier, 'LOW WATER');
    assert.equal(t(50).tier, 'WAKING');
    assert.equal(t(70).tier, 'RISEN');
    assert.equal(t(100).tier, 'STANDS');
    assert.equal(t(60, { wronged: 1, helped: 1 }).tierLine, 'Below now: WAKING');
    assert.equal(t(60, { wronged: 1, helped: 1 }).because, 'Harder because: 1 innocent knocked out, 1 cultist helped');
    assert.equal(t(60).because, Q.becauseNone);
    assert.equal(t(60, { lost: 1 }).because, 'Harder because: 1 fight lost');
    assert.equal(t(60, { wronged: 1, lost: 2, helped: 1 }).because, 'Harder because: 1 innocent knocked out, 2 fights lost, 1 cultist helped');
    assert.equal(t(60, { lost: undefined }).because, Q.becauseNone);
    assert.equal(STR.belowNowView({ level: 60, wronged: 0, helped: 0 }), null); // no tiers authored, no line
    // a fifth tier or other marks change nothing: the tiers come from config, not from counting tide marks
    assert.equal(STR.belowNowView({ level: 90, tiers: [{ at: 0, label: 'Calm' }, { at: 80, label: 'Storm' }] }).tier, 'STORM');
    const p = page({}, {}, { doomView: DV(72) });
    assert.equal(p.below.tierLine, 'Below now: RISEN');
    assert.equal(page({}, {}, { doomView: { ...DV(72), shown: false } }).below, null);
});

test('a case without quests has no page, no stamps and keeps its key and counts', () => {
    const f = clone(FX.A); f.deduction.boardView = 'icons';
    for (const [c, def] of Object.entries(f.deduction.clues)) def.icon = `ic-${c}`;
    f.deduction.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    const m = M.buildDeductionModel({ deduction: f.deduction, people: f.people, intelFacts: {} }, {}, {}, {});
    assert.equal(m.iconBoard.quests, null);
    assert.ok(m.iconBoard.rows.every((r) => Array.isArray(r.stamps) && r.stamps.length === 0));
});

test('a taken staff quest keeps its row while another member is accused, beaten or wronged (B2)', () => {
    const h = `${A}handler`;
    const v = `${A}venn`;
    const { social } = questsCase();
    social.deduction.quests[h] = { title: 'Tip', want: 'Wants the phone checked', room: 'lobby' };
    const rowsOf = (g, cv) => M.buildDeductionModel(social, g, cv, {}).iconBoard.quests.rows;
    const taken = { [`pq_${h}_taken`]: true, [`pq_${v}_taken`]: true };
    for (const extra of [{}, { [`pq_${v}_beaten`]: true, [`pq_${v}_revealed`]: true }, { [`pq_${v}_wronged`]: true }]) {
        const rows = rowsOf({ ...taken, ...extra }, { accused: [v] });
        assert.deepEqual(rows.map((r) => r.id), [v, h].sort((a, b) => Object.keys(social.deduction.quests).indexOf(a) - Object.keys(social.deduction.quests).indexOf(b)));
        assert.equal(rows.find((r) => r.id === h).staff, true);
    }
});

test('a staff quest with no people name uses the quest title, then the raw id', () => {
    const h = `${A}handler`;
    const { social } = questsCase();
    social.deduction.quests[h] = { title: 'Tip', want: 'Wants the phone checked', room: 'lobby' };
    const named = (s) => M.buildDeductionModel(s, { [`pq_${h}_taken`]: true }, {}, {}).iconBoard.quests.rows.find((r) => r.id === h).name;
    assert.equal(named(social), 'Tip');
    social.deduction.quests[h] = { want: 'Wants the phone checked', room: 'lobby' };
    assert.equal(named(social), h);
    social.people = [...social.people, { id: h, name: 'Desk clerk', role: 'staff' }];
    social.deduction.quests[h] = { title: 'Tip', want: 'Wants the phone checked', room: 'lobby' };
    assert.equal(named(social), 'Desk clerk');
    social.people = social.people.filter((p) => p.id !== h);
    social.deduction.quests[h] = { title: '  ', want: 'Wants the phone checked', room: 'lobby' };
    assert.equal(named(social), h);
});

test('a quests board has no mark controls, so its footer never talks about marks', () => {
    const { social } = questsCase();
    assert.equal(M.buildDeductionModel(social, {}, {}, {}).notesLine, 'To name a cultist, accuse them to their face.');
    delete social.deduction.quests;
    assert.match(M.buildDeductionModel(social, {}, {}, {}).notesLine, /^Your marks are notes, not calls\. /);
});

test('the departed line: only for a member handed in and not beaten, once the reveal chat is over', () => {
    const v = `${A}venn`;
    const line = (g, cv = {}) => page({ [`pq_${v}_taken`]: true, ...g }, cv).rows[0].departedLine;
    const handed = { [`pq_${v}_handed`]: true, [`pq_${v}_revealed`]: true };
    assert.equal(line({ ...handed, [`pq_${v}_seen`]: true }), 'Gone below to join the rite.');
    assert.equal(line(handed), null, 'never before _seen: they are still in the room');
    assert.equal(line({ [`pq_${v}_beaten`]: true, [`pq_${v}_revealed`]: true, [`pq_${v}_seen`]: true }), null, 'beaten');
    assert.equal(line({ ...handed, [`pq_${v}_beaten`]: true, [`pq_${v}_seen`]: true }), null, 'handed and beaten');
    assert.equal(line({ [`pq_${v}_wronged`]: true, [`pq_${v}_seen`]: true }), null, 'wronged');
    assert.equal(line({ [`pq_${v}_handed`]: true, [`pq_${v}_seen`]: true }, { quests: [v] }), null, 'helped');
    assert.equal(line({ [`pq_${v}_seen`]: true }), null, 'no stamp');
});

test('a knock-out settles an open errand: no ticks, step names or reminders, only the stamp', () => {
    const v = `${A}venn`;
    const { social } = questsCase();
    social.deduction.quests[v].stepLabels = ['Look in the box', 'Look in the room'];
    const row = (g) => M.buildDeductionModel(social, { [`pq_${v}_taken`]: true, ...g }, {},
        { questSteps: { [v]: [true, true] }, itemsHeld: [] }).iconBoard.quests.rows[0];
    assert.deepEqual(row({}).ticks, [true, true]);
    assert.equal(row({}).readyLine, Q.bring);
    for (const g of [{ [`pq_${v}_beaten`]: true, [`pq_${v}_revealed`]: true }, { [`pq_${v}_wronged`]: true }]) {
        const r = row(g);
        assert.deepEqual([r.ticks, r.stepLabels, r.progress, r.readyLine], [null, null, '', null]);
        assert.equal(r.state, 'closed');
        assert.ok(r.stamps.length > 0);
    }
    // handed in first: the record of the errand stays
    assert.deepEqual(row({ [`pq_${v}_handed`]: true, [`pq_${v}_beaten`]: true }).ticks, [true, true]);
});

test('topic case: an errand handed in has every step ticked, and named steps are the only ticks', () => {
    const { social } = questsCase();
    social.deduction.topicClues = {};
    social.deduction.quests[`${A}venn`].stepLabels = ['Find it', 'Bring it'];
    const row = (g, extra) => M.buildDeductionModel(social, { [`pq_${A}venn_taken`]: true, ...g }, {}, extra || {}).iconBoard.quests.rows[0];
    const done = row({ [`pq_${A}venn_handed`]: true }, { questSteps: { [`${A}venn`]: [false, false] } });
    assert.deepEqual(done.ticks, [true, true]);
    assert.equal(done.sideTicks, false);
    assert.equal(row({}, { questSteps: { [`${A}venn`]: [true, false] } }).sideTicks, false);
    delete social.deduction.topicClues;
    const other = row({ [`pq_${A}venn_handed`]: true }, { questSteps: { [`${A}venn`]: [false, false] } });
    assert.deepEqual(other.ticks, [false, false]);
    assert.equal(other.sideTicks, true);
});

test('topic case: the gate line counts people helped outside the Order', () => {
    const { social } = questsCase();
    social.deduction.topicClues = {};
    social.deduction.verdictNoun = { guilty: 'Order' };
    social.deduction.gate = 1;
    const line = (g) => M.buildDeductionModel(social, g, {}, {}).iconBoard.quests.gateLine;
    assert.equal(line({}), 'Helped someone outside the Order: 0 of 1. That opens the final call.');
    assert.equal(line({ pq_gate_count: 3 }), 'Helped someone outside the Order: 1 of 1. That opens the final call.');
});

test('topic case: a member noun takes its plural after "one of the" and "outside the"', () => {
    const v = `${A}venn`;
    const { social } = questsCase();
    social.deduction.topicClues = {};
    social.deduction.gate = 1;
    const view = (noun, g) => { social.deduction.verdictNoun = { guilty: noun }; return M.buildDeductionModel(social, { [`pq_${v}_taken`]: true, [`pq_${v}_handed`]: true, ...g }, {}, {}).iconBoard.quests; };
    for (const [noun, plural] of [['Cultist', 'Cultists'], ['ENTROPY agent', 'ENTROPY agents'], ['Spy', 'Spies'], ['Witch', 'Witches'], ['Order', 'Order'], ['Sleepers', 'Sleepers']]) {
        assert.match(view(noun, {}).rows[0].outcomeLine, new RegExp(` is not one of the ${plural}, and trusts you now\\.$`), noun);
        assert.match(view(noun, { [`pq_${v}_revealed`]: true }).rows[0].outcomeLine, new RegExp(` is one of the ${plural}\\.$`), noun);
        assert.equal(view(noun, {}).gateLine, `Helped someone outside the ${plural}: 0 of 1. That opens the final call.`, noun);
    }
});

// play 5: handing in the second errand must leave the first fully ticked, its item gone and its step no longer true
test('topic case: two errands handed in, each order and after a reload, stay fully ticked', () => {
    const { social } = questsCase();
    social.deduction.topicClues = {};
    const [a, b] = [`${A}venn`, `${A}okafor`];
    for (const s of [a, b]) social.deduction.quests[s].stepLabels = ['Find it', 'Bring it'];
    const gone = { questSteps: { [a]: [false, true], [b]: [false, true] }, itemsHeld: [] };
    for (const [first, second] of [[a, b], [b, a]]) {
        const taken = { [`pq_${a}_taken`]: true, [`pq_${b}_taken`]: true };
        const one = { ...taken, [`pq_${first}_handed`]: true };
        const two = { ...one, [`pq_${second}_handed`]: true };
        const rows = (g, cv) => M.buildDeductionModel(social, g, cv, gone).iconBoard.quests.rows;
        for (const [g, cv, done] of [[one, {}, [first]], [two, {}, [first, second]],
            // a reload: the saved globals, or the server's list alone
            [clone(two), { quests: [first, second] }, [a, b]], [taken, { quests: [first, second] }, [a, b]]]) {
            for (const s of done) {
                const row = rows(g, cv).find((r) => r.id === s);
                assert.deepEqual([row.ticks, row.sideTicks], [[true, true], false], `${first} first: ${s}`);
            }
        }
    }
});

test('a relic errand under a person settled by a fight reads as off, the same for cultist and innocent', () => {
    const v = `${A}venn`;
    const { social } = questsCase();
    social.deduction.quests[v] = { title: 'Job venn', relic: true, item: 'key' };
    const cv = { heard: [{ how: 'request', from: v, item: 'the bell' }] };
    const row = (g, opts = {}, view = cv) => M.buildDeductionModel(social, g, view, opts).iconBoard.quests.rows[0];
    assert.match(row({}).readyLine, /^Find the bell for .+\.$/);
    const cultist = { [`pq_${v}_beaten`]: true, [`pq_${v}_revealed`]: true };
    const innocent = { [`pq_${v}_wronged`]: true };
    for (const g of [cultist, innocent]) {
        for (const held of [{}, { [`pq_${v}_ready`]: true }]) {
            const r = row({ ...g, ...held });
            assert.equal(r.readyLine, `Too late. You fought ${r.name}.`);
            assert.equal(r.state, 'closed');
        }
        // handed in first, fought afterwards: the gift keeps its own line
        assert.match(row({ ...g, [`pq_${v}_handed`]: true }, {}, { ...cv, quests: [v] }).readyLine, /^You gave the bell to /);
    }
});

test('a quest with one step has one tick, and is ready when that step is done', () => {
    const taken = { [`pq_${A}venn_taken`]: true };
    const row = (steps, g = {}, itemsHeld = ['key']) => page({ ...taken, ...g }, {}, { questSteps: { [`${A}venn`]: steps }, itemsHeld }).rows[0];
    const open = row([false]);
    assert.deepEqual(open.ticks, [false]);
    assert.equal(open.state, 'open');
    assert.equal(open.progress, Q.stepsNone);
    const ready = row([true]);
    assert.deepEqual(ready.ticks, [true]);
    assert.equal(ready.state, 'ready');
    assert.equal(ready.progress, Q.stepsAll);
    assert.equal(ready.readyLine, Q.ready);
    assert.equal(row([true], {}, []).state, 'open', 'the item still has to be in the bag');
});

test('two and three steps: ready only when every one is done, and nothing is ready on an empty answer', () => {
    const taken = { [`pq_${A}venn_taken`]: true };
    const row = (steps) => page(taken, {}, { questSteps: { [`${A}venn`]: steps }, itemsHeld: ['key'] }).rows[0];
    assert.deepEqual([row([true, false]).state, row([true, false]).progress], ['open', Q.stepsSome]);
    assert.deepEqual([row([true, true]).state, row([true, true]).progress], ['ready', Q.stepsDone]);
    assert.deepEqual(row([true, true, false]).ticks, [true, true, false]);
    assert.deepEqual([row([true, true, false]).state, row([true, true, false]).progress], ['open', '2 of 3 steps done']);
    assert.deepEqual([row([true, true, true]).state, row([true, true, true]).progress], ['ready', Q.stepsAll]);
    assert.equal(row([]).state, 'open');
    assert.equal(row([]).ticks, null);
});

test('a one-step quest with a named step lists that one step, and keeps one tick once handed in', () => {
    const { social } = questsCase();
    social.deduction.topicClues = {};
    social.deduction.quests[`${A}venn`].stepLabels = ['Mend the kettle'];
    const at = (g, steps) => M.buildDeductionModel(social, { [`pq_${A}venn_taken`]: true, ...g }, {}, { questSteps: { [`${A}venn`]: steps }, itemsHeld: ['key'] }).iconBoard.quests.rows[0];
    assert.deepEqual(at({}, [false]).stepLabels, ['Mend the kettle']);
    assert.deepEqual(at({}, []).ticks, [false]);
    assert.deepEqual(at({ [`pq_${A}venn_done`]: true }, [true]).ticks, [true]);
});
