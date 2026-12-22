// Friendface post toasts after a long chat are read one at a time, each with its own Open, and the
// "busy" answer to Open shows at once. Real social-feed.js liveDeps.toast into real notifications.js
// on jsdom; only the phone system is a stub. Toasts are moved on with the X, not by waiting 12 s.
// Run with: node test/js/post-toast-series.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = process.env.SWEEP_JS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');

const dom = new JSDOM('<!doctype html><body><div id="notification-container"></div></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const T = await imp('systems/notifications.js');
const { liveDeps, POST_RUN_FRESH_MS = 1000 } = await imp('systems/social-feed.js');
const { postRunQuiet } = await imp('systems/friendface-phone.js');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PAINT = T.RECENT_TOAST_MS + 30;
const CLOSE = 450;                       // a closed toast leaves and the next one is painted
const container = () => document.getElementById('notification-container');
const els = () => [...container().querySelectorAll('.notification')].filter((e) => !e._toast.closing);
const messages = () => els().map((e) => e._toast.message);
const close = async (el) => { el.querySelector('.notification-close').click(); await wait(CLOSE); };

// The page as the post toast sees it: gameAlert, a held phone that can show every post, and Open
const opened = [];
const readAlready = new Set();
window.gameScenario = { social: { osint: { sites: [] } } };
window.gameAlert = T.gameAlert;
window.openFriendfacePost = (ctx) => opened.push(ctx.postId);
window.friendfacePhones = {
    targetFor: () => ({ phone: {}, start: 'ff.jake' }),
    openMark: () => 0,
    openedSince: (mark, ctx) => readAlready.has(ctx.postId),
    runQuiet: () => postRunQuiet(window)
};
const deps = liveDeps({}, window);
const text = (n) => `Person ${n} posted on Lodgebook`;
const post = (n) => deps.toast(text(n), 'New post', { npcId: `p${n}`, postId: `post${n}`, site: 'ff', person: `p${n}` }, 'Lodgebook');

const chat = () => { window.MinigameFramework = { currentMinigame: { _sceneType: 'person-chat' } }; };
const panel = () => { window.MinigameFramework = { currentMinigame: {} }; };
const shut = async () => { delete window.MinigameFramework; await wait(700); };   // past the hold poll

async function reset() {
    delete window.MinigameFramework;
    delete window.playerInFight;
    delete window.hudLanesRelayout;
    T.clearWaitingToasts();
    await wait(PAINT + 700);             // anything still held or deferred comes out, then goes
    T.clearWaitingToasts();
    container().innerHTML = '';
    opened.length = 0;
    readAlready.clear();
}

/** Read the run to its end with the X: the messages in the order shown, one list per screenful. */
async function readRun() {
    const screens = [];
    for (let i = 0; i < 12 && els().length; i++) {
        screens.push(messages());
        await close(els()[0]);
    }
    return screens;
}

test('a: three posts held over a chat show one at a time, each with its own Open', async () => {
    await reset();
    chat();
    [1, 2, 3].forEach(post);
    assert.deepEqual(messages(), [], 'held while the chat is open');
    await shut();
    for (const n of [1, 2, 3]) {
        assert.deepEqual(messages(), [text(n)], `only post ${n} on screen`);
        // longer than the 1.5 s release spacing: the next post does not join it
        if (n === 1) { await wait(2 * T.TOAST_STAGGER_MS + 1500); assert.deepEqual(messages(), [text(1)]); }
        els()[0].querySelector('.notification-action').click();
        await wait(CLOSE);
        assert.equal(opened.at(-1), `post${n}`, 'its own target');
    }
    assert.deepEqual(messages(), []);
    assert.equal(T.waitingToastCount(), 0);
});

test('b: five held posts show the three newest, then one line for the two older ones', async () => {
    await reset();
    chat();
    [1, 2, 3, 4, 5].forEach(post);
    await shut();
    await wait(2 * T.TOAST_STAGGER_MS);
    assert.deepEqual(await readRun(), [
        [text(3)], [text(4)], [text(5)],
        ['+2 earlier posts on Lodgebook. Open the phone to read them.']
    ]);
    assert.equal(T.waitingToastCount(), 0);
});

test('c: a toast behind a waiting post does not wait for it', async () => {
    await reset();
    post(1);
    post(2);
    await wait(PAINT);
    assert.deepEqual(messages(), [text(1)], 'the second post waits');
    T.showNotification('Task done', 'success', 'Task Complete', 5000);
    await wait(PAINT);
    assert.deepEqual(messages(), [text(1), 'Task done'], 'at once, in the free place');
    // both places full, the line is post 2 then this: a place freed goes past the post
    T.showNotification('Saved to notes', 'info', 'Intel', 5000);
    await wait(PAINT);
    assert.equal(T.waitingToastCount(), 2);
    await close(els()[1]);
    assert.deepEqual(messages(), [text(1), 'Saved to notes']);
    assert.equal(T.waitingToastCount(), 1, 'post 2 still waits for post 1');
});

test('d: posts waiting in the line are held again when a panel opens, and come back one at a time', async () => {
    await reset();
    [1, 2, 3].forEach(post);
    await wait(PAINT);
    assert.deepEqual(messages(), [text(1)]);
    panel();
    await close(els()[0]);
    assert.deepEqual(messages(), [], 'nothing paints over the panel');
    assert.equal(T.waitingToastCount(), 0, 'held, not waiting');
    await shut();
    assert.deepEqual(await readRun(), [[text(2)], [text(3)]]);
});

test('d: a shown post pulled back by an opening panel keeps its place in the series', async () => {
    await reset();
    chat();
    [1, 2].forEach(post);
    delete window.MinigameFramework;
    for (let i = 0; i < 100 && !els().length; i++) await wait(10);   // just painted: still a glimpse
    panel();
    assert.equal(T.holdRecentNotifications(Date.now()), 1, 'the shown post is pulled back');
    await shut();
    await wait(2 * T.TOAST_STAGGER_MS);   // past the release spacing: still only the first
    assert.deepEqual(await readRun(), [[text(1)], [text(2)]]);
});

test('e: a waiting post that has gone stale is dropped unseen', async () => {
    await reset();
    [1, 2, 3].forEach(post);
    await wait(PAINT);
    readAlready.add('post2');            // the player read it in the feed meanwhile
    assert.deepEqual(await readRun(), [[text(1)], [text(3)]]);
});

test('e: posts waiting when a fight starts are dropped unseen; a toast behind them still shows', async () => {
    await reset();
    [1, 2, 3].forEach(post);
    await wait(PAINT);
    window.playerInFight = () => true;
    await wait(POST_RUN_FRESH_MS + 50);
    await close(els()[0]);
    assert.deepEqual(messages(), [], 'no old posts across the fight');
    assert.equal(T.waitingToastCount(), 0);
    T.showNotification('Guard down', 'success', 'Fight', 5000);
    await wait(PAINT);
    assert.deepEqual(messages(), ['Guard down']);
});

test('f: a warning raised immediate over a full-screen panel shows at once; a plain one waits for its place', async () => {
    await reset();
    window.hudLanesRelayout = () => {};  // hud-lanes present and not yet answering
    panel();
    const plain = T.showNotification('Saving failed', 'warning', 'Server', 3000);
    assert.ok(plain.classList.contains('toast-pending'), 'as before');
    T.removeNotification(plain);
    const busy = T.showNotification('Finish this first', 'warning', 'Phone', 3000, { immediate: true });
    assert.ok(!busy.classList.contains('toast-pending'), 'the answer to a tap is not held back');
    await wait(50);
    assert.ok(busy.classList.contains('show'), 'painted');
    T.removeNotification(busy);
});

test('g: toasts with no series still show side by side', async () => {
    await reset();
    T.showNotification('first', 'info', 'One', 5000);
    T.showNotification('second', 'info', 'Two', 5000);
    await wait(PAINT);
    assert.deepEqual(messages(), ['first', 'second']);
});
