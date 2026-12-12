// Takeover clock scene (ca08): the real scene and framework in jsdom. Builds a quiet hour and a loud hour,
// the opening replay, all three responses, and the part-way closes (X writes nothing).
// Run with: node test/js/takeover-clock-scene.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const params = () => JSON.parse(readFileSync(join(here, 'fixtures/takeover_clock_params.json'), 'utf8'));

const dir = mkdtempSync(join(tmpdir(), 'takeover-clock-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/takeover-clock/takeover-clock-minigame.js', 'minigames/takeover-clock/takeover-clock-model.js',
    'systems/global-writer.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'ui/modal-stack.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body><div id="host"></div></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(' '));
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { TakeoverClockMinigame } = await load('minigames/takeover-clock/takeover-clock-minigame.js');
const { replay } = await load('minigames/takeover-clock/takeover-clock-model.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('takeover-clock', TakeoverClockMinigame);

let writes = [];
let synced = 0;
window.stateSync = { sync() { synced++; } };

/** Open the scene; resolve the close result through the framework's onComplete. */
async function open(extra = {}) {
    writes = [];
    synced = 0;
    let done = null;
    const p = { ...params(), landedGlobal: 'kit_ca08_hour_landed', revealMs: 0, write: (n, v) => writes.push([n, v]), onComplete: (ok, r) => { done = { ok, r }; }, ...extra };
    await FW.startMinigame('takeover-clock', null, p);
    const scene = FW.currentMinigame || FW.currentGame || window.__scene;
    return { scene: FW.currentMinigame || scene, result: () => done };
}
const q = (sel) => document.querySelector(sel);
const qa = (sel) => [...document.querySelectorAll(sel)];
const click = (sel) => { const b = typeof sel === 'string' ? q(sel) : sel; assert.ok(b, `no ${sel}`); b.click(); };
const play = (ids) => ids.forEach((id) => click(`[data-action="${id}"]`));
const QUIET = ['read', 'rule', 'copy', 'reply', 'reset', 'phone'];   // six actions, never rings, ran its length
const LOUD = ['read', 'reply', 'reset', 'phone'];                    // rings at 15:20, cut off
const closeX = () => click('.se-overlay-close');

test('opens on the hour: Hana, the pips, the clock and seven actions, with her opening line', async () => {
    const t = await open();
    assert.equal(q('.epr-tc-hana-name').textContent, 'Hana Novak');
    assert.equal(q('.epr-tc-badge').textContent, 'HN');
    assert.equal(q('.epr-tc-hana-line').textContent, params().hana.openingLine);
    assert.equal(q('.epr-tc-time').textContent, '14:52');
    assert.equal(qa('.epr-tc-action').length, 7);
    assert.equal(qa('.epr-tc-action:disabled').length, 2, 'the reply and the copy wait for reading her mail');
    assert.equal(q('.epr-tc-pips').dataset.pips, '0');
    closeX();
    assert.equal(t.result().r.finished, false);
});

test('Hana\'s badge shows the avatar image over her initials; a failed image falls back to the initials', async () => {
    await open();
    const img = q('.epr-tc-badge img.epr-tc-avatar');
    assert.ok(img, 'the avatar is an <img> inside the badge');
    assert.equal(img.getAttribute('src'), '/break_escape/assets/characters/irina_volkova_headshot.png');
    assert.equal(q('.epr-tc-badge').textContent, 'HN', 'the initials stay underneath');
    img.dispatchEvent(new window.Event('error'));
    assert.equal(q('.epr-tc-badge img'), null, 'onerror removes the image');
    assert.equal(q('.epr-tc-badge').textContent, 'HN');
    closeX();
});

test('no avatar, or a path that is not a plain assets png, shows initials only', async () => {
    for (const avatar of [undefined, '', 'javascript:alert(1)', 'https://x.test/a.png', 'assets/../x.png', 'assets/a.png?x=1', 42]) {
        const base = params();
        const hana = { ...base.hana };
        if (avatar === undefined) delete hana.avatar; else hana.avatar = avatar;
        await open({ hana });
        assert.equal(q('.epr-tc-badge img'), null, `avatar ${String(avatar)}`);
        assert.equal(q('.epr-tc-badge').textContent, 'HN');
        closeX();
    }
});

test('an action moves the clock and adds a log row; reading unlocks the reply and the copy', async () => {
    await open();
    click('[data-action="read"]');
    assert.equal(q('.epr-tc-time').textContent, '14:57');
    assert.ok(q('[data-row="action:read"]'));
    assert.equal(q('[data-action="read"]').disabled, true);
    assert.equal(q('[data-action="reply"]').disabled, false);
    assert.equal(q('[data-action="copy"]').disabled, false);
    closeX();
});

test('locked reason: shown beside LOCKED when words.lockedRead is set, gone once read is taken, old look without it', async () => {
    const withWord = { ...params().words, lockedRead: 'Read her mail first.' };
    await open({ words: withWord });
    for (const id of ['reply', 'copy']) {
        const b = q(`[data-action="${id}"]`);
        assert.equal(b.disabled, true);
        assert.equal(b.querySelector('.epr-tc-action-state').textContent, 'locked');
        assert.equal(b.querySelector('.epr-tc-action-why').textContent, 'Read her mail first.');
    }
    assert.equal(q('[data-action="read"] .epr-tc-action-why'), null, 'an open action has no reason');
    click('[data-action="read"]');
    assert.equal(qa('.epr-tc-action-why').length, 0, 'the reason goes once read is taken');
    closeX();
    await open({ words: withWord });
    play(['read', 'reply', 'copy']);
    assert.equal(qa('.epr-tc-action-why').length, 0, 'taken and too-long actions never show the locked reason');
    closeX();
    await open();
    assert.equal(q('[data-action="reply"] .epr-tc-action-state').textContent, 'locked');
    assert.equal(qa('.epr-tc-action-why').length, 0, 'no word, no reason');
    closeX();
});

test('hidden rows: rule first then the reply shows a hidden row at its landing minute; without the word none', async () => {
    const words = { ...params().words, hiddenByRule: 'Hidden by your rule' };
    const sign = params().actions.reply.sign;
    await open({ words });
    play(['rule', 'read', 'reply']);
    const row = q('[data-row="hidden:reply"]');
    assert.ok(row, 'the hidden sign has a row');
    assert.equal(row.querySelector('.epr-tc-text').textContent, `Hidden by your rule: ${sign}`);
    assert.equal(row.querySelector('.epr-tc-at').textContent, '15:12');
    assert.ok(row.classList.contains('epr-tc-row-hidden'));
    assert.equal(q('[data-row="sign:reply"]'), null, 'Hana never sees it');
    closeX();

    await open({ words });
    play(['read', 'reply', 'copy']);
    assert.equal(q('[data-row="hidden:reply"]'), null, 'no rule, nothing hidden');
    assert.equal(q('[data-row="sign:reply"] .epr-tc-text').textContent, `Hana sees: ${sign}`);
    closeX();

    await open();
    play(['rule', 'read', 'reply']);
    assert.equal(qa('.epr-tc-row-hidden').length, 0, 'no word, no hidden row');
    closeX();

    // the end card and the replay keep their counts: a hidden row is a log row only
    await open({ words });
    play(QUIET);
    assert.equal(q('.epr-tc-end').dataset.ranLength, 'true');
    assert.equal(qa('.epr-tc-row-hidden').length, 0, 'the end card has no log');
    closeX();
});

test('a quiet hour: rule first, six actions, no ring; the end screen says it ran its length', async () => {
    await open();
    play(QUIET);
    assert.equal(q('.epr-tc-end').dataset.ranLength, 'true');
    assert.equal(q('.epr-tc-end-heading').textContent, 'You had the whole hour');
    assert.equal(q('[data-count="minutes"] .epr-tc-count-value').textContent, '60');
    assert.equal(q('[data-count="rangAt"] .epr-tc-count-value').textContent, 'never');
    assert.equal(q('.epr-tc-real').textContent, 'Real cases often run over days.');
    assert.ok(q('.epr-tc-again') && q('.epr-tc-take'), 'both buttons show on every end screen');
    closeX();
});

test('a loud hour: Hana rings at 15:20, the cut-off action stays in the log, and the hour is cut short', async () => {
    await open();
    play(LOUD);
    assert.equal(q('.epr-tc-end').dataset.ranLength, 'false');
    assert.equal(q('.epr-tc-end-heading').textContent, 'Hana rang the desk');
    assert.equal(q('[data-count="rangAt"] .epr-tc-count-value').textContent, '15:20');
    assert.equal(q('[data-count="minutes"] .epr-tc-count-value').textContent, '33');
    closeX();
});

test('during the hour Hana reacts: nothing before 15:20, then the back-at-desk row, her quiet line, or a pip and her line', async () => {
    await open();
    play(['read', 'reply', 'reset']);
    assert.equal(q('.epr-tc-pips').dataset.pips, '0', 'nothing is seen before 15:20');
    assert.equal(q('.epr-tc-hana-line').textContent, params().hana.lines.meeting);
    assert.equal(q('.epr-tc-hana-status').textContent, params().hana.status.meeting);
    closeX();
    await open();
    play(['read', 'rule', 'reply', 'reset']);                  // the rule hides both signs; 15:22
    assert.ok(q('[data-row="back:back"]').textContent.includes('Hana is back at her desk.'));
    assert.equal(q('.epr-tc-pips').dataset.pips, '0');
    assert.equal(q('.epr-tc-hana-line').textContent, params().hana.lines.quiet);
    assert.equal(q('.epr-tc-hana-status').textContent, params().hana.status.back);
    closeX();
    await open();
    play(['read', 'rule', 'send']);                              // the colleague lands at 15:12: unseen until 15:20
    play(['reply']);                                              // crosses 15:20: she sees the colleague, two pips, rings
    assert.ok(q('.epr-tc-end'), 'ringing ends the hour at sign-out');
    assert.equal(q('[data-count="rangAt"] .epr-tc-count-value').textContent, '15:20');
    closeX();
});

test('Go again restarts a fresh hour; nothing is written', async () => {
    await open();
    play(LOUD);
    click('.epr-tc-again');
    assert.equal(q('.epr-tc-time').textContent, '14:52');
    assert.equal(qa('.epr-tc-row').length, 0);
    assert.deepEqual(writes, []);
    closeX();
});

test('X writes nothing at each of the four part-way points', async () => {
    // 1. during the hour
    let t = await open();
    play(['read', 'rule']);
    closeX();
    assert.equal(t.result().r.finished, false);
    assert.deepEqual(writes, []);
    // 2. on the count
    t = await open();
    play(QUIET);
    closeX();
    assert.equal(t.result().r.finished, false);
    assert.deepEqual(writes, []);
    // 3. on the seat, while the opening replay shows
    t = await open();
    play(LOUD);
    click('.epr-tc-take');
    assert.equal(q('.epr-tc-seat').dataset.shown, 'opening');
    closeX();
    assert.equal(t.result().r.finished, false);
    assert.deepEqual(writes, []);
    // 4. after a replay has played
    t = await open();
    play(LOUD);
    click('.epr-tc-take');
    click('[data-mode="password"]');
    assert.ok(q('.epr-tc-continue'));
    closeX();
    assert.equal(t.result().r.finished, false);
    assert.deepEqual(writes, []);
    assert.equal(synced, 0);
});

test('replay.noBlame: rendered above the seat replay when set, absent when not, as text only', async () => {
    const seatOf = async (replayExtra) => {
        const base = params();
        const replay = { ...base.replay, ...replayExtra };
        if (replayExtra && replayExtra.noBlame === undefined) delete replay.noBlame;
        await open({ replay });
        play(LOUD);
        click('.epr-tc-take');
        return q('.epr-tc-seat');
    };
    let seat = await seatOf({});
    assert.equal(seat.querySelector('.epr-tc-noblame'), null, 'absent when replay.noBlame is not set');
    closeX();
    seat = await seatOf({ noBlame: 'Nobody is in trouble for clicking.' });
    const p = seat.querySelector('.epr-tc-noblame');
    assert.ok(p, 'rendered when set');
    assert.equal(p.textContent, 'Nobody is in trouble for clicking.');
    const kids = [...seat.children];
    assert.ok(kids.indexOf(p) > kids.indexOf(seat.querySelector('.epr-tc-seat-heading')), 'after the heading');
    assert.ok(kids.indexOf(p) < kids.indexOf(seat.querySelector('.epr-tc-replay-log')), 'above the replay log');
    closeX();
    seat = await seatOf({ noBlame: '<img src=x onerror=alert(1)><b>x</b>' });
    const q2 = seat.querySelector('.epr-tc-noblame');
    assert.equal(q2.querySelector('img, b'), null, 'textContent only: no markup is built');
    assert.equal(q2.textContent, '<img src=x onerror=alert(1)><b>x</b>');
    closeX();
    seat = await seatOf({ noBlame: 42 });
    assert.equal(seat.querySelector('.epr-tc-noblame'), null, 'a non-string is ignored');
    closeX();
});

test('Esc is a part-way close too', async () => {
    const t = await open();
    play(['read']);
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    assert.equal(t.result().r.finished, false);
    assert.deepEqual(writes, []);
});

test('the seat opens on "What Hana did": the labelled button is the one that matches, and Continue is hidden until a press', async () => {
    await open();
    play(LOUD);                               // she rang at the anchor
    click('.epr-tc-take');
    assert.equal(q('.epr-tc-seat-heading').textContent, 'What Hana did');
    assert.equal(q('.epr-tc-prompt').textContent, params().replay.prompt);
    assert.equal(q('.epr-tc-fixed').textContent, params().replay.fixedLine);
    assert.equal(qa('.epr-tc-hana-tag').length, 1);
    assert.equal(q('[data-mode="tell"] .epr-tc-hana-tag').textContent, 'what Hana did');
    assert.equal(q('.epr-tc-continue'), null);
    closeX();
    await open();
    play(QUIET);                              // she never rang
    click('.epr-tc-take');
    assert.ok(q('[data-mode="let"] .epr-tc-hana-tag'));
    closeX();
});

test('the opening replay is not a pick: the first press after it is what is recorded', async () => {
    const t = await open();
    play(QUIET);
    click('.epr-tc-take');
    click('[data-mode="password"]');
    click('[data-mode="tell"]');
    click('.epr-tc-continue');
    assert.deepEqual(writes, [['kit_ca08_hour_landed', true], ['kit_ca08_response', 'password']]);
    assert.equal(synced, 1);
    assert.equal(t.result().r.finished, true);
});

test('Continue on a cut-short hour writes the landed global false, and still finishes', async () => {
    const t = await open();
    play(LOUD);
    click('.epr-tc-take');
    click('[data-mode="tell"]');
    click('.epr-tc-continue');
    assert.deepEqual(writes, [['kit_ca08_hour_landed', false], ['kit_ca08_response', 'tell']]);
    assert.equal(t.result().r.finished, true);
});

test('each response plays at once: stamps for the desk, still-there marks when nobody was told, a sentence and the count', async () => {
    await open();
    play(QUIET);
    click('.epr-tc-take');
    click('[data-mode="tell"]');
    assert.equal(q('.epr-tc-seat').dataset.shown, 'tell');
    assert.ok(qa('.epr-tc-stamp-stamp').length >= 1);
    assert.equal(qa('.epr-tc-stamp-still').length, 0);
    assert.equal(q('.epr-tc-summary').textContent, 'IT signed everything out.');
    assert.equal(qa('.epr-tc-tally .epr-tc-count-row').length, 6);
    click('[data-mode="let"]');
    assert.ok(qa('.epr-tc-stamp-still').length >= 1 || qa('.epr-tc-stamp-stamp').length >= 1);
    click('[data-mode="password"]');
    assert.equal(q('.epr-tc-summary').textContent, 'Many systems don\'t sign out.');
    assert.ok(q('[data-row^="struck:"], [data-row^="cutoff:"], [data-row^="done:"]'));
    closeX();
});

test('the hour log and the replay stamp each action with the same time', async () => {
    for (const ids of [QUIET, LOUD]) {
        const { scene } = await open();
        play(ids);
        const hour = new Map(scene._hourRows().filter((r) => r.kind === 'action' || r.kind === 'cutoff').map((r) => [`${r.id}:${r.kind === 'action' ? 'done' : 'cutoff'}`, r.at]));
        assert.ok(hour.size >= 4);
        for (const mode of ['tell', 'let', 'password']) {
            const result = replay(scene.state, mode);
            const rows = scene._replayRows(result);
            // a replay mode can stamp an action differently (done vs cut off) from the live hour; only like-for-like rows are compared
            const firstRun = rows.filter((x) => x.id && hour.has(`${x.id}:${x.kind}`) && (x.kind === 'done' || x.kind === 'cutoff') && !/\(again\)/.test(x.text));
            assert.ok(firstRun.length >= 1);
            for (const r of firstRun) {
                assert.equal(r.at, hour.get(`${r.id}:${r.kind}`), `${mode}: ${r.id} (${r.kind}) differs between log and replay`);
            }
        }
        closeX();
    }
});

test('stamps land one at a time when revealMs is set', async () => {
    await open({ revealMs: 20 });
    play(QUIET);
    click('.epr-tc-take');
    click('[data-mode="tell"]');
    const early = qa('.epr-tc-stamp').length;
    await new Promise((r) => setTimeout(r, 400));
    assert.ok(qa('.epr-tc-stamp').length > early);
    assert.ok(q('.epr-tc-summary'));
    closeX();
});

test('learner and org text goes in with textContent: markup in params is shown, never parsed', async () => {
    const p = params();
    p.hana.name = '<img src=x onerror=alert(1)>';
    p.actions.read.label = '<b>Read</b>';
    await open({ hana: p.hana, actions: p.actions });
    assert.equal(document.querySelectorAll('.epr-tc-root img:not(.epr-tc-avatar), .epr-tc-root b').length, 0);
    assert.equal(q('.epr-tc-hana-name').textContent, '<img src=x onerror=alert(1)>');
    closeX();
});

test('getTestState reports the phase, the picks and the presses', async () => {
    const t = await open();
    play(['read']);
    const s = t.scene.getTestState().takeoverClock;
    assert.equal(s.phase, 'hour');
    assert.deepEqual(s.taken, ['read']);
    assert.equal(s.finished, false);
    closeX();
});

// ── the kept hour (ca08 hour save) ────────────────────────────────────────────────────────

test('the hour is handed to onProgress when the end card shows, as the action ids only', async () => {
    const saved = [];
    await open({ onProgress: (ids) => saved.push(ids) });
    play(QUIET.slice(0, 5));
    assert.deepEqual(saved, [], 'nothing is kept while the hour runs');
    play(QUIET.slice(5));
    assert.deepEqual(saved, [QUIET], 'one save, at the end card');
    assert.ok(saved[0].length <= 7 && saved[0].every((x) => typeof x === 'string'), 'small and fixed in size');
    assert.equal(writes.length, 0, 'the landed and response globals are not written by the save');
    closeX();
});

test('a cut-off hour is kept too, and reopens on its end card with the same count', async () => {
    const saved = [];
    await open({ onProgress: (ids) => saved.push(ids) });
    play(LOUD);
    assert.deepEqual(saved.length, 1);
    closeX();
    await open({ hourProgress: saved[0] });
    assert.equal(q('.epr-tc-end').dataset.ranLength, 'false');
    assert.equal(q('[data-count="rangAt"] .epr-tc-count-value').textContent, '15:20');
    assert.equal(q('[data-count="minutes"] .epr-tc-count-value').textContent, '33');
    closeX();
});

test('reopened with a kept hour, the scene is on the end card; Take Hana\'s seat then works and Continue writes the globals', async () => {
    const t = await open({ hourProgress: QUIET });
    assert.equal(q('.epr-tc-end').dataset.ranLength, 'true');
    assert.equal(q('[data-count="minutes"] .epr-tc-count-value').textContent, '60');
    assert.equal(writes.length, 0);
    click('.epr-tc-take');
    click('[data-mode="let"]');
    click('.epr-tc-continue');
    assert.deepEqual(writes, [['kit_ca08_hour_landed', true], ['kit_ca08_response', 'let']]);
    assert.equal(t.result().r.finished, true);
});

test('Go again drops the kept hour (onProgress null) and starts a fresh one', async () => {
    const saved = [];
    await open({ hourProgress: QUIET, onProgress: (ids) => saved.push(ids) });
    click('.epr-tc-again');
    assert.deepEqual(saved, [null]);
    assert.equal(q('.epr-tc-time').textContent, '14:52');
    assert.equal(qa('.epr-tc-action:disabled').length, 2);
    closeX();
});

test('a malformed, partial or foreign kept hour is ignored and the scene starts fresh', async () => {
    const bad = [
        'read', {}, [], ['read'], ['nope', 'read'], ['read', 'read'], ['reply'],   // not a list, partial, unknown, repeat, locked
        [...QUIET, 'send', 'send'], [...QUIET, 'read', 'x', 'y', 'z'],              // too long
        QUIET.slice(0, 5), [...QUIET, 'send'], [1, 2, 3], [null], ['<img>']
    ];
    for (const hourProgress of bad) {
        await open({ hourProgress });
        assert.equal(q('.epr-tc-end'), null, JSON.stringify(hourProgress));
        assert.equal(q('.epr-tc-time').textContent, '14:52', JSON.stringify(hourProgress));
        closeX();
    }
});

test('a throwing onProgress does not stop the hour', async () => {
    await open({ onProgress: () => { throw new Error('boom'); } });
    play(QUIET);
    assert.ok(q('.epr-tc-end'));
    closeX();
    errors.length = 0;
});

test('no unexpected errors', () => {
    assert.deepEqual(errors, []);
});
