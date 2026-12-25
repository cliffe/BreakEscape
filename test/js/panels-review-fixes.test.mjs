// Review R1 of the phone panels: which events a "More below" label takes, how it listens, the password
// sign-in's listeners, the PIN pad's copy of a wrong-code line, and Steady hand on a sideways dusting step.
// PANELS_PUB points at another copy of public/break_escape. Run with: node test/js/panels-review-fixes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};
const pub = process.env.PANELS_PUB || join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const root = mkdtempSync(join(tmpdir(), 'panels-fix-'));
cpSync(join(pub, 'js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.Image = class {};
window.matchMedia = () => ({ matches: true });
const imp = p => import(pathToFileURL(join(root, 'js', p)).href);
const { scrollOnWhenTapped } = await imp('utils/scroll-cue.js');
const { PasswordMinigame } = await imp('minigames/password/password-minigame.js');
const { PinMinigame } = await imp('minigames/pin/pin-minigame.js');
const { DustingMinigame, foggyCoach } = await imp('minigames/dusting/dusting-game.js');

// ── "More below" labels ──────────────────────────────────────────────────────

// A panel holding a box (1000px in a 300px view) with the label outside it, and something beside them
function panel({ inside = false } = {}) {
    const rootEl = document.createElement('div'), box = document.createElement('div'),
        cue = document.createElement('div'), other = document.createElement('div');
    (inside ? box : rootEl).appendChild(cue);
    rootEl.append(box, other);
    document.body.appendChild(rootEl);
    let top = 0;
    Object.defineProperties(box, {
        clientHeight: { get: () => 300 }, scrollHeight: { get: () => 1000 },
        scrollTop: { get: () => top, set: v => { top = Math.max(0, Math.min(v, 700)); } }
    });
    box.scrollBy = ({ top: d }) => { box.scrollTop = top + d; };
    const added = [];
    for (const el of [rootEl, cue]) {
        const add = el.addEventListener.bind(el);
        el.addEventListener = (type, fn, opts) => { added.push({ el, type, passive: !!opts?.passive }); add(type, fn, opts); };
    }
    const stop = scrollOnWhenTapped(box, cue, { root: rootEl });
    const got = [];
    const hear = type => got.push(type);
    for (const t of ['pointerup', 'mouseup', 'touchend', 'click']) document.addEventListener(t, e => { if (rootEl.contains(e.target)) hear(e.type); });
    return { rootEl, box, cue, other, stop, got, added };
}
function fire(el, type, { x = 10, y = 10, pointerType = 'mouse', detail = 1, ...more } = {}) {
    const ev = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail });
    for (const [k, v] of Object.entries({ pointerType, ...more })) Object.defineProperty(ev, k, { value: v });
    el.dispatchEvent(ev);
    return ev;
}

test('MINOR 1: a drag that began elsewhere keeps its end events on the label', () => {
    const p = panel();
    fire(p.other, 'pointerdown', { x: 300, y: 300 });
    fire(p.other, 'mousedown', { x: 300, y: 300 });
    for (const t of ['pointerup', 'mouseup', 'touchend', 'click']) fire(p.cue, t);
    assert.deepEqual(p.got, ['pointerup', 'mouseup', 'touchend', 'click']);
    assert.equal(p.box.scrollTop, 0);
    // begun outside the panel altogether: nothing heard of it
    p.got.length = 0;
    fire(p.cue, 'pointerup');
    fire(p.cue, 'mouseup');
    assert.deepEqual(p.got, ['pointerup', 'mouseup']);
    p.stop();
});

test('MINOR 1: a press on the label is still taken whole, and a click with no press scrolls', () => {
    const p = panel();
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) fire(p.cue, t);
    assert.deepEqual(p.got, []);
    assert.ok(p.box.scrollTop > 0);
    const q = panel();
    fire(q.other, 'pointerdown', { x: 300, y: 300 });
    fire(q.other, 'pointerup', { x: 300, y: 300 });
    fire(q.cue, 'click', { detail: 0 });
    assert.ok(q.box.scrollTop > 0, 'keyboard or script click');
    p.stop(); q.stop();
});

test('MINOR 1: straight after a tap, a drag from elsewhere still ends where it is let go', () => {
    const p = panel();
    for (const t of ['pointerdown', 'pointerup', 'click']) fire(p.cue, t, { x: 10, y: 10 });
    p.got.length = 0;
    fire(p.other, 'pointerdown', { x: 300, y: 300 });
    fire(p.other, 'pointerup', { x: 20, y: 20 });
    assert.deepEqual(p.got, ['pointerup']);
    p.stop();
});

test('MINOR 3: a moving pointer with no drag under way costs no style lookup', () => {
    const p = panel();
    let looks = 0;
    const real = window.getComputedStyle;
    window.getComputedStyle = (...a) => { looks++; return real.apply(window, a); };
    for (let i = 0; i < 5; i++) { fire(p.other, 'pointermove'); fire(p.cue, 'pointermove'); }
    window.getComputedStyle = real;
    assert.equal(looks, 0);
    p.stop();
});

test('MINOR 4: the root listens passively except where it cancels, and takes no wheel', () => {
    const p = panel();
    const of = el => p.added.filter(a => a.el === el);
    assert.deepEqual(of(p.rootEl).filter(a => !a.passive).map(a => a.type).sort(), ['click', 'dblclick', 'mousedown']);
    assert.ok(!of(p.rootEl).some(a => a.type === 'wheel'));
    assert.ok(of(p.cue).length && of(p.cue).every(a => !a.passive));
    // a finger on an outside label still drags the box
    fire(p.cue, 'pointerdown', { y: 100, pointerType: 'touch' });
    const move = fire(p.cue, 'pointermove', { y: 40, pointerType: 'touch' });
    assert.equal(p.box.scrollTop, 60);
    assert.ok(move.defaultPrevented);
    p.stop();
});

test('MINOR 5: a wheel on the label counts in pixels, lines or pages', () => {
    for (const [deltaMode, deltaY, want] of [[0, 40, 40], [1, 3, 48], [2, 1, 300]]) {
        const p = panel();
        const ev = fire(p.cue, 'wheel', { deltaMode, deltaY });
        assert.equal(p.box.scrollTop, want, `deltaMode ${deltaMode}`);
        assert.ok(ev.defaultPrevented);
        p.stop();
    }
});

// ── Password sign-in ─────────────────────────────────────────────────────────

test('MINOR 2: drawing the sign-in again does not pile listeners on the frame, and closing takes them off', () => {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
    window.pcSessions = { signIn: async () => ({ ok: false }) };
    window.playUISound = () => {};
    const mg = new PasswordMinigame(document.getElementById('mg'), {
        title: 'PC', lockable: { scenarioData: { id: 'pc' } }, type: 'item',
        signIn: { pcId: 'pc', pcName: 'PC', picker: 'accounts', current: null, remote: { host: 'files' },
            tiles: [{ username: 'sokafor', displayName: 'Sam Okafor' }, { username: 'ishaw', displayName: 'Ian Shaw' }] }
    });
    window.MinigameFramework.currentMinigame = mg;
    mg.init();
    mg.start();
    const frame = mg.gameContainer, live = new Map();
    const add = frame.addEventListener.bind(frame), remove = frame.removeEventListener.bind(frame);
    const capture = o => o === true || !!o?.capture;
    frame.addEventListener = (t, fn, o) => { if (capture(o)) live.set(fn, (live.get(fn) || new Set()).add(t)); add(t, fn, o); };
    frame.removeEventListener = (t, fn, o) => { live.get(fn)?.delete(t); remove(t, fn, o); };
    const count = () => [...live.values()].reduce((n, s) => n + s.size, 0);
    mg.initSignIn();
    const once = count();
    assert.ok(once > 0);
    mg.initSignIn();
    mg.initSignIn();
    assert.equal(count(), once);
    mg._ending = true;
    mg.cleanup();
    assert.equal(count(), 0);
});

// ── PIN pad: the copy of a wrong-code line ───────────────────────────────────

function pad() {
    let slotTop = -30;
    const box = (top, height) => ({ getBoundingClientRect: () => ({ top: top(), bottom: top() + height, left: 0, width: 400 }) });
    const float = { hidden: true, style: {}, className: '', textContent: '', appendChild() {}, parentNode: box(() => 60, 62) };
    const pin = Object.create(PinMinigame.prototype);
    Object.assign(pin, { messageFloatElement: float, messageSlotElement: box(() => slotTop, 32), gameContainer: box(() => 20, 330),
        messageLineElement: { textContent: '', appendChild() {} }, isLocked: false, checkPending: false, currentInput: '' });
    return { pin, float, slot: v => { slotTop = v; } };
}
function clocked(fn) {
    const real = Date.now;
    let now = 1000;
    Date.now = () => now;
    try { fn(ms => { now += ms; }); } finally { Date.now = real; }
}

test('MAJOR: a scroll under way does not clear the copy; a scroll after 1.5 s does, for good', () => clocked(wait => {
    const { pin, float } = pad();
    pin.showPinMessage('Wrong PIN.', 'wrong');
    wait(1400);
    pin.syncMessageFloat({ scrolled: true });
    assert.equal(float.hidden, false);
    wait(200);
    pin.syncMessageFloat();
    assert.equal(float.hidden, false, 'time alone, or a resize, leaves it');
    pin.syncMessageFloat({ scrolled: true });
    assert.equal(float.hidden, true);
    pin.syncMessageFloat({ scrolled: true });
    assert.equal(float.hidden, true);
    pin.showPinMessage('Wrong PIN.', 'wrong');
    assert.equal(float.hidden, false, 'the next wrong code shows again');
}));

test('MAJOR: the row coming back into view, DEL or ENTER clears the copy', async () => {
    const a = pad();
    a.pin.showPinMessage('Wrong PIN.', 'wrong');
    a.slot(100);
    a.pin.syncMessageFloat({ scrolled: true });
    a.slot(-30);
    a.pin.syncMessageFloat({ scrolled: true });
    assert.equal(a.float.hidden, true, 'seen on its own row');
    for (const key of ['handleBackspace', 'handleEnter']) {
        const b = pad();
        b.pin.showPinMessage('Wrong PIN.', 'wrong');
        await b.pin[key]();
        assert.equal(b.float.hidden, true, key);
    }
});

// ── Dusting: Steady hand on a sideways phone ─────────────────────────────────

function dusting({ short = true, step = 'dust', foggy = 0 } = {}) {
    const fb = { textContent: '' }, dyn = {};
    const any = () => ({ textContent: '', style: {}, dataset: {}, querySelector: () => ({}) });
    const g = Object.create(DustingMinigame.prototype);
    Object.assign(g, {
        step, tool: 'fine', toolStrokes: 0, powder: 'black', surfaceId: 'glass', advice: '', message: '', steady: true, puffMode: false,
        tape: { coverage: () => 0.2 }, _currentQuality: () => 0.5,
        metrics: { coverage: 0.2, foggy, clarity: 0.5 }, diff: { minCoverage: 0.45 },
        statusEl: { textContent: '' }, panel: { querySelector: s => (s.includes('"feedback"') ? fb : (dyn[s] = dyn[s] || any())) },
        root: { classList: { contains: c => short && c === 'dusting-short' }, querySelectorAll: () => [] }
    });
    return { g, fb };
}
const ON = 'Steady hand on: powder fogs half as fast.';

test('MINOR 6: the toggle is explained on the visible line, until something else is to be said', () => {
    for (const step of ['dust', 'lift', 'compare']) {
        const { g, fb } = dusting({ step });
        g._sayToggle(ON);
        g._refreshDynamic();
        assert.equal(fb.textContent, ON, step);
    }
    const a = dusting();
    a.g._sayToggle(ON);
    a.g._countStroke();
    a.g._refreshDynamic();
    assert.notEqual(a.fb.textContent, ON, 'a new stroke ends it');
    const b = dusting();
    b.g._sayToggle(ON);
    b.g.metrics.foggy = 0.3;
    b.g._refreshDynamic();
    assert.equal(b.fb.textContent, foggyCoach(0.2, 0.45), 'a new warning is not hidden by it');
    b.g.metrics.foggy = 0;
    b.g._refreshDynamic();
    assert.notEqual(b.fb.textContent, ON, 'nor does it come back');
    const c = dusting({ short: false });
    c.g._sayToggle(ON);
    c.g._refreshDynamic();
    assert.notEqual(c.fb.textContent, ON, 'desktop and upright keep the status line');
});

test('MINOR 6: the foggy print hint names Steady hand on a sideways phone while it is off', () => {
    const tip = /Tick Steady hand for gentler powder\./;
    for (const [short, steady, want] of [[true, false, true], [true, true, false], [false, false, false]]) {
        const { g, fb } = dusting({ short, foggy: 0.3 });
        g.steady = steady;
        g._refreshDynamic();
        assert.equal(tip.test(fb.textContent), want, `short ${short} steady ${steady}`);
    }
});
