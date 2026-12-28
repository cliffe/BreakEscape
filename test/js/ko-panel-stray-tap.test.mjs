// Stray taps on the knocked-out panel.
//  - A pointer click on Respawn, Main Menu or the Story mode line counts only if its pointerdown was on that
//    button at least PRESS_GUARD_MS after the panel appeared.
//  - A click with no press behind it (event.detail 0) works at once; a held key's repeats do not click.
//  - The Story mode line switches the setting on and off, and the setting is saved.
// Real game-over-screen.js and display-settings.js against jsdom. Run with: bin/test-js test/js/ko-panel-stray-tap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ko-panel-stray-tap-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const copy = (rel) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
};
['ui/game-over-screen.js', 'ui/display-settings.js', 'systems/player-health.js',
 'systems/player-damage-interrupt.js', 'events/combat-events.js', 'config/combat-config.js',
 'utils/desktop-app.js', 'core/respawn-checkpoint.js', 'core/resume-spawn.js',
 'systems/npc-chase-leash.js'].forEach(copy);

const dom = new JSDOM('<!doctype html><body></body>');
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
globalThis.document = dom.window.document;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.window = {
    location: { href: 'http://localhost/games/1', search: '' },
    eventDispatcher: { emit() {}, on() {} },
    addEventListener() {},
    dispatchEvent() {}
};
// A clock the test moves by hand
let clock = 1000;
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true, writable: true });

const imp = (rel, q = '') => import(pathToFileURL(join(dir, rel)).href + q);
const log = console.log; console.log = () => {};
await imp('ui/display-settings.js');
const { GameOverScreen, PRESS_GUARD_MS, STORY_LINK_TEXT, STORY_ON_TEXT } = await imp('ui/game-over-screen.js');

const BUTTONS = ['respawn', 'menu', 'story'];

// A shown panel with each button's action counted
function panel() {
    document.body.innerHTML = '';
    window.beSetStoryMode(false);
    const screen = new GameOverScreen();
    const calls = { respawn: 0, menu: 0, story: 0 };
    screen.restart = () => { calls.respawn++; };
    screen.mainMenu = () => { calls.menu++; };
    const set = window.beSetStoryMode;
    window.beSetStoryMode = (on) => { calls.story++; set(on); };
    const [respawn, menu] = [...screen.overlay.querySelectorAll('button')];
    const buttons = { respawn, menu, story: screen.storyLink };
    const restore = () => { window.beSetStoryMode = set; };
    return { screen, calls, buttons, restore };
}
const fire = (el, type, init = {}) => {
    const Ctor = type.startsWith('key') ? dom.window.KeyboardEvent : dom.window.MouseEvent;
    const e = new Ctor(type, { bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(e);
    return e;
};
const release = (el) => { fire(el, 'pointerup'); fire(el, 'click', { detail: 1 }); };
const tap = (el) => { fire(el, 'pointerdown'); release(el); };
const withPanel = (fn) => () => { const p = panel(); try { fn(p); } finally { p.restore(); p.screen.hide(); } };

test('the guard is 400 ms', () => assert.equal(PRESS_GUARD_MS, 400));

for (const name of BUTTONS) {
    test(`${name}: a press begun before the panel never counts`, withPanel(({ screen, calls, buttons }) => {
        fire(buttons[name], 'pointerdown');
        screen.show();
        clock += 5000;
        release(buttons[name]);
        // and a release with no press on the button at all
        release(buttons[name]);
        assert.equal(calls[name], 0);
    }));

    test(`${name}: a press at 100 ms is ignored, at 500 ms it counts`, withPanel(({ screen, calls, buttons }) => {
        screen.show();
        clock += 100;
        fire(buttons[name], 'pointerdown');
        clock += 2000;   // however late it ends
        release(buttons[name]);
        assert.equal(calls[name], 0);
        screen.hide(); screen.show();
        clock += 500;
        tap(buttons[name]);
        assert.equal(calls[name], 1);
    }));

    test(`${name}: a too-early press is kept from focusing the button, a later one is not`, withPanel(({ screen, buttons }) => {
        const press = () => { fire(buttons[name], 'pointerdown'); fire(buttons[name], 'pointerup'); return fire(buttons[name], 'mousedown').defaultPrevented; };
        fire(buttons[name], 'pointerdown');   // before the panel appeared
        screen.show();
        clock += 5000;
        assert.equal(fire(buttons[name], 'mousedown').defaultPrevented, true, 'begun before the panel');
        screen.hide(); screen.show();
        clock += 100;
        assert.equal(press(), true, '100 ms');
        clock += 400;
        assert.equal(press(), false, '500 ms');
    }));

    test(`${name}: a cancelled press does not count`, withPanel(({ screen, calls, buttons }) => {
        screen.show();
        clock += 500;
        fire(buttons[name], 'pointerdown');
        fire(buttons[name], 'pointercancel');
        release(buttons[name]);
        assert.equal(calls[name], 0);
    }));

    test(`${name}: a press elsewhere released on the button does not count`, withPanel(({ screen, calls, buttons }) => {
        screen.show();
        clock += 500;
        const other = buttons[name === 'menu' ? 'respawn' : 'menu'];
        for (const from of [screen.message, other]) {
            fire(from, 'pointerdown');
            release(buttons[name]);
        }
        assert.equal(calls[name], 0);
    }));

    test(`${name}: a keyboard or assistive click works at once`, withPanel(({ screen, calls, buttons }) => {
        screen.show();
        fire(buttons[name], 'click', { detail: 0 });
        assert.equal(calls[name], 1);
    }));

    test(`${name}: repeating keydowns are stopped, a fresh key press is not`, withPanel(({ screen, buttons }) => {
        screen.show();
        for (const key of ['Enter', ' ']) {
            assert.equal(fire(buttons[name], 'keydown', { key, repeat: true }).defaultPrevented, true, `repeat ${key}`);
        }
        assert.equal(fire(buttons[name], 'keyup', { key: ' ' }).defaultPrevented, true, 'release of a held Space');
        for (const key of ['Enter', ' ']) {
            assert.equal(fire(buttons[name], 'keydown', { key }).defaultPrevented, false, `fresh ${key}`);
        }
        assert.equal(fire(buttons[name], 'keyup', { key: ' ' }).defaultPrevented, false);
        assert.equal(fire(buttons[name], 'keydown', { key: 'Tab', repeat: true }).defaultPrevented, false);
    }));
}

test('Story mode goes on, off and on, saved each time and read back after a reload', async () => {
    const { screen, buttons, restore } = panel();
    restore();
    const line = buttons.story;
    screen.show();
    clock += 500;
    const state = () => [line.textContent, JSON.parse(store.be_display_settings).storyMode, window.beStoryMode];
    assert.deepEqual(state(), [STORY_LINK_TEXT, false, false]);
    let n = 0;
    for (const on of [true, false, true]) {
        tap(line);
        assert.deepEqual(state(), [on ? STORY_ON_TEXT : STORY_LINK_TEXT, on, on]);
        assert.equal(line.style.display, '', 'the line stays for this panel');
        const reloaded = await imp('ui/display-settings.js', `?reload=${++n}`);
        assert.equal(reloaded.getDisplaySettings().storyMode, on);
        assert.equal(window.beStoryMode, on);
    }
    assert.match(STORY_ON_TEXT, /Press this to turn it off\./);
    // next knockout with it on: nothing to offer, so the line hides
    screen.hide(); screen.show();
    assert.equal(line.style.display, 'none');
    screen.hide();
});

test('a second show() starts the guard again', withPanel(({ screen, calls, buttons }) => {
    screen.show();
    clock += 500;
    tap(buttons.respawn);
    assert.equal(calls.respawn, 1);
    fire(buttons.menu, 'pointerdown');   // held across the next knockout
    screen.hide();
    clock += 10000;
    screen.show();
    release(buttons.menu);
    clock += 100;
    tap(buttons.respawn);
    assert.deepEqual([calls.respawn, calls.menu], [1, 0]);
    clock += 400;
    tap(buttons.respawn);
    assert.equal(calls.respawn, 2);
}));

test.after(() => { console.log = log; });
