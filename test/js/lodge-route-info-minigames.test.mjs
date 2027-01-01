// MCI slice J, finding A: the route objects that open straight into a minigame (ops log terminal, mail terminal, OSINT
// workstation) never reach the examine toast, so the starter passes the object's resolved observations in as `routeInfo`
// (the preview, or the held line once held) and each minigame shows it as one plain-text line.
// Run with: node --test test/js/lodge-route-info-minigames.test.mjs
// Harness copy list: the real ops-log, mail-client and osint-browser sources with the base classes, in jsdom; ApiClient stubbed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = join(here, '../../public/break_escape/css');
const read = (p) => readFileSync(join(js, p), 'utf8');
const mailFixture = () => JSON.parse(readFileSync(join(here, 'fixtures/social/mail-client-shell.json'), 'utf8'));
const osintFixture = () => JSON.parse(readFileSync(join(here, 'fixtures/social/osint-browser-social.json'), 'utf8'));

const dir = mkdtempSync(join(tmpdir(), 'lodge-route-info-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const files = [
    ...readdirSync(join(js, 'minigames/osint-browser')).filter((f) => f.endsWith('.js')).map((f) => `minigames/osint-browser/${f}`),
    ...readdirSync(join(js, 'minigames/mail-client')).filter((f) => f.endsWith('.js')).map((f) => `minigames/mail-client/${f}`),
    'minigames/ops-log/ops-log-minigame.js', 'minigames/ops-log/ops-log-rows.js', 'systems/deduction-strings.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'utils/conditional-text.js', 'utils/parse-literal.js', 'ui/modal-stack.js', 'ui/casebook-peek.js', 'ui/casebook-button.js',
    'systems/global-writer.js', 'systems/social-intel.js', 'systems/phish-rules.js', 'systems/mail-ink.js',
    'systems/se-lure-send-client.js', 'systems/social-influence.js', 'ui/influence-bar.js', 'systems/captures.js', 'minigames/landing-page-builder/landing-page-model.js'
];
for (const rel of files) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    try { writeFileSync(join(dir, rel), read(rel)); } catch (e) { /* a copy-list entry the file does not need */ }
}
writeFileSync(join(dir, 'api-client.js'), 'export const ApiClient = { logRows: () => new Promise(() => {}) };\n');

const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {}; console.warn = () => {};
window.stateSync = { sync() {} };
window.eventDispatcher = { emit() {} };
window.MinigameFramework = { currentMinigame: null, endMinigame() {}, startMinigame() {} };

const imp = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { OpsLogMinigame } = await imp('minigames/ops-log/ops-log-minigame.js');
const { MailClientMinigame } = await imp('minigames/mail-client/mail-client-minigame.js');
const { OsintBrowserMinigame } = await imp('minigames/osint-browser/osint-browser-minigame.js');
const { resolveObjectField, ROUTE_HELD_TEXT, ROUTE_FADED_TEXT, routeInfoOf: routeInfoText, routeInfoBinderOf } = await imp('utils/conditional-text.js');
const mailData = await imp('minigames/mail-client/mail-data.js');

const PREVIEW = 'The vestry reader log. It may show where people were, or what they have with them.';
const route = (extra = {}) => ({ id: 'lodge_vestry_reader', observations: PREVIEW, routeObject: true, ...extra });
const hostEl = () => { const h = document.getElementById('host'); h.textContent = ''; return h; };

function openOps(info, bind) {
    const params = { sprite: { scenarioData: { id: 'r', type: 'ops_log_terminal', name: 'Reader', minigameData: { logSource: 'x' } } } };
    if (info !== undefined) params.routeInfo = info;
    if (bind) params.routeInfoBind = bind;
    const m = new OpsLogMinigame(hostEl(), params); m.init?.(); m.start(); return m;
}
function openMail(info, bind) {
    window.gameState = { globalVariables: {} };
    const params = { mailClient: mailFixture(), mailState: mailData.emptyMailState(), accountIds: ['guest'] };
    if (info !== undefined) params.routeInfo = info;
    if (bind) params.routeInfoBind = bind;
    const m = new MailClientMinigame(hostEl(), params); window.MinigameFramework.currentMinigame = m; m.init(); m.start(); return m;
}
function openOsint(info, bind) {
    const social = osintFixture();
    window.gameState = { globalVariables: {} }; window.gameScenario = { social };
    const params = {};
    if (info !== undefined) params.routeInfo = info;
    if (bind) params.routeInfoBind = bind;
    const m = new OsintBrowserMinigame(hostEl(), params); m._sceneType = 'osint-browser';
    window.MinigameFramework.currentMinigame = m; m.init(); m.start(); return m;
}

test('routeInfoText: the preview for a route object, the held line once held, nothing for any other object', () => {
    window.gameState = { globalVariables: {} };
    delete window.routeHeldIds; delete window.deductionStrings;
    assert.equal(routeInfoText(route()), PREVIEW);
    assert.equal(routeInfoText(route({ routeHeld: true })), ROUTE_HELD_TEXT, 'the server flag switches it');
    window.routeHeldIds = new Set(['lodge_vestry_reader']);
    assert.equal(routeInfoText(route()), ROUTE_HELD_TEXT, 'and so does a claim or sync answer');
    window.deductionStrings = { routeHeld: 'Nothing new here.' };
    assert.equal(routeInfoText(route()), 'Nothing new here.', 'the mission can word it');
    delete window.routeHeldIds; delete window.deductionStrings;
    assert.equal(routeInfoText({ id: 'x', observations: 'A log.' }), '', 'no marker, no line: other missions are unchanged');
    assert.equal(routeInfoText(null), '');
    assert.equal(routeInfoText(route({ routeHeld: false })), PREVIEW, 'a tray copy is never held');
    assert.equal(routeInfoText({ id: 'x', observations: PREVIEW, routeObject: false }), '', 'routeObject must be exactly true');
    assert.equal(routeInfoText({ id: 'x', routeObject: true }), '', 'a route object with no observations gives an empty line');
    assert.equal(routeInfoText({ id: 'x', routeObject: true, observations: 'Base.', observationVariants: [{ condition: 'globalVars.seen_it === true', value: 'Variant.' }] }), 'Base.', 'no global true: the base text');
    window.gameState = { globalVariables: { seen_it: true } };
    assert.equal(routeInfoText({ id: 'x', routeObject: true, observations: 'Base.', observationVariants: [{ condition: 'globalVars.seen_it === true', value: 'Variant.' }] }), 'Variant.', 'resolved by resolveObjectField');
    window.gameState = { globalVariables: {} };
});

test('routeInfoText: a faded route object shows the destroyed line, held wins, the tray copy and variants keep their text', () => {
    window.gameState = { globalVariables: {} };
    delete window.routeHeldIds; delete window.routeFadedIds; delete window.deductionStrings;
    assert.equal(ROUTE_FADED_TEXT, 'The trace here has been destroyed.');
    assert.equal(routeInfoText(route({ routeFaded: true })), ROUTE_FADED_TEXT, 'the server flag switches it');
    assert.equal(routeInfoText(route({ routeFaded: true, routeHeld: true })), ROUTE_HELD_TEXT, 'held wins over faded');
    assert.equal(routeInfoText(route({ routeFaded: true, routeHeld: false })), PREVIEW, 'a tray copy never shows it');
    assert.equal(routeInfoText(route({ routeFaded: false })), PREVIEW);
    window.routeFadedIds = new Set(['lodge_vestry_reader']);
    assert.equal(routeInfoText(route()), ROUTE_FADED_TEXT, 'a sync answer names it with no reload');
    window.routeHeldIds = new Set(['lodge_vestry_reader']);
    assert.equal(routeInfoText(route()), ROUTE_HELD_TEXT, 'and held still wins');
    delete window.routeHeldIds;
    window.deductionStrings = { routeFaded: 'Burnt out.' };
    assert.equal(routeInfoText(route()), 'Burnt out.', 'the mission can word it');
    assert.equal(routeInfoText({ id: 'z', observations: 'A log.', routeFaded: true }), '', 'no routeObject marker: no line');
    delete window.routeFadedIds; delete window.deductionStrings;
    const own = route({ routeFaded: true, observationVariants: [{ condition: 'never', value: 'Own.' }] });
    assert.equal(routeInfoText(own), PREVIEW, 'an object with its own variants keeps its text');
    assert.equal(resolveObjectField(route({ routeFaded: true }), 'text', 'T'), 'T', 'only observations change');
});

test('ops log terminal: the line shows as plain text, and is absent without routeInfo', () => {
    const m = openOps(PREVIEW);
    const el = m.gameContainer.querySelector('[data-ops-log="route-info"]');
    assert.ok(el, 'the info line exists');
    assert.equal(el.textContent, PREVIEW);
    assert.equal(el.children.length, 0, 'textContent, no markup');
    const bad = openOps('<img src=x onerror=alert(1)> and <b>bold</b>');
    const el2 = bad.gameContainer.querySelector('[data-ops-log="route-info"]');
    assert.equal(el2.querySelector('img'), null, 'author text is never parsed as HTML');
    assert.equal(el2.textContent, '<img src=x onerror=alert(1)> and <b>bold</b>');
    const none = openOps();
    assert.equal(none.gameContainer.querySelector('[data-ops-log="route-info"]').textContent, '', 'empty (hidden by css) with no routeInfo');
    assert.equal(openOps(ROUTE_HELD_TEXT).gameContainer.querySelector('[data-ops-log="route-info"]').textContent, ROUTE_HELD_TEXT, 'the held line');
});

test('mail terminal: the line shows as plain text, and is absent without routeInfo', () => {
    const m = openMail(PREVIEW);
    const el = m.root.querySelector('[data-route-info]');
    assert.ok(el);
    assert.equal(el.textContent, PREVIEW);
    const bad = openMail('<b>x</b>');
    assert.equal(bad.root.querySelector('[data-route-info]').querySelector('b'), null);
    assert.equal(openMail().root.querySelector('[data-route-info]'), null, 'no routeInfo, no element, the DOM is as before');
    assert.equal(openMail('').root.querySelector('[data-route-info]'), null);
});

test('OSINT workstation: the line shows as plain text, and is absent without routeInfo', () => {
    const m = openOsint(PREVIEW);
    const el = m.root.querySelector('[data-route-info]');
    assert.ok(el);
    assert.equal(el.textContent, PREVIEW);
    const bad = openOsint('<i>x</i>');
    assert.equal(bad.root.querySelector('[data-route-info]').querySelector('i'), null);
    assert.equal(openOsint().root.querySelector('[data-route-info]'), null);
});

test('the starters and the ops log dispatch pass routeInfo from the object, and the css has pixel-art rules', () => {
    const starters = read('systems/minigame-starters.js');
    assert.equal((starters.match(/routeInfo: routeInfoOf\(sprite\?\.scenarioData\)/g) || []).length, 2, 'mail and OSINT starters');
    assert.match(read('systems/interactions.js'), /title: sprite\.scenarioData\?\.name \|\| 'Log terminal',\s*routeInfo: routeInfoOf\(sprite\.scenarioData\)/);
    for (const [file, sel] of [['mail-client-minigame.css', '.mail-route-info'], ['osint-browser-minigame.css', '.ob-route-info'], ['ops-log-minigame.css', '.ol-info']]) {
        const text = readFileSync(join(css, file), 'utf8');
        const block = text.slice(text.indexOf(`${sel} {`));
        const body = block.slice(0, block.indexOf('}'));
        assert.ok(text.includes(`${sel} {`), `${file} styles ${sel}`);
        assert.match(body, /border[^;]*2px/, `${sel}: 2px border`);
        assert.doesNotMatch(body, /border-radius:\s*[1-9]/, `${sel}: no radius`);
    }
});

// MCI J3 (J2 R1 m4): with the screen open, a sync that holds or fades the object changes the line, no reopen. The screens
// get the binder through params (the starters pass it) and call it themselves.
test('ops log, mail and OSINT screens follow a sync that holds or fades the object', () => {
    window.gameState = { globalVariables: {} };
    const data = route();
    const fire = () => window.dispatchEvent(new window.CustomEvent('break-escape:route-info', { detail: { ids: [data.id] } }));
    for (const [name, open] of [['ops log', openOps], ['mail', openMail], ['osint', openOsint]]) {
        delete window.routeHeldIds; delete window.routeFadedIds; delete window.deductionStrings;
        const m = open(PREVIEW, routeInfoBinderOf(data));
        const note = () => m.gameContainer.querySelector('[data-route-info]');
        assert.equal(note().textContent, PREVIEW, `${name}: preview first`);
        window.routeFadedIds = new Set([data.id]); fire();
        assert.equal(note().textContent, ROUTE_FADED_TEXT, `${name}: faded line, no reopen`);
        window.routeHeldIds = new Set([data.id]); fire();
        assert.equal(note().textContent, ROUTE_HELD_TEXT, `${name}: held line`);
    }
    delete window.routeHeldIds; delete window.routeFadedIds;
});

test('a screen with no binder (an ordinary object) is untouched by a route event', () => {
    const m = openOps(PREVIEW);
    window.dispatchEvent(new window.CustomEvent('break-escape:route-info', { detail: { ids: ['lodge_vestry_reader'] } }));
    assert.equal(m.gameContainer.querySelector('[data-route-info]').textContent, PREVIEW);
});
