// Title screen continues on a click, Space or Enter (title-screen-input.js; m02 B1/M11/CF-J).
// Run with: node --test test/js/title-screen-input.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../public/break_escape/js/minigames/title-screen/title-screen-input.js');
const dir = mkdtempSync(join(tmpdir(), 'title-screen-input-'));
writeFileSync(join(dir, 'input.mjs'), readFileSync(src, 'utf8'));
const { continueHintText, titleScreenName, isContinueKey, attachContinueHandlers, startDesktopHold, DESKTOP_HOLD_MS } = await import(pathToFileURL(join(dir, 'input.mjs')).href);

function target() {
    const t = new EventTarget();
    t.count = (type) => t._n?.[type] ?? 0;
    return t;
}
const key = (k, extra = {}) => Object.assign(new Event('keydown'), { key: k, code: extra.code ?? '', repeat: !!extra.repeat });

test('Space, Enter and numpad Enter continue; other keys do not', () => {
    assert.equal(isContinueKey({ key: ' ', code: 'Space' }), true);
    assert.equal(isContinueKey({ key: 'Enter', code: 'Enter' }), true);
    assert.equal(isContinueKey({ key: 'Enter', code: 'NumpadEnter' }), true);
    assert.equal(isContinueKey({ key: 'a', code: 'KeyA' }), false);
    assert.equal(isContinueKey({ key: 'Escape', code: 'Escape' }), false);
    assert.equal(isContinueKey({ key: 'Enter', code: 'Enter', repeat: true }), false);
});

for (const [name, fire] of [
    ['click', (c, d) => c.dispatchEvent(new Event('click'))],
    ['Space', (c, d) => d.dispatchEvent(key(' ', { code: 'Space' }))],
    ['Enter', (c, d) => d.dispatchEvent(key('Enter', { code: 'Enter' }))],
]) {
    test(`${name} continues exactly once and detaches`, () => {
        const c = target(); const d = target();
        let calls = 0;
        attachContinueHandlers(c, d, () => calls++);
        fire(c, d); fire(c, d);
        c.dispatchEvent(new Event('click'));
        d.dispatchEvent(key('Enter', { code: 'Enter' }));
        assert.equal(calls, 1);
    });
}

test('other keys are ignored', () => {
    const c = target(); const d = target();
    let calls = 0;
    attachContinueHandlers(c, d, () => calls++);
    d.dispatchEvent(key('x', { code: 'KeyX' }));
    assert.equal(calls, 0);
});

test('the title screen uses the shared continue handlers', () => {
    const ts = readFileSync(join(here, '../../public/break_escape/js/minigames/title-screen/title-screen-minigame.js'), 'utf8');
    assert.match(ts, /attachContinueHandlers\(this\.container, document,/);
    assert.match(ts, /title-screen-prompt-hint">\$\{continueHintText\(\)\}/);
    assert.match(ts, /hint\.textContent = continueHintText\(\)/);
});

test('the continue hint says Tap on touch-first screens and names the keys elsewhere', () => {
    const win = (...on) => ({ matchMedia: (q) => ({ matches: on.includes(q) }) });
    assert.equal(continueHintText(win('(pointer: coarse)')), 'Tap to continue');
    assert.equal(continueHintText(win('(hover: none)')), 'Tap to continue');
    assert.equal(continueHintText(win()), 'Click, or press Space or Enter');
    assert.equal(continueHintText(undefined), 'Click, or press Space or Enter');
});

function fakeTimers() {
    const t = { pending: new Map(), next: 1 };
    t.setTimeout = (fn, ms) => { const id = t.next++; t.pending.set(id, { fn, ms }); return id; };
    t.clearTimeout = (id) => { t.pending.delete(id); };
    t.fire = () => { for (const [id, { fn }] of [...t.pending]) { t.pending.delete(id); fn(); } };
    return t;
}

test('desktop hold: proceeds once after the hold with no input', () => {
    const c = target(); const d = target(); const t = fakeTimers();
    let calls = 0;
    startDesktopHold(c, d, DESKTOP_HOLD_MS, () => calls++, t);
    assert.equal(DESKTOP_HOLD_MS, 1200);
    assert.equal([...t.pending.values()][0].ms, 1200);
    assert.equal(calls, 0);
    t.fire();
    assert.equal(calls, 1);
    c.dispatchEvent(new Event('click'));
    assert.equal(calls, 1);
});

for (const [name, fire] of [
    ['click', (c, d) => c.dispatchEvent(new Event('click'))],
    ['Space', (c, d) => d.dispatchEvent(key(' ', { code: 'Space' }))],
    ['Enter', (c, d) => d.dispatchEvent(key('Enter', { code: 'Enter' }))],
]) {
    test(`desktop hold: ${name} skips the hold, once, and clears the timer`, () => {
        const c = target(); const d = target(); const t = fakeTimers();
        let calls = 0;
        startDesktopHold(c, d, 1200, () => calls++, t);
        fire(c, d);
        assert.equal(calls, 1);
        assert.equal(t.pending.size, 0);
        t.fire(); fire(c, d);
        assert.equal(calls, 1);
    });
}

test('desktop hold: cancel stops it', () => {
    const c = target(); const d = target(); const t = fakeTimers();
    let calls = 0;
    const cancel = startDesktopHold(c, d, 1200, () => calls++, t);
    cancel(); t.fire(); c.dispatchEvent(new Event('click'));
    assert.equal(calls, 0);
});

test('titleScreenName prefers the scenario title name and falls back to display_name', () => {
    assert.equal(titleScreenName({ missionDisplayName: 'Awareness E8: After the click', missionTitleName: 'After the click' }), 'After the click');
    assert.equal(titleScreenName({ missionDisplayName: 'm01 First Contact' }), 'm01 First Contact');
    assert.equal(titleScreenName({ missionDisplayName: 'm01 First Contact', missionTitleName: '   ' }), 'm01 First Contact');
    assert.equal(titleScreenName({ missionDisplayName: 'x', missionTitleName: 5 }), 'x');
    assert.equal(titleScreenName(undefined), '');
});

// Opt-in painted backdrop (mission.json "title_art" -> breakEscapeConfig.missionTitleArt).
test('titleScreenArt accepts a same-site image path and nothing else', async () => {
    const { titleScreenArt } = await import(pathToFileURL(join(dir, 'input.mjs')).href);
    assert.equal(titleScreenArt({ missionTitleArt: '/break_escape/assets/title_art/ca12_visitor_tailgater.jpg' }),
        '/break_escape/assets/title_art/ca12_visitor_tailgater.jpg');
    assert.equal(titleScreenArt({ missionTitleArt: '  /break_escape/assets/title_art/a.png ' }), '/break_escape/assets/title_art/a.png');
    for (const bad of [undefined, null, 5, '', 'title_art/a.jpg', 'https://evil.example/a.jpg', '//evil.example/a.jpg',
        "/a.jpg');background:url(x", '/break_escape/../a.jpg', '/break_escape/assets/a.svg']) {
        assert.equal(titleScreenArt({ missionTitleArt: bad }), '', `rejects ${String(bad)}`);
    }
    assert.equal(titleScreenArt(undefined), '');
    assert.equal(titleScreenArt({}), '');
});

test('title screen CSS and minigame wire the backdrop opt-in with a reduced-motion guard', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/title-screen.css'), 'utf8');
    const js = readFileSync(join(here, '../../public/break_escape/js/minigames/title-screen/title-screen-minigame.js'), 'utf8');
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.title-screen-art \{ transition: none; \}/);
    assert.match(js, /titleScreenArt\(window\.breakEscapeConfig\)/);
    assert.match(js, /artUrl \? ' has-art' : ''/); // no art, no class: other missions unchanged
});

test('a game with no saved progress says Start?, not Continue?', async () => {
    const { continuePromptText } = await import(pathToFileURL(join(dir, 'input.mjs')).href);
    assert.equal(continuePromptText({ hasProgress: false }), 'Start?');
    assert.equal(continuePromptText({ hasProgress: true }), 'Continue?');
    assert.equal(continuePromptText({}), 'Continue?');
    const touch = (hasProgress) => ({ matchMedia: () => ({ matches: true }), breakEscapeConfig: { hasProgress } });
    assert.equal(continueHintText(touch(false)), 'Tap to start');
    assert.equal(continueHintText(touch(true)), 'Tap to continue');
});

test('titleScreenSubtitle gives the trimmed string, or nothing', async () => {
    const { titleScreenSubtitle } = await import(pathToFileURL(join(dir, 'input.mjs')).href);
    assert.equal(titleScreenSubtitle({ missionTitleSubtitle: '  The Lodge ' }), 'The Lodge');
    for (const c of [undefined, null, {}, { missionTitleSubtitle: '   ' }, { missionTitleSubtitle: 5 },
        { missionTitleSubtitle: ['x'] }, { missionTitleSubtitle: {} }]) {
        assert.equal(titleScreenSubtitle(c), '', JSON.stringify(c));
    }
});

// The real minigame module, with its two browser-bound imports swapped for stubs.
async function titleScreen(config, desktop) {
    const base = join(here, '../../public/break_escape/js/minigames/title-screen');
    const out = mkdtempSync(join(tmpdir(), 'title-screen-mg-'));
    writeFileSync(join(out, 'base.mjs'), 'export class MinigameScene { constructor(c) { this.container = c; } }');
    writeFileSync(join(out, 'desktop.mjs'), `export const isDesktopApp = () => ${desktop};`);
    writeFileSync(join(out, 'mg.mjs'), readFileSync(join(base, 'title-screen-minigame.js'), 'utf8')
        .replace('../framework/base-minigame.js', './base.mjs')
        .replace('../../utils/desktop-app.js', './desktop.mjs')
        .replace('./title-screen-input.js', pathToFileURL(join(dir, 'input.mjs')).href));
    const dom = new JSDOM('<!doctype html><body><div id="t"></div></body>');
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    dom.window.breakEscapeConfig = config;
    const { TitleScreenMinigame } = await import(pathToFileURL(join(out, 'mg.mjs')).href);
    const mg = new TitleScreenMinigame(dom.window.document.getElementById('t'), {});
    mg.init();
    return mg;
}

for (const desktop of [false, true]) {
    test(`subtitle is hidden until the name is typed, and stays text (desktop app: ${desktop})`, async () => {
        const evil = '<img src=x onerror=alert(1)>';
        const mg = await titleScreen({ missionDisplayName: 'x', missionTitleSubtitle: evil }, desktop);
        const el = mg.container.querySelector('.title-screen-subtitle');
        assert.equal(el.previousElementSibling.className, 'title-screen-title');
        assert.equal(el.textContent, evil);
        assert.equal(el.children.length, 0);
        assert.equal(mg.container.querySelectorAll('img[onerror]').length, 0);
        assert.equal(el.style.visibility, 'hidden');
        mg._onTypingComplete(mg.container.querySelector('.title-screen-prompt'));
        assert.equal(el.style.visibility, 'visible');
        mg._detachContinue?.();
    });
}

test('no subtitle field, no element', async () => {
    for (const extra of [{}, { missionTitleSubtitle: '  ' }]) {
        const mg = await titleScreen({ missionDisplayName: 'x', ...extra }, false);
        assert.equal(mg.container.querySelector('.title-screen-subtitle'), null);
        mg._onTypingComplete(mg.container.querySelector('.title-screen-prompt'));
        mg._detachContinue?.();
    }
});

