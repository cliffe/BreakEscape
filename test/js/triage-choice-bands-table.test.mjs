// Cyber Aware marks rules (scoring.choiceBands, GUIDELINES.md): every kind x truth x action x tick
// pattern, scored by the engine and by an independent model of the rules, new and old. The old
// model is the engine as it was before the switch, so a set without choiceBands must match it.
// Run with: node test/js/triage-choice-bands-table.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/minigames/inbox-triage/triage-scoring.js');
const dir = mkdtempSync(join(tmpdir(), 'triage-choice-bands-'));
writeFileSync(join(dir, 'triage-scoring.mjs'), readFileSync(src, 'utf8'));
const S = await import(pathToFileURL(join(dir, 'triage-scoring.mjs')).href);

const KINDS = ['email', 'sms', 'voicemail', 'page', 'qr', 'call', 'push'];
const ACTIONS = { push: ['trust', 'report', 'delete'] };
const actionsOf = (k) => ACTIONS[k] || ['trust', 'report', 'delete', 'verify'];
const TICKS = ['none', 'right', 'oneWrong', 'twoWrong'];
const FLAGS = { push: ['unprompted'], other: ['a', 'b'] };

function message(kind, isPhish) {
    const flags = isPhish ? (kind === 'push' ? FLAGS.push : FLAGS.other) : [];
    return { id: `${kind}_${isPhish ? 't' : 'g'}`, kind, truth: { isPhish, flags } };
}
function ticksFor(m, pattern) {
    const right = m.truth.flags;
    return { none: [], right: [...right], oneWrong: [...right, 'x1'], twoWrong: [...right, 'x1', 'x2'] }[pattern];
}

// ── the independent models ─────────────────────────────────────────────────
const NEW_CHOICE = { phish: { report: 60, verify: 60, delete: 40, trust: 0 }, real: { report: 40, verify: 60, delete: 0, trust: 60 } };
const NEW_KIND = { call: { real: { trust: 0 } }, push: { real: { report: 40, delete: 40 } } };
const OLD_CHOICE = { phish: { report: 60, verify: 60, delete: 30, trust: 0 }, real: { report: 60, verify: 60, delete: 30, trust: 60 } };
const OLD_KIND = { call: { real: { trust: 30 } } };

function signs(m, flags, { cost, credited }) {
    const right = m.truth.flags;
    const wrong = flags.filter((f) => !right.includes(f)).length;
    if (m.truth.isPhish) {
        const caught = credited ? right.length : flags.filter((f) => right.includes(f)).length;
        const net = cost ? caught - wrong : caught;
        return 40 * Math.min(1, Math.max(0, net / right.length));
    }
    if (!cost) return 40;
    return wrong === 0 ? 40 : wrong === 1 ? 20 : 0;
}

function expectNew(m, verdict, flags) {
    const side = m.truth.isPhish ? 'phish' : 'real';
    const choice = NEW_KIND[m.kind]?.[side]?.[verdict] ?? NEW_CHOICE[side][verdict];
    const band = choice >= 60 ? 'right' : choice > 0 ? 'safe' : 'wrong';
    const rate = band === 'right' ? 1 : band === 'wrong' ? 0 : (m.truth.isPhish ? 0.5 : 1);
    const credited = m.kind === 'push' && m.truth.isPhish && band !== 'wrong';
    return Math.floor(choice + signs(m, flags, { cost: true, credited }) * rate + 0.5);
}

function expectOld(m, verdict, flags, cost) {
    const side = m.truth.isPhish ? 'phish' : 'real';
    const choice = OLD_KIND[m.kind]?.[side]?.[verdict] ?? OLD_CHOICE[side][verdict];
    const credited = m.kind === 'push' && m.truth.isPhish && choice >= 60;
    return Math.floor(choice + signs(m, flags, { cost, credited }) + 0.5);
}

const one = (m, verdict, flags, scoring) => S.scoreTriage({ messages: [m], answers: [{ id: m.id, verdict, flags }], profile: 'awareness', scoring }).perMessage[0];

test('the table: new rules (choiceBands + falseClaimsCost + push credited) match the model', () => {
    const scoring = { choiceBands: true, falseClaimsCost: true, tellsCreditedByVerdict: ['push'] };
    let n = 0;
    for (const kind of KINDS) for (const isPhish of [true, false]) {
        const m = message(kind, isPhish);
        for (const verdict of actionsOf(kind)) for (const p of TICKS) {
            const flags = ticksFor(m, p);
            const got = one(m, verdict, flags, scoring);
            assert.equal(got.score, expectNew(m, verdict, flags), `${kind} ${isPhish ? 'threat' : 'genuine'} ${verdict} ${p}`);
            assert.equal(got.band, got.verdictPoints >= 60 ? 'right' : got.verdictPoints > 0 ? 'safe' : 'wrong');
            n += 1;
        }
    }
    assert.ok(n >= 200);
});

test('the table: old rules (no switch), with and without falseClaimsCost, match the old model', () => {
    for (const cost of [false, true]) {
        const scoring = { falseClaimsCost: cost, tellsCreditedByVerdict: ['push'] };
        for (const kind of KINDS) for (const isPhish of [true, false]) {
            const m = message(kind, isPhish);
            for (const verdict of actionsOf(kind)) for (const p of TICKS) {
                const flags = ticksFor(m, p);
                const got = one(m, verdict, flags, scoring);
                assert.equal(got.score, expectOld(m, verdict, flags, cost), `cost=${cost} ${kind} ${isPhish} ${verdict} ${p}`);
                assert.equal('band' in got, false, 'no band key without the switch');
            }
        }
    }
});

test('without the switch a result is byte for byte the same whatever choiceBands-only knobs say', () => {
    const msgs = KINDS.flatMap((k) => [message(k, true), message(k, false)]);
    const answers = msgs.map((m, i) => ({ id: m.id, verdict: actionsOf(m.kind)[i % actionsOf(m.kind).length], flags: ticksFor(m, TICKS[i % 4]) }));
    const base = S.scoreTriage({ messages: msgs, answers, scoring: { falseClaimsCost: true } });
    const off = S.scoreTriage({ messages: msgs, answers, scoring: { falseClaimsCost: true, choiceBands: false } });
    assert.deepEqual(off, base);
});

test('named cases: the figures the rules give', () => {
    const on = { choiceBands: true, falseClaimsCost: true, tellsCreditedByVerdict: ['push'] };
    const t = message('email', true), g = message('email', false);
    assert.equal(one(t, 'delete', ['a', 'b'], on).score, 60, 'threat Delete, every sign: 40 + 20');
    assert.equal(one(g, 'report', [], on).score, 80, 'genuine Report: Safe 40 + 40');
    assert.equal(one(g, 'delete', [], on).score, 0, 'genuine Delete: Wrong');
    assert.equal(one(message('call', false), 'trust', [], on).score, 0, 'genuine call Comply: Wrong');
    assert.equal(one(message('push', true), 'delete', [], on).score, 60, 'plain Deny on an attacker prompt: 60');
    assert.equal(one(message('push', true), 'report', [], on).score, 100, 'Deny and report: 100');
    assert.equal(one(message('push', false), 'delete', [], on).score, 80, 'own prompt, plain Deny: 80');
    assert.equal(one(message('push', false), 'report', [], on).score, 80, 'own prompt, Deny and report: 80');
    assert.equal(one(t, 'trust', ['a', 'b'], on).score, 0, 'a Wrong choice scores 0 whatever was ticked');
});

test('authored truth.verdictPoints and scoring.kindPoints still win under the switch', () => {
    const on = { choiceBands: true, falseClaimsCost: true };
    const printer = { id: 'p', kind: 'call', truth: { isPhish: false, flags: [], verdictPoints: { trust: 60 } } };
    assert.equal(one(printer, 'trust', [], on).score, 100);
    const slip = { id: 's', truth: { isPhish: false, flags: [], verdictPoints: { report: 60, verify: 40 } } };
    assert.equal(one(slip, 'report', [], on).score, 100);
    assert.equal(one(slip, 'verify', [], on).score, 80);
    const kp = { ...on, kindPoints: { push: { phish: { delete: 60 } } } };
    assert.equal(one(message('push', true), 'delete', [], kp).score, 60, 'kindPoints delete 60 is Right: signs need ticking without the opt-in');
    assert.equal(one(message('push', true), 'delete', ['unprompted'], kp).score, 100);
});

test('ring-back: the first number rung decides the band (rule 5), nothing rung keeps the item\'s Verify', () => {
    const on = { choiceBands: true, falseClaimsCost: true };
    for (const isPhish of [true, false]) {
        const m = { id: 'c', kind: 'call', truth: { isPhish, flags: isPhish ? ['a'] : [] },
            callback: { options: [{ id: 'given', number: '[n]' }, { id: 'file', number: '[n]', onFile: true }] } };
        const flags = isPhish ? ['a'] : [];
        const s = (rang) => S.scoreTriage({ messages: [m], answers: [{ id: 'c', verdict: 'verify', flags, ...(rang ? { rang } : {}) }], scoring: on }).perMessage[0];
        assert.equal(s(['file']).score, 100);
        assert.equal(s(['given', 'file']).score, isPhish ? 60 : 80, 'caller\'s own number first: Safe');
        assert.equal(s(['given', 'file']).band, 'safe');
        assert.equal(s(null).score, 100);
        // Without the switch the number is never scored.
        const off = S.scoreTriage({ messages: [m], answers: [{ id: 'c', verdict: 'verify', flags, rang: ['given'] }], scoring: { falseClaimsCost: true } }).perMessage[0];
        assert.equal(off.score, 100);
    }
});

test('answerVerdictPoints matches the scorer\'s choice points', () => {
    const on = { choiceBands: true, falseClaimsCost: true };
    const m = { id: 'c', kind: 'call', truth: { isPhish: false, flags: [] }, callback: { options: [{ id: 'given', number: '[n]' }, { id: 'file', number: '[n]', onFile: true }] } };
    for (const a of [{ verdict: 'verify', rang: ['given'] }, { verdict: 'verify', rang: ['file'] }, { verdict: 'trust' }, { verdict: 'report' }]) {
        const per = S.scoreTriage({ messages: [m], answers: [{ id: 'c', flags: [], ...a }], scoring: on }).perMessage[0];
        assert.equal(S.answerVerdictPoints(m, a, 'awareness', on), per.verdictPoints, JSON.stringify(a));
    }
});

test('Q3: a fairToNotice tick is neither right nor wrong under the switch, and wrong without it', () => {
    const m = { id: 'f', truth: { isPhish: true, flags: ['a', 'b'], fairToNotice: { z: 'True of it, not a sign.' } } };
    const on = { choiceBands: true, falseClaimsCost: true };
    const withFair = one(m, 'report', ['a', 'z'], on);
    assert.equal(withFair.score, 80);
    assert.deepEqual(withFair.falseClaims, []);
    assert.deepEqual(withFair.caught, ['a']);
    assert.equal(one(m, 'report', ['a'], on).score, withFair.score);
    const off = one(m, 'report', ['a', 'z'], { falseClaimsCost: true });
    assert.deepEqual(off.falseClaims, ['z'], 'unchanged without the switch');
    const g = { id: 'g', truth: { isPhish: false, flags: [], fairToNotice: { z: 'line' } } };
    assert.equal(one(g, 'trust', ['z'], on).score, 100);
});

test('the analyst profile ignores the band defaults', () => {
    const on = { choiceBands: true, falseClaimsCost: true };
    const g = message('email', false);
    const a = S.scoreTriage({ messages: [g], answers: [{ id: g.id, verdict: 'report', flags: [] }], profile: 'analyst', scoring: on }).perMessage[0];
    const b = S.scoreTriage({ messages: [g], answers: [{ id: g.id, verdict: 'report', flags: [] }], profile: 'analyst', scoring: { falseClaimsCost: true } }).perMessage[0];
    assert.deepEqual(a, b);
});

test('choice cards: Safe option 67, Right 100, Wrong 0', () => {
    const on = { choiceBands: true, falseClaimsCost: true };
    const c = { id: 'k', kind: 'choice', truth: { isPhish: true, flags: [], verdictPoints: { trust: 40 } } };
    assert.equal(one(c, 'trust', [], on).score, 67);
    assert.equal(one(c, 'report', [], on).score, 100);
    assert.equal(one({ ...c, truth: { isPhish: true, flags: [] } }, 'trust', [], on).score, 0);
});
