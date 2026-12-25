// m07 row 11: Park's cut lands at flag 3, and Mercer's feeder loss with the backup cut darkens the
// server hall and shuts the relay terminal until the feeders are closed.
// Run with: node test/js/m07-row11-cut-relay.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { inventoryMenuUrl } from './fixtures/inventory-menu-url.mjs';
import { renderScenario, npcsOf, holds } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const mission = join(here, '../../scenarios/m07_architects_gambit');
const dir = mkdtempSync(join(tmpdir(), 'm07relay-'));
writeFileSync(join(dir, 'forced-minigame-guard.mjs'), readFileSync(join(js, 'systems/forced-minigame-guard.js'), 'utf8'));
writeFileSync(join(dir, 'notice-style.mjs'), readFileSync(join(js, 'systems/notice-style.js'), 'utf8'));
writeFileSync(join(dir, 'examine.mjs'), readFileSync(join(js, 'systems/examine.js'), 'utf8')
    .replace("'./forced-minigame-guard.js'", "'./forced-minigame-guard.mjs'")
    .replace("'./notice-style.js'", "'./notice-style.mjs'"));
const examineUrl = pathToFileURL(join(dir, 'examine.mjs')).href;

// Load interactions.js with its imports stubbed, recording what each path does.
const calls = [];
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const record = (name) => `export function ${name}(...a) { globalThis.__calls.push(['${name}', a[0]?.scenarioData?.id ?? a[0]]); return Promise.resolve({ ok: true }); }`;
globalThis.__calls = calls;
const stubs = {
    '../utils/constants.js': dataUrl('export const INTERACTION_RANGE = 64, INTERACTION_RANGE_SQ = 4096, INTERACTION_CHECK_INTERVAL = 100, DOOR_INTERACTION_RANGE_SQ = 4096; export const overlayDepth = (d) => d; export const overheadLift = () => 0;'),
    '../core/rooms.js': dataUrl('export const rooms = {};'),
    '../core/player.js': dataUrl('export function facePlayerToward() {}'),
    './unlock-system.js': dataUrl(record('handleUnlock')),
    './doors.js': dataUrl('export function handleDoorInteraction() {}'),
    './biometrics.js': dataUrl('export function collectFingerprint() { return null; } export function handleBiometricScan() {}'),
    './inventory.js': dataUrl(record('addToInventory') + ' export function createItemIdentifier(d) { return d?.id; }'),
    './ui-sounds.js': dataUrl('export function playUISound() {} export function playGameSound() {}'),
    './apply-actions.js': dataUrl("export function applyActions(a) { globalThis.__calls.push(['applyActions', a?.length]); }"),
    '../utils/conditional-text.js': dataUrl(readFileSync(join(js, 'utils/conditional-text.js'), 'utf8')),
    '../utils/flag-lock.js': dataUrl(readFileSync(join(js, 'utils/flag-lock.js'), 'utf8')),
    // the real hint resolver and the real duration rule (the requiresItem refusal test below)
    './requires-item-hint.js': dataUrl(readFileSync(join(js, 'systems/requires-item-hint.js'), 'utf8')
        .replace("'../utils/conditional-text.js'", `'${dataUrl(readFileSync(join(js, 'utils/conditional-text.js'), 'utf8'))}'`)),
    './pc-policy.js': dataUrl(readFileSync(join(js, 'systems/pc-policy.js'), 'utf8')),
    '../utils/locked-hint.js': dataUrl(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8')),
    './npc-reach.js': dataUrl('export function npcReachDistSq() { return 0; }'),
    './examine.js': examineUrl,
    './combat-input.js': dataUrl(readFileSync(join(js, 'systems/combat-input.js'), 'utf8')),
    './consumables.js': dataUrl(readFileSync(join(js, 'systems/consumables.js'), 'utf8')),
    './interaction-walls.js': dataUrl(readFileSync(join(js, 'systems/interaction-walls.js'), 'utf8')),
    './interaction-reach.js': dataUrl(readFileSync(join(js, 'systems/interaction-reach.js'), 'utf8')),
    // the starter registry: none of these cases opens a registered minigame
    './minigame-registry.js': dataUrl('export const hasMinigameStarter = () => false; export const startRegisteredMinigame = () => false;'),
    // the real inventory click menu and drop test (the chain's first two branches use them)
    './inventory-menu.js': inventoryMenuUrl,
    // the real dash display and escape (the read-in-place display below)
    '../utils/display-dashes.js': dataUrl(readFileSync(join(js, 'utils/display-dashes.js'), 'utf8')),
    '../utils/escape-html.js': dataUrl(readFileSync(join(js, 'utils/escape-html.js'), 'utf8'))
};

const started = [];
const displays = [];
const alerts = [];
const framework = {
    registeredScenes: { examine: class {}, notes: class {}, 'phone-chat': class {}, 'text-file': class {} },
    currentMinigame: null,
    startMinigame(type, _c, params) { started.push([type, params]); }
};
globalThis.window = {
    MinigameFramework: framework,
    inventory: { items: [] },
    player: { x: 0, y: 0, direction: 'down' },
    gameState: { globalVariables: {} },
    gameAlert: (...a) => { calls.push(['gameAlert', a[2]]); alerts.push(a); },
    gameDisplay: (msg, title, opts) => { calls.push(['gameDisplay', title]); displays.push([msg, title, opts]); },
    addNote: () => true,
    startNotesMinigame: (s) => calls.push(['notes', s.scenarioData?.id]),
    lockRef: () => null,
    // a scripted call as npc-manager.js keeps it: _scriptedCall is set the moment a mapping queues one
    // (inside its start delay), and scriptedConversationActive() is true until it is cleared
    npcManager: {
        _scriptedCall: null,
        getNPC: () => ({}),
        scriptedConversationActive() { return !!this._scriptedCall; }
    },
    eventDispatcher: {
        emits: [],
        emit(name, data) {
            this.emits.push([name, data.objectId]);
            // the console mapping: opens a phone-chat call (cooldown 0, so every emit does)
            if (name === 'object_interacted' && data.objectId === 'console') window.npcManager._scriptedCall = { npcId: 'c', minigame: null };
            // a console whose call waits behind another (the ringer has the slot): npc-manager queues it,
            // or drops a repeat as a duplicate, and counts either in _scriptedCallTaken
            if (name === 'object_interacted' && data.objectId === 'queued_console') window.npcManager._scriptedCallTaken = (window.npcManager._scriptedCallTaken || 0) + 1;
        }
    }
};

let src = readFileSync(join(js, 'systems/interactions.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${url}'`);
const { handleObjectInteraction } = await import(dataUrl(src));

function reset() { calls.length = 0; started.length = 0; alerts.length = 0; framework.currentMinigame = null; window.inventory.items = []; }
const roomSprite = (data) => ({ name: data.type, objectId: data.id, x: 0, y: 8, scenarioData: data,
    texture: { key: data.type }, frame: { name: '__BASE', cutWidth: 32, cutHeight: 24 } });


const { scenario, error } = renderScenario('m07_architects_gambit');
const skip = error || false;
const hax = () => npcsOf(scenario).find((n) => n.id === 'agent_0x99').eventMappings;
const tail = () => hax().slice(-12, -5);   // two backup_cut text rows and the release-fix Hollis row and game 40's two flag-2 rows follow
const on = (m, globals) => holds(m.condition, { data: { value: true }, globals });

test('the seven rows sit together near the end of agent_0x99, in order', { skip }, () => {
    assert.deepEqual(tail().map((m) => m.eventPattern.replace('global_variable_changed:', '')), [
        'cascade_armed', 'breakers_lost', 'backup_cut', 'mercer_sabotage_reversed',
        'mercer_sabotage_started', 'breakers_lost', 'breakers_lost',
    ]);
    assert.ok(tail().every((m) => m.onceOnly === true));
    const [a, b1, b2, c, , , dip] = tail();
    assert.deepEqual([a, b1, b2, c].map((m) => m.setGlobal),
        [{ backup_cut: true }, { relay_powered: false }, { relay_powered: false }, { relay_powered: true }]);
    assert.deepEqual(dip.actions, [{ type: 'lighting_dip' }]);
});

test('A: the cut lands unless Park is stopped, the cut has landed or the grid is held', { skip }, () => {
    const a = tail()[0];
    assert.ok(on(a, { park_resolved: '' }));
    for (const g of [{ park_ko: true }, { park_resolved: 'talked' }, { backup_cut: true }, { grid_saved: true }]) {
        assert.ok(!on(a, { park_resolved: '', ...g }), JSON.stringify(g));
    }
});

test('B1 and B2 need the loss and the cut, and no reclose; C needs the dark', { skip }, () => {
    const [, b1, b2, c] = tail();
    assert.ok(on(b1, { backup_cut: true }));
    assert.ok(!on(b1, { backup_cut: false }));
    assert.ok(on(b2, { breakers_lost: true }));
    for (const m of [b1, b2]) assert.ok(!on(m, { backup_cut: true, breakers_lost: true, mercer_sabotage_reversed: true }));
    assert.ok(on(c, { relay_powered: false }));
    assert.ok(!on(c, { relay_powered: true }));
});

test('one start text and one loss text for each state of the backup', { skip }, () => {
    for (const event of ['mercer_sabotage_started', 'breakers_lost']) {
        const rows = hax().filter((m) => m.eventPattern === `global_variable_changed:${event}` && m.sendTimedMessage);
        for (const backup_cut of [true, false]) {
            assert.equal(rows.filter((m) => on(m, { backup_cut })).length, 1, `${event} ${backup_cut}`);
        }
    }
});

test('the five edited rows carry !globalVars.backup_cut and keep their texts', { skip }, () => {
    assert.ok(scenario.timers.find((t) => t.id === 'park_cut').condition.includes('!globalVars.backup_cut'));
    for (const text of [
        "Mercer's opening breakers. Close them at the feeder panel in the SCADA room within two minutes, or twelve substations go dark for two hours. The abort still goes through.",
        'Twelve substations south of the city are dark. About two hours, until crews reclose them by hand.',
        'Root first. The feeders are a bonus if you have the seconds.',
        "Park. Plant contractor on the June visitor log. He's in the cable vault, south of the server hall.",
    ]) {
        const rows = hax().filter((m) => m.sendTimedMessage?.message === text);
        assert.equal(rows.length, 1, text);
        assert.ok(rows[0].condition.includes('!globalVars.backup_cut'), text);
    }
});

test('the relay is gated, the power defaults on, and the dark variant leads the server hall', { skip }, () => {
    const relay = Object.values(scenario.rooms).flatMap((r) => r.objects || []).find((o) => o.id === 'flag_station_safetynet_relay');
    assert.equal(relay.minigameData.requiresGlobal, 'relay_powered');
    assert.equal(scenario.globalVariables.relay_powered, true);
    assert.deepEqual(scenario.rooms.server_room.lighting.variants[0],
        { condition: 'globalVars.relay_powered === false', mode: 'dark', ambient: '#0a0f1c' });
});

const ink = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
function story(file, knot, vars) {
    const st = new ink.Story(readFileSync(join(mission, `ink/${file}.json`), 'utf8'));
    for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
    st.ChoosePathString(knot);
    return st;
}
function run(st) {
    let out = '';
    while (st.canContinue) out += st.Continue();
    return out;
}

test('T-10, live and voicemail: Park is released only while the backup is up', () => {
    for (const backup_cut of [false, true]) {
        const vm = run(story('m07_architect_comms', 'taunt_t10_vm', { backup_cut }));
        assert.equal(vm.includes('Park, you can start.'), !backup_cut, 'voicemail');
        for (const choice of [0, 1]) {
            const st = story('m07_architect_comms', 'taunt_t10_choices', { backup_cut });
            run(st);
            st.ChooseChoiceIndex(choice);
            assert.equal(run(st).includes('Park, you can start.'), !backup_cut, `live choice ${choice}`);
        }
    }
});

test('HaX next step names the dead relay while the plant is dark', () => {
    const vars = { flag1_submitted: true, flag2_submitted: true, flag3_submitted: true, team_assigned: true, server_hall_reached: true };
    const say = (relay_powered) => run(story('m07_phone_agent_0x99', 'report_progress', { ...vars, relay_powered }));
    assert.match(say(false), /The relay's dead until the feeders are closed/);
    assert.doesNotMatch(say(true), /The relay's dead/);
});

test('HaX next step puts the open feeders ahead of root while the backup is cut', () => {
    const vars = { flag1_submitted: true, flag2_submitted: true, flag3_submitted: true, team_assigned: true, server_hall_reached: true, scada_door_reached: true };
    const say = (v) => run(story('m07_phone_agent_0x99', 'report_progress', { ...vars, ...v }));
    // A live game syncs both feeder globals; the ink's own `reversed = true` default is for old saves.
    const open = { backup_cut: true, mercer_sabotage_started: true, mercer_sabotage_reversed: false };
    assert.match(say(open), /Close the feeders first/);
    assert.doesNotMatch(say(open), /password/);
    assert.match(say({ ...open, scada_door_reached: false }), /password/);
    for (const v of [{ ...open, backup_cut: false }, { ...open, mercer_sabotage_reversed: true }, { backup_cut: true }]) {
        assert.doesNotMatch(say(v), /Close the feeders first/);
        assert.match(say(v), /Get root on their host/);
    }
});

test('flag station: shut while the gate global is false, opens when true or ungated', () => {
    const gated = { requiresGlobal: 'relay_powered', lockedMessage: 'No power.' };
    for (const [globals, minigameData, opens] of [[{ relay_powered: false }, gated, false], [{}, gated, false],
        [{ relay_powered: true }, gated, true], [{ relay_powered: false }, undefined, true]]) {
        reset();
        window.gameState.globalVariables = globals;
        handleObjectInteraction(roomSprite({ id: 'relay', type: 'flag-station', name: 'Relay', minigameData }));
        assert.equal(started.some((s) => s[0] === 'flag-station'), opens, JSON.stringify([globals, minigameData]));
        assert.equal(alerts.some((x) => x[0] === 'No power.'), !opens);
    }
});

test('an old save without the feeder globals is offered Bring me in once the grid is held', () => {
    const vars = { grid_saved: true, flag1_submitted: true, flag2_submitted: true, flag3_submitted: true, flag4_submitted: true };
    const hub = (v) => {
        const st = story('m07_phone_agent_0x99', 'hub', { ...vars, ...v });
        const text = run(st);
        return { text, choices: st.currentChoices.map((c) => c.text) };
    };
    // A restored phone menu runs "Where do I stand?" without the hub first.
    const ask = run(story('m07_phone_agent_0x99', 'report_progress', vars));
    assert.doesNotMatch(ask, /feeders are still open/);
    assert.match(ask, /tell me to bring you in/);
    // Old save: nothing syncs either global, so the ink defaults stand.
    assert.ok(hub({}).choices.includes('Bring me in.'));
    // New game: both are synced, and the hub waits for endgame_clear.
    for (const v of [{ mercer_sabotage_started: false, mercer_sabotage_reversed: false }, { mercer_sabotage_started: true, mercer_sabotage_reversed: false }, { mercer_sabotage_started: true, mercer_sabotage_reversed: true }]) {
        assert.ok(!hub(v).choices.includes('Bring me in.'), JSON.stringify(v));
    }
});
