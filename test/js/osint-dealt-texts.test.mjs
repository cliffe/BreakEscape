// The OSINT browser's postTexts fetch (clue rules): a post marked `dealtText` ships empty and GET /osint_texts fills it
// for the launcher (a workstation, or the osint app on the player's laptop, laptop_app_<id>). The post reads properly
// once filled; a failed fetch shows a short line and the next open asks again; an empty post is never selectable,
// claimed (claimOnOpen) or Noted before its text is on screen; a page with no dealt posts makes no request.
// Same harness as social-gap-osint-browser.test.mjs (real files in jsdom).
// Run with: bin/test-js test/js/osint-dealt-texts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const fixture = JSON.parse(readFileSync(join(here, 'fixtures/social/osint-browser-social.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

// The real files, copied with their relative layout into an ESM folder
const dir = mkdtempSync(join(tmpdir(), 'osint-dealt-texts-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const files = readdirSync(join(js, 'minigames/osint-browser')).filter((f) => f.endsWith('.js')).map((f) => `minigames/osint-browser/${f}`);
for (const rel of [...files, 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js', 'systems/social-intel.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
const ended = [];
const started = [];
let syncs = 0;
const notes = [];
window.stateSync = { sync: () => { syncs++; } };
window.addNote = (title, text) => { notes.push({ title, text }); };
window.eventDispatcher = { emit() {} };
window.MinigameFramework = {
    currentMinigame: null,
    endMinigame(success, result) { ended.push({ success, result }); },
    startMinigame(type, c, params) { started.push({ type, params }); return { type, params }; }
};

const { OsintBrowserMinigame } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));

OsintBrowserMinigame.DEALT_REASK_MS = 0;
const { DEALT_LOADING, DEALT_FAILED, DEALT_NONE } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));
const model = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-model.js')));

const DEALT = 'I am sending Mel the Q3 balance sheet on Friday, as always.';
const FACT = 'pierce_expects_balance_sheet';

// The team notes page with its first note turned into a dealt post (text stripped, as the bootstrap ships it)
function setGlobals({ dealt = true, claimOnOpen = false, showIf = null } = {}) {
    const social = clone(fixture);
    if (dealt) {
        const page = social.osint.sites[0].pages.find((p) => p.id === 'notes');
        page.blocks[0] = { id: 'note_q3', kind: 'p', text: '', dealtText: true, fact: FACT,
            ...(claimOnOpen ? { claimOnOpen: true } : {}), ...(showIf ? { showIf } : {}) };
    }
    window.gameState = { globalVariables: { [model.STATE_KEY]: { visited: ['company', 'company.notes'], at: 'company.notes' } } };
    window.gameScenario = { social };
}

// A controllable GET: each call is recorded and answered by the test
const asks = [];
window.ApiClient = {
    get(path) {
        let resolve; let reject;
        const p = new Promise((res, rej) => { resolve = res; reject = rej; });
        asks.push({ path, resolve, reject });
        return p;
    }
};

let current = null;
function open(params = { launcherId: 'laptop_app_my_osint' }) {
    current?.cleanup();
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new OsintBrowserMinigame(container, params);
    scene._sceneType = 'osint-browser';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}

const text = (s) => s.container.textContent.replace(/\s+/g, ' ');
const block = (s, id) => s.container.querySelector(`.ob-block[data-id="${id}"]`);
const settle = () => new Promise((r) => setTimeout(r, 0));
const retryBtn = (s) => s.container.querySelector('.ob-dealt-retry');
const factLine = () => fixture.intelFacts[FACT].text;
const held = () => window.gameState.globalVariables[`intel_${FACT}`] === true
    || Object.keys(window.gameState.globalVariables).some((k) => k.endsWith(FACT) && window.gameState.globalVariables[k] === true);

test('a page with no dealt posts makes no request and reads as before', async () => {
    asks.length = 0;
    setGlobals({ dealt: false });
    const s = open();
    await settle();
    assert.equal(asks.length, 0);
    assert.ok(text(s).includes("Jed: I'll send Mel the Q3 balance sheet on Friday."));
    assert.ok(!text(s).includes(DEALT_LOADING));
});

test('the dealt post waits with a loading line, then reads properly once filled', async () => {
    asks.length = 0;
    setGlobals();
    const s = open();
    assert.equal(asks.length, 1);
    assert.equal(asks[0].path, '/osint_texts?launcher=laptop_app_my_osint');
    assert.ok(text(s).includes(DEALT_LOADING));
    assert.equal(block(s, 'note_q3'), null, 'not selectable while empty');
    assert.equal(s.selectBlock({ id: 'note_q3', kind: 'p', text: '', dealtText: true, fact: FACT }), null);
    assert.ok(!held(), 'not noted while empty');
    assert.ok(!text(s).includes('Noted'));

    asks[0].resolve({ texts: { note_q3: DEALT } });
    await settle();
    assert.ok(!text(s).includes(DEALT_LOADING));
    const btn = block(s, 'note_q3');
    assert.ok(btn, 'selectable once filled');
    assert.ok(btn.textContent.includes(DEALT));
    btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.ok(held(), 'noted once its text is on screen');
});

test('a failed fetch shows a short line, and opening again asks again', async () => {
    asks.length = 0;
    setGlobals();
    let s = open();
    asks[0].reject(new Error('500'));
    await settle();
    assert.ok(text(s).includes(DEALT_FAILED));
    assert.equal(block(s, 'note_q3'), null);
    assert.ok(!held());

    s = open();
    assert.equal(asks.length, 2, 'the next open asks again');
    assert.ok(text(s).includes(DEALT_LOADING));
    asks[1].resolve({ texts: { note_q3: DEALT } });
    await settle();
    assert.ok(block(s, 'note_q3').textContent.includes(DEALT));
});

test('a broken answer is a real failure: a short line with Try again, never an empty selectable post', async () => {
    for (const body of [{}, null, { error: 'not available' }]) {
        asks.length = 0;
        setGlobals();
        const s = open();
        asks[0].resolve(body);
        await settle();
        assert.ok(text(s).includes(DEALT_FAILED), JSON.stringify(body));
        assert.ok(retryBtn(s), JSON.stringify(body));
        assert.equal(block(s, 'note_q3'), null, JSON.stringify(body));
    }
});

test('Try again asks afresh without closing the browser', async () => {
    asks.length = 0;
    setGlobals();
    const s = open();
    asks[0].reject(new Error('500'));
    await settle();
    retryBtn(s).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.equal(asks.length, 2, 'asked again');
    assert.ok(text(s).includes(DEALT_LOADING));
    assert.equal(retryBtn(s), null);
    asks[1].resolve({ texts: { note_q3: DEALT } });
    await settle();
    assert.ok(block(s, 'note_q3').textContent.includes(DEALT));
});

test('an answer without the post asks again with the loading line, and fails only when the asks run out', async () => {
    for (const body of [{ texts: {} }, { texts: { note_q3: '' } }]) {
        asks.length = 0;
        setGlobals();
        const s = open();
        asks[0].resolve(body);
        await settle();
        assert.ok(text(s).includes(DEALT_LOADING), JSON.stringify(body));
        assert.ok(!text(s).includes(DEALT_FAILED), JSON.stringify(body));
        await settle();
        assert.equal(asks.length, 2, 'asked again');
        asks[1].resolve(body);
        await settle(); await settle();
        asks[2].resolve(body);
        await settle(); await settle();
        assert.equal(asks.length, 3, 'two asks more, then no more');
        assert.ok(text(s).includes(DEALT_FAILED), JSON.stringify(body));
        assert.ok(retryBtn(s));
        assert.equal(block(s, 'note_q3'), null, JSON.stringify(body));
    }
});

test('a post whose showIf turns true while the browser is open fetches its words then', async () => {
    asks.length = 0;
    setGlobals({ showIf: 'late_open' });
    const s = open();
    asks[0].resolve({ texts: {} }); // hidden when asked: the server leaves it out
    await settle();
    assert.ok(!text(s).includes(DEALT_LOADING) && !text(s).includes(DEALT_FAILED), 'hidden, nothing shown');
    window.gameState.globalVariables.late_open = true;
    s._renderMain();
    assert.ok(text(s).includes(DEALT_LOADING), 'loading line while it is fetched');
    assert.ok(!text(s).includes(DEALT_FAILED));
    await settle();
    assert.equal(asks.length, 2, 'a second request');
    asks[1].resolve({ texts: { note_q3: DEALT } });
    await settle();
    assert.ok(block(s, 'note_q3').textContent.includes(DEALT));
});

test('an undealt case says nothing is posted yet, with no button', async () => {
    asks.length = 0;
    setGlobals();
    const s = open();
    asks[0].resolve({ texts: {}, notDealt: true });
    await settle(); await settle();
    assert.ok(text(s).includes(DEALT_NONE));
    assert.ok(!text(s).includes(DEALT_FAILED));
    assert.equal(retryBtn(s), null);
    assert.equal(asks.length, 1, 'not asked again');
    assert.equal(block(s, 'note_q3'), null);
});

test('claimOnOpen: the claim waits for the text', async () => {
    asks.length = 0;
    setGlobals({ claimOnOpen: true });
    const s = open();
    await settle();
    assert.ok(!held(), 'no claim while the post is empty');
    asks[0].resolve({ texts: { note_q3: DEALT } });
    await settle();
    await settle();
    assert.ok(held(), 'claimed once the text is drawn');
    assert.ok(text(s).includes('Noted'));
    assert.ok(block(s, 'note_q3').textContent.includes(DEALT), 'the post keeps its own words once held');
    const fact = factLine();
    assert.ok(!block(s, 'note_q3').textContent.includes(fact), 'not the fact line');

    const again = open(); // reopened with the cell held
    asks[1].resolve({ texts: { note_q3: DEALT } });
    await settle();
    assert.ok(block(again, 'note_q3').textContent.includes(DEALT), 'and on a later opening');
    assert.ok(!block(again, 'note_q3').textContent.includes(fact));
});

test('no launcher: the dealt post says it did not load, and no request is made', async () => {
    asks.length = 0;
    setGlobals();
    const s = open({});
    await settle();
    assert.equal(asks.length, 0);
    assert.ok(text(s).includes(DEALT_FAILED));
    assert.equal(retryBtn(s), null, 'nothing a second try could change');
});

test('a failed fetch no longer tells the player to close the browser', () => {
    assert.ok(!/close the browser/i.test(DEALT_FAILED));
});

test('the cap on asking again counts per post: a later post still gets its asks', async () => {
    asks.length = 0;
    setGlobals({ showIf: 'late_a' });
    const notesPage = window.gameScenario.social.osint.sites[0].pages.find((p) => p.id === 'notes');
    notesPage.blocks.push({ id: 'note_b', kind: 'p', text: '', dealtText: true, showIf: 'late_b' });
    const s = open();
    asks[0].resolve({ texts: {} });
    await settle();
    window.gameState.globalVariables.late_a = true;
    s._renderMain();
    for (let i = 1; i <= 2; i++) {
        await settle();
        asks[i].resolve({ texts: {} });
        await settle();
    }
    assert.ok(text(s).includes(DEALT_FAILED), 'the first post has used its asks');
    window.gameState.globalVariables.late_b = true;
    s._renderMain();
    for (let i = 3; i <= 4; i++) {
        await settle();
        assert.equal(asks.length, i + 1, `ask ${i - 2} for the second post`);
        asks[i].resolve({ texts: {} });
        await settle();
    }
    await settle();
    assert.equal(asks.length, 5, 'then no more');
});

test('a re-ask waits for the state sync, and only for that', async () => {
    const before = window.stateSync;
    const wait = OsintBrowserMinigame.DEALT_REASK_MS;
    let synced;
    window.stateSync = { sync: () => new Promise((r) => { synced = r; }) };
    OsintBrowserMinigame.DEALT_REASK_MS = 60000;
    try {
        asks.length = 0;
        setGlobals();
        open();
        asks[0].resolve({ texts: {} });
        await settle(); await settle();
        assert.ok(synced, 'the sync was called');
        assert.equal(asks.length, 1, 'not asked while the sync is running');
        synced(true);
        await settle();
        assert.equal(asks.length, 2, 'asked once it has landed');
    } finally {
        current?.cleanup();
        window.stateSync = before;
        OsintBrowserMinigame.DEALT_REASK_MS = wait;
    }
});
