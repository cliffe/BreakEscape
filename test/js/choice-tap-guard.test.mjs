// A tap meant for Skip must not pick the reply that appears under it (person and phone chat).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.MutationObserver = dom.window.MutationObserver;
const { ChoiceTapGuard, guardChoiceTaps } = await import(pathToFileURL(join(js, 'minigames/helpers/chat-helpers.js')).href);

const X = 100, Y = 350;
function after(presses, shownAt = 1000) {
    const g = new ChoiceTapGuard();
    let shown = false;
    for (const [at, x = X, y = Y] of presses) {
        if (!shown && at >= shownAt) { g.choicesNow(['1. Yes', '2. No'], shownAt); shown = true; }
        g.press(x, y, at);
    }
    if (!shown) g.choicesNow(['1. Yes', '2. No'], shownAt);
    return g;
}

test('a double tap on Skip does not pick, at any double-tap speed', () => {
    for (const gap of [120, 200, 300, 450]) assert.equal(after([[990], [990 + gap]]).isStray(), true, `${gap} ms`);
});

test('mashing: every tap of the run is dropped, the first tap after a pause picks', () => {
    assert.equal(after([[990], [1300], [1600], [1900], [2200]]).isStray(), true);
    assert.equal(after([[990], [1300], [1600], [2200]]).isStray(), false);
});

test('a tap elsewhere soon after Skip picks once the replies have been up a moment', () => {
    assert.equal(after([[990], [1300, X + 200, Y]]).isStray(), false);
});

test('a single tap as the line runs on by itself does not pick; a read one does', () => {
    assert.equal(after([[950]]).isStray(), true, 'began before the replies');
    assert.equal(after([[1150]]).isStray(), true, 'too soon to have seen them');
    assert.equal(after([[1300]]).isStray(), false);
});

test('the same replies drawn again keep their time; a new set starts a new one', () => {
    const g = after([[2000]]);
    g.choicesNow(['1. Yes', '2. No'], 1990);
    assert.equal(g.isStray(), false, 'refresh');
    g.choicesNow([], 2010);
    g.choicesNow(['1. Yes', '2. No'], 2020);
    assert.equal(g.isStray(), true, 'emptied, then offered again');
});

test('wired up: a stray tap never reaches the pick handler, keyboard and later taps do', async () => {
    document.body.innerHTML = '<div id="c"><button id="skip"></button><div id="box"></div></div>';
    const container = document.getElementById('c'), box = document.getElementById('box');
    const picks = [];
    const scene = { container, addEventListener: (el, t, h, o) => el.addEventListener(t, h, o) };
    guardChoiceTaps(scene, box, '.r');
    box.addEventListener('click', (e) => picks.push(e.target.textContent));
    const fire = (el, type, detail) => {
        const e = new dom.window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: X, clientY: Y, detail });
        Object.defineProperty(e, 'timeStamp', { value: performance.now() });   // jsdom stamps epoch time, browsers this clock
        el.dispatchEvent(e);
    };
    const wait = (ms) => new Promise(r => setTimeout(r, ms));

    fire(document.getElementById('skip'), 'pointerdown', 0);
    await wait(20);
    box.innerHTML = '<button class="r">1. Yes</button>';
    await wait(300);
    const reply = box.querySelector('.r');
    fire(reply, 'pointerdown', 0); fire(reply, 'click', 2);
    assert.deepEqual(picks, [], 'second tap of a double tap');
    fire(reply, 'click', 0);
    assert.deepEqual(picks, ['1. Yes'], 'keyboard or scripted click');
    await wait(560);
    fire(reply, 'pointerdown', 0); fire(reply, 'click', 1);
    assert.equal(picks.length, 2, 'a tap of its own');
});

test('both chats use the guard and take a held key as one pick', () => {
    for (const [file, sel, rep] of [
        ['minigames/person-chat/person-chat-minigame.js', '.person-chat-choice-button', /if \(e\.repeat\) return;\s+\/\/ a held key is one pick/],
        ['minigames/phone-chat/phone-chat-minigame.js', '.choice-button', /if \(event\.repeat\) break;\s+\/\/ a held key is one pick/]
    ]) {
        const src = readFileSync(join(js, file), 'utf8');
        assert.ok(src.includes(`guardChoiceTaps(this, this.ui.elements.choicesContainer, '${sel}')`), file);
        assert.match(src, rep, file);
    }
});
