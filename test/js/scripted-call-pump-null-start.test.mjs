// _pumpScriptedCallQueue used to splice a conversation off the queue before opening it, so a start
// that came back null (startMinigame refuses, for example in the instant of a KO) lost it for good.
// It now goes back to its place and waits for the next pump tick (SCRIPTED_CALL_RETRY_MS), not a
// busy loop; onStart (the once-only persist) runs only for the start that worked. A conversation
// its own beforeOpen drops is still dropped.
// Real npc-manager.js. Run with: node test/js/scripted-call-pump-null-start.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

console.log = () => {};
console.error = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'scripted-call-pump-null-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(sys, '../utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'")
        .replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function setup(startResults) {
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, ms, live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    const starts = [];
    const fw = {
        currentMinigame: null,
        startMinigame(type, c, params) {
            starts.push(params.npcId);
            const r = startResults.shift();
            if (r === null) return null;
            this.currentMinigame = { type, params, _ending: false };
            return this.currentMinigame;
        },
        endMinigame() { this.currentMinigame = null; },
    };
    window.MinigameFramework = fw;
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    const runDue = () => { const due = timers.filter(t => t.live); due.forEach(t => { t.live = false; t.cb(); }); return due.length; };
    const restore = () => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; delete window.MinigameFramework; };
    return { m, fw, starts, timers, runDue, restore };
}

const conv = (npcId, extra = {}) => ({ npcId, sceneType: 'phone-chat', label: npcId, params: () => ({ npcId }), ...extra });

test('a null start puts the conversation back at the same place; the next pump opens it', () => {
    const t = setup([null, 'ok']);
    try {
        const started = [];
        const a = conv('a', { onStart: (s) => started.push(['a', !!s]) });
        const b = conv('b');
        t.m._scriptedCallQueue.push(a, b);
        t.m._pumpScriptedCallQueue();
        t.runDue();                                             // the pump tick: a's start comes back null
        assert.deepEqual(t.starts, ['a']);
        assert.deepEqual(t.m._scriptedCallQueue.map(q => q.npcId), ['a', 'b'], 'a is back at the head, b behind it');
        assert.deepEqual(started, [], 'onStart did not run for the failed start');
        assert.equal(t.m._scriptedCall, null, 'no scripted call is claimed');
        assert.deepEqual(t.starts, ['a'], 'no second attempt until the next pump tick');
        t.runDue();                                             // the next tick: it opens
        assert.deepEqual(t.starts, ['a', 'a']);
        assert.deepEqual(t.m._scriptedCallQueue.map(q => q.npcId), ['b'], 'only after the good start is it gone');
        assert.deepEqual(started, [['a', true]]);
        assert.equal(t.m._scriptedCall?.npcId, 'a');
    } finally { t.restore(); }
});

test('a null start is not a busy loop: it waits for a timer of SCRIPTED_CALL_RETRY_MS', () => {
    const t = setup([null, null, null]);
    try {
        t.m._scriptedCallQueue.push(conv('a'));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        assert.equal(t.starts.length, 1, 'one attempt per tick');
        const waiting = t.timers.filter(x => x.live);
        assert.equal(waiting.length, 1, 'a single retry timer is waiting');
        assert.equal(waiting[0].ms, NPCManager.SCRIPTED_CALL_RETRY_MS);
    } finally { t.restore(); }
});

test('a conversation its own beforeOpen drops is still dropped, not put back', () => {
    const t = setup(['ok']);
    try {
        t.m._scriptedCallQueue.push(conv('a', { beforeOpen: () => false }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        assert.deepEqual(t.starts, []);
        assert.deepEqual(t.m._scriptedCallQueue, []);
    } finally { t.restore(); }
});

test('a good start still leaves the queue and runs onStart once', () => {
    const t = setup(['ok']);
    try {
        let n = 0;
        t.m._scriptedCallQueue.push(conv('a', { onStart: () => { n++; } }));
        t.m._pumpScriptedCallQueue();
        t.runDue();
        assert.deepEqual(t.m._scriptedCallQueue, []);
        assert.equal(n, 1);
    } finally { t.restore(); }
});
