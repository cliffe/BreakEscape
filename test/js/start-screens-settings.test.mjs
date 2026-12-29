// EH start screens in the browser: the difficulty's switches per game (ui/display-settings.js), the
// Difficulty page (ui/difficulty-pick.js) and the technique sentences on the role card
// (ui/role-pick.js). Run: node test/js/start-screens-settings.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const source = readFileSync(join(js, 'ui/display-settings.js'), 'utf8');

const store = {};
const storage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
};
globalThis.localStorage = storage;
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o?.detail; } };
globalThis.document = { documentElement: { dataset: {} }, querySelector: () => ({ getAttribute: () => 'tok' }) };

let loads = 0;
// A game page: its own window, a fresh copy of the module, the one browser's storage
async function openGame(gameId, difficulty) {
    const window = { location: { search: '' }, dispatchEvent: () => {}, localStorage: storage,
                     breakEscapeConfig: difficulty === undefined ? { gameId } : { gameId, difficulty } };
    globalThis.window = window;
    const ds = await import('data:text/javascript;base64,' + Buffer.from(`${source}\n// ${++loads}`).toString('base64'));
    return { ds, window, use: () => { globalThis.window = window; } };
}
const reset = () => Object.keys(store).forEach(k => delete store[k]);
const flags = (w) => [w.beStoryMode, w.bePasswordHints, w.beHintLayers];

test('each difficulty sets Story mode, password hints and the hint layers for its game', async () => {
    reset();
    for (const [word, expected] of [['easy', [true, true, true]], ['normal', [false, true, true]], ['tough', [false, false, false]]]) {
        const g = await openGame(1, word);
        assert.deepEqual(flags(g.window), expected, word);
        assert.equal(g.ds.hasGameSettings(), true);
    }
    assert.equal(store.be_display_settings, undefined, 'opening a game writes nothing browser-wide');
});

test('the difficulty wins over the browser-wide switches and never changes them', async () => {
    reset();
    const wide = JSON.stringify({ storyMode: true, passwordHints: true });
    store.be_display_settings = wide;
    const tough = await openGame(2, 'tough');
    assert.deepEqual(flags(tough.window), [false, false, false]);
    tough.ds.updateDisplaySettings({ storyMode: true, hintLayers: true, passwordHints: true });
    assert.deepEqual(flags(tough.window), [true, true, true], 'the Menu switches still work');
    assert.equal(store.be_display_settings, wide);
    assert.deepEqual(JSON.parse(store['be_game_settings:2']), { storyMode: true, hintLayers: true, passwordHints: true, difficulty: 'tough' });

    tough.ds.updateDisplaySettings({ healthStyle: 'bar' });
    const saved = JSON.parse(store.be_display_settings);
    assert.equal(saved.healthStyle, 'bar', 'other settings are still browser-wide');
    assert.equal(saved.storyMode, true, 'and carry the browser value, not the game one');

    const plain = await openGame(3);
    assert.deepEqual(flags(plain.window), [true, true, true]);
    assert.equal(plain.ds.hasGameSettings(), false);
});

test("Reset goes back to the difficulty's switches", async () => {
    reset();
    const g = await openGame(4, 'easy');
    g.ds.updateDisplaySettings({ storyMode: false, hintLayers: false });
    assert.deepEqual(flags(g.window), [false, true, false]);
    g.ds.resetGameSettings();
    g.ds.updateDisplaySettings({ healthStyle: 'hearts' });
    assert.deepEqual(flags(g.window), [true, true, true]);
    assert.equal(store['be_game_settings:4'], undefined);
});

test('two games in one browser keep their own switches, also after a reload', async () => {
    reset();
    const a = await openGame(5, 'normal');
    a.ds.updateDisplaySettings({ storyMode: true });
    const b = await openGame(6, 'normal');
    assert.equal(b.window.beStoryMode, false);
    b.ds.updateDisplaySettings({ passwordHints: false });
    const again = await openGame(5, 'normal');
    assert.deepEqual(flags(again.window), [true, true, true]);
    assert.deepEqual(flags((await openGame(6, 'normal')).window), [false, false, true]);
});

test('broken storage and unknown words fall back safely', async () => {
    reset();
    store['be_game_settings:7'] = '{not json';
    assert.deepEqual(flags((await openGame(7, 'tough')).window), [false, false, false]);
    store['be_game_settings:7'] = JSON.stringify({ storyMode: 'yes', passwordHints: 1 });
    assert.deepEqual(flags((await openGame(7, 'tough')).window), [false, false, false]);
    for (const bad of ['hard', 'toString', '__proto__', 3, null]) {
        const g = await openGame(8, bad);
        assert.equal(g.ds.hasGameSettings(), false, String(bad));
        assert.equal(g.window.beHintLayers, true);
    }
});

function diffForm(value = 'normal') {
    const radio = { value, checked: true };
    const message = { textContent: '' };
    const next = { disabled: false, hidden: false };
    const cont = { hidden: true };
    const listeners = {};
    return {
        message, next, cont, listeners, radio,
        dataset: { url: '/games/1/difficulty' },
        addEventListener: (name, fn) => { listeners[name] = fn; },
        querySelectorAll: () => [],
        querySelector: sel => ({ '#difficulty-message': message, '#difficulty-next': next, '#difficulty-continue': cont }[sel] ?? radio)
    };
}

async function send(answer, value) {
    const { initDifficultyPick } = await import('../../public/break_escape/js/ui/difficulty-pick.js');
    const form = diffForm(value);
    const sent = [];
    const went = [];
    const pick = initDifficultyPick(form, {
        fetchImpl: async (url, opts) => {
            sent.push({ url, opts });
            if (answer === 'offline') throw new Error('offline');
            return { ok: answer.status === 200, json: async () => answer.body };
        },
        go: url => went.push(url)
    });
    await pick.submit({ preventDefault() {} });
    return { form, sent, went };
}

test('the Difficulty page sends only the word and follows a local redirect', async () => {
    const ok = await send({ status: 200, body: { success: true, redirect_url: '/games/1/role' } }, 'tough');
    assert.deepEqual(JSON.parse(ok.sent[0].opts.body), { difficulty: 'tough' });
    assert.equal(ok.sent[0].opts.headers['X-CSRF-Token'], 'tok');
    assert.deepEqual(ok.went, ['/games/1/role']);

    for (const url of ['https://evil.example/', '//evil.example/', 'javascript:alert(1)', undefined]) {
        const bad = await send({ status: 200, body: { success: true, redirect_url: url } });
        assert.deepEqual(bad.went, [], String(url));
        assert.equal(bad.form.next.disabled, false);
        assert.ok(bad.form.message.textContent);
    }
    assert.deepEqual((await send({ status: 200, body: {} }, 'hard')).sent, [], 'an unknown word is never sent');
});

test('the Difficulty page shows its own words for a refusal and offers a started game', async () => {
    const started = await send({ status: 409, body: { reason: 'started', error: '<b>x</b>' } });
    assert.match(started.form.message.textContent, /already started/);
    assert.equal(started.form.cont.hidden, false);
    assert.equal(started.form.next.hidden, true);
    const offline = await send('offline');
    assert.match(offline.form.message.textContent, /connection/);
    assert.equal(offline.form.next.disabled, false);
});

test('a tap opens one technique sentence at a time, a second tap or Escape closes it', async () => {
    const { initTechniqueTips } = await import('../../public/break_escape/js/ui/role-pick.js');
    const button = () => {
        const attrs = { 'aria-expanded': 'false' };
        const on = {};
        return {
            on, getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; },
            addEventListener: (name, fn) => { on[name] = fn; },
            open: () => attrs['aria-expanded'] === 'true'
        };
    };
    const a = button();
    const b = button();
    initTechniqueTips({ querySelectorAll: () => [a, b] });
    a.on.click();
    assert.deepEqual([a.open(), b.open()], [true, false]);
    b.on.click();
    assert.deepEqual([a.open(), b.open()], [false, true]);
    b.on.click();
    assert.equal(b.open(), false);
    a.on.click();
    a.on.keydown({ key: 'Enter' });
    assert.equal(a.open(), true);
    a.on.keydown({ key: 'Escape' });
    assert.equal(a.open(), false);
    // It still has focus, so the CSS needs telling; leaving the button lifts that
    assert.equal(a.getAttribute('data-dismissed'), 'true');
    a.on.blur();
    assert.equal(a.getAttribute('data-dismissed'), 'false');
    // Second click, then the pointer leaves while the button keeps focus: still hidden
    a.ownerDocument = { activeElement: a };
    a.on.click();
    a.on.click();
    a.on.mouseleave();
    assert.equal(a.getAttribute('data-dismissed'), 'true');
    // Without focus (Safari does not focus a clicked button) leaving does lift it
    a.ownerDocument.activeElement = null;
    a.on.mouseleave();
    assert.equal(a.getAttribute('data-dismissed'), 'false');
    const css = readFileSync(join(js, '../css/player_preferences.css'), 'utf8');
    const rule = css.indexOf('.ss-tech[data-dismissed="true"] + .ss-tech-sentence { display: none; }');
    assert.ok(rule > css.indexOf('.ss-tech:focus + .ss-tech-sentence'), 'the dismissal comes after the focus rule');
});

test('the Menu says which switches belong to this game only', () => {
    const menu = readFileSync(join(js, 'ui/game-menu.js'), 'utf8');
    assert.match(menu, /\$\{hasGameSettings\(\) \? ' In this game, Story mode and the hint switches are saved for this game only\.' : ''\}/);
});

test('Menu changes made under one difficulty do not carry to another (changed before play)', async () => {
    reset();
    const easy = await openGame(9, 'easy');
    easy.ds.updateDisplaySettings({ hintLayers: true, passwordHints: true });
    const tough = await openGame(9, 'tough');
    assert.deepEqual(flags(tough.window), [false, false, false]);
    tough.ds.updateDisplaySettings({ storyMode: true });
    assert.deepEqual(JSON.parse(store['be_game_settings:9']), { storyMode: true, difficulty: 'tough' });
});

test("Tab order: only the chosen card's technique list takes Tab, so it follows its radio", async () => {
    const { orderTechniqueStops } = await import('../../public/break_escape/js/ui/role-pick.js');
    const card = (checked) => {
        const stops = [{}, {}];
        return { stops, querySelector: () => ({ checked }), querySelectorAll: () => stops };
    };
    const cards = [card(false), card(true)];
    orderTechniqueStops({ querySelectorAll: () => cards });
    assert.deepEqual(cards.map(c => c.stops.map(s => s.tabIndex)), [[-1, -1], [0, 0]]);
});

test('sentences show on hover only where the pointer can hover', () => {
    const css = readFileSync(join(js, '../css/player_preferences.css'), 'utf8');
    const rules = css.match(/\.ss-tech:hover \+ \.ss-tech-sentence[^\n]*/g);
    assert.equal(rules.length, 1);
    assert.match(css, /@media \(hover: hover\) \{\s*\.ss-tech:hover \+ \.ss-tech-sentence/);
});
