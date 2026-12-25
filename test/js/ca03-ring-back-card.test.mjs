// Ring-back inside a call card (ca03 caepfix part B): the two number buttons, tone, who answers,
// the amber note, progress restore, cleanup, and the push card's text message.
// Real inbox-triage modules in a jsdom document; tone, timer, voice and global writes are injected.
// Run with: node test/js/ca03-ring-back-card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ca03-ring-back-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js'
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

const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
const cbmod = await mod('minigames/inbox-triage/triage-callback.js');

const callback = () => ({
    ringMs: 1000,
    options: [
        { id: 'onfile', label: 'Directory', number: 'ext 4417 / 07700 900111', source: 'Directory entry (on file)', onFile: true,
          ringOut: 'The desk line rings out.', answer: { speaker: 'gordon_mcleish', text: 'Yes, I am at the conference.' } },
        { id: 'given', label: 'Caller', number: '07700 900222', source: 'The mobile the caller read out', onFile: false,
          answer: { speaker: 'caller_voice', text: 'Yes, it is me, all fine.' },
          amber: 'You rang the number he handed you, and he vouched for himself.', firstGlobal: 'rang_callers_number' }
    ]
});
const msgs = () => [
    { id: 'call_imp', kind: 'call', callerId: 'Gordon (mobile)', time: '09:20', callback: callback(),
      transcript: [{ who: 'Caller', text: 'Ring this mobile if you must.' }],
      truth: { isPhish: true, flags: ['vish_callback_pressure'], perFlagNote: { vish_callback_pressure: 'talks you out of it' }, ifTrusted: 'He gets the reset.' } },
    { id: 'push_odd', kind: 'push', time: '03:12',
      push: { app: 'Authenticator', request: 'Approve?', account: 'a@b.example', sms: '<b>We see errors</b>, approve the next prompt', smsFrom: 'Quayholt IT' },
      truth: { isPhish: true, flags: ['unrequested_mfa_push'], perFlagNote: { unrequested_mfa_push: 'x' } } }
];
const makeSet = () => ({
    id: 'rb', title: 'Ring back', stage: 'training', scoringProfile: 'awareness', verifyVerdict: true,
    feedbackMode: 'immediate', headerPanel: 'collapsed', glossary: 'closed', channelTells: ['vish_callback_pressure', 'unrequested_mfa_push'],
    outcome: { setGlobalPrefix: 'rb_', passPercent: 60 }, confirmPrompt: false, messages: msgs()
});

let current = null;
function open(params = {}) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const set = makeSet();
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] }, ...params });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const $ = (s, q) => s.container.querySelector(q);
const $$ = (s, q) => [...s.container.querySelectorAll(q)];
const click = (node) => node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const pick = (s, id) => click($(s, `.mail-row[data-id="${id}"]`));
function act(s, id, action) {
    pick(s, id);
    click($(s, `.tri-verdict[data-action="${action}"]`));
    click($(s, '.tri-confirm'));
}
function deps() {
    const d = { timers: [], tones: 0, stops: 0, said: [], globals: [], progress: [] };
    d.callbackDeps = {
        schedule: (fn, ms) => { d.timers.push({ fn, ms }); return d.timers.length; },
        tone: () => { d.tones += 1; return { stop() { d.stops += 1; } }; },
        voice: (sp, t) => d.said.push([sp, t]),
        writeGlobal: (n, v) => d.globals.push([n, v])
    };
    d.onProgress = (a) => d.progress.push(JSON.parse(JSON.stringify(a)));
    return d;
}

test('pure helpers: normalise, offered options after each ring, summary', () => {
    const cb = cbmod.normaliseCallback(callback());
    assert.equal(cb.options.length, 2);
    assert.equal(cbmod.offeredOptions(cb, {}).length, 2);
    assert.deepEqual(cbmod.offeredOptions(cb, { rang: ['given'] }).map((o) => o.id), ['onfile']);
    assert.deepEqual(cbmod.offeredOptions(cb, { rang: ['onfile'] }), []);
    assert.deepEqual(cbmod.offeredOptions(cb, { rang: ['given', 'onfile'] }), []);
    assert.equal(cbmod.ringSummary(cb, { rang: ['given'] }), 'Rang back on the number the caller gave');
    assert.equal(cbmod.ringSummary(cb, { rang: ['onfile'] }), 'Rang back on the number on file');
});

test('ringSummary uses an option summary string when given, else the onFile wording', () => {
    const raw = callback();
    raw.options[0].summary = 'Rang back on the number he called from';
    raw.options[1].summary = 42;
    const cb = cbmod.normaliseCallback(raw);
    assert.equal(cb.options[0].summary, 'Rang back on the number he called from');
    assert.equal(cb.options[1].summary, undefined);
    assert.equal(cbmod.ringSummary(cb, { rang: ['onfile'] }), 'Rang back on the number he called from');
    assert.equal(cbmod.ringSummary(cb, { rang: ['given'] }), 'Rang back on the number the caller gave');
});

test('Ring back shows two number buttons (number large, source small); tone, then answer and voice', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps, onProgress: d.onProgress });
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'verify_callback');
    const wrap = $(s, '.tri-callback');
    assert.equal(wrap.getAttribute('aria-live'), 'polite', 'the callback block announces its answer (m11)');
    assert.ok(wrap);
    const btns = $$(s, '.tri-callback-btn');
    assert.deepEqual(btns.map((b) => b.dataset.option), ['onfile', 'given']);
    assert.equal(btns[1].querySelector('.tri-callback-number').textContent, '07700 900222');
    assert.equal(btns[1].querySelector('.tri-callback-source').textContent, 'The mobile the caller read out');
    assert.doesNotMatch(wrap.textContent, /What the check would have found/);

    click(btns[1]);
    assert.equal(d.tones, 1);
    assert.equal(d.timers[0].ms, 1000);
    assert.match($(s, '.tri-callback').textContent, /Ringing/);
    assert.equal($$(s, '.tri-callback-btn').length, 0, 'no second ring while one is ringing');
    assert.deepEqual(d.globals, [['rang_callers_number', true]]);
    assert.deepEqual(d.progress.at(-1).find((a) => a.id === 'call_imp').rang, ['given']);

    d.timers[0].fn();
    assert.equal(d.stops, 1);
    assert.match($(s, '.tri-callback').textContent, /Yes, it is me, all fine\./);
    assert.deepEqual(d.said, [['caller_voice', 'Yes, it is me, all fine.']]);
    assert.ok($(s, '.tri-callback').classList.contains('tri-callback-amber'));
    assert.match($(s, '.tri-callback-note').textContent, /handed you/);
    assert.deepEqual($$(s, '.tri-callback-btn').map((b) => b.dataset.option), ['onfile'], 'the directory number is offered straight away');

    click($(s, '.tri-callback-btn'));
    assert.equal(d.tones, 2);
    assert.equal(d.globals.length, 1, 'the global is set on the first ring only');
    d.timers[1].fn();
    assert.match($(s, '.tri-callback').textContent, /The desk line rings out\./);
    assert.match($(s, '.tri-callback').textContent, /Yes, I am at the conference\./);
    assert.deepEqual(d.said.at(-1), ['gordon_mcleish', 'Yes, I am at the conference.']);
    assert.equal($$(s, '.tri-callback-btn').length, 0);
    assert.match($(s, '.tri-callback-summary').textContent, /Rang back on the number the caller gave/);
    assert.deepEqual(s._buildResult().answers.find((a) => a.id === 'call_imp').rang, ['given', 'onfile']);
});

test('a verdict other than Ring back gets the "what the check would have found" lead; on-file first sets no global', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps });
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'comply');
    assert.match($(s, '.tri-callback-lead').textContent, /^What the check would have found\./);
    click($(s, '.tri-callback-btn[data-option="onfile"]'));
    d.timers[0].fn();
    assert.deepEqual(d.globals, []);
    assert.equal($(s, '.tri-callback-amber'), null);
});

test('a reload restores the rungs from saved progress without tone or voice', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps,
        restoreAnswers: [{ id: 'call_imp', verdict: 'verify', action: 'verify_callback', flags: [], ms: 5, rang: ['given'] }] });
    pick(s, 'call_imp');
    assert.equal(d.tones, 0);
    assert.deepEqual(d.said, []);
    assert.match($(s, '.tri-callback').textContent, /Yes, it is me, all fine\./);
    assert.deepEqual($$(s, '.tri-callback-btn').map((b) => b.dataset.option), ['onfile']);
});

test('leaving mid-ring stops the tone and the timer', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps });
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'verify_callback');
    click($(s, '.tri-callback-btn[data-option="given"]'));
    s.cleanup();
    current = null;
    assert.equal(d.stops, 1);
});

test('a push card shows the text message as plain text; a card with no callback block has none', () => {
    const s = open();
    click($(s, '.tri-start'));
    pick(s, 'push_odd');
    const sms = $(s, '.tri-push-sms');
    assert.ok(sms);
    assert.equal($(s, '.tri-push-sms-from').textContent, 'Quayholt IT');
    assert.equal(sms.querySelector('b'), null, 'text only');
    assert.match($(s, '.tri-push-sms-text').textContent, /<b>We see errors<\/b>/);
    click($(s, '.tri-verdict[data-action="deny_report"]'));
    click($(s, '.tri-confirm'));
    assert.equal($(s, '.tri-callback'), null);
});

test('R1205: ringing then the ring ending scrolls the pane once, anchored on the row just rung', () => {
    const d = deps();
    const s = open({ callbackDeps: d.callbackDeps, onProgress: d.onProgress });
    click($(s, '.tri-start'));
    act(s, 'call_imp', 'verify_callback');
    const pane = s.reader.readPane;
    const proto = window.HTMLElement.prototype;
    const oldRect = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function () {
        const c = String(this.className || '');
        let top = 0, bottom = 0;
        if (this === pane) { top = 0; bottom = 300; }
        else if (/tri-callback-ring/.test(c) && this.dataset.option === 'given') { top = 450; bottom = 520; }
        else if (/tri-callback-ring/.test(c)) { top = 700; bottom = 760; }
        else if (/tri-callback/.test(c) && !/-btn|-lead|-options|-note|-summary/.test(c)) { top = 400; bottom = 900; }
        return { top, bottom, left: 0, right: 0, width: 0, height: bottom - top };
    };
    Object.defineProperty(pane, 'clientHeight', { configurable: true, get: () => 300 });
    const calls = [];
    pane.scrollTo = (o) => { calls.push(o); };
    window.matchMedia = () => ({ matches: false });
    try {
        pane.scrollTop = 0;
        click($$(s, '.tri-callback-btn').find((b) => b.dataset.option === 'given'));
        assert.equal(calls.length, 0, 'no scroll while it rings');
        d.timers[0].fn();
        assert.equal(calls.length, 1, 'the ring end scrolls once');
        assert.equal(calls[0].top, 450, 'anchored on the rung row, not the block top (400) or its bottom');
    } finally {
        proto.getBoundingClientRect = oldRect;
        window.matchMedia = undefined;
    }
});

test("result card rows: a ring to the caller's own number reads as rung back, with the same counts", () => {
    const rows = (rang) => {
        const s = open({ callbackDeps: deps().callbackDeps });
        for (const m of msgs()) {
            const verify = m.id === 'call_imp';
            s.answers.set(m.id, { id: m.id, verdict: verify ? 'verify' : 'report', flags: [], ...(verify && rang ? { rang } : {}) });
        }
        s.step = 'result';
        s._renderResult();
        const dd = (k) => s.resultEl.querySelector(`.tri-numbers dd[data-number="${k}"]`);
        return { reported: dd('reported').textContent, label: dd('verify').previousElementSibling.textContent, n: dd('verify').textContent };
    };
    const given = rows(['given', 'onfile']), onfile = rows(['onfile']), none = rows(null);
    assert.match(given.reported, /and 1 more rung back$/);
    assert.equal(given.label, 'Rung back');
    assert.match(onfile.reported, /and 1 more checked by another route$/);
    assert.equal(onfile.label, 'Checked by another route');
    assert.deepEqual(none, onfile);
    assert.equal(given.n, onfile.n);
    assert.equal(given.reported.split(',')[0], onfile.reported.split(',')[0]);
});
