// Captured passwords on the password minigame's screens (be0-captured S5): Wi-Fi Join, the password
// lock (framed and on a PC monitor) and computer sign-in. A mission whose bootstrap flag can list
// nothing draws exactly the markup it always did. With the flag, the button sits under the field; a
// pick types the value in and moves focus to Submit, and never submits; Esc with the list open closes
// only the list; a pick on "Other user" with no username chooses its owner's account; a tile click
// fills nothing; the test state and the markup hold no value until the list is open.
// The real password-minigame.js, base-minigame.js and ui/captured-passwords.js run against jsdom,
// with a stub api-client.js.
// Run with: node test/js/captured-passwords-screens.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'captured-screens-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('config.js', 'export const ASSETS_PATH = "/break_escape/assets";\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('api-client.js', 'export const ApiClient = { get: async (path) => globalThis.__api(path) };\n');
for (const rel of ['utils/escape-html.js', 'utils/scroll-cue.js', 'utils/more-below.js', 'utils/lock-scope-refusal.js',
    'utils/dispense-on-unlock.js', 'minigames/container/container-item-image.js', 'utils/computer-keywords.js',
    'utils/pc-monitor.js', 'utils/npc-headshot.js', 'utils/author-html.js', 'utils/display-dashes.js',
    'minigames/framework/base-minigame.js', 'utils/remote-host-text.js', 'systems/captures.js',
    'minigames/capture-log/capture-rows.js', 'ui/captured-passwords.js', 'minigames/password/password-minigame.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
// jsdom has no innerText, which the test state reads: textContent stands in (it holds everything innerText would)
Object.defineProperty(dom.window.HTMLElement.prototype, 'innerText', { configurable: true, get() { return this.textContent; } });
const { PasswordMinigame, notePasswordAttempts, clearPasswordLocks } = await import(pathToFileURL(join(dir, 'minigames/password/password-minigame.js')));

const SECRET = 'Kettle-Orbit-42';
const settle = () => new Promise((r) => setTimeout(r, 30));
const q = (sel) => document.querySelector(sel);
let asked, ended, joins, signIns;

const TILES = [
    { username: 'sokafor', displayName: 'Sam Okafor', portrait: null, avatar: null, password: 'leaked-tile-pw' },
    { username: 'ishaw', displayName: 'Ian Shaw', portrait: null, avatar: null }
];

const SCREENS = {
    join: () => ({ title: 'Guest access point', lockable: null, requiresKeyboardInput: true,
        join: { apId: 'guest_ap', apName: 'Guest access point' } }),
    plain: () => ({ title: 'Cabinet', lockable: { scenarioData: { id: 'word_cabinet', type: 'cabinet' } }, type: 'object',
        correctPassword: 'x', requiresKeyboardInput: true, showKeyboard: true }),
    monitor: () => ({ title: 'Office PC', lockable: { scenarioData: { id: 'pc1', type: 'pc' } }, type: 'object',
        correctPassword: 'x', postitNote: 'pw: x', showPostit: true }),
    signin: () => ({ title: 'Hot desk PC', lockable: { scenarioData: { id: 'hot_desk' } }, type: 'item',
        signIn: { pcId: 'hot_desk', pcName: 'Hot desk PC', picker: 'accounts', tiles: TILES.map(t => ({ ...t })), current: null } })
};

/** Build a screen. flag: the mission's capturedPasswords.text. rows: the list's answer. */
function build(kind, { flag = true, rows = [], start = true, params = {} } = {}) {
    asked = []; ended = []; joins = []; signIns = [];
    globalThis.__api = async (path) => {
        asked.push(path);
        if (path.startsWith('/captured_passwords')) return { rows, available: false };
        return { secrets: {}, wifiKeys: [] };
    };
    document.body.innerHTML = '<div id="mg"></div>';
    window.breakEscapeConfig = { gameId: 1, capturedPasswords: flag === null ? null : { text: flag, pin: false } };
    window.stateSync = undefined;
    window.ApiClient = undefined;
    window.MinigameFramework = { currentMinigame: null, endMinigame: (s, r) => ended.push([s, r]) };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.networkLinks = { join: async (apId, key) => { joins.push([apId, key]); return { action: 'wrong_key' }; } };
    window.pcSessions = { signIn: async (pcId, username, password) => { signIns.push([pcId, username, password]); return { ok: false, reason: 'wrong', message: 'Incorrect', attemptsLeft: 3 }; } };
    const mg = new PasswordMinigame(document.getElementById('mg'), { ...SCREENS[kind](), ...params });
    window.MinigameFramework.currentMinigame = mg;
    mg.init();
    if (start) mg.start();
    return mg;
}

async function ready(mg) {
    await mg.capturedReady;
    await settle();
    return mg;
}

const markup = () => document.getElementById('mg').innerHTML;
const HOST_HTML = /\n\s*<div class="captured-pw-host"><\/div>/;

for (const kind of ['join', 'plain', 'monitor', 'signin']) {
    test(`${kind}: a mission with nothing to list draws the markup it always did`, async () => {
        const off = build(kind, { flag: null, start: false });
        const before = markup();
        assert.equal(q('.captured-pw-host'), null);
        assert.ok(!before.includes('captured-pw'), 'no button class anywhere');
        await off.capturedReady;
        assert.equal(off.captured ?? null, null);
        assert.equal(off.getTestState().capturedPasswords ?? null, null);
        off.cleanup();
        // With the flag, the only difference before the button lands is its empty row
        build(kind, { flag: true, start: false });
        const on = markup();
        assert.match(on, HOST_HTML);
        assert.equal(on.replace(HOST_HTML, ''), before);
        // A flag that is false is the same as none
        build(kind, { flag: false, start: false });
        assert.equal(markup(), before);
        await settle();
        assert.ok(!asked.some(p => p.startsWith('/captured_passwords')), 'no list asked for without the flag');
    });
}

test('join: the button under the key field, no tiles; a pick types the key and focuses Submit, then Submit joins', async () => {
    const mg = await ready(build('join', { rows: [{ id: 'wk_a', value: SECRET, source: 'wifi', where: 'Desk note' }] }));
    const button = q('.password-input-container > .captured-pw-host > .captured-pw-btn');
    assert.ok(button, 'the button sits in the row under the field');
    assert.equal(q('.wifi-key-tile'), null, 'no tiles');
    assert.ok(asked.some(p => p.startsWith('/captured_passwords?') && p.includes('screen=wifi') && p.includes('target=guest_ap')));
    assert.ok(!markup().includes(SECRET), 'no value in the page before the list opens');
    const state = mg.getTestState();
    assert.equal(state.capturedPasswords.count, 1);
    assert.ok(!JSON.stringify(state).includes(SECRET), 'no value in the test state');
    assert.equal(state.wifiTiles, undefined);
    button.click();
    q('.captured-pw-row').click();
    assert.equal(q('#password-field').value, SECRET);
    assert.equal(document.activeElement, q('#submit-password'), 'focus on Submit, never the field');
    assert.equal(joins.length, 0, 'a pick never submits');
    await mg.submitPassword();
    assert.deepEqual(joins, [['guest_ap', SECRET]]);
});

test('plain lock: the list is asked for this lock; a pick fills without submitting', async () => {
    const mg = await ready(build('plain', { rows: [{ id: 'f1', value: 'cabinet-word', source: 'found', where: 'Slip' }] }));
    assert.ok(asked.some(p => p.includes('screen=password') && p.includes('target=word_cabinet') && p.includes('type=object')));
    assert.ok(q('.password-frame > .minigame-game-container'), 'framed');
    q('.captured-pw-btn').click();
    assert.ok(q('.password-frame > .captured-pw-panel'), 'the panel covers the frame');
    q('.captured-pw-row').click();
    assert.equal(q('#password-field').value, 'cabinet-word');
    assert.equal(mg.gameData.password, 'cabinet-word');
    assert.equal(document.activeElement, q('#submit-password'));
    assert.equal(ended.length, 0);
});

test('monitor lock: the panel covers the monitor screen; a post-it-only PC has no button', async () => {
    await ready(build('monitor', { rows: [{ id: 'f1', value: 'pc-word', source: 'found', where: 'Desk' }] }));
    const button = q('.captured-pw-btn');
    assert.ok(button.classList.contains('pc-os-btn'), 'the OS button look');
    button.click();
    assert.ok(q('.pc-monitor-screen > .captured-pw-panel'));
    document.body.innerHTML = '<div id="mg"></div>';
    window.breakEscapeConfig = { gameId: 1, capturedPasswords: { text: true } };
    const mg = new PasswordMinigame(document.getElementById('mg'), { ...SCREENS.monitor(), submitText: 'Nothing happens.' });
    mg.init();
    assert.equal(q('.captured-pw-host'), null, 'submitText: nothing is checked, so nothing listed');
});

test('Esc with the list open closes only the list; a second Esc closes the screen', async () => {
    for (const kind of ['join', 'plain', 'signin']) {
        const mg = await ready(build(kind, { rows: [{ id: 'r1', value: 'v1', source: kind === 'join' ? 'wifi' : 'found', where: 'x' }] }));
        if (kind === 'signin') q('.signin-tile').click();
        q('.captured-pw-btn').click();
        assert.ok(mg.captured.isOpen(), `${kind}: open`);
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.equal(mg.captured.isOpen(), false, `${kind}: the list closed`);
        assert.equal(ended.length, 0, `${kind}: the screen is still up`);
        assert.equal(mg.gameState.isActive, true);
        // The field's own handler too: with the list open, Esc there closes only the list
        q('.captured-pw-btn').click();
        q('#password-field').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.equal(mg.captured.isOpen(), false);
        assert.equal(ended.length, 0, `${kind}: still up after the field's Esc`);
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.equal(ended.length, 1, `${kind}: the second Esc closes the screen`);
    }
});

test('the on-screen keyboard does nothing while the list is open', async () => {
    const mg = await ready(build('plain', { rows: [{ id: 'r1', value: 'v1', source: 'found', where: 'x' }] }));
    q('.captured-pw-btn').click();
    const key = document.createElement('button');
    key.className = 'key';
    key.dataset.key = 'a';
    mg.handleKeyboardClick({ target: key });
    assert.equal(q('#password-field').value, '');
});

test('sign-in: a tile click fills nothing; the chosen account\'s rows come first; a pick fills and never submits', async () => {
    const rows = [
        { id: 'c2', value: 'ian-pw', source: 'captured', where: 'Keylogger', owner: 'Ian Shaw' },
        { id: 'c1', value: 'sam-pw', source: 'captured', where: 'Keylogger', owner: 'Sam Okafor' }
    ];
    const mg = await ready(build('signin', { rows }));
    assert.ok(q('#signin-form > .captured-pw-host > .captured-pw-btn'), 'the button sits in the form, under the password row');
    q('.signin-tile').click();
    assert.equal(mg.getTestState().signIn.selected, 'sokafor');
    assert.equal(q('#password-field').value, '', 'a tile click leaves the field empty');
    assert.equal(mg.gameData.password, '');
    const state = mg.getTestState();
    assert.ok(!JSON.stringify(state).includes('sam-pw') && !JSON.stringify(state).includes('leaked-tile-pw'));
    assert.equal(state.signIn.tiles[0].fillsPassword, undefined);
    q('.captured-pw-btn').click();
    assert.deepEqual([...document.querySelectorAll('.captured-pw-row')].map(b => b.captureId), ['c1', 'c2'], 'Sam\'s row first');
    document.querySelectorAll('.captured-pw-row')[0].click();
    assert.equal(q('#password-field').value, 'sam-pw');
    assert.equal(document.activeElement, q('#submit-password'));
    assert.equal(signIns.length, 0);
});

test('sign-in: a pick on Other user with no username chooses its owner\'s account, quietly', async () => {
    const mg = await ready(build('signin', { rows: [{ id: 'c1', value: 'sam-pw', source: 'captured', where: 'Keylogger', owner: 'Sam Okafor' }] }));
    [...document.querySelectorAll('.signin-tile')].at(-1).click();
    assert.equal(mg.getTestState().signIn.otherUser, true);
    q('.captured-pw-btn').click();
    q('.captured-pw-row').click();
    const st = mg.getTestState().signIn;
    assert.equal(st.selected, 'sokafor');
    assert.equal(st.otherUser, false);
    assert.equal(q('#password-field').value, 'sam-pw');
    assert.equal(document.activeElement, q('#submit-password'), 'no text field takes focus');
});

test('sign-in: with a username typed on Other user, or an owner no tile names, the account stays as it is', async () => {
    const mg = await ready(build('signin', { rows: [
        { id: 'c1', value: 'sam-pw', source: 'captured', where: 'Keylogger', owner: 'Sam Okafor' },
        { id: 'c3', value: 'zed-pw', source: 'cracked', where: 'Hash', owner: 'Zed Nobody' }] }));
    [...document.querySelectorAll('.signin-tile')].at(-1).click();
    q('#signin-username').value = 'admin';
    q('.captured-pw-btn').click();
    q('.captured-pw-row').click();
    assert.equal(mg.getTestState().signIn.otherUser, true);
    assert.equal(q('#signin-username').value, 'admin');
    q('#signin-username').value = '';
    q('.captured-pw-btn').click();
    [...document.querySelectorAll('.captured-pw-row')].find(b => b.captureId === 'c3').click();
    assert.equal(mg.getTestState().signIn.otherUser, true, 'no tile is Zed');
    assert.equal(q('#password-field').value, 'zed-pw');
});

test('the test state holds no password while the list is open, or after it closes', async () => {
    for (const kind of ['join', 'plain', 'monitor', 'signin']) {
        const mg = await ready(build(kind, { rows: [{ id: 'r1', value: SECRET, source: 'found', where: 'Slip', owner: 'Sam Okafor' }] }));
        if (kind === 'signin') q('.signin-tile').click();
        q('.captured-pw-btn').click();
        assert.equal(q('.captured-pw-value').dataset.value, SECRET, `${kind}: the row draws the value`);
        const open = JSON.stringify(mg.getTestState());
        assert.ok(open.includes('Slip'), `${kind}: the state does read the list`);
        assert.ok(!open.includes(SECRET), `${kind}: open`);
        mg.captured.close();
        assert.ok(!JSON.stringify(mg.getTestState()).includes(SECRET), `${kind}: closed`);
    }
    assert.match(readFileSync(join(here, '../../public/break_escape/css/captured-passwords.css'), 'utf8'),
        /\.captured-pw-value::before \{ content: attr\(data-value\); \}/);
});

/** A check that answers when told to. */
function held() {
    let answer;
    const promise = new Promise((r) => { answer = r; });
    return { promise, answer };
}

test('the button is off while a check runs, on again after a wrong answer, off for good after success', async () => {
    const run = async (kind, wrong, right) => {
        const mg = await ready(build(kind));
        if (kind === 'signin') q('.signin-tile').click();
        const off = () => q('.captured-pw-btn').disabled;
        for (const [answer, offAfter] of [[wrong, false], [right, true]]) {
            const check = held();
            if (kind === 'join') window.networkLinks.join = () => check.promise;
            else if (kind === 'signin') window.pcSessions.signIn = () => check.promise;
            else { window.breakEscapeConfig = { gameId: 1 }; window.ApiClient = { unlock: () => check.promise }; }
            q('#password-field').value = 'typed';
            const sending = mg.submitPassword();
            assert.equal(off(), true, `${kind}: off during the check`);
            check.answer(answer);
            await sending;
            assert.equal(off(), offAfter, `${kind}: after ${offAfter ? 'success' : 'a wrong answer'}`);
        }
        q('.captured-pw-btn').click();
        assert.equal(q('.captured-pw-panel'), null, `${kind}: no list over the success message`);
        window.breakEscapeConfig = undefined;
    };
    await run('join', { action: 'wrong_key' }, { action: 'joined' });
    await run('signin', { ok: false, reason: 'wrong', message: 'Incorrect', attemptsLeft: 3 }, { ok: true, session: { username: 'sokafor' } });
    await run('plain', { success: false }, { success: true });
});

test('a submitted password is written to no console log', async () => {
    const mg = await ready(build('plain'));
    const real = console.log;
    const lines = [];
    console.log = (...args) => lines.push(JSON.stringify(args));
    try {
        window.breakEscapeConfig = { gameId: 1 };
        window.ApiClient = { unlock: async () => ({ success: false }) };
        mg.correctPassword = 'expected-answer';
        q('#password-field').value = SECRET;
        await mg.submitPassword();
    } finally {
        console.log = real;
        window.breakEscapeConfig = undefined;
    }
    assert.ok(!lines.some(l => l.includes(SECRET)), 'what was typed');
    assert.ok(!lines.some(l => l.includes('expected-answer')), 'what was expected');
    mg.cleanup();
});

test('a lock reopened during its lockout: the button is off until the wait ends', async () => {
    clearPasswordLocks();
    notePasswordAttempts('object:word_cabinet', 3, 3, 1);
    const mg = await ready(build('plain', { params: { lockoutSeconds: 1 } }));
    assert.equal(q('.captured-pw-btn').disabled, true);
    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(q('.captured-pw-btn').disabled, false);
    mg.cleanup();
    clearPasswordLocks();
});

test('sign-in with a phone keyboard up hides the button; it returns when the keyboard goes down', async () => {
    const vv = Object.assign(new window.EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: vv });
    const resize = async (height) => { vv.height = height; vv.dispatchEvent(new window.Event('resize')); await settle(); };
    try {
        const mg = await ready(build('signin'));
        q('.signin-tile').click();
        const host = () => q('.captured-pw-host');
        q('#password-field').focus();
        await resize(window.innerHeight - 350);
        assert.ok(host().classList.contains('keyboard-up'));
        // A tap on Sign in takes the focus first: the row must not come back under the finger
        q('#password-field').blur();
        await settle();
        assert.ok(host().classList.contains('keyboard-up'));
        await resize(window.innerHeight);
        assert.ok(!host().classList.contains('keyboard-up'));
        mg.cleanup();
    } finally {
        delete window.visualViewport;
    }
    const css = readFileSync(join(here, '../../public/break_escape/css/password-minigame.css'), 'utf8');
    assert.match(css, /\.captured-pw-host\.keyboard-up\s*\{\s*display:\s*none;/);
});

test('a row too narrow for the label takes the short one, and the full one back', async () => {
    let fit;
    globalThis.ResizeObserver = class { constructor(cb) { fit = cb; } observe() {} disconnect() {} };
    try {
        const mg = await ready(build('plain'));
        const button = q('.captured-pw-btn');
        const host = q('.captured-pw-host');
        let room = 100;
        Object.defineProperty(host, 'clientWidth', { configurable: true, get: () => room });
        Object.defineProperty(button, 'offsetWidth', { configurable: true, get: () => 220 });
        fit();
        assert.match(button.textContent, /^Captured\s*\(0\)/);
        room = 400;
        fit();
        assert.match(button.textContent, /^Captured passwords\s*\(0\)/);
        mg.cleanup();
    } finally {
        delete globalThis.ResizeObserver;
    }
});

test('sign-in: a lockout turns the button off', async () => {
    const mg = await ready(build('signin'));
    q('.signin-tile').click();
    window.pcSessions.signIn = async () => ({ ok: false, reason: 'locked_out', message: 'Locked' });
    q('#password-field').value = 'typed';
    await mg.submitPassword();
    assert.equal(q('.captured-pw-btn').disabled, true);
    mg.cleanup();
});

test('an accepted screen keeps its button on show, off', async () => {
    for (const [kind, accept] of [['plain', (mg) => mg.passwordCorrect()], ['signin', (mg) => mg.signInAccepted({ username: 'sokafor' })]]) {
        const mg = await ready(build(kind));
        accept(mg);
        assert.equal(q('.captured-pw-btn')?.disabled, true, kind);
        mg.cleanup();
    }
});

/** The list's answer for a sign-in: `fits` are the accounts something held fits; `hold` makes each answer wait. */
function accountApi(fits, { hold = false } = {}) {
    const calls = [];
    globalThis.__api = (path) => {
        const account = new URLSearchParams(path.split('?')[1]).get('account');
        const body = { rows: [{ id: 'a', value: SECRET, source: 'captured', where: 'Captured' }],
            available: path.includes('hints=1') && (account === null || fits.includes(account)) };
        const call = { path, account };
        calls.push(call);
        if (!hold) return Promise.resolve(body);
        return new Promise((r) => { call.answer = () => r(body); });
    };
    return calls;
}
const badge = () => q('.captured-pw-btn').classList.contains('is-available');
const tile = (name) => q(`.signin-tile[data-tile-index="${TILES.findIndex(t => t.username === name)}"]`);

test('sign-in with hints: the badge asks about the chosen account, and again as the choice changes', async () => {
    window.bePasswordHints = true;
    const mg = build('signin');
    const calls = accountApi(['ishaw']);
    await ready(mg);
    assert.equal(calls.at(-1).account, null, 'nothing chosen');
    assert.equal(badge(), true);
    tile('sokafor').click();
    assert.equal(badge(), false, 'hidden while the answer is on its way');
    await settle();
    assert.equal(calls.at(-1).account, 'sokafor');
    assert.equal(badge(), false);
    tile('ishaw').click();
    await settle();
    assert.equal(calls.at(-1).account, 'ishaw');
    assert.equal(badge(), true);
    mg.clearSignInChoice();
    assert.equal(badge(), false);
    await settle();
    assert.equal(calls.at(-1).account, null);
    assert.equal(badge(), true);
    const asks = calls.length;
    mg.renderSignInForm({ quiet: true });
    await settle();
    assert.equal(calls.length, asks, 'an unchanged choice asks nothing');
    mg.cleanup();
    window.bePasswordHints = false;
});

test('sign-in with hints: a late answer for an earlier choice never shows on a later one', async () => {
    window.bePasswordHints = true;
    const mg = build('signin');
    const calls = accountApi(['ishaw'], { hold: true });
    await ready(mg);
    tile('ishaw').click();
    await settle();
    tile('sokafor').click();
    await settle();
    const [, ishaw, sokafor] = calls;
    sokafor.answer();
    await settle();
    ishaw.answer();
    await settle();
    assert.equal(badge(), false);
    // Asked with hints on, landing with them off, after the choice moved on
    tile('ishaw').click();
    await settle();
    const change = () => window.dispatchEvent(new window.CustomEvent('be:display-settings-changed'));
    window.bePasswordHints = false;
    change();
    tile('sokafor').click();
    calls.at(-1).answer();
    await settle();
    window.bePasswordHints = true;
    change();
    assert.equal(badge(), false, 'the other account\'s answer is not shown');
    await settle();
    assert.equal(calls.at(-1).account, 'sokafor');
    mg.cleanup();
    window.bePasswordHints = false;
});

test('sign-in with hints off: changing the account makes no request', async () => {
    window.bePasswordHints = false;
    const mg = build('signin');
    const calls = accountApi(['ishaw']);
    await ready(mg);
    tile('sokafor').click();
    tile('ishaw').click();
    mg.clearSignInChoice();
    await settle();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].account, null);
    mg.cleanup();
});

test('a real end destroys the button; a failed lock disables it', async () => {
    const mg = await ready(build('plain', { rows: [{ id: 'r1', value: 'v1', source: 'found', where: 'x' }] }));
    mg.passwordFailed();
    assert.equal(q('.captured-pw-btn').disabled, true);
    mg._ending = true;
    mg.cleanup();
    assert.equal(q('.captured-pw-btn'), null);
    assert.equal(mg.captured, null);
});
