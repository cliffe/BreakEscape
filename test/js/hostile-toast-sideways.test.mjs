// pi1 stage 4b: on a short phone held sideways the chat's own "X turns on you" box sat over the
// player once the fight started (tmp/handover/px/m10_1223/shots/F10_fight.png). There the #hostile
// tag raises it as a normal game toast (window.showNotification, a warning), so the HUD lanes place
// it and closing the chat does not take it away. Upright phones and mouse sizes keep the chat's box.
// The real chat-helpers.js and npc-hostile.js run.
// Run with: node test/js/hostile-toast-sideways.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineModuleUrl, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const npcs = new Map([['guard', { id: 'guard', displayName: 'Hall Guard', gender: 'male' }]]);
const gameToasts = [];
const classes = new Set();
globalThis.document = { body: { classList: { contains: c => classes.has(c) } } };
globalThis.window = {
    eventDispatcher: { emit: () => {} },
    gameState: { globalVariables: {} },
    npcManager: { getNPC: (id) => npcs.get(id) || null },
    npcBehaviorManager: { getBehavior: () => null },
    showNotification: (...a) => { gameToasts.push(a); return {}; }
};

const { initNPCHostileSystem } = await import(engineModuleUrl('systems/npc-hostile.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'systems/npc-sprites.js': STUB_NPC_SPRITES } }));
const sys = initNPCHostileSystem();
window.npcHostileSystem = sys;
const { processGameActionTags, hostileToastAsGameToast, HOSTILE_TOAST_SHORT_MAX } = await import(engineModuleUrl('minigames/helpers/chat-helpers.js'));

window.NPCGameBridge = {};
function ui() { const t = []; return { toasts: t, showNotification: (m, k) => t.push({ m, k }) }; }

async function turnAt(vw, vh, compact) {
    window.innerWidth = vw;
    window.innerHeight = vh;
    classes.clear();
    if (compact) classes.add('hud-compact');
    gameToasts.length = 0;
    sys.setNPCHostile('guard', false);
    const u = ui();
    await processGameActionTags(['hostile:guard'], u);
    return u.toasts;
}

for (const [vw, vh] of [[844, 390], [800, 360], [740, 360], [667, 375], [568, 320]]) {
    test(`${vw}x${vh} sideways: one game toast (a warning), no chat box, without body.hud-fight`, async () => {
        const chat = await turnAt(vw, vh, true);
        assert.equal(chat.length, 0, 'the chat box is not used');
        assert.equal(gameToasts.length, 1, 'exactly one game toast');
        const [msg, type, , , options] = gameToasts[0];
        assert.equal(msg, 'Hall Guard turns on you!', 'short enough for the fight column');
        assert.equal(type, 'warning');
        assert.equal(options.whole, true, 'never cut');
        assert.equal(options.staleIf(), false, 'kept while the guard is up');
        const ko = sys.isNPCKO;
        sys.isNPCKO = (id) => id === 'guard';
        try { assert.equal(options.staleIf(), true, 'dropped once the guard is down'); } finally { sys.isNPCKO = ko; }
        assert.equal(classes.has('hud-fight'), false);
    });
}

for (const [vw, vh, compact, why] of [[390, 844, true, 'upright phone'], [360, 740, true, 'upright phone'],
    [1280, 720, false, 'mouse size'], [880, 600, true, 'compact but taller than 500 px'], [844, 390, false, 'no hud-compact yet']]) {
    test(`${vw}x${vh} (${why}): the chat's own box as before, no game toast`, async () => {
        const chat = await turnAt(vw, vh, compact);
        assert.equal(gameToasts.length, 0);
        assert.equal(chat.length, 1);
        assert.equal(chat[0].k, 'warning');
    });
}

test('with no game toast function the chat box is used, even sideways', async () => {
    const keep = window.showNotification;
    delete window.showNotification;
    try {
        assert.equal(hostileToastAsGameToast(), false);
        const chat = await turnAt(844, 390, true);
        assert.equal(chat.length, 1);
    } finally { window.showNotification = keep; }
});

test('the short-height cut is the HUD lanes\' COMPACT_MAX_HEIGHT', async () => {
    const { COMPACT_MAX_HEIGHT } = await import(engineModuleUrl('ui/hud-lanes.js'));
    assert.equal(HOSTILE_TOAST_SHORT_MAX, COMPACT_MAX_HEIGHT);
});
