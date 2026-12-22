// m05 R2 delta M-A: the guard and Halloran each have their own escort latch, so one entry to the
// reception lobby (accused from Patricia's office) sends both on their walk, and only once.
// Drives the real NPCManager mapping handler through a real event dispatcher.
// Run with: node --test test/js/m05_escort_latches.test.mjs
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

function setup(globals) {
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
    for (const id of ['qdc_corridor_guard', 'dr_halloran']) {
        const n = npcs.find(x => x.id === id);
        m.npcs.set(id, { id, npcType: 'person', displayName: id });
        m._setupEventMappings(id, n.eventMappings);
    }
    return { d, walks, g: window.gameState.globalVariables };
}

test('accused from Patricia\'s office: one entry to reception sends both, a second does nothing', { skip }, () => {
    const t = setup({ halloran_accused: true, in_patricia_office: false });
    t.d.emit('room_entered:reception_lobby', { roomId: 'reception_lobby' });
    assert.deepEqual([...t.walks].sort(), ['dr_halloran:out', 'qdc_corridor_guard:in']);
    assert.equal(t.g.guard_escort_started, true);
    assert.equal(t.g.halloran_walked_out, true);
    assert.equal(t.g.halloran_escort_started, true, 'the shared flag the reload twins read');
    t.d.emit('room_entered:reception_lobby', { roomId: 'reception_lobby' });
    assert.equal(t.walks.length, 2);
});

test('accused by phone: both wait for the phone to close, walk once and latch, so reception adds nothing', { skip }, (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup({ in_patricia_office: false });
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
    t.d.emit('room_entered:reception_lobby', { roomId: 'reception_lobby' });
    t.d.emit('room_entered:reception_lobby', { roomId: 'reception_lobby' });
    ctx.mock.timers.tick(5000);
    assert.equal(t.walks.length, 2, 'no second walk for either');
    delete window.MinigameFramework;
});

test('accused by phone, then into reception inside the delay: still one walk each', { skip }, (ctx) => {
    ctx.mock.timers.enable({ apis: ['setTimeout'] });
    const t = setup({ in_patricia_office: false });
    t.g.halloran_accused = true;
    t.d.emit('global_variable_changed:halloran_accused', { name: 'halloran_accused', value: true });
    ctx.mock.timers.tick(300);
    t.d.emit('room_entered:reception_lobby', { roomId: 'reception_lobby' });
    assert.equal(t.walks.length, 2);
    ctx.mock.timers.tick(5000);
    assert.equal(t.walks.length, 2, 'the delayed rows see the latches');
});

test('accused in Patricia\'s office: nobody walks and no latch is set until reception', { skip }, () => {
    const t = setup({ in_patricia_office: true });
    t.g.halloran_accused = true;
    t.d.emit('global_variable_changed:halloran_accused', { name: 'halloran_accused', value: true });
    assert.equal(t.walks.length, 0);
    assert.notEqual(t.g.guard_escort_started, true);
    assert.notEqual(t.g.halloran_walked_out, true);
});

test('the latches are declared and the reload twins still read the shared flag', { skip }, () => {
    for (const k of ['guard_escort_started', 'halloran_walked_out', 'halloran_escort_started']) {
        assert.equal(scenario.globalVariables[k], false, k);
    }
});
