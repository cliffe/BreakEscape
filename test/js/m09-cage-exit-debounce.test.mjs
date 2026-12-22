// m09 R6 B1: the m1 room_exited debounce (HaX) sets legacy_clock_run 1.5 s after the player leaves
// restricted_cage, unless they went back in. Drives the real npc-manager scheduling with the rendered
// scenario's HaX and Recruiter mappings registered in scenario order (HaX first, as in the game).
// Run with: node test/js/m09-cage-exit-debounce.test.mjs

import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'm09-debounce-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
  join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() }));
const npcs = [];
const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { if (n.npcType && n.eventMappings) npcs.push(n); Object.values(n).forEach(walk); } };
walk(scenario);
const isDebounce = (m) => m.eventPattern === 'room_exited' && m.delayMs === 1500 && m.setGlobal?.legacy_clock_run === true;
const hax = npcs.find(n => n.eventMappings.some(isDebounce));
const recruiter = npcs.find(n => n.eventMappings.some(m => m.eventPattern === 'room_entered:restricted_cage' && m.setGlobal?.in_cage === true));
assert.ok(hax && recruiter, 'both NPCs found');
assert.ok(npcs.indexOf(hax) < npcs.indexOf(recruiter), 'HaX registers before the Recruiter (the B1 ordering)');

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off() {},
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

function setup() {
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, ms, live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    window.gameState.globalVariables = { ...scenario.globalVariables };
    const m = new NPCManager(makeDispatcher(), null);
    for (const n of [hax, recruiter]) m.npcs.set(n.id, { id: n.id, npcType: 'person' });
    // Only the state effect is real: a mapping that reaches the handler re-checks its condition, then writes its setGlobal.
    m._handleEventMapping = (npcId, pattern, config, data) => {
        const check = m._mappingWouldFire(npcId, pattern, config, data);
        if (!check.fire) return;
        check.triggered.count++; check.triggered.lastTime = check.now; m.triggeredEvents.set(check.eventKey, check.triggered);
        Object.assign(window.gameState.globalVariables, config.setGlobal || {});
    };
    for (const n of [hax, recruiter]) m._setupEventMappings(n.id, n.eventMappings);
    const emit = (name, data) => m.eventDispatcher.emit(name, data);
    const open = () => { window.gameState.globalVariables.cage_opened = true; }; // opened from inside, after the first entry
    const run = (ms) => timers.filter(t => t.live && t.ms === ms).forEach(t => { t.live = false; t.cb(); });
    return { m, emit, open, run, timers, G: () => window.gameState.globalVariables, restore: () => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; } };
}

test('exit the cage and stay out: legacy_clock_run is set when the delay is up', () => {
    const t = setup();
    try {
        t.emit('room_entered:restricted_cage', { roomId: 'restricted_cage' });
        t.open();
        t.emit('room_exited', { roomId: 'restricted_cage' });
        assert.equal(t.timers.filter(x => x.live && x.ms === 1500).length, 1, 'the debounce is scheduled at exit');
        assert.equal(t.G().legacy_clock_run, false, 'not set at once');
        t.run(1500);
        assert.equal(t.G().legacy_clock_run, true);
    } finally { t.restore(); }
});

test('exit and re-enter inside the delay: legacy_clock_run stays unset', () => {
    const t = setup();
    try {
        t.emit('room_entered:restricted_cage', { roomId: 'restricted_cage' });
        t.open();
        t.emit('room_exited', { roomId: 'restricted_cage' });
        t.emit('room_entered:restricted_cage', { roomId: 'restricted_cage' });
        t.run(1500);
        assert.equal(t.G().legacy_clock_run, false);
    } finally { t.restore(); }
});

test('a later exit after a re-entry works once the re-entry window has passed', () => {
    const t = setup();
    try {
        t.emit('room_entered:restricted_cage', { roomId: 'restricted_cage' });
        t.open();
        t.emit('room_exited', { roomId: 'restricted_cage' });
        t.emit('room_entered:restricted_cage', { roomId: 'restricted_cage' });
        t.run(1500);
        assert.equal(t.G().legacy_clock_run, false);
        t.timers.filter(x => x.live && x.ms > 1500).forEach(x => { x.live = false; x.cb(); }); // the window closes
        t.emit('room_exited', { roomId: 'restricted_cage' });
        t.run(1500);
        assert.equal(t.G().legacy_clock_run, true);
    } finally { t.restore(); }
});

test('leaving another room does not start the debounce', () => {
    const t = setup();
    try {
        t.emit('room_exited', { roomId: 'stacks' });
        assert.equal(t.timers.filter(x => x.live && x.ms === 1500).length, 0);
    } finally { t.restore(); }
});
