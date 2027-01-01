// The simple success screen, conclusionScreen type "success" (ui/success-screen.js), for short
// training episodes such as the awareness shells. Story missions keep the credits
// (bond_visualiser) and the old end_screen is unchanged; see README_scenario_design.md,
// "The ending convention". Covers: the objectives manager's dispatch for each type, waiting
// while a minigame is open, title/body/buttons, Close and Esc giving the game back, once per
// page load, and Return to missions in standalone and Hacktivity mode.
// Real sources run in jsdom. Run with: bundle exec node --test test/js/success-screen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'success-screen-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/success-screen.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js', 'systems/objectives-manager.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
window.gameState = { globalVariables: {} };

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const S = await imp('ui/success-screen.js');
const { ObjectivesManager } = await imp('systems/objectives-manager.js');

// A synchronous scheduler: each scheduled tick runs at once, so the idle poll is deterministic.
function syncDeps(extra = {}) {
    return { idleMs: 1000, pollMs: 250, schedule: (fn) => fn(), ...extra };
}
// A manual scheduler: ticks queue up and run when the test says so.
function manualDeps(extra = {}) {
    const q = [];
    return { q, run: () => { const fns = q.splice(0); fns.forEach((f) => f()); },
        deps: { idleMs: 1000, pollMs: 250, schedule: (fn) => { q.push(fn); }, ...extra } };
}
const overlay = () => document.getElementById(S.SUCCESS_SCREEN_ID);
const key = (k) => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true }));

test.beforeEach(() => {
    S._resetSuccessScreen();
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
    window.breakEscapeConfig = {};
});

test('handleMissionConcluded: success calls showSuccessScreen; the other types are unchanged', () => {
    const calls = [];
    const saved = { s: window.showSuccessScreen, e: window.showEndScreen, b: window.BondVisualiser };
    window.showSuccessScreen = (o) => calls.push(['success', o]);
    window.showEndScreen = (o) => calls.push(['end_screen', o]);
    window.BondVisualiser = { open: (o) => calls.push(['bond_visualiser', o]) };
    try {
        const om = new ObjectivesManager({ on() {}, emit() {} });
        const success = { type: 'success', title: 'Inbox sorted', body: 'Done.' };
        om.handleMissionConcluded({ aimId: 'a', conclusionScreen: success });
        // One manager stands in for several pages here: a real page handles one conclusion (R1 m2).
        om._conclusionHandled = false;
        om.handleMissionConcluded({ aimId: 'b', conclusionScreen: { type: 'bond_visualiser' } });
        om._conclusionHandled = false;
        om.handleMissionConcluded({ aimId: 'c', conclusionScreen: { type: 'end_screen', title: 'X' } });
        om._conclusionHandled = false;
        om.handleMissionConcluded({ aimId: 'd' });
        assert.deepEqual(calls.map((c) => c[0]), ['success', 'bond_visualiser', 'end_screen']);
        assert.equal(calls[0][1], success);
        assert.deepEqual(calls[1][1], { missionOver: true });
    } finally {
        window.showSuccessScreen = saved.s; window.showEndScreen = saved.e; window.BondVisualiser = saved.b;
    }
});

test('the module puts showSuccessScreen on window', () => {
    assert.equal(typeof window.showSuccessScreen, 'function');
});

test('shows the title, the body as plain text, Return to missions and Close', () => {
    assert.equal(S.showSuccessScreen({ title: 'Inbox sorted', body: 'All <b>five</b> -- done.' }, syncDeps()), true);
    const el = overlay();
    assert.ok(el, 'overlay is open');
    assert.equal(document.getElementById('success-screen-title').textContent, 'Inbox sorted');
    const body = el.querySelector('.success-screen-body');
    assert.equal(body.textContent, 'All <b>five</b> – done.');
    assert.ok(body.querySelector('b') === null, 'body is not parsed as HTML');
    assert.equal(document.getElementById('success-screen-return').textContent, 'Return to missions');
    assert.equal(document.getElementById('success-screen-close').textContent, 'Close');
});

test('defaults: a title with no body, and buttonText renames Return', () => {
    S.showSuccessScreen({}, syncDeps());
    assert.equal(document.getElementById('success-screen-title').textContent, S.DEFAULT_TITLE);
    assert.ok(overlay().querySelector('.success-screen-body') === null);
    S._resetSuccessScreen();
    S.showSuccessScreen({ buttonText: 'Back to the course' }, syncDeps());
    assert.equal(document.getElementById('success-screen-return').textContent, 'Back to the course');
});

test('00-2: a Cyber Aware episode says Return to episodes; other missions and an explicit buttonText are unchanged', () => {
    window.breakEscapeConfig = { missionTitleStyle: 'ca' };
    S.showSuccessScreen({}, syncDeps());
    assert.equal(document.getElementById('success-screen-return').textContent, 'Return to episodes');
    S._resetSuccessScreen();
    S.showSuccessScreen({ buttonText: 'Back to the course' }, syncDeps());
    assert.equal(document.getElementById('success-screen-return').textContent, 'Back to the course');
    S._resetSuccessScreen();
    window.breakEscapeConfig = {};
    S.showSuccessScreen({}, syncDeps());
    assert.equal(document.getElementById('success-screen-return').textContent, 'Return to missions');
});

test('waits while a minigame is open, then opens after a second idle', () => {
    window.MinigameFramework.currentMinigame = { id: 'episode-runner' };
    const m = manualDeps();
    S.showSuccessScreen({ title: 'Done' }, m.deps);
    for (let i = 0; i < 10; i++) m.run();
    assert.equal(overlay(), null, 'not over the open minigame');
    window.MinigameFramework.currentMinigame = null;
    m.run(); m.run(); m.run();
    assert.equal(overlay(), null, 'not before a full second idle');
    // a child closing and the parent reopening resets the count
    window.MinigameFramework.currentMinigame = { id: 'episode-runner' };
    m.run();
    window.MinigameFramework.currentMinigame = null;
    for (let i = 0; i < 3; i++) m.run();
    assert.equal(overlay(), null);
    m.run();
    assert.ok(overlay(), 'opens once idle for 1000 ms');
});

test('Close gives the game back: overlay gone, movement restored', () => {
    S.showSuccessScreen({ title: 'Done' }, syncDeps());
    assert.equal(window.player.disableMovement, true, 'no walking behind the screen');
    document.getElementById('success-screen-close').click();
    assert.equal(overlay(), null);
    assert.equal(window.player.disableMovement, false);
});

test('closing the screen resumes the objectives retry clock once; a close with no screen open does not', () => {
    let resumed = 0;
    window.objectivesManager = { resumeRetryClock: () => { resumed += 1; } };
    try {
        S.showSuccessScreen({ title: 'Done' }, syncDeps());
        assert.ok(overlay(), 'open');
        assert.equal(resumed, 0, 'not while it is up');
        S.closeSuccessScreen();
        assert.equal(overlay(), null);
        assert.equal(resumed, 1, 'one resume when the player gets the game back');
        S.closeSuccessScreen();
        assert.equal(resumed, 1, 'closing again with nothing open does not resume');
    } finally {
        delete window.objectivesManager;
    }
});

test('Close keeps movement disabled when it already was', () => {
    window.player.disableMovement = true;
    S.showSuccessScreen({ title: 'Done' }, syncDeps());
    S.closeSuccessScreen();
    assert.equal(window.player.disableMovement, true);
});

test('Esc closes it, and keys do not reach the game while it is up', () => {
    let reached = 0;
    const gameKeys = () => { reached++; };
    window.addEventListener('keydown', gameKeys);
    try {
        S.showSuccessScreen({ title: 'Done' }, syncDeps());
        key('e');
        assert.equal(reached, 0, 'a game key is swallowed');
        key('Escape');
        assert.equal(overlay(), null);
        key('e');
        assert.equal(reached, 1, 'keys reach the game again after closing');
    } finally {
        window.removeEventListener('keydown', gameKeys);
    }
});

test('shown once per page load: a later conclusion does not bring it back', () => {
    assert.equal(S.showSuccessScreen({ title: 'Done' }, syncDeps()), true);
    S.closeSuccessScreen();
    assert.equal(S.showSuccessScreen({ title: 'Done' }, syncDeps()), false);
    assert.equal(overlay(), null);
});

test('a second call while waiting does not queue a second screen', () => {
    window.MinigameFramework.currentMinigame = { id: 'x' };
    const m = manualDeps();
    assert.equal(S.showSuccessScreen({ title: 'A' }, m.deps), true);
    assert.equal(S.showSuccessScreen({ title: 'B' }, m.deps), false);
    window.MinigameFramework.currentMinigame = null;
    for (let i = 0; i < 6; i++) m.run();
    assert.equal(document.querySelectorAll('#' + S.SUCCESS_SCREEN_ID).length, 1);
    assert.equal(document.getElementById('success-screen-title').textContent, 'A');
});

test('Return to missions, standalone: goes to /break_escape/missions', () => {
    const went = [];
    S.showSuccessScreen({ title: 'Done' }, syncDeps({ navigate: (u) => went.push(u), closeTab: () => went.push('close') }));
    document.getElementById('success-screen-return').click();
    assert.deepEqual(went, ['/break_escape/missions']);
});

test('Return to missions, desktop app: goes to / and never closes the window', () => {
    const ua = Object.getOwnPropertyDescriptor(window.navigator, 'userAgent');
    Object.defineProperty(window.navigator, 'userAgent', { value: 'Mozilla/5.0 HacktivityApp/0.1.0 (game=licence-to-hack; edition=demo)', configurable: true });
    try {
        window.breakEscapeConfig = { hacktivityMode: true };
        const went = [];
        S.showSuccessScreen({ title: 'Done' }, syncDeps({ navigate: (u) => went.push(u), closeTab: () => went.push('close') }));
        document.getElementById('success-screen-return').click();
        assert.deepEqual(went, ['/']);
    } finally {
        if (ua) Object.defineProperty(window.navigator, 'userAgent', ua); else delete window.navigator.userAgent;
    }
});

test('Return to missions, Play app: goes to /app/<key> and never closes the window', () => {
    const marker = JSON.stringify({ appWindow: 'play-app', store: 'play', gameKey: 'licence-to-hack' });
    // the test page has an opaque origin, so give it a storage stand-in
    Object.defineProperty(window, 'sessionStorage', { value: { getItem: () => marker }, configurable: true });
    try {
        window.breakEscapeConfig = { hacktivityMode: true };
        const went = [];
        S.showSuccessScreen({ title: 'Done' }, syncDeps({ navigate: (u) => went.push(u), closeTab: () => went.push('close') }));
        document.getElementById('success-screen-return').click();
        assert.deepEqual(went, ['/app/licence-to-hack']);
    } finally {
        delete window.sessionStorage;
    }
});

test('Return to missions, Hacktivity: closes the tab, and falls back to the missions page if it stays open', () => {
    window.breakEscapeConfig = { hacktivityMode: true };
    const went = [];
    S.showSuccessScreen({ title: 'Done' }, syncDeps({ navigate: (u) => went.push(u), closeTab: () => went.push('close') }));
    document.getElementById('success-screen-return').click();
    // jsdom's window.closed stays false, as a tab the player opened by hand would
    assert.deepEqual(went, ['close', '/break_escape/missions']);
});

test('game shell: the host names the return page and its label; the tab stays open', () => {
    window.breakEscapeConfig = { hacktivityMode: true, shellReturnUrl: '/events/7/play/operations/3/debrief', shellReturnLabel: 'Debrief' };
    const went = [];
    S.showSuccessScreen({ title: 'Done', buttonText: 'Return to missions' }, syncDeps({ navigate: (u) => went.push(u), closeTab: () => went.push('close') }));
    const ret = document.getElementById('success-screen-return');
    assert.equal(ret.textContent, 'Debrief');
    ret.click();
    assert.deepEqual(went, ['https://game.example/events/7/play/operations/3/debrief'], 'the parsed href');
});

test('game shell: a refused return link gets no "Debrief" label and is not followed', () => {
    for (const bad of ['javascript:window.__pwned=1', 'https://evil.example/debrief', 'https://u:p@game.example/debrief', '//evil.example/x']) {
        S._resetSuccessScreen();
        window.breakEscapeConfig = { shellReturnUrl: bad, shellReturnLabel: 'Debrief' };
        const went = [];
        S.showSuccessScreen({ title: 'Done', buttonText: 'Return to missions' }, syncDeps({ navigate: (u) => went.push(u), closeTab: () => went.push('close') }));
        const ret = document.getElementById('success-screen-return');
        assert.equal(ret.textContent, 'Return to missions', `no shell label for ${bad}`);
        ret.click();
        // No shell: the player leaves the usual way (the missions page)
        assert.deepEqual(went, ['/break_escape/missions'], `not followed: ${bad}`);
    }
    assert.equal(window.__pwned, undefined);
});

test('a held Enter or Space presses nothing on the end screen or EXIT MISSION until released', () => {
    S.showSuccessScreen({}, syncDeps());
    const exit = document.body.appendChild(document.createElement('button'));
    exit.className = 'bv-exit-btn';
    const ret = document.getElementById('success-screen-return');
    const stopped = (el, type, k, repeat = false) => {
        const e = new window.KeyboardEvent(type, { key: k, repeat, bubbles: true, cancelable: true });
        el.dispatchEvent(e);
        return e.defaultPrevented;
    };
    for (const k of ['Enter', ' ']) {
        assert.equal(stopped(exit, 'keydown', k), false);        // the press itself
        assert.equal(stopped(exit, 'keydown', k, true), true);
        assert.equal(stopped(ret, 'keydown', k, true), true);    // still held when the screen arrives
        assert.equal(stopped(ret, 'keyup', k), true);            // Space clicks on release: not this one
        assert.equal(stopped(ret, 'keydown', k), false);         // released, pressed again: works
        assert.equal(stopped(ret, 'keyup', k), false);
    }
    exit.remove();
});
