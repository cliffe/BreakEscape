// The Social Engineering lab's triage pass mark: answering every message the same way must never
// pass, and a student who judges the messages and gets one or two wrong still does. Scored with the
// real scoring function over the lab's own set, for every mix of tells the student's own Sofia
// (own_lord) email can carry, since that depends on what they wrote.
// Run with: node test/js/social-lab-triage-pass-mark.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/minigames/inbox-triage/triage-scoring.js');
const dir = mkdtempSync(join(tmpdir(), 'social-lab-pass-mark-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'triage-scoring.js'), readFileSync(src, 'utf8'));
const { scoreTriage } = await import(pathToFileURL(join(dir, 'triage-scoring.js')));
test.after(() => rmSync(dir, { recursive: true, force: true }));

const erb = readFileSync(join(here, '../../scenarios/lab_social_engineering/scenario.json.erb'), 'utf8');
const { social } = JSON.parse(erb.replace(/<%#[\s\S]*?%>/g, ''));
const set = social.triageSets.find((s) => s.messages.some((m) => m.id === 'own_lord'));
const mark = set.outcome.passPercent;

const TELLS = ['senderTrust', 'senderAuth', 'linkCredible', 'urgencyCalibrated'];
const subsets = Array.from({ length: 16 }, (_, b) => TELLS.filter((_t, i) => (b >> i) & 1));
const ownFlags = { own_pierce: ['senderTrust', 'senderAuth'] };
// Every message the student sees, with one version of the set per mix of tells in own_lord.
const inboxes = subsets.filter((s) => s.length).map((lord) => set.messages.map((m) => ({
    id: m.id,
    truth: m.truth || { isPhish: true, flags: m.id === 'own_lord' ? lord : ownFlags[m.id] }
})));

const percent = (messages, answers) =>
    scoreTriage({ messages, answers, profile: set.scoringProfile, bands: set.bands, passPercent: mark }).percent;

/** An honest round: the messages at `wrong` get the wrong verdict, the rest the right one. */
function honest(messages, wrong, reasons) {
    return percent(messages, messages.map((m, i) => {
        const { isPhish, flags } = m.truth;
        const right = !wrong.includes(i);
        return { id: m.id, verdict: isPhish === right ? 'report' : 'trust', flags: isPhish && right ? flags.slice(0, reasons) : [] };
    }));
}

test('the pass mark and the lowest passing band agree', () => {
    assert.equal(set.messages.length, 8);
    assert.ok(set.bands.some((b) => b.min === mark), `a band starts at the pass mark ${mark}`);
});

test('one answer for every message never passes, whatever reasons are ticked', () => {
    for (const messages of inboxes) {
        for (const verdict of ['report', 'trust', 'delete']) {
            for (const flags of subsets) {
                const got = percent(messages, messages.map((m) => ({ id: m.id, verdict, flags })));
                assert.ok(got < mark, `all ${verdict} with [${flags}] scores ${got}, own_lord [${messages[1].truth.flags}]`);
            }
        }
    }
});

test('a student who judges the messages passes with one or two wrong', () => {
    for (const messages of inboxes) {
        for (let i = 0; i < messages.length; i += 1) {
            assert.ok(honest(messages, [i], 0) >= mark, `one wrong (${messages[i].id}), no reasons ticked`);
            for (let j = i + 1; j < messages.length; j += 1) {
                const got = honest(messages, [i, j], 1);
                assert.ok(got >= mark, `two wrong (${messages[i].id}, ${messages[j].id}), one reason each, scores ${got}`);
            }
        }
    }
});

test('a failed round says that flagging genuine messages costs marks', () => {
    for (const key of ['costReport', 'costBin', 'costBoth']) assert.match(set.genuineCopy[key], /false alarm lowers the score/i);
});
