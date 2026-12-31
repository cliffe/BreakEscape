// The Hacktivity desktop app is one window. Leaving a mission must navigate to the host's "/"
// (which sends the app to its game's event page) and must never close the window or go to the
// admin-only /break_escape/missions page. Covers the shared helper, the game over screen's menu
// button, the showEndScreen button and the in-game menu's app-only "Back to missions" item.
// Real sources run against jsdom; the heavy imports are stubbed.
// Run with: bin/test-js test/js/app-mode-exit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'app-mode-exit-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel, fix = (s) => s) => put(rel, fix(readFileSync(join(js, rel), 'utf8')));

copy('utils/desktop-app.js');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
put('utils/conditional-text.js', 'export function resolveObjectField(o, k) { return o && o[k]; }\n');
copy('utils/escape-html.js');
copy('utils/author-html.js');
put('systems/global-writer.js', 'export function writeGlobal() {}\n');
put('systems/social-intel.js', 'export function grantFact() {}\nexport function readyToastText() { return ""; }\nexport function readyToastTitle() { return ""; }\n');
put('events/combat-events.js', 'export const CombatEvents = {};\n');
put('music/music-controller.js', 'export default { getState() { return {}; } };\n');
put('ui/info-label.js', 'export function setHudLabel() {}\nexport function clearHudLabel() {}\n');
put('systems/player-combat.js', 'export function attacksDisabled() { return false; }\n');
put('systems/player-health.js', 'export function markRespawn() { return false; }\n');
put('ui/display-settings.js',
    'export const UI_THEMES = [], SIZE_STEPS = [], HEALTH_STYLES = [], ATMOSPHERE_LEVELS = [], TEXT_ADVANCE_MODES = [], ROOM_LIGHTING_MODES = [], SHADOW_STYLES = [], DEFAULTS = {};\n' +
    'export function hasGameSettings() { return false; }\nexport function resetGameSettings() {}\n' +
    'export function textAdvanceMode() { return "auto"; }\n' +
    'export function roomLightingMode() { return "full"; }\n' +
    'export function shadowStyleMode() { return "gradient"; }\n' +
    'export function getDisplaySettings() { return {}; }\nexport function updateDisplaySettings() {}\nexport function missionTheme() { return null; }\n');
copy('core/respawn-checkpoint.js');
copy('core/resume-spawn.js');
copy('ui/game-over-screen.js');
copy('ui/game-menu.js');
copy('ui/technique-hints-setting.js');
copy('systems/apply-actions.js');

globalThis.window = {}; // modules touch window at load
globalThis.document = {};
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { isDesktopApp, isAppWindow, appHomeUrl } = await imp('utils/desktop-app.js');
const { GameOverScreen } = await imp('ui/game-over-screen.js');
const { GameMenu, openLink, leaveTarget, quitToShell } = await imp('ui/game-menu.js');
const { showEndScreen } = await imp('systems/apply-actions.js');
console.log = () => {};

const APP_UA = 'Mozilla/5.0 Electron/30.0.0 HacktivityApp/0.1.0 (game=licence-to-hack; edition=demo)';
const BROWSER_UA = 'Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36';

// A jsdom window whose location and close are recorded.
function setup(userAgent, stored = null) {
    const dom = new JSDOM('<!doctype html><body><div id="music-widget-btn-anchor"></div></body>', { pretendToBeVisual: true });
    const w = dom.window;
    const log = { href: [], closed: 0, focused: 0 };
    // jsdom cannot navigate, so stand in for the members the code touches
    const stand = {
        navigator: { userAgent },
        document: w.document,
        location: { set href(v) { log.href.push(v); }, get href() { return 'http://localhost/'; } },
        close: () => { log.closed++; },
        opener: { focus: () => { log.focused++; } },
        addEventListener: w.addEventListener.bind(w),
        removeEventListener: w.removeEventListener.bind(w),
        breakEscapeConfig: { hacktivityMode: true },
        sessionStorage: { getItem: (k) => (k === 'hacktivity.platform' ? stored : null) },
    };
    globalThis.window = stand;
    globalThis.document = w.document;
    return { w: stand, log };
}

test('isDesktopApp: only the app token counts', () => {
    assert.equal(isDesktopApp({ navigator: { userAgent: APP_UA } }), true);
    assert.equal(isDesktopApp({ navigator: { userAgent: BROWSER_UA } }), false);
    assert.equal(isDesktopApp({ navigator: { userAgent: 'HacktivityApp' } }), false);
    assert.equal(isDesktopApp({}), false);
});

const PLAY_MARKER = JSON.stringify({ appWindow: 'play-app', store: 'play', package: 'uk.co.hacktivity.licencetohack', gameKey: 'licence-to-hack' });

test('isAppWindow / appHomeUrl: desktop token, Play marker, platform object, plain browser', () => {
    assert.equal(isAppWindow({ navigator: { userAgent: APP_UA } }), true);
    assert.equal(appHomeUrl({ navigator: { userAgent: APP_UA } }), '/');
    const play = { navigator: { userAgent: BROWSER_UA }, sessionStorage: { getItem: () => PLAY_MARKER } };
    assert.equal(isAppWindow(play), true);
    assert.equal(appHomeUrl(play), '/app/licence-to-hack');
    const viaObject = { navigator: { userAgent: BROWSER_UA }, HacktivityPlatform: { appWindow: 'play-app', homeUrl: () => '/app/x' } };
    assert.equal(isAppWindow(viaObject), true);
    assert.equal(appHomeUrl(viaObject), '/app/x');
    assert.equal(isAppWindow({ navigator: { userAgent: BROWSER_UA }, HacktivityPlatform: { appWindow: 'browser' } }), false);
    assert.equal(isAppWindow({ navigator: { userAgent: BROWSER_UA }, sessionStorage: { getItem: () => 'garbage' } }), false);
    const wrongStore = JSON.stringify({ appWindow: 'play-app', store: 'web', gameKey: 'x' });
    assert.equal(isAppWindow({ navigator: { userAgent: BROWSER_UA }, sessionStorage: { getItem: () => wrongStore } }), false);
    assert.equal(isAppWindow({ navigator: { userAgent: BROWSER_UA }, sessionStorage: { getItem: () => { throw new Error('blocked'); } } }), false);
    assert.equal(isAppWindow({ navigator: { userAgent: BROWSER_UA } }), false);
    assert.equal(appHomeUrl({ navigator: { userAgent: BROWSER_UA } }), '/');
});

test('web app (pwa-app): a window of its own, home is the shell title', () => {
    const pwa = { navigator: { userAgent: BROWSER_UA }, HacktivityPlatform: { appWindow: 'pwa-app', homeUrl: () => '/hacktivities/42/play' } };
    assert.equal(isAppWindow(pwa), true);
    assert.equal(appHomeUrl(pwa), '/hacktivities/42/play');
});

test('Play app: game over menu, end screen and pause menu go to /app/<key> and never close', async () => {
    let { log } = setup(BROWSER_UA, PLAY_MARKER);
    GameOverScreen.prototype.mainMenu.call({});
    assert.deepEqual(log.href, ['/app/licence-to-hack']);

    ({ log } = setup(BROWSER_UA, PLAY_MARKER));
    showEndScreen({ title: 'Done' });
    document.querySelector('#scenario-end-screen button').click();
    assert.deepEqual(log.href, ['/app/licence-to-hack']);
    assert.equal(log.closed, 0);

    const { w } = setup(BROWSER_UA, PLAY_MARKER);
    const calls = [];
    w.stateSync = { syncConfirmed: async () => true };
    const menu = new GameMenu();
    menu._navigate = (url) => calls.push(url);
    menu.overlay.querySelector('[data-action="leave"]').click();
    menu.overlay.querySelector('[data-leave="yes"]').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(calls, ['/app/licence-to-hack']);
});

test('game over main menu: the app goes to /, a browser to the missions page', () => {
    let { log } = setup(APP_UA);
    GameOverScreen.prototype.mainMenu.call({});
    assert.deepEqual(log.href, ['/']);

    ({ log } = setup(BROWSER_UA));
    GameOverScreen.prototype.mainMenu.call({});
    assert.deepEqual(log.href, ['/break_escape/missions']);
});

test('end screen button: the app goes to / and never closes; a browser closes the tab', () => {
    let { log } = setup(APP_UA);
    showEndScreen({ title: 'Done' });
    document.querySelector('#scenario-end-screen button').click();
    assert.deepEqual(log.href, ['/']);
    assert.equal(log.closed, 0);
    assert.equal(log.focused, 0);

    ({ log } = setup(BROWSER_UA));
    showEndScreen({ title: 'Done' });
    document.querySelector('#scenario-end-screen button').click();
    assert.deepEqual(log.href, []);
    assert.equal(log.closed, 1);
});

test('end screen button: a shell with a return link labels it with the shell label', () => {
    let { w, log } = setup(BROWSER_UA);
    w.breakEscapeConfig = { shellReturnUrl: '/shell/debrief', shellReturnLabel: 'Debrief' };
    showEndScreen({ title: 'Done', buttonText: 'Return to Missions' });
    const btn = document.querySelector('#scenario-end-screen button');
    assert.equal(btn.textContent, 'Debrief');
    btn.click();
    assert.deepEqual(log.href, ['http://localhost/shell/debrief']);

    // No return link: the scenario's own text stands, even if a label is set
    ({ w } = setup(BROWSER_UA));
    w.breakEscapeConfig = { shellMenuUrl: '/shell/menu', shellReturnLabel: 'Debrief' };
    showEndScreen({ title: 'Done', buttonText: 'Custom' });
    assert.equal(document.querySelector('#scenario-end-screen button').textContent, 'Custom');
});

test('end screen button: a refused shell link is not followed; a safe menu link is used instead', () => {
    let { w, log } = setup(BROWSER_UA);
    w.breakEscapeConfig = { shellReturnUrl: 'javascript:window.__pwned=1', shellMenuUrl: '/shell/menu' };
    showEndScreen({ title: 'Done' });
    document.querySelector('#scenario-end-screen button').click();
    assert.deepEqual(log.href, ['http://localhost/shell/menu']);

    // Neither link is safe: the button does what it does with no shell (closes the tab)
    ({ w, log } = setup(BROWSER_UA));
    w.breakEscapeConfig = { shellReturnUrl: '//evil.example/x', shellMenuUrl: 'data:text/html,x' };
    showEndScreen({ title: 'Done' });
    document.querySelector('#scenario-end-screen button').click();
    assert.deepEqual(log.href, []);
    assert.equal(log.closed, 1);
});

test('game menu: "Back to missions" exists only in the app', () => {
    setup(BROWSER_UA);
    let menu = new GameMenu();
    assert.ok(menu.overlay.querySelector('[data-action="leave"]') === null);

    setup(APP_UA);
    menu = new GameMenu();
    assert.ok(menu.overlay.querySelector('[data-action="leave"]'));
});

test('game menu: leaving asks first, saves, then goes to /', async () => {
    const { w } = setup(APP_UA);
    const calls = [];
    w.stateSync = { syncConfirmed: async () => { calls.push('sync'); return true; } };
    const menu = new GameMenu();
    menu._navigate = (url) => calls.push(['go', url]);

    menu.overlay.querySelector('[data-action="leave"]').click();
    assert.deepEqual(calls, [], 'asks before leaving');
    const panel = menu.overlay.querySelector('.game-menu-page[data-page="leave"]');
    assert.match(panel.textContent, /saved/i);

    // Stay goes back to a normal page and does not leave
    panel.querySelector('[data-leave="no"]').click();
    assert.deepEqual(calls, []);
    menu.overlay.querySelector('[data-action="leave"]').click();

    menu.overlay.querySelector('.game-menu-page[data-page="leave"] [data-leave="yes"]').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(calls, ['sync', ['go', '/']]);
});

test('game menu: wording says progress is saved and unfinished puzzles restart', () => {
    setup(APP_UA);
    const menu = new GameMenu();
    menu.overlay.querySelector('[data-action="leave"]').click();
    const text = menu.overlay.querySelector('.game-menu-page[data-page="leave"]').textContent;
    assert.match(text, /progress is saved/i);
    assert.match(text, /puzzle or conversation you haven't finished starts again/i);
});

test('game menu: a failed save stays, shows the error, and offers Leave anyway', async () => {
    const { w } = setup(APP_UA);
    let tries = 0;
    w.stateSync = { syncConfirmed: async () => { tries++; return false; } };
    const menu = new GameMenu();
    const urls = [];
    menu._navigate = (u) => urls.push(u);
    menu.overlay.querySelector('[data-action="leave"]').click();
    const panel = menu.overlay.querySelector('.game-menu-page[data-page="leave"]');
    const error = panel.querySelector('.game-menu-leave-error');
    assert.equal(error.hidden, true);

    panel.querySelector('[data-leave="yes"]').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(urls, [], 'does not leave on a failed save');
    assert.equal(error.hidden, false);
    assert.match(error.textContent, /Couldn't save just now/);
    const again = panel.querySelector('[data-leave="yes"]');
    assert.equal(again.textContent, 'Leave anyway');

    again.click();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(urls, ['/']);
    assert.equal(tries, 1, 'Leave anyway does not save again');
});

test('game menu: a save that throws is treated as failed', async () => {
    const { w } = setup(APP_UA);
    w.stateSync = { syncConfirmed: async () => { throw new Error('offline'); } };
    const menu = new GameMenu();
    const urls = [];
    menu._navigate = (u) => urls.push(u);
    menu.overlay.querySelector('[data-action="leave"]').click();
    menu.overlay.querySelector('[data-leave="yes"]').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(urls, []);
    assert.equal(menu.overlay.querySelector('.game-menu-leave-error').hidden, false);
});

// A host game shell (breakEscapeConfig.shellMenuUrl / shellReturnUrl) runs the game in its own
// tab, in a browser or in the app. Its pages win over both the app's "/" and closing the tab.
const SHELL = { hacktivityMode: true, shellMenuUrl: '/hacktivities/7/play/operations?selected=3',
                shellReturnUrl: '/hacktivities/7/play/operations/3/debrief', walkthroughUrl: 'https://example.org/sheet' };

for (const ua of [BROWSER_UA, APP_UA]) {
    const where = ua === APP_UA ? 'app' : 'browser';

    test(`shell (${where}): game over main menu goes to the shell menu`, () => {
        const { w, log } = setup(ua);
        w.breakEscapeConfig = { ...SHELL };
        GameOverScreen.prototype.mainMenu.call({});
        assert.deepEqual(log.href, ['http://localhost' + SHELL.shellMenuUrl], 'the parsed href');
    });

    test(`shell (${where}): end screen button goes to the debrief and never closes`, () => {
        const { w, log } = setup(ua);
        w.breakEscapeConfig = { ...SHELL };
        showEndScreen({ title: 'Done' });
        document.querySelector('#scenario-end-screen button').click();
        assert.deepEqual(log.href, ['http://localhost' + SHELL.shellReturnUrl], 'the parsed href');
        assert.equal(log.closed, 0);
    });

    test(`shell (${where}): one "Save and quit to menu" item that saves, then goes to the shell menu`, async () => {
        const { w } = setup(ua);
        w.breakEscapeConfig = { ...SHELL };
        const calls = [];
        w.stateSync = { syncConfirmed: async () => { calls.push('sync'); return true; } };
        const menu = new GameMenu();
        menu._navigate = (url) => calls.push(['go', url]);
        const items = menu.overlay.querySelectorAll('[data-action="leave"]');
        assert.equal(items.length, 1);
        assert.equal(items[0].textContent, 'Save and quit to menu');
        assert.ok(menu.overlay.querySelector('[data-action="walkthrough"]'));
        items[0].click();
        assert.match(menu.overlay.querySelector('.game-menu-page[data-page="leave"] h3').textContent, /Save and quit to menu/);
        menu.overlay.querySelector('[data-leave="yes"]').click();
        await new Promise((r) => setTimeout(r, 0));
        assert.deepEqual(calls, ['sync', ['go', 'http://localhost' + SHELL.shellMenuUrl]]);
    });
}

test('shell links that fail the check: game over, the pause menu and quitToShell ignore them', () => {
    const BAD = { hacktivityMode: true, shellMenuUrl: 'javascript:window.__pwned=1', shellReturnUrl: 'https://evil.example/debrief' };
    let { w, log } = setup(BROWSER_UA);
    w.breakEscapeConfig = { ...BAD };
    GameOverScreen.prototype.mainMenu.call({});
    assert.deepEqual(log.href, ['/break_escape/missions']);
    assert.equal(leaveTarget(BAD, w), null, 'browser, no safe shell link: no leave item');
    const went = [];
    quitToShell(BAD, (u) => went.push(u));
    assert.deepEqual(went, []);
    // A safe return link is used when the menu link is refused
    assert.deepEqual(leaveTarget({ shellMenuUrl: 'data:text/html,x', shellReturnUrl: '/debrief' }, w),
        { url: 'http://localhost/debrief', label: 'Save and quit to menu' });
    ({ w } = setup(APP_UA));
    assert.equal(leaveTarget(BAD, w).label, 'Back to missions', 'app: falls back to the app home');
});

// The walkthrough link: the Play app hands it to the phone's browser, everything else opens a tab.
test('openLink: Play app sends the link through openOutside and opens no tab', () => {
    const sent = []; const opened = [];
    const w = { HacktivityPlatform: { appWindow: 'play-app', openOutside: (u) => { sent.push(u); return { ok: true, via: 'trampoline' }; } }, open: (...a) => opened.push(a) };
    openLink('https://cliffe.github.io/HacktivityLabSheets/labs/x/', w);
    assert.deepEqual(sent, ['https://cliffe.github.io/HacktivityLabSheets/labs/x/']);
    assert.deepEqual(opened, []);
});

test('openLink: an in-app target falls back to a tab; a refusal opens nothing', () => {
    const opened = [];
    const inApp = { HacktivityPlatform: { appWindow: 'play-app', openOutside: () => ({ ok: false, reason: 'in-app' }) }, open: (...a) => opened.push(a) };
    openLink('/hacktivities/6/play', inApp);
    assert.deepEqual(opened, [['/hacktivities/6/play', '_blank', 'noopener']]);
    opened.length = 0;
    const refused = { HacktivityPlatform: { appWindow: 'play-app', openOutside: () => ({ ok: false, reason: 'purchase' }) }, open: (...a) => opened.push(a) };
    openLink('/pricing', refused);
    assert.deepEqual(opened, []);
});

test('openLink: browser and desktop windows open a tab as before', () => {
    for (const platform of [undefined, { appWindow: 'browser' }, { appWindow: 'desktop-app' }]) {
        const opened = [];
        openLink('https://example.com/', { HacktivityPlatform: platform, open: (...a) => opened.push(a) });
        assert.deepEqual(opened, [['https://example.com/', '_blank', 'noopener']]);
    }
});

// Personal quests S7a: the rite screen owns the pause while it is up, so closing the menu under it resumes nothing
test('game menu nesting: closing the menu while the rite screen is up resumes neither the scene nor the keys', () => {
    for (const rite of [true, false]) {
        const { w } = setup(BROWSER_UA);
        let paused = false;
        const keys = [];
        w.playerHUD = { scene: { scene: { isPaused: () => paused, pause: () => { paused = true; }, resume: () => { paused = false; } } } };
        w.pauseKeyboardInput = () => keys.push('pause');
        w.resumeKeyboardInput = () => keys.push('resume');
        const menu = new GameMenu();
        menu.open();
        assert.equal(w.gameMenuOpen, true);
        assert.equal(paused, true);
        w.riteScreenOpen = rite;
        menu.close();
        assert.equal(w.gameMenuOpen, false);
        assert.equal(paused, rite, rite ? 'still paused under the rite' : 'resumed');
        assert.deepEqual(keys, rite ? ['pause'] : ['pause', 'resume']);
    }
});
