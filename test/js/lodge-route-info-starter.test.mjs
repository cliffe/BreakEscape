// MCI J2 (R1 M2, m1-style source regex replaced): the real startPasswordMinigame hands a route object's resolved line to the
// password screen as `routeInfo`, and a stub of conditional-text.js without routeInfoOf still links (no route info).
// Run with: node --test test/js/lodge-route-info-starter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'error', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const stubAll = (src, stubs) => {
    for (const [spec, url] of Object.entries(stubs)) {
        assert.ok(src.includes(`'${spec}'`), `imports ${spec}`);
        src = src.split(`'${spec}'`).join(`'${url}'`);
    }
    return src;
};
const none = dataUrl('export {};');
const base = {
    './key-lock-system.js': dataUrl('export const generateKeyCutsForLock = () => []; export const doesKeyMatchLock = () => false; export const PREDEFINED_LOCK_CONFIGS = {};'),
    '../utils/key-cut-calculator.js': dataUrl('export default class KeyCutCalculator {}'),
    './lockpick-catch.js': dataUrl('export const catchLockpickInView = () => false;'),
    '../utils/lock-titles.js': dataUrl(read('utils/lock-titles.js')),
    '../minigames/framework/social-overlay.js': dataUrl('export const socialOverlayParams = () => ({});'),
    './triage-starter.js': dataUrl('export const startInboxTriageMinigame = () => {};'),
    '../utils/locked-hint.js': dataUrl('export const withLockedHint = (x) => x; export const lockedHintDuration = (l, ms) => ms; export const getLockedHint = () => ""; export const lockItemId = () => null; export const refusalOptions = () => ({});'),
    '../utils/flag-wording.js': dataUrl('export const rejectionAlert = () => ({ message: "", title: "" });'),
    './episode-starter.js': dataUrl('export const startEpisodeRunner = () => {};'),
    './global-writer.js': dataUrl('export const writeGlobal = () => {};'),
    './ink-minigame-launch.js': none,
    './mapping-minigame.js': none
};
const starters = read('systems/minigame-starters.js');
const withCt = (ctSrc) => dataUrl(stubAll(starters, { ...base, '../utils/conditional-text.js': dataUrl(ctSrc) }));

globalThis.window = {};
const started = [];
window.MinigameFramework = { mainGameScene: {}, startMinigame: (name, scene, params) => started.push({ name, params }) };
window.gameState = { globalVariables: {} };

const ctSrc = read('utils/conditional-text.js').split("'./parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`);
const real = await import(withCt(ctSrc));
const ct = await import(dataUrl(ctSrc));
const PREVIEW = 'The hall laptop. Its sign-in log may show where people were.';
const lockable = (data) => ({ scenarioData: { name: 'Hall laptop', observations: PREVIEW, ...data } });

test('a route object hands its preview to the password screen as routeInfo', () => {
    started.length = 0;
    real.startPasswordMinigame(lockable({ routeObject: true }), 'item', 'pw', () => {});
    assert.equal(started[0].name, 'password');
    assert.equal(started[0].params.routeInfo, PREVIEW);
});

test('held and faded route objects hand over their own line, held first', () => {
    started.length = 0;
    window.routeHeldIds = new Set(['lap']); window.routeFadedIds = new Set(['lap']);
    real.startPasswordMinigame(lockable({ id: 'lap', routeObject: true }), 'item', 'pw', () => {});
    window.routeHeldIds = new Set();
    real.startPasswordMinigame(lockable({ id: 'lap', routeObject: true }), 'item', 'pw', () => {});
    delete window.routeHeldIds; delete window.routeFadedIds;
    assert.equal(started[0].params.routeInfo, ct.ROUTE_HELD_TEXT);
    assert.equal(started[1].params.routeInfo, ct.ROUTE_FADED_TEXT);
});

test('an ordinary lockable passes an empty routeInfo', () => {
    started.length = 0;
    real.startPasswordMinigame(lockable({}), 'item', 'pw', () => {});
    assert.equal(started[0].params.routeInfo, '');
});

test('a conditional-text stub without routeInfoOf still links and passes no route info', async () => {
    const stub = await import(withCt('export function resolveObjectField(d, f, fb) { return d?.[f] ?? fb; }'));
    started.length = 0;
    stub.startPasswordMinigame(lockable({ routeObject: true }), 'item', 'pw', () => {});
    assert.equal(started[0].params.routeInfo, '');
});

test('a route object hands the live-update binder to the password screen; an ordinary lockable hands none (MCI J3)', () => {
    started.length = 0;
    real.startPasswordMinigame(lockable({ routeObject: true }), 'item', 'pw', () => {});
    real.startPasswordMinigame(lockable({}), 'item', 'pw', () => {});
    assert.equal(typeof started[0].params.routeInfoBind, 'function');
    assert.equal(started[1].params.routeInfoBind, null);
});
