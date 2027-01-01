// Keylogger take-back (systems/take-back.js): what is fitted where, the "Take it back" confirm,
// the POST through plantHiding._post with used_on, the tray item, the cleared global, and the
// interactions.js hooks. Run with: node test/js/keylogger-take-back.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'take-back-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
for (const f of ['take-back.js', 'plant-hiding.js']) {
    writeFileSync(join(dir, f), readFileSync(join(js, 'systems', f), 'utf8'));
}
globalThis.window = globalThis;
const { TakeBack, takeBackOn, TAKE_BACK_LABEL } = await import(pathToFileURL(join(dir, 'take-back.js')).href);
await import(pathToFileURL(join(dir, 'plant-hiding.js')).href);

const LEAD = { id: 'rowan_keyboard', name: 'keyboard lead', requiresItem: 'kit_logger', consumesItem: true,
    takeBack: { clearGlobal: 'logger_planted' } };

function world({ status = 200, body = null, confirm = true } = {}) {
    const posts = []; const shown = []; const actions = []; const toasts = []; const emitted = []; const asked = [];
    Object.assign(globalThis, {
        breakEscapeConfig: { gameId: 7 },
        document: { querySelector: () => ({ content: 'csrf' }) },
        gameScenario: {},   // the browser has no startItemsInInventory
        gameState: { globalVariables: { logger_planted: true } },
        gameConfirm: async (...a) => { asked.push(a); return confirm; },
        showServerItem: (item) => shown.push(item),
        applyActions: (list) => { actions.push(list); for (const a of list) globalThis.gameState.globalVariables[a.key] = a.value; },
        gameAlert: (...a) => toasts.push(a),
        eventDispatcher: { emit: (n, d) => emitted.push([n, d]) },
        stateSync: null,
        fetch: async (url, opts) => {
            posts.push({ url, body: JSON.parse(opts.body) });
            const answer = body || { success: true, item: { id: 'kit_logger', name: 'Hardware keylogger' } };
            return { status, json: async () => answer };
        }
    });
    return { posts, shown, actions, toasts, emitted, asked };
}

test('takeBackOn reads true or an object only', () => {
    assert.equal(takeBackOn({ takeBack: true }), true);
    assert.equal(takeBackOn({ takeBack: { clearGlobal: 'x' } }), true);
    assert.equal(takeBackOn({}), false);
    assert.equal(takeBackOn({ takeBack: 'yes' }), false);
    assert.equal(takeBackOn({ takeBack: [] }), false);
});

test('a fit is noted only on a takeBack object; the bootstrap list loads', () => {
    const tb = new TakeBack();
    tb.noteFitted({ id: 'plain', requiresItem: 'kit_logger' }, 'kit_logger');
    assert.equal(tb.fittedItemFor('plain'), null);
    tb.noteFitted(LEAD, 'kit_logger');
    assert.equal(tb.fittedItemFor('rowan_keyboard'), 'kit_logger');
    tb.load([{ item: 'kit_logger', on: 'other_lead' }, { item: 5 }]);
    assert.equal(tb.fittedItemFor('rowan_keyboard'), null);
    assert.equal(tb.fittedItemFor('other_lead'), 'kit_logger');
});

test('confirm, then the POST names the object; the item returns and the global clears', async () => {
    const w = world();
    const tb = new TakeBack();
    tb.load([{ item: 'kit_logger', on: 'rowan_keyboard', name: 'Hardware keylogger' }]);
    const r = await tb.offerFor(LEAD);
    assert.equal(r.action, 'retrieved');
    assert.equal(w.asked[0][1], TAKE_BACK_LABEL);
    assert.equal(w.asked[0][0], 'Take back: Hardware keylogger?\nFitted to: keyboard lead');
    assert.deepEqual(w.posts[0].body, { action_type: 'retrieve', item: { id: 'kit_logger' }, used_on: 'rowan_keyboard' });
    assert.equal(w.shown[0].id, 'kit_logger');
    assert.equal(globalThis.gameState.globalVariables.logger_planted, false);
    assert.equal(tb.fittedItemFor('rowan_keyboard'), null);
    assert.equal(w.emitted[0][0], 'item_taken_back:rowan_keyboard');
    assert.equal((await tb.offerFor(LEAD)).action, 'none', 'nothing left to take');
});

test('the confirm names the PC its lead belongs to; the lead when that PC is not loaded', async () => {
    const w = world({ confirm: false });
    const tb = new TakeBack();
    const lead = { ...LEAD, name: 'Keyboard lead', affordance: { busyBlocksFitting: { of: 'cat_pc' } } };
    tb.noteFitted(lead, 'kit_logger', 'Hardware keylogger');
    globalThis.rooms = { library: { objects: { a: { scenarioData: { id: 'cat_pc', name: 'Catalogue PC' } } } } };
    if (globalThis.window && globalThis.window !== globalThis) globalThis.window.rooms = globalThis.rooms;
    try {
        await tb.offerFor(lead);
        assert.equal(w.asked[0][0], 'Take back: Hardware keylogger?\nFitted to: Catalogue PC');
        globalThis.window.rooms = {};
        await tb.offerFor(lead);
        assert.equal(w.asked[1][0], 'Take back: Hardware keylogger?\nFitted to: Keyboard lead');
    } finally {
        delete globalThis.window.rooms;
    }
});

test('the confirm names the item noted at the fit, with no article before either name', async () => {
    const w = world({ confirm: false });
    const tb = new TakeBack();
    const miras = { ...LEAD, name: "Mira's keyboard lead" };
    tb.noteFitted(miras, 'kit_logger', 'Hardware keylogger');
    await tb.offerFor(miras);
    assert.equal(w.asked[0][0], "Take back: Hardware keylogger?\nFitted to: Mira's keyboard lead");
    tb.load([{ item: 'kit_logger', on: 'rowan_keyboard' }]);   // no name anywhere: the plain fallback
    await tb.offerFor({ ...LEAD, name: undefined });
    assert.equal(w.asked[1][0], 'Take back: your device?');
});

test('Leave it sends nothing', async () => {
    const w = world({ confirm: false });
    const tb = new TakeBack();
    tb.load([{ item: 'kit_logger', on: 'rowan_keyboard' }]);
    assert.equal((await tb.offerFor(LEAD)).action, 'cancelled');
    assert.equal(w.posts.length, 0);
    assert.equal(tb.fittedItemFor('rowan_keyboard'), 'kit_logger');
});

test('a not_fitted refusal drops the stale entry and adds no item', async () => {
    const w = world({ status: 422, body: { success: false, reason: 'not_fitted', message: 'Nothing of yours is fitted there.' } });
    const tb = new TakeBack();
    tb.load([{ item: 'kit_logger', on: 'rowan_keyboard' }]);
    const r = await tb.retrieve(LEAD);
    assert.deepEqual(r, { action: 'refused', reason: 'not_fitted' });
    assert.equal(w.shown.length, 0);
    assert.equal(tb.fittedItemFor('rowan_keyboard'), null);
    assert.equal(globalThis.gameState.globalVariables.logger_planted, true, 'the global stays on a refusal');
    assert.match(w.toasts[0][0], /Nothing of yours/);
});

test('a retry after a lost answer shows the item and clears the global', async () => {
    const w = world({ status: 422, body: { success: false, reason: 'not_fitted', item: { id: 'kit_logger' } } });
    const tb = new TakeBack();
    tb.load([{ item: 'kit_logger', on: 'rowan_keyboard' }]);
    assert.equal((await tb.retrieve(LEAD)).action, 'retrieved');
    assert.equal(w.shown.length, 1);
    assert.equal(globalThis.gameState.globalVariables.logger_planted, false);
    assert.equal(tb.fittedItemFor('rowan_keyboard'), null);
});

test('a second take-back while one is in flight is busy', async () => {
    world();
    const tb = new TakeBack();
    tb.load([{ item: 'kit_logger', on: 'rowan_keyboard' }]);
    const [a, b] = await Promise.all([tb.retrieve(LEAD), tb.retrieve(LEAD)]);
    assert.deepEqual([a.action, b.action].sort(), ['busy', 'retrieved']);
});

test('interactions.js offers the take-back before the requiresItem hint and notes each fit', () => {
    const src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
    const offer = src.indexOf('window.takeBack.offerFor(sprite.scenarioData)');
    const hint = src.indexOf('requiresItemHint(sprite.scenarioData)');
    assert.ok(offer > 0 && offer < hint);
    assert.equal(src.split('window.takeBack?.noteFitted?.(').length - 1, 2, 'plain and gated fits');
    assert.match(readFileSync(join(js, 'core/game.js'), 'utf8'), /takeBack\.load\(gameScenario\.takeBackFitted/);
});

test('a fitted keylogger is remembered, on any object, until it is taken back', async () => {
    world();
    const noted = [];
    globalThis.laptopBadges = { noteLogger: (on, fitted) => noted.push([on, fitted]) };
    try {
        const tb = new TakeBack();
        tb.noteFitted({ id: 'plain_keyboard' }, 'kit_logger', 'Hardware keylogger');
        tb.noteFitted({ id: 'wall_port' }, 'kit_box', 'Drop box');
        tb.noteFitted({ id: 'desk' }, 'k2', 'Kit', { sprite: 'eh_keylogger' });
        assert.deepEqual(noted, [['plain_keyboard', true], ['desk', true]]);
        assert.equal(tb.keyloggerFitted(), false, 'plain objects are not in the take-back list');
        tb.load([{ item: 'kit_logger', on: 'rowan_keyboard', name: 'Hardware keylogger' }]);
        assert.equal(tb.keyloggerFitted(), true);
        noted.length = 0;
        await tb.retrieve(LEAD);
        assert.deepEqual(noted, [['rowan_keyboard', false]]);
        assert.equal(tb.keyloggerFitted(), false);
    } finally {
        delete globalThis.laptopBadges;
    }
});

test('a take-back says so at the end, and says it is waiting only when the answer is slow', async () => {
    const quick = world();
    const a = new TakeBack();
    a.noteFitted(LEAD, 'kit_logger', 'Hardware keylogger');
    assert.equal((await a.retrieve(LEAD)).action, 'retrieved');
    assert.deepEqual(quick.toasts.map((x) => x[0]), ['Back in your bag: Hardware keylogger']);

    const slow = world();
    const answer = globalThis.fetch;
    globalThis.fetch = async (...args) => { await new Promise((ok) => setTimeout(ok, 900)); return answer(...args); };
    const b = new TakeBack();
    b.noteFitted(LEAD, 'kit_logger', 'Hardware keylogger');
    assert.equal((await b.retrieve(LEAD)).action, 'retrieved');
    assert.deepEqual(slow.toasts.map((x) => x[0]), ['Taking it back...', 'Back in your bag: Hardware keylogger']);

    const refused = world({ status: 422, body: { success: false, reason: 'busy', message: 'Not now.' } });
    const c = new TakeBack();
    c.noteFitted(LEAD, 'kit_logger', 'Hardware keylogger');
    await c.retrieve(LEAD);
    assert.deepEqual(refused.toasts.map((x) => x[0]), ['Not now.'], 'a refusal never says it is back');
});
