// 7.1j (m06, m08 E9): hidden or knocked-out NPCs no longer draw their vision
// cone or sight circle (npc-los.js losVisualSuppressed, used by
// npc-manager.js _updateLOSVisualizations).
// Run with: node --test test/js/los-visual-suppressed.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'los-visual-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
const { losVisualSuppressed } = await import(pathToFileURL(join(dir, 'npc-los.mjs')).href);

const sprite = (extra = {}) => ({ visible: true, active: true, ...extra });

test('a visible, standing NPC keeps its cone', () => {
    assert.equal(losVisualSuppressed({ id: 'guard', _sprite: sprite() }, false), false);
    assert.equal(losVisualSuppressed({ id: 'guard' }, false), false, 'no sprite yet: drawLOSCone decides');
});

test('a knocked-out NPC draws nothing', () => {
    assert.equal(losVisualSuppressed({ id: 'agent', _sprite: sprite() }, true), true);
});

test('a hidden NPC draws nothing', () => {
    assert.equal(losVisualSuppressed({ id: 'a', isVisible: false, _sprite: sprite() }), true);
    assert.equal(losVisualSuppressed({ id: 'b', _sprite: sprite({ visible: false }) }), true);
    assert.equal(losVisualSuppressed({ id: 'c', sprite: sprite({ active: false }) }), true);
    assert.equal(losVisualSuppressed({ id: 'd', _sprite: sprite({ visible: true, scene: undefined }) }), true);
});

test('npc-manager clears the cone of a suppressed NPC', () => {
    const mgr = readFileSync(join(sys, 'npc-manager.js'), 'utf8');
    const fn = mgr.slice(mgr.indexOf('_updateLOSVisualizations(scene) {'));
    const body = fn.slice(0, fn.indexOf('drawLOSCone('));
    assert.match(body, /losVisualSuppressed\(npc, window\.npcHostileSystem\?\.isNPCKO\?\.\(npc\.id\) === true\)/);
    assert.match(body, /if \(suppressed \|\|[\s\S]*?clearLOSCone\(this\.losVisualizations\.get\(npc\.id\)\)/);
});

// m06 R5 / m08 blind M2: the checkpoint guard's cone was drawn across the next room
// through the wall. Cones of NPCs outside the player's room are hidden; hostile
// chasers keep theirs (m06 R6, not a bug).
test('an NPC in another room draws no cone unless hostile', async () => {
    const { losVisualOutOfRoom } = await import(pathToFileURL(join(dir, 'npc-los.mjs')).href);
    const guard = { id: 'guard', roomId: 'checkpoint' };
    assert.equal(losVisualOutOfRoom(guard, 'trading_floor'), true);
    assert.equal(losVisualOutOfRoom(guard, 'checkpoint'), false);
    assert.equal(losVisualOutOfRoom(guard, 'trading_floor', true), false, 'hostile chaser keeps it');
    assert.equal(losVisualOutOfRoom(guard, null), false, 'player room unknown: no change');
    assert.equal(losVisualOutOfRoom({ id: 'x' }, 'lobby'), false, 'NPC with no room: no change');
    const mgr = readFileSync(join(sys, 'npc-manager.js'), 'utf8');
    assert.match(mgr, /losVisualOutOfRoom\(npc, this\._losPlayerRoom, window\.npcHostileSystem\?\.isNPCHostile\?\.\(npc\.id\) === true\)/);
});

// m08 E9: an NPC whose sight only serves a lockpick catch draws no circle once
// that catch can't fire again (once-only spent, max reached, condition off).
// A catch on cooldown still counts as live.
test('a spent lockpick catch hides the sight circle', async () => {
    const { losCatchSpent } = await import(pathToFileURL(join(dir, 'npc-los.mjs')).href);
    const catchMap = { eventPattern: 'lockpick_used_in_view', conversationMode: 'person-chat' };
    const agent = { id: 'agent', los: { enabled: true, visualize: true }, eventMappings: [catchMap] };
    const says = (fire, reason) => () => ({ fire, reason });
    assert.equal(losCatchSpent(agent, says(true)), false, 'live catch: keep');
    assert.equal(losCatchSpent(agent, says(false, 'once-only handler already fired')), true);
    assert.equal(losCatchSpent(agent, says(false, 'max triggers (1) reached')), true);
    assert.equal(losCatchSpent(agent, says(false, 'condition not met: !globalVars.named')), true);
    assert.equal(losCatchSpent(agent, says(false, 'on cooldown (900ms remaining)')), false, 'cooldown: keep');
    assert.equal(losCatchSpent(agent, says(false, 'once-only handler already fired'), true), false, 'hostile: keep');
    // Two catches: hidden only when both are spent
    const two = { ...agent, eventMappings: [catchMap, { ...catchMap }] };
    let n = 0;
    assert.equal(losCatchSpent(two, () => (n++ === 0 ? { fire: false, reason: 'once-only handler already fired' } : { fire: true })), false);
    // Sight used for something else, or no catch at all: keep
    assert.equal(losCatchSpent({ ...agent, los: { enabled: true, challengeOnSight: true } }, says(false, 'once-only handler already fired')), false);
    assert.equal(losCatchSpent({ id: 'plain', los: { enabled: true }, eventMappings: [] }, says(false, 'x')), false);
    assert.equal(losCatchSpent({ id: 'phone', eventMappings: [{ ...catchMap, conversationMode: 'phone-chat' }] }, says(false, 'x')), false);
    const mgr = readFileSync(join(sys, 'npc-manager.js'), 'utf8');
    const fn = mgr.slice(mgr.indexOf('_updateLOSVisualizations(scene) {'));
    const body = fn.slice(0, fn.indexOf('drawLOSCone('));
    assert.match(body, /losCatchSpent\(npc,[\s\S]*?_mappingWouldFire\(npc\.id, 'lockpick_used_in_view'/);
    assert.match(body, /\|\| catchSpent\(\)\) \{/);
});

// m10 row: the hall guards, once talked past, still drew sight cones though they no longer challenge.
// The real skipIfGlobal check decides, so the cone also comes back when the guards are recalled.
test('a sight challenge its globals rule out hides the cone, and it returns when they allow one', async () => {
    const { losCatchSpent } = await import(pathToFileURL(join(dir, 'npc-los.mjs')).href);
    writeFileSync(join(dir, 'npc-sight-challenge.mjs'),
        readFileSync(join(sys, 'npc-sight-challenge.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'"));
    const hadWindow = 'window' in globalThis;
    globalThis.window = globalThis.window || {};
    const { SightChallengeWatcher } = await import(pathToFileURL(join(dir, 'npc-sight-challenge.mjs')).href);
    const watcher = new SightChallengeWatcher();
    const globals = {};
    window.gameState = { globalVariables: globals };
    const never = () => ({ fire: false, reason: 'condition not met: x' });
    const hidden = (npc, { hostile = false, wouldFire = never } = {}) =>
        losCatchSpent(npc, wouldFire, hostile, watcher.isStoodDown(npc));
    const guard = (challengeOnSight, eventMappings = []) => ({ id: 'g', los: { enabled: true, visualize: true, challengeOnSight }, eventMappings });

    const hall = guard({ rooms: ['server_hall'], skipIfGlobal: 'hall_guards_stood_down' });
    assert.equal(hidden(hall), false, 'on duty: keep');
    globals.hall_guards_stood_down = true;
    assert.equal(hidden(hall), true, 'stood down: hide');
    assert.equal(hidden(hall, { hostile: true }), false, 'hostile: keep');
    globals.hall_guards_stood_down = false;
    assert.equal(hidden(hall), false, 'recalled: back');

    // A lockpick catch that can still fire keeps the cone of a guard who has waved the player on (m03)
    const night = guard({ skipIfGlobal: ['bribed', 'waved_on'] }, [{ eventPattern: 'lockpick_used_in_view', conversationMode: 'person-chat' }]);
    globals.waved_on = true;
    assert.equal(hidden(night, { wouldFire: () => ({ fire: true }) }), false, 'live lockpick catch: keep');
    assert.equal(hidden(night), true, 'catch spent as well: hide');

    // requireGlobal not true yet: he can't challenge, so no cone until it is (m03 Terry, m09 Tran)
    const waiting = guard({ requireGlobal: 'gate_open' });
    assert.equal(hidden(waiting), true, 'gate shut: hide');
    assert.equal(hidden(waiting, { hostile: true }), false, 'gate shut but hostile: keep');
    globals.gate_open = true;
    assert.equal(hidden(waiting), false, 'gate open: drawn at once');
    const matched = guard({ requireGlobal: { phase: 'night' } });
    globals.phase = 'day';
    assert.equal(hidden(matched), true, 'value does not match: hide');
    globals.phase = 'night';
    assert.equal(hidden(matched), false, 'value matches: drawn');
    const terry = guard({ requireGlobal: 'clone_call_done' }, [{ eventPattern: 'lockpick_used_in_view', conversationMode: 'person-chat' }]);
    assert.equal(hidden(terry, { wouldFire: () => ({ fire: true }) }), false, 'gate shut, live lockpick catch: keep');

    // showConeEarly: the gate opens in front of him, so the player sees where he looks first (m10 lock guard, workshop guard)
    const lock = guard({ requireGlobal: 'at_keypad', showConeEarly: true, skipIfGlobal: 'outer_lock_open' });
    assert.equal(hidden(lock), false, 'showConeEarly: keep before the gate opens');
    globals.outer_lock_open = true;
    assert.equal(hidden(lock), true, 'showConeEarly: a stand-down still hides it');
    assert.equal(hidden(guard(true)), false, 'no gate: keep');

    const mgr = readFileSync(join(sys, 'npc-manager.js'), 'utf8');
    const fn = mgr.slice(mgr.indexOf('_updateLOSVisualizations(scene) {'));
    assert.match(fn.slice(0, fn.indexOf('drawLOSCone(')), /window\.sightChallengeWatcher\?\.isStoodDown\?\.\(npc\) === true\)/);
    // Both m10 guards whose gate opens in front of them carry the flag
    const m10 = readFileSync(new URL('../../scenarios/m10_full_disclosure/scenario.json.erb', import.meta.url), 'utf8');
    for (const gate of ['casualty_sheet_read', 'at_keypad']) {
        assert.match(m10, new RegExp(`"requireGlobal": "${gate}", "showConeEarly": true`), gate);
    }
    if (!hadWindow) delete globalThis.window;
});
