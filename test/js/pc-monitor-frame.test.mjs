// UX slice 2c: the one PC monitor frame (utils/pc-monitor.js, css/pc-monitor.css) and NPC
// headshots (utils/npc-headshot.js). Frame sizing at 1400x1000, 800x600, 915x412 and
// 390x844; the post-it's place on the frame; the headshot path and its fallback; and the
// same frame for a PC's sign-in screen and its desktop. The real password-minigame.js,
// container-minigame.js and base-minigame.js run against jsdom.
// Run with: node test/js/pc-monitor-frame.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = (name) => readFileSync(join(here, '../../public/break_escape/css', name), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'pc-monitor-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('config.js', 'export const ASSETS_PATH = "/break_escape/assets";\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
put('systems/inventory.js', 'export async function addToInventory() { return { ok: true }; }\nexport function removeFromInventory() {}\nexport function inventoryImageKey(d) { return d?.type; }\n');
for (const rel of ['utils/escape-html.js', 'utils/computer-keywords.js', 'utils/author-html.js', 'utils/lock-scope-refusal.js',
    'utils/pc-monitor.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'minigames/framework/base-minigame.js',
    'minigames/container/container-item-image.js', 'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js',
    'utils/remote-host-text.js', 'utils/compromise-bolt.js', 'minigames/password/password-minigame.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js', 'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'minigames/text-file/text-file-minigame.js',
    'minigames/notes/notes-minigame.js', 'utils/note-markdown.js', 'systems/notice-style.js', 'utils/test-state-text.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { pcMonitorMetrics, pcViewSpace, mountPcMonitor, resetPostitHeights, keptPostitHeight, keepPostitHeight, keptPostitCount, cssZoomOf, PC_BEZEL, PC_SCREEN_ASPECT, PC_PORTRAIT_ASPECT, PC_SCREEN_MIN,
    PC_POSTIT_GAP, PC_POSTIT_CLEAR, PC_FRAME_EDGE, PC_POSTIT_BUTTON_LABEL, pcPostitButtonHtml } = await imp('utils/pc-monitor.js');
const { headshotKeys, headshotCandidates, headshotUrl, characterKey, noteMissingHeadshot, resetMissingHeadshots, npcRecordFor, applyHeadshotBox } = await imp('utils/npc-headshot.js');
const { PasswordMinigame, applyTilePortrait } = await imp('minigames/password/password-minigame.js');
const { ContainerMinigame } = await imp('minigames/container/container-minigame.js');
const { PcSessions } = await imp('systems/pc-sessions.js');
const { TextFileMinigame, pcScreenOf, returnToTextFileAfterNotes } = await imp('minigames/text-file/text-file-minigame.js');
const { startNotesMinigame } = await imp('minigames/notes/notes-minigame.js');
const { centreOnWholePixels } = await imp('minigames/container/container-minigame.js');
const { computerDevice } = await imp('utils/computer-keywords.js');
const { PC_DEVICES } = await imp('utils/pc-monitor.js');

const SIZES = [[1400, 1000], [800, 600], [915, 412], [390, 844]];
// The note keeps a lone "/" with the word before it by a no-break space; compare as plain text
const plain = (t) => String(t ?? '').replace(/\u00a0/g, ' ');
const settle = (ms = 0) => new Promise(r => setTimeout(r, ms));

// ── Sizing ───────────────────────────────────────────────────────────────────

test('the frame fits inside the window at every listed size, with the room for the hanging post-it', () => {
    for (const [w, h] of SIZES) {
        const m = pcMonitorMetrics(w, h);
        assert.ok(m.left >= 0 && m.top >= 0, `${w}x${h}: on screen`);
        assert.ok(m.left + m.width <= w, `${w}x${h}: no overflow to the right (${m.left}+${m.width})`);
        assert.ok(m.top + m.height + m.bezel.hang <= h, `${w}x${h}: no overflow below (${m.top}+${m.height}+${m.bezel.hang})`);
        for (const v of [m.left, m.top, m.width, m.height, m.screen.width, m.screen.height]) {
            assert.equal(Number.isInteger(v), true, `${w}x${h}: whole pixels (${v})`);
        }
        // The monitor is the screen plus the bezel strips and the 2px edges
        assert.equal(m.width, m.screen.width + 2 * m.bezel.side + 4 * PC_FRAME_EDGE);
        assert.equal(m.height, m.screen.height + m.bezel.top + m.bezel.chin + 4 * PC_FRAME_EDGE);
        // The X (32px) fits in the top strip with 2px clear above and below, inside the frame
        assert.ok(m.bezel.top >= 32 + 4, `${w}x${h}: the X fits in the top strip`);
    }
});

test('the frame grows to fill the space: large at 1400x1000, near full width at 800x600', () => {
    const big = pcMonitorMetrics(1400, 1000);
    assert.deepEqual(big.screen, { width: 1120, height: 700 }, 'capped at 1120x700');
    assert.equal(big.compact, false);
    const mid = pcMonitorMetrics(800, 600);
    assert.equal(mid.compact, false);
    assert.ok(mid.width >= 800 - 2 * PC_BEZEL.full.gutter - 2, `800x600: as wide as the gutters allow (${mid.width})`);
});

test('a landscape window keeps the 16:10 screen; a portrait phone gets a portrait monitor', () => {
    for (const [w, h] of [[1400, 1000], [800, 600], [915, 412]]) {
        const m = pcMonitorMetrics(w, h);
        assert.ok(Math.abs(m.screen.width / m.screen.height - PC_SCREEN_ASPECT) < 0.02, `${w}x${h}: 16:10 (${m.screen.width}x${m.screen.height})`);
    }
    const phone = pcMonitorMetrics(390, 844);
    assert.ok(phone.screen.height > phone.screen.width, 'portrait');
    assert.ok(phone.screen.width / phone.screen.height >= PC_PORTRAIT_ASPECT - 0.01, 'no taller than 10:16');
    // R1 m10: the 10:16 cap uses the phone's height (about 342x546, was 342x456)
    assert.ok(phone.screen.height >= 540, `the phone's height is used (${phone.screen.width}x${phone.screen.height})`);
});

test('short and narrow windows use the compact bezel, with sensible minimums', () => {
    assert.equal(pcMonitorMetrics(915, 412).compact, true);
    assert.equal(pcMonitorMetrics(390, 844).compact, true);
    // R1 m1: a portrait phone is narrow, not short; a phone on its side is short
    assert.deepEqual([pcMonitorMetrics(390, 844).narrow, pcMonitorMetrics(390, 844).short], [true, false]);
    assert.deepEqual([pcMonitorMetrics(915, 412).narrow, pcMonitorMetrics(915, 412).short], [false, true]);
    assert.deepEqual([pcMonitorMetrics(800, 600).narrow, pcMonitorMetrics(800, 600).short], [false, false]);
    for (const [w, h] of [[915, 412], [390, 844]]) {
        const m = pcMonitorMetrics(w, h);
        assert.ok(m.screen.width >= PC_SCREEN_MIN.width, `${w}x${h}: at least ${PC_SCREEN_MIN.width} wide`);
        assert.ok(m.screen.height >= PC_SCREEN_MIN.height, `${w}x${h}: at least ${PC_SCREEN_MIN.height} tall`);
    }
    // A window too small for the minimum still never overflows
    const tiny = pcMonitorMetrics(300, 260);
    assert.ok(tiny.left + tiny.width <= 300 && tiny.top + tiny.height + tiny.bezel.hang <= 260, 'tiny window: still inside');
});

// ── The post-it ──────────────────────────────────────────────────────────────

test('the chin button is labelled Add Postit to notepad, and the note leaves it room at every size', () => {
    assert.equal(PC_POSTIT_BUTTON_LABEL, 'Add Postit to notepad');
    const probe = document.createElement('div');
    probe.innerHTML = pcPostitButtonHtml();
    assert.equal(probe.textContent.trim(), 'Add Postit to notepad', 'the html carries the label as one line of text');
    assert.equal(probe.querySelectorAll('.pc-postit-label > span').length, 2, 'two spans a compact frame can stack');
    assert.notEqual(PC_POSTIT_BUTTON_LABEL, 'Add to Notepad');
    // The chin's real width (measured in the page) is what the note leaves room for
    for (const [w, h] of SIZES) {
        for (const chinRoom of [130, 160, 254]) {
            const m = pcMonitorMetrics(w, h, { chinRoom });
            const noteEnd = m.postit.left + m.postit.maxWidth;
            const floor = m.postit.left + 96;
            assert.ok(noteEnd <= Math.max(m.width - chinRoom, floor), `${w}x${h} room ${chinRoom}: the note ends (${noteEnd}) before the chin's right part (${m.width - chinRoom})`);
        }
    }
    // A bigger measured room narrows the note; none given falls back to the stored estimate
    assert.ok(pcMonitorMetrics(390, 844, { chinRoom: 200 }).postit.maxWidth < pcMonitorMetrics(390, 844, { chinRoom: 120 }).postit.maxWidth);
});

test('the chin button and the note: the CSS stacks the label on compact frames, and a long word wraps inside the note', () => {
    const sheet = css('pc-monitor.css');
    const rule = (sel) => (sheet.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')) || [])[1] || '';
    const note = rule('.pc-monitor > .postit-note.pc-monitor-postit');
    assert.ok(!/min-width:\s*min-content/.test(note), 'min-content no longer lets the note beat its max-width');
    assert.ok(/overflow-wrap:\s*anywhere/.test(sheet), 'a word wider than the room wraps rather than overflows');
    assert.match(rule('.pc-monitor[data-compact] .pc-postit-label > span'), /display:\s*block/, 'two lines on a compact or narrow frame');
    assert.match(rule('.pc-postit-label'), /white-space:\s*nowrap/, 'one line on a full frame');
});

test('update() lays the note out at the chin\'s measured width and sizes the chin by the larger of note and button, with the stale fallback in place (UI quick R2 M1)', () => {
    // jsdom has no layout, so the page's measurements are stubbed: the chin's buttons are
    // 90, 125 or 170px wide, the light is hidden (a phone) or 6px (a short frame), the button
    // is 44px tall, and the note's height FOLLOWS the width it is given (style.maxWidth), as a
    // real note's does. The mount's first update() ran before these stubs, so the fallback
    // reserve is what the first pass of the next update() would use without a carried room.
    for (const [w, h, ledW] of [[390, 844, 0], [360, 740, 0], [915, 412, 6]]) {
        for (const btnW of [90, 125, 170]) {
            const restore = sizeWindow(w, h);
            try {
                document.body.innerHTML = '<div id="mg"><div class="minigame-game-container"></div></div>';
                const container = document.getElementById('mg');
                const scene = { gameContainer: container.querySelector('.minigame-game-container'), container };
                const word = 'Abcdefghijklmnopqrs';
                const parts = mountPcMonitor(scene, { name: 'PC', postitHtml: `<span class="keep-whole">${word}</span>`, pcId: `long_${w}_${btnW}` });
                const noteAt = (maxWidth) => 20 * Math.ceil(1200 / Math.max(1, maxWidth));
                Object.defineProperty(parts.controls, 'offsetWidth', { configurable: true, get: () => btnW });
                Object.defineProperty(parts.controls, 'offsetHeight', { configurable: true, get: () => 44 });
                Object.defineProperty(parts.chin.querySelector('.pc-monitor-led'), 'offsetWidth', { configurable: true, get: () => ledW });
                Object.defineProperty(parts.postit, 'offsetHeight', { configurable: true, get: () => noteAt(parseFloat(parts.postit.style.maxWidth) || 0) });
                parts.update();
                let m = parts.metrics;
                const room = btnW + (ledW ? ledW + 8 : 0) + m.bezel.side + 8;
                const noteRight = m.postit.left + m.postit.maxWidth;
                const tag = `${w}x${h} button ${btnW}`;
                assert.equal(parts.postit.style.maxWidth, `${m.postit.maxWidth}px`);
                assert.ok(noteRight <= Math.max(m.width - room, m.postit.left + 96), `${tag}: the note's right edge (${noteRight}) stops before the button (${m.width - room})`);
                assert.ok(noteRight <= m.width, `${tag}: and inside the bezel`);
                // The chin follows the note at the width it is drawn at now, and the button
                const noteNow = noteAt(m.postit.maxWidth);
                const want = Math.max(44, noteNow + PC_POSTIT_GAP + PC_POSTIT_CLEAR);
                assert.equal(m.bezel.chin, want, `${tag}: chin ${m.bezel.chin} equals max(button, note ${noteNow} + padding) after one update()`);
                // Calling it again changes nothing
                parts.update();
                assert.equal(parts.metrics.bezel.chin, want, `${tag}: a second update() keeps the chin`);
                assert.equal(parts.metrics.postit.maxWidth, m.postit.maxWidth);
                parts.destroy();
            } finally {
                restore();
            }
        }
    }
});

test('the chin button and the share window carry the chin label (UI quick R2 m2)', async () => {
    const restore = sizeWindow(915, 412);
    try {
        window.inventory = { items: [] };
        window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
        window.playUISound = () => {};
        resetPostitHeights();
        document.body.innerHTML = '<div id="mg"></div>';
        const parentLockable = { scenarioData: { id: 'hot_desk', type: 'pc', name: 'Hot desk PC', postitNote: 'Sam: sokafor / x', showPostit: true } };
        const share = new ContainerMinigame(document.getElementById('mg'), {
            title: 'Payroll', containerItem: { scenarioData: { id: 'payroll_share', type: 'network_share', name: '\\\\fs01\\payroll', locked: false }, parentLockable }, contents: []
        });
        window.MinigameFramework.currentMinigame = share;
        await share.init();
        const btn = document.querySelector('.pc-monitor-controls #minigame-notebook-postit');
        assert.ok(btn, 'the share window has the chin button');
        assert.equal(btn.textContent.replace(/\s+/g, ' ').trim(), 'Add Postit to notepad');
        share.cleanup?.();
    } finally {
        restore();
        resetPostitHeights();
    }
});

test('a PC sign-in ended through cleanup() (as endMinigame does) releases the chin and frame-snap ResizeObservers (UI quick R2 m1)', async () => {
    const live = new Set();
    const Real = window.ResizeObserver, RealG = globalThis.ResizeObserver;
    class Counting { constructor() {} observe() { live.add(this); } disconnect() { live.delete(this); } unobserve() {} }
    window.ResizeObserver = globalThis.ResizeObserver = Counting;
    const restore = sizeWindow(915, 412);
    try {
        for (let i = 0; i < 3; i++) {
            const mg = await signInScreen();
            assert.ok(live.size >= 1, 'observers are live while the sign-in is open');
            mg._ending = true; // endMinigame sets this before it calls cleanup()
            mg.cleanup();
            assert.equal(live.size, 0, `open ${i + 1}: cleanup() released it`);
        }
        const d = await desktop();
        assert.ok(live.size >= 1);
        d._ending = true;
        d.cleanup();
        assert.equal(live.size, 0, 'the desktop releases it too');
    } finally {
        restore();
        if (Real) window.ResizeObserver = Real; else delete window.ResizeObserver;
        if (RealG) globalThis.ResizeObserver = RealG; else delete globalThis.ResizeObserver;
    }
});

test('a mid-flow cleanup() (lockout screen) keeps the frame snap and pc-view; the real end releases them (UI quick R3 m1)', async () => {
    const live = new Set();
    const Real = window.ResizeObserver, RealG = globalThis.ResizeObserver;
    class Counting { constructor() {} observe() { live.add(this); } disconnect() { live.delete(this); } unobserve() {} }
    window.ResizeObserver = globalThis.ResizeObserver = Counting;
    const restore = sizeWindow(915, 412);
    try {
        const mg = await signInScreen();
        const before = live.size;
        assert.ok(before >= 1);
        assert.ok(document.querySelector('.pc-monitor-frame, .pc-view') || mg.pcMonitor, 'monitor is up');
        const hadView = !!document.querySelector('.pc-view');
        mg.signInLockedOut?.();
        assert.equal(live.size, before, 'the lockout screen keeps its observers');
        assert.ok(!!document.querySelector('.pc-view') === hadView, 'pc-view stays on the container');
        mg._ending = true;
        mg.cleanup();
        assert.equal(live.size, 0, 'the real end releases them');
    } finally {
        restore();
        if (Real) window.ResizeObserver = Real; else delete window.ResizeObserver;
        if (RealG) globalThis.ResizeObserver = RealG; else delete globalThis.ResizeObserver;
    }
});

test('the post-it sits on the chin: its top just under the screen, in from the left, at every size', () => {
    for (const [w, h] of SIZES) {
        const m = pcMonitorMetrics(w, h);
        const screenBottom = 3 * PC_FRAME_EDGE + m.bezel.top + m.screen.height;
        assert.equal(m.postit.top, screenBottom + PC_POSTIT_GAP, `${w}x${h}: just under the screen's bottom edge`);
        assert.ok(m.postit.top < m.height, `${w}x${h}: its top is on the bezel, not below the monitor`);
        assert.ok(m.postit.left > m.bezel.side, `${w}x${h}: in past the side bezel (${m.postit.left})`);
        assert.ok(m.postit.left + m.postit.maxWidth <= m.width, `${w}x${h}: never past the right edge`);
    }
});

test('R1 M1: the chin holds the note: its bottom edge is on the bezel at every size, for one and two lines', () => {
    // A fixed note height per line count: full 44 (one line) and 64 (two); compact 38 and 54
    for (const [w, h] of SIZES) {
        const compact = pcMonitorMetrics(w, h).compact;
        for (const noteH of compact ? [38, 54] : [44, 64]) {
            const m = pcMonitorMetrics(w, h, { postitHeight: noteH });
            const bottom = m.postit.top + noteH;
            assert.ok(bottom <= m.height - PC_FRAME_EDGE, `${w}x${h} ${noteH}px: the bottom (${bottom}) is inside the outline (${m.height})`);
            assert.ok(bottom >= m.height - 4, `${w}x${h} ${noteH}px: and on the chin, within 4px of the frame's bottom (${bottom} of ${m.height})`);
            assert.equal(m.bezel.chin, Math.max(m.bezel.chin, PC_POSTIT_GAP + noteH + PC_POSTIT_CLEAR));
            assert.ok(m.top + m.height + m.bezel.hang <= h, `${w}x${h} ${noteH}px: still inside the window`);
        }
    }
    // A short note in a tall chin keeps the chin's own height
    const plain = pcMonitorMetrics(1400, 1000, { postitHeight: 20 });
    assert.equal(plain.bezel.chin, PC_BEZEL.full.chin);
});

test('R1 M2: the screen content scales in whole steps: x2 at 1400x1000, x1 at the smaller sizes', () => {
    const want = { '1400x1000': 2, '800x600': 1, '915x412': 1, '390x844': 1 };
    for (const [w, h] of SIZES) {
        const m = pcMonitorMetrics(w, h);
        assert.equal(Number.isInteger(m.uiScale), true);
        assert.equal(m.uiScale, want[`${w}x${h}`], `${w}x${h}`);
    }
    assert.equal(pcMonitorMetrics(1920, 1080).uiScale, 2, 'capped by the 1120x700 screen');
});

test('R2 M3: the space is the container\'s 100dvh box; a pinch zoom or the keyboard\'s pan does not change it', () => {
    const container = { getBoundingClientRect: () => ({ width: 390, height: 844 }) };
    const base = pcViewSpace(container, { innerWidth: 390, innerHeight: 844 });
    assert.deepEqual(base, { width: 390, height: 844 });
    // A pinch at x2: the visual viewport is half the size, the frame is not rebuilt smaller
    const pinched = { innerWidth: 390, innerHeight: 844, visualViewport: { width: 195, height: 422, scale: 2, offsetTop: 0, offsetLeft: 0 } };
    assert.deepEqual(pcViewSpace(container, pinched), base, 'scale 2 gives the same space as scale 1');
    assert.equal(JSON.stringify(pcMonitorMetrics(pcViewSpace(container, pinched).width, pcViewSpace(container, pinched).height)),
        JSON.stringify(pcMonitorMetrics(base.width, base.height)), 'and the same metrics');
    // The iOS keyboard pans the visual viewport: the frame neither moves nor shrinks
    const keyboard = { innerWidth: 390, innerHeight: 844, visualViewport: { width: 390, height: 500, scale: 1, offsetTop: 120, offsetLeft: 0 } };
    assert.deepEqual(pcViewSpace(container, keyboard), base, 'offsetTop 120 leaves it unchanged');
    // With no box yet, the window's size
    assert.deepEqual(pcViewSpace(null, { innerWidth: 800, innerHeight: 600 }), { width: 800, height: 600 });
    const frame = css('pc-monitor.css');
    const rule = frame.slice(frame.indexOf('.minigame-container.pc-view {'), frame.indexOf('}', frame.indexOf('.minigame-container.pc-view {')));
    assert.match(rule, /height: 100vh;\s*height: 100dvh;/, '100dvh with the 100vh fallback first');
});

test('R2 M3: a visual viewport resize or scroll (a pinch, the keyboard) does not rebuild or move a mounted frame', () => {
    document.body.innerHTML = '<div id="vv"><div class="minigame-game-container"></div></div>';
    const container = document.getElementById('vv');
    const scene = { container, gameContainer: container.querySelector('.minigame-game-container') };
    // A view whose visual viewport is a real event target, so a listener on it would run
    const view = new window.EventTarget();
    Object.assign(view, { innerWidth: 800, innerHeight: 600, visualViewport: new window.EventTarget() });
    const parts = mountPcMonitor(scene, { name: 'PC', view });
    const first = parts.metrics;
    const style = parts.root.getAttribute('style');
    view.visualViewport.width = 400;
    view.visualViewport.dispatchEvent(new window.Event('resize'));
    view.visualViewport.dispatchEvent(new window.Event('scroll'));
    assert.equal(parts.metrics, first, 'update did not run again');
    assert.equal(parts.root.getAttribute('style'), style, 'the frame kept its size and place');
    // The window's own resize still updates it (the listener this test relies on is live)
    view.innerWidth = 1400; view.innerHeight = 1000;
    view.dispatchEvent(new window.Event('resize'));
    assert.notEqual(parts.metrics, first, 'a window resize does update');
    parts.destroy();
});

test('R2 m2: cssZoomOf reads currentCSSZoom, else the screen area\'s drawn-to-layout ratio', () => {
    assert.equal(cssZoomOf({ currentCSSZoom: 2 }), 2);
    const area = { offsetWidth: 560, getBoundingClientRect: () => ({ width: 1120 }) };
    const inside = { closest: (sel) => (sel === '.pc-monitor-area' ? area : null) };
    assert.equal(cssZoomOf(inside), 2, 'no currentCSSZoom, a 2:1 rect-to-offset ratio');
    assert.equal(cssZoomOf({ closest: () => null }), 1, 'outside the monitor');
    assert.equal(cssZoomOf(null), 1);
});

// ── Headshots ────────────────────────────────────────────────────────────────

test('headshot keys: an avatar headshot, the world sprite, then the talk stem (v2 first)', () => {
    assert.equal(characterKey('assets/characters/female_blowse_talk.png'), 'female_blowse');
    assert.equal(characterKey('hacker-talk.png'), 'hacker');
    assert.equal(characterKey('assets/characters/agent_hax_v2_headshot.png'), 'agent_hax_v2');
    assert.deepEqual(headshotKeys({ portrait: 'assets/characters/female_blowse_talk.png' }), ['female_blowse_v2', 'female_blowse']);
    assert.deepEqual(headshotKeys({ portrait: 'assets/characters/female_blowse_talk.png', spriteSheet: 'female_blowse_v2' }), ['female_blowse_v2', 'female_blowse']);
    assert.deepEqual(headshotKeys({ avatar: 'assets/characters/david_torres_ko_headshot.png', portrait: 'assets/characters/david_torres_talk.png' }),
        ['david_torres_ko', 'david_torres_v2', 'david_torres']);
    assert.deepEqual(headshotKeys({ avatar: 'assets/npc/avatars/x.png' }), [], 'a non-headshot avatar is not a key');
    assert.equal(headshotUrl('agent_hax_v2'), '/break_escape/assets/characters/agent_hax_v2_headshot.png');
    assert.deepEqual(headshotCandidates({ spriteSheet: 'agent_hax_v2' }), ['/break_escape/assets/characters/agent_hax_v2_headshot.png']);
});

test('the test scenarios\' sign-in NPCs all have a headshot file', () => {
    const chars = join(here, '../../public/break_escape/assets/characters');
    for (const key of ['male_office_worker_v2', 'male_nerd_v2', 'female_blowse_v2', 'agent_hax_v2']) {
        assert.ok(existsSync(join(chars, `${key}_headshot.png`)), key);
    }
});

test('a missing headshot is logged once per key', () => {
    resetMissingHeadshots();
    const logs = [];
    assert.equal(noteMissingHeadshot('ms_okafor', (m) => logs.push(m)), true);
    assert.equal(noteMissingHeadshot('ms_okafor', (m) => logs.push(m)), false);
    assert.equal(noteMissingHeadshot('mr_pryce', (m) => logs.push(m)), true);
    assert.equal(logs.length, 2);
    assert.match(logs[0], /ms_okafor_headshot\.png/);
    // R1 m8: the log names every key tried, the world sprite's first
    assert.equal(noteMissingHeadshot(['mr_pryce_sprite', 'mr_pryce_v2', 'mr_pryce'], (m) => logs.push(m)), true);
    assert.match(logs[2], /none of mr_pryce_sprite_headshot\.png, mr_pryce_v2_headshot\.png, mr_pryce_headshot\.png/);
});

function fakeImage(sizes) {
    return class {
        set src(v) {
            this._src = v;
            const size = sizes[v];
            setTimeout(() => {
                if (size) { this.naturalWidth = size[0]; this.naturalHeight = size[1]; this.onload?.(); }
                else this.onerror?.();
            }, 0);
        }
        get src() { return this._src; }
    };
}

test('a tile shows the headshot at x2, never the talk crop, when the file exists', async () => {
    const el = document.createElement('span');
    const missing = [];
    applyTilePortrait(el, { username: 'lfox', displayName: 'Lena Fox', portrait: 'assets/characters/female_blowse_talk.png' }, fakeImage({
        '/break_escape/assets/characters/female_blowse_v2_headshot.png': [32, 32],
        '/break_escape/assets/characters/female_blowse_talk.png': [256, 256]
    }), { record: null, onMissing: (k) => missing.push(k) });
    await settle(5); await settle(5);
    assert.equal(el.dataset.headshot, 'female_blowse_v2');
    assert.match(el.style.backgroundImage, /female_blowse_v2_headshot\.png/);
    assert.equal(el.style.backgroundSize, '64px 64px', 'the 32px headshot at x2');
    assert.equal(el.dataset.short, 'single', 'and at x1 in the short window');
    assert.deepEqual(missing, []);
});

test('the world sprite from the NPC record picks the headshot', async () => {
    const manager = { npcs: new Map([['ian', { id: 'ian', creds: { username: 'ishaw' }, spriteSheet: 'male_nerd_v2' }]]) };
    assert.equal(npcRecordFor({ username: 'ishaw' }, manager).spriteSheet, 'male_nerd_v2');
    assert.equal(npcRecordFor({ username: 'nobody' }, manager), null);
    const el = document.createElement('span');
    applyTilePortrait(el, { username: 'ishaw', portrait: 'assets/characters/someone_else_talk.png' }, fakeImage({
        '/break_escape/assets/characters/male_nerd_v2_headshot.png': [32, 32]
    }), { record: manager.npcs.get('ian') });
    await settle(5); await settle(5);
    assert.equal(el.dataset.headshot, 'male_nerd_v2');
});

test('no headshot file: the silhouette, never the talk crop, and the key is logged once', async () => {
    const el = document.createElement('span');
    const missing = [];
    applyTilePortrait(el, { username: 'okafor', portrait: 'assets/characters/ms_okafor_talk.png' }, fakeImage({
        '/break_escape/assets/characters/ms_okafor_talk.png': [256, 256]
    }), { record: null, onMissing: (k) => missing.push(k) });
    for (let i = 0; i < 4; i++) await settle(5);
    assert.equal(el.dataset.frame, 'silhouette', 'the silhouette fallback');
    assert.equal(el.dataset.headshot, undefined);
    assert.doesNotMatch(el.style.backgroundImage, /talk/);
    assert.deepEqual(missing, [['ms_okafor_v2', 'ms_okafor']], 'logged once, with every key tried');
    assert.equal(el.dataset.headshotMissing, 'ms_okafor_v2 ms_okafor');
});

test('the desktop bar never crops the talk image: no headshot file hides the box and logs every key', async () => {
    const box = document.createElement('span');
    const missing = [];
    const heard = [];
    const asked = [];
    const Base = fakeImage({ '/break_escape/assets/characters/ms_okafor_talk.png': [256, 256] });
    applyHeadshotBox(box, { spriteSheet: 'ms_okafor_sprite', portrait: 'assets/characters/ms_okafor_talk.png' }, {
        ImageCtor: class extends Base { set src(u) { asked.push(u); super.src = u; } get src() { return super.src; } },
        onMissing: (k) => missing.push(k), onResult: (r) => heard.push(r)
    });
    for (let i = 0; i < 6; i++) await settle(5);
    assert.deepEqual(missing, [['ms_okafor_sprite', 'ms_okafor_v2', 'ms_okafor']], 'every key, the sprite sheet first');
    assert.equal(box.hidden, true, 'hidden: the caller draws the silhouette');
    assert.deepEqual(heard, [null]);
    assert.equal(asked.some(u => /_talk\.png/.test(u)), false, 'the talk image is never loaded');
    // a headshot file wins, at x1
    const shot = document.createElement('span');
    applyHeadshotBox(shot, { spriteSheet: 'male_nerd_v2' }, {
        ImageCtor: fakeImage({ '/break_escape/assets/characters/male_nerd_v2_headshot.png': [32, 32] }), onMissing: () => assert.fail('not missing')
    });
    await settle(5); await settle(5);
    assert.equal(shot.dataset.headshot, 'male_nerd_v2');
    assert.equal(shot.style.backgroundSize, '32px 32px');
});

// ── One frame for sign-in and desktop ────────────────────────────────────────

function sizeWindow(w, h) {
    window.innerWidth = w; window.innerHeight = h;
    // The minigame container fills the window (minigames-framework.css)
    const had = window.HTMLElement.prototype.getBoundingClientRect;
    window.HTMLElement.prototype.getBoundingClientRect = function () {
        if (this.id === 'mg') return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
        return had.call(this);
    };
    return () => { window.HTMLElement.prototype.getBoundingClientRect = had; };
}

function frameBox() {
    const root = document.querySelector('.pc-monitor');
    const screen = document.querySelector('.pc-monitor-screen');
    const note = document.querySelector('.pc-monitor-postit');
    return JSON.stringify({
        root: [root.style.left, root.style.top, root.style.width, root.style.height],
        screen: [screen.style.left, screen.style.top, screen.style.width, screen.style.height],
        note: note ? [note.style.left, note.style.top] : null,
        compact: root.hasAttribute('data-compact')
    });
}

async function signInScreen() {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.playUISound = () => {};
    const mg = new PasswordMinigame(document.getElementById('mg'), {
        title: 'Sign in', postitNote: 'Sam: sokafor / x', showPostit: true,
        signIn: { pcId: 'hot_desk', pcName: 'Hot desk PC', picker: 'accounts', tiles: [{ username: 'sokafor', displayName: 'Sam Okafor', portrait: null, avatar: null }] }
    });
    window.MinigameFramework.currentMinigame = mg;
    mg.init();
    return mg;
}

test('UI PC 2 (E06): the chosen account, the fields, Sign in and the message are one card; the tiles alone show a plain prompt line and no card', async () => {
    const mg = await signInScreen();
    mg.start?.();
    const card = document.querySelector('.pc-screen-area #signin-card.signin-card');
    assert.ok(card, 'one card on the PC screen');
    // Before an account is chosen: the tiles and a plain prompt line; the card is not shown
    assert.equal(card.hidden, true, 'no card (empty frame) on the tiles alone');
    const prompt = document.getElementById('signin-prompt');
    assert.equal(prompt.hidden, false);
    assert.equal(prompt.textContent, 'Choose an account.');
    assert.ok(!card.contains(prompt), 'the prompt sits outside the card');
    assert.ok(!card.contains(document.querySelector('#signin-tiles')), 'the tiles are outside the card');
    document.querySelector('.signin-tile[data-tile-index="0"]').click();
    for (const sel of ['.signin-selected-headshot', '#signin-selected', '#signin-change', '#password-field', '#toggle-password', '#submit-password', '#signin-message']) {
        assert.ok(card.contains(document.querySelector(sel)), `${sel} is in the card`);
    }
    assert.equal(card.hidden, false);
    assert.equal(prompt.hidden, true, 'the prompt line goes once an account is chosen');
    // A result message on the tiles (a lockout) shows in the card, not as the prompt
    mg.signInState.selected = null;
    mg.renderSignInForm({ quiet: true });
    mg.setSignInMessage('Too many attempts.', 'error');
    assert.equal(card.hidden, false, 'a result message is shown in the card');
    assert.equal(prompt.hidden, true);
    // Nothing to show: no empty frame
    mg.setSignInMessage('');
    mg.signInState.selected = null;
    mg.signInState.other = false;
    mg.renderSignInForm({ quiet: true });
    mg.setSignInMessage('');
    assert.equal(card.hidden, true, 'an empty card is hidden');
    mg.cleanup?.();
});

test('UI PC 2 (E06): the card CSS: one 2px frame, no chips inside it, the plain password panel the same', () => {
    const t = css('password-minigame.css');
    // The E06 section only: the keyring rules (K3a) follow it and may set border-radius: 0
    const from = t.indexOf('/* ── One sign-in card (UI PC 2');
    const to = t.indexOf('/* Credential keyring K3a');
    const sec = t.slice(from, to > from ? to : undefined);
    assert.ok(sec.length > 100);
    const card = sec.match(/\.pc-screen-area \.signin-card,\s*\.pc-screen-area \.pc-lock-panel \{[^}]*\}/)[0];
    assert.match(card, /border: 2px solid #2a3a48;/);
    assert.match(card, /background: #101820;/);
    const noChip = (re) => { const r = sec.match(re)[0]; assert.match(r, /background: none;/); assert.match(r, /border: 0;/); };
    noChip(/\.pc-screen-area \.signin-card \.signin-selected:not\(:empty\) \{[^}]*\}/);
    noChip(/\.pc-screen-area \.signin-card \.signin-field-row label,\s*\.pc-screen-area \.pc-lock-panel \.password-input-container label \{[^}]*\}/);
    noChip(/\.pc-screen-area \.signin-card \.signin-message,\s*\.pc-screen-area \.pc-lock-panel \.password-message \{[^}]*\}/);
    noChip(/\.pc-screen-area \.pc-lock-panel \.pc-screen-note \{[^}]*\}/);
    const prompt = sec.match(/\.pc-screen-area \.signin-prompt \{[^}]*\}/)[0];
    assert.match(prompt, /border: 0;/, 'the prompt has no frame');
    assert.match(prompt, /background: #101820;/, 'a flat plate so it reads over the wallpaper');
    assert.doesNotMatch(sec, /border-radius|box-shadow|gradient|rgba\(/);
});

async function desktop({ showPostit = true, observations = 'A hot desk.', contents = null } = {}) {
    document.body.innerHTML = '<div id="mg"></div>';
    window.inventory = { items: [] };
    window.breakEscapeConfig = { gameId: 7 };
    window.eventDispatcher = { emit: () => {} };
    window.ApiClient = { login: async () => ({ success: true, npcId: 'sam', username: 'sokafor', displayName: 'Sam Okafor', via: 'password' }) };
    window.fetch = globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: contents || [] }) });
    window.pcSessions = new PcSessions();
    await window.pcSessions.signIn('hot_desk', 'sokafor', 'x');
    window.npcManager = { npcs: new Map([['sam', { id: 'sam', spriteSheet: 'male_office_worker_v2' }]]), getNPC(id) { return this.npcs.get(id); } };
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    const containerItem = { scenarioData: { id: 'hot_desk', type: 'pc', name: 'Hot desk PC', locked: true, lockType: 'login', observations, postitNote: 'Sam: sokafor / x', showPostit } };
    const mg = new ContainerMinigame(document.getElementById('mg'), { title: 'Hot desk PC', containerItem, contents, desktopMode: true, showCancel: true, cancelText: 'Close' });
    window.MinigameFramework.currentMinigame = mg;
    await mg.init();
    return mg;
}

test('a PC\'s sign-in screen and its desktop use the same frame, at the same size and place', async () => {
    for (const [w, h] of SIZES) {
        const restore = sizeWindow(w, h);
        try {
            const a = await signInScreen();
            const signIn = frameBox();
            a.cleanup?.();
            const b = await desktop();
            const desk = frameBox();
            assert.equal(desk, signIn, `${w}x${h}: same frame`);
            const m = pcMonitorMetrics(w, h);
            assert.equal(document.querySelector('.pc-monitor').style.width, `${m.width}px`, `${w}x${h}: sized by the metrics`);
            // The desktop's X is in the bezel; its Close button is gone; Add to Notepad is in the chin
            assert.ok(document.querySelector('.pc-monitor-bezel > #minigame-close'), 'the X in the bezel');
            assert.ok(document.getElementById('minigame-cancel') === null, 'no Close beside the X');
            assert.ok(document.querySelector('.pc-monitor-controls #minigame-notebook-postit'), 'Add to Notepad in the chin');
            assert.equal(document.querySelector('.pc-monitor-name').textContent, 'Hot desk PC');
            b.cleanup?.();
        } finally {
            restore();
        }
    }
});

test('UX slice 6: a locked session\'s sign-in screen says it is locked; an open one says signed in now', async () => {
    for (const [locked, want] of [[true, 'Locked: Sam Okafor. Enter the password to unlock'], [false, 'Signed in now: Sam Okafor (sokafor)']]) {
        document.body.innerHTML = '<div id="mg"></div>';
        window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
        window.playUISound = () => {};
        const mg = new PasswordMinigame(document.getElementById('mg'), {
            title: 'Sign in',
            signIn: { pcId: 'hot_desk', pcName: 'Hot desk PC', picker: 'accounts', tiles: [{ username: 'sokafor', displayName: 'Sam Okafor' }],
                      current: { username: 'sokafor', displayName: 'Sam Okafor', via: 'password', ...(locked ? { locked: true } : {}) } }
        });
        window.MinigameFramework.currentMinigame = mg;
        mg.init();
        assert.equal(document.querySelector('.signin-current').textContent.trim(), want);
        // Fix round 1 (m4): a locked screen marks itself, so a narrow phone folds the tiles
        assert.equal(document.querySelector('.signin-mode').classList.contains('signin-locked'), locked);
        mg.cleanup?.();
    }
    const t = css('password-minigame.css');
    assert.match(t, /\.pc-monitor\[data-compact\] \.signin-mode\.signin-chosen\.signin-locked \.signin-tiles,\s*\.pc-monitor\[data-compact\] \.signin-mode\.signin-chosen\.signin-locked \.signin-captured \{\s*display: none;/);
    assert.match(t, /\.signin-chosen\.signin-locked \.signin-change \{\s*display: inline-block;/);
});

test('the desktop\'s taskbar shows the signed-in NPC\'s headshot (x1), the start panel at x2 (UX slice 6)', async () => {
    const restore = sizeWindow(1400, 1000);
    const { resetTaskbarHeadshots } = await imp('utils/pc-taskbar.js');
    resetTaskbarHeadshots();
    globalThis.Image = fakeImage({ '/break_escape/assets/characters/male_office_worker_v2_headshot.png': [32, 32] });
    try {
        await desktop();
        await settle(5); await settle(5);
        assert.ok(document.querySelector('.pc-desktop-topbar') === null, 'no top bar for a password session');
        const box = document.querySelector('.pc-taskbar .pc-taskbar-headshot');
        assert.ok(box, 'a headshot in the taskbar');
        assert.equal(box.dataset.headshot, 'male_office_worker_v2');
        assert.match(box.style.backgroundImage, /male_office_worker_v2_headshot\.png/);
        assert.equal(box.style.backgroundSize, '32px 32px');
        assert.equal(box.hidden, false);
        const big = document.querySelector('.pc-start-panel .pc-start-headshot');
        assert.equal(big.style.backgroundSize, '64px 64px', 'the panel draws it at x2');
        resetTaskbarHeadshots();
    } finally {
        delete globalThis.Image;
        restore();
    }
});

test('R1 live check: a share\'s file names get an even width, so centring them lands on whole pixels', async () => {
    const { evenShareLabels } = await imp('minigames/container/container-minigame.js');
    const grid = document.createElement('div');
    const widths = [37, 40, 41.3];
    for (const w of widths) {
        const label = document.createElement('div');
        label.className = 'container-content-label';
        label.getBoundingClientRect = () => ({ width: label.style.width ? parseFloat(label.style.width) : w });
        grid.appendChild(label);
    }
    evenShareLabels(grid);
    assert.deepEqual([...grid.children].map(l => l.style.width), ['38px', '', '42px']);
});

// ── R1: the note's height, the content scale, listeners, drag, the description ──

function stubNoteHeight(px) {
    const proto = window.HTMLElement.prototype;
    const had = Object.getOwnPropertyDescriptor(proto, 'offsetHeight');
    Object.defineProperty(proto, 'offsetHeight', {
        configurable: true,
        get() { return this.classList?.contains('pc-monitor-postit') ? px : (had?.get ? had.get.call(this) : 0); }
    });
    return () => Object.defineProperty(proto, 'offsetHeight', had);
}

test('R1 M1: the mounted frame grows its chin to the note, and keeps that height for the PC\'s views without it', async () => {
    for (const [w, h] of SIZES) {
        resetPostitHeights();
        const restore = sizeWindow(w, h);
        const unstub = stubNoteHeight(52);
        try {
            const a = await signInScreen();
            const signIn = frameBox();
            const root = document.querySelector('.pc-monitor');
            const note = document.querySelector('.pc-monitor-postit');
            const bottom = parseInt(note.style.top, 10) + 52;
            assert.ok(bottom <= parseInt(root.style.height, 10) - PC_FRAME_EDGE, `${w}x${h}: the two-line note ends on the bezel`);
            assert.equal(keptPostitHeight('hot_desk', `${w}x${h}`), 52, 'kept for the PC');
            a.cleanup?.();
            // The same PC's desktop with no note on it: the same frame
            const b = await desktop({ showPostit: false });
            assert.ok(document.querySelector('.pc-monitor-postit') === null);
            const desk = JSON.parse(frameBox());
            const was = JSON.parse(signIn);
            assert.deepEqual(desk.root, was.root, `${w}x${h}: same size and place without the note`);
            assert.deepEqual(desk.screen, was.screen);
            b.cleanup?.();
        } finally {
            unstub();
            restore();
        }
    }
    resetPostitHeights();
});

test('R1 M2: the frame carries its whole-number content scale for the CSS zoom', async () => {
    for (const [w, h] of SIZES) {
        const restore = sizeWindow(w, h);
        try {
            const a = await signInScreen();
            const root = document.querySelector('.pc-monitor');
            assert.equal(root.dataset.uiScale, String(pcMonitorMetrics(w, h).uiScale), `${w}x${h}`);
            assert.equal(root.style.getPropertyValue('--pc-ui-scale'), root.dataset.uiScale);
            a.cleanup?.();
        } finally {
            restore();
        }
    }
    const frame = css('pc-monitor.css');
    assert.match(frame, /\.pc-monitor-screen > \.minigame-game-container \{[^}]*zoom: var\(--pc-ui-scale, 1\);/);
});

test('R1 m4: the resize listeners go with the scene\'s cleanup, even when complete() never runs', async () => {
    const restore = sizeWindow(800, 600);
    const added = [], removed = [];
    const add = window.addEventListener, remove = window.removeEventListener;
    window.addEventListener = function (type, fn, o) { if (type === 'resize') added.push(fn); return add.call(this, type, fn, o); };
    window.removeEventListener = function (type, fn, o) { if (type === 'resize') removed.push(fn); return remove.call(this, type, fn, o); };
    try {
        const mg = await signInScreen();
        const update = mg.pcMonitor.update;
        assert.ok(added.includes(update), 'listening');
        mg.cleanup();
        assert.ok(removed.includes(update), 'removed by cleanup alone');
    } finally {
        window.addEventListener = add;
        window.removeEventListener = remove;
        restore();
    }
});

test('R1 m6: a tap on the note does not mark it dragged; a move does', async () => {
    const restore = sizeWindow(800, 600);
    try {
        await signInScreen();
        const note = document.querySelector('.pc-monitor-postit');
        // makeDraggable (stubbed here) pins the note where it is drawn on the press: the same place
        note.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
        document.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
        assert.equal(note.dataset.dragged, undefined, 'a tap leaves it following the frame');
        note.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
        note.style.left = `${parseInt(note.style.left, 10) + 30}px`;
        document.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }));
        assert.equal(note.dataset.dragged, 'true', 'a move pins it');
    } finally {
        restore();
    }
});

test('UI PC polish 1: the desktop does not repeat the PC\'s observations, however long; a share\'s status line still wraps and scrolls', async () => {
    const restore = sizeWindow(390, 844);
    const long = 'A shared hot desk PC. Anyone with an account can sign in here, and the last user left a sticky note about the payroll share on the second floor.';
    try {
        await desktop({ observations: long });
        assert.ok(document.querySelector('.desktop-taskbar-note') === null, 'no description on the desktop');
        assert.ok(document.querySelector('.pc-desktop-status') === null, 'no strip for it');
        assert.ok(!document.querySelector('.pc-desktop').textContent.includes('payroll share'), 'the words are not on the desktop');
    } finally {
        restore();
    }
    const box = css('container-minigame.css');
    for (const sel of ['.share-folder-status {']) {
        const rule = box.slice(box.indexOf(sel), box.indexOf('}', box.indexOf(sel)));
        assert.match(rule, /white-space: normal/, sel);
        assert.doesNotMatch(rule, /text-overflow: ellipsis|nowrap/, sel);
        assert.match(rule, /max-height: \d+px/, sel);
        assert.match(rule, /overflow-y: auto/, sel);
    }
});

test('R2 m1: one kept note height per PC, replaced on a resize; a smaller measurement lowers the chin', async () => {
    resetPostitHeights();
    keepPostitHeight('pc', '800x600', 60);
    keepPostitHeight('pc', '1400x1000', 40);
    keepPostitHeight('pc', '800x600', 52);
    assert.equal(keptPostitCount(), 1, 'one entry for the PC');
    assert.equal(keptPostitHeight('pc', '800x600'), 52, 'the last measurement, not the larger');
    assert.equal(keptPostitHeight('pc', '1400x1000'), 0, 'the other size is gone');
    resetPostitHeights();
    // Mounted: a height kept before the font arrived (72) is lowered by the note's own 52
    const restore = sizeWindow(800, 600);
    const unstub = stubNoteHeight(52);
    try {
        keepPostitHeight('hot_desk', '800x600', 72);
        const a = await signInScreen();
        assert.equal(keptPostitHeight('hot_desk', '800x600'), 52, 'lowered to the measured height');
        const want = pcMonitorMetrics(800, 600, { postitHeight: 52 });
        assert.equal(document.querySelector('.pc-monitor').style.height, `${want.height}px`, 'the chin follows it down');
        a.cleanup?.();
    } finally {
        unstub();
        restore();
        resetPostitHeights();
    }
});

const manyIcons = (n) => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, type: 'text_file', name: `File ${i + 1}.txt`, takeable: true }));

function stubScroll(sel, { scrollHeight, clientHeight }) {
    const el = document.querySelector(sel);
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => scrollHeight });
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => clientHeight });
    return el;
}

test('R2 M2: the desktop\'s icon area has the pixel scrollbar and "More below" while icons run past it', async () => {
    const restore = sizeWindow(1400, 1000);
    try {
        const mg = await desktop({ contents: manyIcons(8) });
        const area = document.querySelector('.pc-desktop > .desktop-background');
        assert.ok(area.classList.contains('pixel-scroll'), 'the scroller has pixel-scroll');
        assert.equal(document.querySelectorAll('#desktop-icons .desktop-icon').length, 8);
        const more = document.querySelector('.pc-desktop > .desktop-more');
        assert.ok(more, 'the cue is there');
        assert.equal(more.textContent.trim(), 'More below');
        stubScroll('.pc-desktop > .desktop-background', { scrollHeight: 400, clientHeight: 250 });
        area.scrollTop = 0;
        area.dispatchEvent(new window.Event('scroll'));
        assert.equal(more.hidden, false, 'shown while there is more below');
        area.scrollTop = 150;
        area.dispatchEvent(new window.Event('scroll'));
        assert.equal(more.hidden, true, 'hidden at the end');
        mg.cleanup?.();
    } finally {
        restore();
    }
    const box = css('container-minigame.css');
    const cue = box.slice(box.indexOf('.pc-monitor .pc-desktop > .desktop-more {'));
    assert.match(cue, /border-top: 2px solid/);
});

test('R2 m4 / slice 6 / UI PC polish 1: no description strip, with or without observations; the taskbar is always under the desktop', async () => {
    const restore = sizeWindow(390, 844);
    try {
        const a = await desktop({ observations: '' });
        assert.ok(document.querySelector('.pc-desktop-status') === null, 'no empty strip');
        assert.ok(document.querySelector('.pc-desktop > .pc-taskbar'), 'the taskbar');
        a.cleanup?.();
        const b = await desktop({ observations: 'A hot desk.' });
        assert.ok(document.querySelector('.pc-desktop-status') === null, 'a description gets no strip (item 1)');
        b.cleanup?.();
    } finally {
        restore();
    }
});

test('R2 m3 and m5: icon labels on the monitor have the dark backing, not the outline; the bezel name is 16px at x2', () => {
    const box = css('container-minigame.css');
    const start = box.indexOf('.pc-monitor .pc-desktop .desktop-icon-label {');
    const label = box.slice(start, box.indexOf('}', start));
    assert.match(label, /text-shadow: none;/);
    assert.match(label, /border: 2px solid/);
    assert.match(label, /background: #101820;/);
    const frame = css('pc-monitor.css');
    const s = frame.indexOf('.pc-monitor[data-ui-scale="2"] .pc-monitor-name {');
    assert.ok(s > 0, 'an x2 rule for the name');
    assert.match(frame.slice(s, frame.indexOf('}', s)), /font-size: 16px;\s*line-height: 16px;/);
});

// Icon labels: jsdom has no layout, so a small simulator stands in for it: every character is
// 8px wide (GNF at 16px), the box is `box` px wide, lines are 18px, a label shows three lines.
// It reads the label's current children, so a fit that removes fragments changes the result.
const LINE = 18;
const simulated = new WeakSet();
function simLines(label, box) {
    const lines = [];
    let x = 0, line = 0, space = false;
    const place = (el, w) => {
        const eff = Math.min(w, box);
        if (x > 0 && x + (space ? 8 : 0) + eff > box) { line++; x = 0; }
        else if (x > 0 && space) x += 8;
        space = false;
        lines.push([el, line, w, eff]);
        x += eff;
    };
    if (label.querySelector('.desktop-icon-word')) {
        for (const n of label.childNodes) {
            if (n.nodeType === 3) space = true;
            else if (n.classList?.contains('desktop-icon-word')) place(n, Array.from(n.textContent).length * 8);
        }
    } else {
        (label.textContent.match(/\S+/g) || []).forEach((wd, i) => { space = i > 0; place(null, wd.length * 8); });
    }
    return { lines, count: lines.length ? line + 1 : 0 };
}
const sims = new WeakMap();
const plainLabels = new WeakSet();
function stubWidths(label, _chars, _perChar, box = 104, plainDesktop = false) {
    sims.set(label, box);
    if (plainDesktop) plainLabels.add(label);
    const define = (k, get) => Object.defineProperty(label, k, { configurable: true, get });
    const sim = () => simLines(label, box);
    define('clientWidth', () => box);
    define('scrollWidth', () => label.querySelector('.desktop-icon-word') ? box : Math.max(0, ...sim().lines.map(l => l[2])));
    define('scrollHeight', () => sim().count * LINE);
    define('clientHeight', () => Math.min(sim().count, 3) * LINE);
    label.getBoundingClientRect = () => ({ top: 0, left: 0, width: box, height: 0 });
    if (!simulated.has(label.ownerDocument.defaultView)) {
        const E = label.ownerDocument.defaultView.Element.prototype;
        const orig = {};
        for (const k of ['scrollWidth', 'clientWidth']) orig[k] = Object.getOwnPropertyDescriptor(E, k);
        const owner = (el) => el.closest?.('.desktop-icon-label, div') && el.parentNode && sims.has(el.parentNode) ? el.parentNode : null;
        for (const k of ['scrollWidth', 'clientWidth']) {
            Object.defineProperty(E, k, { configurable: true, get() {
                const p = this.classList?.contains('desktop-icon-word') ? owner(this) : null;
                if (!p) return orig[k].get.call(this);
                const row = simLines(p, sims.get(p)).lines.find(l => l[0] === this);
                return k === 'scrollWidth' ? row[2] : row[3];
            } });
        }
        simulated.add(label.ownerDocument.defaultView);
    }
    // Another test swaps HTMLElement's rect and restores it as an own property, so check every time
    const H = label.ownerDocument.defaultView.HTMLElement.prototype;
    if (!H.getBoundingClientRect.__sim) {
        const origRect = H.getBoundingClientRect;
        const owner = (el) => el.parentNode && sims.has(el.parentNode) ? el.parentNode : null;
        H.getBoundingClientRect = Object.assign(function () {
            const p = this.classList?.contains('desktop-icon-word') ? owner(this) : null;
            if (!p) return origRect.call(this);
            const row = simLines(p, sims.get(p)).lines.find(l => l[0] === this);
            return { top: row[1] * LINE, left: 0, width: row[3], height: LINE };
        }, { __sim: true });
    }
}
/**
 * The plain desktop's box model for the simulator: the label has 2px of padding-top and each
 * fragment 2px (a matching -2px margin puts its border box 2px above the line, so its rect top
 * is the line top as the simulator reports it, while the label's content starts 2px lower).
 * jsdom has no layout, so this stands in for those two computed values.
 */
function plainDesktopStyles() {
    const had = Object.getOwnPropertyDescriptor(globalThis, 'getComputedStyle');
    globalThis.getComputedStyle = (el) => {
        if (plainLabels.has(el)) return { lineHeight: '18px', paddingTop: '2px', zoom: '1' };
        if (el?.classList?.contains('desktop-icon-word') && plainLabels.has(el.parentNode)) return { paddingTop: '2px', zoom: '1' };
        return { paddingTop: '0px', zoom: '1' };
    };
    return () => { if (had) Object.defineProperty(globalThis, 'getComputedStyle', had); else delete globalThis.getComputedStyle; };
}
const wordsOf = (label) => [...label.querySelectorAll('.desktop-icon-word')].map(w => w.textContent);

test('UI PC polish 2: a label that fits keeps the 16px base; a wide word is never shrunk to a fractional size', async () => {
    const mod = await imp('minigames/container/container-minigame.js');
    const { fitIconLabel } = mod;
    assert.equal(mod.LABEL_FIT_SIZES, undefined, 'no in-between font sizes (crisp GNF)');
    const fits = document.createElement('div');
    fits.textContent = 'Personal Notes - Safe';
    stubWidths(fits);
    assert.equal(fitIconLabel(fits), 'fits');
    assert.equal(fits.style.fontSize, '', 'a label that fits keeps the base size');
    // 14 characters at 8px a character is 112px wide: wider than the 104px box, so it is cut
    const word = document.createElement('div');
    word.textContent = 'CONTINGENCYXYZ';
    stubWidths(word);
    assert.equal(fitIconLabel(word), 'ellipsis');
    assert.equal(word.style.fontSize, '', 'the font size is never touched');
    assert.equal(word.getAttribute('title'), 'CONTINGENCYXYZ');
    assert.equal(word.textContent, 'CONTINGENCYXYZ', 'the text reads the same');
});

test('UI PC polish 2: a word too wide for the label ends in an ellipsis; the whole name stays in the title', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    const label = document.createElement('div');
    label.textContent = 'ELECTROENCEPHALOGRAPHY - Audit Response';
    stubWidths(label);
    assert.equal(fitIconLabel(label), 'ellipsis');
    assert.equal(label.style.fontSize, '', 'back at the base size');
    assert.equal(label.getAttribute('title'), 'ELECTROENCEPHALOGRAPHY - Audit Response');
    assert.deepEqual(wordsOf(label), ['ELECTROENCEPHALOGRAPHY', '-', 'Audit', 'Response'], 'one box per word');
    assert.equal(label.textContent, 'ELECTROENCEPHALOGRAPHY - Audit Response', 'the text reads the same');
    // refitting from the cut state restores the whole name first
    label.dataset.fullName = 'Short name';
    assert.equal(fitIconLabel(label), 'fits');
    assert.ok(label.querySelector('.desktop-icon-word') === null);
    assert.equal(label.getAttribute('title'), null);
    assert.equal(label.classList.contains('desktop-icon-label-cut'), false);
});

test('Icon labels: a name that wraps in full shows no title and no cut class; the separators keep their line', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    const label = document.createElement('div');
    label.textContent = 'ENGAGEMENT_NOTE.txt';
    stubWidths(label);
    assert.equal(fitIconLabel(label), 'wraps', 'every character is visible after the split');
    assert.deepEqual(wordsOf(label), ['ENGAGEMENT_', 'NOTE.', 'txt']);
    assert.equal(label.querySelectorAll('wbr').length, 2);
    assert.equal(label.textContent, 'ENGAGEMENT_NOTE.txt');
    assert.equal(label.getAttribute('title'), null, 'a tooltip that repeats the visible text is noise');
    assert.equal(label.classList.contains('desktop-icon-label-cut'), false);
    const path = document.createElement('div');
    path.textContent = 'a-b/c_d e';
    stubWidths(path, 0, 0, 40);
    fitIconLabel(path);
    assert.deepEqual(wordsOf(path), ['a-', 'b/', 'c_', 'd', 'e']);
    // a hostile name stays text
    const hostile = document.createElement('div');
    hostile.textContent = '<img src=x onerror=1>_a.b';
    stubWidths(hostile);
    fitIconLabel(hostile);
    assert.ok(hostile.querySelector('img') === null);
    assert.equal(plain(hostile.textContent).replace('…', ''), '<img src=x onerror=1>_a.b'.slice(0, plain(hostile.textContent).replace('…', '').length));
});

test('Icon labels: a name that needs a fourth line ends line 3 in an ellipsis; title and data-full-name hold the whole name', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    const name = 'Client_Records_2009-2024_Archive_Final_Signed.docx';
    const label = document.createElement('div');
    label.textContent = name;
    stubWidths(label);
    assert.equal(fitIconLabel(label), 'ellipsis');
    const words = wordsOf(label);
    assert.ok(words.at(-1).endsWith('…'), `the last kept fragment ends in an ellipsis: ${words}`);
    assert.doesNotMatch(words.at(-1), /[_.\-\/]…$/, 'no dangling separator before the ellipsis');
    assert.ok(!words.join('').includes('docx'), 'the tail is gone');
    assert.equal(label.getAttribute('title'), name);
    assert.equal(label.dataset.fullName, name);
    assert.ok(label.classList.contains('desktop-icon-label-cut'));
    // the kept text fits on three lines
    const rows = [...label.querySelectorAll('.desktop-icon-word')].map(w => w.getBoundingClientRect().top / LINE);
    assert.ok(Math.max(...rows) <= 2, `all kept fragments on lines 1-3: ${rows}`);
    // refit is idempotent, starting from the full name
    fitIconLabel(label);
    assert.deepEqual(wordsOf(label), words);
});

test('Icon labels R2 M1: on the plain desktop (2px padding on the label and on each fragment) a fourth-line fragment still ends line 3 in an ellipsis', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    const restore = plainDesktopStyles();
    try {
        const name = 'Client_Records_2009-2024_Archive_Final_Signed.docx';
        const label = document.createElement('div');
        label.textContent = name;
        stubWidths(label, 0, 0, 104, true);
        assert.equal(fitIconLabel(label), 'ellipsis');
        const words = wordsOf(label);
        assert.ok(words.at(-1).endsWith('…'), `line 3 ends in an ellipsis, not a bare cut: ${words}`);
        assert.ok(!words.join('').includes('docx'), 'the tail is gone');
        assert.equal(label.getAttribute('title'), name);
        const rows = [...label.querySelectorAll('.desktop-icon-word')].map(w => Math.round(w.getBoundingClientRect().top / LINE));
        assert.ok(Math.max(...rows) <= 2, `kept fragments on lines 1-3: ${rows}`);
    } finally {
        restore();
    }
});

test('Icon labels R2 m1: an empty name, a separator-only name and a single huge fragment all settle without throwing', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    for (const plainDesktop of [false, true]) {
        const restore = plainDesktop ? plainDesktopStyles() : () => {};
        try {
            for (const name of ['', '___', '-._/-', ' ']) {
                const label = document.createElement('div');
                label.textContent = name;
                stubWidths(label, 0, 0, 104, plainDesktop);
                assert.doesNotThrow(() => fitIconLabel(label), JSON.stringify(name));
                assert.equal(label.querySelector('*') === null || wordsOf(label).join('').length <= name.length + 1, true);
                assert.equal(label.children.length === 0 || [...label.children].every(c => c.tagName === 'SPAN' || c.tagName === 'WBR'), true, 'text and spans only');
            }
            // a long fragment alone in a four-line name: it is cut by bisection, never by 300 trims
            const huge = 'X'.repeat(300);
            const label = document.createElement('div');
            label.textContent = `bbbbbbbbbbbb_cccccccccccc_${huge} end`;
            stubWidths(label, 0, 0, 104, plainDesktop);
            const H = dom.window.HTMLElement.prototype;
            const keep = H.getBoundingClientRect;
            let rects = 0;
            H.getBoundingClientRect = Object.assign(function () { rects++; return keep.call(this); }, { __sim: true });
            try { assert.equal(fitIconLabel(label), 'ellipsis'); } finally { H.getBoundingClientRect = keep; }
            assert.ok(rects < 80, `a bisected trim, not one layout per character: ${rects} rects`);
            const words = wordsOf(label);
            assert.ok(words.at(-1).endsWith('…'));
            assert.ok(words.at(-1).length <= 14, 'the huge fragment is cut to what fits');
            assert.equal(label.getAttribute('title'), `bbbbbbbbbbbb_cccccccccccc_${huge} end`);
        } finally {
            restore();
        }
    }
});

test('Icon labels R2 m1: when not even one character and the ellipsis fit on line 3 the fragment goes and the one before it ends the line', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    const label = document.createElement('div');
    // line 3 holds "eeeeeeeeeee_" (96px) and "x" (8px): "x…" would need 16px and wraps to line 4
    label.textContent = 'bbbbbbbbbbbb_cccccccccccc_eeeeeeeeeee_x tail more';
    stubWidths(label);
    assert.equal(fitIconLabel(label), 'ellipsis');
    assert.deepEqual(wordsOf(label), ['bbbbbbbbbbbb_', 'cccccccccccc_', 'eeeeeeeeeee…']);
});

test('Icon labels R2 m3 / R3 m4: an open label that runs past a scrolling area scrolls that area by the overshoot (never scrollIntoView); on a clipping area it is raised', async () => {
    const { keepLabelInView } = await imp('minigames/container/container-minigame.js');
    const mk = (overflowY) => {
        const area = document.createElement('div');
        const label = document.createElement('div');
        area.appendChild(label);
        document.body.appendChild(area);
        area.getBoundingClientRect = () => ({ top: 0, bottom: 300, height: 300 });
        label.getBoundingClientRect = () => ({ top: 250, bottom: 350, height: 100 });
        const calls = [];
        label.scrollIntoView = (o) => calls.push(o);
        globalThis.getComputedStyle = () => ({ overflowY, zoom: '1' });
        return { area, label, calls };
    };
    try {
        let t = mk('auto');
        t.area.scrollTop = 10;
        assert.equal(keepLabelInView(t.label, t.area), 'scrolled');
        assert.equal(t.area.scrollTop, 60, 'the area scrolled by the 50px it ran past');
        assert.equal(t.calls.length, 0, 'scrollIntoView is not used: it would scroll the page and the host frame');
        t = mk('hidden');
        assert.equal(keepLabelInView(t.label, t.area), 'raised');
        assert.equal(t.label.style.top, '-50px', 'up by the 50px it ran past');
        assert.equal(t.calls.length, 0);
        // inside the area: left alone
        t.label.getBoundingClientRect = () => ({ top: 100, bottom: 160, height: 60 });
        t.label.style.top = '';
        assert.equal(keepLabelInView(t.label, t.area), null);
    } finally {
        delete globalThis.getComputedStyle;
        document.body.innerHTML = '';
    }
});

test('Icon labels R2 n2: hover and focus share the open label; it closes only when neither holds', async () => {
    const mg = Object.create(ContainerMinigame.prototype);
    mg.contents = [{ name: 'Client_Records_2009-2024_Archive_Final_Signed.docx', type: 'notes', takeable: true }];
    document.body.innerHTML = '<div id="desktop-icons"></div>';
    mg.takeItem = () => {};
    mg.isInteractiveItem = () => false;
    mg.offersTransfer = () => false;
    mg.updateDesktopScrollCue = () => {};
    mg.populateDesktopIcons();
    const icon = document.querySelector('.desktop-icon');
    const label = icon.querySelector('.desktop-icon-label');
    stubWidths(label);
    label.textContent = mg.contents[0].name;
    label.dataset.fullName = mg.contents[0].name;
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    fitIconLabel(label);
    const states = { ':hover': false, ':focus-visible': false };
    icon.matches = (q) => !!states[q];
    const fire = (t) => icon.dispatchEvent(new dom.window.Event(t));
    const firePointer = (t, pointerType) => { const e = new dom.window.Event(t); e.pointerType = pointerType; icon.dispatchEvent(e); };
    const open = () => label.classList.contains('desktop-icon-label-open');
    states[':focus-visible'] = true; fire('focus');
    assert.equal(open(), true, 'focus opens it');
    states[':hover'] = true; firePointer('pointerenter', 'mouse');
    states[':hover'] = false; fire('pointerleave');
    assert.equal(open(), true, 'the pointer leaves, focus holds it open');
    states[':hover'] = true; firePointer('pointerenter', 'mouse');
    states[':focus-visible'] = false; fire('blur');
    assert.equal(open(), true, 'focus leaves, the pointer holds it open');
    states[':hover'] = false; fire('pointerleave');
    assert.equal(open(), false, 'neither: it closes');
    document.body.innerHTML = '';
});

test('Icon labels R3 m3: a touch pointer does not open the label; a mouse does', async () => {
    const mg = Object.create(ContainerMinigame.prototype);
    mg.contents = [{ name: 'Client_Records_2009-2024_Archive_Final_Signed.docx', type: 'notes', takeable: true }];
    document.body.innerHTML = '<div id="desktop-icons"></div>';
    mg.takeItem = () => {}; mg.isInteractiveItem = () => false; mg.offersTransfer = () => false; mg.updateDesktopScrollCue = () => {};
    mg.populateDesktopIcons();
    const icon = document.querySelector('.desktop-icon');
    const label = icon.querySelector('.desktop-icon-label');
    stubWidths(label);
    label.textContent = mg.contents[0].name;
    label.dataset.fullName = mg.contents[0].name;
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    fitIconLabel(label);
    icon.matches = () => false;
    const pointer = (t, pointerType) => { const e = new dom.window.Event(t); e.pointerType = pointerType; icon.dispatchEvent(e); };
    pointer('pointerenter', 'touch');
    assert.equal(label.classList.contains('desktop-icon-label-open'), false, 'a tap leaves the label shut');
    pointer('pointerenter', 'mouse');
    assert.equal(label.classList.contains('desktop-icon-label-open'), true, 'a mouse opens it');
    document.body.innerHTML = '';
});

test('Icon labels R3 M1: the deferred refit (next frame, fonts ready) keeps a label open while its icon is hovered, focus-visible or the returned focus; one the pointer left stays shut', async () => {
    // Every import is awaited up front: build() queues a refit for the next animation frame, and
    // an await between build() and the label's opening (a dynamic import yields, and under load
    // a frame tick can land in that gap) let the refit run first, so the label opened after it
    // and nothing closed it again
    const { fitIconLabel, expandIconLabel } = await imp('minigames/container/container-minigame.js');
    const NAME = 'Client_Records_2009-2024_Archive_Final_Signed.docx';
    const build = () => {
        const mg = Object.create(ContainerMinigame.prototype);
        mg.contents = [{ id: 'f1', name: NAME, type: 'notes', takeable: true }];
        document.body.innerHTML = '<div id="desktop-icons"></div>';
        mg.takeItem = () => {}; mg.isInteractiveItem = () => false; mg.offersTransfer = () => false; mg.updateDesktopScrollCue = () => {};
        const raf = globalThis.requestAnimationFrame;
        globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
        try { mg.populateDesktopIcons(); } finally { globalThis.requestAnimationFrame = raf; }
        const icon = document.querySelector('.desktop-icon');
        const label = icon.querySelector('.desktop-icon-label');
        stubWidths(label);
        label.textContent = NAME;
        label.dataset.fullName = NAME;
        fitIconLabel(label);
        return { mg, icon, label };
    };
    const frame = () => new Promise(r => dom.window.requestAnimationFrame(() => setTimeout(r, 0)));
    // focus-visible: still open one frame later
    let t = build();
    t.icon.matches = (q) => q === ':focus-visible';
    t.icon.dispatchEvent(new dom.window.Event('focus'));
    assert.ok(t.label.classList.contains('desktop-icon-label-open'), 'open at once');
    await frame();
    assert.ok(t.label.classList.contains('desktop-icon-label-open'), 'still open after the next frame');
    // hovered: the same
    t = build();
    t.icon.matches = (q) => q === ':hover';
    const e = new dom.window.Event('pointerenter'); e.pointerType = 'mouse'; t.icon.dispatchEvent(e);
    await frame();
    assert.ok(t.label.classList.contains('desktop-icon-label-open'), 'hover holds it through the refit');
    // opened, then nothing holds it: the refit does not reopen it
    t = build();
    t.icon.matches = () => false;
    expandIconLabel(t.label);
    await frame();
    assert.equal(t.label.classList.contains('desktop-icon-label-open'), false, 'a label nothing holds open is not reopened');
    document.body.innerHTML = '';
});

test('Icon labels: multi-word and hyphenated names that run past three lines are clamped and titled too', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    for (const name of ['Quarterly board pack for the audit committee minutes archive', 'Q3-board-pack-draft-v2-final-signed-off-copy.docx']) {
        const label = document.createElement('div');
        label.textContent = name;
        stubWidths(label, 0, 0, 64);
        assert.equal(fitIconLabel(label), 'ellipsis', name);
        assert.equal(label.getAttribute('title'), name);
        assert.ok(wordsOf(label).at(-1).endsWith('…'), name);
        const rows = [...label.querySelectorAll('.desktop-icon-word')].map(w => w.getBoundingClientRect().top / LINE);
        assert.ok(Math.max(...rows) <= 2, `${name}: three lines at most`);
    }
    // a multi-word name that fits in three lines is left alone
    const ok = document.createElement('div');
    ok.textContent = 'Personal notes safe';
    stubWidths(ok, 0, 0, 64);
    assert.equal(fitIconLabel(ok), 'fits');
});

test('Icon labels: no break at a leading separator or between two separators; the extension break stays', async () => {
    const { splitLabelName } = await imp('minigames/container/container-minigame.js');
    assert.deepEqual(splitLabelName('.config_backup_archive'), ['.config_', 'backup_', 'archive']);
    assert.deepEqual(splitLabelName('a__b'), ['a__', 'b']);
    assert.deepEqual(splitLabelName('..hidden.txt'), ['..hidden.', 'txt']);
    assert.deepEqual(splitLabelName('REVENUE.xlsx'), ['REVENUE.', 'xlsx']);
    assert.deepEqual(splitLabelName('trail_'), ['trail_']);
    assert.deepEqual(splitLabelName(''), []);
});

test('Icon labels: expanding a clipped label shows the whole name; collapsing refits', async () => {
    const { fitIconLabel, expandIconLabel, collapseIconLabel } = await imp('minigames/container/container-minigame.js');
    const name = 'Client_Records_2009-2024_Archive_Final_Signed.docx';
    const label = document.createElement('div');
    label.textContent = name;
    stubWidths(label);
    fitIconLabel(label);
    assert.equal(expandIconLabel(label), true);
    assert.equal(plain(label.textContent), name);
    assert.ok(label.classList.contains('desktop-icon-label-open'));
    assert.equal(collapseIconLabel(label), true);
    assert.ok(wordsOf(label).at(-1).endsWith('…'));
    const fits = document.createElement('div');
    fits.textContent = 'Short';
    stubWidths(fits);
    fitIconLabel(fits);
    assert.equal(expandIconLabel(fits), false, 'nothing is clipped, nothing to show');
});

test('Icon labels: no innerHTML for the name; the label is clamped to three lines on both desktops', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/minigames/container/container-minigame.js', import.meta.url), 'utf8');
    for (const fnName of ['fitIconLabel', 'buildLabelFragments', 'expandIconLabel']) {
        const at = src.indexOf(`function ${fnName}(`);
        assert.ok(at > 0, fnName);
        assert.doesNotMatch(src.slice(at, src.indexOf('\n}\n', at)), /innerHTML|insertAdjacentHTML/, fnName);
    }
    const box = css('container-minigame.css');
    const rule = (sel) => { const s = box.indexOf(sel); assert.ok(s >= 0, sel); return box.slice(s, box.indexOf('}', s)); };
    const plainRule = rule('.desktop-icon-label {');
    assert.match(plainRule, /max-height: 56px;/, '2px padding plus three 18px lines');
    assert.match(plainRule, /line-height: 18px;/);
    assert.match(plainRule, /overflow: hidden;/);
    assert.match(plainRule, /padding: 2px 2px 0;/, 'room for the text outline inside the clamp');
    assert.match(rule('.pc-monitor .pc-desktop .desktop-icon-label {'), /max-height: 58px;/, '3 x 18 plus the 2px borders');
    assert.match(rule('.pc-monitor .pc-desktop .desktop-icon-label.desktop-icon-label-open {'), /max-height: none;[\s\S]*overflow: visible;[\s\S]*z-index: 3;/, 'beats the monitor 58px rule');
    assert.match(rule('.desktop-icon:focus-visible .desktop-icon-image') + box.slice(box.indexOf('.pc-monitor .pc-desktop .desktop-icon:focus-visible .desktop-icon-image')), /border-color/);
});

test('Icon labels: each desktop icon is a keyboard button named by the whole file name; Enter and Space open it', async () => {
    const mg = Object.create(ContainerMinigame.prototype);
    mg.contents = [
        { name: 'Client_Records_2009-2024_Archive_Final_Signed.docx', type: 'notes', takeable: true },
        { name: 'ENGAGEMENT_NOTE.txt', type: 'notes', takeable: true }
    ];
    document.body.innerHTML = '<div id="desktop-icons"></div>';
    const host = document.getElementById('desktop-icons');
    const opened = [];
    mg.takeItem = (item) => opened.push(item.name);
    mg.isInteractiveItem = () => false;
    mg.offersTransfer = () => false;
    mg.updateDesktopScrollCue = () => {};
    mg.populateDesktopIcons();
    const icons = [...host.querySelectorAll('.desktop-icon')];
    assert.equal(icons.length, 2);
    icons.forEach((icon, i) => {
        assert.equal(icon.getAttribute('tabindex'), '0');
        assert.equal(icon.getAttribute('role'), 'button');
        assert.equal(icon.getAttribute('aria-label'), mg.contents[i].name);
        assert.equal(icon.querySelector('img').getAttribute('alt'), '', 'the name is read once');
        assert.equal(icon.querySelector('.desktop-icon-label').getAttribute('dir'), 'auto');
    });
    let stopped = 0;
    const key = (k, target) => {
        const e = new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
        e.stopPropagation = ((orig) => function () { stopped++; return orig.call(this); })(e.stopPropagation);
        target.dispatchEvent(e);
        return e;
    };
    const e1 = key('Enter', icons[0]);
    assert.equal(e1.defaultPrevented, true);
    key(' ', icons[1]);
    key('a', icons[1]);
    assert.deepEqual(opened, [mg.contents[0].name, mg.contents[1].name], 'Enter and Space click it; other keys do not');
    assert.equal(stopped, 2, 'the keys do not travel on to the game');
    document.body.innerHTML = '';
});

test('Icon labels: getTestState and the test bridge match a clipped name through data-full-name', async () => {
    const name = 'Client_Records_2009-2024_Archive_Final_Signed.docx';
    const mg = Object.create(ContainerMinigame.prototype);
    mg.contents = [{ name, type: 'notes', takeable: true }];
    document.body.innerHTML = '<div id="desktop-icons"></div>';
    const root = document.body;
    mg.container = root;
    mg.takeItem = () => {};
    mg.isInteractiveItem = () => false;
    mg.offersTransfer = () => false;
    mg.updateDesktopScrollCue = () => {};
    mg.populateDesktopIcons();
    const label = root.querySelector('.desktop-icon-label');
    // a clipped label: the text is cut, the whole name rides in the dataset
    label.textContent = 'Client_Records_2009…';
    label.dataset.fullName = name;
    Object.defineProperty(root.querySelector('.desktop-icon'), 'offsetParent', { configurable: true, get: () => root });
    const items = mg.getTestState().items;
    assert.equal(items[0].name, name);
    assert.equal(items[0].type, 'notes', 'the scenario record is found by the full name');
    const bridge = readFileSync(new URL('../../public/break_escape/js/systems/test-bridge/minigames.js', import.meta.url), 'utf8');
    assert.match(bridge, /dataset\?\.fullName[\s\S]{0,120}textContent/, 'the bridge reads dataset.fullName before the text');
    document.body.innerHTML = '';
});

test('UI PC polish 2: the label CSS breaks only at spaces and cuts a word with an ellipsis', () => {
    const box = css('container-minigame.css');
    const rule = box.slice(box.indexOf('.desktop-icon-label {'), box.indexOf('}', box.indexOf('.desktop-icon-label {')));
    assert.match(rule, /overflow-wrap: normal;/);
    assert.doesNotMatch(rule, /overflow-wrap: anywhere|break-all|break-word/);
    const word = box.slice(box.indexOf('.desktop-icon-label .desktop-icon-word {'), box.indexOf('}', box.indexOf('.desktop-icon-label .desktop-icon-word {')));
    assert.match(word, /text-overflow: ellipsis;/);
    assert.match(word, /white-space: nowrap;/);
});

// UI PC polish 5: the post-it's pin (8px wide, 5px in from the edge) leaves the text clear
test('UI PC polish 5: the post-it keeps right padding past its pin at every size', () => {
    const frame = css('pc-monitor.css');
    const pin = css('password-minigame.css');
    const pinRule = pin.slice(pin.indexOf('.postit-note::after {'), pin.indexOf('}', pin.indexOf('.postit-note::after {')));
    const right = Number(/right: (\d+)px/.exec(pinRule)[1]);
    const width = Number(/width: (\d+)px/.exec(pinRule)[1]);
    for (const sel of ['.pc-monitor > .postit-note.pc-monitor-postit {', '.pc-monitor[data-compact] > .postit-note.pc-monitor-postit {']) {
        const start = frame.indexOf(sel);
        const rule = frame.slice(start, frame.indexOf('}', start));
        const padding = /padding: (\d+)px (\d+)px (\d+)px (\d+)px;/.exec(rule);
        assert.ok(padding, `${sel} sets four paddings`);
        assert.ok(Number(padding[2]) >= right + width + 2, `${sel}: right padding ${padding[2]}px clears the pin (${right + width}px)`);
    }
});

// ── The one rule in CSS ──────────────────────────────────────────────────────

test('the bezel look is held in css/pc-monitor.css only, pixel art (2px edges, stepped corners, no radius)', () => {
    const frame = css('pc-monitor.css');
    const bezelRule = frame.slice(frame.indexOf('.pc-monitor-bezel {'), frame.indexOf('}', frame.indexOf('.pc-monitor-bezel {')));
    assert.match(bezelRule, /border: 2px solid/);
    assert.match(bezelRule, /clip-path: polygon\(/);
    assert.doesNotMatch(frame, /border-radius:\s*[1-9]/);
    assert.match(frame, /\.pc-monitor > \.postit-note\.pc-monitor-postit \{[^}]*position: absolute/);
    assert.doesNotMatch(css('password-minigame.css'), /\.pc-monitor-bezel\s*\{/, 'not copied into the password screen');
    assert.doesNotMatch(css('container-minigame.css'), /\.pc-monitor-bezel\s*\{/, 'not copied into the container');
    const show = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
    assert.ok(show.indexOf('css/pc-monitor.css') > show.indexOf('css/password-minigame.css'), 'linked after the password screen css');
});

// ── Review round 3 ───────────────────────────────────────────────────────────

/** The real stylesheets in the page, so jsdom's computed style follows their rules. */
function withSheets(...names) {
    const style = document.createElement('style');
    style.textContent = names.map(css).join('\n');
    document.head.appendChild(style);
    return () => style.remove();
}

test('R3 m5: at x2 the tiles fold once an account is chosen, Change shows, and no on-screen title in the monitor', async () => {
    const restore = sizeWindow(1400, 1000);
    try {
        const mg = await signInScreen();
        const unsheet = withSheets('password-minigame.css', 'pc-monitor.css');
        try {
            assert.equal(document.querySelector('.pc-monitor').dataset.uiScale, '2');
            const tiles = document.querySelector('.signin-tiles');
            const title = document.querySelector('.signin-title');
            const change = document.querySelector('#signin-change');
            assert.equal(window.getComputedStyle(title).display, 'none', 'the bezel names the PC');
            assert.notEqual(window.getComputedStyle(tiles).display, 'none', 'tiles before a choice');
            mg.selectSignInTile(0);
            assert.equal(window.getComputedStyle(tiles).display, 'none', 'folded at x2 once chosen');
            assert.notEqual(window.getComputedStyle(change).display, 'none', 'Change brings them back');
            mg.clearSignInChoice();
            assert.notEqual(window.getComputedStyle(tiles).display, 'none', 'back after Change');
        } finally {
            unsheet();
            mg.cleanup?.();
        }
    } finally {
        restore();
    }
    // At x1 in a tall window the tiles stay
    const back = sizeWindow(800, 600);
    try {
        const mg = await signInScreen();
        const unsheet = withSheets('password-minigame.css', 'pc-monitor.css');
        try {
            mg.selectSignInTile(0);
            assert.notEqual(window.getComputedStyle(document.querySelector('.signin-tiles')).display, 'none', 'x1, not short: tiles stay');
        } finally {
            unsheet();
            mg.cleanup?.();
        }
    } finally {
        back();
    }
});

test('R3 m1: the chosen account line carries that NPC\'s headshot in the monitor', async () => {
    const restore = sizeWindow(1400, 1000);
    const HadImage = window.Image, hadGlobal = globalThis.Image;
    const Fake = fakeImage({ '/break_escape/assets/characters/male_office_worker_v2_headshot.png': [32, 32] });
    window.Image = Fake; globalThis.Image = Fake;
    window.npcManager = { npcs: new Map([['sam', { id: 'sam', username: 'sokafor', spriteSheet: 'male_office_worker_v2' }]]), getNPC(id) { return this.npcs.get(id); } };
    try {
        const mg = await signInScreen();
        const box = document.querySelector('.signin-selected-row > .signin-selected-headshot');
        assert.ok(box, 'a headshot box before the name');
        assert.equal(box.hidden, true, 'hidden before a choice');
        mg.selectSignInTile(0);
        await settle(5); await settle(5);
        assert.equal(box.hidden, false);
        assert.equal(box.dataset.headshot, 'male_office_worker_v2');
        assert.equal(box.dataset.headshotFor, 'sokafor');
        mg.selectSignInTile('other');
        assert.equal(box.hidden, true, 'Other user has no face');
        mg.cleanup?.();
    } finally {
        window.Image = HadImage; globalThis.Image = hadGlobal;
        delete window.npcManager;
        restore();
    }
});

test('K0: a remote sign-in is one merged tile row with the PC tiles and the captured sign-ins (seven tiles, one Other user)', async () => {
    const restore = sizeWindow(800, 600);
    try {
        document.body.innerHTML = '<div id="mg"></div>';
        window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
        const mg = new PasswordMinigame(document.getElementById('mg'), {
            title: 'Sign in',
            signIn: { pcId: 'hb_fin_02', pcName: 'HB-FIN-02', picker: false, tiles: [],
                      remote: { footholdId: 'jack', linkName: 'Comms port' }, host: 'HB-FIN-02', captured: [], capturedLoading: true }
        });
        window.MinigameFramework.currentMinigame = mg;
        mg.init();
        // The server answer: six PC accounts, one of them also captured, in the one row
        const pcTiles = ['a', 'b', 'c', 'd', 'e', 'f'].map((u, i) => ({ username: u, displayName: `User ${i}` }));
        mg.setRemoteAccounts({ picker: 'accounts', host: 'HB-FIN-02', tiles: pcTiles,
            captured: [{ targetId: 'a', username: 'a', label: 'User 0', password: 'x' }] });
        const row = document.querySelector('.pc-screen-area #signin-tiles');
        assert.ok(row, 'one tile row in the monitor');
        const tiles = [...row.querySelectorAll('.signin-tile[data-username]')];
        assert.equal(tiles.length, 6, 'six PC tiles (the captured one is matched, not duplicated)');
        assert.equal(row.querySelectorAll('.signin-other').length, 1, 'one Other user');
        assert.equal(row.querySelectorAll('.signin-tile').length, 7, 'seven tiles in all, including Other user');
        // The matched account carries the Captured tag
        assert.deepEqual([...tiles[0].querySelectorAll('.signin-tag')].map(t => t.textContent), ['Captured']);
        const unsheet = withSheets('network-view-minigame.css', 'password-minigame.css', 'pc-monitor.css');
        try {
            const tile = window.getComputedStyle(tiles[0]);
            assert.equal(tile.borderTopWidth, '2px', 'the tile keeps its 2px edge');
            const tag = window.getComputedStyle(tiles[0].querySelector('.signin-tag'));
            assert.equal(tag.borderTopWidth, '2px', 'the tag has a 2px border (pixel-art rule)');
            assert.ok(document.querySelector('.signin-card .signin-field-row label'), 'the label sits inside the one card');
        } finally {
            unsheet();
        }
        mg.cleanup?.();
    } finally {
        restore();
    }
});

test('R3 m2, m3, m4: field colours in the monitor, bordered Wi-Fi buttons, no plate behind desktop icons', () => {
    const pw = css('password-minigame.css');
    const rule = (text, sel) => { const i = text.indexOf(`${sel} {`); assert.ok(i >= 0, sel); return text.slice(i, text.indexOf('}', i)); };
    assert.match(rule(pw, '.pc-screen-area .password-field'), /border-color: #5a6a78;/);
    assert.match(rule(pw, '.pc-screen-area .password-field:focus'), /border-color: #9ee6ff;/);
    for (const sel of ['.submit-btn', '.hint-btn']) {
        const r = rule(pw, sel);
        assert.doesNotMatch(r, /border: none/, sel);
        assert.match(r, /border: 2px solid/, sel);
    }
    const box = css('container-minigame.css');
    assert.match(rule(box, '.pc-monitor .pc-desktop .desktop-icon-image'), /background: transparent;/);
    assert.doesNotMatch(box.slice(box.indexOf('/* On the monitor the icon has no see-through plate')), /rgba\(0, 255, 0/);
});

test('R3 M2: a file opened from a PC desktop opens in that PC\'s monitor frame; one from the world does not', async () => {
    assert.deepEqual(pcScreenOf({ lockable: { pcScreen: { name: 'Hot desk PC', pcId: 'hot_desk' } } }), { name: 'Hot desk PC', pcId: 'hot_desk', postitNote: null, device: null });
    assert.deepEqual(pcScreenOf({ pcScreen: { name: 'Hot desk PC', pcId: 'hot_desk', postitNote: 'Sam' } }).postitNote, 'Sam');
    assert.equal(pcScreenOf({}), null);
    for (const [w, h] of SIZES) {
        const restore = sizeWindow(w, h);
        try {
            const a = await desktop();
            const desk = frameBox();
            assert.deepEqual(a.pcScreenExtras(), { pcScreen: { name: 'Hot desk PC', pcId: 'hot_desk', device: null, postitNote: 'Sam: sokafor / x' } }, 'the desktop hands its frame and note on');
            a.cleanup?.();
            document.body.innerHTML = '<div id="mg"></div>';
            const mg = new TextFileMinigame(document.getElementById('mg'), {
                title: 'Text File - Mail export.txt', fileName: 'Mail export.txt', fileContent: 'Line one\nLine two', observations: 'An inbox.',
                lockable: { scenarioData: { type: 'text_file' }, pcScreen: a.pcScreenExtras().pcScreen }
            });
            window.MinigameFramework.currentMinigame = mg;
            mg.init();
            assert.equal(frameBox(), desk, `${w}x${h}: the same frame as the desktop, the note in the same place`);
            // R4 m2: the post-it and its button stay on the monitor
            assert.equal(plain(document.querySelector('.pc-monitor-postit').textContent), 'Sam: sokafor / x');
            assert.ok(document.querySelector('.pc-monitor-controls #minigame-notebook-postit'), 'the note\'s Add to Notepad in the chin');
            // The chin's button says it adds the post-it; the toolbar's adds the file: two labels
            const chinLabel = document.getElementById('minigame-notebook-postit').textContent.trim();
            const toolLabel = document.getElementById('minigame-notebook').textContent.trim();
            assert.equal(chinLabel, 'Add Postit to notepad', 'the chin button');
            assert.equal(toolLabel, 'Add to Notepad', 'the file reader toolbar button is unchanged');
            assert.notEqual(chinLabel, toolLabel, 'the chin and toolbar labels differ');
            assert.equal(document.getElementById('minigame-notebook-postit').title, '', 'no title repeating the visible label');
            assert.equal(document.querySelector('.pc-monitor-name').textContent, 'Hot desk PC');
            assert.ok(document.querySelector('.pc-monitor-bezel > #minigame-close'), 'the X in the bezel');
            assert.ok(document.querySelector('.window-controls') === null, 'no window buttons');
            assert.equal(document.querySelector('.share-folder-path').textContent, 'Mail export.txt');
            for (const id of ['copy-btn', 'minigame-notebook']) {
                assert.ok(document.getElementById(id).classList.contains('pc-os-btn'), id);
            }
            // R4 m4: no Select All in the monitor (Copy takes the whole file)
            assert.ok(document.getElementById('select-all-btn') === null);
            assert.equal(document.querySelector('.pc-file-status').textContent, 'An inbox.');
            assert.match(document.querySelector('.pc-file-body').textContent, /Line one/);
            mg.notify('Copied.');
            assert.equal(document.querySelector('.pc-file-message').textContent, 'Copied.', 'results on the toolbar, not a toast');
            assert.ok(document.querySelector('.minigame-success-message') === null);
            mg.cleanup();
            assert.equal(document.getElementById('mg').classList.contains('pc-view'), false, 'the frame goes with cleanup');
        } finally {
            restore();
        }
    }
    // From the world: the old viewer
    document.body.innerHTML = '<div id="mg"></div>';
    const world = new TextFileMinigame(document.getElementById('mg'), { title: 'x', fileName: 'Memo', fileContent: 'x', lockable: { scenarioData: {} } });
    world.init();
    assert.ok(document.querySelector('.pc-monitor') === null);
    assert.ok(document.querySelector('.text-file-container'));
    assert.ok(document.getElementById('select-all-btn'), 'the old viewer keeps Select All');
    world.cleanup();
    const t = css('text-file-minigame.css');
    const mon = t.slice(t.indexOf('/* ── In the PC monitor'));
    assert.doesNotMatch(mon, /font-weight: (bold|[5-9]00)|translateY|rgba\(|border-radius/, 'pixel rules in the monitor look');
    assert.match(mon, /font-size: 16px;/);
});

// ── Review round 4 ───────────────────────────────────────────────────────────

test('R4 m1: back from the Notepad, a file read from a desktop reopens in its frame, and its X then goes back to the desktop', async () => {
    const restore = sizeWindow(1400, 1000);
    const was = { MinigameFramework: window.MinigameFramework, startNotesMinigame: window.startNotesMinigame };
    try {
        const a = await desktop();
        const pcScreen = a.pcScreenExtras().pcScreen;
        const back = { containerItem: a.containerItem, contents: [{ id: 'staff_mail', name: 'Mail export.txt', type: 'text_file' }], isTakeable: false };
        a.cleanup?.();
        const open = (params) => {
            document.body.innerHTML = '<div id="mg"></div>';
            const mg = new TextFileMinigame(document.getElementById('mg'), params);
            window.MinigameFramework.currentMinigame = mg;
            mg.init();
            return mg;
        };
        const started = [];
        window.MinigameFramework = {
            currentMinigame: null, registeredScenes: { notes: true }, endMinigame: () => {},
            startMinigame(type, _c, params) {
                started.push({ type, params });
                // A new minigame ends the current one, as the framework does
                window.MinigameFramework.currentMinigame?.cleanup?.();
                window.MinigameFramework.currentMinigame = null;
                if (type === 'text-file') open(params);
                else window.MinigameFramework.currentMinigame = { type, params };
            }
        };
        let containerReturns = 0;
        window.returnToContainerAfterNotes = () => { containerReturns++; window.pendingContainerReturn = null; };
        window.returnToTextFileAfterNotes = returnToTextFileAfterNotes;
        window.startNotesMinigame = startNotesMinigame;
        window.pendingContainerReturn = back;

        const reader = open({ fileName: 'Mail export.txt', itemId: 'staff_mail', fileContent: 'Line one', lockable: { scenarioData: { type: 'text_file' }, pcScreen } });
        reader.addToNotebook();
        const notes = started.find(s => s.type === 'notes');
        assert.ok(notes, 'the Notepad opened');
        assert.equal(window.pendingContainerReturn, back, 'the desktop return is kept while the Notepad is open');
        // The player closes the Notepad
        window.MinigameFramework.currentMinigame = null;
        notes.params.onComplete(true, {});
        await settle(150);
        const again = window.MinigameFramework.currentMinigame;
        assert.equal(containerReturns, 0, 'not the desktop first');
        assert.ok(again instanceof TextFileMinigame, 'the reader is back');
        assert.notEqual(again, reader);
        assert.ok(document.querySelector('.pc-monitor .pc-file-window'), 'in the PC monitor frame');
        assert.equal(document.querySelector('.pc-monitor-name').textContent, 'Hot desk PC');
        assert.equal(plain(document.querySelector('.pc-monitor-postit')?.textContent), 'Sam: sokafor / x', 'with the PC\'s note');
        assert.equal(again.textFileData.itemId, 'staff_mail', 'matched to the desktop by id');
        assert.equal(window.pendingContainerReturn, back, 'the desktop return waits for the reader\'s X');
        // The reader's own X: back to the desktop
        again.closedByPlayer = true;
        again.cleanup();
        window.MinigameFramework.currentMinigame = null; // the framework clears it on close
        await settle(150);
        assert.equal(containerReturns, 1, 'the X goes back to the desktop');
    } finally {
        window.MinigameFramework = was.MinigameFramework;
        window.startNotesMinigame = was.startNotesMinigame;
        window.pendingContainerReturn = null;
        window.pendingTextFileReturn = null;
        restore();
    }
});

test('UI PC 2 (E08): the window X in the title bar closes the file only; Esc too; the bezel X closes the PC', async () => {
    const restore = sizeWindow(1400, 1000);
    const was = { MinigameFramework: window.MinigameFramework, networkLinks: window.networkLinks };
    try {
        const a = await desktop();
        const pcScreen = a.pcScreenExtras().pcScreen;
        const back = { containerItem: a.containerItem, contents: [{ id: 'staff_mail', name: 'Mail export.txt', type: 'text_file' }], isTakeable: false };
        a.cleanup?.();
        window.MinigameFramework = { currentMinigame: null, registeredScenes: {}, endMinigame: () => {}, startMinigame: () => {} };
        let containerReturns = 0;
        window.returnToContainerAfterNotes = () => { containerReturns++; window.pendingContainerReturn = null; };
        const landed = [];
        window.networkLinks = { landed: (...args) => { landed.push(args); return {}; } };
        const open = () => {
            document.body.innerHTML = '<div id="mg"></div>';
            const mg = new TextFileMinigame(document.getElementById('mg'), { fileName: 'Mail export.txt', itemId: 'staff_mail', fileContent: 'Line one', lockable: { scenarioData: { type: 'text_file' }, pcScreen } });
            window.MinigameFramework.currentMinigame = mg;
            mg.init();
            mg.start();
            return mg;
        };

        // The window X: in the navy title bar, after the file name, a button with a name
        let mg = open();
        const winX = document.querySelector('.pc-file-window .share-folder-titlebar > .pc-window-close');
        assert.ok(winX, 'the window X is in the title bar');
        assert.equal(winX.getAttribute('aria-label'), 'Close file');
        assert.equal(winX.previousElementSibling.className, 'share-folder-path', 'after the file name');
        assert.ok(document.querySelector('.pc-monitor-bezel > #minigame-close'), 'the bezel X stays');
        window.pendingContainerReturn = back;
        winX.click();
        assert.equal(mg.closedByPlayer, true);
        assert.notEqual(mg.closeWholePc, true);
        mg.cleanup();
        window.MinigameFramework.currentMinigame = null;
        await settle(150);
        assert.equal(containerReturns, 1, 'the window X goes back to the desktop');

        // Esc: the same as the window X
        mg = open();
        window.pendingContainerReturn = back;
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.equal(mg.closedByPlayer, true);
        assert.notEqual(mg.closeWholePc, true);
        mg.cleanup();
        window.MinigameFramework.currentMinigame = null;
        await settle(150);
        assert.equal(containerReturns, 2, 'Esc goes back to the desktop');

        // The bezel X: the whole PC, so no return to the desktop
        mg = open();
        window.pendingContainerReturn = back;
        document.querySelector('.pc-monitor-bezel > #minigame-close').click();
        assert.equal(mg.closedByPlayer, true, 'still the player\'s own close');
        assert.equal(mg.closeWholePc, true);
        mg.cleanup();
        window.MinigameFramework.currentMinigame = null;
        await settle(150);
        assert.equal(containerReturns, 2, 'no return to the desktop');
        assert.equal(window.pendingContainerReturn, null);
        assert.deepEqual(landed, [], 'a local PC lands no network trip');

        // The bezel X on a remote desktop's file: the trip lands as the desktop's own close
        mg = open();
        window.pendingContainerReturn = { ...back, containerItem: { scenarioData: { type: 'pc', remote: { footholdId: 'jack_comms_port' } } } };
        document.querySelector('.pc-monitor-bezel > #minigame-close').click();
        mg.cleanup();
        window.MinigameFramework.currentMinigame = null;
        await settle(150);
        assert.equal(containerReturns, 2);
        assert.deepEqual(landed, [['desktop', 'close', { pcId: 'hot_desk' }]]);
    } finally {
        window.MinigameFramework = was.MinigameFramework;
        window.networkLinks = was.networkLinks;
        window.pendingContainerReturn = null;
        restore();
    }
});

test('UI PC 2 (E08): the window X is pixel art: a 2px bevel, square corners, the cross at x2, a 44px touch target', () => {
    const t = css('text-file-minigame.css');
    const rule = t.match(/\.pc-monitor button\.pc-window-close \{[^}]*\}/)[0];
    assert.match(rule, /border: 2px solid;/);
    assert.doesNotMatch(rule, /border-radius/, 'square corners (no radius anywhere in the monitor section)');
    assert.match(rule, /background-size: 16px 14px;/, 'the 8x7 cross at x2');
    assert.match(rule, /image-rendering: pixelated;/);
    assert.match(rule, /width: 28px;[\s\S]*height: 24px;/);
    assert.doesNotMatch(rule, /rgba\(|gradient|box-shadow: [^n]/);
    assert.match(t, /\.pc-monitor button\.pc-window-close::after \{[^}]*inset: -8px -10px -16px -10px;/, '44x44 to touch, 8px short at the top to clear the bezel X (final n1)');
});

test('R4 m1: a note taken from a container still goes through the container\'s return first', async () => {
    const was = window.MinigameFramework;
    try {
        const started = [];
        window.MinigameFramework = { currentMinigame: null, registeredScenes: { notes: true }, endMinigame: () => {}, startMinigame: (type, _c, params) => started.push({ type, params }) };
        let containerReturns = 0;
        window.returnToContainerAfterNotes = () => { containerReturns++; window.pendingContainerReturn = null; };
        window.returnToTextFileAfterNotes = () => assert.fail('no file to return to');
        window.pendingContainerReturn = { containerItem: {}, contents: [], itemToTake: { name: 'Memo' } };
        window.pendingTextFileReturn = null;
        startNotesMinigame({ scenarioData: { name: 'Memo' } }, 'x', 'y', null, false, false);
        started[0].params.onComplete(true, {});
        await settle(150);
        assert.equal(containerReturns, 1);
    } finally {
        window.MinigameFramework = was;
        window.pendingContainerReturn = null;
    }
});

test('R4 m2: the reader measures its own note, so a resize keeps the chin; a share window on the PC shows the note and its button', async () => {
    resetPostitHeights();
    const unstub = stubNoteHeight(52);
    let restore = sizeWindow(1400, 1000);
    const wasNotes = window.startNotesMinigame;
    try {
        const a = await desktop();
        const pcScreen = a.pcScreenExtras().pcScreen;
        a.cleanup?.();
        resetPostitHeights();
        document.body.innerHTML = '<div id="mg"></div>';
        const mg = new TextFileMinigame(document.getElementById('mg'), { fileName: 'Mail export.txt', fileContent: 'x', lockable: { scenarioData: { type: 'text_file' }, pcScreen } });
        window.MinigameFramework.currentMinigame = mg;
        mg.init();
        // Resized while the reader is open: no height is kept for the new size
        restore();
        restore = sizeWindow(800, 600);
        window.dispatchEvent(new window.Event('resize'));
        const m = pcMonitorMetrics(800, 600, { postitHeight: 52 });
        assert.ok(m.bezel.chin > pcMonitorMetrics(800, 600).bezel.chin, 'the note needs a taller chin');
        assert.equal(document.querySelector('.pc-monitor').style.height, `${m.height}px`, 'the chin still holds the note at the new size');
        // The reader's chin button adds the post-it in place: this file stays open, no Notes minigame
        let noted = null;
        window.addNote = (title, text) => { noted = { title, text }; return { title, text, read: false }; };
        window.startNotesMinigame = () => { throw new Error('the Notes minigame must not open'); };
        document.getElementById('minigame-notebook-postit').click();
        assert.equal(noted.title, 'Postit Note - Hot desk PC');
        assert.match(noted.text, /Sam: sokafor \/ x/);
        assert.equal(document.getElementById('minigame-notebook-postit').disabled, true, 'the button reads as added');
        assert.equal(window.pendingTextFileReturn, null, 'no hand-over to the Notes minigame');
        mg.cleanup();

        // A share window opened from that PC's desktop
        resetPostitHeights();
        document.body.innerHTML = '<div id="mg"></div>';
        const parentLockable = { scenarioData: { id: 'hot_desk', type: 'pc', name: 'Hot desk PC', postitNote: 'Sam: sokafor / x', showPostit: true } };
        const share = new ContainerMinigame(document.getElementById('mg'), {
            title: 'Payroll', containerItem: { scenarioData: { id: 'payroll_share', type: 'network_share', name: '\\\\fs01\\payroll', locked: false }, parentLockable }, contents: []
        });
        window.MinigameFramework.currentMinigame = share;
        await share.init();
        assert.equal(plain(document.querySelector('.pc-monitor-postit')?.textContent), 'Sam: sokafor / x', 'the note is on the monitor');
        assert.ok(document.querySelector('.pc-monitor-controls #minigame-notebook-postit'), 'with its button in the chin');
        assert.equal(document.querySelector('.pc-monitor').style.height, `${m.height}px`, 'the same frame as the desktop');
        assert.equal(share.pcScreenExtras().pcScreen.postitNote, 'Sam: sokafor / x', 'and a file opened from the share keeps it');
        noted = null;
        document.getElementById('minigame-notebook-postit').click();
        assert.equal(noted.title, 'Postit Note - Hot desk PC');
        assert.doesNotMatch(noted.text, /CONTAINER CONTENTS/, 'the PC\'s note, not the share\'s file list');
        share.cleanup?.();
    } finally {
        window.startNotesMinigame = wasNotes;
        window.pendingContainerReturn = null;
        window.pendingTextFileReturn = null;
        unstub();
        restore();
        resetPostitHeights();
    }
});

test('R4 m3: the Copy / Move dialog is centred on whole pixels on both axes', async () => {
    const box = { offsetWidth: 300, offsetHeight: 150, style: {} };
    centreOnWholePixels(box, { clientWidth: 1121, clientHeight: 701 });
    assert.deepEqual([box.style.left, box.style.top], ['410px', '275px'], 'odd spare space rounds down to a whole pixel');
    centreOnWholePixels(box, { clientWidth: 200, clientHeight: 100 });
    assert.deepEqual([box.style.left, box.style.top], ['0px', '0px'], 'never off the window\'s top or left');
    // On a desktop: placed by the script, not by margin: auto
    const restore = sizeWindow(1400, 1000);
    const proto = window.HTMLElement.prototype;
    const had = { cw: Object.getOwnPropertyDescriptor(proto, 'clientWidth'), ch: Object.getOwnPropertyDescriptor(proto, 'clientHeight'), ow: Object.getOwnPropertyDescriptor(proto, 'offsetWidth'), oh: Object.getOwnPropertyDescriptor(proto, 'offsetHeight') };
    try {
        const a = await desktop({ contents: [{ id: 'f1', type: 'text_file', name: 'Licence keys.csv', takeable: true, text: 'k' }] });
        const dlg = (el) => el.classList?.contains('desktop-transfer-dialog');
        Object.defineProperty(proto, 'clientWidth', { configurable: true, get() { return this.querySelector?.(':scope > .desktop-transfer-dialog') ? 561 : 0; } });
        Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return this.querySelector?.(':scope > .desktop-transfer-dialog') ? 351 : 0; } });
        Object.defineProperty(proto, 'offsetWidth', { configurable: true, get() { return dlg(this) ? 260 : 0; } });
        Object.defineProperty(proto, 'offsetHeight', { configurable: true, get() { return dlg(this) ? 120 : 0; } });
        a.showTransferDialog(a.contents[0], null);
        const d = document.querySelector('.pc-monitor .desktop-transfer-dialog');
        assert.ok(d, 'the dialog is on the PC screen');
        assert.deepEqual([d.style.left, d.style.top], ['150px', '115px']);
        a.cleanup?.();
    } finally {
        for (const [k, name] of [['cw', 'clientWidth'], ['ch', 'clientHeight'], ['ow', 'offsetWidth'], ['oh', 'offsetHeight']]) {
            if (had[k]) Object.defineProperty(proto, name, had[k]);
        }
        restore();
    }
    const box2 = css('container-minigame.css');
    const i = box2.indexOf('.pc-monitor .desktop-transfer-dialog {');
    assert.doesNotMatch(box2.slice(i, box2.indexOf('}', i)), /margin: auto|right: 0|bottom: 0/);
});

test('R4 m7: the sign-in tiles in the monitor are solid, with the OS accent on the chosen edge', async () => {
    const restore = sizeWindow(1400, 1000);
    try {
        await signInScreen();
        const unsheet = withSheets('password-minigame.css', 'pc-monitor.css');
        try {
            const tile = document.querySelector('.pc-screen-area .signin-tile');
            assert.ok(tile, 'a tile in the monitor');
            tile.classList.remove('selected');
            const rest = window.getComputedStyle(tile);
            assert.doesNotMatch(rest.backgroundColor, /rgba\(/, 'no see-through fill');
            assert.equal(rest.backgroundColor, 'rgb(16, 24, 32)');
            tile.classList.add('selected');
            const chosen = window.getComputedStyle(tile);
            assert.equal(chosen.borderTopColor, 'rgb(158, 230, 255)', 'the OS accent, not terminal green');
            assert.doesNotMatch(chosen.backgroundColor, /rgba\(/);
        } finally {
            unsheet();
        }
        // The old frame's tiles keep their look
        const pw = css('password-minigame.css');
        const i = pw.indexOf('.signin-tile:hover,\n.signin-tile.selected {');
        assert.match(pw.slice(i, pw.indexOf('}', i)), /#00ff00/);
    } finally {
        restore();
    }
});

// ── The chin button's label on every call site (UI quick R1 m2) ───────────────

test('UI quick: the chin button reads Add Postit to notepad on the sign-in screen, the PC password prompt, the desktop and the file reader; a non-PC lock keeps Add to Notepad', async () => {
    const label = () => document.getElementById('minigame-notebook-postit')?.textContent.replace(/\s+/g, ' ').trim();
    const sizing = sizeWindow(1400, 1000);
    try {
        // sign-in screen
        let mg = await signInScreen();
        assert.equal(label(), 'Add Postit to notepad', 'sign-in screen');
        assert.equal(document.getElementById('minigame-notebook-postit').title, '', 'no title repeating the label');
        mg.cleanup?.();
        // a PC's password prompt (not the sign-in)
        document.body.innerHTML = '<div id="mg"></div>';
        window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
        window.playUISound = () => {};
        mg = new PasswordMinigame(document.getElementById('mg'), {
            title: 'Office PC', lockable: { scenarioData: { id: 'pc1', type: 'pc', name: 'Office PC' } }, type: 'object',
            correctPassword: 'x', postitNote: 'pw: x', showPostit: true
        });
        window.MinigameFramework.currentMinigame = mg;
        mg.init();
        assert.ok(document.querySelector('.pc-monitor'), 'the PC is in the monitor frame');
        assert.equal(label(), 'Add Postit to notepad', 'PC password prompt');
        mg.cleanup?.();
        // the desktop (container)
        const d = await desktop();
        assert.equal(label(), 'Add Postit to notepad', 'desktop');
        d.cleanup?.();
        // a non-PC password lock with a note keeps the plain label
        document.body.innerHTML = '<div id="mg"></div>';
        mg = new PasswordMinigame(document.getElementById('mg'), {
            title: 'Safe', lockable: { scenarioData: { id: 'safe1', type: 'safe', name: 'Safe' } }, type: 'object',
            correctPassword: 'x', postitNote: 'pw: x', showPostit: true
        });
        window.MinigameFramework.currentMinigame = mg;
        mg.init();
        assert.ok(document.querySelector('.pc-monitor') === null, 'a safe is not a monitor');
        assert.equal(label(), 'Add to Notepad', 'non-PC lock');
        mg.cleanup?.();
    } finally {
        sizing();
    }
});

// UI slice 6 review R2 minor 1: the 18 px icon box made each panel entry 2 px taller and the
// panel scrolled by 4 px at 1400x1000; the entry's own padding is 1 px to pay for it. The real
// measurement is a live one (no layout here), so this pins the two numbers that must agree.
test('R2 m1: a panel entry is an 18 px icon box with 1 px vertical padding', () => {
    const sheet = css('pc-monitor.css');
    const item = sheet.match(/\.pc-monitor button\.pc-start-item \{[^}]*\}/)[0];
    assert.match(item, /padding:\s*1px 6px/);
    assert.match(sheet.match(/\.pc-start-item-icon \{\s*width: 26px;[^}]*\}/)[0], /height:\s*18px/);
});

test('final n1: the window X touch area stays 44px tall but leaves a gap to the bezel X above it', () => {
    const sheet = css('text-file-minigame.css');
    const m = sheet.match(/\.pc-monitor button\.pc-window-close::after\s*\{[^}]*inset:\s*([^;]+);/);
    assert.ok(m, 'the hit area rule is there');
    const [top, right, bottom, left] = m[1].trim().split(/\s+/).map((v) => Math.abs(parseFloat(v)));
    assert.ok(top + 24 + bottom >= 44, 'the target is at least 44px tall');
    assert.ok(right + 28 + left >= 44, 'and at least 44px wide');
    // Measured at 390x844, 360x640, 667x375, 844x390 and 1400x900: the bezel X's bottom edge is
    // at least 12px (32px X, 36px compact strip) above the window X's top edge. The window hit area
    // may use up to 8 of them; the bezel X's reach is 8 below its padding box, 2px below the 32px box, so the
    // targets stay at least 2px apart (3 clear rows measured at 390x844).
    assert.ok(top <= 8, 'the target leaves at least 2px to the bezel X');
    const bz = sheet.length && css('pc-monitor.css').match(/\.pc-monitor-bezel > \.pc-monitor-close::after\s*\{[^}]*inset:\s*([^;]+);/);
    assert.ok(bz && Math.abs(parseFloat(bz[1].trim().split(/\s+/)[2])) <= 8, 'the bezel X reach (::after) goes at most 8px below its padding box (2px below the 32px box)');
});


test('phone file toolbar: the Copy and Add tap strips are the drawn width, and 320px keeps them clear of the window X', () => {
    const sheet = css('text-file-minigame.css');
    const pc = css('pc-monitor.css');
    const strip = sheet.match(/\.pc-file-toolbar button\.pc-os-btn::after\s*\{([^}]*)\}/)[1];
    for (const side of ['left', 'right']) assert.match(strip, new RegExp(`\\b${side}: calc\\(-1 \\* var\\(--pc-btn-border\\)\\);`));
    const plain = pc.match(/\n\.pc-monitor button\.pc-os-btn \{([^}]*)\}/)[1];
    assert.equal(plain.match(/border: (\d+px) solid/)[1], plain.match(/--pc-btn-border: (\d+px);/)[1], 'plain: the property is the border drawn');
    const themed = pc.match(/\n\[data-ui-theme\] \.pc-monitor button\.pc-os-btn \{([^}]*)\}/)[1];
    assert.match(themed, /--pc-btn-border: var\(--ui-small-button-px\);/);
    assert.match(themed, /border-width: var\(--pc-btn-border\);/);
    const narrow = sheet.match(/@media \(max-width: 360px\) \{\s*\.pc-monitor \.pc-file-toolbar \{\s*margin-top: (\d+)px;/);
    assert.ok(narrow, 'the narrow-screen rule is there');
    assert.ok(narrow.index > sheet.indexOf('margin: 0 0 4px;'), 'after the base margin, so it wins');
    // Measured at 320x640 without it: the two areas overlapped by 10px
    assert.ok(Number(narrow[1]) - 10 >= 2, 'at least 2px between the areas');
});

// ── K0 client review R1: what the player sees, from the real stylesheets ────────────────────

/** A remote sign-in screen in the monitor with the real sheets loaded; `answer` goes to setRemoteAccounts. */
function remoteScreen({ current = null, preselect, host = 'HB-FIN-02' } = {}) {
    document.body.innerHTML = '<div id="mg"></div>';
    window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
    window.playUISound = () => {};
    const mg = new PasswordMinigame(document.getElementById('mg'), {
        title: 'Sign in',
        signIn: { pcId: 'hb_fin_02', pcName: host, picker: false, tiles: [], current,
                  ...(preselect ? { preselect } : {}),
                  remote: { footholdId: 'jack', linkName: 'Comms port' }, host, captured: [], capturedLoading: true }
    });
    window.MinigameFramework.currentMinigame = mg;
    mg.init();
    return mg;
}
const LENA = { targetId: 'lena', username: 'lfox', label: 'Lena Fox', password: 'x' };
const shownBox = (sel) => { const el = document.querySelector(sel); return !!el && window.getComputedStyle(el).display !== 'none' && el.style.display !== 'none' && !el.hidden; };

test('R1 M3: a late answer after the cap puts the tile row on screen (computed display), not in a folded box', async () => {
    const restore = sizeWindow(800, 600);
    const unsheet = withSheets('password-minigame.css', 'pc-monitor.css');
    try {
        const mg = remoteScreen();
        mg.setRemoteAccounts({ pending: true, accountsPending: true, capturedPending: true, captured: [] });
        assert.equal(shownBox('#signin-form'), true, 'the cap shows the Other user form');
        assert.equal(shownBox('#signin-tiles'), false, 'and the row is folded away behind it');
        mg.setRemoteAccounts({ picker: 'accounts', host: 'HB-FIN-02', tiles: [{ username: 'sokafor', displayName: 'Sam Okafor' }],
            captured: [LENA], pending: false });
        assert.equal(shownBox('#signin-tiles'), true, 'the row is visible once the late answer lands');
        assert.equal(shownBox('#signin-form'), false);
        assert.deepEqual([...document.querySelectorAll('.signin-tile[data-username]')].map(t => shownBox('.signin-tile[data-username="' + t.dataset.username + '"]')), [true]);
        mg.cleanup?.();
    } finally { unsheet(); restore(); }
});

test('R1 M2/M4: Other user shows an empty line; Change shows only where a row waits; a locked screen and a typed screen have none', async () => {
    const restore = sizeWindow(800, 600);
    const unsheet = withSheets('password-minigame.css', 'pc-monitor.css');
    try {
        let mg = remoteScreen();
        mg.setRemoteAccounts({ picker: 'accounts', host: 'HB-FIN-02', tiles: [{ username: 'sokafor', displayName: 'Sam Okafor' }], captured: [] });
        document.querySelector('.signin-other').click();
        assert.equal(document.querySelector('#signin-message').textContent, '', 'no "Choose an account." under the form');
        assert.equal(shownBox('#signin-change'), true, 'Change shows over the form, a row waits');
        assert.equal(shownBox('#signin-tiles'), false, 'the row is folded');
        mg.clearSignInChoice();
        assert.equal(shownBox('#signin-tiles'), true, 'Change brings the row back');
        mg.cleanup?.();

        mg = remoteScreen();
        mg.setRemoteAccounts({ remoteScreen: 'typed', host: 'HB-OPS-02', tiles: [], captured: [] });
        assert.equal(shownBox('#signin-form'), true);
        assert.equal(shownBox('#signin-change'), false, 'a typed screen with no captures has no Change');
        mg.cleanup?.();

        mg = remoteScreen({ current: { username: 'lfox', displayName: 'Lena Fox', via: 'password', locked: true }, preselect: 'lfox' });
        mg.setRemoteAccounts({ picker: 'accounts', host: 'HB-FIN-02', tiles: [{ username: 'lfox', displayName: 'Lena Fox' }], captured: [] });
        assert.equal(shownBox('#signin-form'), true, 'the locked form is on screen');
        assert.equal(shownBox('#signin-change'), false, 'a locked screen has no Change');
        assert.notEqual(document.querySelector('#signin-message').textContent, 'Choose an account.');
        mg.cleanup?.();
    } finally { unsheet(); restore(); }
});

test('R1 M5/m6: a row taller than the space left is capped, scrolls inside, and shows the More below cue', async () => {
    const restore = sizeWindow(800, 600);
    const unsheet = withSheets('password-minigame.css', 'pc-monitor.css');
    try {
        const mg = remoteScreen();
        const pcTiles = ['a', 'b', 'c', 'd', 'e', 'f'].map((u, i) => ({ username: u, displayName: `User ${i}` }));
        const area = document.querySelector('.pc-monitor-area');
        const row = document.querySelector('#signin-tiles');
        // jsdom has no layout: the area is 350 tall and its content runs 120px past that
        Object.defineProperty(area, 'clientHeight', { configurable: true, get: () => 350 });
        // the content gets shorter as the row's cap shrinks it, as a real layout does
        Object.defineProperty(area, 'scrollHeight', { configurable: true, get: () => 470 - (320 - Math.min(320, parseFloat(row.style.maxHeight) || 320)) });
        Object.defineProperty(row, 'offsetHeight', { configurable: true, get: () => Math.min(320, parseFloat(row.style.maxHeight) || 320) });
        Object.defineProperty(row, 'clientHeight', { configurable: true, get: () => 180 });
        Object.defineProperty(row, 'scrollHeight', { configurable: true, get: () => 320 });
        mg.setRemoteAccounts({ picker: 'accounts', host: 'HB-FIN-02', tiles: pcTiles, captured: [LENA] });
        assert.equal(row.classList.contains('signin-tiles-scroll'), true, 'the row is a scroller');
        assert.equal(row.style.maxHeight, '172px', 'capped to the height left (320 - 120 over - 28 for the cue)');
        assert.equal(window.getComputedStyle(row).overflowY, 'auto');
        const more = document.querySelector('#signin-tiles-more');
        assert.equal(more.hidden, false, 'More below shows while rows run on');
        assert.equal(more.textContent, 'More below');
        Object.defineProperty(row, 'scrollTop', { configurable: true, get: () => 140 });
        row.dispatchEvent(new window.Event('scroll'));
        assert.equal(more.hidden, true, 'and goes at the bottom');
        // A row that fits is not capped
        Object.defineProperty(area, 'scrollHeight', { configurable: true, get: () => 350 });
        mg.fitSignInTiles();
        assert.equal(row.classList.contains('signin-tiles-scroll'), false);
        assert.equal(row.style.maxHeight, '');
        mg.cleanup?.();
    } finally { unsheet(); restore(); }
});

test('R1 m6: a long tag is cut with an ellipsis (computed from the sheet), the host label stays on one line, and the cue words match the shared ones', async () => {
    const restore = sizeWindow(800, 600);
    const unsheet = withSheets('password-minigame.css', 'pc-monitor.css');
    try {
        const mg = remoteScreen();
        mg.setRemoteAccounts({ picker: 'known', host: 'HB-FIN-02', tiles: [], captured: [LENA] });
        const tag = window.getComputedStyle(document.querySelector('.signin-tag'));
        assert.equal(tag.overflow, 'hidden');
        assert.equal(tag.textOverflow, 'ellipsis');
        assert.equal(tag.whiteSpace, 'nowrap');
        mg.setSignInMessage("That account can't sign in on HB-FIN-02.", 'error');
        assert.equal(window.getComputedStyle(document.querySelector('#signin-message .signin-nowrap')).whiteSpace, 'nowrap');
        mg.cleanup?.();
    } finally { unsheet(); restore(); }
    const shared = readFileSync(join(here, '../../public/break_escape/js/utils/more-below.js'), 'utf8').match(/MORE_BELOW_TEXT = '([^']+)'/)[1];
    assert.equal(readFileSync(join(here, '../../public/break_escape/js/utils/remote-host-text.js'), 'utf8').match(/REMOTE_MORE_BELOW_TEXT = '([^']+)'/)[1], shared);
});

test('Icon labels: a trailing separator travels with the letter before it in a nowrap tail, text unchanged', async () => {
    const { fitIconLabel } = await imp('minigames/container/container-minigame.js');
    const name = 'Budget_Recon_FINAL_v3_approved.xlsx';
    const label = document.createElement('div');
    label.textContent = name;
    stubWidths(label);
    fitIconLabel(label);
    const words = [...label.querySelectorAll('.desktop-icon-word')];
    assert.ok(words.length >= 2, label.innerHTML);
    for (const w of words) {
        const frag = w.textContent;
        const tail = w.querySelector('.desktop-icon-tail');
        if (/[^_.\-\/][_.\-\/]+$/.test(frag)) {
            assert.ok(tail, `tail span on ${frag}`);
            assert.ok(tail.textContent.length >= 2, 'separator never alone');
            assert.ok(/[^_.\-\/]/.test(tail.textContent[0]), 'tail starts with a letter');
            assert.ok(frag.endsWith(tail.textContent));
        } else {
            assert.equal(tail, null);
        }
    }
    assert.equal(label.dataset.fullName, name, 'full name kept');
    assert.ok(label.querySelector('img') === null);
    // A title is set exactly when the name is cut; either way the test says which
    if (label.classList.contains('desktop-icon-label-cut')) assert.equal(label.getAttribute('title'), name, 'cut label carries the full name as title');
    else assert.equal(label.getAttribute('title'), null, 'uncut label has no title');
});

test('Icon labels: the open state keeps the tail, and the CSS holds it on one line', async () => {
    const { fitIconLabel, expandIconLabel } = await imp('minigames/container/container-minigame.js');
    const name = 'Quarterly_Budget_Reconciliation_FINAL_v3_approved_by_finance.xlsx';
    const label = document.createElement('div');
    label.textContent = name;
    stubWidths(label);
    fitIconLabel(label);
    assert.equal(label.classList.contains('desktop-icon-label-cut'), true, 'long name is cut');
    assert.equal(label.getAttribute('title'), name);
    assert.equal(expandIconLabel(label), true);
    assert.ok(label.classList.contains('desktop-icon-label-open'));
    assert.equal(plain(label.textContent), name, 'text unchanged when open');
    const tails = [...label.querySelectorAll('.desktop-icon-word .desktop-icon-tail')];
    assert.ok(tails.length >= 3, 'tails present in the open state');
    const rec = [...label.querySelectorAll('.desktop-icon-word')].find(w => w.textContent === 'Reconciliation_');
    assert.equal(rec.querySelector('.desktop-icon-tail').textContent, 'n_');
    const box = css('container-minigame.css');
    const at = box.indexOf('.desktop-icon-label .desktop-icon-tail {');
    assert.ok(at >= 0, 'tail rule exists');
    assert.match(box.slice(at, box.indexOf('}', at)), /white-space: nowrap;/);
});

test('Icon labels: splitLabelTail keeps a whole grapheme with the separator', async () => {
    const { splitLabelTail } = await imp('minigames/container/container-minigame.js');
    assert.deepEqual(splitLabelTail('Reconciliation_'), { head: 'Reconciliatio', tail: 'n_' });
    assert.deepEqual(splitLabelTail('a_'), { head: '', tail: 'a_' });
    assert.deepEqual(splitLabelTail('a._'), { head: '', tail: 'a._' });
    assert.deepEqual(splitLabelTail('\u{1F600}_'), { head: '', tail: '\u{1F600}_' }, 'surrogate pair stays whole');
    assert.deepEqual(splitLabelTail('x\u2764\uFE0F_'), { head: 'x', tail: '\u2764\uFE0F_' }, 'VS16 stays with its base');
    assert.deepEqual(splitLabelTail('ab\u0065\u0301_'), { head: 'ab', tail: '\u0065\u0301_' }, 'decomposed e-acute stays whole');
    assert.equal(splitLabelTail('___'), null, 'separators only: no tail');
    assert.deepEqual(splitLabelTail('.config_'), { head: '.confi', tail: 'g_' });
    // Fallback with no Intl.Segmenter: code points, so a surrogate pair still stays whole
    assert.deepEqual(splitLabelTail('Reconciliation_', null), { head: 'Reconciliatio', tail: 'n_' });
    assert.deepEqual(splitLabelTail('\u{1F600}_', null), { head: '', tail: '\u{1F600}_' });
    assert.equal(splitLabelTail('xlsx', null), null);
    assert.equal(splitLabelTail('xlsx'), null, 'no separator: no tail');
    assert.equal(splitLabelTail(''), null);
});

test('a bag never gets the computer frame, whatever its name holds; computers still do', async () => {
    const { isBagType } = await imp('utils/computer-keywords.js');
    const { lastNoteClosesToWorld } = await imp('minigames/container/container-minigame.js');
    for (const t of ['bag', 'bag13', 'briefcase', 'briefcase13', 'briefcase-red-1', 'suitcase', 'suitcase-1', 'handbag', 'backpack', 'Suitcase']) {
        assert.equal(isBagType(t), true, t);
    }
    for (const t of ['bookcase', 'beanbag1', 'entropy_drive_case1', 'laptop', 'pc', 'tablet', '', undefined]) {
        assert.equal(isBagType(t), false, String(t));
    }
    // Both deciders: the window's own, and the one behind the auto-detect and the note return
    const desktop = (scenarioData, name = scenarioData.name) => {
        const containerItem = { name, scenarioData };
        const own = ContainerMinigame.prototype.shouldUseDesktopMode.call({ containerItem });
        const shared = !lastNoteClosesToWorld({ containerItem, itemToTake: true, contents: [] });
        assert.equal(shared, own, `the two checks agree for ${scenarioData.type} "${scenarioData.name}"`);
        return own;
    };
    assert.equal(desktop({ type: 'briefcase', name: 'tablet case' }), false);
    assert.equal(desktop({ type: 'suitcase', name: 'laptop bag' }, 'bag5'), false);
    assert.equal(desktop({ type: 'laptop', name: 'Work laptop' }), true);
    assert.equal(desktop({ type: 'pc', name: 'Reception PC' }), true);
    assert.equal(desktop({ type: 'tablet', name: 'tablet' }), true);
    assert.equal(desktop({ type: 'briefcase', name: 'tablet case', lockType: 'login' }), true, 'a sign-in lock is left as it is');
});

// ── Device looks (BL1 option A): a rack unit for servers, a pale kiosk case ──────────────

test('BL1: computerDevice sorts the campaign PCs by whole words of name, type and sprite', () => {
    const server = [
        { name: 'Exfiltration Upload Terminal', type: 'pc' },
        { name: 'Financial Transaction Server', type: 'pc' },
        { name: 'Custody Console', type: 'pc' },
        { name: 'Cascade Control System', type: 'pc', sprite: 'scada_historian' },
        { name: 'Bench Terminal: Casualty Model', type: 'pc10' }
    ];
    const kiosk = [{ name: 'Contractor Badge Station', type: 'pc' }, { name: 'Visitor Badge Printer', type: 'pc' }];
    const desk = ['IT Monitoring Station', "Maya's Monitor", "Derek's Computer", "Kevin's Workstation",
        "Gary's Workstation", "Danny's Workstation", 'Executive Computer'].map((name) => ({ name, type: 'pc' }));
    for (const o of server) assert.equal(computerDevice(o), 'server', o.name);
    for (const o of kiosk) assert.equal(computerDevice(o), 'kiosk', o.name);
    for (const o of desk) assert.equal(computerDevice(o), null, o.name);
    // Laptops, tablets and phones keep their own look whatever their name
    for (const o of [{ name: 'Server admin laptop', type: 'laptop' }, { name: 'Kiosk tablet', type: 'tablet' },
        { name: 'Console', type: 'phone' }, { name: 'Wrona\'s tablet', type: 'phone', sprite: 'tablet' },
        { name: 'Door controller tablet', type: 'pc' }, { name: 'Terminal', type: 'pc', sprite: 'laptop2' }]) {
        assert.equal(computerDevice(o), null, `${o.type} "${o.name}"`);
    }
    // Whole words only: a word inside another word, or a desk PC that names a server, is a desk
    for (const name of ['Serverless notes PC', 'Consoled', 'Terminally ill', 'Kiosked', 'Racked', 'Observer desk',
        'Terminal PC (desktop with a file)', 'Server room workstation', 'Badge office', 'Badge admin computer']) {
        assert.equal(computerDevice({ name, type: 'pc' }), null, name);
    }
    // Digits and separators: pc3, network_rack1, a rack sprite on a plainly named PC
    assert.equal(computerDevice({ name: 'SV-OPS-01', type: 'pc', sprite: 'network_rack1' }), 'server');
    assert.equal(computerDevice({ name: 'Spare kiosk', type: 'pc3' }), 'kiosk');
    assert.equal(computerDevice({ name: 'Badge Station Terminal', type: 'pc' }), 'kiosk', 'a badge station is a kiosk first');
    assert.equal(computerDevice({ name: 'records_server', type: 'pc' }), 'server');
    assert.equal(computerDevice(null), null);
    assert.equal(computerDevice({}), null);
    assert.deepEqual([...PC_DEVICES], ['server', 'kiosk']);
});

function deviceScene() {
    document.body.innerHTML = '<div id="mg"><div class="minigame-game-container"></div></div>';
    const container = document.getElementById('mg');
    return { container, gameContainer: container.querySelector('.minigame-game-container') };
}

test('BL1: mountPcMonitor sets data-device for a server or a kiosk, and nothing (with the wallpaper) otherwise', () => {
    const restore = sizeWindow(1400, 1000);
    try {
        for (const device of ['server', 'kiosk']) {
            const parts = mountPcMonitor(deviceScene(), { name: 'X', device });
            assert.equal(parts.root.dataset.device, device);
            assert.equal(parts.screen.style.backgroundImage, '', `${device}: no wallpaper inline, the CSS draws its screen`);
            parts.destroy();
        }
        for (const device of [null, undefined, '', 'desk', 'laptop']) {
            const parts = mountPcMonitor(deviceScene(), { name: 'X', device });
            assert.equal(parts.root.hasAttribute('data-device'), false, `${device}: no data-device`);
            parts.destroy();
        }
        const parts = mountPcMonitor(deviceScene(), { name: 'X' });
        assert.equal(parts.root.hasAttribute('data-device'), false, 'no argument: no data-device');
        parts.destroy();
    } finally {
        restore();
    }
});

test('BL1: a server PC\'s sign-in screen, desktop, share window and file all get its look', async () => {
    const restore = sizeWindow(1400, 1000);
    try {
        const server = { id: 'tx_server', type: 'pc', name: 'Financial Transaction Server', locked: true, lockType: 'login' };
        // The sign-in screen: the lockable is the PC
        document.body.innerHTML = '<div id="mg"></div>';
        window.MinigameFramework = { currentMinigame: null, endMinigame: () => {} };
        window.playUISound = () => {};
        const pw = new PasswordMinigame(document.getElementById('mg'), {
            title: 'Sign in', lockable: { scenarioData: server },
            signIn: { pcId: 'tx_server', pcName: server.name, picker: 'accounts', tiles: [] }
        });
        window.MinigameFramework.currentMinigame = pw;
        pw.init();
        assert.equal(document.querySelector('.pc-monitor').dataset.device, 'server', 'the sign-in screen');
        pw.cleanup?.();
        // A desk PC's sign-in screen keeps today's look
        const desk = await signInScreen();
        assert.equal(document.querySelector('.pc-monitor').hasAttribute('data-device'), false, 'a desk PC\'s sign-in screen');
        desk.cleanup?.();
        // The desktop, and the frame it hands to a file
        document.body.innerHTML = '<div id="mg"></div>';
        window.inventory = { items: [] };
        window.eventDispatcher = { emit: () => {} };
        window.fetch = globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: [] }) });
        window.pcSessions = new PcSessions();
        const box = new ContainerMinigame(document.getElementById('mg'), { title: server.name, containerItem: { scenarioData: { ...server, locked: false, lockType: undefined } }, contents: [], desktopMode: true });
        window.MinigameFramework.currentMinigame = box;
        await box.init();
        assert.equal(document.querySelector('.pc-monitor').dataset.device, 'server', 'the desktop');
        const pcScreen = box.pcScreenExtras().pcScreen;
        assert.equal(pcScreen.device, 'server', 'the desktop hands its look on');
        box.cleanup?.();
        document.body.innerHTML = '<div id="mg"></div>';
        const file = new TextFileMinigame(document.getElementById('mg'), {
            title: 'Text File - log.txt', fileName: 'log.txt', fileContent: 'x', lockable: { scenarioData: { type: 'text_file' }, pcScreen }
        });
        window.MinigameFramework.currentMinigame = file;
        file.init();
        assert.equal(document.querySelector('.pc-monitor').dataset.device, 'server', 'a file opened on it');
        file.cleanup?.();
        assert.equal(pcScreenOf({ pcScreen: { name: 'A', pcId: 'a', device: 'kiosk' } }).device, 'kiosk');
        assert.equal(pcScreenOf({ pcScreen: { name: 'A', pcId: 'a', device: 'toaster' } }).device, null, 'an unknown look is dropped');
        // A share opened from a kiosk keeps the kiosk's look, though the share itself is no kiosk
        document.body.innerHTML = '<div id="mg"></div>';
        const parentLockable = { scenarioData: { id: 'badge_printer', type: 'pc', name: 'Visitor Badge Printer' } };
        const share = new ContainerMinigame(document.getElementById('mg'), {
            title: 'Badges', containerItem: { scenarioData: { id: 'badges_share', type: 'network_share', name: '\\\\fs01\\badges', locked: false }, parentLockable }, contents: []
        });
        window.MinigameFramework.currentMinigame = share;
        await share.init();
        assert.equal(document.querySelector('.pc-monitor').dataset.device, 'kiosk', 'the share window');
        share.cleanup?.();
    } finally {
        restore();
    }
});

test('BL1: the device CSS keeps the red remote-view rim, the chin art under the note and buttons, and today\'s phone chin', () => {
    const t = css('pc-monitor.css');
    const sec = t.slice(t.indexOf('/* ── Device looks (BL1 option A)'));
    assert.ok(sec.length > 500, 'the device section');
    assert.doesNotMatch(sec, /\[data-option/, 'no mock-up selector');
    assert.doesNotMatch(sec, /!important/, 'the wallpaper is skipped in JS, so no !important');
    assert.doesNotMatch(sec, /border-radius|blur\(|filter:/);
    // Every screen border colour leaves a remote view's red rim alone
    for (const m of sec.matchAll(/([^{}]*\.pc-monitor-screen[^{}]*)\{([^}]*)\}/g)) {
        if (/border/.test(m[2])) assert.match(m[1], /:not\(\.desktop-frame--remote-view\)/, m[1].trim());
    }
    // The chin's art and the rack ears sit under the buttons and the note
    for (const m of sec.matchAll(/([^{}]*::(?:before|after)[^{}]*)\{([^}]*)\}/g)) {
        if (/content:/.test(m[2])) assert.match(m[2], /z-index: -1;/, m[1].trim());
    }
    // The three server lights only on a full frame; a phone keeps today's light (or none)
    assert.match(sec, /\[data-device="server"\]:not\(\[data-compact\]\) \.pc-monitor-led \{[^}]*width: 34px;/);
    assert.match(sec, /\[data-device="kiosk"\]:not\(\[data-narrow\]\) \.pc-monitor-led/);
    assert.doesNotMatch(sec, /margin-right/, 'the lights take no room measureChinRoom cannot see');
});

test('the laptop takes more of a large screen than a desk PC, up to its own cap', async () => {
    const { PC_LAPTOP_SCREEN_MAX } = await imp('utils/pc-monitor.js');
    const desk = pcMonitorMetrics(2560, 1440);
    const lap = pcMonitorMetrics(2560, 1440, { laptop: true });
    assert.equal(lap.screen.width, PC_LAPTOP_SCREEN_MAX.width);
    assert.equal(lap.screen.height, PC_LAPTOP_SCREEN_MAX.height);
    assert.ok(lap.screen.width > desk.screen.width);
});
