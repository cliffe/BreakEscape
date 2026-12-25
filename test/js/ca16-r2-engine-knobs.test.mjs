// ca16 round 2 engine knobs: pickCopyText (conditional copy text), per-message truthWhen (sort and
// debrief paths) and set-level compactBrief. Real overlay in jsdom, as social-gap-triage-ui.test.mjs.
// Run with: bin/test-js test/js/ca16-r2-engine-knobs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca16-r2-knobs-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'minigames/episode-runner/episode-model.js', 'minigames/landing-page-builder/landing-page-model.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };

const { InboxTriageMinigame } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/inbox-triage-minigame.js')));
const TM = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/triage-messages.js')));
const EM = await import(pathToFileURL(join(dir, 'minigames/episode-runner/episode-model.js')));

// ── pickCopyText ─────────────────────────────────────────────────────────────

test('pickCopyText: a plain string is returned as is', () => {
    assert.equal(EM.pickCopyText('Plain line.', {}), 'Plain line.');
    assert.equal(EM.pickCopyText('Plain line.', null), 'Plain line.');
});

test('pickCopyText: the first entry whose condition holds wins', () => {
    const arr = [
        { condition: 'globalVars.a', text: 'A line' },
        { condition: 'globalVars.b', text: 'B line' },
        { condition: 'globalVars.b', text: 'B again' }
    ];
    assert.equal(EM.pickCopyText(arr, { a: true, b: true }), 'A line');
    assert.equal(EM.pickCopyText(arr, { a: false, b: true }), 'B line');
});

test('pickCopyText: no entry matching gives null so the caller keeps its default', () => {
    const arr = [{ condition: 'globalVars.a', text: 'A line' }];
    assert.equal(EM.pickCopyText(arr, { a: false }), null);
    assert.equal(EM.pickCopyText(arr, {}), null);
    assert.equal(EM.pickCopyText(arr, null), null, 'a condition cannot hold with no globals');
    assert.equal(EM.pickCopyText([], {}), null);
    assert.equal(EM.pickCopyText(undefined, {}), null);
    assert.equal(EM.pickCopyText(7, {}), null);
});

test('pickCopyText: an entry without a condition is the fallback and always holds', () => {
    const arr = [{ condition: 'globalVars.a', text: 'A line' }, { text: 'Fallback' }, { text: 'Never reached' }];
    assert.equal(EM.pickCopyText(arr, { a: true }), 'A line');
    assert.equal(EM.pickCopyText(arr, { a: false }), 'Fallback');
    assert.equal(EM.pickCopyText(arr, null), 'Fallback');
});

test('pickCopyText: malformed entries are skipped', () => {
    assert.equal(EM.pickCopyText([null, 'x', { text: '' }, { condition: 3, text: 'bad cond' }, { text: 'ok' }], {}), 'ok');
});

test('concernLaunchCopy: launchText may be conditional; other lines and the default survive', () => {
    const ep = { concernForm: { strings: { launchText: [{ condition: 'globalVars.seen', text: 'You saw it.' }] } } };
    assert.equal(EM.concernLaunchCopy(ep, { seen: true }).text, 'You saw it.');
    const dflt = EM.concernLaunchCopy({}, null);
    assert.equal(EM.concernLaunchCopy(ep, { seen: false }).text, dflt.text, 'no match falls back to the default');
    assert.equal(EM.concernLaunchCopy(ep, null).heading, dflt.heading);
    assert.equal(EM.concernLaunchCopy({ concernForm: { strings: { launchText: 'Plain.' } } }).text, 'Plain.');
});

// ── truthWhen ────────────────────────────────────────────────────────────────

const base = () => ({ isPhish: true, flags: ['senderTrust'], ifTrusted: 'Base trusted.', reportReplyByVerdict: { trust: 'T', report: 'R' }, perFlagNote: { senderTrust: 'Base note' } });
const msg = (over = {}) => ({
    id: 'm_a', from: { name: 'A', address: 'a@x.example' }, to: 'you@x.example', subject: 'A', time: '09:00', body: 'Body A',
    truth: base(),
    truthWhen: [
        { condition: 'globalVars.flagged', truth: { ifTrusted: 'Global patched.', perFlagNote: { senderTrust: 'Global note' } } },
        { condition: "globalVars.sort_m_b === 'delete'", truth: { reportReplyByVerdict: { report: 'R patched' } } }
    ],
    ...over
});
const other = () => ({ id: 'm_b', from: { name: 'B', address: 'b@x.example' }, to: 'you@x.example', subject: 'B', time: '09:10', body: 'Body B',
    truth: { isPhish: false, flags: [], whyFine: { default: 'Fine.' } } });

test('resolveTruth: a global condition patches, objects merge one level and the rest is replaced', () => {
    const t = TM.resolveTruth(msg(), { flagged: true }, new Map());
    assert.equal(t.ifTrusted, 'Global patched.');
    assert.deepEqual(t.perFlagNote, { senderTrust: 'Global note' });
    assert.deepEqual(t.reportReplyByVerdict, { trust: 'T', report: 'R' }, 'an unmatched entry leaves its field alone');
    assert.equal(t.isPhish, true);
});

test('resolveTruth: sort_<id> reads an answer already given, as a Map or an array', () => {
    const asMap = TM.resolveTruth(msg(), {}, new Map([['m_b', { id: 'm_b', verdict: 'delete' }]]));
    assert.deepEqual(asMap.reportReplyByVerdict, { trust: 'T', report: 'R patched' }, 'merge keeps the sibling key');
    const asArr = TM.resolveTruth(msg(), {}, [{ id: 'm_b', verdict: 'delete' }]);
    assert.deepEqual(asArr.reportReplyByVerdict, { trust: 'T', report: 'R patched' });
    const wrong = TM.resolveTruth(msg(), {}, [{ id: 'm_b', verdict: 'trust' }]);
    assert.deepEqual(wrong.reportReplyByVerdict, { trust: 'T', report: 'R' });
});

test('resolveTruth: no match leaves the truth unchanged, and no truthWhen returns the same object', () => {
    const m = msg();
    assert.deepEqual(TM.resolveTruth(m, {}, new Map()), base());
    assert.deepEqual(m.truth, base(), 'the authored truth is never mutated');
    const plain = { id: 'p', truth: base() };
    assert.equal(TM.resolveTruth(plain, { flagged: true }, new Map()), plain.truth);
});

test('resolveTruth: malformed entries are ignored', () => {
    const m = msg({ truthWhen: [null, { condition: 'globalVars.flagged' }, { truth: { ifTrusted: 'x' } }, { condition: 'globalVars.flagged', truth: { ifTrusted: 'ok' } }] });
    assert.equal(TM.resolveTruth(m, { flagged: true }, new Map()).ifTrusted, 'ok');
});

test('debrief path: withResolvedTruth patches a copy of the set from the recorded answers', () => {
    const set = { id: 's', messages: [msg(), other()] };
    const out = TM.withResolvedTruth(set, { flagged: true }, [{ id: 'm_b', verdict: 'delete' }]);
    assert.notEqual(out, set);
    assert.equal(out.messages[0].truth.ifTrusted, 'Global patched.');
    assert.equal(out.messages[0].truth.reportReplyByVerdict.report, 'R patched');
    assert.equal(out.messages[1], set.messages[1], 'a message without truthWhen is untouched');
    assert.equal(set.messages[0].truth.ifTrusted, 'Base trusted.', 'the input set is not mutated');
    const none = TM.withResolvedTruth(set, {}, []);
    assert.deepEqual(none.messages[0].truth, base(), 'no match: truth unchanged');
    const noWhen = { id: 's2', messages: [other()] };
    assert.equal(TM.withResolvedTruth(noWhen, {}, []), noWhen, 'no truthWhen anywhere returns the same set');
});

// ── the sort screen ──────────────────────────────────────────────────────────

let current = null;
function open(set, globals = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...globals } };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new InboxTriageMinigame(container, { set: { confirmPrompt: false, ...set }, social: { triageSets: [set] } });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
function verdict(s, id, v) {
    click($(s, `.mail-row[data-id="${id}"]`));
    click($(s, `.tri-verdict[data-verdict="${v}"]`));
    const c = $(s, '.tri-confirm');
    if (c) click(c);
}
const setOf = (over = {}) => ({
    id: 'knobs', title: 'Knobs', stage: 'mission', scoringProfile: 'analyst', feedbackMode: 'immediate',
    headerPanel: 'collapsed', glossary: 'closed', chipStyle: 'plain', outcome: { setGlobalPrefix: 'triage_', passPercent: 60 },
    brief: 'The set brief.', messages: [msg(), other()], ...over
});
const truthOf = (s, id) => s.messages.find((m) => m.id === id).truth;

test('sort path: a global condition patches the live truth from the start', () => {
    const s = open(setOf(), { flagged: true });
    assert.equal(truthOf(s, 'm_a').ifTrusted, 'Global patched.');
});

test('sort path: no match leaves the authored truth', () => {
    const s = open(setOf(), {});
    assert.deepEqual(truthOf(s, 'm_a'), base());
});

test('sort path: sort_<id> applies once that message is answered, not before', () => {
    const s = open(setOf(), {});
    click($(s, '.tri-start'));
    assert.equal(truthOf(s, 'm_a').reportReplyByVerdict.report, 'R');
    verdict(s, 'm_b', 'delete');
    assert.equal(truthOf(s, 'm_a').reportReplyByVerdict.report, 'R patched');
});

// ── compactBrief ─────────────────────────────────────────────────────────────

const callMsg = () => ({ id: 'm_call', kind: 'call', from: { name: 'Caller', address: '' }, to: '', subject: 'Call', time: '09:20', body: 'Hello',
    truth: { isPhish: true, flags: [] } });

test('compactBrief: the legend, call lines and score line are gone; title and set brief stay', () => {
    const s = open(setOf({ compactBrief: true, messages: [msg(), other(), callMsg()] }));
    assert.ok($(s, '.tri-brief-title'));
    assert.equal($(s, '.tri-brief-text').textContent, 'The set brief.');
    assert.equal($(s, '.tri-brief-buttons'), null);
    assert.equal($(s, '.tri-brief-call'), null);
    assert.equal($(s, '.tri-brief-score'), null);
    assert.ok($(s, '.tri-start'), 'the start button is still there');
});

test('compactBrief unset or false: the legend, call line and score line show as before', () => {
    for (const over of [{}, { compactBrief: false }]) {
        const s = open(setOf({ messages: [msg(), other(), callMsg()], ...over }));
        assert.ok($(s, '.tri-brief-buttons'), 'legend present');
        assert.ok($(s, '.tri-brief-call'), 'call line present');
        assert.ok($(s, '.tri-brief-score'), 'score line present');
    }
});
