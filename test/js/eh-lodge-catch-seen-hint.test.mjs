// eh_lodge: the five post-catch triggers (t_lodge_catch_<member>_post) show their "Seen" hint.
// Driven through the real scenario-triggers.js and apply-actions.js with the scenario's own triggers:
// the event the needs system emits (npc_caught_at_post:<id>, inMinigame true when a lock is being
// picked at the post) reaches gameAlert as a hint that skips the waiting line (immediate), so it is
// not parked behind a call's toasts. A panel that is open still holds it until the close (that is
// notifications.js, not this action). Menon's trigger is silent once Ravi has asked for his stick
// (pq_ded_l_menon_taken): he sent the player to the bag.
// Run with: bin/test-js test/js/eh-lodge-catch-seen-hint.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderScenario, root } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('eh_lodge');
const skip = error || false;
const js = join(root, 'public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const condUrl = dataUrl(read('utils/global-condition.js').split("'./parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`));

const alerts = [];
const influences = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    lockRef: (i) => i?.opens_lock,
    eventDispatcher: { on() {}, off() {}, emit() {} },
    gameAlert: (...a) => alerts.push(a),
    // the influence action is not under test: record that it ran
    applyInfluence: (a) => influences.push(a)
};
const { applyActions } = await import(dataUrl(read('systems/apply-actions.js')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal() {}')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));
const { installScenarioTriggers } = await import(dataUrl(read('systems/scenario-triggers.js')
    .split("'../utils/global-condition.js'").join(`'${condUrl}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal(k, v) { window.gameState.globalVariables[k] = v; return []; }')}'`)));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const MEMBERS = ['menon', 'oduya', 'wrona', 'quayle', 'hargreaves'];
const quietly = async (fn) => {
    const log = console.log; console.log = () => {};
    try { return await fn(); } finally { console.log = log; }
};

async function catchAt(member, globals = {}) {
    alerts.length = 0;
    window.gameState.globalVariables = { ...globals };
    const dispatcher = new Dispatcher();
    window.eventDispatcher = dispatcher;
    const handle = installScenarioTriggers({ scenario, dispatcher, applyActions });
    await quietly(async () => {
        dispatcher.emit('game_loaded', {});
        dispatcher.emit(`npc_caught_at_post:ded_l_${member}`, { npcId: `ded_l_${member}`, objectId: 'x', playerDistance: 10, inMinigame: true });
        await new Promise((r) => setTimeout(r, 20));
    });
    handle.uninstall();
    return [...alerts];
}

for (const member of MEMBERS) {
    test(`${member}: the post-catch trigger carries an immediate Seen hint`, { skip }, () => {
        const t = (scenario.triggers || []).find((x) => x.id === `t_lodge_catch_${member}_post`);
        assert.ok(t, 'trigger exists');
        const hints = t.actions.filter((a) => a.type === 'hint');
        assert.equal(hints.length, 1);
        assert.equal(hints[0].title, 'Seen');
        assert.equal(hints[0].immediate, true);
        assert.equal(hints[0].tone, 'warning', 'a warning is not held behind the open pick (notifications.js HOLDABLE_TYPES)');
        assert.ok(hints[0].message && hints[0].message.length > 0);
    });

    test(`${member}: caught at the post with a lock open, the hint reaches the toast path once`, { skip }, async () => {
        const got = await catchAt(member);
        const seen = got.filter((a) => a[2] === 'Seen');
        assert.equal(seen.length, 1, 'one Seen toast');
        assert.equal(seen[0][1], 'warning');
        assert.deepEqual({ ...seen[0][4] }, { hint: true, immediate: true });
    });
}

test('menon: after Ravi asked for his stick the catch is silent (he sent the player to the bag)', { skip }, async () => {
    const got = await catchAt('menon', { pq_ded_l_menon_taken: true });
    assert.equal(got.filter((a) => a[2] === 'Seen').length, 0);
});

test('a warning toast is not held while a minigame is open, so Seen shows during the pick (live proof leg 3)', async () => {
    const { shouldHoldNotification } = await import(join(root, 'public/break_escape/js/systems/notifications.js'));
    assert.equal(shouldHoldNotification('info', true), true, 'info is held: the leg 3 failure');
    assert.equal(shouldHoldNotification('warning', true), false);
});
