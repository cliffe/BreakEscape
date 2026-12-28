// The icon board's model (ICON_BOARD_PLAN §1, §2.2, §9; packet A1): model.boardView and model.iconBoard.
//  - the key grammar and the text fallback; tri-state leaves; Fits with counting off and the soundness test over
//    random held sets in every deduction scenario;
//  - tiles (nothing on hidden or destroyed ones), nameless pips, full rows, the all-found tick, the count tip;
//  - the ready chip's guards and every `nudge` value in both views;
//  - the result strip, cases (a) to (e) and the count case, and the tide entries.
// Run with: bin/test-js test/js/social-deduction-board-icons-model.test.mjs

import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-deduction-board-icons-model-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const M = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-model.js')).href);
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);
const STR = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')).href);
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));

const clone = (o) => JSON.parse(JSON.stringify(o));
const A = 'ded_a_';
const S0 = STR.deductionStrings({});

// Give every clue and slot an icon, and switch the case to the icon view.
function iconify(fx, extra) {
    const f = clone(fx);
    const d = f.deduction;
    d.boardView = 'icons';
    for (const [c, def] of Object.entries(d.clues)) def.icon = `ic-${c.replace(/_/g, '-')}`;
    d.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    if (extra) extra(d, f);
    return f;
}

// The browser's public view: held cells only in intelFacts (the skeleton keeps every cell's slot).
function pub(fx, held = [], mutate) {
    const f = clone(fx);
    const social = { deduction: f.deduction, people: f.people, intelFacts: {} };
    for (const id of held) social.intelFacts[id] = f.intelFacts[id];
    if (mutate) mutate(social);
    const globals = {};
    for (const id of held) globals[`se_intel_${id}`] = true;
    return { social, globals };
}
const mark = (globals, s, m, profile) => { globals[`ded_mark:${A}${s}`] = JSON.stringify(m === 'guilty' ? { mark: m, profile } : { mark: m, because: [] }); };
function build(fx, held, { globals: extraG, cv, opts, mutate } = {}) {
    const { social, globals } = pub(fx, held, mutate);
    Object.assign(globals, extraG || {});
    return M.buildDeductionModel(social, globals, cv || {}, opts || {});
}
const FA = iconify(FX.A);
const FB = iconify(FX.B);
const row = (m, s) => m.iconBoard.rows.find((r) => r.suspect === s);
const VENN = ['a_venn_pass', 'a_venn_want', 'a_venn_carry_1'];

// ---------------------------------------------------------------- the key grammar and the text fallback

test('boardView: absent means text; icons draws the key; an undrawable rule or a missing icon falls back to text', () => {
    const plain = build(FX.A, []);
    assert.equal(plain.boardView, 'text');
    assert.equal(plain.iconBoard, null);
    const text = build(iconify(FX.A, (d) => { d.boardView = 'text'; }), []);
    assert.equal(text.boardView, 'text');
    assert.equal(text.iconBoard, null);
    const m = build(FA, []);
    assert.equal(m.boardView, 'icons');
    assert.ok(m.iconBoard);
    // not over all / any / markedAtLeast, and any nesting deeper than the grammar, are rejected
    const bad = [
        { not: { all: [{ has: 'garden' }, { has: 'umbrella' }] } },
        { not: { any: [{ has: 'garden' }] } },
        { not: { markedAtLeast: 2 } },
        { all: [{ has: 'garden' }, { all: [{ has: 'umbrella' }, { has: 'notebook' }] }] },
        { all: [{ any: [{ any: [{ has: 'garden' }] }] }] },
        { any: [{ any: [{ has: 'garden' }, { has: 'umbrella' }] }] },
        { all: [{ any: [{ all: [{ any: [{ has: 'garden' }] }] }] }] }
    ];
    for (const rule of bad) {
        const f = iconify(FX.A, (d) => { d.profiles[0].rule = rule; });
        const mm = build(f, []);
        assert.equal(mm.boardView, 'text', JSON.stringify(rule));
        assert.equal(mm.iconBoard, null);
        assert.equal(M.iconAlts(S0, f.deduction, rule), null);
    }
    const noIcon = iconify(FX.A, (d) => { delete d.clues.umbrella.icon; });
    assert.equal(build(noIcon, []).boardView, 'text', 'a clue without an icon cannot be drawn');
});

test('the nudge names the list of the board really drawn, after a fallback too', () => {
    const noIcon = iconify(FX.A, (d) => { delete d.clues.umbrella.icon; });
    const lines = (fx) => build(fx, Object.keys(fx.intelFacts), { mutate: (s) => { s.deduction.nudge = true; } })
        .suspects.flatMap((x) => x.nudgeLines).filter((l) => l.includes('Check the clues against'));
    assert.ok(lines(noIcon).length > 0, 'a card-decided suspect');
    assert.ok(lines(noIcon).every((l) => l.includes(`‘${S0.profilesHeading}’`)), lines(noIcon).join(' | '));
    assert.ok(lines(FA).every((l) => l.includes(`‘${S0.keyHeading}’`)), lines(FA).join(' | '));
});

test('every grammar shape draws: term, all, all with an any, top-level any, markedAtLeast, not has', () => {
    const f = iconify(FX.A, (d) => {
        d.profiles.push(
            { id: 'p_any', label: 'Roamer', text: 't', rule: { any: [{ has: 'garden' }, { all: [{ has: 'archive_pass' }, { has: 'umbrella' }] }] } },
            { id: 'p_in', label: 'Reader', text: 't', icon: 'badge-reader', rule: { all: [{ has: 'lecture_hall' }, { any: [{ has: 'notebook' }, { all: [{ has: 'ward_charm' }, { not: { has: 'umbrella' } }] }] }] } }
        );
    });
    const m = build(f, []);
    const kl = (id) => m.iconBoard.keyLines.find((l) => l.profile === id);
    assert.deepEqual(kl('keyholder').alts.map((a) => a.map((t) => t.kind)), [['has']]);
    assert.equal(kl('keyholder').icon, 'suspect-guilty', 'the hood by default');
    assert.deepEqual(kl('courier').alts.map((a) => a.map((t) => t.kind)), [['has', 'has', 'not']]);
    assert.deepEqual(kl('devotee').alts.map((a) => a.map((t) => [t.kind, t.n, t.icon])), [[['marked', 3, 'star']]]);
    assert.deepEqual(kl('p_any').alts.map((a) => a.map((t) => t.kind)), [['has'], ['has', 'has']]);
    assert.equal(kl('p_in').icon, 'badge-reader');
    const [line] = kl('p_in').alts;
    assert.deepEqual(line.map((t) => t.kind), ['has', 'anyOf']);
    assert.deepEqual(line[1].of.map((a) => a.map((t) => t.kind)), [['has'], ['has', 'not']]);
    // a term carries the clue's icon and full label as alt; a not term reads "no <label>"
    const courier = kl('courier').alts[0];
    assert.equal(courier[0].icon, 'ic-archive-pass');
    assert.equal(courier[0].alt, 'In the Archive');
    assert.equal(courier[2].alt, 'no ward charm');
    assert.equal(kl('devotee').alts[0][0].alt, 'at least 3 cult sign', 'uses markedLabel');
});

test('the key line sentence is built from clause and notClause, never from free text', () => {
    const m = build(FA, []);
    const kl = (id) => m.iconBoard.keyLines.find((l) => l.profile === id);
    assert.equal(kl('keyholder').aria, 'Keyholder: carries the brass Tesseract key');
    assert.equal(kl('courier').aria, 'Courier: was in the Archive and wants the Codex and no ward charm');
    const f = iconify(FX.A, (d) => { d.clues.ward_charm.notClause = 'has no ward charm of any kind'; });
    assert.match(build(f, []).iconBoard.keyLines.find((l) => l.profile === 'courier').aria, /and has no ward charm of any kind$/);
    // an any inside an all reads "a or b"; a top-level any reads its lines joined by "or"
    const g = iconify(FX.A, (d) => {
        d.profiles = [{ id: 'q', label: 'Q', text: 't', rule: { any: [{ has: 'garden' }, { all: [{ has: 'archive_pass' }, { has: 'umbrella' }] }] } }];
    });
    assert.equal(build(g, []).iconBoard.keyLines[0].aria, 'Q: was in the garden or was in the Archive and folded umbrella');
});

// ---------------------------------------------------------------- the nudge values, both views

test('nudge values: the text view treats afterTip and afterFull like false; the icon chip follows the value alone', () => {
    const held = ['a_okafor_carry_1', ...VENN, 'a_ishikawa_pass', 'a_ishikawa_want'];
    for (const [value, textSummary, textCards] of [
        ['summary', true, false], [undefined, true, false], [null, true, false], [true, false, true],
        [false, false, false], ['afterTip', false, false], ['afterFull', false, false]
    ]) {
        const txt = build(clone(FX.A), held, { mutate: (s) => { if (value === undefined) delete s.deduction.nudge; else s.deduction.nudge = value; } });
        assert.equal(txt.nudgeSummary !== null, textSummary, `text summary ${value}`);
        assert.equal(txt.suspects.some((x) => x.nudge), textCards, `text per-card ${value}`);
        assert.equal(txt.boardView, 'text');
    }
    const chip = (value, opts) => build(FA, held, { opts, mutate: (s) => { if (value === undefined) delete s.deduction.nudge; else s.deduction.nudge = value; } }).iconBoard;
    assert.ok(chip('summary').ready > 0, 'summary: from the start');
    assert.ok(chip(undefined).ready > 0);
    assert.equal(chip(true).ready, null, 'per-card is not drawn in the icon view');
    assert.equal(chip(false).ready, null);
    assert.equal(chip('afterTip').ready, null, 'afterTip waits for the tip');
    assert.ok(chip('afterTip', { iconSession: { tipSeen: true } }).ready > 0);
    assert.equal(chip('afterFull').ready, null, 'afterFull waits for a row-full pulse');
    assert.ok(chip('afterFull', { iconSession: { fullPulsed: true } }).ready > 0);
    // the chip's text is a nameless count line
    const ib = chip('summary');
    assert.equal(ib.labels.readyChip, `x ${ib.ready} ready`);
});

test('the ready chip keeps the summary guards: hidden at 0, with fewer than two cards holding a clue, with fewer than two unmarked, and closed', () => {
    const ib = (held, opts, g) => build(FA, held, { opts, globals: g, mutate: (s) => { s.deduction.nudge = 'summary'; } }).iconBoard;
    assert.equal(ib([]).ready, null, 'nothing decidable');
    assert.equal(ib(['a_okafor_carry_1']).ready, null, 'one card with a clue');
    const held = ['a_okafor_carry_1', ...VENN];
    assert.equal(ib(held).ready, 2);
    const g = {};
    for (const s of ['okafor', 'venn', 'marsh', 'ishikawa']) mark(g, s, 'clear');
    assert.equal(ib(held, {}, g).ready, null, 'only one suspect left unmarked');
    assert.equal(build(FA, held, { cv: { closed: true }, mutate: (s) => { s.deduction.nudge = 'summary'; } }).iconBoard.ready, null);
});

// ---------------------------------------------------------------- tiles, pips

test('a slot emptyHint is added to its not-found tiles on every row, and to no other state', () => {
    const hint = (s) => { s.deduction.slots.find((y) => y.id === 'carry').emptyHint = 'Ask at the desk.'; };
    const want = (s) => { hint(s); s.deduction.slots.find((y) => y.id === 'want').emptyHint = 'Never shown.'; };
    const m = build(FA, ['a_okafor_pass', 'a_okafor_carry_1'], { globals: { 'ded_faded:a_okafor_want': true }, mutate: want });
    const r = row(m, `${A}okafor`);
    assert.equal(r.tiles[3].aria, 'What they carry: not found yet. Ask at the desk.');
    assert.equal(r.tiles[1].aria, 'What they want: destroyed');
    assert.ok(!r.tiles[2].aria.includes('Ask at the desk'), 'a found tile has no hint');
    for (const other of m.iconBoard.rows) {
        for (const t of other.tiles.filter((x) => x.slot === 'carry' && x.state === 'unknown')) assert.equal(t.aria, r.tiles[3].aria);
    }
});

test('tiles: one per cell, found or not; hidden and destroyed tiles carry no clue, icon or fact', () => {
    const held = ['a_okafor_pass', 'a_okafor_carry_1'];
    const m = build(FA, held, { globals: { 'ded_faded:a_okafor_want': true } });
    const r = row(m, `${A}okafor`);
    assert.equal(r.tiles.length, 4, 'pass, want, two HAS tiles (oneOrMore)');
    assert.deepEqual(r.tiles.map((t) => [t.slot, t.state]), [['pass', 'found'], ['want', 'destroyed'], ['carry', 'found'], ['carry', 'unknown']]);
    for (const t of r.tiles.filter((x) => x.state !== 'found')) {
        assert.deepEqual(Object.keys(t).sort(), ['alt', 'aria', 'badges', 'slot', 'state']);
        assert.ok(!('icon' in t) && !('clue' in t) && !('fact' in t));
    }
    assert.equal(r.tiles[3].aria, 'What they carry: not found yet');
    assert.equal(r.tiles[1].aria, 'What they want: destroyed');
    assert.deepEqual(r.tiles[1].badges, ['destroyed']);
    assert.equal(r.tiles[0].icon, 'ic-lecture-hall');
    assert.equal(r.tiles[0].alt, 'Okafor: In the lecture hall');
    assert.equal(r.tiles[0].short, 'Okafor: In the lecture hall', 'short falls back to the label');
    assert.deepEqual(r.tiles[0].badges, ['new']);
    assert.equal(r.tiles[0].aria, 'Where they were: Okafor: In the lecture hall, new');
    // seen, recovered and marked
    const seen = build(FA, ['a_okafor_carry_1'], { globals: { 'ded_seen:a_okafor_carry_1': true } });
    assert.deepEqual(row(seen, `${A}okafor`).tiles[2].badges, ['marked']);
    assert.match(row(seen, `${A}okafor`).tiles[2].aria, /, cult sign$/);
    const rec = build(FA, ['a_okafor_carry_1'], { globals: { 'ded_seen:a_okafor_carry_1': true, 'ded_faded:a_okafor_carry_1': true } });
    assert.deepEqual(row(rec, `${A}okafor`).tiles[2].badges, ['recovered', 'marked']);
    // a short on the clue is the Words caption
    const f = iconify(FX.A, (d) => { d.clues.lecture_hall.short = 'Hall'; });
    assert.equal(row(build(f, held), `${A}okafor`).tiles[0].short, 'Hall');
});

test('pips: every clue in the slot, one pip per copy, filled once found; nobody is named', () => {
    const held = ['a_okafor_carry_1', 'a_marsh_pass'];
    const m = build(FA, held);
    const head = m.iconBoard.heads.find((h) => h.slot === 'carry');
    assert.deepEqual([head.icon, head.short, head.label], ['slot-2', 's2', 'What they carry']);
    const key = head.supply.find((x) => x.clue === 'brass_key');
    assert.deepEqual([key.icon, key.alt, key.count, key.found, key.marked, key.allFound], ['ic-brass-key', 'brass key', 1, 1, true, true]);
    const notebook = head.supply.find((x) => x.clue === 'notebook');
    assert.deepEqual([notebook.count, notebook.found, notebook.allFound], [2, 0, false]);
    assert.equal(head.allFound, false);
    for (const h of m.iconBoard.heads) for (const x of h.supply) assert.deepEqual(Object.keys(x).sort(), ['allFound', 'alt', 'clue', 'count', 'found', 'icon', 'marked']);
    // a destroyed copy is not found, so a tamper keeps the icon unticked
    const t = build(FA, [], { globals: { 'ded_faded:a_okafor_carry_1': true } });
    const k2 = t.iconBoard.heads.find((h) => h.slot === 'carry').supply.find((x) => x.clue === 'brass_key');
    assert.deepEqual([k2.found, k2.allFound], [0, false]);
    // showMarked false: the supply star goes with the cell star
    const nm = build(FA, [], { mutate: (s) => { s.deduction.showMarked = false; } });
    assert.equal(nm.iconBoard.heads.find((h) => h.slot === 'carry').supply.find((x) => x.clue === 'brass_key').marked, false);
});

// ---------------------------------------------------------------- full rows and the count tip

test('a full row: every tile found; destroyed tiles count as not found; the lock text says "Full: k of k"', () => {
    const okafor = ['a_okafor_pass', 'a_okafor_want', 'a_okafor_carry_1', 'a_okafor_carry_2'];
    const r = row(build(FA, okafor), `${A}okafor`);
    assert.equal(r.full, true);
    assert.equal(r.fullText, 'Full: 4 of 4');
    const d = row(build(FA, okafor.slice(0, 3), { globals: { 'ded_faded:a_okafor_carry_2': true } }), `${A}okafor`);
    assert.equal(d.full, false);
    assert.equal(d.fullText, null);
    assert.deepEqual(build(FA, okafor).iconBoard.full, [`${A}okafor`]);
});

test('the count tip: only when a row becomes full during play while a pip is empty, once, never for rows full at the first open', () => {
    const okafor = ['a_okafor_pass', 'a_okafor_want', 'a_okafor_carry_1', 'a_okafor_carry_2'];
    const ib = (held, session, mutate) => build(FA, held, { opts: { iconSession: session }, mutate }).iconBoard;
    // first open (no baseline): the row is full but nothing fires
    let m = ib(okafor, null);
    assert.equal(m.tip.fire, false);
    assert.equal(row({ iconBoard: m }, `${A}okafor`).newlyFull, false);
    const before = okafor.slice(0, 3);
    const first = ib(before, { baseline: [] });
    assert.deepEqual(first.full, []);
    m = ib(okafor, { baseline: first.full });
    assert.equal(m.tip.fire, true);
    assert.equal(row({ iconBoard: m }, `${A}okafor`).newlyFull, true);
    assert.equal(m.tip.text, S0.countTip);
    // seen once: never again; countTip false: never
    assert.equal(ib(okafor, { baseline: [], tipSeen: true }).tip.fire, false);
    assert.equal(ib(okafor, { baseline: [] }, (s) => { s.deduction.countTip = false; }).tip.fire, false);
    assert.equal(ib(okafor, { baseline: [] }, (s) => { s.deduction.countTip = false; }).tip.enabled, false);
    // every pip filled: nothing left to teach
    const all = Object.keys(FX.A.intelFacts);
    assert.equal(ib(all, { baseline: [] }).tip.fire, false, 'no pip is empty');
    // the tip text and the model name no row and no sign
    const labels = Object.values(FX.A.deduction.clues).map((c) => c.label.toLowerCase());
    assert.ok(!labels.some((l) => m.tip.text.toLowerCase().includes(l)));
    assert.ok(!/okafor/i.test(m.tip.text));
});

test('nudge afterTip: the chip appears once the tip fires or is seen; afterFull on the first row-full pulse', () => {
    const okafor = ['a_okafor_pass', 'a_okafor_want', 'a_okafor_carry_1', 'a_okafor_carry_2', ...VENN, 'a_ishikawa_pass', 'a_ishikawa_want'];
    const prior = okafor.filter((f) => f !== 'a_okafor_carry_2');
    const base = build(FA, prior).iconBoard.full;
    const at = (value, session) => build(FA, okafor, { opts: { iconSession: session }, mutate: (s) => { s.deduction.nudge = value; } }).iconBoard;
    assert.ok(at('afterTip', { baseline: base }).ready > 0, 'the tip fires on this fill');
    assert.equal(at('afterTip', { baseline: null }).ready, null, 'no fill, no tip');
    assert.ok(at('afterFull', { baseline: base }).ready > 0);
    assert.equal(at('afterFull', { baseline: null }).ready, null);
    assert.equal(at('afterFull', { baseline: base }).readyAppears, true);
    assert.equal(at('afterFull', { baseline: base, readySeen: true }).readyAppears, false);
});

// ---------------------------------------------------------------- the Sherlock click

test('fits: the picked line holds on found tiles alone (counting off), only after a mark, tiles outlined', () => {
    const g = {};
    mark(g, 'okafor', 'guilty', 'keyholder');
    let m = build(FA, ['a_okafor_carry_1', 'a_okafor_pass'], { globals: g });
    const f = row(m, `${A}okafor`).fits;
    assert.equal(f.profile, 'keyholder');
    assert.deepEqual(f.tileIdx, [2]);
    assert.equal(f.live, 'Dr Adaeze Okafor: brass key fits Keyholder');
    // no mark, a clear mark or a different line: nothing
    assert.equal(row(build(FA, ['a_okafor_carry_1']), `${A}okafor`).fits, null);
    const g2 = {};
    mark(g2, 'okafor', 'guilty', 'courier');
    assert.equal(row(build(FA, ['a_okafor_carry_1'], { globals: g2 }), `${A}okafor`).fits, null, 'courier does not hold');
    const g3 = {};
    mark(g3, 'okafor', 'clear');
    assert.equal(row(build(FA, ['a_okafor_carry_1'], { globals: g3 }), `${A}okafor`).fits, null);
    // a line that holds only by counting gets nothing: Venn held in full is clear; use the pigeonhole on a one-copy clue
    const f2 = iconify(FX.A, (d) => { d.profiles = [{ id: 'g', label: 'G', text: 't', rule: { has: 'garden' } }]; });
    const others = ['a_okafor_pass', 'a_venn_pass', 'a_ishikawa_pass', 'a_delacroix_pass'];
    const g4 = {};
    mark(g4, 'marsh', 'guilty', 'g');
    const mm = build(f2, others, { globals: g4 });
    assert.equal(D.evaluateAll(others, f2.deduction, FX.A.intelFacts)[`${A}marsh`].profiles.g, 'T', 'by the pigeonhole');
    assert.equal(row(mm, `${A}marsh`).fits, null, 'a count-only fit is not shown');
    // a not leaf works on found tiles alone: Venn is not a courier because she is not in the Archive?  here ward charm
    const f3 = iconify(FX.A, (d) => { d.profiles = [{ id: 'n', label: 'N', text: 't', rule: { all: [{ has: 'archive_pass' }, { not: { has: 'ward_charm' } }] } }]; });
    const g5 = {};
    mark(g5, 'ishikawa', 'guilty', 'n');
    const held = ['a_ishikawa_pass', 'a_ishikawa_carry_1', 'a_ishikawa_carry_2'];
    assert.equal(row(build(f3, held, { globals: g5 }), `${A}ishikawa`).fits, null, 'ward charm held breaks the not');
    const held2 = ['a_venn_pass', 'a_venn_want'];
    const g6 = {};
    mark(g6, 'venn', 'guilty', 'n');
    // venn's carry cell is hidden, so not has ward_charm is unknown: no fit yet
    assert.equal(row(build(f3, held2, { globals: g6 }), `${A}venn`).fits, null);
});

test('fits: the signature changes only with the suspect\'s own held cells; a locked or closed suspect has none', () => {
    const g = {};
    mark(g, 'okafor', 'guilty', 'keyholder');
    const sig = (held) => row(build(FA, held, { globals: g }), `${A}okafor`).fits.sig;
    const a = sig(['a_okafor_carry_1']);
    assert.equal(sig(['a_okafor_carry_1', 'a_venn_pass']), a, 'another suspect\'s cell');
    assert.notEqual(sig(['a_okafor_carry_1', 'a_okafor_pass']), a, 'their own cell');
    const locked = build(FA, ['a_okafor_carry_1'], { globals: g, cv: { verdicts: { [`${A}okafor`]: { value: 'guilty', kind: 'accuse' } } } });
    assert.equal(row(locked, `${A}okafor`).fits, null);
    assert.equal(row(build(FA, ['a_okafor_carry_1'], { globals: g, cv: { closed: true } }), `${A}okafor`).fits, null);
});

function randHeld(facts, rnd) { return facts.filter(() => rnd() < 0.15 + 0.7 * rnd()); }
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

function renderScenario(id) {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'puts ERB.new(STDIN.read).result(binding)'],
        { input: readFileSync(join(root, 'scenarios', id, 'scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
    if (r.status !== 0) return null;
    try { return JSON.parse(r.stdout); } catch (e) { return null; }
}

test('soundness: over random held sets in every deduction scenario, fits implies the profile is T on the held set and in the truth', () => {
    const cases = [{ id: 'fixture A', ded: FX.A.deduction, intel: FX.A.intelFacts }, { id: 'fixture B', ded: FX.B.deduction, intel: FX.B.intelFacts }];
    for (const id of readdirSync(join(root, 'scenarios'))) {
        const file = join(root, 'scenarios', id, 'scenario.json.erb');
        if (!existsSync(file) || !readFileSync(file, 'utf8').includes('"deduction"')) continue;
        const sc = renderScenario(id);
        const ded = sc && sc.social && sc.social.deduction;
        if (ded && Array.isArray(ded.profiles) && ded.profiles.length && sc.social.intelFacts) cases.push({ id, ded, intel: sc.social.intelFacts });
    }
    assert.ok(cases.length >= 8, `only ${cases.length} deduction cases found`);
    let fitsSeen = 0;
    for (const { id, ded, intel } of cases) {
        const facts = D.cellsOf(ded, intel).map((c) => c.fact);
        const T = D.truth(ded, intel);
        const rnd = rng(7 + facts.length);
        const sets = [[], facts, ...Array.from({ length: 300 }, () => randHeld(facts, rnd))];
        for (const held of sets) {
            const ev = D.evaluateAll(held, ded, intel);
            for (const s of ded.suspects) {
                for (const p of ded.profiles) {
                    if (!M.iconFits(ded, intel, held, s, p.id)) continue;
                    fitsSeen += 1;
                    assert.equal(ev[s].profiles[p.id], 'T', `${id} ${s} ${p.id} on the held set`);
                    assert.equal(T[s].profiles[p.id], 'T', `${id} ${s} ${p.id} in the truth`);
                }
            }
        }
        // a second check: fits for a suspect changes only when that suspect's own held cells change
        const own = (s) => new Set(D.cellsOf(ded, intel).filter((c) => c.suspect === s).map((c) => c.fact));
        for (let i = 0; i < 40; i += 1) {
            const h1 = randHeld(facts, rnd);
            const s = ded.suspects[Math.floor(rnd() * ded.suspects.length)];
            const mine = own(s);
            const h2 = h1.filter((f) => mine.has(f)).concat(randHeld(facts.filter((f) => !mine.has(f)), rnd));
            for (const p of ded.profiles) assert.equal(M.iconFits(ded, intel, h1, s, p.id), M.iconFits(ded, intel, h2, s, p.id), `${id} ${s} ${p.id}: another suspect's cells moved it`);
        }
    }
    assert.ok(fitsSeen > 0, 'the soundness test saw at least one fit');
});

// ---------------------------------------------------------------- the result strip

function lv(outcome, s, held, extra) { return { [`${A}${s}`]: { outcome, truth: null, heldAtCall: held, doomEntries: [], ...(extra || {}) } }; }
const strip = (fx, held, s, v, { pick, opts, nowHeld } = {}) => {
    const g = {};
    if (pick === null) mark(g, s, 'clear');
    else if (pick) mark(g, s, 'guilty', pick);
    const m = build(fx, nowHeld || held, { globals: g, opts: { lastVerdicts: v, ...(opts || {}) } });
    return row(m, `${A}${s}`).result;
};
const termIds = (r) => r.leaves.map((l) => `${l.term.kind}:${l.term.clue || l.term.n}=${l.value}`);

test('strip (a): a wrong guilty call the held set already ruled out shows the broken leaf and the tile that broke it', () => {
    const r = strip(FA, VENN, 'venn', lv('wrong_guilty', 'venn', VENN), { pick: 'courier' });
    assert.equal(r.case, 'a');
    assert.equal(r.live, true);
    assert.equal(r.heldNow, false);
    assert.deepEqual(r.stamp, { badge: 'cross', noun: FX.A.deduction.verdictNoun.clear });
    assert.equal(r.line.profile, 'courier');
    assert.deepEqual(termIds(r), ['has:wants_codex=F']);
    // the tile in the same exactlyOne slot that broke it: Venn's "wants funding" (tile 1)
    assert.deepEqual(r.leaves[0].brokeBy, [1]);
    assert.equal(r.leaves[0].byCount, false);
    // a crossed not leaf shows the found tile that broke it
    const f = iconify(FX.A, (d) => { d.profiles = [{ id: 'n', label: 'N', text: 't', rule: { all: [{ has: 'archive_pass' }, { not: { has: 'ward_charm' } }] } }]; });
    const held = ['a_venn_pass', 'a_venn_want', 'a_venn_carry_1'];
    const rn = strip(f, held, 'venn', lv('wrong_guilty', 'venn', held), { pick: 'n' });
    assert.equal(rn.case, 'a');
    assert.deepEqual(termIds(rn), ['not:ward_charm=F']);
    assert.deepEqual(rn.leaves[0].brokeBy, [2], 'the ward charm tile');
    // no pick, several lines ruled out: every broken leaf, no single line
    const r2 = strip(FA, VENN, 'venn', lv('wrong_guilty', 'venn', VENN), { pick: undefined });
    assert.equal(r2.case, 'a');
    assert.equal(r2.line, null);
    assert.ok(r2.leaves.length >= 2);
    assert.ok(r2.leaves.every((l) => l.value === 'F'));
});

test('strip (b), (c), (d): the picked line, the only line, or "none of the key lines fit"', () => {
    const none = [];
    const b = strip(FA, none, 'ishikawa', lv('wrong_guilty', 'ishikawa', none), { pick: 'courier' });
    assert.equal(b.case, 'b');
    assert.equal(b.line.profile, 'courier');
    assert.deepEqual(termIds(b), ['has:archive_pass=U', 'has:wants_codex=U', 'not:ward_charm=U']);
    assert.ok(b.leaves.every((l) => l.byCount === false && l.tiles.length === 0));
    // some tiles held: found ones are solid with their tile
    const some = ['a_ishikawa_pass'];
    const b2 = strip(FA, some, 'ishikawa', lv('wrong_guilty', 'ishikawa', some), { pick: 'courier' });
    assert.equal(b2.leaves[0].value, 'T');
    assert.deepEqual(b2.leaves[0].tiles, [0]);
    // (c) one profile, no pick (fixture B)
    const heldB = ['b_okoro_access'];
    const c = (() => { const m = build(FB, heldB, { opts: { lastVerdicts: { ded_b_haddad: { outcome: 'wrong_guilty', heldAtCall: heldB, doomEntries: [] } } } }); return row(m, 'ded_b_haddad').result; })();
    assert.equal(c.case, 'c');
    assert.equal(c.line.profile, 'insider');
    assert.equal(c.leaves.length, 3);
    // (d) no pick, more than one profile
    const d = strip(FA, none, 'ishikawa', lv('wrong_guilty', 'ishikawa', none), { pick: undefined });
    assert.equal(d.case, 'd');
    assert.equal(d.text, 'None of the key lines fit what you had found.');
    assert.equal(d.line, null);
    assert.deepEqual(d.leaves, []);
    // the strings are overridable
    const e = strip(FA, none, 'ishikawa', lv('wrong_guilty', 'ishikawa', none), { pick: undefined, opts: {} });
    assert.equal(e.text, S0.noneFit);
});

test('strip, missed guilty: the truth line with the row\'s tiles (found solid, the rest ?); after a reload the lines not ruled out', () => {
    const held = ['a_marsh_pass', 'a_marsh_carry_1'];
    const r = strip(FA, held, 'marsh', lv('missed_guilty', 'marsh', held, { truth: { status: 'guilty', profile: 'devotee' } }), { pick: null });
    assert.deepEqual(r.stamp, { badge: 'cross', noun: FX.A.deduction.verdictNoun.guilty });
    assert.equal(r.line.profile, 'devotee');
    assert.equal(r.case, null);
    assert.deepEqual(termIds(r), ['marked:3=U']);
    assert.deepEqual(r.leaves[0].tiles, [2], 'the one marked tile the player holds');
    // reload: no lastVerdicts, only the stored outcome; the lines their found tiles do not rule out
    const g = {};
    const m = build(FA, held, { globals: g, cv: { outcomes: { [`${A}marsh`]: 'missed_guilty' } } });
    const rr = row(m, `${A}marsh`).result;
    assert.equal(rr.live, false);
    assert.equal(rr.heldNow, true);
    assert.deepEqual(rr.tide, []);
    assert.ok(rr.lines.length >= 1);
    assert.ok(rr.lines.every((x) => x.leaves.every((l) => l.value !== 'F')));
    assert.ok(!rr.lines.some((x) => x.line.profile === 'courier'), 'courier is ruled out by the garden pass');
    assert.equal(m.iconBoard.labels.holdNow, 'with what you hold now');
});

test('strip, right guilty: the picked line when it fits; any other line that fits; a count-only leaf gets "by count"', () => {
    const held = ['a_okafor_carry_1', 'a_okafor_pass'];
    const picked = strip(FA, held, 'okafor', lv('right_guilty', 'okafor', held), { pick: 'keyholder' });
    assert.equal(picked.case, null);
    assert.deepEqual([picked.stamp.badge, picked.line.profile], ['tick', 'keyholder']);
    assert.deepEqual(termIds(picked), ['has:brass_key=T']);
    assert.equal(picked.leaves[0].byCount, false);
    assert.deepEqual(picked.leaves[0].tiles, [2]);
    // the pick does not fit but another line does: that line
    const other = strip(FA, held, 'okafor', lv('right_guilty', 'okafor', held), { pick: 'courier' });
    assert.equal(other.line.profile, 'keyholder');
    // no pick at all: still the fitting line
    assert.equal(strip(FA, held, 'okafor', lv('right_guilty', 'okafor', held), { pick: undefined }).line.profile, 'keyholder');
    // a leaf that holds only by counting: found by a seeded search over fixture A (the evaluator proves it)
    let found = null;
    const facts = Object.keys(FX.A.intelFacts);
    const rnd = rng(99);
    for (let i = 0; i < 4000 && !found; i += 1) {
        const h = randHeld(facts, rnd);
        const ev = D.evaluateAll(h, FX.A.deduction, FX.A.intelFacts);
        for (const s of FX.A.deduction.suspects) {
            if (ev[s].status !== 'guilty' || ev[s].decidedBy !== 'count') continue;
            if (D.matchedClause(s, h, FX.A.deduction, FX.A.intelFacts)) found = { h, s: s.slice(A.length) };
        }
    }
    assert.ok(found, 'fixture A has a guilty call that is settled by a count-only profile leaf');
    const bc = strip(FA, found.h, found.s, lv('right_guilty', found.s, found.h), { pick: undefined });
    assert.ok(bc.leaves.some((l) => l.byCount === true), 'a count-only leaf is badged');
    assert.ok(bc.leaves.every((l) => l.value === 'T'));
});

test('strip, right guilty: "Settled by the count: N to find" only when the count settled it, else case (e) and never "Settled by the count"', () => {
    // two guilty in the case; the three others are held in full and clear, so the two open ones are guilty by the count
    const f = iconify(FX.A, (d) => { d.guiltyCount = 2; });
    const clearHeld = [...VENN, 'a_ishikawa_pass', 'a_ishikawa_want', 'a_ishikawa_carry_1', 'a_ishikawa_carry_2', 'a_delacroix_pass', 'a_delacroix_want', 'a_delacroix_carry_1'];
    const ev = D.evaluateAll(clearHeld, f.deduction, f.intelFacts);
    assert.equal(ev[`${A}marsh`].status, 'guilty');
    assert.equal(ev[`${A}marsh`].decidedBy, 'count');
    const r = strip(f, clearHeld, 'marsh', lv('right_guilty', 'marsh', clearHeld), { pick: undefined });
    assert.equal(r.case, 'count');
    assert.equal(r.text, 'Settled by the count: 2 to find');
    assert.deepEqual(r.leaves, []);
    // undecided evidence: a right call that no line completes (case e), picked line shown tri-state
    const held = ['a_marsh_pass'];
    const e = strip(FA, held, 'marsh', lv('right_guilty', 'marsh', held), { pick: 'devotee' });
    assert.equal(D.evaluateAll(held, FA.deduction, FA.intelFacts)[`${A}marsh`].status, 'undetermined');
    assert.equal(e.case, 'e');
    assert.equal(e.text, 'Right, though no key line was complete on what you had found.');
    assert.ok(!/count/i.test(e.text));
    assert.equal(e.line.profile, 'devotee');
    assert.deepEqual(termIds(e), ['marked:3=U']);
    const e2 = strip(FA, held, 'marsh', lv('right_guilty', 'marsh', held), { pick: undefined });
    assert.equal(e2.case, 'e');
    assert.equal(e2.line, null);
});

test('strip, right clear: the broken leaves if any, else nothing more', () => {
    const r = strip(FA, VENN, 'venn', lv('right_clear', 'venn', VENN), { pick: null });
    assert.deepEqual([r.stamp.badge, r.case], ['tick', null]);
    assert.ok(r.leaves.length >= 1 && r.leaves.every((l) => l.value === 'F'));
    const bare = strip(FA, [], 'venn', lv('right_clear', 'venn', []), { pick: null });
    assert.deepEqual(bare.leaves, []);
    assert.equal(bare.line, null);
    assert.equal(bare.text, null);
});

test('strip: a call in the world with no board mark has no picked line; no outcome means no strip; unknown outcomes are ignored', () => {
    const none = strip(FA, [], 'ishikawa', lv('wrong_guilty', 'ishikawa', []), { pick: undefined });
    assert.equal(none.case, 'd');
    assert.equal(row(build(FA, []), `${A}ishikawa`).result, null);
    assert.equal(row(build(FA, [], { cv: { outcomes: { [`${A}ishikawa`]: 'bogus' } } }), `${A}ishikawa`).result, null);
});

test('strip: the why is judged on the held set at the call; the reload form on today\'s held set', () => {
    // at the call Venn's cells were held; later nothing changed: same answer both ways
    const live = strip(FA, VENN, 'venn', lv('wrong_guilty', 'venn', VENN), { pick: 'courier' });
    const reload = (() => { const g = {}; mark(g, 'venn', 'guilty', 'courier'); return row(build(FA, VENN, { globals: g, cv: { outcomes: { [`${A}venn`]: 'wrong_guilty' } } }), `${A}venn`).result; })();
    assert.equal(reload.live, false);
    assert.equal(reload.case, live.case);
    assert.deepEqual(termIds(reload), termIds(live));
    // the call-time set is not today's: a cell found after the call does not change the live strip
    const earlier = ['a_ishikawa_pass'];
    const after = ['a_ishikawa_pass', 'a_ishikawa_want', 'a_ishikawa_carry_1', 'a_ishikawa_carry_2'];
    const g = {}; mark(g, 'ishikawa', 'guilty', 'courier');
    const m = build(FA, after, { globals: g, opts: { lastVerdicts: lv('wrong_guilty', 'ishikawa', earlier) } });
    const r = row(m, `${A}ishikawa`).result;
    assert.equal(r.case, 'b', 'at the call nothing ruled the line out');
    assert.deepEqual(termIds(r), ['has:archive_pass=T', 'has:wants_codex=U', 'not:ward_charm=U']);
});

test('strip: "with what you hold now" (heldNow) shows only when the call is not in this session\'s memory, i.e. after a reload', () => {
    const live = strip(FA, VENN, 'venn', lv('wrong_guilty', 'venn', VENN), { pick: 'courier' });
    assert.equal(live.live, true);
    assert.equal(live.heldNow, false, 'a call made this session never shows the label, however often the board is opened');
    const g = {}; mark(g, 'venn', 'guilty', 'courier');
    const reload = row(build(FA, VENN, { globals: g, cv: { outcomes: { [`${A}venn`]: 'wrong_guilty' } } }), `${A}venn`).result;
    assert.equal(reload.heldNow, true);
});

test('strip tide: one entry per doom entry (a quiet one too: toast false only skips the toast), signed amount and reason; no entries give none', () => {
    const entries = [{ source: 'wrong_call', amount: 27, reason: 'Wrong call: the circle was warned', level: 40 }, { source: 'x', amount: -3, reason: '', level: 37, quiet: true }, { source: 'y', amount: -3, reason: 'Calmed', level: 37 }];
    const r = strip(FA, [], 'ishikawa', lv('wrong_guilty', 'ishikawa', [], { doomEntries: entries }), { pick: undefined });
    assert.deepEqual(r.tide, [{ amount: 27, reason: 'Wrong call: the circle was warned', level: 40 }, { amount: -3, reason: '', level: 37 }, { amount: -3, reason: 'Calmed', level: 37 }]);
    assert.deepEqual(strip(FA, [], 'ishikawa', lv('wrong_guilty', 'ishikawa', []), { pick: undefined }).tide, []);
});

test('the tide chip: from the doom view the caller passes; null without one', () => {
    assert.equal(build(FA, []).iconBoard.tideChip, null);
    const m = build(FA, [], { opts: { doomView: { shown: false, readout: '3.1 ft', labels: ['a'], level: 31 } } });
    assert.deepEqual(m.iconBoard.tideChip, { shown: false, readout: '3.1 ft', labels: ['a'], level: 31 });
    assert.equal(build(FA, [], { opts: { doomView: { shown: true, level: 2 } } }).iconBoard.tideChip.shown, true);
});

// ---------------------------------------------------------------- the rest of the shape

test('model shape: guilty count, key heading and string overrides, words default, rows in suspect order', () => {
    const f = iconify(FX.A, (d) => { d.guiltyCount = 2; d.strings = { keyHeading: "The circle's signs", keyGuilty: 'N: <k>', fitsStamp: 'Matches' }; });
    const m = build(f, []);
    assert.equal(m.iconBoard.guiltyCount, 2);
    assert.equal(m.iconBoard.keyHeading, "The circle's signs");
    assert.equal(m.iconBoard.labels.keyGuilty, 'N: 2');
    assert.equal(m.iconBoard.labels.fitsStamp, 'Matches');
    assert.equal(m.iconBoard.wordsDefault, false);
    assert.deepEqual(m.iconBoard.rows.map((r) => r.suspect), FX.A.deduction.suspects);
    const plain = build(FA, []);
    assert.equal(plain.iconBoard.guiltyCount, null);
    assert.equal(plain.iconBoard.keyHeading, 'Key');
    // the text model is untouched
    assert.ok(Array.isArray(plain.suspects) && plain.counts.length > 0);
});

test('the new strings: twenty overridable keys; the counting-praise defaults say the count settles it', () => {
    for (const k of ['keyHeading', 'keyGuilty', 'readyChip', 'wordsToggle', 'tileUnknown', 'tileDestroyed', 'fitsStamp', 'byCount', 'noneFit', 'settledByCount', 'holdNow', 'rowFull', 'allFound', 'countTip', 'readyLive', 'leafNo', 'leafHas', 'leafRuledOut', 'leafNotFound', 'supplyCount']) {
        assert.ok(STR.OVERRIDABLE_KEYS.includes(k), k);
        assert.ok(typeof S0[k] === 'string' && S0[k], k);
    }
    assert.ok(!/you named them by the count/i.test(S0.truthGuiltyCount));
    assert.ok(!/you worked this out by count/i.test(S0.pigeonholeUnfound));
    assert.match(S0.truthGuiltyCount, /the count settles it/);
    assert.match(S0.pigeonholeUnfound, /the count settles it/);
    assert.equal(STR.fillString(S0.rowFull, { k: 3 }), 'Full: 3 of 3');
});

// ---------------------------------------------------------------- the Deduced stamp (ICON_BOARD_PLAN 11.8): read from cv.deduced, never computed

// A guilty call settled by counting alone: found by a seeded search over fixture A (the evaluator proves it).
function countCall() {
    const facts = Object.keys(FX.A.intelFacts);
    const rnd = rng(99);
    for (let i = 0; i < 4000; i += 1) {
        const h = randHeld(facts, rnd);
        const ev = D.evaluateAll(h, FX.A.deduction, FX.A.intelFacts);
        for (const s of FX.A.deduction.suspects) {
            if (ev[s].status === 'guilty' && ev[s].decidedBy === 'count' && ev[s].matched && D.countLines(ev[s]).length) {
                return { held: h, s: s.slice(A.length), ev: ev[s] };
            }
        }
    }
    return null;
}
const CC = countCall();
const stampCv = (c, extra) => ({ outcomes: { [`${A}${c.s}`]: 'right_guilty' }, deduced: { [`${A}${c.s}`]: c.ev.matched }, ...(extra || {}) });

test('Deduced model: the search finds a counted call (a count line exists in fixture A)', () => {
    assert.ok(CC, 'a held set where a guilty call is decided by count with a matched profile');
    assert.deepEqual(D.countLines(CC.ev).includes(CC.ev.matched), true);
});

test('Deduced model: cv.deduced stamps a live row, a closed (not live) row and a reload; none without it; never on another outcome', () => {
    const sus = `${A}${CC.s}`;
    // live row: the call's own answer is in lastVerdicts, the stamp comes from the case view
    const live = build(FA, CC.held, { cv: stampCv(CC), opts: { lastVerdicts: lv('right_guilty', CC.s, CC.held) } });
    assert.equal(row(live, sus).result.live, true);
    assert.deepEqual(row(live, sus).result.deduced, { profile: CC.ev.matched });
    // the close path / a reload: outcome from the case view, not live
    const reload = build(FA, CC.held, { cv: stampCv(CC) });
    assert.equal(row(reload, sus).result.live, false);
    assert.deepEqual(row(reload, sus).result.deduced, { profile: CC.ev.matched });
    // none without cv.deduced (an old save), and an empty map
    assert.equal(row(build(FA, CC.held, { cv: { outcomes: { [sus]: 'right_guilty' } } }), sus).result.deduced, undefined);
    assert.equal(row(build(FA, CC.held, { cv: { outcomes: { [sus]: 'right_guilty' }, deduced: {} } }), sus).result.deduced, undefined);
    // a stamp for another outcome, or for a profile the case does not have, draws nothing
    assert.equal(row(build(FA, CC.held, { cv: { outcomes: { [sus]: 'wrong_guilty' }, deduced: { [sus]: CC.ev.matched } } }), sus).result.deduced, undefined);
    assert.equal(row(build(FA, CC.held, { cv: { outcomes: { [sus]: 'right_guilty' }, deduced: { [sus]: 'nope' } } }), sus).result.deduced, undefined);
    // the model never computes it: the same held set with no stamp from the server has none
    assert.equal(row(build(FA, CC.held, { cv: { outcomes: { [sus]: 'right_guilty' } }, opts: { lastVerdicts: lv('right_guilty', CC.s, CC.held) } }), sus).result.deduced, undefined);
});

test('Deduced model: after a reload with a later find the strip stays pinned to the stamp\'s line, leaves held now', () => {
    const sus = `${A}${CC.s}`;
    const all = Object.keys(FX.A.intelFacts);
    const later = build(FA, all, { cv: stampCv(CC) });
    const r = row(later, sus).result;
    assert.equal(r.line.profile, CC.ev.matched, 'pinned');
    assert.equal(r.heldNow, true);
    assert.ok(r.leaves.length > 0 && r.leaves.every((l) => l.value === 'T'), 'every leaf found by now');
    assert.equal(r.deduced.profile, CC.ev.matched);
});

test('Deduced model: the gold outline comes from the stored call-time byCount when the stamp\'s profile is the stored first profile; else the leaves counted now', () => {
    const sus = `${A}${CC.s}`;
    const stored = { byCount: CC.ev.byCount, profiles: D.countLines(CC.ev), outcome: 'right_guilty' };
    const withReveal = (rv) => (social) => { social.deduction.reveal = { suspects: { [sus]: rv } }; };
    const fromStored = build(FA, CC.held, { cv: stampCv(CC), mutate: withReveal(stored) });
    const lvs = row(fromStored, sus).result.leaves;
    const want = lvs.map((l) => CC.ev.byCount.some((e) => (l.term.kind === 'marked' ? e.how === 'markedForced' : e.clue === l.term.clue)));
    assert.deepEqual(lvs.map((l) => l.deduced === true), want, 'exactly the stored terms');
    // stored byCount that names nothing outlines nothing, even if a leaf is counted now
    const none = build(FA, CC.held, { cv: stampCv(CC), mutate: withReveal({ byCount: [], profiles: D.countLines(CC.ev) }) });
    assert.ok(row(none, sus).result.leaves.every((l) => l.deduced === false));
    // a stored first profile that is not the stamp's: fall back to the leaves counted now
    const other = D.countLines(CC.ev).length > 1 ? D.countLines(CC.ev)[1] : 'elsewhere';
    const fallback = build(FA, CC.held, { cv: stampCv(CC), mutate: withReveal({ byCount: [], profiles: [other] }) });
    assert.deepEqual(row(fallback, sus).result.leaves.map((l) => l.deduced), row(fallback, sus).result.leaves.map((l) => l.byCount));
    // before disclosure (no reveal at all): counted now
    const before = build(FA, CC.held, { cv: stampCv(CC) });
    assert.deepEqual(row(before, sus).result.leaves.map((l) => l.deduced), row(before, sus).result.leaves.map((l) => l.byCount));
});

test('Deduced model: two count lines and the pick is the second: the stamp and the strip follow the pick, the outline is counted now (the stored first profile is another)', () => {
    const sus = `${A}${CC.s}`;
    const twin = (d) => { d.profiles.push({ ...clone(d.profiles.find((p) => p.id === CC.ev.matched)), id: 'twin_line', label: 'Twin line' }); };
    const f2 = iconify(FX.A, twin);
    const cv = { outcomes: { [sus]: 'right_guilty' }, deduced: { [sus]: 'twin_line' } };
    const stored = { byCount: CC.ev.byCount, profiles: [CC.ev.matched, 'twin_line'], outcome: 'right_guilty' };
    const m = build(f2, CC.held, { cv, mutate: (social) => { social.deduction.reveal = { suspects: { [sus]: stored } }; } });
    const r = row(m, sus).result;
    assert.deepEqual(r.deduced, { profile: 'twin_line' });
    assert.equal(r.line.profile, 'twin_line', 'pinned to the pick, not the first count line');
    assert.deepEqual(r.leaves.map((l) => l.deduced), r.leaves.map((l) => l.byCount), 'the stored trace is the first profile\'s, so the outline is what is counted now');
    // the same call naming the first line still uses the stored trace
    const first = build(f2, CC.held, { cv: { ...cv, deduced: { [sus]: CC.ev.matched } }, mutate: (social) => { social.deduction.reveal = { suspects: { [sus]: stored } }; } });
    assert.equal(row(first, sus).result.line.profile, CC.ev.matched);
});

test('Deduced model: a later find after disclosure: the outline is the stored call-time trace, not what the larger held set counts', () => {
    const sus = `${A}${CC.s}`;
    const all = Object.keys(FX.A.intelFacts);
    const stored = { byCount: CC.ev.byCount, profiles: D.countLines(CC.ev), outcome: 'right_guilty' };
    const m = build(FA, all, { cv: stampCv(CC), mutate: (social) => { social.deduction.reveal = { suspects: { [sus]: stored } }; } });
    const r = row(m, sus).result;
    assert.equal(r.heldNow, true);
    assert.equal(r.line.profile, CC.ev.matched);
    const want = r.leaves.map((l) => CC.ev.byCount.some((e) => (l.term.kind === 'marked' ? e.how === 'markedForced' : e.clue === l.term.clue)));
    assert.deepEqual(r.leaves.map((l) => l.deduced === true), want, 'the stored terms, whatever is held now');
    assert.ok(want.some(Boolean), 'something was counted at the call');
});

test('Deduced model: the strip without a stamp is unchanged; labels carry the stamp word; strings override it', () => {
    const sus = `${A}${CC.s}`;
    const plain = row(build(FA, CC.held, { cv: { outcomes: { [sus]: 'right_guilty' } } }), sus).result;
    assert.ok(plain.leaves.every((l) => l.deduced === undefined), 'no outline without the stamp');
    assert.equal(build(FA, CC.held).iconBoard.labels.deducedStamp, 'Deduced');
    const f = iconify(FX.A, (d) => { d.strings = { deducedStamp: 'Worked out' }; });
    assert.equal(build(f, CC.held).iconBoard.labels.deducedStamp, 'Worked out');
});

test('Deduced model: seeded random sets: a row never shows Fits and Deduced together', () => {
    const facts = Object.keys(FX.A.intelFacts);
    const rnd = rng(7);
    let stamped = 0;
    for (let i = 0; i < 300; i += 1) {
        const h = randHeld(facts, rnd);
        const ev = D.evaluateAll(h, FX.A.deduction, FX.A.intelFacts);
        const g = {};
        const outcomes = {};
        const deduced = {};
        const verdicts = {};
        for (const s of FX.A.deduction.suspects) {
            const lines = D.countLines(ev[s]);
            if (ev[s].status === 'guilty') { outcomes[s] = 'right_guilty'; verdicts[s] = { value: 'guilty', kind: 'final' }; }
            if (lines.length) deduced[s] = lines[0];
            if (ev[s].matched) g[`ded_mark:${s}`] = JSON.stringify({ mark: 'guilty', profile: ev[s].matched });
        }
        const m = build(FA, h, { globals: g, cv: { outcomes, deduced, verdicts } });
        for (const r of m.iconBoard.rows) {
            if (r.result && r.result.deduced) stamped += 1;
            assert.ok(!(r.fits && r.result && r.result.deduced), `${r.suspect} shows Fits and Deduced`);
            assert.ok(!(r.fits && r.result), `${r.suspect} shows Fits beside a result`);
        }
    }
    assert.ok(stamped > 0, 'some random set earned a stamp');
});

test('Deduced model: the debrief card reads the reveal slice (else the case view); none for another outcome', () => {
    const sus = `${A}${CC.s}`;
    const { social, globals } = pub(FA, CC.held, (so) => { so.deduction.reveal = { suspects: { [sus]: { outcome: 'right_guilty', deduced: { profile: CC.ev.matched, pick: null, profiles: [CC.ev.matched] } } } }; });
    const cv = { verdicts: { [sus]: { value: 'guilty', kind: 'final' } }, disclosed: true, closed: true };
    const card = (g) => M.buildDebriefModel(social, globals, { ...cv, ...(g || {}) }).cards.find((c) => c.id === sus);
    assert.deepEqual(card().deduced, { profile: CC.ev.matched, label: FX.A.deduction.profiles.find((p) => p.id === CC.ev.matched).label });
    // from the case view when the reveal slice has none
    delete social.deduction.reveal.suspects[sus].deduced;
    assert.equal(card().deduced, null);
    assert.equal(card({ deduced: { [sus]: CC.ev.matched } }).deduced.profile, CC.ev.matched);
    // a wrong or missed outcome never carries one
    social.deduction.reveal.suspects[sus] = { outcome: 'wrong_guilty', deduced: { profile: CC.ev.matched } };
    assert.equal(card().deduced, null);
});
