// ca18 (CA-lookalike-ten, owner v51 answer a): on the 09:21 sign-in alert (e18_signin_fake)
// and the lockout notice (e18_lockout_fake), ticking "The sender's address doesn't match who it
// says it is" (senderTrust) now earns the same credit as "look-alike address" (lookalike_domain),
// via the either-tick group truth.flagAlternatives = [["lookalike_domain", "senderTrust"]].
// senderTrust is an alternate only (not an authored flag), so ticking it credits the look-alike
// unit and is never a false claim; ticking both still counts once; the wording is unchanged.
//
// This reads the two shipped games and drives the real scorer. "before" is the same message with
// the flagAlternatives field removed (how it scored prior to the owner call); "after" is the
// shipped message. The owner rule: no learner's score may fall on any answer.
// Run with: node test/js/ca18-sender-either-tick.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { scoreTriage } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-scoring.js')).href);
const { chipIdsFor } = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/inbox-triage/triage-flags.js')).href);

const GAMES = ['ca18_credential_attacks_at_scale', 'ca18_credential_attacks_at_scale_defend'];
const SET_ID = 'e18_atscale_inbox';
const MESSAGES = ['e18_lockout_fake', 'e18_signin_fake'];
const LISTED = 'lookalike_domain';  // the reason the set scores on
const FAIR = 'senderTrust';         // the other fair wording, now credited too
const VERDICTS = ['trust', 'report', 'delete', 'verify'];

function loadGame(game) {
    const sc = JSON.parse(readFileSync(join(root, 'scenarios', game, 'scenario.json.erb'), 'utf8'));
    const set = sc.social.triageSets.find((s) => s.id === SET_ID);
    assert.ok(set, `${game}: set ${SET_ID} present`);
    return set;
}

// A deep clone of a message with the either-tick field removed: the "before" state.
function withoutAlternatives(msg) {
    const clone = JSON.parse(JSON.stringify(msg));
    delete clone.truth.flagAlternatives;
    return clone;
}

// Score one message in isolation (per-message score is independent of the other messages).
function scoreOne(set, msg, verdict, flags) {
    const r = scoreTriage({
        messages: [msg], answers: [{ id: msg.id, verdict, flags }],
        profile: set.scoringProfile, scoring: set.scoring,
    });
    return r.perMessage[0];
}

// --- 1. The shipped field is exactly the either-tick group the owner call asks for. ---
for (const game of GAMES) {
    test(`${game}: both fakes carry flagAlternatives [[lookalike_domain, senderTrust]]`, () => {
        const set = loadGame(game);
        for (const id of MESSAGES) {
            const msg = set.messages.find((m) => m.id === id);
            assert.ok(msg, `${id} present`);
            assert.deepEqual(msg.truth.flagAlternatives, [[LISTED, FAIR]], `${id}: either-tick group`);
            assert.ok(msg.truth.flags.includes(LISTED), `${id}: look-alike is the authored (scored) flag`);
            assert.ok(!msg.truth.flags.includes(FAIR), `${id}: senderTrust stays an alternate, not an authored flag`);
        }
    });
}

// --- 2. The four look-alike cases, before and after, on both messages in both games. ---
// Cases vary only the look-alike-related ticks; every other authored tell is ticked, so the row
// isolates the change. report is a correct verdict for a phish, so no critical-miss capping.
for (const game of GAMES) {
    for (const id of MESSAGES) {
        test(`${game}/${id}: listed-only / fair-only / both / neither, before vs after`, () => {
            const set = loadGame(game);
            const after = set.messages.find((m) => m.id === id);
            const before = withoutAlternatives(after);
            const otherAuthored = after.truth.flags.filter((f) => f !== LISTED);

            const cases = {
                listedOnly: [LISTED],
                fairOnly: [FAIR],
                both: [LISTED, FAIR],
                neither: [],
            };
            const scoreCase = (msg, ticks) => scoreOne(set, msg, 'report', [...ticks, ...otherAuthored]);

            const b = {}, a = {};
            for (const [name, ticks] of Object.entries(cases)) {
                b[name] = scoreCase(before, ticks);
                a[name] = scoreCase(after, ticks);
                assert.ok(a[name].score >= b[name].score, `${name}: after (${a[name].score}) must not fall below before (${b[name].score})`);
            }

            // listed-only: unchanged (look-alike was always credited this way).
            assert.equal(a.listedOnly.score, b.listedOnly.score, 'listed-only unchanged');
            assert.deepEqual(a.listedOnly.falseClaims, [], 'listed-only: no false claim after');

            // fair-only: before it was a false claim and the look-alike unit was missed; after it
            // credits the unit, so the score rises to match listed-only, with no false claim.
            assert.ok(b.fairOnly.falseClaims.includes(FAIR), 'fair-only: senderTrust was a false claim before');
            assert.ok(b.fairOnly.missed.includes(LISTED), 'fair-only: look-alike was missed before');
            assert.deepEqual(a.fairOnly.falseClaims, [], 'fair-only: no false claim after');
            assert.ok(!a.fairOnly.missed.includes(LISTED), 'fair-only: look-alike no longer missed after');
            assert.ok(a.fairOnly.score > b.fairOnly.score, 'fair-only: score rises after');
            assert.equal(a.fairOnly.score, a.listedOnly.score, 'fair-only now scores the same as listed-only');

            // both: credited once; no false claim after; never over-counted above listed-only.
            assert.deepEqual(a.both.falseClaims, [], 'both: no false claim after');
            assert.equal(a.both.score, a.listedOnly.score, 'both counts once');

            // neither: the look-alike unit is missed in both, so the score is unchanged.
            assert.equal(a.neither.score, b.neither.score, 'neither unchanged');
            assert.ok(a.neither.missed.includes(LISTED), 'neither: look-alike reported missed under its own note');
        });
    }
}

// --- 3. Whole-game totals: a learner who ticks the fair wording on the two fakes. ---
// Every message handled with a correct verdict; on the two fakes the learner ticks senderTrust in
// place of look-alike. The game percent must not fall, and here it rises (two messages gain).
for (const game of GAMES) {
    test(`${game}: whole-game percent does not fall when the fair wording is used`, () => {
        const set = loadGame(game);
        const build = (strip) => (set.messages.map((m) => {
            const authored = Array.isArray(m.truth?.flags) ? m.truth.flags : [];
            let flags = authored.length ? [...authored] : ['none'];
            if (MESSAGES.includes(m.id)) flags = [...authored.filter((f) => f !== LISTED), FAIR]; // fair wording
            const verdict = m.truth?.isPhish ? 'report' : 'trust';
            return { id: m.id, verdict, flags };
        }));
        const answers = build();
        const msgsAfter = set.messages;
        const msgsBefore = set.messages.map((m) => (MESSAGES.includes(m.id) ? withoutAlternatives(m) : m));
        const pctBefore = scoreTriage({ messages: msgsBefore, answers, profile: set.scoringProfile, scoring: set.scoring }).percent;
        const pctAfter = scoreTriage({ messages: msgsAfter, answers, profile: set.scoringProfile, scoring: set.scoring }).percent;
        assert.ok(pctAfter >= pctBefore, `percent must not fall (before ${pctBefore}, after ${pctAfter})`);
        assert.ok(pctAfter > pctBefore, `percent rises when the fair wording is credited (before ${pctBefore}, after ${pctAfter})`);
    });
}

// --- 4. Sweep: every combination of offered reasons x verdict on the two fakes, both games.
// No learner's per-message score may fall from before to after, whatever they ticked or chose. ---
function powerset(arr) {
    return arr.reduce((acc, x) => acc.concat(acc.map((s) => [...s, x])), [[]]);
}
for (const game of GAMES) {
    for (const id of MESSAGES) {
        test(`${game}/${id}: no score falls over every offered-reason x verdict combination`, () => {
            const set = loadGame(game);
            const after = set.messages.find((m) => m.id === id);
            const before = withoutAlternatives(after);
            const offered = chipIdsFor(set, 'email', after);
            assert.ok(offered.includes(LISTED) && offered.includes(FAIR), `${id}: both reasons are offered as ticks`);
            const subsets = powerset(offered);
            let combos = 0, gains = 0;
            for (const verdict of VERDICTS) {
                for (const ticks of subsets) {
                    const b = scoreOne(set, before, verdict, ticks);
                    const a = scoreOne(set, after, verdict, ticks);
                    assert.ok(a.score >= b.score, `${verdict} + [${ticks.join(',')}]: after ${a.score} < before ${b.score}`);
                    combos++;
                    if (a.score > b.score) gains++;
                }
            }
            assert.ok(combos > 0, 'swept at least one combination');
            assert.ok(gains > 0, 'at least one combination gains from the either-tick credit');
        });
    }
}
