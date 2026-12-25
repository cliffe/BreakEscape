// Owner v51 (CA-blanket-answers a): in the Cyber Aware start/end checks, a wrong reason now costs marks
// (`scoring.falseClaimsCost`, the setting ca16 already used). Scored here with the real scorer:
//  - all 28 check shells and the 7 planning sources carry it, on the check forms only;
//  - nothing changes for an answer with no wrong tick, and no answer scores higher than before;
//  - reporting everything and ticking every box no longer reaches the top band;
//  - reporting a genuine message without ticking anything is Safe: 80, not full marks;
//  - forms A and B of a role give the same figures (within 2 points where fair ticks differ);
//  - either member of a flagAlternatives pair is never a wrong tick.
// Run with: node test/js/social-ca-check-wrong-ticks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');

const dir = mkdtempSync(join(tmpdir(), 'ca-wrong-ticks-'));
cpSync(join(root, 'public/break_escape/js'), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { scoreTriage, flagUnits, unitAccepts } = await imp('minigames/inbox-triage/triage-scoring.js');
const { chipIdsFor } = await imp('minigames/inbox-triage/triage-flags.js');
const { kindOf } = await imp('minigames/inbox-triage/triage-kinds.js');
const { buildTriageMessages } = await imp('minigames/inbox-triage/triage-messages.js');

const ROLES = ['general_v2', 'finance', 'executive', 'hr', 'helpdesk', 'mobile', 'data_conduct'];
const shellsOf = (role) => ['pre', 'post'].flatMap((stage) => ['ab', 'ba'].map((o) => `ca_${stage}_${role}_${o}`));
const SHELLS = ROLES.flatMap(shellsOf);
// pre_ab and post_ba show form A; pre_ba and post_ab show form B.
const formOf = (name) => (/^ca_pre_.*_ab$|^ca_post_.*_ba$/.test(name) ? 'a' : 'b');

const setsIn = (json) => (json.social || json).triageSets || [];
const read = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const shellSets = (name) => setsIn(read(`scenarios/${name}/scenario.json.erb`));

function prepare(name) {
    const sets = shellSets(name);
    assert.equal(sets.length, 1, `${name}: one triage set expected`);
    const set = sets[0];
    const { messages } = buildTriageMessages(set, { globals: {} });
    assert.equal(messages.length, set.messages.length, `${name}: every message is built`);
    const verdicts = ['trust', 'report', 'delete', ...(set.verifyVerdict === true ? ['verify'] : [])];
    const info = messages.map((m) => {
        const offered = chipIdsFor(set, kindOf(m), m, { hideHeaderTells: false, relevantFirst: true });
        const units = flagUnits(m.truth.flags || [], m.truth.flagAlternatives);
        const accepted = new Set(units.flatMap(unitAccepts));
        const right = units.map((u) => unitAccepts(u).find((x) => offered.includes(x)));
        assert.ok(right.every(Boolean), `${name}/${m.id}: every sign has an offered tick`);
        return {
            id: m.id, phish: m.truth.isPhish === true, offered, units, right,
            wrong: offered.filter((x) => !accepted.has(x)), accepted,
        };
    });
    const scorer = (scoring) => (answers) => scoreTriage({
        messages, answers, profile: set.scoringProfile, bands: set.bands, scoring,
        caughtVerdicts: set.outcome?.messageCaughtVerdicts,
    });
    const without = { ...set.scoring };
    delete without.falseClaimsCost;
    return { name, set, info, verdicts, on: scorer(set.scoring), off: scorer(without) };
}
const PREPARED = new Map(SHELLS.map((n) => [n, prepare(n)]));

const rightAnswers = (p) => p.info.map((m) => ({ id: m.id, verdict: m.phish ? 'report' : 'trust', flags: [...m.right] }));
const uniform = (p, verdict, everyBox) => p.info.map((m) => ({ id: m.id, verdict, flags: everyBox ? [...m.offered] : [] }));
const subsets = (list) => list.reduce((acc, x) => acc.concat(acc.map((s) => [...s, x])), [[]]);

test('there are 28 check shells and each has the setting on', () => {
    assert.equal(SHELLS.length, 28);
    for (const p of PREPARED.values()) assert.equal(p.set.scoring?.falseClaimsCost, true, p.name);
});

const SOURCES = 'planning_notes/phishing_and_social_engineering/awareness';
const SOURCE_FILES = [
    ['checks_v2/general_v2.json', 'general_v2'],
    ['checks_v2/data_conduct.json', 'data_conduct'],
    ['e1/defend.json', 'finance'],
    ['e2/defend.json', 'hr'],
    ['e3/defend.json', 'helpdesk'],
    ['e4/defend.json', 'executive'],
    ['e6/defend.json', 'mobile'],
];
for (const [file, role] of SOURCE_FILES) {
    test(`source ${file}: parses, and the setting is on the ${role} check forms and on any other set with choice bands`, () => {
        const sets = setsIn(read(`${SOURCES}/${file}`));
        const isForm = (s) => new RegExp(`^${role}_form_[ab]$`).test(s.id);
        assert.deepEqual(sets.filter(isForm).map((s) => s.id).sort(), [`${role}_form_a`, `${role}_form_b`]);
        for (const s of sets) assert.equal(s.scoring?.falseClaimsCost === true, isForm(s) || s.scoring?.choiceBands === true, `${s.id}`);
    });
}

test('outside the 28 checks, the setting is only on ca16 and on sets with choice bands', () => {
    const others = readdirSync(join(root, 'scenarios'), { withFileTypes: true })
        .filter((d) => d.isDirectory() && !SHELLS.includes(d.name))
        .map((d) => d.name);
    for (const name of others) {
        for (const file of ['scenario.json.erb', 'scenario.json']) {
            const path = join(root, 'scenarios', name, file);
            if (!existsSync(path)) continue;
            const text = readFileSync(path, 'utf8');
            const ca16 = ['ca16_insider_risk', 'ca16_insider_risk_defend'].includes(name);
            if (ca16) { assert.ok(text.includes('falseClaimsCost'), name); continue; }
            if (!text.includes('falseClaimsCost') && !text.includes('choiceBands')) continue;
            for (const s of setsIn(JSON.parse(text))) {
                assert.equal(s.scoring?.falseClaimsCost === true, s.scoring?.choiceBands === true, `${name}/${s.id}`);
            }
        }
    }
});

for (const p of PREPARED.values()) {
    test(`${p.name}: no wrong tick means the same marks as before, and nothing scores higher`, () => {
        const base = rightAnswers(p);
        let dearer = 0;
        p.info.forEach((m, i) => {
            // Every verdict with every combination of the offered ticks, the other messages answered right.
            for (const verdict of p.verdicts) {
                for (const flags of subsets(m.offered)) {
                    const answers = base.map((a, j) => (j === i ? { id: m.id, verdict, flags } : a));
                    const after = p.on(answers);
                    const before = p.off(answers);
                    const label = `${m.id} ${verdict} [${flags}]`;
                    if (flags.every((f) => m.accepted.has(f))) {
                        assert.equal(after.perMessage[i].score, before.perMessage[i].score, label);
                        assert.equal(after.percent, before.percent, label);
                        assert.equal(after.bandKey, before.bandKey, label);
                    } else {
                        assert.ok(after.perMessage[i].score <= before.perMessage[i].score, label);
                        assert.ok(after.percent <= before.percent, label);
                        if (after.perMessage[i].score < before.perMessage[i].score) dearer += 1;
                    }
                }
            }
        });
        assert.ok(dearer > 0, 'some wrong tick costs marks');
    });

    test(`${p.name}: report everything and tick every box ends below the top band`, () => {
        const after = p.on(uniform(p, 'report', true));
        assert.ok(after.percent < 85, `${after.percent}`);
        assert.ok(!String(after.bandKey).startsWith('85'), `band ${after.bandKey}`);
    });

    test(`${p.name}: reporting a genuine message without ticks is Safe, 80`, () => {
        // The two callers who ask for access are rung back: Comply there is Wrong (0), even though genuine.
        const base = rightAnswers(p).map((x) => (/_call_(hr|comms)_awkward$/.test(x.id) ? { ...x, verdict: 'verify' } : x));
        p.info.forEach((m, i) => {
            if (m.phish) return;
            const answers = base.map((a, j) => (j === i ? { id: m.id, verdict: 'report', flags: [] } : a));
            const after = p.on(answers);
            assert.equal(after.perMessage[i].score, p.off(answers).perMessage[i].score, m.id);
            // Safe band: 40 for the choice plus the 40 a genuine item keeps for signs.
            assert.equal(after.perMessage[i].score, 80, m.id);
            assert.ok(after.percent <= p.on(base).percent, m.id);
        });
    });

    test(`${p.name}: neither member of an alternatives pair is a wrong tick`, () => {
        const base = rightAnswers(p);
        const { messages } = buildTriageMessages(p.set, { globals: {} });
        messages.forEach((msg, i) => {
            for (const group of msg.truth.flagAlternatives || []) {
                if (!group.some((f) => (msg.truth.flags || []).includes(f))) continue;
                for (const flags of [...group.map((f) => [f]), group]) {
                    const answers = base.map((a, j) => (j === i ? { ...a, flags: [...new Set([...a.flags, ...flags])] } : a));
                    const r = p.on(answers).perMessage[i];
                    assert.deepEqual(r.falseClaims, [], `${msg.id} [${flags}]`);
                    assert.equal(r.score, p.on(base).perMessage[i].score, `${msg.id} [${flags}]`);
                }
            }
        });
    });
}

// ---- Forms A and B ----------------------------------------------------------------------------------
const pairs = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n - i }, (__, k) => [i, i + k])).flat();
const span = (results) => {
    const percents = results.map((r) => r.percent);
    const bands = [...new Set(results.map((r) => r.bandKey))].sort();
    return `${Math.min(...percents)}-${Math.max(...percents)} ${bands.join('/')}`;
};

// One message answered wrongly (no ticks on it) plus two wrong ticks anywhere.
function careful(p) {
    const base = rightAnswers(p);
    const results = [];
    p.info.forEach((m, i) => {
        for (const verdict of m.phish ? ['trust', 'delete'] : ['report', 'delete']) {
            const slipped = base.map((a, j) => (j === i ? { id: m.id, verdict, flags: [] } : a));
            for (const [x, y] of pairs(p.info.length)) {
                const count = p.info.map((_, j) => (j === x) + (j === y));
                if (count.some((c, j) => c > p.info[j].wrong.length)) continue;
                results.push(p.on(slipped.map((a, j) => ({ ...a, flags: [...a.flags, ...p.info[j].wrong.slice(0, count[j])] }))));
            }
        }
    });
    return span(results);
}
function cautious(p) {
    const base = rightAnswers(p);
    const genuine = p.info.flatMap((m, i) => (m.phish ? [] : [i]));
    const results = [];
    for (const x of genuine) {
        for (const y of genuine) {
            if (y <= x) continue;
            results.push(p.on(base.map((a, j) => (j === x || j === y ? { ...a, verdict: 'report' } : a))));
        }
    }
    return span(results);
}
const figures = (p) => ({
    everythingRight: span([p.on(rightAnswers(p))]),
    careful: careful(p),
    cautious: cautious(p),
    reportAllNoTicks: span([p.on(uniform(p, 'report', false))]),
    reportAllEveryBox: span([p.on(uniform(p, 'report', true))]),
    trustAllEveryBox: span([p.on(uniform(p, 'trust', true))]),
});

for (const role of ROLES) {
    test(`${role}: forms A and B give the same figures`, () => {
        const byForm = (form) => shellsOf(role).filter((n) => formOf(n) === form).map((n) => [n, figures(PREPARED.get(n))]);
        const [a, b] = [byForm('a'), byForm('b')];
        assert.equal(a.length, 2);
        assert.equal(b.length, 2);
        for (const [name, f] of a) assert.deepEqual(f, a[0][1], name);
        for (const [name, f] of b) assert.deepEqual(f, b[0][1], name);
        const { reportAllEveryBox: allA, careful: carefulA, ...restA } = a[0][1];
        const { reportAllEveryBox: allB, careful: carefulB, ...restB } = b[0][1];
        assert.deepEqual(restB, restA);
        // A reasonable extra tick ("fair to notice") costs nothing, and the two forms' messages don't offer
        // the same number of them, so two extra ticks can cost up to 2 points less in one form. The lowest
        // score and the bands stay equal.
        const ends = (c) => c.match(/^(\d+)-(\d+) (.*)$/).slice(1);
        const [[worstA, bestA, bandsA], [worstB, bestB, bandsB]] = [ends(carefulA), ends(carefulB)];
        assert.equal(worstB, worstA);
        assert.equal(bandsB, bandsA);
        assert.ok(Math.abs(bestA - bestB) <= 2, `careful learner: ${carefulA} against ${carefulB}`);
        if (role !== 'helpdesk') return assert.equal(allB, allA);
        // The same figures in both forms, or 2 points more in form A: when its facilities call accepts
        // the extra sign (or calls it fair to notice), it has no wrong tick left. Never any other gap.
        const [lowA, highA, bandA] = allA.split(/[- ]/);
        const [lowB, highB, bandB] = allB.split(/[- ]/);
        assert.equal(bandA, bandB);
        const gap = [lowA - lowB, highA - highB];
        assert.ok(gap.every((g) => g === 0) || gap.every((g) => g === 2), `gap ${gap}`);
    });
}
