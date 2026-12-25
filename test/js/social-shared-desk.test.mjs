// Shared desk (caepfix ca17): the look-round model, the scene (jsdom, real framework) and the softened
// per-message score line (labels.cardScore / cardScoreNone, messageScoreLine).
// Run with: node test/js/social-shared-desk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-shared-desk-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/shared-desk/shared-desk-model.js', 'minigames/shared-desk/shared-desk-minigame.js',
    'minigames/shared-desk/shared-desk-week-model.js', 'minigames/shared-desk/shared-desk-week-minigame.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'ui/modal-stack.js',
    'utils/pc-monitor.js', 'systems/global-writer.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'systems/phish-rules.js'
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
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(' '));
window.eventDispatcher = { emit() {} };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const M = await load('minigames/shared-desk/shared-desk-model.js');
const { SharedDeskMinigame } = await load('minigames/shared-desk/shared-desk-minigame.js');
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { messageScoreLine } = await load('minigames/inbox-triage/triage-flags.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });
FW.registerScene('shared-desk', SharedDeskMinigame);

const raw = () => ({
    layers: [{ id: 'conv', label: 'The converter' }, { id: 'prot', label: 'Protection' }, { id: 'sign', label: 'Sign-in' }],
    items: [
        { id: 'conv', kind: 'app', label: 'Converter', look: 'It is running as the dispatcher.', zone: 'taskbar', finds: ['conv'] },
        { id: 'av', kind: 'app', label: 'Shield', look: 'Paused.', zone: 'taskbar', finds: ['prot', 'nope'] },
        { id: 'note', kind: 'note', label: 'Post-it', look: 'A password.', zone: 'note', finds: ['sign'], send: true },
        { id: 'inv', kind: 'file', label: 'invoice.xlsx', look: 'Money.', send: true },
        { id: 'inv', kind: 'file', label: 'dup', look: 'dup' },
        { id: 'bad', kind: 'file', label: 'no look' }
    ],
    prizes: [{ item: 'note', lands: true, summary: 'The note let you in.' }, { item: 'inv', summary: 'A dull file.' },
        { item: 'ghost', lands: true, summary: 'x' }, { item: 'inv' }],
    leave: { label: 'Log off', summary: 'You left with nothing.' },
    summaryLast: 'Last line.', summaryFooter: 'Footer line.', trackerLabel: 'Ways in found'
});

// ---- model -------------------------------------------------------------------------------------
test('cleanLookConfig drops bad rows, unknown layers and prizes for unknown items', () => {
    const c = M.cleanLookConfig(raw());
    assert.deepEqual(c.items.map((i) => i.id), ['conv', 'av', 'note', 'inv']);
    assert.deepEqual(c.items[1].finds, ['prot'], 'unknown layer ids are dropped');
    assert.equal(c.items[3].zone, 'desktop');
    assert.equal(c.items[3].send, true);
    assert.deepEqual(c.prizes.map((p) => p.item), ['note', 'inv']);
    assert.equal(c.prizes[1].lands, false);
    assert.equal(c.text.sendLabel, M.DEFAULT_LOOK_TEXT.sendLabel);
});
test('cleanLookConfig returns null without items or prizes, and for non-objects', () => {
    assert.equal(M.cleanLookConfig(null), null);
    assert.equal(M.cleanLookConfig([]), null);
    assert.equal(M.cleanLookConfig({ items: [], prizes: [] }), null);
    const r = raw(); r.prizes = [];
    assert.equal(M.cleanLookConfig(r), null);
});
test('lookAt records the look once and collects layers; unknown ids do nothing', () => {
    const s = M.createLookState(M.cleanLookConfig(raw()));
    assert.equal(M.lookAt(s, 'zzz'), null);
    assert.equal(M.lookAt(s, 'conv').id, 'conv');
    M.lookAt(s, 'conv');
    M.lookAt(s, 'av');
    assert.deepEqual(s.looked, ['conv', 'av']);
    assert.deepEqual(s.found, ['conv', 'prot']);
});
test('trackerState counts found layers of the total', () => {
    const s = M.createLookState(M.cleanLookConfig(raw()));
    assert.deepEqual([M.trackerState(s).found, M.trackerState(s).total], [0, 3]);
    M.lookAt(s, 'note');
    const t = M.trackerState(s);
    assert.equal(t.found, 1);
    assert.deepEqual(t.pips.map((p) => p.found), [false, false, true]);
});
test('canSend needs a sendable, looked-at item and an open visit', () => {
    const s = M.createLookState(M.cleanLookConfig(raw()));
    assert.equal(M.canSend(s, 'note'), false, 'not looked at yet');
    M.lookAt(s, 'note');
    assert.equal(M.canSend(s, 'note'), true);
    assert.equal(M.canSend(s, 'conv'), false, 'not sendable');
    assert.equal(M.sendFile(s, 'conv'), null);
    assert.equal(M.sendFile(s, 'note').lands, true);
    assert.equal(M.canSend(s, 'note'), false, 'one send only');
    assert.equal(M.sendFile(s, 'note'), null);
    assert.equal(M.lookAt(s, 'av'), null, 'the visit is over');
    assert.equal(M.leaveEmpty(s), null);
});
test('leaveEmpty ends the visit with nothing; none without a leave control', () => {
    const s = M.createLookState(M.cleanLookConfig(raw()));
    assert.equal(M.leaveEmpty(s).kind, 'leave');
    const r = raw(); delete r.leave;
    assert.equal(M.leaveEmpty(M.createLookState(M.cleanLookConfig(r))), null);
});
test('summaryLines is the pick, then the shared last line and footer', () => {
    const s = M.createLookState(M.cleanLookConfig(raw()));
    assert.deepEqual(M.summaryLines(s), []);
    M.lookAt(s, 'inv'); M.sendFile(s, 'inv');
    assert.deepEqual(M.summaryLines(s), ['A dull file.', 'Last line.', 'Footer line.']);
});
test('lookResult: finished only with an outcome; landed only for a landing prize', () => {
    const s = M.createLookState(M.cleanLookConfig(raw()));
    assert.deepEqual(M.lookResult(s, true), { finished: false, landed: false });
    M.lookAt(s, 'note'); M.sendFile(s, 'note');
    assert.deepEqual(M.lookResult(s, false), { finished: false, landed: true });
    assert.deepEqual(M.lookResult(s, true), { finished: true, landed: true });
});

// ---- the scene ---------------------------------------------------------------------------------
let writes;
const open = async (extra = {}) => {
    document.body.innerHTML = '';
    writes = [];
    const results = [];
    await FW.startMinigame('shared-desk', null, {
        ...raw(), landedGlobal: 'e17_landed', unsafeBeats: [], write: (n, v) => writes.push([n, v]),
        onComplete: (ok, r) => results.push([ok, r]), ...extra
    });
    return { scene: FW.currentMinigame, results };
};
const q = (sel) => document.querySelector(sel);
const click = (sel) => q(sel).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));

test('the scene opens on the intro, a tracker at 0 of 3 and every item as a button', async () => {
    const { scene } = await open();
    assert.equal(q('.shd-tracker-count').textContent, 'Ways in found 0 of 3');
    assert.equal(document.querySelectorAll('.shd-item').length, 4);
    assert.equal(q('.shd-panel .shd-hint').textContent, M.DEFAULT_LOOK_TEXT.pickLabel);
    assert.equal(document.querySelectorAll('.shd-pip.shd-found').length, 0);
    scene.cleanup?.();
});
test('look round: the tracker moves, the pip is named once found, Send shows only on a sendable item', async () => {
    const { scene } = await open();
    click('[data-item-id="conv"]');
    assert.equal(q('.shd-tracker-count').textContent, 'Ways in found 1 of 3');
    assert.equal(q('.shd-pip.shd-found').textContent, 'The converter');
    assert.equal(q('.shd-line').textContent, 'It is running as the dispatcher.');
    assert.equal(q('.shd-send'), null);
    click('[data-item-id="note"]');
    assert.ok(q('.shd-send'));
    assert.equal(q('.shd-tracker-count').textContent, 'Ways in found 2 of 3');
    assert.equal(scene.getTestState().sharedDesk.looked.length, 2);
    scene.cleanup?.();
});
test('send shows the summary with the footer and locks the desk; the finish button writes the global, true', async () => {
    const { scene, results } = await open();
    click('[data-item-id="note"]');
    click('.shd-send');
    assert.deepEqual([...document.querySelectorAll('.shd-summary .shd-line')].map((n) => n.textContent),
        ['The note let you in.', 'Last line.', 'Footer line.']);
    assert.ok([...document.querySelectorAll('.shd-item')].every((b) => b.disabled));
    assert.deepEqual(writes, [], 'nothing is written before the summary button');
    click('.shd-finish');
    assert.deepEqual(writes, [['e17_landed', true]]);
    assert.equal(results[0][0], true);
    assert.equal(results[0][1].finished, true);
});
test('ca17 R1205 Major 1: a look line and the send summary scroll into view; the opening intro does not', async () => {
    const { scene } = await open();
    const calls = [];
    window.HTMLElement.prototype.scrollIntoView = function (opts) { calls.push([this.className, opts]); };
    try {
        assert.equal(calls.length, 0, 'the opening intro is left where it is');
        click('[data-item-id="note"]');                    // a look line
        assert.equal(calls.length, 1);
        assert.match(calls[0][0], /shd-panel/);
        assert.equal(calls[0][1].block, 'nearest');        // ca17 R1205 minor 4: 'nearest' keeps the desk icons in view

        click('.shd-send');                                // the summary
        assert.equal(calls.length, 2);
        assert.match(calls[1][0], /shd-summary/);
    } finally { delete window.HTMLElement.prototype.scrollIntoView; }
    scene.cleanup?.();
});
test('a send that does not land finishes without writing', async () => {
    const { results } = await open();
    click('[data-item-id="inv"]'); click('.shd-send'); click('.shd-finish');
    assert.deepEqual(writes, []);
    assert.equal(results[0][1].finished, true);
    assert.equal(results[0][1].landed, false);
});
test('log off with nothing finishes without writing and says so', async () => {
    const { results } = await open();
    click('.shd-leave');
    assert.equal(q('.shd-done').textContent, M.DEFAULT_LOOK_TEXT.leaveDone);
    click('.shd-finish');
    assert.deepEqual(writes, []);
    assert.equal(results[0][1].finished, true);
});
test('X before the summary closes unfinished and writes nothing', async () => {
    const { scene, results } = await open();
    click('[data-item-id="note"]'); click('.shd-send');
    scene.requestClose();
    assert.deepEqual(writes, []);
    assert.equal(results[0][1].finished, false, 'X on the summary is still unfinished');
});
test('X is the themed monitor close, there is no Cancel, and the scene is framed', async () => {
    const { scene } = await open();
    assert.equal(SharedDeskMinigame.framed, true);
    assert.ok(q('.minigame-close-button, .se-overlay-close'));
    assert.ok(![...document.querySelectorAll('button')].some((b) => /cancel/i.test(b.textContent)));
    scene.cleanup?.();
});
test('hostile text goes in as text, never markup', async () => {
    const r = raw();
    r.items[0].label = '<img src=x onerror=alert(1)>';
    r.items[0].look = '<b>bold</b>';
    r.items[0].kind = '"><script>x</script>';
    const { scene } = await open(r);
    click('[data-item-id="conv"]');
    assert.equal(document.querySelector('.shd-root img, .shd-root b, .shd-root script'), null);
    assert.match(q('.shd-line').textContent, /<b>bold<\/b>/);
    scene.cleanup?.();
});
test('a config that cannot run shows a plain line and still closes with finished false', async () => {
    const { scene, results } = await open({ items: [], prizes: [] });
    assert.match(q('.shd-error').textContent, /not set up/);
    scene.requestClose();
    assert.equal(results[0][1].finished, false);
});
test('the harness saw no console errors', () => { assert.deepEqual(errors, []); });

// ---- the softened score line (29c7719ad) --------------------------------------------------------
test('messageScoreLine: default, template, none label and its fallbacks', () => {
    assert.equal(messageScoreLine(undefined, 40), 'Score for this message: 40 of 100');
    assert.equal(messageScoreLine({}, 0), 'Score for this message: 0 of 100');
    const labels = { cardScore: 'Points on this message: {score} of 100', cardScoreNone: 'No points on this one.' };
    assert.equal(messageScoreLine(labels, 75), 'Points on this message: 75 of 100');
    assert.equal(messageScoreLine(labels, 0), 'No points on this one.');
    assert.equal(messageScoreLine({ cardScore: 'Got {score}, {score}' }, 0), 'Got 0, 0', 'no none label: the template at zero');
    assert.equal(messageScoreLine({ cardScoreNone: 'No points.' }, 30), 'Score for this message: 30 of 100', 'none label only applies at 0');
    assert.equal(messageScoreLine({ cardScore: '', cardScoreNone: 5 }, 0), 'Score for this message: 0 of 100', 'empty and non-string labels are ignored');
});
