// Every phone panel's "More below" label, built by the panel's own code (AFTER_RELEASE row 60): a tap
// scrolls its box on by most of what can be seen, nothing under the label gets the press, the second
// tap of a double tap is dropped, a swipe that starts on the label is not blocked, and at the end of
// the list the label takes nothing.
// Run with: node test/js/more-below-panels.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};
const pub = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
for (const k of ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[k] = window[k].bind(window);
for (const k of ['MouseEvent', 'KeyboardEvent', 'HTMLElement', 'Event']) globalThis[k] = window[k];
window.matchMedia = () => ({ matches: true });
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.playUISound = () => {};
window.gameAlert = () => {};
window.gameState = { globalVariables: {} };
window.gameScenario = {};
window.npcManager = { getNPC: () => null };
window.MinigameFramework = { currentMinigame: null, startMinigame() {}, endMinigame() {} };

const imp = (p) => import(pathToFileURL(join(pub, 'js', p)).href);
const { watchModalMoreBelow } = await imp('ui/sprite-grid.js');
const { showInteractionMenu, closeInteractionMenu } = await imp('ui/interaction-menu.js');
const { BleScannerMinigame } = await imp('minigames/ble-scanner/ble-scanner-minigame.js');
const { attachMoreBelow } = await imp('minigames/capture-log/capture-rows.js');
const { ContainerMinigame } = await imp('minigames/container/container-minigame.js');
const { DustingMinigame } = await imp('minigames/dusting/dusting-game.js');
const { NetworkViewMinigame } = await imp('minigames/network-view/network-view-minigame.js');
const { PasswordMinigame } = await imp('minigames/password/password-minigame.js');
const { PatchPanelMinigame } = await imp('minigames/patch-panel/patch-panel-minigame.js');
const { PretextPrepMinigame } = await imp('minigames/pretext-prep/pretext-prep-minigame.js');
const { RogueApMinigame } = await imp('minigames/rogue-ap/rogue-ap-minigame.js');
const { mountPcTaskbar, pcTaskbarModel } = await imp('utils/pc-taskbar.js');

const VIEW = 300;
const CONTENT = 1000;

// jsdom has no layout: give the scrolling box a 300 px view of 1000 px of content
function sized(el) {
    let top = 0;
    Object.defineProperties(el, {
        clientHeight: { configurable: true, get: () => VIEW },
        scrollHeight: { configurable: true, get: () => CONTENT },
        scrollTop: { configurable: true, get: () => top, set: (v) => { top = Math.max(0, Math.min(v, CONTENT - VIEW)); el.dispatchEvent(new window.Event('scroll')); } },
    });
    el.scrollBy = ({ top: d }) => { el.scrollTop = top + d; };
    return el;
}

const root = () => {
    closeInteractionMenu();
    document.body.innerHTML = '';
    const el = document.createElement('div');
    document.body.appendChild(el);
    return el;
};
const listen = (target) => (type, fn, opts) => target?.addEventListener(type, fn, opts);
// A real panel object with only what the method under test reads
function bare(Cls, fields) {
    const m = Object.create(Cls.prototype);
    m.addEventListener = (el, type, fn, opts) => listen(el)(type, fn, opts);
    Object.assign(m, fields);
    return m;
}

// Each panel: the box that scrolls, the label, and the panel's own rule for showing the label
const PANELS = {
    'player preferences sprite grid': () => {
        const host = root();
        // jsdom ignores @media: apply the label's own rules as a phone would
        const css = readFileSync(join(pub, 'css/player_preferences.css'), 'utf8');
        const base = css.match(/\n\.pp-more-below \{[^}]*\}/)[0];
        const phone = css.match(/\.player-preferences-modal-body\.has-more-below \.pp-more-below \{[^}]*\}/)[0];
        const style = document.createElement('style');
        style.textContent = base + '\n' + phone;
        host.appendChild(style);
        host.insertAdjacentHTML('beforeend', '<div id="player-preferences-modal" style="display: flex;"><div class="player-preferences-modal-body"><div>x</div></div></div>');
        const box = sized(host.querySelector('.player-preferences-modal-body'));
        watchModalMoreBelow(document);
        const refresh = () => box.dispatchEvent(new window.Event('scroll'));
        return { box, cue: box.querySelector('.pp-more-below'), refresh };
    },
    'room tap menu': () => {
        root();
        const proto = window.HTMLElement.prototype;
        const isList = (el) => el.classList.contains('be-im-list');
        Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return isList(this) ? CONTENT : 0; } });
        Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return isList(this) ? VIEW : 0; } });
        showInteractionMenu([{ label: 'A', onSelect() {} }, { label: 'B', onSelect() {} }], 200, 200, 'Interact with…', { touch: true });
        const box = sized(document.querySelector('.be-im-list'));
        const refresh = () => box.dispatchEvent(new window.Event('scroll'));
        return { box, cue: document.querySelector('.be-im-more'), refresh };
    },
    'BLE scanner': () => {
        const host = root();
        const m = bare(BleScannerMinigame, { gameContainer: host, setupEventListeners() {} });
        m.createScannerInterface();
        const box = sized(host.querySelector('#ble-device-list'));
        return { box, cue: host.querySelector('#ble-device-more'), refresh: () => m._updateMoreBelow() };
    },
    'capture rows': () => {
        const host = root();
        const box = document.createElement('div');
        host.appendChild(box);
        sized(box);
        const { cue, update } = attachMoreBelow(box);
        host.appendChild(cue);
        return { box, cue, refresh: update };
    },
    'container desktop': () => {
        const host = root();
        host.innerHTML = '<div class="pc-desktop"><div class="desktop-background"></div><div class="desktop-more" hidden><span class="desktop-more-arrow"></span><span class="desktop-more-text">More below</span></div></div>';
        const box = sized(host.querySelector('.desktop-background'));
        const m = bare(ContainerMinigame, { gameContainer: host });
        m.watchDesktopScroll();
        return { box, cue: host.querySelector('.desktop-more'), refresh: () => m.updateDesktopScrollCue() };
    },
    'dusting (sideways phone)': () => {
        const host = root();
        host.innerHTML = '<div class="dusting-root dusting-short"><div class="dusting-panel"><div class="dusting-more" hidden>More below</div></div></div>';
        const box = sized(host.querySelector('.dusting-panel'));
        const more = host.querySelector('.dusting-more');
        const m = bare(DustingMinigame, { root: host.firstElementChild, panel: box, more, step: 'examine' });
        m._bindPanel();
        return { box, cue: more, refresh: () => m._updateMore() };
    },
    'network view': () => {
        const host = root();
        const game = document.createElement('div');
        host.appendChild(game);
        sized(game);
        const m = bare(NetworkViewMinigame, { gameContainer: game });
        m.buildFrame();
        return { box: game, cue: m.moreElement, refresh: () => m.updateScrollCue() };
    },
    'patch panel': () => {
        const host = root();
        const m = new PatchPanelMinigame(host, { panel: { name: 'Panel', ports: [] } });
        m.init();
        return { box: sized(m.scroll), cue: m.more, refresh: () => m.updateScrollCue() };
    },
    'rogue AP': () => {
        const host = root();
        const m = new RogueApMinigame(host, { title: 'Rogue AP' });
        m.init();
        return { box: sized(m.pane), cue: m.more, refresh: () => m.updateScrollCue() };
    },
    'pretext prep': () => {
        const host = root();
        const call = { character: 'quinn', callId: 'c', startKnot: 'floor', knows: {}, lines: {} };
        const social = { people: [], characters: { quinn: { displayName: 'Quinn' } }, intelFacts: {}, pretextNpcs: [call] };
        window.gameScenario = { social };
        const m = new PretextPrepMinigame(host, { callId: 'c', social });
        m.init();
        m.start();
        return { box: sized(m._scrollEl), cue: m._moreEl, refresh: () => m.updateMoreCue() };
    },
    'PC start panel (Places)': () => {
        const host = root();
        mountPcTaskbar(host, pcTaskbarModel({}));
        host.querySelector('.pc-start-panel').hidden = false;
        const box = sized(host.querySelector('.pc-start-places-list'));
        const cue = host.querySelector('.pc-start-more');
        return { box, cue, refresh: () => box.dispatchEvent(new window.Event('scroll')) };
    },
    'sign-in tiles': () => {
        const { m, host } = signIn();
        const box = sized(host.querySelector('#signin-tiles'));
        box.classList.add('signin-tiles-scroll');
        return { box, cue: host.querySelector('#signin-tiles-more'), refresh: () => m.updateSignInTilesMore() };
    },
    'sign-in ways in': () => {
        const { m, host } = signIn();
        const box = sized(host.querySelector('#signin-ways'));
        box.hidden = false;
        box.classList.add('signin-ways-scroll');
        return { box, cue: host.querySelector('#signin-ways-more'), refresh: () => m.updateSignInWaysMore() };
    },
};

function signIn() {
    const host = root();
    const tiles = [{ username: 'sokafor', displayName: 'Sam Okafor' }, { username: 'ishaw', displayName: 'Ian Shaw' }];
    const m = new PasswordMinigame(host, {
        title: 'PC', lockable: { scenarioData: { id: 'pc' } }, type: 'item',
        signIn: { pcId: 'pc', pcName: 'PC', picker: 'accounts', tiles, current: null, remote: { linkName: 'link' } }
    });
    window.MinigameFramework.currentMinigame = m;
    m.init();
    m.start();
    return { m, host };
}

function fire(el, type, { x = 200, y = 290 } = {}) {
    const ev = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
    Object.defineProperty(ev, 'pointerType', { value: 'touch' });
    Object.defineProperty(ev, 'pointerId', { value: 1 });
    el.dispatchEvent(ev);
    return ev;
}
const PRESS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
const tap = (el, o) => PRESS.map((type) => fire(el, type, o));

// Open the panel afresh with its label showing
function open(name) {
    const p = PANELS[name]();
    p.refresh();
    assert.notEqual(p.cue.hidden, true, 'the label shows while there is more');
    return p;
}
// Presses that reach whatever is round the label
function heard() {
    const got = [];
    for (const type of PRESS) document.body.addEventListener(type, hear);
    function hear(e) { got.push(e.type); }
    return { got, stop: () => PRESS.forEach((type) => document.body.removeEventListener(type, hear)) };
}

for (const name of Object.keys(PANELS)) {
    test(`${name}: the "More below" label`, async (t) => {
        await t.test('a tap scrolls by most of a panel and nothing else gets the press', () => {
            const p = open(name);
            assert.equal(p.cue.style.pointerEvents, 'auto', 'the label takes the tap, whatever the CSS says');
            const h = heard();
            tap(p.cue);
            h.stop();
            assert.ok(p.box.scrollTop >= VIEW / 2 && p.box.scrollTop < VIEW, `scrolled ${p.box.scrollTop}`);
            assert.deepEqual(h.got, []);
        });

        await t.test('the second tap of a double tap is dropped', () => {
            const p = open(name);
            const hits = [];
            // what slides into the label's place: a row of the list, and a control beside the label
            const under = [p.box, p.cue.parentElement].map((where, i) => {
                const b = document.createElement('button');
                b.addEventListener('click', () => hits.push(i));
                where.appendChild(b);
                return b;
            });
            tap(p.cue);
            under.forEach((b) => tap(b));
            assert.deepEqual(hits, []);
            under.forEach((b) => tap(b, { x: 20, y: 20 }));
            assert.deepEqual(hits, [0, 1], 'a tap elsewhere works at once');
        });

        await t.test('a swipe that starts on the label is not blocked', () => {
            const p = open(name);
            const down = fire(p.cue, 'pointerdown', { y: 290 });
            const touch = [fire(p.cue, 'touchstart'), fire(p.cue, 'touchmove', { y: 190 })];
            if (p.box.contains(p.cue)) {
                // inside the box the browser scrolls it: nothing may cancel that
                assert.notEqual(p.cue.style.touchAction, 'none');
                const move = fire(p.cue, 'pointermove', { y: 190 });
                assert.deepEqual([down, move, ...touch].map((e) => e.defaultPrevented), [false, false, false, false]);
            } else {
                // a strip outside the box follows the finger, and the swipe is not then a tap too
                assert.equal(p.cue.style.touchAction, 'none');
                fire(p.cue, 'pointermove', { y: 190 });
                assert.equal(p.box.scrollTop, 100);
                fire(p.cue, 'pointerup', { y: 190 });
                fire(p.cue, 'click', { y: 190 });
                assert.equal(p.box.scrollTop, 100);
            }
        });

        await t.test('at the end of the list the label takes nothing', () => {
            const p = open(name);
            p.box.scrollTop = CONTENT;
            p.refresh();
            const style = window.getComputedStyle(p.cue);
            assert.ok(p.cue.hidden || style.display === 'none' || style.visibility === 'hidden'
                || p.cue.style.visibility === 'hidden', 'the label goes');
            const h = heard();
            tap(p.cue);
            h.stop();
            assert.equal(p.box.scrollTop, CONTENT - VIEW);
            assert.deepEqual(h.got, PRESS, 'the press is not swallowed');
        });
    });
}
