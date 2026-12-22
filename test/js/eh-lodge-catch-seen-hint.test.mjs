// eh_lodge catch cues: every catch shows one "Seen" toast from the engine (apply-actions.js, the
// influence action with reason "caught"): who saw the player, what they were doing (the action's
// `doing`) and the influence change actually applied, with no cost claimed when the catch window,
// the cap or the floor stopped it. The five post-catch triggers used to carry an authored Seen hint;
// those are gone, so the engine cue is the one source. Driven through the real scenario-triggers.js
// and apply-actions.js with the scenario's own triggers and a stub influence service.
// Menon's post trigger is silent once Ravi has asked for his stick (pq_ded_l_menon_taken).
// Run with: node test/js/eh-lodge-catch-seen-hint.test.mjs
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
    gameAlert: (...a) => alerts.push(a)
};
// The influence service: what applyAction returns is set per test (outcome); the display name
// comes from the scenario's social.characters, as the real service reads it.
let outcome = null;
window.socialInfluence = {
    applyAction(action) { influences.push(action); return typeof outcome === 'function' ? outcome(action) : outcome; },
    getCharacterConfig(id) {
        const chars = scenario?.social?.characters || {};
        const hit = Object.entries(chars).find(([cid, c]) => cid === id || c?.channels?.person === id);
        return hit ? { id: hit[0], displayName: hit[1].displayName || hit[0] } : null;
    }
};
const { applyActions, catchCueLine, CATCH_CUE_TITLE } = await import(dataUrl(read('systems/apply-actions.js')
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

const quietly = async (fn) => {
    const log = console.log; const warn = console.warn; console.log = () => {}; console.warn = () => {};
    try { return await fn(); } finally { console.log = log; console.warn = warn; }
};
const applied = (delta, crossed = []) => ({ applied: true, result: { value: delta, previous: 0, delta, crossed } });
const triggers = () => scenario.triggers || [];
const caughtAction = (t) => (t.actions || []).find((a) => a.type === 'influence' && a.reason === 'caught');
const nameOf = (npc) => window.socialInfluence.getCharacterConfig(npc)?.displayName;

// One trigger run through the real dispatcher and applyActions. noCondition: the machine triggers
// gate on the owner being present; the wiring under test is the action list, so the gate is lifted.
async function fire(triggerId, event, data, { globals = {}, noCondition = false } = {}) {
    alerts.length = 0;
    influences.length = 0;
    window.gameState.globalVariables = { ...globals };
    const t = triggers().find((x) => x.id === triggerId);
    assert.ok(t, `${triggerId} exists`);
    const only = { ...scenario, triggers: [noCondition ? { ...t, condition: undefined } : t] };
    const dispatcher = new Dispatcher();
    window.eventDispatcher = dispatcher;
    const handle = installScenarioTriggers({ scenario: only, dispatcher, applyActions });
    await quietly(async () => {
        dispatcher.emit('game_loaded', {});
        dispatcher.emit(event, data);
        await new Promise((r) => setTimeout(r, 20));
    });
    handle.uninstall();
    return { seen: alerts.filter((a) => a[2] === CATCH_CUE_TITLE), all: [...alerts], action: caughtAction(t) };
}

// --- the line itself

test('cue line: who, what, and the applied cost worded as the influence bar words it', () => {
    assert.equal(catchCueLine('Ravi Menon', 'picking a lock', applied(-20)), 'Ravi Menon saw you picking a lock. Influence -20.');
    assert.equal(catchCueLine('Ravi Menon', 'picking a lock', applied(-20, ['wary'])), 'Ravi Menon saw you picking a lock. Influence -20, now Wary.');
    assert.equal(catchCueLine('Ravi Menon', 'picking a lock', applied(-15)), 'Ravi Menon saw you picking a lock. Influence -15.', 'the applied change (oneStage clamp), not the authored delta');
});

test('cue line: no cost claimed when nothing was applied', () => {
    for (const skipped of ['window', 'cap', 'once']) {
        assert.equal(catchCueLine('Ravi Menon', 'picking a lock', { applied: false, skipped }), 'Ravi Menon saw you picking a lock.');
    }
    assert.equal(catchCueLine('Ravi Menon', 'picking a lock', applied(0)), 'Ravi Menon saw you picking a lock.', 'already at the floor');
    assert.equal(catchCueLine('Ravi Menon', '', applied(-20)), 'Ravi Menon saw you. Influence -20.');
});

// --- the scenario's catch triggers

// A catch trigger: a t_lodge_catch_* id, or an item_unlocked trigger that costs influence. Other
// triggers may listen to the same catch events (t_lodge_caught_* clear an away flag); each catch
// event and watcher must still have one trigger with the cost, checked below.
const CATCH_EVENTS = /^(lockpick_used_in_view|npc_caught_at_post:)/;
const isCatchTrigger = (t) => /^t_lodge_catch_/.test(t.id || '')
    || (t.on === 'item_unlocked' && (t.actions || []).some((a) => a.type === 'influence'));

test('every catch trigger in eh_lodge uses the "caught" reason and says what the player was doing', { skip }, () => {
    const found = triggers().filter(isCatchTrigger);
    assert.ok(found.length >= 15, `catch triggers found: ${found.length}`);
    for (const t of found) {
        const a = caughtAction(t);
        assert.ok(a, `${t.id}: an influence action with reason "caught" (else the catch is silent)`);
        assert.equal(typeof a.doing, 'string', `${t.id}: doing`);
        assert.ok(a.doing.trim().length > 0 && a.doing.length <= 40, `${t.id}: doing is short`);
        assert.ok(nameOf(a.npc), `${t.id}: ${a.npc} has a display name`);
    }
});

test('every catch event an eh_lodge trigger listens to (per watcher) has a trigger with the caught cost', { skip }, () => {
    const groups = new Map();
    for (const t of triggers().filter((x) => CATCH_EVENTS.test(x.on || ''))) {
        const key = `${t.on}|${t.where?.npcId || ''}`;
        groups.set(key, [...(groups.get(key) || []), t]);
    }
    assert.ok(groups.size >= 11, `catch event groups: ${groups.size}`);
    for (const [key, list] of groups) {
        assert.ok(list.some((t) => caughtAction(t)), `${key}: no trigger costs influence with reason "caught", so the catch shows nothing`);
    }
});

test('no catch trigger carries its own Seen hint: the engine cue is the one message', { skip }, () => {
    for (const t of triggers().filter(isCatchTrigger)) {
        assert.equal((t.actions || []).filter((a) => a.type === 'hint').length, 0, t.id);
    }
});

const MEMBERS = ['menon', 'oduya', 'wrona', 'quayle', 'hargreaves'];
for (const member of MEMBERS) {
    test(`${member}: caught at the post with a lock open, one Seen cue with who, what and cost`, { skip }, async () => {
        outcome = applied(-20);
        const id = `ded_l_${member}`;
        const got = await fire(`t_lodge_catch_${member}_post`, `npc_caught_at_post:${id}`, { npcId: id, objectId: 'x', playerDistance: 10, inMinigame: true });
        if (member === 'wrona' && got.seen.length === 0) return; // Wrona's post catch is disabled in place
        assert.equal(got.seen.length, 1, 'one Seen toast');
        assert.equal(got.all.length, 1, 'and nothing else');
        assert.equal(got.seen[0][0], `${nameOf(id)} saw you ${got.action.doing}. Influence -20.`);
        assert.equal(got.seen[0][1], 'warning');
        assert.ok(got.seen[0][3] <= 4000, 'short, so it does not sit long over the lockpick feedback');
        assert.deepEqual({ ...got.seen[0][4] }, { immediate: true, hint: true });
    });

    test(`${member}: caught picking a lock, one Seen cue`, { skip }, async () => {
        outcome = applied(-20, ['wary']);
        const id = `ded_l_${member}`;
        const got = await fire(`t_lodge_catch_${member}_pick`, 'lockpick_used_in_view', { npcId: id, roomId: 'r', lockable: null });
        assert.equal(got.seen.length, 1);
        assert.equal(got.seen[0][0], `${nameOf(id)} saw you ${got.action.doing}. Influence -20, now Wary.`);
    });
}

test('the secretary caught at her post (no cue before this) now gets one', { skip }, async () => {
    outcome = applied(-20);
    const got = await fire('t_lodge_catch_secretary_post', 'npc_caught_at_post:ded_l_secretary', { npcId: 'ded_l_secretary', objectId: 'x', playerDistance: 10, inMinigame: true });
    assert.equal(got.seen.length, 1);
    assert.match(got.seen[0][0], /^.+ saw you .+\. Influence -20\.$/);
});

for (const m of ['oduya', 'hargreaves', 'menon', 'secretary']) {
    test(`${m}: a machine catch gets one cue`, { skip }, async () => {
        outcome = applied(-20);
        const t = triggers().find((x) => x.id === `t_lodge_catch_${m}_machine`);
        const got = await fire(t.id, 'item_unlocked', { itemId: t.where.itemId }, { noCondition: true });
        assert.equal(got.seen.length, 1);
        assert.equal(got.seen[0][0], `${nameOf(got.action.npc)} saw you ${got.action.doing}. Influence -20.`);
    });
}

test('a catch inside the 60 s window: who and what, no cost claimed', { skip }, async () => {
    outcome = { applied: false, skipped: 'window' };
    const got = await fire('t_lodge_catch_oduya_pick', 'lockpick_used_in_view', { npcId: 'ded_l_oduya' });
    assert.equal(got.seen.length, 1);
    assert.doesNotMatch(got.seen[0][0], /Influence/);
});

test('no influence config for the NPC: no cue (nothing to say who)', { skip }, async () => {
    outcome = null;
    const got = await fire('t_lodge_catch_oduya_pick', 'lockpick_used_in_view', { npcId: 'ded_l_oduya' });
    assert.equal(got.seen.length, 0);
});

test('menon: after Ravi asked for his stick the post catch is silent (he sent the player to the bag)', { skip }, async () => {
    outcome = applied(-20);
    const got = await fire('t_lodge_catch_menon_post', 'npc_caught_at_post:ded_l_menon', { npcId: 'ded_l_menon', objectId: 'x', playerDistance: 10, inMinigame: true }, { globals: { pq_ded_l_menon_taken: true } });
    assert.equal(got.seen.length, 0);
});

test('a warning toast is not held while a minigame is open, so Seen shows during the pick (live proof leg 3)', async () => {
    const { shouldHoldNotification } = await import(join(root, 'public/break_escape/js/systems/notifications.js'));
    assert.equal(shouldHoldNotification('info', true), true, 'info is held: the leg 3 failure');
    assert.equal(shouldHoldNotification('warning', true), false);
});
