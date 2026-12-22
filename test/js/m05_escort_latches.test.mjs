// m05 R2 delta M-A: the guard and Halloran each have their own escort latch, and each walks once.
// Halloran goes when the player is out of Patricia's office; the guard when they can see him, in the corridor.
// Drives the real NPCManager mapping handler through a real event dispatcher.
// Run with: node test/js/m05_escort_latches.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      d, _ = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m05_insider_trading/scenario.json.erb'))}, {}, include_rendered: true)
      puts JSON.generate(d)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const dir = mkdtempSync(join(tmpdir(), 'm05-escort-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));
const realLog = { ...console };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = skip ? { default: null } : await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const scenario = skip ? null : render();
Object.assign(console, { log: realLog.log, info: realLog.info });

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

function setup(globals, ids = ['qdc_corridor_guard', 'dr_halloran']) {
    const npcs = Object.values(scenario.rooms).flatMap(r => r.npcs || []);
    const d = makeDispatcher();
    const m = new NPCManager(d, { showBark() {} });
    const walks = [];
    window.gameState = { globalVariables: { ...scenario.globalVariables, ...globals } };
    window.npcBehaviorManager = {
        walkNPCIn: (id) => { walks.push(`${id}:in`); return { immediate: true }; },
        walkNPCOut: (id) => { walks.push(`${id}:out`); },
        setNPCVisible() {}
    };
    for (const id of ids) {
        const n = npcs.find(x => x.id === id);
        m.npcs.set(id, { id, npcType: 'person', displayName: id });
        m._setupEventMappings(id, n.eventMappings);
    }
    return { d, walks, g: window.gameState.globalVariables };
}

const enter = (t, to, from = null) => {
    t.d.emit(`room_entered:${to}`, { roomId: to, previousRoom: from });
    if (from) t.d.emit('room_exited', { roomId: from, nextRoom: to });
};

test('accused from Patricia\'s office: Halloran goes at reception, the guard once the player is in the corridor', { skip }, (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup({ halloran_accused: true, in_patricia_office: false });
    enter(t, 'reception_lobby', 'patricia_office');
    ctx.mock.timers.tick(5000);
    assert.deepEqual(t.walks, ['dr_halloran:out'], 'nobody sees the corridor from reception, so the guard waits');
    assert.equal(t.g.halloran_walked_out, true);
    assert.equal(t.g.halloran_escort_started, true, 'the shared flag the reload twins read');
    enter(t, 'main_corridor', 'reception_lobby');
    assert.equal(t.walks.length, 1, 'the player clears the doorway first');
    ctx.mock.timers.tick(900);
    assert.deepEqual(t.walks, ['dr_halloran:out', 'qdc_corridor_guard:in']);
    assert.equal(t.g.guard_escort_started, true);
    enter(t, 'reception_lobby', 'main_corridor');
    enter(t, 'main_corridor', 'reception_lobby');
    ctx.mock.timers.tick(5000);
    assert.equal(t.walks.length, 2, 'one walk each');
});

test('passing straight through the corridor leaves the guard for the next visit', { skip }, (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup({ halloran_accused: true, halloran_walked_out: true });
    enter(t, 'main_corridor', 'reception_lobby');
    ctx.mock.timers.tick(300);
    enter(t, 'open_office_area', 'main_corridor');
    ctx.mock.timers.tick(5000);
    assert.equal(t.walks.length, 0);
    enter(t, 'main_corridor', 'open_office_area');
    ctx.mock.timers.tick(900);
    assert.deepEqual(t.walks, ['qdc_corridor_guard:in']);
});

test('accused by phone in the corridor: both wait for the phone to close, walk once and latch', { skip }, (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup({ in_patricia_office: false });
    enter(t, 'main_corridor', 'reception_lobby');
    window.MinigameFramework = { currentMinigame: {} };
    t.g.halloran_accused = true;
    t.d.emit('global_variable_changed:halloran_accused', { name: 'halloran_accused', value: true });
    ctx.mock.timers.tick(5000);
    assert.equal(t.walks.length, 0, 'nobody walks behind the open phone');
    assert.notEqual(t.g.guard_escort_started, true);
    window.MinigameFramework.currentMinigame = null;
    ctx.mock.timers.tick(600);
    assert.deepEqual([...t.walks].sort(), ['dr_halloran:out', 'qdc_corridor_guard:in']);
    assert.equal(t.g.guard_escort_started, true);
    assert.equal(t.g.halloran_walked_out, true);
    enter(t, 'reception_lobby', 'main_corridor');
    enter(t, 'main_corridor', 'reception_lobby');
    ctx.mock.timers.tick(5000);
    assert.equal(t.walks.length, 2, 'no second walk for either');
    delete window.MinigameFramework;
});

test('accused by phone in another room: the guard waits for the corridor, Halloran does not', { skip }, (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup({ in_patricia_office: false });
    enter(t, 'reception_lobby');
    t.g.halloran_accused = true;
    t.d.emit('global_variable_changed:halloran_accused', { name: 'halloran_accused', value: true });
    ctx.mock.timers.tick(5000);
    assert.deepEqual(t.walks, ['dr_halloran:out']);
    enter(t, 'main_corridor', 'reception_lobby');
    ctx.mock.timers.tick(900);
    assert.deepEqual(t.walks, ['dr_halloran:out', 'qdc_corridor_guard:in']);
});

test('entering the corridor mid-walk does not hide the guard; after his walk it does', { skip }, () => {
    const guard = Object.values(scenario.rooms).flatMap(r => r.npcs || []).find(n => n.id === 'qdc_corridor_guard');
    const hide = guard.eventMappings.find(m => m.eventPattern === 'room_entered:main_corridor' && m.setVisible === false);
    assert.match(hide.condition, /guard_escort_done === true/);
    const left = guard.eventMappings.find(m => m.eventPattern === 'npc_left:qdc_corridor_guard');
    assert.equal(left.setGlobal.guard_escort_done, true);
});

test('accused in Patricia\'s office: nobody walks and no latch is set until reception', { skip }, () => {
    const t = setup({ in_patricia_office: true });
    t.g.halloran_accused = true;
    t.d.emit('global_variable_changed:halloran_accused', { name: 'halloran_accused', value: true });
    assert.equal(t.walks.length, 0);
    assert.notEqual(t.g.guard_escort_started, true);
    assert.notEqual(t.g.halloran_walked_out, true);
});

test('a reload in the corridor clears the marker, with only the start room\'s characters loaded', { skip }, () => {
    const start = scenario.rooms[scenario.startRoom].npcs.filter(n => n.eventMappings?.some(m => m.setGlobal && 'in_main_corridor' in m.setGlobal)).map(n => n.id);
    assert.deepEqual(start, ['agent_0x99_handler'], 'the corridor guard is not loaded yet on a reload');
    const t = setup({ in_main_corridor: true }, start);
    t.d.emit('game_loaded', { startRoom: scenario.startRoom });
    assert.equal(t.g.in_main_corridor, false);
});

test('the latches are declared and the reload twins still read the shared flag', { skip }, () => {
    for (const k of ['guard_escort_started', 'guard_escort_done', 'in_main_corridor', 'halloran_walked_out', 'halloran_escort_started']) {
        assert.equal(scenario.globalVariables[k], false, k);
    }
});
