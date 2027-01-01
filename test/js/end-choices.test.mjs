// Play again / Next mission after a case's credits (ui/end-choices.js, scenario endChoices): what the server
// offers is shown and nothing else, the optional lines, saving before leaving, one press makes one game, the
// existing reset (new case) and new_session routes, same-origin links only. Real sources in jsdom.
// Run with: node test/js/end-choices.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'end-choices-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['ui/end-choices.js', 'ui/session-restart-confirm.js', 'systems/npc-chase-leash.js',
    'ui/case-outcome.js', 'ui/success-screen.js', 'utils/display-dashes.js', 'utils/desktop-app.js', 'utils/global-condition.js',
    'utils/parse-literal.js', 'utils/scroll-cue.js', 'utils/npc-headshot.js', 'music/conclude-mission.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const S = await imp('ui/success-screen.js');
const C = await imp('ui/case-outcome.js');
const E = await imp('ui/end-choices.js');

const up = async () => ({ ok: true, status: 200, json: async () => ({}) });
const down = async () => { throw new TypeError('Failed to fetch'); };
const NEXT = { title: 'Low Season', url: '/break_escape/missions/7' };
const sync = { schedule: (fn) => fn(), retryMs: 0, endChoices: { retryMs: 0 } };
const flush = () => new Promise((r) => setTimeout(r, 5));
// ApiClient.get by path: each path has its own list of answers
const api = (byPath) => {
    const calls = [];
    return { calls, get: async (url) => {
        calls.push(url);
        const list = byPath[url] || [new Error('no route')];
        const n = calls.filter((c) => c === url).length - 1;
        const a = list[Math.min(n, list.length - 1)];
        if (a instanceof Error) throw a;
        return a;
    } };
};
const screen = () => document.getElementById(S.SUCCESS_SCREEN_ID);
const labels = () => [...screen().querySelectorAll('button')].map((b) => b.textContent);
const btn = (cls) => screen().querySelector(`.${cls}`);

test.beforeEach(() => {
    S._resetSuccessScreen();
    E._reset();
    document.body.innerHTML = '';
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
    window.breakEscapeConfig = { apiBasePath: '/break_escape/games/1', csrfToken: 't' };
    delete window.deductionRuntime;   // not a topic-clue case: no list
    window.gameScenario = { endChoices: { showLines: false } };
    delete window.ApiClient;
    delete window.__concludeRetry;
    window.stateSync = { syncs: 0, sync: async () => { window.stateSync.syncs++; }, stop() {}, start() {} };
});

async function openWith(answer, deps = {}) {
    window.ApiClient = api({ '/end_choices': [answer] });
    let left = 0;
    await C.leaveAfterCredits({ leave: () => { left++; }, deps: { ...sync, ...deps } });
    return left;
}

test('wanted() follows the bootstrap setting', () => {
    assert.equal(E.wanted(), true);
    window.gameScenario = {};
    assert.equal(E.wanted(), false);
});

test('fetchChoices: one retry; only what the server offers; nothing offered is null', async () => {
    window.ApiClient = api({ '/end_choices': [{ available: false }, { available: true, playAgain: 'reset', next: NEXT }] });
    assert.deepEqual(await E.fetchChoices({ retryMs: 0 }), { playAgain: 'reset', next: NEXT });
    assert.equal(window.ApiClient.calls.length, 2);
    window.ApiClient = api({ '/end_choices': [{ available: true, playAgain: 'bogus', next: { title: '' } }] });
    assert.equal(await E.fetchChoices({ retryMs: 0 }), null);
    window.ApiClient = api({ '/end_choices': [new Error('down')] });
    assert.deepEqual(await E.fetchChoices({ retryMs: 0 }), { failed: true });
});

test('after the credits, no list: "Case closed" with Play again, Next mission and the way out; no lines by default', async () => {
    const left = await openWith({ available: true, playAgain: 'reset', next: NEXT });
    assert.equal(left, 0);
    assert.equal(screen().querySelector('h1').textContent, E.CLOSED_HEADING);
    assert.deepEqual(labels(), ['Play again', 'Next mission: Low Season', 'Return to missions']);
    assert.equal(screen().querySelector('.end-choices-lines'), null);
    assert.deepEqual(window.ApiClient.calls, ['/end_choices'], 'no list asked for outside a topic-clue case');
    for (const b of screen().querySelectorAll('.end-choices-btn')) assert.match(b.style.border, /2px solid/);
});

test('showLines: the two lines; the second only with both buttons', async () => {
    window.gameScenario = { endChoices: { showLines: true } };
    await openWith({ available: true, playAgain: 'reset', next: NEXT });
    assert.equal(screen().querySelector('.end-choices-lines').textContent, E.PLAY_AGAIN_LINE + E.NEXT_LINE);
    S._resetSuccessScreen(); document.body.innerHTML = ''; E._reset();
    await openWith({ available: true, playAgain: 'new_session' });
    assert.equal(screen().querySelector('.end-choices-lines').textContent, E.PLAY_AGAIN_LINE);
    assert.deepEqual(labels(), ['Play again', 'Return to missions'], 'the last mission: Play again only');
});

test('nothing offered and no list: leave at once, as before', async () => {
    const left = await openWith({ available: false });
    assert.equal(left, 1);
    assert.equal(screen(), null);
});

test('with the list too: "How you did" and the choices on one screen', async () => {
    window.deductionRuntime = { case: { heard: [] } };
    window.gameScenario = { endChoices: {}, social: { people: [{ id: 'a', name: 'Ada' }] } };
    window.ApiClient = api({ '/end_choices': [{ available: true, next: NEXT }],
        '/case_outcome': [{ available: true, score: 50, rows: [{ id: 'a', inOrder: true, mark: 'right', reason: 'Stopped.' }] }] });
    await C.leaveAfterCredits({ leave: () => {}, deps: sync });
    assert.equal(screen().querySelector('h1').textContent, 'How you did');
    assert.ok(screen().querySelector('.case-outcome'));
    assert.deepEqual(labels(), ['Next mission: Low Season', 'Return to missions']);
});

test('Next mission: saves first, then goes; a second press does nothing', async () => {
    const went = [];
    window.ApiClient = api({ '/end_choices': [{ available: true, next: NEXT }] });
    const choices = await E.fetchChoices({ retryMs: 0 });
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, choices, { fetchFn: up, navigate: (u) => went.push(u) }));
    btn('end-choices-next').click();
    btn('end-choices-next').click();
    await flush();
    assert.deepEqual(went, ['https://game.example/break_escape/missions/7']);
    assert.equal(window.stateSync.syncs, 1);
    assert.ok([...screen().querySelectorAll('.end-choices-btn')].every((b) => b.disabled), 'the choices stay off while leaving');
});

test('a conclusion not yet recorded is sent first; still not recorded: stay, say so, buttons back on', async () => {
    const went = [];
    let attempts = 0;
    let done = false;
    window.__concludeRetry = { pending: () => !done, attempt: async () => { attempts++; } };
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { next: NEXT }, { fetchFn: up, navigate: (u) => went.push(u) }));
    btn('end-choices-next').click();
    await flush();
    assert.equal(attempts, 1);
    assert.deepEqual(went, []);
    assert.equal(screen().querySelector('.end-choices-status').textContent, E.NOT_SAVED);
    assert.equal(btn('end-choices-next').disabled, false);
    window.__concludeRetry.attempt = async () => { attempts++; done = true; };
    btn('end-choices-next').click();
    await flush();
    assert.deepEqual(went, ['https://game.example/break_escape/missions/7']);
});

test('Play again (reset): one POST /reset with newCase, then a reload; two presses, one game', async () => {
    const posts = [];
    let reloads = 0;
    const fetchFn = async (url, req) => { posts.push([url, JSON.parse(req.body || '{}')]); return { json: async () => ({ success: true }) }; };
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { playAgain: 'reset' }, { fetchFn, reload: () => { reloads++; } }));
    btn('end-choices-play-again').click();
    btn('end-choices-play-again').click();
    await flush();
    assert.equal(posts.length, 1);
    assert.equal(posts[0][0], '/break_escape/games/1/reset');
    assert.equal(posts[0][1].newCase, true);
    assert.equal(reloads, 1);
});

test('Play again (reset) refused: the message, the buttons back on, saving resumed', async () => {
    let started = 0;
    window.stateSync.start = () => { started++; };
    const fetchFn = async () => ({ json: async () => ({ success: false, error: 'no' }) });
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { playAgain: 'reset' }, { fetchFn, reload: () => assert.fail('no reload') }));
    btn('end-choices-play-again').click();
    await flush();
    assert.equal(screen().querySelector('.end-choices-status').textContent, E.FAILED);
    assert.equal(btn('end-choices-play-again').disabled, false);
    assert.equal(started, 1);
    assert.equal(window.__beRestarting, false);
});

test('Play again (new_session): POST, then its redirect; a redirect to another site is refused', async () => {
    for (const [redirect, want] of [['/break_escape/games/2', ['https://game.example/break_escape/games/2']], ['https://evil.example/x', []]]) {
        S._resetSuccessScreen(); document.body.innerHTML = ''; E._reset();
        const went = [];
        const posts = [];
        const fetchFn = async (url) => { posts.push(url); return { ok: true, json: async () => ({ success: true, redirect_url: redirect }) }; };
        S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { playAgain: 'new_session' }, { fetchFn, navigate: (u) => went.push(u) }));
        btn('end-choices-play-again').click();
        await flush();
        assert.deepEqual(posts, ['/break_escape/games/1/new_session']);
        assert.deepEqual(went, want);
    }
});

test('a next-mission link to another site is never followed', async () => {
    const went = [];
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { next: { title: 'X', url: 'https://evil.example/m' } }, { navigate: (u) => went.push(u) }));
    btn('end-choices-next').click();
    await flush();
    assert.deepEqual(went, []);
    assert.equal(screen().querySelector('.end-choices-status').textContent, E.FAILED);
});

test('the title is text, never markup', async () => {
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { next: { title: '<img src=x onerror=1>', url: '/m' } }));
    assert.equal(screen().querySelector('img'), null);
    assert.equal(btn('end-choices-next').textContent, 'Next mission: <img src=x onerror=1>');
});

const hang = () => new Promise(() => {});
const statusText = () => screen().querySelector('.end-choices-status').textContent;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('a request that never answers is given up: message, buttons back, Return on throughout', async () => {
    for (const data of [{ playAgain: 'reset' }, { playAgain: 'new_session' }]) {
        S._resetSuccessScreen(); document.body.innerHTML = ''; E._reset();
        const signals = [];
        const fetchFn = (url, req) => { signals.push(req.signal); return hang(); };
        S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, data, { fetchFn, timeoutMs: 20, reload: () => assert.fail('no reload') }));
        btn('end-choices-play-again').click();
        await flush();
        assert.equal(btn('end-choices-play-again').disabled, true);
        assert.equal(screen().querySelector('button:last-of-type').disabled, false, 'the way out stays on');
        await wait(60);
        assert.equal(statusText(), data.playAgain === 'reset' ? E.MAY_BE_STARTING : E.FAILED);
        assert.equal(btn('end-choices-play-again').disabled, false);
        assert.equal(signals[0].aborted, true);
    }
});

test('a save or a list that never answers does not hold the screen', async () => {
    window.stateSync.sync = hang;
    assert.equal(await E.saveBeforeLeaving(window, 10), true);
    window.ApiClient = { get: hang };
    assert.deepEqual(await E.fetchChoices({ retryMs: 0, timeoutMs: 10 }), { failed: true });
});

test('offline ending: the queued conclusion is sent before the choices are asked for', async () => {
    let done = false;
    window.__concludeRetry = { pending: () => !done, attempt: async () => { done = true; } };
    window.ApiClient = { get: async () => (done ? { available: true, next: NEXT } : { available: false }) };
    await C.leaveAfterCredits({ leave: () => assert.fail('stays'), deps: sync });
    assert.deepEqual(labels(), ['Next mission: Low Season', 'Return to missions']);
});

test('still not recorded: the screen says so, with Try again and the way out; Try again brings the choices', async () => {
    let online = false;
    let done = false;
    window.__concludeRetry = { pending: () => !done, attempt: async () => { if (online) done = true; } };
    window.ApiClient = { get: async () => (done ? { available: true, next: NEXT } : { available: false }) };
    await C.leaveAfterCredits({ leave: () => assert.fail('stays'), deps: sync });
    assert.deepEqual(labels(), ['Try again', 'Return to missions']);
    assert.equal(statusText(), E.NOT_SAVED);
    btn('end-choices-retry').click();
    await flush();
    assert.equal(statusText(), E.NOT_SAVED);
    assert.equal(btn('end-choices-retry').disabled, false);
    online = true;
    btn('end-choices-retry').click();
    await flush();
    assert.deepEqual(labels(), ['Next mission: Low Season', 'Return to missions']);
});

test('focus starts on the first choice, not on the way out', async () => {
    await openWith({ available: true, playAgain: 'reset', next: NEXT });
    assert.equal(document.activeElement, btn('end-choices-play-again'));
});

test('showLines with no Next mission button: no "Or go on" line', async () => {
    window.gameScenario = { endChoices: { showLines: true } };
    await openWith({ available: true, playAgain: 'reset' });
    assert.equal(screen().textContent.includes(E.NEXT_LINE), false);
});

test('Next mission with no connection, or no answer: stay, say so, and a retry goes', async () => {
    for (const bad of [down, hang, async () => ({ ok: false, status: 502, json: async () => ({}) })]) {
        S._resetSuccessScreen(); document.body.innerHTML = ''; E._reset();
        const went = [];
        let answer = bad;
        let t = 0;
        S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { next: NEXT }, { now: () => t, fetchFn: (u, r) => answer(u, r), timeoutMs: 20, navigate: (u) => went.push(u) }));
        btn('end-choices-next').click();
        await wait(60);
        assert.deepEqual(went, []);
        assert.equal(statusText(), E.CANT_REACH);
        assert.equal(document.activeElement, btn('end-choices-next'));
        answer = up;
        t = 3000;
        btn('end-choices-next').click();
        await flush();
        assert.equal(went.length, 1);
    }
});

test('Return to missions with no connection: stay and say so; then it leaves', async () => {
    const went = [];
    let answer = down;
    let t = 0;
    S.showOutcomeScreen('x', (overlay, row) => {
        // the screen's own handler navigates through returnToMissions; watch it from the button
        row.querySelector('#success-screen-return').addEventListener('click', () => went.push('left'));
        E.place(overlay, row, { next: NEXT }, { now: () => t, fetchFn: (u, r) => answer(u, r) });
    });
    const ret = document.getElementById('success-screen-return');
    ret.click();
    await flush();
    assert.deepEqual(went, []);
    assert.equal(statusText(), E.CANT_REACH);
    answer = up;
    t = 3000;
    ret.click();
    await flush();
    assert.deepEqual(went, ['left']);
});

test('a slow server does not hold the player: a press 3 s after the message goes through, Next mission and Return', async () => {
    const went = [];
    let t = 0;
    S.showOutcomeScreen('x', (overlay, row) => {
        row.querySelector('#success-screen-return').addEventListener('click', () => went.push('return'));
        E.place(overlay, row, { next: NEXT }, { now: () => t, fetchFn: hang, timeoutMs: 20, navigate: () => went.push('next') });
    });
    assert.match(E.CANT_REACH, /Press again to go anyway/);
    for (const el of [btn('end-choices-next'), document.getElementById('success-screen-return')]) {
        t += 3000;
        el.click();
        await wait(60);
        t += 3000;
        el.click();
        await wait(60);
    }
    assert.deepEqual(went, ['next', 'return']);
});

test('choices that cannot load: the screen still shows, with Return to missions', async () => {
    window.ApiClient = api({ '/end_choices': [new Error('down')] });
    await C.leaveAfterCredits({ leave: () => assert.fail('stays'), deps: sync });
    assert.deepEqual(labels(), ['Return to missions']);
});

test('a frame on the chosen button, Tab stays on the screen, focus returns after a failed Play again', async () => {
    const fetchFn = async () => ({ json: async () => ({ success: false }) });
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { playAgain: 'reset', next: NEXT }, { fetchFn }));
    const again = btn('end-choices-play-again');
    assert.match(again.style.outline, /2px solid/);
    const tab = (shiftKey) => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true }));
    tab(true);
    assert.equal(document.activeElement.id, 'success-screen-return');
    assert.match(document.activeElement.style.outline, /2px solid/);
    tab(false);
    assert.equal(document.activeElement, again);
    again.blur();
    again.click();
    await flush();
    assert.equal(document.activeElement, again);
});

test('a standalone reset with no answer in time says the new game may still be starting', async () => {
    S.showOutcomeScreen('x', (overlay, row) => E.place(overlay, row, { playAgain: 'reset' }, { fetchFn: hang, timeoutMs: 20 }));
    btn('end-choices-play-again').click();
    await wait(60);
    assert.equal(statusText(), E.MAY_BE_STARTING);
});

const online = (value) => Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
// Both ways off the page, with a settable clock
function departures(fetchFn) {
    const s = { t: 0, went: [], checks: 0 };
    S.showOutcomeScreen('x', (overlay, row) => {
        row.querySelector('#success-screen-return').addEventListener('click', () => s.went.push('return'));
        E.place(overlay, row, { next: NEXT }, { now: () => s.t, fetchFn: (u, r) => { s.checks++; return fetchFn(u, r); }, navigate: () => s.went.push('next') });
    });
    s.els = [btn('end-choices-next'), document.getElementById('success-screen-return')];
    return s;
}
const fresh = () => { S._resetSuccessScreen(); document.body.innerHTML = ''; E._reset(); };

test('offline: five presses never leave, each says so and the button stays usable', async (ctx) => {
    ctx.after(() => online(true));
    online(false);
    for (const i of [0, 1]) {
        fresh();
        const s = departures(down);
        for (let n = 0; n < 5; n++) {
            s.els[i].click();
            await flush();
            assert.equal(statusText(), E.OFFLINE);
            assert.equal(s.els[i].disabled, false);
            s.t += 3000;
        }
        assert.equal(s.checks, 5);
        assert.deepEqual(s.went, []);
    }
});

test('a 150 ms double click: one departure online, none offline', async (ctx) => {
    ctx.after(() => online(true));
    for (const [isOnline, fetchFn, departs] of [[true, up, 1], [false, down, 0], [true, down, 0]]) {
        for (const i of [0, 1]) {
            fresh();
            online(isOnline);
            const s = departures(fetchFn);
            s.els[i].click();
            await flush();
            s.t = 150;
            s.els[i].click();
            await flush();
            assert.equal(s.checks, 1);
            assert.equal(s.went.length, departs);
        }
    }
});

test('a press while a check is still running starts nothing, however late', async () => {
    const s = departures(hang);
    s.els[1].click();
    s.t = 5000;
    s.els[1].click();
    s.els[0].click();
    await flush();
    assert.equal(s.checks, 1);
});

test('check failing while online: a press after 3 s goes through, one before does not', async () => {
    for (const i of [0, 1]) {
        fresh();
        const s = departures(down);
        s.els[i].click();
        await flush();
        assert.equal(statusText(), E.CANT_REACH);
        s.t = 2999;
        s.els[i].click();
        await flush();
        assert.deepEqual(s.went, []);
        s.t = 3000;
        s.els[i].click();
        await flush();
        assert.equal(s.checks, 2, 'checked again');
        assert.equal(s.went.length, 1);
    }
});
