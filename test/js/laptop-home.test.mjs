// EH1 laptop plan: the laptop's home screen (laptop-home.js with laptop-badges.js): the order of
// the "What's new" cards, the cap of three, clearing, no strip without news, state lines only for
// what is known, the pager, and hostile names kept as text.
// Run with: node test/js/laptop-home.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const badges = await import(pathToFileURL(join(js, 'systems/laptop-badges.js')));
const home = await import(pathToFileURL(join(js, 'minigames/container/laptop-home.js')));

const HOSTILE = '<img src=x onerror="window.pwned=1">';
const app = (id, kind, extra = {}) => ({ id, name: id, laptopApp: { kind, ...extra.laptopApp }, ...(extra.data || {}) });
const NET = app('Networks', 'network-view');
const CATCH = app('Catches', 'capture-log', { laptopApp: { badge: 'captures' } });
const PAGES = app('Pages', 'page-builder', { data: { minigameData: { landingPageId: 'p1' } } });
const PEOPLE = app('People', 'osint-browser');
const ALL = [NET, CATCH, PAGES, PEOPLE];

function fakeWindow() {
    badges.resetForTests();
    const store = new Map();
    let footholds = [];
    const w = {
        breakEscapeConfig: { gameId: 3 },
        localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
        gameState: { globalVariables: {} },
        inventory: { items: [] },
        networkLinks: { list: () => footholds, get: (id) => footholds.find((f) => f.id === id) || null },
        join(name) { footholds = [...footholds, { id: `f${footholds.length}`, network: { id: 'n', name } }]; return footholds.at(-1).id; },
        laptopApps: { isApp: (a) => !!a.laptopApp }
    };
    w.laptopBadges = Object.fromEntries(Object.entries(badges.laptopBadges).map(([k, fn]) => [k, (...a) => {
        // the real functions, bound to this window (the last parameter)
        const arity = { raise: 2, addNews: 2, noteJoin: 1 }[k] ?? 1;
        while (a.length < arity) a.push(undefined);
        return fn(...a, w);
    }]));
    return w;
}

const kickers = (list) => list.map((c) => `${c.kicker} ${c.name}`);

test('cards: newest first, at most three, and clearing one shows the next', () => {
    const w = fakeWindow();
    assert.deepEqual(home.cards(ALL, w), []);
    badges.addNews('app:Pages', {}, w);
    w.gameState.globalVariables.se_captures = { a: { at: 1, note: 'From the desk note.' } };
    badges.raise('captures', 2, w);
    badges.noteJoin({ footholdId: w.join('Guest') }, w);
    badges.addNews('app:People', {}, w);
    let list = home.cards(ALL, w);
    assert.deepEqual(kickers(list), ['NEW APP People', 'JOINED Guest', '2 NEW Catches']);
    assert.equal(list[2].line, 'From the desk note.');
    home.opened(PEOPLE, w);
    assert.deepEqual(kickers(home.cards(ALL, w)), ['JOINED Guest', '2 NEW Catches', 'NEW APP Pages']);
    home.opened(NET, w);
    home.opened(CATCH, w);
    home.opened(PAGES, w);
    assert.deepEqual(home.cards(ALL, w), []);
});

test('an app that appears with something already in it says NEW APP, whichever came first', () => {
    for (const appFirst of [true, false]) {
        const w = fakeWindow();
        w.gameState.globalVariables.se_captures = { a: { at: 1, note: 'From the desk note.' } };
        if (appFirst) badges.addNews(`app:${CATCH.id}`, { content: true, badge: 'captures' }, w);
        badges.raise('captures', 1, w);
        if (!appFirst) badges.addNews(`app:${CATCH.id}`, { content: true, badge: 'captures' }, w);
        const list = home.cards(ALL, w);
        assert.deepEqual(kickers(list), ['NEW APP Catches'], `app first: ${appFirst}`);
        if (appFirst) assert.equal(list[0].line, 'From the desk note.');
        home.opened(CATCH, w);
        assert.deepEqual(home.cards(ALL, w), []);
        badges.raise('captures', 1, w);
        assert.deepEqual(kickers(home.cards(ALL, w)), ['1 NEW Catches']);
    }
});

test('a run of new techniques does not hide an app that has just appeared', () => {
    const w = fakeWindow();
    const NOTES = app('Notebook', 'notebook', { laptopApp: { badge: 'techniques' } });
    const cards = ['one', 'two', 'three', 'four'].map((id) => ({ scenarioData: { type: 'technique_card', id, name: `Technique: ${id}` } }));
    badges.noteTechniques(w); // the first look is the baseline
    badges.addNews(`app:${CATCH.id}`, { content: true, badge: 'captures' }, w);
    w.inventory.items.push(...cards);
    badges.noteTechniques(w);
    const list = kickers(home.cards([NOTES, CATCH], w));
    assert.equal(list.length, 3);
    assert.ok(list.includes('NEW APP Catches'), list.join(' | '));
});

test('each new technique gets its own card, cleared together by the notebook', () => {
    const w = fakeWindow();
    const NOTES = app('Notebook', 'notebook', { laptopApp: { badge: 'techniques' } });
    const cards = ['one', 'two'].map((id) => ({ scenarioData: { type: 'technique_card', id, name: `Technique: ${id}` } }));
    badges.noteTechniques(w); // the first look is the baseline
    w.inventory.items.push(...cards);
    assert.equal(badges.noteTechniques(w), 2);
    assert.deepEqual(kickers(home.cards([NOTES], w)).sort(), ['NOTEBOOK +1 one', 'NOTEBOOK +1 two']);
    home.opened(NOTES, w);
    assert.deepEqual(home.cards([NOTES], w), []);
});

test('a repeat join is not news; no card without an app to open', () => {
    const w = fakeWindow();
    badges.noteJoin({ footholdId: w.join('Guest'), already: true }, w);
    assert.equal(badges.newsFor('join', w), null);
    badges.noteJoin({ footholdId: 'f0' }, w);
    assert.equal(home.cards([CATCH], w).length, 0);
    badges.raise('unclaimed', 1, w);
    badges.addNews('app:Gone', {}, w);
    assert.equal(home.cards([CATCH], w).length, 0);
});

test('state lines say only what the browser knows', () => {
    const w = fakeWindow();
    assert.equal(home.stateLine(NET, w), 'Not joined');
    w.join('Lodge Guest');
    assert.equal(home.stateLine(NET, w), 'On Lodge Guest');
    assert.equal(home.stateLine(CATCH, w), null);
    w.gameState.globalVariables.se_captures = { a: {}, b: {}, c: {} };
    assert.equal(home.stateLine(CATCH, w), '3 kept');
    badges.raise('captures', 2, w);
    assert.equal(home.stateLine(CATCH, w), '2 new');
    assert.equal(home.stateLine(PAGES, w), 'Not used yet');
    w.gameState.globalVariables.se_landing_pages = { p1: {} };
    assert.equal(home.stateLine(PAGES, w), 'Page made');
    assert.equal(home.stateLine(PEOPLE, w), null);
    w.gameState.globalVariables.se_intel_dana_town = true;
    assert.equal(home.stateLine(PEOPLE, w), '1 fact');
    delete w.networkLinks;
    delete w.gameState;
    assert.equal(home.stateLine(NET, w), null);
    assert.equal(home.stateLine(PAGES, w), null);
    assert.equal(home.stateLine(app('x', 'cracker'), w), null);
});

function desktop(shown) {
    document.body.innerHTML = '<div id="g"><div class="container-minigame desktop-mode"><div class="desktop-background"><div class="desktop-icons"></div></div></div></div>';
    const grid = document.querySelector('.desktop-icons');
    for (const item of shown) {
        const icon = document.createElement('div');
        icon.className = 'desktop-icon';
        icon.setAttribute('aria-label', item.name);
        icon.appendChild(document.createElement('img'));
        grid.appendChild(icon);
    }
    const opens = [];
    return { gameContainer: document.getElementById('g'), opens, openLaptopApp: (a) => opens.push(a.id), openLaptopAppByKey: (a, k) => opens.push(`${a.id}:${k}`) };
}
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

test('no news: no strip; the bar says how to open things and nothing the browser does not know', () => {
    const w = fakeWindow();
    delete w.networkLinks;
    home.decorate(desktop(ALL), ALL, w);
    assert.equal($('.laptop-news'), null);
    assert.equal($('.laptop-bar-hint').textContent, 'Tap an app or the notebook to open it.');
    assert.equal($('.laptop-net'), null, 'networks unknown: no chip');
    assert.equal($('.laptop-clock'), null, 'no game clock: no time');
    assert.ok($('.container-minigame').classList.contains('laptop-home'));
});

test('the first-open line: by role, as text, above the strip, gone once an app is opened', () => {
    const w = fakeWindow();
    w.gameScenario = { laptopFirstLine: { global: 'player_role', lines: { examiner: '<b>Read</b> the machines.' } } };
    assert.equal(home.firstLine(w), null, 'no role yet');
    w.gameState.globalVariables.player_role = 'toString';
    assert.equal(home.firstLine(w), null, 'only the lines written');
    w.gameState.globalVariables.player_role = 'examiner';
    badges.addNews('app:Pages', {}, w);
    home.decorate(desktop(ALL), ALL, w);
    assert.equal($$('.laptop-first-line').length, 1);
    assert.equal($('.laptop-first-line').textContent, '<b>Read</b> the machines.');
    assert.equal($('.laptop-first-line b'), null);
    assert.equal($('.desktop-background').firstElementChild.className, 'laptop-first-line');
    home.opened(PEOPLE, w);
    home.decorate(desktop(ALL), ALL, w);
    assert.equal($('.laptop-first-line'), null);
});

test('the bottom bar: a clock only when the game keeps one, and the network joined or not', () => {
    const w = fakeWindow();
    w.gameClock = { configured: false, formatClock: () => '21:14' };
    const scene = desktop(ALL);
    home.decorate(scene, ALL, w);
    assert.equal($('.laptop-clock'), null);
    assert.equal($('.laptop-net').textContent, 'Not joined');
    assert.ok($('.laptop-net').classList.contains('laptop-net-off'));
    w.gameClock.configured = true;
    w.join('Lodge Guest');
    home.decorate(scene, ALL, w);
    assert.equal($$('.laptop-bar').length, 1);
    assert.equal($('.laptop-clock').textContent, '21:14');
    assert.equal($('.laptop-net').textContent, 'Lodge Guest');
    assert.equal($('.laptop-net').classList.contains('laptop-net-off'), false);
    $('.laptop-net').click();
    assert.deepEqual(scene.opens, ['Networks']);
    w.gameClock.configured = false;
    home.decorate(scene, ALL, w);
});

test('the notepad: four lines, then "and N more", and the NEW mark clears', () => {
    const w = fakeWindow();
    const BOOK = app('Notebook', 'notebook', { laptopApp: { badge: 'techniques' } });
    let held = [];
    let unread = [];
    w.laptopNotebook = { heldTechniques: () => held };
    w.laptopBadges.unread = () => unread;
    const scene = desktop([BOOK]);
    const lines = () => $$('.laptop-pad-line').map((l) => l.querySelector('.laptop-pad-name')?.textContent ?? l.textContent);
    const give = (n) => { held = Array.from({ length: n }, (_, i) => ({ card: { id: `t${i}`, name: `Technique: T${i}` } })); };

    home.decorate(scene, [BOOK], w);
    assert.deepEqual(lines(), ['Nothing in here yet.']);
    give(4);
    unread = ['t3'];
    home.decorate(scene, [BOOK], w);
    assert.deepEqual(lines(), ['T3', 'T2', 'T1', 'T0']);
    assert.equal($$('.laptop-pad-newtag').length, 1);
    assert.ok($('.laptop-pad-line').classList.contains('laptop-pad-new'));
    give(6);
    unread = [];
    home.decorate(scene, [BOOK], w);
    assert.equal($$('.laptop-pad').length, 1);
    assert.deepEqual(lines(), ['T5', 'T4', 'T3', 'T2', 'and 2 more']);
    assert.equal($$('.laptop-pad-newtag').length, 0, 'read: the mark goes');
    assert.doesNotMatch($('.laptop-pad').getAttribute('aria-label'), /new/);
});

test('laptopWallpaper: a PNG under assets/, and anything else falls back to the plain desktop', () => {
    assert.equal(home.wallpaperUrl({ laptopWallpaper: 'assets/backgrounds/a.png' }), '/break_escape/assets/backgrounds/a.png');
    for (const p of [undefined, '', 'https://x/a.png', 'assets/../a.png', 'assets//a.png', 'assets/a.png");x', 7]) {
        assert.equal(home.wallpaperUrl({ laptopWallpaper: p }), null, String(p));
    }
    const w = fakeWindow();
    home.decorate(desktop(ALL), ALL, w);
    assert.equal($('.desktop-background').classList.contains('laptop-wallpaper'), false);
    assert.equal($('.desktop-background').style.backgroundImage, '');
});

test('strip before the icons, one button each, pager, key and click, redraw safe', () => {
    const w = fakeWindow();
    badges.addNews('app:Pages', {}, w);
    badges.raise('captures', 1, w);
    const scene = desktop(ALL);
    home.decorate(scene, ALL, w);
    home.decorate(scene, ALL, w);
    assert.equal($$('.laptop-news').length, 1);
    assert.equal($('.desktop-background').firstElementChild.className, 'laptop-news');
    assert.deepEqual($$('.laptop-card').map((c) => c.querySelectorAll('button').length), [1, 1]);
    assert.equal($('.laptop-news-place').textContent, '1 of 2 new');
    $$('.laptop-news-arrow')[1].click();
    assert.equal($('.laptop-news-place').textContent, '2 of 2 new');
    assert.deepEqual($$('.laptop-card').map((c) => c.dataset.current), ['false', 'true']);
    const [first, second] = $$('.laptop-card-open');
    first.click();
    second.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    assert.deepEqual(scene.opens, ['Catches', 'Pages:Enter']);
});

test('hostile names stay text, in cards, state lines and the bar', () => {
    const w = fakeWindow();
    const bad = { ...NET, name: HOSTILE };
    badges.noteJoin({ footholdId: w.join(HOSTILE) }, w);
    badges.addNews('app:Networks', {}, w);
    home.decorate(desktop([bad]), [bad], w);
    assert.equal($$('img[onerror]').length, 0);
    assert.equal($('.laptop-net span').textContent, HOSTILE);
    assert.equal($('.laptop-app-state').textContent, `On ${HOSTILE}`);
    assert.ok($$('.laptop-card-name').some((n) => n.textContent === HOSTILE));
    assert.equal($('.laptop-card-open').textContent, 'Open it');
    assert.equal($('.laptop-card-open').getAttribute('aria-label'), `Open ${HOSTILE}`);
});

test('an app up from the laptop is marked on the body, and the desktop drawing again lifts it', () => {
    const w = fakeWindow();
    home.markAppOpen(w);
    assert.ok(document.body.classList.contains('laptop-app-open'));
    home.decorate(desktop(ALL), ALL, w);
    assert.equal(document.body.classList.contains('laptop-app-open'), false);
});

test('an app with something running says Running on its icon, with a mark, and the others do not', () => {
    const w = fakeWindow();
    w.laptopApps.isRunning = (item) => item === PAGES;
    const scene = desktop(ALL);
    home.decorate(scene, ALL, w);
    const running = [...document.querySelectorAll('.laptop-app-running')];
    assert.equal(running.length, 1);
    assert.match(running[0].getAttribute('aria-label'), /^Pages, Running/);
    assert.equal(running[0].querySelector('.laptop-app-running-line').textContent, 'Running');
    assert.ok(running[0].querySelector('.laptop-app-running-mark'));
});

test('with a casebook, People counts no facts: the globals hold clues and hearsay too', () => {
    const w = fakeWindow();
    w.gameState.globalVariables.se_intel_a = true;
    w.gameScenario = { social: { deduction: {} } };
    assert.equal(home.stateLine(PEOPLE, w), null);
});

test('the Networks row says None in reach with none nearby, Not joined with one', () => {
    const w = fakeWindow();
    const row = app('Nets', 'networks');
    let empty = true;
    w.laptopNetworks = { isEmpty: () => empty, panelConfig: () => null };
    assert.equal(home.stateLine(row, w), 'None in reach');
    empty = false;
    assert.equal(home.stateLine(row, w), 'Not joined');
});

test('None in reach stays on a short screen, where the other state lines are hidden', () => {
    const w = fakeWindow();
    const row = app('Nets', 'networks');
    let empty = true;
    w.laptopNetworks = { isEmpty: () => empty, panelConfig: () => null };
    home.decorate(desktop([row]), [row], w);
    assert.ok($('.laptop-app-state').classList.contains('laptop-app-state-keep'));
    empty = false;
    home.decorate(desktop([row]), [row], w);
    assert.equal([...document.querySelectorAll('.laptop-app-state')].at(-1).classList.contains('laptop-app-state-keep'), false);
});

// ── The laptop frame on an app opened from the laptop (frameApp) ──
function frameScene(sceneType, { disableClose = false } = {}) {
    const container = document.createElement('div');
    container.innerHTML = '<button id="minigame-close">x</button>';
    document.body.appendChild(container);
    const scene = {
        container, params: { disableClose }, closed: 0,
        closeByPlayer() { this.closed += 1; this.sawClosing = home.closingLaptop(); container.remove(); }
    };
    scene.x = container.querySelector('#minigame-close');
    scene.x.addEventListener('click', () => scene.closeByPlayer());
    scene.sceneType = sceneType;
    return scene;
}
const frame = (sceneType, w, opts) => {
    const s = frameScene(sceneType, opts);
    home.frameApp(s, sceneType, w);
    return s;
};
const bar = (s) => s.container.querySelector(':scope > .laptop-frame-bar');

test('frame: "< Laptop" closes the app screen only, so the laptop comes back', () => {
    const w = { pendingContainerReturn: { laptopApp: true } };
    home.markAppOpen(w, PEOPLE);
    const s = frame('osint-browser', w);
    const back = bar(s).querySelector('.laptop-frame-back');
    assert.equal(back.textContent, '< Laptop');
    assert.equal(bar(s).querySelector('.laptop-frame-name').textContent, 'People');
    back.click();
    assert.equal(s.closed, 1);
    assert.equal(home.closingLaptop(), false);
    assert.deepEqual(w.pendingContainerReturn, { laptopApp: true }, 'the return to the laptop stays armed');
    home.markAppClosed();
});

test('frame: X closes the laptop from an app and from an inner screen', () => {
    for (const [app, root, inner] of [[PEOPLE, 'osint-browser', 'notes-reader'], [NET, 'laptop-networks', 'network-view']]) {
        for (const screens of [[root], [root, inner]]) {
            const w = {};
            home.markAppOpen(w, app);
            let s;
            for (const type of screens) s = frame(type, w);
            w.pendingContainerReturn = { laptopApp: true };
            assert.equal(bar(s).querySelector('#minigame-close'), s.x, 'the app\'s own X is moved into the bar');
            s.x.click();
            assert.equal(s.closed, 1);
            assert.equal(s.sawClosing, true, 'closing is known while the screen closes');
            assert.equal(home.closingLaptop(), true, `${app.id}: ${screens.at(-1)}`);
            assert.equal(w.pendingContainerReturn, null);
            home.markAppClosed();
            assert.equal(home.closingLaptop(), false);
        }
    }
});

test('frame: an inner screen\'s back button names where it goes', () => {
    const w = {};
    home.markAppOpen(w, app('Networks', 'networks'));
    frame('laptop-networks', w);
    const s = frame('network-view', w);
    assert.equal(bar(s).querySelector('.laptop-frame-back').textContent, '< Networks');
    bar(s).querySelector('.laptop-frame-back').click();
    assert.equal(home.closingLaptop(), false);
    home.markAppClosed();
});

test('frame: after the X nothing more is framed and the closing lapses on its own', async () => {
    // a follow-up screen is open straight after, so the idle poll would never lift it
    const w = { MinigameFramework: { currentMinigame: {} } };
    home.markAppOpen(w, PEOPLE);
    const s = frame('osint-browser', w);
    s.x.click();
    assert.equal(bar(frame('pin', w)), null, 'the next screen is not framed');
    assert.equal(home.closingLaptop(), true, 'still shut for a 100 ms reopen');
    await new Promise((r) => setTimeout(r, home.CLOSE_LAPSE_MS + 100));
    assert.equal(home.closingLaptop(), false);
    assert.equal(document.body.classList.contains('laptop-app-open'), false);
});

// Escape is the framework's own handler (base-minigame.js), so this one uses the real scene class
test('frame: Escape goes back to the laptop; it does not close it', async () => {
    const saved = { window: globalThis.window, KeyboardEvent: globalThis.KeyboardEvent };
    globalThis.window = dom.window;
    const { MinigameScene } = await import(pathToFileURL(join(js, 'minigames/framework/base-minigame.js')));
    const w = { pendingContainerReturn: { laptopApp: true } };
    home.markAppOpen(w, PEOPLE);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new MinigameScene(container, { title: 'People' });
    const done = [];
    scene.complete = (ok) => done.push(ok);
    scene.init();
    scene.start();
    home.frameApp(scene, 'osint-browser', w);
    assert.ok(bar(scene));
    document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.deepEqual(done, [false]);
    assert.equal(home.closingLaptop(), false);
    assert.deepEqual(w.pendingContainerReturn, { laptopApp: true });
    scene.cleanup();
    container.remove();
    home.markAppClosed();
    await new Promise((r) => setTimeout(r, 60)); // the scene places its X on a later frame
    Object.assign(globalThis, saved);
});

test('frame: nothing opened from the world is framed', () => {
    home.markAppClosed();
    for (const type of ['network-view', 'capture-log', 'osint-browser', 'landing-page-builder']) {
        assert.equal(bar(frame(type, {})), null, type);
    }
    // and with an app open, a conversation, a reader or a screen that cannot be closed
    home.markAppOpen({}, PEOPLE);
    for (const type of ['person-chat', 'phone-chat', 'notes', 'text-file', 'container']) {
        assert.equal(bar(frame(type, {})), null, type);
    }
    assert.equal(bar(frame('osint-browser', {}, { disableClose: true })), null);
    home.markAppClosed();
    // something that is not a laptop app
    home.markAppOpen({}, { id: 'door', name: 'Door' });
    assert.equal(bar(frame('network-view', {})), null);
    home.markAppClosed();
});

test('an overlay is framed though it sets disableClose: its own way out is used', () => {
    const PAGES = { id: 'app_pages', name: 'Page maker', laptopApp: { kind: 'page-builder' } };
    for (const pick of ['.laptop-frame-back', '.laptop-frame-bar .minigame-close-button']) {
        const w = { pendingContainerReturn: { laptopApp: true } };
        home.markAppOpen(w, PAGES);
        const scene = frameScene('landing-page-builder', { disableClose: true });
        let left = 0;
        scene.requestClose = () => { left += 1; scene.container.remove(); };
        home.frameApp(scene, 'landing-page-builder', w);
        assert.ok(bar(scene), pick);
        scene.container.querySelector(pick).click();
        assert.equal(left, 1, pick);
        assert.equal(scene.closed, 0, pick);
        assert.equal(w.pendingContainerReturn === null, pick !== '.laptop-frame-back', pick);
        home.markAppClosed();
    }
});

test('a join made while an app that shows networks is open is not news', () => {
    const w = fakeWindow();
    w.laptopHome = { seeingNetworks: home.seeingNetworks };
    home.markAppOpen(w, NET);
    badges.noteJoin({ footholdId: w.join('Guest') }, w);
    assert.deepEqual(home.cards(ALL, w), []);
    home.markAppOpen(w, PEOPLE);
    badges.noteJoin({ footholdId: w.join('Office') }, w);
    assert.deepEqual(kickers(home.cards(ALL, w)), ['JOINED Office']);
    home.markAppClosed();
});

test('each app kind has a plain line; an unknown or inherited kind has none', () => {
    assert.equal(home.appLine(PEOPLE), 'Look people up');
    assert.equal(home.appLine(CATCH), 'What your devices caught');
    for (const kind of ['nope', 'toString']) assert.equal(home.appLine(app('x', kind)), null);
    assert.equal(home.appLine(app('m', 'mail')), 'Read and write emails');
    assert.equal(Object.keys(home.APP_LINES).length, 11);
});

test('the frame bar is one height for every app: no app draws it larger', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const css = join(here, '../../public/break_escape/css');
    for (const file of readdirSync(css).filter((f) => f.endsWith('.css'))) {
        const sheet = readFileSync(join(css, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const [, selector, body] of sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (!/\.laptop-frame-bar\s*(,|$)/.test(selector.trim())) continue;
            assert.doesNotMatch(body, /\bzoom\s*:|transform\s*:/, `${file}: ${selector.trim()}`);
        }
    }
});

test("What's new cards: a name may run to two lines, and two or three cards share the width", async () => {
    const { readFileSync } = await import('node:fs');
    const sheet = readFileSync(join(here, '../../public/break_escape/css/container-minigame.css'), 'utf8');
    const top = sheet.slice(0, sheet.indexOf('.laptop-bar {'));
    assert.match(top, /\.laptop-card-name,\s*\.laptop-card-line \{[^}]*-webkit-line-clamp: 2;/);
    assert.doesNotMatch(top, /\.laptop-card-name \{[^}]*line-clamp: 1/);
    assert.match(top, /\.laptop-news-cards:has\(> :nth-child\(2\)\) \.laptop-card-lead \{ flex-grow: 1; \}/);
});
