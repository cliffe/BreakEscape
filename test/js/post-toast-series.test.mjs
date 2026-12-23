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
import { readFileSync } from 'node:fs';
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

test('f: the answer to a tap paints at once over a full-screen panel; a catch cue waits for its place', async () => {
    await reset();
    window.hudLanesRelayout = () => {};  // hud-lanes present and not yet answering
    panel();
    // the catch cue's options (apply-actions.js): immediate skips the toast queue, not the over-panel wait
    const cue = T.showNotification('Seen by the guard', 'warning', 'Seen', 3000, { immediate: true, hint: true });
    assert.ok(cue.classList.contains('toast-pending'), 'it does not paint over the panel');
    const busy = T.showNotification('Finish this first', 'warning', 'Phone', 3000, { immediate: true, answersTap: true });
    assert.ok(!busy.classList.contains('toast-pending'), 'the answer to a tap is not held back');
    assert.ok(!cue.isConnected, 'the older waiting warning goes, as for any newer warning');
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

// Every post by one NPC reads the same
const SAME = 'Mara posted on Lodgebook';
const maraPost = (n) => deps.toast(SAME, 'New post', { npcId: 'mara', postId: `m${n}`, site: 'ff', person: 'mara' }, 'Lodgebook');

test('h: two posts by one NPC in a chat both show in turn, each Open its own; a repeat shows once', async () => {
    await reset();
    chat();
    [1, 2, 2, 1].forEach(maraPost);
    await shut();
    await wait(2 * T.TOAST_STAGGER_MS);
    for (const n of [1, 2]) {
        assert.deepEqual(messages(), [SAME]);
        els()[0].querySelector('.notification-action').click();
        await wait(CLOSE);
        assert.equal(opened.at(-1), `m${n}`);
    }
    assert.deepEqual(messages(), []);
    assert.equal(T.waitingToastCount(), 0);
});

test('h: two posts by one NPC outside a chat: the second waits, a repeat of either adds nothing', async () => {
    await reset();
    maraPost(1);
    await wait(PAINT);
    maraPost(2);
    await wait(PAINT);
    maraPost(1);
    maraPost(2);
    await wait(PAINT);
    assert.deepEqual(await readRun(), [[SAME], [SAME]]);
});

test('i: five posts by one NPC show three, and the fold says two', async () => {
    await reset();
    chat();
    [1, 2, 3, 4, 5].forEach(maraPost);
    await shut();
    await wait(2 * T.TOAST_STAGGER_MS);
    assert.deepEqual(await readRun(), [
        [SAME], [SAME], [SAME], ['+2 earlier posts on Lodgebook. Open the phone to read them.']
    ]);
});

test('j: held posts and their fold line are dropped when a fight starts', async () => {
    await reset();
    chat();
    [1, 2, 3, 4, 5].forEach(post);
    await shut();                         // one shown, two posts and the fold waiting
    assert.deepEqual(messages(), [text(3)]);
    window.playerInFight = () => true;
    await wait(POST_RUN_FRESH_MS + 50);
    await close(els()[0]);
    await wait(3 * T.TOAST_STAGGER_MS);  // past the release spacing of everything behind it
    assert.deepEqual(messages(), [], 'nothing follows the toast already up');
    assert.equal(T.waitingToastCount(), 0);
});

test('j: a fold made again keeps the series staleIf', () => {
    const quiet = () => true;
    const entry = (n) => [`p${n}`, 'info', 'New post', 5000, false, { series: 's', seriesStaleIf: quiet, staleIf: () => false }];
    const first = T.capSeriesRuns([1, 2, 3, 4].map(entry));
    const fold = first.at(-1);
    assert.equal(fold[5].staleIf, quiet);
    const again = T.capSeriesRuns([...[5, 6, 7].map(entry), fold]);
    assert.equal(again.at(-1)[5].staleIf, quiet);
});

test('k: on a phone layout (one place) the run still comes one at a time', async () => {
    await reset();
    document.body.classList.add('hud-compact');
    try {
        chat();
        [1, 2, 3].forEach(post);
        await shut();
        await wait(2 * T.TOAST_STAGGER_MS);
        assert.deepEqual(await readRun(), [[text(1)], [text(2)], [text(3)]]);
    } finally { document.body.classList.remove('hud-compact'); }
});

// A phone text as npc-barks.js makes it, stepped aside once by the lanes (its _onLaneYield sets _laneWaited)
function phoneText({ waited = true } = {}) {
    let host = document.getElementById('npc-bark-container');
    if (!host) { host = document.createElement('div'); host.id = 'npc-bark-container'; document.body.appendChild(host); }
    const el = document.createElement('div');
    el.className = 'npc-bark npc-bark--phone';
    if (waited) el._laneWaited = true;
    host.appendChild(el);
    return el;
}

test('n: a phone text that stepped aside is read before the next post; other toasts do not wait for it', async () => {
    await reset();
    const [a, b] = [1, 2];
    post(a); post(b);
    await wait(PAINT);
    const el = phoneText();
    try {
        await close(els()[0]);
        await wait(T.TOAST_STAGGER_MS + 700);
        assert.deepEqual(messages(), [], 'the text has the lane to itself');
        T.showNotification('Card copied', 'success', 'Keys', 3000);
        await wait(PAINT);
        assert.deepEqual(messages(), ['Card copied']);
        el._removing = true;
        await wait(700);
        assert.ok(messages().includes(text(b)), 'the next post follows once the text has gone');
    } finally { el.remove(); }
});

test('n: a text that never stepped aside does not hold the posts', async () => {
    await reset();
    const el = phoneText({ waited: false });
    try {
        post(1);
        await wait(PAINT);
        assert.deepEqual(messages(), [text(1)]);
    } finally { el.remove(); }
});

test('n: a text that stays up holds the posts for one turn only, counted from when the last post went', async () => {
    await reset();
    post(1); post(2);
    await wait(PAINT);
    const el = phoneText();
    try {
        await wait(700);
        assert.equal(el._seriesTurnFrom, undefined, 'no turn yet: a post still covers it');
        await close(els()[0]);
        assert.deepEqual(messages(), []);
        el._seriesTurnFrom -= T.SERIES_TEXT_TURN_MS;
        await wait(700);
        assert.deepEqual(messages(), [text(2)]);
    } finally { el.remove(); }
});

test('n: a text waiting under the open objectives sheet does not hold the posts; once the sheet closes it does', async () => {
    await reset();
    post(1); post(2);
    await wait(PAINT);
    const el = phoneText();
    el._sheetWait = true;
    try {
        await close(els()[0]);
        await wait(T.TOAST_STAGGER_MS + 700);
        assert.deepEqual(messages(), [text(2)], 'no 20 second gap');
        post(3);
        el._sheetWait = false;
        await close(els()[0]);
        await wait(T.TOAST_STAGGER_MS + 700);
        assert.deepEqual(messages(), [], 'the text is on screen now, so it is read first');
    } finally { el.remove(); }
});

test('n: npc-barks marks a text the lanes hid', () => {
    const src = readFileSync(join(js, 'systems/npc-barks.js'), 'utf8');
    assert.match(src, /_onLaneYield = \(hidden\) => \{[^}]*if \(hidden\) el\._laneWaited = true/);
});

test('l: a warning raised during a run shows at once', async () => {
    await reset();
    [1, 2, 3].forEach(post);
    await wait(PAINT);
    T.showNotification('Saving failed', 'warning', 'Server', 3000);
    assert.deepEqual(messages(), [text(1), 'Saving failed']);
});

// A second chat while the run is unfinished: the fold held from before takes no place under the cap.
// "none": the first released post is pulled back unread; "two": two posts were already read.
for (const [already, extra, shown, earlier] of [
    ['none', 1, [4, 5, 6], 3], ['none', 2, [5, 6, 7], 4],
    ['two', 1, [5, 6], 2], ['two', 2, [5, 6, 7], 2]
]) {
    test(`m: ${already} shown, then ${extra} more in a second chat: one fold line, last`, async () => {
        await reset();
        chat();
        [1, 2, 3, 4, 5].forEach(post);
        await shut();
        if (already === 'two') {
            await close(els()[0]);
            await wait(T.TOAST_STAGGER_MS + 200);
            assert.deepEqual(messages(), [text(4)], 'the second post is up');
        }
        chat();
        // the post on screen counts as read ("two"), or was only glimpsed and comes back ("none")
        T.holdRecentNotifications(already === 'two' ? Date.now() + 5000 : 0);
        for (let k = 0; k < extra; k++) post(6 + k);
        await shut();
        const run = [];
        for (let i = 0; i < 40 && (els().length || T.waitingToastCount()); i++) {
            if (!els().length) { await wait(500); continue; }
            run.push(els()[0]._toast.message);
            await close(els()[0]);
        }
        assert.deepEqual(run, [...shown.map(text),
            `+${earlier} earlier posts on Lodgebook. Open the phone to read them.`]);
    });
}
