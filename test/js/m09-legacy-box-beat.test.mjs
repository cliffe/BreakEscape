// m09: taking Nightshade's file runs the legacy box into the shredder on screen: the cabinet screen
// closes, then the clock is set (shredder sound, HaX's text, empty box), then Sorensen's chat opens.
// Drives the real npc-manager scheduling on a virtual clock with the rendered HaX and Sorensen rows.
// M09_SCENARIO=<path> renders another copy of the scenario (to show it fails on the old one).
// Run with: node test/js/m09-legacy-box-beat.test.mjs

import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { resolveObjectField } from '../../public/break_escape/js/utils/conditional-text.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'm09-box-beat-test-'));
for (const [name, from] of [['npc-los', 'npc-los.js'], ['talk-busy', 'talk-busy.js'], ['timed-text-hold', 'timed-text-hold.js'],
    ['phone-chat-speaker', '../minigames/phone-chat/phone-chat-speaker.js']]) {
    writeFileSync(join(dir, `${name}.mjs`), readFileSync(join(sys, from), 'utf8'));
}
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const file = resolve(process.env.M09_SCENARIO || join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb'));
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, file],
    { encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 32 * 1024 * 1024 }));
const all = [];
const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { all.push(n); Object.values(n).forEach(walk); } };
walk(scenario);
const hax = all.find(n => n.id === 'agent_0x99' && n.eventMappings);
const sorensen = all.find(n => n.id === 'sorensen' && n.eventMappings);
const box = all.find(n => n.id === 'feed_table_box');
assert.ok(hax && sorensen && box, 'HaX, Sorensen and the box found');

function setup(globals = {}) {
    let now = 0;
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, at: now + (ms || 0), live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    window.MinigameFramework = { currentMinigame: null };
    window.gameState.globalVariables = { ...scenario.globalVariables, cage_opened: true, in_cage: true, sorensen_fate: 'left', ...globals };
    const G = () => window.gameState.globalVariables;
    const listeners = new Map();
    const dispatcher = {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off() {},
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
    const setVar = (name, value) => {
        const oldValue = G()[name];
        G()[name] = value;
        if (oldValue !== value) dispatcher.emit(`global_variable_changed:${name}`, { name, value, oldValue });
    };
    const log = [];
    const m = new NPCManager(dispatcher, null);
    for (const n of [hax, sorensen]) m.npcs.set(n.id, { id: n.id, npcType: 'person' });
    // Scheduling and condition checks are real; the effects are only recorded.
    m._handleEventMapping = (npcId, pattern, config, data) => {
        const check = m._mappingWouldFire(npcId, pattern, config, data);
        if (!check.fire) return;
        check.triggered.count++; check.triggered.lastTime = check.now; m.triggeredEvents.set(check.eventKey, check.triggered);
        if (npcId === 'sorensen' && config.conversationMode) log.push({ at: now, kind: 'chat' });
        if (pattern === 'global_variable_changed:legacy_clock_run' && npcId === 'agent_0x99') {
            if (config.sendTimedMessage) log.push({ at: now, kind: 'text', text: config.sendTimedMessage.message });
            for (const a of config.actions || []) if (a.type === 'play_sound') log.push({ at: now, kind: 'sound', sound: a.sound });
        }
        for (const [k, v] of Object.entries(config.setGlobal || {})) setVar(k, v);
    };
    for (const n of [hax, sorensen]) m._setupEventMappings(n.id, n.eventMappings);
    const advance = (ms) => {
        const end = now + ms;
        for (;;) {
            const next = timers.filter(t => t.live && t.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!next) break;
            next.live = false; now = next.at; next.cb();
        }
        now = end;
    };
    return {
        G, log, advance, setVar,
        emit: (name, data) => dispatcher.emit(name, data),
        of: (kind) => log.filter(e => e.kind === kind),
        screen: (open) => { window.MinigameFramework.currentMinigame = open ? {} : null; },
        boxSprite: () => resolveObjectField(box, 'sprite', 'm09_box_open1', G()),
        restore: () => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; }
    };
}

function run(globals, body) {
    const t = setup(globals);
    try { body(t); } finally { t.restore(); }
}

test('file taken under the cabinet screen: nothing until it closes, then shredder, text, chat once', () => run({}, (t) => {
    t.screen(true);
    t.setVar('nightshade_file_held', true);
    t.advance(20000);
    assert.equal(t.G().legacy_clock_run, false, 'the clock waits for the screen');
    assert.deepEqual(t.log, []);
    assert.equal(t.boxSprite(), 'm09_box_open1');
    t.screen(false);
    t.advance(1000);
    assert.equal(t.G().legacy_clock_run, true);
    assert.equal(t.boxSprite(), 'm09_box_empty1');
    assert.equal(t.of('sound').length, 1);
    assert.equal(t.of('sound')[0].sound, 'shredder_run');
    assert.deepEqual(t.of('text').map(e => e.text), ['The legacy files just went in the shredder. Eleven names, gone.']);
    assert.equal(t.of('chat').length, 0, 'her chat has not cut into the beat');
    t.advance(10000);
    assert.equal(t.of('chat').length, 1);
    const gap = t.of('chat')[0].at - t.of('text')[0].at;
    assert.ok(gap >= 2500 && gap <= 3000, `chat ${gap} ms after the box beat`);
}));

test('file taken with no screen open: still the box first, one chat', () => run({}, (t) => {
    t.setVar('nightshade_file_held', true);
    t.advance(399);
    assert.deepEqual(t.log, []);
    t.advance(10000);
    assert.deepEqual(t.log.map(e => e.kind).sort(), ['chat', 'sound', 'text']);
    assert.equal(t.log.at(-1).kind, 'chat');
}));

test('clock already run by leaving the cage, then the file taken: her chat opens once', () => run({}, (t) => {
    t.emit('room_exited', { roomId: 'restricted_cage' });
    t.advance(5000);
    assert.equal(t.G().legacy_clock_run, true);
    assert.equal(t.of('chat').length, 0, 'no chat without the file');
    t.screen(true);
    t.setVar('nightshade_file_held', true);
    t.advance(5000);
    t.screen(false);
    t.advance(10000);
    assert.equal(t.of('chat').length, 1);
    assert.equal(t.of('sound').length, 1);
    assert.equal(t.of('text').length, 1);
}));

test('Sorensen knocked out before the file is taken: nothing is shredded', () => run({}, (t) => {
    t.emit('npc_ko:sorensen', { npcId: 'sorensen' });
    t.setVar('nightshade_file_held', true);
    t.advance(10000);
    assert.equal(t.G().legacy_clock_run, false);
    assert.equal(t.G().legacy_files_saved, true);
    assert.deepEqual(t.log, []);
    assert.equal(t.boxSprite(), 'm09_box_open1');
}));

test('Sorensen knocked out after the screen closes but before the delay is up: nothing is shredded', () => run({}, (t) => {
    t.screen(true);
    t.setVar('nightshade_file_held', true);
    t.advance(2000);
    t.screen(false);
    t.emit('npc_ko:sorensen', { npcId: 'sorensen' });
    t.advance(10000);
    assert.equal(t.G().legacy_clock_run, false);
    assert.deepEqual(t.log, []);
    assert.equal(t.boxSprite(), 'm09_box_open1');
}));

test('legacy files already saved by the campaign deal: clock and chat as before, box not emptied', () => run({ legacy_files_saved: true }, (t) => {
    t.setVar('nightshade_file_held', true);
    t.advance(10000);
    assert.equal(t.G().legacy_clock_run, true);
    assert.deepEqual(t.log.map(e => e.kind), ['chat']);
    assert.equal(t.boxSprite(), 'm09_box_open1');
}));

test('the box is empty only when shredded and not saved', () => {
    for (const run_ of [false, true]) for (const saved of [false, true]) {
        const vars = { legacy_clock_run: run_, legacy_files_saved: saved };
        assert.equal(resolveObjectField(box, 'sprite', 'm09_box_open1', vars), run_ && !saved ? 'm09_box_empty1' : 'm09_box_open1', JSON.stringify(vars));
    }
    readFileSync(join(root, 'public/break_escape/assets/objects/m09_box_empty1.png'));
});

test('the examine lines agree with an empty box', () => {
    const line = (vars) => resolveObjectField(box, 'observations', null, vars);
    assert.equal(line({ legacy_clock_run: true, sorensen_fate: 'talked' }), 'Strips in the bin and an empty box. She has stopped feeding.');
    assert.equal(line({ legacy_clock_run: true, sorensen_fate: 'left' }), 'Strips in the bin. The box is empty.');
});
