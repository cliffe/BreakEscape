// systems/apply-actions.js: the deduction board cases (P10-E, plan 5.4 and 11.3), on a
// bootstrap-shaped scenario (no room `npcs`). The module is copied with its four imports stubbed:
// grantFact and writeGlobal are spies, the runtime, behaviour manager and state sync are stubs.
// Run with: bin/test-js test/js/social-apply-actions-deduction.test.mjs
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const srcPath = join(here, '../../public/break_escape/js/systems/apply-actions.js');
const src = readFileSync(srcPath, 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'social-apply-actions-deduction-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));

writeFileSync(join(dir, 'display-dashes.mjs'), 'export const displayDashes = s => s;\n');
writeFileSync(join(dir, 'author-html.mjs'), 'export const authorHtml = s => s;\n');
writeFileSync(join(dir, 'conditional-text.mjs'), 'export const resolveObjectField = (o, k) => o && o[k];\n');
writeFileSync(join(dir, 'global-writer.mjs'), `export function writeGlobal(name, value, opts) {
    window.__writes.push({ name, value, opts });
    window.gameState.globalVariables[name] = value;
    return { changed: true };
}\n`);
writeFileSync(join(dir, 'social-intel.mjs'), `export function grantFact(id, opts) {
    window.__grants.push({ id, opts });
    if (window.__pending && window.__pending.has(id)) { // a withheld cell: claimed, answers later
        window.deductionRuntime.claimCell(id, { via: 'object', id: 'o1' }, opts);
        return { granted: false, pending: true, id };
    }
    const g = window.gameState.globalVariables;
    if (g['se_intel_' + id] === true) return { granted: false, id };
    g['se_intel_' + id] = true;
    return { granted: true, id, label: 'L:' + id, readiness: { newlyReady: (window.__ready[id] || []) } };
}
export const readyToastText = ids => 'ready:' + ids.join(',');
export const readyToastTitle = () => 'Ready to approach';\n`);
writeFileSync(join(dir, 'apply-actions.mjs'), src
    .replace("'../utils/display-dashes.js'", "'./display-dashes.mjs'")
    .replace("'../utils/author-html.js'", "'./author-html.mjs'")
    .replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
    .replace("'./global-writer.js'", "'./global-writer.mjs'")
    .replace("'./social-intel.js'", "'./social-intel.mjs'"));

globalThis.window = {};
globalThis.document = { getElementById: () => null, createElement: () => { throw new Error('no overlay expected'); }, querySelector: () => null };
const { applyActions, resetDeductionRouteWarning } = await import(pathToFileURL(join(dir, 'apply-actions.mjs')).href);

let calls, toasts, warns;
const origWarn = console.warn;
function reset({ runtime = true } = {}) {
    calls = [];
    toasts = [];
    warns = [];
    console.warn = (...a) => warns.push(a.join(' '));
    const rec = name => (...args) => { calls.push([name, ...args]); };
    Object.assign(window, {
        __writes: [], __grants: [], __ready: {},
        gameState: { globalVariables: {}, unlockedRooms: [] },
        // bootstrap-shaped: rooms carry no npcs
        gameScenario: { rooms: { hall: {}, vault: {} }, social: { intelFacts: {} } },
        gameAlert: (msg, type, title, ms) => toasts.push({ msg, type, title, ms }),
        eventDispatcher: { emit: (name, data) => calls.push(['emit', name, data]) },
        stateSync: { requestSoon: rec('requestSoon'), sync: () => {} },
        npcManager: { getNPC: id => (id === 'ally_here' ? { id } : null) },
        npcBehaviorManager: {
            setNPCVisible: rec('setNPCVisible'),
            walkNPCOut: rec('walkNPCOut'),
            setNPCHostile: rec('setNPCHostile'),
            removeNpcFromScene: rec('removeNpcFromScene')
        },
        deductionRuntime: runtime ? {
            recordVerdict: rec('recordVerdict'), close: rec('close'), tamper: rec('tamper'),
            claimRoute: rec('claimRoute')
        } : undefined
    });
}
test.afterEach(() => { console.warn = origWarn; });
const named = (n) => calls.filter(c => c[0] === n);

test('every new case label has a key-table row', () => {
    const table = JSON.parse(readFileSync(join(here, '../../scripts/action_key_table.json'), 'utf8')).actions;
    for (const t of ['verdict', 'verdict_close', 'grant_facts', 'deduction_tamper', 'fail_mission', 'reveal_hostiles', 'lose_ally']) {
        assert.ok(src.includes(`            case '${t}'`), `case ${t}`);
        assert.ok(table[t] && !table[t].tableOnly, `row ${t}`);
    }
    assert.deepEqual(table.grant_facts.required, ['facts']);
    assert.ok(table.grant_facts.optional.includes('route') && table.grant_fact.optional.includes('route'));
});

test('one remove_item case, no new static import', () => {
    assert.equal(src.match(/case 'remove_item'/g).length, 1);
    const imports = src.match(/^import .*$/gm);
    assert.deepEqual(imports.map(l => l.match(/'([^']+)'/)[1]),
        ['../utils/display-dashes.js', '../utils/author-html.js', './global-writer.js', '../utils/conditional-text.js', './social-intel.js']);
});

test('remove_item is the existing action, keyed by item', () => {
    reset();
    const removed = [];
    window.inventory = { items: [{ scenarioData: { id: 'gift1', type: 'flowers', name: 'Flowers' } }] };
    window.removeFromInventory = it => removed.push(it.scenarioData.id);
    applyActions([{ type: 'remove_item', item: 'gift1' }]);
    assert.deepEqual(removed, ['gift1']);
    delete window.inventory; delete window.removeFromInventory;
});

test('verdict: value and kind defaults', () => {
    reset();
    applyActions([{ type: 'verdict', suspect: 's1', value: 'clear' }], { source: 'ink' });
    applyActions([{ type: 'verdict', suspect: 's1', value: 'clear', kind: 'trust' }], { source: 'ink' });
    applyActions([{ type: 'verdict', suspect: 's2', at: 'verdict', cost: 1 }], { source: 'ink' });
    assert.deepEqual(named('recordVerdict'), [
        ['recordVerdict', 's1', 'clear', 'trust', { source: 'ink' }],
        ['recordVerdict', 's1', 'clear', 'trust', { source: 'ink' }],
        ['recordVerdict', 's2', 'guilty', 'act', { source: 'ink' }]
    ]);
});

test('verdict_close and deduction_tamper reach the runtime; tamper carries emptyText', () => {
    reset();
    applyActions([{ type: 'verdict_close' }, { type: 'deduction_tamper', facts: ['c1'], text: 'Gone.', emptyText: 'Nothing left.' }], { source: 'trigger:t' });
    assert.deepEqual(named('close'), [['close', { source: 'trigger:t' }]]);
    assert.deepEqual(named('tamper'), [['tamper', ['c1'], { text: 'Gone.', emptyText: 'Nothing left.', source: 'trigger:t' }]]);
});

test('a runtime call that throws does not stop the list', () => {
    reset();
    window.deductionRuntime.close = () => { throw new Error('x'); };
    applyActions([{ type: 'verdict_close' }, { type: 'set_global', key: 'after', value: 1 }]);
    assert.equal(window.gameState.globalVariables.after, 1);
});

test('fail_mission writes the reason and creates no overlay', () => {
    reset();
    applyActions([{ type: 'fail_mission', reason: 'cult_escaped' }]);
    assert.equal(window.gameState.globalVariables.mission_failed, 'cult_escaped');
    assert.equal(window.__writes.length, 1);
});

test('reveal_hostiles: a reveal and an event per id, then one save request; no runtime or hostile call', () => {
    reset();
    applyActions([{ type: 'reveal_hostiles', npcs: ['f1', 'f2'] }]);
    assert.deepEqual(calls, [
        ['setNPCVisible', 'f1', true], ['emit', 'npc_became_hostile', { npcId: 'f1' }],
        ['setNPCVisible', 'f2', true], ['emit', 'npc_became_hostile', { npcId: 'f2' }],
        ['requestSoon']
    ]);
    const table = JSON.parse(readFileSync(join(here, '../../scripts/action_key_table.json'), 'utf8')).actions;
    assert.ok(!table.reveal_hostiles.optional.includes('room'));
});

test('lose_ally: global, walk out when registered, else a recorded hide; leave:false stays; text toasts', () => {
    reset();
    applyActions([{ type: 'lose_ally', npc: 'ally_here', global: 'ally_lost', text: 'She has gone.' }]);
    assert.equal(window.gameState.globalVariables.ally_lost, true);
    assert.deepEqual(named('walkNPCOut'), [['walkNPCOut', 'ally_here', {}]]);
    assert.equal(toasts.at(-1).msg, 'She has gone.');
    reset();
    applyActions([{ type: 'lose_ally', npc: 'ally_away' }]);
    assert.deepEqual(named('setNPCVisible'), [['setNPCVisible', 'ally_away', false]]);
    assert.equal(named('walkNPCOut').length, 0);
    reset();
    delete window.npcBehaviorManager.walkNPCOut;
    applyActions([{ type: 'lose_ally', npc: 'ally_here' }]);
    assert.deepEqual(named('setNPCVisible'), [['setNPCVisible', 'ally_here', false]]);
    reset();
    applyActions([{ type: 'lose_ally', npc: 'ally_here', global: 'g', leave: false }]);
    assert.equal(window.gameState.globalVariables.g, true);
    assert.equal(calls.filter(c => c[0] !== 'emit').length, 0);
    assert.equal(named('removeNpcFromScene').length, 0);
});

test('set_global still emits on every call; at and cost are ignored', () => {
    reset();
    applyActions([{ type: 'set_global', key: 'k', value: 1, at: 'close', cost: 2 }, { type: 'set_global', key: 'k', value: 1 }]);
    assert.equal(window.__writes.length, 2);
    assert.ok(window.__writes.every(w => w.opts.emitAlways === true));
    assert.equal(warns.length, 0);
});

test('grant_facts: no per-fact toast, one Case file toast counting new facts; nothing new, no toast', () => {
    reset();
    window.gameState.globalVariables.se_intel_b = true;
    window.__ready = { c: ['t1'] };
    applyActions([{ type: 'grant_facts', facts: ['a', 'b', 'c'], place: 'the HR file' }], { source: 'object_interact', objectId: 'o1' });
    assert.deepEqual(window.__grants.map(g => g.id), ['a', 'b', 'c']);
    const { batch: b1, ...plainOpts } = window.__grants[0].opts;
    assert.deepEqual(plainOpts, { source: 'object_interact', objectId: 'o1', npcId: null });
    assert.equal(typeof b1.flush, 'function', 'the batch rides on the grant (R2-1)');
    assert.deepEqual(toasts.map(t => [t.title, t.msg]), [['Case file', 'Noted: 2 clues from the HR file'], ['Ready to approach', 'ready:t1']]);
    reset();
    window.gameState.globalVariables.se_intel_a = true;
    applyActions([{ type: 'grant_facts', facts: ['a'], place: 'desk' }]);
    assert.equal(toasts.length, 0);
});

// R2-1: a withheld cell is claimed from the server and resolves later. The runtime holds the batch open
// (batch.open) while the claim is out, grants the answer into it, and flushes as it settles: one toast.
test('grant_facts: three withheld cells give one batch toast, after the last claim resolves', async () => {
    reset();
    const pendingIds = new Set(['w1', 'w2', 'w3']);
    window.__pending = pendingIds;
    const waiting = [];
    window.deductionRuntime.claimCell = (id, claim, o) => {
        o.batch.open += 1;
        waiting.push(() => {
            window.__pending.delete(id);
            applyActions([{ type: 'grant_fact', fact: id }], { source: 'deduction_claim', batch: o.batch });
            o.batch.open -= 1;
            o.batch.flush();
        });
    };
    applyActions([{ type: 'grant_facts', facts: ['w1', 'w2', 'w3'], place: 'the HR file' }], { source: 'object_interact', objectId: 'o1' });
    assert.equal(toasts.length, 0, 'nothing shown while claims are out');
    waiting[0](); waiting[1]();
    assert.equal(toasts.length, 0, 'not before the last one');
    waiting[2]();
    assert.deepEqual(toasts.map(t => [t.title, t.msg]), [['Case file', 'Noted: 3 clues from the HR file']]);
    delete window.__pending;
});

// PM-2: a claim that never answers must not hold the toast for ever. After the flush limit the batch shows
// what it has; a claim that answers later toasts on its own.
test('grant_facts: a claim that never settles is cut off by the flush timeout; a late answer toasts alone', async () => {
    reset();
    const { mock } = await import('node:test');
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        window.__pending = new Set(['w1']);
        let late = null;
        window.deductionRuntime.claimCell = (id, claim, o) => {
            o.batch.open += 1;
            late = () => {
                window.__pending.delete(id);
                applyActions([{ type: 'grant_fact', fact: id }], { source: 'deduction_claim', batch: o.batch });
                o.batch.open -= 1; o.batch.flush();
            };
        };
        applyActions([{ type: 'grant_facts', facts: ['held', 'w1'], place: 'desk' }], { source: 'object_interact', objectId: 'o1' });
        assert.equal(toasts.length, 0, 'held while the claim is out');
        mock.timers.tick(6500);
        assert.deepEqual(toasts.map(t => t.msg), ['Noted: 1 clue from desk']);
        late();
        assert.deepEqual(toasts.map(t => t.msg), ['Noted: 1 clue from desk', 'L:w1'], 'the late cell toasts on its own');
    } finally {
        mock.timers.reset();
        delete window.__pending;
    }
});

test('grant_facts: a mix of a held fact and a withheld cell is still one toast', () => {
    reset();
    window.__pending = new Set(['w1']);
    const waiting = [];
    window.deductionRuntime.claimCell = (id, claim, o) => {
        o.batch.open += 1;
        waiting.push(() => {
            window.__pending.delete(id);
            applyActions([{ type: 'grant_fact', fact: id }], { source: 'deduction_claim', batch: o.batch });
            o.batch.open -= 1; o.batch.flush();
        });
    };
    applyActions([{ type: 'grant_facts', facts: ['held', 'w1'], place: 'desk' }], { source: 'object_interact', objectId: 'o1' });
    assert.equal(toasts.length, 0);
    waiting[0]();
    assert.deepEqual(toasts.map(t => t.msg), ['Noted: 2 clues from desk']);
    delete window.__pending;
});

test('a lone grant_fact is not in a batch: its own Noted toast', () => {
    reset();
    applyActions([{ type: 'grant_fact', fact: 'solo' }]);
    assert.deepEqual(toasts.map(t => [t.title, t.msg]), [['Noted', 'L:solo']]);
});

test('grant_facts merges an entries map before it grants', () => {
    reset();
    applyActions([{ type: 'grant_facts', facts: ['c9'], entries: { se_intel_c9: { label: 'Cell nine' } } }]);
    assert.deepEqual(window.gameScenario.social.intelFacts.c9, { label: 'Cell nine' });
});

test('grant_fact passes { source, objectId, npcId } to grantFact', () => {
    reset();
    applyActions([{ type: 'grant_fact', fact: 'f1' }], { source: 'object_interact', objectId: 'o1' });
    applyActions([{ type: 'grant_fact', fact: 'f2' }], { source: 'ink', npcId: 'ruth' });
    assert.deepEqual(window.__grants, [
        { id: 'f1', opts: { source: 'object_interact', objectId: 'o1', npcId: null } },
        { id: 'f2', opts: { source: 'ink', objectId: null, npcId: 'ruth' } }
    ]);
    assert.equal(toasts[0].title, 'Noted');
    assert.equal(named('claimRoute').length, 0);
});

test('route form: claimRoute gets the caller options unread and the number', () => {
    reset();
    const opts = { source: 'object_interact', objectId: 'o1' };
    applyActions([{ type: 'grant_fact', route: 1 }], opts);
    assert.equal(named('claimRoute').length, 1);
    assert.equal(named('claimRoute')[0][1], opts);
    assert.equal(named('claimRoute')[0][2], 1);
    assert.equal(window.__grants.length, 0);

    reset();
    const o2 = { source: 'timer:t1' };
    applyActions([{ type: 'grant_facts', facts: ['plain_1'], place: 'desk', route: 0 }], o2);
    assert.equal(named('claimRoute').length, 1);
    const { batch: b2, ...o2Seen } = named('claimRoute')[0][1];
    assert.deepEqual(o2Seen, o2);
    assert.equal(typeof b2.flush, 'function');
    assert.equal(named('claimRoute')[0][2], 0);
    assert.deepEqual(window.__grants.map(g => g.id), ['plain_1']);
    assert.deepEqual(toasts.map(t => t.msg), ['Noted: 1 clue from desk']);
});

test('route form with no runtime: one log in all, no claim, no throw; plain ids still granted', () => {
    reset({ runtime: false });
    resetDeductionRouteWarning();
    assert.doesNotThrow(() => applyActions([{ type: 'grant_fact', route: 1 }], { source: 'trigger:t' }));
    assert.equal(warns.length, 1);
    assert.equal(window.__grants.length, 0);
    applyActions([{ type: 'grant_facts', facts: ['plain_1'], route: 0 }], { source: 'trigger:t' });
    assert.equal(warns.length, 1, 'warned once, not on every call');
    assert.deepEqual(window.__grants.map(g => g.id), ['plain_1']);
});

test('deduction_server: unlock_door opens the sprites, unlock_object skips its POST; flag_reward keeps its POST', () => {
    reset();
    const posts = [];
    const door = { doorProperties: { connectedRoom: 'vault', locked: true } };
    window.rooms = { hall: { doorSprites: [door] }, vault: { locked: true } };
    window.gameScenario.rooms.vault.locked = true;
    window.ApiClient = { unlock: (...a) => { posts.push(a); return Promise.resolve(); } };
    applyActions([{ type: 'unlock_door', room_id: 'vault' }, { type: 'unlock_object', objectId: 'safe' }], { source: 'deduction_server', gameId: 7 });
    assert.equal(door.doorProperties.locked, false);
    assert.equal(window.rooms.vault.locked, false);
    assert.equal(window.gameScenario.rooms.vault.locked, false);
    assert.deepEqual(window.gameState.unlockedRooms, ['vault']);
    assert.equal(posts.length, 0);
    applyActions([{ type: 'unlock_object', objectId: 'safe' }], { source: 'flag_reward', gameId: 7 });
    assert.equal(posts.length, 1);
    delete window.rooms; delete window.ApiClient;
});

test('unlock_door emits door_unlocked with method action, roomId and connectedRoom', () => {
    reset();
    const ev = [];
    window.eventDispatcher = { emit: (n, d) => ev.push([n, d]) };
    applyActions([{ type: 'unlock_door', room_id: 'vault' }], { source: 'trigger:t' });
    delete window.eventDispatcher;
    const e = ev.find(x => x[0] === 'door_unlocked');
    assert.ok(e, 'door_unlocked emitted');
    assert.equal(e[1].method, 'action');
    assert.equal(e[1].roomId, 'vault');
    assert.equal(e[1].connectedRoom, 'vault');
}); 

test('confirm_action passes confirmLabel and cancelLabel to gameConfirm, else its defaults', async () => {
    reset();
    const seen = [];
    window.gameConfirm = (...a) => { seen.push(a); return Promise.resolve(false); };
    applyActions([{ type: 'confirm_action', text: 'Close the case?', confirmLabel: 'Close it', cancelLabel: 'Not yet', closeX: true, onConfirm: [{ type: 'verdict_close' }] }]);
    applyActions([{ type: 'confirm_action', text: 'Other?' }]);
    assert.deepEqual(seen, [['Close the case?', 'Close it', 'Not yet', { closeX: true }], ['Other?', 'Confirm', 'Cancel']]);
    delete window.gameConfirm;
});

test('grant_facts toast: singular for one clue, plural otherwise, with and without a place', () => {
    reset();
    applyActions([{ type: 'grant_facts', facts: ['a'] }]);
    assert.deepEqual(toasts.map(t => t.msg), ['Noted: 1 clue']);
    reset();
    applyActions([{ type: 'grant_facts', facts: ['a', 'b'] }]);
    assert.deepEqual(toasts.map(t => t.msg), ['Noted: 2 clues']);
    reset();
    applyActions([{ type: 'grant_facts', facts: ['a', 'b'], place: 'desk' }]);
    assert.deepEqual(toasts.map(t => t.msg), ['Noted: 2 clues from desk']);
});

test('confirm_action onConfirm runs with the caller options object, npcId included', async () => {
    reset();
    window.gameConfirm = () => Promise.resolve(true);
    const o = { source: 'ink', npcId: 'ruth', objectId: 'o1' };
    applyActions([{ type: 'confirm_action', text: 'Sure?', onConfirm: [{ type: 'grant_fact', fact: 'f1' }] }], o);
    await new Promise(r => setImmediate(r));
    assert.equal(window.__grants.length, 1);
    assert.deepEqual(window.__grants[0].opts, { source: 'ink', objectId: 'o1', npcId: 'ruth' });
    delete window.gameConfirm;
});

test('lose_ally with deferLeave: a caller that takes the walk-out keeps it back; global and text still apply at once', () => {
    reset();
    const asked = [];
    applyActions([{ type: 'lose_ally', npc: 'ally_here', global: 'ally_lost', text: 'She has gone.' }], { deferLeave: (n) => { asked.push(n); return true; } });
    assert.deepEqual(asked, ['ally_here']);
    assert.equal(window.gameState.globalVariables.ally_lost, true);
    assert.equal(toasts.at(-1).msg, 'She has gone.');
    assert.equal(named('walkNPCOut').length, 0);
    reset();
    applyActions([{ type: 'lose_ally', npc: 'ally_here' }], { deferLeave: () => false });
    assert.deepEqual(named('walkNPCOut'), [['walkNPCOut', 'ally_here', {}]]);
});

// ---- Slice 6a: the clue popup replaces the "Noted" toast for a clue it covers (cluePopupCovers) ----
test('6a: a lone grant_fact the popup covers shows no Noted toast; one it does not cover still does', () => {
    reset();
    window.deductionRuntime.cluePopupCovers = (id) => id === 'covered';
    applyActions([{ type: 'grant_fact', fact: 'covered' }]);
    assert.deepEqual(toasts, []);
    applyActions([{ type: 'grant_fact', fact: 'other' }]);
    assert.deepEqual(toasts.map(t => [t.title, t.msg]), [['Noted', 'L:other']]);
});

test('6a: a grant_facts batch counts only the clues the popup does not cover; all covered means no Case file toast', () => {
    reset();
    window.deductionRuntime.cluePopupCovers = (id) => id !== 'plain';
    applyActions([{ type: 'grant_facts', facts: ['c1', 'c2', 'c3'], place: 'the HR file' }]);
    assert.deepEqual(toasts, []);
    reset();
    window.deductionRuntime.cluePopupCovers = (id) => id !== 'plain';
    applyActions([{ type: 'grant_facts', facts: ['c1', 'plain'], place: 'the HR file' }]);
    assert.deepEqual(toasts.map(t => t.msg), ['Noted: 1 clue from the HR file']);
});

test('6a: a runtime with no cluePopupCovers (every case that has not opted in) toasts as before', () => {
    reset();
    applyActions([{ type: 'grant_fact', fact: 'solo' }]);
    assert.deepEqual(toasts.map(t => [t.title, t.msg]), [['Noted', 'L:solo']]);
});

test('6a: the facts a claim answer grants (source deduction_claim) toast nothing when the popup covers them', () => {
    reset();
    window.deductionRuntime.cluePopupCovers = () => true;
    applyActions([{ type: 'grant_fact', fact: 'x1' }], { source: 'deduction_claim' });
    applyActions([{ type: 'grant_fact', fact: 'x2' }], { source: 'deduction_claim' });
    assert.equal(window.__grants.length, 2, 'both facts are granted');
    assert.deepEqual(toasts, []);
});

test('open_rite calls the runtime openRite with the tide trigger and the source, and warns when there is no runtime', () => {
    reset();
    window.deductionRuntime.openRite = (...a) => { calls.push(['openRite', ...a]); return Promise.resolve(null); };
    applyActions([{ type: 'open_rite' }], { source: 'deduction_server' });
    assert.deepEqual(named('openRite'), [['openRite', { trigger: 'tide', source: 'deduction_server' }]]);
    reset({ runtime: false });
    assert.doesNotThrow(() => applyActions([{ type: 'open_rite' }]));
    const table = JSON.parse(readFileSync(join(here, '../../scripts/action_key_table.json'), 'utf8')).actions;
    assert.ok(table.open_rite && !table.open_rite.tableOnly);
});
