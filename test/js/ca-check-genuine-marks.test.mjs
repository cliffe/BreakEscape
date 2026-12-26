// Cyber Aware start and end checks: Check on a genuine message is Safe (80), not Right (100), on the
// five topics with a Check button (truth.verdictPoints.verify on the scenario data).
//  - One button pressed for everything, with no signs ticked, stays under the pass mark of 80 on all
//    14 forms; a careful learner still gets 100.
//  - The one exception is Help desk's awkward genuine call, where ringing back is the best answer.
//  - The feedback says a safe check was safe, and why it scored less.
//  - The Mobile parking charge: "Look-alike domains" is fair to notice, and moves no mark.
//  - A game keeps its own copy of the scenario, so one made before this scores a check in full.
// Run with: node test/js/ca-check-genuine-marks.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = mkdtempSync(join(tmpdir(), 'ca-check-genuine-'));
after(() => rmSync(dir, { recursive: true, force: true }));
cpSync(join(root, 'public/break_escape/js'), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const mod = (rel) => import(pathToFileURL(join(dir, 'minigames/inbox-triage', rel)).href);
const { scoreTriage, genuineCheckSafe, genuineFeedback, genuineFeedbackText } = await mod('triage-scoring.js');
const { buildTriageMessages } = await mod('triage-messages.js');
const { kindOf, CHOICE_BAND_LINES } = await mod('triage-kinds.js');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.gameState = { globalVariables: {} };
const { InboxTriageMinigame } = await mod('inbox-triage-minigame.js');
const { renderDebrief } = await mod('../episode-runner/debrief-view.js');

const PASS = 80;
const CHECK_TOPICS = ['finance', 'executive', 'helpdesk', 'mobile', 'data_conduct'];
const TOPICS = ['general_v2', 'hr', ...CHECK_TOPICS];
// Ringing back is the right answer here: helping straight away scores 0.
const CHECK_IS_BEST = ['ha_call_hr_awkward', 'hb_call_comms_awkward'];

const load = (name) => {
    const set = JSON.parse(readFileSync(join(root, 'scenarios', name, 'scenario.json.erb'), 'utf8')).social.triageSets[0];
    return { set, messages: buildTriageMessages(set, { globals: {} }).messages };
};
const score = ({ set }, messages, answers) => scoreTriage({ messages, answers, profile: set.scoringProfile, bands: set.bands, scoring: set.scoring });
const markOf = (form, m, verdict, flags = []) => score(form, [m], [{ id: m.id, verdict, flags }]).perMessage[0].score;
const genuine = (messages) => messages.filter((m) => m.truth.isPhish === false && kindOf(m) !== 'prompt');

for (const topic of TOPICS) {
    for (const stage of ['pre', 'post']) {
        for (const order of ['ab', 'ba']) {
            const name = `ca_${stage}_${topic}_${order}`;
            const form = load(name);
            const { set, messages } = form;
            const hasCheck = set.verifyVerdict === true;
            const buttons = ['trust', 'report', 'delete', ...(hasCheck ? ['verify'] : [])];

            test(`${name}: one button for everything, no signs, stays under ${PASS}`, () => {
                assert.equal(hasCheck, CHECK_TOPICS.includes(topic));
                for (const verdict of buttons) {
                    const { percent } = score(form, messages, messages.map((m) => ({ id: m.id, verdict, flags: [] })));
                    assert.ok(percent < PASS, `${verdict} for everything scores ${percent}`);
                }
            });
            test(`${name}: a learner who gets everything right scores 100`, () => {
                const answers = messages.map((m) => {
                    const flags = m.truth.flags || [];
                    const best = [...new Set([...buttons, ...(kindOf(m) === 'call' ? ['verify'] : [])])]
                        .reduce((a, b) => (markOf(form, m, b, flags) > markOf(form, m, a, flags) ? b : a));
                    return { id: m.id, verdict: best, flags };
                });
                assert.equal(score(form, messages, answers).percent, 100);
            });
            if (!hasCheck) continue;
            test(`${name}: a check of a genuine message scores 80, trusting it 100`, () => {
                const items = genuine(messages);
                assert.ok(items.length >= 3, 'the form has genuine messages');
                for (const m of items) {
                    const best = CHECK_IS_BEST.includes(m.id);
                    assert.equal(markOf(form, m, 'verify'), best ? 100 : 80, `${m.id} checked`);
                    assert.equal(markOf(form, m, 'trust'), best ? 0 : 100, `${m.id} trusted`);
                    assert.equal(genuineCheckSafe(m, { verdict: 'verify' }, set.scoring), !best, `${m.id} safe check`);
                }
            });
            test(`${name}: a game made before the change keeps full marks for a check`, () => {
                for (const m of genuine(messages)) {
                    const old = JSON.parse(JSON.stringify(m));
                    if (old.truth.verdictPoints) delete old.truth.verdictPoints.verify;
                    assert.equal(markOf(form, old, 'verify'), 100, m.id);
                    assert.equal(genuineCheckSafe(old, { verdict: 'verify' }, set.scoring), false, m.id);
                }
            });
        }
    }
}

test('Help desk: the locked-out voicemails say checking was a sound choice, and why it is not full marks', () => {
    for (const [name, id] of [['ca_pre_helpdesk_ab', 'ha_vm_locked'], ['ca_pre_helpdesk_ba', 'hb_vm_locked']]) {
        const { truth } = load(name).messages.find((m) => m.id === id);
        assert.match(truth.verifyLine, /^Checking first was a sound choice/);
        assert.match(truth.verifyLine, /full marks\.$/);
        // The card prints this list too: it must not recommend the choice that scores 80.
        assert.doesNotMatch(truth.whyFine.default, /\bring/i);
    }
});

test('the end summary puts the safe checks in one sentence, and an item with its own line keeps it', () => {
    const { set, messages } = load('ca_pre_helpdesk_ab');
    const textFor = (ids) => genuineFeedbackText(genuineFeedback({ messages, answers: ids.map((id) => ({ id, verdict: 'verify', flags: [] })),
        profile: 'awareness', scoring: set.scoring, titleOf: (m) => `<${m.id}>` })).safer.map((s) => s.text);
    const plain = genuine(messages).filter((m) => genuineCheckSafe(m, { verdict: 'verify' }, set.scoring) && !m.truth.verifyLine).map((m) => m.id);
    assert.ok(plain.length >= 2);
    const one = textFor(plain.slice(0, 1));
    assert.equal(one.length, 1);
    assert.match(one[0], /^You checked this real one first: .*That's always safe\. It scores a little less because checking takes time and you could have trusted it straight away\.$/);
    const several = textFor([...plain, 'ha_vm_locked']);
    assert.equal(several.length, 2);
    assert.match(several[0], /^You checked these real ones first: .*They score a little less because checking takes time and you could have trusted them straight away\.$/);
    assert.match(several[1], /Checking first was a sound choice/);
    assert.match(CHOICE_BAND_LINES.genuineVerifySafe, /^Checked first, which is always safe\./);
});

test('Help desk: the call where ringing back is best is still praised, not called a little less', () => {
    const { set, messages } = load('ca_pre_helpdesk_ab');
    const fb = genuineFeedback({ messages, answers: [{ id: 'ha_call_hr_awkward', verdict: 'verify', flags: [] }], profile: 'awareness', scoring: set.scoring });
    assert.deepEqual(fb.safer || [], []);
});

test('Mobile parking charge: the look-alike sign is fair to notice and moves no mark', () => {
    for (const name of ['ca_pre_mobile_ba', 'ca_post_mobile_ab']) {
        const form = load(name);
        const m = form.messages.find((x) => x.id === 'mb_parking_charge');
        const flags = m.truth.flags;
        assert.ok(m.truth.fairToNotice.lookalike_domain);
        assert.ok(!flags.includes('lookalike_domain'));
        for (const ticked of [[], flags.slice(0, 1), flags]) {
            assert.equal(markOf(form, m, 'report', [...ticked, 'lookalike_domain']), markOf(form, m, 'report', ticked));
        }
        assert.equal(markOf(form, m, 'report', flags), 100);
    }
});

test('the brief of each Check topic says a check of a real one scores a little less', () => {
    for (const topic of CHECK_TOPICS) for (const stage of ['pre', 'post']) for (const order of ['ab', 'ba']) {
        const { set } = load(`ca_${stage}_${topic}_${order}`);
        assert.ok(JSON.stringify(set).includes("Reporting or checking when you're unsure is always safe. On a real one it usually scores a little less"), `${topic} ${stage} ${order}`);
    }
});

const CARD_LINE = 'Checked first, which is always safe. This one was real, and it scores a little less because checking takes time and you could have trusted it straight away.';

test('the inbox card and the debrief card both say why the check scored a little less', () => {
    const { set, messages } = load('ca_pre_finance_ab');
    const plain = genuine(messages).filter((m) => !m.truth.verifyLine);
    assert.ok(plain.length >= 2);
    const card = Object.create(InboxTriageMinigame.prototype);
    card.set = set;
    for (const m of plain) assert.equal(card._verdictLine(m, 'verify', { id: m.id, verdict: 'verify', flags: [] }), CARD_LINE, m.id);

    const picks = plain.map((m) => ({ id: m.id, verdict: 'verify', flags: [] }));
    const result = scoreTriage({ messages, answers: picks, profile: 'awareness', bands: set.bands, scoring: set.scoring });
    const answers = picks.map((a) => ({ ...a, score: result.perMessage.find((p) => p.id === a.id).score }));
    assert.ok(answers.every((a) => a.score === 80));
    const box = document.createElement('div');
    renderDebrief(box, { result: { ...result, answers }, set: { ...set, messages } });
    assert.equal(box.textContent.split(CARD_LINE).length - 1, plain.length, 'one line on each card');
    assert.equal(box.textContent.includes('You checked these real ones first'), false, 'and not again below the cards');
});

/** The "handled right" line of the real results card, after the given verdict on every genuine item. */
const handledRightLine = (set, verdict) => {
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const own = { ...set, confirmPrompt: false };
    const scene = new InboxTriageMinigame(container, { set: own, social: { triageSets: [own] } });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework = { currentMinigame: scene };
    scene.init(); scene.start();
    const answers = scene.messages.map((m) => ({ id: m.id, verdict: m.truth.isPhish ? 'report' : kindOf(m) === 'prompt' ? 'trust' : verdict, flags: [] }));
    for (const a of answers) scene.answers.set(a.id, a);
    scene._renderResult();
    const text = container.querySelector('.tri-numbers [data-number="realTrusted"]').textContent;
    const safe = answers.filter((a) => genuineCheckSafe(scene.messages.find((m) => m.id === a.id), a, set.scoring)).length;
    const total = scene.messages.filter((m) => !m.truth.isPhish).length;
    scene.cleanup?.();
    return { text, safe, total };
};

test('the results summary names safe checks beside "handled right", and adds nothing without one', () => {
    for (const topic of CHECK_TOPICS) for (const order of ['ab', 'ba']) {
        const { set } = load(`ca_pre_${topic}_${order}`);
        const all = handledRightLine(set, 'verify');
        assert.ok(all.safe >= 2, `${topic} ${order}`);
        assert.equal(all.text, `${all.total - all.safe} of ${all.total}, and ${all.safe} more safely checked first`, `${topic} ${order}`);
        assert.match(handledRightLine(set, 'trust').text, /^\d+ of \d+$/, `${topic} ${order}`);
    }
});
