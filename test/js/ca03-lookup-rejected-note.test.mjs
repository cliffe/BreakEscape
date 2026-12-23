// ca03 M1: a note the caller already rejected is not handed straight back by the look-up.
// Real path, no browser: the real pretext driver (attachPretext + the real judge + the real
// social-influence service) judges a wrong team, the phone's own _startLookup (lifted from its
// source) opens the real osint browser in jsdom, the pages stay open, a different note is
// pinned, and the call comes back with the new value. Then the same after a save and restore
// (mid-call reload) and on a new call (ring again). First-time questions still carry.
// Run with: node test/js/ca03-lookup-rejected-note.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const clone = (o) => JSON.parse(JSON.stringify(o));
console.log = () => {};
const realWarn = console.warn;

const lookupFromTags = new Function(`${src.match(/export function lookupFromTags\(tags\) \{[\s\S]*?\n\}\n/)[0].replace('export ', '')}\nreturn lookupFromTags;`)();
const m = src.match(/\n    _startLookup\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
assert.ok(m, '_startLookup found');
const startLookup = new Function('lookupFromTags', `return function (${m[1]}) {\n${m[2]}\n};`)(lookupFromTags);

// Browser modules under a module package.json, keeping their relative imports
const dir = mkdtempSync(join(tmpdir(), 'ca03-rejected-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const osintFiles = readdirSync(join(js, 'minigames/osint-browser')).filter((f) => f.endsWith('.js')).map((f) => `minigames/osint-browser/${f}`);
for (const rel of [...osintFiles, 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'minigames/pretext-prep/pretext-card.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/mail-client/mail-composer.js', 'systems/phish-rules.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js', 'systems/social-intel.js',
    'systems/social-influence.js', 'systems/pretext-judge.js', 'minigames/person-chat/person-chat-pretext.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
const win = dom.window;
globalThis.window = win;
globalThis.document = win.document;
globalThis.getComputedStyle = win.getComputedStyle.bind(win);
win.stateSync = { sync() {} };
win.addNote = () => {};
const started = [];
win.MinigameFramework = { currentMinigame: null, endMinigame() {}, startMinigame(type, c, p) { started.push({ type, p }); return {}; } };

const imp = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { OsintBrowserMinigame } = await imp('minigames/osint-browser/osint-browser-minigame.js');
const { installSocialInfluence } = await imp('systems/social-influence.js');
const judge = await imp('systems/pretext-judge.js');
const P = await imp('minigames/person-chat/person-chat-pretext.js');

const CALL = 'c1';
const fixture = JSON.parse(readFileSync(join(here, 'fixtures/social/osint-browser-social.json'), 'utf8'));
// The decoy: a held note that says the caller is in Operations (the call knows Finance)
const DECOY = { ops_role: { text: 'Sam is in Operations.', subject: 'pierce', provides: [{ type: 'team', value: 'ops', label: 'Operations', kind: 'generic' }], source: 'row_pierce' } };

function scenario({ pins = false } = {}) {
    const social = clone(fixture);
    Object.assign(social.intelFacts, DECOY);
    // As ca03: Pin labels on, and the decoy has its own block beside the real one
    if (pins) {
        social.osint.pinHints = true;
        social.osint.sites[0].pages[0].blocks.push({ id: 'row_ops', kind: 'p', text: 'Sam works in Operations.', fact: 'ops_role' });
    }
    const tell = (s) => ({ pass: `${s} ok`, fail: `${s}: {said} not {actual}`, failCategory: `${s} mismatch`, unknown: `${s} uncheckable` });
    social.characters = {
        dev: { displayName: 'Dev', channels: { phone: 'dev_desk' }, influence: { global: 'dev_influence', min: -100, max: 100, start: 0 },
            syncedVars: ['dev_influence'], thresholds: [] }
    };
    social.pretextNpcs = [{
        character: 'dev', callId: CALL, unverifiableCost: -10, susceptibility: {},
        tuning: { maxRefusals: 2, matchCreditCapPerLine: 10, tellDetail: 'full' },
        knows: { team: { value: 'finance', grade: 'identity' } },
        lines: { give_team: { claims: [{ fact: 'team', from: 'blank:team' }] } },
        asks: {}, outcomes: { got_it: {}, reported: {}, walked_away: {} },
        tells: { team: tell('Team'), techniques: {}, bands: {} }
    }];
    return { globalVariables: { dev_influence: 0, [`pretext_${CALL}_state`]: null }, social };
}

let s;
let service;
function install(held, opts) {
    s = scenario(opts);
    win.gameScenario = s;
    win.gameState = { globalVariables: { ...s.globalVariables, ...Object.fromEntries(held.map((f) => [`se_intel_${f}`, true])) } };
    const listeners = new Map();
    win.eventDispatcher = { on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); }, off() {}, emit(n, d) { (listeners.get(n) || []).forEach((cb) => cb(d)); } };
    win.gameClock = { elapsedMs: () => 1000 };
    console.warn = () => {};
    service = installSocialInfluence({ scenario: s, dispatcher: win.eventDispatcher, hooks: { now: () => 1000 } });
    console.warn = realWarn;
    win.socialInfluence = service;
}

// The phone, as far as the pretext attach and the look-up need it
let runN = 0;
async function attachCall(blanks) {
    const ext = {};
    const engine = { story: { variablesState: { _defaultGlobalVariables: new Map(), $() {} }, BindExternalFunction() {}, bindExternalFunction() {} },
        bindExternalFunction(name, fn) { ext[name] = fn; } };
    const phone = { params: { pretextCallId: CALL, blanks, lookupSites: undefined }, inkEngine: engine, npcId: 'dev_desk', ui: {},
        complete() {}, gameResult: {}, _socialRunId: `run${++runN}`, _sceneType: 'phone-chat', _pendingNpcMessages: [],
        saveStoryState() {}, _holdTone() {} };
    console.warn = () => {};
    phone._pretext = await P.attachPretext(phone, { chat: 'phone', judge });
    console.warn = realWarn;
    phone._startLookup = startLookup;
    let turn = 0;
    phone.say = (id) => { service.advanceTurn?.(phone._socialRunId, ++turn); return ext.pretext_say(id); };
    return phone;
}

let current = null;
const settle = (ms = 20) => new Promise((r) => setTimeout(r, ms));
function openBrowser(params) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new OsintBrowserMinigame(container, params);
    scene._sceneType = 'osint-browser';
    win.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const click = (sc, id) => sc.container.querySelector(`.ob-block[data-id="${id}"]`).dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));

/** "One second": the phone's own _startLookup, then the browser it asked for. */
function oneSecond(phone) {
    started.length = 0;
    phone.params.suspended = false;
    assert.equal(phone._startLookup(['lookup:team|Which team are you in?']), true, 'the look-up opens');
    const req = started.find((e) => e.type === 'osint-browser');
    assert.ok(req, 'the research pages were asked for');
    return { req, browser: openBrowser(req.p) };
}

test('rejected note: the pages stay open, another note can be pinned, the call comes back with it', async () => {
    install(['ops_role']);
    const phone = await attachCall({ team: { value: 'ops', label: 'Operations' } });
    assert.ok(phone._pretext, 'attached');
    phone.say('give_team');
    const session = phone._pretext.session;
    assert.deepEqual(session.openMismatches, ['team'], 'the judge caught the wrong team');
    assert.deepEqual(session.rejected, { team: ['ops'] });

    const { req, browser } = oneSecond(phone);
    assert.deepEqual(req.p.answer.tried, ['ops'], 'the phone tells the browser which value was given');
    await settle(2900);
    assert.notEqual(browser._carrying, true, 'the one held note is the rejected one: not carried');
    assert.equal(browser._answered, undefined, 'the pages are still open');
    assert.deepEqual(req.p.returnTo.params.blanks, {});
    assert.doesNotMatch(document.body.textContent, /Already in your notes/);
    assert.doesNotMatch(document.body.textContent, /right answer|correct note|wrong note/i, 'no pointer to the right note');

    click(browser, 'row_pierce');
    await settle();
    assert.deepEqual(req.p.returnTo.params.blanks, { team: { value: 'finance', label: 'Finance' } }, 'the new note replaces the old');

    // Back on the call: the browser's returnTo reopens the phone with those blanks (a resume)
    const back = await attachCall(req.p.returnTo.params.blanks);
    assert.equal(back._pretext.resuming, true);
    assert.deepEqual(back._pretext.session.blanks.team, { value: 'finance', label: 'Finance' });
    back.say('give_team');
    // The judge checks the new value (whether the slip is repaired is the line's own data, unchanged)
    assert.ok(back._pretext.session.provenFacts.includes('team'), 'the new value checks out');
    assert.deepEqual(back._pretext.session.rejected, { team: ['ops'] }, 'the rejection is kept for this call');
});

test('save and restore mid-call keeps the rejected value, and only once there is one', async () => {
    install(['ops_role']);
    const clean = await attachCall({});
    assert.equal('rejected' in win.gameState.globalVariables[`pretext_${CALL}_state`], false, 'a clean call saves the same snapshot as before');
    clean._pretext.session.blanks = { team: { value: 'ops', label: 'Operations' } };
    clean.say('give_team');
    const saved = clone(win.gameState.globalVariables[`pretext_${CALL}_state`]);
    assert.deepEqual(saved.rejected, { team: ['ops'] }, 'saved with the session it belongs to');
    // A reload: the globals come back from the server as JSON
    win.gameState.globalVariables[`pretext_${CALL}_state`] = saved;
    const reloaded = await attachCall({});
    assert.equal(reloaded._pretext.resuming, true);
    assert.deepEqual(reloaded._pretext.session.rejected, { team: ['ops'] });
    const { req, browser } = oneSecond(reloaded);
    assert.deepEqual(req.p.answer.tried, ['ops']);
    await settle(2900);
    assert.notEqual(browser._carrying, true);
    assert.equal(browser._answered, undefined);
});

test('ring again: a new call remembers the rejected value; nothing else carries', async () => {
    install(['ops_role']);
    const first = await attachCall({ team: { value: 'ops', label: 'Operations' } });
    first.say('give_team');
    // The call ends (hung up or put down)
    first._pretext.session.open = false;
    P.persistSession(first._pretext.session);
    // Ring again: the episode hands over the blanks that were accepted (none here)
    const again = await attachCall({});
    assert.equal(again._pretext.resuming, false, 'a new call');
    assert.deepEqual(again._pretext.session.rejected, { team: ['ops'] });
    assert.deepEqual(again._pretext.session.openMismatches, [], 'the judge starts clean');
    assert.equal(service.getInfluence('dev'), 0, 'influence still resets to the start');
    const { req, browser } = oneSecond(again);
    assert.deepEqual(req.p.answer.tried, ['ops']);
    await settle(2900);
    assert.notEqual(browser._carrying, true, 'the rejected note is not carried on the new call either');
    click(browser, 'row_pierce');
    await settle();
    assert.deepEqual(req.p.returnTo.params.blanks, { team: { value: 'finance', label: 'Finance' } });
});

test('given and not yet accepted: not carried; first-time question: carried as before', async () => {
    install(['ops_role']);
    // Filled but not yet said (so not judged): a repeat "One second" leaves the choice to the player
    const pending = await attachCall({ team: { value: 'ops', label: 'Operations' } });
    const { req, browser } = oneSecond(pending);
    assert.deepEqual(req.p.answer.tried, ['ops']);
    await settle(2900);
    assert.notEqual(browser._carrying, true);
    assert.equal(browser._answered, undefined);

    // A first-time question with one held note: the answer object is unchanged and the note carries
    install(['ops_role']);
    const fresh = await attachCall({});
    const first = oneSecond(fresh);
    assert.deepEqual(first.req.p.answer, { blank: 'team', question: 'Which team are you in?', callId: CALL }, 'no tried key');
    await settle();
    assert.equal(first.browser._carrying, true, 'carried as now');
    await settle(2800);
    assert.deepEqual(first.req.p.returnTo.params.blanks, { team: { value: 'ops', label: 'Operations' } });
    current?.cleanup();
    current = null;
});

test('an accepted value is not in tried, so a repeat question still carries it', async () => {
    install(['pierce_role']);
    const phone = await attachCall({ team: { value: 'finance', label: 'Finance' } });
    phone.say('give_team');
    assert.deepEqual(phone._pretext.session.notAcceptedValues('team'), []);
    const { req, browser } = oneSecond(phone);
    assert.equal('tried' in req.p.answer, false);
    await settle();
    assert.equal(browser._carrying, true);
    await settle(2800);
    assert.deepEqual(req.p.returnTo.params.blanks.team, { value: 'finance', label: 'Finance' });
    current?.cleanup();
    current = null;
});

// Play I, 23 Dec: ring again after a rejection with BOTH notes already held. Both blocks read
// "Noted" and wore no Pin, so the player saw nothing to press and only hanging up was left.
test('ring again with both notes held: each still offers Pin, and either can be put forward', async () => {
    for (const pick of ['row_pierce', 'row_ops']) {
        install(['ops_role', 'pierce_role'], { pins: true });
        const first = await attachCall({ team: { value: 'ops', label: 'Operations' } });
        first.say('give_team');
        first._pretext.session.open = false;
        P.persistSession(first._pretext.session);
        const again = await attachCall({});
        const { req, browser } = oneSecond(again);
        await settle(2900);
        assert.notEqual(browser._carrying, true, 'two held notes: the player chooses');
        for (const id of ['row_pierce', 'row_ops']) {
            const btn = browser.container.querySelector(`.ob-block[data-id="${id}"]`);
            assert.ok(btn.querySelector('.ob-pin'), `${id}: Pin shown in answer mode though already noted`);
            assert.ok(btn.querySelector('.ob-badge'), `${id}: still shows it is in the notes`);
        }
        click(browser, pick);
        await settle();
        const want = pick === 'row_pierce' ? { value: 'finance', label: 'Finance' } : { value: 'ops', label: 'Operations' };
        assert.deepEqual(req.p.returnTo.params.blanks, { team: want }, `${pick} goes back to the call`);
        assert.equal(browser._answered, true);
    }
    current?.cleanup();
    current = null;
});

test('outside answer mode a noted block still shows Noted and no Pin', () => {
    install(['pierce_role'], { pins: true });
    const browser = openBrowser({ social: s.social });
    const btn = browser.container.querySelector('.ob-block[data-id="row_pierce"]');
    assert.ok(btn.querySelector('.ob-badge'));
    assert.equal(btn.querySelector('.ob-pin'), null);
    const fresh = browser.container.querySelector('.ob-block[data-id="row_ops"]');
    assert.ok(fresh.querySelector('.ob-pin'), 'an unheld block keeps its Pin');
    current?.cleanup();
    current = null;
});

test('rejected values survive junk on load', () => {
    const s1 = P.PretextSession.fromJSON({ callId: 'c', rejected: { team: ['ops', 'ops', 3, ''], manager: 'x', staffId: [] } });
    assert.deepEqual(s1.rejected, { team: ['ops'] });
    assert.deepEqual(P.PretextSession.fromJSON({ callId: 'c', rejected: [] }).rejected, {});
});
